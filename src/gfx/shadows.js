// 4-cascade sun shadow atlas. Cascades are boxes that follow the camera, snapped to shadow texels.
import * as THREE from 'three';
import { G } from './uniforms.js';
import { createDepthMaterial } from './materials.js';

const SPLIT = [[-7, 17], [-9, 52], [-12, 150], [-16, 420]];   // [behind, ahead] metres along the track
const HALF_X = [9, 22, 46, 90];
const EVERY = [1, 1, 2, 5];                                    // update interval in frames
export class Shadows {
  constructor(renderer, size = 2048) {
    this.renderer = renderer; this.size = size; this.frame = 0;
    const depth = new THREE.DepthTexture(size * 2, size * 2, THREE.FloatType); depth.format = THREE.DepthFormat;
    depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size * 2, size * 2, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    renderer.initRenderTarget(this.rt); renderer.setRenderTarget(this.rt); renderer.clear(true, true, false); renderer.setRenderTarget(null);
    this.rt.scissorTest = true; G.uShadowMap.value = depth; this.mat = createDepthMaterial();
    this.cams = SPLIT.map(() => { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); c.layers.set(1); c.matrixAutoUpdate = false; return c; });
    this.view = new THREE.Matrix4();
  }
  render(scene, camera, force = false) {
    const { renderer, size } = this, L = G.uSunDir.value; const f = this.frame++;
    const right = new THREE.Vector3(0, 1, 0).cross(L).normalize(), up = L.clone().cross(right).normalize();
    const p = new THREE.Vector3(), camZ = camera.position.z;
    const om = scene.overrideMaterial, bg = scene.background; scene.overrideMaterial = this.mat; scene.background = null;
    const ac = renderer.autoClear; renderer.autoClear = false;
    for (let c = 0; c < 4; c++) {
      if (!force && f > 8 && f % EVERY[c] !== (c === 3 ? 2 : 0) % EVERY[c]) continue;
      // bounding box of the slab in light space
      const hx = HALF_X[c], zN = camZ - SPLIT[c][0], zF = camZ - SPLIT[c][1]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      const yLo = c < 2 ? -8 : -10, yHi = c === 0 ? 7 : c === 1 ? 12 : 26;
      for (let i = 0; i < 8; i++) { p.set(i & 1 ? hx : -hx, i & 2 ? yHi : yLo, i & 4 ? zF : zN); const a = p.dot(right), b = p.dot(up); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
      const w = Math.ceil(Math.max(x1 - x0, y1 - y0)), texel = w / size; let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; cx = Math.round(cx / texel) * texel; cy = Math.round(cy / texel) * texel;
      const cam = this.cams[c], center = new THREE.Vector3().addScaledVector(right, cx).addScaledVector(up, cy).addScaledVector(L, camZ * L.z);
      cam.left = -w / 2; cam.right = w / 2; cam.top = w / 2; cam.bottom = -w / 2; cam.near = 0; cam.far = 1100; cam.updateProjectionMatrix();
      cam.position.copy(center).addScaledVector(L, 550); cam.matrix.makeBasis(right, up, L).setPosition(cam.position); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); cam.matrixWorldAutoUpdate = false;
      const ox = (c & 1) * size, oy = (c >> 1) * size; this.rt.viewport.set(ox, oy, size, size); this.rt.scissor.set(ox, oy, size, size);
      renderer.setRenderTarget(this.rt); renderer.clear(true, true, false); renderer.render(scene, cam);
      const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5 - 0.00012, 0, 0, 0, 1);
      G.uShadowM.value[c].copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); G.uShadowTexel.value.setComponent(c, texel);
    }
    renderer.autoClear = ac; scene.overrideMaterial = om; scene.background = bg; renderer.setRenderTarget(null);
  }
  // floating-origin shift
  shift(dz) { const t = new THREE.Matrix4().makeTranslation(0, 0, -dz); for (const m of G.uShadowM.value) m.multiply(t); }
}
