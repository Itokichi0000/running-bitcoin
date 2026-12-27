// ---------------------------------------------------------------------------
// The arithmetic behind lamps.js, without a graphics card: a worker does it for the places that are built while he runs (world/far.js).
//   gather(geo, u, gain)               the glowing faces of one geometry as lamps in the space of its vertices, or null
//   merge(L)                           what belongs to one lantern becomes one lamp; its reach; the brightest first
//   cells(L, row0, max, a, b, N, old)  { L, lamps, grid }: the lamps as texels from row `row0` on, and the cells a .. b of the grid. Here the lamps get their final reach. old: lamps that already lie in the texture and shine in here
//   glow(L, a, b)                      the slices a .. b of the volume, half floats
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { LOOP } from '../config.js';

export const PER = 12;
export const GX = 22, GY = 8, GS = 2, GZ = LOOP / GS, SOFT = 1.1;      // the volume: 2 m cells, x -22..22, y 0..16, all the way round; SOFT: a source is never nearer than this to the middle of a cell
export const CELL = 4, NS = LOOP / CELL, W = 2 ** Math.ceil(Math.log2(NS)), X0 = -22, COLS = 8, XW = -X0 * 2 / COLS, ROW0 = COLS * PER / 4, LPR = Math.floor(W / 3), ROWS = 20, FROW = 3, H = ROW0 + ROWS + 8 * FROW;      // ROW0 rows of cells, then the lamps: ROWS for those that always stand, FROW for each of the eight places that come and go
const lum = l => l.r * .3 + l.g * .6 + l.b * .1, wrap = (i, n) => ((i % n) + n) % n;

// What a face of each glowing surface gives off for 1 of its emissive strength, and its hue: averages of the shaders in special.js. code 0 = lit by itself
const WARM = [1, .56, .25], LIT = {
  51: { k: .36, hue: [1, .60, .29], burn: 1 },                    // LANTERN
  45: { k: .9, burn: 0 },                                         // LIGHT
  40: { k: .30, hue: WARM, burn: 1, own: 2.0, pale: 1 },          // SHOJI: vCol is the colour of the wood
  41: { k: .13, hue: WARM, burn: 1, own: 2.0, pale: 1 },          // LATTICE
  42: { k: .26, burn: 1, own: 3 },                                // SHOP
  43: { k: .30, burn: 0 },                                        // SIGN
  50: { k: .20, hue: [1, .74, .46], burn: 1, own: 2.0, pale: 1 }, // OFFICE_WINDOW
};
const FLAME = { 69: LIT[51] };                                    // the lanterns of the boats that somebody built into the world
const lin = new Float32Array(256).map((_, i) => { const c = i / 255; return c * (c * (c * .305306011 + .682171111) + .012522878); });

// glowing faces of one geometry, gathered in cells of about the size of a lantern (windows: of a window). Positions stay in the space of the vertices, `u` = metres per unit: a packed geometry (gfx/geo.js) runs from -1 to 1, and the cells must not grow with it, or all lanterns of a street become one lamp in its middle
export function gather(geo, u, gain) {
  const M = geo.attributes.aMat, P = geo.attributes.position, C = geo.attributes.aCol, I = geo.index; if (!M || !P || !I || !C || !M.array.length || !P.array.length) return null; const ma = M.array, ia = I.array, pa = P.array, ps = P.itemSize, ca = C.array, pn = P.normalized ? 1 / 32767 : 1, map = new Map(); let any = false;
  const has = new Uint8Array(256); for (const k in LIT) has[k] = 1; if (gain) has.fill(1); else has[69] = 1; for (let i = 0; i < ma.length; i += 4) if (has[ma[i]]) { any = true; break; } if (!any) return null; const ph = pn, tiny = 1e-6 / (u * u);
  for (let i = 0; i < ia.length; i += 3) {
    const a = ia[i], id = ma[a * 4]; if (!has[id]) continue; const L = gain || LIT[id] || FLAME[id], code = ma[a * 4 + 1] / 255; let em = code * code * 60; if (id === 40 || id === 41 || id === 50) { if (ma[a * 4 + 2] < 77) continue; em = em > 0 ? em / 3 * L.own : L.own * .6; } else if (id === 42 && !gain) em = em > 0 ? em : L.own; if (em < .15) continue;
    const b = ia[i + 1], c = ia[i + 2], ax = pa[a * ps] * ph, ay = pa[a * ps + 1] * ph, az = pa[a * ps + 2] * ph, bx = pa[b * ps] * ph - ax, by = pa[b * ps + 1] * ph - ay, bz = pa[b * ps + 2] * ph - az, cx = pa[c * ps] * ph - ax, cy = pa[c * ps + 1] * ph - ay, cz = pa[c * ps + 2] * ph - az;
    const nx = (by * cz - bz * cy) / 2, ny = (bz * cx - bx * cz) / 2, nz = (bx * cy - by * cx) / 2, A = Math.hypot(nx, ny, nz); if (!(A > tiny)) continue; const x = ax + (bx + cx) / 3, y = ay + (by + cy) / 3, z = az + (bz + cz) / 3, q = (id === 51 || id === 45 || id === 69 ? 1.1 : 2.4) / u;
    const key = ((Math.round(x / q) + 256) * 512 + Math.round(y / q) + 256) * 4096 + Math.round(z / q) + 2048; let o = map.get(key); if (!o) map.set(key, o = { w: 0, x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, A: 0, nx: 0, ny: 0, nz: 0, B: 0 });
    const hue = L.hue, w = em * L.k * A, r = (L.pale ? 1 : lin[ca[a * 4]]) * (hue ? hue[0] : 1) * w, g = (L.pale ? 1 : lin[ca[a * 4 + 1]]) * (hue ? hue[1] : 1) * w, bl = (L.pale ? 1 : lin[ca[a * 4 + 2]]) * (hue ? hue[2] : 1) * w, l = r * .3 + g * .6 + bl * .1 + 1e-9;
    o.w += l; o.x += x * l; o.y += y * l; o.z += z * l; o.r += r; o.g += g; o.b += bl; o.A += A; o.nx += nx * l / A; o.ny += ny * l / A; o.nz += nz * l / A; o.B += (L.burn ? 1 : 0) * l;
  }
  const out = []; for (const o of map.values()) { const w = o.w; out.push({ x: o.x / w, y: o.y / w, z: o.z / w, r: o.r / 4, g: o.g / 4, b: o.b / 4, A: o.A, nx: o.nx / w, ny: o.ny / w, nz: o.nz / w, B: o.B / w }); } return out.length ? out : null;
}
export function merge(L) {
  L = L.filter(l => lum(l) > .012); L.sort((a, b) => a.S - b.S);
  // the pieces of one lantern that fell into two cells, and strings of small lamps, become one
  for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead) continue; for (let j = i + 1; j < L.length && L[j].S - a.S < 2.2; j++) { const b = L[j]; if (b.dead || a.burn !== b.burn) continue; const d = Math.hypot(a.x - b.x, a.y - b.y, a.S - b.S), wa = lum(a), wb = lum(b), dir = a.nx * b.nx + a.ny * b.ny + a.nz * b.nz; if (d > (Math.max(a.f, b.f) > .7 ? (dir > .7 ? 2.2 : 0) : a.s + b.s < .5 && wa + wb < 2 ? 1.5 : .8)) continue;
      const w = wa + wb, p = wa / w, k = 1 - p; a.x = a.x * p + b.x * k; a.y = a.y * p + b.y * k; a.S = a.S * p + b.S * k; a.r += b.r; a.g += b.g; a.b += b.b; a.nx = a.nx * p + b.nx * k; a.ny = a.ny * p + b.ny * k; a.nz = a.nz * p + b.nz * k; a.f = Math.hypot(a.nx, a.ny, a.nz); a.s = Math.min(1.8, Math.hypot(a.s, b.s) + d * .25); b.dead = true; } }
  L = L.filter(l => !l.dead); for (const l of L) l.R = l.R || Math.min(13, Math.max(2.2, Math.sqrt(lum(l) / .012))); return L.sort((a, b) => lum(b) - lum(a));
}
const gap = (l, cx, cy) => { let s = l.S - cx * CELL; s -= LOOP * Math.round((s - CELL / 2) / LOOP); const x = l.x - (X0 + cy * XW), ds = Math.max(0, -s, s - CELL), dx = Math.max(0, -x, x - XW); return Math.hypot(ds, dx, l.y > 9 ? l.y - 9 : 0); };
export function cells(L, row0, max, a, b, N, old = []) {
  if (L.length > max) L.length = max; const n = b - a, box = Array.from({ length: n * COLS }, () => []), all = [...old, ...L]; for (const l of L) l.own = true; for (const l of old) l.own = false;
  for (const l of all) { const i0 = Math.floor((l.S - l.R) / CELL), i1 = Math.floor((l.S + l.R) / CELL), c = Math.max(0, Math.floor((l.x - l.R - X0) / XW)), d = Math.min(COLS - 1, Math.floor((l.x + l.R - X0) / XW)); for (let i = i0; i <= i1; i++) { const k = wrap(i - a, NS); if (k < n) for (let j = c; j <= d; j++) if (gap(l, a + k, j) < l.R) box[k * COLS + j].push(l); } }
  let crowded = 0, used = 0; for (let i = 0; i < n; i++) for (let j = 0; j < COLS; j++) { const c = box[i * COLS + j]; if (c.length <= N) continue; const e = c.map(l => ({ l, d: gap(l, a + i, j) })).filter(o => o.d < o.l.R).sort((a, b) => lum(b.l) / (b.d * b.d + 1.5) * (1 - (b.d / b.l.R) ** 2) - lum(a.l) / (a.d * a.d + 1.5) * (1 - (a.d / a.l.R) ** 2)); if (e.length > N) crowded++; for (const o of e.slice(N)) if (o.l.own) o.l.R = Math.min(o.l.R, o.d); }
  const kept = L.filter(l => l.R > 1.1), rows = Math.max(1, Math.ceil(kept.length / LPR)), lamps = new Float32Array(W * rows * 4).fill(-1), grid = new Float32Array(n * ROW0 * 4).fill(-1);
  for (const l of L) l.n = undefined; kept.forEach((l, q) => { const p = (Math.floor(q / LPR) * W + (q % LPR) * 3) * 4; lamps[p] = l.x; lamps[p + 1] = l.y; lamps[p + 2] = l.S; lamps[p + 3] = 1 / (l.R * l.R); lamps[p + 4] = l.r; lamps[p + 5] = l.g; lamps[p + 6] = l.b; lamps[p + 7] = l.s; lamps[p + 8] = l.nx; lamps[p + 9] = l.ny; lamps[p + 10] = l.nz; lamps[p + 11] = Math.min(.999, l.f) + (l.burn ? 2 : 0); l.n = q + (row0 - ROW0) * LPR; });
  for (let i = 0; i < n; i++) for (let j = 0; j < COLS; j++) { const c = box[i * COLS + j].map(l => ({ l, d: gap(l, a + i, j) })).filter(o => o.l.n !== undefined && o.d < o.l.R).sort((a, b) => lum(b.l) / (b.d * b.d + 1.5) - lum(a.l) / (a.d * a.d + 1.5)).slice(0, PER); if (c.length) used++; c.forEach((o, k) => { grid[((j * PER / 4 + (k >> 2)) * n + i) * 4 + (k & 3)] = o.l.n; }); }
  return { kept, rows, lamps, grid, crowded, used };
}
// everything that the pixels do not look at one by one: what is left of every lamp outside its reach R (all of it, if it was dropped), added up in the volume. First half of the height: colour and sum, second half: direction (S grows forwards) and the share that follows uLamp
// Up to 11 m lamp by lamp; beyond that the lamps of a few metres count as one, which carries their light across the canal to the boats
export function glow(L, a, b) {
  const N = b - a, n = GX * GY * N, C = new Float32Array(n * 4), V = new Float32Array(n * 4), MID = 11, far = new Map();
  const add = (l, near, r0, r1) => { const f2 = r1 * r1, m = r0 ? 1 / (r0 * r0) : 0, w = lum(l), z0 = Math.floor((l.S - r1) / GS), z1 = Math.ceil((l.S + r1) / GS), x0 = Math.max(0, Math.floor((l.x + 22 - r1) / GS)), x1 = Math.min(GX - 1, Math.ceil((l.x + 22 + r1) / GS)), y1 = Math.min(GY - 1, Math.ceil((l.y + r1) / GS)), y0 = Math.max(0, Math.floor((l.y - r1) / GS));
    for (let k = z0; k <= z1; k++) { const dz = l.S - (k + .5) * GS, kk = wrap(k - a, GZ); if (kk >= N) continue; for (let j = y0; j <= y1; j++) { const dy = l.y - (j * GS + .4), h = dz * dz + dy * dy; if (h > f2) continue; for (let i = x0; i <= x1; i++) {
      const dx = l.x - ((i + .5) * GS - 22), d2 = h + dx * dx; if (d2 > f2) continue; const d = Math.sqrt(d2 + .01), p = near && d2 * near < 1 ? (1 - d2 * near) ** 2 : 0, q0 = m && d2 * m < 1 ? (1 - d2 * m) ** 2 : 0; let e = (1 - p) * (m ? 1 - q0 : 1) * (1 - d2 / f2) ** 2 / (d2 + l.s * l.s * 1.5 + SOFT * SOFT); if (l.f > .01) e *= 1 - l.f + 4 * Math.max(0, -(l.nx * dx + l.ny * dy - l.nz * dz) / d); if (!(e > 0)) continue;
      const q = (((kk * GY) + j) * GX + i) * 4, u = e * w; C[q] += l.r * e; C[q + 1] += l.g * e; C[q + 2] += l.b * e; C[q + 3] += u; V[q] += u * dx / d; V[q + 1] += u * dy / d; V[q + 2] += u * dz / d; if (l.burn) V[q + 3] += u; } } } };
  for (const l of L) { if (l.hall) continue; add(l, l.R > 1.1 ? 1 / (l.R * l.R) : 0, 0, MID);
    const w = lum(l), key = (Math.floor(l.S / 6) * 16 + Math.floor((l.x + 24) / 6)) * 8 + Math.floor(Math.max(0, l.y) / 6) * 2 + (l.burn ? 1 : 0); let o = far.get(key); if (!o) far.set(key, o = { S: 0, x: 0, y: 0, r: 0, g: 0, b: 0, w: 0, s: .5, nx: 0, ny: 0, nz: 0, f: 0, burn: l.burn }); o.w += w; o.S += l.S * w; o.x += l.x * w; o.y += l.y * w; o.r += l.r; o.g += l.g; o.b += l.b; o.nx += l.nx * w; o.ny += l.ny * w; o.nz += l.nz * w; }
  for (const o of far.values()) { if (o.w < .05) continue; for (const k of ['S', 'x', 'y', 'nx', 'ny', 'nz']) o[k] /= o.w; o.f = Math.min(1, Math.hypot(o.nx, o.ny, o.nz)); add(o, 0, MID, 28); }
  const H = THREE.DataUtils.toHalfFloat, row = GX * GY * 4, T = new Uint16Array(row * 2 * N); for (let k = 0; k < N; k++) for (let i = 0; i < row; i++) { const c = C[k * row + i], v = V[k * row + i]; if (c) T[k * row * 2 + i] = H(c); if (v) T[k * row * 2 + row + i] = H(v); } return T;
}
// ... turned into lamps of the ring: m = place of the mesh in its chunk, s0 = where the chunk begins
const v = new THREE.Vector3(), nrm = new THREE.Vector3();
export function put(list, m, s0, hall, out) {
  const sc = Math.cbrt(Math.abs(m.determinant())) || 1, s2 = sc * sc;
  for (const l of list) { v.set(l.x, l.y, l.z).applyMatrix4(m); nrm.set(l.nx, l.ny, l.nz); const f = Math.min(1, nrm.length()); nrm.transformDirection(m); const g = hall ? .5 : 1; if (Math.abs(v.x) > 26 || v.y > 22 || v.y < -.5) continue;
    out.push({ x: v.x, y: v.y, S: wrap(s0 - v.z, LOOP), r: l.r * s2 * g, g: l.g * s2 * g, b: l.b * s2 * g, s: Math.min(1.6, Math.sqrt(l.A * s2 / 12.6)), R: 0, burn: l.B > .5 ? 1 : 0, nx: nrm.x * f, ny: nrm.y * f, nz: nrm.z * f, f, hall }); }
}
