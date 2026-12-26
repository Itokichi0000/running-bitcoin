// ---------------------------------------------------------------------------
// What nobody can ever see does not have to lie in memory. He runs in one direction and never looks back: of every post, tile, twig and stud the half that looks forward along the canal is never in a picture.
//   dropUnseen(g, { area, X, Y })   g = GeoBuilder in the frame of a chunk (x of the world, y height, -z along the canal), before geometry(): takes out the small triangles that turn their back to every
//                                   place the camera can be at (|x| < X, height up to Y, and the same below the water: the mirror), then the points nobody uses any more. -> share of the points that is left
// Large triangles stay (area, m2): walls and roofs are also looked at by the reflection probes, which look round in all directions. Only for meshes that throw no shadow of their own: in both zones the far version does that.
// ---------------------------------------------------------------------------
export function dropUnseen(g, { area = 1.1, X = 6.5, Y = 14 } = {}) {
  const P = g.P.a, I = g.I.a, nI = g.I.n, nV = g.verts; let w = 0; const lim = area * 2;
  for (let q = 0; q < nI; q += 3) {
    const a = I[q] * 3, b = I[q + 1] * 3, c = I[q + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue;
    if (l < lim && nz <= 0) {
      // the camera stands at +z of the thing, at least .4 of the sideways distance away (his lens is never wider than 112 degrees)
      const h = Math.max(ny * (Y - ay), ny * (-Y - ay)), s = Math.max(nx * (X - ax) + nz * .4 * Math.abs(X - ax), nx * (-X - ax) + nz * .4 * Math.abs(X + ax)); if (h + s < -l * .05) continue; }
    I[w] = I[q]; I[w + 1] = I[q + 1]; I[w + 2] = I[q + 2]; w += 3; }
  g.I.n = w;
  const to = new Int32Array(nV).fill(-1); for (let q = 0; q < w; q++) to[I[q]] = 0; let n = 0; const part = [[g.P, 3], [g.N, 4], [g.U, 2], [g.C, 4], [g.M, 4]];
  for (let i = 0; i < nV; i++) { if (to[i] < 0) continue; to[i] = n; if (n !== i) for (const [B, k] of part) for (let j = 0; j < k; j++) B.a[n * k + j] = B.a[i * k + j]; n++; }
  for (const [B, k] of part) B.n = n * k; for (let q = 0; q < w; q++) I[q] = to[I[q]]; return n / Math.max(1, nV);
}
