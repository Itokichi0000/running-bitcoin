// ---------------------------------------------------------------------------
// Endless level generator (pure logic, no rendering — also runs in node for tests/level.test.mjs).
//
// It lays a "golden path": a sequence of roofs that can always be run without a hit (hops over short gaps, or a change to a neighbouring roof with a generous overlap). On every roof it makes a dance of
// actions (_weave): jumps, slides and changes of lane that a wall forces on him, in passages with an even beat and a breath of coins between them. How dense they are and how many of them change the lane follows tuning.js PACE.
// Then it fills the other lanes with boats and with obstacles (_crowd). Nothing is put anywhere before two questions have been asked: do the rules of its kind allow it (_rules), and does everybody, on every roof, still have a way through (bot.js Ways)?
//
// The path knows the canal. The boats drift along the ring while he runs, so a place S on the bank meets the runner at a known
// distance s (travel()); the player keeps that appointment by nudging the speed of the boats (player.js). So the generator can put a
// set piece at a place: slide under the last lintel of the festival into the avenue of gates, jump a cargo between the wheels of the mill, fly out of
// the vault over the gap between two boats when the music drops, a long clear roof with a ribbon of koban through the gorge, slide out of the castle moat into the neon town, hop over the lap line.
// Every step tries a handful of possible next boats and keeps the one that leaves room for what comes (_score).
//
// Coordinates: s = metres along the boat frame, S = metres along the ring of the canal, lane 0..2.
// ---------------------------------------------------------------------------
import { clamp, makeRng, mod, smooth } from '../util.js';
import { T, runSpeed, rollSpeed, laneTime, pace, solo, STEPS, known } from './tuning.js';
import { Ways, TAU } from './bot.js';
import { LANES, HULL_PITCH, BOAT, LOOP, YEAR, ZONES } from '../config.js';
import { course } from '../course.js';

const LEN = n => n * HULL_PITCH - BOAT.HULL_GAP;
const TR = [0], DS = 10;                                       // table: metres of canal travelled when s metres of roof are behind him
export function travel(s) { if (s <= 0) return s * (1 + T.ROLL0 / T.RUN0); const i = Math.floor(s / DS); while (TR.length <= i + 1) { const m = (TR.length - .5) * DS; TR.push(TR[TR.length - 1] + DS * (1 + rollSpeed(m) / runSpeed(m))); } return TR[i] + (TR[i + 1] - TR[i]) * (s / DS - i); }

// Character of the zones: more = how full of obstacles the lanes beside him are, 1 = as the plan says (tuning.js PACE), hop = share of gaps among the transitions, flank = how full of boats the other lanes are in the first few hundred metres (later they are full everywhere: ramp()),
// full = how often both of them may carry a boat at the same time (otherwise open water with its reflections lies on one side of him),
// lane = the lane the path likes best here, and which stays mostly free of other boats at first: at the festival the right one, close to the stalls on the quay
// spring wide and airy, much hopping | matsuri full of boats | torii quiet, the gates have to be seen | mill close and busy between the wheels | vault dark, all obstacles are lit | gorge narrow, one side open water | castle dense, the hardest stretch | neon long roofs, much to look at
const STYLE = {
  spring: { more: 1.05, hop: .30, flank: .20, full: .15 }, matsuri: { more: 1.10, hop: .22, flank: .36, full: .2, lane: 2 }, torii: { more: .80, hop: .15, flank: .45, full: .2 }, mill: { more: 1.15, hop: .20, flank: .35, full: .15 },
  vault: { more: 1.00, hop: .15, flank: .35, full: .1 }, gorge: { more: 1.00, hop: .30, flank: .15, full: .1 }, castle: { more: 1.25, hop: .14, flank: .30, full: .2 }, neon: { more: .95, hop: .20, flank: .40, full: .2 },
  // the canal that is on no map: as full as the second year asks for, every place has its breath at the start
  sea: { more: 1.05, hop: .30, flank: .20, full: .15 }, abyss: { more: 1.00, hop: .16, flank: .35, full: .15 }, crystal: { more: 1.10, hop: .22, flank: .35, full: .15 }, moon: { more: 1.00, hop: .18, flank: .40, full: .2 }, lotus: { more: 1.00, hop: .30, flank: .20, full: .15 }, forge: { more: 1.20, hop: .18, flank: .35, full: .15 }, cloud: { more: 1.04, hop: .32, flank: .15, full: .1 }, stars: { more: 1.05, hop: .24, flank: .35, full: .2 },
};
// Set pieces, metres of the ring. Gates stand on the golden path: 628 slide out of the festival, 1407 the last bend of the gorge, 1547 under the first bridge of the castle, 1791 out of the moat into the neon town.
// Hops are gaps with their middle at S: 1061 from the mouth of the vault into the bright gorge, 2036 over the lap line. Calm = no obstacle, long roofs side by side, a ribbon of koban, from the fifth step on shorter (calm()): 684 under the red gates, 1064 the first look into the gorge, 1806 the lights of the neon town;
// its third value: this lane carries no boat there unless he runs on it (gorge: open water that mirrors the maples). Empty = nothing on the path but the gate that follows (third value 1: on the other lanes neither, so that the first of the red gates stands free in the picture once he has slid under the last lintel of the festival).
//
// Events: one machine of its own per zone, each built on the known verbs and hit boxes. What moves is only how the obstacle gets into its place (props_ev.js): the moment is a function of his distance, so luck never decides.
//   [S, hit box, event]: 505 rice bales on a crane swing over from the neighbouring lane, slide | 848 the stamp of the mill falls on the beat and stays down, jump | 1609 snow slides off the bridge of the castle, jump | 1893 a paper dragon dives over the roofs, slide
//   SWERVE 990: an iron grille comes down in his lane of the storehouse, the roof beside it is laid for him   BREAK 1262: the chain between two hulls snaps, the gap opens before his eyes
// Nothing else asks for anything within a breath around them (tuning.js solo()), on no lane.
export const GATES = [[505, 'lintel', 'swing'], [628, 'lintel'], [848, 'cargo', 'hammer'], [1407, 'lintel'], [1547, 'lintel'], [1609, 'cargo', 'snow'], [1791, 'lintel'], [1893, 'lintel', 'dragon'],
  [2172, 'lintel', 'net'], [2448, 'cargo', 'anchor'], [2684, 'cargo', 'shard'], [2940, 'cargo', 'odoshi'], [3200, 'lintel', 'tonbo'], [3450, 'lintel', 'ladle'], [3708, 'lintel', 'kites'], [3970, 'cargo', 'meteor']], SWERVE = [990], BREAK = 1262;
export const HOPS = [1061, BREAK, 2036, 3568, LOOP - 4], CALM = [[684, 742], [1064, 1236, 2], [1806, 1872], [1918, 1962], [2046, 2098], [2812, 2840], [3574, 3620]], EMPTY = [[1338, 1398], [634, 690, 1]];
const EVS = [...GATES.filter(x => x[2]).map(x => x[0]), ...SWERVE];
// He runs through a piece of every place several times (course.js). What belongs to the way in or to the way out comes once; where a place comes round four times or more, its machine works every second time, in a short piece (mill, storehouse) every third
const FIRST = new Set([1061, 684, 1064, 1806, 2046, 2812, 3574]), LAST = new Set([628, 634, 1791, 1918, 2036, 3568, LOOP - 4]);
export const spots = S => { if (FIRST.has(S)) return [course.first(S)]; if (LAST.has(S)) return [course.last(S)]; const L = course.every(S); const n = course.legS(S).L < 150 ? 3 : 2; return L.length > 3 ? L.filter((_, k) => k % n === 1) : L; };
let laid = -1; const lay = new Map(), along = (list, f) => { if (laid !== course.ver) { laid = course.ver; lay.clear(); } let L = lay.get(list); if (!L) lay.set(list, L = list.flatMap(x => spots(f(x)).map(v => [v, x])).sort((p, q) => p[0] - q[0])); return L; };
const HOP = 5.8, GAP = v => Math.min(5, Math.max(4, v * .22)), ARC = v => Math.min(3.5, Math.max(3, v * .175));   // gap of a set-piece hop; distance of the coins in a line: far enough apart to read as single coins; the same in the arc of a jump
const SLACK = v => v * .115 + Math.max(0, v - 28) * .7;      // so far may a set-piece hop lie beside its place (he flies for .7 s); the faster he is the more, or the roofs, which are whole hulls long, would not fit in between any more
const LOWC = .58, LEAD = 12, PAIR = .75;      // PAIR: how often a wall in the middle closes one side as well, late in the run
// --- the grammar of the dance. Every action has a place p (where the key goes down) and a kind: J jump (H: only for coins), S slide, L change of lane, O nothing. All times in seconds
const UP = T.JUMP_V / T.GRAV, DUCK = .30, AIR = .83, WAIT = 1;      // key to the top of the jump; key to the crossbar; from jump to jump or slide to slide; quiet before and after the debut of a new kind
const reach = P => .33 + (P - .40) * .60;                  // the wall he dodges stands this far behind the place where he changes lanes
// the least time between action a and action b (P: shortest pause there, wall: a was forced by a wall). Behind a wall the lane beside it stays free for .45 s, so what he meets there comes a little later
const need = (a, b, P, wall) => a === 'O' ? 0 : a === 'L' ? (b === 'L' ? Math.max(P + .03, .47) : wall ? Math.max(P, reach(P) + (b === 'S' ? .17 : .11)) : P) : (a === 'S') === (b === 'S') && b !== 'L' ? Math.max(P, AIR) : P;
const ramp = s => { const t = Math.min(1, Math.max(0, (s - 120) / 900)); return t * t * (3 - 2 * t); };      // 0 the first town, 1 from the end of the first kilometre on: how much of the canal belongs to the boats
const ease = k => k * k * (3 - 2 * k) * .4 + (1 - (1 - k) ** 2.4) * .6;      // how he moves over (player.js)
const FULL = 130, eye = new Ways();
// never more of one kind than this in any VIEW metres of the canal, on all lanes together (row: whole rows): what moves is drawn from instance lists of a fixed length (props_block.js, props_move.js), and a wall that is not drawn would be a trap
export const CROWD = { stack: 12, roll: 5, row: 4, top: 8, kasa: 8 }, VIEW = 290;

export class Level {
  constructor(seed = 1, V0 = 0, o) { this.reset(seed, V0, o); }
  // V0 = where on the way the run starts (metres V of course.js, not S of the ring); open: false skips the taught opening
  // at = metres that are already behind him (stills and tests of the later steps): everything is laid from there on, and he stands at V0 there. gallery = kind of obstacle (tuning.js STEPS): three long roofs side by side and nothing but that kind, the first one GALLERY metres ahead
  reset(seed = 1, V0 = 0, { open = true, at = 0, gallery = null } = {}) {
    this.at = at; this.age = course.S(V0) - travel(at); if (at) { V0 -= travel(at); open = false; }
    this.seed = seed; this.rng = makeRng(seed); this.boats = []; this.obstacles = []; this.coins = []; this.pickups = []; this.soft = []; this.path = []; this.gone = []; this.turns = []; this.last = -1; this.uid = 0; this.V0 = V0; this.end = [0, 0, 0]; this.nextPickup = 430 + at; this.lastN = 0; this.xtra = false; this.still = false;
    // the golden path as it is being laid: lane and from = where he is now and since when, act = his last action, after = no action before this place, left = actions until the next breath, beat = how much longer than the shortest pause the pauses are now, owe / oweL = actions and lane changes that are behind the plan (PACE)
    this.lane = 1; this.from = 0; this.act = { p: 0, k: 'O' }; this.acts = []; this.after = 0; this.left = 2; this.beat = 1.3; this.owe = this.oweL = 0; this.zig = true;
    this.off = new Set(); this.sure = at + 60; this.hush = 0; this.done = 0; this.odd = 0; this.rows = 0; this.met = {}; this.quiet = []; this.rich = []; this.clear = 0; this.hold = [-1, 0]; this.lastCoin = 0; for (const [d, k] of STEPS) if (k && d < at) this.met[k] = d;      // done: up to here the other lanes are finished. met: where he has met a kind of obstacle for the first time
    if (gallery) { this._gallery(gallery, at); return; }
    if (open) this._opening(); else { this._boat(1, at - 34, 6, 0); this._boat(0, at + 8, 2); if (STYLE[this.zoneAt(at + 110)].lane === 2) this._boat(2, at + 20, 8); else this._boat(2, at + 34, 2); this.g = 1; this.enter = at + 42; this._row(LANES[1], at + 6, at + 45, 15.2); this.act.p = at + 30; this.after = this.done = this.lastCoin = at + 45; }      // first coins, then the first obstacle: one mistake can be paid for
  }
  // --- way <-> lanes. city: V, it goes on counting behind the end of the year
  city(s) { return this.V0 + travel(s); }
  sAt(V) { let s = Math.max(0, (V - this.V0) / 1.5); for (let i = 0; i < 6; i++) s = Math.max(0, s + (V - this.city(s)) / 1.5); return s; }
  zoneAt(s) { return course.leg(this.city(s)).id; }
  // occurrences of the ring positions `list` between s = a and b, as distances
  *_in(list, a, b, f = x => x) { const A = this.city(a), B = this.city(b), L = along(list, f), T = course.total; for (let l = Math.floor(A / T); l * T < B; l++) for (const [v, x] of L) { const V = v + l * T; if (V >= A && V < B) yield [this.sAt(V), x]; } }
  gates(a, b) { return [...this._in(GATES, a, b, x => x[0])].filter(([s, x]) => x[2] || !this.off.has(Math.round(this.city(s)))).map(([s, x]) => ({ s, t: x[1], ev: x[2] })); }
  // the grilles
  *swerves(a, b) { for (const q of this._in(SWERVE, a, b)) if (!this.off.has(Math.round(this.city(q[0])))) yield q; }
  event(a, b) { for (const [s, x] of this._in(EVS, a, b)) if (!SWERVE.includes(x) || !this.off.has(Math.round(this.city(s)))) return s; return 0; }
  // Something new has been due for a while and the canal gives it no room: this time the grille stays up, a gate is left out, a quiet place is soon over
  _yield(a, b) {
    const V = runSpeed(a), leave = (list, m, f = x => x, ok = () => true) => { for (const [s, x] of this._in(list, a, b, f)) { const k = ok(x) && this._due(s - m); if (!k) continue; const [p, q] = this._room(this.enter, s, k); if (q - p < V * 4.2) this.off.add(Math.round(this.city(s))); } };
    leave(SWERVE, 90); leave(GATES, 60, x => x[0], x => !x[2]); leave(CALM, 10, x => x[0]);
  }
  hop(a, b) { for (const [s] of this._in(HOPS, a, b)) return s; return 0; }
  // the show places. Later in the run they end earlier: a breath, no rest
  calm(a, b) { const out = []; for (const [s, c] of this._in(CALM, a - 140, b, x => x[0])) { const k = this.off.has(Math.round(this.city(s))) ? .35 : (.9 - .65 * smooth(700, 1500, s)), e = s + k * (c[1] - c[0]) / (travel(s + 1) - travel(s)); if (e > a && s < b) out.push([s, e, c[2]]); } return out; }

  _boat(lane, s0, cars, kind) {
    const r = this.rng, t = { id: this.uid++, lane, s0, s1: s0 + LEN(cars), cars, line: r.int(0, 5), kind: kind !== undefined ? 'tail' : r.chance(.3) ? 'head' : 'tail', seed: r.int(0, 9999), obj: null };
    this.boats.push(t); this.end[lane] = Math.max(this.end[lane], t.s1); return t;
  }
  roofAt(lane, s, pad = 0.35) { for (const t of this.boats) if (t.lane === lane && s >= t.s0 - pad && s <= t.s1 + pad) return t; return null; }
  // laps finished when s metres are behind him, counted like the message on the screen (game.js)
  lap(s) { return s > 200 ? this._gates(s) - this._gates(200) : 0; }      // years: the way has two of them, the old canal and the one that is on no map
  _gates(s) { const V = this.city(s), T = course.total; return 2 * Math.floor(V / T) + (mod(V, T) >= course.end(YEAR) ? 1 : 0); }
  // 0 .. 1: rises all the time, and by a step of about .1 with every YEAR metres that he has travelled ("it gets a little harder"). For the length of the roofs; how much there is to do says tuning.js PACE
  difficulty(s) { return 1 - Math.exp(-Math.max(0, s - 120) / 900 - .18 * (s > 200 ? Math.floor((this.age + travel(s)) / YEAR) - Math.floor((this.age + travel(200)) / YEAR) : 0)); }
  overlap(s) { return runSpeed(s) * (1.75 - .55 * this.difficulty(s)); }      // time to see and make a lane change

  _gallery(kind, at) {
    for (let l = 0; l < 3; l++) this._boat(l, at - 34, 20, 0); this.g = 1; this.still = true; const v = runSpeed(at), R = this.rng; let n = 0;
    for (let s = at + Level.GALLERY; s < this.end[1] - 60; s += v * 3) { n++; if (kind === 'row') { const t = n & 1 ? 'lintel' : 'cargo'; for (let l = 0; l < 3; l++) this._obst(l, s, t, undefined, { kind, row: n, lanes: [0, 1, 2], lead: l === 0 }); continue; }
      const o = this._obst(1, s, kind === 'roll' ? 'cargo' : 'wall', undefined, { kind }); if (kind === 'roll') o.run = v * 1.6; if (kind === 'top') o.from = n & 1 ? 0 : 2; o.seed = R.int(0, 99); }
  }
  static GALLERY = 90;
  // --- the first 20 seconds teach by layout: collect, jump, change lanes, slide, change back, clear a gap, then jump and slide in a row
  _opening() {
    const c = LANES, v = 15.2; this._boat(1, -34, 6, 0); this._boat(0, -52, 5, 0); this._boat(0, 60, 3); this._boat(0, 122, 4);      // left of him a plain long roof: the title letters stand over it
    this._boat(2, 38, 5, 0); this._boat(1, 97, 4, 0); this._boat(1, 173, 5, 0); this._boat(2, 146, 2);
    this._row(c[1], 8, 38, v); this._obst(1, 46, 'cargo'); this._arc(c[1], 46, v); this._curve(c[1], c[2], 56, 72, v);
    this._obst(2, 94, 'lintel'); this._low(c[2], 94, v); this._curve(c[2], c[1], 107, 124, v);
    this._row(c[1], 125, 139, v); this._high(1, 143, v); this._row(c[1], 149, 160, v); this._arc(c[1], 170.6, v);
    this.path.push({ lane: 1, a: 0, b: 64, sw: [54, 71], to: 2 }, { lane: 2, a: 64, b: 115, sw: [106, 126], to: 1 }, { lane: 1, a: 115, b: 168.2, hop: 4.8 }); this.g = 1; this.enter = this.from = 173; this.act = { p: 165, k: 'J' }; this.done = 178; this.after = 177; this.lastCoin = 177;
  }

  // extend everything up to s. The last roof is laid but still empty: it is filled when it is known how he leaves it. FULL metres before s everything has its place, so that nothing ever pops up near him
  generate(limit) { if (this.still) return; let guard = 0; while ((this.end[this.g] < limit || this.act.p < limit - FULL) && guard++ < 200) this._event(); }
  // all the ways the golden path can go on from the end E of the current roof
  _options(E, v, X) {
    const r = this.rng, g = this.g, ov = this.overlap(E), D = this.difficulty(E), k = ramp(E), out = [], gmax = Math.min(v * .4, 6.6 + 1.5 * D), more = Math.round((v - 15) / 5 + k), far = 6 + more + Math.round(k * 2) + (this.event(E, E + v * 9) || this._due(E + v * 4) ? 4 : 0);      // long roofs where an event waits or something new
    const forced = this.hop(E - 1 - SLACK(v), E + HOP + 1 + SLACK(v));
    if (forced) { for (const n of [5, 6, 7, 8, 9]) out.push({ kind: 'hop', gap: HOP, n, end: E + HOP + LEN(n), set: true }); return out; }
    const hop = (gap, n) => LEN(n) > v * 1.75 && out.push({ kind: 'hop', gap, n, end: E + gap + LEN(n) }), sw = (l, s0, n) => s0 + LEN(n) > E + v * 1.7 && out.push({ kind: 'switch', l, s0, n, end: s0 + LEN(n), fresh: true });      // every roof is long enough to breathe before the next decision
    for (let i = 0; i < 6; i++) hop(r.range(4.6, gmax), r.int(3 + more, far));
    for (const l of [g - 1, g + 1]) { if (l < 0 || l > 2) continue; const lo = Math.max(this.end[l] + 3.2, E - ov - 18), hi = E - ov;
      if (lo < hi) { for (let i = 0; i < 7; i++) sw(l, r.range(lo, hi), r.int(3 + more, far)); if (X) for (let n = 2; n < 18; n++) { const s0 = X - LEN(n); if (s0 >= lo && s0 <= hi) sw(l, s0, n); } }
      else if (this.end[l] >= E + v * 1.8) { let t = null; for (const q of this.boats) if (q.lane === l && q.s1 === this.end[l]) t = q; if (t && t.s0 <= E - ov * .75) out.push({ kind: 'switch', l, s0: t.s0, n: t.cars, end: t.s1, fresh: false }); } }
    if (X) for (let n = 2; n < 18; n++) { const gap = clamp(X - LEN(n) - E, 4.4, gmax); if (Math.abs(X - LEN(n) - E - gap) < SLACK(v)) hop(gap, n); }      // he flies for .7 s: the gap may lie a few steps beside its place
    return out;
  }
  // how well does the next roof end where the canal wants it? lower is better
  _score(o, E, v, X, st) {
    const e = o.end, kind = this._due(e - v * 3.2), z0 = e - this.overlap(e) - 6, z1 = e + v * .85; let p = this.rng() * 6;       // z0..z1: the stretch where he will be busy with the next transition
    p += (o.kind === 'hop' ? 1 - st.hop : st.hop) * 9 + (o.kind === 'hop' ? 1 : -1) * Math.max(-1, this.oweL) * 3; if (o.n === this.lastN) p += 2; if (o.kind === 'switch' && !o.fresh) p += 1.5 * (1 - ramp(E)); const like = STYLE[this.zoneAt((E + e) * .5 + 8)].lane; if (like !== undefined) { const l = o.kind === 'hop' ? this.g : o.l; p += Math.abs(l - like) * 24; if (l === like) p -= Math.min(24, Math.max(0, e - E - 40) * .4); }      // and stays there: long roofs
    if (X) { if (Math.abs(e - X) < SLACK(v)) p -= 400 - Math.abs(e - X) * 4; else if (e > X - v * 2.6 && e < X + 40) p += e > X - v * 1.8 ? 300 : 60; }
    if (kind) { const [x, y] = this._room((o.kind === 'hop' ? E : E - v * .7) + v * .3, e - v * .5, kind); p += clamp(3.7 - (y - x) / v, 0, 3) * 60; }      // something new needs room for itself
    // a set piece needs a run-up on its roof (an event a longer one) and must be over before the next change begins
    const hopEnd = X && Math.abs(e - X) < SLACK(v), w1 = e - v * .66, w0 = hopEnd ? w1 : w1 - this.overlap(e), cost = (q, a, b, k) => (q > a && q < b ? k : 0);
    for (const q of this.gates(w0, e + v * 1.9)) p += cost(q.s, w1, e + v * (q.ev ? 1.9 : .95), q.ev ? 90 : 70) + cost(q.s, w0, w1, 30);      // in the last stretch it is only lost if he changes boats there
    if (o.kind === 'switch') for (const q of this.gates(E - v * .66 - this.overlap(E), E - v * .66)) p += q.ev ? 90 : 70; for (const [q] of this.swerves(w0 - v * .7, e + v * 2.3)) p += cost(q, w1 - v * .7, e + v * 2.3, 120) + cost(q, w0 - v * .7, w1 - v * .7, 40);
    if (o.kind === 'switch') for (const [q] of this.swerves(E - v * 1.36 - this.overlap(E), E)) p += 120;
    for (const [a, b] of this.calm(z0, z1)) p += 12 + Math.max(0, Math.min(b, z1) - Math.max(a, z0)) * .8; return p;
  }
  _event() {
    const r = this.rng, g = this.g, E = this.end[g], a = this.enter, v = runSpeed(E), st = STYLE[this.zoneAt(E)], ov = this.overlap(E), far = Math.max(1, v / 26); this._yield(E, E + v * 14); const hx = this.hop(E + 3, E + 330 * far), X = hx ? hx - HOP / 2 : 0;
    let o = null, best = 1e9; for (const c of this._options(E, v, X)) { const p = this._score(c, E, v, X, st); if (p < best) { best = p; o = c; } } this.lastN = o.n; let out, sw0, sw1;
    if (o.kind === 'hop') { // same lane, jumpable gap
      const t = this._boat(g, E + o.gap, o.n); if (o.set) for (const [q] of this._in([BREAK], E - 6, E + o.gap + 6)) t.brk = { e: E, gap: o.gap }; out = { p: E + o.gap / 2 - v * UP, k: 'J' }; this.enter = t.s0;
    } else { if (o.fresh) this._boat(o.l, o.s0, o.n); sw0 = Math.max(o.s0 + 1.5, E - ov, a + 2); sw1 = E - 1.5; this.g = o.l; const p = Math.min(sw0 + v * .35, (sw0 + sw1) / 2); out = { p: p + Math.max(0, sw1 - v * .4 - p) * ramp(E), k: 'L', min: Math.min(p, sw0 + v * .15) }; const d = this._due(p); if (d && d !== 'roll' && d !== 'row') out.p = Math.max(out.min, Math.min(out.p, E - 4 - v * (reach(pace(E, 1)) + .12))); this.enter = out.p; }      // switch window sw0 .. sw1. Later on he dances until close to the end of the old boat, and changes on the beat; but where he is to meet a new wall it needs its place before the end of the boat
    // the boats beside the new roof come first: what happens on the old one has to know them
    this._reserve(); const e = this.end[this.g], nx = this.hop(e + 3, e + 260 * far), cap = nx ? e - this.overlap(e) - 23 : 1e9, c = this.calm(this.enter - 20, e - 30)[0], k = ramp(e); let on = !nx && r.chance(k * .85);
    for (const l of r.chance(.5) ? [0, 1, 2] : [2, 1, 0]) if (l !== this.g) { const on1 = on && Math.abs(l - this.g) === 1; if (on1) on = false; this._fill(l, on1 ? e + v * r.range(1.9, 3.4) : e - 46 - r.range(0, 30), cap, c); }      // sometimes the boat beside him goes on where his own ends: then he may change to it
    // the end of his boat forces him over; a wall in front of the end says so earlier. A good place to meet a new kind for the first time, too
    const P = pace(out.p, 1), V = runSpeed(out.p), d = o.kind === 'switch' ? this._due(out.p - 1) : null, first = d && d !== 'roll' && d !== 'row' && !this.gates(out.p - V * 1.6, out.p + V * 2).length && !this.calm(out.p - V, out.p + V * 2).length ? d : null, R = V * (reach(P) + (first ? .1 : 0)); out.pad = first && out.p + R < E - 3 ? WAIT : 0;
    this._dance(g, a, E, out); if (out.min) this.enter = out.p = Math.min(out.p, Math.max(out.min, this.after, this.act.p + V * Math.max(out.pad, need(this.act.k, 'L', P, this.act.wall) * 1.04))); const W = out.p + R, wall = o.kind === 'switch' && W < E - 3 && !this.calm(W - 1, W + 1).length;
    if (wall) { const fresh = first && this.met[first] === undefined && this.act.p < out.p - V * (WAIT - .02) && this.after < out.p; out.wall = fresh ? this._new(first, this._wall(g, o.l, W, first, { debut: true }), W, .3) : this._block(g, o.l, W, k); if (fresh && out.wall) this.after = W + V * (WAIT - DUCK); }
    if (o.kind === 'hop') { this._did(out.p, 'J', { hop: true }); this.path.push({ lane: g, a: this.from, b: E, hop: o.gap, set: o.set }); this.from = this.enter; } else this._go(o.l, out.p, { sw: [sw0, sw1], free: sw0 - 6, wall: out.wall });
    this._crowd(out.p - v * .3); this._trail();
  }
  // Roofs that have to be there before the others are laid: beside a grille (onto that one he has to change), and where he meets a new kind of obstacle for the first time
  _reserve() {
    const g = this.g, e = this.end[g], side = g === 1 ? (this.rng.chance(.5) ? [0, 2] : [2, 0]) : [1];
    const v = runSpeed(this.enter), k = this._due(e - v * 3.2), room = k ? this._room(this.enter + v * .3, e - v * .5, k) : null, news = () => { const [x, y] = room; for (const l of side) { const t = this.roofAt(l, x); if (t && t.s1 > Math.min(y, x + v * 3)) break; const a = Math.max(x, this.done + 4, this.end[l] + 3.4), b = Math.min(y, a + v * 6); if (b > a + v * 2.4 && this._roof(l, a, b)) break; } }; let told = !room;
    // one after the other as they come along the canal: behind a roof that lies there already nothing can be laid any more
    for (const [s] of this.swerves(this.enter, e)) { const v = runSpeed(s), a = s - v * 1.75, b = s + v * (1.1 - .2 * clamp((v - 28) / 7, 0, 1)); if (!told && room[0] < a) { told = true; news(); } if (a < this.enter + v * .1 || b > e - v * .38 || this.turns.some(t => t.s === s)) continue; for (const l of side) if (this._roof(l, a, b)) { this.turns.push({ s, l, g }); this._drop(l, a - v * .4, b + v * .4); break; } }
    if (!told) news();
  }
  // the longest stretch between a and b without any set piece, where the kind k may be shown for the first time
  _room(a, b, k) {
    const V = runSpeed(a), from = STEPS.find(q => q[1] === k)[0], cut = []; let x = Math.max(a, from - V * .8), best = [x, x]; for (const q of this.gates(x - V, b + V)) cut.push([q.s - V * (q.ev ? 1.6 : .4), q.s + V * (q.ev ? .9 : .4)]); for (const [s] of this.swerves(x - V, b + V)) cut.push([s - V * 2, s + V * 1.4]);
    for (const c of this.calm(x, b)) cut.push([c[0] - V * .3, c[1] - V * .4]); for (const [s] of this._in(EMPTY, x - 60, b, q => q[0])) cut.push([s, s + 24]); cut.push([b, b]); cut.sort((p, q) => p[0] - q[0]); for (const [p, q] of cut) { if (p - x > best[1] - best[0]) best = [x, p]; x = Math.max(x, q); } return best;
  }
  // boats on the lanes that are not the golden path. cap: nothing may end later (a set piece needs the lane); c: calm stretch, wants long roofs. At first they are few and short, later one lies beside him nearly all the time: he needs it
  _fill(l, upto, cap, c) {
    const r = this.rng; let guard = 0; while (this.end[l] < upto && guard++ < 9) { const from = this.end[l], st = STYLE[this.zoneAt(from + 20)], k = ramp(from), like = st.lane === l && k < .75, v = runSpeed(from); let s0 = from + (like ? r.range(40, 80) : r.chance(st.flank + (.95 - st.flank) * Math.min(1, k * 1.4 + .08)) ? r.range(4, 7) : r.range(18, 60)), n = like ? 1 : r.int(1 + Math.round(6 * k), 3 + Math.round(11 * k));
      if (s0 - from > v * .6 && s0 - from < v * .9) s0 = from + v * .9;      // too wide for a jump, too narrow for a fall and the big jump out of the water: nobody could get over that
      if (c && s0 < c[1] - 20 && s0 + 60 > c[0]) { if (c[2] === l) { if (c[1] > upto) break; this.end[l] = c[1]; continue; } n = Math.max(2, Math.min(9, Math.ceil((c[1] - s0) / HULL_PITCH))); if (s0 > c[0] + 8) s0 = Math.max(this.end[l] + 4, c[0] + 2); }
      else if (!r.chance(st.full + (.8 - st.full) * k)) { const f = this._open(l, s0, s0 + LEN(n)); if (f > s0) { if (f > upto) break; this.end[l] = f; continue; } }      // both others lie there already: leave this lane open
      for (const [q] of this.swerves(s0, s0 + 330)) { const V = runSpeed(q); if (s0 < q + V * 2 && s0 + LEN(n) > q - V * 2.2 && !this.turns.some(t => t.s === q)) n = Math.floor((q - V * 2.2 - s0 + BOAT.HULL_GAP) / HULL_PITCH); }      // the grille lays its own roof
      if (n < 1 || (s0 > upto && s0 - upto > 30)) break; while (n > 1 && s0 + LEN(n) > cap) n--; if (s0 + LEN(n) > cap) break; this._boat(l, s0, n); }
  }
  // if both other lanes carry roofs over more than a third of [a,b]: the place where that ends, else a
  _open(l, a, b) { let k = 0, m = 0, e = a; for (let s = a; s < b; s += 5, m++) if (this.roofAt((l + 1) % 3, s) && this.roofAt((l + 2) % 3, s)) { k++; e = s + 5; } return k > m * .34 ? e : a; }
  // is there one roof on lane l over [a,b]? if the lane is still empty, lay one
  _roof(l, a, b) { for (const t of this.boats) if (t.lane === l && t.s0 <= a && t.s1 >= b) return true; if (this.end[l] + 3.2 > a) return false; const s0 = Math.max(this.end[l] + 3.2, a - 9), n = Math.ceil((b - s0 + BOAT.HULL_GAP) / HULL_PITCH); if (n > 17) return false; this._boat(l, s0, n); return true; }

  // --- obstacles ----------------------------------------------------------------------------------------------------------------------------------------
  _obst(lane, s, type, ev, more) { const o = { id: this.uid++, lane, x: LANES[lane], s, type, ev, hit: false, obj: null, seed: this.rng.int(0, 99), ...more }; this.obstacles.push(o); return o; }
  // takes away what stands on lane l between a and b, but nothing of the golden path. gone: their meshes are handed back with the next prune()
  _drop(l, a, b) { let k = 0; for (const o of this.obstacles) if (o.lane !== l || o.s <= a || o.s >= b || o.gold || o.row) this.obstacles[k++] = o; else if (o.obj) this.gone.push(o); this.obstacles.length = k; k = 0; for (const c of this.coins) if (!c.extra || Math.abs(c.x - LANES[l]) > 1.2 || c.s <= a || c.s >= b) this.coins[k++] = c; this.coins.length = k; }
  // Is there a free roof beside the wall w: from the shortest pause of this step before it until .45 s behind it?
  _beside(w, V, R) { const a = w.s - R * V - .4, b = w.s + .45 * V + .4; out: for (const l of [w.lane - 1, w.lane + 1]) { if (l < 0 || l > 2) continue; const t = this.roofAt(l, w.s); if (!t || t.s0 > a || t.s1 < b) continue; for (const q of this.obstacles) if (q.lane === l && q.s > a && q.s < b) continue out; return true; } return false; }
  // would one more of this kind at s be too many (CROWD)?
  _full(kind, s) { const at = [s]; for (const q of this.obstacles) if (q.kind === kind && (!q.row || q.lead) && Math.abs(q.s - s) < VIEW) at.push(q.s); if (at.length <= CROWD[kind]) return false; return at.some(a => a <= s && at.filter(b => b >= a && b < a + VIEW).length > CROWD[kind]); }
  // the rules of the kinds (tuning.js STEPS) for o and for everything near it
  _rules(o) {
    const V = runSpeed(o.s), R = pace(o.s, 1), sudden = q => q.kind === 'kasa' || q.kind === 'top'; if (!this.roofAt(o.lane, o.s, -1)) return false; if (o.type === 'wall' && !o.pair && !this._beside(o, V, R)) return false; if (o.from !== undefined && !this.roofAt(o.from, o.s, -3.2)) return false; if (o.run && !(this.roofAt(o.lane, o.s, 0)?.s1 > o.s + o.run)) return false;
    for (const q of this.obstacles) { const d = q.s - o.s, m = Math.abs(d); if (q === o || m > 2.2 * V || (o.row && q.row === o.row)) continue; if (o.pair ? o.pair === q.id : q.pair === o.id) continue;
      if ((o.run && q.from === o.lane && d > -3.6 && d < o.run + 3.6) || (q.run && o.from === q.lane && d < 3.6 && -d < q.run + 3.6)) return false; if (q.ev && m < V * solo(o.s)) return false;      // a top waits where a barrel would come rolling
      if (q.lane === o.lane) { if (m < (o.gold && q.gold ? .3 : .52) * V || (m < .52 * V && sudden(d > 0 ? o : q)) || (d > 0 ? o.run && d < o.run + 1 : q.run && -d < q.run + 1)) return false; }
      else if (m < 3.6 && (o.from === q.lane || q.from === o.lane)) return false; else if (q.type === 'wall' && !q.pair && m < 1.3 * V && !this._beside(q, V, R)) return false; }
    return true;
  }
  _fair(s) { const V = runSpeed(s); return !eye.look(this, s - 2.3 * V, s + 2.1 * V, V).trap(this, V); }
  // puts all of `list` on the roofs, or nothing. Obstacles of the golden path (gold) may push others aside
  _try(list) {
    const n = this.obstacles.length; for (const o of list) this.obstacles.push(o); let ok = list.every(o => this._rules(o)) && this._fair(list[0].s); if (ok) return true;
    if (list[0].gold && this.obstacles.some(q => !q.gold && !q.ev && Math.abs(q.s - list[0].s) < 2 * runSpeed(q.s))) { this.obstacles.length = n; for (let l = 0; l < 3; l++) { const V = runSpeed(list[0].s); this._drop(l, list[0].s - V * 1.2, list[0].s + V * 2); } const k = this.obstacles.length; for (const o of list) this.obstacles.push(o); ok = list.every(o => this._rules(o)) && this._fair(list[0].s); if (!ok) this.obstacles.length = k; return ok; }
    this.obstacles.length = n; return false;
  }
  _make(lane, s, type, kind, more) { return { id: this.uid++, lane, x: LANES[lane], s, type, ev: undefined, hit: false, obj: null, seed: this.rng.int(0, 99), kind, ...more }; }
  // one line over every lane that has a roof at s; null where a boat begins or ends just there, or where he is alone
  _line(s, type, more) { const on = []; for (let l = 0; l < 3; l++) { if (this.roofAt(l, s, -5)) on.push(l); else if (this.boats.some(t => t.lane === l && t.s0 < s + 5 && t.s1 > s - 5)) return null; } if (on.length < 2) return null; const row = ++this.rows; return on.map((l, i) => this._make(l, s, type, 'row', { row, lanes: on, lead: !i, ...more })); }

  // --- the golden path ----------------------------------------------------------------------------------------------------------------------------------
  // an action at the place p: book it, and what is owed to the plan
  _did(p, k, more) { const q = this.act, m = Math.max(0, p - q.p) / runSpeed(p) / 60; this.owe = clamp(this.owe + m * pace(p, 2) - 1, -3, 9); this.oweL = clamp(this.oweL + m * pace(p, 3) - (k === 'L' ? 1 : 0), -2.5, 5); this.act = { p, k, V: runSpeed(p), x: LANES[this.lane], x1: LANES[this.lane], ...more }; this.acts.push(this.act); this.left--; }
  _go(to, p, more = {}) { const V = runSpeed(p); this._did(p, 'L', { x1: LANES[to], wall: more.wall }); this.path.push({ lane: this.lane, a: this.from, b: p, at: p, to, sw: more.sw ?? [p - V * .2, p + V * .2], free: this.free }); this.free = more.free; this.lane = to; this.from = p; }
  // the first kind of obstacle that he should know at the place s and has not met yet
  _due(s) { for (const [d, k] of STEPS) if (k && d <= s && this.met[k] === undefined) return k; return null; }
  // Everything that happens between the place a, where he comes onto the roof of lane g, and out, the action with which he leaves it at its end E: set pieces, quiet places and events first, dances between them
  _dance(g, a, E, out) {
    const v = runSpeed(a), fix = [], P = pace(a, 1), SOLO = solo(a);
    for (const q of this.gates(a, E + v * 1.4)) if (!(q.s > E && (!q.ev || q.ev === 'snow')) && q.s !== this.last) fix.push({ p: Math.min(q.s, ((!q.ev && this.event(q.s, q.s + v * 2.2)) || 1e9) - v * (SOLO + .05)) - v * (q.t === 'cargo' ? UP : DUCK), k: q.t === 'cargo' ? 'J' : 'S', pad: q.ev ? SOLO : 0, q });
    for (const t of this.turns) if (t.g === g && t.s > a && t.s < E) fix.push({ p: t.s - v * 1.4, k: 'L', pad: .85, t }); for (const c of this.calm(a, E)) fix.push({ p: Math.max(a, c[0] - v * .3), k: 'O', pad: .45, c }); for (const [s] of this._in(EMPTY, a - 60, E, x => x[0])) fix.push({ p: Math.max(a, s), k: 'O', pad: .4, till: s + 34 - 22 * ramp(a) });
    for (const f of fix) f.p = Math.min(f.p, out.p - v * (f.q?.ev ? Math.max(.75, need(f.k, out.k, P)) : f.k === 'O' ? 0 : need(f.k, out.k, P))); fix.sort((p, q) => p.p - q.p); for (let i = 0; i < fix.length; i++) { const f = fix[i]; if (f.k === 'O') f.then = fix.slice(i + 1).find(x => x.k !== 'O') ?? out; this._weave(g, f); this._set(g, f, out, v, P); } this._weave(g, out); if (this.lane !== g) this._go(g, Math.min(this.act.p + v * P, out.p - v * .2));
  }
  // a fixed point of the canal, moved a little if he is not ready for it there
  _set(g, f, out, v, P) {
    v = runSpeed(f.p); const SOLO = solo(f.p); let before = Math.max(this.after, this.act.p + v * Math.max(f.pad, need(this.act.k, f.k, P, this.act.wall)));
    if (f.q) { const { s, t, ev } = f.q, off = v * (f.k === 'J' ? UP : DUCK); if (ev) for (const o of this.obstacles) if (o.gold) before = Math.max(before, o.s + v * (SOLO + .04) - off); const next = ev ? 0 : this.event(s, s + v * 2.2), hi = Math.min(out.p - v * Math.max(ev ? .75 : 0, need(f.k, out.k, P)), next ? next - v * (SOLO + .03) - off : 1e9), p = Math.min(hi, Math.max(before, f.p - (ev === 'swing' || ev === 'dragon' ? 12 : ev ? 0 : next ? 9 : 6))); if (p < before || Math.abs(p + off - s) > (ev && ev !== 'snow' ? 34 : 9)) return; if (ev) { this.last = s; for (let l = 0; l < 3; l++) this._drop(l, p + off - v * SOLO, p + off + v * SOLO); }
      this._did(p, f.k, { set: true }); this._obst(g, p + off, t, ev, { gold: true }); if (ev) { this.left = Math.max(this.left, this._long(ramp(p))); this.after = p + off + v * (SOLO - DUCK + .02); this.quiet.push([p + off - v * (SOLO + .04), p + off + v * (SOLO + .04)]); } else if (!this._fair(p + off)) for (let l = 0; l < 3; l++) this._drop(l, p - v, p + v * 1.5); }
    // the grille: over to the roof beside it and back again
    else if (f.t) { const { s, l } = f.t; if (f.p < before - v * .1) this._drop(l, s - v * 2.4, s); this._obst(g, s, 'wall', 'grille', { gold: true }); for (let k = 0; k < 3; k++) this._drop(k, s - v * 1.9, s + v * SOLO); this._go(l, f.p, { wall: true, sw: [s - v * 1.7, s - v * .7] }); this._go(g, s + v * .62, { sw: [s + v * .45, s + v * .9] }); this.left = Math.max(this.left, this._long(ramp(s))); this.after = s + v * (SOLO - DUCK + .02); this.quiet.push([s - v * 1.9, s + v * SOLO]); }
    // calm: a ribbon of coins that swings from roof to roof, or a line that leads into the picture. What the ribbon asks for counts like the rest. It goes on over the next roof if the place is longer than this one (hold: which place it was, and what he had to wait for before it)
    else if (f.c) { const [c0, c1, open] = f.c; if (this.hold[0] !== c0) this.hold = [c0, this.after]; before = Math.max(this.hold[1], this.act.p + v * Math.max(f.pad, need(this.act.k, f.k, P, this.act.wall))); const p = Math.max(before, c0 + v * (c1 - c0 < v * 4 ? .15 : .9)), q = Math.min(out.p - v * P, c1); this.rich.push([Math.max(this.act.p, c0 - v * .2), Math.min(out.p, c1)]); if (q > p) this._ribbon(g, p, q, v, open); this.after = Math.max(this.after, c1 - v * DUCK + 1); this.left = Math.max(this.left, this._long(ramp(c0))); }
    else this.after = Math.max(this.after, f.till - v * UP);
  }
  // Swings over to a neighbouring roof and back; lays the roofs it needs (never on the lane `open`). Where there is none the koban hang high instead
  _ribbon(g, a, b, v, open) {
    const step = v * Math.max(pace(a, 1) + .2, 1.75 - 1.1 * ramp(a)), half = v * .3; let s = a, side = g === 1 ? (open !== undefined ? 2 - open : this.rng.chance(.5) ? 0 : 2) : 1;
    while (s < b) { let on = false; if (s + step + half < b) for (const l of g !== 1 ? [1] : open !== undefined ? [2 - open] : [side, 2 - side]) { const x0 = s - half - 5, x1 = Math.min(b + 4, s + step + half + 6); if (!this._roof(l, x0, x1)) continue; this._drop(l, x0 - v * .3, x1 + v * .8); this._go(l, s); this._go(g, s + step); s += step * 2; side = 2 - l; on = true; break; }
      if (!on) { if (s + v * AIR > b + v * .3) break; this._hang(g, s, false); s += v * Math.max(AIR + .1, step / v); } }
  }
  // something high for the hands: koban, or paper lanterns
  _hang(g, p, lamp) { this._did(p, 'H', { lamp }); this.left++; this.soft.push({ id: this.uid++, kind: lamp ? 'lamp' : 'arc', lane: g, x: LANES[g], s: p + runSpeed(p) * UP, step: this.soft.length % 3, touched: false, done: false, obj: null, seed: this.rng.int(0, 99) }); }
  // The dance: actions one after the other until the fixed point f = { p, k, pad: free seconds it wants before it }. He ends on the lane g on which he began
  _weave(g, f) {
    const r = this.rng; let wait = 0; for (let guard = 0; guard < 90; guard++) {      // wait: so much later than possible, because nothing fitted
      const q = this.act, V = runSpeed(q.p), P = pace(q.p, 1), c = this.lane, left = (f.p - q.p) / V, k = ramp(q.p), away = c !== g; if (left < P * .9 && !away) break;
      if (!away) { const d = this._due(q.p + V * 1.5); if (d && this._debut(d, g, f)) continue; if (this.left <= 0) { this._breathe(g, f, k); continue; } }
      // tail: how long it takes from action a on lane l until he is home again and ready for the fixed point z. when: after how many seconds a can come, 0 = not at all. rim, edge: he has to be off his roof by then (two lanes from home: early enough to come back over the middle one)
      const rim = (l, p) => { const t = this.roofAt(l, p), m = Math.abs(l - g) === 2 ? this.roofAt(1, p) : t; return Math.min(t?.s1 ?? 0, m === t ? 1e9 : (m?.s1 ?? 0) - V * (need('L', 'L', P, true) + .1)); }, edge = away ? (rim(c, q.p + V * .3) - q.p) / V - .12 : 99, tail = (a, l, wall, z) => { const n = Math.abs(l - g), m = Math.max(z.pad || 0, need(n ? 'L' : a, z.k, P, n ? true : wall)); return n ? need(a, 'L', P, wall) + (n - 1) * need('L', 'L', P, true) + m + .06 : m; };
      const when = (a, l, wall) => { const t0 = Math.max(need(q.k, a, P, q.wall), (this.after - q.p) / V, wait && P + wait); let t1 = left - tail(a, l, wall, f); if (f.then) t1 = Math.min(t1, (f.then.p - q.p) / V - tail(a, l, wall, f.then)); if (a === 'L') t1 = Math.min(t1, edge); return t0 > t1 + (a === 'L' && l === g ? .07 : 0) ? 0 : Math.max(t0, Math.min(t1, P * this.beat)); };      // away from home he keeps a little in hand, so that he always gets back
      const list = [], lam = clamp(pace(q.p, 3) / pace(q.p, 2) * 1.15 + .14 * this.oweL, .04, .85), late = away && this.left <= 0;
      for (const n of [c - 1, c + 1]) { if (n < 0 || n > 2) continue; const t = when('L', n, true); if (!t) continue; const p = q.p + t * V, u = this.roofAt(n, p + V * .3), home = n === g; if (!u || u.s0 > p + V * (reach(P) - P - .06) - 1 || (home ? u.s1 : rim(n, p + V * .3)) < p + V * Math.max(reach(P) + .48, home ? 0 : need('L', 'L', P, true) + .3)) continue; list.push({ a: 'L', n, t, w: home ? lam * (late ? 9 : 1.1) + .1 : lam * (away ? (late ? 0 : .7) : .9) * (this.zig || !away ? 1 : 2) }); }
      if (!late) for (const a of ['J', 'S']) { const t = when(a, c, false); if (!t) continue; const p = q.p + t * V; if (p + V * (away ? P + .75 : .4) > rim(c, p + V * UP)) continue; list.push({ a, n: c, t, w: (1 - lam) * .5 * ((q.k === 'S') === (a === 'S') && q.k !== 'L' ? .1 : 1) }); }
      let ok = false; while (list.length && !ok) { let w = r() * list.reduce((x, y) => x + y.w, 0), i = 0; while (i < list.length - 1 && (w -= list[i].w) > 0) i++; const [x] = list.splice(i, 1); if (x.w > 0) ok = this._act(x, g, f, k, V, P); }
      if (ok) wait = 0; else { if (!away) { wait += .12; if (Math.max(this.after, q.p + V * (P + wait)) > f.p) break; continue; } wait = 0; this._go(c < g ? c + 1 : c - 1, q.p + V * need(q.k, 'L', P, q.wall)); }      // nothing fits: home, without a wall
    }
  }
  // a wall of kind `kind` on lane c, he goes to lane n; a top comes from there
  _wall(c, n, s, kind, more) { return [this._make(c, s, 'wall', kind, { gold: true, ...(kind === 'top' && { from: n }), ...more })]; }
  // one of the walls he knows already, or none. From the seventh step on (STEPS) a stack often closes the lane on the other side, too (pair: the wall it belongs to): then only one way is right, and he has to read which. Never beside an umbrella: there he would learn it too late
  _block(c, n, s, k) { const r = this.rng, V = runSpeed(s), have = ['stack', 'kasa', 'top'].filter(q => this.met[q] !== undefined && s > this.met[q] + V * 1.5 && !this._full(q, s)); if (have.length && r.chance(.6 + .4 * k)) for (let i = 0; i < 2; i++) { const w = this._wall(c, n, s, r.pick(have)), m = 2 - n; if (c === 1 && w[0].kind !== 'kasa' && this.roofAt(m, s, -5) && !this._full('stack', s) && r.chance(PAIR * smooth(1100, 2600, s)) && this._try([w[0], this._make(m, s, 'wall', 'stack', { pair: w[0].id })])) return true; if (this._try(w)) return true; } return false; }
  // the obstacles `list` are the first of their kind: they get the place for themselves, for WAIT seconds before and after (and `more`)
  _new(kind, list, s, more) { const V = runSpeed(s); for (let i = 0; i < 3; i++) this._drop(i, s - V * WAIT, s + V * WAIT); if (!list || !this._try(list)) return false; this.met[kind] = s; this.hush = s + V * (WAIT - UP); this.quiet.push([s - V * WAIT, s + V * (WAIT + more)]); return true; }
  // tries one action x = { a: kind, n: lane after it, t: seconds after the last one }
  _act(x, g, f, k, V, P) {
    const r = this.rng, p = this.act.p + x.t * V, c = this.lane, gold = true, met = this.met; if (this.left % 4 === 0) { this.beat = Math.max(1, r.range(1.02, 1.42) - .05 * this.owe); this.zig = r.chance(.6); }
    if (x.a === 'L') { const wall = this._block(c, x.n, p + reach(P) * V, k); if (!wall && met.stack !== undefined && k > .5) return false; this._drop(x.n, p - V * .1, p + V * .6); this._go(x.n, p, { wall }); return true; }
    const s = p + (x.a === 'J' ? UP : DUCK) * V, type = x.a === 'J' ? 'cargo' : 'lintel'; if (met.row !== undefined && s > met.row + V * 1.5 && r.chance(.13) && !this._full('row', s)) { const l = this._line(s, type, { gold }); if (l && this._try(l)) { for (let i = 0; i < 3; i++) this.end[i] = Math.max(this.end[i], s + 4); this._did(p, x.a); return true; } }
    // a rolling barrel needs free roof behind it, so it comes as the last of a passage: he sees it coming towards him all the time
    if (x.a === 'J' && met.roll !== undefined && s > met.roll + V * 1.5 && this.left <= 2 && c === g && r.chance(.75) && !this._full('roll', s)) { const run = Math.min(V * 1.6, (this.roofAt(c, s)?.s1 ?? 0) - s - 1); if (run > V * .9 && s + run + 1 - V * DUCK < f.p && this._try([this._make(c, s, type, 'roll', { gold, run })])) { this._did(p, x.a); this.left = 0; this.clear = s + run + 2; this.after = Math.max(this.after, s + run + 1 - V * DUCK); return true; } }
    if (!this._try([this._make(c, s, type, undefined, { gold })])) return false; this._did(p, x.a); return true;
  }
  // how many actions until the next breath
  _long(k) { return this.rng.int(3, 5) + Math.round(5 * k + clamp(this.owe, -1, 7) * (.4 + .6 * k)); }
  // a breath: coins, something soft for the hands, now and then thunder drum or charm. The further he is behind the plan the shorter it gets
  _breathe(g, f, k) {
    const r = this.rng, q = this.act, V = runSpeed(q.p), P = pace(q.p, 1); if (f.c && k > .15 && f.p - q.p < V * 3) { this.left = 3; return; }      // a quiet place is a breath itself: he dances right up to it
    const B = clamp(r.range(1.3, 2.1) - .16 * this.owe, 1.25, 2.1), t = Math.max(B * .5, need(q.k, 'H', P, q.wall)), p = Math.max(this.after - V * .5, this.hush, q.p + t * V), s = Math.max(p + V * UP, this.clear); this.left = this._long(k); this.after = Math.max(this.after, Math.min(q.p + B * V, f.k === 'O' ? 1e9 : f.p));
    if (s > this.nextPickup && s < f.p - V * .1) { this.after = Math.max(this.after, s + V * .1); this.pickups.push({ id: this.uid++, type: r.chance(.6) ? 'bolt' : 'shield', lane: g, x: LANES[g], y: T.ROOF + 1.05, s, taken: false }); this.nextPickup = s + r.range(620, 900) * runSpeed(s) / 18; return; }
    if (B > 1.3 && r.chance(.75) && [f, f.then].every(z => !z || z.p - p > V * Math.max(z.pad || 0, need('H', z.k, P)))) { const S = course.S(this.city(p)); this._hang(g, p, S < 640 || S > 1806); this.after = Math.max(this.after, p + V * AIR); }
  }
  // The first time: alone, on the way he takes, at a place without a set piece. Nothing else is asked for WAIT seconds before and after it, on no lane
  _debut(kind, g, f) {
    const r = this.rng, q = this.act, P = pace(q.p, 1), V = runSpeed(q.p), aside = kind !== 'roll' && kind !== 'row', a = aside ? 'L' : kind === 'row' && r.chance(.5) ? 'S' : 'J', first = Math.max(q.p + V * (WAIT + (q.wall && !aside ? reach(P) - DUCK : 0)), this.after, STEPS.find(x => x[1] === kind)[0] + 1), home = Math.max(WAIT + .1, reach(P) + .6), last = f.p - V * (aside ? home + Math.max(need('L', f.k, P), f.pad || 0) : Math.max(WAIT, f.pad || 0)), gold = true, debut = true;
    for (let p = first; p <= Math.min(last, first + V * 2); p += V * .25) {
      const back = p + V * home, s = p + V * (aside ? reach(P) + .1 : a === 'J' ? UP : DUCK); let l = null, n = g;
      if (kind === 'roll') l = [this._make(g, s, 'cargo', kind, { gold, debut, run: V * 1.5 })]; else if (kind === 'row') l = this._line(s, a === 'J' ? 'cargo' : 'lintel', { gold, debut }); else for (const m of r.chance(.5) ? [g - 1, g + 1] : [g + 1, g - 1]) if (m >= 0 && m < 3 && !l) { const t = this.roofAt(m, s); if (t && t.s0 < p - V * .4 && t.s1 > back + V * .4) { n = m; l = this._wall(g, m, s, kind, { debut }); } }
      if (!l || !this._new(kind, l, s, aside ? .3 : 0)) continue; if (kind === 'row') for (let i = 0; i < 3; i++) this.end[i] = Math.max(this.end[i], s + 4);
      if (aside) { this._go(n, p, { wall: true }); this._go(g, back); this.after = back + V * .6; } else { this._did(p, a); if (kind === 'roll') this.clear = s + V * 1.5 + 2; this.after = Math.max(p + V * WAIT, kind === 'roll' ? s + V * 1.5 + 1 - V * DUCK : 0); } return true;
    }
    return false;
  }

  // --- the other lanes ----------------------------------------------------------------------------------------------------------------------------------
  // does the golden path need lane l at s? m: clear seconds before he comes and after he has gone
  _golden(l, s, V, P) { const m = (Math.max(.12, P - reach(P)) + .12) * V, hit = (a, b, free) => s > Math.min(a - m, free ?? 1e9) && s < b + V * .4; for (const p of this.path) if (p.lane === l && hit(p.a, p.b, p.free)) return true; return this.lane === l && hit(this.from, 1e9, this.free); }
  // Fills the lanes beside the golden path with obstacles up to B, until there are as many as the plan wants. Each one is put there, looked at and taken away again if somebody could get caught
  _crowd(B) {
    const A = this.done; if (B < A + 4) return; const r = this.rng, V = runSpeed(B), P = pace(B, 1), met = this.met, SOLO = solo(A); this.done = B; for (let l = 0; l < 3; l++) this.end[l] = Math.max(this.end[l], B); let have = 0; for (const o of this.obstacles) if (o.s >= A && o.s < B) have++;
    this.odd = clamp(this.odd + pace(B, 4) * STYLE[this.zoneAt((A + B) / 2)].more * (B - A) / V / 60 - have, -4, 24); const shut = this.calm(A - V, B + V).map(c => [c[0] - 4, c[1]]); for (const [s, x] of this._in(EMPTY, A - 60, B, x => x[0])) if (x[2]) shut.push([s, s + 40]); for (const s of [this.event(A - 2 * V, B + 2 * V)]) if (s) shut.push([s - V * SOLO, s + V * SOLO]);
    while (this.quiet.length && this.quiet[0][1] < A - V) this.quiet.shift(); const still = s => shut.some(c => s > c[0] && s < c[1]) || this.quiet.some(c => s > c[0] && s < c[1]);
    for (let n = Math.ceil(this.odd) * 6; n > 0 && this.odd >= 1; n--) { const s = r.range(A, B), l = r.int(0, 2), t = this.roofAt(l, s, -5); if (!t || s < t.s0 + V * .35 || still(s) || this._golden(l, s, V, P)) continue;
      const w = [['lintel', .34], ['cargo', .28]]; for (const [k, q] of [['stack', .16], ['roll', .10], ['top', .10], ['kasa', .13]]) if (met[k] !== undefined && s > met[k] + V * 1.5 && !this._full(k, s)) w.push([k, q]); let u = r() * w.reduce((x, y) => x + y[1], 0), i = 0; while (i < w.length - 1 && (u -= w[i][1]) > 0) i++; const k = w[i][0]; let o;
      if (k === 'lintel' || k === 'cargo') o = this._make(l, s, k); else if (k === 'roll') { const run = Math.min(V * 1.5, t.s1 - s - 1); if (run < V * .8 || this.pickups.some(p => p.lane === l && p.s > s - 2 && p.s < s + run + 2)) continue; o = this._make(l, s, 'cargo', k, { run }); } else if (k === 'top') { const from = l === 1 ? (r.chance(.5) ? 0 : 2) : 1; o = this._make(l, s, 'wall', k, { from }); } else o = this._make(l, s, 'wall', k);
      if (this._try([o])) this.odd--; }
    if (r.chance(.6)) for (let i = 0; i < 4; i++) { const l = r.int(0, 2), s = r.range(A, B - V), t = this.roofAt(l, s, -5); if (!t || t.s1 < s + V * .8 || this._golden(l, s, V, P) || this._golden(l, s + V * .8, V, P) || this.obstacles.some(o => o.lane === l && o.s > s - 6 && o.s < s + V + 4)) continue; this.xtra = true; this._wave(LANES[l], s, 5, V, .4); this.xtra = false; break; }      // a few coins on a roof next to the path: worth a detour
    this._sure(B - V * 1.6);
  }

  // Up to b every boat and every obstacle has its place now. Ask once more, because a boat that came later may have shut a way that was open: then something is taken away again, if possible nothing of the golden path
  _sure(b) {
    const a = this.sure, all = this.obstacles; if (b < a + 4) return; this.sure = b;
    // twice, half a slice apart, so that a way that only just exists does not count
    const shut = (o, list) => { const V = runSpeed(o.s); this.obstacles = list; const t = [0, .5].some(k => { eye.look(this, o.s - (1.3 + k * TAU) * V, o.s + 2.1 * V, V); const i = eye.slot(o.s - Ways.REACT * V); return [0, 1, 2].some(l => eye.way(l, i) === 0); }); this.obstacles = all; return t; };
    for (const o of all.filter(o => o.s > a && o.s <= b)) for (let n = 0; n < 6 && all.includes(o) && shut(o, all); n++) {
      const V = runSpeed(o.s), near = all.filter(q => !q.ev && q.s > o.s - 1.15 * V && q.s < o.s + 1.6 * V).sort((p, q) => (p.gold ? 1e3 : 0) + Math.abs(p.s - o.s) - (q.gold ? 1e3 : 0) - Math.abs(q.s - o.s)), less = x => all.filter(z => z !== x && (!x.row || z.row !== x.row)), x = near.find(q => !shut(o, less(q))) ?? near[0]; if (!x) break;
      let k = 0; for (const z of all) if (z !== x && (!x.row || z.row !== x.row)) all[k++] = z; else if (z.obj) this.gone.push(z); all.length = k; }
  }

  // Lines of coins lie low (LOWC above the roof, the camera looks down on them and sees gaps) and swing a little, or they pile up to one golden pole over his hat. They end LEAD metres before an obstacle: the end of the line announces it
  // --- coin figures. `n` counts beats of .165 s: a figure stretches with the speed, the coins in it keep their distance (GAP)
  // The coins of the golden path lie exactly on the way he takes with all its jumps and changes of lane (_at), so they show it: an arc over what he has to jump, three behind a crossbar, some across the water where he changes boats, lines where he has time. If he changes lanes in the middle of a jump the arc goes over with him: a coin must never lure anybody into the wall he is dodging
  _trail() {
    const A = this.acts, r = this.rng; for (let i = 0; i + 1 < A.length; i++) { const a = A[i], n = A[i + 1], V = a.V, G = GAP(V), lead = Math.max(V * .3, LEAD - 4 * ramp(a.p)), rich = s => this.rich.some(c => s > c[0] && s < c[1]), lay = s => { if (s > this.lastCoin + 2.7) { const q = this._at(A, s > n.p && n.k === 'L' ? i + 1 : i, s); this._coin(q[0], q[1], s); this.lastCoin = s; } }; let e = a.p;
      const top = a.p + V * UP, more = a.set || a.hop || rich(a.p) || (a.k === 'L' && !a.wall) || a.k === 'H' || r.chance(.86); if (a.k === 'J' || a.k === 'H') { e = top + ARC(V) * 2; if (more) for (let j = a.lamp ? -1 : -2; j <= (a.lamp ? 1 : 2); j += a.lamp ? 2 : 1) { const s = top + j * ARC(V); if (s < n.p + (n.k === 'S' ? 0 : V * .3)) lay(s); } }
      else if (a.k === 'S') { e = a.p + V * DUCK + G * 2.3; if (more) for (let j = 0; j < 3; j++) { const s = a.p + V * DUCK + (j + .25) * G; if (s < n.p + V * .1) lay(s); } } else if (a.k === 'L') { e = a.p + V * .3; if (more) for (const j of [.02, .14, .30]) lay(a.p + V * j); }
      const b = n.p - (n.k === 'O' || rich(n.p) ? 2 : n.k === 'L' ? V * .1 : lead - V * UP), len = b - e, m = Math.floor(len / G); if (m >= 2 && (rich(e) || r.chance(.8))) { const w = m > 4 ? .55 : 0, c = rich(e) ? m : Math.min(m, r.int(5, 9)); for (let j = 1; j <= c; j++) { const s = e + j * G; if (s > this.lastCoin + 2.7) { this._coin(a.x1 + w * Math.sin(j / c * Math.PI * 2), T.ROOF + LOWC, s); this.lastCoin = s; } } } }
    if (A.length > 1) A.splice(0, A.length - 1); while (this.rich.length && this.rich[0][1] < A[0].p) this.rich.shift();
  }
  // where a coin at s lies for somebody who does A[0 .. i] and nothing after it: x and height
  _at(A, i, s) { const a = A[i], V = a.V; let x = a.x1, h = 0; if (a.k === 'L') { const k = clamp((s - a.p) / V / laneTime(V), 0, 1); x = a.x + (a.x1 - a.x) * ease(k); } for (let j = i; j >= 0 && j > i - 3; j--) { const q = A[j]; if (q.k === 'S') break; if (q.k === 'J' || q.k === 'H') { const t = (s - q.p) / q.V; h = T.JUMP_V * t - T.GRAV * t * t / 2; break; } } return [x, T.ROOF + (h > .2 ? .95 + h : LOWC)]; }
  _coin(x, y, s) { this.coins.push({ x, y, s, taken: false, extra: this.xtra }); }
  _row(x, a, b, v) { const n = Math.max(1, Math.round((b - a) / GAP(v))), w = n > 4 ? .55 : 0; for (let i = 1; i < n; i++) this._coin(x + w * Math.sin(i / n * Math.PI * 2 * Math.max(1, Math.round(n / 7))), T.ROOF + LOWC, a + (b - a) * i / n); }
  _wave(x, s, n, v, amp) { const d = GAP(v), m = Math.max(3, Math.round(n * v * .165 / d)); for (let i = 0; i < m; i++) this._coin(x + amp * 1.3 * Math.sin(Math.PI * 2 * (i + .5) / m), T.ROOF + LOWC, s + i * d); }
  // exactly the flight of a jump whose highest point is at s
  _arc(x, s, v) { for (let i = -2; i <= 2; i++) { const t = i * ARC(v) / v; this._coin(x, T.ROOF + .95 + T.JUMP_V * UP / 2 - T.GRAV * t * t / 2, s + t * v); } }
  // koban high in the air: they ask for a jump and punish nobody
  _high(g, s, v) { this.soft.push({ id: this.uid++, kind: 'arc', lane: g, x: LANES[g], s, done: false }); this._arc(LANES[g], s, v); }
  _low(x, s, v) { for (let i = 0; i < 3; i++) this._coin(x, T.ROOF + LOWC, s + (i + .25) * GAP(v)); }
  _curve(x0, x1, a, b, v) { const n = Math.max(4, Math.round((b - a) / GAP(v))); for (let i = 0; i <= n; i++) { const k = i / n, e = k * k * (3 - 2 * k); this._coin(x0 + (x1 - x0) * e, T.ROOF + LOWC, a + (b - a) * k); } }

  // forget everything behind s; returns removed boats, obstacles and lanterns via callbacks
  prune(s, onBoat, onObst, onSoft) {
    const cut = (arr, f, cb) => { let k = 0; for (let i = 0; i < arr.length; i++) { const o = arr[i]; if (f(o)) { cb?.(o); } else arr[k++] = o; } arr.length = k; };
    cut(this.boats, t => t.s1 < s, onBoat); cut(this.obstacles, o => o.s < s, onObst); cut(this.gone, () => true, onObst); cut(this.coins, c => c.taken || c.s < s); cut(this.pickups, p => p.taken || p.s < s); cut(this.soft, o => o.s < s, onSoft); cut(this.turns, t => t.s < s); while (this.path.length && this.path[0].b < s) this.path.shift();
  }
}
