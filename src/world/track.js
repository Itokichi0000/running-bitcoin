import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { LANES, DECK, LOOP } from '../config.js';
export default function build(ctx) { const { SURF, mats, world } = ctx; const L = 60, g = new GeoBuilder();
  g.set(SURF.WOOD_TIE); for (const x of [...LANES, -DECK.OUTER_X, DECK.OUTER_X]) for (let k = 0; k < L; k += .62) g.box(x - 1.25, -.38, -k - .24, x + 1.25, -.16, -k, { skip: '-y' });
  g.set(SURF.STEEL_BRUSHED); for (const x of [...LANES, -DECK.OUTER_X, DECK.OUTER_X]) for (const o of [-.72, .72]) g.box(x + o - .035, -.16, -L, x + o + .035, 0, 0, { skip: '-y' });
  g.set(SURF.PAINTED_METAL, '#3f5a4c').box(-13.2, -1.4, -L, 13.2, -.6, 0); const geo = g.geometry();
  for (let s = 0; s < LOOP; s += L) { const o = new THREE.Group(); const m = new THREE.Mesh(geo, mats.surface); m.layers.enable(1); o.add(m); world.add({ s0: s, s1: s + L, object: o, name: 'track' }); }
  return {}; }
