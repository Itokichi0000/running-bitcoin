// ---------------------------------------------------------------------------
// The city ring. Zone modules register chunks:
//    world.add({ s0, s1, object, update })   object is modelled with local z = -(S - s0), i.e. origin at (0,0) of S = s0
// Chunks are shown when they overlap [camS - behind, camS + VIEW_DIST] and wrapped around the ring automatically.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { LOOP, VIEW_DIST } from '../config.js';
import { mod } from '../util.js';

export class World {
  constructor(ctx) { this.ctx = ctx; this.chunks = []; this.root = new THREE.Group(); this.root.name = 'world'; this.root.matrixAutoUpdate = false; ctx.scene.add(this.root); this.viewDist = VIEW_DIST; }
  // behind: how far behind the camera this chunk must stay alive (shadows, tall things). far: override of the view distance.
  // lod: optional cheaper Object3D shown instead of `object` when the chunk start is further than lodDist.
  add({ s0, s1, object, lod = null, lodDist = 240, update = null, behind = 24, far = 0, name = '' }) {
    const c = { s0, s1, object, lod, lodDist, update, behind, far, name, z: NaN, on: false, near: true };
    for (const o of [object, lod]) if (o) { o.matrixAutoUpdate = false; o.visible = false; if (name) o.name = name; this.root.add(o); }
    this.chunks.push(c); return c;
  }
  _place(c, camS, camZ) { // choose the copy of the chunk nearest ahead of the camera
    let d = mod(c.s0 - camS + c.behind + (c.s1 - c.s0), LOOP) - c.behind - (c.s1 - c.s0);   // distance from camera to chunk start, in [-(len+behind), LOOP-len-behind)
    const on = d < (c.far || this.viewDist); const near = !c.lod || d < c.lodDist; c.on = on; c.near = near; c.object.visible = on && near; if (c.lod) c.lod.visible = on && !near;
    if (on) { const z = camZ - d; if (!(Math.abs(z - c.z) < 1e-3)) { c.z = z; for (const o of [c.object, c.lod]) if (o) { o.position.z = z; o.updateMatrix(); o.updateMatrixWorld(true); } } }
    return on && near;
  }
  // camera at world z = camZ; S = -z (mod LOOP)
  update(dt, camZ, t) { const camS = mod(-camZ, LOOP); for (const c of this.chunks) if (this._place(c, camS, camZ) && c.update) c.update(dt, t, c); }
  // make everything around S visible (probe capture); returns the world z to put the camera at
  focus(S) { const z = -S; for (const c of this.chunks) { // allow behind too
      let best = null; for (const k of [-LOOP, 0, LOOP]) { const a = c.s0 + k - S, b = c.s1 + k - S; const dist = a > 0 ? a : b < 0 ? -b : 0; if (best === null || dist < best.dist) best = { dist, a }; }
      const on = best.dist < 420; c.object.visible = c.on = on; if (c.lod) c.lod.visible = false; if (on) { c.z = z - best.a; c.object.position.z = c.z; c.object.updateMatrix(); c.object.updateMatrixWorld(true); } } return z; }
  shift() { for (const c of this.chunks) c.z = NaN; }
}
