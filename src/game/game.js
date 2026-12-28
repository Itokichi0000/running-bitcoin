// ---------------------------------------------------------------------------
// Game director: states (title -> play -> over), input, level visuals, camera, effects, messages.
// Frames of reference: the lanes live in ctx.boatFrame (it drifts down the canal), the runner moves inside it.
//   Title: the chains come to rest at the quay (title.js drift); who touches him there, where he waits and where the camera stands is the business of title.js (g.stage). Start: they cast off and gather way. A hit that he cannot pay for: his spring runs down, he sits down, and after REST seconds the result comes.
//   The light belongs to the place (gfx/daylight.js), nothing here changes it. Pickups and obstacles come from props.js, fireworks at the lap line from weather.js (salute).
//
// ctx.mods.game   for the builders of zones, sound and effects (read only):
//   state 'title'|'play'|'over'   lap  finished laps of this run (lap % 4 === 3: the year that ends in the halving)   zi  index into ZONES   dist  metres of this run   paused   auto
//   player  { x, y, s, S, speed, coins, combo, bolt, shield, dead .. } (player.js)      level  { boats, obstacles, coins, pickups } (level.js)
//   camera  chase: never above y 7.7, title: up to 12 m above the water between S 0 and 60. LOW (below) = the show places, where it goes down and he runs against the sky
//   step    the step of the difficulty he is on (tuning.js STEPS), high: the highest ever
//   stage   the title: view(name), go(place), wear(coat), poke(part) (title.js)      book  records, coats, places (book.js)      menu()  back to the title from the pause and from the end panel
//   dress(fast)  he puts on what the book says he wears (clothes and things)      paid  coins of this run that are in the money box already, earned { sum, bonus } what they came to
//   buzz(kind)  'light' 'medium' 'heavy' 'over': what the hand feels (input.js)      forget()  records, what he has learned and the book are empty again (settings)
//   for stills: show(kind, S, tau, { at, free, lane }) one kind of obstacle, seek(S, at), toTitle(S) title at ring position S, crane = seconds since the title began (0: above the roofs, 9: behind his shoulders), seek(S) running on autopilot at S, togglePause(v), start()
//   loose = true: the autopilot takes its hands off (films: he shall run into something)
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { BOAT, LANES, ZONES, INDOOR, named } from '../config.js';
import { DEG, mod, damp, clamp, sat, smooth } from '../util.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { Bot } from './bot.js';
import { ChaseCam } from './camera.js';
import { T, runSpeed, stepAt, STEPS } from './tuning.js';
import { bindInput, buzz } from './input.js';
import { SET } from './settings.js';
import { Events } from './props_ev.js';
import { BARE } from './props_far.js';
import { titleLanterns } from '../ui/lanterns.js';
import { Book } from './book.js';
import { PLAIN, ARTS, kitOf } from './goods.js';
import { Stage, drift, DRIFT, spotOf, placeS, zoneId } from './title.js';
import { course } from '../course.js';

const ROOF = BOAT.ROOF_Y, AHEAD = 430, STEP = 1 / 120;
// long clear roofs at the show places: the camera goes down and lets him run against the sky (metres on the ring; fades in and out over 14 m). Not in the city of the last night: from below, his hat and shoulders stand exactly
// in the band of lanterns and signs and are lost; from above they have the dark roof behind them
const LOW = [[1070, 1190]];
// seconds from the last hit to the panel: he slows down, his glow fades, he sits down, one last gear clicks (runner state 'dead'). Keys that belong to running count a little later than the others
const REST = 1.9;
// the layout used for stills: free of obstacles right in front of him at the usual places
const SHOW = 664;
// what a first-time player is shown on the taught opening (level.js): seen from, works at once from (there it lights up, and time slows a little until he has done it), too late from, what.
// Each one is shown until he has got through it once without a hit (kept in the browser)
const COACH = [[27, 36.8, 46, 'jump'], [50, 54, 73, 'right'], [76, 85, 94, 'slide'], [101, 106, 126, 'left'], [151, 161.8, 169.5, 'gap']], DOES = { jump: 'jump', gap: 'jump', slide: 'slide' };
export default function build(ctx) {
  const { camera, mods, boatFrame } = ctx; const A = () => mods.audio, UI = () => mods.ui;
  const v3 = new THREE.Vector3(), runVel = new THREE.Vector3(), hitPos = new THREE.Vector3(); let seed = (Date.now() % 1e6) | 0; const calm = matchMedia('(prefers-reduced-motion: reduce)'), soft = () => calm.matches || !SET.shake;      // soft: no shaking, no flashes, no slow motion at a blow (the system or the settings ask for it)
  const level = new Level(ctx.manual ? 7 : seed), P = new Player(level, onEvent), bot = new Bot();
  const g = { state: 'title', stateT: 0, player: P, level, auto: false, best: 0, dist: 0, step: 1, high: 1, lap: 0, paused: false, runs: 0, most: 0, zi: -1, crane: 99, paid: 0, earned: null }, learned = new Set();
  try { g.best = +localStorage.getItem('hikyaku-best') || 0; g.most = +localStorage.getItem('hikyaku-most') || 0; g.high = Math.max(1, +localStorage.getItem('hikyaku-step') || 1, stepAt(g.best)); for (const k of (localStorage.getItem('hikyaku-learned') || '').split(',')) if (k) learned.add(k); } catch {}
  // top: a record in the storage only ever grows, whatever a second tab with an older memory has to say
  const keep = (k, v) => { try { localStorage.setItem(k, v); } catch {} }, top = (k, v) => { try { if (!(+localStorage.getItem(k) >= v)) keep(k, v); } catch {} }, learn = k => { if (!learned.has(k)) { learned.add(k); keep('hikyaku-learned', [...learned].join()); } };
  const st = { state: 'idle', phaseT: 0, speed: 0, vy: 0, vel: runVel, lean: 0, side: 0, time: 0 };
  const cam = new ChaseCam(), view = { dt: 0, aspect: 16 / 9, calm: soft(), vx: 0, low: 0, clear: 9, under: false, phase: 0 };
  let slowmo = 1, stop = 0, flash = 0, fade = 1, foot = 0, slideFx = 0, heel = false, dead = 0, rolled = 0, thaw = 7, danger = false, ease = 1, lesson = null, lit = false, did = false, hits0 = 0;
  let opened = true, taught = true, moored = 0, going = null; const been = new Set();      // opened: the level starts with the taught opening; taught: the title asks for it; moored: s since the boats came to rest here; going: the picture goes dark, then this is done; been: zones of this run

  // --- pickups: 'bolt' = thunder drum (magnet and speed), 'shield' = charm with a key (takes one hit). Modelled and pooled by props.js: pickup(type), release(o) -------------
  const pickOf = t => { const m = mods.props.pickup(t); boatFrame.add(m); return m; }, unpick = m => mods.props.release(m);

  // --- level visuals ----------------------------------------------------------------------------------------------------
  const dropBoat = t => { if (t.obj) { mods.boats?.release(t.obj); t.obj = null; } }, dropObst = o => { if (o.obj) { mods.props?.release(o.obj); o.obj = null; } }, dropPick = p => { if (p.obj) { unpick(p.obj); p.obj = null; } }, dropSoft = dropObst;
  function place(o, x, y, s) { o.position.set(x, y, -s); o.updateMatrix(); boatFrame.add(o); o.updateMatrixWorld(true); }
  // prune() forgets pickups that were taken or missed without telling anybody: their meshes go back to the pool first, or they would hang in the boat frame for ever
  function prune() { const s = P.s - 34; for (const p of level.pickups) if (p.taken || p.s < s) dropPick(p); level.prune(s, dropBoat, dropObst, dropSoft); }
  function sync() {
    level.generate(P.s + AHEAD); prune(); let made = 0;
    if (mods.boats) for (const t of level.boats) if (!t.obj && t.s0 < P.s + AHEAD && made < 3) { t.obj = mods.boats.acquire({ cars: t.cars, line: t.line, kind: t.kind, seed: t.seed }); place(t.obj, LANES[t.lane], 0, t.s0); if (booted) made++; }
    // machines (o.ev) are drawn by props_ev.js: here they only get what stands still. Snow and dragon come out of the sky and have nothing of the kind
    if (mods.props) { const X = mods.props; for (const o of level.obstacles) if (!o.obj && !o.bare && o.s < P.s + AHEAD) { if (BARE.has(o.ev)) { o.bare = true; continue; } const S = course.S(o.s - boatFrame.position.z); if (o.kind) { const m = X.special(o, S); if (!m) { o.bare = true; continue; } o.obj = m; place(m, o.x, ROOF, o.s); continue; } o.obj = o.ev ? X.event(o.ev, o.lane ? 1 : -1) : o.type === 'lintel' ? X.lintel(o.seed, S) : X.cargo(o.seed, S); place(o.obj, o.x, ROOF, o.s); }
      for (const o of level.soft) if (o.kind === 'lamp' && !o.obj && o.s < P.s + 140) { o.obj = X.event('lamp'); place(o.obj, o.x, ROOF, o.s); }
      X.slip.off = 0; for (const t of level.boats) if (t.brk && t.obj) { const off = Events.shift(t, P), p = t.obj.position; if (off <= 0 && t.off === 0) continue; t.off = Math.max(0, off); X.slip.a = t.s0 - .5; X.slip.b = t.s1; X.slip.off = t.off; p.z = -(t.s0 - t.off); t.obj.updateMatrix(); t.obj.updateMatrixWorld(true); for (const o of level.obstacles) if (o.obj && o.lane === t.lane && o.s > t.s0 && o.s < t.s1) { o.obj.position.z = -(o.s - t.off); o.obj.updateMatrix(); o.obj.updateMatrixWorld(true); } } }      // the boat that breaks away

    for (const p of level.pickups) { if (!p.obj && p.s < P.s + 300 && mods.props) p.obj = pickOf(p.type); if (p.obj) { p.obj.position.set(p.x, p.y + Math.sin(st.time * 3) * .08, -p.s); p.obj.rotation.y = st.time * 2.2; } }
  }
  let booted = false;
  // --- the first run: hints that follow what he does --------------------------------------------------------------------------
  function teach() {
    let c = null; if (g.coach) { for (const q of COACH) if (P.s > q[0] && P.s < q[2] && !learned.has(q[3])) c = q; if (P.s > 180) g.coach = false; }
    if (c !== lesson) { if (lesson && did && P.hits === hits0) learn(lesson[3]); lesson = c; lit = false; did = !!c && reached(c[3]); hits0 = P.hits; UI()?.hint?.(c && !did ? c[3] : null); }
    if (lesson && !did) { if (!lit && P.s > lesson[1]) { lit = true; UI()?.hint?.('now'); } if (reached(lesson[3])) { did = true; UI()?.hint?.('done'); } } ease = lit && !did && P.hits === hits0 && !calm.matches ? .62 : 1; if (g.coach && lesson) return;
    // the machines on the way (props_ev.js): each is explained once, in the moment it moves, and time slows a little until he has met it
    let o = meet?.o; if (o && (o.s < P.s - .5 || P.hits !== meet.hits)) { if (P.hits === meet.hits) learn('ev-' + meet.k); if (!meet.did) UI()?.hint?.(null); meet = o = null; }
    if (!o) { for (const q of level.obstacles) if ((q.ev || q.kind) && !q.hit && Math.abs(q.x - P.x) < 1.9 && near(q.s)) o = q; for (const t of level.boats) if (t.brk && t.lane === P.laneAt(P.x) && near(t.brk.e)) o = { ev: 'snap', s: t.brk.e }; const k = o && (o.ev || (o.kind === 'row' ? 'row-' + o.type : o.kind)); if (o && !learned.has('ev-' + k)) { meet = { o, k, act: ACT[k], lane: P.lane, hits: P.hits, did: false, lit: false }; UI()?.hint?.(meet.act); } }
    if (meet && !meet.did) { const d = (meet.o.s - P.s) / P.speed; if (!meet.lit && d < 1.0) { meet.lit = true; UI()?.hint?.('now'); } if (P.lane !== meet.lane) { meet.did = true; UI()?.hint?.('done'); } if (!calm.matches && !meet.did) ease = Math.min(ease, .75); }
  }
  let meet = null; const ACT = { swing: 'slide', hammer: 'jump', grille: 'aside', snow: 'jump', dragon: 'slide', snap: 'gap', stack: 'aside', roll: 'jump', 'row-lintel': 'slide', 'row-cargo': 'jump', top: 'aside', kasa: 'aside' }, near = s => s > P.s + 4 && s - P.s < P.speed * 2.1;
  const reached = k => (k === 'right' ? P.lane === 2 : k === 'left' && P.lane < 2);
  // the steps of the difficulty (tuning.js STEPS): the new number, and what comes with it. Quiet at the start of a run
  function climb() { const n = stepAt(P.s); if (n === g.step) return; const up = n > g.step; g.step = n; if (up && !ctx.manual && !g.book.keeps) stash(); UI()?.step?.(n, up && P.s > 60 ? STEPS[n - 1]?.[1] ?? null : undefined); if (up && P.s > 60) A()?.sfx?.('step up', n); }
  // milestones: the moment he passes his own record
  function marks() { if (!g.beaten && g.best > 250 && P.s > g.best) { g.beaten = true; UI()?.mark?.('best'); A()?.sfx?.('lap'); } }
  // --- what the pickups look like on him (shapes in props.js): lightning at his feet, a shell of gold around the holder of a charm that bursts when it takes the blow.
  // These write into the effects of this very frame, so they come after props.postUpdate (order in modules.js)
  // お盆 draws koban to him like the drum, only from nearer and more quietly
  let glow = 0, held = 0, broke = false;      // held: seconds since he took the charm. The gold lattice lies on him for a moment only and stays as a thin edge: at full strength for the whole run it made a man of wire out of him
  g.postUpdate = dt => {
    const X = mods.props, f = X?.fx, c = mods.runner?.feet; if (!f) return; if (g.paused) dt = 0;
    const has = P.shield && !P.dead && g.state === 'play', box = mods.runner?.mesh?.material?.uniforms?.uBox?.value; if (broke) { broke = false; X.shatter?.(worldPos()); } X.shield?.(worldPos(P.y - P.rise), has, dt); X.charm?.(box, has, g.time);
    // after a blow nothing can touch him for a moment. He stays in the picture all the time: his seams pulse, and the box that has been knocked loses sparks for a second
    if (P.inv > 0 && !P.dead && g.state === 'play' && dt > 0) { const w = Math.min(1, P.inv * 2); mods.runner?.flash?.((.35 + .65 * Math.max(0, Math.sin(P.inv * 19))) * w); if (box && P.inv > .4 && Math.random() < dt * 34) { const q = box[0], z = q.z - boatFrame.position.z; f.spawn(1, q.x + (Math.random() - .5) * .3, q.y - .1 + (Math.random() - .5) * .3, z + .2, (Math.random() - .5) * 2.4, .6 + Math.random() * 1.8, -P.speed * .72, .3 + Math.random() * .4, .009, .003, 24, 11, 2.6, 0, -9, 1); } }
    if (P.kit.art === 'tray' && P.bolt <= 0 && !P.dead && g.state === 'play' && dt > 0) for (const o of level.coins) { const d = o.s - P.s; if (o.taken || d > ARTS.tray.reach || d < -.6) continue; const dx = P.x - o.x, dy = P.y + .95 - o.y, l = Math.hypot(dx, dy, d) || 1; if (Math.abs(dx) > .3 && Math.abs(dx) < ARTS.tray.wide) f.put(1, o.x - dx / l * .3, o.y - dy / l * .3, -o.s - d / l * .3, .016, dx / l * 20, dy / l * 20, d / l * 20, 0, 3.4, 2.0, .6, 0); }
    if (c && P.bolt > 0 && !P.dead) { const on = Math.min(1, P.bolt); X.magnet?.(c, on, P.grounded ? P.y : -9, dt, P.speed);
      // coins that are on their way to him leave a streak
      for (const o of level.coins) { const d = o.s - P.s; if (o.taken || d > 11 || d < -.6) continue; const dx = P.x - o.x, dy = P.y + .95 - o.y, l = Math.hypot(dx, dy, d) || 1; if (Math.abs(dx) > .25) f.put(1, o.x - dx / l * .3, o.y - dy / l * .3, -o.s - d / l * .3, .02, dx / l * 26, dy / l * 26, d / l * 26, 0, 5 * on, 3 * on, .8 * on, 0); } }
    f.end();
  };
  function clear() { level.boats.forEach(dropBoat); level.obstacles.forEach(dropObst); level.pickups.forEach(dropPick); level.soft.forEach(dropSoft); }
  // a new run starts at the same place of the canal: only the boats under him are exchanged
  // where he is on the way (metres V of course.js; world z = -V)
  const here = () => mod(P.s - boatFrame.position.z, course.total);
  function restart(newSeed, open = true, V = here()) { opened = level.opened = open; clear(); level.reset(newSeed, V, { open }); P.reset(); rolled = 0; bot.reset(); mods.props?.seek?.(); frameTo(-V); const b = booted; booted = false; sync(); booted = b; lastX = P.x; lastY = P.y; }
  // put the boat frame so that the runner stands at world z
  function frameTo(z) { boatFrame.position.z = z + P.s; boatFrame.updateMatrix(); boatFrame.updateMatrixWorld(true); }

  // --- events from the physics --------------------------------------------------------------------------------------------
  const worldPos = (y = P.y) => v3.set(P.x, y, boatFrame.position.z - P.s);
  function onEvent(e, a, b) {
    const audio = A(), fx = mods.props; if (lesson && !did && lit && DOES[lesson[3]] === e) { did = true; UI()?.hint?.('done'); } else if (meet && !meet.did && meet.lit && DOES[meet.act] === e) { meet.did = true; UI()?.hint?.('done'); }
    if (e === 'coin') { audio?.coin?.(a); if (a && a % 8 === 0) buzz('light'); fx?.sparkle?.(worldPos(b.y).setZ(boatFrame.position.z - b.s)); UI()?.coins?.(P.coins, 1); }
    else if (e === 'jump') { audio?.sfx?.('jump', a ? 1 : 0); fx?.dust?.(worldPos(), .5); }
    else if (e === 'land') { audio?.sfx?.('land', sat(a / 16)); fx?.dust?.(worldPos(), sat(a / 14)); cam.land(a); if (a > 9) buzz('medium'); }
    else if (e === 'slide') audio?.sfx?.('slide'); else if (e === 'lane') audio?.sfx?.('lane', a); else if (e === 'pass') audio?.sfx?.('pass', a); else if (e === 'near') { audio?.sfx?.('near', a); cam.punch(1); buzz('medium'); UI()?.coins?.(P.coins, 1); UI()?.near?.(b); }
    else if (e === 'bump' || e === 'edge') { audio?.sfx?.('bump'); cam.shake = Math.max(cam.shake, e === 'bump' ? .4 : .12); }
    else if (e === 'hit' || e === 'shield' || e === 'dead' || e === 'rewind') { const hurt = e === 'hit' || e === 'rewind'; flash = soft() ? 0 : hurt ? .5 : .3; cam.shake = Math.max(cam.shake, .62); cam.hit(); stop = soft() ? 0 : .07; if (!soft()) slowmo = e === 'dead' ? .22 : .5; audio?.sfx?.(e, a); const n = hurt ? Math.min(14, a) : 0; if (n) { hitPos.copy(worldPos(P.y + 1.1)).z -= 1.9; fx?.burst?.(hitPos, runVel, n); }      // ahead of him: he stands dark against the flash and does not run into it before it has faded
      if (e === 'shield') broke = true; if (e === 'rewind') { UI()?.mark?.('rewind'); mods.runner?.rewind?.(); } if (e === 'hit' && !g.auto && !learned.has('cost')) { learn('cost'); UI()?.mark?.('cost'); } if (e === 'dead') { g.price = b; g.had = P.coins; } fx?.dust?.(worldPos(P.y + .8), 1); UI()?.coins?.(P.coins, -1, e === 'hit' ? a : 0); buzz(e === 'dead' ? 'over' : 'heavy'); if (e === 'dead') setState('over'); }
    else if (e === 'smash') fx?.smash?.(a, Math.max(12, P.speed));
    // the arts of the couriers
    else if (e === 'ram') { cam.shake = Math.max(cam.shake, .45); cam.punch(1.2); stop = soft() ? 0 : .045; audio?.sfx?.('ram'); fx?.sparkle?.(worldPos(P.y + .6), 3); fx?.dust?.(worldPos(), 1); UI()?.coins?.(P.coins, 1); UI()?.did?.('ram', a); buzz('heavy'); }
    else if (e === 'thread') { audio?.sfx?.('thread'); cam.punch(.6); buzz('light'); const f = fx?.fx; if (f) for (let i = 0; i < 16; i++) { const k = i % 4, x = P.x + (k - 1.5) * .17, y = P.y + .9 + Math.random() * .7; f.spawn(1, x, y, -P.s + (Math.random() - .5) * .2, (k - 1.5) * .5, 7 + Math.random() * 6, -P.speed, .24 + Math.random() * .22, .011, .003, 15, 1.3, .8, 0, 0, 2); } }
    else if (e === 'clock') { audio?.sfx?.('clock'); buzz('light'); slowmo = ARTS.clock.slow; thaw = 9; }
    else if (e === 'mend') { audio?.sfx?.('mend'); cam.shake = Math.max(cam.shake, .4); cam.hit(); flash = soft() ? 0 : .22; stop = soft() ? 0 : .06; mods.runner?.flash?.(2.2); broke = true; fx?.sparkle?.(worldPos(P.y + 1.1), 3); fx?.dust?.(worldPos(P.y + .8), 1); UI()?.did?.('mend'); buzz('heavy'); }
    else if (e === 'ready') audio?.sfx?.('ready', a);
    else if (e === 'spent') { fx?.sparkle?.(worldPos(P.y + 1.15).setZ(boatFrame.position.z - P.s + .3), 2); UI()?.power?.(P.bolt / P.kit.drum, false); }      // the charm he set out with has done its metres: a few sparks at the box, no word
    else if (e === 'touch') { audio?.sfx?.('touch', b); UI()?.coins?.(P.coins, 1); }
    else if (e === 'pickup') { audio?.sfx?.('pickup', a.type); fx?.sparkle?.(worldPos(a.y), 3); flash = soft() ? 0 : .18; cam.punch(1); UI()?.power?.(P.bolt / P.kit.drum, P.shield, a.type); }
  }

  // --- states --------------------------------------------------------------------------------------------------------------
  function setState(s) { g.state = s; g.stateT = 0; UI()?.state?.(s, g); A()?.state?.(s); awake(); }
  // our own app for the iPhone keeps the screen on while he runs
  let runs = false; function awake() { const v = g.state === 'play' && !g.paused; if (v === runs) return; runs = v; try { window.RBNative?.playing?.(v); } catch {} }
  g.buzz = buzz; g.forget = () => { g.best = g.most = 0; g.high = 1; learned.clear(); for (const k of ['best', 'most', 'step', 'learned']) try { localStorage.removeItem('hikyaku-' + k); } catch {} g.book.forget(); g.earned = null; g.paid = P.taken; g.dress(g.state !== 'title'); if (g.state === 'title') { const id = g.book.get('place'); if (Math.abs(stage.S - placeS(id)) > 1) going = () => settle(placeS(id), id); } };
  // clothes and things as the book has them. Tools look at him the way he was built
  g.dress = fast => stage.show(ctx.manual ? { coat: 'shu', head: '', box: '', side: '', neck: '', feet: '', who: ctx.who } : stage.own, fast);
  g.start = () => { if (g.state === 'play') return; if (g.state === 'over') finish(); g.scored = false; if (going) { going(); going = null; fade = .35; } A()?.unlock?.(); if (g.state === 'title') { stage.untry?.(true); stage.leave(); } P.kit = g.auto || ctx.manual ? PLAIN : g.book.kit(); g.paid = 0; g.earned = { sum: 0, bonus: 0 }; if (g.state === 'over') { if (!ctx.manual) g.dress(true); restart(++seed, g.best < 400); cam.reset(); cam.blend = 1; for (let i = 0; i < 60; i++) stepCam(1 / 60); fade = .25; dead = 0; slowmo = 1; ctx.pipeline.reset = true; } else { replan(); P.launch = T.MOOR / T.ROLL0; cam.blend = 0; } been.clear(); g.runs++; P.speed = 5; UI()?.coins?.(P.coins, 0); g.newBest = g.newMost = g.beaten = false; g.lap = 0; g.step = 1; UI()?.step?.(1); g.zi = -1; g.coach = opened && g.best < 700 && COACH.some(c => !learned.has(c[3])); lesson = meet = null; ease = 1; setState('play'); };
  // the title is planned for the spot where the boats come to rest. Whoever starts earlier: plan the set pieces again from where the run really starts. The opening (and its boats) stays
  function replan() { const V = here(), T = course.total; rolled = 0; opened = taught; if (Math.abs(mod(V - level.V0 + T / 2, T) - T / 2) < .5 && opened === level.opened) { P.reset(); return; } const old = new Map(level.boats.map(t => [t.id, t])), oldO = new Map(level.obstacles.map(o => [o.id, o])); level.pickups.forEach(dropPick); level.soft.forEach(dropSoft); level.reset(level.seed, V, { open: opened }); level.opened = opened; level.generate(AHEAD); for (const t of level.boats) { const q = old.get(t.id); if (q?.obj && q.s0 === t.s0 && q.lane === t.lane && q.cars === t.cars) { t.obj = q.obj; q.obj = null; } } for (const o of level.obstacles) { const q = oldO.get(o.id); if (q?.obj && q.s === o.s && q.x === o.x) { o.obj = q.obj; q.obj = null; } } old.forEach(dropBoat); oldO.forEach(dropObst); P.reset(); }
  // after a pause time comes back slowly, so that nobody is thrown into a jump
  g.togglePause = (v = !g.paused) => { if (g.state !== 'play') v = false; if (v === g.paused) return; g.paused = v; if (v && !ctx.manual) stash(); if (!v) { slowmo = .1; thaw = 3.4; } UI()?.pause?.(v); A()?.pause?.(v); awake(); };
  g.onInput = a => {
    if (a === 'options') { if (g.state === 'play') return g.togglePause(); a = 'start'; } if (a === 'pause') return g.togglePause(); if (a === 'mute') return UI()?.mute?.(A()?.toggleMute?.()); if (a === 'full') return UI()?.full?.();
    if (a === 'go') return g.state === 'play' ? undefined : g.start();      // the buttons on the title and on the end panel
    // again from the beginning: a run that is thrown away keeps its records, one that has just ended (he is still sitting down) counts as finished
    if (a === 'restart') { if (g.state === 'title') return; g.togglePause(false); if (g.state === 'play') { drop(); g.state = 'over'; g.stateT = 9; g.scored = true; } return g.start(); }
    // on the end panel: a late jump, slide or swipe belongs to the run that is over, and nothing counts before the result can be read
    if (g.state === 'over') { if (g.stateT > REST + (/^(left|right|jump|slide)$/.test(a) ? .7 : .25)) g.start(); return; } if (a === 'any') return; if (g.paused) { g.togglePause(false); return; }
    if (g.state === 'title') { if (a === 'start' || a === 'space') g.start(); return; } if (a === 'tap' || a === 'space') a = 'jump';      // on the title pointers and most keys go to title.js
    if (a !== 'start' && !g.auto) P.input(a);
  };
  g.onReady = () => { booted = true; if (g.state === 'title') { UI()?.state?.('title', g); stage.ready(); if (!ctx.manual) { g.crane = stage.spot.crane ? 0 : 99; fade = stage.spot.crane ? 1 : 0; } } };
  // the boats lie at S of the ring (V: this spot of the way, otherwise the first one) and drift to their rest from there; id: the place of the book, undefined: some spot for the tools
  function settle(S, id, V = course.first(S)) {
    if (ctx.daylight) ctx.daylight.turn = 0;      // a new year begins
    const place = id ?? zoneId(S), known = Math.abs(S - placeS(place)) < 1; taught = known ? !!spotOf(place).open && (place === 'spring' || g.best < 700) : true; P.kit = PLAIN; restart(id && !ctx.manual ? ++seed : level.seed, taught, V + DRIFT); frameTo(-V); P.S = V; moored = 0; cam.reset(); stage.at(S, known ? place : undefined);
    ctx.world.shift(); for (const k in mods) if (k !== 'game') mods[k]?.seek?.(S); g.crane = 99; stage.frame(camera.aspect); frameCamera(0); ctx.pipeline.reset = true;
  }
  g.toTitle = (S, id) => { const V = S === undefined ? here() : course.first(S); going = null; stage.reset(); if (!ctx.manual) g.dress(true); settle(course.S(V), id, V); g.auto = false; g.paused = false; dead = 0; slowmo = 1; stop = flash = 0; fade = .2; lesson = meet = null; ease = 1; setState('title'); };
  // a run that is thrown away does not count, but what he had is a record if it is one, the koban are his, and he knows the places now
  const drop = () => { records(); pay(); g.book.saw(been, bare()); }, bare = () => (P.kit === PLAIN && !g.auto ? P.s : 0);
  // everything he has collected in this run goes into the money box, not only what is left in his hand: nothing is lost but the run. Always just the part that is not in there yet: a page that goes away and comes back in the middle of a run goes on where it was. Never for the autopilot
  function pay() { if (g.auto) return null; const r = g.book.pay(P.taken - g.paid, g.paid), e = g.earned ||= { sum: 0, bonus: 0 }; g.paid = P.taken; e.sum += r.sum; e.bonus += r.bonus; return e; }
  g.menu = () => { if (g.state === 'title') return; if (g.state === 'play') drop(); else finish(); const id = g.book.get('place'); if (g.paused) { g.paused = false; UI()?.pause?.(false); A()?.pause?.(false); } UI()?.hint?.(null); UI()?.danger?.(danger = false); g.toTitle(placeS(id), id); fade = 0; };
  function records() { const q = { newHigh: g.step > g.high }; if (q.newHigh) top('hikyaku-step', g.high = g.step); if (P.s > g.best) { g.best = Math.floor(P.s); g.newBest = true; top('hikyaku-best', g.best); } if (P.taken > g.most) { g.newMost = g.most > 0; top('hikyaku-most', g.most = P.taken); } return q; }
  // the run is over, the result can be read
  // the page may never come back (closed, loaded again for another language, thrown out of a phone's memory): what this run has reached so far goes into the storage only, so that the end panel still knows a record when he does come back
  // the same while he is sitting down and the panel has not come yet, and in every pause: the settings load the page anew from there, and what is written into window.name while a page goes away comes too late for the next one (measured in Chrome: pagehide never, beforeunload only when the page itself loads anew). So without storage it is also done at every step of the difficulty
  function stash() { if (g.state === 'title' || g.scored) return; if (P.s > g.best) top('hikyaku-best', Math.floor(P.s)); if (P.taken > g.most) top('hikyaku-most', P.taken); if (g.step > g.high) top('hikyaku-step', g.step); pay(); g.book.saw(been, bare()); }
  // where he sat down, and how far it would have been to the next place
  function way() { const V = mod(level.city(P.s), course.total), k = zoneOf(course.S(V)), z = ZONES[k], n = (k + 1) % ZONES.length, to = ZONES[n]; if (!z) return null; const a = course.first(z.s0), e = course.end(z.s1); return { from: z.id, to: named(to, (ctx.daylight?.turn || 0) + (n ? 0 : 1)), left: Math.max(1, Math.ceil(e - V)), k: (V - a) / (e - a), seen: been.has(to.id) || g.book.d.seen.includes(to.id) }; }
  function finish() { if (g.scored) return; g.scored = true; const { newHigh } = records(), earned = pay(), kit = P.kit !== PLAIN, news = g.auto ? [] : g.book.ran({ m: Math.floor(P.s), c: P.taken, n: g.step, ids: [...been], k: kit }); UI()?.over?.({ taken: P.taken, dist: Math.floor(P.s), best: g.best, newBest: g.newBest, most: g.most, newMost: g.newMost, price: g.price, had: g.had, step: g.step, high: g.high, newHigh, news, earned, box: g.book.d.box, reach: g.book.reach(), kit, way: way() }); }
  g.demo = v => { g.auto = v; };
  // called around the warm-up frames: everything that is only needed later is drawn once now, so that its shader is ready
  let warm = null; g.warm = v => { if (v) { warm = (mods.props ? ['bolt', 'shield'] : []).map((t, i) => { const m = pickOf(t); m.position.set(i - .5, ROOF + 1, -P.s - 6); return m; }); mods.props?.dust?.(worldPos(), 1); mods.props?.burst?.(worldPos(ROOF + 1), runVel, 4); } else if (warm) { for (const m of warm) unpick(m); warm = null; clear(); mods.props?.seek?.(); const b = booted; booted = false; sync(); booted = b; } };
  const zoneOf = S => ZONES.findIndex(z => S >= z.s0 && S < z.s1);
  // used by tools/shot.mjs: put the game, already running on autopilot, at ring position S (where he passes it for the first time), goto: at the metre V of the way
  // at: metres that are behind him already, for the later steps of the difficulty; way: the seed of another course
  // who: with the art of this courier (for films and tests; who stands there is the business of runner.become)
  g.seek = (S, ...o) => g.goto(course.first(S), ...o);
  g.goto = (V, at = 0, way = SHOW, who = '') => {
    g.auto = true; g.state = 'play'; UI()?.state?.('play', g); V = mod(V, course.total); clear(); level.reset(way, V - 230, { open: false, at }); P.kit = who ? kitOf({}, who) : PLAIN; P.reset(); rolled = 0; bot.reset(); P.coins = 42; if (!at) P.speed = T.RUN0; cam.reset(); cam.blend = 1; frameTo(-V);
    for (let i = 0; i < 2400 && P.S < V; i++) { level.generate(P.s + AHEAD); bot.update(P, level); P.step(1 / 60); prune(); if (P.S > V - 90) { view.vx = (P.x - lastX) * 60; stepCam(1 / 60); } lastX = P.x; }
    P.rolled = 0; rolled = 0; frameTo(-V); lastY = P.y; st.time = 0; fade = 1; slowmo = 1; g.zi = zoneOf(course.S(V)); g.step = stepAt(P.s); UI()?.zone?.(ZONES[g.zi], true); UI()?.step?.(g.step); const b = booted; booted = false; sync(); booted = b; frameCamera(0); UI()?.coins?.(P.coins, 0); };

  // stills of one kind of obstacle (tuning.js STEPS): he runs on the middle one of three long roofs at ring position S, the first of them is tau seconds ahead. Then RB.step(1) .. as usual; free = true: nobody steers, he runs into it
  g.show = (kind, S = 120, tau = 1.5, { at = 0, free = false, lane = 1 } = {}) => {
    g.auto = false; g.state = 'play'; UI()?.state?.('play', g); clear(); level.reset(SHOW, course.first(S), { at, gallery: kind }); P.kit = PLAIN; P.reset(); rolled = 0; P.coins = 999; if (!free) P.inv = 1e9; P.lane = lane; P.x = LANES[lane]; P.speed = P.speed || T.RUN0; const s = at + Level.GALLERY - tau * runSpeed(at); P.s = s; P.S = level.city(s); frameTo(-mod(P.S, course.total)); cam.reset(); cam.blend = 1; lastX = P.x; lastY = P.y; for (let i = 0; i < 90; i++) stepCam(1 / 60); g.step = stepAt(P.s); g.zi = zoneOf(course.S(P.S)); UI()?.zone?.(ZONES[g.zi], true); UI()?.step?.(g.step); fade = 1; slowmo = 1; const b = booted; booted = false; sync(); booted = b; frameCamera(0); };

  // --- camera ---------------------------------------------------------------------------------------------------------------
  function stepCam(dt) {
    const o = view, S = course.S(P.S), ln = P.laneAt(P.x), roof = level.roofAt(ln, P.s), v = Math.max(P.speed, 8); let d = roof ? roof.s1 - P.s : 0, under = false, over = false, low = 0;
    for (const q of level.obstacles) { const r = q.s - P.s; if (q.lane === ln && r > -.5 && r < d) d = r; if (q.type === 'lintel' && !q.hit && Math.abs(P.x - q.x) < 1.9 && r < .8 && r > -cam.out.dz - .8) under = true; if (q.type === 'cargo' && !q.hit && Math.abs(P.x - q.x) < 1.9 && r < .3 && r > -cam.out.dz - .9) over = true;
      if (P.dead && q.type !== 'cargo' && q.obj && r < -.25 && r > -cam.out.dz - 1.6 && Math.abs(P.x - q.x) < 3.6) q.obj.visible = false; }      // he is out just behind a crossbar: the camera falls back through it, and a beam across the last picture would hide him
   
    if (P.dead && cam.side === 0) cam.side = endSide(); for (const [a, b] of LOW) low = Math.max(low, smooth(a, a + 14, S) * (1 - smooth(b, b + 14, S)));
    o.dt = dt; o.aspect = camera.aspect; o.calm = soft(); o.low = low; o.clear = d / v; o.under = under && P.y < ROOF + 1; o.over = over; o.phase = mods.runner?.anim?.phase ?? 0; return cam.update(P, o);
  }
  // the last picture is taken from beside him: from the side where nothing stands in the way. 2: neither is free, or he sits in the water or in front of a boat
  function endSide() { if (P.y < ROOF - .3) return 2; const free = d => { const x = P.x + d * 2.1; for (const q of level.obstacles) if (Math.abs(q.s - P.s) < 3.4 && Math.abs(q.x - x) < 2.3 && q.lane !== P.lane) return false; for (const t of level.boats) if (t.lane !== P.lane && Math.abs(LANES[t.lane] - x) < 1.9 && t.s0 > P.s - 5 && t.s0 < P.s + 1) return false; return true; }; return P.x > -1 ? (free(1) ? 1 : free(-1) ? -1 : 2) : free(-1) ? -1 : free(1) ? 1 : 2; }
  function frameCamera(dt) {
    const q = stepCam(dt); if (cam.blend < 1) cam.title(P, g.state === 'title' ? stage.frame(camera.aspect) : stage.pose, g.crane); const rz = boatFrame.position.z - P.s;
    camera.fov = q.fov; camera.position.set(q.x, q.y, rz + q.dz); camera.rotation.set(q.pitch * DEG, q.yaw * DEG, q.roll * DEG, 'YXZ');
  }

  // --- main tick ------------------------------------------------------------------------------------------------------------
  let lastX = 0, lastY = 0, lastZ = 0, hold = 0; g.time = 0;      // hold: time stands nearly still (刻をのばす), the colours go with it
  g.update = (dt, time) => {
    if (g.paused) dt = 0; g.time += dt; g.stateT += dt; st.time = g.time; const real = dt; slowmo = damp(slowmo, g.state === 'over' ? 1 : ease, g.state === 'over' ? 1.6 : thaw, real); if (slowmo > .97) thaw = 7; if (P.tick > 0 && g.state === 'play') slowmo = Math.min(slowmo, ARTS.clock.slow); hold = damp(hold, P.tick > 0 && g.state === 'play' ? 1 : 0, P.tick > 0 ? 26 : 6, real); dt *= slowmo; if (stop > 0) { stop -= real; dt *= .06; }
    const pz0 = boatFrame.position.z - P.s;
    if (g.state === 'play' || g.state === 'over') { if (cam.blend < 1) cam.blend = Math.min(1, cam.blend + real / 1.15);
      // whole steps of 1/120 s and one short one for the rest: the runner is exactly where the clock says at 30, 60, 75, 120 or 144 Hz, without judder
      for (let left = Math.min(dt, .1), n = 0; left > 1e-6 && n < 16; n++) { const h = Math.min(left, STEP); left -= h; if (g.auto && !g.loose && !P.dead) bot.update(P, level); P.step(h); } if (g.auto) g.paid = P.taken; }      // what the autopilot collects is nobody's
    else { moored += dt; P.rolled = drift(moored, calm.matches); g.crane += stage.hurry ? real * 4 : real; }
    ctx.moveBoatFrame(boatFrame.position.z - (P.rolled - rolled)); rolled = P.rolled; sync(); g.dist = P.s;
    if (g.state === 'title') stage.update(real); else if (stage.dim < 1) stage.dim = Math.min(1, stage.dim + real); stage.smoke(real);
    // runner
    const rz = boatFrame.position.z - P.s, inv = dt > 1e-6 ? 1 / dt : 0; const x = P.x, y = P.y; runVel.set((x - lastX) * inv, (y - lastY) * inv, (rz - pz0) * inv); if (Math.abs(runVel.x) > 60) runVel.x = 0; if (Math.abs(runVel.y) > 60) runVel.y = 0; view.vx = runVel.x; lastX = x; lastY = y;
    const R = mods.runner; st.state = g.state === 'title' ? 'idle' : P.state; st.phaseT = g.state === 'title' ? g.time : P.stT; st.speed = g.state === 'title' ? 0 : P.speed; st.vy = P.vy; st.lean = damp(st.lean, clamp(runVel.x / 14, -1, 1), 14, dt); st.side = P.laneT < 1 ? P.side : 0; st.inv = P.inv; st.onBed = P.onBed; held = P.shield && !P.dead ? held + real : 0; glow = damp(glow, held <= 0 ? 0 : held < .6 ? .6 : .07, 5, real); st.glow = glow; st.bolt = P.bolt > 0 ? Math.min(1, P.bolt * 1.5) * .5 : 0;
    if (R) { R.group.position.set(x, y - P.rise, rz); R.group.visible = true; R.update(dt, st); }
    // footsteps: heard when the drawn foot comes down (anim.phase 0 = right, .5 = left; a little early, because sound cards are late)
    if (R?.anim) { const f = Math.floor((R.anim.phase + .045) * 2) % 2; if (f !== foot) { foot = f; if (g.state === 'play' && P.grounded && (P.state === 'run' || P.state === 'land') && P.stT > .1 && dt > 0) { A()?.sfx?.('step', P.onBed ? 1 : 0, f ? -1 : 1); const c = R.feet?.[f]; mods.props?.dust?.(c || worldPos(), P.onBed ? .2 : .12); } } }
    if (P.slideT > 0 && P.grounded) { slideFx -= dt; if (slideFx <= 0 && P.stT > .1) { slideFx = .055; const c = R?.touch, f = mods.props; if (c && f?.sparks) { heel = !heel; f.sparks(heel ? c.heel : c.hand, heel ? .5 : .2, heel ? -c.side : c.side); if (heel) f.dust(c.heel, .34); } } }      // a few sparks, at the heel and at the hand that touch the roof
    mods.props?.coins?.(level.coins, g.time);
    // screen
    flash = Math.max(0, flash - real * 2.6); dead = damp(dead, g.state === 'over' ? 1 : 0, g.state === 'over' ? 2.2 : 8, real); const pp = ctx.pipeline.pp; pp.lens = g.state === 'over' ? 1 : stage.lens; pp.flash = flash * .22; pp.dead = dead * .5; pp.sat = 1 + (P.bolt > 0 ? .1 : 0) - .55 * hold; pp.blur = 1 + (P.bolt > 0 ? .4 : 0); if (going) { fade = Math.max(0, fade - real * 5); if (!fade) { const f = going; going = null; f(); } } else fade = Math.min(1, fade + real * 3.6); pp.tint.setScalar(fade * fade * (3 - 2 * fade) * stage.dim);
    if (g.state === 'over' && g.stateT > REST) finish(); if (g.state !== 'over') g.scored = false;
    // messages by place, warning when the next hit cannot be paid, hints, milestones
    const cs = course.sAt(rz), zi = zoneOf(cs); if (g.state === 'play') { year(); if (zi !== g.zi) { const id = ZONES[zi].id, first = !g.auto && !been.has(id) && !g.book.d.seen.includes(id); g.zi = zi; been.add(id); UI()?.zone?.(named(ZONES[zi], ctx.daylight?.turn), false, first); if (first) A()?.sfx?.('news'); } UI()?.power?.(P.bolt / P.kit.drum, P.shield); UI()?.art?.(P.kit.art, P.art, P.tick > 0); const low = P.s > 90 && !P.shield && !(P.kit.art === 'mend' && P.art >= 1) && P.spare < 0 && P.coins < P.cost(); if (low !== danger) UI()?.danger?.(danger = low); climb(); if (!g.auto) { teach(); marks(); } }
    A()?.update?.(real, { S: cs, flow: course.flow(-rz), hall: mod(course.end(INDOOR.S1) + rz, course.total), zone: ZONES[zi]?.id, speed: P.speed + P.roll, playing: g.state === 'play', dead: P.dead, bolt: P.bolt > 0, dist: P.s, step: g.step, beside: beside() });
    frameCamera(real);
  };
  // how much of an oncoming boat of other people is next to him (0..1), and at which side: for the sound of it rushing past
  const by = { k: 0, x: 0, v: 0 }; function beside() { by.k = 0; const o = mods.boats?.outer, L = mods.boats?.length; if (o) for (const l of o) if (l.dir < 0) for (const t of l.boats) { const len = L(t.cars), k = smooth(26, 2, t.d) * smooth(-len - 12, -len + 4, t.d); if (k > by.k) { by.k = k; by.x = l.x - P.x; by.v = P.speed + P.roll - l.v; } } return by; }
  g.shift = dz => { if (mods.runner) mods.runner.group.position.z += dz; };
  // a year is over: he has run through one of the two last gates (config.js YEAR)
  function year() { const n = level.lap(P.s - 5); if (n <= g.lap) return; g.lap = n; UI()?.lap?.(n); A()?.sfx?.('lap', n); mods.weather?.salute?.(n % 4 ? 5 : 10); }
  g.book = new Book(g); const stage = g.stage = new Stage(ctx, g, () => calm.matches, f => { going = f; }, settle); stage.lamp = titleLanterns(ctx);
  { const id = ctx.manual ? 'spring' : g.book.get('place'); g.dress(true); settle(placeS(id), id); }
  // a second tab has been shopping, or has emptied the book
  const refresh = () => { const was = JSON.stringify(stage.own); g.book.look(); if (g.state !== 'title') return; if (JSON.stringify(stage.own) !== was) { stage.tried = false; g.dress(); } UI()?.purse?.(); };      // what he was only trying on comes off with it (menu.js purse)
  if (!ctx.manual) { bindInput(ctx, g.onInput, stage); document.addEventListener('visibilitychange', () => { if (document.hidden) { stash(); g.togglePause(true); } else refresh(); }); addEventListener('pagehide', stash); if (!g.book.keeps) addEventListener('beforeunload', stash); addEventListener('storage', e => { if (!e.key || e.key === 'hikyaku-book') refresh(); }); addEventListener('blur', () => g.state === 'play' && g.togglePause(true)); }
  return g;
}
