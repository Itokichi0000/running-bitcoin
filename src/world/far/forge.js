// 火の山の鋳場: the page side (see ../far.js). Smiths at work, hammers that fall on the beat, gears, a ladle that travels over the canal, sparks, smoke lit from below
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../../gfx/geo.js';
import { makeRng } from '../../util.js';
import { SURF, bar } from '../wa_core.js';
import { stone } from './stone.js';
import { molten } from './molten.js';
import { S0, S1, FALLS, LADLES, HAMMERS, GEARS, WAYS, wayY, POUR, gear, ladle } from './forge_shapes.js';
import { motes, mist, halos, daylightGate } from './air.js';

// what the lakes and the falls throw on the columns: a fall is a glowing pole, the lake a glowing floor
const LIT = /* glsl */`{ vec3 warm = vec3(1.,.36,.095); float fl = .9+.1*sin(uTime*3.1+P.z*.3)*sin(uTime*1.7+P.x*.21), Sm = mod(-P.z,uLoop); vec3 L = warm*(.50*exp(-max(P.y+.8,0.)/4.6)*(.55+.45*saturate(.5-.5*s.N.y)))*fl;
  for (int i=0;i<${FALLS.length};i++) { vec4 F = uFall[i]; vec3 d = vec3(F.x-sign(F.x)*2.2-P.x, clamp(P.y+2.,0.,F.z)-P.y, Sm-F.y); d.z = Sm-F.y; float r2 = dot(d,d)+2.; if (r2 < 1500.) L += warm*vec3(1.,1.15,1.3)*(F.w*2.1*saturate(dot(s.N,d)/sqrt(r2)*.85+.15)/sqrt(r2)*(1.-smoothstep(500.,1500.,r2)))*fl; } float q = mod(Sm-${WAYS[0].toFixed(1)}+24.665,49.33)-24.665; if (P.y > 12. && Sm > ${(WAYS[0] - 24).toFixed(1)} && Sm < ${(WAYS[3] + 24).toFixed(1)}) { vec3 d = vec3(-P.x,clamp(P.y-2.,18.,50.)-P.y,q); float r2 = dot(d,d)+3.; L += warm*vec3(1.,1.15,1.3)*(9.*saturate(dot(s.N,d)/sqrt(r2)*.8+.2)/sqrt(r2)*(1.-smoothstep(260.,900.,r2)))*fl; } s.emissive += rk*L*s.ao; }`;      // the last one: the streams out of the roof
export default {
  start(ctx, group) {
    const L = ctx.life, z = S => -(S - S0), D = ctx.quality.density ?? 1; if (!L) return;
    for (const s of [-1, 1]) L.people(group, { x0: s * 14.2, x1: s * 16.2, y: 1.5, z0: -6, z1: -(S1 - S0) + 10, count: Math.round(20 * D), walk: .4, dress: 'worker', seed: 110 + s, wave: .4 });
    L.people(group, { list: [...HAMMERS.flatMap(([s, S]) => [[s * 20.4, 1.5, z(S - 1.6), s * 1.2, { pose: 'pull' }], [s * 20.4, 1.5, z(S + 1.8), s * 1.9, { pose: 'work' }]]), ...LADLES.flatMap(([s, S]) => [[s * 19.6, 1.5, z(S - 3.2), s * .7, { pose: 'point' }], [s * 19.6, 1.5, z(S + 3.3), s * 2.2, { pose: 'hold' }]])], dress: 'worker', seed: 9, wave: .2 });
    ctx.canal?.paint?.(Array.from({ length: 26 }, (_, i) => [i % 2 ? 12.6 : -12.6, S0 + i * 10, 2.2, .12, 0, .3]));
  },
  materials: ctx => ({ fire: molten(ctx, 'forge-fire'), basalt: stone(ctx, 'forge-basalt', 'BASALT', { a: [.050, .052, .060], b: [.112, .112, .122], bump: .55, facet: 0, streak: 0, crack: .78, uniforms: { uFall: { value: FALLS.map(([x, S, h, w]) => new THREE.Vector4(x, S, h, w)) } }, pars: `uniform vec4 uFall[${FALLS.length}];`, more: LIT }) }),
  raise(ctx, api) {
    // the noon sky at the end of the hall
    const noon = () => daylightGate(ctx, { S: 3571, y: 0, rx: 19, ry: 17, near: [14, 80], far: [250, 330], low: [.72, .86, 1.0], high: [.16, .36, .78], sun: [.62, .58, .46], cloud: [1.05, 1.08, 1.15], halo: [.30, .42, .62], name: 'forge-noon' }); api.fx(noon()); api.mirror(noon());
    const q = ctx.quality, r = makeRng(6), mat = ctx.mats.surface, group = new THREE.Group(), geo = fn => { const g = new GeoBuilder(); fn(g); return g.geometry(); }, put = (g, name, cast = true) => { const m = finishMesh(new THREE.Mesh(g, mat), { cast, name }); m.matrixAutoUpdate = true; m.frustumCulled = false; group.add(m); return m; };
    const head = geo(g => { g.set(SURF.IRON, '#7b6e63').box(-.95, 0, -.85, .95, 1.7, .85); g.set(SURF.BRASS, '#dfb768').box(-1.02, .35, -.92, 1.02, .6, .92).box(-1.02, 1.2, -.92, 1.02, 1.45, .92); g.set(SURF.WOOD_BEAM, '#8a6a4c').box(-.35, 1.7, -.35, .35, 8.2, .35); g.set(SURF.IRON, '#5c5149').box(-.42, 5.2, -.42, .42, 5.5, .42); });
    const hammers = HAMMERS.map(([s, S], i) => { const m = put(head, 'forge-hammer'); m.position.set(s * 22.4, 3.5, z0(S)); return [m, i * .37 % 1]; }), wheels = GEARS.map(([x, y, S, R], i) => { const m = put(geo(g => gear(g, R, 1.1, Math.round(R * 4.4), i % 2 ? { tint: '#8f9c8a', rim: '#6c7a6a', id: SURF.BRONZE } : {})), 'forge-gear'); m.position.set(x, y, z0(S)); m.rotation.order = 'YXZ'; m.rotation.y = -Math.sign(x) * (Math.PI / 2 - .55); return [m, (i % 2 ? -1 : 1) * 1.1 / R]; });
    const crane = put(geo(g => { ladle(g, q.lean); g.set(SURF.IRON, '#574d45'); bar(g, [0, 4.4, 0], [0, 6.2, 0], .3, .3); g.box(-1.6, 6.2, -2.4, 1.6, 7.0, 2.4); }), 'forge-crane'); crane.position.set(0, 13.0, z0(3414));
    function z0(S) { return -(S - S0); }
    api.add({ s0: S0, s1: S1, object: group, name: 'forge-works', update: (dt, t) => { for (const [m, p] of hammers) { const k = (t * .42 + p) % 1, h = k < .62 ? (k / .62) ** 1.6 : k < .72 ? 1 : k < .80 ? 1 - ((k - .72) / .08) ** 2 : k < .86 ? .05 * Math.sin((k - .8) / .06 * Math.PI) : 0; m.position.y = 3.55 + h * 4.2; } for (const [m, w] of wheels) m.rotation.z = t * w; crane.position.x = Math.sin(t * .11) * 13.5; crane.rotation.z = Math.sin(t * .9) * .03 - Math.cos(t * .11) * .05; crane.rotation.x = Math.sin(t * .7) * .02; } });
    const box = (x, y0, y1, S, w, k) => [x - w, x + w, y0, y1, S - w, S + w, k]; api.fx(motes(ctx, 'spark', [...FALLS.map(f => box(f[0] - Math.sign(f[0]) * 3, 0, 26, f[1], 4, 2)), ...LADLES.map(([s, S]) => box(POUR(s, S).xm, 2.4, 9, S, .8, 1.6)), ...HAMMERS.map(([s, S]) => box(s * 22.4, 3.4, 9, S, .7, .9)), ...WAYS.flatMap(S => [box(0, wayY(0) + 1, 27, S, 2.6, 1.8), box(-18.3, 2.6, 10, S, 1, 1), box(18.3, 2.6, 10, S, 1, 1)]), [-40, -18, -.5, 24, S0, S1, 5], [18, 40, -.5, 24, S0, S1, 5], [-13, 13, 1, 17, S0, S1, 1.6]], { n: 1500, size: [.014, .042], cols: ['#ff8a2a', '#ffb24a', '#ff6a1a', '#ffd890'], gain: 16, near: 1.6, far: 130, seed: 12, name: 'forge-sparks' }));
    api.fx(halos(ctx, [...LADLES.flatMap(([s, S]) => { const p = POUR(s, S); return [{ x: p.x0 - s * .3, y: (p.y0 + p.y1) / 2, S, w: 3.4, h: 6.2, a: 1.5 }, { x: p.xm, y: p.y1 + .4, S, w: 4.4, h: 2.6, a: 2.6 }]; }), ...FALLS.flatMap(([x, S, h, w]) => { const s = Math.sign(x); return [{ x: x - s * 3, y: h * .45, S, w: w * 1.25, h: h * .75, a: .42 }, { x: x - s * 4, y: 1.5, S, w: w * 1.7, h: 7, a: .9 }]; }), ...WAYS.flatMap(S => [{ x: 0, y: 30, S, w: 3.6, h: 17, a: .40 }, { x: 0, y: wayY(0) + 1.8, S, w: 5.2, h: 3.4, a: .62 }, ...[-1, 1].flatMap(s => [{ x: s * 18.2, y: 8.4, S, w: 3.6, h: 8, a: .8 }, { x: s * 18.3, y: 2.8, S, w: 4.2, h: 2.6, a: 1.7 }])])], { col: [1, .32, .05], name: 'forge-halos' }));
    api.fx(motes(ctx, 'fall', [[-34, 34, 0, 24, S0, S1]], { n: 260, size: [.02, .05], cols: ['#1a1512', '#2a2220', '#3a2a22'], gain: .5, near: 1.5, far: 60, seed: 13, name: 'forge-ash' }));
    api.fx(mist(ctx, Array.from({ length: q.lean ? 16 : 34 }, (_, i) => { const s = i % 2 ? 1 : -1, up = i % 3 === 0; return { x: up ? r.range(-22, 22) : s * r.range(22, 40), y: up ? r.range(21, 27) : r.range(1, 5), S: S0 + 8 + i * 7.4, w: r.range(9, 17), h: up ? r.range(3, 5) : r.range(1.6, 3.4), a: up ? r.range(.35, .6) : r.range(.18, .4) }; }), { col: [.95, .40, .20], sun: .25, near: 10, far: 170, speed: 1.6, name: 'forge-smoke' }));
  },
};
