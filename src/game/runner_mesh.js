// Mesh toolbox of the hero (no three.js in here: it also runs in a worker): sparse surface nets over a signed distance function, cloth folds, vertex accumulator, lofts.

export const smin = (a, b, k) => { const h = k - Math.abs(a - b); return h <= 0 ? (a < b ? a : b) : (a < b ? a : b) - h * h * .25 / k; };
export const smax = (a, b, k) => { const h = k - Math.abs(a - b); return h <= 0 ? (a > b ? a : b) : (a > b ? a : b) + h * h * .25 / k; };
export const st = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
export const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x = (x - cx) / rx; y = (y - cy) / ry; z = (z - cz) / rz; const k0 = Math.sqrt(x * x + y * y + z * z), a = x / rx, b = y / ry, c = z / rz; return k0 * (k0 - 1) / (Math.sqrt(a * a + b * b + c * c) + 1e-9); };
const ih = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const L = (a, b, t) => a + (b - a) * t; return L(L(L(ih(i, j, k), ih(i + 1, j, k), u), L(ih(i, j + 1, k), ih(i + 1, j + 1, k), u), v), L(L(ih(i, j, k + 1), ih(i + 1, j, k + 1), u), L(ih(i, j + 1, k + 1), ih(i + 1, j + 1, k + 1), u), v), w) * 2 - 1; }

// piecewise curve through [t, v...] rows, monotone cubic (no overshoot), returns function(t) -> component c
export function curve(rows, c = 1) {
  const n = rows.length, x = rows.map(r => r[0]), y = rows.map(r => r[c]), d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i])); m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return t => { if (t <= x[0]) return y[0]; if (t >= x[n - 1]) return y[n - 1]; let i = 0; while (t > x[i + 1]) i++; const h = x[i + 1] - x[i], s = (t - x[i]) / h, s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * y[i] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * y[i + 1] + (s3 - s2) * h * m[i + 1]; };
}
// chain of round cones, nodes [x,y,z,r]
export function chain(nodes) {
  const n = nodes.length - 1, D = new Float64Array(n * 9); nodes.slice(0, n).forEach((a, i) => { const b = nodes[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; D.set([a[0], a[1], a[2], a[3], dx, dy, dz, b[3] - a[3], 1 / (dx * dx + dy * dy + dz * dz + 1e-12)], i * 9); });
  const f = (x, y, z) => { let m = 1e9; for (let i = 0; i < n * 9; i += 9) { const px = x - D[i], py = y - D[i + 1], pz = z - D[i + 2]; let t = (px * D[i + 4] + py * D[i + 5] + pz * D[i + 6]) * D[i + 8]; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - D[i + 4] * t, ey = py - D[i + 5] * t, ez = pz - D[i + 6] * t, d = Math.sqrt(ex * ex + ey * ey + ez * ez) - D[i + 3] - D[i + 7] * t; if (d < m) m = d; } return m; };
  // closest parameter (0..n) on the axis
  f.param = (x, y, z) => { let m = 1e9, r = 0; for (let k = 0; k < n; k++) { const i = k * 9, px = x - D[i], py = y - D[i + 1], pz = z - D[i + 2]; let t = (px * D[i + 4] + py * D[i + 5] + pz * D[i + 6]) * D[i + 8]; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - D[i + 4] * t, ey = py - D[i + 5] * t, ez = pz - D[i + 6] * t, d = ex * ex + ey * ey + ez * ez; if (d < m) { m = d; r = k + t; } } return r; };
  f.nodes = nodes; return f;
}
// limb axis A -> J -> C with a rounded bend; t = arc fraction. returns { at(t) -> [x,y,z], len, tj }
export function bentAxis(A, J, C, round = .07) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = v => Math.hypot(...v), l1 = len(sub(J, A)), l2 = len(sub(C, J)), L = l1 + l2, u = sub(J, A).map(v => v / l1), w = sub(C, J).map(v => v / l2);
  const on = s => s < l1 ? A.map((v, i) => v + u[i] * s) : J.map((v, i) => v + w[i] * (s - l1));
  return { len: L, tj: l1 / L, u, w, at: t => { const s = t * L, d = s - l1; if (Math.abs(d) >= round) return on(s); const q = (d + round) / (2 * round), a = on(l1 - round), b = on(l1 + round); return a.map((v, i) => v * (1 - q) * (1 - q) + 2 * q * (1 - q) * J[i] + b[i] * q * q); } };
}

// ------------------------------------------------------------------------------------------------
// Naive surface nets on a sparse grid. mirror: model is symmetric in x, only x >= 0 is evaluated, the other half is copied.
export function surfaceNets(sdf, lo, hi, h, mirror = false, slack = 1.25) {
  const x0 = mirror ? -h / 2 : lo[0], y0 = lo[1], z0 = lo[2], B = 4, up = v => Math.ceil(v / B) * B + 1, nx = up((hi[0] - x0) / h), ny = up((hi[1] - y0) / h), nz = up((hi[2] - z0) / h), nxy = nx * ny;
  const F = new Float32Array(nxy * nz), R = .5 * B * h * 1.7321 * slack, act = [];
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = sdf(x0 + (i + 1.5) * h, y0 + (j + 1.5) * h, z0 + (k + 1.5) * h), sk = Math.abs(d) > R + .0, i1 = Math.min(i + B, nx), j1 = Math.min(j + B, ny), k1 = Math.min(k + B, nz);
    if (!sk) act.push(i, j, k);
    for (let c = k; c < k1; c++) for (let b = j; b < j1; b++) for (let a = i, o = i + nx * b + nxy * c; a < i1; a++, o++) F[o] = sk ? d : sdf(x0 + a * h, y0 + b * h, z0 + c * h);
  }
  const V = [], I = [], id = new Int32Array(nxy * nz).fill(-1), P = [];
  const off = [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1], E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  // cells: active blocks plus one layer before them
  const vert = (i, j, k) => { const o = i + nx * j + nxy * k; if (id[o] !== -1) return; let mask = 0; for (let q = 0; q < 8; q++) if (F[o + off[q]] < 0) mask |= 1 << q; if (mask === 0 || mask === 255) { id[o] = -2; return; }
    let x = 0, y = 0, z = 0, n = 0; for (let e = 0; e < 24; e += 2) { const a = E[e], b = E[e + 1]; if (((mask >> a) & 1) === ((mask >> b) & 1)) continue; const fa = F[o + off[a]], fb = F[o + off[b]], t = fa / (fa - fb); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    id[o] = V.length / 3; V.push(mirror && i === 0 ? 0 : x0 + (i + x / n) * h, y0 + (j + y / n) * h, z0 + (k + z / n) * h); P.push(i, j, k); };
  for (let a = 0; a < act.length; a += 3) { const i1 = Math.min(act[a] + B, nx - 1), j1 = Math.min(act[a + 1] + B, ny - 1), k1 = Math.min(act[a + 2] + B, nz - 1); for (let k = Math.max(act[a + 2] - 1, 0); k < k1; k++) for (let j = Math.max(act[a + 1] - 1, 0); j < j1; j++) for (let i = Math.max(act[a] - 1, 0); i < i1; i++) vert(i, j, k); }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let v = 0; v < P.length; v += 3) { const i = P[v], j = P[v + 1], k = P[v + 2], o = i + nx * j + nxy * k, s = F[o] < 0;
    if (j > 0 && k > 0 && !(mirror && i === 0) && s !== (F[o + 1] < 0)) quad(id[o], id[o - nx], id[o - nx - nxy], id[o - nxy], !s);
    if (i > 0 && k > 0 && s !== (F[o + nx] < 0)) quad(id[o], id[o - nxy], id[o - nxy - 1], id[o - 1], !s);
    if (i > 0 && j > 0 && s !== (F[o + nxy] < 0)) quad(id[o], id[o - 1], id[o - 1 - nx], id[o - nx], !s); }
  const m = { P: Float32Array.from(V), I };
  project(m, sdf, h, mirror); project(m, sdf, h * .5, mirror);
  if (mirror) { const n = V.length / 3, map = new Int32Array(n), P2 = [], N2 = []; let c = n; for (let i = 0; i < n; i++) { if (m.P[i * 3] <= 1e-6) { m.P[i * 3] = 0; m.N[i * 3] = 0; map[i] = i; } else { map[i] = c++; P2.push(-m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]); N2.push(-m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]); } }
    const cat = (a, b) => { const r = new Float32Array(a.length + b.length); r.set(a); r.set(b, a.length); return r; }; m.P = cat(m.P, P2); m.N = cat(m.N, N2); const L = I.length; for (let i = 0; i < L; i += 3) I.push(map[I[i]], map[I[i + 2]], map[I[i + 1]]); }
  return m;
}
// one Newton step to the surface; stores SDF normals. In a mirrored shape the points of the middle stay in the middle (x 0): the two halves meet there, a point that leaves it opens a gap
function project(m, sdf, clampD, mirror) { const { P } = m, n = P.length, e = .002, N = m.N = new Float32Array(n); for (let i = 0; i < n; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], d = sdf(x, y, z); let a = mirror && x === 0 ? 0 : sdf(x + e, y, z) - d, b = sdf(x, y + e, z) - d, c = sdf(x, y, z + e) - d; const l = 1 / (Math.sqrt(a * a + b * b + c * c) + 1e-9); a *= l; b *= l; c *= l; const s = Math.max(-clampD, Math.min(clampD, d)); P[i] = x - a * s; P[i + 1] = y - b * s; P[i + 2] = z - c * s; N[i] = a; N[i + 1] = b; N[i + 2] = c; } }
export function meshNormals(m) { const { P, I } = m, N = new Float32Array(P.length); for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; }
  for (let i = 0; i < N.length; i += 3) { const l = 1 / (Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) + 1e-20); N[i] *= l; N[i + 1] *= l; N[i + 2] *= l; } m.N = N; return m; }
// Move vertices along their normals; fn(x,y,z,nx,ny,nz,i) -> metres. Keeps the displacement in m.H.
export function displace(m, fn) { const { P, N } = m, n = P.length / 3, H = m.H = new Float32Array(n); for (let i = 0; i < n; i++) { const j = i * 3, d = H[i] = fn(P[j], P[j + 1], P[j + 2], N[j], N[j + 1], N[j + 2], i); P[j] += N[j] * d; P[j + 1] += N[j + 1] * d; P[j + 2] += N[j + 2] * d; } return meshNormals(m); }
// drop triangles for which keep(i) is false for all three corners
export function trim(m, keep) { const K = new Uint8Array(m.P.length / 3); for (let i = 0; i < K.length; i++) K[i] = keep(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]) ? 1 : 0; const I = []; for (let t = 0; t < m.I.length; t += 3) if (K[m.I[t]] || K[m.I[t + 1]] || K[m.I[t + 2]]) I.push(m.I[t], m.I[t + 1], m.I[t + 2]); m.I = I; return m; }

// Cloth folds: list of strokes laid on the surface. Each is a curve p0-p1-p2 with height amp (m, negative = groove) and half width sig.
export class Folds {
  constructor() { this.s = []; }
  add(p0, p1, p2, amp, sig, val = .5) { const N = 6, pts = []; for (let i = 0; i <= N; i++) { const t = i / N, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; pts.push(p0[0] * a + p1[0] * b + p2[0] * c, p0[1] * a + p1[1] * b + p2[1] * c, p0[2] * a + p1[2] * b + p2[2] * c); }
    let mx = 0; const c = [pts[9], pts[10], pts[11]]; for (let i = 0; i <= N; i++) mx = Math.max(mx, Math.hypot(pts[i * 3] - c[0], pts[i * 3 + 1] - c[1], pts[i * 3 + 2] - c[2])); this.s.push({ pts: Float64Array.from(pts), c, r2: (mx + sig * 3.2) ** 2, amp, sig, val }); return this; }
  at(x, y, z) { let h = 0; for (let q = 0; q < this.s.length; q++) { const f = this.s[q], cx = x - f.c[0], cy = y - f.c[1], cz = z - f.c[2]; if (cx * cx + cy * cy + cz * cz > f.r2) continue; const p = f.pts; let best = 1e9, bt = 0;
      for (let i = 0; i < 18; i += 3) { const dx = p[i + 3] - p[i], dy = p[i + 4] - p[i + 1], dz = p[i + 5] - p[i + 2], ax = x - p[i], ay = y - p[i + 1], az = z - p[i + 2]; let t = (ax * dx + ay * dy + az * dz) / (dx * dx + dy * dy + dz * dz + 1e-12); t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = ax - dx * t, ey = ay - dy * t, ez = az - dz * t, d = ex * ex + ey * ey + ez * ez; if (d < best) { best = d; bt = (i / 3 + t) / 6; } }
      const s = f.sig, u = Math.sqrt(best) / s; if (u > 3.2) continue; const e = 2 * bt - 1, tp = 1 - e * e * e * e, w = u - 1.9; h += f.amp * tp * (Math.exp(-u * u) - f.val * Math.exp(-w * w * 1.4)); } return h; }
}

// ------------------------------------------------------------------------------------------------
// Vertex accumulator
const s16 = v => Math.round(Math.max(-1, Math.min(1, v)) * 32767), heavy = (a, b) => b[1] - a[1];
export class Acc {
  constructor() { this.p = []; this.i = []; this.W = []; this.nv = 0; this.room(24576); this.g = 0; this.kind = 128; this.P = []; }      // g: body group of the vertices that follow (which limbs may shade them, see runner_mat.js); kind: their aMat.z (128 = none; REG.PAINT and loose cloth read it); P: where the parts begin
  // everything that follows belongs to the part `name` (runner_compose.js puts him together from them). A name may come more than once
  part(name) { this.P.push([name, this.i.length / 3]); return this; }
  // the triangles made since index i0 are dealt out to several parts: pick(a, b, c) (three vertex numbers) -> which of the names. No vertex moves
  deal(i0, names, pick) { const L = names.map(() => []), I = this.i; for (let t = i0; t < I.length; t += 3) L[pick(I[t], I[t + 1], I[t + 2])].push(I[t], I[t + 1], I[t + 2]); I.length = i0; names.forEach((n, k) => { this.part(n); for (const v of L[k]) I.push(v); }); }
  get count() { return this.nv; }
  // typed arrays that double when they are full: lists of numbers grown one by one cost a third of the whole time in garbage (cold, in a worker)
  room(n) { const k = (o, T, s) => { const a = new T(n * s); if (o) a.set(o); return a; }; this.cap = n; this.n = k(this.n, Int16Array, 3); this.l = k(this.l, Float32Array, 4); this.uv = k(this.uv, Float32Array, 2); this.c = k(this.c, Uint8Array, 4); this.m = k(this.m, Uint8Array, 4); this.si = k(this.si, Uint8Array, 4); this.sw = k(this.sw, Uint8Array, 4); }
  w(b, v) { if (v > 1e-3) { const W = this.W; for (let i = 0; i < W.length; i++) if (W[i][0] === b) { W[i][1] += v; return; } W.push([b, v]); } }
  // region id, sRGB tint 0..255, ao 0..1, limb vec4, weights previously given through w()
  v(x, y, z, nx, ny, nz, reg, r, g, b, ao, lx, ly, lz, lw, u = 0, v = 0, seed = 0) {
    if (this.nv === this.cap) this.room(this.cap * 2); const i = this.nv++, j = i * 3, q = i * 4, { n, l: L, c, m } = this; this.p.push(x, y, z); n[j] = s16(nx); n[j + 1] = s16(ny); n[j + 2] = s16(nz); L[q] = lx; L[q + 1] = ly; L[q + 2] = lz; L[q + 3] = lw; this.uv[i * 2] = u; this.uv[i * 2 + 1] = v;
    c[q] = r; c[q + 1] = g; c[q + 2] = b; c[q + 3] = Math.max(0, Math.min(255, ao * 255)); m[q] = reg; m[q + 1] = this.g; m[q + 2] = this.kind; m[q + 3] = seed;
    // the four strongest bones; what rounding leaves over goes to the first one
    const W = this.W, { si, sw } = this; if (W.length > 1) W.sort(heavy); const k = Math.min(W.length, 4); let s = 0, t = 0; for (let e = 0; e < k; e++) s += W[e][1]; for (let e = 0; e < k; e++) { si[q + e] = W[e][0]; if (e) t += sw[q + e] = Math.round(W[e][1] / s * 255); } sw[q] = 255 - t; W.length = 0; return i;
  }
  mesh(m, fn) { const n = m.P.length / 3, map = new Int32Array(n).fill(-1); for (const q of m.I) { if (map[q] < 0) { map[q] = this.count; const j = q * 3; fn(this, m.P[j], m.P[j + 1], m.P[j + 2], m.N[j], m.N[j + 1], m.N[j + 2], q); } this.i.push(map[q]); } }
  // everything as typed arrays: { attr: [name, array, itemSize, normalized][], index, parts: { name: [[first triangle, how many], ..] } }
  // only the triangles of the parts named (a set) stay, and only the vertices they need. Order and numbers stay as they were
  keep(names) { const I = [], at = (k => this.P.map(([, f], i) => [this.P[i][0], f, i + 1 < this.P.length ? this.P[i + 1][1] : k]))(this.i.length / 3); for (const [n, f, t] of at) if (names.has(n)) for (let i = f * 3; i < t * 3; i++) I.push(this.i[i]);
    const map = new Int32Array(this.nv).fill(-1); for (const v of I) map[v] = 0; let n = 0; const A = [[this.p, 3], [this.n, 3], [this.l, 4], [this.uv, 2], [this.c, 4], [this.m, 4], [this.si, 4], [this.sw, 4]]; for (let v = 0; v < this.nv; v++) { if (map[v] < 0) continue; if (n !== v) for (const [a, s] of A) for (let k = 0; k < s; k++) a[n * s + k] = a[v * s + k]; map[v] = n++; } this.nv = n; this.i = I.map(v => map[v]); this.P = [['skin', 0]]; return this; }
  pack() { const put = (n, a, s, norm = false) => [n, a.slice(0, this.nv * s), s, norm], attr = [put('position', Float32Array.from(this.p), 3), put('normal', this.n, 3, true), put('aLimb', this.l, 4), put('uv', this.uv, 2), put('aCol', this.c, 4, true), put('aMat', this.m, 4), put('skinIndex', this.si, 4), put('skinWeight', this.sw, 4, true)];
    const parts = {}, end = this.i.length / 3; this.P.forEach(([n, a], k) => { const b = this.P[k + 1]?.[1] ?? end, l = parts[n] ||= [], z = l[l.length - 1]; if (z && z[0] + z[1] === a) z[1] += b - a; else if (b > a) l.push([a, b - a]); });
    return { attr, parts, index: this.count > 65535 ? Uint32Array.from(this.i) : Uint16Array.from(this.i) }; }
}

// ------------------------------------------------------------------------------------------------
// Joiner's and turner's parts: hard-edged meshes {P,N,I} in their own coordinates.
// outward orientation, whatever way the points were given
export function orient(m, c) { const { P, I } = m; if (!c) { c = [0, 0, 0]; for (let i = 0; i < P.length; i++) c[i % 3] += P[i] / (P.length / 3); } let s = 0; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, d = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2]; s += (P[a] - c[0]) * (uy * vz - uz * vy) + (P[a + 1] - c[1]) * (uz * vx - ux * vz) + (P[a + 2] - c[2]) * (ux * vy - uy * vx); } if (s < 0) for (let t = 0; t < I.length; t += 3) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; } return meshNormals(m); }
export const mirrorX = m => { const P = m.P.slice(), N = m.N.slice(), I = m.I.slice(); for (let i = 0; i < P.length; i += 3) { P[i] = -P[i]; N[i] = -N[i]; } for (let t = 0; t < I.length; t += 3) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; } return { ...m, P, N, I }; };
export const move = (m, x, y, z) => { const P = m.P.slice(); for (let i = 0; i < P.length; i += 3) { P[i] += x; P[i + 1] += y; P[i + 2] += z; } return { ...m, P }; };
// swap axes: 'zxy' puts the part's x on z, y on x, z on y
export const turn = (m, o) => { const ix = 'xyz', f = a => { const r = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) for (let k = 0; k < 3; k++) r[i + ix.indexOf(o[k])] = a[i + k]; return r; }, r = { ...m, P: f(m.P), N: f(m.N), I: m.I.slice() }; return orient(r); };
export const join = list => { const P = [], N = [], I = [], U = []; for (const m of list) { const b = P.length / 3; for (const v of m.P) P.push(v); for (const v of m.N) N.push(v); for (const q of m.I) I.push(b + q); if (m.U) for (const v of m.U) U.push(v); } return { P: Float32Array.from(P), N: Float32Array.from(N), I, U: U.length ? U : undefined }; };
// Grid of rings -> mesh. rings[j] = array of [x,y,z]; closed around, optional caps (single centre vertices).
export function loftMesh(rings, { capA = false, capB = false, open = false } = {}) {
  const m = rings[0].length, P = [], I = []; for (const r of rings) for (const p of r) P.push(p[0], p[1], p[2]);
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < (open ? m - 1 : m); i++) { const a = j * m + i, b = j * m + (i + 1) % m, c = a + m, d = b + m; I.push(a, b, d, a, d, c); }
  const cap = (r, base, flip) => { const c = [0, 0, 0]; for (const p of r) for (let k = 0; k < 3; k++) c[k] += p[k] / m; const q = P.length / 3; P.push(...c); for (let i = 0; i < m; i++) { const a = base + i, b = base + (i + 1) % m; if (flip) I.push(q, b, a); else I.push(q, a, b); } };
  if (capA) cap(rings[0], 0, true); if (capB) cap(rings[rings.length - 1], (rings.length - 1) * m, false); return meshNormals({ P: Float32Array.from(P), I });
}
// turned on the lathe about y: profile [[y, r, zShift?]...]; sz flattens it from front to back. A sharp edge = two points close together
export const lathe = (prof, seg = 20, { sz = 1, sx = 1, capA = true, capB = true } = {}) => orient(loftMesh(prof.map(([y, r, z = 0]) => Array.from({ length: seg }, (_, i) => { const a = i / seg * 6.28319; return [Math.cos(a) * r * sx, y, z + Math.sin(a) * r * sz]; })), { capA, capB }));
export const ball = (r, seg = 16, n = 9) => lathe(Array.from({ length: n }, (_, i) => { const a = .12 + (Math.PI - .24) * i / (n - 1); return [Math.cos(a) * r, Math.sin(a) * r]; }), seg);
// box with rounded edges, half sizes
export function rbox(hx, hy, hz, r = .003) {
  const P = [], N = [], I = [], H = [hx, hy, hz]; for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, b = P.length / 3, g = h => [-h, -h + r, h - r, h]; for (const y of g(H[v])) for (const x of g(H[u])) { const p = [0, 0, 0]; p[ax] = s * H[ax]; p[u] = x; p[v] = y; const c = p.map((q, k) => Math.max(-H[k] + r, Math.min(H[k] - r, q))), d = p.map((q, k) => q - c[k]), l = Math.hypot(...d); for (let k = 0; k < 3; k++) { P.push(c[k] + d[k] / l * r); N.push(d[k] / l); } }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const a = b + j * 4 + i; if (s > 0) I.push(a, a + 1, a + 5, a, a + 5, a + 4); else I.push(a, a + 5, a + 1, a, a + 4, a + 5); } }
  return { P: Float32Array.from(P), N: Float32Array.from(N), I };
}
// the same without the rounding: 12 triangles, for spokes and strips nobody sees close by
export function sbox(hx, hy, hz) { const H = [hx, hy, hz], P = [], N = [], I = []; for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, b = P.length / 3; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[ax] = s * H[ax]; p[u] = a * H[u]; p[v] = c * H[v]; n[ax] = s; P.push(...p); N.push(...n); } s > 0 ? I.push(b, b + 1, b + 2, b, b + 2, b + 3) : I.push(b, b + 2, b + 1, b, b + 3, b + 2); } return { P: Float32Array.from(P), N: Float32Array.from(N), I }; }
// flat plate with a hole (or without: inner = null, then star-shaped about c): outlines are [x,y] lists of equal length, thickness +-t along z, hard edges
export function plate(outer, inner, t, c = [0, 0]) {
  const n = outer.length, parts = [], strip = (A, B, za, zb) => loftMesh([A.map(p => [p[0], p[1], za]), B.map(p => [p[0], p[1], zb])]); const hole = inner || outer.map(() => c), all = [];
  for (const z of [t, -t]) { const m = strip(outer, hole, z, z); for (let i = 0; i < m.N.length; i += 3) { m.N[i] = m.N[i + 1] = 0; m.N[i + 2] = Math.sign(z); } const q = m.I, a = q[0] * 3, b = q[1] * 3, d = q[2] * 3, nz = (m.P[b] - m.P[a]) * (m.P[d + 1] - m.P[a + 1]) - (m.P[b + 1] - m.P[a + 1]) * (m.P[d] - m.P[a]); if (nz * z < 0) flipI(m); parts.push(m); }
  for (const [o, s] of inner ? [[outer, 1], [inner, -1]] : [[outer, 1]]) for (let i = 0; i < n; i++) { const p = o[i], q = o[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; let nx = dy / l, ny = -dx / l; if ((nx * (p[0] - c[0]) + ny * (p[1] - c[1])) * s < 0) { nx = -nx; ny = -ny; } const P = [p[0], p[1], t, q[0], q[1], t, q[0], q[1], -t, p[0], p[1], -t], I = nx * dy - ny * dx < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; all.push({ P: Float32Array.from(P), N: Float32Array.from([nx, ny, 0, nx, ny, 0, nx, ny, 0, nx, ny, 0]), I }); }
  return join([...parts, ...all]);
}
const flipI = m => { for (let t = 0; t < m.I.length; t += 3) { const q = m.I[t + 1]; m.I[t + 1] = m.I[t + 2]; m.I[t + 2] = q; } return m; };
export const circle = (r, n, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.28319; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
// involute-looking teeth: four points per tooth
export const gearOutline = (r, n, h = .0052) => Array.from({ length: n * 4 }, (_, i) => { const k = i % 4, a = ((i >> 2) + [.0, .20, .38, .58][k] - .29) / n * 6.28319, q = r + (k === 1 || k === 2 ? h * .5 : -h * .5); return [Math.cos(a) * q, Math.sin(a) * q]; });
// rope, cord, wire: a round section swept along points; U = [round, metres along] per vertex
export function tube(pts, r, seg = 8, { closed = false, flat = 1 } = {}) {
  const n = pts.length, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let N = null, len = 0; const rings = [], U = [];
  for (let i = 0; i < n + (closed ? 1 : 0); i++) { const p = pts[i % n], T = nrm(sub(closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)], closed ? pts[(i + n - 1) % n] : pts[Math.max(0, i - 1)])); if (!N) N = nrm(crs(T, Math.abs(T[1]) < .9 ? [0, 1, 0] : [1, 0, 0])); else { const d = N[0] * T[0] + N[1] * T[1] + N[2] * T[2]; N = nrm([N[0] - T[0] * d, N[1] - T[1] * d, N[2] - T[2] * d]); } const Bn = crs(T, N); if (i) len += Math.hypot(...sub(p, pts[i - 1])); const R = typeof r === 'function' ? r(i / (n - 1)) : r;
    rings.push(Array.from({ length: seg }, (_, k) => { const a = k / seg * 6.28319, c = Math.cos(a) * R, s = Math.sin(a) * R * flat; U.push(k / seg, len); return [p[0] + N[0] * c + Bn[0] * s, p[1] + N[1] * c + Bn[1] * s, p[2] + N[2] * c + Bn[2] * s]; })); }
  const m = loftMesh(rings, { capA: !closed, capB: !closed }); if (!closed) U.push(0, 0, 0, len); const a = rings[0][0], q = rings[1][0], b = rings[0][1], c = pts[0], u = sub(b, a), v = sub(q, a), x = crs(u, v); if (x[0] * (a[0] - c[0]) + x[1] * (a[1] - c[1]) + x[2] * (a[2] - c[2]) < 0) flipI(m); m.U = U; return meshNormals(m);
}
