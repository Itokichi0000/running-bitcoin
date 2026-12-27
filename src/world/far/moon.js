// 竹の月夜: the page side (see ../far.js). People with lanterns under the bamboo, plume grass, two clockwork rabbits that pound rice in the beat, fireflies, mist
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../../gfx/geo.js';
import { makeRng } from '../../util.js';
import { stone } from './stone.js';
import { grove } from './grove.js';
import { S0, S1, STAR, RABBIT, ground } from './moon_shapes.js';
import { SURF } from '../wa_core.js';
import { shafts, motes, mist } from './air.js';

export default {
  start(ctx, group) {
    const L = ctx.life, z = S => -(S - S0), r = makeRng(17), D = ctx.quality.density ?? 1; if (!L) return;
    for (const s of [-1, 1]) { L.people(group, { x0: s * 14.3, x1: s * 16.4, y: 1.55, z0: -8, z1: -(S1 - S0) + 12, count: Math.round(22 * D), walk: .45, dress: 'autumn', seed: 90 + s, wave: .4 });
      L.trees(group, { kind: 'susuki', seed: 20 + s, list: Array.from({ length: Math.round(150 * D) }, (_, i) => { const S = S0 + 3 + (i + r()) * (S1 - S0 - 8) / Math.round(150 * D), x = s * (18.2 + Math.pow(r(), 2) * 9); return [x, ground(x, S) - .05, z(S), 1.25 + r() * .7]; }) });
      L.trees(group, { kind: 'fern', seed: 30 + s, list: Array.from({ length: Math.round(34 * D) }, () => { const S = S0 + 5 + r() * (S1 - S0 - 12), x = s * r.range(20, 34); return [x, ground(x, S), z(S), 1 + r() * .6]; }) }); }
    L.people(group, { list: [[-24.6, 7.1, z(2885.5), -1.3, { pose: 'sit', dress: 'autumn' }], [-24.6, 7.1, z(2890.2), -1.7, { pose: 'sit', dress: 'autumn' }], [24.6, 5.9, z(2971), 1.4, { pose: 'sit', dress: 'autumn' }]], seed: 5 });
    L.animals?.(group, { kind: 'cat', list: [[14.6, 1.55, z(2846), 1.2], [-14.6, 1.55, z(2996), -1]], seed: 3 }); L.smoke?.(group, [[RABBIT.x, 4.4, z(RABBIT.S), .8]], { kind: 'steam' });
    ctx.canal?.paint?.(Array.from({ length: 50 }, (_, i) => [i % 2 ? 13 : -13, S0 + i * 5, 1.4, .06, .25, 0]));
  },
  materials: ctx => ({ cane: grove(ctx, 'moon-cane'), ground: stone(ctx, 'moon-ground', 'ISLE', { a: [.045, .043, .038], b: [.085, .080, .068], streak: 0, facet: .15, more: 'float lf = step(.80,vnoise(P.xz*7.3)*.6+vnoise(P.zx*17.)*.4)*grow; rk = mix(rk, vec3(.20,.17,.085)*(.6+n2), lf*.7*close);' }) }),
  raise(ctx, api) {
    const q = ctx.quality, r = makeRng(3); api.fx(motes(ctx, 'glow', [[-40, -13.6, 1.8, 7.5, S0, S1 - 8, 3], [13.6, 40, 1.8, 7.5, S0, S1 - 8, 3], [-13, 13, .6, 5, S0, S1 - 20, 1], [STAR.x - 5, STAR.x + 5, 4, 15, STAR.S - 5, STAR.S + 5, .5]], { n: 620, size: [.022, .05], cols: ['#c8ff58', '#e0ff70', '#a8ff60', '#ffe070'], gain: 11, near: 2.5, far: 120, seed: 14, name: 'moon-fireflies' }));
    api.fx(mist(ctx, Array.from({ length: q.lean ? 18 : 40 }, (_, i) => { const s = i % 2 ? 1 : -1, S = S0 + 10 + i * (S1 - S0 - 20) / (q.lean ? 18 : 40), x = s * r.range(17, 38); return { x, y: Math.max(1.4, ground(x, S)) + r.range(.4, 1.6), S, w: r.range(8, 16), h: r.range(1.3, 3), a: r.range(.35, .75) }; }).concat(Array.from({ length: q.lean ? 8 : 16 }, (_, i) => ({ x: r.range(-6, 6), y: .7, S: S0 + 14 + i * (S1 - S0 - 30) / (q.lean ? 8 : 16), w: r.range(9, 15), h: r.range(.6, 1.1), a: r.range(.18, .34) }))), { col: [1.5, 1.75, 1.85], sun: 1.6, name: 'moon-mist' }));
    api.fx(shafts(ctx, [{ x: STAR.x + .2, y: 27, S: STAR.S, w: 1.0, h: 16, a: 5.5 }, { x: STAR.x + .2, y: 23, S: STAR.S, w: .55, h: 12, a: 7 }], { col: [2.4, 1.35, .35], lean: [0, 1, 0], fade: [4, 14, 170, 230], speed: .5, name: 'moon-star' }));
    api.fx(shafts(ctx, Array.from({ length: q.lean ? 12 : 26 }, (_, i) => { const s = i % 2 ? 1 : -1; return { x: s * r.range(15, 30), y: 19, S: S0 + 10 + i * 9.4, w: r.range(.7, 1.8), h: 19, a: r.range(.025, .06) }; }), { col: [.8, 1, 1.1], fade: [6, 20, 110, 170], speed: .6, name: 'moon-beams' }));
    // hammers of the rabbits: they fall in turn, twice a second at most, with a rest at the top
    const mat = ctx.mats.surface, group = new THREE.Group(), arms = []; for (const s of [-1, 1]) { const g = new GeoBuilder(); g.set(SURF.WOOD_BEAM, '#9a7a54').cyl([0, 0, 0], [0, 0, 2.05], .055, .055, 10); g.set(SURF.WOOD_BEAM, '#7d5d3c').cyl([0, -.42, 2.0], [0, .42, 2.0], .20, .20, 16); g.set(SURF.BRASS, '#dfb768'); for (const y of [-.34, .28]) g.cyl([0, y, 2.0], [0, y + .06, 2.0], .215, .215, 16, { caps: false }); g.set(SURF.LACQUER, s > 0 ? '#e9dccb' : '#f4efe6'); for (const e of [-1, 1]) { g.cyl([e * .50, .02, -.10], [e * .06, 0, .62 + e * .12], .13, .11, 10); g.sphere(e * .06, 0, .62 + e * .12, .15, 10, 7); }
      const m = finishMesh(new THREE.Mesh(g.geometry(), mat), { cast: true, name: 'moon-hammer' }), o = new THREE.Group(); m.matrixAutoUpdate = true; o.position.set(RABBIT.x, 3.12 + 1.52, -(RABBIT.S - S0) + s * 1.83); o.rotation.order = 'YXZ'; o.rotation.y = s > 0 ? Math.PI : 0; m.frustumCulled = false; o.add(m); group.add(o); arms.push([m, s]); }
    api.add({ s0: S0, s1: S1, object: group, name: 'moon-hammers', update: (dt, t) => { for (const [m, s] of arms) { let k = (t * .62 + (s > 0 ? .5 : 0)) % 1; const up = k < .42 ? k / .42 : k < .60 ? 1 : k < .72 ? 1 - ((k - .60) / .12) ** 2 : 0; m.rotation.x = .42 - 1.5 * (up * up * (3 - 2 * up)); } } });
  },
};
