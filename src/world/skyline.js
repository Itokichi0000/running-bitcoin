// Skyline: everything beyond the zone builders' foreground (|x| > 70 m), the hill city above the tunnels, the far backdrop
// that travels with the camera, and the river world of the bridge zone (skyline_river.js).
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { makeRng } from '../util.js';
import { LOOP, SUN_AZIMUTH } from '../config.js';
import { F, building, facadeMaterial, beacon, pyramid } from './skyline_facade.js';
import { buildRiver } from './skyline_river.js';

const FAR = 1000, CH = 120;
// row: [x centre min,max, spacing, [w range], [height range], types]
const ROWS = {
  genesis: { A: [82, 104, 40, [22, 34], [26, 52], ['loft', 'prewar', 'loft', 'slab']], B: [130, 185, 52, [26, 38], [48, 120], ['prewar', 'slab', 'deco', 'slab', 'dark']], C: [225, 330, 72, [32, 46], [90, 210], ['deco', 'glass', 'dark', 'deco', 'crane']], D: [400, 620, 100, [44, 62], [150, 300], ['deco', 'glass', 'dark']] },
  avenue: { A: [84, 108, 42, [24, 36], [40, 80], ['prewar', 'deco', 'loft', 'prewar']], B: [130, 190, 54, [28, 40], [80, 160], ['deco', 'slab', 'glass', 'prewar']], C: [225, 330, 72, [34, 48], [120, 250], ['deco', 'glass', 'dark']], D: [400, 620, 100, [44, 62], [170, 330], ['deco', 'glass', 'dark']] },
  midtown: { A: [86, 112, 46, [30, 40], [70, 150], ['glass', 'dark', 'deco', 'slab']], B: [140, 200, 56, [32, 44], [110, 230], ['glass', 'deco', 'dark', 'crane']], C: [240, 340, 74, [38, 50], [140, 290], ['glass', 'deco', 'dark']], D: [420, 640, 110, [46, 62], [180, 330], ['deco', 'glass', 'dark']] },
};
const zoneKind = S => S < 360 ? 'genesis' : S < 1060 ? 'avenue' : 'midtown';

const SUN_K = Math.tan(SUN_AZIMUTH * Math.PI / 180);   // sideways metres per metre ahead, looking towards the sun

export default function build(ctx) {
  const { world, mats, SURF } = ctx, mat = facadeMaterial(ctx, { fade: FAR }), dens = ctx.quality.density;
  const stats = { tris: 0 }; const put = (g, s0, s1, name, o = {}) => { const obj = new THREE.Group(); obj.add(g.mesh(mat, { cast: false, name })); stats.tris += g.tris; world.add({ s0, s1, object: obj, far: FAR, behind: 30, name, ...o }); return obj; };
  // --- city rows, both sides -------------------------------------------------
  for (let s0 = 0; s0 < LOOP; s0 += CH) {
    if (s0 >= 1080 && s0 < 1500) continue; const g = new GeoBuilder(), r = makeRng(900 + s0); const kind = zoneKind(s0 + CH / 2), rows = ROWS[kind];
    g.set(F.GROUND, '#4b4742', { ao: .8 }); for (const sd of [-1, 1]) { const X = sd > 0 && s0 >= 1440 && s0 < 1800 ? 129 : 760; sd < 0 ? g.quad([-X, -7.25, 0], [-62, -7.25, 0], [-62, -7.25, -CH], [-X, -7.25, -CH]) : g.quad([62, -7.25, 0], [X, -7.25, 0], [X, -7.25, -CH], [62, -7.25, -CH]); }
    for (const sd of [-1, 1]) for (const k of 'ABCD') { const [x0, x1, step, ws, hs, types] = rows[k]; if (k === 'D' && dens < .6) continue; if (sd > 0 && k !== 'A' && s0 >= 1440 && s0 < 1800) continue; if (sd > 0 && (k === 'A' || k === 'B') && s0 >= 360 && s0 < 700) continue;   // the park side of the avenue is open to the sun   // keep the harbour side open: it is the view from the bridge
      for (let z = r.range(0, step * .4); z < CH; z += step * r.range(.85, 1.25)) { const w = r.range(...ws), d = Math.min(step * .86, r.range(...ws)), X = r.range(x0, x1); let h = hs[0] + (hs[1] - hs[0]) * Math.pow(r(), 1.5); if (r.chance(.07)) continue;
        if (sd > 0) { const cam = s0 + z - X / SUN_K; if (cam > 1030 && cam < 1440) h = Math.min(h, 5 + .115 * X / SUN_K); }   // keep the low sun visible from the whole bridge
        building(g, r, r.pick(types), { x: sd * X, z: -Math.min(CH - d / 2, z + d / 2), w, d, h, near: k === 'A' }); } }
    // hill city standing on top of the tunnels, straight ahead of the avenue
    if (s0 >= 720 && s0 < 1060) { g.set(F.GROUND, '#5b5648').box(-62, 14, -CH, 62, 23.5, s0 === 720 ? -30 : 0, { skip: '-y' }); const hr = makeRng(77 + s0), L = [[-46, 26], [-20, 24], [6, 26], [33, 26]]; for (const [x, w] of L) for (let z = s0 === 720 ? 40 : 6; z < CH - 24; z += 44) building(g, hr, hr.pick(['prewar', 'deco', 'prewar', 'loft']), { x: x + hr.range(-3, 3), z: -(z + 14), w, d: 26, h: hr.range(26, 62) + (s0 - 720) * .12, y: 23, near: true }); }
    put(g, s0, s0 + CH, 'skyline');
  }
  // --- backdrop: hazy skyline on the vanishing axis, glued to the camera in z ------------------
  const bg = new GeoBuilder(), br = makeRng(4242), bmat = facadeMaterial(ctx, { fade: 1e6, backdrop: true });
  const D = 940, at = (az, el, w, type, o = {}) => { const a = az * Math.PI / 180, x = Math.sin(a) * D, z = -Math.cos(a) * D, h = Math.tan(el * Math.PI / 180) * D + 14; building(bg, br, type, { x, z, w, d: w, h, y: -7, ...o }); return [x, z, h - 7]; };
  for (let az = -62; az <= 62; az += br.range(1.6, 2.9)) { const c = Math.exp(-Math.pow(az / 16, 2)); at(az, br.range(1.2, 3.4) + c * br.range(.8, 3.2), br.range(22, 40), br.pick(['deco', 'dark', 'glass', 'deco', 'slab'])); }
  at(-4.6, 7.4, 34, 'deco', { crown: 1 }); at(4.9, 6.6, 36, 'dark'); at(-9.5, 6.2, 40, 'glass', { v: 2 }); at(9.6, 6.0, 34, 'deco', { crown: 0 });
  crownTower(bg, br, D);
  const back = bg.mesh(bmat, { cast: false, name: 'backdrop' }); back.frustumCulled = false; back.renderOrder = 900; ctx.scene.add(back); stats.tris += bg.tris;
  const river = buildRiver(ctx, mat, put);
  const cam = ctx.camera, vel = bmat.uniforms.uVel.value; let pz = null;
  return { stats, back, postUpdate(dt, t) { const z = cam.position.z; vel.z = pz === null || Math.abs(z - pz) > 50 ? 0 : z - pz; pz = z; river?.update?.(dt, t); } };
}

// The tower everybody runs towards: slim art-deco shaft with a glowing coin crown (B from vector strokes) and an orange beacon.
function crownTower(g, r, D) {
  const x = 26, z = -D + 30, y = -7, t = '#cdbb98'; const tier = (w, a, b, st = F.RIBS) => g.set(st, t, { seed: 77 }).box(x - w / 2, y + a, z - w / 2, x + w / 2, y + b, z + w / 2, { skip: '-y', aoY: [a ? .8 : .5, 1] });
  tier(52, 0, 40, F.STONE); tier(40, 40, 74); tier(31, 74, 112); tier(24, 112, 132); for (const a of [-1, 1]) for (const b of [-1, 1]) g.set(F.PLAIN, t).box(x + a * 14 - 2, y + 74, z + b * 14 - 2, x + a * 14 + 2, y + 122, z + b * 14 + 2, { skip: '-y' });
  const cy = y + 145; g.set(F.METAL, '#8a6a34').cyl([x, cy, z - 2], [x, cy, z + 2], 15, 15, 40); g.set(F.EMIT, '#ff7d12', { emit: 5.5 }).cyl([x, cy, z + 2], [x, cy, z + 2.2], 13.2, 13.2, 40);
  coinB(g, x, cy, z + 2.5, 15.5, '#fff1d8', 22); g.set(F.METAL, '#c9b37a'); pyramid(g, x - 5, z - 3, x + 5, z + 3, cy + 13, cy + 22, .2); g.cyl([x, cy + 21, z], [x, cy + 40, z], .8, .12, 6, { caps: false }); beacon(g, x, cy + 40.5, z, '#ff8a2a', 40, 1.3);
}
// extruded Bitcoin B out of a polygon outline (same path as signs.js bitcoinB, y up), size = cap height
export function coinB(g, x, y, z, s, col = '#ffe2b0', e = 9) {
  const bz = (p0, p1, p2, p3, n = 5) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [0, 1].map(k => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]); });
  const o = [[-40, -50], [8, -50], ...bz([8, -50], [28, -50], [38, -40], [38, -26]), ...bz([38, -26], [38, -13], [30, -5], [20, -2]), ...bz([20, -2], [34, 1], [43, 10], [43, 24]), ...bz([43, 24], [43, 41], [30, 50], [9, 50]), [-40, 50], [-40, 37], [-28, 37], [-28, -37], [-40, -37]];
  const h1 = [[-10, -36], [-10, -8], [2, -8], ...bz([2, -8], [13, -8], [18, -14], [18, -22]), ...bz([18, -22], [18, -31], [12, -36], [2, -36]).slice(0, -1), [2, -36]], h2 = [[-10, 6], [-10, 36], [4, 36], ...bz([4, 36], [16, 36], [22, 30], [22, 21]), ...bz([22, 21], [22, 11], [16, 6], [4, 6]).slice(0, -1), [4, 6]];
  const c = Math.cos(-.24), q = Math.sin(-.24), T = p => { const a = p[0] * s / 100, b = -p[1] * s / 100; return [x + a * c - b * q, y + a * q + b * c]; };
  g.set(F.EMIT, col, { emit: e }).shape(o.map(T), [h1.map(T), h2.map(T)], z, 1); for (const tx of [-18, 2]) for (const ty of [-66, 48]) g.shape([[tx, ty], [tx + 11, ty], [tx + 11, ty + 18], [tx, ty + 18]].map(T), [], z, 1);
}
