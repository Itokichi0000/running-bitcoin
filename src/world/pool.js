// Global instance pools: ONE InstancedMesh per model for the whole ring, refilled every frame from the
// active chunks. Draw calls stay constant however many zones call the kit. No per-frame allocations.
import * as THREE from 'three';

// Argument slots of put(): plain function arguments that are fractions get boxed on the heap at every call, a few thousand times per frame.
// 0-2 position, 3-4 cos/sin of the yaw, 5-7 scale, 8 rise per metre, 9-11 velocity, 12-15 data, 16-17 free for the caller, 18-19 lean of the top in world x and z per metre of height
export const A = new Float64Array(20);
// What a slot is going to hold. It is compared with what lies there already: only the stretch between the first and the last slot that has changed goes to the card. Trees, lamps and tufts stand still, so their lists
// go up only when one of them comes into view or drops out, not sixty times a second. R = { start, count (what three.js uploads), lo, hi (slots) }; it grows until the upload has really happened: a pool may be hidden in the frame of the change
const W = new Float32Array(16), range = () => ({ start: 0, count: 0, lo: 1e9, hi: -1 });
function lay(M, i, n, R) { let o = i * n, d = false; for (let j = 0; j < n; j++, o++) if (M[o] !== W[j]) { M[o] = W[j]; d = true; } if (d && R) { if (i < R.lo) R.lo = i; if (i > R.hi) R.hi = i; } }
function copy(M, at, L, count, n, R) { let o = at * n; for (let i = 0; i < count; i++) { let d = false; for (let j = 0, e = i * n; j < n; j++, o++, e++) if (M[o] !== L[e]) { M[o] = L[e]; d = true; } if (d) { const k = at + i; if (k < R.lo) R.lo = k; if (k > R.hi) R.hi = k; } } }
function send(a, R, n) { if (R.hi < R.lo) return; R.start = R.lo * n; R.count = (R.hi - R.lo + 1) * n; a.needsUpdate = true; }
const follow = (a, R) => { a.setUsage(THREE.DynamicDrawUsage); a.updateRanges = [R]; a.clearUpdateRanges = () => {}; a.onUploadCallback = () => { R.lo = 1e9; R.hi = -1; }; };      // one range for good, only its length changes: refilling the list would allocate every frame
// The same diet for instance lists that other modules fill by hand and flag with needsUpdate: the flag now compares the list with what was sent last and asks only for the stretch that differs (none: nothing is sent).
// Called once from main.js when all modules are built
export function diet(...roots) {
  const track = a => {
    if (!a?.array || a.usage !== THREE.DynamicDrawUsage || a.updateRanges.length || a.array.length > 65536 || Object.hasOwn(a, 'needsUpdate') || Object.hasOwn(a, 'onUploadCallback')) return;
    const old = a.array.slice(), R = range(); R.lo = 0; R.hi = old.length - 1; follow(a, R);
    Object.defineProperty(a, 'needsUpdate', { configurable: true, set(v) { if (!v) return; const M = a.array, n = old.length; let i = 0, j = n - 1; while (i < n && M[i] === old[i]) i++; if (i < n) { while (j > i && M[j] === old[j]) j--; for (let k = i; k <= j; k++) old[k] = M[k]; if (i < R.lo) R.lo = i; if (j > R.hi) R.hi = j; } if (R.hi >= R.lo) { R.start = R.lo; R.count = R.hi - R.lo + 1; a.version++; } } });
  };
  for (const r of roots) r?.traverse(o => { if (o.isInstancedMesh) { track(o.instanceMatrix); track(o.instanceColor); } const A = o.geometry?.attributes; for (const k in A) if (A[k].isInstancedBufferAttribute) track(A[k]); });
}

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
    this.M = m.instanceMatrix.array; this.V = this.D = this.rv = this.rd = null; this.attrs = [[m.instanceMatrix, this.rm = range(), 16]];
    if (vel) { const a = new THREE.InstancedBufferAttribute(new Float32Array(full * 3), 3); geo.setAttribute('aInstVel', a); this.V = a.array; this.attrs.push([a, this.rv = range(), 3]); }
    if (data) { const a = new THREE.InstancedBufferAttribute(new Float32Array(full * 4), 4); geo.setAttribute('aInstData', a); this.D = a.array; this.attrs.push([a, this.rd = range(), 4]); }
    if (lateCap) { this.LM = new Float32Array(lateCap * 16); this.LV = vel ? new Float32Array(lateCap * 3) : null; this.LD = data ? new Float32Array(lateCap * 4) : null; }
    for (const [a, r] of this.attrs) follow(a, r);
    scene.add(m); this.ms = null; if (sh && full > 8 && !geo.userData.pack) {       // the depth material reads position, uv, aMat and the matrix, nothing else
      const g = new THREE.BufferGeometry(); for (const k of ['position', 'uv', 'aMat']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere; const s = this.ms = new THREE.InstancedMesh(g, material, full); s.name = name; s.frustumCulled = false; s.matrixAutoUpdate = false; s.visible = false; s.layers.set(1);
      const a = s.instanceMatrix; this.S = a.array; follow(a, this.sr = range()); this.ns = 0; s.onBeforeRender = (r, sc, cam) => { s.count = cam.userData.near ? this.ns : 0; if (s.count) Pool.draws++; }; s.onAfterRender = () => { s.count = this.ns; }; scene.add(s); } }
  // radius of the model in metres, as big as the first instance of this frame
  _size() { const g = this.mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere.radius * Math.abs(this.M[5]); }
  // set once per frame by whoever fills the pools: world z between which something may shade the near shadow maps
  static near = [1e9, -1e9];
  static draws = 0;                                    // draw calls of all pools since somebody set it to 0 (for tests)
  begin() { this.n = this.nl = 0; }
  // everything comes from A. Returns false when the pool is full
  put() { if (this.n >= this.cap) return false; this._w(this.n++, this.M, this.V, this.D, this.rm, this.rv, this.rd); return true; }
  late() { if (this.nl >= this.lateCap) return false; this._w(this.nl++, this.LM, this.LV, this.LD, null, null, null); return true; }
  // columns of the matrix: Rz(roll) is left out on purpose; A[8] is a shear (rise per metre towards the nose), A[16..17] a lean: how far the top moves in x and z per metre of height
  _w(i, M, V, D, rm, rv, rd) {
    const c = A[3], s = A[4], sx = A[5], sz = A[7];
    W[0] = c * sx; W[1] = 0; W[2] = -s * sx; W[3] = 0; W[4] = A[18] * A[6]; W[5] = A[6]; W[6] = A[19] * A[6]; W[7] = 0; W[8] = s * sz; W[9] = -A[8] * sz; W[10] = c * sz; W[11] = 0; W[12] = A[0]; W[13] = A[1]; W[14] = A[2]; W[15] = 1; lay(M, i, 16, rm);
    if (V) { W[0] = A[9]; W[1] = A[10]; W[2] = A[11]; lay(V, i, 3, rv); } if (D) { W[0] = A[12]; W[1] = A[13]; W[2] = A[14]; W[3] = A[15]; lay(D, i, 4, rd); }
  }
  // yaw c/s = cos/sin; scale sx,sy,sz; k = rise per metre towards the nose (-z); returns instance index or -1 when full
  push(x, y, z, c, s, sx, sy, sz, k = 0) {
    if (this.n >= this.cap) return -1; const i = this.n++;
    W[0] = c * sx; W[1] = 0; W[2] = -s * sx; W[3] = 0; W[4] = 0; W[5] = sy; W[6] = 0; W[7] = 0; W[8] = s * sz; W[9] = -k * sz; W[10] = c * sz; W[11] = 0; W[12] = x; W[13] = y; W[14] = z; W[15] = 1; lay(this.M, i, 16, this.rm); return i;
  }
  vel(i, x, y, z) { W[0] = x; W[1] = y; W[2] = z; lay(this.V, i, 3, this.rv); }
  data(i, a, b, c, d) { W[0] = a; W[1] = b; W[2] = c; W[3] = d; lay(this.D, i, 4, this.rd); }
  end() {
    const m = this.mesh, n = this.n, nl = this.nl, all = this.all = n + nl; m.count = all; m.visible = all > 0; if (!all) { if (this.ms) this.ms.visible = false; return; }
    // copied by hand: subarray() would allocate a view per pool and frame
    if (nl) { copy(this.M, n, this.LM, nl, 16, this.rm); if (this.V) copy(this.V, n, this.LV, nl, 3, this.rv); if (this.D) copy(this.D, n, this.LD, nl, 4, this.rd); }
    const s = this.ms; if (s) { const M = this.M, S = this.S, z1 = Pool.near[0], z0 = Pool.near[1]; let k = 0; for (let i = 0, o = 14; i < all; i++, o += 16) if (M[o] < z1 && M[o] > z0) { let d = false; for (let j = o - 14, e = o + 2, q = k * 16; j < e; j++, q++) if (S[q] !== M[j]) { S[q] = M[j]; d = true; } if (d) { const R = this.sr; if (k < R.lo) R.lo = k; if (k > R.hi) R.hi = k; } k++; } this.ns = s.count = k; s.visible = k > 0; send(s.instanceMatrix, this.sr, 16); }
    for (let j = 0; j < this.attrs.length; j++) { const q = this.attrs[j]; send(q[0], q[1], q[2]); }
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
