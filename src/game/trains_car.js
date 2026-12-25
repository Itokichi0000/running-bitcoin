// ---------------------------------------------------------------------------
// Procedural metro car geometry. Car space: x centred, y 0 = rail head, near end z = 0, far end z = -CAR_LEN.
//   body(lod) 0 near | 1 middle | 2 far    cab(), cabFar() front module    bellows() hoop over a gap    housing(lod) air-conditioning units    proxy() shadow caster
// The roof is a plain sheet here: ribs, grilles, fans, hatches and seams are drawn in car space by roofSurf() in trains_mat.js, so every distance shows
// the same roof and one mesh serves all roof types. Bodies reach SKIRT beyond both ends (the gap is closed but for the hoop); the vertex shader pulls
// that skirt in at the two ends of a train (flags in the instance data, see trains.js).
// ---------------------------------------------------------------------------
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { TRAIN } from '../config.js';
import { makeRng } from '../util.js';
import { TS } from './trains_mat.js';

const R = TRAIN.ROOF_Y, W = TRAIN.WIDTH / 2, L = TRAIN.CAR_LEN, GAP = TRAIN.CAR_GAP;
const CX = 1.12, CR = .020, RX = W - CX, RY = .39, SY = R - CR - RY;      // flat crown half width, crown drop, shoulder ellipse, shoulder base
const ROOF_T = '#ffffff', SIDE_T = '#d0d4d9', RUB = '#121315';
export const SKIRT = .25;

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
// Framed pane in the local xy plane, facing +z: gasket ring (surface state cb) + glass fan recessed by `rec`. The lip reaches to the edge of the wall opening and drops straight from there: a slanted
// drop would dive below the wall before the opening begins, and the sliver of steel that shows in between breaks up into dots
function pane(g, cx, cy, w, h, rc, rec, lip, frame, glass, seg = 3, m = .035) {
  const A = rrect(w + m * 2, h + m * 2, rc + m, seg), B = rrect(w + .003, h + .003, rc + .0015, seg), C = rrect(w, h, rc, seg), n = A.length; frame(g);
  const row = (O, z, k, ao) => O.map(p => g.v(cx + p[0], cy + p[1], z, p[2] * k, p[3] * k, 1, p[0], p[1], ao)); const a0 = row(A, 0, .9, .8), a = row(A, lip, .5, 1), b = row(B, lip, -.25, 1), c = row(C, -rec, -.9, .55);
  const lk = (p, q) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri(p[i], p[j], q[j]).tri(p[i], q[j], q[i]); } }; lk(a0, a); lk(a, b); lk(b, c);
  glass(g); const e = C.map(p => g.v(cx + p[0], cy + p[1], -rec, 0, 0, 1, p[0], p[1])); for (let i = 1; i < n - 1; i++) g.tri(e[0], e[i], e[i + 1]);
}
const glassPax = g => g.set(TS.WINDOW, '#fff', { emit: .62 }), gasket = g => g.set(SURF.RUBBER, RUB, { rough: -.2 });
// ---- roof ---------------------------------------------------------------------
// run fn in a frame sitting on the shoulder at angle th (radians from horizontal), local y = surface normal
function onShoulder(g, s, th, fn) { const p = shoulder(th, s); g.push().translate(p[0], p[1], 0).rotateZ(-Math.atan2(p[2], p[3])); fn(); g.pop(); }
function roof(g, lod) {
  const seg = [8, 5, 3][lod], half = []; for (let i = 0; i <= seg; i++) half.push(shoulder(i / seg * Math.PI / 2, -1)); const O = [...half, [-.55, crownY(.55), -.02, 1], [0, R, 0, 1], [.55, crownY(.55), .02, 1], ...half.slice().reverse().map(p => [-p[0], p[1], -p[2], p[3]])];
  g.set(TS.ROOF, ROOF_T); skin(g, O, SKIRT, -L - SKIRT); if (lod > 1) return;
  for (const s of [-1, 1]) {
    // low marker lamps / lifting blocks along both edges
    for (let q = 1.05; q < L - .6; q += 2.15) onShoulder(g, s, 1.22, () => { g.set(TS.STEEL, '#85888e', { rough: .1, ao: .8 }); if (!lod) softBox(g, 0, -.012, -q, .17, .020, .36, .03, .008, 1, 1); g.set(SURF.RUBBER, '#1b1d20', { rough: -.3 }); lod ? g.box(-.045, 0, -q - .11, .045, .055, -q + .11, { skip: '-y' }) : softBox(g, 0, 0, -q, .095, .066, .23, .03, .028, 2, 1); });
    // drip rail
    if (!lod) { g.set(TS.STEEL, '#fffdf6', { rough: .16, seed: 12 }); const c = shoulder(.05, s), P = []; for (let i = 0; i <= 3; i++) { const t = (s > 0 ? 0 : Math.PI) + (Math.PI / 2 - i / 3 * Math.PI); P.push([c[0] + Math.cos(t) * .017, c[1] + Math.sin(t) * .017, Math.cos(t), Math.sin(t), i % 3 ? 1 : .5]); } skin(g, P, 0, -L); }
  }
}
// One pair of roof-edge air-conditioning housings, 2.6 m long, centred on z = 0 (instances stretch them): low dark box with bevelled ends, slats, bright folded edges, light strip
export function housing(lod) {
  const g = new GeoBuilder(), l = 1.3, w = .118, h = .084, b = .024;
  for (const s of [-1, 1]) onShoulder(g, s, 1.27, () => {
    g.set(SURF.RUBBER, '#101113', { ao: .5 }); g.box(-w + .02, -.05, -l + .06, w - .02, .03, l - .06, { skip: '-y' });
    const E = [[-w, .022], [-w, h - b], [-w + b, h], [w - b, h], [w, h - b], [w, .022]], row = (z, k, dz) => E.map(([x, y]) => [x * k, .022 + (y - .022) * (k < 1 ? .62 : 1), z + dz]); g.set(TS.PAINT, '#4a4c50', { rough: -.06, seed: 21 });
    const bend = lod ? 0 : .11, A = E.map(p => [...p, l - bend]), B = E.map(p => [...p, -l + bend]); for (let i = 0; i < 5; i++) g.quad(A[i], A[i + 1], B[i + 1], B[i], { ao: i === 0 || i === 4 ? (i ? [1, .55, .55, 1] : [.55, 1, 1, .55]) : undefined }); // skin
    if (lod) { for (const [P, d] of [[A, 1], [B, -1]]) { const id = P.map(p => g.v(p[0], p[1], p[2], 0, .2, d, p[0], p[1])); for (let i = 1; i < 5; i++) d > 0 ? g.tri(id[0], id[i + 1], id[i]) : g.tri(id[0], id[i], id[i + 1]); } }
    else { for (const d of [1, -1]) { const P = d > 0 ? A : B, Q = row(d * l, .84, 0); for (let i = 0; i < 5; i++) d > 0 ? g.quad(Q[i], Q[i + 1], P[i + 1], P[i]) : g.quad(P[i], P[i + 1], Q[i + 1], Q[i]); const id = Q.map(p => g.v(p[0], p[1], p[2], 0, 0, d, p[0], p[1], .8)); for (let i = 1; i < 5; i++) d > 0 ? g.tri(id[0], id[i + 1], id[i]) : g.tri(id[0], id[i], id[i + 1]); }
      g.set(TS.STEEL, '#c4c6cc', { rough: .02 }); for (const x of [-w + b * .5, w - b * .5]) g.box(x - .007, h - b * .5, -l + bend, x + .007, h + .006, l - bend, { skip: '-y' }); g.set(TS.STEEL, '#8c8e92', { rough: .1 }); for (const z of [-.42, .42]) g.box(-w - .003, .03, z - .010, w + .003, h + .003, z + .010, { skip: '-y' }); g.set(SURF.RUBBER, '#26282b'); for (const z of [-1.08, 1.08]) for (const x of [-.06, .06]) g.box(x - .012, h, z - .012, x + .012, h + .006, z + .012, { skip: '-y' }); }
    // louvre panel on top and on the outer face
    g.set(TS.VENT, '#74777c'); const y = h + .002; for (const [a, c] of lod ? [[-1.02, 1.02]] : [[-1.0, -.46], [-.38, .38], [.46, 1.0]]) { g.quad([-w + b + .012, y, c], [w - b - .012, y, c], [w - b - .012, y, a], [-w + b + .012, y, a], { uv: [0, 0, 2 * (w - b) - .024, c - a] }); if (!lod) { const x = s * (w + .002), y0 = .036, y1 = h - b - .004, z0 = s > 0 ? a : c, z1 = s > 0 ? c : a; g.quad([x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1], { uv: [0, 0, y1 - y0, c - a] }); } }
    g.set(SURF.LIGHT, '#ffe9c4', { emit: .8 }); const x = s * (w + .004); s > 0 ? g.quad([x, .024, l - .16], [x, .024, -l + .16], [x, .034, -l + .16], [x, .034, l - .16]) : g.quad([x, .024, -l + .16], [x, .024, l - .16], [x, .034, l - .16], [x, .034, -l + .16]);
  }); return g.geometry();
}

// ---- side walls (built for +x, mirrored for -x) -----------------------------------
const DOORS = [3.0, 8.6, 14.2], DH = .68, PANES = [[.5, 1.7], [4.25, 5.70], [5.80, 7.25], [9.95, 11.40], [11.50, 12.95], [15.5, 16.7]], WY0 = 1.95, WY1 = 2.82;
function side(g, mir, lod) {
  const SG = lod ? 1 : 3, ST = lod ? 1 : 3;
  g.push(); if (mir) g.scale(-1, 1, 1); const q = (u0, u1, y0, y1, d = 0, o) => g.quad([W - d, y0, -u0], [W - d, y0, -u1], [W - d, y1, -u1], [W - d, y1, -u0], o); const uv = mir ? [1, 0, 0, 1] : [0, 0, 1, 1];
  const steel = (s = 0) => g.set(TS.STEEL, SIDE_T, { rough: .04, seed: s + (mir ? 90 : 0) });
  // fluted lower panels between the doors (profile drawn by the shader)
  const seg = [[-SKIRT, DOORS[0] - DH - .04], ...DOORS.map((d, i) => [d + DH + .04, i < 2 ? DOORS[i + 1] - DH - .04 : L + SKIRT])];
  for (const [a, b] of seg) { g.set(TS.FLUTE, '#e4e7eb', { rough: .06, seed: 5 }); q(a, b, .95, 1.70, -.004, { ao: [.5, .5, 1, 1] }); }
  // coloured line stripe with bright trims
  for (const [a, b] of seg) { g.set(TS.STRIPE, '#fff', { emit: .05 }); q(a, b, 1.735, 1.815, -.004); steel(3); q(a, b, 1.70, 1.735); q(a, b, 1.815, 1.86); }
  // upper wall with window openings
  let u = -SKIRT; const cuts = [...PANES.map(p => [p[0], p[1], 0]), ...DOORS.map(d => [d - DH, d + DH, 1])].sort((a, b) => a[0] - b[0]); steel(17);
  cuts.forEach(([a, b, dr], i) => { steel(17 + i * 6); q(u, a, 1.86, SY, 0, { uvo: [u, 0] }); if (dr) q(a, b, 2.94, SY); else { q(a, b, 1.86, WY0, 0, { uvo: [a, 0] }); q(a, b, WY1, SY, 0, { uvo: [a, 0] }); } u = b; }); q(u, L + SKIRT, 1.86, SY, 0, { uvo: [u, 0] });
  // windows. local frame: x -> -z, y up, z -> +x
  g.push().translate(W, 0, 0).rotateY(Math.PI / 2);
  for (const [a, b] of PANES) pane(g, (a + b) / 2, (WY0 + WY1) / 2, b - a, WY1 - WY0, .075, .028, .006, gasket, glassPax, SG);
  for (const d of DOORS) { // recessed double door
    const D = .034, y0 = .98, y1 = 2.94; g.set(SURF.RUBBER, '#0b0c0d', { ao: .5 }); g.quad([d - DH, y0, 0], [d - DH, y0, -D], [d - DH, y1, -D], [d - DH, y1, 0]).quad([d + DH, y0, -D], [d + DH, y0, 0], [d + DH, y1, 0], [d + DH, y1, -D]).quad([d - DH, y1, -D], [d + DH, y1, -D], [d + DH, y1, 0], [d - DH, y1, 0]);
    for (const s of [-1, 1]) { const x0 = s < 0 ? d - DH + .02 : d + .012, x1 = s < 0 ? d - .012 : d + DH - .02, c = (x0 + x1) / 2, w = .42, wy0 = 1.86, wy1 = 2.80; g.set(TS.STEEL, '#c6cad0', { rough: .02, seed: 70 + s }); const Q = (a, b, e, f, ao) => g.quad([a, e, -D], [b, e, -D], [b, f, -D], [a, f, -D], { ao, uvo: [a, e] }); Q(x0, x1, y0, 1.42, [.6, .6, 1, 1]); Q(x0, x1, 1.42, wy0); Q(x0, c - w / 2, wy0, wy1); Q(c + w / 2, x1, wy0, wy1); Q(x0, x1, wy1, y1, [1, 1, .55, .55]); g.push().translate(0, 0, -D); pane(g, c, (wy0 + wy1) / 2, w, wy1 - wy0, .075, .012, .006, gasket, glassPax, ST, .03); g.pop(); }
    g.set(SURF.RUBBER, '#0b0c0d'); g.box(d - .014, y0, -D, d + .014, y1, -D + .012, { skip: '-z-y+y' }); g.set(SURF.DIAMOND_PLATE, '#b9b2a2'); g.box(d - DH, y0 - .05, -.02, d + DH, y0, .03, { skip: '-z' }); g.set(SURF.LIGHT, '#ff9a2a', { emit: 2.2 }); g.box(d - .05, 2.985, 0, d + .05, 3.01, .012, { skip: '-z' }); }
  // destination signs above the two big windows
  for (const c of [5.75, 11.45]) { const w = 1.24, h = .181, y = 3.03, bx = mir ? c + w / 2 + .15 : c - w / 2 - .15; g.set(TS.PAINT, '#0d0e10', { rough: -.2 }); g.box(Math.min(c - w / 2, bx - .11) - .02, y - h / 2 - .018, 0, Math.max(c + w / 2, bx + .11) + .02, y + h / 2 + .018, .022, { skip: '-z' }); g.set(TS.LED, '#fff', { emit: 7 }); g.quad([c - w / 2, y - h / 2, .0235], [c + w / 2, y - h / 2, .0235], [c + w / 2, y + h / 2, .0235], [c - w / 2, y + h / 2, .0235], { uv }); g.set(TS.BULLET, '#fff', { emit: 5 }); g.quad([bx - .1, y - .1, .024], [bx + .1, y - .1, .024], [bx + .1, y + .1, .024], [bx - .1, y + .1, .024], { uv }); }
  g.set(TS.PLATE, '#fff', { emit: .1 }); for (const c of [1.1, 16.1]) g.quad([c - .17, 2.97, .003], [c + .17, 2.97, .003], [c + .17, 3.08, .003], [c - .17, 3.08, .003], { uv });
  g.set(SURF.GRILLE, '#6a6a6c', { ao: .8 }); for (const c of [3.95, 13.25]) g.quad([c - .17, 2.96, .002], [c + .17, 2.96, .002], [c + .17, 3.16, .002], [c - .17, 3.16, .002]); g.pop();
  // sill
  g.set(TS.STEEL, '#b9bcc2', { ao: .8 }); g.box(W - .06, .93, -L - SKIRT, W + .014, 1.0, SKIRT, { skip: '-x' }); g.pop();
}
function under(g, lod) {
  const r = makeRng(9); g.set(SURF.PAINTED_METAL, '#1d1e20', { ao: .45 }); g.box(-1.42, .84, -L + .1, 1.42, .95, -.1, { skip: '+y' });
  for (const s of [-1, 1]) { let u = 4.6; while (u < 12.2) { const l = r.range(.7, 1.7); g.set(r.chance(.5) ? SURF.PAINTED_METAL : SURF.RIVETED_STEEL, r.pick(['#2a2b2d', '#34332f', '#232629', '#3b3a36']), { ao: .7 }); const x1 = s * r.range(1.28, 1.38), x0 = s * .55, y0 = r.range(.3, .45); g.box(x0, y0, -u - l, x1, .86, -u, { skip: '+y', aoY: [.4, .8] }); if (r.chance(.5)) { g.set(SURF.GRILLE, '#3a3a3a', { ao: .7 }); const x = x1 + s * .004; s > 0 ? g.quad([x, y0 + .08, -u - .1], [x, y0 + .08, -u - l + .1], [x, .78, -u - l + .1], [x, .78, -u - .1]) : g.quad([x, y0 + .08, -u - l + .1], [x, y0 + .08, -u - .1], [x, .78, -u - .1], [x, .78, -u - l + .1]); } u += l + r.range(.12, .3); } g.set(SURF.RUBBER, '#1a1a1a', { ao: .6 }).cyl([s * .5, .5, -4.5], [s * .5, .5, -12.3], .045, .045, 5, { caps: false }); }
  for (const c of [2.75, 14.45]) for (const s of [-1, 1]) { // bogies
    if (lod) { g.set(SURF.PAINTED_METAL, '#1f1e1d', { ao: .5 }); g.box(s * .8, .12, -c - 1.45, s * 1.2, .64, -c + 1.45, { skip: '-y' }); continue; }
    g.set(SURF.PAINTED_METAL, '#2b2a28', { ao: .6 }); g.box(s * .98, .46, -c - 1.45, s * 1.16, .64, -c + 1.45, { skip: '' }); g.box(s * .95, .36, -c - .42, s * 1.2, .60, -c + .42); for (const a of [-1.02, 1.02]) { g.set(SURF.STEEL_BRUSHED, '#77716a', { ao: .7 }); g.cyl([s * .66, .42, -c + a], [s * .80, .42, -c + a], .42, .42, 14); g.set(SURF.PAINTED_METAL, '#1c1b1a', { ao: .7 }); g.cyl([s * .80, .42, -c + a], [s * .82, .42, -c + a], .33, .30, 12); g.box(s * .97, .31, -c + a - .14, s * 1.24, .55, -c + a + .14); } g.set(SURF.RUBBER, '#1d1c1b'); for (const a of [-.2, .2]) g.cyl([s * 1.07, .62, -c + a], [s * 1.07, .84, -c + a], .1, .1, 8, { caps: false }); g.set(SURF.WOOD_PLANK, '#6b5a48', { ao: .7 }); g.box(s * 1.18, .22, -c - .5, s * 1.30, .30, -c + .5); g.set(SURF.COPPER_PATINA, '#8a5a35', { ao: .8 }); g.box(s * 1.26, .16, -c - .14, s * 1.42, .20, -c + .14); }
}
function ends(g) { const O = outline(-.004, 5); g.set(SURF.PAINTED_METAL, '#1b1d20', { ao: .5 }); plate(g, O, SKIRT - .004, 1); plate(g, O, -L - SKIRT + .004, -1); }
export function body(lod) { if (lod > 1) return bodyFar(); const g = new GeoBuilder(); roof(g, lod); side(g, false, lod); side(g, true, lod); under(g, lod); ends(g); return g.geometry(); }

// ---- gap module: one rounded rubber hoop over the slit between two skirts, lower body closed by dark bellows (z -L-SKIRT .. -L-GAP+SKIRT) ----
export function bellows() {
  const g = new GeoBuilder(), a = -L - SKIRT, b = -L - GAP + SKIRT, m = (a + b) / 2, r = (a - b) / 2 + .015, n = 6; g.set(SURF.RUBBER, '#23262a', { rough: -.30 }); let p = null;
  for (let i = 0; i <= n; i++) { const t = Math.PI * (i / n), c = Math.cos(t), k = Math.sin(t), z = m + c * r, O = outline(-.012 + .060 * k, 7), row = O.map(q => g.v(q[0], q[1], z, q[2] * k, q[3] * k, c, q[0], q[1], .45 + .55 * k)); if (p) for (let j = 0; j < row.length - 1; j++) g.tri(p[j], row[j], row[j + 1]).tri(p[j], row[j + 1], p[j + 1]); p = row; }
  // pressed grooves across the hoop and a steel retaining strip on both sides
  g.set(TS.STEEL, '#aeb1b8', { rough: .12 }); skin(g, outline(.005, 7), a + .055, a + .02); skin(g, outline(.005, 7), b - .02, b - .055);
  g.set(SURF.PAINTED_METAL, '#141517', { ao: .4 }).box(-1.3, .55, -L - GAP, 1.3, .95, -L); // drawbar shroud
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
function bodyFar() {
  const g = new GeoBuilder(); roof(g, 2);
  for (const mir of [false, true]) { g.push(); if (mir) g.scale(-1, 1, 1); const q = (u0, u1, y0, y1, d = 0, o) => g.quad([W - d, y0, -u0], [W - d, y0, -u1], [W - d, y1, -u1], [W - d, y1, -u0], o); g.set(TS.STEEL, SIDE_T, { rough: .04 }); q(-SKIRT, L + SKIRT, 1.70, SY); g.set(TS.FLUTE, '#e4e7eb', { rough: .06 }); q(-SKIRT, L + SKIRT, .93, 1.70); g.set(TS.STRIPE, '#fff', { emit: .05 }); q(-SKIRT, L + SKIRT, 1.735, 1.815, -.006); glassPax(g); for (const [a, b] of PANES) q(a, b, WY0, WY1, -.006); for (const d of DOORS) { g.set(TS.STEEL, '#cfc7b8', { rough: .02 }); q(d - DH, d + DH, .98, 2.94, -.0065); glassPax(g); q(d - .55, d - .13, 1.86, 2.8, -.009); q(d + .13, d + .55, 1.86, 2.8, -.009); g.set(SURF.RUBBER, '#111'); for (const o of [-DH, 0, DH]) q(d + o - .02, d + o + .02, .98, 2.94, -.009); }
    const uv = mir ? [1, 0, 0, 1] : [0, 0, 1, 1]; for (const c of [5.75, 11.45]) { g.set(TS.LED, '#fff', { emit: 7 }); q(c - .62, c + .62, 2.94, 3.12, -.012, { uv }); } g.pop(); }
  g.set(SURF.PAINTED_METAL, '#1c1d1f', { ao: .5 }); g.box(-1.4, .25, -L + .8, 1.4, .93, -.8, { skip: '+y' }); ends(g);
  g.set(SURF.RUBBER, '#23262a', { rough: -.30 }); const a = -L - SKIRT, b = -L - GAP + SKIRT, m = (a + b) / 2; let p = null; for (const [z, d, k, nz] of [[a, -.01, .2, 1], [m + .07, .046, .95, .3], [m - .07, .046, .95, -.3], [b, -.01, .2, -1]]) { const row = outline(d, 3).map(q => g.v(q[0], q[1], z, q[2] * k, q[3] * k, nz, q[0], q[1], k)); if (p) for (let j = 0; j < row.length - 1; j++) g.tri(p[j], row[j], row[j + 1]).tri(p[j], row[j + 1], p[j + 1]); p = row; }
  return g.geometry();
}
export function cabFar() {
  const g = new GeoBuilder(); g.set(TS.PAINT, '#3d4852', { rough: -.12 }); skin(g, outline(.045, 4, .93), .05, -.46); ring(g, outline(.045, 4, .93), .05, outline(-.02, 4, .95), .06, .7, 0); plate(g, outline(-.02, 4, .95), .06, 1); const z = .066, q = (x0, y0, x1, y1, d, o) => g.quad([x0, y0, z + d], [x1, y0, z + d], [x1, y1, z + d], [x0, y1, z + d], o);
  g.set(TS.PAINT, '#121417', { rough: -.18 }); q(-1.455, .6, 1.455, 1.84, 0); g.set(TS.PAINT, '#8f8974', { rough: -.12 }); q(-1.38, 1.93, 1.38, 3.31, .004); g.set(TS.CAB_GLASS, '#fff', { emit: .85 }); for (const [a, b] of [[-1.29, -.475], [-.395, .395], [.475, 1.29]]) q(a, 1.99, b, 2.85, .012); g.set(TS.PAINT, '#08090a'); q(-.70, 2.945, 1.13, 3.235, .012); g.set(TS.LED, '#fff', { emit: 9 }); q(-.655, 2.964, 1.085, 3.218, .02, { uv: [0, 0, 1, 1] }); g.set(TS.BULLET, '#fff', { emit: 8 }); q(-1.115, 2.935, -.805, 3.245, .02, { uv: [0, 0, 1, 1] });
  for (const s of [-1, 1]) for (const [x, w] of [[1.225, 1], [1.04, 1], [.845, 0]]) { g.set(TS.LAMP, w ? '#fff' : '#000'); q(s * x - .08, 1.355, s * x + .08, 1.515, .03, { uv: [0, 0, 1, 1] }); } return g.geometry();
}
// ---- shadow caster (depth only) -------------------------------------------------------------
export function proxy() { const g = new GeoBuilder(), O = outline(-.012, 4, .3); skin(g, O, -.02, -L + .02); plate(g, O, -.02, 1); plate(g, O, -L + .02, -1); skin(g, outline(-.05, 3, .5), -L, -L - GAP); return g.geometry(); }
