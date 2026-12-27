// 初日の大海原 (S 2040 .. 2310): shapes. The channel is held open by floating booms with lanterns; left and right the open sea, rocks with pines, a lighthouse of old timber, a treasure ship, breakers. At the end stands
// the greatest of all waves, and in it the gate to the palace under the sea.
import * as WA from '../wa.js';
import { signUV } from '../signs.js';
import { SURF, HP, makeRng, bar, TINT } from '../wa_core.js';
import { skin, mat, crag, cragTop, lerp, clamp, smooth, fbm, n3, TAU } from './forms.js';
import { wave } from './wave.js';

export const S0 = 2040, S1 = 2310;
// x, S, radius, height, pines [[dx, dz, dy, scale]..]
export const ROCKS = [
  { x: 35, S: 2070, r: 8.5, h: 11, pines: [[-3.2, 1, 1.05], [1.8, -2.5, .9], [3.5, 3, .72]], seed: 2 }, { x: 22.5, S: 2079, r: 2.8, h: 2.6, seed: 3 }, { x: 25, S: 2059, r: 2.0, h: 1.5, seed: 4 },
  { x: -37, S: 2146, r: 13, h: 7.0, pines: [[8, -4, .8], [-6, 6, .75]], seed: 5, flat: 1 }, { x: -22, S: 2131, r: 3.4, h: 4.2, seed: 6 }, { x: -20.5, S: 2160, r: 2.4, h: 2.4, seed: 7 }, { x: -26, S: 2168, r: 3.6, h: 6.5, seed: 8 },
  { x: -31, S: 2242, r: 6.0, h: 19, pines: [[0, 0, .82]], seed: 9 }, { x: -22.5, S: 2250, r: 3.0, h: 7.5, seed: 10 }, { x: -42, S: 2254, r: 7.5, h: 12, pines: [[1, 1, .9]], seed: 11 },
  { x: 24, S: 2208, r: 2.6, h: 3.4, seed: 12 }, { x: 46, S: 2236, r: 6, h: 15, pines: [[0, 1, .8]], seed: 13 },
];
const ARCH = { x: 37, S: 2221, r: 9.2, w: 3.6 }, LIGHT = { x: -36, S: 2146, y: 8.3 }, SHIP = { x: 32, S: 2124 };
// the breakers: middle x, S, length, height, turned (rad) from straight at the canal
const WAVES = [{ x: -44, S: 2082, len: 62, H: 10.5, t: .25, seed: 1 }, { x: 47, S: 2174, len: 74, H: 14.5, t: -.18, seed: 2 }, { x: -48, S: 2200, len: 66, H: 15.5, t: .15, seed: 3 }, { x: 45, S: 2266, len: 56, H: 13, t: -.2, seed: 4 }];
const bell = (u, k = 2.2) => Math.pow(Math.sin(Math.PI * clamp(u)), 1 / k);

const PROF = o => o.flat ? h => [1.05 - .22 * h, 0, 0] : h => [1.16 - .70 * h + .10 * Math.sin(h * 9 + o.seed), 0, 0], TOP = o => (o.flat ? .10 : .62);
export const crown = (o, q) => cragTop({ y1: o.h, r: o.r, prof: PROF(o), top: TOP(o) }, q);

// --- the open sea ---------------------------------------------------------------------------------------------------------
const foamAt = (x, S) => { let f = 0; for (const o of ROCKS) f = Math.max(f, 1 - smooth(.85, 1.75, Math.hypot(x - o.x, S - o.S) / o.r)); f = Math.max(f, 1 - smooth(.7, 1.6, Math.min(Math.hypot(x - ARCH.x + 8, S - ARCH.S), Math.hypot(x - ARCH.x - 9, S - ARCH.S)) / 4)); const e = Math.hypot((x - SHIP.x) / 5, (S - SHIP.S) / 15); f = Math.max(f, .8 * (1 - smooth(.8, 1.5, e))); return Math.max(f, .75 * smooth(2262, 2296, S), .42 * (1 - smooth(13.6, 18, Math.abs(x)))); };
function near(g, d, a, b) { for (const s of [-1, 1]) { const X = [], n = Math.round(46 * Math.sqrt(d)); for (let i = 0; i <= n; i++) X.push(13.7 + 150 * Math.pow(i / n, 1.75)); if (s < 0) X.reverse(); const m = Math.round((b - a) / 1.9 * Math.sqrt(d));
  g.set(0, '#fff'); skin(g, n, m, (u, v) => { const x = X[Math.round(u * n)] * s, S = lerp(a, b, v); return [x, -.03, -(S - a)]; }, { at: (g, u, v, p) => { const S = a - p[2]; mat(g, foamAt(p[0], S), .05 + .95 * smooth(16, 46, Math.abs(p[0])), 0); }, uv: (u, v, p) => [p[0], a - p[2]] }); } }
function distant(g, d) { for (const s of [-1, 1]) { const n = Math.round(30 * Math.sqrt(d)), m = Math.round(74 * Math.sqrt(d)), X = [], Z = []; for (let i = 0; i <= n; i++) X.push(158 + 2700 * Math.pow(i / n, 2.6)); if (s < 0) X.reverse(); for (let j = 0; j <= m; j++) Z.push(-60 + 3400 * Math.pow(j / m, 2.1)); g.set(0, '#fff'); skin(g, n, m, (u, v) => [X[Math.round(u * n)] * s, -.03, -Z[Math.round(v * m)]], { at: (g, u, v, p) => { mat(g, 0, 1 - .7 * smooth(300, 900, Math.hypot(p[0], p[2])), 0); }, uv: (u, v, p) => [p[0], S0 - p[2]] }); } }

// --- breakers ----------------------------------------------------------------------------------------------------------------
function breakers(g, d, list, s0) { for (const w of list) { const l = w.x < 0 ? 1 : -1, a = w.t, bx = l * Math.cos(a), bz = Math.sin(Math.abs(a)), ex = bz, ez = -bx, z = -(w.S - s0); wave(g, { len: w.len, seed: w.seed, H: u => w.H * (.22 + .78 * bell(u, 1.5)), curl: u => smooth(.10, .34, u) * (1 - smooth(.72, .94, u)), at: (A, c, y) => [w.x + ex * A + bx * c, y - .4, z + ez * A + bz * c], claw: 1 }, d); } }
// the last one, right across the canal, with the gate in it
const PORT = 14.9;
function gate(g, d) {
  const L = 250, H = u => { const x = Math.abs(u - .5) * L; return 14 + 22 * (1 - smooth(20, 118, x)) + 2.5 * Math.sin(u * 23) * smooth(16, 40, x); }, inHole = (p, m = 0) => Math.abs(p[0]) < PORT + m && p[1] < 2.2 + Math.sqrt(Math.max(0, 1 - (p[0] / (PORT + m)) ** 2)) * (PORT - 1.2 + m);
  const at = (a, c, y) => { const x = Math.abs(a), k = 1 - smooth(18, 52, x), z0 = c > 1.0 && y < 24 ? lerp(c, Math.min(c, 1 + (c - 1) * .04), k * (1 - smooth(18, 24, y))) : c; return [a, y - .3, z0 - Math.pow(x / 125, 2) * -26]; };      // the ends bend forward: the wave takes the channel in its arms
  wave({ set: (...a) => { g.set(...a); return g; }, v: (...a) => { const m = Math.hypot(Math.max(0, Math.abs(a[0]) - PORT), Math.max(0, a[1] - 15)); if (a[2] > -8 && m < 5) g._em = Math.max(g._em, 255 * (1 - m / 5) * (.55 + .45 * n3(a[0] * .8, a[1] * .8, 1)) | 0); return g.v(...a); }, tri: (...a) => g.tri(...a), get _em() { return g._em; }, set _em(v) { g._em = v; }, get _ro() { return g._ro; }, set _ro(v) { g._ro = v; }, get _seed() { return g._seed; }, set _seed(v) { g._seed = v; } }, { len: L, seed: 7, nu: Math.round(150 * Math.sqrt(d)), nv: Math.round(76 * Math.sqrt(d)), H, curl: u => .55 + .45 * (1 - smooth(.18, .5, Math.abs(u - .5))), at, hole: p => inHole(p, 1.7), claw: .75, back: .3 }, d);
}

// --- rock ---------------------------------------------------------------------------------------------------------------------
function rocks(g, d, a, b) {
  for (const o of ROCKS) if (o.S >= a && o.S < b) { const z = -(o.S - a), r = makeRng(o.seed * 7 + 1), lean = o.flat ? [0, 0] : [r.range(-.12, .12), r.range(-.1, .1)]; crag(g, { x: o.x, z, y0: -3, y1: o.h, r: o.r, squash: r.range(.75, 1), seed: o.seed, turn: r() * 6, lean, top: TOP(o), rough: .40, freq: 1.5 / o.r, prof: PROF(o), grow: o.h > 5 ? 1 : 0, wet: 2.6 }, d);
    if (o.h > 5) for (let i = 0; i < 4; i++) { const q = r() * TAU, R = o.r * r.range(1.0, 1.35); crag(g, { x: o.x + Math.cos(q) * R, z: z + Math.sin(q) * R, y0: -2.5, y1: r.range(.4, o.h * .35), r: o.r * r.range(.16, .32), seed: o.seed * 5 + i, turn: q, freq: .5, rough: .36, grow: 0, wet: 2.2 }, d * .6); } }
  if (ARCH.S >= a && ARCH.S < b) { const z = -(ARCH.S - a), n = Math.round(30 * Math.sqrt(d)), m = Math.round(26 * Math.sqrt(d)); g.set(0, '#fff');      // a bridge of rock that the sea has left standing
    skin(g, n, m, (u, v) => { const t = lerp(-.16, 1.12, v) * Math.PI, c = Math.cos(t), s = Math.sin(t), cx = ARCH.x - c * ARCH.r * (1 + .12 * s), cy = s * ARCH.r * 1.18 - .5, q = u * TAU, w = ARCH.w * (1.25 - .55 * Math.max(0, s) + .35 * Math.max(0, .3 - s)), f = 1 + (n3(Math.cos(q) * 1.6 + 4, v * 9, Math.sin(q) * 1.6) - .5) * .9 + (fbm(Math.cos(q) * 4, v * 22, Math.sin(q) * 4, 3) - .5) * .5, rx = Math.cos(q) * w * f, rz = Math.sin(q) * w * f * 1.15; return [cx - c * rx, cy + s * rx, z + rz]; },
      { ring: true, flip: true, at: (g, u, v, p, k) => { mat(g, clamp((k[1] - .4) * 1.8), clamp(1 - (p[1] - .2) / 2.6), 0); return .5 + .5 * clamp(.5 + k[1] * .6); }, uv: (u, v, p) => [p[0], p[1]] }); }
}

// --- things made by hand ----------------------------------------------------------------------------------------------------------
// One side of the channel: rafts of three logs, bound every three metres, a pole with a lantern every nine, glass floats in their nets
function boom(k, side, len, seed) {
  const g = k.g, d = side === 'L' ? -1 : 1, r = makeRng(seed), lod = k.lod;
  for (let q = 0; q < len - .5; q += 9) { const L = Math.min(9, len - q) - .35, z = -q - .15; for (const [x, y, w] of [[13.65, .10, .30], [14.22, .16, .33], [14.80, .06, .28]]) { g.set(SURF.BARK, ['#9a8468', '#8a745a', '#a38d70'][r() * 3 | 0], { ao: .9 }); g.cyl([d * x, y + r.range(-.03, .03), z], [d * x, y + r.range(-.03, .03), z - L], w, w * r.range(.86, 1), lod ? 5 : 9, { caps: true }); }
    if (!lod) for (let s = 1.1; s < L; s += 3.3) { g.set(SURF.ROPE, '#cdb78c'); for (const e of [0, .13]) g.box(d * 14.22 - .95, .38, z - s - e - .05, d * 14.22 + .95, .48, z - s - e + .05); g.set(SURF.WOOD_BEAM, '#7d6a58').box(d * 14.22 - .98, .44, z - s - .32, d * 14.22 + .98, .58, z - s - .18); }
    // the pole: bamboo, a short arm over the water, a long lantern, straw round the foot, a green sprig on top (it is New Year)
    const pz = z - 2.2, X = d * 14.2; g.set(SURF.BAMBOO, '#c4ac68').cyl([X, 0, pz], [X, 4.5, pz], .055, .042, lod ? 4 : 7, { caps: false }); g.set(SURF.STRAW, '#dcc07c').cyl([X, .3, pz], [X, .95, pz], .16, .12, lod ? 5 : 9); g.set(SURF.WOOD_BEAM, '#6d5847'); bar(g, [X + d * .15, 4.05, pz], [X - d * .75, 4.05, pz], .05, .06); WA.lantern(k, X - d * .62, 4.0, pz, { kind: 'long', r: .24, h: .62, col: '#ffce86', em: 5, ink: lod ? undefined : 'wa-mark-wave' });
    if (!lod) for (let i = 0; i < 7; i++) { const a = r() * TAU, l = r.range(.35, .7); g.set(SURF.LEAF, '#4c7a34'); g.quad([X, 4.3 + i * .05, pz], [X + Math.cos(a) * l * .4 + .05, 4.45 + i * .05, pz + Math.sin(a) * l * .4], [X + Math.cos(a) * l, 4.55 + i * .04, pz + Math.sin(a) * l], [X + Math.cos(a) * l * .4, 4.62 + i * .05, pz + Math.sin(a) * l * .4 + .05]); }
    if (r() < .8) { const n = r.int(2, 4); for (let i = 0; i < n; i++) { const z1 = pz - 2.2 - i * .85, R = r.range(.27, .40), x = d * (13.95 + .5 * r()), c = r.pick(['#3f9a8c', '#2f7f9a', '#59a86a', '#c98a3c']); g.set(SURF.GLASS, c, { emit: .05, rough: -.2 }).sphere(x, .42 + R, z1, R, lod ? 6 : 14, lod ? 4 : 10); if (!lod) { g.set(SURF.ROPE, '#c8b48a'); for (let j = 0; j < 3; j++) { const a = j / 3 * Math.PI, P = t => [x + Math.cos(t) * Math.cos(a) * R * 1.03, .42 + R + Math.sin(t) * R * 1.03, z1 + Math.cos(t) * Math.sin(a) * R * 1.03]; for (let m = 0; m < 12; m++) bar(g, P(m / 12 * TAU), P((m + 1) / 12 * TAU), .025, .025, { ends: 0 }); } } } }
  }
}
// The lighthouse of old Japan: a stone foot, a tapering tower of weathered boards, a gallery, a lantern room of paper and glass under a small copper roof
function lighthouse(k, x, y, z) {
  const g = k.g, lod = k.lod; k.push().translate(x, y, z);
  k.push().translate(-3.4, -1.6, 3.4); WA.castleBase ? WA.castleBase(k, { W: 6.8, D: 6.8, H: 3.0, seed: 4 }) : 0; k.pop(); const y1 = 1.4, Hh = 10.4, w0 = 2.55, w1 = 1.75;
  for (let f = 0; f < 4; f++) { const c = Math.cos(f * HP), s = Math.sin(f * HP), R = (a, b, q) => [a * c + b * s, q, -a * s + b * c], n = lod ? 1 : 9; for (let j = 0; j < n; j++) { const a0 = j / n, a1 = (j + 1) / n, h0 = y1 + Hh * a0, h1 = y1 + Hh * a1, q0 = lerp(w0, w1, a0) + (lod ? 0 : .07), q1 = lerp(w0, w1, a1); g.set(SURF.WOOD_DECK, ['#b5a28d', '#c4b19b', '#a5937f'][(j * 7 + f) % 3]); g.quad(R(-q0, q0, h0), R(q0, q0, h0), R(q1, q1, h1), R(-q1, q1, h1)); } if (!lod) { g.set(SURF.WOOD_BEAM, '#5b4b40'); bar(g, R(-w0, w0, y1), R(-w1, w1, y1 + Hh), .26, .26); if (f % 2 === 0) { g.set(SURF.SHOJI, '#ffd9a0', { emit: 2.2 }); const q = lerp(w0, w1, .56) + .09; g.quad(R(-.55, q + .02, y1 + 5.2), R(.55, q + .02, y1 + 5.2), R(.55, q - .08, y1 + 6.6), R(-.55, q - .08, y1 + 6.6)); } } }
  const yg = y1 + Hh; g.set(SURF.WOOD_BEAM, '#6a5749').box(-2.7, yg, -2.7, 2.7, yg + .22, 2.7); for (const s of [0, 1, 2, 3]) { k.push().rotateY(s * HP).translate(0, 0, 2.6); WA.railing(k, -2.6, 2.6, yg + .22, 0, { h: .95 }); k.pop(); }
  g.set(SURF.LIGHT, '#ffc878', { emit: 9 }).box(-.95, yg + .5, -.95, .95, yg + 2.3, .95); g.set(SURF.WOOD_BEAM, '#4b3c33'); for (const a of [-1.15, 0, 1.15]) for (const s of [-1, 1]) { bar(g, [a, yg + .2, s * 1.15], [a, yg + 2.5, s * 1.15], .10, .10); bar(g, [s * 1.15, yg + .2, a], [s * 1.15, yg + 2.5, a], .10, .10); } for (const q of [.5, 1.4]) for (const s of [-1, 1]) { bar(g, [-1.15, yg + q, s * 1.15], [1.15, yg + q, s * 1.15], .06, .06); bar(g, [s * 1.15, yg + q, -1.15], [s * 1.15, yg + q, 1.15], .06, .06); }
  k.push().translate(-1.3, 0, 1.3); WA.roof(k, { form: 'hogyo', W: 2.6, D: 2.6, y: yg + 2.5, eave: 1.0, pitch: .62, cover: 'bronze', finial: true, seed: 3 }); k.pop(); k.lights?.push([0, yg + 1.4, 0, 3, '#ffc878']); k.pop();
}
// 千石船 — the ship of the first dream: high stern, one great sail, rice bales and casks and an open chest of koban on deck
function ship(k, x, z) {
  const g = k.g, c = k.c, lod = k.lod, L = 27, B = 4.1, n = lod ? 10 : 26; k.push().translate(x, .2, z).rotateY(.10).rotateX(.02);
  const sheer = t => 2.1 + 2.5 * Math.pow(Math.max(0, 1 - t / .42), 2) + 3.4 * Math.pow(Math.max(0, (t - .55) / .45), 2.2), half = t => B * Math.pow(Math.sin(Math.PI * clamp(.10 + t * .86)), .55), P = (t, q) => { const y = lerp(-1.4, sheer(t), q), w = half(t) * Math.pow(clamp(.10 + q), .42) * (1 + .10 * q); return [w, y, L / 2 - L * t]; };      // t 0 stern (towards us) .. 1 bow
  g.set(SURF.WOOD_CEDAR, '#b08a62'); for (const s of [-1, 1]) skin(g, n, lod ? 4 : 10, (u, v) => { const p = P(u, v); return [p[0] * s, p[1], p[2]]; }, { flip: s < 0, at: (g, u, v) => { const c = v > .82 ? [236, 226, 204] : v > .74 ? [40, 38, 44] : v < .30 ? [66, 56, 50] : [176, 138, 98]; g._rgb = c; return .7 + .3 * v; }, uv: (u, v) => [u * L, v * 3.4] });
  { const w = half(0) * 1.1, y = sheer(0); g.set(SURF.WOOD_CEDAR, '#9a744f'); g.quad([-w, -1, L / 2 - .02], [w, -1, L / 2 - .02], [w, y, L / 2], [-w, y, L / 2]); g.set(SURF.VERMILION, TINT.red).box(-w * .7, 1.2, L / 2, w * .7, y - .5, L / 2 + .06); g.set(SURF.GOLD, '#ffd27a').box(-w * .4, 1.8, L / 2 + .06, w * .4, y - 1.0, L / 2 + .1); }
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = P(i / n, 1), b = P((i + 1) / n, 1); g.set(SURF.WOOD_BEAM, '#c9a878'); bar(g, [a[0] * s, a[1] + .06, a[2]], [b[0] * s, b[1] + .06, b[2]], .22, .20); if (!lod && i % 2 === 0) { g.set(SURF.WOOD_BEAM, '#8c6d50'); bar(g, [a[0] * s, a[1], a[2]], [a[0] * s, a[1] + .95, a[2]], .10, .10); bar(g, [a[0] * s, a[1] + .95, a[2]], [P(Math.min(1, (i + 2) / n), 1)[0] * s, P(Math.min(1, (i + 2) / n), 1)[1] + .95, P(Math.min(1, (i + 2) / n), 1)[2]], .08, .08); } }
  g.set(SURF.WOOD_DECK, '#c9ab82'); for (let i = 1; i < n - 1; i++) { const a = P(i / n, .86), b = P((i + 1) / n, .86); g.quad([-a[0], a[1], a[2]], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [-b[0], b[1], b[2]]); }
  // mast, yard, the sail: strips of thick cotton laced side by side, full of wind, with the coin on it
  const mz = 1.2, top = 19; g.set(SURF.WOOD_BEAM, '#a98a66').cyl([0, 1.5, mz], [0, top, mz], .36, .24, lod ? 6 : 12); g.cyl([-6.6, top - 1.2, mz - .5], [6.6, top - 1.2, mz - .5], .16, .16, 7); const strips = 9, W = 12.4;
  for (let i = 0; i < strips; i++) { const a = -W / 2 + W * i / strips + .06, b = -W / 2 + W * (i + 1) / strips - .06, dark = i === 1 || i === 7, m = lod ? 3 : 10, Q = (x, v) => { const y = lerp(3.4, top - 1.4, v), o = Math.sin(Math.PI * Math.pow(v, .8)) * 3.1 * (1 - .32 * Math.pow(Math.abs(x) / 6.2, 2)) + (1 - v) * .8; return [x * (1 - .10 * (1 - v)), y, mz - .7 - o]; };
    WA.sway(c, 0); c.set(SURF.FABRIC, dark ? '#2f3b5c' : '#f3ead6'); skin(c, 2, m, (u, v) => { const q = Q(lerp(a - .05, b + .05, u), v), s = Math.sin(u * Math.PI) * .12; return [q[0], q[1], q[2] - s]; }, { uv: (u, v) => [lerp(a, b, u), v * 14] }); }
  { const uv = signUV('far-sail'), Q = (x, y) => { const v = (y - 3.4) / (top - 4.8), o = Math.sin(Math.PI * Math.pow(clamp(v), .8)) * 3.1 * (1 - .32 * Math.pow(Math.abs(x) / 6.2, 2)) + (1 - v) * .8; return [x * (1 - .1 * (1 - v)), y, mz - .7 - o + .05]; }, R = 3.1, cy = 11.2, m = lod ? 3 : 8; g.set(SURF.SIGN, '#ffffff'); for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const u0 = i / m, u1 = (i + 1) / m, v0 = j / m, v1 = (j + 1) / m, X = u => -R + 2 * R * u, Y = v => cy - R + 2 * R * v, U = u => lerp(uv[0], uv[2], u), V = v => lerp(uv[1], uv[3], v); g.quad(Q(X(u0), Y(v0)), Q(X(u1), Y(v0)), Q(X(u1), Y(v1)), Q(X(u0), Y(v1)), { uv: [U(u0), V(v0), U(u1), V(v1)] }); } }
  g.set(SURF.ROPE, '#b79c6e'); for (const [a, b] of [[[0, top - .4, mz], [0, 6.4, -L / 2 + .4]], [[0, top - .4, mz], [0, 5.6, L / 2 - .4]], [[-6.4, top - 1.2, mz - .5], [-3.6, 3.4, 8]], [[6.4, top - 1.2, mz - .5], [3.6, 3.4, 8]]]) bar(g, a, b, .06, .06, { ends: 0 });
  if (!lod) { WA.baleStack(k, -1.6, 1.9, -5.4, { n: 4, rows: 3 }); WA.baleStack(k, 1.3, 1.9, -5.2, { n: 4, rows: 2 }); WA.barrelStack(k, -1.2, 2.0, 5.2, { n: 3, rows: 2 }); WA.chest?.(k, 1.6, 2.0, 4.6, { yaw: .3 }); g.set(SURF.GOLD, '#ffcf66'); const r = makeRng(8); for (let i = 0; i < 40; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 1.1; g.push().translate(1.6 + Math.cos(a) * q, 2.7 + (1.1 - q) * .55, 3.6 + Math.sin(a) * q).rotateX(r.range(-.5, .5)).rotateY(r() * 6); g.cyl([0, 0, 0], [0, .05, 0], .20, .20, 8); g.pop(); } }
  // the house on the stern with its red rail, lanterns fore and aft
  k.push().translate(-2.0, 3.0, 11.6); g.set(SURF.PLASTER, '#efe6d6').box(0, 0, -3.6, 4, 1.7, 0); g.set(SURF.SHOJI, '#ffdca8', { emit: 1.4 }); for (let i = 0; i < 3; i++) g.quad([.3 + i * 1.2, .35, .02], [1.3 + i * 1.2, .35, .02], [1.3 + i * 1.2, 1.45, .02], [.3 + i * 1.2, 1.45, .02]); WA.roof(k, { form: 'irimoya', W: 4, D: 3.6, y: 1.7, eave: .5, pitch: .5, cover: 'bronze', axis: 'z', seed: 5 }); k.pop();
  for (const [lx, ly, lz] of [[-2.6, 6.6, 13.2], [2.6, 6.6, 13.2], [0, 6.9, -13]]) { WA.lantern(k, lx, ly, lz, { kind: 'round', r: .42, col: '#ff8a4a', em: 5, ink: lod ? undefined : 'wa-mark-coin' }); g.set(SURF.WOOD_BEAM, '#7a5a40'); bar(g, [lx, 3.4, lz], [lx, 6.8, lz], .09, .09); }
  k.pop();
}
// the ring of bronze and lacquer that the wave stands on: the way down
function portal(k) {
  const g = k.g, lod = k.lod, n = lod ? 14 : 40, R0 = 13.75, H0 = 13.3, y0 = 1.6, P = (t, r, z) => { const c = -Math.cos(t * Math.PI), s = Math.sin(t * Math.PI); return [c * (R0 + r), y0 + s * (H0 + r), z]; };
  const band = (r0, r1, z0, z1, id, tint, o = {}) => { for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; g.set(id, tint, o); g.quad(P(a, r0, z1), P(b, r0, z1), P(b, r1, z1), P(a, r1, z1)); g.quad(P(b, r0, z1), P(a, r0, z1), P(a, r0, z0), P(b, r0, z0)); if (!o.flat) g.quad(P(a, r1, z1), P(b, r1, z1), P(b, r1, z0), P(a, r1, z0)); } for (const s of [-1, 1]) { const x0 = s * (R0 + r0), x1 = s * (R0 + r1); g.set(id, tint, o).box(Math.min(x0, x1), -2, z0, Math.max(x0, x1), y0, z1); } };
  band(0, .5, -10, 1.5, SURF.BRASS, '#e2b566'); band(.5, 1.7, -10, .9, SURF.VERMILION, TINT.red); band(1.7, 2.2, -10, 1.3, SURF.BRASS, '#c99a4c'); band(2.2, 3.6, -10, .3, SURF.BRONZE, '#7fae9a');
  if (!lod) { for (let i = 0; i <= 44; i++) { const p = P(i / 44, 1.1, .9); g.set(SURF.GOLD, '#ffd27a').sphere(p[0], p[1], p[2], .17, 8, 6); } for (let i = 0; i <= 22; i++) { const p = P(i / 22, 2.8, .3); g.set(SURF.BRASS, '#e6c07a'); g.push().translate(p[0], p[1], p[2]).rotateX(HP); g.lathe([[.34, 0], [.34, .1], [.2, .2], [.0, .24]], 8); g.pop(); } }
  for (let i = 1; i < 12; i++) { const p = P(i / 12, -.15, 1.2); if (p[1] > 4) WA.lantern(k, p[0], p[1] - .1, 1.0, { kind: 'round', r: .36, col: i % 2 ? '#8fe6e0' : '#ffb060', em: 6 }); }
  // the plaque in the crown: 龍宮
  const uv = signUV('far-ryugu'); g.set(SURF.LACQUER, '#241414').box(-2.5, y0 + H0 + .3, 1.3, 2.5, y0 + H0 + 3.1, 1.75); g.set(SURF.GOLD, '#ffce74'); for (const [a, b, c, e] of [[-2.65, .15, 2.65, .4], [-2.65, 3.0, 2.65, 3.25], [-2.65, .15, -2.4, 3.25], [2.4, .15, 2.65, 3.25]]) g.box(a, y0 + H0 + b, 1.3, c, y0 + H0 + e, 1.95); g.set(SURF.SIGN, '#ffd58a', { emit: .7 }).quad([-2.3, y0 + H0 + .45, 1.78], [2.3, y0 + H0 + .45, 1.78], [2.3, y0 + H0 + 2.95, 1.78], [-2.3, y0 + H0 + 2.95, 1.78], { uv });
}

const N = 6, STEP = (S1 - S0) / N;
export default q => ({
  parts: [
    ...Array.from({ length: N }, (_, i) => ({ s0: S0 + i * STEP, s1: S0 + (i + 1) * STEP, name: 'sea', seed: i + 1, behind: 40, build(k, L) { const at = (S, fn) => { if (S >= S0 + i * STEP && S < S0 + (i + 1) * STEP) fn(-(S - S0 - i * STEP)); };
      boom(k, 'L', L, i * 2 + 3); boom(k, 'R', L, i * 2 + 4); at(LIGHT.S, z => lighthouse(k, LIGHT.x, LIGHT.y, z)); at(SHIP.S, z => ship(k, SHIP.x, z)); at(S1 - 6.5, z => { k.push().translate(0, 0, z); portal(k); k.pop(); }); } })),
    { s0: S0, s1: S0 + 135, name: 'sea-water', mat: 'water', raw: true, cast: false, build: (g, d) => near(g, d, S0, S0 + 135) }, { s0: S0 + 135, s1: S1, name: 'sea-water', mat: 'water', raw: true, cast: false, build: (g, d) => near(g, d, S0 + 135, S1 - 4) }, { s0: S0, s1: S1, name: 'sea-far', mat: 'water', raw: true, cast: false, build: distant },
    { s0: S0, s1: 2180, name: 'sea-wave', mat: 'water', raw: true, cast: false, lodDist: 90, build: (g, d) => breakers(g, d, WAVES.slice(0, 2), S0) }, { s0: 2160, s1: S1, name: 'sea-wave', mat: 'water', raw: true, cast: false, lodDist: 90, build: (g, d) => breakers(g, d, WAVES.slice(2), 2160) }, { s0: S1 - 4, s1: S1, name: 'sea-gate', mat: 'water', raw: true, cast: false, lodDist: 120, behind: 12, build: gate },
    ...[[2040, 2110], [2110, 2190], [2190, 2262]].map(([a, b]) => ({ s0: a, s1: b, name: 'sea-rock', mat: 'rock', cast: true, lodDist: 80, build: (g, d) => rocks(g, d, a, b) })),
  ],
  lamps: [],
});
