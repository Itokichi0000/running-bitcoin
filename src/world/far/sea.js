// 初日の大海原: the page side (see ../far.js). Pines on the rocks, gulls, fishing boats, banners of a good catch, spray that the wind tears from the crests
import { stone } from './stone.js';
import { water } from './swell.js';
import { ROCKS, S0, S1, crown } from './sea_shapes.js';
import { spume } from './spume.js';

export default {
  start(ctx, group) {
    const L = ctx.life, z = S => -(S - S0); if (!L) return; L.trees(group, { kind: 'pine', list: ROCKS.flatMap(o => (o.pines || []).map(([dx, dz, s]) => [o.x + dx, crown(o, .25) - .35, z(o.S) + dz, s])), seed: 21 });
    L.trees(group, { kind: 'susuki', list: ROCKS.filter(o => o.h > 5).flatMap((o, i) => Array.from({ length: 5 }, (_, j) => [o.x + Math.cos(j * 1.3 + i) * o.r * .4, crown(o, .16) - .10, z(o.S) + Math.sin(j * 1.3 + i) * o.r * .4, .8])), seed: 5 });
    L.birds(group, { kind: 'gull', x: 30, y: 15, z: z(2075), r: 15, count: 9, speed: 7, seed: 1 }); L.birds(group, { kind: 'gull', x: -33, y: 21, z: z(2146), r: 12, count: 10, speed: 7, seed: 2 }); L.birds(group, { kind: 'gull', x: 6, y: 18, z: z(2215), r: 24, count: 8, speed: 8, seed: 3 }); L.birds(group, { kind: 'crane', from: [-60, z(2070)], to: [70, z(2290)], y: 34, count: 7, seed: 4 });
    L.boats(group, { list: [[-20.5, z(2062), .1, 'fishing', { speed: .6 }], [-19.5, z(2108), -.1, 'sail', { speed: 2.2 }], [21, z(2100), .06, 'fishing', { speed: .5 }], [20, z(2150), 0, 'goods', { speed: 1.2 }], [-24, z(2186), .15, 'sail', { speed: 1.8 }], [19.5, z(2190), -.08, 'fishing', { speed: .6 }], [-19, z(2222), .05, 'fishing', { speed: .5 }]] });
    L.banners(group, { list: [2049, 2067, 2085, 2112, 2139, 2166, 2193, 2220, 2247, 2274].flatMap((S, i) => [[i % 2 ? 14.4 : -14.4, .45, z(S), 1.05, 0, ['toshi', 'oku', 'sake'][i % 3]]]), seed: 3 });
    L.streamers(group, { a: [32, 19, z(2124) + 1], b: [32, 6, z(2124) + 13], kind: 'flags', size: .7, count: 12, sag: 1, seed: 4 }); L.streamers(group, { a: [32, 19, z(2124) + 1], b: [32, 7, z(2124) - 13], kind: 'flags', size: .7, count: 12, sag: 1, seed: 6 });
    ctx.canal?.paint?.(Array.from({ length: 54 }, (_, i) => [i % 2 ? 13 : -13, S0 + i * 5, 2.2, .35, 0, .7])); ctx.canal?.paint?.([[0, S1 - 5, 13, .5, 0, .9], [-9, S1 - 9, 6, .5, 0, .9], [9, S1 - 9, 6, .5, 0, .9]]);
  },
  materials: ctx => ({ water: water(ctx, 'sea-water', { sea: [1, 1, 1, 1.5] }), rock: stone(ctx, 'sea-rock', 'SEA', { a: [.085, .078, .070], b: [.175, .155, .130], bump: 1.1 }) }),
  raise(ctx, api) { api.fx(spume(ctx, S0, S1)); },
};
