// Autopilot: follows the generator's golden path. Used by tools/shot.mjs, tools/film.mjs and the fairness test.
// With `human` = { rng, sigma, miss } it plays like a person: every action comes a little early or late (sigma in seconds), some never (miss = probability). Used by tests/balance.mjs.
export class Bot {
  constructor(human = null) { this.human = human; this.reset(); }
  reset() { this.path = []; this.i = 0; this.roll(); }
  // how late the next action will be; 9 = he does not see it at all
  roll() { const h = this.human; if (!h) { this.j = 0; return; } let g = 0; for (let k = 0; k < 6; k++) g += h.rng(); this.j = h.rng() < h.miss ? 9 : (g - 3) * 1.41 * h.sigma; }
  act(P, a) { P.input(a); this.roll(); }
  update(P, L) {
    for (const p of L.path) if (!p.seen) { p.seen = true; this.path.push(p); }
    if (this.i > 40) { this.path.splice(0, 30); this.i -= 30; }
    const v = P.speed, cur = this.path[this.i], j = Math.min(this.j, 1.5);
    if (cur && P.lane !== cur.lane && P.s > cur.a + 1) { P.input(cur.lane < P.lane ? 'left' : 'right'); return; }
    if (cur && P.lane === cur.lane) {
      if (cur.sw) { if (P.s > Math.min(cur.sw[0] + v * .35, (cur.sw[0] + cur.sw[1]) / 2) + v * j) { const n = this.path[this.i + 1], to = n ? n.lane : L.g; if (to !== P.lane) this.act(P, to < P.lane ? 'left' : 'right'); this.i++; } }
      else if (P.s > cur.b + (cur.hop ?? 5) / 2 + v * (j - .366) && (P.grounded || P.s > cur.b + 2)) { this.act(P, 'jump'); this.i++; }
    }
    // what is soft is worth a jump, if nothing serious stands in the way
    if (L.soft && P.grounded && P.slideT <= 0) for (const o of L.soft) { if (o.done || o.seen || o.lane !== P.lane) continue; const d = o.s - P.s; if (d < 0 || d > v * (.366 - Math.min(j, .3))) continue; o.seen = true; if (!this.human || this.human.rng() < .7) P.input('jump'); }
    for (const o of L.obstacles) { if (o.lane !== P.lane || o.passed || o.done || o.hit) continue; const d = o.s - P.s; if (d < 0) continue;
      if (o.type === 'cargo' && d < v * (.366 - j) && P.grounded) { this.act(P, 'jump'); o.done = true; } if (o.type === 'lintel' && d < v * (.3 - j)) { this.act(P, 'slide'); o.done = true; } }
  }
}
