// Trees and plants of the life kit: geometry per species, variant and level of detail, and the one material they all share.
//   SPECIES[kind] = { n: variants, lods, dist: [metres up to which lod 0, 1 .. are used], r: radius of the crown, h: height, make(variant, lod) -> GeoBuilder }
// w = 0: cell as built, w = 1 + n: n cells further to the right (tufts, azalea).
// Cards (card) are twigs one could pick, for the near models; puffs (puff) are clusters that turn to the camera, for everything else.
//   Trees lean towards their local +x: life.js turns that side towards the water unless a yaw is given.
// Vertex data of foliage (SURF.LEAF): aMat.y = kind of leaf (K below) instead of an emissive code, aMat.z = how freely it moves (0 stiff .. 255), aMat.w = seed. Branches use aMat.z the same way.
// Instance data: x snow 0..1, y colour choice 0..1 (maple: green, gold, orange, red, crimson), z random (tufts: bow), w cell offset in the atlas.
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { makeRng } from '../util.js';
import { leafUV } from './life_leaf.js';

const K = { blossom: 0, green: 1, maple: 2, needle: 3, soft: 4 };      // 5 = needles far away (horizon_trees.js)
const { sin, cos, PI, min, max, hypot, abs, sqrt, pow, atan2 } = Math, TAU = PI * 2;
const norm = v => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const perp = d => norm(abs(d[1]) < .9 ? [-d[2], 0, d[0]] : [1, 0, 0]);
const flexAt = y => min(90, max(0, y) * 9);                     // branches: how far the wind moves them, by height

// a bent limb: smooth tube through the points P with radii R. u runs round, v along, both in metres (BARK). lump: irregular girth
function limb(g, P, R, seg, { lump = 0, r = null, flex = null } = {}) {
  let X = perp(norm(add(P[1], P[0], -1))), prev = null, L = 0;
  for (let i = 0; i < P.length; i++) { const T = norm(add(P[min(i + 1, P.length - 1)], P[max(i - 1, 0)], -1)); X = norm(add(X, T, -(X[0] * T[0] + X[1] * T[1] + X[2] * T[2]))); const Y = cross(T, X); if (i) L += hypot(...add(P[i], P[i - 1], -1)); const row = []; const per = TAU * R[0], f = flex ? flex(i / (P.length - 1), P[i]) : flexAt(P[i][1]); g._ro = f | 0;
    for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, c = cos(a), s = sin(a), q = R[i] * (1 + (lump ? lump * (sin(a * 2 + i * 1.7) * .6 + sin(a * 3 - i * 2.3) * .4) : 0)), n = [X[0] * c + Y[0] * s, X[1] * c + Y[1] * s, X[2] * c + Y[2] * s]; row.push(g.v(P[i][0] + n[0] * q, P[i][1] + n[1] * q, P[i][2] + n[2] * q, n[0], n[1], n[2], k / seg * per, L)); }
    if (prev) for (let k = 0; k < seg; k++) g.tri(prev[k], prev[k + 1], row[k + 1]).tri(prev[k], row[k + 1], row[k]); prev = row; }
  return g;
}
// grow a crooked polyline: start p, direction d, length L, n steps; tend = direction it bends to with strength tk
function grow(r, p, d, L, n, crook, tend, tk) { const P = [p], D = [d = norm(d)]; for (let i = 0; i < n; i++) { d = norm([d[0] + r.range(-crook, crook) + tend[0] * tk, d[1] + r.range(-crook, crook) * .8 + tend[1] * tk, d[2] + r.range(-crook, crook) + tend[2] * tk]); p = add(p, d, L / n); P.push(p); D.push(d); } return { P, D }; }
const taper = (n, a, b, e = 1) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * pow(i / n, e));
const at = (b, t) => { const q = t * (b.P.length - 1), i = min(b.P.length - 2, q | 0), f = q - i; return add(mul(b.P[i], 1 - f), b.P[i + 1], f); }, dirAt = (b, t) => b.D[min(b.D.length - 1, Math.round(t * (b.D.length - 1)))];

// foliage card. p attach point, X half width vector, Y height vector; the cell hangs from its upper edge when hang is set. f0, f1 = freedom at the attached and at the free edge
export function card(g, p, X, Y, n, cell, { hang = false, f0 = 40, f1 = 90, mirror = false } = {}) {
  const [u0, v0, u1, v1] = leafUV(cell), a = mirror ? u1 : u0, b = mirror ? u0 : u1, vb = hang ? v1 : v0, vt = hang ? v0 : v1; g._ro = f0;
  const i0 = g.v(p[0] - X[0], p[1] - X[1], p[2] - X[2], n[0], n[1], n[2], a, vb), i1 = g.v(p[0] + X[0], p[1] + X[1], p[2] + X[2], n[0], n[1], n[2], b, vb); g._ro = f1;
  const i2 = g.v(p[0] + X[0] + Y[0], p[1] + X[1] + Y[1], p[2] + X[2] + Y[2], n[0], n[1], n[2], b, vt), i3 = g.v(p[0] - X[0] + Y[0], p[1] - X[1] + Y[1], p[2] - X[2] + Y[2], n[0], n[1], n[2], a, vt); g.tri(i0, i1, i2).tri(i0, i2, i3);
}
// A puff: a cluster of leaves that turns to face the camera in the vertex shader, so that it never shows its thin edge; its normals bend round it like those of a ball. c middle, w h half size, rot turn in the picture, n outwards.
// aCard = (corner - middle) / CARD, angle of the corner / PI. In the shadow maps it stands still as a card that looks along n
export const CARD = 4;
export function puff(g, c, w, h, rot, n, cell, { f = 70, mirror = false } = {}) {
  const [u0, v0, u1, v1] = leafUV(cell), a = mirror ? u1 : u0, b = mirror ? u0 : u1, flat = norm([n[0] + 1e-3, n[1] * .35, n[2]]), X = perp(flat), Y = cross(flat, X), cr = cos(rot), sr = sin(rot); g._ro = f; const P = g._puffs ||= [], i0 = g.verts; let k = i0;
  for (const [x, y, u, v] of [[-w, -h, a, v0], [w, -h, b, v0], [w, h, b, v1], [-w, h, a, v1]]) { const q = x * cr - y * sr, t = x * sr + y * cr, o = [X[0] * q + Y[0] * t, X[1] * q + Y[1] * t, X[2] * q + Y[2] * t]; g.v(c[0] + o[0], c[1] + o[1], c[2] + o[2], n[0], n[1], n[2], u, v); P.push([k++, o[0], o[1], o[2], atan2(t, q)]); }
  g.tri(i0, i0 + 1, i0 + 2).tri(i0, i0 + 2, i0 + 3);
}
const leafState = (g, kind, c, ao, seed) => { g.surf(SURF.LEAF).ao(ao).rgb(min(1, c[0]), min(1, c[1]), min(1, c[2])).seed(seed); g._em = kind; return g; };
// geometry of a builder with its puffs
export function leafGeometry(g) { const geo = g.geometry(), P = g._puffs; if (!P) return geo; const A = new Int16Array(geo.attributes.position.count * 4), q = 32767 / CARD; for (const [i, x, y, z, a] of P) { A[i * 4] = x * q; A[i * 4 + 1] = y * q; A[i * 4 + 2] = z * q; A[i * 4 + 3] = a / PI * 32767; } geo.setAttribute('aCard', new THREE.BufferAttribute(A, 4, true)); return geo; }
const withPuffs = make => (k, lod, q) => { const g = make(k, lod, q); return { geometry: () => leafGeometry(g) }; };
const bark = (g, tint = '#fff', ao = .9) => { g.set(SURF.BARK, tint, { ao }); g._em = 0; return g; };
// two vectors spanning a card of size w x h whose height follows d, turned round d by angle a
const span = (d, a, w, h) => { const X0 = perp(d), Y0 = cross(d, X0), c = cos(a), s = sin(a); return [mul([X0[0] * c + Y0[0] * s, X0[1] * c + Y0[1] * s, X0[2] * c + Y0[2] * s], w / 2), mul(d, h)]; };

// ---- cherry in full bloom: short crooked trunk, wide limbs that flatten out and dip towards the water; blossom sits in long sausages ON the branches, so sky and dark wood stay visible between them
const SAK = [ // [azimuth, elevation, length] of the limbs; lean: the trunk leans to +x, over the water
  { h: 1.8, lean: .34, limbs: [[0, .66, 5.8], [.9, .92, 5.0], [1.95, 1.08, 4.6], [3.1, .98, 4.4], [4.3, 1.02, 4.8], [5.35, .80, 5.2], [.45, 1.18, 4.6], [3.8, 1.28, 4.4]], top: 4.6, c: [.9, 4.7, 0], R: [5.4, 3.8, 4.8] },
  { h: 2.2, lean: .10, limbs: [[.3, .84, 5.0], [1.45, .92, 4.7], [2.7, 1.02, 4.5], [3.9, .9, 4.7], [5.1, .98, 4.7]], top: 5.0, c: [.2, 5.3, 0], R: [4.6, 3.8, 4.5] }];
function sakura(k, lod, q0) {
  const rich = q0?.level >= 3;      // good cards: smaller sprays and more of them, finer limbs
  const s = SAK[k], r = makeRng(410 + k * 17), g = new GeoBuilder(), A = []; bark(g, '#a89a94');
  const tr = grow(r, [0, -.35, 0], [s.lean, 1, .06], s.h + .35, 5, .16, [s.lean, .8, 0], .12), nT = 5; limb(g, tr.P, [.34, .25, .225, .205, .2, .185], lod ? (lod > 1 ? 4 : 6) : rich ? 14 : 10, { lump: .13 });
  const top = tr.P[nT], nL = s.limbs.length, limbs = s.limbs.map(([a, el, L], i) => ({ a, L, b: grow(r, add(at(tr, .60 + .40 * ((i * 3 + 1) % nL) / (nL - 1)), [cos(a) * .05, 0, sin(a) * .05]), [cos(a) * cos(el), sin(el), sin(a) * cos(el)], L, 9, .17, [cos(a), -.05, sin(a)], .085), r0: .11 + .05 * r() }));      // the limbs leave the trunk one after the other, not from one point
  limbs.push({ a: 1.2, L: s.top, b: grow(r, top, [.25, 1, -.1], s.top, 7, .2, [.1, 1, 0], .1), r0: .12 });
  for (const l of limbs) { const n = l.b.P.length - 1; limb(g, l.b.P, taper(n, l.r0 * 1.12, .030, .8), lod ? (lod > 1 ? 3 : 4) : 7, { lump: .08 });
    const kids = Math.round(l.L * 1.9); for (let i = 0; i < kids; i++) { const t = .26 + .74 * (i + r()) / kids, p = at(l.b, t), d = dirAt(l.b, t), side = i & 1 ? 1 : -1, q = side * r.range(.45, 1.15), dd = [d[0] * cos(q) - d[2] * sin(q), d[1] * .5 + r.range(-.12, .62), d[0] * sin(q) + d[2] * cos(q)], L = r.range(1.0, 1.9) * (1.12 - .45 * t), b = grow(r, p, dd, L, 4, .2, [0, r.chance(.35) ? -.7 : .15, 0], .14);
      if (lod < 2) limb(g, b.P, taper(4, lod ? .044 : .036, .010), lod ? 3 : 4); for (const u of [.3, .55, .8, 1]) A.push([at(b, u), dirAt(b, u), p, t]);
      const m = 3; for (let j = 0; j < m; j++) { const u = .25 + .7 * (j + r()) / m, p2 = at(b, u), e = dirAt(b, u), w = (j & 1 ? 1 : -1) * r.range(.5, 1.2), d2 = [e[0] * cos(w) - e[2] * sin(w), e[1] + r.range(-.35, .5), e[0] * sin(w) + e[2] * cos(w)], b2 = grow(r, p2, d2, r.range(.45, .85), 3, .22, [0, -.2, 0], .1); if (!lod) limb(g, b2.P, taper(3, .012, .004), 3); A.push([b2.P[2], b2.D[2], p, t], [b2.P[3], b2.D[3], p, t]); } }
    for (let u = .45; u <= 1; u += .09) A.push([at(l.b, u), dirAt(l.b, u), at(l.b, u), u]); A.push([l.b.P[n], l.b.D[n], l.b.P[n - 1], 1]);
  }
  // blossom
  const step = [1, rich ? 2 : 3, 9][lod], per = [rich ? 3.1 : 2.6, 2.2, 1.6][lod], S0 = [rich ? .60 : .66, rich ? .90 : 1.02, 1.7][lod], gap = (x, y, z) => sin(x * 1.9 + k * 2 + .8 * sin(z * 1.3)) * sin(y * 2.3 + 1 + .7 * sin(x * 1.1)) * sin(z * 2.0 + 2 + k), C = s.c, R = s.R, list = lod ? A.filter((_, i) => i % step === 0) : A;
  for (const [p, d, o] of list) { const m = Math.floor(per + r()); for (let i = 0; i < m; i++) {
    const j = .16 + .1 * lod, q = [p[0] + r.range(-j, j), p[1] + r.range(-j, j) * .8, p[2] + r.range(-j, j)], out = norm([(q[0] - C[0]) / R[0], (q[1] - C[1]) / R[1], (q[2] - C[2]) / R[2]]), w = S0 * r.range(.72, 1.1); const dir = norm([d[0] * .8 + r.range(-.8, .8) + out[0] * .3, d[1] * .6 + r.range(-.75, .8), d[2] * .8 + r.range(-.8, .8) + out[2] * .3]);
    const [X, Y] = span(dir, r() * TAU, w, w), mid = add(q, Y, .45); if (abs(gap(mid[0], mid[1], mid[2])) > (lod ? .50 : .44)) continue; const loc = add(mid, o, -1), e = hypot((mid[0] - C[0]) / R[0], (mid[1] - C[1]) / R[1], (mid[2] - C[2]) / R[2]); const nn = norm([out[0] * .55 + loc[0] * .7 + r.range(-.25, .25), out[1] * .5 + loc[1] * .8 + .22 + r.range(-.2, .2), out[2] * .55 + loc[2] * .7 + r.range(-.25, .25)]);
    const under = min(1, max(0, .62 + nn[1] * .5)), v = r.range(.93, 1.04), blush = r(); leafState(g, K.blossom, [1 * v, (.955 + .035 * blush) * v, (.965 + .03 * blush) * v], (.30 + .70 * min(1, e * e * 1.05)) * (.58 + .42 * under), r.int(0, 255));
    if (lod) { const z = w * .56; puff(g, mid, z * r.range(1, 1.3), z * r.range(.72, .95), r.range(-.5, .5), nn, 'sakC', { f: 80, mirror: r.chance(.5) }); continue; } const qq = add(q, Y, -.12); card(g, lod > 1 ? add(q, Y, -.5) : qq, X, Y, nn, lod > 1 ? 'sakC' : r.chance(.5) ? 'sakA' : 'sakB', { f0: 60, f1: 100, mirror: r.chance(.5) }); } }
  return g;
}

// ---- Japanese black pine, trained for generations: a trunk that swings left and right, each branch ends in a flat cloud of needles that stand up like brushes
const PIN = [ // clouds: height, azimuth, reach, half width, half depth
  { h: 5.6, sw: .75, lean: .5, pads: [[1.9, .1, 2.9, 1.25, .95], [2.3, 2.7, 1.9, 1.0, .8], [3.0, 4.6, 1.9, 1.05, .85], [3.3, 1.35, 1.9, 1.05, .8], [3.9, .3, 1.55, 1.0, .75], [4.4, 3.3, 1.25, .85, .7], [4.9, 5.4, .85, .8, .65], [5.7, 1, .1, .95, .8]] },
  { h: 7.6, sw: .55, lean: .12, pads: [[2.9, 3.3, 2.3, 1.2, .9], [3.4, .5, 2.4, 1.25, .95], [4.2, 5.0, 2.0, 1.1, .85], [4.7, 2.2, 1.9, 1.05, .8], [5.4, .1, 1.6, 1.0, .8], [5.9, 3.8, 1.35, .95, .75], [6.6, 1.5, .95, .85, .7], [7.7, 1, .1, 1.05, .9]] }];
function pine(k, lod) {
  const s = PIN[k], r = makeRng(530 + k * 11), g = new GeoBuilder(); bark(g, '#8d7a6c'); const N = 12, P = [], X = y => s.sw * sin(y * 1.25 + .4) * (1 - .35 * y / s.h) + s.lean * y * .22 - s.sw * sin(.4), Z = y => s.sw * .7 * sin(y * 1.02 + 2.2) - s.sw * .7 * sin(2.2);
  for (let i = 0; i <= N; i++) { const y = -.3 + (s.h - .2) * i / N; P.push([X(y), y, Z(y)]); } limb(g, P, taper(N, .27, .05, .85), lod ? 5 : 9, { lump: .16 });
  for (const [y, a, L, rx, rz] of s.pads) { const b0 = [X(y - .55), y - .55, Z(y - .55)], c = [b0[0] + cos(a) * L, y, b0[2] + sin(a) * L], bl = []; if (L > .3) { const n = 6; for (let i = 0; i <= n; i++) { const t = i / n; bl.push([b0[0] + (c[0] - b0[0]) * t + .14 * sin(t * 7 + a) * (1 - t) - sin(a) * .16 * sin(t * 5), b0[1] + (c[1] - .12 - b0[1]) * (t * t * .4 + t * .6) + .1 * sin(t * 6), b0[2] + (c[2] - b0[2]) * t + cos(a) * .16 * sin(t * 5)]); } bark(g, '#8a7668'); limb(g, bl, taper(n, .095, .025), lod ? 3 : 6, { lump: .1 });
      if (!lod) for (let i = 0; i < 7; i++) { const q = i / 7 * TAU + r(), e = [c[0] + cos(q) * rx * .75, c[1] + .02, c[2] + sin(q) * rz * .75]; limb(g, [at({ P: bl }, r.range(.6, .95)), [(c[0] + e[0]) / 2, c[1] - .1, (c[2] + e[2]) / 2], e], [.024, .016, .007], 3); } }
    // the cloud: rosettes lie on the flat dome, brushes stand on it, a dark layer closes it from below
    const cA = cos(a), sA = sin(a), W = (x, h, z) => [c[0] + x * cA - z * sA, c[1] + h, c[2] + x * sA + z * cA], n = lod ? 26 : 92; for (let i = 0; i < n; i++) { const q = i * 2.39996 + r.range(-.2, .2), d = sqrt((i + .5) / n), x = cos(q) * d * rx * (1 + .12 * sin(q * 3 + y)), z = sin(q) * d * rz * (1 + .12 * sin(q * 4 + y)), h = .44 * (1 - d * d) + r.range(-.05, .07), p = W(x, h - .1, z), nn = norm([(x * cA - z * sA) * .55 / rx + r.range(-.15, .15), 1.05, (x * sA + z * cA) * .55 / rz + r.range(-.15, .15)]);
      const w = (lod ? .82 : .46) * r.range(.8, 1.25), tone = r.range(.82, 1.1), rim = max(0, d - .55) * 2.2, side = norm([(x * cA - z * sA) * (1 + rim), 1.25 - rim * .55 + r.range(-.3, .4), (x * sA + z * cA) * (1 + rim)]); leafState(g, K.needle, [tone, tone, tone * .96], .55 + .45 * (1 - d * .25), r.int(0, 255));
      if (i % 3 === 0) { const [XX, YY] = span(norm([cos(q), .12, sin(q)]), PI / 2 + r.range(-.25, .25), w * 1.25, w * 1.25); card(g, add(add(p, YY, -.5), [0, .1, 0]), XX, YY, nn, lod ? 'pinC' : 'pinB', { f0: 40, f1: 50 }); } else { const [XX, YY] = span(side, q * 1.7 + r(), w * 1.1, w); card(g, add(p, [0, -.06, 0]), XX, YY, nn, 'pinA', { f0: 30, f1: 60, mirror: r.chance(.5) }); } }
    const m = lod ? 5 : 12; for (let i = 0; i < m; i++) { const q = i / m * TAU + r(), d = .55 * sqrt(r()), p = W(cos(q) * d * rx, -.02, sin(q) * d * rz); leafState(g, K.needle, [.70, .70, .66], .46, r.int(0, 255)); const [XX, YY] = span(norm([cos(q), -.08, sin(q)]), PI / 2, lod ? 1.3 : .95, lod ? 1.3 : .95); card(g, add(p, YY, -.5), XX, YY, [0, -1, 0], 'pinC', { f0: 30, f1: 40 }); }
  }
  return g;
}
// winter ropes: a pole beside the trunk, straw ropes from its tip to the ends of the branches, a plaited knob on top
function yukitsuri(k, lod) {
  const s = PIN[k], g = new GeoBuilder(), H = s.h + 2.4, x0 = s.lean * .5, r = makeRng(7); g.set(SURF.BAMBOO, '#d8c48e').ao(.95); g._ro = 0; limb(g, [[x0, -.2, .12], [x0, H * .5, .12], [x0, H, .12]], [.055, .05, .04], 5, { flex: () => 0 }); g.set(SURF.STRAW, '#e8d29a'); g._ro = 0; g.push().translate(x0, H - .1, .12).lathe([[.02, -.45], [.11, -.3], [.07, -.12], [.12, .02], [.05, .2], [.01, .42]], 7).pop();
  const R = s.pads.reduce((m, p) => max(m, p[2] * .8 + p[3]), 0); g.set(SURF.ROPE, '#f0dca4'); const n = lod ? 14 : 26; for (let i = 0; i < n; i++) { const a = i / n * TAU + r.range(-.05, .05), q = R * r.range(.82, 1), y = s.pads[0][0] + r.range(-.05, .9); limb(g, [[x0, H - .3, .12], [x0 + cos(a) * q * .5, (H + y) / 2 - .1, sin(a) * q * .5], [x0 + cos(a) * q, y, sin(a) * q]], lod ? [.014, .014, .014] : [.011, .010, .010], 3, { flex: () => 0 }); }
  return g;
}

// ---- maple: two or three slim stems from one root, branches go up and then lie down in thin level tiers of leaves; light comes through every one of them
const MAP = [{ h: 5.8, stems: [[.35, .22, 5.2], [2.6, .3, 4.6], [4.6, .34, 4.2]], R: [3.9, 2.4, 3.6], c: [.4, 4.0, 0] }, { h: 8, stems: [[.5, .12, 7.2], [3.4, .26, 6.0]], R: [4.0, 3.4, 3.8], c: [.2, 5.4, 0] },
  { h: 8, stems: [[0, .95, 7.8], [.42, 1.5, 6.6], [-.55, 1.35, 6.2], [2.4, .35, 4.6]], R: [5.6, 3.2, 4.4], c: [3.6, 4.4, 0], thick: 1.35 }];      // the last one: an old tree that leans far over the water (kind 'momiji')
function maple(k, lod) {
  const s = MAP[k], r = makeRng(620 + k * 7), g = new GeoBuilder(), A = []; bark(g, '#9a8a80'); limb(g, [[0, -.3, 0], [.03, .25, 0], [.05, .7, 0]], [.27, .2, .16], lod ? 5 : 8, { lump: .12 });
  for (const [a, tilt, L] of s.stems) { const st = grow(r, [.04, .45, 0], [cos(a) * tilt, 1, sin(a) * tilt], L, 8, .13, [cos(a) * tilt, 1, sin(a) * tilt], .08); limb(g, st.P, taper(8, .115 * (s.thick || 1), .016, .8), lod ? 4 : 6, { lump: .06 });
    const kids = Math.round(L * 2.4); for (let i = 0; i < kids; i++) { const t = .24 + .76 * (i + r()) / kids, p = at(st, t), q = i * 2.4 + a + r.range(-.4, .4), len = (2.5 - 1.5 * t) * r.range(.75, 1.15) * (k ? 1.12 : 1), b = grow(r, p, [cos(q), .55, sin(q)], len, 5, .13, [cos(q), -.06, sin(q)], .3); if (lod < 2) limb(g, b.P, taper(5, .032 * (1.2 - t * .6), .006), lod ? 3 : 4);
      const m = lod > 1 ? 2 : 6; for (let j = 0; j < m; j++) { const u = .28 + .72 * (j + r() * .6) / m; A.push([at(b, min(1, u)), dirAt(b, u), q, j & 1 ? 1 : -1, t]); } } }
  const C = s.c, R = s.R, per = lod ? 1.5 : 4, S0 = [.74, 1.15, 1.9][lod];
  for (const [p, d, q, side, t] of A) { const m = Math.floor(per + r()); for (let i = 0; i < m; i++) { const w = side * r.range(.1, 1.25) + (i ? r.range(-.6, .6) : 0), z = S0 * r.range(.75, 1.15), dir = norm([cos(q + w), r.range(-.55, .2), sin(q + w)]), roll = PI / 2 + r.range(-.95, .95), [X, Y] = span(dir, roll, z, z), b = add(p, [r.range(-.08, .08), r.range(-.1, .1), r.range(-.08, .08)]), mid = add(b, Y, .5), e = [(mid[0] - C[0]) / R[0], (mid[1] - C[1]) / R[1], (mid[2] - C[2]) / R[2]], rr = hypot(...e);
    const nn = norm([e[0] * .8 + r.range(-.2, .2), .75 + e[1] * .5, e[2] * .8 + r.range(-.2, .2)]), v = r.range(.84, 1.06); leafState(g, K.maple, [v, v, v], .40 + .60 * min(1, rr * rr * (.72 + .3 * max(0, e[1] + .4))), r.int(0, 255)); if (lod || i & 1) { const h = z * (lod ? .52 : .40); puff(g, mid, h * 1.15, h * r.range(.6, .8), r.range(-.4, .4), nn, 'mapC', { f: 90, mirror: r.chance(.5) }); continue; } card(g, lod > 1 ? add(b, Y, -.4) : b, X, Y, nn, lod ? 'mapC' : r.chance(.5) ? 'mapA' : 'mapB', { f0: 50, f1: 110, mirror: r.chance(.5) }); } }
  return g;
}

// ---- weeping willow: thick leaning trunk, limbs rise and bend over, curtains of strands hang from them almost to the water
function willow(k, lod) {
  const r = makeRng(710 + k * 5), g = new GeoBuilder(); bark(g, '#8f8778'); const tr = grow(r, [0, -.35, 0], [.3, 1, .05], 3.1, 5, .12, [.35, 1, 0], .1); limb(g, tr.P, [.4, .3, .26, .24, .22, .2], lod ? 6 : 10, { lump: .16 }); const top = tr.P[5];
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r.range(-.25, .25), L = r.range(2.7, 3.9) * (cos(a) > 0 ? 1.15 : .95), b = grow(r, add(top, [0, r.range(-.6, .05), 0]), [cos(a) * .55, 1, sin(a) * .55], L, 8, .09, [cos(a) * 1.1, -.42, sin(a) * 1.1], .16); limb(g, b.P, taper(8, .085, .012), lod ? 3 : 5);
    const n = lod ? 5 : 13; for (let j = 0; j < n; j++) { const t = .16 + .84 * (j + r() * .7) / n, p = at(b, min(1, t)), y = p[1], q = a + r.range(-1.2, 1.2), off = r.range(.05, .75) * (lod ? .6 : 1), at0 = [p[0] + cos(q) * off, y + .1 - off * .18, p[2] + sin(q) * off], len = min(y + .3, r.range(2.4, 4.3)), w = lod ? 1.35 : r.range(.55, .85), f = r() * TAU, X = [cos(f) * w / 2, 0, sin(f) * w / 2], dn = [cos(q) * .10, -1, sin(q) * .10];
      if (!lod && off > .3) { bark(g, '#8f8a58'); limb(g, [p, add(mul(add(p, at0), .5), [0, .12, 0]), at0], [.010, .007, .004], 3); }
      // short sprays on the bows close the crown from above
      if (j % (lod ? 2 : 2) === 0) { const z = (lod ? 1.5 : .95) * r.range(.8, 1.15), e = norm([cos(q) * .9, r.range(-.5, .35), sin(q) * .9]), [XX, YY] = span(e, r.range(-.5, .5) + PI / 2, z, z), v = r.range(.55, .75); leafState(g, K.soft, [v, v, v], .7, r.int(0, 255)); card(g, add(p, [0, r.range(-.05, .15), 0]), XX, YY, norm([(p[0] - top[0]) * .3, 1, (p[2] - top[2]) * .3]), r.chance(.5) ? 'bamA' : 'bamB', { f0: 60, f1: 120, mirror: r.chance(.5) }); }
      // strand card in three pieces, so that the wind can bend it; the lower end moves most
      const [u0, v0, u1, v1] = leafUV('willow'), o = norm([(at0[0] - top[0]) * .8, .9, (at0[2] - top[2]) * .8]), v = r.range(.86, 1.05), K0 = lod ? 1 : 3; leafState(g, K.soft, [v * .80, v * .82, v], .62 + .38 * min(1, hypot(at0[0] - top[0], at0[2] - top[2]) / 2.6), r.int(0, 255)); let pr = null; const fr = min(1, len / 4), vv = u => v1 + (v0 - v1) * (u * (.45 + .55 * fr));
      for (let h = 0; h <= K0; h++) { const u = h / K0, c = add(at0, dn, len * u); g._ro = 40 + 205 * u * u; const row = [g.v(c[0] - X[0], c[1], c[2] - X[2], o[0], o[1], o[2], u0, vv(u)), g.v(c[0] + X[0], c[1], c[2] + X[2], o[0], o[1], o[2], u1, vv(u))]; if (pr) g.tri(row[0], row[1], pr[1]).tri(row[0], pr[1], pr[0]); pr = row; } } }
  return g;
}

// ---- bamboo: a clump of culms (grain of SURF.BAMBOO runs along u), light bows at the top, leaf fans on thin side branches
function culm(g, P, R, seg) { let X = [1, 0, 0], prev = null, L = 0; for (let i = 0; i < P.length; i++) { const T = norm(add(P[min(i + 1, P.length - 1)], P[max(i - 1, 0)], -1)); X = norm(add(X, T, -(X[0] * T[0] + X[1] * T[1] + X[2] * T[2]))); const Y = cross(T, X), row = []; if (i) L += hypot(...add(P[i], P[i - 1], -1)); g._ro = min(200, pow(max(0, P[i][1]) / 11, 1.6) * 190) | 0; for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, c = cos(a), s = sin(a), n = [X[0] * c + Y[0] * s, X[1] * c + Y[1] * s, X[2] * c + Y[2] * s]; row.push(g.v(P[i][0] + n[0] * R[i], P[i][1] + n[1] * R[i], P[i][2] + n[2] * R[i], n[0], n[1], n[2], L, .02 + k / seg * .11)); } if (prev) for (let k = 0; k < seg; k++) g.tri(prev[k], prev[k + 1], row[k + 1]).tri(prev[k], row[k + 1], row[k]); prev = row; } }
function bamboo(k, lod) {
  const r = makeRng(800 + k * 3), g = new GeoBuilder(), n = k ? 7 : 9; for (let i = 0; i < n; i++) { const a = i * 2.4 + k, d = .32 * sqrt(i) * 1.35, H = r.range(8.2, 11.8), la = r() * TAU, x = cos(a) * d, z = sin(a) * d, P = [], m = lod ? 4 : 8, bow = r.range(.5, 1.7); for (let j = 0; j <= m; j++) { const t = j / m; P.push([x + cos(la) * bow * pow(t, 2.6), -.2 + H * t - bow * .22 * pow(t, 5), z + sin(la) * bow * pow(t, 2.6)]); }
    g.set(SURF.BAMBOO, r.pick(['#c9d79a', '#b4cc86', '#d9d49a', '#a9c47c']), { ao: .9 }); g._em = 0; culm(g, P, taper(m, r.range(.045, .06), .012), lod ? 4 : 7);
    const c = lod ? 7 : 30; for (let j = 0; j < c; j++) { const t = .36 + .64 * pow((j + r()) / c, .85), p = at({ P }, min(1, t)), q = r() * TAU, z0 = (lod ? 1.7 : 1) * r.range(.75, 1.15), dir = norm([cos(q), r.range(-.55, .5), sin(q)]), [X, Y] = span(dir, PI / 2 + r.range(-.8, .8), z0, z0), v = r.range(.82, 1.05), f = min(230, pow(p[1] / 11, 1.6) * 190); leafState(g, K.soft, [v, v, v], .45 + .55 * t, r.int(0, 255)); card(g, add(p, Y, lod ? -.15 : .02), X, Y, norm([cos(q) * .6, .8, sin(q) * .6]), r.chance(.5) ? 'bamA' : 'bamB', { f0: f, f1: min(250, f + 45), mirror: r.chance(.5) }); } }
  return g;
}

// ---- cedar for the gate forest: 25 to 35 m, straight as a mast, bare below, buttressed foot with moss, narrow crown of hanging cords
function cedar(k, lod) {
  const r = makeRng(900 + k * 9), g = new GeoBuilder(), H = k ? 33 : 27, c0 = k ? .5 : .42, seg = [14, 7, 4][lod], R0 = k ? .55 : .46; bark(g, k ? '#a58672' : '#96796a', .95);
  // foot: roots spread as ribs, the trunk above slightly fluted
  const Y = lod > 1 ? [-.4, H * .5, H] : [-.4, .15, .6, 1.5, 4, 9, H * .5, H * .78, H]; let prev = null; for (const y of Y) { const f = max(0, 1 - max(0, y) / 1.6), rad = R0 * (1 - .93 * pow(max(0, y) / H, 1.15)) + .02, row = []; g._ro = min(50, max(0, y) * 1.6) | 0; const w = y < 1.4 ? .62 : 1; g.ao(w); for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, q = rad * (1 + f * f * (.55 + .5 * max(0, sin(a * 5 + k))) + .035 * sin(a * 7 + y * .3)); row.push(g.v(cos(a) * q, y, -sin(a) * q, cos(a), .06 + f * .4, -sin(a), i / seg * TAU * R0, y)); } if (prev) for (let i = 0; i < seg; i++) g.tri(prev[i], prev[i + 1], row[i + 1]).tri(prev[i], row[i + 1], row[i]); prev = row; }
  // moss climbs the foot on one side
  if (!lod) { g.set(SURF.MOSS, '#c8d8a0', { ao: .7 }); g._ro = 0; g._em = 0; let pr = null; for (const y of [-.1, .3, .8, 1.5, 2.3]) { const f = max(0, 1 - y / 1.6), rad = R0 * (1 - .93 * pow(max(0, y) / H, 1.15)) + .035, row = []; for (let i = 0; i <= 7; i++) { const a = (i / 7 - .5) * 3.1 * (1 - y / 2.9) + .8, q = rad * (1 + f * f * (.55 + .5 * max(0, sin(a * 5 + k)))); row.push(g.v(cos(a) * q, y, -sin(a) * q, cos(a), .1, -sin(a), i * .2, y)); } if (pr) for (let i = 0; i < 7; i++) g.tri(pr[i], pr[i + 1], row[i + 1]).tri(pr[i], row[i + 1], row[i]); pr = row; }
    bark(g, '#6f5c50'); for (let i = 0; i < 9; i++) { const y = r.range(4, H * c0), a = r() * TAU, L = r.range(.25, 1.1); limb(g, [[cos(a) * R0 * .7, y, sin(a) * R0 * .7], [cos(a) * (R0 * .7 + L), y + r.range(-.2, .06), sin(a) * (R0 * .7 + L)]], [.028, .008], 3); } }
  const rows = [26, 19, 9][lod]; for (let i = 0; i < rows; i++) { const t = (i + .5) / rows, y = H * (c0 + (1 - c0) * t), L = (k ? 3.5 : 3.1) * pow(1 - t, .72) * (t < .12 ? .72 : 1) + .35, m = [7, 6, 4][lod]; for (let j = 0; j < m; j++) { const a = i * 1.1 + j / m * TAU + r.range(-.3, .3), l = L * r.range(.7, 1.12), p0 = [cos(a) * .12, y, sin(a) * .12], p1 = [cos(a) * l, y - l * .16, sin(a) * l]; if (!lod) { bark(g, '#75604f', .6); limb(g, [p0, add(mul(add(p0, p1), .5), [0, .1, 0]), p1], [.03, .02, .008], 3); }
      const cs = [3, 2, 1][lod]; for (let u = 0; u < cs; u++) { const f = lod ? (lod > 1 ? .5 : .35 + .42 * u) : .38 + .3 * u, p = add(mul(p0, 1 - f), p1, f), w = lod ? (lod > 1 ? L * .95 + .5 : L * .55 + .55) : r.range(1.1, 1.6), v = r.range(.8, 1.08), q = a + (u & 1 ? .5 : -.5) + r.range(-.4, .4), nn = norm([cos(a) * .9, .55, sin(a) * .9]); leafState(g, K.needle, [v, v, v * .94], (.42 + .58 * min(1, f * l / L * 1.3)) * (.75 + .25 * t), r.int(0, 255)); if (lod || u === 1) { const z = w * (lod > 1 ? .62 : .54); puff(g, p, z * r.range(.95, 1.25), z * r.range(.60, .85), r.range(-.35, .35), nn, r.chance(.6) ? 'pinC' : 'bush', { f: 60, mirror: r.chance(.5) }); continue; } const dir = norm([cos(q) * .75, -.62, sin(q) * .75]), [X, Y2] = span(dir, r.range(-.5, .5), w, w); card(g, add(p, Y2, -.2), X, Y2, nn, r.chance(.5) ? 'cedA' : 'cedB', { f0: 45, f1: 80, mirror: r.chance(.5) }); } } }
  return g;
}

// ---- clipped bush: a dark core under a shell of small leaves; the instance decides between evergreen and azalea in flower
function bush(k, lod) {
  const r = makeRng(1000 + k), g = new GeoBuilder(), S = k ? [.95, .62, .8] : [.72, .66, .72], bump = (a, b) => 1 + .05 * sin(a * 3 + k) + .04 * sin(b * 4 + a * 2); g.surf(SURF.LEAF).rgb(.34, .36, .30).ao(.4).seed(9); g._em = K.green; g._ro = 0; const [u0, v0, u1, v1] = leafUV('bush'), um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
  { const ws = lod ? 7 : 12, hs = lod ? 3 : 5, rows = []; for (let j = 0; j <= hs; j++) { const b = j / hs * PI * .56, R = []; for (let i = 0; i <= ws; i++) { const a = i / ws * TAU, q = .9 * bump(a, b), n = [sin(b) * cos(a), cos(b), sin(b) * sin(a)]; R.push(g.v(n[0] * S[0] * q, .12 + n[1] * S[1] * q, n[2] * S[2] * q, ...n, um + .02 * sin(a * 3), vm + .03 * cos(b * 5))); } rows.push(R); } for (let j = 0; j < hs; j++) for (let i = 0; i < ws; i++) g.tri(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1]).tri(rows[j][i], rows[j + 1][i + 1], rows[j + 1][i]); }
  const n = lod ? 34 : 130; for (let i = 0; i < n; i++) { const t = (i + .5) / n, b = Math.acos(1 - t * 1.12), a = i * 2.39996, q = bump(a, b), nn = [sin(b) * cos(a), cos(b), sin(b) * sin(a)], p = [nn[0] * S[0] * q, .12 + nn[1] * S[1] * q, nn[2] * S[2] * q], w = (lod ? .68 : .36) * r.range(.85, 1.2), tilt = norm([nn[0] + r.range(-.5, .5), nn[1] + r.range(-.5, .5), nn[2] + r.range(-.5, .5)]), X0 = perp(tilt), Y0 = cross(tilt, X0), v = r.range(.85, 1.1); leafState(g, K.green, [v, v, v], .5 + .5 * max(0, min(1, nn[1] + .55)), r.int(0, 255)); const X = mul(X0, w / 2), Y = mul(Y0, w); card(g, add(p, Y, -.5), X, Y, nn, 'bush', { f0: 14, f1: 14 }); }
  return g;
}
// ---- one clump for everything that grows out of the ground in blades: fern, grass, plume grass, reeds, iris. The instance picks the cell and how far the blades bow outwards
export const TUFTS = ['fern', 'grass', 'susuki', 'reed', 'iris'];
function tuft(k, lod) { const r = makeRng(1100 + k), g = new GeoBuilder(), n = lod ? 3 : 8; for (let i = 0; i < n; i++) { const a = i / n * PI + r.range(-.2, .2), o = lod ? 0 : .16, x = cos(a * 2.6) * o, z = sin(a * 2.6) * o, w = r.range(.85, 1.1), v = r.range(.85, 1.08), X = [cos(a) * w / 2, 0, sin(a) * w / 2], out = [-sin(a) * r.sign() * .22, 0, cos(a) * r.sign() * .22]; leafState(g, K.soft, [v * .8, v * .8, v * .8], .55 + .35 * r(), r.int(0, 255)); card(g, [x, -.03, z], X, [out[0], r.range(.9, 1.05), out[2]], norm([out[0] * 2, 1, out[2] * 2]), 'fern', { f0: 0, f1: 120, mirror: r.chance(.5) }); } return g; }
// ---- cushions of moss on stones and roots
function moss(k) { const r = makeRng(1200 + k), g = new GeoBuilder(); g.set(SURF.MOSS, '#d4e0a8', { ao: .95 }); g._ro = 0; for (let m = 0; m < 5; m++) { const x = m ? r.range(-.7, .7) : 0, z = m ? r.range(-.6, .6) : 0, R = m ? r.range(.2, .42) : .55, h = R * r.range(.32, .5), rows = []; for (let j = 0; j <= 3; j++) { const b = j / 3 * PI / 2, q = []; for (let i = 0; i <= 9; i++) { const a = i / 9 * TAU, w = R * (1 + .12 * sin(a * 3 + m)), n = [sin(b) * cos(a), cos(b) * 1.4, sin(b) * sin(a)]; g.ao(.95 - .45 * j / 3); q.push(g.v(x + sin(b) * cos(a) * w, cos(b) * h - .02, z + sin(b) * sin(a) * w, ...n, x + sin(b) * cos(a) * w, z + sin(b) * sin(a) * w)); } rows.push(q); } for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) g.tri(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1]).tri(rows[j][i], rows[j + 1][i + 1], rows[j + 1][i]); } return g; }

// ---- wisteria for a trellis or a wall: a piece 2 m long (x) and 1.2 m deep, leaves lie at y = 0, blossom hangs 1.1 m down from there
function wisteria(k) { const r = makeRng(1300 + k), g = new GeoBuilder(); bark(g, '#8a7a68'); limb(g, [[-1, .03, -.1], [-.4, .07, .12], [.3, .03, -.08], [1, .06, .1]], [.03, .026, .024, .02], 4, { flex: () => 10 });
  for (let i = 0; i < 16; i++) { const x = r.range(-.95, .95), z = r.range(-.55, .55), a = r() * TAU, w = r.range(.8, 1.1), v = r.range(.85, 1.08), out = norm([x * .4, .5, z]); leafState(g, K.soft, [v, v, v], .6 + .4 * r(), r.int(0, 255)); card(g, [x, .02, z], [cos(a) * w / 2, 0, sin(a) * w / 2], [r.range(-.05, .05), -r.range(.85, 1.2), r.range(-.05, .05)], out, 'wisteria', { hang: true, f0: 15, f1: 90, mirror: r.chance(.5) }); }
  for (let i = 0; i < 20; i++) { const x = r.range(-1, 1), z = r.range(-.6, .6), a = r() * TAU, w = r.range(.45, .65), v = r.range(.8, 1), [X, Y] = span(norm([cos(a), r.range(-.25, .3), sin(a)]), PI / 2 + r.range(-.5, .5), w, w); leafState(g, K.soft, [v, v, v], .85, r.int(0, 255)); card(g, add([x, .08, z], Y, -.4), X, Y, norm([0, 1, .1]), 'leafy', { f0: 20, f1: 45, mirror: r.chance(.5) }); }
  return g; }

export const SPECIES = {
  sakura: { n: 2, lods: 3, dist: [34, 105], r: 6, h: 8, cap: [22, 46, 90], make: withPuffs(sakura) },
  pine: { n: 2, lods: 2, dist: [46], r: 4, h: 8, cap: [20, 60], make: pine },
  yukitsuri: { n: 2, lods: 2, dist: [40], r: 5, h: 10, cap: [14, 40], make: yukitsuri },
  maple: { n: 2, lods: 3, dist: [32, 95], r: 5, h: 8, cap: [22, 60, 160], make: withPuffs(maple) },
  momiji: { n: 1, lods: 3, dist: [34, 110], r: 9, h: 9, cap: [4, 4, 4], make: withPuffs((k, lod, q) => maple(2, lod, q)) },
  willow: { n: 1, lods: 2, dist: [50], r: 5, h: 7, cap: [16, 40], make: willow },
  bamboo: { n: 2, lods: 2, dist: [42], r: 3, h: 12, cap: [40, 120], make: bamboo },
  cedar: { n: 2, lods: 3, dist: [36, 100], r: 5, h: 34, cap: [50, 110, 160], make: withPuffs(cedar) },
  bush: { n: 2, lods: 2, dist: [32], r: 1.2, h: 1, cap: [60, 200], make: bush },
  tuft: { n: 1, lods: 2, dist: [30], r: .8, h: 1, cap: [160, 420], make: tuft, far: 150 },
  wisteria: { n: 1, lods: 1, dist: [], r: 1.2, h: 1, cap: [70], make: wisteria, far: 130 },
  moss: { n: 1, lods: 1, dist: [], r: 1, h: .3, cap: [120], make: moss, far: 90 },
};

export function treeMaterial(ctx) {
  return ctx.mats.make({ name: 'foliage', side: THREE.DoubleSide, defines: { INST_DATA: 1, LEAF_TAPS: ctx.quality.lean ? 1 : 2 },
    vertexPars: `in vec4 aCard; flat out float vPuff;
      // wind in three scales, all smooth curves of the time: the crown leans with the gusts that walk down the canal, every bough swings in its own beat, every spray trembles
      vec3 windAt(float t, vec3 p, vec3 o0, float fx, float seed, bool leaf){ float gust = .55+.45*sin(t*.41+o0.x*.06+o0.z*.045)+.25*sin(t*.93+o0.z*.11), ph = t*1.15+dot(o0.xz,vec2(.23,.31))+dot(p,vec3(.35,-.42,.29));
        vec3 o = vec3(sin(ph)+.35*sin(ph*2.3+1.), 0., cos(ph*.83)+.3*sin(ph*1.9))*fx*fx*.34*gust; o.xz += vec2(.35,-.6)*fx*fx*.16*gust; if (leaf) { float q = seed*.1; o += vec3(sin(t*3.1+q+p.x*2.), sin(t*2.7+q*1.7), sin(t*3.7+q*.7+p.z*2.))*.026*fx*(.6+gust)+vec3(0.,sin(t*6.3+q*2.3+p.x*5.+p.z*4.),0.)*.007*fx*max(gust,0.); } return o; }`, vertexDeform: /* glsl */`
      vPuff = 0.; if (dot(aCard.xyz,aCard.xyz) > 1e-9 && !(projectionMatrix[3][3] > .5)) { mat3 M3 = mat3(M); vec3 o = aCard.xyz*4., cw = (M*vec4(p-o,1.)).xyz, f = cameraPosition-cw; f /= max(length(f),.01); vec3 R = vec3(f.z,0.,-f.x); R /= max(length(R),1e-3); vec3 U = cross(f,R);
        float an = aCard.w*3.14159265, h = length(M3*o); vec3 q = R*cos(an)+U*sin(an), nw = M3*(n/vec3(dot(M3[0],M3[0]),dot(M3[1],M3[1]),dot(M3[2],M3[2]))); p = p-o+inverse(M3)*((q+f*.40*sin(an*2.+aMat.w))*h); n = transpose(M3)*(nw/max(length(nw),1e-4)+q*.85); vPuff = 1.; }
      float fx = aMat.z/255.; vec3 o0 = M[3].xyz; bool leaf = aMat.x > 43.5 && aMat.x < 44.5;
      if (leaf && aInstData.w > .5) p.xz *= 1.+aInstData.z*p.y;            // tufts: the instance says how far the blades bow outwards
      vec3 off = windAt(uTime, p, o0, fx, aMat.w, leaf); vVel += mat3(M)*(off-windAt(uTime-uDt, p, o0, fx, aMat.w, leaf));
      p += off;`,
    fragmentPars: `flat in float vPuff;
      // light and dark of flowers and leaves that are smaller than a pixel: spots that stay 2 to 5 pixels wide at every distance, because two octaves fade into each other. They sit on the twig (p: cells of the atlas, w: pixel in cells), not on the screen
      float grain(vec2 p, float w){ float l = log2(max(w*1.8,.08)), i = floor(l), k = exp2(-i);
        #if LEAF_TAPS > 1
        return mix(vnoise(p*k+i*17.3), vnoise(p*k*.5+(i+1.)*17.3), l-i); }
        #else
        return vnoise(p*k+i*17.3); }
        #endif
      // height of the bark (0 in a furrow .. 1 on a plate), fine grain. p: metres round and along the limb
      vec2 barkH(vec2 p){ vec2 w = p+(vec2(vnoise(p*vec2(7.,3.)),vnoise(p*vec2(6.,4.)+9.))-.5)*.07; float a = abs(vnoise(w*vec2(34.,6.5))*2.-1.), b = abs(vnoise(w*vec2(19.,27.)+5.)*2.-1.), c = vnoise(p*vec2(120.,60.)); return vec2(smoothstep(.02,.42,a)*(.62+.38*smoothstep(.0,.30,b))*(.80+.20*c), c); }`, surf: SURF_TREE });
}
const SURF_TREE = /* glsl */`
      int id = int(vMat.x+.5); float snow = vInst.x;
      if (id == 44) {
        int kind = int(vMat.y+.5); bool conifer = kind == 5; if (conifer) kind = 3; vec2 uv = vUv+vec2(vInst.w > .5 ? floor(vInst.w-.5)*.125 : 0., 0.), ts = vec2(textureSize(uLeafTex,0)); vec4 t = texture(uLeafTex, uv, SURF_BIAS-.3);       // tufts and bushes: the instance picks the cell
        vec3 n0 = normalize(vN); float card = fract(vMat.w*.0754), px = length(gPx)+length(gPy), leafy = 0., gr = .5; float cap = kind == 4 ? 0. : snow*smoothstep(.30,.66,n0.y*.62+(card-.5)*.85+(vnoise(vWPos.xz*2.7)-.5)*.55+(luma(t.rgb)-.10)*.8+.02);
        // fp: texels under a pixel, elem: how many pixels a single blossom or leaf of this cell covers. Where one can see it, its outline is cut sharp, one pixel wide in every mip level; where it is smaller than
        // a pixel the edge of a spray is a matter of chance, new in every frame: the temporal filter turns it into the soft edge of a cloud of small things
        float fp = max(max(length(gUx*ts),length(gUy*ts)),.05), elem = (kind == 0 ? (vPuff > .5 ? 12. : 38.) : kind == 2 ? (vPuff > .5 ? 14. : 20.) : 9.)*ts.x/2048./fp, crisp = smoothstep(.7,2.6,elem);
        float soft = kind == 3 || kind == 1 ? .8 : 1., dn = fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(uFrame,32.), vec2(.06711056,.00583715))));
        if (vPuff > .5 && kind != 0 && kind != 2) { // clusters in two sizes: the picture of the cell, blurred, says where there are leaves, the same cell again three times as fine gives the single ones: crisp edges, holes, light and dark leaves. dn makes it a haze of leaves where they are smaller than a pixel
          vec2 cs = vec2(8.,4.), q = vUv*cs, c0 = floor(q), f0 = q-c0; float k = 1.9; vec2 f1 = .15+.70*abs(fract(f0*k*.5+vec2(card,fract(card*7.3)))*2.-1.), gx = gUx*.45*k, gy = gUy*.45*k, r0 = f0*2.-1.; vec4 u = textureGrad(uLeafTex, (c0+f1)/cs, gx, gy), b = textureLod(uLeafTex, (c0+clamp(f0,.07,.93))/cs, log2(ts.x)-6.);
          float lb = max(sqrt(luma(b.rgb)),.02), l1 = sqrt(luma(t.rgb)), l2 = sqrt(luma(u.rgb)), far = smoothstep(.03,.16,px), ang = atan(r0.y+1e-4,r0.x), rim = length(r0)*(1.+.13*sin(ang*3.+card*40.)+.09*sin(ang*7.+card*90.));      // the blurred cell is the mean, no leaf counts for more than its difference from it
          float nk = smoothstep(1.6,4.,elem), a0 = saturate((t.a-.41)*max(1.7,1./fp)+.41);      // near the camera the cell itself is sharp enough
          leafy = (l2-lb)/lb; if (kind != 4) { t.rgb = mix(t.rgb, u.rgb, .62*(1.-nk)); t.a = saturate(.5+(b.a*(1.-smoothstep(.50,1.04,rim))*1.25-.62+leafy*1.1+(l1-lb)/lb*.55)*mix(2.6,1.2,far)+(u.a-.9)*.9); t.a = mix(t.a, a0, nk); soft = mix(.35,1.,far);
            #if LEAF_TAPS > 1
            gr = mix(smoothstep(.20,.80,grain(vUv*vec2(8.,4.)+card*vec2(31.,17.), fp*8./ts.x)), .5, nk); t.a = saturate(t.a+(gr-.5)*.45*(1.-nk));      // needles and leaves from afar: fine spots instead of brush strokes
            #endif
            } }
        else { t.a = saturate((t.a-.41)*mix(1.,max(1.7,1./fp),crisp)+.41);
          // blossom: where the atlas has melted into one pale tone the flowers come back as fine spots: light ones that stand in front, holes with sky and dark wood between them, most of them at the rim of a spray
          if (kind == 0 || kind == 2) { float fine = 1.-smoothstep(2.2,6.,elem); gr = mix(.5, smoothstep(.20,.80,grain(vUv*vec2(8.,4.)+card*vec2(31.,17.), fp*8./ts.x)), fine); t.a = saturate(t.a+(gr-.52)*(kind == 0 ? .70 : .70)); soft = mix(1.,.42,fine); } }
        float thr = mix(mix(.41, .06+.70*dn, soft), .16, cap); if (t.a < thr) discard;
        #if LEAF_TAPS > 1
        // relief: the same picture a little further towards the sun. What stands in front there shades this leaf, where there is nothing its edge catches the light
        if (kind != 4 && elem > 1.2) { vec3 e1 = cross(gPy,n0), e2 = cross(n0,gPx), T1 = e1*gUx.x+e2*gUy.x, T2 = e1*gUx.y+e2*gUy.y; vec2 to = vec2(dot(T1,uSunDir),dot(T2,uSunDir))*inversesqrt(max(max(dot(T1,T1),dot(T2,T2)),1e-20)); vec4 o2 = textureGrad(uLeafTex, uv+to*max(3.2,fp*1.1*2048./ts.x)/vec2(2048.,1024.), gUx*.7, gUy*.7); t.rgb *= 1.+clamp((luma(t.rgb)-luma(o2.rgb)*o2.a)*2.2, -.24, .40)*crisp; }
        #endif
        // (a cluster deep in a conifer that looks away from the eye would mirror the sky like snow: it is turned back)
        // against the sun the rim of a bent cluster would shine like wet paint (Fresnel); real crowns shade themselves there and let the light through instead: the normal turns to the eye
        if (kind != 4 || vInst.w < .5) n0 = normalize(n0+V*.95*smoothstep(.15,.85,dot(-V,uSunDir))); if (conifer) n0 = normalize(n0+V*max(.45-dot(n0,V),0.)*1.2); s.N = s.Ng = n0; float ao = vCol.a*mix(1.,mix(.72,1.08,smoothstep(-.35,.30,leafy)),kind == 0 || kind == 2 ? 0. : vPuff); vec3 c = t.rgb*vCol.rgb; float cl = luma(c);
        s.rough = .62; s.f0 = .025; s.specOcc = .4;
        // a spray is a cloud of petals and not a sheet: light goes round and through it, so no card of it stands dark beside a bright one. The normal leans to the sun, what is left of the contrast belongs to the single flowers
        if (kind == 0) s.N = normalize(n0+uSunDir*.70+V*.12);
        // the shadow of a cluster is that of a flat card and the cluster turns to the eye: it would lie across its own middle with a bright rim round it, like folded paper. So a leaf asks for the shadow well in front of its own spray (Ng is only the offset here), with a soft edge
        if (kind != 4) { gPen = .16; s.Ng = uSunDir*(kind == 0 ? 4.5 : 3.); }
        if (kind == 0) { // petals: thin and nearly white, every tree with its own breath of pink; the shade between them turns to a cool rose because light goes through many of them
          c = mix(c, vec3(cl), .38)*mix(vec3(1.04,1.00,1.045), vec3(1.05,.95,1.01), vInst.z); float pk = 1.-smoothstep(.35,.95,ao);
          // the hills behind the town are a wood of wild cherries, every clump a tree of its own: white, pink, copper where the young leaves come with the flowers, fresh green in between, and wide soft shade from tree to tree
          float wild = smoothstep(38.,46.,abs(vWPos.x)); if (wild > 0.) { float w1 = fract(card*17.3), w2 = vnoise(vWPos.xz*.055+3.), w3 = vnoise(vec2(vWPos.x+vWPos.z*.8,vWPos.y*1.7)*.42); vec3 tn = w1 < .18 ? vec3(.40,.50,.28) : w1 < .30 ? vec3(.58,.50,.44) : w1 < .62 ? vec3(.90,.91,.97) : vec3(.97,1.01,1.03); c *= mix(vec3(1.), tn*(.40+.42*w2+.36*w3), wild); } s.albedo = min(mix(c*mix(vec3(1.,.90,.965),vec3(1.),wild), c*vec3(1.,.78,.92), .75*pk)*(.90+.10*card)*mix(.72,1.03,smoothstep(.22,.86,ao))*(.70+.58*gr), vec3(.94)); s.trans = .6; s.transCol = mix(c*vec3(1.,.70,.80), c*vec3(1.02,.94,.93), saturate(gr*.6+ao*.6))*.9; s.rough = .62; s.specOcc = .25;
        } else if (kind == 2) { // maple: the whole tree has one colour, every spray its own shade of it, the outer sprays turn first, and in every spray some leaves are ahead of the others (green channel of the atlas)
          float turn = saturate(1.-t.g/max(t.r,1e-3)); cl = t.r*vCol.r; float q = clamp(vInst.y+.09-.52*card*card*card+(ao-.75)*mix(.22,.42,vPuff)+vPuff*.10*n0.y+.62*turn-.07, 0., 1.); vec3 a = q < .25 ? mix(vec3(.10,.17,.030), vec3(.35,.275,.052), q*4.) : q < .5 ? mix(vec3(.35,.275,.052), vec3(.44,.185,.036), q*4.-1.) : q < .75 ? mix(vec3(.44,.185,.036), vec3(.38,.082,.034), q*4.-2.) : mix(vec3(.38,.082,.034), vec3(.25,.042,.034), q*4.-3.);      // even the reddest leaf keeps some green and blue, a pure red has no light and dark any more. A quarter of the sprays are far behind the others
          a = mix(a, vec3(luma(a))*vec3(1.06,.98,.98), .30*smoothstep(45.,190.,length(vRel)));
          float v = mix(.36,1.06,saturate(cl*1.35));
          #if LEAF_TAPS > 1
          // where single leaves are smaller than a pixel the mean of the cell is one flat colour: the light and dark of tiers and sprays (a metre, a hand) comes back from the place in the world
          float nf = 1.-smoothstep(1.,3.2,elem); if (nf > 0.) { float a1 = vnoise(vec2(vWPos.x+vWPos.z*.7,vWPos.y*1.9)*1.15+card*3.), a2 = gr; v *= mix(1., clamp(.26+.85*a1+.66*(a2-.25),.22,1.40), nf*.90); }
          #endif
          s.albedo = a*v*mix(.16,1.04,smoothstep(.40,.94,ao)); s.trans = .36; s.transCol = pow(a, vec3(.92))*v*vec3(1.08,.96,.80)*mix(.30,1.,smoothstep(.40,.94,ao)); s.rough = .56;
        } else if (conifer) { // a wood of cedars and pines from afar: a dark mass, hardly any tone inside, never yellow. Against the sun only the needles at the very edge catch fire
          s.albedo = mix(vec3(.026,.042,.030), vec3(.052,.074,.040), saturate(cl*3.2-.05))*vCol.rgb.r*(.82+.34*card)*mix(.30,1.,smoothstep(.22,.85,ao)); s.trans = .05; s.transCol = vec3(.10,.09,.03); s.rough = .92; s.f0 = .012; s.specOcc = .06*smoothstep(.3,.8,ao);
          float back = saturate(dot(-V,uSunDir)); s.emissive = uSunColor*vec3(.26,.20,.08)*(1.-smoothstep(.0,.30,t.a-thr))*smoothstep(.62,.95,ao)*(1.-smoothstep(.15,.70,abs(dot(normalize(vN),V))))*(.55+.80*gr)*back*back*back*back*.34;      // (only where the crown turns away from the eye: on every spray it would make the whole hill one khaki board)
        } else if (kind == 3) { // the lit sprays of a wood stand close to the shaded ones and lean to blue, not to yellow; further than a street's width away none of them mirrors the sky (grey-white patches like mould)
          float fw = smoothstep(16.,48.,length(vRel)); c = mix(vec3(cl)*vec3(.80,1.,.62), c, mix(.74,.30,fw))*vec3(.88,.98,.90); c *= mix(1., .62+.022/(cl+.030), fw); s.albedo = c*(.72+.5*card)*mix(.34,1.,smoothstep(.3,.9,ao)); s.trans = .14; s.transCol = c*vec3(1.0,1.05,.55); s.rough = mix(.8,.92,fw); s.f0 *= 1.-.6*fw; s.specOcc = mix(.30,.03,fw); s.N = normalize(s.N+V*max(.40-dot(s.N,V),0.)*1.2*fw);
        } else { c = mix(vec3(cl), c, kind == 4 && vInst.w < .5 ? .52 : .80)*mix(1.,.66,smoothstep(.0,.06,c.g-max(c.r*.98,c.b))); s.albedo = c*(.78+.4*card)*mix(.55,1.,smoothstep(.36,.9,ao)); s.trans = kind == 4 ? .55 : .25; s.transCol = c*(kind == 4 ? vec3(.74,.80,.60) : vec3(1.05,1.,.50)); s.rough = kind == 4 ? .72 : .82; s.specOcc = .25;
          if (kind == 4 && vInst.w > .5) { s.albedo *= .80; s.trans = .16; s.rough = .85; } }      // clumps on the ground: seen against the light they would glow like flowers
        // a wood is not a wall: tops stand in the light, feet in the dark, and between the first row and the ones behind it hangs air, so every row further back is paler and bluer
        float hz = 0.; if (kind == 3) { float dl = length(vRel), fr = smoothstep(16.,48.,dl), b2 = saturate(dot(-V,uSunDir)); hz = fr*(1.-.95*b2)*(.05+.34*smoothstep(24.,60.,abs(vWPos.x)+3.*sin(vWPos.z*.11))+.10*smoothstep(60.,220.,dl)+.12*(1.-smoothstep(3.,15.,vWPos.y)));
          s.albedo *= mix(1., mix(1.,1.95,smoothstep(5.,27.,vWPos.y))*(1.-hz)*(.60+.84*gr), fr); }
        // Light through the crown. The shadow map only knows that the far side of the crown is in the sun, so the sun is looked up beyond the crown and dimmed by the depth of leaves in between (baked ao)
        float mu = saturate(dot(-V,uSunDir)*.5+.5); if (kind != 3) { vec3 fp = vWPos+uSunDir*6.;
          float th = mix(kind == 0 ? .46 : .25,1.,smoothstep(.36,.95,ao)); if (kind == 2) th *= smoothstep(-.75,.45,dot(normalize(vN),uSunDir));      // (it leaves the crown on the side of the sun, the other side stays dark)
          #if LEAF_TAPS > 1
          float sl = (shadow1(fp+vec3(0.,1.5*card,0.))+shadow1(fp-vec3(1.1*(card-.5),1.6-1.1*card,0.)))*.5;
          #else
          float sl = th > (kind == 0 ? .50 : .34) ? shadow1(fp+vec3(0.,1.5*card,0.)) : .5;
          #endif
          s.emissive = s.transCol*uSunColor*mix(kind == 0 ? .40 : .28,1.,sl)*th*(.026+.070*mu*mu*mu)*(kind == 0 ? 1.9 : kind == 2 ? .62 : vInst.w > .5 ? .30 : kind == 4 ? .20+.62*card : 1.); }
        ZoneInfo zi = zoneAt(vWPos.z); vec3 sk = envDiff(hz > 0. ? vec3(0.,1.,0.) : normalize(vec3(-V.x,.55,-V.z)), zi); s.emissive += sk*(s.transCol*s.trans*(kind == 0 ? .34+.32*ao : .085+.255*ao)+vec3(.150,.190,.182)*hz);       // sky light shining through the leaves; the air between the rows of a wood
        if (cap > 0.) { float k = smoothstep(.25,.6,cap); s.albedo = mix(s.albedo, vec3(.80,.84,.90)*(.86+.14*t.r), k); s.trans *= 1.-k; s.emissive *= 1.-k; s.rough = mix(s.rough,.85,k); }
      } else { surfLib(s, id, vUv, 1.); s.albedo *= vCol.rgb; s.rough = clamp(s.rough, .5, 1.);
        #if LEAF_TAPS > 1
        if (id == ${SURF.BARK}) { // relief of old bark: long plates with furrows between them, short cross cracks, a crust of grey-green lichen on the side of the weather
          float px = length(gPx)+length(gPy), nr = 1.-smoothstep(.010,.045,px); vec3 e1 = cross(gPy,s.Ng), e2 = cross(s.Ng,gPx), T1 = e1*gUx.x+e2*gUy.x, T2 = e1*gUx.y+e2*gUy.y; float im = inversesqrt(max(max(dot(T1,T1),dot(T2,T2)),1e-20)); vec2 h0 = barkH(vUv);
          if (nr > 0.) { float e = .006; vec2 g = vec2(barkH(vUv+vec2(e,0.)).x, barkH(vUv+vec2(0.,e)).x)-h0.x; s.N = normalize(s.N-(T1*g.x+T2*g.y)*im*1.9*nr); }
          s.albedo *= mix(1., .42+.95*h0.x, .35+.65*nr); s.ao *= mix(1., .55+.45*smoothstep(.15,.55,h0.x), nr); float li = smoothstep(.54,.70,vnoise(vWPos.xz*2.1+vWPos.y*1.7)+.30*(h0.y-.5))*smoothstep(.15,.5,h0.x); s.albedo = mix(s.albedo, vec3(.20,.225,.165)*(.7+.6*h0.y), li*.55); s.rough = mix(s.rough,.92,li*.6); }
        #endif
        if (snow > 0. && s.N.y > .1) { float k = snow*smoothstep(.35,.62,normalize(vN).y+.25*(vnoise(vWPos.xz*7.)-.5)); s.albedo = mix(s.albedo, vec3(.80,.84,.90), k); s.rough = mix(s.rough,.85,k); } }`;
