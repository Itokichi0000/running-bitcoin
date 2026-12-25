// ---------------------------------------------------------------------------
// CASTLE, stone and snow. Everything uses the FACADE FRAME of wa.js: x along the bank, y up, +z towards the water, front at z = 0.
//   grid(g, nu, nv, f)            smooth skin over a function f(i, j) -> [x, y, z] (i runs right, j up or away), normals from its neighbours: snow, domes, ornaments
//   rampart(k, { W, D, H, faces, y0, batter, seed, cap })       wall of FITTED BOULDERS, every stone a stone: courses that swell and sink, slanted joints, dished faces, long and short corner stones
//                                 on the curve of the fan. z = 0 is the front of its top edge, the foot stands fan(0) further out. About 20 triangles a stone, 16k for 60 x 12 m
//   snowBed(k, x0, x1, z0, z1, y, { t, over })     thick snow on a wall top or ledge, rounded lip over the front edge
//   quaySnow(k, L, { D, path, seed, gaps })        the ground beside the water: lip over the quay stones, shovelled bank, trodden path, drift against the wall
//   candles(k, x0, x1, y, z, { step, r })          row of small snow lanterns with a candle inside · kamakura(k, x, y, z, { r, yaw }) the big ones people sit in
//   icicles(k, x0, x1, y, z, { len, n })  ·  fireBasket(k, x, y, z, { h })  ·  snowBank(k, path, { r })
// ---------------------------------------------------------------------------
import { Kit, SURF, HP, PI, TAU, hash, noise2, shade, rgb, bar, round } from './wa_core.js';
import { fan } from './wa_castle.js';
import { glow, flame, halo } from './castle_light.js';

const lerp = (a, b, t) => a + (b - a) * t;
export function grid(g, nu, nv, f, { uv, ao, flip = false } = {}) {
  const P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i, j)); const W = nu + 1, at = (i, j) => P[Math.max(0, Math.min(nv, j)) * W + Math.max(0, Math.min(nu, i))], base = g.verts, s = flip ? -1 : 1, a0 = g._ao;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i, j), a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2], nx = (uy * vz - uz * vy) * s, ny = (uz * vx - ux * vz) * s, nz = (ux * vy - uy * vx) * s, q = nx * nx + ny * ny + nz * nz > 1e-12, t = uv ? uv(i, j, p) : [p[0], p[1] - p[2]];
    if (ao) g._ao = 255 * ao(i, j, p); g.v(p[0], p[1], p[2], q ? nx : 0, q ? ny : 1, q ? nz : 0, t[0], t[1]); }
  g._ao = a0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * W + i; if (flip) g.tri(a, a + W + 1, a + 1).tri(a, a + W, a + W + 1); else g.tri(a, a + 1, a + W + 1).tri(a, a + W + 1, a + W); } return g;
}

// --- boulders --------------------------------------------------------------------------------------------------------------
const STONE = ['#a9a49a', '#b8b1a4', '#98968f', '#c4bcae', '#8d9094', '#a39a8b', '#b3aea6', '#86847f'];
// one face, x 0..L, from y0 to H. a / b: is there another face round the corner at x = 0 / x = L?  lod: a plain curved wall of the same colour
function face(k, L, H, { y0, F, seed, a, b, size }) {
  const g = k.g, X0 = y => a ? -F(y) : 0, X1 = y => b ? L + F(y) : L, sl = y => (F(y - .15) - F(y + .15)) / .3, nx = Math.max(1, Math.round(L / (k.lod ? 5 : 3))), ny = k.lod ? 6 : 7;
  { const base = g.verts; g.set(SURF.RAMPART, k.lod ? '#cfcac0' : '#6a675f'); let v = 0; for (let j = 0; j <= ny; j++) { const t = j / ny, y = y0 + (H - y0) * (1 - Math.pow(1 - t, 1.4)); if (j) v = y; for (let i = 0; i <= nx; i++) { const x = lerp(X0(y), X1(y), i / nx); g._ao = k.lod ? 235 : 110; g.v(x, y, F(y) - (k.lod ? 0 : .13), 0, sl(y), 1, x, v); } } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = base + j * (nx + 1) + i; g.tri(p, p + 1, p + nx + 2).tri(p, p + nx + 2, p + nx + 1); } g.ao(1); } if (k.lod) return;
  const ys = [y0]; { let y = y0; for (let j = 0; y < H - .4 && j < 60; j++) { y += lerp(1.62, .92, Math.min(1, (y - y0) / (H - y0))) * size * (.80 + .42 * hash(j, 1, seed)); ys.push(y); } const f = (H - y0) / (ys[ys.length - 1] - y0); for (let i = 0; i < ys.length; i++) ys[i] = y0 + (ys[i] - y0) * f; } const n = ys.length - 1;
  const Y = (x, j) => j <= 0 || j >= n ? ys[Math.max(0, Math.min(n, j))] : ys[j] + (noise2(x * .52 + seed * 3.1, j * 5.3, seed) - .5) * 1.35 * Math.min(ys[j + 1] - ys[j], ys[j] - ys[j - 1]);
  const C = [0, 0, 0], PX = new Float64Array(6), PY = new Float64Array(6);
  for (let j = 0; j < n; j++) { const h = ys[j + 1] - ys[j], ym = (ys[j] + ys[j + 1]) / 2; let x = X0(ym) - .3 * hash(j, 9, seed), sa = 0; const end = X1(ym);
    for (let i = 0; x < end - .1 && i < 400; i++) { const r = hash(i, j, seed + 3), r2 = hash(i, j, seed + 11), r3 = hash(i, j, seed + 23); let w = h * (.72 + 1.0 * r * r + (r2 > .90 ? .7 : 0)); if (end - x - w < h * .6) w = end - x + .02; const sb = (r2 - .5) * .62 * h, x1 = x + w, xm = (x + x1) / 2 + (r3 - .5) * w * .3;
      PX[0] = x - sa; PX[1] = xm; PX[2] = x1 - sb; PX[3] = x1 + sb; PX[4] = xm + (r - .5) * w * .2; PX[5] = x + sa; for (let q = 0; q < 6; q++) PY[q] = Y(PX[q], q < 3 ? j : j + 1);
      let cx = 0, cy = 0; for (let q = 0; q < 6; q++) { cx += PX[q] / 6; cy += PY[q] / 6; } const S = sl(cy), nl = Math.hypot(1, S), nY = S / nl, nZ = 1 / nl, tx = (r - .5) * .30, ty = (r2 - .42) * .34, bulge = .07 + .17 * r3, sn = hash(i, j, seed + 31), base = g.verts;
      const T = rgb(STONE[Math.floor(r2 * 7.99)]), damp = .62 + .38 * Math.min(1, Math.max(0, (cy + .4) / 1.6)), m = (.92 + .62 * r3 * r3 + .20 * r) * damp; for (let q = 0; q < 3; q++) C[q] = Math.min(255, T[q] * m); g.surf(SURF.ROCK).emit(0).rough(.02); g._rgb = C; const u0 = r * 9, v0 = r3 * 9;
      const put = (X, V, d, ax, ay, az, ao) => { g._ao = 255 * ao; g.v(X, V, F(V) + d, ax, ay, az, (X + u0) * 1.5, (V + v0) * 1.5); };
      put(cx, cy, bulge + .05, tx, nY + ty, nZ, .84);
      for (let q = 0; q < 6; q++) { const f = q < 3 ? .80 : .77, X = lerp(cx, PX[q], f), V = lerp(cy, PY[q], f), dx = PX[q] - cx, dy = PY[q] - cy, l = Math.hypot(dx, dy) || 1; put(X, V, bulge - tx * (X - cx) - ty * (V - cy), tx + dx / l * .60, nY + ty + dy / l * (q < 3 ? .60 : .30), nZ, q < 3 ? .86 : .50 + .30 * sn * sn * sn); }
      for (let q = 0; q < 6; q++) { const dx = PX[q] - cx, dy = PY[q] - cy, l = Math.hypot(dx, dy) || 1, e = 1 - .028 / l; put(cx + dx * e, cy + dy * e, -.14, dx / l * 1.25, nY + dy / l * 1.25, nZ * .5, q < 3 ? .34 : .46 + .44 * sn * sn); }
      for (let q = 0; q < 6; q++) { const p = (q + 1) % 6; g.tri(base, base + 1 + q, base + 1 + p).tri(base + 7 + q, base + 7 + p, base + 1 + p).tri(base + 7 + q, base + 1 + p, base + 1 + q); }
      x = x1; sa = sb; } } g.ao(1).tint('#fff').rough(0);
}
export function rampart(k, { W = 20, D = 6, H = 11, faces = 'frl', y0 = -1.2, batter = .3, seed = 1, cap = true, size = 1, snow = 1 } = {}) {
  const F = fan(H, batter), g = k.g, has = f => faces.includes(f);
  round(k, W, D, (L, _, s) => { const l = { f: 'l', r: 'f', l: 'b', b: 'r' }[s], r = { f: 'r', r: 'b', l: 'f', b: 'l' }[s]; face(k, L, H, { y0, F, seed: seed + s.charCodeAt(0), a: has(l), b: has(r), size }); }, faces);
  // corner stones, long and short in turn, dressed smoother and lighter than the rest: they draw the curve against the sky
  if (!k.lod) for (const [sx, sz] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { if (!has(sx ? 'r' : 'l') || !has(sz ? 'b' : 'f')) continue; const n = Math.round((H - y0) / .86);
    for (let i = 0; i < n; i++) { const y = lerp(y0, H, i / n), h = (H - y0) / n - .035, e = .17, A = F(y) + e, B = F(y + h) + e, lg = i % 2, a = (lg ? 2.2 : 1.05) * (.9 + .2 * hash(i, 1, seed)), c = (lg ? 1.05 : 2.2) * (.9 + .2 * hash(i, 2, seed)), X = (o, w) => sx ? W + o - w : -o + w, Z = (o, w) => sz ? -D - o + w : o - w, v = .05, m = shade('#c9c3b7', (.78 + .3 * hash(i, 3, seed)) * (y < .8 ? .6 : 1));
      // a block with four outer corners: the edge itself, one end on each face; chamfer above so that snow lies on it
      const lo = [[X(A, a), Z(A, 0)], [X(A, 0), Z(A, 0)], [X(A, 0), Z(A, c)]], hi = [[X(B, a), Z(B, 0)], [X(B, 0), Z(B, 0)], [X(B, 0), Z(B, c)]], top = [[X(B + -v, a), Z(B - v, 0)], [X(B - v, 0), Z(B - v, 0)], [X(B - v, 0), Z(B - v, c)]], fl = (sx + sz) % 2 === 0;
      g.set(SURF.STONE_CUT, m); const Q = (p, q, r, s) => fl ? g.quad(p, q, r, s, { ao: [.7, .7, 1, 1] }) : g.quad(q, p, s, r, { ao: [.7, .7, 1, 1] }), up = h - v;
      for (let q = 0; q < 2; q++) { const [p, r] = [lo[q], lo[q + 1]], [s, t] = [hi[q], hi[q + 1]], [u, w] = [top[q], top[q + 1]]; Q([p[0], y, p[1]], [r[0], y, r[1]], [t[0], y + up, t[1]], [s[0], y + up, s[1]]); Q([s[0], y + up, s[1]], [t[0], y + up, t[1]], [w[0], y + h, w[1]], [u[0], y + h, u[1]]); }
      const E = [X(B - v, a), Z(B - v, c)], M = [top[0], top[1], top[2], [E[0], E[1]]]; Q([M[0][0], y + h, M[0][1]], [M[1][0], y + h, M[1][1]], [M[2][0], y + h, M[2][1]], [M[3][0], y + h, M[3][1]]);
      // the two ends that show beside the boulders
      const e0 = [X(A, a), Z(A, .5)], e1 = [X(A, .5), Z(A, c)]; Q([e0[0], y, e0[1]], [lo[0][0], y, lo[0][1]], [hi[0][0], y + up, hi[0][1]], [e0[0], y + up, e0[1]]); Q([lo[2][0], y, lo[2][1]], [e1[0], y, e1[1]], [e1[0], y + up, e1[1]], [hi[2][0], y + up, hi[2][1]]); } }
  if (cap) { if (snow) snowBed(k, -(has('l') ? .1 : 0), W + (has('r') ? .1 : 0), -D, .12, H - .02, { t: .34 * snow, over: .14, seed, l: has('l'), r: has('r') }); else g.set(SURF.GROUND, '#b8b0a4').quad([0, H, 0], [W, H, 0], [W, H, -D], [0, H, -D]); } return F;
}

// --- snow --------------------------------------------------------------------------------------------------------------------
// profile over the front edge: [share of the thickness, how far it hangs over]. The lip is a soft wave, not a straight line
const LIP = [[1, -1.0], [1, -.42], [.94, -.12], [.72, .72], [.42, 1.0], [.12, .82], [.0, .30]];
export function snowBed(k, x0, x1, z0, z1, y, { t = .34, over = .12, seed = 1, l = false, r = false, amp = 1 } = {}) {
  const g = k.g, L = x1 - x0; g.set(SURF.SNOW, '#fff'); if (k.lod) { g.quad([x0, y + t, z1], [x1, y + t, z1], [x1, y + t, z0], [x0, y + t, z0]); g.quad([x0, y, z1 + over * .5], [x1, y, z1 + over * .5], [x1, y + t, z1], [x0, y + t, z1]); return; }
  const n = Math.max(2, Math.round(L / .62)), W = (x, s) => noise2(x * .8 + seed * 7.7, s, seed) - .5, end = x => { const a = l ? Math.min(1, (x - x0) / .35) : 1, b = r ? Math.min(1, (x1 - x) / .35) : 1, q = Math.max(0, Math.min(a, b)); return .25 + .75 * Math.sqrt(q * (2 - q)); };
  const prof = [[.96, null], ...LIP]; grid(g, n, prof.length - 1, (i, j) => { const x = lerp(x0, x1, i / n), T = t * (1 + .5 * amp * W(x, 1)) * end(x), O = over * (1 + 1.1 * amp * W(x * 1.7, 2)), [f, o] = prof[prof.length - 1 - j]; if (o === null) return [x, y + T * f + .08 * W(x, 5), z0]; const back = Math.min(.5, (z1 - z0) * .45); return [x, y + T * f, o < 0 ? z1 + o * back * .9 : z1 + O * o]; }, { ao: (i, j) => j < 2 ? .7 : 1 });
}
// The ground of the quay. y = level of the stones. D depth, wall: height of the drift at its back. path [from, to] in metres behind the edge (trodden, grey), bank: height of the shovelled ridge on the water side
export function quaySnow(k, L, { y = 1.6, D = 8, path = [1.5, 3.4], bank = .42, drift = .8, seed = 1, x0 = 0 } = {}) {
  const g = k.g, n = Math.max(2, Math.round(L / (k.lod ? 4 : .8))), [a, b] = path, N = (x, z, s = 0) => noise2(x * .55 + seed * 3.3, z * .7 + s, seed) - .5;
  const Z = k.lod ? [-.02, .3, a, b, D] : [-.10, -.14, -.06, .10, .34, .62, .95, a - .15, a + .25, (a + b) / 2, b - .25, b + .2, b + .75, lerp(b + .9, D, .3), lerp(b + .9, D, .65), D - .5, D], H = k.lod ? [0, .3, .16, .2, .5] : [-.02, .12, .26, .34, .34 + bank * .75, .34 + bank, .30 + bank * .5, .20, .10, .12, .10, .24, .42, .36, .40, .42 + drift * .5, .42 + drift];
  const m = Z.length - 1, f = (i, j) => { const x = x0 + L * i / n, d = Z[j], z = -d, mid = j > 6 && j < 12; let h = H[j]; if (!k.lod) { h += N(x, d) * (mid ? .05 : j < 3 ? .02 : .22) + (mid && j > 7 && j < 11 ? (hash(i, j, seed) - .5) * .06 : 0); } return [x, y + h, z + (j < 3 && !k.lod ? .10 * N(x * 2.2, 3) + .03 : j > 6 ? N(x * .6, d * 2, 9) * .5 : 0)]; };
  g.set(SURF.SNOW, '#fff'); if (k.lod) { grid(g, n, m, f); return; }
  // three strips: the bright bank at the water, the trodden path (darker, wet grey), the drift behind it
  const part = (j0, j1, tint, rough) => { g.set(SURF.SNOW, tint, { rough }); grid(g, n, j1 - j0, (i, j) => f(i, j + j0), { ao: (i, j) => { const q = j + j0; return q < 2 ? .6 : q === m ? .55 : q === m - 1 ? .85 : 1; } }); }; part(0, 7, '#fff', 0); part(7, 11, '#b4b2b6', -.18); part(11, m, '#fff', 0);
}
// snow shovelled into a ridge along a path [[x, y, z], ...]
export function snowBank(k, path, { r = .5, h = .5, seed = 1 } = {}) { const g = k.g, m = path.length - 1, n = k.lod ? 3 : 6; g.set(SURF.SNOW, '#f4f5f8'); grid(g, m, n, (i, j) => { const p = path[i], q = path[Math.min(m, i + 1)], o = path[Math.max(0, i - 1)], dx = q[0] - o[0], dz = q[2] - o[2], l = Math.hypot(dx, dz) || 1, t = j / n * 2 - 1, e = i === 0 || i === m ? .1 : 1, R = r * (.8 + .5 * hash(i, 3, seed)), y = h * e * Math.pow(1 - t * t, .7) * (.75 + .5 * hash(i, j, seed)); return [p[0] + dz / l * t * R, p[1] + y - .03, p[2] - dx / l * t * R]; }, { flip: true }); }

// Dome of snow with an arched mouth that looks to +z, a flame inside. r radius, big: people sit in it
function dome(k, r, { seed = 1, big = false, e = 1 } = {}) {
  const g = k.g, nu = k.lod ? 6 : big ? 18 : 9, nv = k.lod ? 2 : big ? 7 : 4, w = big ? .36 : .40, hh = big ? .66 : .70, H = r * (big ? 1.02 : 1.12);      // half width and height of the mouth in radii
  g.set(SURF.SNOW, '#fff'); const P = (i, j) => { const a = i / nu * TAU + PI, t = j / nv * HP, q = 1 + (hash(i % nu, j, seed) - .5) * (big ? .05 : .09), c = Math.cos(t * .985) * (j ? 1 : 1.08); return [Math.sin(a) * r * c * q, H * Math.sin(t) * q - (j ? 0 : .05), Math.cos(a) * r * c * q]; };
  if (k.lod) { grid(g, nu, nv, P); g.set(SURF.LIGHT, '#ff9a3e', { emit: 2.2 * e }); g.quad([-w * r, 0, r * 1.02], [w * r, 0, r * 1.02], [w * r * .7, hh * r, r * .86], [-w * r * .7, hh * r, r * .86]); return; }
  const base = g.verts; grid(g, nu, nv, P); const I = g.I, k0 = I.n - nu * nv * 6, keep = []; for (let q = k0; q < I.n; q += 3) { const c = [0, 0, 0]; for (let v = 0; v < 3; v++) { const [px, py, pz] = P((I.a[q + v] - base) % (nu + 1), Math.floor((I.a[q + v] - base) / (nu + 1))); c[0] += px / 3; c[1] += py / 3; c[2] += pz / 3; } if (!(c[2] > 0 && Math.abs(c[0]) < w * r * 1.02 && c[1] < hh * r * 1.02)) keep.push(I.a[q], I.a[q + 1], I.a[q + 2]); } for (let q = 0; q < keep.length; q++) I.a[k0 + q] = keep[q]; I.n = k0 + keep.length;
  // the mouth: a rounded rim of packed snow and the tunnel behind it, both catch the light from inside
  const m = big ? 12 : 7, arch = (t, s) => { const x = Math.cos(PI - t * PI), y = Math.sin(t * PI), W = w * r * s, V = hh * r - w * r * .8; return t <= 0 || t >= 1 ? [x * W, 0] : [x * W, V * Math.min(1, y * 2.2) + w * r * .8 * s * y]; }, rim = [[1.0, .55], [1.0, .93], [1.06, 1.04], [1.22, 1.03], [1.36, .90], [1.42, .66]];      // [size, z / r]
  grid(g.set(SURF.SNOW, '#fff'), m, rim.length - 1, (i, j) => { const [s, z] = rim[j], [x, y] = arch(i / m, s); return [x, y, r * (z - .16 * y / r * (j > 1 ? 1 : .4))]; }, { flip: false });
  // back of the room, lit
  if (big) { g.set(SURF.SNOW, '#ffd9a8', { emit: .10 * e }); grid(g, 8, 4, (i, j) => { const a = PI * .5 + i / 8 * PI, t = j / 4 * HP; return [-Math.sin(a - HP) * 0 + Math.cos(a - HP + HP) * r * .84 * Math.cos(t), r * .86 * Math.sin(t), -Math.sin(a - HP) * 0 - Math.abs(Math.sin(a - HP + HP)) * 0 + r * .5 - Math.cos(t) * r * (.55 + .75 * Math.sin(i / 8 * PI))]; }, { flip: false }); g.set(SURF.STRAW, '#c9b07a').quad([-r * .8, .06, r * .9], [r * .8, .06, r * .9], [r * .8, .06, -r * .6], [-r * .8, .06, -r * .6]); }
  else { g.set(SURF.LIGHT, '#ff8a34', { emit: 1.5 * e }).quad([-w * r, 0, r * .5], [w * r, 0, r * .5], [w * r, hh * r, r * .5], [-w * r, hh * r, r * .5]); g.set(SURF.LIGHT, '#ffc06a', { emit: 16 * e }); g.push().translate(0, r * .22, r * .66); g.lathe([[.0, -.02], [r * .08, r * .06], [r * .05, r * .16], [0, r * .3]], 4); g.pop(); g.set(SURF.PLAIN, '#f3e6cf').push().translate(0, 0, r * .66); g.lathe([[r * .07, 0], [r * .07, r * .2], [0, r * .21]], 5); g.pop(); }
}
// three shapes are modelled once at radius 1 and copied: there are three hundred of them
const SMALL = new Map(); const small = (k, r, seed) => { const id = (k.lod ? 8 : 0) + seed; let p = SMALL.get(id); if (!p) { p = new Kit({ lod: k.lod, mid: k.mid, snow: k.snow }); dome(p, 1, { seed }); SMALL.set(id, p); } k.g.push().scale(r, r, r).append(p.g); k.g.pop(); };
export const forget = () => SMALL.clear();
export function candle(k, x, y, z, { r = .3, yaw = 0, seed = 1 } = {}) { k.push().translate(x, y, z).rotateY(yaw); small(k, r, seed % 3); glow(k, 0, r * .35, r * .75, .34 * (r / .3), 2.6, '#ffae58'); if (!k.lod) halo(k, 0, r * .4, r * 1.0, r * 1.9, '#ffae58'); k.pop(); }
// They look back towards the runner and to the water. yaw is worked out from the side of the bank: he sees into every one of them for a second
export const facing = (k, turn = .75) => k.side === 'L' ? -turn : k.side === 'R' ? turn : 0;
export function candles(k, x0, x1, y, z, { step = 1.5, r = .3, seed = 1, skip = [], turn = .8 } = {}) { const n = Math.max(1, Math.round((x1 - x0) / step)); for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + .5) / n + (hash(i, 1, seed) - .5) * .3; if (skip.some(([a, b]) => x > a && x < b)) continue; if (k.lod && i % 2) continue; candle(k, x, y + (hash(i, 2, seed) - .5) * .06, z + (hash(i, 3, seed) - .5) * .12, { r: r * (.85 + .35 * hash(i, 4, seed)) * (k.lod ? 1.2 : 1), yaw: facing(k, turn) + (hash(i, 5, seed) - .5) * .5, seed: i % 3 }); } }
export function kamakura(k, x, y, z, { r = 1.6, yaw = 0, seed = 1 } = {}) { k.push().translate(x, y, z).rotateY(yaw); dome(k, r, { big: true, seed }); glow(k, 0, r * .55, r * .1, 1.6, r * 1.8, '#ffb866'); glow(k, 0, r * .4, r * 1.25, 1.1, 5, '#ffb866');
  if (!k.lod) { halo(k, 0, r * .5, r * .6, r * 1.2, '#ffb866'); const g = k.g; g.set(SURF.FABRIC, '#b3352a').box(-r * .34, .06, -r * .12, r * .34, .34, r * .3, { skip: '-y' }); g.set(SURF.WOOD_CEDAR, '#8a6a50').box(-r * .26, .34, -r * .06, r * .26, .39, r * .24); g.set(SURF.LANTERN, '#ffd79a', { emit: 7 }); g.push().translate(0, .39, r * .08); g.lathe([[.09, 0], [.10, .12], [.09, .26], [.02, .27]], 6); g.pop(); g.set(SURF.LACQUER, '#7d1d12'); for (const s of [-1, 1]) { g.push().translate(s * r * .16, .39, r * .16); g.lathe([[.03, 0], [.07, .05], [.06, .06]], 6); g.pop(); } } k.pop(); }

// ice under an eave. y: height of the edge
export function icicles(k, x0, x1, y, z, { len = .5, n = 2.4, seed = 1 } = {}) { if (k.lod) return; const g = k.g, m = Math.round((x1 - x0) * n); g.set(SURF.SNOW, '#bcd6ee', { rough: -.55, ao: .9 }); for (let i = 0; i < m; i++) { const r = hash(i, 1, seed), q = noise2(i * .23, seed, seed); if (q < .34) continue; const x = x0 + (x1 - x0) * (i + r) / m, l = len * (.25 + 1.2 * r * r) * (q + .3), w = .018 + .05 * l; g.cyl([x, y + .04, z], [x + (hash(i, 2, seed) - .5) * .03, y - l, z], w, .003, 3, { caps: false }); } }
// iron basket with a pine fire on three legs (or hanging from a pole over the water)
export function fireBasket(k, x, y, z, { h = 1.5, I = 7, R = 13, size = 1 } = {}) { const g = k.g; k.push().translate(x, y, z); if (!k.lod) { g.set(SURF.IRON, '#fff'); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .4; bar(g, [Math.cos(a) * .42, 0, Math.sin(a) * .42], [-Math.cos(a) * .12, h, -Math.sin(a) * .12], .04, .04, { ends: 0 }); } for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = (i + 1) / 8 * TAU; bar(g, [Math.cos(a) * .16, h - .08, Math.sin(a) * .16], [Math.cos(a) * .3, h + .34, Math.sin(a) * .3], .025, .025, { ends: 0 }); for (const [q, r] of [[h + .32, .3], [h + .1, .215]]) bar(g, [Math.cos(a) * r, q, Math.sin(a) * r], [Math.cos(b) * r, q, Math.sin(b) * r], .03, .03, { ends: 0 }); } }
  g.set(SURF.LIGHT, '#ff7a22', { emit: 7 }); g.push().translate(0, h - .02, 0); g.lathe([[.14, 0], [.23, .2], [.16, .27], [0, .29]], k.lod ? 4 : 6); g.pop(); if (!k.lod) { g.set(SURF.BARK, '#5a4030'); for (let i = 0; i < 4; i++) { const a = i * 1.7; bar(g, [Math.cos(a) * .22, h + .12, Math.sin(a) * .22], [-Math.cos(a) * .18, h + .42 + .05 * i, -Math.sin(a) * .18], .06, .06); } }
  glow(k, 0, h + .7, 0, I, R, '#ff9440'); flame(k, 0, h + .16, 0, 1.15 * size); halo(k, 0, h + .6, 0, 3.4 * size, '#ff8a3a'); k.pop(); }

