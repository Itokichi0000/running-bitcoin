// Simple masses that stand where a zone module is not written yet.
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { zone, waterHalf, CANAL } from '../config.js';
import { makeRng } from '../util.js';
export function massing(ctx, id, { h = [6, 11], surf = 'PLASTER', roof = '#50545a', x = 17 } = {}) {
  const { SURF, mats, world } = ctx, z = zone(id), rng = makeRng(z.s0 + 3);
  for (let s = z.s0; s < z.s1; s += 60) {
    const L = Math.min(60, z.s1 - s), g = new GeoBuilder(), W = waterHalf(s + 1) + .1;
    for (const d of [-1, 1]) {
      const a = d > 0 ? W : -70, b = d > 0 ? 70 : -W; g.set(SURF.STONE_CUT, '#ddd').box(a, -3, -L, b, CANAL.QUAY_Y, 0, { skip: '-y' });
      for (let k = 0; k < L - 1; k += 10) { const H = rng.range(...h), p = d * x, q = d * (x + 9), y = CANAL.QUAY_Y; g.set(SURF[surf], '#fff').box(Math.min(p, q), y, -k - 9.6, Math.max(p, q), y + H, -k, { skip: '-y' }); g.set(SURF.KAWARA, roof).box(Math.min(p, q) - .8, y + H, -k - 9.9, Math.max(p, q) + .8, y + H + .5, -k + .3); }
    }
    const o = new THREE.Group(); o.add(g.mesh(mats.surface)); world.add({ s0: s, s1: s + L, object: o, name: id });
  }
  return {};
}
