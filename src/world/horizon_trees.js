// Cheap trees for the distance, by the hundred: a trunk and a few big sprays from the leaf atlas in the material of the life kit (foliage), so that they stand next to its trees without a seam.
//   forest(ctx, group, { kind, list: [[x, y, z, height]], lod, seed, hue: [lo, hi], cast })      one InstancedMesh, local coordinates of the group; life trees are for everything nearer than 35 m
//   kind 'maple' | 'cedar' | 'green' (round broad-leaved crown) | 'pine'      lod 0: 45 sprays, 1: 20, 2: 10
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { makeRng } from '../util.js';
import { leafUV } from './life_leaf.js';
import { treeMaterial } from './life_trees.js';

const TAU = Math.PI * 2, K = { green: 1, maple: 2, needle: 3 };
let mat = null; export const forestMaterial = ctx => mat ||= treeMaterial(ctx);
function spray(g, p, X, Y, n, cell, ao, kind, tint, seed) { const [u0, v0, u1, v1] = leafUV(cell); g.surf(SURF.LEAF).ao(ao).rgb(tint, tint, tint).seed(seed); g._em = kind; g._ro = 60; const q = (a, b) => [p[0] + X[0] * a + Y[0] * b, p[1] + X[1] * a + Y[1] * b, p[2] + X[2] * a + Y[2] * b], A = q(-1, -1), B = q(1, -1), C = q(1, 1), D = q(-1, 1);
  const i0 = g.v(...A, ...n, u0, v0), i1 = g.v(...B, ...n, u1, v0), i2 = g.v(...C, ...n, u1, v1), i3 = g.v(...D, ...n, u0, v1); g.tri(i0, i1, i2).tri(i0, i2, i3); }
const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
// all of them are 1 m high and get their size from the instance
const MAKE = {
  maple(r, g, lod) { // flat tiers, wider than high
    const n = [34, 16, 8][lod]; for (let i = 0; i < n; i++) { const t = (i + .5) / n, a = i * 2.39996 + r.range(-.3, .3), y = .34 + .62 * t, R = .46 * Math.sqrt(Math.max(0, 1 - ((y - .52) / .50) ** 2)), q = R * Math.sqrt(.25 + .75 * r()), c = Math.cos(a), s = Math.sin(a), z = [.17, .24, .34][lod] * r.range(.75, 1.25), dip = r.range(-.45, .05), w = r.range(-.5, .5), ro = r() * TAU;
      const N = nrm([c * .7 + r.range(-.3, .3), .85 + (y - .5), s * .7 + r.range(-.3, .3)]), u = nrm([Math.cos(ro), dip * .5, Math.sin(ro)]), v = nrm([-Math.sin(ro), w, Math.cos(ro)]); spray(g, [c * q, y, s * q], u.map(x => x * z), v.map(x => x * z), N, 'mapC', .46 + .54 * Math.min(1, q / Math.max(R, .05) * .6 + t * .5), K.maple, r.range(.84, 1.06), r.int(0, 255)); }
    // some sprays stand upright, otherwise the crown is thin from the side
    for (let i = 0; i < [11, 6, 3][lod]; i++) { const a = i * 2.1 + .4, z = [.17, .22, .31][lod], y = r.range(.38, .74), q = r.range(.05, .3); spray(g, [Math.cos(a) * q, y, Math.sin(a) * q], [Math.cos(a * 1.7) * z, 0, Math.sin(a * 1.7) * z], [0, z, 0], nrm([Math.cos(a), .7, Math.sin(a)]), 'mapC', .62, K.maple, .95, r.int(0, 255)); } return .012; },
  green(r, g, lod) { const n = lod ? 12 : 34; for (let i = 0; i < n; i++) { const t = (i + .5) / n, a = i * 2.39996, y = .26 + .68 * t, R = .40 * Math.sqrt(Math.max(0, 1 - ((y - .56) / .46) ** 2)), q = R * r.range(.75, 1), c = Math.cos(a), s = Math.sin(a), z = (lod ? .27 : .17) * r.range(.85, 1.15), N = nrm([c, .8 + (y - .5) * 1.4, s]), u = [-s, 0, c], v = nrm([-c * .5, .85, -s * .5]); spray(g, [c * q, y, s * q], u.map(x => x * z), v.map(x => x * z), N, 'bush', .42 + .58 * t, K.green, r.range(.8, 1.05), r.int(0, 255)); } return .02; },
  cedar(r, g, lod) { // a dark spindle: tufts that hang outwards, never two at the same height
    const n = [48, 28, 11][lod]; for (let i = 0; i < n; i++) { const t = Math.pow((i + .5) / n, .82), y = .14 + .84 * t, a = i * 2.39996 + r.range(-.3, .3), c = Math.cos(a), s = Math.sin(a), R = .135 * Math.pow(1 - t, .62) * r.range(.7, 1.25) + .008, h = [.092, .112, .175][lod] * r.range(.75, 1.3) * (1.15 - .45 * t), w = [.088, .108, .155][lod] * r.range(.8, 1.25) * (1.15 - .6 * t);
      spray(g, [c * R * .72, y, s * R * .72], [-s * w, r.range(-.2, .2) * w, c * w], nrm([-c * .42, 1, -s * .42]).map(x => x * h), nrm([c, .55, s]), i & 1 ? 'cedA' : 'cedB', (.28 + .40 * t) * r.range(.8, 1.1), K.needle, lod ? r.range(.32, .52) : r.range(.50, .80), r.int(0, 255)); } return .016; },
  pine(r, g, lod) { const T = lod ? 4 : 7; for (let j = 0; j < T; j++) { const t = j / (T - 1), a = j * 2.4 + .7, q = .30 * (1 - t * .8), c = Math.cos(a) * q, s = Math.sin(a) * q, y = .38 + .58 * t, z = (.26 - .10 * t); for (let i = 0; i < (lod ? 2 : 4); i++) { const b = i * 1.57 + r(); spray(g, [c + r.range(-.05, .05), y + i * .018, s + r.range(-.05, .05)], [Math.cos(b) * z, r.range(-.03, .03), Math.sin(b) * z], [-Math.sin(b) * z, r.range(-.03, .03), Math.cos(b) * z], nrm([c, 1, s]), 'pinC', .45 + .5 * t, K.needle, r.range(.5, .7), r.int(0, 255)); } } return .022; },
};
const CACHE = new Map();
function model(kind, lod, v) { const key = kind + lod + v; let g = CACHE.get(key); if (g) return g; g = new GeoBuilder(); const r = makeRng(77 + v * 13 + lod), w = MAKE[kind](r, g, lod); g.set(SURF.BARK, '#8a7a70', { ao: .75 }); g._em = 0; g._ro = 0; g.cyl([0, -.06, 0], [.02, kind === 'cedar' ? .9 : .62, .01], w, w * .35, lod ? 3 : 5, { caps: false }); const geo = g.geometry(); CACHE.set(key, geo); return geo; }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _y = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function forest(ctx, group, { kind = 'maple', list, lod = 0, seed = 1, hue = [.3, .95], snow = 0, cast = false, mirror = false } = {}) {
  if (!list.length) return null; const src = model(kind, lod, seed % 3), geo = new THREE.BufferGeometry(); for (const n in src.attributes) geo.setAttribute(n, src.attributes[n]); geo.setIndex(src.index); const r = makeRng(seed * 7 + 3), D = new Float32Array(list.length * 4), im = new THREE.InstancedMesh(geo, forestMaterial(ctx), list.length);
  list.forEach(([x, y, z, h = 7, hu], i) => { _q.setFromAxisAngle(_y, r() * TAU); const w = h * r.range(.88, 1.15); im.setMatrixAt(i, _m.compose(_p.set(x, y - .15, z), _q, _s.set(w, h, w))); D.set([snow, hu ?? r.range(hue[0], hue[1]), r(), 0], i * 4); }); geo.setAttribute('aInstData', new THREE.InstancedBufferAttribute(D, 4));
  im.instanceMatrix.needsUpdate = true; geo.boundingBox = src.boundingBox; geo.boundingSphere = src.boundingSphere; im.computeBoundingSphere(); im.computeBoundingBox(); im.name = 'forest-' + kind; im.matrixAutoUpdate = false; im.userData.noMirror = !mirror; if (cast) im.layers.enable(1); group.add(im); return im;
}
