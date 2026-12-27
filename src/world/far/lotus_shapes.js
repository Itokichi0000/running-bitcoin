// 霞の蓮池 (S 3060 .. 3310): a lake that never saw wind. Lotus from the size of an umbrella to the size of a house, mountains like ink on silk that stand on their own picture, plank walks, a house on the water
import * as WA from '../wa.js';
import { SURF, makeRng, bar } from '../wa_core.js';
import { skin, mat, crag, cragTop, rockWall, rockLip, lerp, clamp, smooth, fbm, ridge, n3, TAU, PI } from './forms.js';
import { pad, stalk, flower } from './bloom.js';

export const S0 = 3060, S1 = 3310;
// mountains: x, S, height, radius of the foot, own number
export const PEAKS = [[-58, 3092, 34, 13, 1], [66, 3108, 46, 16, 2], [-96, 3120, 72, 22, 3], [104, 3146, 84, 25, 4], [-52, 3168, 26, 10, 5], [58, 3190, 38, 13, 6], [-112, 3186, 96, 28, 7], [-74, 3222, 54, 17, 8], [82, 3232, 64, 19, 9], [130, 3226, 112, 33, 10], [-60, 3262, 40, 14, 11], [62, 3276, 44, 15, 12], [-138, 3258, 118, 36, 13], [36, 3150, 10, 5, 14], [-37, 3128, 8, 4.4, 15], [38, 3246, 13, 5.5, 16], [-38, 3240, 9, 4.5, 17]].map(([x, S, h, r, seed]) => ({ x, S, h, r, seed }));
const PROF = o => h => { const w = .16 * Math.sin(o.seed * 3 + h * 5.2), b = o.h > 20 ? 1.0 - .22 * h - .40 * smooth(.72, 1, h) + .32 * Math.pow(1 - h, 5) : 1 - .35 * h; return [b, Math.sin(o.seed * 2.1 + h * 2.6) * .22 * h, w * h * .5]; }, OPT = o => ({ y0: -2, y1: o.h, r: o.r, prof: PROF(o), top: .55 });
export const crown = (o, q = 0) => { const p = PROF(o)(1); return [o.x + p[1] * o.r, cragTop(OPT(o), q), p[2] * o.r]; };
function peaks(g, d, a, b) { for (const o of PEAKS) if (o.S >= a && o.S < b) { crag(g, { ...OPT(o), x: o.x, z: a - o.S, squash: .85, seed: o.seed, turn: o.seed, rough: .30, freq: 1.7 / o.r, ledge: .8, grow: 1.15, wet: 1.2 }, d * (o.h > 60 ? .7 : 1)); const r = makeRng(o.seed * 5); if (o.h > 12) for (let i = 0; i < 3; i++) { const q = r() * TAU, R = o.r * r.range(1.05, 1.5); crag(g, { x: o.x + Math.cos(q) * R, z: a - o.S + Math.sin(q) * R, y0: -2, y1: o.h * r.range(.10, .42), r: o.r * r.range(.22, .42), seed: o.seed * 9 + i, turn: q, rough: .32, freq: .4, prof: h => [1 - .3 * h * h, 0, 0], wet: 1.1 }, d * .6); } } }

// --- the garden on the water ----------------------------------------------------------------------------------------------------------------------------
export const GIANTS = [[-24, 3096, 11.5, 7.0, 1, .85, .8], [25, 3126, 13.5, 7.6, 2, .7, .25], [-26, 3176, 14.5, 8.4, 3, .8, .95], [27, 3208, 12.0, 7.2, 4, .85, .7], [-25, 3252, 13.0, 7.8, 5, .75, .1], [25, 3282, 11.0, 6.6, 6, .8, 1]];      // x, S, height of the stalk, length of a petal, number, open, hue
const HOUSE = { x: -46, S: 3150 }, DRY = [[-46, 3150, 17], [44, 3222, 11]], free = (x, S, m = 0) => PEAKS.every(o => Math.hypot(x - o.x, S - o.S) > o.r * 1.2 + m) && DRY.every(([X, s, r]) => Math.hypot(x - X, S - s) > r + m);
function garden(g, d, a, b) {
  const r = makeRng(a + 11), z = S => a - S; for (const s of [-1, 1]) { const n = Math.round((b - a) * 1.15);
    for (let i = 0; i < n; i++) { const S = a + (i + r()) * (b - a) / n, x = s * (16.8 + 46 * Math.pow(r(), 1.5)), far = smooth(20, 60, Math.abs(x)), w = r(), own = r(), dens = n3(x * .07, S * .06, 5); if (dens < .30 || !free(x, S, 2)) { r(); r(); r(); continue; }
      if (w < .34) pad(g, x, 0, z(S), r.range(1.0, 2.4) * (1 + far), own, { flat: true }, d); else if (w < .82) { const R = r.range(1.0, 2.1) * (1 + .9 * far), h = r.range(.7, 3.6) * (1 + far * .8), ox = (r() - .5) * .8, oz = (r() - .5) * .8, t = [r.range(-.22, .22) - s * .12, r.range(.0, .30)]; stalk(g, [x + ox, -.1, z(S) + oz], [x, h, z(S)], .045 * (1 + R * .3), own, d); pad(g, x, h, z(S), R, own, { tilt: t, cup: r.range(.14, .30) }, d); }
      else { const h = r.range(1.4, 4.4) * (1 + far * .7), L = r.range(.75, 1.35) * (1 + far * .9), o = r() < .25 ? .08 : r.range(.55, 1); stalk(g, [x, -.1, z(S)], [x, h, z(S)], .05, own, d); flower(g, x, h, z(S), L, own, { open: o, hue: r() < .3 ? .05 : r.range(.4, 1), lean: [-s * .15, .15] }, d); } } }
  // the great ones: a flower, and round it leaves one could live under
  for (const [x, S, h, L, k, open, hue] of GIANTS) if (S >= a && S < b) { const s = Math.sign(x), q = makeRng(k * 7), own = q(); stalk(g, [x + s * 3, -.2, z(S)], [x, h, z(S)], .42, own, Math.min(1, d * 2), .05); flower(g, x, h, z(S), L, own, { open, hue, lean: [-s * .22, .24] }, Math.min(1, d * 2.4)); for (let i = 0; i < 4; i++) { const an = q() * TAU, D = 7 + 5 * q(), X = x + s * Math.abs(Math.cos(an)) * D + s * 1.5, SS = S + Math.sin(an) * D, H = h * q.range(.35, .80), R = q.range(3.6, 6.2), ow = q(); stalk(g, [X + s * 1.5, -.2, z(SS)], [X, H, z(SS)], .26, ow, Math.min(1, d * 1.5)); pad(g, X, H, z(SS), R, ow, { tilt: [-s * .24, .20], cup: .24 }, Math.min(1, d * 2)); } }
}

// --- walks, house, bridge ------------------------------------------------------------------------------------------------------------------------------
// eight-plank walks: boards on low posts that jump from side to side, as in the irises of an old garden
function walks(k, L, i) { const g = k.g, r = makeRng(i * 3 + 1), lod = k.lod, D = 6.4; for (const s of [-1, 1]) for (let q = 0, j = 0; q < L - .2; q += D, j++) { const l = Math.min(D, L - q), off = (j % 2) * 1.55, x0 = 13.75 + off, z = -q; for (let m = 0; m < 3; m++) { const x = x0 + m * .52; g.set(SURF.WOOD_DECK, ['#a3937c', '#93836c', '#b0a088'][(j + m) % 3]); g.box(Math.min(s * x, s * (x + .48)), .42, z - l - .25, Math.max(s * x, s * (x + .48)), .54, z + .25); }
    g.set(SURF.WOOD_BEAM, '#7b6a58'); for (const e of [.2, l - .2]) { g.box(Math.min(s * (x0 - .2), s * (x0 + 1.75)), .28, z - e - .11, Math.max(s * (x0 - .2), s * (x0 + 1.75)), .42, z - e + .11); if (!lod) for (const x of [x0 - .05, x0 + 1.55]) g.cyl([s * x, -.6, z - e], [s * x, .30, z - e], .10, .10, 7); }
    if (j % 3 === 1) { const X = s * (x0 + 1.75); g.set(SURF.WOOD_BEAM, '#6b5a4a'); g.cyl([X, .1, z - l / 2], [X, 3.0, z - l / 2], .06, .05, lod ? 4 : 8); bar(g, [X + s * .1, 2.86, z - l / 2], [X - s * .62, 2.86, z - l / 2], .05, .07); WA.lantern(k, X - s * .5, 2.82, z - l / 2, { kind: 'round', r: .27, col: ['#ffd8a8', '#ffc0b4', '#d8f0d0'][(j / 3 | 0) % 3], em: 5, ink: lod ? undefined : 'wa-mark-wave' }); } } }
function island(k, x, S, R, s0) { const g = k.g, n = k.lod ? 14 : 30; k.push().translate(x, 0, -(S - s0)); g.set(SURF.RAMPART, '#b5b2a8'); g.cyl([0, -1, 0], [0, 1.5, 0], R + .5, R, n, { caps: false }); g.set(SURF.PAVING, '#c2beb2').cyl([0, 1.42, 0], [0, 1.52, 0], R, R, n); if (!k.lod) for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, b = (i + 1) / 28 * TAU; g.set(SURF.VERMILION, WA.TINT.red); if (Math.abs(a - (x < 0 ? 0 : PI)) < .25 || a > TAU - .25 && x < 0) continue; g.cyl([Math.cos(a) * (R - .3), 1.5, Math.sin(a) * (R - .3)], [Math.cos(a) * (R - .3), 2.55, Math.sin(a) * (R - .3)], .07, .07, 6); for (const h of [2.0, 2.45]) bar(g, [Math.cos(a) * (R - .3), h, Math.sin(a) * (R - .3)], [Math.cos(b) * (R - .3), h, Math.sin(b) * (R - .3)], .07, .08); } k.pop(); }
function halls(k, S) { island(k, HOUSE.x, HOUSE.S, 15, S); k.at('L', HOUSE.x + 7, 1.5, HOUSE.S - 9 - S, 18, () => WA.yagura(k, { W: 18, D: 13, tiers: 2, base: 1.0, seed: 6 })); const g = k.g, z = -(HOUSE.S - S); for (let i = 0; i < 15; i++) { const x0 = -31.4 + i * 1.03, y = 1.42 - Math.pow((i - 7) / 8, 2) * .8 + .1; g.set(SURF.WOOD_DECK, '#a08c70').box(x0, y - .1, z - 1.3, x0 + .97, y, z + 1.3); } g.set(SURF.VERMILION, WA.TINT.red); for (const e of [-1.3, 1.3]) for (let i = 0; i < 6; i++) { const x = -31 + i * 3; g.cyl([x, -.6, z + e], [x, 2.35, z + e], .09, .09, 8); if (i < 5) bar(g, [x, 2.2, z + e], [x + 3, 2.2, z + e], .08, .10); } for (const e of [-1, 1]) WA.stoneLantern(k, -31.8, .9, z + e * 2.6, { h: 2.2 }); }
function rest(k, S) { island(k, 44, 3222, 9, S); k.at('R', 40, 1.5, 3222 - 4.5 - S, 9, () => WA.teaHouse(k, { W: 9, D: 8, f: 1.0, y0: 0, form: 'hogyo', cover: 'thatch', wear: .2 })); }

// the fire mountain at the end: black columns, light in the clefts, a gate for the canal
const HOLE = (x, y) => Math.abs(x) < 16.2 && y < 1.5 + Math.sqrt(Math.max(0, 1 - (x / 16.2) ** 2)) * 13.8;
const CONE = (x, z) => { const q = Math.hypot(x, (z + 112) * .92) / 172; return 128 * Math.pow(Math.max(0, 1 - q), 1.42) - 9 * smooth(.13, .0, q) + (ridge(x * .035 + 3, z * .035, 1, 4) - .4) * 14 * smooth(1, .5, q) * smooth(.05, .2, q) - 2; };
function cone(g, d) { const n = Math.round(70 * Math.sqrt(d)), m = Math.round(34 * Math.sqrt(d)); g.set(0, '#fff'); skin(g, n, m, (u, v) => { const x = (u - .5) * 344, z = -7 - v * 116; return [x, Math.max(CONE(x, z), -2) - 3 * (1 - smooth(0, .06, v)), z]; }, { at: (g, u, v, p, k) => { const q = Math.hypot(p[0], (p[2] + 112) * .92) / 172; mat(g, 0, 0, .8 * smooth(.10, .03, q) + .62 * smooth(.66, .80, ridge(p[0] * .03 + 8, p[2] * .012, 3, 2)) * smooth(.55, .1, q)); return .6 + .4 * clamp(k[1]); }, uv: (u, v, p) => [p[0], p[2]] }); }
function mountain(g, d) { cone(g, d); rockWall(g, { half: 130, y0: -3, y1: 48, top: x => Math.max(7, CONE(x, -9)) + 9 * (n3(x * .055, 2, 7) - .42) * smooth(6, 26, Math.abs(x)) + 3 * (n3(x * .21, 5, 7) - .5), back: 13, inside: HOLE, z: 0, out: 16, seed: 8, wet: 1.5, wide: true, glow: (p, n) => clamp(.75 - n[2] * .5) * smooth(26, 5, Math.hypot(p[0], p[1] - 6)) + .55 * smooth(.62, .8, fbm(p[0] * .06, p[1] * .03, 4, 3)) }, d); rockLip(g, t => { const a = PI * (1.03 - 1.06 * t); return [Math.cos(a) * 15.4, 1 + Math.pow(Math.max(0, Math.sin(a)), .95) * 13.0 - (Math.sin(a) < 0 ? 1.4 : 0)]; }, { r: 2.6, z0: 3.5, z1: -6, seed: 3, wet: 1.5, len: 50, glow: p => .55 + .4 * n3(p[0] * .5, p[1] * .5, 1) }, d); }

const N = 5, STEP = (S1 - S0) / N;
export default q => ({
  parts: [
    ...Array.from({ length: N }, (_, i) => ({ s0: S0 + i * STEP, s1: S0 + (i + 1) * STEP, name: 'lotus', seed: i + 1, build(k, L) { walks(k, L, i); } })),
    { s0: 3126, s1: 3174, name: 'lotus-hall', seed: 5, build(k) { halls(k, 3126); } },
    { s0: 3206, s1: 3238, name: 'lotus-hall', seed: 6, build(k) { rest(k, 3206); } },
    { s0: 3192, s1: 3202, name: 'lotus-bridge', seed: 7, build(k) { k.push().translate(0, 0, -5); WA.archBridge(k, { crown: 14.6, end: 3.6, half: 25, B: 4.2, red: true, stairs: false, lamps: true }); k.pop(); } },
    ...Array.from({ length: N }, (_, i) => ({ s0: S0 + i * STEP, s1: S0 + (i + 1) * STEP, name: 'lotus-garden', mat: 'plant', cast: true, lodDist: 70, build: (g, d) => garden(g, d, S0 + i * STEP, S0 + (i + 1) * STEP) })),
    ...Array.from({ length: 3 }, (_, i) => ({ s0: S0 + i * 84, s1: Math.min(S1, S0 + (i + 1) * 84), name: 'lotus-peak', mat: 'karst', cast: false, build: (g, d) => peaks(g, d, S0 + i * 84, S0 + (i + 1) * 84) })),
    { s0: S1 - 5, s1: S1, name: 'lotus-volcano', mat: 'basalt', cast: false, behind: 8, build: mountain },
  ],
  lamps: [[-9, 7, S1 - 2, 5, 1.6, .3, 2], [9, 7, S1 - 2, 5, 1.6, .3, 2]],
});
void skin; void mat; void lerp;
