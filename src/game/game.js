// ---------------------------------------------------------------------------
// Game director: states (title -> play -> over), input, level visuals, camera, effects.
// Frames of reference: the lanes live in ctx.trainFrame (rolls through the city), the runner moves inside it.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { TRAIN, LOOP, LANES, ZONES } from '../config.js';
import { DEG, mod, damp, clamp, sat, smooth } from '../util.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { Bot } from './bot.js';
import { ChaseCam } from './camera.js';
import { T, hitCost } from './tuning.js';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { bindInput } from './input.js';

const ROOF = TRAIN.ROOF_Y, AHEAD = 430, STEP = 1 / 120;
// long clear roofs at the show places: the camera goes down and lets him run against the sky (city metres; fades in and out over 14 m)
const LOW = [[1070, 1190], [1812, 1965]];
// the light changes in the tunnel, once per passage; the first passage keeps the golden hour
const DAY = ['golden', 'golden', 'dusk', 'night'], NIGHTFALL = 700;
// the layout used for stills: free of obstacles right in front of him at the places that are compared with the reference
const SHOW = 664;
// what a first-time player is shown on the taught opening (level.js): seen from, works at once from (there it lights up, and time slows a little until he has done it), too late from, what.
// Each one is shown until he has got through it once without a hit (kept in the browser)
const COACH = [[27, 36.8, 46, 'jump'], [50, 54, 73, 'right'], [76, 85, 94, 'slide'], [101, 106, 126, 'left'], [151, 161.8, 169.5, 'gap']], DOES = { jump: 'jump', gap: 'jump', slide: 'slide' };
export default function build(ctx) {
  const { camera, mods, SURF, mats, trainFrame } = ctx; const A = () => mods.audio, UI = () => mods.ui;
  const v3 = new THREE.Vector3(), runVel = new THREE.Vector3(), hitPos = new THREE.Vector3(); let seed = (Date.now() % 1e6) | 0; const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const level = new Level(ctx.manual ? 7 : seed), P = new Player(level, onEvent), bot = new Bot();
  const g = { state: 'title', stateT: 0, player: P, level, auto: false, best: 0, dist: 0, lap: 0, paused: false, runs: 0, passes: 0, most: 0 }, learned = new Set();
  try { g.best = +localStorage.getItem('rb-best') || 0; g.most = +localStorage.getItem('rb-most') || 0; for (const k of (localStorage.getItem('rb-learned') || '').split(',')) if (k) learned.add(k); } catch {}
  const keep = (k, v) => { try { localStorage.setItem(k, v); } catch {} }, learn = k => { if (!learned.has(k)) { learned.add(k); keep('rb-learned', [...learned].join()); } };
  const st = { state: 'idle', phaseT: 0, speed: 0, vy: 0, vel: runVel, lean: 0, side: 0, time: 0 };
  const cam = new ChaseCam(), view = { dt: 0, aspect: 16 / 9, calm: calm.matches, vx: 0, low: 0, clear: 9, under: false, phase: 0 };
  let slowmo = 1, flash = 0, fade = 1, foot = 0, slideFx = 0, heel = false, dead = 0, cityLap = 0, inTunnel = false, rolled = 0, thaw = 7, danger = false, ease = 1, lesson = null, lit = false, did = false, hits0 = 0;

  // --- pickups (lightning = magnet + speed, cold wallet = shield) ----------------------------------------------------
  const pickGeo = { bolt: (() => { const b = new GeoBuilder(); const p = [[.06, .52], [-.3, -.06], [-.04, -.06], [-.14, -.52], [.3, .1], [.04, .1], [.2, .52]]; b.set(SURF.LIGHT, '#ffb02e', { emit: 9 }); b.shape(p, [], .06, 1).shape(p, [], -.06, -1); b.extrudeZ(p.slice().reverse().map(q => q).reverse(), .06, -.06, { closed: true, flat: true }); b.set(SURF.GOLD, '#ffcf70', { emit: .4 }); ring(b, .68, .035); return b.geometry(); })(),
    shield: (() => { const b = new GeoBuilder(); b.set(SURF.STEEL_BRUSHED, '#d9e4ee', { rough: -.05 }).bevelBox(-.24, -.42, -.05, .24, .42, .05, .03); b.set(SURF.LIGHT, '#5fd0ff', { emit: 6 }).box(-.17, .1, .05, .17, .32, .058).box(-.17, .1, -.058, .17, .32, -.05); b.set(SURF.LIGHT, '#ff9a2e', { emit: 5 }); b.cyl([0, -.16, .05], [0, -.16, .065], .09, .09, 16).cyl([0, -.16, -.065], [0, -.16, -.05], .09, .09, 16); b.set(SURF.LIGHT, '#5fd0ff', { emit: 3 }); ring(b, .68, .03); return b.geometry(); })() };
  function ring(b, R, r) { const p = []; for (let i = 0; i <= 36; i++) { const a = i / 36 * Math.PI * 2; p.push([Math.cos(a) * R, Math.sin(a) * R, 0]); } b.tube(p, r, 6); }
  const pickPool = { bolt: [], shield: [] }; const pickOf = t => { const m = pickPool[t].pop() || finishMesh(new THREE.Mesh(pickGeo[t], mats.train), { dynamic: true }); trainFrame.add(m); return m; };

  // --- level visuals ----------------------------------------------------------------------------------------------------
  const dropTrain = t => { if (t.obj) { mods.trains?.release(t.obj); t.obj = null; } }, dropObst = o => { if (o.obj) { mods.props?.release(o.obj); o.obj = null; } }, dropPick = p => { if (p.obj) { p.obj.removeFromParent(); pickPool[p.type].push(p.obj); p.obj = null; } };
  function place(o, x, y, s) { o.position.set(x, y, -s); o.updateMatrix(); trainFrame.add(o); o.updateMatrixWorld(true); }
  // prune() forgets pickups that were taken or missed without telling anybody: their meshes go back to the pool first, or they would hang in the train frame for ever
  function prune() { const s = P.s - 34; for (const p of level.pickups) if (p.taken || p.s < s) dropPick(p); level.prune(s, dropTrain, dropObst); }
  function sync() {
    level.generate(P.s + AHEAD); prune(); let made = 0;
    if (mods.trains) for (const t of level.trains) if (!t.obj && t.s0 < P.s + AHEAD && made < 3) { t.obj = mods.trains.acquire({ cars: t.cars, line: t.line, kind: t.kind, seed: t.seed }); place(t.obj, LANES[t.lane], 0, t.s0); if (booted) made++; }
    if (mods.props) for (const o of level.obstacles) if (!o.obj && o.s < P.s + AHEAD) { o.obj = o.type === 'gantry' ? mods.props.gantry(o.seed) : mods.props.barrier(o.seed); place(o.obj, o.x, ROOF, o.s); }
    for (const p of level.pickups) { if (!p.obj && p.s < P.s + 300) { p.obj = pickOf(p.type); } if (p.obj) { p.obj.position.set(p.x, p.y + Math.sin(st.time * 3) * .08, -p.s); p.obj.rotation.y = st.time * 2.2; } }
  }
  let booted = false;
  // --- the first run: hints that follow what he does --------------------------------------------------------------------------
  function teach() {
    let c = null; if (g.coach) { for (const q of COACH) if (P.s > q[0] && P.s < q[2] && !learned.has(q[3])) c = q; if (P.s > 180) g.coach = false; }
    if (c !== lesson) { if (lesson && did && P.hits === hits0) learn(lesson[3]); lesson = c; lit = false; did = !!c && reached(c[3]); hits0 = P.hits; UI()?.hint?.(c && !did ? c[3] : null); }
    if (lesson && !did) { if (!lit && P.s > lesson[1]) { lit = true; UI()?.hint?.('now'); } if (reached(lesson[3])) { did = true; UI()?.hint?.('done'); } } ease = lit && !did && P.hits === hits0 && !calm.matches ? .62 : 1;
  }
  const reached = k => (k === 'right' ? P.lane === 2 : k === 'left' && P.lane < 2);
  // milestones: every kilometre, and the moment he passes his own record
  function marks() { if (!g.beaten && g.best > 250 && P.s > g.best) { g.beaten = true; UI()?.mark?.('best'); A()?.sfx?.('lap'); } else if (P.s > (g.km + 1) * 1000) UI()?.mark?.(++g.km * 1000); }
  // --- lightning on his shoes, a shell of cold light around the holder of a wallet ----------------------------------------------
  let glow = 0; function shards() { const f = mods.props?.fx; if (!f) return; const z = -P.s - 1.2, y = P.y + 1; f.spawn(4, P.x, y, z, 0, 0, -P.speed, .34, .4, 1.9, .5, 1.5, 3, 0, 0, 0); f.spawn(0, P.x, y, z, 0, 0, -P.speed, .22, 1.0, 1.8, .8, 2.4, 4.6); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, e = Math.random() * 1.8 - .7, v = 3 + Math.random() * 5; f.spawn(1, P.x + Math.cos(a) * .3, y + e * .4, z + Math.sin(a) * .3, Math.cos(a) * v, Math.sin(e) * v + 1.5, Math.sin(a) * v * .7 - P.speed * .8, .3 + Math.random() * .35, .013, .004, 3, 9, 17, 0, -9, 1.2); } }
  // one jagged arc of n pieces from a to b (train frame); f.put draws single streaks, `v` gives them direction and length
  function arc(f, ax, ay, az, bx, by, bz, n, w, k) { let px = ax, py = ay, pz = az; for (let i = 1; i <= n; i++) { const t = i / n, j = i < n ? .055 : 0, x = ax + (bx - ax) * t + (Math.random() - .5) * 2 * j, y = ay + (by - ay) * t + (Math.random() - .5) * 2 * j, z = az + (bz - az) * t + (Math.random() - .5) * 2 * j; f.put(1, (px + x) / 2, (py + y) / 2, (pz + z) / 2, w, (x - px) * 48, (y - py) * 48, (z - pz) * 48, 0, 9 * k, 15 * k, 30 * k, 0); px = x; py = y; pz = z; } }
  g.postUpdate = () => {
    const f = mods.props?.fx, c = mods.runner?.feet; if (!f || !c || P.bolt <= 0 || P.dead || g.state !== 'play' || g.paused) return; const z0 = trainFrame.position.z, on = Math.min(1, P.bolt), R = Math.random;
    for (let i = 0; i < 2; i++) { const q = c[i], x = q.x, y = q.y + .02, z = q.z - z0 + .06; f.put(0, x, y + .02, z, .30, 0, 0, 0, 0, .9 * on, 1.5 * on, 3.2 * on, 0); for (let k = 0; k < 2; k++) { const a = R() * 6.283, r = .16 + R() * .2, u = Math.max(y - .05, y - .04 + R() * .34); arc(f, x + Math.cos(a + 1.3) * .07, y + .02, z + Math.sin(a + 1.3) * .09, x + Math.cos(a) * r, u, z + Math.sin(a) * r, 4, .0055, on * (.5 + R())); } }
    for (const o of level.coins) { const d = o.s - P.s; if (o.taken || d > 11 || d < -.6) continue; const dx = P.x - o.x, dy = P.y + .95 - o.y, l = Math.hypot(dx, dy, d) || 1; if (Math.abs(dx) > .25) f.put(1, o.x - dx / l * .3, o.y - dy / l * .3, -o.s - d / l * .3, .02, dx / l * 26, dy / l * 26, d / l * 26, 0, 5 * on, 3 * on, .8 * on, 0); }
    f.end();
  };
  function clear() { level.trains.forEach(dropTrain); level.obstacles.forEach(dropObst); level.pickups.forEach(dropPick); }
  // a new run starts where the city is now: only the trains under him are exchanged
  function restart(newSeed, open = true) { const S = mod(P.s - trainFrame.position.z, LOOP); clear(); falling.length = 0; level.reset(newSeed, S, { open }); P.reset(); rolled = 0; bot.reset(); mods.props?.seek?.(); frameTo(-S); const b = booted; booted = false; sync(); booted = b; lastX = P.x; lastY = P.y; }
  // put the train frame so that the runner stands at world z
  function frameTo(z) { trainFrame.position.z = z + P.s; trainFrame.updateMatrix(); trainFrame.updateMatrixWorld(true); }

  // --- events from the physics --------------------------------------------------------------------------------------------
  const worldPos = (y = P.y) => v3.set(P.x, y, trainFrame.position.z - P.s);
  function onEvent(e, a, b) {
    const audio = A(), fx = mods.props; if (lesson && !did && lit && DOES[lesson[3]] === e) { did = true; UI()?.hint?.('done'); }
    if (e === 'coin') { audio?.coin?.(a); fx?.sparkle?.(worldPos(b.y).setZ(trainFrame.position.z - b.s)); UI()?.coins?.(P.coins, 1); }
    else if (e === 'jump') { audio?.sfx?.('jump', a ? 1 : 0); fx?.dust?.(worldPos(), .5); }
    else if (e === 'land') { audio?.sfx?.('land', sat(a / 16)); fx?.dust?.(worldPos(), sat(a / 14)); cam.land(a); }
    else if (e === 'slide') audio?.sfx?.('slide'); else if (e === 'lane') audio?.sfx?.('lane', a); else if (e === 'pass') audio?.sfx?.('pass', a); else if (e === 'near') { audio?.sfx?.('near', a); cam.punch(1); UI()?.coins?.(P.coins, 1); UI()?.near?.(b); }
    else if (e === 'bump' || e === 'edge') { audio?.sfx?.('bump'); cam.shake = Math.max(cam.shake, e === 'bump' ? .4 : .12); }
    else if (e === 'hit' || e === 'shield' || e === 'dead') { flash = calm.matches ? 0 : e === 'hit' ? .5 : .3; cam.shake = 1; slowmo = e === 'dead' ? .22 : .5; audio?.sfx?.(e, a); const n = e === 'hit' ? Math.min(14, a) : 0; if (n) { hitPos.copy(worldPos(P.y + 1.1)).z -= 1.9; fx?.burst?.(hitPos, runVel, n); }      // ahead of him: he stands dark against the flash and does not run into it before it has faded
      if (e === 'shield') { glow = 5; shards(); } if (e === 'hit' && !g.auto && !learned.has('cost')) { learn('cost'); UI()?.mark?.('cost'); } if (e === 'dead') { g.price = b; g.had = P.coins; } fx?.dust?.(worldPos(P.y + .8), 1); UI()?.coins?.(P.coins, -1, e === 'hit' ? a : 0); if (navigator.vibrate) try { navigator.vibrate(e === 'dead' ? 120 : 45); } catch {} if (e === 'dead') setState('over'); }
    else if (e === 'smash') { const o = a; if (o.obj && o.type === 'barrier') { o.fall = .001; falling.push(o); } }
    else if (e === 'pickup') { audio?.sfx?.('pickup', a.type); fx?.sparkle?.(worldPos(a.y), 3); flash = calm.matches ? 0 : .18; cam.punch(1); UI()?.power?.(P.bolt / 6.5, P.shield, a.type); }
  }
  const falling = [];

  // --- states --------------------------------------------------------------------------------------------------------------
  function setState(s) { g.state = s; g.stateT = 0; UI()?.state?.(s, g); A()?.state?.(s); }
  g.start = () => { if (g.state === 'play') return; A()?.unlock?.(); if (g.state === 'over') { restart(++seed, g.best < 700); cam.reset(); cam.blend = 1; for (let i = 0; i < 60; i++) stepCam(1 / 60); fade = .25; dead = 0; slowmo = 1; ctx.pipeline.reset = true; } else { replan(); cam.blend = 0; } g.runs++; P.speed = 5; UI()?.coins?.(0, 0); g.newBest = g.newMost = g.beaten = false; g.lap = g.km = 0; g.coach = g.best < 700 && COACH.some(c => !learned.has(c[3])); lesson = null; ease = 1; setState('play'); };
  // the title rolls through the city for as long as he likes: plan the set pieces again from where the run really starts. The opening (and its trains) stays
  function replan() { const S = mod(P.s - trainFrame.position.z, LOOP), old = new Map(level.trains.map(t => [t.id, t])), oldO = new Map(level.obstacles.map(o => [o.id, o])); level.pickups.forEach(dropPick); level.reset(level.seed, S); level.generate(AHEAD); for (const t of level.trains) { const q = old.get(t.id); if (q?.obj && q.s0 === t.s0 && q.lane === t.lane && q.cars === t.cars) { t.obj = q.obj; q.obj = null; } } for (const o of level.obstacles) { const q = oldO.get(o.id); if (q?.obj && q.s === o.s && q.x === o.x) { o.obj = q.obj; q.obj = null; } } old.forEach(dropTrain); oldO.forEach(dropObst); P.reset(); rolled = 0; }
  // after a pause time comes back slowly, so that nobody is thrown into a jump
  g.togglePause = (v = !g.paused) => { if (g.state !== 'play') v = false; if (v === g.paused) return; g.paused = v; if (!v) { slowmo = .1; thaw = 3.4; } UI()?.pause?.(v); A()?.pause?.(v); };
  g.onInput = a => {
    if (a === 'pause') return g.togglePause(); if (a === 'mute') return UI()?.mute?.(A()?.toggleMute?.());
    if (a === 'restart') { if (g.state === 'title') return; g.togglePause(false); if (g.state === 'play') { g.state = 'over'; g.stateT = 9; } return g.start(); }
    // on the end panel: a late jump, slide or swipe belongs to the run that is over, and nothing counts before the result can be read
    if (g.state === 'over') { if (g.stateT > (/^(left|right|jump|slide)$/.test(a) ? 1.3 : .85)) g.start(); return; } if (a === 'any') return; if (g.paused) { g.togglePause(false); return; }
    if (a === 'tap' || a === 'space') a = g.state === 'play' ? 'jump' : 'start'; if (g.state === 'title') { if (a === 'start' || a === 'jump') g.start(); return; }
    if (a !== 'start' && !g.auto) P.input(a);
  };
  if (!ctx.manual) { bindInput(ctx, g.onInput); document.addEventListener('visibilitychange', () => document.hidden && g.togglePause(true)); addEventListener('blur', () => g.state === 'play' && g.togglePause(true)); }
  g.onReady = () => { booted = true; if (g.state === 'title') UI()?.state?.('title', g); };
  g.toTitle = S => { restart(level.seed); if (S !== undefined) { frameTo(-S); P.S = S; } mods.runner?.seek?.(); cam.reset(); g.auto = false; g.paused = false; dead = 0; fade = .2; setState('title'); frameCamera(0); ctx.pipeline.reset = true; };
  g.demo = v => { g.auto = v; };
  // called around the warm-up frames: everything that is only needed later is drawn once now, so that its shader is ready
  let warm = null; g.warm = v => { if (v) { warm = ['bolt', 'shield'].map((t, i) => { const m = pickOf(t); m.position.set(i - .5, ROOF + 1, -P.s - 6); return m; }); mods.props?.dust?.(worldPos(), 1); mods.props?.burst?.(worldPos(ROOF + 1), runVel, 4); } else if (warm) { for (const m of warm) m.removeFromParent(); pickPool.bolt.push(warm[0]); pickPool.shield.push(warm[1]); warm = null; clear(); mods.props?.seek?.(); const b = booted; booted = false; sync(); booted = b; } };
  // used by tools/shot.mjs: put the game, already running on autopilot, at city position S
  g.seek = S => {
    g.auto = true; g.state = 'play'; UI()?.state?.('play', g); S = mod(S, LOOP); clear(); level.reset(SHOW, S - 230, { open: false }); P.reset(); rolled = 0; bot.reset(); P.coins = 42; P.speed = T.RUN0; cam.reset(); cam.blend = 1; frameTo(-S);
    for (let i = 0; i < 2400 && P.S < S; i++) { level.generate(P.s + AHEAD); bot.update(P, level); P.step(1 / 60); prune(); if (P.S > S - 90) { view.vx = (P.x - lastX) * 60; stepCam(1 / 60); } lastX = P.x; }
    P.rolled = 0; rolled = 0; frameTo(-S); lastY = P.y; st.time = 0; fade = 1; slowmo = 1; inTunnel = S > NIGHTFALL && S < 1060; const b = booted; booted = false; sync(); booted = b; frameCamera(0); UI()?.coins?.(P.coins, 0); };

  // --- camera ---------------------------------------------------------------------------------------------------------------
  function stepCam(dt) {
    const o = view, S = mod(P.S, LOOP), ln = P.laneAt(P.x), roof = level.roofAt(ln, P.s), v = Math.max(P.speed, 8); let d = roof ? roof.s1 - P.s : 0, under = false, over = false, low = 0;
    for (const q of level.obstacles) { const r = q.s - P.s; if (q.lane === ln && r > -.5 && r < d) d = r; if (q.type === 'gantry' && !q.hit && Math.abs(P.x - q.x) < 1.9 && r < .8 && r > -cam.out.dz - .8) under = true; if (q.type === 'barrier' && !q.hit && Math.abs(P.x - q.x) < 1.9 && r < .3 && r > -cam.out.dz - .9) over = true; }
    for (const [a, b] of LOW) low = Math.max(low, smooth(a, a + 14, S) * (1 - smooth(b, b + 14, S)));
    o.dt = dt; o.aspect = camera.aspect; o.calm = calm.matches; o.low = low; o.clear = d / v; o.under = under && P.y < ROOF + 1; o.over = over; o.phase = mods.runner?.anim?.phase ?? 0; return cam.update(P, o);
  }
  function frameCamera(dt) {
    const q = stepCam(dt); if (cam.blend < 1) cam.title(P, camera.aspect, g.time, calm.matches); const rz = trainFrame.position.z - P.s;
    camera.fov = q.fov; camera.position.set(q.x, q.y, rz + q.dz); camera.rotation.set(q.pitch * DEG, q.yaw * DEG, q.roll * DEG, 'YXZ');
  }

  // --- main tick ------------------------------------------------------------------------------------------------------------
  let lastX = 0, lastY = 0, lastZ = 0; g.time = 0;
  g.update = (dt, time) => {
    if (g.paused) dt = 0; g.time += dt; g.stateT += dt; st.time = g.time; const real = dt; slowmo = damp(slowmo, g.state === 'over' ? 1 : ease, g.state === 'over' ? 1.6 : thaw, real); if (slowmo > .97) thaw = 7; dt *= slowmo;
    const pz0 = trainFrame.position.z - P.s;
    if (g.state === 'play' || g.state === 'over') { if (cam.blend < 1) cam.blend = Math.min(1, cam.blend + real / 1.15);
      // whole steps of 1/120 s and one short one for the rest: the runner is exactly where the clock says at 30, 60, 75, 120 or 144 Hz, without judder
      for (let left = Math.min(dt, .1), n = 0; left > 1e-6 && n < 16; n++) { const h = Math.min(left, STEP); left -= h; if (g.auto && !P.dead) bot.update(P, level); P.step(h); } }
    else P.rolled += T.ROLL0 * dt;
    ctx.moveTrainFrame(trainFrame.position.z - (P.rolled - rolled)); rolled = P.rolled; sync(); g.dist = P.s;
    // runner
    const rz = trainFrame.position.z - P.s, inv = dt > 1e-6 ? 1 / dt : 0; const x = P.x, y = P.y; runVel.set((x - lastX) * inv, (y - lastY) * inv, (rz - pz0) * inv); if (Math.abs(runVel.x) > 60) runVel.x = 0; if (Math.abs(runVel.y) > 60) runVel.y = 0; view.vx = runVel.x; lastX = x; lastY = y;
    const R = mods.runner; st.state = g.state === 'title' ? 'idle' : P.state; st.phaseT = g.state === 'title' ? g.time : P.stT; st.speed = g.state === 'title' ? 0 : P.speed; st.vy = P.vy; st.lean = damp(st.lean, clamp(runVel.x / 14, -1, 1), 14, dt); st.side = P.laneT < 1 ? P.side : 0; st.inv = P.inv; st.onBed = P.onBed; glow = damp(glow, P.shield && !P.dead ? 1 : 0, 5, real); st.glow = glow; st.bolt = P.bolt > 0 ? Math.min(1, P.bolt * 1.5) : 0;
    if (R) { R.group.position.set(x, y - P.rise, rz); R.group.visible = !(P.inv > 0 && P.inv < T.INVULN - .6 && !P.dead && Math.floor(P.inv * 11) % 2 === 0); R.update(dt, st); }
    // footsteps: heard when the drawn foot comes down (anim.phase 0 = right, .5 = left; a little early, because sound cards are late)
    if (R?.anim) { const f = Math.floor((R.anim.phase + .045) * 2) % 2; if (f !== foot) { foot = f; if (g.state === 'play' && P.grounded && (P.state === 'run' || P.state === 'land') && P.stT > .1 && dt > 0) { A()?.sfx?.('step', P.onBed ? 1 : 0, f ? -1 : 1); const c = R.feet?.[f]; mods.props?.dust?.(c || worldPos(), P.onBed ? .2 : .04); } } }
    if (P.slideT > 0 && P.grounded) { slideFx -= dt; if (slideFx <= 0 && P.stT > .1) { slideFx = .055; const c = R?.touch, f = mods.props; if (c && f?.sparks) { heel = !heel; f.sparks(heel ? c.heel : c.hand, heel ? .22 : .14, heel ? -c.side : c.side); if (heel) f.dust(c.heel, .12); } } }      // a few sparks, at the heel and at the hand that touch the roof
    for (let i = falling.length - 1; i >= 0; i--) { const o = falling[i]; o.fall += dt; if (o.obj) { o.obj.rotation.x = -Math.min(1.45, o.fall * o.fall * 18); o.obj.position.z = -o.s - Math.min(1.6, o.fall * 5); o.obj.updateMatrix(); } if (!o.obj || o.fall > .6) falling.splice(i, 1); }
    mods.props?.coins?.(level.coins, g.time);
    // screen
    flash = Math.max(0, flash - real * 2.6); dead = damp(dead, g.state === 'over' ? 1 : 0, g.state === 'over' ? 2.2 : 8, real); const pp = ctx.pipeline.pp; pp.flash = flash * .22; pp.dead = dead * .6; pp.sat = 1 + (P.bolt > 0 ? .1 : 0); pp.blur = 1 + (P.bolt > 0 ? .4 : 0); fade = Math.min(1, fade + real * 3.6); pp.tint.setScalar(fade * fade * (3 - 2 * fade));
    if (g.state === 'over' && !g.scored) { g.scored = true; if (P.s > g.best) { g.best = Math.floor(P.s); g.newBest = true; keep('rb-best', g.best); } if (P.taken > g.most) { g.newMost = g.most > 0; keep('rb-most', g.most = P.taken); } UI()?.over?.({ taken: P.taken, dist: Math.floor(P.s), best: g.best, newBest: g.newBest, most: g.most, newMost: g.newMost, price: g.price, had: g.had }); } if (g.state !== 'over') g.scored = false;
    // lap = difficulty adjustment
    const cs = mod(-rz, LOOP); const zi = ZONES.findIndex(z => cs >= z.s0 && cs < z.s1); if (g.state === 'play') { UI()?.power?.(P.bolt / 6.5, P.shield); const low = P.s > 90 && !P.shield && P.coins < hitCost(P.s); if (low !== danger) UI()?.danger?.(danger = low); if (!g.auto) { teach(); marks(); } }
    // time of day: only while the tunnel hides the change
    if (cs > NIGHTFALL && cs < 780) { if (!inTunnel) { inTunnel = true; const d = DAY[++g.passes % DAY.length]; if (ctx.setTimeOfDay && ctx.timeOfDay !== d) ctx.setTimeOfDay(d); } } else if (cs > 1060 || cs < 680) inTunnel = false;
    A()?.update?.(real, { S: cs, zone: ZONES[zi]?.id, speed: P.speed + P.roll, playing: g.state === 'play', dead: P.dead, bolt: P.bolt > 0, dist: P.s, beside: beside() });
    frameCamera(real);
  };
  // how much of the oncoming decorative train is next to him (0..1), and at which side: for the sound of it rushing past
  const by = { k: 0, x: 0, v: 0 }; function beside() { by.k = 0; const o = mods.trains?.outer, L = mods.trains?.length; if (o) for (const l of o) if (l.dir < 0) for (const t of l.trains) { const len = L(t.cars), k = smooth(26, 2, t.d) * smooth(-len - 12, -len + 4, t.d); if (k > by.k) { by.k = k; by.x = l.x - P.x; by.v = P.speed + P.roll - l.v; } } return by; }
  g.shift = dz => { if (mods.runner) mods.runner.group.position.z += dz; cityLap++; if (g.state === 'play' && P.s > 200) { UI()?.lap?.(++g.lap); A()?.sfx?.('lap'); } ctx.onLap?.(cityLap); };
  sync(); frameTo(-20); P.S = 20; lastX = P.x; lastY = P.y; frameCamera(0);
  return g;
}
