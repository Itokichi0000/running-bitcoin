// 4-cascade sun shadow atlas. Cascades are boxes that follow the camera, snapped to shadow texels (no shimmering while moving).
import * as THREE from 'three';
import { G } from './uniforms.js';
import { createDepthMaterial } from './materials.js';

const SPLIT = [[-6, 15], [-9, 48], [-12, 150], [-16, 420]];   // [behind, ahead] metres along the track
const SPLIT_PROBE = [[-15, 15], [-50, 50], [-150, 150], [-320, 320]];   // centred version used while capturing probes
const HALF_X = [7.5, 20, 46, 95];
const Y_LO = [-.6, -1, -6, -44], Y_HI = [7, 13, 26, 28];       // receivers inside this height range get the cascade: water, quays, roofs; the last one reaches down into the gorge
// update interval in frames and the frame inside it, per lite level (pipeline.lite: the shadow maps are half of all triangles on small cards, and a lower resolution does not make them cheaper).
// Only the nearest map is new in every frame, of the other three at most one is: they stand still in the world, so all that lags is the shadow of moving things, by a frame or two at 15 m and beyond
const EVERY = [[1, 2, 4, 8], [1, 3, 6, 12], [1, 4, 8, 24]], PHASE = [[0, 1, 0, 2], [0, 1, 2, 3], [0, 1, 2, 3]];
const SMALL = [0, 0, 1.2, 3];                                  // instance pools whose models are smaller than this (m) stay out of the map (world/pool.js): a texel of the far maps is 12 and 29 cm
const REACH = [90, 130, 250, 370];                             // chunks of a zone that start further ahead than this are left out of the map (metres; never the long shadow of a landmark: those are near enough by then)
const RANGE = 1100;                                            // depth range along the light
// A material that is shown by plain, instanced and skinned meshes in turn makes three.js look its program up at every change (about 3 KB of garbage each): one depth material per kind, and each kind kept together
const kind = o => o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : o.isSkinnedMesh ? 3 : 0, BY_KIND = (a, b) => kind(a.object) - kind(b.object) || a.id - b.id, BACK = (a, b) => kind(b.object) - kind(a.object) || a.id - b.id;      // every second map in the opposite order: it begins with the kind the last one ended with
const swap = [], hid = [], away = o => { o.visible = false; hid[hid.n++] = o; }, casts = o => { let y = false; o.traverse(m => { if (m.isMesh && m.layers.mask & 2) y = true; }); return y; };
const _p = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _b = new THREE.Matrix4();

export class Shadows {
  // every instance owns its atlas and matrices; bind() makes it the one the shaders read
  constructor(renderer, size = 2048, bind = true) {
    this.renderer = renderer; this.size = size; this.frame = 0; this.lite = 0; this.dirty = true; this.turn = 0;
    const depth = new THREE.DepthTexture(size * 2, size * 2, THREE.FloatType); depth.format = THREE.DepthFormat;
    depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size * 2, size * 2, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    renderer.initRenderTarget(this.rt); renderer.setRenderTarget(this.rt); renderer.clear(true, true, false); renderer.setRenderTarget(null);
    this.rt.scissorTest = true; this.depth = depth; this.M = [0, 1, 2, 3].map(() => new THREE.Matrix4()); this.texel = new THREE.Vector4(1, 1, 1, 1); if (bind) this.bind(); this.mats = [0, 1, 2, 3].map(() => createDepthMaterial()); this.mat = this.mats[0]; this.rb = null; this.draw = (cam, sc, geo, mat, o, g) => this.rb.call(renderer, cam, sc, geo, mat === this.mat ? this.mats[kind(o)] : mat, o, g);
    this.cams = SPLIT.map(() => { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); c.layers.set(1); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; return c; });
  }
  bind() { G.uShadowMap.value = this.depth; G.uShadowM.value = this.M; G.uShadowTexel.value = this.texel; }
  // force: update every cascade now (camera cut); centered: symmetric cascades around `camera.position` (probe capture); only: just this cascade (work spread over frames)
  render(scene, camera, force = false, centered = false, only = -1) {
    const { renderer, size } = this, L = G.uSunDir.value, f = this.frame++, camZ = camera.position.z;
    _r.set(0, 1, 0).cross(L).normalize(); _u.copy(L).cross(_r).normalize();
    this.rb = renderer.renderBufferDirect; renderer.renderBufferDirect = this.draw; swap.n = hid.n = 0;
    const om = scene.overrideMaterial, bg = scene.background, ac = renderer.autoClear; scene.overrideMaterial = this.mat; scene.background = null; renderer.autoClear = false;
    const list = (this.world ||= scene.getObjectByName('world'))?.userData.chunks;
    for (let c = 0; c < 4; c++) {
      if (only >= 0 && c !== only) continue; if (!force && f > 2 && f % EVERY[this.lite][c] !== PHASE[this.lite][c]) continue;
      // bounding rectangle of the slab in light space; its size only depends on the sun, its centre is snapped to whole texels
      const sp = (centered ? SPLIT_PROBE : SPLIT)[c], hx = HALF_X[c], zN = -sp[0], zF = -sp[1]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < 8; i++) { _p.set(i & 1 ? hx : -hx, i & 2 ? Y_HI[c] : Y_LO[c], i & 4 ? zF : zN); const a = _p.dot(_r), b = _p.dot(_u); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
      const w = Math.ceil(Math.max(x1 - x0, y1 - y0) * 1.03), texel = w / size;      // 3 % guard band: PCF radius + cascade dither
      const cx = Math.round(((x0 + x1) / 2 + camZ * _r.z) / texel) * texel, cy = Math.round(((y0 + y1) / 2 + camZ * _u.z) / texel) * texel;
      const cam = this.cams[c]; cam.userData.near = c < 2 && !centered; cam.userData.small = centered ? 0 : SMALL[c]; _c.set(0, 0, 0).addScaledVector(_r, cx).addScaledVector(_u, cy).addScaledVector(L, camZ * L.z + RANGE / 2);
      cam.left = cam.bottom = -w / 2; cam.right = cam.top = w / 2; cam.near = 0; cam.far = RANGE; cam.updateProjectionMatrix();
      cam.position.copy(_c); cam.matrix.makeBasis(_r, _u, L).setPosition(_c); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      // chunks of the building kit choose what throws the shadow here (wa.js): what stands between `from` and `to` metres of world z can hit this slab, `lean` = metres that a shadow gets longer per metre of height, `mid` = how far the middle version is worth its triangles. From every other chunk that starts more than 40 m ahead (and in the farthest map from all of them) the cheap version throws the shadow, if that one casts at all
      if (list) { const lean = -L.z / Math.max(L.y, .05); for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.on) continue; const o = k.object, f = o.userData.cast; if (!centered && camZ - k.z > REACH[c]) { if (o.visible) away(o); if (k.lod?.visible) away(k.lod); continue; } if (f) f(camZ + zN, camZ + zF, lean, c < 2 ? camZ - 26 : 1e9); else if (k.lod && o.visible && (c > 2 || camZ - k.z > 40) && (k.lodCasts ??= casts(k.lod))) { o.visible = false; k.lod.visible = true; swap[swap.n++] = k; } } }
      if (c === 3 && !centered) { const b = this.frameObj ||= scene.getObjectByName('boatFrame'); if (b?.visible) away(b); }      // beams, cargo and pickups beyond 150 m
      const ox = (c & 1) * size, oy = (c >> 1) * size; this.rt.viewport.set(ox, oy, size, size); this.rt.scissor.set(ox, oy, size, size);
      renderer.setRenderTarget(this.rt); renderer.clear(true, true, false); renderer.setOpaqueSort(this.turn++ & 1 ? BACK : BY_KIND); renderer.render(scene, cam); for (let i = 0; i < swap.n; i++) { swap[i].object.visible = true; swap[i].lod.visible = false; } for (let i = 0; i < hid.n; i++) hid[i].visible = true; swap.n = hid.n = 0;
      // the acne-free offset along the normal is done in the shader (sunShadow); only a tiny depth bias here
      _b.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5 - (.006 + texel * .5) / RANGE, 0, 0, 0, 1);
      this.M[c].copy(_b).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); this.texel.setComponent(c, texel);
    }
    renderer.renderBufferDirect = this.rb; renderer.setOpaqueSort(null); renderer.autoClear = ac; scene.overrideMaterial = om; scene.background = bg; renderer.setRenderTarget(null); if (centered) this.dirty = true;
  }
  // floating-origin shift
  shift(dz) { _m.makeTranslation(0, 0, -dz); for (const m of this.M) m.multiply(_m); }
}
