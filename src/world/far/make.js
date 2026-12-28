// ---------------------------------------------------------------------------
// The arithmetic of a place that is built while he runs: no DOM, no graphics card. Runs in a worker (worker.js), in the tools and tests also on the page itself.
//   make(id, quality, old)   -> { id, parts: [{ o, p }], lamps }      old: lamps of the neighbours that already lie in the lamp texture
// A place is a list of parts, <id>_shapes.js:   export default q => ({ parts: [part, ..], lamps: [[x, y, S, r, g, b, size, reach], ..] })
//   { s0, s1, name, build(k, L), seed, lodDist, ... }        a chunk of the building kit (wa.js chunk): near, middle and far version, one draw call each
//   { s0, s1, name, mat, build(g, detail, L), lodDist, .. }  a mesh of a material of the place itself (materials() in <id>.js). detail 1 near on big cards, .55 on phones, .25 the far version (only with lodDist; rough: [phones, big cards] another detail for it)
//                                                            raw: positions stay floats in metres (for shaders that move the vertices)
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { zone, LOOP } from '../../config.js';
import { shape } from '../wa.js';
import { GeoBuilder, pack } from '../../gfx/geo.js';
import { gather, merge, cells, glow, put, PER, CELL, GS, ROW0, ROWS, FROW, LPR, NS, GZ } from '../../gfx/lamps_bake.js';
import { SHAPES } from './shapes.js';

function own({ s0, s1, build, lodDist, raw, rough = [.18, .25] }, q) {
  const make = d => { const g = new GeoBuilder(); build(g, d, s1 - s0); if (!g.verts) return null; const geo = g.geometry(); if (!raw) return pack(geo); geo.computeBoundingSphere(); geo.computeBoundingBox(); return geo; };
  return { near: make(q.lean ? .55 : q.level < 3 ? .75 : 1), far: lodDist ? make(rough[q.lean ? 0 : 1]) : null };
}
export function make(id, q, old = []) {
  const i = Object.keys(SHAPES).indexOf(id), Z = zone(id), set = SHAPES[id](q), parts = [], raw = [], m = new THREE.Matrix4();
  for (const o of set.parts) {
    const p = o.mat ? own(o, q) : shape(o, q), g = o.mat ? null : p.near || p.mid, k = g?.userData.pack, l = g && gather(g, k?.s || 1, null); if (l) { m.identity(); if (k) m.makeScale(k.s, k.s, k.s).setPosition(k.c); put(l, m, o.s0, false, raw); }
    const { build, ...meta } = o; parts.push({ o: meta, p }); void build;
  }
  for (const [x, y, S, r, g, b, s = .3, R = 0, burn = 0] of set.lamps || []) raw.push({ x, y, S: ((S % LOOP) + LOOP) % LOOP, r, g, b, s, R, burn, nx: 0, ny: 0, nz: 0, f: 0 });
  const L = merge(raw), a = Math.floor((Z.s0 - 16) / CELL), b = Math.min(NS, Math.ceil((Z.s1 + 16) / CELL)), k0 = Math.floor((Z.s0 - 28) / GS), k1 = Math.min(GZ, Math.ceil((Z.s1 + 28) / GS)), R = cells(L, ROW0 + ROWS + i * FROW, FROW * LPR, a, b, Math.min(PER, Math.max(1, q.lamps ?? 4)), old);
  return { id, parts, lamps: { rows: R.rows, lamps: R.lamps, grid: R.grid, kept: R.kept, a, V: glow([...old, ...L], k0, k1), k: k0 } };
}

// --- from the worker to the page: plain arrays, moved and not copied
const GEO = ['near', 'mid', 'far', 'cloth', 'farCloth'];
export function wrap(r) {
  const T = new Set(), arr = a => { T.add(a.buffer); return a; };
  for (const { p } of r.parts) for (const n of GEO) { const g = p[n]; if (!g) continue; const A = {}; for (const k in g.attributes) { const t = g.attributes[k]; A[k] = [arr(t.array), t.itemSize, t.normalized]; } const s = g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere), b = g.boundingBox || (g.computeBoundingBox(), g.boundingBox), q = g.userData.pack; p[n] = { A, I: arr(g.index.array), s: [...s.center.toArray(), s.radius], b: [...b.min.toArray(), ...b.max.toArray()], q: q && [...q.c.toArray(), q.s] }; }
  const l = r.lamps; for (const k of ['lamps', 'grid', 'V']) arr(l[k]); return [r, [...T]];
}
export function unwrap(r) {
  for (const { p } of r.parts) for (const n of GEO) { const g = p[n]; if (!g || g.isBufferGeometry) continue; const G = new THREE.BufferGeometry(); for (const k in g.A) G.setAttribute(k, new THREE.BufferAttribute(...g.A[k])); G.setIndex(new THREE.BufferAttribute(g.I, 1)); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(g.s[0], g.s[1], g.s[2]), g.s[3]); G.boundingBox = new THREE.Box3(new THREE.Vector3(g.b[0], g.b[1], g.b[2]), new THREE.Vector3(g.b[3], g.b[4], g.b[5])); if (g.q) G.userData.pack = { c: new THREE.Vector3(g.q[0], g.q[1], g.q[2]), s: g.q[3] }; p[n] = G; }
  return r;
}
