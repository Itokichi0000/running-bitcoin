// ---------------------------------------------------------------------------
// GeoBuilder — builds merged geometry for the uber-material.
//
//   const g = new GeoBuilder();
//   g.surf(SURF.STONE_CUT).tint('#c9a08a').ao(1).seed(12);
//   g.box(x0,y0,z0, x1,y1,z1, {skip:'-y'});            // world-scaled uvs (metres)
//   g.quad(a,b,c,d, {uv:[u0,v0,u1,v1]});               // a,b,c,d CCW seen from the front, a = bottom-left
//   g.push().translate(..).rotateY(..) ... g.pop();     // matrix stack
//   const mesh = g.mesh(mats.surface, {cast:true});
//
// State setters (surf/tint/ao/emit/rough/seed) are chainable and sticky.
// ---------------------------------------------------------------------------
import * as THREE from 'three';

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _col = new THREE.Color();

class Buf { // growable typed array
  constructor(T, n = 1024) { this.T = T; this.a = new T(n); this.n = 0; }
  need(k) { if (this.n + k > this.a.length) { const b = new this.T(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } }
  done() { return this.a.slice(0, this.n); }
}

// lean: normals in 8 bits instead of 16 (half a degree, a third of a MB less per 80,000 vertices): set by main.js for phones before anything is built
export const FORMAT = { lean: false };
// Big static geometry in 24 instead of 36 bytes per vertex: positions in 16 bits (1 mm steps in a chunk of 60 m), normals in 8, uvs as half floats. The mesh that shows it must carry the
// scale and the centre of the packing: place(mesh, geometry). Only for materials that work in world space (mats.surface), not for cloth or anything else that reads `position` as metres
export function pack(g) {
  const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, N = p.count; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, c = new THREE.Vector3(); b.getCenter(c); const s = Math.max(b.max.x - c.x, b.max.y - c.y, b.max.z - c.z, .01) * 1.0001, q = 32767 / s;
  const P = new Int16Array(N * 4), a = p.array; for (let i = 0, j = 0, k = 0; i < N; i++, j += 3, k += 4) { P[k] = Math.round((a[j] - c.x) * q); P[k + 1] = Math.round((a[j + 1] - c.y) * q); P[k + 2] = Math.round((a[j + 2] - c.z) * q); }
  let M = n.array; if (M instanceof Int16Array) { M = new Int8Array(N * 4); const o = n.array; for (let i = 0; i < M.length; i++) M[i] = Math.round(o[i] / 258); }
  const set = (name, at) => { at.fixed = true; at.onUpload(up); g.setAttribute(name, at); }; set('position', new THREE.BufferAttribute(P, 4, true)); set('normal', new THREE.BufferAttribute(M, 4, true)); if (typeof Float16Array !== 'undefined') set('uv', new THREE.BufferAttribute(new Float16Array(u.array), 2));      // browsers before 2025 do not know the array type and keep 32 bits
 
  b.min.sub(c).divideScalar(s); b.max.sub(c).divideScalar(s); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.userData.pack = { c, s }; return g;
}
export function place(mesh, g = mesh.geometry) { const k = g.userData.pack; if (k) { mesh.position.copy(k.c); mesh.scale.setScalar(k.s); mesh.updateMatrix(); } return mesh; }
// GLSL for `vertexDeform` of such a mesh: inside, p is the place in the world in metres (packed vertices are numbers between -1 and 1)
export const inMetres = code => `{ float ms_ = length(M[0].xyz); vec3 mo_ = M[3].xyz; p = p*ms_+mo_; ${code} p = (p-mo_)/ms_; }`;
const up = function () { this.up = true; };                                                    // on the card: warm.release() may give the copy in main memory back
export const emitCode = e => Math.round(Math.min(1, Math.sqrt(Math.max(0, e) / 60)) * 255); // radiance multiplier -> code (0..60)

export class GeoBuilder {
  constructor() {
    this.P = new Buf(Float32Array, 3072); this.N = new Buf(Int16Array, 4096); this.U = new Buf(Float32Array, 2048);
    this.C = new Buf(Uint8Array, 4096); this.M = new Buf(Uint8Array, 4096); this.I = new Buf(Uint32Array, 4096);
    this.m = new THREE.Matrix4(); this.nm = new THREE.Matrix3(); this.stack = []; this.flip = this.stale = false;
    this._surf = 0; this._rgb = [255, 255, 255]; this._ao = 255; this._em = 0; this._ro = 128; this._seed = 0;
  }
  get verts() { return this.P.n / 3; }
  get tris() { return this.I.n / 3; }
  // --- state -------------------------------------------------------------
  surf(id) { this._surf = id; return this; }
  tint(c) { _col.set(c); const h = _col.getHex(THREE.SRGBColorSpace); this._rgb = [(h >> 16) & 255, (h >> 8) & 255, h & 255]; return this; }
  rgb(r, g, b) { this._rgb = [r * 255 | 0, g * 255 | 0, b * 255 | 0]; return this; }        // sRGB 0..1
  ao(a) { this._ao = Math.round(Math.max(0, Math.min(1, a)) * 255); return this; }
  emit(e) { this._em = emitCode(e); return this; }                                            // emissive radiance multiplier 0..60
  rough(d) { this._ro = Math.round(Math.max(0, Math.min(255, 128 + d * 128))); return this; } // roughness offset -1..1
  seed(s) { this._seed = ((s % 256) + 256) % 256 | 0; return this; }
  set(id, tint = '#fff', { ao = 1, emit = 0, rough = 0, seed } = {}) { this.surf(id).tint(tint).ao(ao).emit(emit).rough(rough); if (seed !== undefined) this.seed(seed); return this; }
  // --- transforms ----------------------------------------------------------
  // the normal matrix is only worked out when a vertex follows: most changes of the stack are followed by another one
  _upd() { this.stale = true; return this; }
  _nm() { this.stale = false; this.nm.getNormalMatrix(this.m); this.flip = this.m.determinant() < 0; }
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m = this.stack.pop(); return this._upd(); }
  mul(mat) { this.m.multiply(mat); return this._upd(); }
  identity() { this.m.identity(); return this._upd(); }
  translate(x, y, z) { return this.mul(_m.makeTranslation(x, y, z)); }
  rotateX(a) { return this.mul(_m.makeRotationX(a)); }
  rotateY(a) { return this.mul(_m.makeRotationY(a)); }
  rotateZ(a) { return this.mul(_m.makeRotationZ(a)); }
  scale(x, y = x, z = x) { return this.mul(_m.makeScale(x, y, z)); }
  // --- primitives ------------------------------------------------------------
  // raw vertex; returns index. aoMul multiplies the sticky ao.
  // Called three million times while the world is built: plain arithmetic, no objects.
  v(x, y, z, nx, ny, nz, u, v, aoMul = 1) {
    if (this.stale) this._nm(); const { P, N, U, C, M } = this, i = P.n / 3, p = i * 3, q = i * 4; if (p + 3 > P.a.length) P.need(3); if (q + 4 > N.a.length) N.need(4); if (i * 2 + 2 > U.a.length) U.need(2); if (q + 4 > C.a.length) C.need(4); if (q + 4 > M.a.length) M.need(4);
    const e = this.m.elements, n = this.nm.elements, pa = P.a, na = N.a, ua = U.a, ca = C.a, ma = M.a, rgb = this._rgb;
    pa[p] = e[0] * x + e[4] * y + e[8] * z + e[12]; pa[p + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pa[p + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const a = n[0] * nx + n[3] * ny + n[6] * nz, b = n[1] * nx + n[4] * ny + n[7] * nz, c = n[2] * nx + n[5] * ny + n[8] * nz, l = 32767 / (Math.sqrt(a * a + b * b + c * c) || 1);
    na[q] = a * l; na[q + 1] = b * l; na[q + 2] = c * l; na[q + 3] = 0; ua[i * 2] = u; ua[i * 2 + 1] = v;
    ca[q] = rgb[0]; ca[q + 1] = rgb[1]; ca[q + 2] = rgb[2]; ca[q + 3] = this._ao * aoMul; ma[q] = this._surf; ma[q + 1] = this._em; ma[q + 2] = this._ro; ma[q + 3] = this._seed;
    P.n = p + 3; N.n = C.n = M.n = q + 4; U.n = i * 2 + 2; return i;
  }
  tri(a, b, c) { if (this.stale) this._nm(); const I = this.I, k = I.n; if (k + 3 > I.a.length) I.need(3); const o = I.a; o[k] = a; if (this.flip) { o[k + 1] = c; o[k + 2] = b; } else { o[k + 1] = b; o[k + 2] = c; } I.n = k + 3; return this; }
  // Quad from 4 points [x,y,z], CCW from the front; a=bottom-left b=bottom-right c=top-right d=top-left.
  // opt.uv [u0,v0,u1,v1] — default: metres. opt.uvo [u,v] offset for metre uvs. opt.ao [a,b,c,d] per-corner multipliers
  quad(a, b, c, d, opt = {}) {
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _b.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const w = _a.length(), h = _b.length(); _c.copy(_a).cross(_b);
    if (_c.lengthSq() < 1e-14) { _a.set(c[0] - b[0], c[1] - b[1], c[2] - b[2]); _c.copy(_b).cross(_a).negate(); }
    _c.normalize(); const nx = _c.x, ny = _c.y, nz = _c.z;
    const o = opt.uvo || [0, 0], uv = opt.uv || [o[0], o[1], o[0] + w, o[1] + h], ao = opt.ao || [1, 1, 1, 1];
    const i0 = this.v(a[0], a[1], a[2], nx, ny, nz, uv[0], uv[1], ao[0]), i1 = this.v(b[0], b[1], b[2], nx, ny, nz, uv[2], uv[1], ao[1]),
      i2 = this.v(c[0], c[1], c[2], nx, ny, nz, uv[2], uv[3], ao[2]), i3 = this.v(d[0], d[1], d[2], nx, ny, nz, uv[0], uv[3], ao[3]);
    return this.tri(i0, i1, i2).tri(i0, i2, i3);
  }
  // Axis-aligned box. opt.skip: string containing any of '+x','-x','+y','-y','+z','-z'.
  // opt.aoY: [bottom, top] gradient of ao on the side faces.
  box(x0, y0, z0, x1, y1, z1, opt = {}) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const k = opt.skip || '', g = opt.aoY || [1, 1], A = [g[0], g[0], g[1], g[1]];
    if (!k.includes('+z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], { uvo: [x0, y0], ao: A });
    if (!k.includes('-z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], { uvo: [-x1, y0], ao: A });
    if (!k.includes('+x')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], { uvo: [-z1, y0], ao: A });
    if (!k.includes('-x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], { uvo: [z0, y0], ao: A });
    if (!k.includes('+y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], { uvo: [x0, -z1] });
    if (!k.includes('-y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], { uvo: [x0, z0], ao: [g[0], g[0], g[0], g[0]] });
    return this;
  }
  // Box with small chamfers (catches highlights). b = bevel size
  bevelBox(x0, y0, z0, x1, y1, z1, b = 0.03) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const prof = [[x0 + b, y0], [x1 - b, y0], [x1, y0 + b], [x1, y1 - b], [x1 - b, y1], [x0 + b, y1], [x0, y1 - b], [x0, y0 + b]];
    this.extrudeZ(prof, z1 - b, z0 + b, { closed: true, flat: true });
    const cap = (z, zi, s) => { // chamfer ring + face
      const inn = prof.map(([x, y]) => [Math.min(x1 - b * 1.6, Math.max(x0 + b * 1.6, x)), Math.min(y1 - b * 1.6, Math.max(y0 + b * 1.6, y))]);
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; const A = [...prof[i], zi], B = [...prof[j], zi], C = [...inn[j], z], D = [...inn[i], z]; s > 0 ? this.quad(A, B, C, D) : this.quad(B, A, D, C); }
      this.poly(inn, z, s);
    };
    cap(z1, z1 - b, 1); cap(z0, z0 + b, -1); return this;
  }
  // Flat convex polygon in the XY plane at depth z, facing dir (+1: +z, -1: -z). pts CCW seen from +z.
  poly(pts, z, dir = 1) {
    const ids = pts.map(([x, y]) => this.v(x, y, z, 0, 0, dir, x * dir, y));
    for (let i = 1; i < pts.length - 1; i++) dir > 0 ? this.tri(ids[0], ids[i], ids[i + 1]) : this.tri(ids[0], ids[i + 1], ids[i]);
    return this;
  }
  // Arbitrary (concave ok) polygon with holes, XY plane, via earcut. dir as in poly().
  shape(pts, holes = [], z = 0, dir = 1) {
    const c = pts.map(p => new THREE.Vector2(p[0], p[1])), h = holes.map(r => r.map(p => new THREE.Vector2(p[0], p[1])));
    if (THREE.ShapeUtils.isClockWise(c)) c.reverse(); h.forEach(r => { if (!THREE.ShapeUtils.isClockWise(r)) r.reverse(); });
    const all = c.concat(...h), f = THREE.ShapeUtils.triangulateShape(c, h);
    const ids = all.map(p => this.v(p.x, p.y, z, 0, 0, dir, p.x * dir, p.y));
    for (const [a, b, d] of f) dir > 0 ? this.tri(ids[a], ids[b], ids[d]) : this.tri(ids[a], ids[d], ids[b]);
    return this;
  }
  // Extrude a 2D profile (XY, CCW = outside facing out when seen from +z) along z from zA (near, larger z) to zB (far).
  // opt.closed, opt.flat (faceted normals), opt.uvAlong: v runs along z (u around profile in metres), opt.segs
  extrudeZ(prof, zA, zB, opt = {}) {
    const n = prof.length, cnt = opt.closed ? n : n - 1, L = Math.abs(zA - zB), segs = opt.segs || 1;
    const en = []; for (let i = 0; i < cnt; i++) { const p = prof[i], q = prof[(i + 1) % n]; let ex = q[0] - p[0], ey = q[1] - p[1]; const l = Math.hypot(ex, ey) || 1; en.push([ey / l, -ex / l, l]); }
    let u = 0; const s = zA > zB ? 1 : -1;
    for (let i = 0; i < cnt; i++) {
      const p = prof[i], q = prof[(i + 1) % n], e = en[i]; let n0 = e, n1 = e;
      if (!opt.flat) {
        const pr = i > 0 ? en[i - 1] : opt.closed ? en[cnt - 1] : e, nx = i < cnt - 1 ? en[i + 1] : opt.closed ? en[0] : e;
        const sm = (a, b) => { const d = a[0] * b[0] + a[1] * b[1]; if (d < (opt.crease ?? 0.6)) return a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
        n0 = sm(e, pr); n1 = sm(e, nx);
      }
      const ids = [];
      for (let k = 0; k <= segs; k++) { const z = zA + (zB - zA) * k / segs, v = L * k / segs;
        ids.push([this.v(p[0], p[1], z, n0[0], n0[1], 0, u, v), this.v(q[0], q[1], z, n1[0], n1[1], 0, u + e[2], v)]); }
      for (let k = 0; k < segs; k++) { const [a, b] = ids[k], [d, c] = ids[k + 1]; s > 0 ? this.tri(a, d, b).tri(b, d, c) : this.tri(a, b, d).tri(b, c, d); }
      u += e[2];
    }
    return this;
  }
  // Cylinder / cone between two points. r0 at a, r1 at b.
  cyl(a, b, r0, r1 = r0, seg = 10, opt = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length() || 1e-6; d.divideScalar(L);
    const t = Math.abs(d.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0); const X = t.clone().cross(d).normalize(), Y = d.clone().cross(X);
    const sl = (r0 - r1) / L; let prev = null; const per = Math.PI * 2 * Math.max(r0, r1);
    for (let i = 0; i <= seg; i++) { const th = i / seg * Math.PI * 2, c = Math.cos(th), s = Math.sin(th); const nx = X.x * c + Y.x * s, ny = X.y * c + Y.y * s, nz = X.z * c + Y.z * s;
      const i0 = this.v(A.x + nx * r0, A.y + ny * r0, A.z + nz * r0, nx + d.x * sl, ny + d.y * sl, nz + d.z * sl, i / seg * per, 0), i1 = this.v(B.x + nx * r1, B.y + ny * r1, B.z + nz * r1, nx + d.x * sl, ny + d.y * sl, nz + d.z * sl, i / seg * per, L);
      if (prev) this.tri(prev[0], i0, i1).tri(prev[0], i1, prev[1]); prev = [i0, i1]; }
    if (opt.caps !== false) for (const [P, r, sgn] of [[A, r0, -1], [B, r1, 1]]) { if (r < 1e-4) continue; const n = d.clone().multiplyScalar(sgn); const ids = [];
      for (let i = 0; i < seg; i++) { const th = i / seg * Math.PI * 2, c = Math.cos(th) * r, s = Math.sin(th) * r; ids.push(this.v(P.x + X.x * c + Y.x * s, P.y + X.y * c + Y.y * s, P.z + X.z * c + Y.z * s, n.x, n.y, n.z, c, s)); }
      for (let i = 1; i < seg - 1; i++) sgn > 0 ? this.tri(ids[0], ids[i], ids[i + 1]) : this.tri(ids[0], ids[i + 1], ids[i]); }
    return this;
  }
  // Tube through points [[x,y,z],...] (cables, pipes, railings)
  tube(pts, r, seg = 6) { for (let i = 0; i < pts.length - 1; i++) this.cyl(pts[i], pts[i + 1], r, r, seg, { caps: false }); return this; }
  sphere(x, y, z, r, ws = 12, hs = 8, sy = 1) {
    const row = []; for (let j = 0; j <= hs; j++) { const ph = j / hs * Math.PI, R = []; for (let i = 0; i <= ws; i++) { const th = i / ws * Math.PI * 2; const nx = Math.sin(ph) * Math.cos(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.sin(th); R.push(this.v(x + nx * r, y + ny * r * sy, z + nz * r, nx, ny / sy, nz, i / ws * 6.283 * r, -ph * r)); } row.push(R); }
    for (let j = 0; j < hs; j++) for (let i = 0; i < ws; i++) { const a = row[j][i], b = row[j][i + 1], c = row[j + 1][i + 1], d = row[j + 1][i]; if (j > 0) this.tri(a, b, c); if (j < hs - 1) this.tri(a, c, d); }
    return this;
  }
  // Surface of revolution around +y. prof: [[radius, y], ...] bottom to top
  lathe(prof, seg = 16) {
    let L = 0; const rows = prof.map(([r, y], i) => { const p = prof[Math.max(0, i - 1)], q = prof[Math.min(prof.length - 1, i + 1)]; const dr = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dr, dy) || 1; if (i) L += Math.hypot(r - prof[i - 1][0], y - prof[i - 1][1]);
      const R = []; for (let k = 0; k <= seg; k++) { const t = k / seg * Math.PI * 2, c = Math.cos(t), s = -Math.sin(t); R.push(this.v(r * c, y, r * s, dy / l * c, -dr / l, dy / l * s, k / seg * 6.283 * Math.max(r, .05), L)); } return R; });
    for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < seg; k++) { const a = rows[j][k], b = rows[j][k + 1], c = rows[j + 1][k + 1], d = rows[j + 1][k]; this.tri(a, b, c).tri(a, c, d); }
    return this;
  }
  // Append any THREE.BufferGeometry using the current surface state (uses its uv if present, times opt.uvScale)
  addGeometry(geo, matrix, opt = {}) {
    if (matrix) this.push().mul(matrix); const p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv, k = opt.uvScale ?? 1, base = this.verts;
    for (let i = 0; i < p.count; i++) this.v(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), u ? u.getX(i) * k : 0, u ? u.getY(i) * k : 0);
    if (geo.index) for (let i = 0; i < geo.index.count; i += 3) this.tri(base + geo.index.getX(i), base + geo.index.getX(i + 1), base + geo.index.getX(i + 2));
    else for (let i = 0; i < p.count; i += 3) this.tri(base + i, base + i + 1, base + i + 2);
    if (matrix) this.pop(); return this;
  }
  // Append another GeoBuilder (keeps ITS surface attributes) transformed by the current matrix (and optional extra matrix)
  append(o, matrix, opt = {}) {
    if (matrix) this.push().mul(matrix); if (this.stale) this._nm(); const base = this.verts, e = this.m.elements, nv = o.verts; const { P, N, U, C, M, I } = this;
    P.need(nv * 3); N.need(nv * 4); U.need(nv * 2); C.need(nv * 4); M.need(nv * 4); I.need(o.I.n);
    const nm = this.nm.elements, op = o.P.a, on = o.N.a;
    const pa = P.a, na = N.a, e0 = e[0], e1 = e[1], e2 = e[2], e4 = e[4], e5 = e[5], e6 = e[6], e8 = e[8], e9 = e[9], e10 = e[10], e12 = e[12], e13 = e[13], e14 = e[14], n0 = nm[0], n1 = nm[1], n2 = nm[2], n3 = nm[3], n4 = nm[4], n5 = nm[5], n6 = nm[6], n7 = nm[7], n8 = nm[8];
    for (let i = 0, p = P.n, q = N.n, j = 0, k = 0; i < nv; i++, p += 3, q += 4, j += 3, k += 4) { const x = op[j], y = op[j + 1], z = op[j + 2], a = on[k], b = on[k + 1], c = on[k + 2];
      pa[p] = e0 * x + e4 * y + e8 * z + e12; pa[p + 1] = e1 * x + e5 * y + e9 * z + e13; pa[p + 2] = e2 * x + e6 * y + e10 * z + e14;
      const nx = n0 * a + n3 * b + n6 * c, ny = n1 * a + n4 * b + n7 * c, nz = n2 * a + n5 * b + n8 * c, l = 32767 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); na[q] = nx * l; na[q + 1] = ny * l; na[q + 2] = nz * l; na[q + 3] = 0; }
    P.n += nv * 3; N.n += nv * 4;
    U.a.set(o.U.a.subarray(0, o.U.n), U.n); U.n += o.U.n; C.a.set(o.C.a.subarray(0, o.C.n), C.n);
    if (opt.tint) { _col.set(opt.tint); const h = _col.getHex(THREE.SRGBColorSpace), r = (h >> 16 & 255) / 255, g = (h >> 8 & 255) / 255, b = (h & 255) / 255; for (let i = C.n; i < C.n + o.C.n; i += 4) { C.a[i] *= r; C.a[i + 1] *= g; C.a[i + 2] *= b; } }
    C.n += o.C.n; M.a.set(o.M.a.subarray(0, o.M.n), M.n); if (opt.seed !== undefined) for (let i = M.n + 3; i < M.n + o.M.n; i += 4) M.a[i] = (M.a[i] + opt.seed * 37) & 255; M.n += o.M.n;
    const oi = o.I.a, ia = I.a, f1 = this.flip ? 2 : 1, f2 = 3 - f1; for (let i = 0, k = I.n; i < o.I.n; i += 3, k += 3) { ia[k] = base + oi[i]; ia[k + 1] = base + oi[i + f1]; ia[k + 2] = base + oi[i + f2]; } I.n += o.I.n;
    if (matrix) this.pop(); return this;
  }
  // --- output --------------------------------------------------------------
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.P.done(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(FORMAT.lean ? Int8Array.from(this.N.done(), n => Math.round(n / 258)) : this.N.done(), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.U.done(), 2)); g.setAttribute('aCol', new THREE.BufferAttribute(this.C.done(), 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(this.M.done(), 4, false));
    const ix = this.I.done(); g.setIndex(new THREE.BufferAttribute(this.verts < 65536 ? new Uint16Array(ix) : ix, 1)); for (const a of [g.index, ...Object.values(g.attributes)]) { a.fixed = true; a.onUpload(up); }
    // bounding volumes computed manually (normal is vec4)
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
  mesh(material, opt) { return finishMesh(new THREE.Mesh(this.geometry(), material), opt); }
}

// Layers: 0 = visible, 1 = shadow caster, 2 = visible to reflection probes only, 3 = skipped by probes
export function finishMesh(mesh, { cast = true, dynamic = false, name } = {}) {
  if (cast) mesh.layers.enable(1); if (name) mesh.name = name;
  if (!dynamic) { mesh.updateMatrix(); mesh.matrixAutoUpdate = false; }
  return mesh;
}

// InstancedMesh from a list of Matrix4 (and optional THREE.Color[] linear tints)
// A material that draws plain meshes and instances makes three.js look its program up again at every change between the two, and allocate each time: instances get a twin that shares uniforms and program
const twin = m => { let t = m.userData.twin; if (!t && m.name === 'surface') { const u = m.uniforms, d = m.userData; m.uniforms = {}; m.userData = {}; t = m.clone(); t.uniforms = m.uniforms = u; m.userData = d; d.twin = t; } return t || m; };
export function instanced(geometry, material, matrices, { colors, cast = true, name, vel, data } = {}) {
  const im = new THREE.InstancedMesh(geometry, twin(material), matrices.length);
  matrices.forEach((m, i) => im.setMatrixAt(i, m)); if (colors) colors.forEach((c, i) => im.setColorAt(i, c));
  if (vel) { im.geometry = geometry.clone(); im.geometry.setAttribute('aInstVel', new THREE.InstancedBufferAttribute(new Float32Array(vel), 3)); }
  if (data) { if (!vel) im.geometry = geometry.clone(); im.geometry.setAttribute('aInstData', new THREE.InstancedBufferAttribute(new Float32Array(data), 4)); }
  im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.computeBoundingBox();
  return finishMesh(im, { cast, name });
}
export const M4 = (x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromAxisAngle(_s.set(0, 1, 0), ry).clone(), new THREE.Vector3(sx, sy, sz));
