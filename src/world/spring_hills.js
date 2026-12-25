// SPRING, the hills behind the town: two long soft backs full of cherry trees and a few dark pines, far enough to be air more than leaves. They close every gap between the houses and give the blossom a third layer.
// One mesh for the ground, one for some 1700 clumps (material of the trees, life_trees.js). The right one stays below the sun: height < .26 x distance from the axis.
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { makeRng } from '../util.js';
import { leafUV } from './life_leaf.js';
import { treeMaterial } from './life_trees.js';
import { noise2 } from './wa_core.js';

const HILL = [ // [side, S from, S to, distance of the foot, of the crest, height]
  [-1, 40, 345, 44, 112, 40], [1, 96, 350, 52, 128, 24]];
export function hills(ctx) {
  const g = new GeoBuilder(), t = new GeoBuilder(), r = makeRng(88);
  for (const [d, a, b, x0, x1, H] of HILL) { const h = (x, S) => { const u = Math.max(0, Math.min(1, (x - x0) / (x1 - x0))), e = Math.sin(Math.PI * Math.max(0, Math.min(1, (S - a) / (b - a)))) ** .6; return 1 + H * e * (u * u * (3 - 2 * u)) * (.72 + .5 * noise2(S * .013, x * .012, d + 5)); }, nS = 14, nX = 6, id = [];
    g.set(SURF.GROUND, '#a3868a'); for (let i = 0; i <= nS; i++) { const row = []; for (let j = 0; j <= nX; j++) { const S = a + (b - a) * i / nS, x = x0 + (x1 - x0) * j / nX, y = h(x, S), nx = -(h(x + 1, S) - h(x - 1, S)) / 2; row.push(g.v(d * x, y, -S, d * nx, 1, (h(x, S + 1) - h(x, S - 1)) / 2, x, S)); } id.push(row); } for (let i = 0; i < nS; i++) for (let j = 0; j < nX; j++) { const p = id[i][j], q = id[i][j + 1], s = id[i + 1][j + 1], u = id[i + 1][j]; d > 0 ? g.tri(p, q, s).tri(p, s, u) : g.tri(p, s, q).tri(p, u, s); }
    // clumps stand across the view of somebody who comes up the canal, turned a little to it. More of them low on the slope, so that the ground is only a shade between them
    const n = (d < 0 ? 1050 : 620) * (ctx.quality.name === 'low' ? .45 : 1) | 0; for (let i = 0; i < n; i++) { const S = r.range(a + 4, b - 4), u = Math.pow(r(), .75), x = x0 + (x1 - x0) * u * .98, y = h(x, S), dark = noise2(S * .045, x * .045, 9) > .74; const R = dark ? r.range(3.6, 5) : r.range(4.6, 7.8), v = r.range(.84, 1), f = d * r.range(-.15, 1.15), cs = Math.cos(f), sn = Math.sin(f); if (y < 3) continue;
      t.surf(SURF.LEAF).seed(r.int(0, 255)); t._em = dark ? 3 : 0; t._ro = 0; if (dark) t.rgb(.50 * v, .46 * v, .42 * v); else { const q = Math.min(1, v); t.rgb(q, .93 * q, .955 * q); } const [u0, v0, u1, v1] = leafUV(dark ? 'pinC' : 'sakC'), c = [d * x, y + R * .28, -S], P = (p, q, o) => t.v(c[0] + p * cs * R / 2, c[1] + q * R * (dark ? .62 : .40), c[2] + p * sn * R / 2 + .2, p * .5 * cs - d * .35, .45 + q * .55, .75, p < 0 ? u0 : u1, q < 0 ? v0 : v1, o); const A = P(-1, -1, .42), B = P(1, -1, .42), C = P(1, 1, 1), D = P(-1, 1, 1); t.tri(A, B, C).tri(A, C, D); } }
  const o = new THREE.Group(), m = finishMesh(new THREE.Mesh(g.geometry(), ctx.mats.surface), { cast: false, name: 'spring-hill' }), geo = t.geometry(); geo.setAttribute('aInstData', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, .5, 0]), 4)); const c = new THREE.InstancedMesh(geo, treeMaterial(ctx), 1); c.setMatrixAt(0, new THREE.Matrix4()); c.computeBoundingSphere(); c.computeBoundingBox(); c.name = 'spring-hill-trees'; c.updateMatrix(); c.matrixAutoUpdate = false; o.add(m, c);
  ctx.world.add({ s0: 0, s1: 350, object: o, name: 'spring-hills', far: 700, behind: 60 });
}
