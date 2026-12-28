// ---------------------------------------------------------------------------
// The title is a stage and ICHI plays on it: who pokes him gets an answer. This file is the director of that: pointers and keys on the title, which act he does, what the place answers, where the camera stands, where he waits.
//   Nothing in here runs during a run, and nothing in here can hold one up: leave() ends everything within one frame.
// ctx.mods.game.stage  (for the menu, ui/menu.js)
//   view(name)           'main' | 'wear' he turns round and faces us | 'place' from above, wide | 'book' a few steps further back, darker. .7 s, reduced motion: a cut. Which part of the window is free comes from ui.free()
//   go(id)               he waits at another place of the ring from now on (book.js PLACES), wear(id) puts a coat on. Both are kept in the book; false when it is still shut
//   show(outfit, fast)   whoever has to stand there stands there, dressed like this: the only door to runner.dress and runner.become. outfit = book.on() and who: another courier comes out of a puff of smoke (fast: without it), also in the middle of a run
//   try(outfit, view)    the outfitter's: he puts on what is not his yet and turns so that one sees it. outfit = complete (own and what is being tried), view 'front' | 'back' (three quarters from behind). The book knows nothing of it
//   untry(quiet)         he is back in what is his (book.on()); nothing happens when nothing was tried. quiet: at once and without a sound, a run begins
//   dress(view)          something of his own was put on or taken off, the book knows it already     bought(view, kind)   he has just been given something: he shows it, and a koban falls out of his box
//   say(key, now)        a line of ui/text.js SAYS on the slip beside his hat, on the bare title and at the outfitter's; now: even if another one still hangs there
//   poke(part, side)     as if somebody had touched him there: 'hat' 'face' 'box' 'key' 'arm' 'leg' 'scarf' 'body'
// for game.js:  on() does the title have the pointers and keys   ready() the page is up   update(dt) before the runner   frame(aspect) the framing of the title -> pose   leave() a run begins   reset() a cut to the title
//               dim 0..1 how bright the picture is   lens 0..1 how soft the far end is   hurry: the crane shot may come down faster, somebody is waiting
// for input.js: down move up cancel hover key stick
// What he can do is the doll's own business (runner_acts.js): act, look, face, hitTest. Angles turn like rotation.y: positive = to his left, the near side goes to the right of the picture.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { BOAT, LOOP, LANES, ZONES, INDOOR, waterHalf } from '../config.js';
import { mod, damp, clamp, sat, smooth, lerp } from '../util.js';
import { framing, seen, CRANE, CLOSE } from './camera.js';
import { Batch } from './boats_mat.js';
import { PLACES } from './book.js';
import { SLOTS } from './goods.js';
import { course } from '../course.js';

const ROOF = BOAT.ROOF_Y, TAU = Math.PI * 2;
// The boats still drift a little when the title comes up and come to rest DRIFT metres further on, with a slow surge of the water; there he waits for as long as you like. d(t) = metres since the title began
export const DRIFT = 7.2; export const drift = (t, calm) => { const k = 1 - Math.exp(-t / 9); return k * (DRIFT + (calm ? 0 : .32 * Math.sin(t * TAU / 17))); };
// What each place wants different. open: the taught opening of level.js fits here; crane: there is open sky for the crane shot of the first seconds; main, place, wear: added to the framings of camera.js (x, y, dz, pitch, yaw, fov; wear: degrees round him, height)
const SPOT = {
  spring: { open: true, crane: true },
  matsuri: { open: true },
  torii: { place: [0, -1.5, -1.5, 2.2, 0, 0] },      // under the beams of the gates
  gorge: { open: true },
};
export const spotOf = id => SPOT[id] || {}, placeS = id => (PLACES.find(p => p.id === id) || PLACES[0]).S;

// what he does when he is touched there: the first time, the second time ..; never the same act twice in a row
const ANSWER = { hat: ['bow', 'peek', 'step'], face: ['peek', 'wave', 'hop'], box: ['rattle', 'tug', 'rattle', 'spin'], key: ['wind', 'jog', 'spin'], arm: ['wave', 'present', 'step'], leg: ['hop', 'step', 'jog'], scarf: ['tug', 'spin', 'hop'], body: ['hop', 'peek', 'present', 'bow'] };
const FIRST = { hat: 'cloth', scarf: 'cloth', body: 'cloth', box: 'tick', key: 'key', arm: 'creak', leg: 'clack', face: 'tick' };      // what one hears the moment the finger touches
const ALONE = ['wave', 'hop', 'bow', 'peek', 'step', 'wind', 'jog'], QUIET = ['peek', 'bow'];      // by himself, when nobody comes; with reduced motion only the small ones
const LENS = { main: .36, book: .5, place: .12, wear: .55 };      // how soft the far end is (pipeline.js pp.lens): he stands out against it, but one still sees where he is, and the letters on the lanterns can be read
const TURN = 8, HOLD = .16, WAIT = 14, SAY = 4, SHOW = .55, BEHIND = .32;      // px until a touch is a drag, s until a finger that rests on him counts, s until he gets bored, s that a slip of paper stays, s that an act has at least before the next one cuts it off, the angle at which one sees his back and still a little of his face

export class Stage {
  // go(S, open): puts the title there within one frame (game.js); travel(fn): the picture goes dark, fn is called, it comes back
  constructor(ctx, g, calm, travel, settle) {
    Object.assign(this, { ctx, g, calm, travel, settle, dim: 1, lens: LENS.main, hurry: false, live: false, name: 'main', pose: { x: 0, y: 0, dz: 0, pitch: 0, yaw: 0, fov: 45 }, from: {}, vt: 1, free: { x0: 0, y0: 0, x1: 1, y1: 1 }, polled: 0, ang: 0, owe: 0, vel: 0, let: 9, wound: 0, tick: 0, tickT: 0,
      main: null, others: new Map(), pt: null, ptT: 0, neck: 1, idle: 0, next: WAIT, age: 0, hint: false, n: {}, part: '', last: '', acted: -9, taps: [], count: 0, sayT: 0, scene: -9, blown: -9, queue: [], greet: false, met: false, mets: 0, lamp: null, spot: SPOT.spring, S: 20, cur: '', side: 'front', tried: false, back: false, snap: 0, near: 'all', close: CLOSE.all.slice() });
    this.o = new THREE.Vector3(); this.d = new THREE.Vector3(); this.q = new THREE.Vector3(); this.goal = { x: 0, y: 0, dz: 0, pitch: 0, yaw: 0, fov: 45 }; this.koban = [];
    // the koban that fall out of his box: the coins of the run (props.js), same shape, same material, so nothing has to be compiled for them. One draw call, only while one is in the air
    const c = ctx.boatFrame.getObjectByName('coins'); if (c) { this.batch = new Batch(c.geometry, c.material, 8, { cast: true, noMirror: true, name: 'title-koban' }); ctx.boatFrame.add(this.batch.mesh); }
    const R = ctx.mods.runner; if (R) R.cue = (n, k = 1, part) => this.cue(n, k, part);
  }
  on() { return this.live && this.g.state === 'title'; }
  modal() { return !!this.ctx.mods.ui?.modal; }
  get open() { return this.name !== 'main'; }      // a panel of the menu lies open
  ready() { this.live = !this.ctx.manual; this.wake(); this.age = 0; }      // for the tools (stills, films) nothing happens by itself
  get P() { return this.g.player; }
  get z() { return this.ctx.boatFrame.position.z - this.P.s; }
  sfx(n, k, pan) { this.ctx.mods.audio?.sfx?.(n, k, pan); }
  wake() { this.idle = 0; this.next = WAIT; }

  // --- what the menu asks for --------------------------------------------------------------------------------------------------------
  view(name) { if (name === this.name) return; this.queue.length = 0; const wear = this.name === 'wear' || name === 'wear'; this.name = name; Object.assign(this.from, this.pose); this.vt = this.calm() ? 1 : 0; this.polled = 0; if (this.calm()) this.poll(1); if (name !== 'wear') { this.side = 'front'; this.back = false; } this.near = 'all'; if (wear) this.turn(); this.hush(); this.wake(); }
  // where he looks when nobody turns him: along the canal; at the outfitter's at us, or away from us when what he shows hangs on his back
  home() { const h = this.name !== 'wear' ? 0 : this.side === 'back' ? (this.near === 'head' ? .14 : BEHIND) : Math.PI; return Math.round((this.ang - h) / TAU) * TAU + h; }
  turn(side = this.side) { this.side = side === 'back' ? 'back' : 'front'; this.back = false; if (this.main?.turn) return; this.let = 9; this.vel = this.owe = this.wound = 0; this.ang = this.home(); this.ctx.mods.runner?.face?.(this.ang, this.calm() ? .02 : .62); }      // a hand that is turning him goes first
  // the camera goes up to the place on him where something has just been put on, and back again when it is bought, or gone
  focus(was, o) { const s = SLOTS.find(s => o[s] && o[s] !== was?.[s]); this.near = !s ? 'all' : s === 'head' || s === 'feet' ? s : 'back'; }
  // what the book says he looks like, and who he is
  get own() { const b = this.g.book; return { ...b.on(), who: b.get('who') }; }
  // どろん. The smoke is there at once; as soon as it is thick the one who is ready in it takes the place of the other. If he is not ready by then (a slow phone models him for half a second) the smoke stands and waits for him
  // fast: the clothes at once; still: the courier without smoke
  show({ who: id = 'ichi', ...o }, fast = false, then, still = fast) {
    const R = this.ctx.mods.runner; R?.dress?.(o, fast); if (!R?.become || (this.due ?? R.who) === id) return false; const n = this.swaps = (this.swaps || 0) + 1, was = this.fog; this.due = id;
    const fog = this.fog = { t: was && !was.done ? was.t : 0, k: 0, still, done: false, open: null }, gate = still ? null : new Promise(r => { fog.open = r; }); was?.open?.(); if (!still && !fog.t) this.sfx('doron', 1, this.pan());
    R.become(id, gate).then(ok => { if (n !== this.swaps) return; this.due = null; fog.done = true; fog.t = 0; if (!ok) return; if (!still) this.sfx('doron', .5, this.pan()); if (this.on()) { this.last = ''; this.turn(); then?.(); } }, () => { if (n === this.swaps) { this.due = null; fog.done = true; } }); return true;
  }
  // called in every frame, whatever the game does. In a run the smoke stays behind him like everything else
  smoke(dt) {
    const s = this.fog, f = this.ctx.mods.props?.fx; if (!s || s.still) return; s.t += dt; if (s.t > .16) s.open?.(); if (s.done && s.t > .10) { this.fog = null; return; } if (!f || !dt) return; if (!s.done && s.t > 2.5) return;
    const P = this.P, run = this.g.state === 'play' ? P.speed : 0, x = P.x, y = P.y, z = -P.s, few = this.calm() ? .5 : 1; for (s.k += dt * (s.t < .16 ? 520 : 150) * few; s.k > 1; s.k--) { const a = Math.random() * TAU, h = Math.random(), r = .12 + Math.random() * .34, v = .25 + Math.random() * .9; f.spawn(2, x + Math.cos(a) * r, y + .1 + h * 1.65, z + Math.sin(a) * r, Math.cos(a) * v, .15 + Math.random() * .5, Math.sin(a) * v - run, .55 + Math.random() * .5, .34, .80 + Math.random() * .3, Math.random(), Math.random(), 1, 1.5, .25, 2.4, Math.random() * 2 - 1); }
  }
  try(o, view) {
    const R = this.ctx.mods.runner, was = R?.outfit; this.tried = true; if (this.show(o, this.calm(), () => { this.act('bow'); this.say('hello', true); })) { this.near = 'all'; this.turn(view); this.wake(); return; }
    this.focus(was, o); this.sfx('doll cloth', .8, this.pan()); if (o.side === 'furin' && was?.side !== 'furin') this.sfx('furin', .5); if (o.feet === 'geta' && was?.feet !== 'geta') this.sfx('doll clack', .6, this.pan()); this.turn(view); this.wake(); }
  untry(quiet) { this.near = 'all'; if (!this.tried) return; this.tried = false; const other = this.show(this.own, !!quiet || this.calm(), null, this.calm()); if (quiet) return; if (!other) this.sfx('doll cloth', .5, this.pan()); this.back = true; }      // he turns round again in the next frame: until then it is known whether the sheet stays open
  dress(view) { this.tried = false; this.near = 'all'; const other = this.show(this.own, this.calm(), () => this.act('present')); this.turn(view); this.wake(); if (!other) { this.sfx('doll cloth', .7, this.pan()); this.act('present'); } }
  bought(view, kind) { this.near = 'all'; if (!this.tried || kind === 'who') this.show(this.own, true); this.tried = false; this.turn(view); this.wake(); this.act(kind === 'skill' || kind === 'who' ? 'hop' : 'present'); this.throw(); if (kind === 'who') this.say('hello', true); }      // what he has tried on he is wearing already, and other things may still be on trial
  wear(id) { const b = this.g.book, was = b.get('wear'); if (!b.set('wear', id)) return false; this.ctx.mods.runner?.wear?.(id); this.wake(); if (was !== id) this.act('present'); return true; }
  go(id) { const b = this.g.book; if (!b.open('place', id)) return false; const S = placeS(id), here = b.get('place') === id && Math.abs(this.S - S) < 1; b.set('place', id); this.wake(); if (!here) this.travel(() => this.settle(S, id)); return true; }
  // he has been put down somewhere: id = the place, or undefined for a spot that only the tools know
  at(S, id) { this.S = S; this.spot = id ? spotOf(id) : {}; this.cut(); }

  // --- pointers (input.js) -------------------------------------------------------------------------------------------------------------
  ray(x, y) { const c = this.ctx.camera, t = Math.tan(c.fov * Math.PI / 360); this.o.copy(c.position); this.d.set((x / innerWidth * 2 - 1) * t * c.aspect, (1 - y / innerHeight * 2) * t, -1).normalize().applyQuaternion(c.quaternion); return this.d; }
  hit(x, y) { this.ray(x, y); return this.ctx.mods.runner?.hitTest?.(this.o, this.d) || null; }
  hover(e) { if (!e) { this.pt = null; this.cursor(''); return; } this.pt = e.clientX; this.py = e.clientY; this.ptT = 6; if (e.timeStamp - (this.seenT || 0) > 70) { this.seenT = e.timeStamp; this.cursor(this.main ? 'grabbing' : this.hit(this.pt, this.py) ? 'grab' : ''); } }
  cursor(c) { if (c !== this.cur) { this.cur = c; const s = this.ctx.renderer.domElement.style; if (s) s.cursor = c; } }
  down(e) {
    const A = this.ctx.mods.audio; if (!A || A.context) A?.unlock?.(); else setTimeout(() => A.unlock?.(), 45);      // the first time the sound has to be set up, which takes a tenth of a second on a slow machine: his answer is on the screen before that. The lift of the finger does it too (audio.js wake), and what was to be heard meanwhile is made up for
    this.wake(); this.hurry = true; const h = this.hit(e.clientX, e.clientY), p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: 0, at: e.timeStamp, h: h && { part: h.part, side: h.side || 0 }, turn: false, done: false, v: 0 };
    this.pt = p.x; this.py = p.y; this.ptT = e.pointerType === 'touch' ? 1.6 : 6; if (h) { this.queue.length = 0; this.sfx('doll ' + (FIRST[h.part] || 'tick'), .55, this.pan()); this.push(h.part, h.side); this.g.buzz?.('light'); }      // in this very picture he gives way; what he does about it comes when the finger is lifted
    if (this.main) { if (h) { p.done = true; this.poke(h.part, h.side); } this.others.set(p.id, p); return; }      // a second finger pokes at once, the first one goes on turning him
    this.main = p; if (Math.abs(this.vel) > .1) { p.caught = Math.abs(this.vel) > 3; this.vel = 0; } if (h) this.cursor('grabbing');
  }
  move(e) {
    const p = this.main; if (!p || p.id !== e.pointerId) return; const dx = e.clientX - p.x, dt = Math.max(1, e.timeStamp - p.at) / 1000; this.pt = e.clientX; this.py = e.clientY; this.ptT = 1.6; if (!p.turn && Math.abs(e.clientX - p.x0) < TURN) { if (Math.abs(e.clientY - p.y0) > TURN * 3) p.far = true; return; }
    if (!p.turn) { p.turn = true; this.queue.length = 0; this.wound = 0; this.touched(); this.cursor('grabbing'); this.sfx('doll creak', .5, this.pan()); } const k = TAU / (.9 * Math.min(innerWidth, innerHeight)); p.x = e.clientX; p.y = e.clientY; p.at = e.timeStamp; const w = clamp(dx * k, -TAU, TAU); this.owe = clamp(this.owe + w, -9, 9); this.wound += w; p.v = lerp(p.v, clamp(w / dt, -22, 22), Math.min(1, dt * 22)); this.let = 0; this.wake();
  }
  up(e) {
    if (this.others.delete(e.pointerId)) return; const p = this.main; if (!p || p.id !== e.pointerId) return; this.main = null; this.cursor(e.pointerType === 'mouse' && p.h ? 'grab' : '');
    if (p.turn) { this.vel = e.timeStamp - p.at > 90 ? 0 : p.v; this.let = 0; return; } if (p.done || p.far) return; if (p.h) this.poke(p.h.part, p.h.side); else if (!p.caught) this.answer(p.x0, p.y0);
  }
  cancel(id) { if (this.others.delete(id)) return; if (this.main?.id === id) { this.main = null; this.let = 0; this.cursor(''); } }
  drop() { this.main = null; this.others.clear(); this.pt = null; this.vel = this.owe = 0; this.cursor(''); }
  stick(x) { this.wake(); this.touched(); this.vel = clamp(x, -1, 1) * 7; this.let = 0; }
  key(a) {
    const ui = this.ctx.mods.ui; this.wake(); if (a !== 'any' && ui?.key?.(a)) return; if (this.g.state !== 'title') { if (a === 'ok') this.g.onInput('start'); return; } if (this.modal()) return; if (a === 'ok') { this.g.start(); return; }      // the pause and the end panel come here with a gamepad
    if (a === 'left' || a === 'right') { if (this.open) return; this.ctx.mods.audio?.unlock?.(); this.touched(); this.vel = clamp(this.vel + (a === 'left' ? -4 : 4), -14, 14); this.let = 0; return; }
    if (a === 'any' && (this.name === 'main' || this.name === 'wear')) { this.ctx.mods.audio?.unlock?.(); const l = Object.keys(ANSWER).filter(k => k !== this.part), k = l[Math.random() * l.length | 0], s = Math.random() < .5 ? 1 : -1; this.push(k, s); this.poke(k, s); }
  }

  // --- his answers ---------------------------------------------------------------------------------------------------------------------------
  pan() { return clamp((this.P.x - this.pose.x) * .3, -1, 1); }
  touched() { const b = this.g.book; this.hurry = true; if (this.hint) { this.hint = false; this.ctx.mods.ui?.touchHint?.(false); } if (!b.d.touched) { b.touch(); this.sfx('doll hello', 1, this.pan()); } }
  push(part, side = 0) { const R = this.ctx.mods.runner; R?.nudge?.(part, side, this.calm() ? .35 : 1); R?.flash?.(.3); }
  poke(part, side = 0) {
    const g = this.g, now = g.time, R = this.ctx.mods.runner; this.wake(); const first = !this.count; this.touched(); this.count++; this.queue.length = 0; this.taps.push(now); while (this.taps.length && now - this.taps[0] > 4) this.taps.shift();
    if (this.taps.length >= 7) { this.taps.length = 0; this.act('dizzy'); this.sfx('doll dizzy', 1, this.pan()); this.say('dizzy', true); return; }
    if (R?.acting === 'dizzy' || (R?.acting && now - this.acted < SHOW)) { this.sfx('doll tick', .7, this.pan()); return; }      // he is just starting or cannot: the push itself is the answer
    // the first time since the page was opened, wherever it was: he stood there with his back to us and jumps. Then he looks who it was, then he remembers his manners
    if (first) this.greet = true; if (first && !this.open && Math.cos(this.ang) > 0) { this.act(this.calm() ? 'peek' : 'hop', side); this.queue.push(...(this.calm() ? ['bow'] : ['peek', 'bow'])); return; }
    if (part !== this.part || now - this.acted > 9) this.n[part] = 0; this.part = part; const l = ANSWER[part] || ANSWER.body, toUs = Math.cos(this.ang) < -.4; let a; for (let i = 0; i < l.length; i++) { a = l[this.n[part]++ % l.length]; if (toUs && a === 'peek') a = 'wave'; if (a !== this.last) break; }
    this.act(a, side); if (this.greet) this.hello(); else if (this.count % 3 === 0) this.say(a);
  }
  hello() { this.greet = false; this.say('hello', true); }
  act(name, side = 0) { this.last = name; this.acted = this.g.time; this.snap = name === 'present' && (this.ctx.mods.runner?.who ?? 'ichi') === 'ichi' && this.ctx.mods.runner?.outfit?.coat === 'shishi' ? .68 : 0; return this.ctx.mods.runner?.act?.(name, { side, k: 1 }); }
  say(key, now = false) { const who = this.ctx.mods.runner?.who; if (who && who !== 'ichi' && /^(hello|bow|present|tug)$/.test(key)) key = who; if (this.g.state !== 'title' || (this.open && this.name !== 'wear') || this.modal() || (!now && this.sayT > 0)) return; this.sayT = SAY; this.ctx.mods.ui?.says?.(key); }
  hush() { if (this.sayT > 0) { this.sayT = 0; this.ctx.mods.ui?.says?.(null); } if (this.hint) { this.hint = false; this.ctx.mods.ui?.touchHint?.(false); } }
  // the moments of an act that make a noise
  cue(name, k = 1) {
    if (this.g.state !== 'title') return; if (name === 'coin') { if (this.throw() && this.count > 1) this.say('coin'); this.sfx('doll coin', k, this.pan()); return; } this.sfx('doll ' + name, k, this.pan());
    if (name === 'thump' || (name === 'clack' && k > .75)) { const f = this.ctx.mods.props?.fx; if (f) for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, v = .5 + Math.random() * .7; f.spawn(2, this.P.x + Math.cos(a) * .22, ROOF + .06, -this.P.s + Math.sin(a) * .22, Math.cos(a) * v, .18, Math.sin(a) * v, .5 + Math.random() * .3, .06, .26, Math.random(), Math.random(), 0, .34 * k, 0, 3); } }
  }
  throw() {
    const V = this.ctx.mods.runner?.mesh?.material?.uniforms?.uBox?.value; if (!V || !this.batch) return false; if (this.koban.length >= 8) this.koban.shift(); const up = V[2], z0 = this.ctx.boatFrame.position.z, r = () => Math.random() - .5;
    this.koban.push({ t: 0, x: V[0].x + up.x * .25, y: V[0].y + up.y * .25, z: V[0].z + up.z * .25 - z0, vx: r() * 1.7, vy: 3.1 + Math.random() * .9, vz: .5 + Math.random() * 1.1, a: Math.random() * 6, wa: r() * 9, b: 0, wb: 9 + Math.random() * 9, n: 0, k: .52 }); return true;
  }
  toss(dt) {
    const K = this.koban, B = this.batch, f = this.ctx.mods.props?.fx, L = this.g.level; if (!B || (!K.length && !B.mesh.visible)) return; B.begin();
    for (let i = K.length - 1; i >= 0; i--) {
      const c = K[i], x = c.x, y = c.y, z = c.z; c.t += dt; c.vy -= 12.5 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.a += c.wa * dt; c.b += c.wb * dt; const half = (.31 * Math.abs(Math.cos(c.b)) + .03) * c.k, t = L.roofAt(this.P.laneAt(c.x), -c.z, 0), on = t && Math.abs(c.x - LANES[t.lane]) < BOAT.WIDTH / 2 && c.y > ROOF - .3;
      if (on && c.y < ROOF + half) { c.y = ROOF + half; if (c.vy < -1.1) { c.vy *= -.46; c.vx *= .7; c.vz *= .7; c.wb *= .72; if (c.n++ < 3) this.ctx.mods.audio?.sfx?.('doll coin', .5 / c.n, this.pan()); } else { c.vy = 0; const e = Math.exp(-dt * 7); c.vx *= e; c.vz *= e; c.wa *= e; const flat = (Math.round(c.b / Math.PI - .5) + .5) * Math.PI; c.wb = 0; c.b = damp(c.b, flat, 13, dt); } }
      else if (c.y < .05) { this.ring(c.x, c.z, .55); K.splice(i, 1); continue; }
      if (c.t > 2.3 + (i & 3) * .16) { f?.spawn(3, c.x, c.y + .08, c.z, 0, .25, 0, .42, .5, .1, 6, 4.4, 1.5, 0, 0, 0, Math.random()); f?.spawn(0, c.x, c.y + .08, c.z, 0, .2, 0, .3, .5, .7, 1.6, 1, .3); K.splice(i, 1); continue; }
      const h = dt > 0 ? 1 / dt : 0; B.addRot(c.x, c.y, c.z, c.a, c.b, c.k, (c.x - x) * h, (c.y - y) * h, (c.z - z) * h, 0, 0, .5, 0);
    } B.end();
  }

  // --- the place answers ---------------------------------------------------------------------------------------------------------------------
  ring(x, z, k) { const f = this.ctx.mods.props?.fx; this.sfx('ripple', k, clamp(x * .06, -1, 1)); if (!f) return; const r = 1 + k * .9; f.spawn(6, x, .05, z, 0, 0, 0, 1.3 + k * .5, .1, .7 * r, 1, 1, 1, .9); f.spawn(6, x, .055, z, 0, 0, 0, 1.9 + k * .7, .05, 1.5 * r, 1, 1, 1, .7); for (let i = 0; i < 5; i++) { const a = i * 1.26 + x, v = .4 + (i % 3) * .25; f.spawn(5, x, .08, z, Math.cos(a) * v, 1.7 + k + (i % 2) * .8, Math.sin(a) * v, .6 + k * .2, .02 * r, .015, 1, 1, 1, .9, -8, .2); } }
  // something comes loose under the finger itself: petals, festival paper, leaves, snow, dust (menu.js bits). It lies on the page and not in the world: there it is sharp and there in the next picture, while the small particles of the world are smoothed away on a phone
  bits(x, y, kind, k = 1) { this.ctx.mods.ui?.bits?.(x, y, kind, k, this.calm()); }
  answer(x, y) {
    if (this.open || this.modal()) { this.ctx.mods.ui?.key?.('back'); return; } this.touched(); const now = this.g.time; if (now - this.scene < .12) return; this.scene = now; const R = this.ctx.mods.runner; const d = this.ray(x, y), o = this.o, C = this.ctx, W = C.mods.weather, z0 = C.boatFrame.position.z, S = course.sAt(this.z), indoor = S > INDOOR.S0 && S < INDOOR.S1;
    const i = this.lamp ? this.lamp.hit(o, d) : -1; if (i >= 0) { this.lamp.knock(i, (Math.random() < .5 ? -1 : 1) * (.8 + Math.random() * .2)); this.sfx('touch', i); this.bits(x, y, 'light', 1.6 * innerHeight / (Math.tan(C.camera.fov * Math.PI / 360) * 2 * Math.abs(this.lamp.object.position.z - o.z))); return; }      // the six lanterns with the name of the game ring like the bowls of a scale
    if (d.y < -.01) {
      const t = (ROOF - o.y) / d.y, X = o.x + d.x * t, s = z0 - o.z - d.z * t, f = C.mods.props?.fx, l = this.P.laneAt(X), b = t > 0 && t < 160 ? this.g.level.roofAt(l, s, 0) : null, k = Math.min(3, 1 + t * .03);
      if (b && Math.abs(X - LANES[l]) < BOAT.WIDTH / 2) { let c = null; for (const q of this.g.level.coins) if (!q.taken && Math.abs(q.s - s) < 1.4 * k && Math.abs(q.x - X) < .9) c = q; if (c) { f?.spawn(3, c.x, c.y, -c.s, 0, 0, 0, .45, .4 * k, .9 * k, 6, 4.4, 1.5, 0, 0, 0, .3); C.mods.audio?.coin?.(this.scale = ((this.scale || 0) + 1) % 8); this.bits(x, y, 'koban', .6); return; }
        this.bits(x, y, 'roof', clamp(1.2 - t * .025, .35, 1));
        for (let n = 0; n < 9; n++) { const a = n * .7 + now, v = (.7 + (n % 3) * .3) * k; f?.spawn(2, X, ROOF + .06, -s, Math.cos(a) * v, .35 + (n % 3) * .25, Math.sin(a) * v, .75 + (n % 3) * .15, .09 * k, .42 * k, Math.random(), Math.random(), 0, .75, 0, 3); if (n < 7) f?.spawn(7, X, ROOF + .08, -s, Math.cos(a) * v * .8, 1.6 + Math.random() * 1.6, Math.sin(a) * v * .8, .8 + Math.random() * .5, .035 * k, .035 * k, .42, .27, .14, 1, -8, .4, 11); }
        const near = Math.hypot(X - this.P.x, s - this.P.s); if (l === this.P.laneAt(this.P.x) && near < 14) R?.nudge?.('leg', Math.sign(X - this.P.x), (this.calm() ? .3 : 1) * clamp(1.15 - near * .07, .3, 1)); this.sfx('doll thump', clamp(1.1 - t * .012, .25, .9), clamp(X * .08, -1, 1)); return; }      // he stands on the same boards and feels it
      const w = -o.y / d.y, wx = o.x + d.x * w, wz = o.z + d.z * w; if (w > 0 && w < 420 && Math.abs(wx) < waterHalf(S) - .1) { this.ring(wx, wz - z0, clamp(w * .035, .5, 7)); this.bits(x, y, 'water', 1.3 * innerHeight / (Math.tan(C.camera.fov * Math.PI / 360) * 2 * Math.max(4, w))); return; }
    }
    this.bits(x, y, zoneId(S)); if (indoor) { const f = C.mods.props?.fx, t = 16; for (let n = 0; n < 7; n++) f?.spawn(2, o.x + d.x * t + (Math.random() - .5) * 1.4, o.y + d.y * t + n * .12, o.z + d.z * t - z0, 0, -.5, 0, 1.5 + n * .1, .15, .55, Math.random(), Math.random(), 0, .5, -1.2, .6); this.sfx('doll creak', .8, clamp(d.x * 1.4, -1, 1)); return; }      // under a roof there is no wind: dust comes off the beams
    const night = C.G.uNight.value > .5 && d.y > .02 && W?.salute; if (now - this.blown < (night ? .3 : .5)) return; this.blown = now; if (night) { W.salute(1); return; } W?.gust?.(1.15); this.lamp?.gust(.55); C.mods.ui?.gust?.(.7); this.sfx('gust', 1, clamp(d.x * 1.4, -1, 1));
  }

  // --- every frame of the title ----------------------------------------------------------------------------------------------------------------
  poll(dt) { if ((this.polled -= dt) <= 0) { this.polled = .1; const f = this.ctx.mods.ui?.free?.(); this.want = f && Math.min(1, f.x1) > f.x0 + .05 && Math.min(1, f.y1) > f.y0 + .05 ? { x0: Math.max(0, f.x0), y0: Math.max(0, f.y0), x1: Math.min(1, f.x1), y1: Math.min(1, f.y1) } : null; } const w = this.want, F = this.free, k = this.vt < .02 ? 1 : 1 - Math.exp(-9 * dt); F.x0 += ((w ? w.x0 : 0) - F.x0) * k; F.y0 += ((w ? w.y0 : 0) - F.y0) * k; F.x1 += ((w ? w.x1 : 1) - F.x1) * k; F.y1 += ((w ? w.y1 : 1) - F.y1) * k; }
  update(dt) {
    const R = this.ctx.mods.runner, ui = this.ctx.mods.ui, P = this.P; this.toss(dt); this.lamp?.update(dt); if (!dt) return; if (this.back) this.turn(this.name === 'wear' ? 'front' : this.side); if (this.snap > 0 && (this.snap -= dt) <= 0 && R?.acting === 'present') this.sfx('doll clack', 1, this.pan());      // the lion bites (runner_anim.js opens its jaw)
    this.age += dt; this.idle += dt; this.ptT -= dt; const p = this.main;
    // a finger that rests on him counts without being lifted
    if (p && !p.turn && !p.done && !p.far && p.h && (p.t += dt) > HOLD) { p.done = true; this.poke(p.h.part, p.h.side); }
    // turning: the hand leads, then he runs on by himself with a rattle of the ratchet; after a while he remembers his work and turns back
    if (p?.turn) { if (performance.now() - p.at > 120) p.v = 0; } else if (this.vel) { this.owe += this.vel * dt; this.wound += this.vel * dt; this.vel *= Math.exp(-dt * 1.55); this.let = 0; if (Math.abs(this.vel) < .45) { this.vel = 0; if (Math.abs(this.wound) > TAU * 2.3) { this.act('dizzy'); this.sfx('doll dizzy', 1, this.pan()); this.say('dizzy', true); } this.wound = 0; } }
    else if ((this.let += R?.acting && this.let < 3 ? 0 : dt) > 3) { const h = this.home(), e = h - this.ang; if (Math.abs(e) < .004) this.ang = this.name === 'wear' ? h : 0; else if (e) this.ang += Math.sign(e) * Math.min(Math.abs(e), Math.min(1.5, Math.max(.12, Math.abs(e) * 2.6)) * (.35 + .65 * Math.sin(this.let * 9) ** 2) * dt); }
    if (this.owe) { const a = clamp(this.owe, -.75, .75); this.owe -= a; this.ang += a; }      // the doll takes more than that in one frame for a turn of its own (runner.js face). What he owes the hand has an end (move): a pointer that jumps across two screens is no reason to turn for ten seconds
    this.tickT -= dt; const n = Math.round(this.ang / (TAU / 12)); if (n !== this.tick) { this.tick = n; if (this.tickT <= 0 && (p?.turn || this.vel)) { this.tickT = .045; this.sfx('doll tick', clamp(.3 + Math.abs(this.vel) * .05, .3, 1), this.pan()); } } if (this.ang || this.faced) { R?.face?.(this.ang); this.faced = !!this.ang; }
    // what follows the first fright; and whoever turns him round to himself and lets go is greeted
    const us = Math.cos(this.ang) < -.5; if (!us) this.met = false; if (this.name === 'main' && !p && !this.vel && !R?.acting && !this.modal()) { if (this.queue.length) { this.act(this.queue.shift()); this.acted = -9; if (this.greet) this.hello(); } else if (us && !this.met && this.let > .35) { this.met = true; this.touched(); const a = this.mets++ & 1 ? 'bow' : 'wave'; this.act(a, 1); this.acted = -9; this.say(a); } }      // these he does of his own accord: a touch may cut them off at once
    // his eyes follow the pointer: near him over the shoulder, further away where it points to
    if (this.pt !== null && this.ptT > 0 && !R?.acting) {
      const d = this.ray(this.pt, this.py), o = this.o, hx = P.x, hy = ROOF + 1.55, hz = this.z, t0 = (hz - o.z) / Math.min(d.z, -.05), r = Math.hypot(o.x + d.x * t0 - hx, (o.y + d.y * t0 - hy) * .8), off = lerp(1.5, -7, smooth(.5, 4.2, r)), t = Math.max(.5, (hz + off - o.z) / Math.min(d.z, -.05)), X = o.x + d.x * t - hx, Y = o.y + d.y * t - hy; let w = mod(Math.atan2(-X, -off) - this.ang + Math.PI, TAU) - Math.PI;
      if (Math.abs(w) > 2.5) w = Math.abs(w) * this.neck; else if (Math.abs(w) > .1) this.neck = Math.sign(w); R?.look?.(w, clamp(Math.atan2(Y, Math.hypot(X, off)), -.7, .8)); this.looks = true;
    } else if (us && !R?.acting) { const c = this.ctx.camera.position; R?.lookAt?.(c.x, c.y, c.z); this.looks = true; }      // face to face he looks at us
    else if (this.looks) { this.looks = false; R?.look?.(null); }
    // nobody touches him: after a while he finds something to do
    if (this.idle > this.next && !p && this.name === 'main' && !this.modal() && !R?.acting && !this.ang && this.live) { const l = this.calm() ? QUIET : ALONE; let a; do a = l[Math.random() * l.length | 0]; while (a === this.last); this.act(a, Math.random() < .5 ? 1 : -1); this.next = this.idle + 13 + Math.random() * 8 + (this.calm() ? 20 : 0); }
    // the first visit: a small hint beside him, as soon as the camera has come down to him
    if (this.live && !this.hint && !this.g.book.d.touched && !this.open && !this.modal() && this.age > 3 && (this.g.crane > CRANE * .62)) { this.hint = true; ui?.touchHint?.(true); } if (this.sayT > 0) this.sayT -= dt;
    this.poll(dt); { const C = CLOSE[this.near], k = this.calm() ? 1 : 1 - Math.exp(-5.5 * dt); for (let i = 0; i < 4; i++) this.close[i] += (C[i] - this.close[i]) * k; } this.vt = Math.min(1, this.vt + dt / .7); this.dim = damp(this.dim, this.name === 'book' ? .8 : 1, 6, dt); this.lens = damp(this.lens, LENS[this.name], 7, dt);
  }
  // the framing, after everything has moved
  frame(aspect) {
    const G = this.goal, q = this.pose; framing(this.name, this.spot, this.free, aspect, this.g.time, this.calm(), G, this.close); if (this.vt < 1) { const e = smooth(0, 1, this.vt); for (const k in q) q[k] = lerp(this.from[k], G[k], e); } else Object.assign(q, G);
    if ((this.sayT > 0 || this.hint) && this.g.crane > CRANE * .5) { const up = 1 - smooth(.4, CRANE, this.g.crane), p = this.shot ||= {}; Object.assign(p, q); p.y += 6 * up; p.dz += 7 * up; p.pitch -= 8 * up; const s = Math.sin(this.ang), k = Math.cos(this.ang), a = seen(p, s * -.06, 1.80, k * -.06, aspect), b = seen(p, .36, 1.80, 0, aspect), x = (a[0] * .5 + .5) * innerWidth; this.ctx.mods.ui?.sayAt?.(x, (.5 - a[1] * .5) * innerHeight, Math.max(6, (b[0] * .5 + .5) * innerWidth - x)); }
    return q;
  }
  // a run begins: he looks ahead at once, everything of the title is gone. The framing stays as it was, the camera of the run takes over from there
  leave() { const R = this.ctx.mods.runner; this.queue.length = 0; this.hush(); this.drop(); this.koban.length = 0; if (this.batch) { this.batch.begin(); this.batch.end(); } this.ang = this.vel = this.owe = this.wound = 0; if (R) { R.stopAct?.(); R.look?.(null); R.face?.(0); } this.looks = this.faced = this.back = false; this.side = 'front'; this.name = 'main'; }
  // a cut: the picture stands where it belongs without a move
  cut() { const R = this.ctx.mods.runner; this.queue.length = 0; this.near = 'all'; this.close = CLOSE.all.slice(); this.drop(); this.koban.length = 0; this.hush(); this.ang = this.home(); R?.face?.(this.ang, .02); this.let = 9; this.vt = 1; this.polled = 0; this.poll(0); R?.stopAct?.(); this.wake(); }
  reset() { this.name = 'main'; this.side = 'front'; this.tried = this.back = false; this.age = 0; this.dim = 1; this.taps.length = 0; this.ang = 0; this.ctx.mods.runner?.look?.(null); this.cut(); }
}
export const zoneId = S => ZONES.find(z => mod(S, LOOP) < z.s1).id;
