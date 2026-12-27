// 霞の蓮池: the page side (see ../far.js). Walkers with parasols, punts between the leaves, cranes and herons, pines on the mountains, mist that lies on the water
import { makeRng } from '../../util.js';
import { stone } from './stone.js';
import { lotusMat } from './bloom.js';
import { S0, S1, PEAKS, crown } from './lotus_shapes.js';
import { motes, mist, shafts } from './air.js';

export default {
  start(ctx, group) {
    const L = ctx.life, z = S => -(S - S0), r = makeRng(23), D = ctx.quality.density ?? 1; if (!L) return;
    L.trees(group, { kind: 'pine', seed: 9, exact: 1, list: PEAKS.flatMap(o => { const n = o.h > 60 ? 6 : o.h > 20 ? 4 : 2; return Array.from({ length: n }, (_, i) => { const q = i ? .22 + .3 * r() : 0, a = i * 2.4 + o.seed, c = crown(o, q), R = o.r * .45 * Math.sqrt(q); return [c[0] + Math.cos(a) * R, c[1] - .5, z(o.S) + c[2] + Math.sin(a) * R * .8, (.55 + .5 * r()) * (o.h > 60 ? 1.5 : o.h > 20 ? 1.1 : .75)]; }); }) });
    for (const s of [-1, 1]) L.people(group, { list: Array.from({ length: Math.round(15 * D) }, (_, i) => { const S = S0 + 6 + i * (S1 - S0 - 30) / Math.round(15 * D) + r() * 8, j = Math.floor(((S - S0) % 50) / 6.4) % 2; return [s * (14.6 + j * 1.55), .54, z(S), r() < .5 ? 0 : Math.PI, { options: r() < .7 ? ['umbrella'] : [], pose: r() < .4 ? 'point' : 'free' }]; }), dress: 'spring', seed: 40 + s, wave: .5 });
    L.boats(group, { list: [[-19.5, z(3080), .15, 'ferry', { speed: .5 }], [20, z(3164), -.1, 'ferry', { speed: .7 }], [-20, z(3214), .1, 'goods', { speed: .4 }], [19.5, z(3262), 0, 'fishing', { speed: 0 }]], dress: 'spring', seed: 6 });
    L.birds(group, { kind: 'crane', from: [-70, z(3090)], to: [80, z(3260)], y: 34, count: 9, speed: 5, seed: 4 }); L.birds(group, { kind: 'crane', from: [70, z(3150)], to: [-60, z(3330)], y: 26, count: 5, speed: 4.4, seed: 8 });
    L.animals(group, { kind: 'egret', list: [[-17.5, 0, z(3074), .6], [18, 0, z(3098), -1], [-18.5, 0, z(3136), 1.4], [17.6, 0, z(3178), .2], [-17, 0, z(3230), -.6], [18.4, 0, z(3240), 2], [-19, 0, z(3280), 1]], seed: 5 }); L.ducks(group, { x: 18, z: z(3118), r: 2, count: 5 }); L.ducks(group, { x: -18, z: z(3200), r: 2, count: 4 }); L.koi?.(group, { list: Array.from({ length: 9 }, (_, i) => [(i % 2 ? 1 : -1) * 9.5, z(3070 + i * 26), 2.2, 5]) });
  },
  materials: ctx => ({ plant: lotusMat(ctx), karst: stone(ctx, 'lotus-karst', 'KARST', { a: [.120, .128, .132], b: [.27, .275, .265], bump: 1.1, facet: .35 }), basalt: stone(ctx, 'lotus-basalt', 'BASALT', { a: [.026, .024, .024], b: [.058, .052, .050], bump: 1.2, facet: .55, streak: .3 }) }),
  raise(ctx, api) {
    const q = ctx.quality, r = makeRng(5), n = q.lean ? 22 : 52; api.fx(mist(ctx, [...Array.from({ length: n }, (_, i) => { const s = i % 2 ? 1 : -1, x = s * (18 + 70 * r()), far = Math.abs(x) / 60; return { x, y: r.range(.8, 2.2) + far * 2.5, S: S0 + 6 + i * (S1 - S0 - 12) / n, w: r.range(13, 24) * (1 + far * .8), h: r.range(1.8, 4) * (1 + far), a: r.range(.45, .95) }; }), ...PEAKS.filter(o => o.h > 20).flatMap(o => [{ x: o.x * .93, y: o.h * .30, S: o.S - o.r, w: o.r * 2.6, h: o.h * .13, a: .85 }, { x: o.x * .97 + 6, y: o.h * .58, S: o.S - o.r * .7, w: o.r * 2.0, h: o.h * .08, a: .6 }])], { col: [1, 1, .99], sun: .45, near: 12, far: 230, name: 'lotus-mist' }));
    api.fx(motes(ctx, 'fall', [[-40, 40, 0, 16, S0, S1]], { n: 260, size: [.03, .07], cols: ['#ffd0d8', '#fff0f0', '#ffb8c8'], gain: .8, near: 2, far: 70, seed: 6, name: 'lotus-petals' }));
    api.fx(shafts(ctx, Array.from({ length: q.lean ? 8 : 16 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * r.range(18, 46), y: 40, S: S0 + 10 + i * 15, w: r.range(2, 5), h: 42, a: r.range(.010, .022) })), { fade: [10, 40, 140, 220], speed: .4, name: 'lotus-shafts' }));
  },
};
