// RUNNING BITCOIN — boot sequence and main loop
import * as THREE from 'three';
import { CAM, LOOP, ZONES, LANES, TRAIN } from './config.js';
import { G } from './gfx/uniforms.js';
import { SURF } from './gfx/surf_ids.js';
import { createMaterials } from './gfx/materials.js';
import { pickQuality, AutoScale } from './gfx/quality.js';
import { bakeSurfaces } from './gfx/surfaces.js';
import { Sky } from './gfx/sky.js';
import { Shadows } from './gfx/shadows.js';
import { Probes, PROBES } from './gfx/probes.js';
import { Pipeline } from './gfx/pipeline.js';
import { buildSignAtlas } from './world/signs.js';
import { loadFonts } from './world/fonts.js';
import { World } from './world/index.js';
import { MODULES } from './modules.js';
import { message } from './ui/ui.js';
import { mod, DEG } from './util.js';

const params = new URLSearchParams(location.search);
const manual = params.has('manual');                 // frame-stepped by tools/shot.mjs
const canvas = document.getElementById('gl');

// Typical share of the loading time per step (ms on a laptop). The real times of this machine are remembered for the next visit, so the bar tells the truth.
const COST = { ui: 20, audio: 5, fonts: 60, signs: 420, surfaces: 260, sky: 420, streetkit: 120, trains: 160, props: 60, track: 200, genesis: 380, avenue: 380, tunnel: 380, bridge: 300, midtown: 380, square: 300, skyline: 260, runner: 260, game: 40, probe0: 400, probe: 130, warmup: 700 };

async function boot() {
  const attr = { antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: manual }, context = canvas.getContext('webgl2', attr);
  if (!context || !context.getExtension('EXT_color_buffer_float')) { window.__fatal = 'WebGL 2 missing'; message('nogl'); return; }
  const renderer = new THREE.WebGLRenderer({ canvas, context, ...attr });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.info.autoReset = false; renderer.setClearColor(0, 1);
  renderer.debug.checkShaderErrors = params.has('dev') || manual;
  const quality = pickQuality(params, renderer.getContext()); G.uTime.value = 0;
  const scene = new THREE.Scene(), fxScene = new THREE.Scene(); scene.matrixAutoUpdate = fxScene.matrixAutoUpdate = false;
  const camera = new THREE.PerspectiveCamera(CAM.FOV, 16 / 9, CAM.NEAR, CAM.FAR);
  const mats = createMaterials();
  const ctx = { renderer, scene, fxScene, camera, G, mats, SURF, quality, params, manual, THREE, mods: {} };
  // The three lanes (trains, obstacles, coins) live in a frame that itself rolls through the city.
  const trainFrame = ctx.trainFrame = new THREE.Group(); trainFrame.name = 'trainFrame'; trainFrame.matrixAutoUpdate = false; scene.add(trainFrame);
  const trainVel = ctx.trainVel = mats.train.uniforms.uVel.value;      // world displacement of the frame during this tick
  ctx.moveTrainFrame = z => { trainVel.set(0, 0, z - trainFrame.position.z); trainFrame.position.z = z; trainFrame.updateMatrix(); trainFrame.matrixWorld.copy(trainFrame.matrix); };
  ctx.hideForProbes = v => { trainFrame.visible = !v; if (ctx.mods.runner?.group) ctx.mods.runner.group.visible = !v; };
  const world = ctx.world = new World(ctx); world.viewDist = quality.view;
  const sky = ctx.sky = new Sky(renderer, quality.sky); scene.add(sky.dome);
  const T0 = performance.now(), tm = (window.__timing = {}); let known = {}; try { known = JSON.parse(localStorage.getItem('rb-boot')) || {}; } catch {} const cost = n => Math.min(8000, known[n] ?? COST[n] ?? (n.startsWith('probe') ? COST.probe : 200)); let done = 0, total = 1;
  // let the browser paint before a long step (a hidden tab has no frames: do not wait for one)
  const breathe = ms => new Promise(r => { if (manual || ms < 90 || document.hidden) return setTimeout(r, 0); requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 120); });
  const stage = async (name, fn) => { const ms = cost(name); done += ms; window.__progress?.(Math.min(1, done / total), name, ms); await breathe(ms); const t = performance.now(); try { const r = await fn(); return r; } catch (e) { console.error(`[boot:${name}]`, e); } finally { tm[name] = Math.round(performance.now() - t); } };

  // UI first, so the loading screen is up while the city is built
  const only = params.get('only')?.split(','); const mods = MODULES.filter(m => !only || only.includes(m.id) || m.always);
  const np = params.has('noprobe') ? 0 : PROBES.length; total = ['fonts', 'signs', 'surfaces', 'sky', 'probe0', 'warmup', ...mods.map(m => m.id), ...Array.from({ length: np }, (_, i) => 'probe' + (i + 1))].reduce((a, n) => a + cost(n), 0);
  for (const m of mods.filter(m => m.phase === 'ui')) await stage(m.id, async () => { ctx.mods[m.id] = await m.build(ctx); });
  await stage('fonts', () => loadFonts());
  await stage('signs', () => buildSignAtlas(renderer, quality.sign));
  await stage('surfaces', () => bakeSurfaces(renderer, quality.surf));
  await stage('sky', () => sky.bake());
  const shadows = ctx.shadows = new Shadows(renderer, quality.shadow); const pipeline = ctx.pipeline = new Pipeline(renderer, quality);
  const wm = mods.filter(m => m.phase !== 'ui'); for (const m of wm) await stage(m.id, async () => { ctx.mods[m.id] = await m.build(ctx); });
  const probes = ctx.probes = new Probes(renderer, { size: quality.env, cube: quality.cube, samples: manual ? 24 : 40 });
  // bounce 0: sky-only probe everywhere, then capture the real scene per zone
  await stage('probe0', () => { const vis = world.root.visible; world.root.visible = false; probes.capture(0, scene, world, null); world.root.visible = vis; for (let i = 1; i < PROBES.length; i++) probes.filter(i); });
  const want = params.get('probes')?.split(',').map(Number); ctx.hideForProbes?.(true);
  for (let i = 0; i < np; i++) if (!want || want.includes(i)) await stage('probe' + (i + 1), () => probes.capture(i, scene, world, shadows));
  ctx.hideForProbes?.(false); world.shift();

  const resize = () => { const w = Math.max(innerWidth, 16), h = Math.max(innerHeight, 16), dpr = Math.min(devicePixelRatio || 1, 2); let s = quality.scale * dpr * (ctx.dynScale ?? 1); const px = w * h * s * s; if (px > quality.maxPixels) s *= Math.sqrt(quality.maxPixels / px);
    const sharp = Math.min(dpr, 1.5); renderer.setPixelRatio(1); renderer.setSize(Math.round(w * sharp), Math.round(h * sharp), false); pipeline.setSize(w * s, h * s); camera.aspect = w / h; ctx.portrait = h > w; ctx.mods.game?.onResize?.(w, h); };
  let sized = true; ctx.resize = resize; addEventListener('resize', () => { if (manual) resize(); else sized = false; }); resize();      // dragging a window edge fires many events: at most one new set of targets per frame

  // -------------------------------------------------------------------------
  let time = 0; const game = ctx.mods.game;
  function frame(dt) {
    time += dt; G.uTime.value = time; G.uDt.value = Math.max(dt, 1e-4);
    if (ctx.freeCam) ctx.freeCam(dt); else if (game) game.update(dt, time); else { camera.position.z -= 23 * dt; }
    // ring wrap: keep world z in [-LOOP, 0]
    if (camera.position.z < -LOOP) ctx.shiftWorld(LOOP);
    world.update(dt, camera.position.z, time); for (const m of mods) ctx.mods[m.id]?.postUpdate?.(dt, time);
    sky.update(dt, time, camera); renderer.info.reset(); pipeline.render(scene, fxScene, camera, shadows);
  }
  ctx.shiftWorld = dz => { camera.position.z += dz; trainFrame.position.z += dz; trainFrame.updateMatrix(); trainFrame.updateMatrixWorld(true); pipeline.shift(dz); shadows.shift(dz); world.shift(); for (const m of mods) ctx.mods[m.id]?.shift?.(dz); };

  const RB = window.RB = { ctx, G, THREE, ZONES, ready: true, timing: tm, bootMs: 0,
    // jump the whole game to city position S
    seek(S) { const dz = -mod(S, LOOP) - camera.position.z; if (game?.seek) game.seek(S); else camera.position.z += dz; pipeline.reset = true; world.shift(); for (const m of mods) if (m.id !== 'game') ctx.mods[m.id]?.seek?.(S); },
    // free camera: x,y offsets, S in ring metres, yaw/pitch in degrees; moves forward with `speed` m/s
    cam({ x = 0, y = TRAIN.ROOF_Y + CAM.UP, S = 0, yaw = 0, pitch = CAM.PITCH, fov = CAM.FOV, speed = 0 } = {}) { let s = S; camera.fov = fov; camera.rotation.set(pitch * DEG, yaw * DEG, 0, 'YXZ'); camera.position.set(x, y, -s); pipeline.reset = true; world.shift(); ctx.freeCam = dt => { camera.position.z -= speed * dt; camera.position.x = x; }; },
    step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) frame(dt); renderer.getContext().finish(); return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, z: camera.position.z }; },
  };
  camera.position.set(0, TRAIN.ROOF_Y + CAM.UP, 0); camera.rotation.set(CAM.PITCH * DEG, 0, 0, 'YXZ');
  await stage('warmup', () => { game?.warm?.(true); frame(1 / 60); frame(1 / 60); game?.warm?.(false); frame(1 / 60); renderer.getContext().finish(); });
  RB.bootMs = Math.round(performance.now() - T0); if (!only) try { localStorage.setItem('rb-boot', JSON.stringify(tm)); } catch {} ctx.mods.ui?.onReady?.(); game?.onReady?.();
  if (manual) return;

  // The graphics card can be taken away at any time (driver update, sleeping laptop, too many tabs). There is nothing left to draw with then: say so, and
  // start again by ourselves as soon as it is back (once; if it happens again right away, the player decides)
  let lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; game?.togglePause?.(true); message('lost'); });
  canvas.addEventListener('webglcontextrestored', () => { let ago = 1e9; try { ago = Date.now() - (+sessionStorage.getItem('rb-lost') || 0); sessionStorage.setItem('rb-lost', Date.now()); } catch { return; } if (ago > 60000) location.reload(); });

  const auto = new AutoScale(ctx); let last = performance.now();
  // Browsers report frame times with jitter although the picture changes at a steady beat. Use the beat (median of the last frames) and pay the difference back slowly.
  const buf = new Float32Array(31); let bn = 0, beat = 1 / 60, debt = 0;
  const steady = dt => { buf[bn++ % 31] = dt; if (bn % 31 === 0) beat = buf.slice().sort()[15]; const n = Math.round(dt / beat); if (bn < 31 || n < 1 || n > 4 || Math.abs(dt - n * beat) > .25 * beat) { debt = 0; return dt; } debt += dt - n * beat; const p = debt * .1; debt -= p; return n * beat + p; };
  // A display (or battery saver) that is limited to 30 or 40 Hz looks like a slow graphics card. If a smaller picture does not make it any faster, go back to the full one.
  let full = 0, off = 0; const watch = dt => { if (off) { if (Math.abs(beat - off) < off * .15) return; off = 0; } auto.tick(dt); if (bn % 62 || bn < 62) return; if (ctx.dynScale > .99) full = beat; else if (full > .022 && ctx.dynScale < .56 && beat > full * .94) { off = beat; ctx.dynScale = 1; pipeline.lite = 0; resize(); } };
  const loop = now => {
    if (lost) return; requestAnimationFrame(loop); let dt = (now - last) / 1000; last = now; if (document.hidden || dt <= 0) return; if (dt > .25) dt = 1 / 60; else watch(dt); if (!sized) { sized = true; resize(); }
    frame(Math.min(steady(dt), 1 / 12));
  };
  requestAnimationFrame(loop);
}
boot().catch(e => { console.error(e); window.__fatal = String(e?.stack || e); message('crash'); });
