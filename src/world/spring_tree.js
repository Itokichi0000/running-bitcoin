// ---------------------------------------------------------------------------------------------------------
// SPRING, the old cherry. One tree of three hundred years: a hollow, twisted trunk on the quay, limbs of seventeen metres that reach over the canal, timber crutches under them (a row of such props is what one
// remembers of every famous old cherry in Japan), blossom in heavy clouds on the limbs and in hanging curtains at their ends. The same model, turned and scaled, stands a second and a third time further on.
//
//   bigCherry(lod) -> GeoBuilder       local frame: trunk at 0, +x = towards the canal, y = 0 the ground. X0 = how far the trunk stands from the axis: everything over |x| < LANE keeps above CLEAR
//   place(ctx, { side, x, y, S, scale, yaw })  adds a chunk: near model for the camera, light model for shadows and water, light model alone from 85 m on
// Material and leaf atlas are those of the life kit (life_trees.js: SURF.LEAF, aMat.y = kind of leaf, aMat.z = how freely it moves).
// ---------------------------------------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { makeRng } from '../util.js';
import { leafUV } from './life_leaf.js';
import { treeMaterial } from './life_trees.js';

const { sin, cos, PI, min, max, hypot, abs, pow, floor, round } = Math, TAU = PI * 2;
const norm = v => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const perp = d => norm(abs(d[1]) < .9 ? [-d[2], 0, d[0]] : [1, 0, 0]);
const X0 = 16.4, LANE = 6.6, CLEAR = 11.0;                             // the crown stays out of the space of the runner
const low = x => { const w = abs(x - X0); return w < LANE ? CLEAR : w < 10.6 ? CLEAR - (w - LANE) * .75 : 4.6; };      // lowest allowed height at local x
const SOFT = y => min(60, max(0, y - 2) * 4);

function limb(g, P, R, seg, { lump = 0, flute = 0 } = {}) {
  let X = perp(norm(add(P[1], P[0], -1))), prev = null, L = 0;
  for (let i = 0; i < P.length; i++) { const T = norm(add(P[min(i + 1, P.length - 1)], P[max(i - 1, 0)], -1)); X = norm(add(X, T, -(X[0] * T[0] + X[1] * T[1] + X[2] * T[2]))); const Y = cross(T, X); if (i) L += hypot(...add(P[i], P[i - 1], -1)); const row = [], per = TAU * R[0]; g._ro = SOFT(P[i][1]) | 0;
    for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, c = cos(a), s = sin(a), w = 1 + lump * (sin(a * 2 + i * 1.7) * .6 + sin(a * 3 - i * 2.3) * .4) + flute * (sin(a * 5 + i * .55) * .6 + sin(a * 3 + i * .9) * .4), q = R[i] * w, n = [X[0] * c + Y[0] * s, X[1] * c + Y[1] * s, X[2] * c + Y[2] * s]; row.push(g.v(P[i][0] + n[0] * q, P[i][1] + n[1] * q, P[i][2] + n[2] * q, n[0], n[1], n[2], k / seg * per, L, min(1, .55 + w * .42))); }
    if (prev) for (let k = 0; k < seg; k++) g.tri(prev[k], prev[k + 1], row[k + 1]).tri(prev[k], row[k + 1], row[k]); prev = row; }
}
function grow(r, p, d, L, n, crook, tend, tk) { const P = [p], D = [d = norm(d)]; for (let i = 0; i < n; i++) { d = norm([d[0] + r.range(-crook, crook) + tend[0] * tk, d[1] + r.range(-crook, crook) * .8 + tend[1] * tk, d[2] + r.range(-crook, crook) + tend[2] * tk]); p = add(p, d, L / n); if (p[1] < low(p[0]) + .4) p[1] += (low(p[0]) + .4 - p[1]) * .7; P.push(p); D.push(d); } return { P, D }; }
const taper = (n, a, b, e = 1) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * pow(i / n, e));
const at = (b, t) => { const q = t * (b.P.length - 1), i = min(b.P.length - 2, q | 0), f = q - i; return add(mul(b.P[i], 1 - f), b.P[i + 1], f); }, dirAt = (b, t) => b.D[min(b.D.length - 1, round(t * (b.D.length - 1)))];
// smooth crooked line through control points
function spline(C, n, r, j) { const P = [], D = [], m = C.length - 1, q = (a, b, c, d, t) => { const u = t * t, v = u * t; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * u + (3 * b - a - 3 * c + d) * v); }; for (let i = 0; i <= n; i++) { const s = i / n * m, k = min(m - 1, s | 0), t = s - k, a = C[max(0, k - 1)], b = C[k], c = C[k + 1], d = C[min(m, k + 2)]; const w = i > 1 && i < n ? j : 0; P.push([0, 1, 2].map(e => q(a[e], b[e], c[e], d[e], t) + r.range(-w, w))); } for (let i = 0; i <= n; i++) D.push(norm(add(P[min(n, i + 1)], P[max(0, i - 1)], -1))); return { P, D }; }

function card(g, p, X, Y, n, cell, { hang = false, f0 = 40, f1 = 90, mirror = false } = {}) {
  const [u0, v0, u1, v1] = leafUV(cell), a = mirror ? u1 : u0, b = mirror ? u0 : u1, vb = hang ? v1 : v0, vt = hang ? v0 : v1; g._ro = f0;
  const i0 = g.v(p[0] - X[0], p[1] - X[1], p[2] - X[2], n[0], n[1], n[2], a, vb), i1 = g.v(p[0] + X[0], p[1] + X[1], p[2] + X[2], n[0], n[1], n[2], b, vb); g._ro = f1;
  const i2 = g.v(p[0] + X[0] + Y[0], p[1] + X[1] + Y[1], p[2] + X[2] + Y[2], n[0], n[1], n[2], b, vt), i3 = g.v(p[0] - X[0] + Y[0], p[1] - X[1] + Y[1], p[2] - X[2] + Y[2], n[0], n[1], n[2], a, vt); g.tri(i0, i1, i2).tri(i0, i2, i3);
}
const span = (d, a, w, h) => { const A = perp(d), B = cross(d, A), c = cos(a), s = sin(a); return [mul([A[0] * c + B[0] * s, A[1] * c + B[1] * s, A[2] * c + B[2] * s], w / 2), mul(d, h)]; };

// limbs: control points from the trunk outwards, radius at the root. The first four hang over the water
const LIMBS = [
  [[[.5, 3.2, 0], [2.2, 6.4, .5], [5.2, 10.2, .2], [9.5, 12.6, .9], [13.6, 13.0, .2], [17.2, 12.2, 1.2]], .36],
  [[[.3, 3.4, .3], [1.6, 7.2, 2.0], [4.4, 10.4, 4.6], [8.4, 12.2, 6.6], [12.4, 12.4, 8.2], [15.4, 11.7, 9.6]], .30],
  [[[.4, 3.1, -.3], [1.8, 6.6, -2.2], [4.6, 9.9, -4.4], [8.6, 11.6, -6.6], [12.8, 12.3, -7.6], [16.0, 11.8, -9.4]], .31],
  [[[.2, 3.6, 0], [1.2, 8.4, -.4], [3.4, 12.6, -.2], [6.6, 15.2, -1.2], [10.2, 16.2, -.6]], .27],
  [[[0, 3.0, .5], [.2, 5.2, 2.8], [.8, 6.8, 6.4], [.9, 7.4, 10.2], [1.5, 6.9, 13.4]], .30],
  [[[0, 2.9, -.5], [.4, 5.0, -3.0], [.6, 6.6, -6.6], [1.2, 7.0, -10.4], [1.4, 6.5, -13.0]], .29],
  [[[-.4, 3.3, .2], [-1.4, 6.8, 1.2], [-3.4, 9.6, 2.6], [-6.4, 10.8, 3.4]], .25],
  [[[-.3, 3.4, -.2], [-1.2, 7.6, -1.6], [-2.8, 10.8, -3.6], [-5.4, 12.2, -5.0]], .24],
  [[[0, 3.8, 0], [-.3, 9.0, .3], [.4, 13.2, .8], [1.2, 16.4, .4]], .24]];

export function bigCherry(lod) {
  const r = makeRng(1717), g = new GeoBuilder(), A = [], bark = (t = '#5a4f4c', ao = .95) => { g.set(SURF.BARK, t, { ao }); g._em = 0; }; bark();
  // trunk: broad foot with roots, deep flutes, a slow twist; it leans back and then turns to the water
  { const P = [[0, -.4, 0], [-.05, .2, 0], [-.18, .9, .05], [-.22, 1.7, .05], [-.05, 2.5, 0], [.12, 3.3, 0], [.1, 4.1, 0]]; limb(g, P, [1.95, 1.42, 1.12, 1.0, .98, .92, .5], lod ? 9 : 26, { lump: .10, flute: .13 });
    if (!lod) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r.range(-.25, .25), L = r.range(1.5, 3.2); limb(g, [[cos(a) * .9, .75, sin(a) * .9], [cos(a) * 1.45, .28, sin(a) * 1.45], [cos(a + .2) * (1.4 + L * .5), .10, sin(a + .2) * (1.4 + L * .5)], [cos(a + .1) * (1.4 + L), -.12, sin(a + .1) * (1.4 + L)]], [.36, .30, .19, .08], 7, { lump: .12 }); }
    // moss on the weather side
    if (!lod) { g.set(SURF.MOSS, '#b9c98a', { ao: .75 }); g._ro = 0; for (let i = 0; i < 10; i++) { const a = PI + r.range(-1.2, 1.2), y = r.range(.3, 3.0), R = y < .8 ? 1.35 : 1.08, w = r.range(.25, .5), n = [cos(a), .25, sin(a)], c = [cos(a) * R, y, sin(a) * R], T = [-sin(a), 0, cos(a)]; const q = [-1, 0, 1].map(u => [-1, 0, 1].map(v => g.v(c[0] + T[0] * u * w - n[0] * .16 * (u * u + v * v), c[1] + v * w * 1.3, c[2] + T[2] * u * w - n[2] * .16 * (u * u + v * v), n[0] + T[0] * u * .5, .25, n[2] + T[2] * u * .5, u * w, v * w))); for (let j = 0; j < 2; j++) for (let l = 0; l < 2; l++) g.tri(q[j][l], q[j + 1][l + 1], q[j + 1][l]).tri(q[j][l], q[j][l + 1], q[j + 1][l + 1]); } } }
  for (const [C, r0] of LIMBS) { const len = C.reduce((s, p, i) => i ? s + hypot(...add(p, C[i - 1], -1)) : 0, 0), n = round(len * .9), b = spline(C, n, r, .13); bark(); limb(g, b.P, taper(n, r0, .035, .85), lod ? 5 : 10, { lump: .12 });
    const kids = round(len * 1.35); for (let i = 0; i < kids; i++) { const t = .24 + .76 * (i + r()) / kids, p = at(b, t), d = dirAt(b, t), side = i & 1 ? 1 : -1, q = side * r.range(.5, 1.25), dd = [d[0] * cos(q) - d[2] * sin(q), d[1] * .4 + r.range(-.15, .75), d[0] * sin(q) + d[2] * cos(q)], L = r.range(1.9, 4.1) * (1.15 - .5 * t), k = grow(r, p, dd, L, 5, .2, [0, r.chance(.3) ? -.5 : .1, 0], .12); bark('#54494a'); if (!lod || i % 2) limb(g, k.P, taper(5, .075 * (1.2 - .5 * t), .012), lod ? 3 : 5);
      for (const u of [.35, .55, .75, .9, 1]) A.push([at(k, u), dirAt(k, u), t]);
      const m = 4; for (let j = 0; j < m; j++) { const u = .22 + .76 * (j + r()) / m, p2 = at(k, u), e = dirAt(k, u), w = (j & 1 ? 1 : -1) * r.range(.5, 1.3), d2 = [e[0] * cos(w) - e[2] * sin(w), e[1] + r.range(-.3, .6), e[0] * sin(w) + e[2] * cos(w)], b2 = grow(r, p2, d2, r.range(.8, 1.7), 3, .22, [0, -.15, 0], .1); if (!lod) limb(g, b2.P, taper(3, .022, .005), 3); A.push([b2.P[1], b2.D[1], t], [b2.P[2], b2.D[2], t], [b2.P[3], b2.D[3], t]); } }
    for (let u = .4; u <= 1; u += .055) A.push([at(b, u), dirAt(b, u), u]); }
  // blossom: sprays that point outwards, shade between them is painted with the vertex light
  const step = lod ? 3 : 1, per = lod ? 1.75 : 3.0, S0 = lod ? 1.9 : 1.02, C = [3.5, 8.8, 0], R = [15, 7.5, 13];
  A.forEach(([p, d, t], ix) => { if (ix % step) return; const m = floor(per + r()); for (let i = 0; i < m; i++) { const j = lod ? .5 : .3, q = [p[0] + r.range(-j, j), p[1] + r.range(-j, j) * .8, p[2] + r.range(-j, j)], out = norm([(q[0] - C[0]) / R[0], (q[1] - C[1]) / R[1] + .25, (q[2] - C[2]) / R[2]]), w = S0 * r.range(.72, 1.15), dir = norm([d[0] * .6 + r.range(-.9, .9) + out[0] * .3, d[1] * .4 + r.range(-.7, .9), d[2] * .6 + r.range(-.9, .9) + out[2] * .3]), [X, Y] = span(dir, r() * TAU, w, w), mid = add(q, Y, .45); if (mid[1] - w * .5 < low(mid[0])) continue;
    const up = r.range(-.35, .6), nn = norm([out[0] * .7 + r.range(-.35, .35), .32 + out[1] * .5 + up * .6, out[2] * .7 + r.range(-.35, .35)]), loc = mid[1] - p[1], sh = min(1, max(0, .56 + loc * .55 + nn[1] * .28)), v = r.range(.93, 1.05), blush = r();
    g.surf(SURF.LEAF).ao((.40 + .60 * sh) * (.72 + .28 * t)).rgb(min(1, v), min(1, (.90 + .06 * blush) * v), min(1, (.935 + .045 * blush) * v)).seed(r.int(0, 255)); g._em = 0; card(g, add(q, Y, lod ? -.5 : -.12), X, Y, nn, lod ? 'sakC' : r.chance(.5) ? 'sakA' : 'sakB', { f0: 60, f1: 100, mirror: r.chance(.5) }); } });
  // curtains: long whips that hang from the outer thirds of the low limbs and from the rim, a chain of small sprays each
  const whips = lod ? 34 : 120; for (let i = 0, c = 0; i < whips * 3 && c < whips; i++) { const a = r.pick(A), p = a[0]; if (a[2] < .55) continue; const L = min(r.range(1.4, 4.2), p[1] - low(p[0])); if (L < 1) continue; c++; const sw = r.range(-.25, .25), P = [p, add(p, [sw * .6, .12 - L * .3, sw]), add(p, [sw, -L * .7, sw * 1.4]), add(p, [sw * 1.1, -L, sw * 1.5])]; if (!lod) { bark('#5c4e4c', .9); limb(g, P, [.014, .010, .006, .003], 3); }
    const n = max(2, round(L / (lod ? 1.5 : .42))); for (let j = 0; j < n; j++) { const u = (j + .4) / n, q = at({ P }, u), w = (lod ? 1.6 : .74) * r.range(.8, 1.15) * (1.1 - .35 * u), f = r() * TAU, v = r.range(.94, 1.05), blush = r(); g.surf(SURF.LEAF).ao(.62 + .38 * r()).rgb(min(1, v), .92 * v, min(1, .95 * v)).seed(r.int(0, 255)); g._em = 0; void blush; card(g, q, [cos(f) * w / 2, 0, sin(f) * w / 2], [r.range(-.15, .15), -w, r.range(-.15, .15)], norm([-sin(f) * .5 + .3, .45, cos(f) * .5]), lod ? 'sakC' : 'sakB', { hang: !lod, f0: 90, f1: min(230, 110 + 100 * u), mirror: r.chance(.5) }); } }
  return g;
}

let GEO = null, MAT = null;
export function place(ctx, { side = 'L', x = X0, y = 1.6, S, scale = 1, yaw = 0 }) {
  if (!GEO) { const make = l => { const g = bigCherry(l).geometry(); g.setAttribute('aInstData', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, .5, 0]), 4)); return g; }; GEO = ctx.quality.name === 'low' ? [make(1), null] : [make(0), make(1)]; MAT = treeMaterial(ctx); }
  const s0 = S - 20, M = new THREE.Matrix4().makeRotationY((side === 'L' ? 0 : PI) + yaw).scale(new THREE.Vector3(scale, scale, scale)).setPosition(side === 'L' ? -x : x, y, -20);
  const put = (g, layers) => { const m = new THREE.InstancedMesh(g, MAT, 1); m.setMatrixAt(0, M); m.computeBoundingSphere(); m.computeBoundingBox(); m.updateMatrix(); m.matrixAutoUpdate = false; m.name = 'spring-cherry'; m.layers.set(layers[0]); for (const l of layers.slice(1)) m.layers.enable(l); return m; };
  const object = new THREE.Group(), lod = new THREE.Group(), light = GEO[1] || GEO[0]; if (GEO[1]) { const near = put(GEO[0], [0]), proxy = put(light, [1, 2]); object.add(near, proxy); object.userData.mirror = on => { near.visible = !on; on ? proxy.layers.enable(0) : proxy.layers.disable(0); }; } else object.add(put(light, [0, 1])); lod.add(put(light, [0, 1]));
  return ctx.world.add({ s0, s1: S + 20, object, lod, lodDist: 62, behind: 30, far: 520, name: 'spring-cherry' });
}
