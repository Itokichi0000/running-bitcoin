// Global instance pools: ONE InstancedMesh per model for the whole ring, refilled every frame from the
// active chunks. Draw calls stay constant however many zones call the kit. No per-frame allocations.
import * as THREE from 'three';

// Argument slots of put(): plain function arguments that are fractions get boxed on the heap at every call, a few thousand times per frame.
// 0-2 position, 3-4 cos/sin of the yaw, 5-7 scale, 8 rise per metre, 9-11 velocity, 12-15 data, 16-17 free for the caller, 18-19 lean of the top in world x and z per metre of height
export const A = new Float64Array(20);

// One pool = one draw call per pass. Three ways to add an instance (always from A):
//   put()   seen by the camera.
//   late()  NOT drawn for the camera, only in the water mirror and in the shadow maps: the cheap stand-in of something that the camera sees in a better model, or that stands
//           outside the picture but throws its shadow into it. The late ones are appended behind the others at end(); the passes only differ in how many instances they draw.
//   push()  explicit arguments, returns the index (for data()/vel())
// The two near shadow maps reach 15 and 48 m ahead: they get a list of their own with what can throw a shadow into them (Pool.near), otherwise every tree of the town would be drawn into each of them, every frame.
// passes: which passes draw this pool: v camera, m water mirror, s shadow maps. The mirror pass is recognised by its oblique near plane, the shadow pass by its orthographic camera.
export class Pool {
  constructor(scene, geometry, material, cap, { passes = 'v', data = false, vel = false, name = 'pool', lateCap = 0, layers } = {}) {
    if (layers) passes = layers === 'both' ? 'vs' : layers === 'shadow' ? 's' : 'v';
    const geo = geometry, full = cap + lateCap; this.cap = cap; this.lateCap = lateCap; this.n = this.nl = this.all = 0; this.passes = passes;
    const m = this.mesh = new THREE.InstancedMesh(geo, material, full); m.name = name; m.frustumCulled = false; m.matrixAutoUpdate = false; m.count = 0; m.visible = false;
    const v = passes.includes('v'), mi = passes.includes('m'), sh = passes.includes('s'); if (sh) { if (v || mi) m.layers.enable(1); else m.layers.set(1); }
    m.onBeforeRender = (r, sc, cam) => { const e = cam.projectionMatrix.elements; m.count = cam.isOrthographicCamera ? (sh && !(cam.userData.near && this.ms) && !(cam.userData.small && this._size() < cam.userData.small) ? this.all : 0) : Math.abs(e[2]) + Math.abs(e[6]) > 1e-6 ? (mi ? this.all : 0) : v ? this.n : 0; if (m.count) Pool.draws++; };
    m.onAfterRender = () => { m.count = this.all; };
    this.M = m.instanceMatrix.array; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.attrs = [[m.instanceMatrix, { start: 0, count: 0 }, 16]];
    if (vel) { const a = new THREE.InstancedBufferAttribute(new Float32Array(full * 3), 3); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aInstVel', a); this.V = a.array; this.attrs.push([a, { start: 0, count: 0 }, 3]); }
    if (data) { const a = new THREE.InstancedBufferAttribute(new Float32Array(full * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aInstData', a); this.D = a.array; this.attrs.push([a, { start: 0, count: 0 }, 4]); }
    if (lateCap) { this.LM = new Float32Array(lateCap * 16); this.LV = vel ? new Float32Array(lateCap * 3) : null; this.LD = data ? new Float32Array(lateCap * 4) : null; }
    for (const [a, r] of this.attrs) { a.updateRanges = [r]; a.clearUpdateRanges = () => {}; }      // one range for good, only its length changes: refilling the list would allocate every frame
    scene.add(m); this.ms = null; if (sh && full > 8 && !geo.userData.pack) {       // the depth material reads position, uv, aMat and the matrix, nothing else
      const g = new THREE.BufferGeometry(); for (const k of ['position', 'uv', 'aMat']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere; const s = this.ms = new THREE.InstancedMesh(g, material, full); s.name = name; s.frustumCulled = false; s.matrixAutoUpdate = false; s.visible = false; s.layers.set(1);
      const a = s.instanceMatrix; a.setUsage(THREE.DynamicDrawUsage); this.S = a.array; a.updateRanges = [this.sr = { start: 0, count: 0 }]; a.clearUpdateRanges = () => {}; this.ns = 0; s.onBeforeRender = (r, sc, cam) => { s.count = cam.userData.near ? this.ns : 0; if (s.count) Pool.draws++; }; s.onAfterRender = () => { s.count = this.ns; }; scene.add(s); } }
  // radius of the model in metres, as big as the first instance of this frame
  _size() { const g = this.mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere.radius * Math.abs(this.M[5]); }
  // set once per frame by whoever fills the pools: world z between which something may shade the near shadow maps
  static near = [1e9, -1e9];
  static draws = 0;                                    // draw calls of all pools since somebody set it to 0 (for tests)
  begin() { this.n = this.nl = 0; }
  // everything comes from A. Returns false when the pool is full
  put() { if (this.n >= this.cap) return false; this._w(this.n++, this.M, this.V, this.D); return true; }
  late() { if (this.nl >= this.lateCap) return false; this._w(this.nl++, this.LM, this.LV, this.LD); return true; }
  // columns of the matrix: Rz(roll) is left out on purpose; A[8] is a shear (rise per metre towards the nose), A[16..17] a lean: how far the top moves in x and z per metre of height
  _w(i, M, V, D) {
    let o = i * 16; const c = A[3], s = A[4], sx = A[5], sz = A[7];
    M[o] = c * sx; M[o + 1] = 0; M[o + 2] = -s * sx; M[o + 3] = 0; M[o + 4] = A[18] * A[6]; M[o + 5] = A[6]; M[o + 6] = A[19] * A[6]; M[o + 7] = 0; M[o + 8] = s * sz; M[o + 9] = -A[8] * sz; M[o + 10] = c * sz; M[o + 11] = 0; M[o + 12] = A[0]; M[o + 13] = A[1]; M[o + 14] = A[2]; M[o + 15] = 1;
    if (V) { o = i * 3; V[o] = A[9]; V[o + 1] = A[10]; V[o + 2] = A[11]; } if (D) { o = i * 4; D[o] = A[12]; D[o + 1] = A[13]; D[o + 2] = A[14]; D[o + 3] = A[15]; }
  }
  // yaw c/s = cos/sin; scale sx,sy,sz; k = rise per metre towards the nose (-z); returns instance index or -1 when full
  push(x, y, z, c, s, sx, sy, sz, k = 0) {
    if (this.n >= this.cap) return -1; const i = this.n++, M = this.M, o = i * 16;
    M[o] = c * sx; M[o + 1] = 0; M[o + 2] = -s * sx; M[o + 4] = 0; M[o + 5] = sy; M[o + 6] = 0; M[o + 8] = s * sz; M[o + 9] = -k * sz; M[o + 10] = c * sz; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1; return i;
  }
  vel(i, x, y, z) { const V = this.V, o = i * 3; V[o] = x; V[o + 1] = y; V[o + 2] = z; }
  data(i, a, b, c, d) { const D = this.D, o = i * 4; D[o] = a; D[o + 1] = b; D[o + 2] = c; D[o + 3] = d; }
  end() {
    const m = this.mesh, n = this.n, nl = this.nl, all = this.all = n + nl; m.count = all; m.visible = all > 0; if (!all) { if (this.ms) this.ms.visible = false; return; }
    // copied by hand: subarray() would allocate a view per pool and frame
    if (nl) { let M = this.M, L = this.LM, o = n * 16; for (let i = 0, e = nl * 16; i < e; i++) M[o + i] = L[i]; if (this.V) { M = this.V; L = this.LV; o = n * 3; for (let i = 0, e = nl * 3; i < e; i++) M[o + i] = L[i]; } if (this.D) { M = this.D; L = this.LD; o = n * 4; for (let i = 0, e = nl * 4; i < e; i++) M[o + i] = L[i]; } }
    const s = this.ms; if (s) { const M = this.M, S = this.S, z1 = Pool.near[0], z0 = Pool.near[1]; let k = 0; for (let i = 0, o = 14; i < all; i++, o += 16) if (M[o] < z1 && M[o] > z0) { for (let j = o - 14, e = o + 2, q = k * 16; j < e; j++, q++) S[q] = M[j]; k++; } this.ns = s.count = k; s.visible = k > 0; this.sr.count = k * 16; if (k) s.instanceMatrix.needsUpdate = true; }
    for (let j = 0; j < this.attrs.length; j++) { const q = this.attrs[j], a = q[0], r = q[1], k = q[2]; r.start = 0; r.count = all * k; a.needsUpdate = true; }
  }
}

// Smoothly-lofted surface through a grid of points rows[i][j] = [x,y,z]. Outside = (dj x di).
// mat(i,j) sets the GeoBuilder state for that cell and returns false to skip it. crease = cos of max smoothing angle.
export function loft(g, rows, { mat = null, crease = .55, closed = false, uv = null } = {}) {
  const ni = rows.length - 1, m = rows[0].length, nj = closed ? m : m - 1, F = [];
  for (let i = 0; i < ni; i++) { const R = []; for (let j = 0; j < nj; j++) { const a = rows[i + 1][j], b = rows[i + 1][(j + 1) % m], c = rows[i][(j + 1) % m], d = rows[i][j];
    const x1 = c[0] - a[0], y1 = c[1] - a[1], z1 = c[2] - a[2], x2 = d[0] - b[0], y2 = d[1] - b[1], z2 = d[2] - b[2]; const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2, l = Math.hypot(x, y, z); R.push(l > 1e-9 ? [x / l, y / l, z / l, l] : [0, 0, 0, 0]); } F.push(R); }
  const n = [0, 0, 0];
  const nrm = (i, j, vi, vj) => { const f = F[i][j]; let x = 0, y = 0, z = 0; for (let a = vi - 1; a <= vi; a++) for (let b0 = vj - 1; b0 <= vj; b0++) { let b = b0; if (closed) b = (b + nj) % nj; if (a < 0 || b < 0 || a >= ni || b >= nj) continue; const q = F[a][b]; if (!q[3]) continue; if (q[0] * f[0] + q[1] * f[1] + q[2] * f[2] < crease) continue; const w = q[3]; x += q[0] * w; y += q[1] * w; z += q[2] * w; } if (!x && !y && !z) { x = f[0]; y = f[1]; z = f[2]; } n[0] = x; n[1] = y; n[2] = z; return n; };
  const vtx = (p, nn, u, v) => g.v(p[0], p[1], p[2], nn[0], nn[1], nn[2], u, v);
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
    if (!F[i][j][3]) continue; if (mat && mat(i, j) === false) continue; const j1 = (j + 1) % m, a = rows[i + 1][j], b = rows[i + 1][j1], c = rows[i][j1], d = rows[i][j];
    const U = uv || ((p) => [p[2], p[1]]); const ua = U(a, i + 1, j), ub = U(b, i + 1, j + 1), uc = U(c, i, j + 1), ud = U(d, i, j);
    const A = vtx(a, nrm(i, j, i + 1, j), ua[0], ua[1]), B = vtx(b, nrm(i, j, i + 1, j + 1), ub[0], ub[1]), C = vtx(c, nrm(i, j, i, j + 1), uc[0], uc[1]), D = vtx(d, nrm(i, j, i, j), ud[0], ud[1]);
    g.tri(A, B, C).tri(A, C, D);
  }
  return g;
}
