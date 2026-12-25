// Temporary massing used by zone stubs until the real zone modules exist.
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { zone } from '../config.js';
import { makeRng } from '../util.js';
export function massing(ctx, id, { h = [14, 24], surfs = [1, 2, 3], right = 15, left = 15 } = {}) {
  const { SURF, mats, world } = ctx, z = zone(id), rng = makeRng(z.s0 + 3);
  for (let s = z.s0; s < z.s1; s += 60) { const L = Math.min(60, z.s1 - s), g = new GeoBuilder(); g.surf(SURF.ASPHALT).box(-60, -7.2, -L, 60, -7, 0, { skip: '-y' });
    for (const sd of [-1, 1]) for (let k = 0; k < L; k += 15) { const H = rng.range(...h), x = sd > 0 ? right : -left; g.set(rng.pick(surfs), '#fff').box(x, -7, -k - 15, x + sd * 14, H, -k, { skip: '-y' });
      g.set(SURF.WINDOW, '#777'); const X = x - sd * .02; for (let y = -3; y < H - 3; y += 3.6) for (let q = 1.2; q < 14; q += 2.6) { g.seed(rng.int(0, 255)); sd > 0 ? g.quad([X, y, -k - q - 1.2], [X, y, -k - q], [X, y + 2, -k - q], [X, y + 2, -k - q - 1.2], { uv: [0, 0, 1, 1] }) : g.quad([X, y, -k - q], [X, y, -k - q - 1.2], [X, y + 2, -k - q - 1.2], [X, y + 2, -k - q], { uv: [0, 0, 1, 1] }); } }
    const o = new THREE.Group(); o.add(g.mesh(mats.surface)); world.add({ s0: s, s1: s + L, object: o, name: id }); }
  return {};
}
