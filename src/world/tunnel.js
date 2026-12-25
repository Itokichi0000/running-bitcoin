// Tunnel complex S 680-1060: portal, GENESIS TUNNEL, MEMPOOL CENTRAL, COLD STORAGE, exit. (owner: tunnel)
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { interior, casterOnly, HALL, TUBE } from './tunnel_light.js';
import { tubeA, tubeB } from './tunnel_tubes.js';
import { hallBase, hallTrim, hallEnd } from './tunnel_hall.js';
import { portal, hillTown, vaultRing, exitStone } from './tunnel_portal.js';
import { hallFx } from './tunnel_fx.js';
import { tunnelProfile, vault } from './track_util.js';
import './tunnel_signs.js';

export default function build(ctx) {
  const { SURF, mats, world } = ctx, IN = interior(ctx), t0 = performance.now(); const log = [];
  const add = (s0, L, name, geos, extra = {}) => { const o = new THREE.Group(); for (const [geo, mat] of geos) { const m = finishMesh(new THREE.Mesh(geo, mat || IN.mat), { cast: false }); mat && mat !== IN.mat && mat !== IN.matSun ? o.add(m) : IN.add(o, m); } return world.add({ s0, s1: s0 + L, object: o, name, ...extra }); };
  { const g = tubeA(SURF), geo = g.geometry(); log.push('tubeA ' + g.tris); add(680, 60, 'tunnelA', [[geo]]); add(740, 60, 'tunnelA', [[geo]]); }
  { const g = tubeB(SURF), geo = g.geometry(); log.push('tubeB ' + g.tris); add(940, 60, 'tunnelB', [[geo]]); add(1000, 60, 'tunnelB', [[geo, IN.matSun]]); }
  const halls = [];
  { const g = hallBase(SURF), geo = g.geometry(); log.push('hall ' + g.tris); for (let k = 0; k < 4; k++) { const t = hallTrim(SURF, k); const list = [[geo], [t.geometry()]]; if (k === 3) { const e = hallEnd(SURF, TUBE); const m = new THREE.Matrix4().makeTranslation(0, 0, -34.98); const w = new GeoBuilder(); w.append(e, m); list.push([w.geometry()]); }
      const c = add(800 + k * 35, 35, 'hall', list); halls.push(c); const fs = []; for (const s of [-1, 1]) for (const [x0, x1, n] of [[12.6, 16.3, 10], [18.2, 21.2, 5]]) { const u = ctx.kit?.people?.(c.object, { x0: s > 0 ? x0 : -x1, x1: s > 0 ? x1 : -x0, y: HALL.PLAT, z0: -1, z1: -34, count: Math.round(n * ctx.quality.density), walk: .5, seed: 71 + k * 7 + s + n }); if (typeof u === 'function') fs.push(u); }
      if (fs.length) c.update = (dt, t2) => { for (const f of fs) f(dt, t2); }; } }
  // portal (sun + its own lamps) and hill (ordinary material)
  { const o = new THREE.Group(), g = portal(SURF), trees = [], h = hillTown(SURF, trees); log.push('portal ' + g.tris, 'hill ' + h.tris); o.add(finishMesh(new THREE.Mesh(g.geometry(), IN.matSun))); o.add(finishMesh(new THREE.Mesh(h.geometry(), mats.surface))); const u = ctx.kit?.trees?.(o, { list: trees, seed: 5 }); world.add({ s0: 680, s1: 740, object: o, name: 'portal', far: 900, update: typeof u === 'function' ? u : null }); }
  { const v = vaultRing(SURF), e = exitStone(SURF); log.push('ring ' + v.tris); add(1044, 6, 'vaultring', [[v.geometry(), IN.matSun]]); add(1060, 14, 'exit', [[e.geometry(), mats.surface]]); }
  // shadow hull: keeps the sun out of everything
  const hull = (s0, L, W, spring, crown) => { const g = new GeoBuilder(); vault(g, tunnelProfile(W, spring, crown, -8, 20, 0), 0, -L); const o = new THREE.Group(); o.add(casterOnly(finishMesh(new THREE.Mesh(g.geometry(), mats.surface)))); world.add({ s0, s1: s0 + L, object: o, name: 'hull' }); };
  hull(682, 118, TUBE.W + .3, TUBE.SPRING, TUBE.CROWN + .3); hull(800, 140, 23, HALL.SPRING, HALL.CROWN + .4); hull(940, 118, TUBE.W + .3, TUBE.SPRING, TUBE.CROWN + .3);
  if (ctx.manual) console.info('[tunnel]', log.join(' | '), Math.round(performance.now() - t0) + 'ms');
  const fx = hallFx(ctx, halls, -17.5); return { postUpdate: fx };
}
