// The cut strings of 糸切れ: thin cords with a wooden ring near the end, each a chain of STR_N points on an eyelet of one bone. The same air as the ribbons of runner_scarf.js, which owns this (tie.more) and calls it.
// Fixed steps of 1/120 s, no garbage per frame. Written as bones: y against the cord.
import { B, BOX, qrot } from '../runner_rig.js';
// tail 0 of the scarf is his long hair, tied high on the back of the head (head frame, dir: the way it leaves); tail 1 the two free ends of the red tasuki, knotted on his back (chest frame)
export const TIE = { head: [0, .176, .094], dir: [0, .34, .94], back: [-.012, .172, .098] };
// the strings: bone and place of the eyelet, length of a piece, side they are pushed to by the air, how much they rise
export const STR_N = 8, STRINGS = [['head', 0, .206, -.004, .088, .10, .42], ...[1, -1].flatMap(s => [['arm' + (s > 0 ? 'R' : 'L'), s * .040, .046, .006, .078, s * .34, .26], ['fore' + (s > 0 ? 'R' : 'L'), s * .036, -.002, .010, .066, s * .30, .10], ['hand' + (s > 0 ? 'R' : 'L'), s * .024, .012, .006, .072, s * .26, .02]])];
export const tie = { root: ['head', 'chest'], top: [.30, -.02], more: () => new Strings(), pins(SCARF) { const [x, y, z] = TIE.head, [, dy, dz] = TIE.dir, [X, Y, Z] = TIE.back, h = SCARF.SEG[0]; return [[x + .030, y, z, x - .030, y, z, x + .034, y + dy * h, z + dz * h, x - .034, y + dy * h, z + dz * h], [X, Y - .026, Z, X, Y + .026, Z, X - .070, Y - .016, Z + .040, X - .066, Y + .040, Z + .036]]; } };
const N = STR_N, K = STRINGS.length, H = 1 / 120, { sin, sqrt, min, max, abs } = Math, ROOT = STRINGS.map(s => B[s[0]]);
export class Strings {
  constructor() { this.p = new Float64Array(K * N * 3); this.o = new Float64Array(K * N * 3); this.q = new Float64Array(K * N * 3); this.r = new Float64Array(K * N * 3); this.a = new Float64Array(3); this.t = 0; this.b0 = STRINGS.map((_, k) => B[`st${k}_0`]); }
  _pin(fr, k, to) { const s = STRINGS[k], a = this.a, b = ROOT[k], i = k * N * 3; qrot(a, 0, fr.q, b * 4, s[1], s[2], s[3]); for (let e = 0; e < 3; e++) to[i + e] = a[e] + fr.p[b * 3 + e]; }
  settle(fr, w, W) { for (let k = 0; k < K; k++) { this._pin(fr, k, this.p); const L = STRINGS[k][4], f = min(1, W / 6); for (let i = 1; i < N; i++) { const j = (k * N + i) * 3; this.p[j] = this.p[j - 3] + STRINGS[k][5] * L * .6; this.p[j + 1] = this.p[j - 2] - L * (.85 - .6 * f); this.p[j + 2] = this.p[j - 1] + L * (.2 + .7 * f); } } this.o.set(this.p); this.q.set(this.p); }
  settled() { this.q.set(this.p); }
  swing(c, s) { for (const p of [this.p, this.o, this.q]) for (let i = 0; i < p.length; i += 3) { const x = p[i], z = p[i + 2]; p[i] = x * c - z * s; p[i + 2] = z * c + x * s; } }
  step(fr, w, W, ground) {
    this.t += H; const T = this.t, { p, o } = this, fly = min(1, W / 7), c = B.chest, fq = fr.q, cq = c * 4, a = this.a; this.q.set(p);
    for (let k = 0; k < K; k++) { const S = STRINGS[k], L = S[4], i0 = k * N * 3; for (let e = 0; e < 3; e++) o[i0 + e] = p[i0 + e]; this._pin(fr, k, p);
      for (let i = 1; i < N; i++) { const j = i0 + i * 3, f = i / (N - 1), ph = T * (8 + W * .8) - i * .95 + k * 2.3, tb = W * (.10 + .34 * f), wx = w[0] * .8 + S[5] * W * fly * (1.25 - .75 * f) + tb * (sin(ph * .7) + .4 * sin(ph * 1.5 + 1)), wy = w[1] + S[6] * W * fly * (1 - .4 * f) + tb * (.9 * sin(ph * .83 + 2) + .4 * sin(ph * 1.7)), wz = w[2] * (1 - .2 * f * sin(ph * .4));
        const vx = (p[j] - o[j]) / H, vy = (p[j + 1] - o[j + 1]) / H, vz = (p[j + 2] - o[j + 2]) / H, D = 5.2; let x = vx * .994 + (wx - vx) * D * H, y = vy * .994 + ((wy - vy) * D - 11) * H, z = vz * .994 + (wz - vz) * D * H; const l = sqrt(x * x + y * y + z * z); if (l > 12) { x *= 12 / l; y *= 12 / l; z *= 12 / l; } o[j] = p[j]; o[j + 1] = p[j + 1]; o[j + 2] = p[j + 2]; p[j] += x * H; p[j + 1] += y * H; p[j + 2] += z * H; }
      for (let it = 0; it < 6; it++) for (let i = 1; i < N; i++) { const j = i0 + i * 3, x = p[j] - p[j - 3], y = p[j + 1] - p[j - 2], z = p[j + 2] - p[j - 1], l = sqrt(x * x + y * y + z * z) + 1e-9, f = (l - L) / l, u = i === 1 ? 0 : .5, v = 1 - u; p[j - 3] += x * f * u; p[j - 2] += y * f * u; p[j - 1] += z * f * u; p[j] -= x * f * v; p[j + 1] -= y * f * v; p[j + 2] -= z * f * v;
        if (it & 1) { // out of the box, the trunk and the head
          const qx = -fq[cq], qy = -fq[cq + 1], qz = -fq[cq + 2]; back[0] = qx; back[1] = qy; back[2] = qz; back[3] = fq[cq + 3]; qrot(a, 0, back, 0, p[j] - fr.p[c * 3], p[j + 1] - fr.p[c * 3 + 1], p[j + 2] - fr.p[c * 3 + 2]); let X = a[0], Y = a[1], Z = a[2], hit = false; const bx = X - BOX.c[0], by = Y - BOX.c[1], bz = Z - BOX.c[2], ex = BOX.h[0] + .012 - abs(bx), ey = BOX.h[1] + .012 - abs(by), ez = BOX.h[2] + .012 - bz;
          if (ex > 0 && ey > 0 && ez > 0 && bz > -.2) { hit = true; if (by > 0 && ey < ex && ey < ez) Y += ey; else if (ez < ex * .6) Z += ez; else X += (bx < 0 ? -1 : 1) * ex; }
          const r2 = X * X + Z * Z * 1.7; if (Y < .16 && Y > -.40 && r2 < .0256) { const g = .16 / sqrt(r2 + 1e-9); X *= g; Z *= g; hit = true; }
          if (hit) { a[0] = X; a[1] = Y; a[2] = Z; qrot(a, 0, fq, cq, X, Y, Z); for (let e = 0; e < 3; e++) { p[j + e] = a[e] + fr.p[c * 3 + e]; o[j + e] += (p[j + e] - o[j + e]) * .3; } }
          const hb = B.head * 3, hx = p[j] - fr.p[hb], hy = p[j + 1] - fr.p[hb + 1] - .10, hz = p[j + 2] - fr.p[hb + 2], h = sqrt(hx * hx + hy * hy + hz * hz) + 1e-9; if (h < .118) { const g = .118 / h - 1; p[j] += hx * g; p[j + 1] += hy * g; p[j + 2] += hz * g; }
          if (p[j + 1] < ground + .010) { p[j + 1] = ground + .010; o[j] += (p[j] - o[j]) * .4; o[j + 2] += (p[j + 2] - o[j + 2]) * .4; } } }
    }
  }
  // what is drawn lies between the last two steps, the root sits on its eyelet in every frame
  write(fr, k) { const { p, q, r } = this, n = p.length; for (let i = 0; i < n; i++) r[i] = q[i] + (p[i] - q[i]) * k;
    for (let s = 0; s < K; s++) { this._pin(fr, s, r); const b0 = this.b0[s]; let X = 1, Y = 0, Z = 0; for (let i = 0; i < N; i++) { const j = (s * N + i) * 3, u = i ? j - 3 : j, d = i < N - 1 ? j + 3 : j; let yx = r[u] - r[d], yy = r[u + 1] - r[d + 1], yz = r[u + 2] - r[d + 2], l = 1 / (sqrt(yx * yx + yy * yy + yz * yz) + 1e-9); yx *= l; yy *= l; yz *= l; l = X * yx + Y * yy + Z * yz; X -= yx * l; Y -= yy * l; Z -= yz * l; l = 1 / (sqrt(X * X + Y * Y + Z * Z) + 1e-9); X *= l; Y *= l; Z *= l;
      const b = (b0 + i) * 3; fr.p[b] = r[j]; fr.p[b + 1] = r[j + 1]; fr.p[b + 2] = r[j + 2]; axes(fr.q, (b0 + i) * 4, X, Y, Z, yx, yy, yz); } } }
}
const back = new Float64Array(4);
// quaternion of the frame with x = (a b c), y = (d e f)
function axes(o, i, a, b, c, d, e, f) { const g = b * f - c * e, h = c * d - a * f, k = a * e - b * d, t = a + e + k; let s; if (t > 0) { s = sqrt(t + 1) * 2; o[i + 3] = s / 4; o[i] = (f - h) / s; o[i + 1] = (g - c) / s; o[i + 2] = (b - d) / s; } else if (a > e && a > k) { s = sqrt(1 + a - e - k) * 2; o[i + 3] = (f - h) / s; o[i] = s / 4; o[i + 1] = (d + b) / s; o[i + 2] = (g + c) / s; } else if (e > k) { s = sqrt(1 + e - a - k) * 2; o[i + 3] = (g - c) / s; o[i] = (d + b) / s; o[i + 1] = s / 4; o[i + 2] = (h + f) / s; } else { s = sqrt(1 + k - a - e) * 2; o[i + 3] = (b - d) / s; o[i] = (g + c) / s; o[i + 1] = (h + f) / s; o[i + 2] = s / 4; } }
