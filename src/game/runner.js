import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
export default function build(ctx) { const { SURF, mats } = ctx; const g = new GeoBuilder(); g.set(SURF.FABRIC, '#f7931a').box(-.24, .9, -.14, .24, 1.5, .14); g.set(SURF.FABRIC, '#2a3a5c').box(-.2, 0, -.1, -.03, .9, .1).box(.03, 0, -.1, .2, .9, .1); g.set(SURF.SKIN, '#6b4a34').sphere(0, 1.68, 0, .12);
  const mat = mats.surfaceMoving(), group = new THREE.Group(), body = finishMesh(new THREE.Mesh(g.geometry(), mat), { dynamic: true }); group.add(body); ctx.scene.add(group);
  return { group, height: 1.8, update(dt, st) { mat.uniforms.uVel.value.copy(st.vel).multiplyScalar(dt); body.scale.y = st.state === 'slide' ? .5 : 1; } }; }
