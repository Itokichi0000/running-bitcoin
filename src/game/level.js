// ---------------------------------------------------------------------------
// Endless level generator (pure logic, no rendering — also runs in node for tests/level.test.mjs).
//
// It first lays a "golden path": a sequence of roofs that can always be run without a hit
// (same-lane hops over short gaps, or a change to a neighbouring roof with a generous overlap),
// then fills the other lanes with trains, and decorates with obstacles and coins.
// Coordinates: s = metres along the train frame, lane 0..2.
// ---------------------------------------------------------------------------
import { makeRng } from '../util.js';
import { T, runSpeed } from './tuning.js';
import { LANES, CAR_PITCH, TRAIN } from '../config.js';

const LEN = n => n * CAR_PITCH - TRAIN.CAR_GAP;
export class Level {
  constructor(seed = 1) { this.reset(seed); }
  reset(seed = 1) {
    this.rng = makeRng(seed); this.trains = []; this.obstacles = []; this.coins = []; this.pickups = []; this.uid = 0;
    this.end = [0, 0, 0]; this.g = 1; this.enter = 14; this.coinOn = 0; this.path = []; this.nextPickup = 520;
    this._train(1, -34, 6, 0); this._train(0, 8, 2); this._train(2, 26, 3);
  }
  _train(lane, s0, cars, kind) {
    const r = this.rng, t = { id: this.uid++, lane, s0, s1: s0 + LEN(cars), cars, line: r.int(0, 5), kind: kind !== undefined ? 'tail' : r.chance(.3) ? 'head' : 'tail', seed: r.int(0, 9999), obj: null };
    this.trains.push(t); this.end[lane] = t.s1; return t;
  }
  roofAt(lane, s, pad = 0.35) { for (const t of this.trains) if (t.lane === lane && s >= t.s0 - pad && s <= t.s1 + pad) return t; return null; }
  difficulty(s) { return 1 - Math.exp(-Math.max(0, s - 60) / 2600); }
  // extend everything up to s
  generate(limit) { let guard = 0; while (this.end[this.g] < limit && guard++ < 200) this._event(); }
  _event() {
    const r = this.rng, g = this.g, E = this.end[g], v = runSpeed(E), D = this.difficulty(E);
    const overlap = v * (1.75 - .35 * D);                     // time to see and make a lane change
    const options = [];
    for (const n of [g - 1, g + 1]) { if (n < 0 || n > 2) continue; const e = this.end[n];
      if (e <= E - overlap - 4) options.push({ n, fresh: true }); else if (e >= E + 20) { const t = this.trains.findLast(t => t.lane === n); if (t.s0 <= E - overlap * .75) options.push({ n, fresh: false, s0: t.s0 }); } }
    const hop = !options.length || r.chance(.22);
    if (hop) { // same lane, jumpable gap
      const gap = Math.min(v * .4, r.range(4.6, 6.6 + 1.5 * D)); const a = this.enter; this._decorate(g, a, E); const t = this._train(g, E + gap, r.int(2, 5)); this.path.push({ lane: g, a, b: E, hop: gap }); this.enter = t.s0; this.enterKind = 'hop';
    } else {
      const o = r.pick(options), n = o.n; let s0 = o.s0;
      if (o.fresh) { s0 = Math.max(this.end[n] + 3.2, E - overlap - r.range(0, 16)); this._train(n, s0, r.int(3, 6)); }
      const sw0 = Math.max(s0 + 1.5, E - overlap, this.enter + 2), sw1 = E - 1.5;           // switch window
      const a = this.enter; this._decorate(g, a, sw0 - 1); this._side(n, sw0, sw1); this.path.push({ lane: g, a, b: (sw0 + sw1) / 2, sw: [sw0, sw1] });
      this.g = n; this.enter = E + .5; this.enterKind = 'switch'; this._coinSwitch(g, n, sw0, sw1);
    }
    for (let l = 0; l < 3; l++) if (l !== this.g) this._fill(l, this.end[this.g] - 46 - r.range(0, 30));
    if (this.end[this.g] > this.nextPickup) { const s = this.enter + 9; this.pickups.push({ id: this.uid++, type: r.chance(.6) ? 'bolt' : 'shield', lane: this.g, x: LANES[this.g], y: T.ROOF + 1.05, s, taken: false }); this.nextPickup = s + r.range(620, 900); }
  }
  // filler trains on lanes that are not the golden path
  _fill(l, upto) { const r = this.rng; let guard = 0; while (this.end[l] < upto && guard++ < 6) { const s0 = this.end[l] + (r.chance(.35) ? r.range(4, 7) : r.range(12, 34)); if (s0 > upto) { if (s0 - upto > 30) break; } const t = this._train(l, s0, r.int(1, 4)); this._sideObstacles(l, t.s0 + 8, t.s1 - 6); } }
  _free(lane, s, d) { for (const o of this.obstacles) if (o.lane === lane && Math.abs(o.s - s) < d) return false; return true; }
  _obst(lane, s, type) { this.obstacles.push({ id: this.uid++, lane, x: LANES[lane], s, type, hit: false, obj: null, seed: this.rng.int(0, 99) }); }
  _sideObstacles(l, a, b) { const r = this.rng, D = this.difficulty(a); for (let s = a + r.range(0, 20); s < b; s += r.range(34, 60) - 10 * D) if (r.chance(.62)) this._obst(l, s, r.chance(.55) ? 'gantry' : 'barrier'); }
  // the lane we switch INTO must be clear in the switch window: drop filler obstacles there
  _side(n, a, b) { for (let i = this.obstacles.length - 1; i >= 0; i--) { const o = this.obstacles[i]; if (o.lane === n && o.s > a - 6 && o.s < b + runSpeed(b) * .55) this.obstacles.splice(i, 1); } }
  // obstacles + coins along a golden stretch [a,b] of lane g
  _decorate(g, a, b) {
    const r = this.rng, D = this.difficulty(a), v = runSpeed(a); const lead = this.enterKind === 'hop' ? v * .75 : v * .55; const space = v * (2.5 - 1.15 * D);
    // remove filler obstacles that landed on this stretch
    for (let i = this.obstacles.length - 1; i >= 0; i--) { const o = this.obstacles[i]; if (o.lane === g && o.s > a - 3 && o.s < b + 1) this.obstacles.splice(i, 1); }
    const own = []; let s = Math.max(a + lead, 46) + r.range(0, 8);
    while (s < b - v * .62) { if (r.chance(.72 + .2 * D)) { const t = r.chance(.5) ? 'gantry' : 'barrier'; this._obst(g, s, t); own.push({ s, t }); } s += space * r.range(.8, 1.35); }
    // coins
    s = a + 2; if (this.enterKind === 'hop') s = a; this.coinPhase ??= 10;
    for (; s < b; s += 2.3) { if (this.coinPhase-- <= 0) { if (this.coinOn) { this.coinOn = 0; this.coinPhase = r.int(5, 10); } else { this.coinOn = 1; this.coinPhase = r.int(6, 13); } continue; } if (!this.coinOn && own.every(o => Math.abs(o.s - s) > 4)) continue; let y = T.ROOF + .95; for (const o of own) { const d = s - o.s; if (o.t === 'barrier' && Math.abs(d) < 5) y = T.ROOF + .95 + 1.35 * (1 - (d / 5) ** 2); if (o.t === 'gantry' && Math.abs(d) < 3.2) y = T.ROOF + .5; } this._coin(LANES[g], y, s); }
  }
  _coin(x, y, s) { this.coins.push({ x, y, s, taken: false }); }
  _coinSwitch(g, n, a, b) { if (!this.rng.chance(.75)) return; const L = b - a, m = a + L * .5, w = Math.min(4.5, L * .3); for (let s = a; s < b + 3; s += 2.3) { const k = Math.max(0, Math.min(1, (s - (m - w)) / (2 * w))), e = k * k * (3 - 2 * k); this._coin(LANES[g] + (LANES[n] - LANES[g]) * e, T.ROOF + .95, s); } }
  // forget everything behind s; returns removed trains/obstacles via callbacks
  prune(s, onTrain, onObst) {
    const cut = (arr, f, cb) => { let k = 0; for (let i = 0; i < arr.length; i++) { const o = arr[i]; if (f(o)) { cb?.(o); } else arr[k++] = o; } arr.length = k; };
    cut(this.trains, t => t.s1 < s, onTrain); cut(this.obstacles, o => o.s < s, onObst); cut(this.coins, c => c.taken || c.s < s); cut(this.pickups, p => p.taken || p.s < s); while (this.path.length && this.path[0].b < s) this.path.shift();
  }
}
