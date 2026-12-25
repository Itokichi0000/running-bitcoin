// The two tails of ICHI's scarf: a small verlet cloth. Each tail is a strip of 11 x 2 points (left and right edge), so it can twist; one bone per pair of points carries the drawn cloth
// (runner_body.js), which makes shadow, mirror image and motion vectors come for free. Everything is computed in the frame of the group (feet = origin), so the air rushes past instead of him.
//   air      : speed of the run + side slip + fall, normal pressure and skin friction, three travelling waves of turbulence. The box splits the stream: each tail is led out to its own side
//   solid    : box (oriented), hat (a disc above), chest and neck, roof. A tail never passes through the box or the hat
//   stable   : fixed steps of 1/120 s, at most six per frame, every speed clamped; after a cut settle() starts from a straight line and runs one second
import { B, BOX, SCARF, qrot } from './runner_rig.js';
const N = SCARF.N, NP = N * 2, H = 1 / 120, { sin, cos, sqrt, max, min } = Math;
const BX = BOX.h[0] + .020, BY = BOX.h[1] + .020, BZ = BOX.h[2] + .020;

export class Scarf {
  constructor() { this.p = [0, 1].map(() => new Float64Array(NP * 3)); this.o = [0, 1].map(() => new Float64Array(NP * 3)); this.acc = 0; this.t = 0; this.w = new Float64Array(3); this.v = new Float64Array(3); this.a = new Float64Array(12); this.calm = 0; this.cold = true; this.lag = new Float64Array(3); }
  // the root of a tail: two points at the knot, two on their way over the shoulder (chest frame)
  _pins(fr, t) { const s = t ? -1 : 1, p = this.p[t], o = this.o[t], a = this.a, c = B.chest; const put = (i, x, y, z) => { qrot(a, 0, fr.q, c * 4, x, y, z); for (let k = 0; k < 3; k++) { o[i * 3 + k] = p[i * 3 + k]; p[i * 3 + k] = a[k] + fr.p[c * 3 + k]; } }; const y = .200, z = .082;
    put(0, s * .020, y + .008, z + .026); put(1, s * .024, y + .012, z - .014); put(2, s * .118, y + .020, z + .060); put(3, s * .128, y + .026, z + .004); }
  settle(fr, st) { for (let t = 0; t < 2; t++) { this._pins(fr, t); const p = this.p[t], s = t ? -1 : 1, L = SCARF.SEG[t], air = min(1, (st.speed || 0) / 8); for (let i = 2; i < N; i++) for (let e = 0; e < 2; e++) { const q = (i * 2 + e) * 3, r = (2 + e) * 3; p[q] = p[r] + s * (i - 1) * L * .5; p[q + 1] = p[r + 1] - (i - 1) * L * .7 * (1 - air); p[q + 2] = p[r + 2] + (i - 1) * L * (.3 + .6 * air); } this.o[t].set(p); } this.v.fill(0); this.lag.fill(0); for (let i = 0; i < 150; i++) this._step(fr, st); }
  // cx, cy: how fast he really moves sideways / up (world), speed: along the run
  update(dt, st, fr, ground) { this.ground = ground; if (this.cold) { this.cold = false; this.settle(fr, st); } this.acc = min(this.acc + dt, 6 * H); while (this.acc >= H) { this.acc -= H; this._step(fr, st); } this._write(fr); }
  _step(fr, st) {
    this.t += H; const T = this.t, w = this.w, v = this.v, dead = st.state === 'dead', run = dead ? 0 : (st.speed || 0), sx = st.vel ? max(-20, min(20, st.vel.x)) : 0, sy = max(-14, min(14, st.vy || 0)); v[0] += (sx - v[0]) * .22; v[1] += (sy - v[1]) * .30; v[2] += (run - v[2]) * .05;
    // the air he meets; a real 25 m/s would hold the cloth like a board, so the speed is pressed together
    const V = v[2] / (1 + v[2] * .055), gust = .8 + .2 * sin(T * 1.7) + .15 * sin(T * 4.1); w[0] = -v[0] * .55 + .5 * sin(T * .9) + (run < 1 ? .5 * sin(T * .53) : 0); w[1] = v[1] < 0 ? -v[1] * .24 : -v[1] * .55; w[2] = run < 1 ? .55 + .5 * sin(T * .71) : V * gust + 1; const W = sqrt(w[2] * w[2] + w[1] * w[1] + .3), c = B.chest, a = this.a;
    for (let t = 0; t < 2; t++) {
      this._pins(fr, t); const p = this.p[t], o = this.o[t], s = t ? -1 : 1, L = SCARF.SEG[t], fly = min(1, W / 7), top = fr.p[B.head * 3 + 1] - .02, cx = fr.p[c * 3] + s * .02, cz = fr.p[c * 3 + 2] + .22, wake = 150 + 24 * W;      // it never climbs in front of the hat; behind the box the wake pushes it out to its own side: the mark stays free
      for (let i = 2; i < N; i++) {
        const k = i / (N - 1), A = i * 6, Bq = A + 3, D = A - 6; // edge vector and direction along -> normal of the strip
        const ex = p[Bq] - p[A], ey = p[Bq + 1] - p[A + 1], ez = p[Bq + 2] - p[A + 2], ax = p[A] - p[D], ay = p[A + 1] - p[D + 1], az = p[A + 2] - p[D + 2]; let nx = ey * az - ez * ay, ny = ez * ax - ex * az, nz = ex * ay - ey * ax; const nl = 1 / (sqrt(nx * nx + ny * ny + nz * nz) + 1e-9); nx *= nl; ny *= nl; nz *= nl;
        // turbulence travels down the cloth; the stream round the box: outwards at first, then back in behind it; the long tail rises, the short one stays lower
        const ph = T * (9 + W * .9) - i * .95 + t * 2.1, tb = W * (.20 + .46 * k), out = s * W * fly * (.30 - .28 * k + .10 * sin(T * 1.3 + t)), up = W * fly * ((t ? .12 : .24) + .10 * sin(T * 1.9 + t * 2)) * (1 - .3 * k);
        const wx = w[0] + out + tb * (sin(ph * .62) + .5 * sin(ph * 1.33 + 1)), wy = w[1] + up + tb * (.95 * sin(ph * .81 + 2) + .5 * sin(ph * 1.7)), wz = w[2] * (1 - .25 * k * sin(ph * .4));
        for (let e = 0; e < 2; e++) { const q = A + e * 3, vx = (p[q] - o[q]) / H, vy = (p[q + 1] - o[q + 1]) / H, vz = (p[q + 2] - o[q + 2]) / H, es = (e ? 1 : -1) * W * .16 * sin(ph * .5 + 1.2), rx = wx - vx, ry = wy + es - vy, rz = wz - vz, rn = (rx * nx + ry * ny + rz * nz) * 15;
          let fx = rn * nx + rx * 3.4, fy = rn * ny + ry * 3.4 - 9.8, fz = rn * nz + rz * 3.4; const fl = sqrt(fx * fx + fy * fy + fz * fz); if (fl > 220) { fx *= 220 / fl; fy *= 220 / fl; fz *= 220 / fl; } if (p[q + 1] > top) fy -= (p[q + 1] - top) * 420; const ox = (p[q] - cx) * s; if (ox < .30 && p[q + 2] > cz) fx += s * (.30 - ox) * wake;
          let dx = vx * .995 + fx * H, dy = vy * .995 + fy * H, dz = vz * .995 + fz * H; const vl = sqrt(dx * dx + dy * dy + dz * dz); if (vl > 13) { dx *= 13 / vl; dy *= 13 / vl; dz *= 13 / vl; } o[q] = p[q]; o[q + 1] = p[q + 1]; o[q + 2] = p[q + 2]; p[q] += dx * H; p[q + 1] += dy * H; p[q + 2] += dz * H; }
      }
      for (let it = 0; it < 5; it++) {
        for (let i = 2; i < N; i++) { const q = i * 2, wd = SCARF.W * (i < 4 ? .55 + .15 * i / 2 : 1) * .94; link(p, q - 2, q, L, i > 2 ? .5 : 0); link(p, q - 1, q + 1, L, i > 2 ? .5 : 0); link(p, q, q + 1, wd, .5); if (it & 1) { const d = sqrt(L * L + wd * wd); link(p, q - 2, q + 1, d, i > 2 ? .5 : 0, .5); link(p, q - 1, q, d, i > 2 ? .5 : 0, .5); } if (i > 3) { bend(p, q - 4, q, L * 1.82); bend(p, q - 3, q + 1, L * 1.82); } }
        // out of the solid things
        for (let q = 4; q < NP; q++) { const j = q * 3; // box, in its own frame
          const f = fr.q, cq = c * 4; a[3] = -f[cq]; a[4] = -f[cq + 1]; a[5] = -f[cq + 2]; a[6] = f[cq + 3]; qrot(a, 0, a, 3, p[j] - fr.p[c * 3], p[j + 1] - fr.p[c * 3 + 1], p[j + 2] - fr.p[c * 3 + 2]); let x = a[0] - BOX.c[0], y = a[1] - BOX.c[1], z = a[2] - BOX.c[2], hit = false;
          const px = BX - Math.abs(x), py = BY - Math.abs(y), pz = BZ - z; if (px > 0 && py > 0 && pz > 0 && z > -BZ - .16) { hit = true; if (y > 0 && py < px && py < pz) y = BY; else if (pz < px * .7) z = BZ; else x = (x * s > -.05 ? s : -s) * BX; }     // leaves over the top, behind, or at its own side
          x += BOX.c[0]; y += BOX.c[1]; z += BOX.c[2]; const r2 = x * x + z * z; if (y < .19 && y > -.4 && z < .10 && r2 < .0361) { const r = .19 / sqrt(r2 + 1e-9); x *= r; z *= r; hit = true; }      // trunk
          if (hit) { qrot(a, 0, f, cq, x, y, z); for (let k = 0; k < 3; k++) { p[j + k] = a[k] + fr.p[c * 3 + k]; o[j + k] += (p[j + k] - o[j + k]) * .25; } }
          const hb = B.head * 3, hx = p[j] - fr.p[hb], hz = p[j + 2] - fr.p[hb + 2], hy = p[j + 1] - fr.p[hb + 1], hr = hx * hx + hz * hz; if (hr < .0841 && hy > .060) p[j + 1] = fr.p[hb + 1] + .060;                                 // the hat is a lid above the cloth
          if (p[j + 1] > top + .17) p[j + 1] += (top + .17 - p[j + 1]) * .4;      // and from behind it is never drawn over the hat
          if (p[j + 1] < this.ground + .012) { p[j + 1] = this.ground + .012; o[j] += (p[j] - o[j]) * .5; o[j + 2] += (p[j + 2] - o[j + 2]) * .5; } }
      }
    }
  }
  // points -> bones (a little rounder than the points): y against the cloth, x across, z = normal
  _write(fr) {
    for (let t = 0; t < 2; t++) { const p = this.p[t], b0 = B['sc' + t + '_0']; for (let i = 0; i < N; i++) { const b = (b0 + i) * 3, q = (b0 + i) * 4, A = i * 6, u = max(0, i - 1) * 6, d = min(N - 1, i + 1) * 6; let X = p[A + 3] - p[A], Y = p[A + 4] - p[A + 1], Z = p[A + 5] - p[A + 2], yx = p[u] + p[u + 3] - p[d] - p[d + 3], yy = p[u + 1] + p[u + 4] - p[d + 1] - p[d + 4], yz = p[u + 2] + p[u + 5] - p[d + 2] - p[d + 5];
      let l = 1 / (sqrt(yx * yx + yy * yy + yz * yz) + 1e-9); yx *= l; yy *= l; yz *= l; l = X * yx + Y * yy + Z * yz; X -= yx * l; Y -= yy * l; Z -= yz * l; l = 1 / (sqrt(X * X + Y * Y + Z * Z) + 1e-9); X *= l; Y *= l; Z *= l; const zx = Y * yz - Z * yy, zy = Z * yx - X * yz, zz = X * yy - Y * yx;
      const m = i > 1 && i < N - 1 ? .25 : 0; for (let k = 0; k < 3; k++) fr.p[b + k] = (p[A + k] + p[A + 3 + k]) * (.5 - m) + (m ? (p[A - 6 + k] + p[A - 3 + k] + p[A + 6 + k] + p[A + 9 + k]) * m * .5 : 0); quat(fr.q, q, X, Y, Z, yx, yy, yz, zx, zy, zz); } }
  }
}
function link(p, i, j, d, wi, k = 1) { i *= 3; j *= 3; const x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], l = sqrt(x * x + y * y + z * z) + 1e-9, f = (l - d) / l * k, a = f * wi, b = f * (1 - wi); p[i] += x * a; p[i + 1] += y * a; p[i + 2] += z * a; p[j] -= x * b; p[j + 1] -= y * b; p[j + 2] -= z * b; }
function bend(p, i, j, d) { i *= 3; j *= 3; const x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], l = sqrt(x * x + y * y + z * z) + 1e-9; if (l > d) return; const f = (l - d) / l * .5; p[j] -= x * f; p[j + 1] -= y * f; p[j + 2] -= z * f; }
const quat = (o, i, ax, ay, az, bx, by, bz, cx, cy, cz) => { const t = ax + by + cz; let s; if (t > 0) { s = sqrt(t + 1) * 2; o[i + 3] = s / 4; o[i] = (bz - cy) / s; o[i + 1] = (cx - az) / s; o[i + 2] = (ay - bx) / s; } else if (ax > by && ax > cz) { s = sqrt(1 + ax - by - cz) * 2; o[i + 3] = (bz - cy) / s; o[i] = s / 4; o[i + 1] = (bx + ay) / s; o[i + 2] = (cx + az) / s; } else if (by > cz) { s = sqrt(1 + by - ax - cz) * 2; o[i + 3] = (cx - az) / s; o[i] = (bx + ay) / s; o[i + 1] = s / 4; o[i + 2] = (cy + bz) / s; } else { s = sqrt(1 + cz - ax - by) * 2; o[i + 3] = (ay - bx) / s; o[i] = (cx + az) / s; o[i + 1] = (cy + bz) / s; o[i + 2] = s / 4; } };
