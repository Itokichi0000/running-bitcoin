// The two tails of ICHI's scarf: a small verlet cloth. Each tail is a strip of 15 x 2 points (left and right edge), so it can twist; one bone per pair of points carries the drawn cloth
// (runner_body.js), which makes shadow, mirror image and motion vectors come for free. Everything is computed in the frame of the group (feet = origin), so the air rushes past instead of him.
//   air      : speed of the run + side slip + fall, normal pressure and skin friction, three travelling waves of turbulence. The box splits the stream: each tail is led out to its own side
//   solid    : box (oriented), hat (a disc above), chest and neck, roof. A tail never passes through the box or the hat
//   garbage  : a number with a fraction that is handed to a function which is not inlined is put into a box of its own. A thousand calls per step were 30 KB per frame, so here only arrays and
//              whole numbers cross a call: the threads of the cloth stand in tables (threads()), turn() works in place
//   smooth   : a display does not run in step with the simulation: what is drawn lies between the last two steps (q, p), and the root, which has to sit on his neck, is set anew in every frame
//   stable   : fixed steps of 1/120 s, at most six per frame, every speed clamped; after a cut settle() starts from a straight line and runs one second
import { B, BOX, SCARF } from './runner_rig.js';
import { DES, onUse } from './who.js';
const N = SCARF.N, NP = N * 2, H = 1 / 120, { sin, cos, sqrt, max, min, abs } = Math;
const BX = BOX.h[0] + .020, BY = BOX.h[1] + .020, BZ = BOX.h[2] + .020, BAR_Y = BOX.h[1] - .006, BAR_Z = BOX.h[2] + .066;

// where the first four points of each tail are pinned, in the frame of the chest. Another courier may have something else there (who.js tie: hair on his head, the ends of a cord on his back)
const PINS0 = [1, -1].map(s => new Float64Array([s * .020, .200 + .008, .082 + .026, s * .024, .200 + .012, .082 - .014, s * .118, .200 + .020, .082 + .060, s * .128, .200 + .026, .082 + .004]));
// all threads of a tail in the order in which they are pulled tight. ij: offsets of the two ends, and 1 = only holds against being too long (keeps the cloth from folding); d: length, share of the first end, stiffness. odd: every second pass takes the diagonals too
function threads(L, odd, W) { const ij = [], d = [], link = (i, j, l, wi, k = 1) => { ij.push(i * 3, j * 3, 0); d.push(l, wi, k); }, bend = (i, j, l) => { ij.push(i * 3, j * 3, 1); d.push(l, 0, .5); };
  for (let i = 2; i < N; i++) { const q = i * 2, wd = W * (i < 4 ? .55 + .15 * i / 2 : 1) * .94; link(q - 2, q, L, i > 2 ? .5 : 0); link(q - 1, q + 1, L, i > 2 ? .5 : 0); link(q, q + 1, wd, .5); if (odd) { const l = sqrt(L * L + wd * wd); link(q - 2, q + 1, l, i > 2 ? .5 : 0, .5); link(q - 1, q, l, i > 2 ? .5 : 0, .5); } if (i > 3) { bend(q - 4, q, L * 1.66); bend(q - 3, q + 1, L * 1.66); } }
  return { ij: new Int32Array(ij), d: new Float64Array(d), n: ij.length / 3 }; }
let THREADS = null, PINS = PINS0, ROOT = null, TOP = [-.02, -.02], M = 0; const LONG = 800;
onUse(d => { THREADS = [0, 1].map(t => [0, 1].map(odd => threads(SCARF.SEG[t], odd, SCARF.WT[t]))); const T = d.tie; PINS = T ? T.pins(SCARF).map(p => new Float64Array(p)) : PINS0; ROOT = T ? T.root.map(b => B[b]) : [B.chest, B.chest]; TOP = T ? T.top : [-.02, -.02]; M = SCARF.mantle; });

// Two strips of N x 2 points and the bones they carry. p: now, o: the step before (speed), q: what was drawn from, r: what is drawn
export class Ribbon {
  constructor() { const a = () => [0, 1].map(() => new Float64Array(NP * 3)); this.p = a(); this.o = a(); this.q = a(); this.r = a(); this.acc = 0; this.t = 0; this.w = new Float64Array(3); this.v = new Float64Array(3); this.a = new Float64Array(12); this.cold = true; this.fat = this.lid = this.bar = 0; }
  // he has turned by a: the cloth stays where it is in the world, seen from him it goes the other way round. Points of this step, of the last one and of the picture before
  swing(a) { a = Math.max(-.30, Math.min(.30, a)); const c = Math.cos(a), s = Math.sin(a); this.more?.swing(c, s); for (const L of [this.p, this.o, this.q]) for (const p of L) for (let i = 0; i < p.length; i += 3) { const x = p[i], z = p[i + 2]; p[i] = x * c - z * s; p[i + 2] = z * c + x * s; } }
  // points -> bones (a little rounder than the points): y against the cloth, x across, z = normal
  _write(fr) {
    for (let t = 0; t < 2; t++) { const p = this.r[t], b0 = B['sc' + t + '_0']; for (let i = 0; i < N; i++) { const b = (b0 + i) * 3, q = (b0 + i) * 4, A = i * 6, u = max(0, i - 1) * 6, d = min(N - 1, i + 1) * 6; let X = p[A + 3] - p[A], Y = p[A + 4] - p[A + 1], Z = p[A + 5] - p[A + 2], yx = p[u] + p[u + 3] - p[d] - p[d + 3], yy = p[u + 1] + p[u + 4] - p[d + 1] - p[d + 4], yz = p[u + 2] + p[u + 5] - p[d + 2] - p[d + 5];
      let l = 1 / (sqrt(yx * yx + yy * yy + yz * yz) + 1e-9); yx *= l; yy *= l; yz *= l; l = X * yx + Y * yy + Z * yz; X -= yx * l; Y -= yy * l; Z -= yz * l; l = 1 / (sqrt(X * X + Y * Y + Z * Z) + 1e-9); X *= l; Y *= l; Z *= l; const zx = Y * yz - Z * yy, zy = Z * yx - X * yz, zz = X * yy - Y * yx;
      const m = i > 1 && i < N - 1 ? .25 : 0; for (let k = 0; k < 3; k++) fr.p[b + k] = (p[A + k] + p[A + 3 + k]) * (.5 - m) + (m ? (p[A - 6 + k] + p[A - 3 + k] + p[A + 6 + k] + p[A + 9 + k]) * m * .5 : 0); m9[0] = X; m9[1] = Y; m9[2] = Z; m9[3] = yx; m9[4] = yy; m9[5] = yz; m9[6] = zx; m9[7] = zy; m9[8] = zz; quat(fr.q, q, m9); } }
  }
}
export class Scarf extends Ribbon {
  constructor() { super(); this.calm = 0; this.lag = new Float64Array(3); this.fat = 0; this.lid = 0; this.bar = 0; this.head = !DES.tie; this.more = DES.tie?.more?.() || null; }      // more: other cords that hang in the same air (cast/ito.js). head: his hat lies over the cloth.   fat: half the thickness of what hangs there instead of cloth; lid: height of what lies on the box; bar: radius of what is tied across its upper back edge (runner.js)
  // the root of a tail: two points at the knot, two on their way over the shoulder (chest frame)
  _pins(fr, t) { const p = this.p[t], o = this.o[t], a = this.a, c = ROOT[t], P = PINS[t]; for (let i = 0; i < 12; i += 3) { a[0] = P[i]; a[1] = P[i + 1]; a[2] = P[i + 2]; turn(a, fr.q, c * 4, 1); for (let k = 0; k < 3; k++) { o[i + k] = p[i + k]; p[i + k] = a[k] + fr.p[c * 3 + k]; } } }
  settle(fr, st) { for (let t = 0; t < 2; t++) { this._pins(fr, t); const p = this.p[t], s = t ? -1 : 1, L = SCARF.SEG[t], air = min(1, (st.speed || 0) / 8); for (let i = 2; i < N; i++) for (let e = 0; e < 2; e++) { const q = (i * 2 + e) * 3, r = (2 + e) * 3; p[q] = p[r] + s * (i - 1) * L * .5; p[q + 1] = p[r + 1] - (i - 1) * L * .7 * (1 - air); p[q + 2] = p[r + 2] + (i - 1) * L * (.3 + .6 * air); } this.o[t].set(p); } this.v.fill(0); this.lag.fill(0); this.more?.settle(fr, this.w, (st.speed || 0) / 2 + 1); for (let i = 0; i < 150; i++) this._step(fr, st); this.more?.settled(); for (let t = 0; t < 2; t++) this.q[t].set(this.p[t]); }
  // cx, cy: how fast he really moves sideways / up (world), speed: along the run
  update(dt, st, fr, ground) { this.ground = ground; if (this.cold) { this.cold = false; this.settle(fr, st); } this.acc = min(this.acc + dt, 6 * H); while (this.acc >= H) { this.acc -= H; this.q[0].set(this.p[0]); this.q[1].set(this.p[1]); this._step(fr, st); } this._between(fr, this.acc / H); this._write(fr); this.more?.write(fr, this.acc / H); }
  _between(fr, k) { const a = this.a; for (let t = 0; t < 2; t++) { const c = ROOT[t], p = this.p[t], q = this.q[t], r = this.r[t], P = PINS[t]; for (let i = 12; i < NP * 3; i++) r[i] = q[i] + (p[i] - q[i]) * k; for (let i = 0; i < 12; i += 3) { a[0] = P[i]; a[1] = P[i + 1]; a[2] = P[i + 2]; turn(a, fr.q, c * 4, 1); for (let e = 0; e < 3; e++) r[i + e] = a[e] + fr.p[c * 3 + e]; } } }
  _step(fr, st) {
    this.t += H; const T = this.t, w = this.w, v = this.v, dead = st.state === 'dead', run = dead ? 0 : (st.speed || 0), sx = st.vel ? max(-20, min(20, st.vel.x)) : 0, sy = max(-14, min(14, st.vy || 0)); v[0] += (sx - v[0]) * .22; v[1] += (sy - v[1]) * .30; v[2] += (run - v[2]) * .05;
    // the air he meets; a real 25 m/s would hold the cloth like a board, so the speed is pressed together
    const V = v[2] / (1 + v[2] * .055), gust = .8 + .2 * sin(T * 1.7) + .15 * sin(T * 4.1); w[0] = -v[0] * .55 + .5 * sin(T * .9) + (run < 1 ? .5 * sin(T * .53) : 0); w[1] = v[1] < 0 ? -v[1] * .24 : -v[1] * .55; w[2] = run < 1 ? .55 + .5 * sin(T * .71) : V * gust + 1; const W = sqrt(w[2] * w[2] + w[1] * w[1] + .3), c = B.chest, a = this.a; this.more?.step(fr, w, W, this.ground);
    for (let t = 0; t < 2; t++) {
      this._pins(fr, t); const p = this.p[t], o = this.o[t], s = t ? -1 : 1, fly = min(1, W / 7), top = fr.p[B.head * 3 + 1] + TOP[t], cx = fr.p[c * 3] + s * .02, cz = fr.p[c * 3 + 2] + .22, wide = .34 + .66 * min(1, abs(v[1]) / 5), room = .20 + .10 * wide, wake = 150 + 24 * W;      // it never climbs in front of the hat; behind the box the wake pushes it out to its own side: the mark stays free
      for (let i = 2; i < N; i++) {
        const k = i / (N - 1), A = i * 6, Bq = A + 3, D = A - 6; // edge vector and direction along -> normal of the strip
        const ex = p[Bq] - p[A], ey = p[Bq + 1] - p[A + 1], ez = p[Bq + 2] - p[A + 2], ax = p[A] - p[D], ay = p[A + 1] - p[D + 1], az = p[A + 2] - p[D + 2]; let nx = ey * az - ez * ay, ny = ez * ax - ex * az, nz = ex * ay - ey * ax; const nl = 1 / (sqrt(nx * nx + ny * ny + nz * nz) + 1e-9); nx *= nl; ny *= nl; nz *= nl;
        // turbulence travels down the cloth; the stream round the box: outwards at first, then back in behind it; the long tail rises, the short one stays lower
        const ph = T * (9 + W * .9) - i * .78 + t * 2.1, tb = W * (.22 + .58 * k), out = s * W * fly * wide * (.30 - .28 * k + .10 * sin(T * 1.3 + t)), up = W * fly * ((t ? .06 : .15) + .10 * sin(T * 1.9 + t * 2)) * (1 - .3 * k) * (.45 + .55 * wide);
        const wx = w[0] + out + tb * (sin(ph * .62) + .5 * sin(ph * 1.33 + 1)), wy = w[1] + up + tb * (.95 * sin(ph * .81 + 2) + .5 * sin(ph * 1.7)), wz = w[2] * (1 - .25 * k * sin(ph * .4));
        for (let e = 0; e < 2; e++) { const q = A + e * 3, vx = (p[q] - o[q]) / H, vy = (p[q + 1] - o[q + 1]) / H, vz = (p[q + 2] - o[q + 2]) / H, es = (e ? 1 : -1) * W * .16 * sin(ph * .5 + 1.2), rx = wx - vx, ry = wy + es - vy, rz = wz - vz, rn = (rx * nx + ry * ny + rz * nz) * 15;
          let fx = rn * nx + rx * 3.4, fy = rn * ny + ry * 3.4 - 9.8 - (M && t ? (e ? 1 : -1) * (ey - .10) * LONG * fly * fly : 0), fz = rn * nz + rz * 3.4; const fl = sqrt(fx * fx + fy * fy + fz * fz); if (fl > 220) { fx *= 220 / fl; fy *= 220 / fl; fz *= 220 / fl; } if (p[q + 1] > top) fy -= (p[q + 1] - top) * 420; const ox = (p[q] - cx) * s; if (ox < room && p[q + 2] > cz) fx += s * (room - ox) * wake; { const far = .46 + .40 * wide, a = ox < 0 ? -ox : ox; if (a > far) { fx -= (ox < 0 ? -s : s) * (a - far) * 170; fy -= (a - far) * 26 * (1.4 - wide); } }      // after a change of lanes it does not stand out like a board: the air takes it back behind him and down
          let dx = vx * .995 + fx * H, dy = vy * .995 + fy * H, dz = vz * .995 + fz * H; const vl = sqrt(dx * dx + dy * dy + dz * dz); if (vl > 13) { dx *= 13 / vl; dy *= 13 / vl; dz *= 13 / vl; } o[q] = p[q]; o[q + 1] = p[q + 1]; o[q + 2] = p[q + 2]; p[q] += dx * H; p[q + 1] += dy * H; p[q + 2] += dz * H; }
      }
      for (let it = 0; it < 5; it++) {
        tighten(p, THREADS[t][it & 1]);
        // out of the solid things
        for (let q = 4; q < NP; q++) { const j = q * 3; // box, in its own frame
          const f = fr.q, cq = c * 4; a[0] = p[j] - fr.p[c * 3]; a[1] = p[j + 1] - fr.p[c * 3 + 1]; a[2] = p[j + 2] - fr.p[c * 3 + 2]; turn(a, f, cq, -1); let x = a[0] - BOX.c[0], y = a[1] - BOX.c[1], z = a[2] - BOX.c[2], hit = false;
          const thick = M * t, ux = BX + this.fat + thick * .020, uy = BY + (y > 0 ? this.lid + thick * .045 : this.fat), uz = BZ + this.fat + thick * .035, px = ux - Math.abs(x), py = uy - Math.abs(y), pz = uz - z; if (px > 0 && py > 0 && pz > 0 && z > -BZ - .16) { hit = true; if (y > 0 && py < px && py < pz) y = uy; else if (pz < px * .7) z = uz; else x = (x * s > -.05 ? s : -s) * ux; }     // leaves over the top, behind, or at its own side
          if (this.bar && abs(x) < .46) { const v = y - BAR_Y - x * .10, w = z - BAR_Z, r = this.bar + this.fat, l = v * v + w * w; if (l < r * r) { const f = r / sqrt(l + 1e-9); y += v * (f - 1); z += w * (f - 1); hit = true; } }      // the umbrella: round it
          x += BOX.c[0]; y += BOX.c[1]; z += BOX.c[2]; const r2 = x * x + z * z; if (y < .19 && y > -.4 && z < .10 && r2 < .0361) { const r = .19 / sqrt(r2 + 1e-9); x *= r; z *= r; hit = true; }      // trunk
          if (hit) { a[0] = x; a[1] = y; a[2] = z; turn(a, f, cq, 1); for (let k = 0; k < 3; k++) { p[j + k] = a[k] + fr.p[c * 3 + k]; o[j + k] += (p[j + k] - o[j + k]) * .25; } }
          const hb = B.head * 3, hx = p[j] - fr.p[hb], hz = p[j + 2] - fr.p[hb + 2], hy = p[j + 1] - fr.p[hb + 1], hr = hx * hx + hz * hz; if (this.head) { if (hr < .0841 && hy > .060) p[j + 1] = fr.p[hb + 1] + .060; }                                 // the hat is a lid above the cloth
          else { const l = sqrt(hr + (hy - .10) * (hy - .10)); if (l < .135) { const g = .135 / (l + 1e-9) - 1; p[j] += hx * g; p[j + 1] += (hy - .10) * g; p[j + 2] += hz * g; } }      // no hat: a round head
          if (p[j + 1] > top + .17) p[j + 1] += (top + .17 - p[j + 1]) * .4;      // and from behind it is never drawn over the hat
          if (p[j + 1] < this.ground + .012) { p[j + 1] = this.ground + .012; o[j] += (p[j] - o[j]) * .5; o[j + 2] += (p[j + 2] - o[j + 2]) * .5; } }
      }
    }
  }
}
// a[0..2] turned by the quaternion q[o..o+3], dir -1: back again
export function turn(a, q, o, dir) { const x = a[0], y = a[1], z = a[2], qx = dir * q[o], qy = dir * q[o + 1], qz = dir * q[o + 2], qw = q[o + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); a[0] = x + qw * tx + qy * tz - qz * ty; a[1] = y + qw * ty + qz * tx - qx * tz; a[2] = z + qw * tz + qx * ty - qy * tx; }
export function tighten(p, T) { const ij = T.ij, D = T.d; for (let c = 0, e = T.n * 3; c < e; c += 3) { const i = ij[c], j = ij[c + 1], d = D[c], wi = D[c + 1], x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], l = sqrt(x * x + y * y + z * z) + 1e-9; if (ij[c + 2] && l > d) continue; const f = (l - d) / l * D[c + 2], a = f * wi, b = f * (1 - wi); p[i] += x * a; p[i + 1] += y * a; p[i + 2] += z * a; p[j] -= x * b; p[j + 1] -= y * b; p[j + 2] -= z * b; } }
const m9 = new Float64Array(9), quat = (o, i, m) => { const ax = m[0], ay = m[1], az = m[2], bx = m[3], by = m[4], bz = m[5], cx = m[6], cy = m[7], cz = m[8], t = ax + by + cz; let s; if (t > 0) { s = sqrt(t + 1) * 2; o[i + 3] = s / 4; o[i] = (bz - cy) / s; o[i + 1] = (cx - az) / s; o[i + 2] = (ay - bx) / s; } else if (ax > by && ax > cz) { s = sqrt(1 + ax - by - cz) * 2; o[i + 3] = (bz - cy) / s; o[i] = s / 4; o[i + 1] = (bx + ay) / s; o[i + 2] = (cx + az) / s; } else if (by > cz) { s = sqrt(1 + by - ax - cz) * 2; o[i + 3] = (cx - az) / s; o[i] = (bx + ay) / s; o[i + 1] = s / 4; o[i + 2] = (cy + bz) / s; } else { s = sqrt(1 + cz - ax - by) * 2; o[i + 3] = (ay - bx) / s; o[i] = (cx + az) / s; o[i + 1] = (cy + bz) / s; o[i + 2] = s / 4; } };
