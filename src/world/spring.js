// ---------------------------------------------------------------------------------------------------------
// ZONE spring, S 0-360: 花の宿場, a canal town at dawn in full blossom. The first picture of the game (the title camera flies from S 0 to 60, up to 12 m above the water).
//
// COMPOSITION   the light comes from ahead on the right, seven degrees high. So the right bank is low (one and a half storeys, gaps, gardens): the sun runs over its roofs onto the boats and through the blossom.
//   The left bank catches it and is tall: the notary, the inn. Dark timber and wet tiles are the ground tone, blossom is the light, paper windows and lanterns are the sparks.
//     S  0- 60  gardens and low shops, cherry trees lean in from both sides (nothing over the canal, the lantern title hangs at 66)
//     S 72      left: 検証所 the notary with its white gable           S 95   first arched bridge
//     S 109     left: side canal                                       S 112  right: 十分堂 the clock tower, S 121-143 花の渡し: wide steps, harbour light, willow
//     S 136     left: the old cherry, its limbs close over the canal   S 146  right: side canal, then the morning market of boats and stalls
//     S 154     left: 種言葉染物店, dyed cloths on the loft and on a rope over the water
//     S 180     left: the inn 半減庵, 28 / 14 / 7 / 3.5 m              S 247  朝市橋, a street of shops over the water
//     S 262     right: fire watch tower                                S 268  left: ぜんまい座, the theatre      S 316  right: the second old cherry            S 340  lantern rope, the town dresses for the summer festival
// PARTS   spring_rows.js houses that repeat (instanced) · spring_places.js, spring_inn.js, spring_stage.js what exists once · spring_tree.js the old cherry · spring_signs.js painted things · here: the plan, the ground, the life
// ---------------------------------------------------------------------------------------------------------
import * as THREE from 'three';
import * as WA from './wa.js';
import show from './wa_show.js';
import './spring_signs.js';
import { Town } from './spring_rows.js';
import * as P from './spring_places.js';
import { inn } from './spring_inn.js';
import { shopBridge, theatre, landing, farPagoda, BRIDGE } from './spring_stage.js';
import { place as cherry } from './spring_tree.js';
import { hills } from './spring_hills.js';
import { GeoBuilder, instanced } from '../gfx/geo.js';
import { makeRng } from '../util.js';

const { SURF } = WA, Y = 1.6, Q = 13.5;

// ---- the rows: [kind, S, front (m from the axis), tint]. Beyond S 259 only four kinds: there two zones are drawn at once, every kind costs four calls ---
const CUTS = [[-1, 108.8, 119.2], [1, 145.2, 155.8], [1, 198.2, 208.8]];          // where a side canal opens the quay [side, S from, S to]
const W1 = '#ffffff', W2 = '#e6dccf', W3 = '#d2c8c4', W4 = '#f4e2cc', W5 = '#c4b6ae';
const LEFT = [['two', 12.6, 17.2, W1], ['low', 20, 17, W4], ['shop', 25.6, 17.3, W3], ['plas', 34.8, 17, W1], ['wide', 42, 17.4, W2], ['tea', 51.2, 17, W4], ['red', 60.6, 17.3, W1], ['kura', 67.9, 17.6, W1],
  ['low', 94.4, 19.6, W3], ['kura', 100.6, 19.4, W1], ['low', 168.4, 17.2, W1], ['plas', 218.4, 17, W2], ['low', 224, 17.3, W1], ['red', 229.4, 17.2, W3], ['kura', 236.6, 17.8, W1], ['tea', 244.6, 20.6, W3], ['two', 252, 17.2, W4], ['wide', 259.4, 17, W1], ['wide', 291.6, 17.2, W1], ['two', 301, 17, W5], ['tea', 308.4, 17.3, W1], ['wide', 318, 17.2, W2], ['two', 327.4, 17, W1], ['tea', 335, 17.4, W4], ['low', 342.4, 17, W1], ['wide', 348, 17.2, W3]];
const RIGHT = [['tea', 1, 17, W2], ['low', 8.4, 17.3, W1], ['kura', 14.4, 17.6, W1], ['wide', 46, 17.2, W1], ['low', 55.4, 17, W3], ['tea', 61.4, 17.3, W4], ['shop', 71.4, 17, W1], ['low', 80.6, 17.4, W2], ['plas', 86.2, 17, W1], ['tea', 93.6, 19.8, W3], ['low', 101.2, 19.4, W1], ['tea', 136.6, 17.2, W1], ['wide', 157, 19.8, W2], ['low', 166.4, 19.6, W1], ['tea', 172.4, 20, W4], ['wide', 180, 19.8, W3], ['two', 189.4, 17.4, W1], ['low', 208.6, 23.6, W2], ['tea', 215.4, 19.6, W1], ['shop', 223, 17, W3], ['kura', 232.6, 17.6, W1], ['low', 244.6, 20.6, W2], ['wide', 269, 17.2, W4], ['low', 278.4, 17, W1], ['two', 284.4, 17.5, W1], ['tea', 292, 17.2, W3], ['low', 299.6, 17, W2], ['tea', 330.4, 17.2, W1], ['wide', 338, 17, W4], ['two', 347.4, 17.3, W1], ['low', 354.6, 17, W2]];
// cherry trees on the quay [S, scale]: groves of three or four, then open water front where the houses can be read. Every tree leans over the canal
const TREES = { L: [[2.5, 1.2], [10.5, 1.04], [32.5, 1.02], [40.5, 1.2], [48.4, 1.08], [90, .98], [172.6, 1.05], [204.6, .92], [241.4, 1.05], [299, 1.16], [326.6, 1.12], [349.5, 1.05], [357, 1.1]],
  R: [[17.4, 1.02], [25, 1.2], [33.2, 1.1], [41.4, 1.0], [56.6, .98], [84.6, 1.05], [90.6, .95], [193.6, 1.05], [236.6, 1.1], [272.4, 1.0], [281, 1.18], [300, 1.0], [334, 1.0], [346.4, 1.1], [355, 1.0]] };

// what stands before the walls of the first sixty metres, where the title camera flies: [S, x of the wall, width, kind of trade]
const FRONTS = [[12.6, 17.2, 7.2, 'cooper'], [20, 17, 5.4, 'umbrella'], [25.6, 17.3, 9, 'greens'], [34.8, 17, 5.4, 'broom'], [42, 17.4, 9, 'sake'], [51.2, 17, 7.2, 'pots'], [60.6, 17.3, 7.2, 'fish']];
const FRONTS_R = [[1, 17, 7.2, 'pots'], [8.4, 17.3, 5.4, 'broom'], [46, 17.2, 9, 'greens'], [55.4, 17, 5.4, 'cooper'], [61.4, 17.3, 7.2, 'sake'], [71.4, 17, 9, 'umbrella']];

export default function build(ctx) {
  const room = ctx.params.get('wa'); if (room) return show(ctx, 'spring', room);
  const { life, world, quality } = ctx, r = makeRng(365), low = quality.name === 'low'; const CH = {};       // chunks by their start: the life of a place hangs on them

  // ---- ground: quays, steps, landings, lamps. Three cuts of 48 m, two of them shared -----------------------------------------------
  // `more` = single buildings that stand on this stretch: they are drawn with it and throw shadows, the ground itself does not
  const town = new Town(ctx, P.KINDS), ground = (s0, s1, key, fn, seed = 3, more = null) => { CH[s0] = town.place({ s0, s1, name: 'spring-quay', seed, share: key && 'spring|' + key, tileDist: 30, ground: true, build: (k, L) => { fn(k, L); if (!k.lod) for (const d of [-1, 1]) k.at(d < 0 ? 'L' : 'R', d * Q, 0, 0, L, () => { P.quayTrim(k, L, { seed: s0 + d + 5, skip: CUTS.filter(q => q[0] === d).map(([, a, b]) => d < 0 ? [a - s0, b - s0] : [L - b + s0, L - a + s0]) }); }); }, more }); return CH[s0]; };
  const quay = (k, side, len, seed, o = {}) => WA.bank(k, side, { x: Q, len, seed, houses: false, landings: 1, stairs: 1, lamps: 11, dense: .7, depth: 26, moor: 8, ...o });
  const plain = (seed, clear) => (k, L) => { for (const s of ['L', 'R']) { quay(k, s, L, seed + (s === 'L' ? 0 : 4), { clear }); k.at(s, s === 'L' ? -Q : Q, 0, 0, L, () => { P.petals(k, .5, L - .5, Y + .02, -3.35, 1.5); P.petals(k, 1, L - 1, Y + .02, -.62, -.0 + .55); }); } };
  ground(0, 48, 'a', plain(3)); ground(48, 96, 'b', plain(6, [[12, 24], [44, 48]])); ground(240, 288, 'b2', plain(6, [[4, 15], [18, 28]])); ground(288, 336, 'a', plain(3)); ground(336, 360, 'c', plain(9));
  // the middle: stairs of the bridge, side canal left, terrace of the old cherry
  ground(96, 144, null, (k, L) => {
    quay(k, 'L', 13.5, 5, { stairs: 0, landings: 0, clear: [[0, 13]], lamps: 0 }); WA.bank(k, 'L', { x: Q, s: 22.5, len: L - 22.5, seed: 8, houses: false, landings: 1, stairs: 0, lamps: 0, dense: 0, depth: 26 }); P.sideCanal(k, 'L', 13.5, 9); quay(k, 'R', L, 7, { clear: [[0, 13], [15, 42]], landings: 0, stairs: 0, wide: [[27, 36]] }); k.at('R', Q, 0, 0, L, () => landing(k, L - 36, L - 27)); k.at('R', 25.5, Y, 25.4, 15, () => P.gardenWall(k, { W: 15, gate: 7, H: 2.2, seed: 8 }));
    k.at('F', -31, Y, 26, 7.2, () => WA.prefab(k, 'spring-back', q => WA.machiya(q, { W: 7.2, seed: 41, storeys: 1.5 }))); k.at('F', -23.5, Y, 24.4, 5.4, () => { P.gardenWall(k, { W: 5.6, seed: 4 }); });
    k.at('L', -26.5, Y, 24.5, L - 24.5, () => P.gardenWall(k, { W: L - 24.5, gate: 6, H: 2.4, seed: 2 }));
    terrace(k, 40); }, 3, k => { k.push().translate(0, 0, 1); WA.archBridge(k, {}); k.pop(); k.at('R', 17, Y, 15, 9.4, () => P.clockmaker(k)); k.at('R', 17.2, Y, 40.6, 7.2, () => { P.frontage(k, 7.2, 'umbrella'); WA.board(k, 3.6, 3.05, 1.1, 2.6, 'spring-landing', { h: .76, tilt: .1 }); WA.uprightBoard(k, .35, .6, .12, .44, 'wa-up-fune', {}); }); });
  ground(144, 192, null, (k, L) => { quay(k, 'L', L, 9, { clear: [[10, 24], [35, 48]], landings: 1 }); quay(k, 'R', 2, 5, { stairs: 0, landings: 0, lamps: 0, dense: 0 }); WA.bank(k, 'R', { x: Q, s: 11, len: L - 11, seed: 12, houses: false, landings: 2, stairs: 1, lamps: 12, dense: 0, depth: 26, stalls: 0 }); P.sideCanal(k, 'R', 2, 9, { bridge: 16 });
    k.at('L', -26.5, Y, 0, 9, () => P.gardenWall(k, { W: 9, H: 2.4, seed: 5 })); k.at('F', 21, Y, 13.4, 7.2, () => WA.prefab(k, 'spring-back2', q => WA.machiya(q, { W: 7.2, seed: 23, storeys: 2 })));
    k.at('F', 20, Y, 12.88, 8.4, () => P.sideDress(k, 8.4, { seed: 3, H: 4.6 }));
    if (!k.lod) { WA.shrine(k, 16.6, Y, -.9, { yaw: -1.45, s: 1.2, red: true }); } k.at('R', 14.8, Y, .05, 1.7, () => { k.push().translate(.85, 0, 0); WA.torii(k, { W: 1.55, H: 2.6 }); k.pop(); });          // the red shrine at the water stairs, the one strong colour on the shady side
    // the morning market: stalls in a loose row, crates, umbrellas
    k.at('R', 17.5, Y, 13, 34, () => { for (const [x, kind, a] of [[3.4, 1, '#2d5a86'], [8.4, 0, '#c43a28'], [14.6, 1, '#3f6b4a'], [20.2, 2, '#c98a2c'], [27, 1, '#8a3a4a']]) WA.yatai(k, x, 0, .2, { kind, a, seed: x | 0, roofKind: x > 20 ? 'wood' : 'cloth' }); for (const x of [5.8, 11.4, 17.4, 23.6]) { WA.crate(k, x, 0, 1.0, {}); WA.crate(k, x + .1, .4, 1.0, { yaw: .3 }); WA.baleStack(k, x + .2, 0, -.8, { n: 3, rows: 2 }); } WA.wagasa(k, 11.6, 0, 2.2, { tint: '#b8473a', tilt: .2 }); WA.wagasa(k, 24.4, 0, 2.3, { tint: '#d8a23e', r: 1.3, tilt: -.15 }); g3(k); }); }, 3,
    k => { k.at('L', -17.2, Y, 10.2, 13, () => { P.dyer(k); P.clothRack(k, 3.6, 0, 2.4, { h: 6.8, seed: 1 }); }); k.push().translate(0, 0, -20.5); P.clothLine(k, {}); k.pop(); });
  // 192-240: the water front of the inn. Left the inn, its moss garden, the hall; right a side canal that opens the view into the sun, the boat house on it, then the tea terrace over the great canal
  ground(192, 240, null, (k, L) => { quay(k, 'L', L, 3, { clear: [[0, 32]], landings: 1, stairs: 1 }); quay(k, 'R', 7, 5, { stairs: 0, landings: 0, lamps: 5, dense: .4, clear: [[0, .5]] }); WA.bank(k, 'R', { x: Q, s: 16, len: L - 16, seed: 21, houses: false, landings: 0, stairs: 1, lamps: 11, dense: .7, depth: 26, clear: [[0, 12]] }); P.sideCanal(k, 'R', 7, 9, { bridge: 16.4, depth: 60, far: true });
    P.mossGarden(k, 'L', 14.4, 11.2); P.teaTerrace(k, 'R', 17.2, 10.4); k.at('L', -Q, 0, 0, L, () => { P.petals(k, 26, L - .5, Y + .02, -3.35, 1.5); P.petals(k, 1, L - 1, Y + .02, -.62, .55); }); }, 3,
    k => { k.at('F', 21.6, .1, 15.8, 6.4, () => P.canalHouse(k, { W: 6.4, seed: 4 })); k.at('R', 21.56, Y, 15.9, 5.8, () => P.sideDress(k, 5.8, { seed: 6, H: 4.7 })); k.at('F', 19.75, Y, 23.24, 1.8, () => { WA.shoji(k, .2, 2.75, 1.6, 4.0, .05, { wood: '#8d7058', seed: 14, n: 2 }); if (!k.lod) { WA.frame(k, .2, 2.75, 1.6, 4.0, .08, { wood: '#8d7058' }); WA.barrelStack(k, .8, 0, .5, { n: 3, rows: 2, r: .27 }); } }); k.at('F', 30.4, .1, 15.6, 8.2, () => P.canalHouse(k, { W: 8.2, seed: 9, storeys: 3 })); });
  // rows of paper lamps between posts over the stalls: the market begins before the sun reaches this bank
  function g3(k) { for (const [a, b] of [[1.2, 11.2], [12.8, 22.8], [24.4, 32.6]]) { k.g.set(SURF.WOOD_BEAM, '#7a6656'); for (const x of [a, b]) WA.post(k.g, x, 0, 3.7, 2.1, .1); WA.lanternRow(k, a + .8, b - .8, 3.45, 2.1, { n: 6, r: .2, col: '#ffcf8c', em: 7 }); } }
  // terrace of the old cherry: a round of boulders, benches with red cloth, a stone lantern, timber frames under the limbs, a carpet of petals
  function terrace(k, s) { const g = k.g, cx = -16.4, cz = -s, n = k.lod ? 10 : 22; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, R = 3.1, X = q => cx - .9 + Math.cos(q) * R * .92, Z = q => cz + Math.sin(q) * R * 1.35; if (X((a + b) / 2) > -13.8) continue; g.set(SURF.RAMPART, '#ded8cc').quad([X(b), Y - .1, Z(b)], [X(a), Y - .1, Z(a)], [X(a) * .999, Y + .55, Z(a)], [X(b) * .999, Y + .55, Z(b)], { ao: [.6, .6, 1, 1] }); g.set(SURF.MOSS, '#cfd6a0'); const c = g.v(cx - .9, Y + .62, cz, 0, 1, 0, 0, 0), p = g.v(X(a), Y + .55, Z(a), 0, 1, 0, X(a), Z(a)), q = g.v(X(b), Y + .55, Z(b), 0, 1, 0, X(b), Z(b)); g.tri(c, q, p); }
    for (const [x, y, dz] of [[-15.1, 6.9, 8.4], [-15.0, 7.1, -8.8], [-20.6, 7.6, 3.4]]) P.crutch(k, x, Y, y, cz + dz);
    k.at('L', -Q, 0, s - 12, 24, () => { for (const z of [-4.6, -6.6, -8.6, -10.6]) P.petals(k, 0, 24, Y + .02, z, 2.1); });
    if (!k.lod) { WA.shimenawa(k, [cx - 1.15, 3.5, cz + 1.02], [cx + 1.06, 3.5, cz + .85], { r: .13, sag: .1, tassels: 3, papers: 4 }); WA.bench(k, -15.2, Y, cz + 7.2, { yaw: 1.5, umbrella: true }); WA.bench(k, -17.4, Y, cz - 6.8, { yaw: 1.2 }); WA.bench(k, -20.6, Y, cz + 5.6, { yaw: .2 }); WA.stoneLantern(k, -14.6, Y, cz + 4.9, { h: 2.3 }); WA.stoneLantern(k, -19.4, Y, cz - 4.9, { h: 1.9 }); } }

  // ---- houses ------------------------------------------------------------------------------------------------------------------------
  town.back = [['L', 0, 118, 3], ['L', 156, 360, 5], ['R', 0, 144, 8], ['R', 158, 197, 9], ['R', 214, 360, 9]]; town.edge = [['L', 0, 109, 0], ['L', 119, 360, 0], ['R', 0, 145.6, 0], ['R', 155.5, 198.6, 0], ['R', 208.4, 360, 0]]; for (const [k, S, x, t] of LEFT) town.put(k, 'L', x, Y, S, t); for (const [k, S, x, t] of RIGHT) town.put(k, 'R', x, Y, S, t);

  // ---- places ------------------------------------------------------------------------------------------------------------------------
  // three long pieces, each stands for several places: draw calls count more than metres
  const piece = (s0, s1, fn, o = {}) => town.place({ s0, s1, name: 'spring-place', tileDist: 34, build: fn, ...o }), on_ = (k, S, fn) => { k.push().translate(0, 0, -S); fn(k); k.pop(); };
  // the umbrella maker lets new paper umbrellas dry in the first sun; further on the ones of the inn
  const umbrellas = (k, d, x, s, n, sd) => { for (let i = 0; i < n; i++) WA.wagasa(k, d * (x + (i % 2 ? .95 : 0) + .3 * WA.hash(i, sd, 1)), Y, -(s + i * 1.45), { r: .98 + .16 * WA.hash(i, sd, 2), h: 1.5, tilt: .78, yaw: WA.hash(i, sd, 3) * 2.2 - 1.1 + (d < 0 ? .5 : -.5), tint: ['#b3331f', '#e0a53a', '#2f5a86', '#efe3cc', '#8a3f5e', '#c9762c'][(i * 5 + sd) % 6], band: i % 3 === 1 ? '#b3331f' : '#f1e6d0' }); };
  piece(0, 90, k => { k.at('L', -17.4, Y, 0, 12.2, () => P.gardenWall(k, { W: 12.2, gate: 7, seed: 1 })); k.at('R', 17.6, Y, 21.4, 24, () => P.gardenWall(k, { W: 24, gate: 9, H: 2.0, seed: 6 })); umbrellas(k, -1, 14.6, 20.5, 7, 1); WA.cart(k, 15.4, Y, -9, { yaw: 1.4 });
    for (const [S, x, W, q] of FRONTS) k.at('L', -x, Y, S, W, () => P.frontage(k, W, q)); for (const [S, x, W, q] of FRONTS_R) k.at('R', x, Y, S, W, () => P.frontage(k, W, q));
    k.at('L', -17.6, Y, 74.4, 13, () => P.notary(k)); k.at('L', -15.4, Y, 90.6, 0, () => P.noticeBoard(k, 0, 0, 0)); });
  piece(177, 209, k => { k.at('L', -17.6, Y, 2.6, 28, () => inn(k)); on_(k, 22, k => WA.festoon(k, { x: 14.1, h: 14.6, sag: 2.2, n: 15, cols: ['#ffd9a0', '#ffe8c4'], r: .27, flags: false })); }, { tileDist: 34 });
  piece(246, 346, k => { on_(k, 1.6, k => { shopBridge(k); }); k.at('L', -17.2, Y, 22.6, 22, () => theatre(k)); k.push().translate(76, Y, -84); farPagoda(k); k.pop();
    k.push().translate(16.4, Y, -16.6); P.watchTower(k); k.pop(); k.at('R', 18.4, Y, 12, 9.5, () => P.gardenWall(k, { W: 9.5, H: 1.9, seed: 9 }));
    k.at('R', 25, Y, 60, 23, () => P.gardenWall(k, { W: 23, gate: 14, H: 2.2, seed: 12 })); const cz = -70; for (const [x, y, dz] of [[15.2, 6.4, 7.8], [15.1, 6.5, -8]]) P.crutch(k, x, Y, y, cz + dz); if (!k.lod) { WA.bench(k, 15.4, Y, cz + 6, { yaw: -1.5, umbrella: true }); WA.shrine(k, 21.5, Y, cz - 4, { yaw: -1.2, red: false }); WA.stoneLantern(k, 14.7, Y, cz - 5.4, { h: 2.2 }); }
    on_(k, 95, k => WA.festoon(k, { x: 14.1, h: 14.4, sag: 2.2, n: 18 })); });

  town.finish();

  // moving parts of the clock: one hand for each dial that can be seen, two wheels at the gable. Two instanced meshes, asleep unless he is close
  { const ch = CH[96], C = P.CLOCK, S1 = 111 - 96, z0 = -(S1 + 9.4), fx = 17 - C.zF, cx = C.x, py = Y + C.y, k = .52 / .95, mk = (g, L) => { const m = instanced(g, ctx.mats.surface, L.map(() => new THREE.Matrix4()), { cast: false, name: 'spring-clock' }); m.userData.noMirror = true; m.frustumCulled = false; ch.object.add(m); return [m, L]; };      // frame of the right bank: local x runs towards the camera, the front looks to -x
    const parts = [mk(P.clockHand(new GeoBuilder()).geometry(), [[fx - .17, py, z0 + cx, -Math.PI / 2, -.12, 1], [fx + C.S / 2, py, z0 + cx + C.S / 2 + .17, 0, -.12, 1]]), mk(P.wheel(new GeoBuilder(), .95).geometry(), [[17.9, Y + 5.6, z0 + 9.4 + .36, 0, .5, 1], [17.9 + 1.52, Y + 5.95, z0 + 9.4 + .36, 0, -.5 / k, k]])], e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), M = new THREE.Matrix4();
    const old = ch.update; ch.update = (dt, t, c) => { old?.(dt, t, c); const d = ctx.camera.position.z - c.z - S1; for (let j = 0; j < 2; j++) { const [m, L] = parts[j]; m.visible = d > -12 && d < (j ? 46 : 84); if (m.visible) { for (let i = 0; i < L.length; i++) { const a = L[i]; e.set(0, a[3], (j ? 0 : .9) + a[4] * (j ? t : Math.floor(t) + Math.min(1, (t % 1) * 9))); m.setMatrixAt(i, M.compose(p.set(a[0], a[1], a[2]), q.setFromEuler(e), sc.setScalar(a[5]))); } m.instanceMatrix.needsUpdate = true; } } }; }

  // ---- the old cherries, hills behind the town ----------------------------------------------------------------------------------------
  cherry(ctx, { side: 'L', x: 16.4, y: Y + .45, S: 136 }); cherry(ctx, { side: 'R', x: 16.6, y: Y + .2, S: 316, scale: .94, yaw: .35 });
  hills(ctx);

  // ---- life: everything hangs on the ground chunk of its place -------------------------------------------------------------------------
  const chunkAt = S => { let b = 0; for (const s in CH) if (+s <= S && +s >= b) b = +s; return [CH[b].object, b]; }, lists = new Map(), bag = (S, kind) => { const [g, s0] = chunkAt(S), key = s0 + kind; if (!lists.has(key)) lists.set(key, { g, s0, L: [] }); return lists.get(key); };
  const at = (kind, side, x, y, S, ...rest) => { const b = bag(S, kind); b.L.push([side * x, y, -(S - b.s0), ...rest]); };
  // cherry trees on both quays, every one leans over the water; behind the garden walls taller ones
  for (const [n, d] of [['L', -1], ['R', 1]]) for (const [S, q] of TREES[n]) { at('sakura', d, 14.35 + r.range(-.1, .25), Y - .05, S, q); }
  for (const [d, x, S, s] of [[-1, 21, 2.5, 1.35], [-1, 23, 10, 1.45], [1, 21.5, 24, 1.4], [1, 23.5, 32.5, 1.5], [1, 21, 41, 1.35], [-1, 30, 124, 1.4], [-1, 31, 140, 1.5], [-1, 30, 150, 1.3], [-1, 23.5, 208, 1.4], [1, 24, 212.5, 1.25], [1, 22.5, 262, 1.45], [1, 29, 309, 1.4], [1, 29, 326, 1.4], [-1, 25, 74, 1.3], [-1, 27, 58.8, 1.3], [1, 26, 69.6, 1.35], [1, 26, 89, 1.3], [-1, 26, 234, 1.4]]) at('sakura', d, x, Y, S, s);
  at('pine', -1, 19.5, Y, 6, .8); at('pine', 1, 20, Y, 28.5, .9);
  // people: strips of walkers, and those who stand at a certain place
  for (let S = 2, i = 0; S < 356; S += 24, i++) for (const d of [-1, 1]) { const [g, s0] = chunkAt(S); let a = S, b = S + 22; for (const [q, p, e] of CUTS) if (q === d && p < b && e > a) { if (p - a > b - e) b = p; else a = e; }          // nobody walks on the water of a side canal
    life?.people(g, { x0: d * 14.9, x1: d * 16.6, y: Y, z0: -(a - s0), z1: -(b - s0), count: d < 0 && S > 118 && S < 152 ? 9 : b - a < 15 ? 4 : 5, walk: .55, wave: .3, dress: 'spring', seed: 5 + i * 3 + d }); }
  const who = (d, x, S, yaw, o, y = Y) => at('who', d, x, y, S, yaw, o); who(-1, 16.6, 16, -1.6, { pose: 'hold' }); who(1, 16.7, 49, 1.7, { pose: 'wave' }); who(-1, 16.2, 80.5, -1.4, { pose: 'fold' }); who(1, 16.2, 116, 1.4, { pose: 'free' }); who(-1, 15.6, 160.5, -.4, { dress: 'worker', pose: 'hold' }); who(-1, 14.7, 184, -1.5, { pose: 'wave' }); who(-1, 14.7, 185.4, -1.7, { pose: 'fold' });
  for (const [x, S, y] of [[16.6, 163, 0], [16.5, 168.6, 0], [16.4, 175, 0], [16.6, 181, 0], [15, 165.4, 0], [14.9, 172, 0], [15.1, 178.6, 0]]) who(1, x, S, x > 16 ? 1.5 : -1.5, { dress: x > 16 ? 'worker' : 'spring', pose: x > 16 ? 'hold' : 'free' });
  for (const [x, S, yaw] of [[-15.2, 128.8, -1.5], [-14.8, 129.5, -1.6], [-17.3, 142.8, -1.2]]) { const b = bag(S, 'who'); b.L.push([x, Y + .1, -(S - b.s0), yaw, { pose: 'sit' }]); }
  who(1, 14.9, 211.6, 1.2, { pose: 'hold' }, 1.88); who(1, 12.35, 214.2, 1.9, { pose: 'wave' }, 1.88); who(1, 12.4, 215.1, 1.5, { pose: 'free' }, 1.88); who(1, 14.6, 217.6, -.6, { pose: 'fold' }, 1.88);          // on the tea terrace
  // on the bridge of shops they lean on the rail and look down at him; before the theatre they wait for the first play
  for (const [x, q] of [[-11.6, 'lean'], [-10.7, 'lean'], [-5.2, 'wave'], [-2.9, 'lean'], [2.8, 'lean'], [3.6, 'fold'], [7.7, 'wave'], [12.2, 'lean']]) { const b = bag(247, 'who'); b.L.push([x, BRIDGE.floor, -(247.6 - b.s0) - .42, 0, { pose: q }]); }
  for (const [x, S, yaw] of [[15.2, 272.5, -1.4], [15.5, 274, -1.2], [15, 277, -1.7], [15.3, 281.4, -1.5], [15.6, 282.6, -1.9]]) who(-1, x, S, yaw, { pose: S < 275 ? 'point' : 'free' });
  at('willow', 1, 15.2, Y - .05, 134.6, 1.25);
  // boats: moored all along, thick in front of the market
  const boat = (d, S, yaw, kind, o) => { const b = bag(S, 'boat'); b.L.push([d * 12.3, -(S - b.s0), yaw, kind, o]); }; for (const [d, S, k] of [[-1, 21, 'ferry'], [1, 33, 'goods'], [-1, 52, 'fishing'], [1, 79, 'ferry'], [-1, 104, 'goods'], [1, 119.5, 'fishing'], [1, 136.4, 'goods'], [1, 159, 'goods'], [1, 168.4, 'fishing'], [1, 176.6, 'goods'], [1, 186, 'ferry'], [-1, 188, 'ferry'], [-1, 197, 'ferry'], [-1, 222, 'goods'], [1, 231.5, 'fishing'], [-1, 270, 'goods'], [1, 291, 'ferry'], [-1, 322, 'fishing'], [1, 341, 'goods']]) boat(d, S, r.range(-.06, .06), k, { speed: 0, dress: 'spring', crew: k !== 'goods' || r() < .5 });
  for (const [key, { g, s0, L }] of lists) { const kind = key.slice(String(s0).length); if (!life) break; if (kind === 'who') life.people(g, { list: L, dress: 'spring', seed: s0 + 9, wave: .2 }); else if (kind === 'boat') life.boats(g, { list: L, dress: 'spring', seed: s0 + 3 }); else life.trees(g, { kind, list: L, seed: s0 + 1, ...(kind === 'sakura' ? {} : { variant: 1 }) }); }
  if (life) { const on = (S, f) => { const [g, s0] = chunkAt(S); f(g, -(S - s0)); };
    for (const S of [4, 40, 66, 116, 174, 238, 283, 312]) on(S, (g, z) => { const x = (S % 3 ? 1 : -1) * 19.5; life.smoke(g, [[x, 9.4, z, 2.7], [x, 9.3, z - .3, 1.9], [x, 9.3, z + .2, 1.3]], { kind: 'chimney', seed: S }); }); on(166, (g, z) => life.smoke(g, [[17.6, 3.6, z, .9], [17.4, 3.5, z - 12, .8]], { kind: 'kitchen' }));
    on(320, (g, z) => life.banners(g, { list: [[-14, Y, z, .9, 0, 'machi'], [-14, Y, z - 9, .9, 0, 'natsu'], [14, Y, z - 14, .9, 0, 'yuku']], seed: 3 })); on(342, (g, z) => life.banners(g, { list: [[-14, Y, z, 1, 0, 'natsu'], [14, Y, z - 5, 1, 0, 'natsu'], [-14, Y, z - 10, 1, 0, 'sake']], seed: 5 }));
    on(30, (g, z) => { life.birds(g, { kind: 'swallow', x: -5, y: 6.5, z, r: 12, count: 5, seed: 2 }); life.ducks(g, { x: 12, z: z - 6, r: 1, count: 4 }); life.koi(g, { list: [[-11.6, z + 4, 1.4, 6]] }); }); on(120, (g, z) => { life.birds(g, { kind: 'crow', from: [-40, z - 60], to: [50, z - 150], y: 34, count: 5, seed: 4 }); life.koi(g, { list: [[-12, z - 12, 1.5, 7]] }); life.animals(g, { kind: 'loaf', list: [[-17.1, Y + .1, z - 24, -1]], seed: 2 }); }); on(260, (g, z) => { life.birds(g, { kind: 'swallow', x: 6, y: 7, z, r: 13, count: 5, seed: 6 }); life.ducks(g, { x: -12, z, r: 1.1, count: 3 }); }); }
  // the rows choose their models after the camera has moved
  return { town, postUpdate() { town.update(ctx.camera); } };
}
