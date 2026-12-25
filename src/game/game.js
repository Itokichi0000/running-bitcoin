// ---------------------------------------------------------------------------
// Game director: states (title -> play -> over), input, level visuals, camera, effects, messages.
// Frames of reference: the lanes live in ctx.boatFrame (it drifts down the canal), the runner moves inside it.
//   Title: the chains lie nearly still at the quay (T.MOOR). Start: they cast off and gather way. A hit that he cannot pay for: his spring runs down, he sits down, and after REST seconds the result comes.
//   The light belongs to the place (gfx/daylight.js), nothing here changes it. Pickups and obstacles come from props.js, fireworks at the lap line from weather.js (salute).
//
// ctx.mods.game   for the builders of zones, sound and effects (read only):
//   state 'title'|'play'|'over'   lap  finished laps of this run (lap % 4 === 3: the year that ends in the halving)   zi  index into ZONES   dist  metres of this run   paused   auto
//   player  { x, y, s, S, speed, coins, combo, bolt, shield, dead .. } (player.js)      level  { boats, obstacles, coins, pickups } (level.js)
//   camera  chase: never above y 7.7, title: up to 12 m above the water between S 0 and 60. LOW (below) = the show places, where it goes down and he runs against the sky
//   for stills: toTitle(S) title at ring position S, crane = seconds since the title began (0: above the roofs, 9: behind his shoulders), seek(S) running on autopilot at S, togglePause(v), start()
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { BOAT, LOOP, LANES, ZONES } from '../config.js';
import { DEG, mod, damp, clamp, sat, smooth } from '../util.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { Bot } from './bot.js';
import { ChaseCam } from './camera.js';
import { T, hitCost } from './tuning.js';
import { bindInput } from './input.js';
import { titleLanterns } from '../ui/lanterns.js';

const ROOF = BOAT.ROOF_Y, AHEAD = 430, STEP = 1 / 120;
// long clear roofs at the show places: the camera goes down and lets him run against the sky (metres on the ring; fades in and out over 14 m)
const LOW = [[1070, 1190], [1812, 1965]];
// seconds from the last hit to the panel: he slows down, his glow fades, he sits down, one last gear clicks (runner state 'dead'). Keys that belong to running count a little later than the others
const REST = 1.6;
// the layout used for stills: free of obstacles right in front of him at the usual places
const SHOW = 664;
// what a first-time player is shown on the taught opening (level.js): seen from, works at once from (there it lights up, and time slows a little until he has done it), too late from, what.
// Each one is shown until he has got through it once without a hit (kept in the browser)
const COACH = [[27, 36.8, 46, 'jump'], [50, 54, 73, 'right'], [76, 85, 94, 'slide'], [101, 106, 126, 'left'], [151, 161.8, 169.5, 'gap']], DOES = { jump: 'jump', gap: 'jump', slide: 'slide' };
export default function build(ctx) {
  const { camera, mods, boatFrame } = ctx; const A = () => mods.audio, UI = () => mods.ui;
  const v3 = new THREE.Vector3(), runVel = new THREE.Vector3(), hitPos = new THREE.Vector3(); let seed = (Date.now() % 1e6) | 0; const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const level = new Level(ctx.manual ? 7 : seed), P = new Player(level, onEvent), bot = new Bot();
  const g = { state: 'title', stateT: 0, player: P, level, auto: false, best: 0, dist: 0, lap: 0, paused: false, runs: 0, most: 0, zi: -1, crane: 99 }, learned = new Set();
  try { g.best = +localStorage.getItem('hikyaku-best') || 0; g.most = +localStorage.getItem('hikyaku-most') || 0; for (const k of (localStorage.getItem('hikyaku-learned') || '').split(',')) if (k) learned.add(k); } catch {}
  const keep = (k, v) => { try { localStorage.setItem(k, v); } catch {} }, learn = k => { if (!learned.has(k)) { learned.add(k); keep('hikyaku-learned', [...learned].join()); } };
  const st = { state: 'idle', phaseT: 0, speed: 0, vy: 0, vel: runVel, lean: 0, side: 0, time: 0 };
  const cam = new ChaseCam(), view = { dt: 0, aspect: 16 / 9, calm: calm.matches, vx: 0, low: 0, clear: 9, under: false, phase: 0 };
  let slowmo = 1, flash = 0, fade = 1, foot = 0, slideFx = 0, heel = false, dead = 0, rolled = 0, thaw = 7, danger = false, ease = 1, lesson = null, lit = false, did = false, hits0 = 0;

  // --- pickups: 'bolt' = thunder drum (magnet and speed), 'shield' = charm with a key (takes one hit). Modelled and pooled by props.js: pickup(type), release(o) -------------
  const pickOf = t => { const m = mods.props.pickup(t); boatFrame.add(m); return m; }, unpick = m => mods.props.release(m);

  // --- level visuals ----------------------------------------------------------------------------------------------------
  const dropBoat = t => { if (t.obj) { mods.boats?.release(t.obj); t.obj = null; } }, dropObst = o => { if (o.obj) { mods.props?.release(o.obj); o.obj = null; } }, dropPick = p => { if (p.obj) { unpick(p.obj); p.obj = null; } };
  function place(o, x, y, s) { o.position.set(x, y, -s); o.updateMatrix(); boatFrame.add(o); o.updateMatrixWorld(true); }
  // prune() forgets pickups that were taken or missed without telling anybody: their meshes go back to the pool first, or they would hang in the boat frame for ever
  function prune() { const s = P.s - 34; for (const p of level.pickups) if (p.taken || p.s < s) dropPick(p); level.prune(s, dropBoat, dropObst); }
  function sync() {
    level.generate(P.s + AHEAD); prune(); let made = 0;
    if (mods.boats) for (const t of level.boats) if (!t.obj && t.s0 < P.s + AHEAD && made < 3) { t.obj = mods.boats.acquire({ cars: t.cars, line: t.line, kind: t.kind, seed: t.seed }); place(t.obj, LANES[t.lane], 0, t.s0); if (booted) made++; }
    if (mods.props) for (const o of level.obstacles) if (!o.obj && o.s < P.s + AHEAD) { o.obj = o.type === 'lintel' ? mods.props.lintel(o.seed) : mods.props.cargo(o.seed); place(o.obj, o.x, ROOF, o.s); }
    for (const p of level.pickups) { if (!p.obj && p.s < P.s + 300 && mods.props) p.obj = pickOf(p.type); if (p.obj) { p.obj.position.set(p.x, p.y + Math.sin(st.time * 3) * .08, -p.s); p.obj.rotation.y = st.time * 2.2; } }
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
  // --- what the pickups look like on him (shapes in props.js): lightning at his feet, a shell of gold around the holder of a charm that bursts when it takes the blow.
  // These write into the effects of this very frame, so they come after props.postUpdate (order in modules.js)
  let glow = 0, broke = false;
  g.postUpdate = dt => {
    const X = mods.props, f = X?.fx, c = mods.runner?.feet; if (!f) return; if (g.paused) dt = 0;
    if (broke) { broke = false; X.shatter?.(worldPos()); } X.shield?.(worldPos(P.y - P.rise), P.shield && !P.dead && g.state === 'play', dt);
    if (c && P.bolt > 0 && !P.dead) { const on = Math.min(1, P.bolt); X.magnet?.(c, on);
      // coins that are on their way to him leave a streak
      for (const o of level.coins) { const d = o.s - P.s; if (o.taken || d > 11 || d < -.6) continue; const dx = P.x - o.x, dy = P.y + .95 - o.y, l = Math.hypot(dx, dy, d) || 1; if (Math.abs(dx) > .25) f.put(1, o.x - dx / l * .3, o.y - dy / l * .3, -o.s - d / l * .3, .02, dx / l * 26, dy / l * 26, d / l * 26, 0, 5 * on, 3 * on, .8 * on, 0); } }
    f.end();
  };
  function clear() { level.boats.forEach(dropBoat); level.obstacles.forEach(dropObst); level.pickups.forEach(dropPick); }
  // a new run starts at the same place of the canal: only the boats under him are exchanged
  function restart(newSeed, open = true) { const S = mod(P.s - boatFrame.position.z, LOOP); clear(); falling.length = 0; level.reset(newSeed, S, { open }); P.reset(); rolled = 0; bot.reset(); mods.props?.seek?.(); frameTo(-S); const b = booted; booted = false; sync(); booted = b; lastX = P.x; lastY = P.y; }
  // put the boat frame so that the runner stands at world z
  function frameTo(z) { boatFrame.position.z = z + P.s; boatFrame.updateMatrix(); boatFrame.updateMatrixWorld(true); }

  // --- events from the physics --------------------------------------------------------------------------------------------
  const worldPos = (y = P.y) => v3.set(P.x, y, boatFrame.position.z - P.s);
  function onEvent(e, a, b) {
    const audio = A(), fx = mods.props; if (lesson && !did && lit && DOES[lesson[3]] === e) { did = true; UI()?.hint?.('done'); }
    if (e === 'coin') { audio?.coin?.(a); fx?.sparkle?.(worldPos(b.y).setZ(boatFrame.position.z - b.s)); UI()?.coins?.(P.coins, 1); }
    else if (e === 'jump') { audio?.sfx?.('jump', a ? 1 : 0); fx?.dust?.(worldPos(), .5); }
    else if (e === 'land') { audio?.sfx?.('land', sat(a / 16)); fx?.dust?.(worldPos(), sat(a / 14)); cam.land(a); }
    else if (e === 'slide') audio?.sfx?.('slide'); else if (e === 'lane') audio?.sfx?.('lane', a); else if (e === 'pass') audio?.sfx?.('pass', a); else if (e === 'near') { audio?.sfx?.('near', a); cam.punch(1); UI()?.coins?.(P.coins, 1); UI()?.near?.(b); }
    else if (e === 'bump' || e === 'edge') { audio?.sfx?.('bump'); cam.shake = Math.max(cam.shake, e === 'bump' ? .4 : .12); }
    else if (e === 'hit' || e === 'shield' || e === 'dead') { flash = calm.matches ? 0 : e === 'hit' ? .5 : .3; cam.shake = 1; slowmo = e === 'dead' ? .22 : .5; audio?.sfx?.(e, a); const n = e === 'hit' ? Math.min(14, a) : 0; if (n) { hitPos.copy(worldPos(P.y + 1.1)).z -= 1.9; fx?.burst?.(hitPos, runVel, n); }      // ahead of him: he stands dark against the flash and does not run into it before it has faded
      if (e === 'shield') broke = true; if (e === 'hit' && !g.auto && !learned.has('cost')) { learn('cost'); UI()?.mark?.('cost'); } if (e === 'dead') { g.price = b; g.had = P.coins; } fx?.dust?.(worldPos(P.y + .8), 1); UI()?.coins?.(P.coins, -1, e === 'hit' ? a : 0); if (navigator.vibrate) try { navigator.vibrate(e === 'dead' ? 120 : 45); } catch {} if (e === 'dead') setState('over'); }
    else if (e === 'smash') { const o = a; if (o.obj && o.type === 'cargo') { o.fall = .001; falling.push(o); } }
    else if (e === 'pickup') { audio?.sfx?.('pickup', a.type); fx?.sparkle?.(worldPos(a.y), 3); flash = calm.matches ? 0 : .18; cam.punch(1); UI()?.power?.(P.bolt / 6.5, P.shield, a.type); }
  }
  const falling = [];

  // --- states --------------------------------------------------------------------------------------------------------------
  function setState(s) { g.state = s; g.stateT = 0; UI()?.state?.(s, g); A()?.state?.(s); }
  g.start = () => { if (g.state === 'play') return; A()?.unlock?.(); if (g.state === 'over') { restart(++seed, g.best < 700); cam.reset(); cam.blend = 1; for (let i = 0; i < 60; i++) stepCam(1 / 60); fade = .25; dead = 0; slowmo = 1; ctx.pipeline.reset = true; } else { replan(); P.launch = T.MOOR / T.ROLL0; cam.blend = 0; } g.runs++; P.speed = 5; UI()?.coins?.(0, 0); g.newBest = g.newMost = g.beaten = false; g.lap = g.km = 0; g.zi = -1; g.coach = g.best < 700 && COACH.some(c => !learned.has(c[3])); lesson = null; ease = 1; setState('play'); };
  // the title drifts on for as long as he likes: plan the set pieces again from where the run really starts. The opening (and its boats) stays
  function replan() { const S = mod(P.s - boatFrame.position.z, LOOP), old = new Map(level.boats.map(t => [t.id, t])), oldO = new Map(level.obstacles.map(o => [o.id, o])); level.pickups.forEach(dropPick); level.reset(level.seed, S); level.generate(AHEAD); for (const t of level.boats) { const q = old.get(t.id); if (q?.obj && q.s0 === t.s0 && q.lane === t.lane && q.cars === t.cars) { t.obj = q.obj; q.obj = null; } } for (const o of level.obstacles) { const q = oldO.get(o.id); if (q?.obj && q.s === o.s && q.x === o.x) { o.obj = q.obj; q.obj = null; } } old.forEach(dropBoat); oldO.forEach(dropObst); P.reset(); rolled = 0; }
  // after a pause time comes back slowly, so that nobody is thrown into a jump
  g.togglePause = (v = !g.paused) => { if (g.state !== 'play') v = false; if (v === g.paused) return; g.paused = v; if (!v) { slowmo = .1; thaw = 3.4; } UI()?.pause?.(v); A()?.pause?.(v); };
  g.onInput = a => {
    if (a === 'pause') return g.togglePause(); if (a === 'mute') return UI()?.mute?.(A()?.toggleMute?.()); if (a === 'full') return UI()?.full?.();
    if (a === 'go') return g.state === 'play' ? undefined : g.start();      // the buttons on the title and on the end panel
    if (a === 'restart') { if (g.state === 'title') return; g.togglePause(false); if (g.state === 'play') { g.state = 'over'; g.stateT = 9; } return g.start(); }
    // on the end panel: a late jump, slide or swipe belongs to the run that is over, and nothing counts before the result can be read
    if (g.state === 'over') { if (g.stateT > REST + (/^(left|right|jump|slide)$/.test(a) ? .7 : .25)) g.start(); return; } if (a === 'any') return; if (g.paused) { g.togglePause(false); return; }
    if (a === 'tap' || a === 'space') a = g.state === 'play' ? 'jump' : 'start'; if (g.state === 'title') { if (a === 'start' || a === 'jump') g.start(); return; }
    if (a !== 'start' && !g.auto) P.input(a);
  };
  if (!ctx.manual) { bindInput(ctx, g.onInput); document.addEventListener('visibilitychange', () => document.hidden && g.togglePause(true)); addEventListener('blur', () => g.state === 'play' && g.togglePause(true)); }
  g.onReady = () => { booted = true; if (g.state === 'title') { UI()?.state?.('title', g); if (!ctx.manual) g.crane = 0; } };
  g.toTitle = S => { restart(level.seed); if (S !== undefined) { frameTo(-S); P.S = S; } mods.runner?.seek?.(); cam.reset(); g.auto = false; g.paused = false; dead = 0; fade = .2; setState('title'); g.crane = 99; frameCamera(0); ctx.pipeline.reset = true; };
  g.demo = v => { g.auto = v; };
  // called around the warm-up frames: everything that is only needed later is drawn once now, so that its shader is ready
  let warm = null; g.warm = v => { if (v) { warm = (mods.props ? ['bolt', 'shield'] : []).map((t, i) => { const m = pickOf(t); m.position.set(i - .5, ROOF + 1, -P.s - 6); return m; }); mods.props?.dust?.(worldPos(), 1); mods.props?.burst?.(worldPos(ROOF + 1), runVel, 4); } else if (warm) { for (const m of warm) unpick(m); warm = null; clear(); mods.props?.seek?.(); const b = booted; booted = false; sync(); booted = b; } };
  const zoneOf = S => ZONES.findIndex(z => S >= z.s0 && S < z.s1);
  // used by tools/shot.mjs: put the game, already running on autopilot, at ring position S
  g.seek = S => {
    g.auto = true; g.state = 'play'; UI()?.state?.('play', g); S = mod(S, LOOP); clear(); level.reset(SHOW, S - 230, { open: false }); P.reset(); rolled = 0; bot.reset(); P.coins = 42; P.speed = T.RUN0; cam.reset(); cam.blend = 1; frameTo(-S);
    for (let i = 0; i < 2400 && P.S < S; i++) { level.generate(P.s + AHEAD); bot.update(P, level); P.step(1 / 60); prune(); if (P.S > S - 90) { view.vx = (P.x - lastX) * 60; stepCam(1 / 60); } lastX = P.x; }
    P.rolled = 0; rolled = 0; frameTo(-S); lastY = P.y; st.time = 0; fade = 1; slowmo = 1; g.zi = zoneOf(S); UI()?.zone?.(ZONES[g.zi], true); const b = booted; booted = false; sync(); booted = b; frameCamera(0); UI()?.coins?.(P.coins, 0); };

  // --- camera ---------------------------------------------------------------------------------------------------------------
  function stepCam(dt) {
    const o = view, S = mod(P.S, LOOP), ln = P.laneAt(P.x), roof = level.roofAt(ln, P.s), v = Math.max(P.speed, 8); let d = roof ? roof.s1 - P.s : 0, under = false, over = false, low = 0;
    for (const q of level.obstacles) { const r = q.s - P.s; if (q.lane === ln && r > -.5 && r < d) d = r; if (q.type === 'lintel' && !q.hit && Math.abs(P.x - q.x) < 1.9 && r < .8 && r > -cam.out.dz - .8) under = true; if (q.type === 'cargo' && !q.hit && Math.abs(P.x - q.x) < 1.9 && r < .3 && r > -cam.out.dz - .9) over = true;
      if (P.dead && q.type === 'lintel' && q.obj && r < -.25 && r > -cam.out.dz - 1.6 && Math.abs(P.x - q.x) < 3.6) q.obj.visible = false; }      // he is out just behind a crossbar: the camera falls back through it, and a beam across the last picture would hide him
   
    for (const [a, b] of LOW) low = Math.max(low, smooth(a, a + 14, S) * (1 - smooth(b, b + 14, S)));
    o.dt = dt; o.aspect = camera.aspect; o.calm = calm.matches; o.low = low; o.clear = d / v; o.under = under && P.y < ROOF + 1; o.over = over; o.phase = mods.runner?.anim?.phase ?? 0; return cam.update(P, o);
  }
  function frameCamera(dt) {
    const q = stepCam(dt); if (cam.blend < 1) cam.title(P, camera.aspect, g.time, calm.matches, g.crane); const rz = boatFrame.position.z - P.s;
    camera.fov = q.fov; camera.position.set(q.x, q.y, rz + q.dz); camera.rotation.set(q.pitch * DEG, q.yaw * DEG, q.roll * DEG, 'YXZ');
  }

  // --- main tick ------------------------------------------------------------------------------------------------------------
  let lastX = 0, lastY = 0, lastZ = 0; g.time = 0;
  g.update = (dt, time) => {
    if (g.paused) dt = 0; g.time += dt; g.stateT += dt; st.time = g.time; const real = dt; slowmo = damp(slowmo, g.state === 'over' ? 1 : ease, g.state === 'over' ? 1.6 : thaw, real); if (slowmo > .97) thaw = 7; dt *= slowmo;
    const pz0 = boatFrame.position.z - P.s;
    if (g.state === 'play' || g.state === 'over') { if (cam.blend < 1) cam.blend = Math.min(1, cam.blend + real / 1.15);
      // whole steps of 1/120 s and one short one for the rest: the runner is exactly where the clock says at 30, 60, 75, 120 or 144 Hz, without judder
      for (let left = Math.min(dt, .1), n = 0; left > 1e-6 && n < 16; n++) { const h = Math.min(left, STEP); left -= h; if (g.auto && !P.dead) bot.update(P, level); P.step(h); } }
    else { P.rolled += T.MOOR * dt; g.crane += real; }
    ctx.moveBoatFrame(boatFrame.position.z - (P.rolled - rolled)); rolled = P.rolled; sync(); g.dist = P.s;
    // runner
    const rz = boatFrame.position.z - P.s, inv = dt > 1e-6 ? 1 / dt : 0; const x = P.x, y = P.y; runVel.set((x - lastX) * inv, (y - lastY) * inv, (rz - pz0) * inv); if (Math.abs(runVel.x) > 60) runVel.x = 0; if (Math.abs(runVel.y) > 60) runVel.y = 0; view.vx = runVel.x; lastX = x; lastY = y;
    const R = mods.runner; st.state = g.state === 'title' ? 'idle' : P.state; st.phaseT = g.state === 'title' ? g.time : P.stT; st.speed = g.state === 'title' ? 0 : P.speed; st.vy = P.vy; st.lean = damp(st.lean, clamp(runVel.x / 14, -1, 1), 14, dt); st.side = P.laneT < 1 ? P.side : 0; st.inv = P.inv; st.onBed = P.onBed; glow = damp(glow, P.shield && !P.dead ? 1 : 0, 5, real); st.glow = glow; st.bolt = P.bolt > 0 ? Math.min(1, P.bolt * 1.5) : 0;
    if (R) { R.group.position.set(x, y - P.rise, rz); R.group.visible = !(P.inv > 0 && P.inv < T.INVULN - .6 && !P.dead && Math.floor(P.inv * 11) % 2 === 0); R.update(dt, st); }
    // footsteps: heard when the drawn foot comes down (anim.phase 0 = right, .5 = left; a little early, because sound cards are late)
    if (R?.anim) { const f = Math.floor((R.anim.phase + .045) * 2) % 2; if (f !== foot) { foot = f; if (g.state === 'play' && P.grounded && (P.state === 'run' || P.state === 'land') && P.stT > .1 && dt > 0) { A()?.sfx?.('step', P.onBed ? 1 : 0, f ? -1 : 1); const c = R.feet?.[f]; mods.props?.dust?.(c || worldPos(), P.onBed ? .2 : .12); } } }
    if (P.slideT > 0 && P.grounded) { slideFx -= dt; if (slideFx <= 0 && P.stT > .1) { slideFx = .055; const c = R?.touch, f = mods.props; if (c && f?.sparks) { heel = !heel; f.sparks(heel ? c.heel : c.hand, heel ? .5 : .2, heel ? -c.side : c.side); if (heel) f.dust(c.heel, .34); } } }      // a few sparks, at the heel and at the hand that touch the roof
    for (let i = falling.length - 1; i >= 0; i--) { const o = falling[i]; o.fall += dt; if (o.obj) { o.obj.rotation.x = -Math.min(1.45, o.fall * o.fall * 18); o.obj.position.z = -o.s - Math.min(1.6, o.fall * 5); o.obj.updateMatrix(); } if (!o.obj || o.fall > .6) falling.splice(i, 1); }
    mods.props?.coins?.(level.coins, g.time);
    // screen
    flash = Math.max(0, flash - real * 2.6); dead = damp(dead, g.state === 'over' ? 1 : 0, g.state === 'over' ? 2.2 : 8, real); const pp = ctx.pipeline.pp; pp.flash = flash * .22; pp.dead = dead * .5; pp.sat = 1 + (P.bolt > 0 ? .1 : 0); pp.blur = 1 + (P.bolt > 0 ? .4 : 0); fade = Math.min(1, fade + real * 3.6); pp.tint.setScalar(fade * fade * (3 - 2 * fade));
    if (g.state === 'over' && !g.scored && g.stateT > REST) { g.scored = true; if (P.s > g.best) { g.best = Math.floor(P.s); g.newBest = true; keep('hikyaku-best', g.best); } if (P.taken > g.most) { g.newMost = g.most > 0; keep('hikyaku-most', g.most = P.taken); } UI()?.over?.({ taken: P.taken, dist: Math.floor(P.s), best: g.best, newBest: g.newBest, most: g.most, newMost: g.newMost, price: g.price, had: g.had }); } if (g.state !== 'over') g.scored = false;
    // messages by place, warning when the next hit cannot be paid, hints, milestones
    const cs = mod(-rz, LOOP), zi = zoneOf(cs); if (g.state === 'play') { if (zi !== g.zi) { g.zi = zi; UI()?.zone?.(ZONES[zi]); } UI()?.power?.(P.bolt / 6.5, P.shield); const low = P.s > 90 && !P.shield && P.coins < hitCost(P.s); if (low !== danger) UI()?.danger?.(danger = low); if (!g.auto) { teach(); marks(); } }
    A()?.update?.(real, { S: cs, zone: ZONES[zi]?.id, speed: P.speed + P.roll, playing: g.state === 'play', dead: P.dead, bolt: P.bolt > 0, dist: P.s, beside: beside() });
    frameCamera(real);
  };
  // how much of an oncoming boat of other people is next to him (0..1), and at which side: for the sound of it rushing past
  const by = { k: 0, x: 0, v: 0 }; function beside() { by.k = 0; const o = mods.boats?.outer, L = mods.boats?.length; if (o) for (const l of o) if (l.dir < 0) for (const t of l.boats) { const len = L(t.cars), k = smooth(26, 2, t.d) * smooth(-len - 12, -len + 4, t.d); if (k > by.k) { by.k = k; by.x = l.x - P.x; by.v = P.speed + P.roll - l.v; } } return by; }
  g.shift = dz => { if (mods.runner) mods.runner.group.position.z += dz; if (g.state === 'play' && P.s > 200) { UI()?.lap?.(++g.lap); A()?.sfx?.('lap', g.lap); mods.weather?.salute?.(g.lap % 4 ? 5 : 10); } };
  titleLanterns(ctx); sync(); frameTo(-20); P.S = 20; lastX = P.x; lastY = P.y; frameCamera(0);
  return g;
}
