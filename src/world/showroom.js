// Material wall for judging surfaces: plates, a ball, a beam and a slab of floor for every library id, one row of doors and windows for the special ids.
// NOT part of the game (never registered in modules.js). Loaded into a running dev build by a test script:
//   const room = showroom(RB.ctx); room.place(S, yaw)            // stands on the axis at S, plates look towards local +z
// Stations are 2.4 m apart along local x: library id i at x = station(i), row 0; special ids in the second building behind (z = -20).
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';

export const LIB = Object.entries(SURF).filter(([, v]) => v < 40).map(([k, v]) => [k, v]);
const TINT = { VERMILION: '#c8371f', LACQUER: '#1a0f0c', PLASTER: '#fff', FABRIC: '#35507e', PANEL: '#5e7a80', PLAIN: '#999' };
const PITCH = 2.4;
export function showroom(ctx, { ids = LIB, tints = {}, y = 2 } = {}) {
  const g = new GeoBuilder(), T = { ...TINT, ...tints }, W = PITCH - .1;
  ids.forEach(([name, id], i) => {
    const x = i * PITCH, tint = T[name] || '#fff'; g.set(id, tint, { seed: i * 37 });
    g.box(x, y, -.3, x + W, y + 2.3, 0, { aoY: [.8, 1] });                                            // plate
    g.set(id, tint).box(x, y - .3, 0, x + W, y, 2.2);                                                  // floor
    g.sphere(x + .55, y + .42, .75, .42, 40, 24);
    g.box(x + 1.05, y + .30, .55, x + W - .06, y + .54, .79);                                          // beam along x
    g.cyl([x + 1.95, y, 1.2], [x + 1.95, y + 1.2, 1.2], .11, .11, 20);                                // post
    g.push().translate(x + 1.35, y + .16, 1.35).rotateX(.55).box(-.42, -.1, -.35, .42, 0, .35).pop();  // small sloping roof
  });
  const n = ids.length * PITCH; g.set(SURF.PLAIN, '#777').box(-30, y - .5, -.4, n + 30, y - .3, 40);
  const o = new THREE.Group(); o.add(g.mesh(ctx.mats.surface));
  // special ids: a street front 3 storeys high, every opening with its own seed. rows of bays 1.8 m
  const h = new GeoBuilder(), Z = -60, bay = 1.9;
  const open = (id, x, yy, w, hh, seed, tint, emit = 0) => h.set(id, tint, { seed, emit }).quad([x, yy, Z + .0], [x + w, yy, Z], [x + w, yy + hh, Z], [x, yy + hh, Z], { uv: id === SURF.CABIN || id === SURF.CURTAIN_WALL ? [x, 0, x + w, id === SURF.CABIN ? 1 : hh] : [0, 0, 1, 1] });
  h.set(SURF.WOOD_BEAM, '#8a7768').box(-1, y, Z - .4, 34 * bay, y + 13, Z - .05); h.set(SURF.PAVING, '#fff').box(-10, y - .3, Z - .4, 34 * bay, y, Z + 14);
  for (let i = 0; i < 30; i++) { const x = i * bay, s = i * 41 + 7;
    open(i % 3 ? SURF.SHOP : SURF.SHOJI, x + .06, y + .1, i % 3 ? bay * 1.0 - .12 : bay - .12, 2.3, s, i % 3 ? '#ffd9a0' : '#5a4232');
    open(i % 2 ? SURF.SHOJI : SURF.LATTICE, x + .06, y + 2.9, bay - .12, 1.5, s + 91, '#5a4232'); open(SURF.SHOJI, x + .06, y + 5.0, bay - .12, 1.7, s + 33, '#6b5442');
    if (i < 14) open(SURF.OFFICE_WINDOW, x + .06, y + 9.2, bay - .12, 2.0, s + 5, '#333'); }
  open(SURF.SHOP, 0, y + 7, 5.4, 2.0, 11, '#ffd9a0'); open(SURF.SHOP, 5.6, y + 7, 5.4, 2.0, 57, '#ffd9a0'); open(SURF.SHOP, 11.2, y + 7, 5.4, 2.0, 121, '#ffd9a0'); open(SURF.SHOP, 16.8, y + 7, 5.4, 2.0, 200, '#ffd9a0');
  open(SURF.CABIN, 0, y + 11.6, 17, 1.05, 3, '#ffd9a0', 3); open(SURF.CURTAIN_WALL, 30 * bay, y, 7, 13, 9, '#9fb4c4');
  const lamp = (x, yy, zz, r, H, tint, e) => h.set(SURF.LANTERN, tint, { emit: e, seed: x * 31 }).push().translate(x, yy, zz).addGeometry(new THREE.LatheGeometry(Array.from({ length: 13 }, (_, k) => { const t = k / 12; return new THREE.Vector2(r * (.55 + .45 * Math.pow(Math.sin(Math.PI * (.08 + .84 * t)), .6)), H * t); }), 24)).pop();
  for (let i = 0; i < 8; i++) lamp(1 + i * 1.3, y + 2.3, Z + 1.2, .17, .46, i % 2 ? '#fff0d8' : '#e8442a', 6); lamp(12.5, y + 1.6, Z + 1.6, .5, 1.3, '#fff0d8', 6);
  h.set(SURF.GLASS, '#445').box(20, y, Z + 2, 21, y + 1.2, Z + 2.4); h.set(SURF.PAINT, '#a8281c').sphere(23, y + .6, Z + 2.2, .6, 32, 20); h.set(SURF.LIGHT, '#ff5a30', { emit: 12 }).sphere(25, y + .6, Z + 2.2, .3, 20, 12); h.set(SURF.SKIN, '#b98a6a').sphere(27, y + .6, Z + 2.2, .5, 20, 12);
  // big planes 30 x 12 m for repetition: walls at z = -150, roof planes of 30 degrees on top of each other at x = 200
  const b = new GeoBuilder(), BIG = ['RAMPART', 'ROCK', 'PLASTER', 'NAMAKO', 'WOOD_DARK', 'WOOD_CEDAR', 'STONE_CUT', 'CONCRETE']; BIG.forEach((k, i) => b.set(SURF[k], T[k] || '#fff').box(i * 31, y, -160, i * 31 + 30, y + 12, -150, { aoY: [.7, 1] })); b.set(SURF.PAVING, '#fff').box(-10, y - .3, -160, 250, y, -120);
  ['KAWARA', 'SHINGLE', 'THATCH', 'MOSS', 'PAVING', 'GROUND'].forEach((k, i) => b.set(SURF[k], '#fff').quad([i * 31, y + 1, -190], [i * 31 + 30, y + 1, -190], [i * 31 + 30, y + 8, -202], [i * 31, y + 8, -202]));
  o.add(b.mesh(ctx.mats.surface));
  o.add(h.mesh(ctx.mats.surface)); ctx.scene.add(o); o.matrixAutoUpdate = true;
  return { object: o, pitch: PITCH, ids, place(S, yaw = 0) { o.position.set(0, 0, -S); o.rotation.y = yaw * Math.PI / 180; o.updateMatrixWorld(true); o.traverse(m => { m.frustumCulled = false; }); } };
}
