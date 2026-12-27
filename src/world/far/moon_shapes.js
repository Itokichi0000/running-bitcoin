// 竹の月夜 (S 2800 .. 3060): bamboo as high as houses on both banks, plume grass white in the light of a moon that fills the end of the canal, stalks that glow from the inside
import * as WA from '../wa.js';
import { SURF, makeRng, bar } from '../wa_core.js';
import { skin, mat, crag, lerp, clamp, smooth, fbm, n3, TAU, PI } from './forms.js';
import { bamboo } from './grove.js';

export const S0 = 2800, S1 = 3060, END = 3054;
export const ground = (x, S) => { const a = Math.abs(x), d = x < 0 ? 3 : 41, k = smooth(17.5, 52, a); let y = 1.5 + k * (6 + 9 * fbm(x * .03 + d, S * .024, 1, 3)) + smooth(48, 110, a) * 15 + (fbm(x * .16 + d, S * .16, 5, 3) - .5) * 1.6 * smooth(18, 24, a); for (const [px, ps, py, r] of TERR) { const q = Math.hypot((x - px) / r, (S - ps) / r); y = lerp(py, y, smooth(.75, 1.35, q)); } return y; };
const TERR = [[-31, 2888, 5.6, 11], [31, 2972, 4.6, 11], [27, 2932, 3.0, 7]];      // level ground: x, S, height, radius
export const STAR = { x: -25.5, S: 2946, r: 1.25, H: 11 };      // the stalk of the story: cut slantwise, light stands in it
export const RABBIT = { x: 27, S: 2932 };

function hills(g, d, a, b) { for (const s of [-1, 1]) { const n = Math.round(40 * Math.sqrt(d)), m = Math.round((b - a) / 1.6 * Math.sqrt(d)), X = []; for (let i = 0; i <= n; i++) X.push(17.2 + 130 * Math.pow(i / n, 1.7)); if (s < 0) X.reverse(); g.set(0, '#fff'); skin(g, n, m, (u, v) => { const x = X[Math.round(u * n)] * s, S = lerp(a, b, v); return [x, ground(x, S), -(S - a)]; }, { at: (g, u, v, p, k) => { mat(g, clamp(1.15 - 1.8 * (1 - k[1])), 0, 0); return .55 + .45 * clamp(k[1]); }, uv: (u, v, p) => [p[0], a - p[2]] }); } }
function rocks(g, d, a, b) { const r = makeRng(a + 2); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const S = a + (i + r()) * (b - a) / 7, x = s * r.range(19, 40), R = r.range(.7, 2.4), y = ground(x, S); crag(g, { x, z: a - S, y0: y - R * .8, y1: y + R * r.range(.3, .9), r: R, squash: r.range(.7, 1.2), prof: h => [1 - .5 * h * h, 0, 0], seed: r() * 90, rough: .34, freq: .5, wet: 0, tint: '#b9bcc0' }, d); } }
const open = (x, S) => TERR.every(([px, ps, , r]) => Math.hypot(x - px, S - ps) > r * .95) && Math.hypot(x - STAR.x, S - STAR.S) > 5.5;
function canes(g, d, a, b, far) {
  const r = makeRng(a * 3 + (far ? 1 : 0)), n = Math.round((b - a) * (far ? .95 : 1.05)); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const S = a + (i + r()) * (b - a) / n, x = s * (far ? 43 + 60 * Math.pow(r(), 1.4) : 19.6 + 24 * Math.pow(r(), 1.15)), clump = n3(x * .12 + 9, S * .10, 3); const H = r.range(14, 22) * (far ? 1.15 : 1), w = r(), gl = !far && r() < .075; if (clump < .30 || !open(x, S)) continue;
    bamboo(g, x, ground(x, S) - .2, a - S, { H, r: r.range(.085, .15) * (far ? 1.35 : 1), lean: [-s * r.range(far ? -.5 : .5, far ? 1.5 : clamp(Math.abs(x) - 12.5, 1, 7.5)), r.range(-2.2, 2.2)], seed: Math.round(S * 31 + x * 17) & 65535 || 7, glow: gl ? (n => [n, .9, n + (r() < .3 ? 1 : 0)])(Math.round(r.range(2, 9))) : 0, bare: far ? .3 : lerp(.36, .5, w), leaves: far ? 1 : 1.15 }, far ? d * .33 : d); } }
function star(g, d, a) { const z = a - STAR.S, y = ground(STAR.x, STAR.S); bamboo(g, STAR.x, y - .5, z, { H: STAR.H, r: STAR.r, seed: 5, glow: [2, 1, 4], leaves: 0, cut: 1.15 }, d); const r = makeRng(8); for (let i = 0; i < 9; i++) { const q = i / 9 * TAU, R = 3.2 + 1.6 * r(); bamboo(g, STAR.x + Math.cos(q) * R, y - .2, z + Math.sin(q) * R, { H: r.range(7, 14), r: .10, lean: [Math.cos(q) * 4, Math.sin(q) * 3], seed: 60 + i, bare: .3 }, d); } }

// --- what people have put here -------------------------------------------------------------------------------------------------------------------------
function lampion(k, x, y, z, i) { const g = k.g; g.set(SURF.WOOD_DECK, '#7a6046').box(x - .34, -.04, z - .34, x + .34, .10, z + .34); WA.lantern(k, x, .78, z, { kind: 'box', r: .24, h: .60, col: ['#ffb45a', '#ffcf86', '#ff9a50'][i % 3], em: 7 }); }
function banks(k, L, i, N) {
  const g = k.g, r = makeRng(i * 5 + 3), S = S0 + i * (S1 - S0) / N; for (const side of ['L', 'R']) k.at(side, side === 'L' ? -13.5 : 13.5, 0, 0, L, () => { WA.retaining(k, { W: L, H: 1.55, kind: 'boulder', batter: .03, seed: i * 2 + (side === 'L' ? 0 : 1) }); g.set(SURF.GROUND, '#8d8a80').quad([0, 1.55, 0], [L, 1.55, 0], [L, 1.52, -4.3], [0, 1.52, -4.3]);
    for (let x = 0; x < L; x += 6.5) WA.fence(k, x, Math.min(L, x + 6.5), 1.52, -4.1, { style: 'poles' }); for (let x = 4 + r() * 3; x < L; x += 13) WA.lampPost(k, x, 1.55, -.7, { kind: 'andon' }); for (let x = 9 + r() * 5; x < L; x += 24) { if (r() < .55) WA.bench(k, x, 1.55, -2.9, { umbrella: r() < .4 }); else WA.stoneLantern(k, x, 1.55, -3.2, { h: 1.9 }); } });
  for (let q = 2; q < L; q += 3.1) for (const s of [-1, 1]) if (r() < .55) lampion(k, s * r.range(12.3, 13.0), 0, -q - r() * 2, r() * 9 | 0);
  // stone lanterns climbing the hill
  for (let j = 0; j < 9; j++) { const s = r() < .5 ? -1 : 1, x = s * r.range(20.5, 38), q = r() * L; if (open(x, S + q)) { k.push().translate(x, 0, -q); WA.stoneLantern(k, 0, ground(x, S + q) - .1, 0, { h: r.range(1.5, 2.3) }); k.pop(); } }
}
// white wall with a round opening as wide as the canal
export const RING = { y: 1.9, R: 14.7 };
function roundGate(k) {
  const g = k.g, { y: cy, R } = RING, n = k.lod ? 24 : 64, W = 19.6, H = 19.5, P = (a, q, z) => [Math.cos(a) * q, cy + Math.sin(a) * q, z], a0 = -.13, a1 = PI + .13; const edge = a => { const c = Math.cos(a), s = Math.sin(a), t = Math.min(Math.abs(c) > 1e-4 ? W / Math.abs(c) : 1e9, s > 1e-4 ? (H - cy) / s : s < -1e-4 ? (cy + .5) / -s : 1e9); return [c * t, cy + s * t]; };
  const an = []; for (let i = 0; i <= n; i++) an.push(lerp(a0, a1, i / n)); const c1 = Math.atan2(H - cy, W); an.push(c1, PI - c1); an.sort((a, b) => a - b);
  for (let i = 0; i < an.length - 1; i++) { const a = an[i], b = an[i + 1], p = P(a, R, .7), q = P(b, R, .7), e = edge(a), f = edge(b); g.set(SURF.PLASTER, '#e6e4da'); for (const [u0, u1] of [[0, .12], [.12, .4], [.4, 1]]) { const M = (A, B, u) => [lerp(A[0], B[0], u), lerp(A[1], B[1], u), .7]; g.quad(M(p, e, u0), M(p, e, u1), M(q, f, u1), M(q, f, u0)); } }
  // the ring: three mouldings of dark wood and bronze, studs, the reveal behind
  const band = (r0, r1, z, id, c) => { for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / n), b = lerp(a0, a1, (i + 1) / n); g.set(id, c).quad(P(a, r0, z), P(a, r1, z), P(b, r1, z), P(b, r0, z)); g.quad(P(b, r0, -1.2), P(a, r0, -1.2), P(a, r0, z), P(b, r0, z)); g.quad(P(a, r1, .6), P(b, r1, .6), P(b, r1, z), P(a, r1, z)); } };
  band(R - .35, R + .55, 1.15, SURF.WOOD_BEAM, '#5a4232'); band(R - .55, R - .30, 1.35, SURF.BRONZE, '#7fa695'); band(R + .55, R + .80, .95, SURF.BRONZE, '#6f9484'); if (!k.lod) for (let i = 0; i <= 30; i++) { const a = lerp(a0, a1, i / 30), p = P(a, R + .1, 1.18); g.set(SURF.BRASS, '#e2bf7c').sphere(p[0], p[1], p[2], .13, 8, 5); }
  g.set(SURF.STONE_CUT, '#8f8f8a'); for (const s of [-1, 1]) g.box(Math.min(s * 14.4, s * W), -.5, .3, Math.max(s * 14.4, s * W), 2.6, 1.3);
  const roof = (x0, x1, y, seed, crest) => { k.push().translate(x0, 0, .7); WA.roof(k, { form: 'kirizuma', W: x1 - x0, D: 1.5, y, axis: 'x', eave: 1.0, verge: .5, pitch: .5, cover: 'hon', seed, crest }); k.pop(); }; roof(-W, W, H, 3, 'wave');
  // dark timber frames the tall middle, two garden walls run on from it, lower and lower, with round windows that somebody has lit
  for (const s of [-1, 1]) {
    g.set(SURF.WOOD_BEAM, '#4a382c'); g.box(Math.min(s * (W - .5), s * (W + .1)), 2.4, .35, Math.max(s * (W - .5), s * (W + .1)), H, 1.05); g.box(Math.min(s * 12.2, s * W), H - 1.15, .60, Math.max(s * 12.2, s * W), H - .7, .86); if (s > 0) g.box(-12.2, H - 1.15, .60, 12.2, H - .7, .86);
    for (const [x0, x1, h, sd] of [[W, 33, 10.2, 5], [33, 47, 7.4, 6]]) {
      const a = Math.min(s * x0, s * x1), b = Math.max(s * x0, s * x1); g.set(SURF.PLASTER, '#e2e0d6').box(a, 0, .45, b, h, .95); g.set(SURF.STONE_CUT, '#8f8f8a').box(a, -.5, .3, b, 1.7, 1.2); g.set(SURF.WOOD_BEAM, '#4a382c'); g.box(a, h - .75, .4, b, h - .45, 1.02); g.box(s * x1 - .22, 1.6, .38, s * x1 + .22, h, 1.04); roof(a, b, h, sd);
      const x = s * (x0 + x1) / 2, y = h * .56, r = h * .20, m = k.lod ? 12 : 28; g.set(SURF.LIGHT, '#ffc27a', { emit: 1.6 }).poly(Array.from({ length: m }, (_, i) => [x + Math.cos(i / m * TAU) * r, y + Math.sin(i / m * TAU) * r]), .97);
      for (let i = 0; i < m; i++) { const u = i / m * TAU, v = (i + 1) / m * TAU, q = (t, R, z) => [x + Math.cos(t) * R, y + Math.sin(t) * R, z]; g.set(SURF.BRONZE, '#6f9484').quad(q(u, r - .05, 1.16), q(u, r + .32, 1.16), q(v, r + .32, 1.16), q(v, r - .05, 1.16)); g.quad(q(v, r - .05, .95), q(u, r - .05, .95), q(u, r - .05, 1.16), q(v, r - .05, 1.16)); }
      if (!k.lod) { g.set(SURF.WOOD_BEAM, '#3a2b22'); for (let i = -3; i <= 3; i++) { const o = i * r * .27, l = Math.sqrt(Math.max(0, r * r - o * o)); g.box(x + o - .035, y - l, .98, x + o + .035, y + l, 1.06); if (i % 3 === 0) g.box(x - l, y + o - .035, .98, x + l, y + o + .035, 1.06); } }
    }
    for (const [x, y] of [[17.4, 12.6], [23.4, 7.6], [37.0, 5.4]]) { WA.lantern(k, s * x, y, 1.6, { kind: 'long', r: .62, h: 1.7, col: '#ffbe6e', em: 6, ink: k.lod ? undefined : 'wa-mark-wave' }); g.set(SURF.WOOD_BEAM, '#4a382c'); bar(g, [s * x, y + .15, .6], [s * x, y + .15, 1.7], .12, .14); }
  }
}
// two rabbits of white lacquer and brass that pound rice; their arms and hammers are on the page side (moon.js)
export function rabbit(k, f) { const g = k.g, blob = (x, y, z, rx, ry, rz, n = 14) => { k.push().translate(x, y, z).scale(rx, ry, rz); g.sphere(0, 0, 0, 1, n, Math.round(n * .7)); k.pop(); }; const w = f ? '#f4efe6' : '#e9dccb'; g.set(SURF.LACQUER, w); blob(0, 1.0, 0, .62, .95, .70, 20); blob(0, 2.15, .30, .46, .44, .50, 18); blob(0, 2.02, .70, .22, .18, .20, 12); for (const s of [-1, 1]) { g.set(SURF.LACQUER, w); blob(s * .40, .22, .35, .26, .20, .56, 12); k.push().translate(s * .20, 2.5, .10).rotateX(-.28).rotateZ(-s * .16); blob(0, .62, 0, .13, .66, .08, 12); g.set(SURF.LACQUER, '#d98a86'); blob(0, .60, .055, .075, .50, .045, 10); k.pop(); g.set(SURF.LACQUER, '#8c1f18'); blob(s * .25, 2.26, .68, .075, .085, .06, 10); g.set(SURF.BRASS, '#dfb768'); blob(s * .60, 1.52, .12, .19, .19, .19, 12); }
  g.set(SURF.BRASS, '#dfb768'); g.cyl([0, 1.72, .12], [0, 1.86, .16], .40, .36, 18); k.push().translate(0, 1.1, -.72); g.cyl([0, 0, 0], [0, 0, -.16], .06, .06, 8); for (const s of [-1, 1]) g.box(Math.min(0, s * .34), -.10, -.20, Math.max(0, s * .34), .10, -.14); k.pop(); g.set(SURF.FABRIC, f ? '#b23a2c' : '#2f5a86'); g.cyl([0, .92, .02], [0, 1.30, .04], .665, .625, 20, { caps: false }); }
function rabbits(k, S) { const g = k.g, y = 3.0, z = -(RABBIT.S - S); k.push().translate(RABBIT.x, y, z); g.set(SURF.STONE_CUT, '#a7a59c').cyl([0, -.8, 0], [0, .12, 0], 4.2, 4.0, 28); g.set(SURF.WOOD_BEAM, '#8a6a4a').lathe([[.0, .12], [.52, .12], [.42, .5], [.50, .75], [.72, 1.05], [.72, 1.12], [.60, 1.12], [.45, .86], [0, .80]], 20); g.set(SURF.PLASTER, '#fffaf0'); k.push().translate(0, .98, 0).scale(.50, .20, .50); g.sphere(0, 0, 0, 1, 14, 9); k.pop(); for (const s of [-1, 1]) { k.push().translate(0, .12, s * 1.95).rotateY(s > 0 ? PI : 0); rabbit(k, s > 0); k.pop(); } g.set(SURF.LACQUER, '#7c2318').box(2.0, .12, -.6, 2.9, .5, .6); g.set(SURF.PLASTER, '#fffaf0'); for (let i = 0; i < 10; i++) { const l = i < 6 ? 0 : i < 9 ? 1 : 2, m = [[-.25, -.35], [-.25, 0], [-.25, .35], [.2, -.35], [.2, 0], [.2, .35], [0, -.2], [0, .2], [-.1, 0], [0, 0]][i]; k.push().translate(2.45 + m[0], .66 + l * .25, m[1]).scale(.17, .14, .17); g.sphere(0, 0, 0, 1, 10, 7); k.pop(); } k.pop(); }

const N = 5, STEP = (S1 - S0) / N, M = 4, SM = (S1 - S0) / M;
export default q => ({
  parts: [
    ...Array.from({ length: N }, (_, i) => ({ s0: S0 + i * STEP, s1: S0 + (i + 1) * STEP, name: 'moon', seed: i + 1, build(k, L) { banks(k, L, i, N); } })),
    { s0: 2872, s1: 2904, name: 'moon-house', seed: 5, build(k) { houses(k, 2872, 0); } },
    { s0: 2920, s1: 2944, name: 'moon-rabbits', seed: 6, build(k) { rabbits(k, 2920); } },
    { s0: 2956, s1: 2988, name: 'moon-house', seed: 7, build(k) { houses(k, 2956, 1); } },
    { s0: END - 4, s1: S1, name: 'moon-gate', seed: 8, behind: 8, build(k) { k.push().translate(0, 0, -4); roundGate(k); k.pop(); } },
    ...Array.from({ length: M }, (_, i) => ({ s0: S0 + i * SM, s1: S0 + (i + 1) * SM, name: 'moon-hill', mat: 'ground', cast: false, build: (g, d) => { hills(g, d, S0 + i * SM, S0 + (i + 1) * SM); rocks(g, d, S0 + i * SM, S0 + (i + 1) * SM); } })),
    ...Array.from({ length: N }, (_, i) => ({ s0: S0 + i * STEP, s1: S0 + (i + 1) * STEP, name: 'moon-canes', mat: 'cane', cast: true, lodDist: 75, build: (g, d) => { canes(g, d, S0 + i * STEP, S0 + (i + 1) * STEP, false); if (STAR.S >= S0 + i * STEP && STAR.S < S0 + (i + 1) * STEP) star(g, d, S0 + i * STEP); } })),
    ...Array.from({ length: M }, (_, i) => ({ s0: S0 + i * SM, s1: S0 + (i + 1) * SM, name: 'moon-canes-far', mat: 'cane', cast: false, build: (g, d) => canes(g, d, S0 + i * SM, S0 + (i + 1) * SM, true) })),
  ],
  lamps: [[STAR.x + 2.2, 8, STAR.S, 9, 4.6, 1.1, 1.6], [STAR.x + 1.5, 12.5, STAR.S, 6, 3.2, .9, 1.2]],
});
function houses(k, S, w) { const t = TERR[w]; const side = w ? 'R' : 'L', W = w ? 9 : 11, s = Math.sign(t[0]); k.at(side, t[0] - s * 4, t[2], t[1] - W / 2 - S, W, () => WA.teaHouse(k, w ? { W: 9, D: 7, f: .9, y0: -1, form: 'hogyo', cover: 'shingle', wear: .4 } : { W: 11, D: 8, f: 1.1, y0: -1, form: 'irimoya', cover: 'thatch', wear: .3 })); const x0 = 17.6, x1 = Math.abs(t[0]) - 5.5, m = 12; for (let i = 0; i < m; i++) { const u = i / m, x = lerp(x0, x1, u), e = x + (x1 - x0) / m + .1; k.g.set(SURF.STONE_CUT, '#9a9890').box(Math.min(s * x, s * e), .8, -(t[1] - S) - 1.4, Math.max(s * x, s * e), lerp(1.55, t[2], (i + 1) / m), -(t[1] - S) + 1.4); } for (const q of [-1, 1]) WA.stoneLantern(k, t[0] - s * 6.4, t[2] - .6, -(t[1] - S) + q * 2.4, { h: 2.2 }); }
