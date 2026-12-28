// 龍宮の回廊: the page side (see ../far.js). People on the walk, a whale over the glass, turtles beside it, shoals, shafts of light, strings of bubbles
import * as THREE from 'three';
import { GeoBuilder } from '../../gfx/geo.js';
import { LOOP } from '../../config.js';
import { mod, makeRng } from '../../util.js';
import { stone } from './stone.js';
import { coral, weed, fish, beast, CAUSTIC } from './reef.js';
import { S0, S1, vault, ground, whale, turtle, FISH } from './abyss_shapes.js';
import { shafts, motes, shell } from './air.js';
import { course } from '../../course.js';

const WHALE = `float k = smoothstep(-4.,11.5,p.z); p.y += sin(uTime*.95-p.z*.15)*1.7*k*k; p.y += sin(uTime*.95+.9)*max(abs(p.x)-2.3,0.)*.20*(1.-k);`, TURTLE = `float r = max(abs(p.x)-.62,0.); p.y += sin(uTime*1.7+uVel.x*0.)*r*.75*step(p.z,.6)+sin(uTime*1.7-1.1)*r*r*.3*step(p.z,.6); p.x -= sign(p.x)*r*.12*(1.+sin(uTime*1.7));`;
const body = (fn, d) => { const g = new GeoBuilder(); fn(g, d); return g.geometry(); };
export default {
  start(ctx, group) {
    const L = ctx.life, z = S => -(S - S0); if (L) { for (const d of [-1, 1]) L.people(group, { x0: d * 14.2, x1: d * 16.2, y: 1.4, z0: -6, z1: -(S1 - S0) + 8, count: Math.round(34 * (ctx.quality.density ?? 1)), walk: .45, dress: d < 0 ? 'odori' : 'yukata', seed: 70 + d, wave: .5 });
      L.ducks?.(group, { x: -11, z: z(2350), r: 1.4, count: 3 }); }
    ctx.canal?.paint?.(Array.from({ length: 50 }, (_, i) => [i % 2 ? 13 : -13, S0 + i * 5, 1.6, .12, 0, .2]));
  },
  materials: ctx => ({ floor: stone(ctx, 'abyss-rock', 'REEF', { a: [.050, .050, .055], b: [.105, .095, .095], streak: 0, pars: CAUSTIC, more: 'float cs = caus(P,fp)*saturate(.2+.8*N0.y); s.emissive += min(rk,vec3(.6))*uSunColor*cs*.17;' }), coral: coral(ctx), weed: weed(ctx), fish: fish(ctx, 'abyss-fish', FISH.map(f => f[0]), FISH.map(f => f[1])), deep: stone(ctx, 'abyss-wall-rock', 'DEEP', { a: [.020, .024, .034], b: [.050, .054, .070], streak: 0, pars: CAUSTIC, more: 's.emissive += min(rk,vec3(.6))*uSunColor*caus(P,fp)*.14;' }) }),
  raise(ctx, api) {
    const q = ctx.quality, d = q.lean ? .45 : 1, sun = ctx.G.uSunColor;
    // the glass between the ribs
    { const g = new GeoBuilder(), n = q.lean ? 18 : 36, m = 25, L = S1 - S0; for (let j = 0; j < m; j++) { const a = [], b = []; for (let i = 0; i <= n; i++) { const t = i / n, p = vault(t, .02), e = vault(Math.min(1, t + .01)), f = vault(Math.max(0, t - .01)), x = e[0] - f[0], y = e[1] - f[1], l = Math.hypot(x, y); for (const [k, arr] of [[j, a], [j + 1, b]]) arr.push(g.v(p[0], p[1], -k * L / m, y / l, -x / l, 0, t * 48, k * 10)); } for (let i = 0; i < n; i++) g.tri(a[i], a[i + 1], b[i + 1]).tri(a[i], b[i + 1], b[i]); }
      const glass = shell(ctx, g.geometry(), { name: 'abyss-glass', tint: [.05, .30, .38], base: .018, pars: CAUSTIC, extra: 'vec2 e = abs(fract(vUv*vec2(.29,.2))-.5); float cs = caus(vW*vec3(1.6,1.6,1.6),.02+md*.0015); c += uSunColor*cs*.010; float drops = smoothstep(.80,.95,vnoise(vUv*vec2(3.1,2.7)))*smoothstep(60.,8.,md); c += uSunColor*drops*.012;' }), o = new THREE.Group(); glass.matrixAutoUpdate = true; o.add(glass); const c = { s0: S0 }; api.fx(glass); glass.userData.at = c; api.glass = glass; }
    api.fx(shafts(ctx, Array.from({ length: q.lean ? 16 : 30 }, (_, i) => { const r = makeRng(i + 3), s = i % 2 ? 1 : -1; return { x: s * r.range(16, 52), y: 34, S: S0 + 8 + i * (S1 - S0) / (q.lean ? 16 : 30), w: r.range(2, 5.5), h: 38, a: r.range(.05, .11) }; }), { col: [.55, .95, 1], name: 'abyss-shafts' }));
    const R = makeRng(4), V = Array.from({ length: 22 }, (_, i) => { const x = (i % 2 ? 1 : -1) * R.range(19, 34), S = S0 + 6 + i * 11.2; return [x - .3, x + .3, ground(x, S), 26, S - .3, S + .3]; }); api.fx(motes(ctx, 'bubble', V, { n: 420, size: [.035, .16], cols: ['#bff4ff', '#e8ffff'], gain: 1.5, near: 2, far: 90, seed: 8 }));
    api.fx(motes(ctx, 'glow', [[-46, -18.5, 0, 20, S0, S1], [18.5, 46, 0, 20, S0, S1], [-17, 17, 17, 26, S0, S1]], { n: 520, size: [.02, .05], cols: ['#8ff7ff', '#a8ffd8', '#ffe9b0', '#ff9ad8'], gain: 5, near: 3, far: 100, seed: 9 }));
    // the whale crosses over the passage, the turtles keep beside it
    const W = beast(ctx, 'abyss-whale', 'WHALE', WHALE), T = beast(ctx, 'abyss-turtle', 'TURTLE', TURTLE), whales = [{ g: body(whale, d), k: 1, ride: true }], tg = body(turtle, d), turtles = [{ x: -23.5, y: 8.5, S: 2352, rx: 2.6, rs: 14, w: .16, ph: 0, k: 1.7 }, { x: 24.5, y: 6.6, S: 2408, rx: 2.6, rs: 16, w: -.15, ph: 1, k: 1.9 }, { x: -22.5, y: 11, S: 2428, rx: 2.2, rs: 15, w: -.17, ph: 2.6, k: 1.35 }, { x: 22, y: 12.5, S: 2532, rx: 2, rs: 16, w: .18, ph: 4, k: 1.6 }];
    const all = [...whales.map(o => ({ ...o, m: W, y1: 2 })), ...turtles.map(o => ({ ...o, g: tg, m: T, y1: .9 }))], group = new THREE.Group(); for (const o of all) { o.o = new THREE.Mesh(o.g, o.m); o.o.frustumCulled = false; o.o.scale.setScalar(o.k); o.o.name = o.m.name; group.add(o.o); }
    api.add({ s0: S0, s1: S1, object: group, name: 'abyss-beasts', update: (dt, t) => { const cs = course.s; for (const o of all) { if (o.ride) { const u = (cs - 2318) / 190, x = -46 + 88 * u, s = 2398 + (cs - 2318) * .80 + Math.sin(t * .4) * .8; o.o.position.set(x, 20.3 + Math.sin(u * 5 + t * .5) * .8, -(s - S0)); o.o.rotation.set(Math.cos(u * 5 + t * .5) * .05, -.62 - .12 * Math.sin(u * 4), -.10 + .10 * Math.sin(t * .47), 'YXZ'); continue; } const a = t * o.w * 6.2832 * .5 + o.ph, sg = Math.sign(o.w), dx = -Math.sin(a) * o.rx * sg, ds = Math.cos(a) * o.rs * sg; o.o.position.set(o.x + Math.cos(a) * o.rx, o.y + Math.sin(a * 2.3) * o.y1, -(o.S - S0 + Math.sin(a) * o.rs)); o.o.rotation.set(0, Math.atan2(-dx, ds), Math.sin(a) * .16 * sg, 'YXZ'); } } });
    void sun; return () => { const g = api.glass; g.position.z = ctx.camera.position.z - course.ahead(course.first(S0), LOOP); g.updateMatrix(); g.updateMatrixWorld(true); };
  },
};
