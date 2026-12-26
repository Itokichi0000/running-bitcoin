// THE MOUNTAINS of the band as real relief: water runs down a slope row by row, gathers in brooks, the brooks cut valleys and between two valleys stands a sharp ridge. Seen once from the front and kept as a picture of normals.
//   volcano() -> { data, w, h, x: half width, y: height }    front view of the cone, unit = height of the mountain.      alps() -> the same for a chain of snow mountains, u = azimuth over ALP.az radians (mirrored beyond), v = elevation over ALP.el
//   texel: normal x, normal y (x right, y up, the third looks at the viewer), height above the valley floor beside it (0 in a gully .. 1 on a ridge), coverage
// Everything is worked out on the processor at boot in about 150 ms and never again. The light, the snow and the haze stay in the shader (horizon_glsl.js).
import * as THREE from 'three';
import { makeRng } from '../util.js';
import { noise2, hash } from './wa_core.js';

const { min, max, sqrt, abs, sin, cos, pow, hypot, floor } = Math, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
// how the volcano widens downwards: half width at height h (0 foot .. 1 rim). The same curve stands in horizon_glsl.js
export const cone = h => { const q = 1 - h; return .085 + 1.02 * q + 1.75 * q * q * q; };
export const VOL = { x: 2.0, y: 1.06 }, ALP = { az: 2.30, el: .250 };

// D[row * n + i] = depth of the valley at a place. rows run downhill. H: height without valleys, dx(j), ds(j): size of a cell, cut: depth for a brook of 1 unit of land, slope: how steep the sides of a valley are, reach: cells a brook may move sideways per row
function carve(n, rows, H, dx, ds, { cut, slope, reach = 2, rounds = 4, limit, rain, seed }) {
  const DX = Float64Array.from({ length: rows }, (_, j) => dx(j)), DS = Float64Array.from({ length: rows }, (_, j) => ds(j)), D = new Float32Array(n * rows), W = new Float32Array(n * rows), R = new Float32Array(n * rows); let q0 = 1 + seed * 7919; for (let i = 0; i < R.length; i++) { q0 = Math.imul(q0 ^ q0 >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; R[i] = ((q0 ^ q0 >>> 13) >>> 0) / 4294967296 - .5; }
  for (let q = 0; q < rounds; q++) { W.fill(0); const mixK = q ? .65 : 1;
    for (let j = 0; j < rows; j++) { const o = j * n, a = DX[j] * DS[j] * rain(j), jit = DX[j] * slope * .9, side = DX[j] * .05; for (let i = 0; i < n; i++) { W[o + i] += a; if (j === rows - 1) continue; let best = 1e9, k = i; const here = H[o + i] - D[o + i]; for (let e = -reach; e <= reach; e++) { const m = i + e; if (m < 0 || m >= n) continue; const h = H[o + n + m] - D[o + n + m] + R[o + n + m] * jit + (e < 0 ? -e : e) * side; if (h < best) { best = h; k = m; } } if (best < here + jit) W[o + n + k] += W[o + i]; } }
    for (let j = 0; j < rows; j++) { const o = j * n, L = limit(j), s = slope * DX[j]; for (let i = 0; i < n; i++) { const d = min(L, cut * sqrt(W[o + i])); D[o + i] += (d - D[o + i]) * mixK; if (j) { const u = D[o - n + i] - DS[j] * .35; if (u > D[o + i]) D[o + i] = min(u, L); } } for (let i = 1; i < n; i++) { const v = D[o + i - 1] - s; if (v > D[o + i]) D[o + i] = v; } for (let i = n - 2; i >= 0; i--) { const v = D[o + i + 1] - s; if (v > D[o + i]) D[o + i] = v; } } }
  return D;
}
const pack = (T, w, h, A) => { const t = new THREE.DataTexture(T, w, h, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.wrapS = A ? THREE.MirroredRepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };

export function volcanoData(w = 1536, h = 512) {
  const n = 1100, rows = 300, span = 3.7, dA = span / n, H = new Float32Array(n * rows), wid = new Float32Array(rows + 1); for (let j = 0; j <= rows; j++) wid[j] = cone(1 - j / rows);
  const dx = j => wid[j] * dA, ds = j => hypot(1 / rows, wid[min(rows, j + 1)] - wid[j]);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const p = i * dA, k = j / rows; H[j * n + i] = 1 - k + (noise2(p * 2.6 + 3, k * 2.2, 5) - .5) * .10 * k + (noise2(p * 9, k * 5, 6) - .5) * .035 * (.2 + k) + (noise2(p * 31, k * 13, 7) - .5) * .012; }
  const D = carve(n, rows, H, dx, ds, { cut: .62, slope: .52, reach: 2, rounds: 4, seed: 3, limit: j => .004 + .105 * pow(j / rows, 1.1), rain: j => .25 + j / rows });
  // front view: for every column of the picture from the foot of the slope inwards, the highest point seen so far fills the picture
  const Z = new Float32Array(w * h).fill(-9), C = new Float32Array(w * h), step = 220, at = (i, j) => { const a = cl(i, 0, n - 1.001), b = cl(j, 0, rows - 1.001), i0 = a | 0, j0 = b | 0, f = a - i0, g = b - j0, o = j0 * n + i0; return [(H[o] * (1 - f) + H[o + 1] * f) * (1 - g) + (H[o + n] * (1 - f) + H[o + n + 1] * f) * g, (D[o] * (1 - f) + D[o + 1] * f) * (1 - g) + (D[o + n] * (1 - f) + D[o + n + 1] * f) * g]; };
  const inv = new Float32Array(2048); for (let q = 0, j = 0; q < 2048; q++) { const r = q / 2047 * 2.9; while (j < rows && wid[j + 1] < r) j++; inv[q] = j >= rows ? rows - 1 : j + cl((r - wid[j]) / (wid[j + 1] - wid[j])); }
  for (let c = 0; c < w; c++) { const x = ((c + .5) / w * 2 - 1) * VOL.x; let top = -1, py = -.2, pz = 0, pd = 0; const z0 = sqrt(max(0, 2.75 * 2.75 - x * x)); for (let s = 0; s <= step; s++) { const z = z0 * pow(1 - s / step, 1.35), r = hypot(x, z); let y, d; if (r < wid[0]) { const e = r / wid[0]; y = 1 + .004 - .034 * (1 - pow(e, 4)) - .020 * (noise2(x * 26 + 9, z * 9, 8) - .5) * e; d = .02; } else { const p = Math.atan2(x, z), q = at((p + span / 2) / dA, inv[min(2047, r / 2.9 * 2047 | 0)]); y = q[0] - q[1]; d = q[1]; }
      const t1 = min(h - 1, floor(y / VOL.y * h - .5)); for (let t = max(0, top + 1); t <= t1; t++) { const f = cl(((t + .5) / h * VOL.y - py) / max(1e-6, y - py)); Z[t * w + c] = pz + (z - pz) * f; C[t * w + c] = pd + (d - pd) * f; } if (t1 > top) top = t1; py = y; pz = z; pd = d; } }
  return normals(Z, C, w, h, VOL.x * 2 / w, VOL.y / h, d => cl(1 - d / .075));
}
// normals from the depth of the picture, and how far a place stands above its surroundings
function normals(Z, C, w, h, sx, sy, ridge) { const T = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * w + x, z = Z[o]; if (z < -8) { const b = y ? T[(o - w) * 4 + 3] ? 1 : 0 : 0; T[o * 4] = T[o * 4 + 1] = 128; T[o * 4 + 2] = 160; T[o * 4 + 3] = 0; if (b) { T[o * 4] = T[(o - w) * 4]; T[o * 4 + 1] = T[(o - w) * 4 + 1]; T[o * 4 + 2] = T[(o - w) * 4 + 2]; } continue; }
    const f = (k, d) => { const v = Z[k]; return v < -8 ? z : cl(v, z - d, z + d); }, zx = (x < w - 1 ? f(o + 1, .1) : z) - (x ? f(o - 1, .1) : z), zy = (y < h - 1 ? f(o + w, .1) : z) - (y ? f(o - w, .1) : z), nx = -zx / (2 * sx), ny = -zy / (2 * sy), l = 1 / hypot(nx, ny, 1); T[o * 4] = 127.5 + 127 * nx * l; T[o * 4 + 1] = 127.5 + 127 * ny * l; T[o * 4 + 2] = 255 * ridge(C[o]); T[o * 4 + 3] = 255; } return { data: T, w, h }; }

export function alpsData(w = 2048, h = 288) {
  const n = 1100, rows = 220, d0 = 5.0, d1 = 2.7, dA = ALP.az / n, dd = (d0 - d1) / rows, r = makeRng(91), P = [], H = new Float32Array(n * rows), dist = j => d0 - j * dd;
  // the points of the chain, far ones and lower ones in front, each a pyramid of three or four edges
  for (let a = .06, i = 0; a < ALP.az; a += r.range(.13, .30), i++) P.push([a, r.range(4.25, 4.6), [1, .62, .80, .52, .92, .70][i % 6] * r.range(.92, 1.04), r() * 6.28, 3 + (r() < .4)]); for (let a = .15; a < ALP.az; a += r.range(.16, .28)) P.push([a, r.range(3.4, 3.9), r.range(.26, .46), r() * 6.28, 3]);
  for (let j = 0; j < rows; j++) { const d = dist(j); for (let i = 0; i < n; i++) { const a = i * dA, wx = (noise2(a * 9, d * 2.1, 21) - .5) * .30 + (noise2(a * 27, d * 6.3, 22) - .5) * .09, wd = (noise2(a * 9 + 5, d * 2.1, 23) - .5) * .30; let b = -.2; for (const [pa, pd, ph, f, m] of P) { const x = (a - pa) * d + wx; if (x > 1.9 || x < -1.9) continue; const y = d - pd + wd, R = sqrt(x * x + y * y); if (ph - R * .5 + .12 * R * R <= b) continue; const t = Math.atan2(y, x), s = .80 + .20 * cos(m * t + f) + .10 * cos(5 * t + f * 2), v = ph - R * s + .12 * R * R; if (v > b) b = v; } H[j * n + i] = max(b, .02 + .05 * noise2(a * 7, d * 2, 25)) * cl((d - d1) / .75) + (noise2(a * 60, d * 14, 26) - .5) * .035 + (noise2(a * 140, d * 33, 27) - .5) * .014; } }
  const D = carve(n, rows, H, j => dist(j) * dA, () => dd, { cut: .62, slope: .75, reach: 3, rounds: 3, seed: 8, limit: () => .20, rain: () => 1 }), E = new Float32Array(n * rows); for (let i = 0; i < E.length; i++) E[i] = H[i] - D[i] * cl(H[i] * 5);
  const T = new Uint8Array(w * h * 4); for (let c = 0; c < w; c++) { const fi = cl((c + .5) / w * n - .5, 1, n - 2.001), i = fi | 0, f = fi - i; let top = -1, pe = -1, pg = null; for (let j = rows - 2; j > 0; j--) { const o = j * n + i, e = E[o] * (1 - f) + E[o + 1] * f, d = dist(j), el = Math.atan(e / d) / ALP.el * h - .5, t1 = min(h - 1, floor(el)), p0 = pe, g0 = pg; pe = el;
      const gx = ((E[o + 1] - E[o - 1]) * (1 - f) + (E[o + 2] - E[o]) * f) / (2 * dA * d), gd = ((E[o - n] - E[o + n]) * (1 - f) + (E[o - n + 1] - E[o + n + 1]) * f) / (2 * dd), l = 1 / hypot(gx, 1, gd), dp = D[o] * (1 - f) + D[o + 1] * f, G = pg = [-gx * l, l, cl(1 - dp / .16)]; if (t1 <= top) continue; for (let t = max(0, top + 1); t <= t1; t++) { const k = (t * w + c) * 4, q = g0 ? cl((t - p0) / max(1e-6, el - p0)) : 1, m = z => g0 ? g0[z] + (G[z] - g0[z]) * q : G[z]; T[k] = 127.5 + 127 * m(0); T[k + 1] = 127.5 + 127 * m(1); T[k + 2] = 255 * m(2); T[k + 3] = 255; } top = t1; }
    for (let t = top + 1; t < min(h, top + 4); t++) { const k = (t * w + c) * 4, q = max(0, top) * w * 4 + c * 4; T[k] = T[q]; T[k + 1] = T[q + 1]; T[k + 2] = T[q + 2]; } }
  return { data: T, w, h };
}
export const volcano = () => { const q = volcanoData(); return pack(q.data, q.w, q.h, false); }, alps = () => { const q = alpsData(); return pack(q.data, q.w, q.h, true); };
