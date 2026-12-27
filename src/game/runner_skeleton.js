// Bridge between the hero's own joint maths (runner_rig.js) and three.js.
import * as THREE from 'three';
import { BONES, NB, bindFrames, qmul, qrot } from './runner_rig.js';
import { MORPH, morph, shape } from './runner_morph.js';

// THREE.Skeleton whose matrices are written directly from Frames (model space, detached binding => no precision loss far from the origin)
export class RunnerSkeleton extends THREE.Skeleton {
  constructor() { const bones = BONES.map(b => { const o = new THREE.Bone(); o.name = b.name; o.matrixAutoUpdate = false; return o; }); super(bones, bones.map(() => new THREE.Matrix4())); this.computeBoneTexture(); this.bind0 = bindFrames(); const i = this.boneTexture.image, t = this.prev = new THREE.DataTexture(new Float32Array(this.boneMatrices.length), i.width, i.height, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true;   /* a texture of its own: clone() shares the image, both would show the previous frame */ this._t = new Float64Array(4); this._v = new Float64Array(3); this.first = true; }
  update() {}                                                       // matrices come from write()
  // (another courier has bones of another length: from here on fr holds his real joints)
  write(fr) {
    const T = MORPH; if (T) morph(fr, T); const m = this.boneMatrices, { q: bq, p: bp } = this.bind0, t = this._t, v = this._v, prev = this.prev.image.data; if (!this.first) prev.set(m);
    for (let i = 0; i < NB; i++) {
      const j = i * 4; t[0] = -bq[j]; t[1] = -bq[j + 1]; t[2] = -bq[j + 2]; t[3] = bq[j + 3]; qmul(t, 0, fr.q, j, t, 0); const x = t[0], y = t[1], z = t[2], w = t[3], o = i * 16;
      m[o] = 1 - 2 * (y * y + z * z); m[o + 1] = 2 * (x * y + z * w); m[o + 2] = 2 * (x * z - y * w); m[o + 3] = 0;
      m[o + 4] = 2 * (x * y - z * w); m[o + 5] = 1 - 2 * (x * x + z * z); m[o + 6] = 2 * (y * z + x * w); m[o + 7] = 0;
      m[o + 8] = 2 * (x * z + y * w); m[o + 9] = 2 * (y * z - x * w); m[o + 10] = 1 - 2 * (x * x + y * y); m[o + 11] = 0;
      const X = bp[i * 3], Y = bp[i * 3 + 1], Z = bp[i * 3 + 2]; if (T) { shape(m, o, fr.q, bq, i, T.S); v[0] = m[o] * X + m[o + 4] * Y + m[o + 8] * Z; v[1] = m[o + 1] * X + m[o + 5] * Y + m[o + 9] * Z; v[2] = m[o + 2] * X + m[o + 6] * Y + m[o + 10] * Z; } else qrot(v, 0, t, 0, X, Y, Z); m[o + 12] = fr.p[i * 3] - v[0]; m[o + 13] = fr.p[i * 3 + 1] - v[1]; m[o + 14] = fr.p[i * 3 + 2] - v[2]; m[o + 15] = 1;
    }
    if (this.first) { prev.set(m); this.first = false; } this.boneTexture.needsUpdate = this.prev.needsUpdate = true;
  }
}
