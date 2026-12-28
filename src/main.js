// からくり飛脚 (KARAKURI COURIER) — boot sequence and main loop
import { ja } from './game/settings.js';
import * as THREE from 'three';
import { CAM, ZONES, LANES, BOAT } from './config.js';
import { G } from './gfx/uniforms.js';
import { SURF } from './gfx/surf_ids.js';
import { createMaterials } from './gfx/materials.js';
import { pickQuality, offers, renderSize, choose, tooHeavy, survived } from './gfx/quality.js';
import { AutoScale, Clock, Fences, refreshPeriod, proved } from './gfx/pace.js';
import { bakeSurfaces } from './gfx/surfaces.js';
import { FORMAT } from './gfx/geo.js';
import { Warm } from './gfx/warm.js';
import { Sky } from './gfx/sky.js';
import { Shadows } from './gfx/shadows.js';
import { Probes, PROBES } from './gfx/probes.js';
import { Daylight } from './gfx/daylight.js';
import { Pipeline } from './gfx/pipeline.js';
import { buildSignAtlas, paintSigns, bitcoinB } from './world/signs.js';
import { loadFonts } from './world/fonts.js';
import { World } from './world/index.js';
import { diet } from './world/pool.js';
import { MODULES } from './modules.js';
import { courier } from './game/book.js';
import { WHO } from './game/goods.js';
import { message } from './ui/ui.js';
import { cost as placeCost, memory, report } from './gfx/cost.js';
import { mod, DEG } from './util.js';
import { course } from './course.js';

const params = new URLSearchParams(location.search);
const manual = params.has('manual');                 // frame-stepped by tools/shot.mjs
const WARM = params.has('warm') && params.get('warm') !== '0';      // ?warm: do the warm-up steps on a software renderer too (tests/limits.mjs). &warm=0 leaves them out
const LEAN = !manual || WARM;                        // give main memory back while the world is built (gfx/warm.js). The tools that read vertices afterwards (cost, crowd) run without it
const canvas = document.getElementById('gl');
// The page may sit in a frame of another site: a click has to bring the keyboard here, and the site around it must not scroll along
document.documentElement.lang = ja() ? 'ja' : 'en';
addEventListener('pointerdown', () => { try { window.focus(); if (!document.activeElement || document.activeElement === document.body) canvas.focus({ preventScroll: true }); } catch {} }); canvas.style.outline = 'none';
addEventListener('wheel', e => e.preventDefault(), { passive: false }); addEventListener('gesturestart', e => e.preventDefault());
addEventListener('keydown', e => { if (/^(Arrow|Space$|Page|Home$|End$)/.test(e.code) && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest?.('button')) e.preventDefault(); });      // from the first second on, the game itself listens later

// Typical share of the loading time per step (ms on a laptop; the steps of the processor measured on a slow virtual machine and scaled, those of the graphics card estimated). The real times of this machine are remembered for the next visit, so the bar tells the truth.
const COST = { ui: 20, audio: 5, fonts: 60, signs: 320, surfaces: 260, sky: 700, life: 640, boats: 165, props: 90, canal: 270, spring: 790, matsuri: 720, torii: 270, mill: 130, vault: 80, gorge: 400, castle: 590, neon: 320, horizon: 50, weather: 25, runner: 90, game: 30, textures: 300, shaders: 1500, probe0: 80, probe: 130, upload: 600, tour: 600, warmup: 200 };

// Everything is drawn into half-float targets. EXT_color_buffer_float is the usual way to get them, some phones only have the half-float extension; what counts is whether a framebuffer is complete.
function halfFloatTargets(gl) {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false; const f = gl.createFramebuffer(); let ok = true; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  for (const [i, k] of [[gl.RGBA16F, gl.RGBA], [gl.RG16F, gl.RG]]) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, i, 4, 4, 0, k, gl.HALF_FLOAT, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); ok &&= gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0); gl.deleteTexture(t); }
  gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); return ok || gl.isContextLost();
}
// iOS wants a bitmap for the home screen
function homeIcon() {
  try {
    const c = document.createElement('canvas'), n = c.width = c.height = 180, x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, n); g.addColorStop(0, '#0f1c33'); g.addColorStop(1, '#2b3f63'); x.fillStyle = g; x.fillRect(0, 0, n, n);
    x.fillStyle = '#c8371f'; x.fillRect(0, 142, n, 38); x.fillStyle = 'rgba(255,214,140,.8)'; x.fillRect(0, 139, n, 3);      // night blue, a strip of vermilion, a koban
    const k = x.createLinearGradient(50, 20, 130, 160); k.addColorStop(0, '#ffe9a6'); k.addColorStop(.45, '#e9b64a'); k.addColorStop(1, '#a86d15'); x.fillStyle = k; x.beginPath(); x.ellipse(90, 88, 46, 68, 0, 0, 7); x.fill(); x.strokeStyle = '#8d5a10'; x.lineWidth = 3; x.beginPath(); x.ellipse(90, 88, 40, 62, 0, 0, 7); x.stroke();
    x.fillStyle = '#6b4308'; bitcoinB(x, 90, 88, 58); const l = document.createElement('link'); l.rel = 'apple-touch-icon'; l.href = c.toDataURL('image/png'); document.head.append(l);
  } catch {}
}
// a smaller copy of a canvas texture, the big canvas is given back at once
function shrink(t, n) { const a = t.image, c = document.createElement('canvas'); c.width = n; c.height = Math.round(a.height * n / a.width); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; a.width = a.height = 1; }
// two frames later: whatever is in the document has been painted (a hidden tab has no frames: do not wait for one)
const painted = () => new Promise(r => { if (manual || document.hidden) return r(); requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0))); setTimeout(r, 200); });

// The graphics card can be taken away at any time (driver update, sleeping laptop, too many tabs), most likely while the world is built and the memory fills up. There is nothing
// left to draw with then: say so, stop, and start again by ourselves as soon as it is back (once; if it happens again right away, the player decides)
let lost = false; const GONE = new Error('graphics context lost');
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; window.RB?.ctx.mods.game?.togglePause?.(true); message('lost'); });
canvas.addEventListener('webglcontextrestored', () => { let ago = 1e9; try { ago = Date.now() - (+sessionStorage.getItem('rb-lost') || 0); sessionStorage.setItem('rb-lost', Date.now()); } catch { return; } if (ago > 60000) location.reload(); });

async function boot() {
  await painted();                                     // the loading screen of the page itself comes first
  const attr = { antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: manual }, context = canvas.getContext('webgl2', attr);
  if (!context || !halfFloatTargets(context)) { window.__fatal = 'WebGL 2 missing'; message('nogl'); return; }
  { const e = context.getExtension('WEBGL_provoking_vertex'); e?.provokingVertexWEBGL(e.FIRST_VERTEX_CONVENTION_WEBGL); }      // Metal and Direct3D take a flat value from the first corner of a triangle, GL from the last: with its own rule the driver need not turn every index buffer round again (Safari does that for every draw call of every frame, and takes a megabyte for each). Nearly all flat values here are the same at the three corners; where they are not (seams of his jacket, a glow in steps) it only decides which side a triangle belongs to
  const renderer = new THREE.WebGLRenderer({ canvas, context, ...attr });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.info.autoReset = false; renderer.setClearColor(0, 1);
  renderer.debug.checkShaderErrors = params.has('dev') || manual;
  const quality = await pickQuality(params, context); renderer.resetState(); FORMAT.lean = !!quality.lean; G.uTime.value = 0;
  const dbg = context.getExtension('WEBGL_debug_renderer_info'), soft = /SwiftShader|llvmpipe|Software|Basic Render/i.test(dbg ? context.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '');
  const scene = new THREE.Scene(), fxScene = new THREE.Scene(); scene.matrixAutoUpdate = fxScene.matrixAutoUpdate = false;
  const camera = new THREE.PerspectiveCamera(CAM.FOV, 16 / 9, CAM.NEAR, CAM.FAR);
  const mats = createMaterials();
  const ctx = { tiers: offers(quality), renderer, scene, fxScene, camera, G, mats, SURF, quality, params, manual, THREE, mods: {}, who: manual ? WHO.find(q => q.id === params.get('who'))?.id || 'ichi' : courier() };      // who: the courier who is there from the start
  // The three lanes (boats, obstacles, coins) live in a frame that itself drifts down the canal.
  const boatFrame = ctx.boatFrame = new THREE.Group(); boatFrame.name = 'boatFrame'; boatFrame.matrixAutoUpdate = false; scene.add(boatFrame);
  const boatVel = ctx.boatVel = mats.boat.uniforms.uVel.value;      // world displacement of the frame during this tick
  ctx.moveBoatFrame = z => { boatVel.set(0, 0, z - boatFrame.position.z); boatFrame.position.z = z; boatFrame.updateMatrix(); boatFrame.matrixWorld.copy(boatFrame.matrix); };
  ctx.hideForProbes = v => { boatFrame.visible = !v; if (ctx.mods.runner?.group) ctx.mods.runner.group.visible = !v; };
  const world = ctx.world = new World(ctx); world.viewDist = quality.view;
  const T0 = performance.now(), tm = (window.__timing = {}); let known = {}; try { known = JSON.parse(localStorage.getItem('rb-boot')) || {}; } catch {} const cost = n => Math.min(8000, known[n] ?? COST[n] ?? (n.startsWith('probe') ? COST.probe : 200)); let done = 0, total = 1; const warm = ctx.warm = new Warm(renderer, scene, camera);
  // let the browser paint before a long step (a hidden tab has no frames: do not wait for one)
  const breathe = ms => new Promise(r => { if (manual || ms < 90 || document.hidden) return setTimeout(r, 0); requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 120); });
  const stage = async (name, fn, step) => { if (lost) throw GONE; const ms = cost(name), at = done; done += ms; if (!step) window.__progress?.(Math.min(1, done / total), name, ms); await breathe(ms); const t = performance.now(), part = (i, n) => window.__progress?.(Math.min(1, (at + ms * i / Math.max(n, 1)) / total), name, 120);      // step: the stage reports how far it is by itself
    try { const r = await fn(part); return r; } catch (e) { if (!lost) console.error(`[boot:${name}]`, e); } finally { tm[name] = Math.round(performance.now() - t); if (lost) throw GONE; } };

  // UI first, so the loading screen is up while the world is built
  homeIcon();
  const only = params.get('only')?.split(','); const mods = MODULES.filter(m => !only || only.includes(m.id) || m.always);
  const np = params.has('noprobe') ? 0 : PROBES.filter(p => !p.far).length; total = ['fonts', 'signs', 'surfaces', 'sky', 'textures', 'shaders', 'probe0', ...(WARM || !(manual || soft) ? ['upload', 'tour'] : []), 'warmup', ...mods.map(m => m.id), ...Array.from({ length: np }, (_, i) => 'probe' + (i + 1))].reduce((a, n) => a + cost(n), 0);
  for (const m of mods.filter(m => m.phase === 'ui')) await stage(m.id, async () => { ctx.mods[m.id] = await m.build(ctx); });
  // the shaders that everybody needs go to the driver first: it compiles them on its own threads while the world is built here
  const sky = ctx.sky = new Sky(renderer, quality.sky); scene.add(sky.dome); const surfaces = bakeSurfaces(renderer, quality.surf); warm.submit([sky.mat, sky.mMix, ...surfaces.materials]); warm.submit([new THREE.Mesh(warm.geo, mats.surface), new THREE.Mesh(warm.geo, mats.surface2), sky.dome]);
  const beatNow = manual ? 0 : refreshPeriod(); await stage('fonts', async () => { await loadFonts(); ctx.period = await beatNow; });      // the page is idle here: the right moment to see how fast the display is
  await stage('signs', async part => { await paintSigns(part, 4096); const t = buildSignAtlas(renderer, 4096); if (quality.sign < 4096) shrink(t, quality.sign); }, true);      // the atlas is packed at full size, small cards get a reduced copy
  await stage('surfaces', () => surfaces.bake());
  await stage('sky', part => sky.bakeAll(part, () => warm.fence()), true);      // the five lights of the day
  const shadows = ctx.shadows = new Shadows(renderer, quality.shadow); const pipeline = ctx.pipeline = new Pipeline(renderer, quality); const daylight = ctx.daylight = new Daylight(ctx); daylight.update(20);
  const wm = mods.filter(m => m.phase !== 'ui'); const passes = o => Object.values(o).filter(m => m?.isMaterial); warm.submit(passes(pipeline));
  for (const m of wm) await stage(m.id, async () => { ctx.mods[m.id] = await m.build(ctx); warm.submit([...scene.children, ...fxScene.children]); });
  diet(scene, fxScene, pipeline.mirFx); const probes = ctx.probes = new Probes(renderer, { size: quality.env, cube: quality.cube, samples: manual ? 24 : 40 }); warm.submit([probes.mat]); warm.submit(scene, shadows.mat, o => o.layers.isEnabled(1));
  await stage('textures', async part => { const T = warm.textures(ctx); for (let i = 0; i < T.length; i++) { renderer.initTexture(T[i]); if (LEAN) warm.shed(T[i]); await warm.fence(); part(i + 1, T.length); } }, true);
  await stage('shaders', part => warm.ready(part), true);
  // bounce 0: the open sky of its own light in every probe, then capture the real scene, zone by zone, each one in the light it will have (daylight.js)
  await stage('probe0', () => { probes.seed(ctx); if (LEAN) warm.thin(ctx); return warm.fence(); });      // every step waits for the card, otherwise the bar runs ahead and then stands still. From here on nobody reads vertices: what goes to the card leaves main memory
  const want = params.get('probes')?.split(',').map(Number); ctx.hideForProbes?.(true);
  for (let i = 0; i < np; i++) if (!want || want.includes(i)) await stage('probe' + (i + 1), () => { probes.capture(i, ctx); return warm.fence(); });
  ctx.hideForProbes?.(false); daylight.update(20); world.shift();

  // the true number of screen pixels under the canvas: with a scaling of 125 or 150 % css size times ratio is off by one, and the browser would stretch and blur the whole picture for it
  const screenBox = [0, 0]; let ratio = devicePixelRatio; try { new ResizeObserver(e => { const b = e[0].devicePixelContentBoxSize?.[0]; if (b && (b.inlineSize !== screenBox[0] || b.blockSize !== screenBox[1])) { screenBox[0] = b.inlineSize; screenBox[1] = b.blockSize; sized = false; } }).observe(canvas, { box: 'device-pixel-content-box' }); } catch {}
  // soft: the window is the same, only the picture gets finer or coarser. Its new targets are then made one per frame, and the canvas follows when they are ready
  const size = new THREE.Vector2(), resize = soft => { const w = Math.max(innerWidth, 16), h = Math.max(innerHeight, 16), lite = pipeline.lite, Z = renderSize(w, h, ratio = devicePixelRatio, quality, ctx.dynScale, lite), full = Math.abs(Z[2] - screenBox[0]) < 4 && Math.abs(Z[3] - screenBox[1]) < 4, iw = Z[0], ih = Z[1], cw = full ? screenBox[0] : Z[2], ch = full ? screenBox[1] : Z[3]; world.viewDist = quality.view * [1, .85, .68][lite];
    renderer.setPixelRatio(1); const cut = () => { renderer.getSize(size); if (size.x !== cw || size.y !== ch) renderer.setSize(cw, ch, false); }; if (soft === true) return pipeline.grow(iw, ih, cw, ch, cut); pipeline.setSize(iw, ih, cw, ch, cut); camera.aspect = w / h; ctx.portrait = h > w; ctx.mods.game?.onResize?.(w, h); };
  // How much of the picture can this card draw? AutoScale (gfx/pace.js) finds out, and what it has proved in a run is where the next visit starts. min: .55 M drawn pixels in the hand (.36 M on low, but there always down to 3/4: most phones draw no more than that at full size, and the safety net has to give), elsewhere half the size
  const hand = quality.guess ? quality.guess.phone || quality.guess.tablet : quality.level === 1, full = () => { const [w, h] = renderSize(innerWidth, innerHeight, devicePixelRatio, quality); return w * h; }, least = () => hand ? Math.min(quality.level ? 1 : .75, Math.max(.5, Math.sqrt((quality.level ? .55e6 : .36e6) / full()))) : .5;
  const here = () => `${quality.guess?.card || ''}|${quality.name}|${innerWidth}x${innerHeight}@${devicePixelRatio}`, device = window.RBNative?.device, auto = manual ? null : (ctx.auto = new AutoScale(ctx, { min: least(), max: quality.top ?? 1, hand, period: ctx.period || (device?.low ? 1 / 30 : device?.hz ? 1 / device.hz : 0), low: !!device?.low, cost: proved(here()) })); let area = full(); if (auto) auto.onProved = c => proved(here(), c);
  let sized = true; ctx.resize = resize; addEventListener('resize', () => { if (manual) resize(); else sized = false; }); resize();      // dragging a window edge fires many events: at most one new set of targets per frame

  // -------------------------------------------------------------------------
  let time = 0, drew = 0; const game = ctx.mods.game;      // drew: when the page began to give the card its commands
  function frame(dt) {
    time += dt; G.uTime.value = time; G.uDt.value = Math.max(dt, 1e-4);
    if (ctx.freeCam) ctx.freeCam(dt); else if (game) game.update(dt, time); else { camera.position.z -= 23 * dt; }
    // the end of the year: world z starts again at 0 (course.js)
    if (camera.position.z < -course.total) { ctx.shiftWorld(course.total); daylight.turn++; } place();
    ctx.mods.far?.before(dt);                          // places ahead go up, places behind come down (world/far.js)
    daylight.update(course.flow());                    // sun, sky, lamps, air and exposure of this place
    world.update(dt, camera.position.z, time); for (const m of mods) ctx.mods[m.id]?.postUpdate?.(dt, time);
    renderer.info.reset(); drew = performance.now(); pipeline.render(scene, fxScene, camera, shadows);
  }
  // where he is on the way, for everybody: course.v, course.s and the shaders
  const place = () => { course.at(camera.position.z); course.uniforms(camera.position.z, G.uLeg.value, G.uFold.value); }; place();
  ctx.shiftWorld = dz => { camera.position.z += dz; boatFrame.position.z += dz; boatFrame.updateMatrix(); boatFrame.updateMatrixWorld(true); pipeline.shift(dz); shadows.shift(dz); world.shift(); for (const m of mods) ctx.mods[m.id]?.shift?.(dz); };

  const RB = window.RB = { turn(n) { daylight.turn = n; daylight.t = -1; },      // the round with its lights (config.js TURNS)
    ctx, G, THREE, ZONES, ready: true, timing: tm, bootMs: 0,
    // jump the whole game to the place S; at: metres that are already behind him, for the later steps of the difficulty
    seek(S, ...o) { RB.goto(course.first(S), ...o); },
    // the same with the metre V of the way (course.js), for the later passes of a place
    goto(V, at, way, who) { ctx.freeCam = null; if (game?.goto) game.goto(V, at, way, who); else camera.position.z = -V; pipeline.reset = true; world.shift(); for (const m of mods) if (m.id !== 'game') ctx.mods[m.id]?.seek?.(course.S(V)); }, course,
    // one kind of obstacle on three long roofs at S, tau seconds ahead (game.js show, tuning.js STEPS): RB.show('roll', 120, 1.2, { at: 3000 })
    show(kind, S = 120, tau, o) { ctx.freeCam = null; game.show(kind, S, tau, o); pipeline.reset = true; world.shift(); for (const m of mods) if (m.id !== 'game') ctx.mods[m.id]?.seek?.(S); },
    // free camera: x,y offsets, S in ring metres (V: metres of the way), yaw/pitch in degrees; moves forward with `speed` m/s
    cam({ x = 0, y = BOAT.ROOF_Y + CAM.UP, S = 0, V = course.first(S), yaw = 0, pitch = CAM.PITCH, fov = CAM.FOV, speed = 0 } = {}) { camera.fov = fov; camera.rotation.set(pitch * DEG, yaw * DEG, 0, 'YXZ'); camera.position.set(x, y, -V); pipeline.reset = true; world.shift(); ctx.freeCam = dt => { camera.position.z -= speed * dt; camera.position.x = x; }; },
    step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) frame(dt); renderer.getContext().finish(); return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, z: camera.position.z }; },
    sizes: (w, h, r) => renderSize(w, h, r, quality),      // [drawn w, h, canvas w, h] of a window with this css size and pixel ratio
    // what does a place cost? RB.cost(1300), RB.memory(), RB.report([40, 330]) as text (gfx/cost.js)
    cost: (S, n) => placeCost(ctx, S, n), memory: () => memory(ctx), report: (S, n) => report(ctx, S, n),
  };
  // one real frame at every kind of place: town, change of the light, stalls, wide river and pagoda, gates, forest, mill, vault with its door, aqueduct, open gorge, sunset into dusk, ramparts, keep, neon, screens, the gate
  // of the lap. Whatever a module only does when it comes into view is done now. The stops in between (163, 211, 448 ...) are there for the near version of large chunks: up to 5 MB that would go to the card in one frame of play
  const see = new Fences(context, (sec, gen) => auto?.took(sec, gen)), start = () => { camera.fov = CAM.FOV; camera.position.set(0, BOAT.ROOF_Y + CAM.UP, 0); camera.rotation.set(CAM.PITCH * DEG, 0, 0, 'YXZ'); };
  const tour = async part => { const P = [20, 60, 150, 163, 211, 345, 430, 448, 560, 570, 640, 700, 770, 815, 870, 950, 1005, 1052, 1075, 1190, 1221, 1330, 1341, 1381, 1480, 1506, 1580, 1650, 1740, 1795, 1850, 1950, 2025]; for (let i = 0; i < P.length; i++) { RB.cam({ S: P[i] }); frame(1 / 60); await warm.fence(); part(i + 1, P.length); } ctx.freeCam = null; start(); pipeline.reset = true; world.shift(); for (const m of mods) if (m.id !== 'game') ctx.mods[m.id]?.seek?.(0); };
  start();
  if (WARM || !(manual || soft)) { await stage('upload', part => warm.draw(ctx, part), true); await stage('tour', tour, true); }      // pointless in a software renderer
  await stage('warmup', async () => { game?.warm?.(true); for (let i = 0; i < 2; i++) { frame(1 / 60); await warm.fence(); } game?.warm?.(false); frame(1 / 60); if (manual) renderer.getContext().finish(); else await warm.fence(); window.__broken = warm.check(); if (LEAN) window.__freed = warm.release(ctx);
    if (!manual && !soft) { for (let i = 0; i < 7; i++) { frame(1 / 60); await see.wait(i, (drew + performance.now()) / 2, auto.gen); } auto.begin(); } });      // the first real frames against the watch: the right size before anybody sees anything
  RB.bootMs = Math.round(performance.now() - T0); if (!only) try { localStorage.setItem('rb-boot', JSON.stringify(tm)); } catch {} ctx.mods.ui?.onReady?.(); game?.onReady?.();
  // for a switch in the menu: ctx.setQuality('low' | 'medium' | 'high' | 'ultra' | 'auto') keeps the choice and loads the page again (tiers are compiled into the shaders)
  ctx.setQuality = name => { choose(name); location.reload(); }; ctx.onTooHeavy = () => tooHeavy(quality);
  if (manual) return; setTimeout(() => { if (!lost) survived(); }, 8000);

  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => auto.wake(), { once: true }); addEventListener('pagehide', () => { auto.run = false; }); ctx.resize = () => resize(true);      // from now on somebody is looking
  // what is on the screen right now, for the menu and for tests
  ctx.look = () => ({ tier: quality.name, drawn: [pipeline.w, pipeline.h], canvas: [canvas.width, canvas.height], screen: [Math.round(innerWidth * ratio), Math.round(innerHeight * ratio)], fps: auto.fps, hz: Math.round(1 / auto.best), div: auto.div, lite: pipeline.lite, dyn: ctx.dynScale });
  const clock = new Clock(auto.best); let last = performance.now(), idle = 0, n = 99, js = 0; document.addEventListener('visibilitychange', () => { idle = Math.min(idle, 20); });      // back from another app in a pause: draw it once more, the canvas may have been emptied
  const loop = now => {
    if (lost) return; requestAnimationFrame(loop); if (document.hidden) { last = now; return; } const dt = (now - last) / 1000; if (dt <= 0) return; if (auto.div > 1 && dt < (auto.div - .5) * auto.best) return;      // on a fast display that the card cannot follow, AutoScale asks for two (or more) beats per frame: the callbacks in between are let go, so every picture stands equally long
    last = now; const t0 = performance.now(); if (!sized || devicePixelRatio !== ratio) { sized = true; const A = full(); auto.moved(least(), proved(here()) || auto.high * A / area); area = A; resize(); idle = Math.min(idle, 20); }
    // paused: the picture stands still. Now a better size costs nothing; the anti-aliasing has settled after half a second, and from then on the card may rest
    if (game?.paused) { if (++idle === 3) auto.settle(); if (idle > 40 && !pipeline.growing) return; } else { if (idle) auto.clear(); idle = 0; }
    auto.run = !!game && !game.paused && (game.state === 'play' ? game.stateT > 1 : game.state === 'over' && game.stateT < 2); if (!idle) auto.tick(dt, js); pipeline.step();
    const even = clock.step(dt); frame(dt > .25 ? clock.beat || 1 / 60 : Math.min(even, 1 / 12)); const end = performance.now(); js = (end - t0) / 1000; n++; if (!idle && auto.look()) see.watch(n, (drew + end) / 2, auto.gen);
  };
  ctx.redraw = () => { if (!lost) frame(0); };      // for a picture of the canvas: it can only be read in a frame in which something was drawn
  requestAnimationFrame(loop);
}
boot().catch(e => { if (e === GONE) return; console.error(e); window.__fatal = String(e?.stack || e); message('crash'); });
