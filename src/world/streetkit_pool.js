// Global instance pools: ONE InstancedMesh per model for the whole city, refilled every frame from the
// active chunks. Draw calls stay constant however many streets call the kit. No per-frame allocations.
import * as THREE from 'three';

// Argument slots of put(): plain function arguments that are fractions get boxed on the heap at every call, a few thousand times per frame.
// 0-2 position, 3-4 cos/sin of the yaw, 5-7 scale, 8 rise per metre, 9-11 velocity, 12-15 data, 16-19 free for the caller
export const A = new Float64Array(20);

export class Pool {
  // layers: 'view' (camera only) | 'shadow' (shadow maps only) | 'both'
  constructor(scene, geometry, material, cap, { layers = 'view', data = false, vel = false, name = 'pool' } = {}) {
    const geo = geometry; this.cap = cap; this.n = 0;
    const m = this.mesh = new THREE.InstancedMesh(geo, material, cap); m.name = name; m.frustumCulled = false; m.matrixAutoUpdate = false; m.count = 0; m.visible = false;
    if (layers === 'shadow') m.layers.set(1); else if (layers === 'both') m.layers.enable(1);
    // The street lies below the mirrored roof plane: draw nothing in the planar-mirror pass (recognised by its oblique near plane).
    m.onBeforeRender = (r, sc, cam) => { if (cam.projectionMatrix.elements[2] !== 0) m.count = 0; }; m.onAfterRender = () => { m.count = this.n; };
    this.M = m.instanceMatrix.array; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.attrs = [[m.instanceMatrix, { start: 0, count: 0 }, 16]];
    if (vel) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aInstVel', a); this.V = a.array; this.attrs.push([a, { start: 0, count: 0 }, 3]); }
    if (data) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aInstData', a); this.D = a.array; this.attrs.push([a, { start: 0, count: 0 }, 4]); }
    for (const [a, r] of this.attrs) { a.updateRanges = [r]; a.clearUpdateRanges = () => {}; }      // one range for good, only its length changes: refilling the list would allocate every frame
    scene.add(m);
  }
  begin() { this.n = 0; }
  // like push + vel + data, everything comes from A. Returns false when the pool is full
  put() {
    if (this.n >= this.cap) return false; const i = this.n++, M = this.M, V = this.V, D = this.D; let o = i * 16; const c = A[3], s = A[4], sx = A[5], sz = A[7];
    M[o] = c * sx; M[o + 1] = 0; M[o + 2] = -s * sx; M[o + 4] = 0; M[o + 5] = A[6]; M[o + 6] = 0; M[o + 8] = s * sz; M[o + 9] = -A[8] * sz; M[o + 10] = c * sz; M[o + 12] = A[0]; M[o + 13] = A[1]; M[o + 14] = A[2]; M[o + 15] = 1;
    if (V) { o = i * 3; V[o] = A[9]; V[o + 1] = A[10]; V[o + 2] = A[11]; } if (D) { o = i * 4; D[o] = A[12]; D[o + 1] = A[13]; D[o + 2] = A[14]; D[o + 3] = A[15]; } return true;
  }
  // yaw c/s = cos/sin; scale sx,sy,sz; k = rise per metre towards the nose (-z), for cars on a slope; returns instance index or -1 when full
  push(x, y, z, c, s, sx, sy, sz, k = 0) {
    if (this.n >= this.cap) return -1; const i = this.n++, M = this.M, o = i * 16;
    M[o] = c * sx; M[o + 1] = 0; M[o + 2] = -s * sx; M[o + 4] = 0; M[o + 5] = sy; M[o + 6] = 0; M[o + 8] = s * sz; M[o + 9] = -k * sz; M[o + 10] = c * sz; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1; return i;
  }
  vel(i, x, y, z) { const V = this.V, o = i * 3; V[o] = x; V[o + 1] = y; V[o + 2] = z; }
  data(i, a, b, c, d) { const D = this.D, o = i * 4; D[o] = a; D[o + 1] = b; D[o + 2] = c; D[o + 3] = d; }
  end() {
    const m = this.mesh, n = this.n; m.count = n; m.visible = n > 0; if (!n) return;
    for (let j = 0; j < this.attrs.length; j++) { const q = this.attrs[j], a = q[0], r = q[1], k = q[2]; r.start = 0; r.count = n * k; a.needsUpdate = true; }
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
