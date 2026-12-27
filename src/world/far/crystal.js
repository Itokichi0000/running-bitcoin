// 水晶の坑道: the page side (see ../far.js). Miners, two falls out of the roof, glow-worms, dust in the shafts of the cracks
import * as THREE from 'three';
import { GeoBuilder } from '../../gfx/geo.js';
import { stone } from './stone.js';
import { gem } from './gem.js';
import { S0, S1, cave, seam } from './crystal_shapes.js';
import { shafts, motes } from './air.js';
import { makeRng } from '../../util.js';
void THREE; void GeoBuilder;

export default {
  start(ctx, group) {
    const L = ctx.life, z = S => -(S - S0), C = ctx.canal, r = makeRng(6); if (L) { L.people(group, { x0: -14.2, x1: -16.6, y: 1.5, z0: -6, z1: -(S1 - S0) + 10, count: Math.round(20 * (ctx.quality.density ?? 1)), walk: .3, dress: 'worker', seed: 81, wave: .5 }); L.people(group, { x0: 14.0, x1: 14.9, y: 1.5, z0: -6, z1: -(S1 - S0) + 10, count: Math.round(14 * (ctx.quality.density ?? 1)), walk: .5, dress: 'worker', seed: 82, wave: .5 });
      L.people(group, { list: Array.from({ length: 6 }, (_, i) => [-19.6, 6.2, z(2606 + i * 4.4 + r() * 2), -Math.PI / 2, { pose: ['work', 'lean', 'point'][i % 3] }]), dress: 'worker', seed: 83 }); }
    for (const [x, S, y1, w, yaw] of [[-22, 2678, 27, 6, 90], [22, 2650, 25, 4.5, -90], [20.5, 2776, 22, 3.5, -90]]) { const f = C?.fall?.({ x, y0: 1.2, y1, z: z(S), w, yaw, s0: S0, out: .5, lip: .6, split: .5, body: .8, tint: '#cfe0ff', mist: .7 }); if (f) { f.traverse(m => { m.userData.keep = true; }); group.add(f); } }
    C?.paint?.(Array.from({ length: 24 }, (_, i) => [i % 2 ? 12.6 : -12.6, S0 + i * 10, 2, .10, .2, 0]));
  },
  materials: ctx => ({ gem: gem(ctx, 'crystal-gem', { gain: 1.15 }), rock: stone(ctx, 'crystal-rock', 'DEEP', { a: [.030, .029, .042], b: [.072, .066, .090], bump: 1.25, facet: .55, streak: .8, more: 's.emissive += vCol.rgb*vK.z*vK.z*(.2+.8*hf)*(.3+.7*a3.g)*.16*(.7+.5*pow(.5+.5*sin(uTime*1.15+P.z*.085+P.y*.05),3.));' }) }),
  raise(ctx, api) {
    const q = ctx.quality, W = [], r = makeRng(12); for (let S = S0 + 4; S < S1; S += 6) for (const t of [.38, .5, .62]) { const p = cave(t + r.range(-.05, .05), S); W.push([p[0] - 2.5, p[0] + 2.5, p[1] - 1.6, p[1] - .4, S - 2.5, S + 2.5]); }
    api.fx(motes(ctx, 'star', W, { n: 900, size: [.02, .055], cols: ['#58c8ff', '#7fe0ff', '#4a9aff'], gain: 7, near: 6, far: 170, seed: 4, name: 'crystal-worms' }));
    api.fx(motes(ctx, 'glow', [[-22, 22, 1.8, 16, S0, S1]], { n: 420, size: [.012, .035], cols: ['#9ad0ff', '#d0a0ff', '#ffd08a', '#ffffff'], gain: 5, near: 2.5, far: 80, seed: 5 }));
    api.fx(shafts(ctx, [2592, 2646, 2660, 2690, 2756].flatMap((S, i) => [{ x: (i % 2 ? 1 : -1) * 6, y: 30, S, w: 1.7, h: 32, a: .7 }, { x: (i % 2 ? 1 : -1) * 6 + 2.2, y: 30, S: S + 2, w: .8, h: 32, a: .8 }]), { col: [.75, .9, 1.25], lean: [.22, 1, -.16], fade: [8, 26, 120, 190], speed: .3, name: 'crystal-shafts' })); void q; void seam;
  },
};
