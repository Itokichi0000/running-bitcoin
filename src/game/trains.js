import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { TRAIN, CAR_PITCH } from '../config.js';
export default function build(ctx) { const { SURF, mats } = ctx; const R = TRAIN.ROOF_Y, w = TRAIN.WIDTH / 2;
  const prof = [[-w, .9], [-w, R - .55], [-w + .16, R - .2], [-w + .5, R - .03], [0, R], [w - .5, R - .03], [w - .16, R - .2], [w, R - .55], [w, .9]].reverse();
  const g = new GeoBuilder().surf(SURF.STEEL_ROOF); g.extrudeZ(prof, 0, -TRAIN.CAR_LEN); g.set(SURF.PAINTED_METAL, '#444').box(-w + .02, .9, -.02, w - .02, R - .2, 0); g.set(SURF.RUBBER, '#222').box(-w + .2, 1, -CAR_PITCH, w - .2, R - .06, -TRAIN.CAR_LEN); const geo = g.geometry();
  return { acquire({ cars = 3 } = {}) { const o = new THREE.Group(); for (let i = 0; i < cars; i++) { const m = finishMesh(new THREE.Mesh(geo, mats.train)); m.position.z = -i * CAR_PITCH; m.updateMatrix(); o.add(m); } return o; }, release(o) { o.removeFromParent(); }, length: n => n * CAR_PITCH - TRAIN.CAR_GAP }; }
