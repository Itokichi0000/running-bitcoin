// ---------------------------------------------------------------------------
// The ground of the gorge (S 1060..1560): one cross-section swept along the canal, river bed in the middle, cliffs with ledges on both sides, forested hills behind them; free standing crags; the river.
//   makeLand()  ->  { at(side, S, j), ledges.. }  only numbers, no meshes
// From the running camera one sees what lies ABOVE the line  y = 6.25 - .59 |x|  (the railing hides the rest): the river shows itself only where it swings out to |x| > 75, the foot of a cliff at
// |x| = 45 is seen down to y -20. The sun stands at az 24, el 9 on the right: what is on the right must stay below y = 6 + .32 |x|, or the aqueduct lies in the shade. Both rules shaped the tables below.
// ---------------------------------------------------------------------------
import { GeoBuilder } from '../gfx/geo.js';
import { makeRng, smooth, lerp, clamp } from '../util.js';
import { noise2, hash } from './wa.js';

export const S0 = 1060, S1 = 1560, RIVER_Y = -38;
const curve = pts => S => { if (S <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (S <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return lerp(p, q, smooth(a, b, S)); } return pts[pts.length - 1][1]; };
// side: 0 left, 1 right.  RX: distance of the rim from the axis   RY: its height
const RX = [curve([[1060, 14], [1068, 20], [1094, 50], [1118, 57], [1142, 47], [1178, 37], [1205, 74], [1240, 104], [1290, 110], [1332, 104], [1353, 72], [1374, 46], [1400, 40], [1428, 45], [1452, 35], [1472, 21], [1486, 15], [1499, 15.5], [1501, 47], [1560, 60]]),
  curve([[1060, 14], [1066, 24], [1092, 76], [1120, 108], [1152, 108], [1176, 78], [1192, 52], [1215, 44], [1250, 34], [1284, 32], [1312, 46], [1348, 66], [1368, 50], [1390, 46], [1425, 54], [1452, 42], [1470, 24], [1484, 16], [1499, 16], [1501, 47], [1560, 60]])];
const RY = [curve([[1060, 15], [1076, 17], [1100, 27], [1150, 36], [1185, 28], [1240, 50], [1300, 48], [1340, 44], [1376, 30], [1405, 21], [1440, 18], [1470, 16], [1499, 12], [1501, 3], [1560, 2]]),
  curve([[1060, 9], [1092, 10], [1120, 17], [1150, 19], [1182, 12], [1215, 13], [1250, 6.5], [1284, 5.5], [1312, 11], [1350, 18], [1390, 12], [1425, 15], [1446, 12], [1476, 9], [1499, 7.5], [1501, 2], [1560, 2]])];
export const riverX = curve([[1060, 8], [1086, 34], [1112, 72], [1140, 90], [1164, 80], [1190, 22], [1212, -36], [1246, -84], [1300, -88], [1330, -70], [1362, -14], [1398, 24], [1440, 12], [1500, 0], [1560, 0]]);
const riverW = S => 11 + 3.5 * noise2(S * .03, 3, 7);
// side valleys with a stream: [side, S, half width, how far the rim steps back, how deep it is cut]
export const RAVINES = [[0, 1116, 6, 9, 9], [0, 1351, 6, 14, 10], [1, 1339, 8, 18, 9], [1, 1142, 8, 14, 9], [0, 1428, 6, 10, 6], [0, 1262, 9, 16, 12], [1, 1216, 7, 13, 5]];
const cut = (side, S) => { let x = 0, y = 0; for (const [s, c, w, dx, dy] of RAVINES) if (s === side) { const k = Math.exp(-(((S - c) / w) ** 2)); x += dx * k; y += dy * k; } return [x, y]; };
const fbm = (x, y, s) => noise2(x, y, s) * .53 + noise2(x * 2.1 + 5, y * 2.1, s + 1) * .27 + noise2(x * 4.3, y * 4.3 + 9, s + 2) * .20;
export const rim = (side, S) => { const [cx, cy] = cut(side, S), q = smooth(1499.5, 1501, S), n = (fbm(S * .045, side * 9, 11) - .5) * 9 * smooth(1062, 1100, S) * (1 - .75 * smooth(1440, 1478, S)); return { x: RX[side](S) + cx + n * (1 - q), y: RY[side](S) - cy + (fbm(S * .06, side * 5 + 3, 12) - .5) * 7 * smooth(1062, 1090, S) * (1 - .2 * smooth(1450, 1490, S)) }; };
// ledges of a side: height at which the wall steps forward, width of the step
const LEDGE = [[36, 1.3], [24, 1.5], [12, 1.5], [0, 1.6], [-12, 1.8], [-25, 1.6]];
export function wall(side, S, y, R) {      // distance of the wall from the axis at height y
  let x = R.x - (R.y - y) * .10; for (let i = 0; i < LEDGE.length; i++) { const yi = LEDGE[i][0] + 9 * (noise2(S * .021 + i * 3.7, side * 7 + i, 21) - .5) + 1.6 * Math.sin(S * .05 + i); if (yi > R.y - 2.5) continue; const w = LEDGE[i][1] * (.6 + 8.5 * Math.max(0, noise2(S * .036 + i * 9, side * 3 + i, 22) - .30)); x -= w * (1 - smooth(yi - 2.2, yi + .9, y)); }
  const near = clamp((R.x - 9) / 14, .42, 1); x += ((fbm(S * .040, y * .013 + side * 4, 23) - .5) * 17 + (fbm(S * .16, y * .055 + side * 4, 24) - .5) * 5.2) * near; x += (noise2(S * .55, y * .34, 25 + side) - .5) * 1.5 * Math.min(1, near * 1.6) + (noise2(y * .42 + S * .009, 3, 26) - .5) * 2.6 * Math.min(1, near * 1.6);
  const bd = y / 6.1 + 1.3 * noise2(S * .018, side, 27), bi = Math.floor(bd), bw = 6.5 + 4 * hash(bi, side, 28), sd = S / bw + 7.7 * hash(bi, side, 29), si = Math.floor(sd), e = sd - si, k0 = hash(si, bi, 30 + side), k1 = hash(si + (e > .5 ? 1 : -1), bi, 30 + side); x += (lerp(k0, k1, .5 * smooth(.32, .5, Math.abs(e - .5))) - .5) * 4.6 * Math.min(1, near * 1.3) + (smooth(.75, 1, bd - bi) - .5) * 1.5 * near;
  return Math.max(x, S > 1470 ? 9.5 + .9 * noise2(S * .3, y * .3, 9) : 10.5 + (S > 1070 ? 0 : 2)); }

const NC = 42, HILL = [2.5, 6, 11, 18, 28, 42, 62, 92, 140, 215, 330, 520, 800], NF = 4;
// one column of points for a side: river middle -> bank -> foot -> cliff -> rim -> hills. [x (distance), y, kind]    kind 0 bed, 1 floor, 2 wall, 3 rim and hill
export function section(side, S) {
  const d = side ? 1 : -1, R = rim(side, S), xr = riverX(S) * d, w = riverW(S), P = []; if (S > 1500.5) { for (let j = 0; j < 3 + NF + NC; j++) P.push([47, -3, 1]); }
  else { P.push([xr, RIVER_Y - 3, 0], [xr + w * .7, RIVER_Y - 1.6, 0], [xr + w, RIVER_Y + .3, 0]); const foot = -34 + 3 * noise2(S * .07, side, 31), xf = Math.max(wall(side, S, foot, R), xr + w + 1); for (let j = 1; j <= NF; j++) { const t = j / (NF + 1); P.push([lerp(xr + w, xf, t), lerp(RIVER_Y + .3, foot, t * t) + (noise2(S * .2, j * 3.1 + side * 9, 32) - .4) * 2.6, 1]); }
    for (let j = 0; j < NC; j++) { const y = lerp(foot, R.y, j / (NC - 1)); P.push([Math.max(wall(side, S, y, R), xr + w * .9), y + (noise2(S * .31, j * .7, 33) - .5) * .8, 2]); } }
  for (const h of HILL) { const X = R.x + h * (1 + .35 * (noise2(S * .02, h, 34) - .5)), k = smooth(2, 60, h), far = smooth(40, 330, h); let y = R.y + k * (4 + 20 * fbm(S * .017 + h * .01, h * .012 + side * 8, 35)) + far * (18 + 60 * noise2(S * .0075, h * .004 + side * 5, 36)) * (side ? .62 : 1) + (noise2(S * .11, h * .09, 37) - .5) * 3.2 * Math.min(1, h / 8);
    const calm = smooth(1440, 1500, S); y = lerp(y, 2 + far * 34 * noise2(S * .012, h * .01 + side, 38) + k * 5, calm); if (side) y = Math.min(y, 5 + X * (.12 + .19 * noise2(S * .023 + 4, X * .006, 39))); else y = Math.min(y, 12 + X * (.35 + .5 * noise2(S * .019, X * .006, 40))); P.push([X, y, 3]); }
  return P;
}
export const COLS = 3 + NF + NC + HILL.length;

// --- meshes ------------------------------------------------------------------------------------------------------
// aMat of the rock material: y = how much litter and soil lies on it, z = how wet, w = forest seen from afar (0..255). vCol: tint, ao
function put(g, tint, ao, soil, wet, wood) { g.surf(0).ao(ao); g._rgb = tint; g._em = clamp(soil, 0, 1) * 255 | 0; g._ro = clamp(wet, 0, 1) * 255 | 0; g._seed = clamp(wood, 0, 1) * 255 | 0; }
// a grid of rows [[x, y, z, u, v, soil, wet, wood, ao]] -> smooth mesh. flip: the other way round
export function grid(g, rows, flip = false, closed = false) {
  const n = rows.length, m = rows[0].length, N = new Float32Array(n * m * 3), at = (i, j) => (i * m + j) * 3;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1], x1 = c[0] - a[0], y1 = c[1] - a[1], z1 = c[2] - a[2], x2 = d[0] - b[0], y2 = d[1] - b[1], z2 = d[2] - b[2]; let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, k = (flip ? -1 : 1) / Math.sqrt(l); nx *= k; ny *= k; nz *= k; for (const o of [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]) { N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; } }
  if (closed) for (let i = 0; i < n; i++) { const a = at(i, 0), b = at(i, m - 1); for (let k = 0; k < 3; k++) N[a + k] = N[b + k] = N[a + k] + N[b + k]; }
  const base = g.verts; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = rows[i][j], o = at(i, j), h = hash(i >> 1, j >> 1, 5), l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1, t = .90 + .14 * h; put(g, [246 * t, 240 * t, 232 * t], p[8], p[5], p[6], p[7]); g.v(p[0], p[1], p[2], N[o] / l, N[o + 1] / l, N[o + 2] / l, p[3], p[4]); }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = base + i * m + j, b = a + m; if (flip) g.tri(a, b + 1, b).tri(a, a + 1, b + 1); else g.tri(a, b, b + 1).tri(a, b + 1, a + 1); } return g;
}
// the swept ground from a to b, every `ds` metres. Returns rows for the scatter as well
export function ground(a, b, ds, thin = 1) {
  const out = [], n = Math.max(1, Math.round((b - a) / ds)); for (const side of [0, 1]) { const d = side ? 1 : -1, rows = [];
    for (let i = 0; i <= n; i++) { const S = a + (b - a) * i / n, P = section(side, S), row = []; let v = 0, px = 0, py = 0; const nearFall = RAVINES.reduce((m, r) => r[0] === side ? Math.max(m, Math.exp(-(((S - r[1]) / 7) ** 2))) : m, 0);
      for (let j = 0; j < P.length; j++) { const [X, y, k] = P[j]; if (j) v += Math.hypot(X - px, y - py); px = X; py = y; const wob = k === 2 ? (noise2(S * .3, j * .4, 41) - .5) * 1.5 : 0; if (thin > 1 && j % thin && j !== P.length - 1 && k !== 3) continue;
        const deep = smooth(-44, -4, y), soil = k === 3 ? .9 : k === 2 ? .35 : k === 1 ? .45 : 0, wood = k === 3 ? smooth(24, 70, X - P[3 + NF + NC - 1][0]) : 0; row.push([d * X, y, -(S - a) - (S > 1066 && S < 1494 ? wob : 0), S + side * 37, y - X * .3, soil, Math.max(k < 2 ? .7 : 0, nearFall * (k === 2 ? 1 : .4)), wood, .42 + .58 * deep]); }
      rows.push(row); } out.push(rows); }
  return out;
}
// a free standing crag: a stack of beds, each a prism of nine rough faces whose distance changes from bed to bed: ledges, overhangs and edges like broken rock. r(foot) .. r(top), lean [x, z] at the top.
// clear: nothing comes nearer to the axis than this between the trough and 11 m above it
export function crag({ x, S, top, y0 = -42, r0 = 12, r1 = 6, lean = [0, 0], seed = 1, clear = 0, rough = 1, bed = 5.2 }, a, lod = false) {
  const K = 9, m = lod ? 18 : 40, rows = [], TAU = 6.2831853, A = Array.from({ length: K }, (_, k) => (k + .5 * (hash(k, seed, 70) - .5)) / K * TAU), H = top - y0;
  const crown = w => top - 6.5 * rough * Math.max(0, noise2(Math.cos(w) * 1.4 + seed * 5, Math.sin(w) * 1.4, 60) - .30) - 2.2 * rough * hash(Math.floor((w / TAU + .03) * K), seed, 61);
  const beds = []; for (let y = 0, i = 0; y < H; i++) { const h = bed * (.55 + 1.1 * hash(i, seed, 71)); beds.push([y, Math.min(H, y + h)]); y += h; }
  const face = (i, k, t) => lerp(r1, r0, Math.pow(t, .85)) * (.80 + .16 * noise2(A[k] * 1.1 + seed, 7, 73) + (.34 * hash(i, k + seed * 11, 72) - .10) * (.55 + .45 * rough));
  const ring = (i, w, d) => { let r = 1e9; for (let k = 0; k < K; k++) { let da = Math.abs(w - A[k]) % TAU; if (da > Math.PI) da = TAU - da; if (da < 1.25) r = Math.min(r, (face(i, k, d / H) + .07 * (d - beds[i][0])) / Math.cos(da)); } return r; };
  const row = (i, d, q, cap) => { const R = []; for (let j = 0; j <= m; j++) { const w = j % m / m * TAU, c = Math.cos(w), s = Math.sin(w), Y = crown(w), wav = i ? 2.6 * (noise2(c * 1.6 + i * 3.1, s * 1.6 + seed, 74) - .5) * smooth(0, 8, d) * (1 - smooth(H - 6, H, d)) : 0, y = cap ? lerp(top - 3 * rough + .8, Y, q * q) + (noise2(c * q * 3, s * q * 3 + seed, 62) - .5) * 1.6 : Y - d * (Y - y0) / H + wav;
    let r = (ring(i, w, d) + (noise2(w * 7 + seed, y * .5, 55) - .5) * .9 + (noise2(c * 1.3 + seed, s * 1.3 + y * .03, 53) - .5) * 2.4 * rough) * q; const t = 1 - d / H; let X = x + c * r + lean[0] * t * t, Z = -(S - a) + s * r * 1.12 + lean[1] * t * t;
    const lim = !clear || y < -4 ? 0 : y < 11 ? clear : Math.max(5.8, clear - (y - 11) * .5); if (lim && X * Math.sign(x) < lim) X = Math.sign(x) * (lim + .8 * noise2(s * 6 + y * .2, y * .5, 56)); R.push([X, y, Z, w * (r0 + r1) * .5 + seed * 11, y, cap ? .95 : .36, 0, 0, (.42 + .58 * smooth(-40, -6, y)) * (cap ? 1 : d - beds[i][0] < .5 && i ? .72 : 1)]); } rows.push(R); };
  for (const q of [0, .42, .76]) row(0, 0, q, true); beds.forEach(([p, q], i) => { const h = q - p; if (lod) { row(i, p + .15, 1); row(i, q - .05, 1); } else { row(i, p + (i ? .30 : .02), 1); row(i, p + .30 + h * .30, 1); row(i, p + .1 + h * .66, 1); row(i, q - .02, 1); } }); return rows.reverse();
}
// places on the ground for trees: random points on the triangles that lie flat enough. want: how many tries per 100 m2
export function scatter(rows, { seed = 1, per = 2, flat = .55, x0 = 0, x1 = 1e9, y0 = -60, y1 = 200, from = 0 }) {
  const r = makeRng(seed), out = []; for (let i = 0; i < rows.length - 1; i++) for (let j = from; j < rows[0].length - 1; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1], x = (a[0] + c[0]) / 2, y = (a[1] + c[1]) / 2; if (Math.abs(x) < x0 || Math.abs(x) > x1 || y < y0 || y > y1) continue;
    const x1_ = c[0] - a[0], y1_ = c[1] - a[1], z1_ = c[2] - a[2], x2 = d[0] - b[0], y2 = d[1] - b[1], z2 = d[2] - b[2], nx = y1_ * z2 - z1_ * y2, ny = z1_ * x2 - x1_ * z2, nz = x1_ * y2 - y1_ * x2, l = Math.hypot(nx, ny, nz) || 1; if (Math.abs(ny) / l < flat) continue; let e = l * .5 * per / 100; const wood = Math.abs(x);
    while (e > 0) { if (r() < e) { const u = r(), v = r(), P = k => lerp(lerp(a[k], b[k], u), lerp(d[k], c[k], u), v); out.push([P(0), P(1), P(2), Math.abs(ny) / l, wood]); } e -= 1; } }
  return out;
}
// the river: a ribbon with uv (across, along) in metres
export function river(a, b) {
  const g = new GeoBuilder(), n = Math.max(1, Math.round((b - a) / 3.5)); g.set(0, '#fff'); let L = a, prev = null; for (let i = 0; i <= n; i++) { const S = a + (b - a) * i / n, x = riverX(S), w = riverW(S) + 1.5, row = []; const dx = riverX(S + 1) - riverX(S - 1), len = Math.hypot(dx, 2) / 2; if (i) L += len * (b - a) / n; for (let j = 0; j <= 4; j++) { const t = j / 4 * 2 - 1; row.push(g.v(x + t * w, RIVER_Y, -(S - a), 0, 1, 0, t * w / len, S * 1.6)); } if (prev) for (let j = 0; j < 4; j++) g.tri(prev[j], prev[j + 1], row[j + 1]).tri(prev[j], row[j + 1], row[j]); prev = row; } return g;
}

// height of the ground at a place, between the columns of the section
export function groundY(side, S, X) { const P = section(side, S); for (let j = P.length - 1; j > 0; j--) if (P[j - 1][0] <= X && P[j][0] >= X) { const t = (X - P[j - 1][0]) / Math.max(P[j][0] - P[j - 1][0], 1e-3); return lerp(P[j - 1][1], P[j][1], t); } return P[P.length - 1][1]; }
// stages of a waterfall down the wall at S: it falls free until a ledge catches it. [[x, y0, y1], ..] from the top
export function cascade(side, S, out = .9, bottom = RIVER_Y + .5) { const R = rim(side, S), W = y => wall(side, S, y, R), T = []; let y0 = R.y - .3, x0 = W(y0) - .5; for (let guard = 0; guard < 6 && y0 > bottom + 3; guard++) { let y = y0; while (y > bottom) { y -= .4; if (W(y) < x0 - out * Math.sqrt((y0 - y) / 10) - .1 && y0 - y > 1.5) break; } T.push([x0, y0, Math.max(y, bottom)]); y0 = Math.max(y, bottom); let q = y0; while (q > y0 - 7 && W(q - .6) < W(q) - .35) q -= .6; x0 = W(q) - .5; y0 = q + .5; } return T; }
