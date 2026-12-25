// ---------------------------------------------------------------------------------------------------------
// SPRING, the rows of houses. A canal town of eighty houses would be 100 MB as merged streets. Here every KIND of house exists once (near with modelled tiles, middle, far) and is
// set up many times with its own tint, turned to either bank. Both gable ends of a kind are modelled, so one model serves left and right without mirrored writing.
//
//   const T = new Town(ctx, kinds)          kinds = { name: { W, D, build(k) } }, build() stands in the frame of the kit (x 0..W, front z = 0, body to -D)
//   T.put(name, side, x, y, S, tint)        x = distance of the front from the axis, S = near end, tint = '#rrggbb' laid over everything
//   T.back / T.edge = [[side, from, to, seed]]   second rows of roofs 13 m behind the fronts (far models only) / where the quay stands: a plain block that throws the shadow of the wall, so the
//                                           modelled quays need not be drawn into the shadow maps
//   T.extra = [[S, build(k)]]               single buildings (frame of a chunk that starts at S): only their shadows come from here
//   T.finish()                              cuts the zone into chunks of 40 m
//
// What is drawn:   camera, near     one instanced mesh per kind that stands closer than NEAR (one draw call for all copies)
//                  camera, middle   the same with the flat-tiled model up to the end of the chunks that are close
//                  camera, far      one merged mesh per chunk, 250 triangles a house
//                  shadows, water, reflection probes    always the merged far mesh: one call per chunk instead of ten kinds times four cascades
// The instance matrices are written only when the choice changes (a few times per second), nothing is allocated then.
// ---------------------------------------------------------------------------------------------------------
import * as THREE from 'three';
import { Kit, clothMaterial, HP } from './wa_core.js';
import { street, SURF } from './wa.js';

const LEN = 40, _m = new THREE.Matrix4(), _c = new THREE.Color();

export class Town {
  constructor(ctx, kinds) {
    this.ctx = ctx; const q = ctx.quality; this.tiles = q.tiles !== false && q.name !== 'low'; this.near = q.name === 'medium' ? 36 : 46; this.far = q.name === 'low' ? 80 : 104; this.K = {}; this.H = []; this.back = []; this.edge = []; this.extra = [];
    for (const n in kinds) this.K[n] = { ...kinds[n], name: n, at: [] };
  }
  put(name, side, x, y, S, tint = '#ffffff') { const K = this.K[name]; if (!K) { console.warn('spring: no house', name); return S; } const h = { K, side, x, y, S, tint, W: K.W, i: K.at.length, lv: -1 }; K.at.push(h); this.H.push(h); return S + K.W; }
  // a model in the frame of a front that looks at the camera: both ends are 'near' for the kit then
  _make(K, o) { const k = new Kit({ ...o, seed: 1, density: this.ctx.quality.density }); k.side = 'F'; k.y0 = 1.6; K.build(k); return k; }
  _mat(h, z0 = 0, out = _m) { out.makeRotationY(h.side === 'L' ? HP : -HP); out.setPosition(h.side === 'L' ? -h.x : h.x, h.y, z0 - (h.side === 'L' ? h.S : h.S + h.W)); return out; }
  finish() {
    const { ctx, H } = this, { mats, world, scene } = ctx, root = this.root = new THREE.Group(); root.name = 'spring-town'; root.matrixAutoUpdate = false; scene.add(root); this.sets = [];
    const nC = Math.ceil(Math.max(...H.map(h => h.S + h.W)) / LEN), solid = Array.from({ length: nC }, () => new Kit({ lod: true })), cloth = Array.from({ length: nC }, () => new Kit({}));
    const lin = t => _c.set(t).clone();      // working colour space of the instances is linear
    for (const n in this.K) { const K = this.K[n]; if (!K.at.length) continue; const lv = [this.tiles ? this._make(K, {}) : null, this._make(K, { mid: true }), this._make(K, { lod: true })], src = lv[0] || lv[1];
      for (const h of K.at) { const c = Math.min(nC - 1, (h.S + h.W / 2) / LEN | 0); h.c = c; h.col = lin(h.tint); solid[c].g.append(lv[2].g, this._mat(h, c * LEN), { tint: h.tint }); if (src.c.verts) cloth[c].c.append(src.c, this._mat(h, c * LEN)); }
      K.mesh = lv.slice(0, 2).map((k, l) => k && this._pool(k.g.geometry(), mats.surface, K.at.length, `spring-${n}-${l}`)); if (K.mesh[0]) this.sets.push(K.mesh[0]); this.sets.push(K.mesh[1]); K.on = [-1, -1]; }
    // one buffer per chunk, in this order: second rows | houses and edges | far models of the single buildings. The camera draws the first part (its houses are the instances), a chunk far away and the water the first two, the shadow maps
    // everything: a street of single buildings costs one call per cascade, not one per building
    const cut = (L, c) => L.map(([d, a, b, sd = 1]) => [d, Math.max(a, c * LEN) - c * LEN, Math.min(b, (c + 1) * LEN) - c * LEN, sd + c * 7]).filter(q => q[2] - q[1] > 1), part = solid.map((k, c) => { for (const [d, a, b] of cut(this.edge, c)) { const l = d === 'L' ? -19 : 13.6; k.g.set(SURF.STONE_CUT, '#b9b4a8').box(l, -.6, -b, l + 5.4, 1.5, -a, { skip: '-y' }); }
      const all = new Kit({ lod: true }); for (const [d, a, b, sd] of cut(this.back, c)) if (b - a > 6) street(all, d, { x: 30, y: 2.1, s: a, len: b - a, seed: sd, kinds: [[6, 'machiya'], [2, 'kura'], [2.5, 'gap']], jitter: 3 }); const n = all.g.tris * 3; if (k.g.verts) all.g.append(k.g, new THREE.Matrix4()); const m = all.g.tris * 3; for (const [s0, build] of this.extra) if ((s0 / LEN | 0) === c) { all.push().translate(0, 0, c * LEN - s0); build(all); all.pop(); } solid[c] = all; return [n, m, all.g.tris * 3]; });
    this.C = solid.map((s, c) => { const object = new THREE.Group(), lod = new THREE.Group(); if (!s.g.verts) return null; const geo = s.g.geometry(), far = new THREE.Mesh(geo, mats.surface), proxy = new THREE.Mesh(geo, mats.surface); for (const m of [far, proxy]) { m.updateMatrix(); m.matrixAutoUpdate = false; }
      for (const m of [far, proxy]) m.onBeforeRender = (r, sc, cam) => geo.setDrawRange(0, part[c][cam.isOrthographicCamera ? 2 : 1]); far.layers.enable(1); proxy.layers.set(1); proxy.layers.enable(2); proxy.name = far.name = 'spring-houses'; lod.add(far); object.add(proxy); object.userData.mirror = on => { on ? proxy.layers.enable(0) : proxy.layers.disable(0); };
      if (part[c][0]) { const b = new THREE.BufferGeometry(); for (const n in geo.attributes) b.setAttribute(n, geo.attributes[n]); b.setIndex(geo.index); b.setDrawRange(0, part[c][0]); b.boundingBox = geo.boundingBox; b.boundingSphere = geo.boundingSphere; const m = new THREE.Mesh(b, mats.surface); m.updateMatrix(); m.matrixAutoUpdate = false; m.userData.noMirror = true; m.name = 'spring-back'; object.add(m); }
      if (cloth[c].c.verts) { const m = new THREE.Mesh(cloth[c].c.geometry(), clothMaterial(ctx)); m.updateMatrix(); m.matrixAutoUpdate = false; m.userData.noMirror = true; m.name = 'spring-noren'; object.add(m); }
      return world.add({ s0: c * LEN, s1: (c + 1) * LEN, object, lod, lodDist: this.far, behind: 34, name: 'spring-houses' }); });
    for (const K of Object.values(this.K)) K.on = [0, 0]; this.z0 = NaN;
  }
  _pool(geo, mat, cap, name) { const m = new THREE.InstancedMesh(geo, mat, cap); m.name = name; m.frustumCulled = false; m.matrixAutoUpdate = false; m.count = 0; m.visible = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.userData.n = 0;
    // camera only: the pass is recognised as in pool.js, everything else sees the merged mesh of the chunk
    m.onBeforeRender = (r, s, cam) => { const e = cam.projectionMatrix.elements; m.count = cam.isOrthographicCamera || Math.abs(e[2]) + Math.abs(e[6]) > 1e-6 ? 0 : m.userData.n; }; m.onAfterRender = () => { m.count = m.userData.n; }; this.root.add(m); return m; }
  update(cam) {
    if (!this.C) return; let z0 = NaN; for (const c of this.C) if (c && c.on) { z0 = c.z + c.s0; break; }
    if (Number.isNaN(z0)) { if (this.root.visible) this.root.visible = false; return; } this.root.visible = true;
    if (z0 !== this.z0) { this.z0 = z0; this.root.position.set(0, 0, z0); this.root.updateMatrix(); this.root.updateMatrixWorld(true); }
    const e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz) || 1, cx = e[12], cz = e[14] - z0, k = cam.projectionMatrix.elements[0] * Math.max(.35, l);
    for (const n in this.K) { const K = this.K[n]; let dirty = false; if (!K.mesh) continue;
      for (let i = 0; i < K.at.length; i++) { const h = K.at[i], c = this.C[h.c]; let lv = -1; if (c && c.on && c.near) { const x = (h.side === 'L' ? -1 : 1) * (h.x + 4), z = -h.S - h.W / 2, dx = x - cx, dz = z - cz, f = (dx * fx + dz * fz) / l, s = Math.abs(-dx * fz + dz * fx) / l, r = h.W / 2 + 5; if (f > -r && s * k < f + r * 1.7) lv = K.mesh[0] && Math.max(Math.abs(dz) - h.W / 2, 0) < this.near ? 0 : 1; } if (lv !== h.lv) { h.lv = lv; dirty = true; } }
      if (dirty) for (let l1 = 0; l1 < 2; l1++) { const m = K.mesh[l1]; if (!m) continue; let a = 0; const M = m.instanceMatrix, C = m.instanceColor; for (let i = 0; i < K.at.length; i++) { const h = K.at[i]; if (h.lv !== l1) continue; this._mat(h); _m.toArray(M.array, a * 16); C.array[a * 3] = h.col.r; C.array[a * 3 + 1] = h.col.g; C.array[a * 3 + 2] = h.col.b; a++; } m.userData.n = m.count = a; m.visible = a > 0; if (a) { M.needsUpdate = true; C.needsUpdate = true; } } }
  }
}
