// Shapes that no carpenter made: skins over a grid of points, rocks, waves. Pure arithmetic (worker)
import { SURF } from '../wa_core.js';

export const { PI } = Math, TAU = PI * 2, HP = PI / 2;
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const H = new Float32Array(4096); { let s = 987654321; for (let i = 0; i < 4096; i++) { s = Math.imul(s ^ s >>> 15, 2246822519) + 1013904223 | 0; H[i] = (s >>> 0) / 4294967296; } }
export const h3 = (x, y, z) => H[(Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ (x * 13 + y * 57 + z * 131)) & 4095];
// value noise 0..1, broken sums of it: fbm soft, ridge with sharp crests
export function n3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); const q = (p, r) => lerp(h3(i, j + p, k + r), h3(i + 1, j + p, k + r), a); return lerp(lerp(q(0, 0), q(1, 0), b), lerp(q(0, 1), q(1, 1), b), c); }
export const fbm = (x, y, z, n = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < n; i++) { s += a * n3(x, y, z); t += a; a *= .5; x = x * 2.03 + 11.3; y = y * 2.01 + 5.7; z = z * 2.05 + 3.1; } return s / t; };
export const ridge = (x, y, z, n = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < n; i++) { const v = 1 - Math.abs(2 * n3(x, y, z) - 1); s += a * v * v; t += a; a *= .5; x = x * 2.03 + 11.3; y = y * 2.01 + 5.7; z = z * 2.05 + 3.1; } return s / t; };

// A skin through f(u, v) -> [x, y, z], u and v 0..1, nu x nv cells. Its front is where du x dv points (u to the right, v up: towards you).
//   ring: u closes; flip: other side out; at(g, u, v, p, n): called before each vertex, sets the state of g (tint, mat), returns ao (default 1); uv(u, v, p); skip(p0, p1, p2, p3): leave this cell out
export function skin(g, nu, nv, f, { ring = false, flip = false, at, uv, skip } = {}) {
  const P = [], W = nu + 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(ring && i === nu ? 0 : i / nu, j / nv)); const ids = new Int32Array(P.length).fill(-1), S = flip ? -1 : 1;
  const vert = (i, j) => { const q = j * W + i; if (ids[q] >= 0) return ids[q]; const p = P[q], a = P[j * W + (ring ? (i ? i - 1 : nu - 1) : Math.max(0, i - 1))], b = P[j * W + (ring ? (i < nu ? i + 1 : 1) : Math.min(nu, i + 1))], c = P[Math.max(0, j - 1) * W + i], d = P[Math.min(nv, j + 1) * W + i];
    const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], bx = d[0] - c[0], by = d[1] - c[1], bz = d[2] - c[2]; let nx = (ay * bz - az * by) * S, ny = (az * bx - ax * bz) * S, nz = (ax * by - ay * bx) * S; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const u = i / nu, v = j / nv, ao = at?.(g, u, v, p, [nx, ny, nz]) ?? 1, t = uv ? uv(u, v, p) : [u, v]; return ids[q] = g.v(p[0], p[1], p[2], nx, ny, nz, t[0], t[1], ao); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * W + i; if (skip?.(P[q], P[q + 1], P[q + W + 1], P[q + W])) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1); if (flip) g.tri(a, c, b).tri(a, d, c); else g.tri(a, b, c).tri(a, c, d); }
  return g;
}
// state of a vertex of the stone material (stone.js): growth on it, wet, glow in the cracks, all 0..1
export const mat = (g, grow = 0, wet = 0, glow = 0) => { g._em = grow * 255 | 0; g._ro = wet * 255 | 0; g._seed = glow * 255 | 0; return g; };
// A rock that stands: prof(h) -> [radius, dx, dz] of its cross-section at the height h 0..1, from y0 to y1, with ridges, ledges and a broken top. squash: depth against width.  d: detail 0..1
export function crag(g, { x, z, y0 = -3, y1 = 12, r = 6, squash = .8, prof = h => [1 - .35 * h, 0, 0], seed = 1, rough = .28, freq = .16, ledge = .9, lean = [0, 0], tint = '#fff', turn = 0, grow = 1, wet = 1.4, glow, top = .5 }, d = 1) {
  const Ht = y1 - y0, nu = Math.max(9, Math.round((r * 5.2 + 12) * Math.sqrt(d))), nv = Math.max(5, Math.round((Ht * 1.15 + 5) * Math.sqrt(d))), sx = seed * 17.3, ct = Math.cos(turn), st = Math.sin(turn);
  g.set(0, tint); skin(g, nu, nv, (u, v) => {
    const cap = v > .86 ? (v - .86) / .14 : 0, h = Math.min(1, v / .86), a = u * TAU, [k, ox, oz] = prof(h), c = Math.cos(a), s = Math.sin(a), y = y0 + Ht * h, X = c * r, Z = s * r;
    // big faces and clefts, then beds that stand out, then grain
    const n = (ridge(X * freq + sx, y * freq * .55, Z * freq, 3) - .42) * 1.7 + (fbm(X * freq * 3.1 + sx, y * freq * 2.2, Z * freq * 3.1, 3) - .5) * .8, bed = Math.abs(((y * .55 + n3(X * .2 + sx, 3, Z * .2) * 1.6) % 1 + 1) % 1 - .5) * 2, R = Math.max(.05, k * (1 + rough * n) + ledge * .06 * (bed - .5)) * r * (1 - cap * cap * .999), rise = cap ? (1 - (1 - cap) ** 2) * r * top * k * (.35 + .65 * fbm(X * .22 + sx, 1, Z * .22 + cap * 2, 3)) : 0;
    const px = c * R + ox * r + lean[0] * h * Ht, pz = s * R * squash + oz * r + lean[1] * h * Ht; return [x + px * ct - pz * st, y + rise, z + px * st + pz * ct];
  }, { ring: true, flip: true, at: (g, u, v, p, n) => { mat(g, clamp((n[1] - .35) * 1.6) * grow, clamp(1 - (p[1] - .2) / wet), glow ? glow(p, n) : 0); return .55 + .45 * clamp(.5 + n[1] * .6 + (p[1] - y0) / Ht * .4); }, uv: (u, v, p) => [u * r * TAU, p[1]] });
  return g;
}
// height of its head at the share q (0 middle .. 1 rim) of the radius
export const cragTop = ({ y1 = 12, r = 6, prof = h => [1 - .35 * h, 0, 0], top = .5 }, q = 0) => y1 + (1 - (1 - Math.sqrt(1 - q)) ** 2) * r * top * prof(1)[0] * .675;
export { SURF };
// the lip of a hole: a rough roll of rock along the curve f(t) -> [x, y] (t 0..1, out of the hole = left of the way), r thick, from z0 (front) to z1; hides the steps of a rockWall
export function rockLip(g, f, { r = 1.6, z0 = 1.5, z1 = -3, seed = 1, rough = .5, grow = 0, wet = 2, glow, tint = '#fff', len = 50, inner = 0 } = {}, d = 1) {
  const nu = Math.round(len * 1.3 * Math.sqrt(d)), nv = Math.round(11 * Math.sqrt(d)) + 3, s = seed * 9.1, zm = (z0 + z1) / 2, hz = (z0 - z1) / 2; g.set(0, tint);
  return skin(g, nu, nv, (u, v) => { const p = f(u), a = f(Math.max(0, u - .004)), b = f(Math.min(1, u + .004)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, c = v * TAU, n = (ridge(p[0] * .16 + s, p[1] * .16, Math.sin(c) * .4, 3) - .4) * 1.5 + (fbm(p[0] * .7 + s, p[1] * .7, Math.cos(c) + 3, 2) - .5) * .7, q = r * (1 + rough * n), o = Math.cos(c) * q; return [p[0] + nx * (r - inner + Math.max(-r + inner * 0, o)), p[1] + ny * (r - inner + Math.max(-r, o)), zm + Math.sin(c) * hz * (1 + .3 * n)]; },
    { at: (g, u, v, p, n) => { mat(g, clamp((n[1] - .3) * 1.7) * grow, clamp(1 - (p[1] - .2) / wet), glow ? glow(p, n) : 0); return .55 + .45 * clamp(.5 + n[1] * .5 + n[2] * .3); }, uv: (u, v, p) => [p[0], p[1]], flip: false });
}
// A wall of rock across the canal, looking towards us, with a hole in it. z(x, y): how far it stands out, inside(x, y): the hole (cells wholly inside are left out). o.lip: rings of the lining behind the hole's edge are the business of the portal
export function rockWall(g, { half = 90, y0 = -4, y1 = 56, inside, z = 0, out = 9, seed = 1, grow = 0, wet = 2, glow, tint = '#fff', wide = false, top, back = 0 }, d = 1) {
  const nu = Math.round(half * 1.5 * Math.sqrt(d)), nv = Math.round((y1 - y0) * .8 * Math.sqrt(d)), s = seed * 13.7; g.set(0, tint);
  return skin(g, nu, nv, (u, v) => { const e = u * 2 - 1, x = half * Math.sign(e) * Math.pow(Math.abs(e), 1.45), y = lerp(y0, top ? top(x) : y1, Math.pow(v, 1.15)), k = Math.min(1, Math.hypot(Math.max(0, Math.abs(x) - 12), Math.max(0, y - 12)) / 12), n = (ridge(x * .07 + s, y * .055, 1, 4) - .35) * 1.6 + (fbm(x * .3 + s, y * .22, 5, 3) - .5) * .5; return [x + (n3(y * .2, x * .2, s) - .5) * 1.5 * k, y, z + n * out * k + Math.pow(Math.abs(x) / half, 2) * out * 1.6 - back * Math.pow(v, 2.4)]; },
    { skip: (a, b, c, e) => wide ? inside(a[0], a[1]) || inside(b[0], b[1]) || inside(c[0], c[1]) || inside(e[0], e[1]) : inside(a[0], a[1]) && inside(b[0], b[1]) && inside(c[0], c[1]) && inside(e[0], e[1]), at: (g, u, v, p, n) => { mat(g, clamp((n[1] - .3) * 1.7) * grow, clamp(1 - (p[1] - .2) / wet), glow ? glow(p, n) : 0); return .6 + .4 * clamp(.5 + n[1] * .5 + n[2] * .3); }, uv: (u, v, p) => [p[0], p[1]] });
}
