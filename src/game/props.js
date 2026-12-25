import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { TRAIN } from '../config.js';
export default function build(ctx) { const { SURF, mats } = ctx; const mk = f => { const g = new GeoBuilder(); f(g); const geo = g.geometry(); return () => finishMesh(new THREE.Mesh(geo, mats.train), { dynamic: true }); };
  const gantry = mk(g => g.set(SURF.PAINTED_METAL, '#e8b000').box(-1.4, 1.25, -.1, 1.4, 2, .1).box(-1.5, 0, -.1, -1.4, 3, .1).box(1.4, 0, -.1, 1.5, 3, .1)), barrier = mk(g => g.set(SURF.PAINTED_METAL, '#e8b000').box(-1.3, .3, -.1, 1.3, 1, .1));
  const cg = new GeoBuilder(); cg.surf(SURF.GOLD).cyl([0, 0, -.05], [0, 0, .05], .36, .36, 24); const MAX = 400, im = new THREE.InstancedMesh(cg.geometry(), mats.train, MAX); im.frustumCulled = false; im.layers.enable(1); ctx.trainFrame.add(im); const m = new THREE.Matrix4();
  return { gantry, barrier, release: o => o.removeFromParent(), coins(list, t) { let n = 0; for (const c of list) { if (c.taken || n >= MAX) continue; m.makeRotationY(t * 3 + c.s * .3).setPosition(c.x, c.y, -c.s); im.setMatrixAt(n++, m); } im.count = n; im.instanceMatrix.needsUpdate = true; }, burst() {}, sparkle() {}, dust() {} }; }
