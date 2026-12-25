// HASHRATE CANYON (S 1500-1800): copper-roofed gatehouses at the bridge exit, then a canyon of glass, stone and steel towers, a glazed
// foot bridge above the tracks, a wide avenue on the right and a narrow service street on the left.
//   midtown_towers.js : wall skins, podiums, signs, roofs     midtown_signs.js : sign sheet     square.js continues at S 1800
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF as S } from '../gfx/surf_ids.js';
import { makeRng } from '../util.js';
import * as T from './midtown_towers.js';
import { waterTank } from './avenue_facade.js';

export const Y = T.STREET, XL = -26.5, XR = 47;                                   // street, left / right building lines
export const LANES = [1.4, 4.75, 8.1, 11.45, 14.8, 18.15, 21.5, 25];              // avenue lanes (metres from x = 14), same section as HODL AVENUE

// chunk helper shared with square.js: g casts shadows, gb does not, gr road, gc cloth (double sided)
export function chunker(ctx, name) {
  const { mats, world, kit } = ctx; const stats = { tris: 0, calls: 0 };
  const chunk = (s0, s1, fn, o = {}) => {
    const C = { s0, s1, L: s1 - s0, g: new GeoBuilder(), gb: new GeoBuilder(), gr: new GeoBuilder(), gc: new GeoBuilder(), o: new THREE.Group(), r: makeRng(s0 * 7 + 3), z: q => -(q - s0) }; fn(C);
    for (const [b, m, cast, n] of [[C.g, mats.surface, true, 'main'], [C.gb, mats.surface, false, 'back'], [C.gr, kit.roadMat || mats.surface, false, 'road'], [C.gc, mats.surface2, true, 'cloth']]) if (b.tris) { C.o.add(b.mesh(m, { cast, name: name + '-' + n })); stats.tris += b.tris; stats.calls++; }
    world.add({ s0, s1, object: C.o, name, behind: 50, ...o }); return C;
  };
  return { chunk, stats };
}
// ground: avenue 14..40, pavements, service street on the left. cross = [[S0, S1], ...] side streets inside the chunk
export function ground(ctx, C, { cross = [], a = C.s0, b = C.s1, x1 = 150, walkX = XR, left = true, leftX = XL } = {}) {
  const { kit } = ctx, { gr, z } = C, CW = cross.map(([p]) => p - 2.6).filter(s => s > a && s < b), len = b - a;
  gr.set(S.ASPHALT, '#7d7d7d', { ao: .55 }).quad([-14, Y - .02, z(a)], [14, Y - .02, z(a)], [14, Y - .02, z(b)], [-14, Y - .02, z(b)], { uv: [0, 0, 28, len] });
  for (const [p, q] of [[40, x1], left ? [-130, -20] : [-130, -60]]) gr.quad([p, Y - .04, z(a)], [q, Y - .04, z(a)], [q, Y - .04, z(b)], [p, Y - .04, z(b)], { uv: [0, 0, q - p, len] });
  kit.road(gr, { x0: 14, x1: 40, z0: z(a), z1: z(b), y: Y, lanes: LANES, center: 3, busLane: 6, crosswalks: CW.map(z), wet: .5, v0: a - 1500, seed: a });
  if (left) kit.road(gr, { x0: -20.4, x1: -14, z0: z(a), z1: z(b), y: Y, lanes: [.3, 3.3, 6.1], center: null, crosswalks: CW.map(z), wet: .4, v0: a - 1500, seed: a + 5 });
  let p = a; const seg = (q0, q1) => { if (q1 - q0 < .3) return; kit.sidewalk(gr, { x0: 40, x1: walkX + .3, z0: z(q0), z1: z(q1), y: Y, kerb: 'x0', seed: q0 }); if (left) kit.sidewalk(gr, { x0: leftX - .3, x1: -20.4, z0: z(q0), z1: z(q1), y: Y, kerb: 'x1', seed: q0 + 1 }); };
  for (const [q0, q1] of cross) { seg(p, q0); const w = q1 - q0; kit.road(gr, { dir: 'x', x0: 40, x1, z0: z(q0), z1: z(q1), y: Y, lanes: [.6, w / 2, w - .6], center: 1, wet: .4, crosswalks: [43.5], crossDepth: 3.2, stop: 'none', seed: q0 }); if (left) kit.road(gr, { dir: 'x', x0: -130, x1: -20.4, z0: z(q0), z1: z(q1), y: Y, lanes: [.6, w / 2, w - .6], center: 1, wet: .4, seed: q0 + 1 }); p = q1; } seg(p, b);
}
// street dressing along both pavements between S a..b
export function dress(ctx, C, a, b, { x = 41.6, lx = -21.6, seed = 1, people = 26, left = true, step = 9.4, clear = [], ts = 1 } = {}) {
  const { kit, quality } = ctx, K = kit.parts, { g, gr, o, z } = C, r = makeRng(seed * 13 + 1), W = T.WALK, list = []; const ok = s => !clear.some(([p, q]) => s > p && s < q);
  for (let s = a + 3; s < b - 2; s += step * r.range(.88, 1.12)) if (ok(s)) for (const X of left ? [x + .4, lx] : [x + .4]) { list.push([X, W, z(s) + r.range(-.6, .6), ts * (X < 0 ? r.range(1.28, 1.55) : r.range(1.08, 1.34))]); gr.set(S.BALLAST, '#7a6248', { ao: .8 }).box(X - .7, Y, z(s) - .7, X + .7, W + .02, z(s) + .7, { skip: '-y' }); }
  kit.trees(o, { seed, list }); K.row?.(g, { x: 40, y: W, z0: z(a), z1: z(b), side: 1, seed, every: 24, clear: clear.map(([p, q]) => [z(q), z(p)]) });
  if (left) for (let s = a + 6; s < b; s += 24) if (ok(s)) K.lamp(g, -20.9, W, z(s), 1, 7.2);
  kit.people(o, { x0: 41.4, x1: 46.6, y: W, z0: z(a), z1: z(b), count: Math.round(people * quality.density), walk: .75, seed: seed + 1 }); if (left) kit.people(o, { x0: -26, x1: -21, y: W, z0: z(a), z1: z(b), count: Math.round(people * .5 * quality.density), walk: .8, seed: seed + 2 });
}

export default function build(ctx) {
  const { kit, world } = ctx, K = kit.parts, { chunk, stats } = chunker(ctx, 'midtown'); const { boxPlan: BP, prism, glass, piers, punched, grid, podium, frame, cap, inset } = T;
  // left / right wall frames: x = metres of S from sa. near = -1 on the left, +1 on the right
  const left = (C, sa, sb, x, fn) => frame(C.g, [x, C.z(sa)], [x, C.z(sb)], L => { C.gc.push().mul(C.g.m); fn(C.g, C.gc, L); C.gc.pop(); });
  const right = (C, sa, sb, x, fn) => frame(C.g, [x, C.z(sb)], [x, C.z(sa)], L => { C.gc.push().mul(C.g.m); fn(C.g, C.gc, L); C.gc.pop(); });
  const pod = (o, r) => (g, L, a, b, u, i) => podium(g, L, a, b, { ...o, k0: i * 2 + (o.k0 || 0) }, r);
  const AWN = ['#2c5a40', '#7a1f1c', '#e07b12', '#23355c'];

  // ==== traffic for canyon + square + everything that crosses ======================================================================
  { const o = new THREE.Group(), z = s => -(s - 1524), X = [[1561, 1575], [1679, 1693], [1794, 1808], [1884, 1896]]; world.add({ s0: 1524, s1: 2040, object: o, name: 'midtown-traffic', behind: 40 }); const sig = X.map(([a]) => kit.signal(o, z(a), {}));
    const st = d => X.map(([a, b], i) => ({ z: z(d > 0 ? a - 5 : b + 5), signal: sig[i] })), x = i => 14 + (LANES[i] + LANES[i + 1]) / 2, all = { y: Y, z0: -14, z1: z(2037) };
    for (const i of [0, 1, 2]) kit.traffic(o, { ...all, x: x(i), dir: -1, speed: 9 + i, gap: 8, seed: 111 + i, stops: st(-1) }); for (const i of [3, 4, 5]) kit.traffic(o, { ...all, x: x(i), dir: 1, speed: 10, gap: 9.5, seed: 131 + i, stops: st(1) }); kit.traffic(o, { ...all, x: x(6), dir: 1, speed: 8.5, gap: 20, mix: { bus: 1, tour: 1.4, taxi: 1 }, seed: 147, stops: st(1) });
    kit.traffic(o, { y: Y, z0: -14, z1: z(1990), x: -16, dir: 1, speed: 8, gap: 26, mix: { taxi: 3, bus: 1.4, van: 1, sedan: 2 }, seed: 151 });
    X.forEach(([a, b], i) => { const w = b - a; kit.traffic(o, { axis: 'x', x0: -110, x1: 140, z: z(a + w * .27), y: Y, dir: 1, speed: 8, gap: 13, mix: 'side', seed: 161 + i, stops: [{ x: -16, signal: sig[i], invert: true }] }); kit.traffic(o, { axis: 'x', x0: -110, x1: 140, z: z(a + w * .73), y: Y, dir: -1, speed: 8, gap: 13, mix: 'side', seed: 171 + i, stops: [{ x: 48, signal: sig[i], invert: true }] }); kit.people(o, { y: Y, seed: 181 + i, count: 40, cross: { x0: 14, x1: 40, z: z(a - 2.6), depth: 3.6, signal: sig[i] } }); });
    kit.steam(o, [[27, Y, z(1600), 1.2], [33, Y, z(1645), 1.1], [24, Y, z(1702), 1.3], [30, Y, z(1752), 1.1], [35, Y, z(1822), 1.2], [26, Y, z(1868), 1.2], [31, Y, z(1925), 1.2], [28, Y, z(1984), 1]]); }

  // ==== A  S 1500-1562  gatehouses, river road, first towers ==========================================================================
  chunk(1500, 1561, C => { const { g, gb, gr, gc, o, r, z } = C;
    // gatehouses: rock-faced granite, bell-cast copper roofs
    for (const sd of [-1, 1]) for (const [a, b, w, h] of [[1500.6, 1519.4, 9.4, 9.6]]) { const x0 = sd < 0 ? -14.1 - w : 14.1, x1 = x0 + w, P = BP(x0, x1, z(a), z(b)); gatehouse(g, P, -8, h, sd, r); }
    gr.set(S.ASPHALT, '#777', { ao: .6 }).quad([-14, Y - .02, 0], [14, Y - .02, 0], [14, Y - .02, z(1523)], [-14, Y - .02, z(1523)]); for (const [a, b] of [[-62, -14], [14, 90]]) gr.set(S.SIDEWALK, '#c9c2b4').quad([a, Y + .1, 0], [b, Y + .1, 0], [b, Y + .1, z(1523)], [a, Y + .1, z(1523)]); 
    kit.trees(o, { seed: 5, list: [[28, Y, z(1504), 1.2], [35, Y, z(1509), 1.3], [30, Y, z(1516), 1.25], [44, Y, z(1505), 1.3], [52, Y, z(1514), 1.2], [41, Y, z(1518), 1.1], [62, Y, z(1507), 1.3], [-29, Y, z(1506), 1.3], [-36, Y, z(1514), 1.2], [-30, Y, z(1518), 1.1], [-46, Y, z(1508), 1.2]] });
    ground(ctx, C, { cross: [[1524, 1537]], a: 1523 }); dress(ctx, C, 1538, 1561, { seed: 3, people: 14 }); K.signal(g, 40.7, T.WALK, z(1537.4), -1, { arm: 7.5, col: 'g' });
    // L1: tan brick setback tower with the ROOFTOP blade
    { const P = BP(-60, XL, z(1538), z(1560.5)); prism(g, P, T.WALK, 5.4, -1, pod({ levels: 2, tint: '#cdbfa6', surf: S.LIMESTONE, signs: [0, 5, 7], awn: AWN }, r)); prism(g, P, 5.4, 6.4, -1, (g, L) => T.cornice(g, 0, L, 6, '#d8c9ae', .5, 1), { roof: null });
      T.deco(g, P, 6, [[0, 34], [3, 15], [3, 9]], -1, { wall: S.BRICK_TAN, tint: '#e6d2b6', trim: '#e9dcc3', sp: [S.BRICK_TAN, '#b99c7c'], bay: 3.1, d: .5, frame: '#3a3f3c' }, r, (g, Q, y) => { T.pyramidRoof(g, inset(Q, 1), y, 9); waterTank(g, -34, 40, z(1543), 1.2); });
      left(C, 1538, 1560.5, XL, (g, c) => { T.blade(g, 3.4, 8.6, 8.4, -1, 'v-roof', '#c07bff'); T.flag(g, c, 9, 7.2, -1, 'f-orange'); T.flag(g, c, 13, 7.2, -1, 'f-navy'); T.flag(g, c, 17, 7.2, -1, 'f-orange'); }); }
    // R1: terracotta setback tower
    { const P = BP(XR, 80, z(1538), z(1560.5)); prism(g, P, T.WALK, 5, 1, pod({ levels: 2, tint: '#a98f7c', surf: S.GRANITE_BLOCK, signs: [3, 8, 1], awn: AWN }, r)); T.deco(g, P, 5, [[0, 30], [2.4, 14], [2.6, 12], [2.6, 6]], 1, { wall: S.TERRACOTTA, tint: '#e2b08c', trim: '#ecd2b0', sp: [S.BRICK_BROWN, '#c89f86'], bay: 3.0, pier: .95, d: .62, n: 1, frame: '#241d18' }, r, (g, Q, y) => T.pyramidRoof(g, Q, y, 7)); right(C, 1538, 1560.5, XR, (g, c, L) => { T.blade(g, L - 2.4, 7.4, 7.2, 1, 'v-node', '#7fd6ff'); T.banner(g, c, L - 8, 15, 1, 'b-hash'); T.banner(g, c, L - 14.2, 15, 1, 'b-node'); }); }
  });

  // ==== B  S 1561-1620 ==================================================================================================================
  chunk(1561, 1620, C => { const { g, gb, gc, o, r, z } = C; ground(ctx, C, { cross: [[1561, 1575]] }); dress(ctx, C, 1576, 1620, { seed: 7, people: 30 }); K.signal(g, 40.7, T.WALK, z(1575.6), -1, { arm: 7.5, col: 'r' }); K.signal(g, -20.8, T.WALK, z(1560.6), 1, { arm: 5, col: 'r' });
    // L2: white concrete frame with big glass panels, two storeys of shops
    { const P = BP(-58, XL + .6, z(1576), z(1604)); prism(g, P, T.WALK, 4.6, -1, pod({ levels: 2, pitch: 7, pw: .8, tint: '#eee8dc', surf: S.STUCCO, signs: [10, 6, 3, 11], glow: '#fff0d8' }, r)); prism(g, P, 4.6, 39, -1, (g, L, a, b, u) => grid(g, L, a, b, { bw: 4.6, fh: 5.7, d: .95, t: .62, rail: true, seed: 21 }, r, u)); T.mech(g, -50, -34, z(1582), z(1598), 39, r, 4.5);
      prism(g, inset(P, 6), 43, 47, -1, (g, L, a, b) => g.set(S.CONCRETE_PANEL, '#ddd').quad([0, a, 0], [L, a, 0], [L, b, 0], [0, b, 0]));
      left(C, 1576, 1604, XL + .6, (g, c) => { T.blade(g, 26.8, 6.4, 9.2, -1, 'v-hash', '#ffb07a', { emit: 4.6 }); [4.2, 9.4, 14.6].forEach((x, i) => T.banner(g, c, x, 12.6, -1, ['b-bolt', 'b-party', 'b-hash'][i], { w: 2.1 })); }); }
    // L2b: under renovation behind green netting
    { const P = BP(-56, XL, z(1604.4), z(1620)); prism(g, P, T.WALK, 27, -1, (g, L, a, b) => punched(g, L, a, b, { bay: 2.9, tint: '#b9ae9c', d: .3 }, r)); left(C, 1604.4, 1620, XL, (g, c, L) => scaffold(g, c, L, T.WALK, 28.6, r)); frame(g, [-40, z(1604.4)], [XL, z(1604.4)], L => { gc.push().mul(g.m); scaffold(g, gc, L, 4, 28.6, r); gc.pop(); }); }
    // R2: three-storey arcaded limestone block with a roof garden, rounded teal tower behind
    { const P = BP(XR, 84, z(1576), z(1617)); prism(g, P, T.WALK, -1.4, 1, pod({ tint: '#d6c8ae', surf: S.LIMESTONE, awn: AWN, signs: [4, 7, 2, 0, 9] }, r)); prism(g, P, -1.4, 13, 1, (g, L, a, b) => punched(g, L, a, b, { bay: 4.4, ow: 3.1, oh: 3.4, n: 2, fh: 4.8, tint: '#dccdb0', trim: '#efe2c8', sill: .7, d: .5, pil: .6 }, r)); prism(g, P, 13, 14, 1, (g, L) => T.cornice(g, 0, L, 13.6, '#e9dcc2', 1.1, 1.6, .8), { roof: null }); T.parapet(g, inset(P, .3), 13, 1.5, 1, S.LIMESTONE, '#d6c8ae');
      roofGarden(C, XR + 1.6, 64, 1578, 1615, 13.05, 9);
      const Q = T.roundCorner(T.roundCorner(BP(67, 100, z(1580), z(1613)), 1, 5), 0, 9, 9); prism(g, Q, 13, 128, 1, (g, L, a, b, u) => glass(g, L, a, b, { tint: '#6fa39c', seed: 33, base: 13, ledge: { d: .3, h: .3, tint: '#c9c8c0' } }, r, u)); T.mech(g, 74, 92, z(1586), z(1606), 128, r, 6); T.mast(g, 84, 134, z(1596), 26); }
  });

  // ==== C  S 1620-1679  dark fin tower, foot bridge ======================================================================================
  chunk(1620, 1679, C => { const { g, gb, gc, o, r, z } = C; ground(ctx, C, {}); dress(ctx, C, 1621, 1677, { seed: 11, people: 36 });
    { const P = BP(-64, XL, z(1621), z(1654)); prism(g, P, T.WALK, 5.4, -1, pod({ levels: 2, pitch: 6.4, tint: '#5b5955', surf: S.GRANITE_BLOCK, signs: [6, 11, 1, 9], canopy: 2.4, glow: '#ffdcae' }, r)); const Q = P.map(([x, zz]) => [x > -40 ? x - 1.6 : x, zz]); prism(g, Q, 5.4, 158, -1, (g, L, a, b, u) => glass(g, L, a, b, { tint: '#39444c', seed: 61, base: 5.4, fin: { step: 1.6, d: .55, w: .14, tint: '#24262a' } }, r, u)); cap(g, P, 5.4);
      prism(g, Q, 60, 63.8, -1, (g, L) => g.set(S.GRILLE, '#5a5a5a').quad([0, 60, .6], [L, 60, .6], [L, 63.8, .6], [0, 63.8, .6]), { roof: null });
      left(C, 1621, 1654, XL, (g, c) => { [3, 8.4, 13.8, 19.2].forEach((x, i) => T.banner(g, c, x, 12.4, -1, ['b-node', 'b-key', 'b-bolt', 'b-party'][i], { w: 2.3 })); T.flag(g, c, 25, 6.2, -1, 'f-orange'); T.flag(g, c, 29, 6.2, -1, 'f-navy'); }); }
    // L4: slim limestone tower
    { const P = BP(-56, XL + .4, z(1654.4), z(1678)); prism(g, P, T.WALK, 4.4, -1, pod({ levels: 2, tint: '#d9cdb8', surf: S.LIMESTONE, signs: [2, 8, 5], awn: AWN }, r)); T.deco(g, P, 4.4, [[0, 46], [3, 24], [3, 14], [2.5, 7]], -1, { tint: '#e2d7c2', trim: '#efe6d4', sp: [S.TERRACOTTA, '#b4a088'], bay: 2.9, pier: .9, d: .6, n: 1, frame: '#2e2b26' }, r, (g, Q, y) => { T.pyramidRoof(g, Q, y, 11); const c = Q.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]); T.mast(g, c[0], y + 9, c[1], 16); });
      left(C, 1654.4, 1678, XL + .4, g => T.blade(g, 21.4, 7, 8.6, -1, 'v-keys', '#7dffd8')); }
    // R3: stepped brown tower right on the avenue
    { const P = BP(XR, 82, z(1618), z(1649.6)); prism(g, P, T.WALK, 5.6, 1, pod({ levels: 2, tint: '#9b7f6b', surf: S.GRANITE_BLOCK, signs: [5, 10, 4, 0], awn: AWN, glow: '#ffc98a' }, r)); T.deco(g, P, 5.6, [[0, 24], [3.4, 20], [3, 30], [3, 12]], 1, { wall: S.BRICK_BROWN, tint: '#f0cdb0', trim: '#e6cfa8', sp: [S.TERRACOTTA, '#a9785a'], bay: 3.1, pier: 1, d: .7, n: 2, frame: '#231c17' }, r, (g, Q, y) => T.pyramidRoof(g, inset(Q, 1.5), y, 8));
      roofTrees(C, XR + 1.6, 1620, 1648, 29.7, 6); right(C, 1618, 1649.6, XR, (g, c, L) => { T.blade(g, L - 2.2, 8, 7.8, 1, 'v-vault', '#ffb347'); [8, 14.4].forEach((x, i) => T.banner(g, c, L - x, 14.6, 1, ['b-party', 'b-key'][i], { w: 2.2 })); T.flag(g, c, L - 20, 7, 1, 'f-orange'); T.flag(g, c, L - 24, 7, 1, 'f-navy'); }); }
    // R4: pale vertical fins
    { const P = T.roundCorner(BP(XR, 84, z(1650), z(1678)), 0, 5, 6); prism(g, P, T.WALK, 4.6, 1, pod({ levels: 2, pitch: 7, pw: .5, tint: '#dcd8ce', surf: S.CONCRETE_PANEL, signs: [9, 3, 11], glow: '#fff0d8' }, r)); prism(g, P, 4.6, 64, 1, (g, L, a, b, u) => glass(g, L, a, b, { tint: '#8fb0bd', seed: 71, base: 4.6, fin: { step: 1.6, d: .7, w: .16, tint: '#e9e4d8', surf: S.STUCCO }, ledge: { d: .2, h: .5, k: 3, tint: '#e9e4d8' } }, r, u)); T.mech(g, 54, 78, z(1656), z(1673), 64, r, 6); }
    footbridge(o, g, gb, z(1659), z(1664.4), XL - 1, XR + 1);
  });

  // ==== D  S 1679-1740  braced tower, dark rotunda ==========================================================================================
  chunk(1679, 1740, C => { const { g, gb, gc, o, r, z } = C; ground(ctx, C, { cross: [[1679, 1693]] }); dress(ctx, C, 1694, 1740, { seed: 17, people: 38 }); K.signal(g, 40.7, T.WALK, z(1693.4), -1, { arm: 7.5, col: 'r' }); K.signal(g, 40.7, T.WALK, z(1678.4), -1, { arm: 7.5, col: 'g' });
    { const P = BP(-66, XL - 1.2, z(1694), z(1736)); prism(g, P, T.WALK, 7.4, -1, pod({ levels: 3, pitch: 7, tint: '#3a3b3d', surf: S.PAINTED_METAL, signs: [3, 6, 1, 10, 0, 9], glow: '#ffd6a0' }, r)); prism(g, P, 7.4, 146, -1, (g, L, a, b, u) => { glass(g, L, a, b, { tint: '#56707e', seed: 83, base: 7.4, ledge: { d: .16, h: .5, k: 5, tint: '#55585a' } }, r, u);
        g.set(S.PAINTED_METAL, '#4b4f52', { rough: -.12 }); const m = L > 41 ? 21 : L / 2, hm = 24; for (let i = 0, x = 0; x < L - 1; i++, x += m) { for (let k = 0, y = a; y < b - 2; k++, y += hm) (i + k) & 1 ? T.bar(g, x, y, x + m, y + hm, 1.1, 0, 1.2) : T.bar(g, x + m, y, x, y + hm, 1.1, 0, 1.2); } for (let x = 0; x < L + 1; x += m) g.box(x - .6, a, 0, x + .6, b, 1.3, { skip: '-z+y' }); for (let y = a; y < b; y += hm) g.box(0, y - .6, 0, L, y + .6, 1.25, { skip: '-z' }); });
      left(C, 1694, 1736, XL - 1.2, (g, c) => { [2.2, 8.6, 15, 24, 30.4, 36.8].forEach((x, i) => T.banner(g, c, x, 14.8, -1, ['b-hash', 'b-node', 'b-bolt', 'b-party', 'b-key', 'b-node'][i], { w: 2.5, z: 1.4 })); T.blade(g, 40.4, 8, 9.2, -1, 'v-node', '#9be2ff', { z: 1.5 }); }); }
    // R5: podium with roof garden, dark banded rotunda above
    { const P = BP(XR, 92, z(1694), z(1740)); prism(g, P, T.WALK, 10.6, 1, (g, L, a, b, u, i) => { podium(g, L, a, 1.4, { levels: 1, pitch: 6.4, tint: '#474440', surf: S.GRANITE_BLOCK, signs: [11, 8, 1, 6], k0: i }, r); glass(g, L, 1.4, b, { tint: '#3f4a50', seed: 91, base: 1.4, z: -.3, fin: { step: 1.6, d: .6, w: .16, tint: '#2c2a28' } }, r, u); g.set(S.CONCRETE_PANEL, '#cbb994').box(0, b - .9, -.4, L, b + .7, .9, { skip: '-z' }); g.set(S.LIGHT, '#ffd59a', { emit: 4 }).quad([0, 1.35, .02], [L, 1.35, .02], [L, 1.47, .02], [0, 1.47, .02]); });
      roofGarden(C, XR + 1.4, 58, 1696, 1738, 10.65, 10); const Q = T.roundCorner(T.roundCorner(BP(57, 92, z(1698), z(1738)), 0, 16, 16), 1, 8, 8); prism(g, Q, 10.6, 104, 1, (g, L, a, b, u) => glass(g, L, a, b, { tint: '#4f636e', seed: 95, base: 10.6, ledge: { d: .75, h: .95, tint: '#3a3b3c' } }, r, u)); T.mech(g, 66, 84, z(1706), z(1730), 104, r, 7);
      right(C, 1694, 1740, XR, (g, c, L) => { [5, 12, 19, 33, 40].forEach((x, i) => T.banner(g, c, L - x, 9.2, 1, ['b-bolt', 'b-hash', 'b-party', 'b-node', 'b-key'][i], { w: 2.1, z: .7 })); T.blade(g, L - 26, 1.8, 7.4, 1, 'v-hash', '#ffb07a', { z: 1 }); }); }
  });

  // ==== E  S 1740-1800  black & gold tower, stone offices: the street opens towards the square ==============================================
  chunk(1740, 1800, C => { const { g, gb, gc, o, r, z } = C; ground(ctx, C, { cross: [[1794, 1800]] }); dress(ctx, C, 1740, 1792, { seed: 23, people: 40 }); K.signal(g, 40.7, T.WALK, z(1793.4), -1, { arm: 7.5, col: 'g' });
    { const P = BP(-62, XL, z(1736.4), z(1764)); prism(g, P, T.WALK, 5, -1, pod({ levels: 2, tint: '#2b2a29', surf: S.GRANITE_BLOCK, signs: [11, 1, 8], canopy: 2.2 }, r)); prism(g, P, 5, 172, -1, (g, L, a, b, u) => glass(g, L, a, b, { tint: '#5c4a34', seed: 101, base: 5, z: -.5, fin: { step: 3.2, d: 1, w: .5, tint: '#c9a565', surf: S.STEEL_BRUSHED, rough: -.05 }, ledge: { d: .3, h: .9, tint: '#1f1c19' } }, r, u)); left(C, 1736.4, 1764, XL, g => T.blade(g, 25.6, 7, 8.4, -1, 'v-roof', '#c07bff', { z: .8 })); }
    { const P = BP(-58, XL + .8, z(1764.4), z(1793)); prism(g, P, T.WALK, -.6, -1, pod({ tint: '#a99a83', surf: S.LIMESTONE, signs: [0, 5, 4, 2], awn: AWN }, r)); prism(g, P, -.6, 33, -1, (g, L, a, b) => punched(g, L, a, b, { bay: 3.5, ow: 2.35, oh: 2.35, n: 2, fh: 3.75, sill: .85, d: .5, tint: '#cbbda4', trim: '#dccfb6', hood: false, pil: .5, belt: 4, frame: '#2f2b27' }, r)); prism(g, P, 33, 34, -1, (g, L) => T.cornice(g, 0, L, 34, '#ddd0b8', 1.2, 1.8, .7), { roof: null }); waterTank(g, -36, 33, z(1772), 1.3); waterTank(g, -34, 33, z(1786), 1.1); T.mech(g, -52, -42, z(1772), z(1786), 33, r, 4); left(C, 1764.4, 1793, XL + .8, (g, c) => { for (const x of [6, 13, 20]) T.flag(g, c, x, 4.4, -1, x === 13 ? 'f-navy' : 'f-orange'); }); }
    // right: stone palazzo, then a low loft block with billboards on the roof; slab tower behind
    { const P = BP(XR, 80, z(1740.4), z(1767)); prism(g, P, T.WALK, -.6, 1, pod({ tint: '#c8b99c', surf: S.LIMESTONE, signs: [7, 2, 10, 3], awn: AWN }, r)); prism(g, P, -.6, 22, 1, (g, L, a, b) => punched(g, L, a, b, { bay: 3.3, ow: 1.9, oh: 2.6, n: 1, fh: 4.4, sill: .9, d: .45, tint: '#d4c4a6', trim: '#eadcc0', belt: 2, pil: .45, frame: '#3a2f26' }, r)); prism(g, P, 22, 23, 1, (g, L) => T.cornice(g, 0, L, 23, '#e2d3b6', 1.2, 1.9, .7), { roof: null }); roofTrees(C, XR + 2, 1742, 1766, 22.1, 4); right(C, 1740.4, 1767, XR, (g, c, L) => { T.blade(g, L - 2, 4.6, 7.4, 1, 'v-keys', '#7dffd8'); T.flag(g, c, L - 9, 4, 1, 'f-orange'); T.flag(g, c, L - 16, 4, 1, 'f-orange'); }); }
    { const P = BP(XR, 78, z(1767.4), z(1793)); prism(g, P, T.WALK, -1, 1, pod({ tint: '#7a5a48', surf: S.BRICK_BROWN, signs: [6, 0, 9, 5], awn: AWN }, r)); prism(g, P, -1, 14.4, 1, (g, L, a, b) => punched(g, L, a, b, { bay: 4.1, ow: 3, oh: 2.7, n: 3, fh: 3.85, sill: .8, d: .4, wall: S.BRICK_BROWN, tint: '#f0d2bc', trim: '#d8c0a0', frame: '#26302c' }, r)); prism(g, P, 14.4, 15, 1, (g, L) => T.cornice(g, 0, L, 15, '#c9ad8c', .8, 1.3, .6), { roof: null }); waterTank(g, 54, 14.5, z(1774), 1.3); roofGarden(C, XR + 2, 62, 1778, 1791, 14.5, 4); }
    { const Q = T.roundCorner(BP(84, 116, z(1736), z(1776)), 0, 6, 6); prism(g, Q, Y, 118, 1, (g, L, a, b, u) => glass(g, L, a, b, { tint: '#8aa6b8', seed: 121, base: Y, fin: { step: 4.8, d: .5, w: .3, tint: '#d8d4ca' } }, r, u)); }
  });

  // ---- pieces ------------------------------------------------------------------------------------------------------------------------------------
  function gatehouse(g, P, y0, y1, sd, r) {
    prism(g, P, y0, y1, sd, (g, L, a, b) => { g.set(S.GRANITE_BLOCK, '#a9a69e').quad([0, a, 0], [L, a, 0], [L, b, 0], [0, b, 0], { ao: [.55, .55, 1, 1] }); g.set(S.LIMESTONE, '#b4aea0').box(-.12, -.5, 0, L + .12, 0, .22, NZ).box(-.18, b - .5, 0, L + .18, b, .3, NZ); const n = Math.max(2, Math.round(L / 3.4)); for (let i = 0; i < n; i++) { const x = L * (i + .5) / n; for (const [ya, h] of [[1.6, 2.4], [5.2, 1.7]]) { g.set(S.LIMESTONE, '#c2bbab').box(x - .75, ya - .3, 0, x + .75, ya, .16, NZ).box(x - .75, ya + h, 0, x + .75, ya + h + .36, .14, NZ).box(x - .75, ya, 0, x - .5, ya + h, .1, NZ).box(x + .5, ya, 0, x + .75, ya + h, .1, NZ); g.set(S.WINDOW, '#2f4a42', { ao: .7, seed: r.int(0, 255) }).quad([x - .5, ya, .02], [x + .5, ya, .02], [x + .5, ya + h, .02], [x - .5, ya + h, .02], { uv: [0, 0, 1, 1] }); } } for (const x of [0, L]) { g.set(S.GRANITE_BLOCK, '#b8b4aa').box(x - .35, a, -.35, x + .35, b, .22, { skip: '-z-y' }); } }, { roof: null });
    const prof = [[-.9, 0], [-.9, .3], [-.1, .75], [.7, 1.7], [1.5, 2.6], [2.5, 3.2], [3.4, 3.45]]; g.set(S.COPPER_PATINA, '#fff'); for (let k = 0; k < prof.length - 1; k++) { const A = inset(P, prof[k][0]), B = inset(P, prof[k + 1][0]), ya = y1 + prof[k][1], yb = y1 + prof[k + 1][1]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.ao(k ? 1 : .8).quad([A[i][0], ya, A[i][1]], [A[j][0], ya, A[j][1]], [B[j][0], yb, B[j][1]], [B[i][0], yb, B[i][1]]); } } cap(g, inset(P, 3.4), y1 + 3.45, '#cfe', S.COPPER_PATINA); cap(g, inset(P, -.9), y1, '#6f8f82', S.COPPER_PATINA, -1, .4);
    const c = [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[2][1]) / 2]; g.push().translate(c[0], y1 + 3.4, c[1]); g.set(S.COPPER_PATINA, '#dfe').lathe([[1.1, 0], [1.1, .5], [.8, .6], [.75, 1.5], [1, 1.6], [.75, 2.1], [.3, 2.5], [.06, 3.4]], 12); g.pop();
  }
  function scaffold(g, c, L, y0, y1, r) { const nx = Math.round(L / 2.4), w = L / nx, fh = 2.05, ny = Math.floor((y1 - y0) / fh), z0 = .35, z1 = 1.5; g.set(S.STEEL_BRUSHED, '#c9c6bc', { rough: .15 }); for (let i = 0; i <= nx; i++) for (const zz of [z0, z1]) g.cyl([i * w, y0, zz], [i * w, y1 + .8, zz], .06, .06, 5, { caps: false }); for (let k = 0; k <= ny; k++) { g.cyl([0, y0 + k * fh, z1 + .05], [L, y0 + k * fh, z1 + .05], .035, .035, 4, { caps: false }).cyl([0, y0 + k * fh + 1, z1 + .05], [L, y0 + k * fh + 1, z1 + .05], .03, .03, 4, { caps: false }); g.set(S.WOOD_PLANK, '#d8b98c', { ao: .7 }).box(0, y0 + k * fh - .06, z0, L, y0 + k * fh, z1, NZ); g.set(S.STEEL_BRUSHED, '#c9c6bc', { rough: .15 }); }
    for (let k = 0; k < ny; k += 3) for (let i = (k / 3) % 2 * 2; i < nx - 1; i += 4) T.bar(g, i * w, y0 + k * fh, Math.min(nx, i + 3) * w, y0 + (k + 3) * fh, .13, z1 + .16, z1 + .25);
    for (let k = 1; k < ny; k++) for (let i = 0; i < nx; i++) { if (r.chance(.09)) continue; const y = y0 + k * fh, t = r.range(.95, 1.04) * (.96 + .04 * Math.sin(i * 1.7 + k * .6)), sg = r.range(.02, .12); c.set(S.FABRIC, '#fff', { ao: .95 }).rgb(Math.min(1, .86 * t), Math.min(1, .93 * t), .70 * t); const x = i * w; c.quad([x, y, z1 + .06], [x + w / 2, y, z1 + .06 + sg], [x + w / 2, y + fh, z1 + .06 + sg], [x, y + fh, z1 + .06]).quad([x + w / 2, y, z1 + .06 + sg], [x + w, y, z1 + .06], [x + w, y + fh, z1 + .06], [x + w / 2, y + fh, z1 + .06 + sg]); } }
  function roofTrees(C, x, a, b, y, n) { const list = []; for (let i = 0; i < n; i++) { const s = a + (b - a) * (i + .5) / n; list.push([x, y + .7, C.z(s), C.r.range(.5, .72)]); C.g.set(S.CONCRETE, '#cfc7b8', { ao: .85 }).box(x - .8, y, C.z(s) - 1.6, x + .8, y + .8, C.z(s) + 1.6, { skip: '-y' }); } kit.trees(C.o, { seed: a, list }); }
  function roofGarden(C, x0, x1, a, b, y, n) { const { g, r, z } = C; roofTrees(C, x0 + .6, a, b, y, n); g.set(S.WOOD_PLANK, '#c9a27a').quad([x0 + 2, y + .03, z(a)], [x1, y + .03, z(a)], [x1, y + .03, z(b)], [x0 + 2, y + .03, z(b)]); for (let i = 0; i < 3; i++) K.umbrella(g, r.range(x0 + 3, x1 - 2), y, z(r.range(a + 2, b - 2)), '#f4ead6', i ? '#f7931a' : '#e9dcc2', 1.6); kit.people(C.o, { x0: x0 + 2, x1: x1 - 1, y, z0: z(a + 1), z1: z(b - 1), count: 8, walk: .2, seed: a }); }
  // glazed foot bridge: white truss, warm light, visible underside
  function footbridge(o, g, gb, zn, zf, x0, x1) { kit.people(o, { x0: x0 + 1, x1: x1 - 1, y: 13.27, z0: zn - 1, z1: zf + 1, count: 26, walk: .9, seed: 77 }); const y0 = 13, y1 = 18.2, L = x1 - x0, n = Math.round(L / 4.2), w = L / n; g.set(S.PAINTED_METAL, '#e6e2d8', { rough: -.15 }).box(x0, y0 - .55, zf - .2, x1, y0 + .25, zn + .2).box(x0, y1 - .1, zf - .4, x1, y1 + .5, zn + .4); g.set(S.CONCRETE_PANEL, '#bbb', { ao: .55 }).quad([x0, y0 - .56, zf], [x1, y0 - .56, zf], [x1, y0 - .56, zn], [x0, y0 - .56, zn]); g.set(S.LIGHT, '#fff0d6', { emit: 9 }); for (let i = 0; i < n; i++) g.quad([x0 + (i + .3) * w, y0 - .57, (zn + zf) / 2 - .12], [x0 + (i + .7) * w, y0 - .57, (zn + zf) / 2 - .12], [x0 + (i + .7) * w, y0 - .57, (zn + zf) / 2 + .12], [x0 + (i + .3) * w, y0 - .57, (zn + zf) / 2 + .12]);
    // open truss box: lit ceiling, timber floor, balustrade glass, light joints, commuters inside
    gb.set(S.LIGHT, '#ffc88a', { emit: 1.5 }).quad([x0, y1 - .12, zf], [x1, y1 - .12, zf], [x1, y1 - .12, zn], [x0, y1 - .12, zn]); g.set(S.LIGHT, '#fff0d6', { emit: 13 }); for (let i = 0; i < n * 2; i++) for (const zz of [zn - 1.2, zf + 1.2]) g.box(x0 + (i + .15) * w / 2, y1 - .2, zz - .1, x0 + (i + .85) * w / 2, y1 - .13, zz + .1, { skip: '+y' });
    for (const [zz, d] of [[zn, 1], [zf, -1]]) { g.set(S.CURTAIN_WALL, '#8fb0b4', { seed: 210 }); g.quad([x0, y0 + .25, zz - d * .05], [x1, y0 + .25, zz - d * .05], [x1, y0 + 1.35, zz - d * .05], [x0, y0 + 1.35, zz - d * .05], { uv: [0, 1.3, L, 2.4] }); g.set(S.PAINTED_METAL, '#e9e5db', { rough: -.15 }).box(x0, y0 + 1.33, zz - .06, x1, y0 + 1.43, zz + .06).box(x0, y1 - .75, zz - .05, x1, y1 - .65, zz + .05);
      for (let i = 0; i <= n; i++) { const a = x0 + i * w, b = a + w; g.box(a - .1, y0 + .2, zz - .1, a + .1, y1, zz + .1, V); if (i === n) continue; g.box(a + w / 2 - .035, y0 + .25, zz - .04, a + w / 2 + .035, y1, zz + .04, V); g.push().translate(0, 0, zz - .08); T.bar(g, i & 1 ? a : b, y0 + .2, i & 1 ? b : a, y1, .17, 0, .16); g.pop(); } }
    g.set(S.LIGHT, '#ffcf94', { emit: 7 }).box(x0, y0 - .02, zn + .2, x1, y0 + .06, zn + .23, NZ); g.set(S.CONCRETE, '#cfc9bd'); for (const x of [-21.2, 41]) { g.box(x - .45, T.WALK, (zn + zf) / 2 - .6, x + .45, 9.2, (zn + zf) / 2 + .6, { skip: '-y+y' }); g.cyl([x, 9, (zn + zf) / 2], [x - 3.4, y0 - .5, (zn + zf) / 2], .4, .3, 7).cyl([x, 9, (zn + zf) / 2], [x + 3.4, y0 - .5, (zn + zf) / 2], .4, .3, 7); } }
  return { stats };
}
const NZ = { skip: '-z' }, V = { skip: '-y+y' };
