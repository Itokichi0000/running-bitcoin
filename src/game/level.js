// ---------------------------------------------------------------------------
// Endless level generator (pure logic, no rendering — also runs in node for tests/level.test.mjs).
//
// It lays a "golden path": a sequence of roofs that can always be run without a hit (hops over short gaps, or a change to a
// neighbouring roof with a generous overlap), then fills the other lanes with boats and decorates with obstacles and coins.
//
// The path knows the canal. The boats drift along the ring while he runs, so a place S on the bank meets the runner at a known
// distance s (travel()); the player keeps that appointment by nudging the speed of the boats (player.js). So the generator can put a
// set piece at a place: slide under the last lintel of the festival into the avenue of gates, jump a cargo between the wheels of the mill, fly out of
// the vault over the gap between two boats when the music drops, a long clear roof with a ribbon of koban through the gorge, slide out of the castle moat into the neon town, hop over the lap line.
// Every step tries a handful of possible next boats and keeps the one that leaves room for what comes (_score).
//
// Coordinates: s = metres along the boat frame, S = metres along the ring of the canal, lane 0..2.
// ---------------------------------------------------------------------------
import { makeRng, mod } from '../util.js';
import { T, runSpeed, rollSpeed } from './tuning.js';
import { LANES, HULL_PITCH, BOAT, LOOP, ZONES } from '../config.js';

const LEN = n => n * HULL_PITCH - BOAT.HULL_GAP;
const TR = [0], DS = 10;                                       // table: metres of canal travelled when s metres of roof are behind him
export function travel(s) { if (s <= 0) return s * (1 + T.ROLL0 / T.RUN0); const i = Math.floor(s / DS); while (TR.length <= i + 1) { const m = (TR.length - .5) * DS; TR.push(TR[TR.length - 1] + DS * (1 + rollSpeed(m) / runSpeed(m))); } return TR[i] + (TR[i + 1] - TR[i]) * (s / DS - i); }

// Character of the zones: obst = chance of an obstacle at each slot, space = distance between slots, hop = share of gaps among the transitions, flank = how full the other lanes are,
// full = how often both of them may carry a boat at the same time (otherwise open water with its reflections lies on one side of him),
// lane = the lane the path likes best here, and which stays mostly free of other boats: at the festival the right one, close to the stalls on the quay
// spring wide and airy, much hopping | matsuri full of boats | torii quiet, the gates have to be seen | mill close and busy between the wheels | vault dark, few obstacles, all of them lit | gorge narrow, one side open water | castle dense, the hardest stretch | neon long roofs, much to look at
const STYLE = {
  spring: { obst: .72, space: 1.10, hop: .30, flank: .20, full: .15 }, matsuri:  { obst: .80, space: 1.00, hop: .22, flank: .36, full: .2, lane: 2 },
  torii: { obst: .50, space: 1.15, hop: .15, flank: .45, full: .2 }, mill:    { obst: .85, space: .95,  hop: .20, flank: .35, full: .15 }, vault: { obst: .50, space: 1.15, hop: .15, flank: .35, full: .1 },
  gorge:  { obst: .74, space: 1.05, hop: .30, flank: .15, full: .1 }, castle: { obst: .92, space: .84,  hop: .14, flank: .30, full: .2 }, neon:  { obst: .62, space: 1.10, hop: .20, flank: .40, full: .2 },
};
// Set pieces, metres of the ring. Gates stand on the golden path: 628 slide out of the festival, 1407 the last bend of the gorge, 1547 under the first bridge of the castle, 1791 out of the moat into the neon town.
// Hops are gaps with their middle at S: 1061 from the mouth of the vault into the bright gorge, 2036 over the lap line. Calm = no obstacle, long roofs side by side, a ribbon of koban: 684 under the red gates, 1064 the first look into the gorge, 1806 the lights of the neon town;
// its third value: this lane carries no boat there unless he runs on it (gorge: open water that mirrors the maples). Empty = nothing on the path but the gate that follows (third value 1: on the other lanes neither, so that the first of the red gates stands free in the picture once he has slid under the last lintel of the festival).
//
// Events: one machine of its own per zone, each built on the known verbs and hit boxes. What moves is only how the obstacle gets into its place (props_ev.js): the moment is a function of his distance, so luck never decides.
//   [S, hit box, event]: 505 rice bales on a crane swing over from the neighbouring lane, slide | 848 the stamp of the mill falls on the beat and stays down, jump | 1609 snow slides off the bridge of the castle, jump | 1893 a paper dragon dives over the roofs, slide
//   SWERVE 990: an iron grille comes down in his lane of the storehouse, the roof beside it is laid for him   BREAK 1262: the chain between two hulls snaps, the gap opens before his eyes
// Nothing else asks for anything within a breath around them (SOLO), on no lane.
export const GATES = [[505, 'lintel', 'swing'], [628, 'lintel'], [848, 'cargo', 'hammer'], [1407, 'lintel'], [1547, 'lintel'], [1609, 'cargo', 'snow'], [1791, 'lintel'], [1893, 'lintel', 'dragon']], SWERVE = [990], BREAK = 1262;
export const HOPS = [1061, BREAK, 2036], CALM = [[684, 742], [1064, 1236, 2], [1806, 1872], [1918, 1962]], EMPTY = [[1338, 1398], [634, 690, 1]];
const EVS = [...GATES.filter(x => x[2]).map(x => x[0]), ...SWERVE], SOLO = 1.5;
const HOP = 5.8, GAP = v => Math.min(5, Math.max(4, v * .22)), ARC = v => Math.min(3.5, Math.max(3, v * .175));   // gap of a set-piece hop; distance of the coins in a line: far enough apart to read as single coins; the same in the arc of a jump
const LOWC = .58, LEAD = 12, REST = 2.1;      // seconds: where the path asks for nothing longer than that, there is something soft for the hands: a high arc of koban, a lantern to touch in the jump (level.soft)

export class Level {
  constructor(seed = 1, S0 = 0, o) { this.reset(seed, S0, o); }
  // S0 = where on the ring the run starts; open: false skips the taught opening
  // at = metres that are already behind him (stills and tests of the later steps): everything is laid from there on, and he stands at S0 there. gallery = kind of obstacle (tuning.js STEPS): three long roofs side by side and nothing but that kind, the first one GALLERY metres ahead
  reset(seed = 1, S0 = 0, { open = true, at = 0, gallery = null } = {}) {
    this.at = at; if (at) { S0 -= travel(at); open = false; }
    this.seed = seed; this.rng = makeRng(seed); this.boats = []; this.obstacles = []; this.coins = []; this.pickups = []; this.soft = []; this.path = []; this.side = null; this.last = -1; this.uid = 0; this.S0 = S0; this.end = [0, 0, 0]; this.nextPickup = 430; this.solo = 0; this.lastN = 0; this.xtra = false; this.still = false;
    if (gallery) { this._gallery(gallery, at); return; }
    if (open) this._opening(); else { this._boat(1, at - 34, 6, 0); this._boat(0, at + 8, 2); if (STYLE[this.zoneAt(at + 110)].lane === 2) this._boat(2, at + 20, 8); else this._boat(2, at + 34, 2); this.g = 1; this.enter = at + 42; this.enterKind = 'switch'; this.solo = at + 45; this._row(LANES[1], at + 6, at + 45, 15.2); this.nextPickup += at; }      // first coins, then the first obstacle: one mistake can be paid for
  }
  // --- ring <-> lanes
  city(s) { return this.S0 + travel(s); }
  sAt(S) { let s = Math.max(0, (S - this.S0) / 1.5); for (let i = 0; i < 6; i++) s = Math.max(0, s + (S - this.city(s)) / 1.5); return s; }
  zoneAt(s) { const S = mod(this.city(s), LOOP); for (const z of ZONES) if (S < z.s1) return z.id; return 'spring'; }
  // occurrences of the ring positions `list` between s = a and b, as distances
  *_in(list, a, b, f = x => x) { const A = this.city(a), B = this.city(b); for (let l = Math.floor(A / LOOP); l * LOOP < B; l++) for (const x of list) { const S = f(x) + l * LOOP; if (S >= A && S < B) yield [this.sAt(S), x]; } }
  gates(a, b) { return [...this._in(GATES, a, b, x => x[0])].map(([s, x]) => ({ s, t: x[1], ev: x[2] })); }
  event(a, b) { for (const [s] of this._in(EVS, a, b)) return s; return 0; }
  hop(a, b) { for (const [s] of this._in(HOPS, a, b)) return s; return 0; }
  calm(a, b) { const out = []; for (const [s, c] of this._in(CALM, a - 140, b, x => x[0])) { const e = s + (c[1] - c[0]) / (travel(s + 1) - travel(s)); if (e > a && s < b) out.push([s, e, c[2]]); } return out; }

  _boat(lane, s0, cars, kind) {
    const r = this.rng, t = { id: this.uid++, lane, s0, s1: s0 + LEN(cars), cars, line: r.int(0, 5), kind: kind !== undefined ? 'tail' : r.chance(.3) ? 'head' : 'tail', seed: r.int(0, 9999), obj: null };
    this.boats.push(t); this.end[lane] = Math.max(this.end[lane], t.s1); return t;
  }
  roofAt(lane, s, pad = 0.35) { for (const t of this.boats) if (t.lane === lane && s >= t.s0 - pad && s <= t.s1 + pad) return t; return null; }
  // laps finished when s metres are behind him, counted like the message on the screen (game.js)
  lap(s) { return s > 200 ? Math.floor(this.city(s) / LOOP) - Math.floor(this.city(200) / LOOP) : 0; }
  // 0 .. 1: rises all the time, and by a step of about .1 with every lap ("it gets a little harder")
  difficulty(s) { return 1 - Math.exp(-Math.max(0, s - 160) / 2300 - .18 * this.lap(s)); }
  overlap(s) { return runSpeed(s) * (1.75 - .55 * this.difficulty(s)); }      // time to see and make a lane change

  _gallery(kind, at) {
    for (let l = 0; l < 3; l++) this._boat(l, at - 34, 20, 0); this.g = 1; this.still = true; const v = runSpeed(at), R = this.rng; let n = 0;
    for (let s = at + Level.GALLERY; s < this.end[1] - 60; s += v * 3) { n++; if (kind === 'row') { const t = n & 1 ? 'lintel' : 'cargo'; for (let l = 0; l < 3; l++) { this._obst(l, s, t); Object.assign(this.obstacles[this.obstacles.length - 1], { kind, row: n, lanes: [0, 1, 2], lead: l === 0 }); } continue; }
      this._obst(1, s, kind === 'roll' ? 'cargo' : 'wall'); const o = this.obstacles[this.obstacles.length - 1]; o.kind = kind; if (kind === 'roll') o.run = v * 1.6; if (kind === 'top') o.from = n & 1 ? 0 : 2; o.seed = R.int(0, 99); }
  }
  static GALLERY = 90;
  // --- the first 20 seconds teach by layout: collect, jump, change lanes, slide, change back, clear a gap, then jump and slide in a row
  _opening() {
    const c = LANES, v = 15.2; this._boat(1, -34, 6, 0); this._boat(0, -52, 5, 0); this._boat(0, 60, 3); this._boat(0, 122, 4);      // left of him a plain long roof: the title letters stand over it
    this._boat(2, 38, 5, 0); this._boat(1, 97, 4, 0); this._boat(1, 173, 5, 0); this._boat(2, 146, 2);
    this._row(c[1], 8, 38, v); this._obst(1, 46, 'cargo'); this._arc(c[1], 46, v); this._curve(c[1], c[2], 56, 72, v);
    this._obst(2, 94, 'lintel'); this._low(c[2], 94, v); this._curve(c[2], c[1], 107, 124, v);
    this._row(c[1], 125, 139, v); this._high(1, 143, v); this._row(c[1], 149, 160, v); this._arc(c[1], 170.6, v); this._obst(1, 197, 'cargo'); this._arc(c[1], 197, v); this._obst(1, 221, 'lintel'); this._low(c[1], 221, v);
    this.path.push({ lane: 1, a: 0, b: 64, sw: [54, 71] }, { lane: 2, a: 64, b: 115, sw: [106, 126] }, { lane: 1, a: 115, b: 168.2, hop: 4.8 }); this.g = 1; this.enter = 173; this.enterKind = 'hop'; this.solo = 232;
  }

  // extend everything up to s
  generate(limit) { if (this.still) return; let guard = 0; while (this.end[this.g] < limit && guard++ < 200) this._event(); }
  // all the ways the golden path can go on from the end E of the current roof
  _options(E, v, X) {
    const r = this.rng, g = this.g, ov = this.overlap(E), D = this.difficulty(E), out = [], gmax = Math.min(v * .4, 6.6 + 1.5 * D), more = Math.round((v - 15) / 5), far = 6 + more + (this.event(E, E + v * 9) ? 4 : 0);      // long roofs where an event waits
    const forced = this.hop(E - 1, E + HOP + 1);
    if (forced) { for (const n of [5, 6, 7, 8]) out.push({ kind: 'hop', gap: HOP, n, end: E + HOP + LEN(n), set: true }); return out; }
    const hop = (gap, n) => LEN(n) > v * 1.75 && out.push({ kind: 'hop', gap, n, end: E + gap + LEN(n) }), sw = (l, s0, n) => s0 + LEN(n) > E + v * 1.7 && out.push({ kind: 'switch', l, s0, n, end: s0 + LEN(n), fresh: true });      // every roof is long enough to breathe before the next decision
    for (let i = 0; i < 6; i++) hop(r.range(4.6, gmax), r.int(3 + more, far));
    for (const l of [g - 1, g + 1]) { if (l < 0 || l > 2) continue; const lo = Math.max(this.end[l] + 3.2, E - ov - 18), hi = E - ov;
      if (lo < hi) { for (let i = 0; i < 7; i++) sw(l, r.range(lo, hi), r.int(3 + more, far)); if (X) for (let n = 2; n < 11; n++) { const s0 = X - LEN(n); if (s0 >= lo && s0 <= hi) sw(l, s0, n); } }
      else if (this.end[l] >= E + v * 1.8) { let t = null; for (const q of this.boats) if (q.lane === l && q.s1 === this.end[l]) t = q; if (t && t.s0 <= E - ov * .75) out.push({ kind: 'switch', l, s0: t.s0, n: t.cars, end: t.s1, fresh: false }); } }
    if (X) for (let n = 2; n < 11; n++) { const gap = X - LEN(n) - E; if (gap >= 4.4 && gap <= gmax) hop(gap, n); }
    return out;
  }
  // how well does the next roof end where the canal wants it? lower is better
  _score(o, E, v, X, st) {
    const e = o.end, z0 = e - this.overlap(e) - 6, z1 = e + v * .85; let p = this.rng() * 6;       // z0..z1: the stretch where he will be busy with the next transition
    p += (o.kind === 'hop' ? 1 - st.hop : st.hop) * 9; if (o.n === this.lastN) p += 2; if (o.kind === 'switch' && !o.fresh) p += 1.5; const like = STYLE[this.zoneAt((E + e) * .5 + 8)].lane; if (like !== undefined) { const l = o.kind === 'hop' ? this.g : o.l; p += Math.abs(l - like) * 24; if (l === like) p -= Math.min(24, Math.max(0, e - E - 40) * .4); }      // and stays there: long roofs
    if (X) { if (Math.abs(e - X) < .05) p -= 400; else if (e > X - v * 1.6 - 4 && e < X + 40) p += 300; }
    // a set piece needs a run-up on its roof (an event a longer one) and must be over before the next change begins
    const hopEnd = X && Math.abs(e - X) < .05, w1 = e - v * .66, w0 = hopEnd ? w1 : w1 - this.overlap(e), cost = (q, a, b, k) => (q > a && q < b ? k : 0);
    for (const q of this.gates(w0, e + v * 1.9)) p += cost(q.s, w1, e + v * (q.ev ? 1.9 : .95), q.ev ? 90 : 70) + cost(q.s, w0, w1, 30);      // in the last stretch it is only lost if he changes boats there
    if (o.kind === 'switch') for (const q of this.gates(E - v * .66 - this.overlap(E), E - v * .66)) p += q.ev ? 90 : 70; for (const [q] of this._in(SWERVE, w0 - v * .7, e + v * 2.3)) p += cost(q, w1 - v * .7, e + v * 2.3, 120) + cost(q, w0 - v * .7, w1 - v * .7, 40);
    if (o.kind === 'switch') for (const [q] of this._in(SWERVE, E - v * 1.36 - this.overlap(E), E)) p += 120;
    for (const [a, b] of this.calm(z0, z1)) p += 12 + Math.max(0, Math.min(b, z1) - Math.max(a, z0)) * .8; return p;
  }
  _event() {
    const r = this.rng, g = this.g, E = this.end[g], v = runSpeed(E), D = this.difficulty(E), st = STYLE[this.zoneAt(E)], ov = this.overlap(E); const hx = this.hop(E + 3, E + 330), X = hx ? hx - HOP / 2 : 0;
    let o = null, best = 1e9; for (const c of this._options(E, v, X)) { const p = this._score(c, E, v, X, st); if (p < best) { best = p; o = c; } } this.lastN = o.n;
    const a = this.enter;
    if (o.kind === 'hop') { // same lane, jumpable gap
      this._decorate(g, a, E); this._arc(LANES[g], E + o.gap / 2, v); const t = this._boat(g, E + o.gap, o.n); if (o.set) for (const [q] of this._in([BREAK], E - 6, E + o.gap + 6)) t.brk = { e: E, gap: o.gap }; this.path.push({ lane: g, a: Math.max(a, this.enter), b: E, hop: o.gap, set: o.set }); this.enter = t.s0; this.enterKind = 'hop';
    } else {
      const n = o.l, s0 = o.s0; if (o.fresh) this._boat(n, s0, o.n);
      const sw0 = Math.max(s0 + 1.5, E - ov, a + 2), sw1 = E - 1.5;               // switch window
      this._decorate(g, a, sw0 - 1, (sw0 + sw1) / 2 + v * .3); this._side(n, sw0, sw1); this.path.push({ lane: g, a: Math.max(a, this.enter), b: (sw0 + sw1) / 2, sw: [sw0, sw1] }); const m = (sw0 + sw1) / 2, w = Math.min(v * .42, (sw1 - sw0) * .5); if (r.chance(.85)) this._curve(LANES[g], LANES[n], m - w, m + w, v);
      this.g = n; this.enter = E + .5; this.enterKind = 'switch';
    }
    this._reserve(); const e = this.end[this.g], nx = this.hop(e + 3, e + 330), cap = nx ? e - this.overlap(e) - 23 : 1e9; const c = this.calm(this.enter - 20, e - 30)[0];
    for (const l of r.chance(.5) ? [0, 1, 2] : [2, 1, 0]) if (l !== this.g) this._fill(l, e - 46 - r.range(0, 30), cap, c);
    if (e > this.nextPickup) { const s = this.enter + v * .4; if (!this.obstacles.some(o => o.lane === this.g && Math.abs(o.s - s) < 6) && !this.event(s - v * 1.6, s + v * 1.6)) { this.pickups.push({ id: this.uid++, type: r.chance(.6) ? 'bolt' : 'shield', lane: this.g, x: LANES[this.g], y: T.ROOF + 1.05, s, taken: false }); this.nextPickup = s + r.range(620, 900); } }
  }
  // A grille will come down on the new roof: the roof beside it, onto which he has to change, is laid before the others are filled
  _reserve() {
    const g = this.g, e = this.end[g]; for (const [s] of this._in(SWERVE, this.enter, e)) { const v = runSpeed(s), a = s - v * 2.0, b = s + v * 1.35; if (a < this.enter + v * .25 || b > e - v * .5 || this.side?.s === s) continue; for (const l of g === 1 ? (this.rng.chance(.5) ? [0, 2] : [2, 0]) : [1]) if (this._roof(l, a, b)) { this.side = { s, l, g }; this._drop(l, a - v * .4, b + v * .6); break; } }
  }
  // filler boats on lanes that are not the golden path. cap: nothing may end later (a set piece needs the lane); c: calm stretch, wants long roofs
  _fill(l, upto, cap, c) {
    const r = this.rng; let guard = 0; while (this.end[l] < upto && guard++ < 9) { const st = STYLE[this.zoneAt(this.end[l] + 20)]; let s0 = this.end[l] + (st.lane === l ? r.range(40, 80) : r.chance(st.flank) ? r.range(4, 7) : r.range(18, 60)), n = st.lane === l ? 1 : r.int(1, 3);
      if (c && s0 < c[1] - 20 && s0 + 60 > c[0]) { if (c[2] === l) { if (c[1] > upto) break; this.end[l] = c[1]; continue; } n = Math.max(2, Math.min(7, Math.ceil((c[1] - s0) / HULL_PITCH))); if (s0 > c[0] + 8) s0 = Math.max(this.end[l] + 4, c[0] + 2); }
      else if (!r.chance(st.full)) { const f = this._open(l, s0, s0 + LEN(n)); if (f > s0) { if (f > upto) break; this.end[l] = f; continue; } }      // both others lie there already: leave this lane open
      if (s0 > upto && s0 - upto > 30) break; while (n > 1 && s0 + LEN(n) > cap) n--; if (s0 + LEN(n) > cap) break; const t = this._boat(l, s0, n); this._sideObstacles(l, t.s0 + 8, t.s1 - 6); if (r.chance(n > 1 ? .5 : .25)) this._extra(l, t); }
  }
  // if both other lanes carry roofs over more than a third of [a,b]: the place where that ends, else a
  _open(l, a, b) { let k = 0, m = 0, e = a; for (let s = a; s < b; s += 5, m++) if (this.roofAt((l + 1) % 3, s) && this.roofAt((l + 2) % 3, s)) { k++; e = s + 5; } return k > m * .34 ? e : a; }
  _obst(lane, s, type, ev) { this.obstacles.push({ id: this.uid++, lane, x: LANES[lane], s, type, ev, hit: false, obj: null, seed: this.rng.int(0, 99) }); }
  _sideObstacles(l, a, b) { const r = this.rng, D = this.difficulty(a), calm = this.calm(a, b); for (const [s, x] of this._in(EMPTY, a - 60, b, x => x[0])) if (x[2]) calm.push([s, s + 40]); for (let s = a + r.range(0, 20); s < b; s += r.range(34, 60) - 10 * D) if (r.chance(.62) && !calm.some(c => s > c[0] - 4 && s < c[1]) && !this.event(s - 24, s + 34)) this._obst(l, s, r.chance(.6) ? 'lintel' : 'cargo'); }
  // a few coins on a roof next to the path: worth a detour
  _extra(l, t) { const s = t.s0 + 6 + this.rng() * Math.max(0, t.s1 - t.s0 - 24), v = runSpeed(s); if (!this.obstacles.some(o => o.lane === l && o.s > s - 6 && o.s < s + v + 4)) { this.xtra = true; this._wave(LANES[l], s, 5, v, .4); this.xtra = false; } }
  // the lane we switch INTO must be clear in the switch window: drop filler obstacles there
  _side(n, a, b) { this._drop(n, a - 6, b + runSpeed(b) * .55); }
  _drop(l, a, b) { let k = 0; for (const o of this.obstacles) if (o.lane !== l || o.s <= a || o.s >= b) this.obstacles[k++] = o; this.obstacles.length = k; k = 0; for (const c of this.coins) if (!c.extra || Math.abs(c.x - LANES[l]) > 1.2 || c.s <= a || c.s >= b) this.coins[k++] = c; this.coins.length = k; }

  // obstacles + coins along a golden stretch [a,b] of lane g; the lane stays free of foreign obstacles up to `free`
  _decorate(g, a, b, free = b + 1) {
    const r = this.rng, D = this.difficulty(a), v = runSpeed(a), st = STYLE[this.zoneAt((a + b) / 2)]; const lead = v * (this.enterKind === 'hop' ? .8 - .12 * D : .55 - .1 * D), space = v * (2.0 - 1.35 * D) * st.space, near = v * (1.05 - .3 * D);
    if (a >= this.solo) this._drop(g, a - 3, free); const lo = Math.max(a + lead, this.solo), hi = b - v * .62, own = []; const calm = this.calm(a, b), free0 = [...this._in(EMPTY, a - 60, b, x => x[0])], isCalm = s => calm.some(c => s > c[0] - v * .3 && s < c[1]) || free0.some(c => s > c[0] && s < c[0] + 40), turn = this.side && this.side.g === g && this.side.s > a && this.side.s < b ? this.side : null, off = (s, p) => turn && s > turn.s - v * (2.1 + p) && s < turn.s + v * 1.9;
    // set pieces first, moved a little if the roof is not free there
    for (const q of this.gates(a, b + v * 1.4)) { if (q.s > b && (!q.ev || q.ev === 'snow') || q.s === this.last) continue; const s = Math.min(hi, Math.max(q.ev ? a + v * 1.8 : lo, q.s)); if (hi > lo && s > lo && s <= hi && Math.abs(s - q.s) < (q.ev && q.ev !== 'snow' ? 34 : 9) && !off(s, 0)) { own.push({ s, t: q.t, set: true, ev: q.ev }); if (q.ev) this.last = q.s; if (q.ev) for (let l = 0; l < 3; l++) if (l !== g) this._drop(l, s - v * SOLO, s + v * .8); } }
    const busy = (s, d) => off(s, .2) || own.some(o => Math.abs(o.s - s) < (o.ev ? v * SOLO : o.set ? d + v * .35 : d));
    // slots; from the second kilometre on more and more of them are a pair: jump, then slide (or the other way round) in one breath
    for (let s = lo + r.range(0, .5 - .4 * D) * v; s < hi;) { if (isCalm(s) || busy(s, near)) { s += v * .15; continue; } if (!r.chance(st.obst + (1 - st.obst) * .8 * D)) { s += space * .6; continue; } const last = own[own.length - 1]; let t = r.chance(.5) ? 'lintel' : 'cargo'; if (last && last.t === t && r.chance(.45)) t = t === 'lintel' ? 'cargo' : 'lintel'; own.push({ s, t });
      const p = s + v * (.98 - .14 * D); if (r.chance(D * .85) && p < hi && !isCalm(p) && !off(p, .2) && !own.some(o => o.s !== s && Math.abs(o.s - p) < (o.ev ? v * SOLO : near))) { own.push({ s: p, t: t === 'lintel' ? 'cargo' : 'lintel' }); s = p; } s += space * r.range(.8, 1.3); }
    own.sort((p, q) => p.s - q.s); for (const o of own) { this._obst(g, o.s, o.t, o.ev); if (r.chance(.8) || o.set) o.t === 'cargo' ? this._arc(LANES[g], o.s, v) : this._low(LANES[g], o.s, v); }
    // the grille: over to the roof beside it and back again
    if (turn) { const q = turn.s, l = turn.l; this._obst(g, q, 'wall', 'grille'); this._drop(g, q - v * 1.7, q - 1); this._drop(g, q + 1, q + v * 1.9); this._drop(l, q - v * 2.4, q + v * 1.9); this._curve(LANES[g], LANES[l], q - v * 1.75, q - v * 1.05, v); this._row(LANES[l], q - v * .9, q + v * .3, v); this._curve(LANES[l], LANES[g], q + v * .5, q + v * 1.15, v);
      this.path.push({ lane: g, a: Math.max(a, this.enter), b: q - v * 1.4, sw: [q - v * 1.9, q - v * .9] }, { lane: l, a: q - v * 1.4, b: q + v * .8, sw: [q + v * .4, q + v * 1.2] }); this.enter = q + v * .8; }
    // calm stretches: a ribbon that swings from roof to roof, or a line that leads into the picture. What the ribbon asks for counts like the rest
    const band = []; for (const [c0, c1, c2] of calm) { const p = Math.max(lo, c0 + v * (c1 - c0 < v * 4 ? .3 : .9)), q = Math.min(hi, c1); if (c1 - c0 < v * 4) { if (q - p > v * .5) this._row(LANES[g], p, q, v); } else this._ribbon(g, p, q, v, c2, band); }
    this._ease(g, lo, hi, b, v, own, band, off);
    // elsewhere short waves of coins where nothing else happens
    let s = lo + r.range(0, v * .5); while (s < hi - v * .8) { const n = r.int(4, 6), L = n * v * .165, c = calm.find(c => s + L > c[0] - v * .2 && s < c[1]); if (c) { s = c[1] + v * .3; continue; } if (!own.some(o => o.s > s - v * .55 && o.s < s + L + LEAD) && !off(s, .1) && !off(s + L, .1) && r.chance(.7)) { this._wave(LANES[g], s, n, v, (r.chance(.5) ? 1 : -1) * r.range(.3, .55)); s += L + v * 1.6; } else s += v * .4; }
  }
  // fills the long pauses of the stretch [lo, hi] with something soft. It never stands closer than a jump and a breath to what has to be done
  _ease(g, lo, hi, b, v, own, band, off) {
    const list = [lo - v * .5, ...own.map(o => o.s), ...band.flat(), b].sort((p, q) => p - q), more = []; for (let i = 1; i < list.length; i++) { const p = list[i - 1], q = list[i], leap = this.enterKind === 'hop' && i === 1 ? 1.4 : 0, room = q - p - v * leap; if (room < v * REST) continue; const n = Math.ceil(room / (v * REST)) - 1 || 1, st = room / (n + 1);
      for (let k = 1; k <= n; k++) { const s = p + v * leap + st * k; if (s < lo || s > hi - v * .3 || off(s, .4) || band.some(c => s > c[0] - v * .8 && s < c[1] + v * .5) || own.some(o => o.s > s - v * .9 && o.s < s + v * (o.ev ? 1.7 : 1.05))) continue; more.push(s); } }
    const S = mod(this.city((lo + hi) / 2), LOOP), lamp = S < 640 || S > 1806; more.forEach((s, i) => { own.push({ s, soft: true }); lamp ? this._lamp(g, s, i, v) : this._high(g, s, v); }); own.sort((p, q) => p.s - q.s);
  }
  // koban high in the air: they ask for a jump and punish nobody        a paper lantern that hangs so high that his hat touches it when he jumps
  _high(g, s, v) { this.soft.push({ id: this.uid++, kind: 'arc', lane: g, x: LANES[g], s, done: false }); this._arc(LANES[g], s, v); }
  _lamp(g, s, i, v) { this.soft.push({ id: this.uid++, kind: 'lamp', lane: g, x: LANES[g], s, step: i, touched: false, done: false, obj: null, seed: this.rng.int(0, 99) }); for (const k of [-1, 1]) this._coin(LANES[g], T.ROOF + 1.75, s + k * ARC(v)); }
  // coin ribbon that swings over to a neighbouring roof and back; lays the roofs it needs (never on the lane `open`)
  _ribbon(g, a, b, v, open, band = []) {
    const step = v * 1.75, half = v * .40; if (b - a < step * 1.2) { if (b - a > v) this._wave(LANES[g], a, 6, v, .5); return; } let s = a, side = g === 1 ? (open !== undefined ? 2 - open : this.rng.chance(.5) ? 0 : 2) : 1, from = a - v; this._wave(LANES[g], s - v * .5, 5, v, 0); s += half * 1.5;
    while (s + step + half * 2 < b) { const x0 = s - half - 5, x1 = Math.min(b + 4, s + step + half + 6); if (!this._roof(side, x0, x1)) { side = 2 - side; if (g !== 1 || side === open || !this._roof(side, x0, x1)) break; } this._drop(side, x0 - v * .3, x1 + v * .8);
      this._curve(LANES[g], LANES[side], s - half, s + half, v); this._row(LANES[side], s + half, s + step - half, v); this._curve(LANES[side], LANES[g], s + step - half, s + step + half, v);
      this.path.push({ lane: g, a: from, b: s, sw: [s - half - 1, s + half] }, { lane: side, a: s, b: s + step, sw: [s + step - half - 1, s + step + half] }); band.push([s, s + step]); from = s + step; s += step * 2; this.enter = from; if (g === 1 && open === undefined) side = 2 - side; if (s + step + half * 2 < b) this._row(LANES[g], from + half, s - half, v); }
  }
  // is there one roof on lane l over [a,b]? if the lane is still empty, lay one
  _roof(l, a, b) { for (const t of this.boats) if (t.lane === l && t.s0 <= a && t.s1 >= b) return true; if (this.end[l] + 3.2 > a) return false; const s0 = Math.max(this.end[l] + 3.2, a - 9), n = Math.ceil((b - s0 + BOAT.HULL_GAP) / HULL_PITCH); if (n > 9) return false; this._boat(l, s0, n); return true; }

  // Lines of coins lie low (LOWC above the roof, the camera looks down on them and sees gaps) and swing a little, or they pile up to one golden pole over his hat. They end LEAD metres before an obstacle: the end of the line announces it
  // --- coin figures. `n` counts beats of .165 s: a figure stretches with the speed, the coins in it keep their distance (GAP)
  _coin(x, y, s) { this.coins.push({ x, y, s, taken: false, extra: this.xtra }); }
  _row(x, a, b, v) { const n = Math.max(1, Math.round((b - a) / GAP(v))), w = n > 4 ? .55 : 0; for (let i = 1; i < n; i++) this._coin(x + w * Math.sin(i / n * Math.PI * 2 * Math.max(1, Math.round(n / 7))), T.ROOF + LOWC, a + (b - a) * i / n); }
  _wave(x, s, n, v, amp) { const d = GAP(v), m = Math.max(3, Math.round(n * v * .165 / d)); for (let i = 0; i < m; i++) this._coin(x + amp * 1.3 * Math.sin(Math.PI * 2 * (i + .5) / m), T.ROOF + LOWC, s + i * d); }
  // exactly the flight of a jump whose highest point is at s
  _arc(x, s, v) { const up = T.JUMP_V / T.GRAV; for (let i = -2; i <= 2; i++) { const t = i * ARC(v) / v; this._coin(x, T.ROOF + .95 + T.JUMP_V * up / 2 - T.GRAV * t * t / 2, s + t * v); } }
  _low(x, s, v) { for (let i = 0; i < 3; i++) this._coin(x, T.ROOF + LOWC, s + (i + .25) * GAP(v)); }
  _curve(x0, x1, a, b, v) { const n = Math.max(4, Math.round((b - a) / GAP(v))); for (let i = 0; i <= n; i++) { const k = i / n, e = k * k * (3 - 2 * k); this._coin(x0 + (x1 - x0) * e, T.ROOF + LOWC, a + (b - a) * k); } }

  // forget everything behind s; returns removed boats, obstacles and lanterns via callbacks
  prune(s, onBoat, onObst, onSoft) {
    const cut = (arr, f, cb) => { let k = 0; for (let i = 0; i < arr.length; i++) { const o = arr[i]; if (f(o)) { cb?.(o); } else arr[k++] = o; } arr.length = k; };
    cut(this.boats, t => t.s1 < s, onBoat); cut(this.obstacles, o => o.s < s, onObst); cut(this.coins, c => c.taken || c.s < s); cut(this.pickups, p => p.taken || p.s < s); cut(this.soft, o => o.s < s, onSoft); while (this.path.length && this.path[0].b < s) this.path.shift();
  }
}
