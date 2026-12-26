// Autopilot: follows the generator's golden path. Used by tools/shot.mjs, tools/film.mjs and the fairness test.
// With `human` = { rng, sigma, miss, late } it plays like a person: every action comes a little early or late (sigma in seconds), some never (miss = probability). Where the pauses are short he misses more and is later (late, seconds).
// Whoever is not on the golden path (a change of lane too late, a wall) helps himself: he does what the roof under him asks for and goes back as soon as the lane beside him is free. Used by tests/balance.mjs.
import { T } from './tuning.js';
const UP = T.JUMP_V / T.GRAV, DUCK = .3;      // seconds before an obstacle: he presses jump, slide
export class Bot {
  constructor(human = null) { this.human = human; this.reset(); }
  reset() { this.path = []; this.i = 0; this.last = 0; this.astray = 0; this.j = 0; this.due = null; }
  // how late the action at the place `s` will be; 9 = he does not see it at all. Decided once for every action, when it is the next one
  late(P, key, s) {
    const h = this.human; if (!h) return 0; if (this.due === key) return this.j; this.due = key; let g = 0; for (let k = 0; k < 6; k++) g += h.rng(); const rush = Math.min(1, Math.max(0, (.9 - (s - this.last) / P.speed) / .5));
    return this.j = h.rng() < h.miss * (1 + 2 * rush) ? 9 : (g - 3) * 1.41 * h.sigma + (h.late || 0) * rush;
  }
  act(P, a) { P.input(a); this.last = P.s; this.due = null; }
  // is lane l open for somebody who goes there now?
  open(P, L, l) { if (l < 0 || l > 2) return false; const v = P.speed; if (!L.roofAt(l, P.s + v * .1) || !L.roofAt(l, P.s + v * .35)) return false; for (const o of L.obstacles) if (o.lane === l && !o.hit && o.s > P.s - .5 && o.s < P.s + v * (o.type === 'wall' ? .75 : .42)) return false; return true; }
  update(P, L) {
    for (const p of L.path) if (!p.seen) { p.seen = true; this.path.push(p); }
    if (this.i > 40) { this.path.splice(0, 30); this.i -= 30; }
    const v = P.speed, h = this.human; let cur = this.path[this.i]; if (h) while (cur && P.s > cur.b + v * .5 && (cur.sw || P.lane !== cur.lane)) cur = this.path[++this.i];
    if (cur && P.lane !== cur.lane && P.s > cur.a + 1) {
      const d = cur.lane < P.lane ? -1 : 1; if (!h) { P.input(d < 0 ? 'left' : 'right'); return; }
      this.astray += 1 / 120; if (this.astray > .22 && (P.inv > .25 || this.open(P, L, P.lane + d))) { this.astray = 0; this.act(P, d < 0 ? 'left' : 'right'); return; }
      for (const o of L.obstacles) if (o.type === 'wall' && o.lane === P.lane && !o.hit && o.s > P.s && o.s < P.s + v * .5 && this.astray > .22) for (const k of [d, -d]) if (this.open(P, L, P.lane + k)) { this.astray = 0; this.act(P, k < 0 ? 'left' : 'right'); return; }
    } else { this.astray = 0;
      if (cur && P.lane === cur.lane) {
        if (cur.sw) { const at = cur.at ?? Math.min(cur.sw[0] + v * .35, (cur.sw[0] + cur.sw[1]) / 2); if (P.s > at - v * .4) { const j = Math.min(this.late(P, cur, at), 1.2); if (P.s >= at + v * j) { const n = this.path[this.i + 1], to = cur.to ?? (n ? n.lane : L.g); if (to !== P.lane) this.act(P, to < P.lane ? 'left' : 'right'); this.i++; } } }
        else { const at = cur.b + (cur.hop ?? 5) / 2 - v * UP; if (P.s > at - v * .4) { const j = Math.min(this.late(P, cur, at), 1.5); if (P.s >= at + v * j && (P.grounded || P.s > cur.b + 2)) { this.act(P, 'jump'); this.i++; } } }
      } }
    // what is soft is worth a jump, if nothing serious stands in the way
    if (L.soft && P.grounded) for (const o of L.soft) { if (o.done || o.seen || o.lane !== P.lane) continue; const d = o.s - P.s; if (d < 0 || d > v * UP) continue; o.seen = true; if (L.obstacles.some(q => q.lane === P.lane && q.s > P.s && q.s < P.s + v * .66)) continue; if (!h || h.rng() < .7) P.input('jump'); }
    for (const o of L.obstacles) { if (o.lane !== P.lane || o.passed || o.done || o.hit || o.type === 'wall') continue; const up = o.type === 'cargo', at = o.s - v * (up ? UP : DUCK), d = o.s - P.s; if (d < 0 || P.s < at - v * .4) continue;
      const j = this.late(P, o, at); if (P.s > at + v * j && (P.grounded || !up)) { this.act(P, up ? 'jump' : 'slide'); o.done = true; } if (h) break; }
  }
}

// ---------------------------------------------------------------------------
// Ways: is there a way through? Time runs in slices of TAU seconds. For every slice, lane and rest of the pause since the last action it keeps the set of moments of a movement (running, n-th slice of a jump, of a slide ..) from which he still
// gets to the end of the stretch without a hit, with at most one action every COOL slices (.38 s). Computed from the end to the beginning, one bit for each moment, so that one look at five seconds of three lanes costs about .03 ms.
// Everything is rounded to his disadvantage: a jump clears cargo only in slices that lie wholly above it, half covered slices of a roof carry nobody, and a key counts only where it would also have done one slice later. A fall into the water is allowed, the front of a boat is not.
// level.js asks before it puts anything on a roof, tests/level.test.mjs asks again about the finished level (and lets the real player.js run what comes out).
// ---------------------------------------------------------------------------
export const TAU = .064, COOL = 6; const MAX = 200, W = MAX + 2, span = (a, b) => { let m = 0; for (let i = a; i <= b; i++) m |= 1 << i; return m; };
//  set A   bit 0 running | 1..12 jump | 13..22 slide | 23 24 dive (slide pressed in the air; he is down sooner or later, so the slide after it counts two slices less)        set B   bit 0..7 falling | 8 on the water | 9..21 the big jump from the water
export const RUN = 1, J1 = 2, J12 = 1 << 12, SL = span(13, 22), S1 = 1 << 13, S3 = 1 << 15, S10 = 1 << 22, D1 = 1 << 23, D2 = 1 << 24, WET = 1 << 8, V1 = 1 << 9, V13 = 1 << 21;
const OVER = span(3, 10), LEAP = span(2, 11), SAFE = [-1, OVER, SL, 0, 0, 0, 0, 0], KEEP = span(1, 11) | span(13, 21) | D1, FLY = span(1, 11) | D1, V = span(13, 20), VW = span(9, 20) | span(0, 7);
let ra = 0, rb = 0;      // result of pre()
// from which moments does one get into the set (a, b) of the next slice? st: a roof carries him there, an: at least a part of a boat is there, sw: he comes from the lane beside it
function pre(a, b, st, an, sw) {
  if (st) { ra = (a >> 1) & KEEP | (a & RUN ? RUN | J12 | S10 : 0) | (a & S3 ? D2 : 0); rb = (b >> 1) & V | (a & RUN ? V13 | (sw ? 7 : 0) : 0); }
  else { ra = (a >> 1) & FLY | (b & 1 ? RUN | SL : 0); if (an) rb = (b >> 1) & V; else { ra |= (b & 8 ? J12 : 0) | (b & 4 ? D2 : 0); rb = (b >> 1) & VW | (b & WET) | (b & 8 ? V13 : 0); } }
}
export class Ways {
  constructor() { this.st = new Uint8Array(3 * W); this.an = new Uint8Array(3 * W); this.ob = new Uint8Array(3 * W); this.ok = new Uint8Array(3 * W); for (const k of ['A', 'B', 'nA', 'nB', 'pA', 'pB']) this[k] = new Int32Array(18); this.qA = new Int32Array(3); this.qB = new Int32Array(3); this.eA = new Int32Array(12); this.eB = new Int32Array(12); this.log = null; }
  // look at the metres a..b of level L, which he runs at v m/s
  look(L, a, b, v) {
    const h = v * TAU, n = Math.min(MAX, Math.ceil((b - a) / h)), { st, an, ob, ok, pA, pB, qA, qB, eA, eB } = this; let { A, B, nA, nB } = this; this.a = a; this.h = h; this.n = n; st.fill(0); an.fill(0); ob.fill(0); const cut = x => Math.min(n + 1, Math.max(0, x));
    for (const t of L.boats) { if (t.s1 < a - 1 || t.s0 > b + h + 1) continue; const o = t.lane * W, x0 = (t.s0 - .35 - a) / h, x1 = (t.s1 + .35 - a) / h; for (let i = cut(Math.ceil(x0)), e = cut(Math.floor(x1)); i < e; i++) st[o + i] = 1; for (let i = cut(Math.floor(x0)), e = cut(Math.ceil(x1)); i < e; i++) an[o + i] = 1; }
    for (const q of L.obstacles) { if (q.s < a - 1 || q.s > b + 1) continue; const m = q.type === 'cargo' ? 1 : q.type === 'lintel' ? 2 : 4, o = q.lane * W; for (let i = cut(Math.floor((q.s - .45 - a) / h)), e = cut(Math.floor((q.s + .45 - a) / h) + 1); i < e; i++) ob[o + i] |= m; }
    A.fill(-1); B.fill(-1); eA.fill(-1); eB.fill(-1); if (this.log) { this.log.length = 0; this.log[n] = [A.slice(), B.slice()]; }
    for (let i = n - 1; i >= 0; i--) {
      for (let l = 0; l < 3; l++) { const s = st[l * W + i + 1], t = an[l * W + i + 1], o = l * 6; for (let c = 0; c < 6; c++) { pre(A[o + c], B[o + c], s, t, 0); pA[o + c] = ra; pB[o + c] = rb; } pre(A[o + 5], B[o + 5], s, t, 1); qA[l] = ra; qB[l] = rb; }
      for (let l = 0; l < 3; l++) { const m = ob[l * W + i], sA = SAFE[m], sB = m ? 0 : -1, o = l * 6; let any = 0; for (let c = 5; c > 0; c--) { any |= nA[o + c] = pA[o + c - 1] & sA; nB[o + c] = pB[o + c - 1] & sB; }
        let x = pA[o] & sA, y = pB[o] & sB; const zA = pA[o + 5] & sA, zB = pB[o + 5] & sB, s = st[l * W + i + 1], t = an[l * W + i + 1];
        // the four keys. One counts only where it would also have done a slice later: nobody presses to the hundredth of a second (eA, eB: from which moments the key was good in the slice after this one)
        for (let k = 0; k < 4; k++) { const m = l + k * 2 - 5, u = k === 0 ? (zA & J1 ? RUN : 0) : k === 1 ? (zA & S1 ? RUN | SL : 0) | (zA & D1 ? LEAP : 0) : m >= 0 && m < 3 ? qA[m] & sA : 0, w = k === 0 ? (zB & V1 ? WET : 0) : k > 1 && m >= 0 && m < 3 ? qB[m] & sB : 0, e = l * 4 + k; if (u | w) { pre(eA[e], eB[e], s, t, 0); x |= u & ra; y |= w & rb; } eA[e] = u; eB[e] = w; }
        nA[o] = x; nB[o] = y; ok[l * W + i] = (x & 1) | ((any | x) & (OVER | SL) ? 2 : 0); }
      let q = A; A = nA; nA = q; q = B; B = nB; nB = q; if (this.log) this.log[i] = [A.slice(), B.slice()];
    }
    this.A = A; this.B = B; this.nA = nA; this.nB = nB; return this;
  }
  slot(s) { return Math.floor((s - this.a) / this.h); }
  roof(l, i) { return this.st[l * W + i]; }
  what(l, i) { return this.ob[l * W + i]; }
  // somebody who runs on lane l at slice i: 1 he can get through, 0 he cannot, -1 the question does not arise (no roof; or he is just meeting something on that lane, and whether he could was asked before; or the roof ends under his next step and he had a way three slices ago: then he only jumps too late)
  way(l, i) { const o = l * W + i; if (i < 0 || i >= this.n || !this.st[o]) return -1; if (this.ok[o] & 1) return 1; if (i > 2 && i + 2 < this.n && !this.st[o + 2] && this.ok[o - 3] & 1) return -1; for (let k = 0; k < 8 && i + k < this.n; k++) { const m = this.ob[o + k]; if (m & 4) return -1; if (m) return this.ok[o] & 2 ? -1 : 0; } return 0; }
  // REACT s before every obstacle of the stretch there has to be a way through from every roof. Returns the first obstacle where there is none
  static REACT = 1.1;
  trap(L, v, a = -1e9, b = 1e9) { for (const o of L.obstacles) { if (o.s < a || o.s > b) continue; const i = this.slot(o.s - Ways.REACT * v); if (i < 0 || i >= this.n - 8) continue; for (let l = 0; l < 3; l++) for (let j = i - 1; j < i + 2; j++) if (this.way(l, j) === 0) return o; } return null; }      // and a moment earlier and later
}
