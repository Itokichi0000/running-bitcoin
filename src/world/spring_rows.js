// ---------------------------------------------------------------------------------------------------------
// SPRING, the rows of houses. A canal town of eighty houses would be 100 MB as merged streets. Here every KIND of house exists once (near with modelled tiles, middle, far) and is
// set up many times with its own tint, turned to either bank. Both gable ends of a kind are modelled, so one model serves left and right without mirrored writing.
//
//   const T = new Town(ctx, kinds)          kinds = { name: { W, D, build(k) } }, build() stands in the frame of the kit (x 0..W, front z = 0, body to -D)
//   T.put(name, side, x, y, S, tint)        x = distance of the front from the axis, S = near end, tint = '#rrggbb' laid over everything
//   T.back / T.edge = [[side, from, to, seed]]   second rows of roofs 13 m behind the fronts (far models only) / where the quay stands: a plain block that throws the shadow of the wall, so the
//                                           modelled quays need not be drawn into the shadow maps
//   T.place({ s0, s1, share, seed, ground, build(k, L), more(k, L) })   a WA.chunk whose far version (and shadow, if it casts) live in the buffers of the rows (ground: without shadow, `more` always throws one), so far away the whole town costs one call per 40 m
//   T.finish()                              cuts the zone into chunks of 40 m
//
// What is drawn:   camera, near     one instanced mesh per kind that stands closer than NEAR (one draw call for all copies)
//                  camera, middle   the same with the flat-tiled model up to the end of the chunks that are close
//                  camera, far      one merged mesh per chunk, 250 triangles a house
//                  shadows, water, reflection probes    always the merged far mesh: one call per chunk instead of ten kinds times four cascades
//                  second rows and all the cloth of the zone    one mesh each, cut along z (draw range), only where the near models stand
// The instance matrices are written only when the choice changes (a few times per second), nothing is allocated then.
// ---------------------------------------------------------------------------------------------------------
import * as THREE from 'three';
import { Kit, clothMaterial, HP } from './wa_core.js';
import { street, chunk, SURF } from './wa.js';
import { GeoBuilder, instanced } from '../gfx/geo.js';
import { townMaterial } from './spring_mat.js';

const LEN = 40, CUT = 10, LIT = Math.round(Math.sqrt(4.6 / 60) * 255), _m = new THREE.Matrix4(), _c = new THREE.Color();
// index buffer sorted by slices of `d` metres along the canal, returns their offsets (as slices() of wa.js, which works on packed chunks)
function cutZ(geo, d) { const I = geo.index.array, P = geo.attributes.position.array, n = Math.max(1, Math.ceil(-geo.boundingBox.min.z / d) + 1), of = new Uint32Array(n + 1), T = I.length / 3, at = new Uint16Array(T); for (let i = 0; i < T; i++) of[(at[i] = Math.max(0, Math.min(n - 1, Math.floor(-(P[I[i * 3] * 3 + 2] + P[I[i * 3 + 1] * 3 + 2] + P[I[i * 3 + 2] * 3 + 2]) / 3 / d)))) + 1]++;
  for (let i = 0; i < n; i++) of[i + 1] += of[i]; const p = of.slice(), J = new I.constructor(I.length); for (let i = 0; i < T; i++) { const q = p[at[i]]++ * 3; J[q] = I[i * 3]; J[q + 1] = I[i * 3 + 1]; J[q + 2] = I[i * 3 + 2]; } I.set(J); return of; }

export class Town {
  constructor(ctx, kinds) {
    this.ctx = ctx; const q = ctx.quality; this.tiles = q.tiles !== false && !q.lean; this.near = q.level < 3 ? 36 : 46; this.far = q.lean ? 76 : 88; this.view = 440; this.cl = new Kit({}); this.shared = new Map(); this.K = {}; this.H = []; this.back = []; this.edge = []; this.extra = [];
    for (const n in kinds) this.K[n] = { ...kinds[n], name: n, at: [] };
  }
  put(name, side, x, y, S, tint = '#ffffff') { const K = this.K[name]; if (!K) { console.warn('spring: no house', name); return S; } const h = { K, side, x, y, S, tint, W: K.W, i: K.at.length, lv: -1, o: 0 }; K.at.push(h); this.H.push(h); return S + K.W; }
  // a model in the frame of a front that looks at the camera: both ends are 'near' for the kit then
  _make(K, o) { const k = new Kit({ ...o, seed: 1, density: this.ctx.quality.density }); k.side = 'F'; k.y0 = 1.6; K.build(k); const M = k.g.M.a; for (let i = 0; i < k.g.M.n; i += 4) { const id = M[i]; if ((id === SURF.SHOJI || id === SURF.LATTICE) && M[i + 1] === 0 && (M[i + 3] * 7 & 15) < 8) M[i + 1] = LIT; else if (id === SURF.SHOP) M[i + 1] = LIT + 12; } return k; }      // early morning: half of the rooms already have a lamp burning, the shops are open
  _mat(h, z0 = 0, out = _m) { out.makeRotationY(h.side === 'L' ? HP : -HP); out.setPosition(h.side === 'L' ? -h.x : h.x, h.y, z0 - (h.side === 'L' ? h.S : h.S + h.W)); return out; }
  // one stretch of the zone that is modelled by itself. Near and middle version as every WA.chunk; the far one goes into the merged mesh of the rows, at exactly the distance where that takes over; cloth goes into the one cloth of the zone
  place({ s0, s1, build, more = null, ground = false, share, ...o }) {
    const c0 = Math.floor(s0 / LEN) * LEN, key = share && share + '|' + (s1 - s0), T = this; this.extra.push([s0, build, s1 - s0, ground]); if (more) this.extra.push([s0, more, s1 - s0, false]); let mine = key && this.shared.get(key);
    const c = chunk(this.ctx, { s0, s1, cast: false, share, lodDist: this.far + s0 - c0, far: this.view, ...o, build(k, L) { build(k, L); more?.(k, L); if (!k.lod && k.c.verts && !mine) { mine = k.c; if (key) T.shared.set(key, mine); } k.c = new GeoBuilder(); } });
    if (mine) this.cl.c.append(mine, new THREE.Matrix4().makeTranslation(0, 0, -s0)); for (const d of [c.object, c.lod]) d.traverse(m => { if (m.material === this.ctx.mats.surface) m.material = townMaterial(this.ctx); }); c.lod.clear(); return c;
  }
  finish() {
    const { ctx, H } = this, { world, scene } = ctx, mat = townMaterial(ctx), root = this.root = new THREE.Group(); root.name = 'spring-town'; root.matrixAutoUpdate = false; scene.add(root); this.sets = [];
    const nC = Math.ceil(Math.max(...H.map(h => h.S + h.W)) / LEN), solid = Array.from({ length: nC }, () => new Kit({ lod: true })), cloth = this.cl, backs = new Kit({ lod: true });
    const lin = t => _c.set(t).clone();      // working colour space of the instances is linear
    for (const n in this.K) { const K = this.K[n]; if (!K.at.length) continue; const lv = [this.tiles ? this._make(K, {}) : null, this._make(K, { mid: true }), this._make(K, { lod: true })], src = lv[0] || lv[1];
      for (const h of K.at) { const c = Math.min(nC - 1, (h.S + h.W / 2) / LEN | 0); h.c = c; h.col = lin(h.tint); solid[c].g.append(lv[2].g, this._mat(h, c * LEN), { tint: h.tint }); if (src.c.verts) cloth.c.append(src.c, this._mat(h, 0)); }
      K.mesh = lv.slice(0, 2).map((k, l) => k && this._pool(k.g.geometry(), K.at.length, `spring-${n}-${l}`)); if (K.mesh[0]) this.sets.push(K.mesh[0]); this.sets.push(K.mesh[1]); K.on = [-1, -1]; }
    // one buffer per chunk, in this order: second rows | houses and edges | far models of the single buildings | far models of the ground. Far away the camera draws all of it, the water all but the first part; close by the water draws the second part;
    // the shadow maps the first three: a street of single buildings costs one call per cascade, not one per building
    const cut = (L, c) => L.map(([d, a, b, sd = 1]) => [d, Math.max(a, c * LEN) - c * LEN, Math.min(b, (c + 1) * LEN) - c * LEN, sd + c * 7]).filter(q => q[2] - q[1] > 1), bo = [0], part = solid.map((k, c) => { for (const [d, a, b] of cut(this.edge, c)) { const l = d === 'L' ? -19 : 13.6; k.g.set(SURF.STONE_CUT, '#b9b4a8').box(l, -.6, -b, l + 5.4, 1.5, -a, { skip: '-y' }); }
      const all = new Kit({ lod: true }); for (const [d, a, b, sd] of cut(this.back, c)) if (b - a > 6) street(all, d, { x: 30, y: 2.1, s: a, len: b - a, seed: sd, kinds: [[6, 'machiya'], [2, 'kura'], [2.5, 'gap']], jitter: 3 }); const n = all.g.tris * 3; if (n) backs.g.append(all.g, new THREE.Matrix4().makeTranslation(0, 0, -c * LEN)); bo.push(backs.g.tris * 3); all.c = new GeoBuilder(); if (k.g.verts) all.g.append(k.g, new THREE.Matrix4()); const m = all.g.tris * 3, ends = [];
      for (const grd of [false, true]) { for (const [s0, build, L, gr] of this.extra) if (!!gr === grd && (s0 / LEN | 0) === c) { all.push().translate(0, 0, c * LEN - s0); build(all, L); all.pop(); }
        // cloth far away: flat pieces in the solid material, seen from both sides
        if (all.c.verts) { const f = all.c, i0 = all.g.I.n; for (let i = 2; i < f.M.n; i += 4) f.M.a[i] = 176; all.g.append(f, new THREE.Matrix4()); const i1 = all.g.I.n; all.g.I.need(i1 - i0); const A = all.g.I.a; for (let i = i0, j = i1; i < i1; i += 3, j += 3) { A[j] = A[i]; A[j + 1] = A[i + 2]; A[j + 2] = A[i + 1]; } all.g.I.n = i1 * 2 - i0; all.c = new GeoBuilder(); } ends.push(all.g.I.n); }
      solid[c] = all; return [n, m, ends[0], ends[1]]; });
    this.C = solid.map((s, c) => { const object = new THREE.Group(), lod = new THREE.Group(); if (!s.g.verts) return null; const geo = s.g.geometry(), far = new THREE.Mesh(geo, mat), proxy = new THREE.Mesh(geo, mat), [n, m1, m2, m3] = part[c]; for (const m of [far, proxy]) { m.updateMatrix(); m.matrixAutoUpdate = false; }
      const mirror = cam => { const e = cam.projectionMatrix.elements; return Math.abs(e[2]) + Math.abs(e[6]) > 1e-6; };
      far.onBeforeRender = (r, sc, cam) => cam.isOrthographicCamera ? geo.setDrawRange(0, m2) : mirror(cam) ? geo.setDrawRange(n, m3 - n) : geo.setDrawRange(0, m3); proxy.onBeforeRender = (r, sc, cam) => cam.isOrthographicCamera ? geo.setDrawRange(0, m2) : geo.setDrawRange(n, m1 - n);
      far.layers.enable(1); proxy.layers.set(1); proxy.layers.enable(2); proxy.name = far.name = 'spring-houses'; lod.add(far); object.add(proxy); object.userData.mirror = on => { on ? proxy.layers.enable(0) : proxy.layers.disable(0); };
      return world.add({ s0: c * LEN, s1: (c + 1) * LEN, object, lod, lodDist: this.far, behind: 34, far: this.view, name: 'spring-houses' }); });
    const zone = (g, mt, name) => { const m = new THREE.Mesh(g, mt); m.name = name; m.matrixAutoUpdate = false; m.updateMatrix(); m.frustumCulled = false; m.visible = false; root.add(m); return m; };
    const bg = backs.g.geometry(), cg = cloth.c.geometry(), cm = clothMaterial(ctx), twin = g => { const t = new THREE.BufferGeometry(); for (const n in g.attributes) t.setAttribute(n, g.attributes[n]); t.setIndex(g.index); t.boundingBox = g.boundingBox; t.boundingSphere = g.boundingSphere; return t; }; this.bo = bo; this.co = cutZ(cg, CUT); this.cl = this.shared = null;
    this.Q = [0, 1].map(i => { const back = zone(i ? twin(bg) : bg, mat, 'spring-back'), cloth = zone(i ? twin(cg) : cg, cm, 'spring-cloth'); back.userData.noMirror = true; return { z: 0, a: 99, b: -1, back, cloth }; });
    for (const K of Object.values(this.K)) K.on = [0, 0]; this.z0 = 0;
  }
  _pool(geo, cap, name) { const m = new THREE.InstancedMesh(geo, townMaterial(this.ctx, true), cap); m.name = name; m.frustumCulled = false; m.matrixAutoUpdate = false; m.count = 0; m.visible = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.userData.n = 0;
    // camera only: the pass is recognised as in pool.js, everything else sees the merged mesh of the chunk
    m.onBeforeRender = (r, s, cam) => { const e = cam.projectionMatrix.elements; m.count = cam.isOrthographicCamera || Math.abs(e[2]) + Math.abs(e[6]) > 1e-6 ? 0 : m.userData.n; }; m.onAfterRender = () => { m.count = m.userData.n; }; this.root.add(m); return m; }
  // He runs through the town more than once (course.js): around the seam the last houses of one pass and the first ones of the next are near at the same time. Every chunk knows where it stands, so there are up to two stretches of houses with a shift of their own;
  // the second rows and the cloth have a second mesh over the same buffers for that
  update(cam) {
    if (!this.C) return; const Q = this.Q, e = cam.matrixWorld.elements; let on = false, nq = 0; for (const q of Q) { q.a = 99; q.b = -1; }
    for (let i = 0; i < this.C.length; i++) { const c = this.C[i]; if (!c || !c.on) continue; on = true; if (!c.near) continue; const z = c.z + c.s0; let g = 0; while (g < nq && Math.abs(Q[g].z - z) > 1) g++; if (g > 1) continue; const q = Q[g]; if (g === nq) { nq++; q.z = z; } q.a = Math.min(q.a, i); q.b = i; }
    if (!on) { if (this.root.visible) this.root.visible = false; return; } this.root.visible = true; if (nq && Q[0].z !== this.z0) { this.z0 = Q[0].z; this.root.position.set(0, 0, this.z0); this.root.updateMatrix(); this.root.updateMatrixWorld(true); } const z0 = this.z0;
    // second rows: where the near models stand. Cloth: from the feet of the camera to where the far models begin
    for (let g = 0; g < 2; g++) { const { a, b, z, back: m, cloth: q } = Q[g], S = z - e[14]; if (g && b >= 0 && Math.abs(m.position.z - (z - z0)) > 1e-4) for (const o of [m, q]) { o.position.z = z - z0; o.updateMatrix(); o.updateMatrixWorld(true); }
      m.visible = b >= 0 && this.bo[b + 1] > this.bo[a]; if (m.visible) m.geometry.setDrawRange(this.bo[a], this.bo[b + 1] - this.bo[a]);
      const n = this.co.length - 1, lim = v => Math.max(0, Math.min(n, v)), i0 = this.co[lim(Math.floor((S - 16) / CUT))] * 3, i1 = b < 0 ? 0 : this.co[lim(Math.ceil(Math.min(S + 125, (b + 1) * LEN) / CUT))] * 3; q.visible = i1 > i0; if (q.visible) q.geometry.setDrawRange(i0, i1 - i0); }
    const fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz) || 1, cx = e[12], cz = e[14] - z0, k = cam.projectionMatrix.elements[0] * Math.max(.35, l);
    for (const n in this.K) { const K = this.K[n]; let dirty = false; if (!K.mesh) continue;
      for (let i = 0; i < K.at.length; i++) { const h = K.at[i], c = this.C[h.c]; let lv = -1; if (c && c.on && c.near) { const o = c.z + c.s0 - z0, x = (h.side === 'L' ? -1 : 1) * (h.x + 4), z = o - h.S - h.W / 2, dx = x - cx, dz = z - cz, f = (dx * fx + dz * fz) / l, s = Math.abs(-dx * fz + dz * fx) / l, r = h.W / 2 + 5; if (f > -r && s * k < f + r * 1.7) lv = K.mesh[0] && Math.max(Math.abs(dz) - h.W / 2, 0) < this.near ? 0 : 1; if (Math.abs(o - h.o) > 1e-3) { h.o = o; dirty = true; } } if (lv !== h.lv) { h.lv = lv; dirty = true; } }
      if (dirty) for (let l1 = 0; l1 < 2; l1++) { const m = K.mesh[l1]; if (!m) continue; let a = 0; const M = m.instanceMatrix, C = m.instanceColor; for (let i = 0; i < K.at.length; i++) { const h = K.at[i]; if (h.lv !== l1) continue; this._mat(h, h.o); _m.toArray(M.array, a * 16); C.array[a * 3] = h.col.r; C.array[a * 3 + 1] = h.col.g; C.array[a * 3 + 2] = h.col.b; a++; } m.userData.n = m.count = a; m.visible = a > 0; if (a) { M.needsUpdate = true; C.needsUpdate = true; } } }
  }
}
