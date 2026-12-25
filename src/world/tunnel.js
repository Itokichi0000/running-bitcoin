import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
export default function build(ctx) { const { SURF, mats, world } = ctx;
  for (let s = 680; s < 1060; s += 60) { const L = Math.min(60, 1060 - s), g = new GeoBuilder(), p = []; for (let i = 24; i >= 0; i--) { const a = i / 24 * Math.PI; p.push([Math.cos(a) * 16.5, Math.sin(a) * 14]); } g.set(SURF.BRICK_BROWN, '#ccc').extrudeZ(p, 0, -L); g.set(SURF.LIGHT, '#ffd9a0', { emit: 14 }); for (let k = 4; k < L; k += 12) g.box(-4, 13, -k - .3, 4, 13.1, -k); const o = new THREE.Group(); o.add(g.mesh(mats.surface)); world.add({ s0: s, s1: s + L, object: o, name: 'tunnel' }); }
  return {}; }
