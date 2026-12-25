// Geometry helpers shared by track.js, tunnel*.js and bridge.js (owner: tunnel).
// All of them push into a GeoBuilder with its current sticky surface state.
import { signUV } from './signs.js';

// Rectangular member between two arbitrary points. w = width across, h = depth along `up`. The two end caps are open unless caps.
export function beam(g, a, b, w, h, { up = [0, 1, 0], caps = false, skip = '' } = {}) {
  let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const L = Math.hypot(dx, dy, dz) || 1e-6; dx /= L; dy /= L; dz /= L;
  let rx = dy * up[2] - dz * up[1], ry = dz * up[0] - dx * up[2], rz = dx * up[1] - dy * up[0]; let l = Math.hypot(rx, ry, rz);
  if (l < 1e-4) { rx = 1; ry = 0; rz = 0; l = 1; } rx /= l; ry /= l; rz /= l;                      // right = d x up
  const ux = ry * dz - rz * dy, uy = rz * dx - rx * dz, uz = rx * dy - ry * dx;                     // true up = r x d
  const W = w / 2, H = h / 2, P = (p, s, t) => [p[0] + rx * W * s + ux * H * t, p[1] + ry * W * s + uy * H * t, p[2] + rz * W * s + uz * H * t];
  const face = (s0, t0, s1, t1) => g.quad(P(a, s0, t0), P(b, s0, t0), P(b, s1, t1), P(a, s1, t1));
  if (!skip.includes('r')) face(1, -1, 1, 1);
  if (!skip.includes('u')) face(1, 1, -1, 1);
  if (!skip.includes('l')) face(-1, 1, -1, -1);
  if (!skip.includes('d')) face(-1, -1, 1, -1);
  if (caps) { g.quad(P(a, -1, -1), P(a, 1, -1), P(a, 1, 1), P(a, -1, 1)); g.quad(P(b, 1, -1), P(b, -1, -1), P(b, -1, 1), P(b, 1, 1)); }
  return g;
}

// Vault / arch strip along z: prof = [[x,y,nx,ny,ao?],...] (normals given). u runs along the tunnel (courses follow it), v around the arc.
export function vault(g, prof, z0, z1, { segs = 1, swap = true, uv0 = 0 } = {}) {
  let v = 0; const rows = []; const L = Math.abs(z1 - z0);
  for (let i = 0; i < prof.length; i++) { const p = prof[i]; if (i) v += Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]); const r = [];
    for (let k = 0; k <= segs; k++) { const z = z0 + (z1 - z0) * k / segs, u = uv0 + L * k / segs; r.push(g.v(p[0], p[1], z, p[2], p[3], 0, swap ? u : v, swap ? v : u, p[4] ?? 1)); } rows.push(r); }
  // winding from the sign of (edge x normal)
  for (let i = 0; i < rows.length - 1; i++) { const p = prof[i], q = prof[i + 1], ex = q[0] - p[0], ey = q[1] - p[1], nx = p[2] + q[2], ny = p[3] + q[3];
    const s = (ex * ny - ey * nx) * (z1 < z0 ? 1 : -1);
    for (let k = 0; k < segs; k++) { const a = rows[i][k], b = rows[i + 1][k], c = rows[i + 1][k + 1], d = rows[i][k + 1]; s > 0 ? g.tri(a, b, c).tri(a, c, d) : g.tri(a, c, b).tri(a, d, c); } }
  return g;
}
// Same between two different sections of equal point count (splayed reveals, funnels). Winding from the normals of A.
export function splay(g, A, zA, B, zB, aoA = 1, aoB = 1) {
  const a = [], b = []; let v = 0; const L = Math.abs(zB - zA);
  for (let i = 0; i < A.length; i++) { const p = A[i], q = B[i]; if (i) v += Math.hypot(p[0] - A[i - 1][0], p[1] - A[i - 1][1]); const k = Math.hypot(p[0] - q[0], p[1] - q[1]) / L, l = Math.hypot(1, k); a.push(g.v(p[0], p[1], zA, p[2] / l, p[3] / l, k / l, 0, v, aoA)); b.push(g.v(q[0], q[1], zB, p[2] / l, p[3] / l, k / l, L, v, aoB)); }
  for (let i = 0; i < A.length - 1; i++) { const p = A[i], q = A[i + 1], s = ((q[0] - p[0]) * (p[3] + q[3]) - (q[1] - p[1]) * (p[2] + q[2])) * (zB < zA ? 1 : -1); s > 0 ? g.tri(a[i], a[i + 1], b[i + 1]).tri(a[i], b[i + 1], b[i]) : g.tri(a[i], b[i + 1], a[i + 1]).tri(a[i], b[i], b[i + 1]); }
  return g;
}
// Flat ring band between two profiles of equal length at depth z, facing dir (+1 towards the camera)
export function band(g, A, B, z, dir = 1, aoA = 1, aoB = 1) {
  const ia = [], ib = []; for (let i = 0; i < A.length; i++) { ia.push(g.v(A[i][0], A[i][1], z, 0, 0, dir, A[i][0], A[i][1], aoA)); ib.push(g.v(B[i][0], B[i][1], z, 0, 0, dir, B[i][0], B[i][1], aoB)); }
  for (let i = 0; i < A.length - 1; i++) { const a = A[i], b = A[i + 1], c = B[i + 1]; const s = ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * dir;
    s > 0 ? g.tri(ia[i], ia[i + 1], ib[i + 1]).tri(ia[i], ib[i + 1], ib[i]) : g.tri(ia[i], ib[i + 1], ia[i + 1]).tri(ia[i], ib[i], ib[i + 1]); }
  return g;
}

// Half-ellipse tunnel section with vertical walls: from (a, yb) up over the crown to (-a, yb). Normals point inward.
// off > 0 shrinks the section (towards the inside).
export function tunnelProfile(a, spring, crown, yb, n = 36, off = 0, ao = null) {
  const A = a - off, B = crown - spring - off, p = []; const f = ao || (() => 1);
  p.push([A, yb, -1, 0, f(A, yb)]); if (spring - yb > 1.5) p.push([A, yb + 1.2, -1, 0, f(A, yb + 1.2)]);
  for (let i = 0; i <= n; i++) { const t = i / n * Math.PI, c = Math.cos(t), s = Math.sin(t); let nx = -c / A, ny = -s / B; const l = Math.hypot(nx, ny); p.push([A * c, spring + B * s, nx / l, ny / l, f(A * c, spring + B * s)]); }
  if (spring - yb > 1.5) p.push([-A, yb + 1.2, 1, 0, f(A, yb + 1.2)]); p.push([-A, yb, 1, 0, f(A, yb)]); return p;
}
export const profX = (a, spring, crown, y) => y <= spring ? a : a * Math.sqrt(Math.max(0, 1 - ((y - spring) / (crown - spring)) ** 2));

// Pointed (gothic) arch opening: polyline from (cx+w, y0) up over the apex down to (cx-w, y0). h = rise above the springing.
export function pointedArch(cx, w, y0, spring, h, n = 10, off = 0) {
  const c = (h * h - w * w) / (2 * w), R = w + c + off, th = Math.acos(Math.min(1, c / R)), p = [[cx + w + off, y0]];
  for (let i = 0; i <= n; i++) { const t = th * i / n; p.push([cx - c + R * Math.cos(t), spring + R * Math.sin(t)]); }
  for (let i = n - 1; i >= 0; i--) { const t = th * i / n; p.push([cx + c - R * Math.cos(t), spring + R * Math.sin(t)]); }
  p.push([cx - w - off, y0]); return p;
}
// extrude a 2D polyline between two depths with inward normals computed from the segments (arch soffits)
export function soffit(g, pts, z0, z1, { segs = 1, flip = 1, crease = .8, ao = null } = {}) {
  const n = pts.length, en = []; for (let i = 0; i < n - 1; i++) { const ex = pts[i + 1][0] - pts[i][0], ey = pts[i + 1][1] - pts[i][1], l = Math.hypot(ex, ey) || 1; en.push([-ey / l * flip, ex / l * flip]); }
  let v = 0; for (let i = 0; i < n - 1; i++) { const e = en[i], a = en[i - 1] || e, b = en[i + 1] || e; const sm = q => { const d = q[0] * e[0] + q[1] * e[1]; if (d < crease) return e; const x = q[0] + e[0], y = q[1] + e[1], l = Math.hypot(x, y); return [x / l, y / l]; };
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); const n0 = sm(a), n1 = sm(b);
    const save = v; const f = ao || (() => 1); vault2(g, [[pts[i][0], pts[i][1], n0[0], n0[1], f(pts[i])], [pts[i + 1][0], pts[i + 1][1], n1[0], n1[1], f(pts[i + 1])]], z0, z1, segs, save); v += l; }
  return g;
}
function vault2(g, p, z0, z1, segs, v0) { const l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), L = Math.abs(z1 - z0); const R = [0, 1].map(i => { const r = []; for (let k = 0; k <= segs; k++) r.push(g.v(p[i][0], p[i][1], z0 + (z1 - z0) * k / segs, p[i][2], p[i][3], 0, L * k / segs, v0 + i * l, p[i][4])); return r; });
  const ex = p[1][0] - p[0][0], ey = p[1][1] - p[0][1], s = (ex * p[0][3] - ey * p[0][2]) * (z1 < z0 ? 1 : -1);
  for (let k = 0; k < segs; k++) { const a = R[0][k], b = R[1][k], c = R[1][k + 1], d = R[0][k + 1]; s > 0 ? g.tri(a, b, c).tri(a, c, d) : g.tri(a, c, b).tri(a, d, c); } }

// small 4-sided pyramid rivet on a face with normal axis 'z+' | 'x+' | 'x-'
export function rivet(g, x, y, z, r = .03, h = .018, ax = 'z') {
  const s = [[-r, -r], [r, -r], [r, r], [-r, r]]; const P = ([a, b], k) => ax === 'z' ? [x + a * k, y + b * k, z + (k < .9 ? h : 0)] : ax === 'x' ? [x + (k < .9 ? h : 0), y + b * k, z - a * k] : [x - (k < .9 ? h : 0), y + b * k, z + a * k];
  for (let i = 0; i < 4; i++) { const a = s[i], b = s[(i + 1) % 4]; g.quad(P(a, 1), P(b, 1), P(b, .5), P(a, .5)); }
  g.quad(P(s[0], .5), P(s[1], .5), P(s[2], .5), P(s[3], .5)); return g;
}
export function rivetLine(g, x, y0, y1, z, step = .2, r = .028, ax = 'z') { for (let y = y0; y <= y1 + 1e-4; y += step) rivet(g, x, y, z, r, r * .6, ax); return g; }

// signage quads. facing +z / +x / -x ; centre (x,y,z), size w,h
export function signZ(g, name, x, y, z, w, h) { return g.quad([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], { uv: signUV(name) }); }
export function signX(g, name, x, y, z, w, h, dir) { const a = w / 2 * dir; return g.quad([x, y - h / 2, z + a], [x, y - h / 2, z - a], [x, y + h / 2, z - a], [x, y + h / 2, z + a], { uv: signUV(name) }); }
// plain quad facing +x (dir 1) or -x (dir -1), uv 0..1 or metres
export function quadX(g, x, y0, y1, zNear, zFar, dir, opt) { return dir > 0 ? g.quad([x, y0, zNear], [x, y0, zFar], [x, y1, zFar], [x, y1, zNear], opt) : g.quad([x, y0, zFar], [x, y0, zNear], [x, y1, zNear], [x, y1, zFar], opt); }
