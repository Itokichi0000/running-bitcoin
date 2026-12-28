// ---------------------------------------------------------------------------
// The ring. Zone modules register chunks:
//    world.add({ s0, s1, object, update })   object is modelled with local z = -(S - s0), i.e. origin at (0,0) of S = s0
// Chunks are shown when they overlap [camera - behind, camera + VIEW_DIST]. He passes a piece of every place several times (course.js), so a chunk can be in the picture at several spots of the way at once:
//    c.object / c.lod    stand where it comes first in the picture (c.z = world z of its start). update() is only called for this one
//    echoes              every other spot: a second set of nodes with the same geometry, the same materials and the same children (what turns there turns here), nothing goes to the card twice (class Echo)
//    c.n, c.off[k]       for whoever fills lists from the chunks (life kit): at how many spots, and metres of world z from c.z
// world.root.userData.chunks is the list of all of them for the mirrors and the shadow maps: { on, object, lod, z, name }
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { LOOP, YEAR, VIEW_DIST, INDOOR } from '../config.js';
import { mod } from '../util.js';
import { course, ONCE, ringUniforms } from '../course.js';
import { G } from '../gfx/uniforms.js';

// The mill and the storehouse are one closed building across the canal. What stands behind its doors can only be seen through a gate 26 m wide, at the end of a straight canal: from the fairground one sees the
// front of the mill and a dark opening, from the wood the first half of the mill, then all of it but not the storehouse, from the mill's door the first metres of the gorge, and more and more of it on the way to the last gate.
// d, len: metres to the start of the chunk and its length, d0, d1: to the first door and to the last gate (negative: he is through)
const HALL = { ver: -1, a: 0, b: 0, deep: 0 }, SIGHT = 330;      // in there nobody sees further than SIGHT: dust, and beams across
const hidden = (d, d0, d1) => { const p = d - d0, e = d - d1; if (d1 <= 0 || d0 > 740 || p < 14) return false;
  if (e < -1) return p > 138 && d0 > 30 || d0 > (p > 60 ? 90 : 210) || (HALL.deep > 300 && d > SIGHT);
  return e > (d0 > 30 ? -9 : d1 > 170 ? 50 : d1 > 70 ? 190 : 1e9) || (HALL.deep > 300 && d1 > SIGHT); };

// Walls right across the canal with nothing but a gate in them: from the alley of the last night the next morning is seen only through the water gate at S 2040, the palace under the sea only through the gate in the great wave. First the canal behind it and what stands close to it, more and more on the way there.
// d: how far ahead a chunk begins. true = the wall still hides it
const WALLS = [YEAR, 2310, 2560, 2800, 3310, 3570, LOOP], WV = [];
const walled = (d, view) => { for (let i = 0; i < WALLS.length; i++) { const w = course.ahead(WV[i]); if (w < 4 || d < w - 3) continue; if (w > 120 && WALLS[i] === LOOP && w < 520) return true;      // above the clouds nothing shows that there is land again behind the last gate
    const t = Math.max(0, 1 - (w - 4) / 71); if (d > w + 95 + (view - 95) * t * t) return true; } return false; };
// glowing sheets and swarms that belong to one place but are a single mesh for the whole ring: [name, from S, to S]. Outside they are not drawn at all
const ONLY = [['neon-glow', 1300, 2060], ['neon-koi', 1300, 2050], ['gorge-haze', 780, 1560], ['neon-drones', 1300, 2050], ['neon-dragon', 1300, 2050], ['neon-dragon-head', 1300, 2050]];

// --- the same thing once more --------------------------------------------------------------------------------------------------------
const own = (o, k, value) => Object.defineProperty(o, k, { value, writable: true, configurable: true, enumerable: true });
// a node that reads everything from `m` but has its own place in the world. `visible` follows m as long as nobody switches it off here
function second(m, parent) {
  const p = Object.create(m); let off = false; own(p, 'parent', parent); own(p, 'children', []); own(p, 'matrixWorld', new THREE.Matrix4()); own(p, 'modelViewMatrix', new THREE.Matrix4()); own(p, 'normalMatrix', new THREE.Matrix3()); own(p, 'matrixWorldNeedsUpdate', false); own(p, '_listeners', undefined);
  Object.defineProperty(p, 'visible', { get: () => !off && m.visible, set: v => { off = !v; }, configurable: true, enumerable: true }); for (const c of m.children) p.children.push(second(c, p)); return p;
}
const share = g => { const t = new THREE.BufferGeometry(); for (const n in g.attributes) t.setAttribute(n, g.attributes[n]); t.setIndex(g.index); t.userData = g.userData; t.boundingBox = g.boundingBox; t.boundingSphere = g.boundingSphere; return t; };
class Echo {
  constructor(c, root) { this.c = c; this.root = root; this.name = c.name; this.on = false; this.z = NaN; this.object = this.lod = null; this.own = []; }
  _make(src) {
    const g = second(src, this.root); own(g, 'position', new THREE.Vector3()); own(g, 'matrix', new THREE.Matrix4()); own(g, 'visible', false); g.of = src.children; g.size = src.children.length; own(g, 'userData', { noMirror: src.userData.noMirror, mirrorFar: src.userData.mirrorFar });
    // a chunk of the building kit (wa.js) cuts its near and middle version for the camera, metre by metre: here stands the middle one in full length, and the far one throws the shadow
    const w = src.userData.kit; if (w) for (let i = g.children.length - 1; i >= 0; i--) { const m = src.children[i], p = g.children[i]; if (m === w.near || m === w.cm) g.children.splice(i, 1); else if (m === w.mid || m === w.cf) { const t = share(m.geometry); this.own.push(t); own(p, 'geometry', t); own(p, 'visible', true); if (m === w.cf) own(p, 'layers', new THREE.Layers()).layers.mask = w.off; } }
    g.thin = this.c.thin && woods(g); if (g.thin) for (const m of g.thin) own(m, 'count', m.userData.all);
    this.root.children.push(g); return g;
  }
  _drop(g) { const C = this.root.children, i = g ? C.indexOf(g) : -1; if (i >= 0) C.splice(i, 1); }
  // near: the good version. Children may be hung in later (far.js): then it is made anew
  _for(k, src) { let g = this[k]; if (g && (g.of !== src.children || g.size !== src.children.length)) { this._drop(g); g = null; } if (!g) { g = this[k] = this._make(src); this.z = NaN; } return g; }
  set(z, near, d) {
    const c = this.c, o = this._for('object', c.object), l = c.lod && this._for('lod', c.lod); this.on = true; o.visible = near; if (l) l.visible = !near; const g = near ? o : l; if (g.thin) wood(g.thin, d);
    if (c.update || !(Math.abs(z - this.z) < 1e-3)) { this.z = z; for (let i = 0; i < 2; i++) { const g = i ? l : o; if (!g) continue; g.position.z = z; g.updateMatrix(); g.updateMatrixWorld(true); } }
  }
  hide() { if (!this.on) return; this.on = false; if (this.object) this.object.visible = false; if (this.lod) this.lod.visible = false; }
  drop() { this._drop(this.object); this._drop(this.lod); for (const t of this.own) t.dispose(); }
}

// a place that comes many times would be seen five or six times over: so deep one looks into it from where he is, or from its first metre (metres; the name of the chunk)
const DEEP = { torii: 280 };
// Woods (horizon_trees.js) lose trees with the distance, one by one, and get them back when he comes: a third of them stands behind the others anyway
const THIN = d => d < 170 ? 1 : d > 620 ? .45 : 1 - .55 * (d - 170) / 450, woods = o => { const L = []; o?.traverse(m => { if (m.userData.all) L.push(m); }); return L.length ? L : null; }, wood = (L, d) => { const k = THIN(d); for (let i = 0; i < L.length; i++) L[i].count = Math.ceil(L[i].userData.all * k); };
const D = new Float64Array(16);
export class World {
  constructor(ctx) { this.ctx = ctx; this.chunks = []; this.root = new THREE.Group(); this.root.name = 'world'; this.root.matrixAutoUpdate = false; this.list = this.root.userData.chunks = []; ctx.scene.add(this.root); this.viewDist = VIEW_DIST; }
  // behind: how far behind the camera this chunk must stay alive (shadows, tall things). far: override of the view distance.
  // lod: optional cheaper Object3D shown instead of `object` when the chunk start is further than lodDist.
  // once: 'first' | 'last' | [passes]: what does not come every time he runs through its place
  add({ s0, s1, object, lod = null, lodDist = 240, update = null, behind = 24, far = 0, name = '', once = ONCE[name] }) {
    const c = { s0, s1, object, lod, lodDist, update, behind, far, name, once, z: NaN, on: false, near: true, ver: -1, V: null, n: 0, off: [0], echo: [], deep: DEEP[name] || 1e9, thin: null };
    for (const o of [object, lod]) if (o) { o.matrixAutoUpdate = false; o.visible = false; if (name) o.name = name; this.root.add(o); }
    const a = woods(object), b = woods(lod); if (a || b) c.thin = [a, b];
    this.chunks.push(c); this.list.push(c); return c;
  }
  // for places that come and go (far.js)
  remove(c) { const i = this.chunks.indexOf(c); if (i < 0) return; this.chunks.splice(i, 1); this.list.splice(this.list.indexOf(c), 1); for (const e of c.echo) { e.drop(); this.list.splice(this.list.indexOf(e), 1); } c.echo = []; for (const o of [c.object, c.lod]) if (o) this.root.remove(o); }
  _place(c, camZ, d0, d1) {
    if (c.ver !== course.ver) { c.ver = course.ver; c.V = course.copies(c.s0, c.s1, c.once); }
    const V = c.V, len = c.s1 - c.s0, back = c.behind + len, view = Math.min(c.far || this.viewDist, c.deep + (c.deep < 1e9 ? Math.max(0, course.ahead(course.legS(c.s0).v0, 1000)) : 0)); let n = 0, m = -1;
    for (let k = 0; k < V.length; k++) { const d = course.ahead(V[k], back); if (d < view && !walled(d, view) && !(c.name !== 'canal' && hidden(d, d0, d1))) { D[n] = d; if (m < 0 || (d > -len - 1 ? D[m] <= -len - 1 || d < D[m] : D[m] <= -len - 1 && d > D[m])) m = n; n++; } }
    const on = n > 0, near = on && (!c.lod || D[m] < c.lodDist); c.on = on; c.near = near || !on; c.n = n; c.object.visible = near; if (c.lod) c.lod.visible = on && !near; let q = 0;
    if (on) { const w = c.thin?.[near ? 0 : 1]; if (w) wood(w, D[m]); const z = camZ - D[m]; if (!(Math.abs(z - c.z) < 1e-3)) { c.z = z; for (const o of [c.object, c.lod]) if (o) { o.position.z = z; o.updateMatrix(); o.updateMatrixWorld(true); } }
      if (n > 1) for (let k = 0; k < n; k++) { if (k === m) continue; const d = D[k]; let e = c.echo[q]; if (!e) { e = c.echo[q] = new Echo(c, this.root); this.list.push(e); } q++; c.off[q] = D[m] - d; e.set(camZ - d, !c.lod || d < c.lodDist, d); } }
    for (; q < c.echo.length; q++) c.echo[q].hide();
    return near;
  }
  update(dt, camZ, t) {
    if (HALL.ver !== course.ver) { HALL.ver = course.ver; HALL.a = course.first(INDOOR.S0); HALL.b = course.end(INDOOR.S1); HALL.deep = HALL.b - HALL.a; for (let i = 0; i < WALLS.length; i++) WV[i] = course.end(WALLS[i]); }
    const d1 = course.ahead(HALL.b), d0 = d1 - HALL.deep; this._local(); for (const c of this.chunks) if (this._place(c, camZ, d0, d1) && c.update) c.update(dt, t, c); }
  _local() {
    const L = this.local ||= [this.ctx.fxScene, this.ctx.pipeline.mirFx, this.ctx.scene].flatMap(sc => (sc?.children || []).flatMap(o => ONLY.filter(q => q[0] === o.name).map(([, a, b]) => ({ o, a, b, off: false }))));
    for (let i = 0; i < L.length; i++) { const q = L[i], v = course.within(q.a, q.b); if (!v) { if (q.o.visible) { q.o.visible = false; q.off = true; } } else if (q.off) { q.o.visible = true; q.off = false; } }
  }
  // make everything around S visible (probe capture), what is further than 50 m in its cheap version; returns the world z to put the camera at. On the bare ring: every thing once, S = -z
  focus(S) { const z = -S; this.bare(); for (const c of this.chunks) { // allow behind too
      let best = null; for (const k of [-LOOP, 0, LOOP]) { const a = c.s0 + k - S, b = c.s1 + k - S; const dist = a > 0 ? a : b < 0 ? -b : 0; if (best === null || dist < best.dist) best = { dist, a }; }
      for (const e of c.echo) e.hide(); const on = best.dist < 420, near = !c.lod || best.dist < 50; c.n = on ? 1 : 0; c.object.visible = (c.on = on) && near; if (c.lod) c.lod.visible = on && !near; if (on) { c.z = z - best.a; for (const o of [c.object, c.lod]) if (o) { o.position.z = c.z; o.updateMatrix(); o.updateMatrixWorld(true); } } } return z; }
  bare() { course.bare = true; ringUniforms(0, G.uLeg.value, G.uFold.value); }
  shift() { for (const c of this.chunks) { c.z = NaN; for (const e of c.echo) e.z = NaN; } }
}
