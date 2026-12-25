// ---------------------------------------------------------------------------
// Game director: states (title -> play -> over), input, level visuals, camera, effects.
// Frames of reference: the lanes live in ctx.trainFrame (rolls through the city), the runner moves inside it.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { TRAIN, CAM, LOOP, LANES, ZONES } from '../config.js';
import { DEG, mod, damp, lerp, clamp, sat, smooth } from '../util.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { Bot } from './bot.js';
import { T } from './tuning.js';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { bindInput } from './input.js';

const ROOF = TRAIN.ROOF_Y, AHEAD = 430, STEP = 1 / 120;
export default function build(ctx) {
  const { camera, mods, SURF, mats, trainFrame } = ctx; const A = () => mods.audio, UI = () => mods.ui;
  const v3 = new THREE.Vector3(), runVel = new THREE.Vector3(), hitPos = new THREE.Vector3(); let seed = (Date.now() % 1e6) | 0;
  const level = new Level(ctx.manual ? 7 : seed), P = new Player(level, onEvent), bot = new Bot();
  const g = { state: 'title', stateT: 0, player: P, level, auto: false, best: 0, dist: 0, lap: 0, paused: false };
  try { g.best = +localStorage.getItem('rb-best') || 0; } catch {}
  const st = { state: 'idle', phaseT: 0, speed: 0, vy: 0, vel: runVel, lean: 0, side: 0, time: 0 };
  const cam = { x: 0, y: 0, back: CAM.BACK, up: CAM.UP, pitch: CAM.PITCH, fov: CAM.FOV, roll: 0, shake: 0, blend: 0, t: 0, yaw: 0 };
  let accum = 0, slowmo = 1, flash = 0, stepPhase = 0, slideFx = 0, dead = 0, cityLap = 0;

  // --- pickups (lightning = magnet + speed, cold wallet = shield) ----------------------------------------------------
  const pickGeo = { bolt: (() => { const b = new GeoBuilder(); const p = [[.06, .52], [-.3, -.06], [-.04, -.06], [-.14, -.52], [.3, .1], [.04, .1], [.2, .52]]; b.set(SURF.LIGHT, '#ffb02e', { emit: 9 }); b.shape(p, [], .06, 1).shape(p, [], -.06, -1); b.extrudeZ(p.slice().reverse().map(q => q).reverse(), .06, -.06, { closed: true, flat: true }); b.set(SURF.GOLD, '#ffcf70', { emit: .4 }); ring(b, .68, .035); return b.geometry(); })(),
    shield: (() => { const b = new GeoBuilder(); b.set(SURF.STEEL_BRUSHED, '#d9e4ee', { rough: -.05 }).bevelBox(-.24, -.42, -.05, .24, .42, .05, .03); b.set(SURF.LIGHT, '#5fd0ff', { emit: 6 }).box(-.17, .1, .05, .17, .32, .058).box(-.17, .1, -.058, .17, .32, -.05); b.set(SURF.LIGHT, '#ff9a2e', { emit: 5 }); b.cyl([0, -.16, .05], [0, -.16, .065], .09, .09, 16).cyl([0, -.16, -.065], [0, -.16, -.05], .09, .09, 16); b.set(SURF.LIGHT, '#5fd0ff', { emit: 3 }); ring(b, .68, .03); return b.geometry(); })() };
  function ring(b, R, r) { const p = []; for (let i = 0; i <= 36; i++) { const a = i / 36 * Math.PI * 2; p.push([Math.cos(a) * R, Math.sin(a) * R, 0]); } b.tube(p, r, 6); }
  const pickPool = { bolt: [], shield: [] }; const pickOf = t => { const m = pickPool[t].pop() || finishMesh(new THREE.Mesh(pickGeo[t], mats.train), { dynamic: true }); trainFrame.add(m); return m; };

  // --- level visuals ----------------------------------------------------------------------------------------------------
  const dropTrain = t => { if (t.obj) { mods.trains?.release(t.obj); t.obj = null; } }, dropObst = o => { if (o.obj) { mods.props?.release(o.obj); o.obj = null; } }, dropPick = p => { if (p.obj) { p.obj.removeFromParent(); pickPool[p.type].push(p.obj); p.obj = null; } };
  function place(o, x, y, s) { o.position.set(x, y, -s); o.updateMatrix(); trainFrame.add(o); o.updateMatrixWorld(true); }
  function sync() {
    level.generate(P.s + AHEAD); level.prune(P.s - 34, dropTrain, dropObst); let made = 0;
    if (mods.trains) for (const t of level.trains) if (!t.obj && t.s0 < P.s + AHEAD && made < 3) { t.obj = mods.trains.acquire({ cars: t.cars, line: t.line, kind: t.kind, seed: t.seed }); place(t.obj, LANES[t.lane], 0, t.s0); if (booted) made++; }
    if (mods.props) for (const o of level.obstacles) if (!o.obj && o.s < P.s + AHEAD) { o.obj = o.type === 'gantry' ? mods.props.gantry(o.seed) : mods.props.barrier(o.seed); place(o.obj, o.x, ROOF, o.s); }
    for (const p of level.pickups) { if (p.taken) { dropPick(p); continue; } if (!p.obj && p.s < P.s + 300) { p.obj = pickOf(p.type); } if (p.obj) { p.obj.position.set(p.x, p.y + Math.sin(st.time * 3) * .08, -p.s); p.obj.rotation.y = st.time * 2.2; } }
  }
  let booted = false;
  function clear() { level.trains.forEach(dropTrain); level.obstacles.forEach(dropObst); level.pickups.forEach(dropPick); }
  function restart(newSeed) { clear(); level.reset(newSeed); P.reset(); bot.reset(); accum = 0; stepPhase = 0; const z = trainFrame.position.z; sync(); trainFrame.position.z = z; }

  // --- events from the physics --------------------------------------------------------------------------------------------
  const worldPos = (y = P.y) => v3.set(P.x, y, trainFrame.position.z - P.s);
  function onEvent(e, a, b) {
    const audio = A(), fx = mods.props;
    if (e === 'coin') { audio?.coin?.(a); fx?.sparkle?.(worldPos(b.y).setZ(trainFrame.position.z - b.s)); UI()?.coins?.(P.coins, 1); }
    else if (e === 'jump') { audio?.sfx?.('jump', a ? 1 : 0); fx?.dust?.(worldPos(), .5); }
    else if (e === 'land') { audio?.sfx?.('land', sat(a / 16)); fx?.dust?.(worldPos(), sat(a / 14)); cam.shake = Math.max(cam.shake, sat(a / 22) * .35); }
    else if (e === 'slide') audio?.sfx?.('slide'); else if (e === 'lane') audio?.sfx?.('lane', a); else if (e === 'pass') audio?.sfx?.('pass', a);
    else if (e === 'bump' || e === 'edge') { audio?.sfx?.('bump'); cam.shake = Math.max(cam.shake, e === 'bump' ? .4 : .12); }
    else if (e === 'hit' || e === 'shield' || e === 'dead') { flash = e === 'hit' ? .5 : .3; cam.shake = 1; slowmo = e === 'dead' ? .22 : .5; audio?.sfx?.(e, a); const n = e === 'hit' ? Math.min(14, a) : e === 'dead' ? 0 : 0; if (n) fx?.burst?.(hitPos.copy(worldPos(P.y + 1.1)), runVel, n); fx?.dust?.(worldPos(P.y + .8), 1); UI()?.coins?.(P.coins, -1); if (navigator.vibrate) try { navigator.vibrate(e === 'dead' ? 120 : 45); } catch {} if (e === 'dead') setState('over'); }
    else if (e === 'smash') { const o = a; if (o.obj && o.type === 'barrier') { o.fall = .001; falling.push(o); } }
    else if (e === 'pickup') { audio?.sfx?.('pickup', a.type); fx?.sparkle?.(worldPos(a.y), 3); flash = .18; }
  }
  const falling = [];

  // --- states --------------------------------------------------------------------------------------------------------------
  function setState(s) { g.state = s; g.stateT = 0; UI()?.state?.(s, g); A()?.state?.(s); }
  g.start = () => { if (g.state === 'play') return; A()?.unlock?.(); if (g.state === 'over') { if (g.stateT < .7) return; restart(++seed); dead = 0; } else { cam.blend = 0; } P.speed = 4; UI()?.coins?.(0, 0); g.newBest = false; setState('play'); };
  g.togglePause = (v = !g.paused) => { if (g.state !== 'play') v = false; if (v === g.paused) return; g.paused = v; UI()?.pause?.(v); A()?.pause?.(v); };
  g.onInput = a => {
    if (a === 'pause') return g.togglePause(); if (a === 'mute') return UI()?.mute?.(A()?.toggleMute?.());
    if (g.paused) { g.togglePause(false); return; } if (g.state === 'title' || g.state === 'over') { if (a === 'start' || a === 'jump') g.start(); return; } if (a === 'start') return;
    if (!g.auto) P.input(a);
  };
  if (!ctx.manual) { bindInput(ctx, g.onInput); document.addEventListener('visibilitychange', () => document.hidden && g.togglePause(true)); addEventListener('blur', () => g.state === 'play' && g.togglePause(true)); }
  g.onReady = () => { booted = true; if (g.state === 'title') UI()?.state?.('title', g); };
  g.demo = v => { g.auto = v; };
  // used by tools/shot.mjs: put the game, already running on autopilot, at city position S
  g.seek = S => { g.auto = true; g.state = 'play'; UI()?.state?.('play', g); level.reset(7); clear(); P.reset(); bot.reset(); P.coins = 42; P.speed = T.RUN0; level.generate(500); trainFrame.position.z = -S; trainFrame.updateMatrix(); trainFrame.updateMatrixWorld(true); const b = booted; booted = false; for (let i = 0; i < 8 * 60; i++) { level.generate(P.s + AHEAD); bot.update(P, level); P.step(1 / 60); level.prune(P.s - 34, dropTrain, dropObst); } trainFrame.position.z = -S + P.s; trainFrame.updateMatrix(); trainFrame.updateMatrixWorld(true); cam.blend = 1; cam.x = P.x * .86; cam.y = ROOF; accum = 0; st.time = 0; sync(); booted = b; frameCamera(0); UI()?.coins?.(P.coins, 0); };

  // --- camera ---------------------------------------------------------------------------------------------------------------
  function frameCamera(dt) {
    const port = ctx.portrait, sl = P.slideT > 0 ? 1 : 0, k = sat((P.speed - 15) / 10); const h = P.y - ROOF; const follow = h > 0 ? h * .42 : h * .8;
    cam.y = damp(cam.y, ROOF + follow, h < -1 ? 5 : 9, dt); cam.x = damp(cam.x, P.x * .94, 10, dt); cam.up = damp(cam.up, (port ? 4.1 : CAM.UP) - sl * .72, 8, dt); cam.back = damp(cam.back, (port ? 5.9 : CAM.BACK) - sl * .35 + k * .3 + (P.bolt > 0 ? .5 : 0), 5, dt);
    cam.pitch = damp(cam.pitch, (port ? -17 : CAM.PITCH) + sl * 3.6 - sat(h / 2) * 1.4, 7, dt); cam.fov = damp(cam.fov, (port ? 74 : CAM.FOV) + k * 5 + (P.bolt > 0 ? 7 : 0), 4, dt); cam.roll = damp(cam.roll, -st.lean * 1.5, 8, dt); cam.shake = Math.max(0, cam.shake - dt * 3.2); cam.t += dt;
    const e = cam.shake * cam.shake, t = cam.t, sx = (Math.sin(t * 61) + Math.sin(t * 97.3)) * .5 * e, sy = (Math.sin(t * 73.7 + 1) + Math.sin(t * 111.1)) * .5 * e; const bob = P.grounded && P.state === 'run' ? Math.sin(stepPhase * Math.PI * 2) * .018 : 0;
    const rz = trainFrame.position.z - P.s; let x = cam.x + sx * .16, y = cam.y + cam.up + sy * .13 + bob, z = rz + cam.back, pitch = cam.pitch + sy * .7, yaw = 0, fov = cam.fov;
    if (cam.blend < 1) { // title framing: low three-quarter view, slowly drifting; eases into the chase camera
      const b = smooth(0, 1, cam.blend), a = g.time * .13, tx = P.x + (port ? .75 : 1.55) + Math.sin(a) * .5, ty = ROOF + 1.28 + Math.sin(a * .7) * .12, tz = rz + (port ? 4.3 : 3.35) + Math.cos(a) * .25; x = lerp(tx, x, b); y = lerp(ty, y, b); z = lerp(tz, z, b); pitch = lerp(port ? 1 : 1.6, pitch, b); yaw = lerp((port ? 6 : 13) + Math.sin(a) * 3, 0, b); fov = lerp(port ? 62 : 46, fov, b); }
    camera.fov = fov; camera.position.set(x, y, z); camera.rotation.set(pitch * DEG, yaw * DEG, (cam.roll + sx * .8) * DEG, 'YXZ');
  }

  // --- main tick ------------------------------------------------------------------------------------------------------------
  let lastX = 0, lastY = 0, lastZ = 0; g.time = 0;
  g.update = (dt, time) => {
    if (g.paused) dt = 0; g.time += dt; g.stateT += dt; st.time = g.time; const real = dt; slowmo = damp(slowmo, 1, g.state === 'over' ? 1.6 : 7, real); dt *= slowmo;
    const pz0 = trainFrame.position.z - P.s;
    if (g.state === 'play' || g.state === 'over') { if (cam.blend < 1) cam.blend = Math.min(1, cam.blend + real / 1.15); accum += dt; let n = 0; while (accum >= STEP && n++ < 12) { accum -= STEP; if (g.auto && !P.dead) bot.update(P, level); P.step(STEP); if (g.state === 'over' && !P.dead) break; } }
    ctx.moveTrainFrame(trainFrame.position.z - P.roll * dt); sync(); g.dist = P.s;
    // runner
    const rz = trainFrame.position.z - P.s, inv = dt > 1e-6 ? 1 / dt : 0; const x = P.x, y = P.y; runVel.set((x - lastX) * inv, (y - lastY) * inv, (rz - pz0) * inv); if (Math.abs(runVel.x) > 60) runVel.x = 0; if (Math.abs(runVel.y) > 60) runVel.y = 0; lastX = x; lastY = y;
    const R = mods.runner; st.state = g.state === 'title' ? 'idle' : P.state; st.phaseT = g.state === 'title' ? g.time : P.stT; st.speed = g.state === 'title' ? 0 : P.speed; st.vy = P.vy; st.lean = damp(st.lean, clamp(runVel.x / 14, -1, 1), 14, dt); st.side = P.laneT < 1 ? P.side : 0; st.inv = P.inv; st.onBed = P.onBed;
    if (R) { R.group.position.set(x, y, rz); R.group.visible = !(P.inv > 0 && P.inv < T.INVULN - .6 && !P.dead && Math.floor(P.inv * 11) % 2 === 0); R.update(dt, st); }
    // footsteps
    if (P.grounded && (P.state === 'run' || P.state === 'land') && g.state === 'play') { const p0 = stepPhase; stepPhase += dt * (R?.cadence?.(P.speed) ?? (2.6 + P.speed * .05)); if (Math.floor(stepPhase) !== Math.floor(p0)) { A()?.sfx?.('step', P.onBed ? 1 : 0); if (P.onBed) mods.props?.dust?.(worldPos(), .2); } }
    if (P.slideT > 0 && P.grounded) { slideFx -= dt; if (slideFx <= 0) { slideFx = .03; mods.props?.dust?.(worldPos(), .35, true); } }
    for (let i = falling.length - 1; i >= 0; i--) { const o = falling[i]; o.fall += dt; if (o.obj) { o.obj.rotation.x = -Math.min(1.45, o.fall * o.fall * 18); o.obj.position.z = -o.s - Math.min(1.6, o.fall * 5); o.obj.updateMatrix(); } if (!o.obj || o.fall > .6) falling.splice(i, 1); }
    mods.props?.coins?.(level.coins, g.time);
    // screen
    flash = Math.max(0, flash - real * 2.6); dead = damp(dead, g.state === 'over' ? 1 : 0, g.state === 'over' ? 2.2 : 8, real); const pp = ctx.pipeline.pp; pp.flash = flash * .22; pp.dead = dead * .75; pp.sat = 1 + (P.bolt > 0 ? .1 : 0); pp.blur = 1 + (P.bolt > 0 ? .4 : 0);
    if (g.state === 'over' && !g.scored) { g.scored = true; if (P.s > g.best) { g.best = Math.floor(P.s); g.newBest = true; try { localStorage.setItem('rb-best', g.best); } catch {} } UI()?.over?.({ coins: P.coins, taken: P.taken, dist: Math.floor(P.s), best: g.best, newBest: g.newBest }); } if (g.state !== 'over') g.scored = false;
    // lap = difficulty adjustment
    const cs = mod(-rz, LOOP); const zi = ZONES.findIndex(z => cs >= z.s0 && cs < z.s1); if (g.state === 'play') { UI()?.power?.(P.bolt / 6.5, P.shield); }
    A()?.update?.(real, { S: cs, zone: ZONES[zi]?.id, speed: P.speed + P.roll, playing: g.state === 'play', dead: P.dead, bolt: P.bolt > 0, dist: P.s });
    frameCamera(real);
  };
  g.shift = dz => { if (mods.runner) mods.runner.group.position.z += dz; cityLap++; if (g.state === 'play') { UI()?.toast?.('DIFFICULTY ADJUSTMENT', `LAP ${cityLap + 1}`); A()?.sfx?.('lap'); } ctx.onLap?.(cityLap); };
  g.onResize = () => { cam.up = ctx.portrait ? 4.1 : CAM.UP; };
  sync(); trainFrame.position.z = -20; trainFrame.updateMatrix(); frameCamera(0);
  return g;
}
