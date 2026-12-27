// ---------------------------------------------------------------------------
// The ring. Zone modules register chunks:
//    world.add({ s0, s1, object, update })   object is modelled with local z = -(S - s0), i.e. origin at (0,0) of S = s0
// Chunks are shown when they overlap [camS - behind, camS + VIEW_DIST] and wrapped around the ring automatically.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { LOOP, YEAR, VIEW_DIST, INDOOR } from '../config.js';
import { mod } from '../util.js';

// The mill and the storehouse are one closed building of 260 m across the canal. What stands behind its doors can only be seen through a gate 26 m wide, at the end of a straight canal: from the fairground one sees the
// front of the mill and a dark opening, from the wood the first half of the mill, then all of it but not the storehouse, from the mill's door the first metres of the gorge, and more and more of it on the way to the last gate. z: S where the chunk starts
const hidden = (camS, z) => { if (camS >= INDOOR.S1 || camS < INDOOR.S1 - 1000 || z < INDOOR.S0 + 14) return false; const { S0, S1 } = INDOOR;
  return z < S0 + 138 ? camS < S0 - (z > S0 + 60 ? 90 : 210) : z < S1 - 1 ? camS < S0 - 30 : z > S1 + (camS < S0 - 30 ? -9 : camS < S1 - 170 ? 50 : camS < S1 - 70 ? 190 : 1e9); };

// Walls right across the canal with nothing but a gate in them: from the alley of the last night the next morning is seen only through the water gate at S 2040, the palace under the sea only through the gate in the great wave. First the canal behind it and what stands close to it, more and more on the way there.
// d: how far ahead a chunk begins. true = the wall still hides it
const WALLS = [YEAR, 2310, 2560, 2800, 3310, 3570, LOOP];
const walled = (camS, d, view) => { for (let i = 0; i < WALLS.length; i++) { const w = WALLS[i] - camS; if (w < 4 || d < w - 3) continue; if (w > 120 && WALLS[i] === LOOP && w < 520) return true;      // above the clouds nothing shows that there is land again behind the last gate
    const t = Math.max(0, 1 - (w - 4) / 71); if (d > w + 95 + (view - 95) * t * t) return true; } return false; };
// glowing sheets and swarms that belong to one place but are a single mesh for the whole ring: [name, from S, to S]. Outside they are not drawn at all
const ONLY = [['neon-glow', 1300, 2060], ['neon-koi', 1300, 2050], ['gorge-haze', 780, 1560], ['neon-drones', 1300, 2050], ['neon-dragon', 1300, 2050], ['neon-dragon-head', 1300, 2050]];

export class World {
  constructor(ctx) { this.ctx = ctx; this.chunks = []; this.root = new THREE.Group(); this.root.name = 'world'; this.root.matrixAutoUpdate = false; this.root.userData.chunks = this.chunks; ctx.scene.add(this.root); this.viewDist = VIEW_DIST; }
  // behind: how far behind the camera this chunk must stay alive (shadows, tall things). far: override of the view distance.
  // lod: optional cheaper Object3D shown instead of `object` when the chunk start is further than lodDist.
  add({ s0, s1, object, lod = null, lodDist = 240, update = null, behind = 24, far = 0, name = '' }) {
    const c = { s0, s1, object, lod, lodDist, update, behind, far, name, z: NaN, on: false, near: true };
    for (const o of [object, lod]) if (o) { o.matrixAutoUpdate = false; o.visible = false; if (name) o.name = name; this.root.add(o); }
    this.chunks.push(c); return c;
  }
  // for places that come and go (far.js)
  remove(c) { const i = this.chunks.indexOf(c); if (i < 0) return; this.chunks.splice(i, 1); for (const o of [c.object, c.lod]) if (o) this.root.remove(o); }
  _place(c, camS, camZ) { // choose the copy of the chunk nearest ahead of the camera
    let d = mod(c.s0 - camS + c.behind + (c.s1 - c.s0), LOOP) - c.behind - (c.s1 - c.s0);   // distance from camera to chunk start, in [-(len+behind), LOOP-len-behind)
    const view = c.far || this.viewDist, on = d < view && !(camS > 1200 && walled(camS, d, view)) && !(c.name !== 'canal' && hidden(camS, c.s0)); const near = !c.lod || d < c.lodDist; c.on = on; c.near = near; c.object.visible = on && near; if (c.lod) c.lod.visible = on && !near;
    if (on) { const z = camZ - d; if (!(Math.abs(z - c.z) < 1e-3)) { c.z = z; for (const o of [c.object, c.lod]) if (o) { o.position.z = z; o.updateMatrix(); o.updateMatrixWorld(true); } } }
    return on && near;
  }
  // camera at world z = camZ; S = -z (mod LOOP)
  update(dt, camZ, t) { const camS = mod(-camZ, LOOP); this._local(camS); for (const c of this.chunks) if (this._place(c, camS, camZ) && c.update) c.update(dt, t, c); }
  _local(S) {
    const L = this.local ||= [this.ctx.fxScene, this.ctx.pipeline.mirFx, this.ctx.scene].flatMap(sc => (sc?.children || []).flatMap(o => ONLY.filter(q => q[0] === o.name).map(([, a, b]) => ({ o, a, b, off: false }))));
    for (let i = 0; i < L.length; i++) { const q = L[i], v = S > q.a && S < q.b; if (!v) { if (q.o.visible) { q.o.visible = false; q.off = true; } } else if (q.off) { q.o.visible = true; q.off = false; } }
  }
  // make everything around S visible (probe capture), what is further than 50 m in its cheap version; returns the world z to put the camera at
  focus(S) { const z = -S; for (const c of this.chunks) { // allow behind too
      let best = null; for (const k of [-LOOP, 0, LOOP]) { const a = c.s0 + k - S, b = c.s1 + k - S; const dist = a > 0 ? a : b < 0 ? -b : 0; if (best === null || dist < best.dist) best = { dist, a }; }
const on = best.dist < 420, near = !c.lod || best.dist < 50; c.object.visible = (c.on = on) && near; if (c.lod) c.lod.visible = on && !near; if (on) { c.z = z - best.a; for (const o of [c.object, c.lod]) if (o) { o.position.z = c.z; o.updateMatrix(); o.updateMatrixWorld(true); } } } return z; }
  shift() { for (const c of this.chunks) c.z = NaN; }
}
