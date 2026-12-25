// 4-cascade sun shadow atlas. Cascades are boxes that follow the camera, snapped to shadow texels (no shimmering while moving).
import * as THREE from 'three';
import { G } from './uniforms.js';
import { createDepthMaterial } from './materials.js';

const SPLIT = [[-6, 15], [-9, 48], [-12, 150], [-16, 420]];   // [behind, ahead] metres along the track
const SPLIT_PROBE = [[-15, 15], [-50, 50], [-150, 150], [-320, 320]];   // centred version used while capturing probes
const HALF_X = [7.5, 20, 46, 95];
const Y_LO = [-7.5, -8, -9, -10], Y_HI = [6.5, 12, 26, 26];    // receivers inside this height range get the cascade
// update interval in frames and the frame inside it, per lite level (pipeline.lite: the shadow maps are half of all triangles on small cards, and a lower resolution does not make them cheaper). Two of the far ones never fall on the same frame
const EVERY = [[1, 1, 2, 6], [1, 2, 4, 12], [1, 3, 6, 24]], PHASE = [[0, 0, 0, 3], [0, 0, 1, 7], [0, 0, 1, 11]];
const RANGE = 1100;                                            // depth range along the light
// one depth material serves plain, instanced and skinned meshes. Every change between them makes three.js look the program up again (and allocate): keep each kind together
const kind = o => o.isInstancedMesh ? 1 : o.isSkinnedMesh ? 2 : 0, BY_KIND = (a, b) => kind(a.object) - kind(b.object) || a.id - b.id;
const _p = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _b = new THREE.Matrix4();

export class Shadows {
  // every instance owns its atlas and matrices; bind() makes it the one the shaders read (probes re-light with a small private one while the game keeps running)
  constructor(renderer, size = 2048, bind = true) {
    this.renderer = renderer; this.size = size; this.frame = 0; this.lite = 0; this.dirty = true;
    const depth = new THREE.DepthTexture(size * 2, size * 2, THREE.FloatType); depth.format = THREE.DepthFormat;
    depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size * 2, size * 2, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    renderer.initRenderTarget(this.rt); renderer.setRenderTarget(this.rt); renderer.clear(true, true, false); renderer.setRenderTarget(null);
    this.rt.scissorTest = true; this.depth = depth; this.M = [0, 1, 2, 3].map(() => new THREE.Matrix4()); this.texel = new THREE.Vector4(1, 1, 1, 1); if (bind) this.bind(); this.mat = createDepthMaterial();
    this.cams = SPLIT.map(() => { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); c.layers.set(1); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; return c; });
  }
  bind() { G.uShadowMap.value = this.depth; G.uShadowM.value = this.M; G.uShadowTexel.value = this.texel; }
  // force: update every cascade now (camera cut); centered: symmetric cascades around `camera.position` (probe capture); only: just this cascade (work spread over frames)
  render(scene, camera, force = false, centered = false, only = -1) {
    const { renderer, size } = this, L = G.uSunDir.value, f = this.frame++, camZ = camera.position.z;
    _r.set(0, 1, 0).cross(L).normalize(); _u.copy(L).cross(_r).normalize();
    const om = scene.overrideMaterial, bg = scene.background, ac = renderer.autoClear; scene.overrideMaterial = this.mat; scene.background = null; renderer.autoClear = false; renderer.setOpaqueSort(BY_KIND);
    for (let c = 0; c < 4; c++) {
      if (only >= 0 && c !== only) continue; if (!force && f > 8 && f % EVERY[this.lite][c] !== PHASE[this.lite][c]) continue;
      // bounding rectangle of the slab in light space; its size only depends on the sun, its centre is snapped to whole texels
      const sp = (centered ? SPLIT_PROBE : SPLIT)[c], hx = HALF_X[c], zN = -sp[0], zF = -sp[1]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < 8; i++) { _p.set(i & 1 ? hx : -hx, i & 2 ? Y_HI[c] : Y_LO[c], i & 4 ? zF : zN); const a = _p.dot(_r), b = _p.dot(_u); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
      const w = Math.ceil(Math.max(x1 - x0, y1 - y0) * 1.03), texel = w / size;      // 3 % guard band: PCF radius + cascade dither
      const cx = Math.round(((x0 + x1) / 2 + camZ * _r.z) / texel) * texel, cy = Math.round(((y0 + y1) / 2 + camZ * _u.z) / texel) * texel;
      const cam = this.cams[c]; _c.set(0, 0, 0).addScaledVector(_r, cx).addScaledVector(_u, cy).addScaledVector(L, camZ * L.z + RANGE / 2);
      cam.left = cam.bottom = -w / 2; cam.right = cam.top = w / 2; cam.near = 0; cam.far = RANGE; cam.updateProjectionMatrix();
      cam.position.copy(_c); cam.matrix.makeBasis(_r, _u, L).setPosition(_c); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      const ox = (c & 1) * size, oy = (c >> 1) * size; this.rt.viewport.set(ox, oy, size, size); this.rt.scissor.set(ox, oy, size, size);
      renderer.setRenderTarget(this.rt); renderer.clear(true, true, false); renderer.render(scene, cam);
      // the acne-free offset along the normal is done in the shader (sunShadow); only a tiny depth bias here
      _b.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5 - (.006 + texel * .5) / RANGE, 0, 0, 0, 1);
      this.M[c].copy(_b).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); this.texel.setComponent(c, texel);
    }
    renderer.setOpaqueSort(null); renderer.autoClear = ac; scene.overrideMaterial = om; scene.background = bg; renderer.setRenderTarget(null); if (centered) this.dirty = true;
  }
  // floating-origin shift
  shift(dz) { _m.makeTranslation(0, 0, -dz); for (const m of this.M) m.multiply(_m); }
}
