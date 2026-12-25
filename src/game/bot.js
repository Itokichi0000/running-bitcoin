// Autopilot: follows the generator's golden path. Used by the attract mode, by tools/shot.mjs and by the fairness test.
export class Bot {
  constructor() { this.reset(); }
  reset() { this.path = []; this.i = 0; }
  update(P, L) {
    for (const p of L.path) if (!p.seen) { p.seen = true; this.path.push(p); }
    if (this.i > 40) { this.path.splice(0, 30); this.i -= 30; }
    const v = P.speed, cur = this.path[this.i];
    if (cur && P.lane !== cur.lane && P.s > cur.a + 1) { P.input(cur.lane < P.lane ? 'left' : 'right'); return; }
    if (cur && P.lane === cur.lane) {
      if (cur.sw) { if (P.s > Math.min(cur.sw[0] + v * .35, (cur.sw[0] + cur.sw[1]) / 2)) { const n = this.path[this.i + 1], to = n ? n.lane : L.g; if (to !== P.lane) P.input(to < P.lane ? 'left' : 'right'); this.i++; } }
      else if (P.s > cur.b - v * .12 && P.grounded) { P.input('jump'); this.i++; }
    }
    for (const o of L.obstacles) { if (o.lane !== P.lane || o.passed || o.done || o.hit) continue; const d = o.s - P.s; if (d < 0) continue;
      if (o.type === 'barrier' && d < v * .3 && P.grounded) { P.input('jump'); o.done = true; } if (o.type === 'gantry' && d < v * .25) { P.input('slide'); o.done = true; } }
  }
}
