// RUNNING BITCOIN — boot sequence and main loop
import * as THREE from 'three';
import { CAM, LOOP, ZONES, LANES, TRAIN } from './config.js';
import { G } from './gfx/uniforms.js';
import { SURF } from './gfx/surf_ids.js';
import { createMaterials } from './gfx/materials.js';
import { pickQuality } from './gfx/quality.js';
import { bakeSurfaces } from './gfx/surfaces.js';
import { Sky } from './gfx/sky.js';
import { Shadows } from './gfx/shadows.js';
import { Probes, PROBES } from './gfx/probes.js';
import { Pipeline } from './gfx/pipeline.js';
import { buildSignAtlas } from './world/signs.js';
import { loadFonts } from './world/fonts.js';
import { World } from './world/index.js';
import { MODULES } from './modules.js';
import { mod, DEG } from './util.js';

const params = new URLSearchParams(location.search);
const manual = params.has('manual');                 // frame-stepped by tools/shot.mjs
const canvas = document.getElementById('gl');

async function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: manual });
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
  const progress = (p, n) => window.__progress?.(p, n); const breathe = () => new Promise(r => setTimeout(r, 0)); const T0 = performance.now(); const tm = (window.__timing = {});
  const stage = async (name, p, fn) => { progress(p, name); await breathe(); const t = performance.now(); try { const r = await fn(); return r; } catch (e) { console.error(`[boot:${name}]`, e); } finally { tm[name] = Math.round(performance.now() - t); } };
  ctx.onProgress = progress;

  // UI first, so the loading screen is up while the city is built
  const only = params.get('only')?.split(','); const mods = MODULES.filter(m => !only || only.includes(m.id) || m.always);
  for (const m of mods.filter(m => m.phase === 'ui')) await stage(m.id, 0.01, async () => { ctx.mods[m.id] = await m.build(ctx); });
  await stage('fonts', 0.02, () => loadFonts());
  await stage('signs', 0.04, () => buildSignAtlas(renderer, quality.sign));
  await stage('surfaces', 0.10, () => bakeSurfaces(renderer, quality.surf));
  await stage('sky', 0.16, () => sky.bake());
  const shadows = ctx.shadows = new Shadows(renderer, quality.shadow); const pipeline = ctx.pipeline = new Pipeline(renderer, quality);
  const wm = mods.filter(m => m.phase !== 'ui'); let k = 0; for (const m of wm) await stage(m.id, 0.18 + 0.55 * (k++ / wm.length), async () => { ctx.mods[m.id] = await m.build(ctx); });
  const probes = ctx.probes = new Probes(renderer, { size: quality.env, cube: quality.cube, samples: manual ? 24 : 40 });
  const np = params.has('noprobe') ? 0 : PROBES.length;
  // bounce 0: sky-only probe everywhere, then capture the real scene per zone
  await stage('probe0', 0.75, () => { const vis = world.root.visible; world.root.visible = false; probes.capture(0, scene, world, null); world.root.visible = vis; for (let i = 1; i < PROBES.length; i++) probes.filter(i); });
  const want = params.get('probes')?.split(',').map(Number); ctx.hideForProbes?.(true);
  for (let i = 0; i < np; i++) if (!want || want.includes(i)) await stage('probe' + (i + 1), 0.76 + 0.2 * i / np, () => probes.capture(i, scene, world, shadows));
  ctx.hideForProbes?.(false); world.shift();

  const resize = () => { const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2); let s = quality.scale * dpr * (ctx.dynScale ?? 1); const px = w * h * s * s; if (px > quality.maxPixels) s *= Math.sqrt(quality.maxPixels / px);
    const sharp = Math.min(dpr, 1.5); renderer.setPixelRatio(1); renderer.setSize(Math.round(w * sharp), Math.round(h * sharp), false); pipeline.setSize(w * s, h * s); camera.aspect = w / h; ctx.portrait = h > w; ctx.mods.game?.onResize?.(w, h); };
  ctx.resize = resize; addEventListener('resize', resize); resize();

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
  await stage('warmup', 0.97, () => { frame(1 / 60); frame(1 / 60); });
  RB.bootMs = Math.round(performance.now() - T0); progress(1, 'ready'); ctx.mods.ui?.onReady?.(); game?.onReady?.();
  if (manual) return;

  // adaptive resolution: keeps the frame time near the display's budget
  let last = performance.now(), acc = 0, cnt = 0, slow = 0; ctx.dynScale = 1;
  const loop = now => {
    requestAnimationFrame(loop); let dt = (now - last) / 1000; last = now; if (document.hidden) return; if (dt > .25) dt = 1 / 60;
    acc += dt; if (++cnt === 45) { const ms = acc / cnt * 1000; acc = cnt = 0; if (ms > 21 && ctx.dynScale > .5) { ctx.dynScale = Math.max(.5, ctx.dynScale * (ms > 30 ? .82 : .91)); resize(); slow++; } else if (ms < 14.5 && ctx.dynScale < 1 && slow < 6) { ctx.dynScale = Math.min(1, ctx.dynScale * 1.06); resize(); } }
    frame(Math.min(dt, 1 / 20));
  };
  requestAnimationFrame(loop);
}
boot().catch(e => { console.error(e); window.__fatal = String(e?.stack || e); document.getElementById('ui').insertAdjacentHTML('beforeend', `<div style="position:absolute;inset:0;display:grid;place-items:center;background:#0b0a09;text-align:center;padding:24px"><div>WebGL 2 が使えないため起動できませんでした。<br>最新の Chrome / Edge / Safari / Firefox でお試しください。</div></div>`); });
