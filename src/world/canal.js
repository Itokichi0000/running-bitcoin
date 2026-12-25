// Water of the canal, for the whole ring. Stub: a flat dark plane. (owner: water)
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { LOOP, waterHalf } from '../config.js';
export default function build(ctx) {
  const { SURF, mats, world } = ctx;
  for (let s = 0; s < LOOP; s += 60) { const g = new GeoBuilder(), w = waterHalf(s + 1); g.set(SURF.GLASS, '#123038').quad([-w, 0, 0], [w, 0, 0], [w, 0, -60], [-w, 0, -60], {}); const o = new THREE.Group(); o.add(g.mesh(mats.surface, { cast: false })); world.add({ s0: s, s1: s + 60, object: o, name: 'canal' }); }
  return {};
}
