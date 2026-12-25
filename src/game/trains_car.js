// ---------------------------------------------------------------------------
// Procedural metro car geometry. Car space: x centred, y 0 = rail head, near end z = 0, far end z = -CAR_LEN.
//   bodyNear(v) one of 5 roof variants | cab() front module | bellows() gap module | bodyFar(), cabFar() LODs | proxy(v) shadow casters
// ---------------------------------------------------------------------------
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { TRAIN } from '../config.js';
import { makeRng } from '../util.js';
import { TS } from './trains_mat.js';

const R = TRAIN.ROOF_Y, W = TRAIN.WIDTH / 2, L = TRAIN.CAR_LEN, GAP = TRAIN.CAR_GAP;
const CX = 1.02, CR = .022, RX = W - CX, RY = .46, SY = R - CR - RY;      // flat crown half width, crown drop, shoulder ellipse, shoulder base
const ROOF_T = '#dfe2ee', SIDE_T = '#efe6d8', DARK = '#17191c', RUB = '#121315';
export const NV = 5;

// ---- helpers ----------------------------------------------------------------
// Sweep a polyline of [x,y,nx,ny,ao] (clockwise seen from +z: left -> over the top -> right) along z; null breaks smoothing.
function skin(g, pts, zA, zB, a0 = 1, a1 = 1, uOff = 0) {
  let p = null, i0 = 0, i1 = 0, u = uOff;
  for (const q of pts) { if (!q) { p = null; continue; } if (p) u += Math.hypot(q[0] - p[0], q[1] - p[1]); const a = q[4] ?? 1; const j0 = g.v(q[0], q[1], zA, q[2], q[3], 0, u, -zA, a * a0), j1 = g.v(q[0], q[1], zB, q[2], q[3], 0, u, -zB, a * a1); if (p) g.tri(i0, j0, j1).tri(i0, j1, i1); p = q; i0 = j0; i1 = j1; }
}
const crownY = x => R - CR * (x / CX) ** 2;
const shoulder = (th, s, d = 0) => { const c = Math.cos(th), k = Math.sin(th); let nx = c / RX, ny = k / RY; const l = Math.hypot(nx, ny); nx /= l; ny /= l; return [s * (CX + RX * c + nx * d), SY + RY * k + ny * d, s * nx, ny]; };
// whole body outline from bottom-left over the roof to bottom-right, offset by d
function outline(d = 0, seg = 6, y0 = .95) {
  const o = [[-W - d, y0, -1, 0]]; for (let i = 0; i <= seg; i++) o.push(shoulder(i / seg * Math.PI / 2, -1, d)); o.push([-.5, crownY(.5) + d, -.02, 1], [0, R + d, 0, 1], [.5, crownY(.5) + d, .02, 1]); for (let i = seg; i >= 0; i--) o.push(shoulder(i / seg * Math.PI / 2, 1, d)); o.push([W + d, y0, 1, 0]); return o;
}
// ring between two outlines (same point count) at different z, facing +z (dir 1) or -z (dir -1); normals tilt from outline normal by k (0 = pure z)
function ring(g, A, zA, B, zB, kA, kB, dir = 1) {
  const f = (p, z, k) => g.v(p[0], p[1], z, p[2] * k, p[3] * k, dir * (1 - k), p[0], p[1]); let a0 = f(A[0], zA, kA), b0 = f(B[0], zB, kB);
  for (let i = 1; i < A.length; i++) { const a1 = f(A[i], zA, kA), b1 = f(B[i], zB, kB); dir > 0 ? g.tri(a0, b0, b1).tri(a0, b1, a1) : g.tri(a0, b1, b0).tri(a0, a1, b1); a0 = a1; b0 = b1; }
}
// filled outline (fan around a low centre point)
function plate(g, O, z, dir = 1) { const c = g.v(0, 1.6, z, 0, 0, dir, 0, 1.6); const id = O.map(p => g.v(p[0], p[1], z, 0, 0, dir, p[0], p[1])); id.push(id[0]); for (let i = 0; i < id.length - 1; i++) dir > 0 ? g.tri(c, id[i + 1], id[i]) : g.tri(c, id[i], id[i + 1]); }
// rounded rectangle, CCW: [x, y, nx, ny]
function rrect(w, h, r, seg = 3) { const o = [], a = w / 2 - r, b = h / 2 - r; for (const [sx, sy, t] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]]) for (let i = 0; i <= seg; i++) { const q = (t + i / seg * 90) * Math.PI / 180, c = Math.cos(q), s = Math.sin(q); o.push([sx * a + c * r, sy * b + s * r, c, s]); } return o; }
// Rounded plate / box growing along local +y from y0: base outline in xz, soft top edge
export function softBox(g, x, y0, z, lx, h, lz, rc = .05, rt = .04, seg = 2, cs = 2) {
  rt = Math.min(rt, h); const O = rrect(lx, lz, rc, cs), n = O.length; let pr = null;
  const row = (y, inset, ny, ao) => O.map(p => g.v(x + p[0] - p[2] * inset, y, z - (p[1] - p[3] * inset), p[2] * (1 - ny), ny, -p[3] * (1 - ny), x + p[0], p[1] + y, ao));
  const link = r => { if (pr) for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri(pr[i], pr[j], r[j]).tri(pr[i], r[j], r[i]); } pr = r; };
  link(row(y0, 0, 0, .5)); if (h > rt) link(row(y0 + h - rt, 0, 0, 1)); for (let k = 1; k <= seg; k++) { const a = k / seg * Math.PI / 2; link(row(y0 + h - rt + rt * Math.sin(a), rt * (1 - Math.cos(a)), Math.sin(a) ** 2, 1)); }
  const t = row(y0 + h, rt, 1, 1); for (let i = 1; i < n - 1; i++) g.tri(t[0], t[i], t[i + 1]);
}
// Framed pane in the local xy plane, facing +z: gasket ring (surface state cb) + glass fan recessed by `rec`
function pane(g, cx, cy, w, h, rc, rec, lip, frame, glass, seg = 3, m = .035) {
  const A = rrect(w + m * 2, h + m * 2, rc + m, seg), B = rrect(w + m * .7, h + m * .7, rc + m * .4, seg), C = rrect(w, h, rc, seg), n = A.length; frame(g);
  const row = (O, z, k, ao) => O.map(p => g.v(cx + p[0], cy + p[1], z, p[2] * k, p[3] * k, 1, p[0], p[1], ao)); const a0 = row(A, 0, .9, .8), a = row(A, lip, .5, 1), b = row(B, lip, -.25, 1), c = row(C, -rec, -.9, .55);
  const lk = (p, q) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri(p[i], p[j], q[j]).tri(p[i], q[j], q[i]); } }; lk(a0, a); lk(a, b); lk(b, c);
  glass(g); const e = C.map(p => g.v(cx + p[0], cy + p[1], -rec, 0, 0, 1, p[0], p[1])); for (let i = 1; i < n - 1; i++) g.tri(e[0], e[i], e[i + 1]);
}
const glassPax = g => g.set(TS.WINDOW, '#fff', { emit: .62 }), gasket = g => g.set(SURF.RUBBER, RUB, { rough: -.2 });

// ---- roof ---------------------------------------------------------------------
// variants: rib positions ('s' single, 'd' double seams), equipment
const VAR = [
  { ribs: [.13, .39, .65, .91], dbl: false, fans: [4.7, 12.4], ac: [[2.0, 2.4], [9.2, 2.2]], puck: [7.6, 15.6], hatch: [] },
  { ribs: [.34, .82], dbl: true, rects: [[5.2, .62, 1.0], [11.9, .62, 1.0]], ac: [], puck: [1.7], hatch: [8.6] },
  { ribs: [.13, .39, .65, .91], dbl: false, vents: [[8.6, 1.16, 3.1]], ac: [[5.0, 3.0], [12.0, 3.0]], puck: [2.2, 15.2], hatch: [] },
  { ribs: [0, .30, .60, .90], dbl: false, rects: [], ac: [[13.6, 2.2]], puck: [3.2], hatch: [4.6, 12.6], conduit: true },
  { ribs: [.50], dbl: true, vents: [[4.4, .92, 1.7], [12.8, .92, 1.7]], ac: [[8.6, 3.4]], puck: [8.6], hatch: [], grooves: [.16, .80] },
];
function ribList(v) { const o = []; for (const x of v.ribs) for (const s of x ? [-1, 1] : [1]) if (v.dbl) o.push(s * x - .034, s * x + .034); else o.push(s * x); return o.sort((a, b) => a - b); }
function roofSection(g, v, zA, zB, ribs, a0, a1, seed) {
  const pts = []; for (let i = 0; i <= 7; i++) { const p = shoulder(i / 7 * Math.PI / 2, -1); pts.push(p); } const xs = [];
  const flat = (x, ao = 1) => xs.push([x, crownY(x), 2 * CR * x / CX / CX, 1, ao]);
  if (ribs) for (let i = 0; i < ribs.length; i++) { const x = ribs[i], l = ribs[i - 1] ?? -9, r = ribs[i + 1] ?? 9; if (x - l > .15) flat(x - .045); flat(x - .010, .4); xs.push(null); flat(x + .010, .4); if (r - x > .15) flat(x + .045); }
  else flat(0);
  g.set(TS.ROOF, ROOF_T, { seed }); skin(g, [...pts, ...xs, ...pts.slice().reverse().map(p => [-p[0], p[1], -p[2], p[3], 1])], zA, zB, a0, a1);
  if (!ribs) return;
  // raised seams: half-round tops catch the sun, separate surface so they can be rougher / brighter than the sheet
  g.set(TS.STEEL, '#d2cfc6', { rough: .20, seed: seed + 40 });
  for (const x of ribs) { const y = crownY(x) - .002, P = []; for (let i = 0; i <= 4; i++) { const t = Math.PI * (1 - i / 4), c = Math.cos(t), s = Math.sin(t); P.push([x + c * .0115, y + s * .019, c * .85, s * .9 + .1, i === 0 || i === 4 ? .5 : 1]); } skin(g, P, zA - .03, zB + .03); for (const [z, d, ze] of [[zA - .03, 1, zA], [zB + .03, -1, zB]]) { const c = g.v(x, y, ze, 0, .4, d, 0, 0); const id = P.map(p => g.v(p[0], p[1], z, p[2] * .5, p[3] * .5, d * .8, 0, 0)); for (let i = 0; i < 4; i++) d > 0 ? g.tri(c, id[i + 1], id[i]) : g.tri(c, id[i], id[i + 1]); } }
  if (v.grooves) { g.set(SURF.RUBBER, '#0c0d0f'); for (const s of [-1, 1]) for (const q of v.grooves) for (const o of [0, .035]) { const x = s * (q + o); g.quad([x - .006, crownY(x) + .0015, zA - .02], [x + .006, crownY(x) + .0015, zA - .02], [x + .006, crownY(x) + .0015, zB + .02], [x - .006, crownY(x) + .0015, zB + .02]); } }
}
// run fn in a frame sitting on the shoulder at angle th (radians from horizontal), local y = surface normal
function onShoulder(g, s, th, fn) { const p = shoulder(th, s); g.push().translate(p[0], p[1], 0).rotateZ(-Math.atan2(p[2], p[3])); fn(); g.pop(); }
function roof(g, v, k) {
  const ribs = ribList(v), cut = []; for (const u of v.fans || []) cut.push([u - 1.12, u + 1.12]); for (const [u, , l] of v.vents || []) cut.push([u - l / 2 - .12, u + l / 2 + .12]); cut.sort((a, b) => a[0] - b[0]);
  // sections: ribbed runs separated by flat equipment panels; darkened ends under the lips
  let u = 0; const sec = (a, b, r, s) => { const e0 = a < .01, e1 = b > L - .01; if (e0) { roofSection(g, v, -a, -a - .3, null, .35, 1, s); a += .3; } let bb = b; if (e1) bb -= .3; roofSection(g, v, -a, -bb, r, 1, 1, s); if (e1) roofSection(g, v, -bb, -b, null, 1, .35, s); };
  cut.forEach(([a, b], i) => { sec(u, a, ribs, k * 50 + i * 9); roofSection(g, v, -a, -b, null, 1, 1, k * 50 + 100 + i * 7); u = b; }); sec(u, L, ribs, k * 50 + 30);
  // transverse sheet joints
  g.set(SURF.RUBBER, '#24262a'); for (const j of [.3, ...cut.flat(), L - .3, ...(cut.length ? [] : [L / 2])]) { const O = outline(.0015, 5, SY).slice(1, -1); skin(g, O, -j + .005, -j - .005); }
  // equipment ------------------------------------------------------------------
  for (const c of v.fans || []) { g.set(TS.STEEL, '#d0d2d8', { seed: 9 }); const y = R - .004; for (const o of [-.53, .53]) { const n = 22, z = -c + o; // grille disc + pressed steel collar
      g.set(TS.FAN, '#fff', { seed: 20 + o * 10 }); const ce = g.v(0, y + .006, z, 0, 1, 0, 0, 0), id = []; for (let i = 0; i <= n; i++) { const t = i / n * 6.28319; id.push(g.v(Math.cos(t) * .455, y + .006, z - Math.sin(t) * .455, 0, 1, 0, Math.cos(t) * .455, -Math.sin(t) * .455)); } for (let i = 0; i < n; i++) g.tri(ce, id[i], id[i + 1]);
      g.set(TS.STEEL, '#9a9ca2', { rough: .12 }); const rg = [[.446, .007, -1, .6], [.452, .012, 0, 1], [.466, .011, .4, 1], [.482, -.004, 1, .9]]; let pr = null; for (const [r, h, nr, ny] of rg) { const q = []; for (let i = 0; i <= n; i++) { const t = i / n * 6.28319, C = Math.cos(t), S = -Math.sin(t); q.push(g.v(C * r, y + h, z + S * r, C * nr, ny, S * nr, r * t, r)); } if (pr) for (let i = 0; i < n; i++) g.tri(pr[i], q[i], q[i + 1]).tri(pr[i], q[i + 1], pr[i + 1]); pr = q; } }
    g.set(SURF.RUBBER, '#26282c'); for (const s of [-1, 1]) g.box(s * .86 - .012, R - .02, -c - 1.0, s * .86 + .012, crownY(.86) + .004, -c + 1.0, { skip: '-y' }); }
  for (const [c, w, l] of v.vents || []) { g.set(TS.STEEL, '#d6d8de', { rough: .05, seed: 60 }); const b = .035, y = R + .012; const F = (x0, z0, x1, z1) => g.box(x0, R - .03, z0, x1, y + .008, z1, { skip: '-y' }); F(-w / 2 - b, -c - l / 2 - b, -w / 2, -c + l / 2 + b); F(w / 2, -c - l / 2 - b, w / 2 + b, -c + l / 2 + b); F(-w / 2, -c + l / 2, w / 2, -c + l / 2 + b); F(-w / 2, -c - l / 2 - b, w / 2, -c - l / 2); F(-w / 2, -c - .02, w / 2, -c + .02);
    g.set(TS.VENT, '#fff'); g.quad([-w / 2, y - .006, -c + l / 2], [w / 2, y - .006, -c + l / 2], [w / 2, y - .006, -c - l / 2], [-w / 2, y - .006, -c - l / 2], { uv: [0, 0, w, l] }); }
  for (const [c, w, l] of v.rects || []) { g.set(TS.VENT, '#8a8c92'); const y = R + .006; g.quad([-w / 2, y, -c + l / 2], [w / 2, y, -c + l / 2], [w / 2, y, -c - l / 2], [-w / 2, y, -c - l / 2], { uv: [0, 0, w, l] }); g.set(SURF.RUBBER, '#1e2024'); const f = .022; for (const s of [-1, 1]) { g.box(s * w / 2 - f / 2, R - .02, -c - l / 2, s * w / 2 + f / 2, y + .010, -c + l / 2, { skip: '-y' }); g.box(-w / 2, R - .02, -c + s * l / 2 - f / 2, w / 2, y + .010, -c + s * l / 2 + f / 2, { skip: '-y' }); } }
  for (const c of v.hatch) { g.set(TS.STEEL, '#cfd2da', { rough: .1, seed: 77 }); softBox(g, 0, crownY(.2) - .004, -c, v.ribs[0] ? .5 : .42, .018, .86, .05, .012, 1); g.set(SURF.STEEL_BRUSHED, '#55575c'); for (const s of [-1, 1]) for (const t of [-1, 1]) g.cyl([s * .17, R + .012, -c + t * .36], [s * .17, R + .024, -c + t * .36], .018, .014, 6); }
  for (const c of v.puck) { const x = v.puck.length > 1 && c > 10 ? .26 : 0; g.push().translate(x, crownY(x) - .004, -c); g.set(TS.PAINT, '#1b1d20', { rough: -.1 }).lathe([[.15, 0], [.148, .012], [.11, .024], [.10, .044], [.07, .054], [0, .056]], 14); g.set(TS.STEEL, '#c9cace').lathe([[.17, 0], [.17, .008], [.15, .010]], 14); g.pop(); }
  for (const s of [-1, 1]) {
    // grab / lifting blocks along both edges
    for (let i = 0, q = 1.0 + (k % 2) * .5; q < L - .6; q += 2.15, i++) { if ((v.ac || []).some(([c, l]) => Math.abs(q - c) < l / 2 + .25)) continue; onShoulder(g, s, 1.27, () => { g.set(TS.STEEL, '#c4c6cc', { rough: .1 }); softBox(g, 0, -.012, -q, .15, .022, .34, .03, .01, 1, 1); g.set(SURF.RUBBER, '#1c1e21', { rough: -.25 }); softBox(g, 0, 0, -q, .085, .062, .22, .03, .03, 2, 2); }); }
    // roof-edge air-conditioning housings and low ducts
    for (const [c, l] of v.ac || []) onShoulder(g, s, 1.19, () => { g.set(TS.PAINT, '#6c6e70', { rough: -.05 }); softBox(g, 0, -.05, -c, .40, .075, l + .16, .05, .02, 1, 1); g.set(TS.STEEL, '#fff8ea', { rough: .12, seed: 33 }); softBox(g, 0, 0, -c, .31, .135, l, .07, .06, 3, 2); g.set(SURF.RUBBER, '#17191c', { ao: .7 }); for (let q = -l / 2 + .2; q < l / 2 - .15; q += .11) g.box(-.158, .035, -c + q, .158, .085, -c + q + .05, { skip: '-y+y+z-z' }); g.set(SURF.STEEL_BRUSHED, '#4a4c50'); for (const t of [-.5, .5]) g.box(-.165, 0, -c + t * l * .55 - .012, .165, .139, -c + t * l * .55 + .012, { skip: '-y' }); });
    if (v.conduit) onShoulder(g, s, 1.36, () => { g.set(SURF.STEEL_BRUSHED, '#8d8f94'); g.cyl([0, .02, -.5], [0, .02, -11.8], .017, .017, 6, { caps: false }); for (let q = .9; q < 11.8; q += 1.3) g.box(-.03, 0, -q - .02, .03, .042, -q + .02, { skip: '-y' }); });
    // gutter + continuous seam at the shoulder
    g.set(TS.STEEL, '#fffdf6', { rough: .14, seed: 12 }); const half = (th, r) => { const c = shoulder(th, s), P = []; const a = Math.atan2(c[3], c[2]); for (let i = 0; i <= 4; i++) { const t = a + (s > 0 ? 1 : 1) * (Math.PI / 2 - i / 4 * Math.PI); P.push([c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r, Math.cos(t), Math.sin(t), i % 4 ? 1 : .5]); } skin(g, P, 0, -L); }; half(0.07, .021); half(1.47, .013);
    g.set(SURF.RUBBER, '#0c0d0f'); { const x = s * (W + .001); s > 0 ? g.quad([x, SY - .012, 0], [x, SY - .012, -L], [x, SY + .012, -L], [x, SY + .012, 0]) : g.quad([x, SY - .012, -L], [x, SY - .012, 0], [x, SY + .012, 0], [x, SY + .012, -L]); }
  }
}

// ---- side walls (built for +x, mirrored for -x) -----------------------------------
const DOORS = [3.0, 8.6, 14.2], DH = .68, PANES = [[.5, 1.7], [4.25, 5.70], [5.80, 7.25], [9.95, 11.40], [11.50, 12.95], [15.5, 16.7]], WY0 = 1.95, WY1 = 2.82;
function side(g, mir) {
  g.push(); if (mir) g.scale(-1, 1, 1); const q = (u0, u1, y0, y1, d = 0, o) => g.quad([W - d, y0, -u0], [W - d, y0, -u1], [W - d, y1, -u1], [W - d, y1, -u0], o); const uv = mir ? [1, 0, 0, 1] : [0, 0, 1, 1];
  const steel = (s = 0) => g.set(TS.STEEL, SIDE_T, { rough: .04, seed: s + (mir ? 90 : 0) });
  // corrugated lower band between the doors
  const seg = [[0, DOORS[0] - DH - .04], ...DOORS.map((d, i) => [d + DH + .04, i < 2 ? DOORS[i + 1] - DH - .04 : L])];
  for (const [a, b] of seg) { const P = []; const n = 7, y0 = 1.0, p = .098; for (let i = n - 1; i >= 0; i--) { const y = y0 + i * p; P.push([W - .012, y + p * .97, .25, .9, .35], [W + .006, y + p * .80, .75, .62, .95], [W + .011, y + p * .52, 1, .05, 1], [W + .006, y + p * .25, .8, -.6, .8], [W - .012, y + p * .06, .25, -.9, .3], null); } g.set(TS.STEEL, '#fff6e6', { rough: .1, seed: 5 }); skin(g, P, -a, -b); g.set(SURF.RUBBER, '#0d0e10', { ao: .5 }); q(a, b, .95, 1.70, .013); }
  // coloured line stripe with bright trims
  for (const [a, b] of seg) { g.set(TS.STRIPE, '#fff', { emit: .05 }); q(a, b, 1.735, 1.815, -.004); steel(3); q(a, b, 1.70, 1.735); q(a, b, 1.815, 1.86); }
  // upper wall with window openings
  let u = 0; const cuts = [...PANES.map(p => [p[0], p[1], 0]), ...DOORS.map(d => [d - DH, d + DH, 1])].sort((a, b) => a[0] - b[0]); steel(17);
  cuts.forEach(([a, b, dr], i) => { steel(17 + i * 6); q(u, a, 1.86, SY, 0, { uvo: [u, 0] }); if (dr) q(a, b, 2.94, SY); else { q(a, b, 1.86, WY0, 0, { uvo: [a, 0] }); q(a, b, WY1, SY, 0, { uvo: [a, 0] }); } u = b; }); q(u, L, 1.86, SY, 0, { uvo: [u, 0] });
  // windows. local frame: x -> -z, y up, z -> +x
  g.push().translate(W, 0, 0).rotateY(Math.PI / 2);
  for (const [a, b] of PANES) pane(g, (a + b) / 2, (WY0 + WY1) / 2, b - a, WY1 - WY0, .075, .028, .006, gasket, glassPax);
  for (const d of DOORS) { // recessed double door
    const D = .034, y0 = .98, y1 = 2.94; g.set(SURF.RUBBER, '#0b0c0d', { ao: .5 }); g.quad([d - DH, y0, 0], [d - DH, y0, -D], [d - DH, y1, -D], [d - DH, y1, 0]).quad([d + DH, y0, -D], [d + DH, y0, 0], [d + DH, y1, 0], [d + DH, y1, -D]).quad([d - DH, y1, -D], [d + DH, y1, -D], [d + DH, y1, 0], [d - DH, y1, 0]);
    for (const s of [-1, 1]) { const x0 = s < 0 ? d - DH + .02 : d + .012, x1 = s < 0 ? d - .012 : d + DH - .02, c = (x0 + x1) / 2, w = .42, wy0 = 1.86, wy1 = 2.80; g.set(TS.STEEL, '#e2dacb', { rough: .02, seed: 70 + s }); const Q = (a, b, e, f, ao) => g.quad([a, e, -D], [b, e, -D], [b, f, -D], [a, f, -D], { ao, uvo: [a, e] }); Q(x0, x1, y0, 1.42, [.6, .6, 1, 1]); Q(x0, x1, 1.42, wy0); Q(x0, c - w / 2, wy0, wy1); Q(c + w / 2, x1, wy0, wy1); Q(x0, x1, wy1, y1, [1, 1, .55, .55]); g.push().translate(0, 0, -D); pane(g, c, (wy0 + wy1) / 2, w, wy1 - wy0, .075, .012, .006, gasket, glassPax, 3, .03); g.pop(); }
    g.set(SURF.RUBBER, '#0b0c0d'); g.box(d - .014, y0, -D, d + .014, y1, -D + .012, { skip: '-z-y+y' }); g.set(SURF.DIAMOND_PLATE, '#b9b2a2'); g.box(d - DH, y0 - .05, -.02, d + DH, y0, .03, { skip: '-z' }); g.set(SURF.LIGHT, '#ff9a2a', { emit: 2.2 }); g.box(d - .05, 2.985, 0, d + .05, 3.01, .012, { skip: '-z' }); }
  // destination signs above the two big windows
  for (const c of [5.75, 11.45]) { const w = 1.24, h = .181, y = 3.03, bx = mir ? c + w / 2 + .15 : c - w / 2 - .15; g.set(TS.PAINT, '#0d0e10', { rough: -.2 }); g.box(Math.min(c - w / 2, bx - .11) - .02, y - h / 2 - .018, 0, Math.max(c + w / 2, bx + .11) + .02, y + h / 2 + .018, .022, { skip: '-z' }); g.set(TS.LED, '#fff', { emit: 7 }); g.quad([c - w / 2, y - h / 2, .0235], [c + w / 2, y - h / 2, .0235], [c + w / 2, y + h / 2, .0235], [c - w / 2, y + h / 2, .0235], { uv }); g.set(TS.BULLET, '#fff', { emit: 5 }); g.quad([bx - .1, y - .1, .024], [bx + .1, y - .1, .024], [bx + .1, y + .1, .024], [bx - .1, y + .1, .024], { uv }); }
  g.set(TS.PLATE, '#fff', { emit: .1 }); for (const c of [1.1, 16.1]) g.quad([c - .17, 2.97, .003], [c + .17, 2.97, .003], [c + .17, 3.08, .003], [c - .17, 3.08, .003], { uv });
  g.set(SURF.GRILLE, '#6a6a6c', { ao: .8 }); for (const c of [3.95, 13.25]) g.quad([c - .17, 2.96, .002], [c + .17, 2.96, .002], [c + .17, 3.16, .002], [c - .17, 3.16, .002]); g.pop();
  // sill
  g.set(TS.STEEL, '#c4bdb0', { ao: .8 }); g.box(W - .06, .93, -L, W + .014, 1.0, 0, { skip: '-x' }); g.pop();
}
function under(g) {
  const r = makeRng(9); g.set(SURF.PAINTED_METAL, '#1d1e20', { ao: .45 }); g.box(-1.42, .84, -L + .1, 1.42, .95, -.1, { skip: '+y' });
  for (const s of [-1, 1]) { let u = 4.6; while (u < 12.2) { const l = r.range(.7, 1.7); g.set(r.chance(.5) ? SURF.PAINTED_METAL : SURF.RIVETED_STEEL, r.pick(['#2a2b2d', '#34332f', '#232629', '#3b3a36']), { ao: .7 }); const x1 = s * r.range(1.28, 1.38), x0 = s * .55, y0 = r.range(.3, .45); g.box(x0, y0, -u - l, x1, .86, -u, { skip: '+y', aoY: [.4, .8] }); if (r.chance(.5)) { g.set(SURF.GRILLE, '#3a3a3a', { ao: .7 }); const x = x1 + s * .004; s > 0 ? g.quad([x, y0 + .08, -u - .1], [x, y0 + .08, -u - l + .1], [x, .78, -u - l + .1], [x, .78, -u - .1]) : g.quad([x, y0 + .08, -u - l + .1], [x, y0 + .08, -u - .1], [x, .78, -u - .1], [x, .78, -u - l + .1]); } u += l + r.range(.12, .3); } g.set(SURF.RUBBER, '#1a1a1a', { ao: .6 }).cyl([s * .5, .5, -4.5], [s * .5, .5, -12.3], .045, .045, 5, { caps: false }); }
  for (const c of [2.75, 14.45]) for (const s of [-1, 1]) { // bogies
    g.set(SURF.PAINTED_METAL, '#2b2a28', { ao: .6 }); g.box(s * .98, .46, -c - 1.45, s * 1.16, .64, -c + 1.45, { skip: '' }); g.box(s * .95, .36, -c - .42, s * 1.2, .60, -c + .42); for (const a of [-1.02, 1.02]) { g.set(SURF.STEEL_BRUSHED, '#77716a', { ao: .7 }); g.cyl([s * .66, .42, -c + a], [s * .80, .42, -c + a], .42, .42, 14); g.set(SURF.PAINTED_METAL, '#1c1b1a', { ao: .7 }); g.cyl([s * .80, .42, -c + a], [s * .82, .42, -c + a], .33, .30, 12); g.box(s * .97, .31, -c + a - .14, s * 1.24, .55, -c + a + .14); } g.set(SURF.RUBBER, '#1d1c1b'); for (const a of [-.2, .2]) g.cyl([s * 1.07, .62, -c + a], [s * 1.07, .84, -c + a], .1, .1, 8, { caps: false }); g.set(SURF.WOOD_PLANK, '#6b5a48', { ao: .7 }); g.box(s * 1.18, .22, -c - .5, s * 1.30, .30, -c + .5); g.set(SURF.COPPER_PATINA, '#8a5a35', { ao: .8 }); g.box(s * 1.26, .16, -c - .14, s * 1.42, .20, -c + .14); }
}
function ends(g, front = true) { const O = outline(-.004, 5); g.set(SURF.PAINTED_METAL, '#1b1d20', { ao: .6 }); if (front) plate(g, O, -.015, 1); plate(g, O, -L + .015, -1); }

export function bodyNear(k) { const g = new GeoBuilder(); roof(g, VAR[k], k); side(g, false); side(g, true); under(g); ends(g); return g.geometry(); }

// ---- gap module: rubber lips hugging both car ends, accordion bellows between them (z -L .. -L-GAP) ----
export function bellows() {
  const g = new GeoBuilder(); const lip = (z0, z1) => { const A = outline(.004, 7), B = outline(.036, 7), C = outline(.046, 7); g.set(SURF.RUBBER, '#101113', { rough: -.28 }); ring(g, B, z0, A, z0 + .004, .5, .1, 1); ring(g, C, z0 - .02, B, z0, .95, .5, 1); skin(g, C, z0 - .02, z1 + .02); ring(g, C, z1 + .02, B, z1, .95, .5, -1); ring(g, B, z1, outline(-.10, 7), z1 - .002, .3, 0, -1); };
  lip(-L + .10, -L - .045); lip(-L - GAP + .045, -L - GAP - .10);
  // a thin bright retaining strip on each lip
  g.set(TS.STEEL, '#c8cad0', { rough: .1 }); skin(g, outline(.012, 7), -L + .135, -L + .10); skin(g, outline(.012, 7), -L - GAP - .10, -L - GAP - .135);
  const a = -L - .04, b = -L - GAP + .04, n = 6; g.set(SURF.RUBBER, '#1a1b1e', { ao: .55 }); let p = outline(-.10, 5), z = a; for (let i = 1; i <= n * 2; i++) { const q = outline(i % 2 ? -.045 : -.10, 5), zz = a + (b - a) * i / n / 2; for (let j = 0; j < p.length - 1; j++) { const s = i % 2 ? 1 : -1, N = m => [m[2], m[3], s * .8]; const v0 = g.v(p[j][0], p[j][1], z, ...N(p[j]), 0, 0, i % 2 ? .5 : 1), v1 = g.v(p[j + 1][0], p[j + 1][1], z, ...N(p[j + 1]), 0, 0, i % 2 ? .5 : 1), v2 = g.v(q[j + 1][0], q[j + 1][1], zz, ...N(q[j + 1]), 0, 0, i % 2 ? 1 : .5), v3 = g.v(q[j][0], q[j][1], zz, ...N(q[j]), 0, 0, i % 2 ? 1 : .5); g.tri(v0, v1, v2).tri(v0, v2, v3); } p = q; z = zz; }
  g.set(SURF.PAINTED_METAL, '#141517', { ao: .4 }).box(-1.3, .55, -L - GAP, 1.3, .95, -L); // drawbar shroud
  // little red/amber end markers at the shoulders
  for (const s of [-1, 1]) { g.set(SURF.PAINTED_METAL, '#202226'); const p = shoulder(1.05, s, .02); g.box(p[0] - .035, p[1] - .01, -L + .16, p[0] + .035, p[1] + .035, -L + .24); g.set(SURF.LIGHT, '#ff1a10', { emit: 7 }); g.box(p[0] - .025, p[1] + .0, -L + .24, p[0] + .025, p[1] + .028, -L + .25, { skip: '-z' }); }
  return g.geometry();
}

// ---- cab: painted cowl, mask, three windows, signs, lamps, plate, coupler -------------------------------
export function cab() {
  const g = new GeoBuilder(), O0 = outline(.014, 8, .93), O1 = outline(.004, 8, .935), O2 = outline(-.022, 8, .945), O3 = outline(-.06, 8, .96); const cowl = (r = -.12) => g.set(TS.PAINT, '#3d4852', { rough: r });
  cowl(); skin(g, O0, -.085, -.46); ring(g, O0, -.085, O1, -.035, 1, .75); ring(g, O1, -.035, O2, -.006, .75, .35); ring(g, O2, -.006, O3, 0, .35, 0); g.set(TS.STEEL, '#fffdf6', { rough: .12 }); skin(g, outline(.017, 8, .93), -.46, -.50); g.set(SURF.RUBBER, '#0c0d0f'); skin(g, outline(.009, 8, .93), -.50, -.525);
  cowl(-.05); plate(g, O3, 0, 1);
  // lower black apron
  g.set(TS.PAINT, '#121417', { rough: -.18 }); g.quad([-1.455, 1.0, .003], [1.455, 1.0, .003], [1.455, 1.84, .003], [-1.455, 1.84, .003]);
  // mask plate (taupe) with rounded corners
  const mx = 0, my = 2.62, mw = 2.80, mh = 1.42; { const A = rrect(mw, mh, .17, 4), B = rrect(mw - .03, mh - .03, .155, 4), n = A.length; g.set(TS.PAINT, '#8f8974', { rough: -.12 }); const row = (P, z, k) => P.map(p => g.v(mx + p[0], my + p[1], z, p[2] * k, p[3] * k, 1, p[0], p[1])); const a = row(A, .001, 2), b = row(B, .018, .8), c = row(B, .018, 0); for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri(a[i], a[j], b[j]).tri(a[i], b[j], b[i]); } for (let i = 1; i < n - 1; i++) g.tri(c[0], c[i], c[i + 1]); }
  g.push().translate(0, 0, .018); const fr = g => g.set(TS.PAINT, '#5b5749', { rough: -.2 }), gl = g => g.set(TS.CAB_GLASS, '#fff', { emit: .85 });
  for (const [a, b] of [[-1.29, -.475], [-.395, .395], [.475, 1.29]]) pane(g, (a + b) / 2, 2.42, b - a, .86, .07, -.004, .022, fr, gl, 3, .03);
  // destination sign + bullet in a dark box
  g.set(TS.PAINT, '#08090a', { rough: -.3 }); g.box(-.70, 2.945, 0, 1.13, 3.235, .016, { skip: '-z' }); g.set(TS.LED, '#fff', { emit: 9 }); g.quad([-.655, 2.964, .0175], [1.085, 2.964, .0175], [1.085, 3.218, .0175], [-.655, 3.218, .0175], { uv: [0, 0, 1, 1] }); g.set(TS.BULLET, '#fff', { emit: 8 }); g.quad([-1.115, 2.935, .008], [-.805, 2.935, .008], [-.805, 3.245, .008], [-1.115, 3.245, .008], { uv: [0, 0, 1, 1] });
  // wipers
  g.set(SURF.RUBBER, '#0b0b0c'); for (const [x, d] of [[-.98, .34], [.98, -.34]]) { g.tube([[x, 1.93, .02], [x + d, 2.52, .036]], .009, 5); g.tube([[x + d - .05, 2.20, .034], [x + d + .03, 2.72, .034]], .008, 4); } g.pop();
  // small marker lights on the brow
  for (const s of [-1, 1]) { g.set(SURF.RUBBER, '#101114'); g.cyl([s * 1.17, 3.50, 0], [s * 1.17, 3.50, .035], .055, .05, 10); g.set(TS.LAMP, '#fff'); g.quad([s * 1.17 - .034, 3.466, .036], [s * 1.17 + .034, 3.466, .036], [s * 1.17 + .034, 3.534, .036], [s * 1.17 - .034, 3.534, .036], { uv: [0, 0, 1, 1] }); }
  // number plate, centre door panel, lamp clusters
  g.set(TS.PAINT, '#1a1c1f'); g.box(-.235, 1.645, 0, .235, 1.80, .012, { skip: '-z' }); g.set(TS.PLATE, '#fff', { emit: .25 }); g.quad([-.215, 1.66, .0135], [.215, 1.66, .0135], [.215, 1.785, .0135], [-.215, 1.785, .0135], { uv: [0, 0, 1, 1] });
  g.set(TS.PAINT, '#191c20', { rough: -.2 }); g.bevelBox(-.42, 1.10, -.02, .42, 1.60, .022, .014); g.set(SURF.STEEL_BRUSHED, '#7d7a74'); g.tube([[-.34, 1.16, .05], [-.34, 1.54, .05]], .011, 6); g.tube([[.34, 1.16, .05], [.34, 1.54, .05]], .011, 6);
  for (const s of [-1, 1]) { g.set(TS.PAINT, '#0d0f11', { rough: -.2 }); g.bevelBox(s < 0 ? -1.33 : .72, 1.32, -.02, s < 0 ? -.72 : 1.33, 1.55, .035, .02);
    [[1.225, 1], [1.04, 1], [.845, 0]].forEach(([x, w]) => { g.push().translate(s * x, 1.435, .035); g.set(SURF.STEEL_BRUSHED, '#8f8f90', { ao: .8 }); { const n = 14; let pr = null; for (const [r, z, nr, nz] of [[.088, 0, 1, .3], [.084, .016, .3, 1], [.070, .014, -.7, .7]]) { const q = []; for (let i = 0; i <= n; i++) { const t = i / n * 6.28319, C = Math.cos(t), S = Math.sin(t); q.push(g.v(C * r, S * r, z, C * nr, S * nr, nz, t, r)); } if (pr) for (let i = 0; i < n; i++) g.tri(pr[i], pr[i + 1], q[i + 1]).tri(pr[i], q[i + 1], q[i]); pr = q; } } g.set(TS.LAMP, w ? '#ffffff' : '#000000'); const c = g.v(0, 0, .020, 0, 0, 1, .5, .5), id = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * 6.28319, C = Math.cos(t), S = Math.sin(t); id.push(g.v(C * .071, S * .071, .010, C * .5, S * .5, 1, .5 + C * .5, .5 + S * .5)); } for (let i = 0; i < 14; i++) g.tri(c, id[i], id[i + 1]); g.pop(); });
    g.set(SURF.STEEL_BRUSHED, '#c2bcb0'); g.tube([[s * 1.43, 1.16, .0], [s * 1.43, 1.18, .055], [s * 1.43, 1.78, .055], [s * 1.43, 1.80, 0]], .013, 6); }
  // anti-climber, pilot, coupler, hoses
  g.set(TS.PAINT, '#23262a', { ao: .9 }); for (let i = 0; i < 3; i++) g.bevelBox(-1.36, .915 + i * .055, -.05, 1.36, .950 + i * .055, .10, .012); g.set(TS.PAINT, '#141517', { ao: .6 }); g.box(-1.38, .34, -.35, 1.38, .92, -.10, { aoY: [.35, .7] });
  g.set(TS.PAINT, '#2c2b29', { ao: .7 }); g.box(-.12, .56, -.2, .12, .74, .22); g.bevelBox(-.19, .49, .18, .19, .81, .36, .03); g.set(SURF.STEEL_BRUSHED, '#7c756b', { ao: .8 }); g.cyl([0, .65, .36], [0, .65, .40], .07, .055, 10); g.set(SURF.RUBBER, '#141414'); for (const s of [-1, 1]) g.tube([[s * .30, .80, -.08], [s * .34, .62, .10], [s * .27, .50, .16], [s * .18, .56, .20]], .022, 5);
  return g.geometry();
}

// ---- LODs ----------------------------------------------------------------------------------
export function bodyFar() {
  const g = new GeoBuilder(), O = outline(0, 4, 1.86); g.set(TS.ROOF, ROOF_T); skin(g, O.slice(1, -1), 0, -L);
  g.set(TS.STEEL, '#d2cfc6', { rough: .20 }); for (const x of [-.91, -.65, -.39, -.13, .13, .39, .65, .91]) { const y = crownY(x); skin(g, [[x - .013, y, -.7, .7], [x, y + .019, 0, 1], [x + .013, y, .7, .7]], 0, -L); }
  g.set(TS.VENT, '#777'); for (const c of [4.7, 12.4]) g.quad([-.45, R + .01, -c + .9], [.45, R + .01, -c + .9], [.45, R + .01, -c - .9], [-.45, R + .01, -c - .9], { uv: [0, 0, .9, 1.8] });
  for (const s of [-1, 1]) onShoulder(g, s, 1.19, () => { g.set(TS.STEEL, '#fff8ea', { rough: .12 }); g.box(-.15, 0, -4.4, .15, .13, -2, { skip: '-y' }); g.box(-.15, 0, -13.4, .15, .13, -11, { skip: '-y' }); });
  for (const mir of [false, true]) { g.push(); if (mir) g.scale(-1, 1, 1); const q = (u0, u1, y0, y1, d = 0, o) => g.quad([W - d, y0, -u0], [W - d, y0, -u1], [W - d, y1, -u1], [W - d, y1, -u0], o); g.set(TS.STEEL, SIDE_T, { rough: .04 }); q(0, L, 1.70, SY); g.set(SURF.STEEL_FLUTED, '#b9b4a8'); q(0, L, .93, 1.70); g.set(TS.STRIPE, '#fff', { emit: .05 }); q(0, L, 1.735, 1.815, -.006); glassPax(g); for (const [a, b] of PANES) q(a, b, WY0, WY1, -.006); for (const d of DOORS) { glassPax(g); q(d - .55, d - .13, 1.86, 2.8, -.007); q(d + .13, d + .55, 1.86, 2.8, -.007); g.set(SURF.RUBBER, '#111'); for (const o of [-DH, 0, DH]) q(d + o - .02, d + o + .02, .98, 2.94, -.007); }
    const uv = mir ? [1, 0, 0, 1] : [0, 0, 1, 1]; for (const c of [5.75, 11.45]) { g.set(TS.LED, '#fff', { emit: 7 }); q(c - .62, c + .62, 2.94, 3.12, -.012, { uv }); } g.pop(); }
  g.set(SURF.PAINTED_METAL, '#1c1d1f', { ao: .5 }); g.box(-1.4, .25, -L + .8, 1.4, .93, -.8, { skip: '+y' }); g.set(SURF.RUBBER, '#101113', { rough: -.28 }); skin(g, outline(.04, 4), 0.05, -.10); ring(g, outline(.04, 4), .05, outline(-.2, 4), .05, .1, 0, 1); skin(g, outline(-.05, 3), -L, -L - GAP); return g.geometry();
}
export function cabFar() {
  const g = new GeoBuilder(); g.set(TS.PAINT, '#3d4852', { rough: -.12 }); skin(g, outline(.045, 4, .93), .05, -.46); ring(g, outline(.045, 4, .93), .05, outline(-.02, 4, .95), .06, .7, 0); plate(g, outline(-.02, 4, .95), .06, 1); const z = .066, q = (x0, y0, x1, y1, d, o) => g.quad([x0, y0, z + d], [x1, y0, z + d], [x1, y1, z + d], [x0, y1, z + d], o);
  g.set(TS.PAINT, '#121417', { rough: -.18 }); q(-1.455, .6, 1.455, 1.84, 0); g.set(TS.PAINT, '#8f8974', { rough: -.12 }); q(-1.38, 1.93, 1.38, 3.31, .004); g.set(TS.CAB_GLASS, '#fff', { emit: .85 }); for (const [a, b] of [[-1.29, -.475], [-.395, .395], [.475, 1.29]]) q(a, 1.99, b, 2.85, .012); g.set(TS.PAINT, '#08090a'); q(-.70, 2.945, 1.13, 3.235, .012); g.set(TS.LED, '#fff', { emit: 9 }); q(-.655, 2.964, 1.085, 3.218, .02, { uv: [0, 0, 1, 1] }); g.set(TS.BULLET, '#fff', { emit: 8 }); q(-1.115, 2.935, -.805, 3.245, .02, { uv: [0, 0, 1, 1] });
  for (const s of [-1, 1]) for (const [x, w] of [[1.225, 1], [1.04, 1], [.845, 0]]) { g.set(TS.LAMP, w ? '#fff' : '#000'); q(s * x - .08, 1.355, s * x + .08, 1.515, .03, { uv: [0, 0, 1, 1] }); } return g.geometry();
}
// ---- shadow casters (depth only) -------------------------------------------------------------
export function proxy(k) { // k < 0: plain
  const g = new GeoBuilder(); const O = outline(-.012, 4, .3); skin(g, O, -.02, -L + .02); plate(g, O, -.02, 1); plate(g, O, -L + .02, -1); skin(g, outline(-.05, 3, .5), -L, -L - GAP);
  if (k >= 0) { const v = VAR[k]; for (const s of [-1, 1]) for (const [c, l] of v.ac || []) onShoulder(g, s, 1.19, () => g.box(-.15, -.02, -c - l / 2 + .02, .15, .125, -c + l / 2 - .02, { skip: '-y' })); for (const s of [-1, 1]) for (let q = 1.0 + (k % 2) * .5; q < L - .6; q += 2.15) if (!(v.ac || []).some(([c, l]) => Math.abs(q - c) < l / 2 + .25)) onShoulder(g, s, 1.27, () => g.box(-.04, 0, -q - .1, .04, .055, -q + .1, { skip: '-y' })); }
  return g.geometry();
}
