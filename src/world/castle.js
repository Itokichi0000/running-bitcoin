// ---------------------------------------------------------------------------
// ZONE castle, S 1500..1800: 雪の城下, the castle town in deep snow at the blue hour. Everything warm is small and man-made, everything big is blue.
//   castle_light.js   baked light of the lamps, halos, flames, chunks      castle_stone.js   boulder walls, snow, snow lanterns
//   castle_keep.js    the great keep, towers, gate house, water house      castle_town.js    samurai gate, brewery, plum, bamboo, boats under snow
// The film: 1500 out of the rock between two walls, the keep stands white beside the volcano · 1532 left bastion out of the water · 1546 right bastion with its tower of three roofs · 1556 a frozen moat opens to the left
// · 1576 castle gate on its terrace, 1604 he passes under the bridge that joins castle and town · 1620 low walls on the left leave the sky to the keep, on the right the sake brewery, the bath, a square full of snow huts
// · 1692..1745 the foot of the keep: fires on the quay, white walls to the top of the picture; on the right a quiet garden with the first plum buds and bamboo bowed by snow · 1750 last walls · 1790 the house over the water, the snow ends
// Left and right are placed in metres S, x is the plane of the wall. L(s0, x, y, S, W, fn) / R(...): facade frame of wa.js at an absolute S.
// ---------------------------------------------------------------------------
import * as WA from './wa.js';
import { set, glow, lights } from './castle_light.js';
import * as N from './castle_stone.js';
import * as T from './castle_town.js';
import * as C from './castle_keep.js';
import { massing } from './stub.js';
import { LOOP } from '../config.js';
import { course } from '../course.js';
const { SURF, hash } = WA, Q = 1.6, E = 13.5;

export default function build(ctx) {
  if (ctx.params.get('wa')) return massing(ctx, 'castle');
  const t0 = performance.now(), life = ctx.life, stats = [];
  // one stretch: fn(P) where P = { k, L, R, F, s0, len } ; folk(o, z) places what lives in it
  const part = (s0, s1, name, fn, folk, o = {}) => {
    const c = set(ctx, { s0, s1, name: 'castle-' + name, seed: s0, ...o, build(k, len) { const at = side => (x, y, S, W, f) => k.at(side, side === 'L' ? -x : side === 'R' ? x : x, y, S - s0, W, () => f(W)); fn({ k, s0, len, L: at('L'), R: at('R'), F: at('F') }); } });
    if (folk && life) folk(c.object, S => -(S - s0)); stats.push([name, c.tris, c.triFar]); return c; };

  // --- pieces that come back -------------------------------------------------------------------------------------------------
  // quay under snow: stones, shovelled path, candles at the edge
  const bank = (p, side, S, W, { D = 6, step = 1.5, lamps = true, seed = S, skip = [], path = [1.5, 3.3], drift = .8, r = .3, cluster = 0 } = {}) => p[side](E, 0, S, W, () => { const k = p.k; WA.quay(k, { W, top: Q, D: 1, face: 'boulder', seed, moor: 9 }); N.quaySnow(k, W, { D, seed: seed % 97, path, drift }); if (cluster) for (let i = 0, n = Math.round(W / cluster); i < n; i++) { const x = W * (i + .3 + .4 * hash(i, S, 2)) / n; if (skip.some(([a, b]) => x > a && x < b)) continue; for (const [a, b, c, q] of k.lod ? [[0, 0, 0, .44]] : [[0, 0, 0, .46], [.72, -.12, .10, .27], [-.55, -.10, .22, .32], [1.2, -.1, -.12, .22]]) N.candle(k, x + a, Q + .60 + b, -.72 + c, { r: q, yaw: N.facing(k, .8) + a * .3, seed: i % 3 }); } else if (lamps) N.candles(k, .3, W - .3, Q + .62, -.62, { seed: seed % 31, step, skip, r }); });
  const field = (p, side, S, W, x0, x1, y = Q) => p[side](x0, y, S, W, () => { const k = p.k, D = x1 - x0; k.g.set(SURF.SNOW, '#e6e8ee'); N.grid(k.g, k.lod ? 2 : Math.ceil(W / 6), k.lod ? 2 : 6, (i, j) => { const q = k.lod ? 2 : Math.ceil(W / 6), m = k.lod ? 2 : 6, x = W * i / q, d = D * j / m; return [x, .12 + (j && !k.lod ? (WA.noise2((S + x) * .11, d * .1, 3) - .5) * 1.1 : 0), -d]; }); });
  // boulder wall with its white wall on top. ground = height of its foot
  const wall = (p, side, x, S, W, H, { D = 5, faces = 'f', y = Q, white = true, seed = S, whole = false, batter = .3, size = 1.12, wh = 2.1, back = 0 } = {}) => p[side](x, y, S, W, () => { const k = p.k; N.rampart(k, { W, D, H, faces, y0: whole ? -1.4 - y : -.1, seed: seed % 89, size, batter }); if (white) { k.push().translate(0, H + .15, -.9 - back); WA.whiteWall(k, { W, seed: seed % 7, H: wh }); k.pop(); const n = Math.round(W / 6.5); for (let i = 0; i < n; i++) glow(k, W * (i + .5) / n, H + 1.3, 3.0, 5.2, 9.5, '#ffa04e'); } });      // lamps nobody sees may only be a general warmth: three metres before the wall they leave no spot on it
  // a fire at the foot of a wall; `wash` = the broad light it throws from the side of the water, so that the wall reads up to its top
  const fire = (p, side, x, S, o = {}) => p[side](x, Q + .12, S, 0, () => { N.fireBasket(p.k, 0, 0, 0, o); if (o.wash !== 0) glow(p.k, 0, 3.4, 3.2, o.wash ?? 16, 19, '#ff9a4a'); });
  // the town behind: cheap houses in rows, only their roofs, gables and windows count
  const behind = (p, side, S, W, x, seed) => { const k = p.k, lod = k.lod; k.lod = true; let q = 0, i = 0; while (q < W - 5) { const h = hash(i, 1, seed), w = 6.5 + 4.5 * hash(i, 2, seed), X = x + 11 * hash(i, 3, seed), f = h < .45 ? W => WA.machiya(k, { W, D: 9, seed: 20 + i + seed, storeys: 2 }) : h < .7 ? W => WA.minka(k, { W, D: 9, seed: i + seed }) : h < .88 ? W => WA.kura(k, { W: Math.min(W, 7), D: 9, seed: i }) : W => { k.lod = true; C.tower(k, { W: Math.min(W, 8), D: 7, tiers: 2, h: 3.2, seed: i, orn: 1 }); }; p[side](X, Q + .1 + 2.6 * hash(i, 4, seed) + (X - 30) * .09, S + q, w, f); if (h < .7) p[side](X, 0, S + q, w, W => glow(k, W / 2, 3.4, 2, 5, 9)); q += w + .8 + 4 * hash(i, 5, seed); i++; } k.lod = lod; };
  // a watch boat below a bastion: under its snow, with a basket of fire in the bow that lights the stones out of the water
  const watch = (p, side, S) => { p[side](12.5, 0, S, 0, () => { T.snowBoat(p.k, 0, 0, { yaw: HP, L: 5.4 }); N.fireBasket(p.k, side === 'L' ? -1.5 : 1.5, .5, 0, { h: .95, I: 13, R: 17 }); glow(p.k, 0, 3.2, 0, 13, 15, '#ff9a4a'); }); };
  // light of torches behind a parapet: it climbs the plaster above
  const up = (p, side, x, y, S, I = 10, r = 11) => p[side](x, y, S, 0, () => glow(p.k, 0, 0, 0, I, r, '#ff9f4e'));

  // ===== 1500..1556: between two walls ======================================================================================
  part(1500, 1556, 'a', p => { const { k, L, R } = p;
    bank(p, 'L', 1500, 32, { D: 8.6 }); wall(p, 'L', 22.4, 1498, 34, 8.4, { D: 12, faces: 'flr' }); field(p, 'L', 1500, 56, 27, 74);
    L(E + 4.6, Q + .2, 1509, 0, () => N.kamakura(k, 0, 0, 0, { r: 1.75, yaw: N.facing(k, .75) })); fire(p, 'L', 17.4, 1519); fire(p, 'L', 17.0, 1529.5, { I: 12, R: 15 });
    // left bastion: straight out of the water, tower on its corner
    wall(p, 'L', 17.0, 1532, 23, 11.4, { D: 14, faces: 'flr', y: 0, whole: true, white: false, batter: .29, size: 1.2 });
    L(18, 11.5, 1533, 12, () => C.tower(k, { W: 11.5, D: 9, tiers: 2, h: 3.3, seed: 3, axis: 'z', orn: 1 })); L(17.9, 11.55, 1545.4, 9.4, W => WA.whiteWall(k, { W, seed: 2 })); up(p, 'L', 16.6, 12, 1536, 9); up(p, 'L', 16.6, 12, 1542, 9); up(p, 'L', 20, 12, 1531.4, 9);
    // right: the longest and highest wall, fires at its foot
    bank(p, 'R', 1500, 46, { D: 6.6, seed: 1511 }); wall(p, 'R', 20.6, 1498, 48, 11.6, { D: 12, faces: 'flr', size: 1.25 });      // corners at both ends: from the second time on he sees them from the open snow in front (course.js)
    field(p, 'R', 1500, 56, 26, 74); for (const S of [1505, 1516, 1527.5, 1539]) fire(p, 'R', 16.7, S, { I: 11, R: 15 }); R(E + 3.9, Q + .15, 1533, 0, () => N.kamakura(k, 0, 0, 0, { r: 1.5, yaw: N.facing(k, .8) }));
    // P11, the join with the gorge: the rock of the ravine ends against a corner bastion of fitted stone that stands in the water, higher than the quay, with a thick round cap of snow; nothing of the bank behind it begins in the open
    wall(p, 'R', 12.9, 1494.6, 6.6, Q + 1.5, { D: 6, faces: 'flr', y: 0, whole: true, white: false, batter: .10, size: .82, seed: 1494 }); N.snowBank(k, [[12.6, .02, 6.6], [12.2, .0, 4], [12.4, .0, 1.5], [12.3, .0, -1.6], [12.7, .0, -5]], { r: .85, h: .30, seed: 6 }); R(14.4, Q + 1.62, 1497.4, 0, () => { if (!k.lod) WA.stoneLantern(k, 0, .2, 0, { h: 1.6 }); glow(k, 0, 1.3, .5, 3, 7, '#ffb25c'); });
    wall(p, 'L', 12.9, 1494.6, 6.6, Q + 1.5, { D: 6, faces: 'flr', y: 0, whole: true, white: false, batter: .10, size: .82, seed: 1495 }); N.snowBank(k, [[-12.7, .0, -5], [-12.3, .0, -1.6], [-12.4, .0, 1.5], [-12.2, .0, 4], [-12.6, .02, 6.6]], { r: .85, h: .30, seed: 7 }); L(14.4, Q + 1.62, 1497.4, 0, () => { if (!k.lod) WA.stoneLantern(k, 0, .2, 0, { h: 1.6 }); glow(k, 0, 1.3, .5, 3, 7, '#ffb25c'); });
    L(12.5, 0, 1523, 0, () => T.snowBoat(k, 0, 0, { yaw: HP + .05, L: 6 })); watch(p, 'L', 1541);
  }, (o, z) => {
    life.trees(o, { kind: 'pine', list: [[-25.5, 10.2, z(1505), 1.0], [-26, 10.2, z(1517), .85], [-24.6, 10.2, z(1527), 1.15], [-27, 11.6, z(1551), 1.0], [24.6, 13.4, z(1509), 1.05], [25, 13.4, z(1524), .9], [24.4, 13.4, z(1537), 1.1]], snow: .8, ropes: 1, seed: 11 });
    life.trees(o, { kind: 'pine', list: [[16.6, Q + .3, z(1548.6), .62]], snow: .8, ropes: 1, seed: 5 });
    life.people(o, { list: [[-15.7, Q + .15, z(1513), 2.4, { options: ['umbrella', 'scarf'], pose: 'hold' }], [-15.9, Q + .15, z(1525), 2.9, { options: ['lantern', 'hat', 'cape'], pose: 'hold' }], [16, Q + .15, z(1521), -2.7, { options: ['hat', 'cape', 'stick'], pose: 'stick', body: 1 }], [15.8, Q + .15, z(1535.5), -2.2, { options: ['umbrella'], pose: 'hold' }]], dress: 'winter', seed: 3, wave: .3 });
  });

  // ===== 1546..1604: right bastion, frozen moat, castle gate =================================================================
  part(1546, 1604, 'b', p => { const { k, L, R, F, s0 } = p;
    wall(p, 'R', 17.2, 1546, 15, 10.2, { D: 15, faces: 'flr', y: 0, whole: true, white: false, size: 1.2 }); R(18.1, 10.3, 1547, 13, () => C.tower(k, { W: 12.6, D: 10.5, tiers: 3, h: 3.4, seed: 12, axis: 'x', orn: 1.15, eave: 1.35 })); for (const S of [1545.6, 1551, 1557]) up(p, 'R', S < 1546 ? 21 : 16.7, 10.8, S, 10); watch(p, 'R', 1554);
    // the side moat: ice with blown snow, a red bridge over it
    { const nx = k.lod ? 12 : 38, nz = k.lod ? 4 : 15, X = i => -13.3 - 44 * Math.pow(i / nx, 1.35), Z = j => -(1552.5 - s0) - 28.5 * j / nz, w = (x, z) => WA.noise2(x * .16 + 3, z * .30, 5) * .7 + WA.noise2(x * .5, z * .9, 6) * .3, C = [0, 0, 0]; k.g.set(SURF.SNOW, '#fff', { rough: -.12 });      // dark ice where the wind has swept it, snow in long tongues between
      N.grid(k.g, nx, nz, (i, j) => { const x = X(nx - i), z = Z(j), q = w(x, z); return [x, .07 + .22 * Math.max(0, q - .47), z]; }, { uv: (i, j, p) => { const t = Math.max(0, Math.min(1, (w(p[0], p[2]) - .43) / .11)); C[0] = 44 + 190 * t; C[1] = 62 + 176 * t; C[2] = 84 + 162 * t; k.g._rgb = C; return [p[0], p[2]]; } }); k.g.tint('#fff').rough(0); }
    N.snowBank(k, [[-13.5, .0, -(1554 - s0)], [-13.7, .0, -(1560 - s0)], [-13.4, 0, -(1567 - s0)], [-13.7, 0, -(1575 - s0)]], { r: .8, h: .34 });
    k.push().translate(-23.4, -1.0, -(1566.6 - s0)).rotateY(HP).scale(.78, .78, .78); WA.archBridge(k, { crown: 8.2, end: 4.4, half: 13.9, B: 3.6, red: true, stairs: false, ground: 1.6 }); k.pop(); for (const q of [1557, 1563, 1570, 1576]) glow(k, -21.2, 5.6, -(q - s0), 2.6, 8, '#ffb45e');
    // castle gate: terrace with a face towards the ice, gate house set back, stairs of the bridge land in front of it
    wall(p, 'L', 17.3, 1578, 26, 7.3, { D: 60, faces: 'fl', y: 0, whole: true, white: false, batter: .12, size: 1.15 }); L(24.5, 7.45, 1584, 15, W => C.gateTower(k, { W, D: 6, seed: 2 })); F(-60, 7.45, 1579.2, 40, W => { k.push().translate(0, 0, 0); WA.whiteWall(k, { W: W - 1.4, seed: 4 }); k.pop(); }); for (let i = 0; i < 5; i++) { glow(k, -22 - i * 7, 3.2, -(1575.4 - s0), 9, 10, '#ff9f4e'); glow(k, -21.5 - i * 6, 8.5, -(1578.7 - s0), 3.6, 7, '#ffa04e'); } if (!k.lod) for (let i = 0; i < 6; i++) N.candle(k, -20 - i * 4.4, .1, -(1575.6 - s0), { r: .42, yaw: .3 });
    L(17.6, 7.4, 1579, 5, W => WA.whiteWall(k, { W, seed: 1 })); fire(p, 'L', 16.2, 1585.2, { I: 9, R: 13, wash: 13 }); L(18.4, 7.45, 1581.4, 0, () => N.fireBasket(k, 0, 0, 0, { I: 11, R: 14, h: 1.3 })); L(18.4, 7.45, 1601, 0, () => N.fireBasket(k, 0, 0, 0, { I: 11, R: 14, h: 1.3 })); L(20.6, .16, 1574.6, 0, () => N.fireBasket(k, 0, 0, 0, { I: 12, R: 15, h: 1.5 }));      // on the ice before the corner of the terrace: both its faces are lit, and one sees by what
    N.snowBank(k, [[-13.4, Q - .1, -(1580.2 - s0)], [-14.4, Q, -(1580.3 - s0)], [-15.6, Q, -(1580.1 - s0)], [-17.4, Q, -(1580.4 - s0)]], { r: 1.0, h: .95, seed: 4 }); bank(p, 'L', 1580, 24, { D: 3.4, step: 1.4, seed: 1580, path: [1.3, 2.3], drift: .3 });
    // town side: long gate of a samurai house, store houses
    bank(p, 'R', 1561, 43, { D: 6, seed: 1561, cluster: 6.2 }); R(19.6, Q, 1563, 20, W => T.nagayamon(k, { W, gate: .42, seed: 4 })); R(19.9, Q, 1584.2, 6.4, () => { WA.kura(k, { W: 6.4, D: 9, seed: 5 }); T.storeSide(k, 6.4, 9, 5.4, { seed: 5 }); }); R(21.2, Q, 1591.6, 6, () => { WA.kura(k, { W: 6, D: 8, H: 4.6, seed: 8, black: true }); T.storeSide(k, 6, 8, 4.6, { seed: 8, black: true }); }); R(18.6, Q, 1600.4, 0, () => T.hinomi(k, 0, 0, -1)); field(p, 'R', 1561, 43, 19, 74); field(p, 'L', 1580, 24, 24, 74, 7.35);
    up(p, 'R', 23.6, 7.2, 1582.6, 9, 9); up(p, 'R', 22, 4.2, 1583.2, 4, 6); up(p, 'R', 24.2, 5, 1590.9, 6, 7); if (!k.lod) { R(15.4, Q, 1566.4, 0, () => T.sledge(k, 0, 0, { yaw: .12, load: 'wood' })); R(17.6, Q, 1599.6, 0, () => T.snowman(k, 0, 0, { s: .9, yaw: -.8 })); } R(19.4, Q, 1584.4, 6, W => T.eavesLight(k, .8, W - .8, 3.0, .9, { n: 3 }));
    for (const S of [1567, 1579, 1590]) R(16.6, Q + .1, S, 0, () => WA.lampPost(k, 0, 0, 0, { kind: 'arm', h: 2.6 })); R(12.4, 0, 1571, 0, () => T.snowBoat(k, 0, 0, { yaw: HP - .06 }));
  }, (o, z) => {
    life.trees(o, { kind: 'pine', list: [[-21, 7.5, z(1581.5), .8], [-40, 7.6, z(1588), 1.1], [-52, 7.6, z(1584), 1.2], [24, Q + 1.8, z(1589), 1.1], [28, 10.4, z(1558), .9], [25, Q, z(1598.6), 1.15]], snow: .8, ropes: 1, seed: 21 });
    life.people(o, { list: [[-20.2, 7.55, z(1586.5), -1.57, { options: ['pole', 'hat'], body: 1, pose: 'stick' }], [-20.2, 7.55, z(1597), -1.57, { options: ['pole', 'hat'], body: 1, pose: 'stick' }], [15.9, Q + .15, z(1569), 1.9, { options: ['stick', 'hat', 'cape'], pose: 'stick', body: 1 }], [16.4, Q + .15, z(1575.6), 2.6, { options: ['umbrella'], pose: 'hold' }], [16.1, Q + .15, z(1576.6), 2.7, { options: ['child', 'scarf'], scale: .66 }], [16, Q + .15, z(1588), 2.9, { options: ['lantern', 'cape', 'hat'], pose: 'hold' }], [-15.1, Q + .12, z(1590), 2.8, { options: ['umbrella', 'scarf'], pose: 'hold' }]], dress: 'winter', seed: 7, wave: .3 });
  });

  // ===== 1604..1656: under the bridge; brewery and bath ======================================================================
  part(1604, 1656, 'c', p => { const { k, L, R, F, s0 } = p;
    F(0, 0, 1604, 0, () => WA.archBridge(k, { seed: 5 })); for (const x of [-9, -3, 3, 9]) glow(k, x, 9.6, -1.6, 4, 7, '#ffb45e');
    bank(p, 'L', 1604, 52, { D: 7.6, seed: 1604, cluster: 7, skip: [[0, 13]] }); wall(p, 'L', 17.3, 1604, 9, 7.3, { D: 8, faces: 'fr', y: 0, whole: true, white: false, batter: .12 }); wall(p, 'L', 21.2, 1613, 43, 4.6, { white: false, D: 4 }); field(p, 'L', 1604, 52, 25, 74, 5); L(21.9, Q + 4.75, 1613, 43, W => WA.whiteWall(k, { W, seed: 6, H: 1.5, holes: false }));
    L(17.4, Q, 1613, 10.5, W => T.stairs(k, { W, H: 5.75, D: 3, seed: 3 })); for (const S of [1626, 1634, 1647]) fire(p, 'L', 17.4, S, { I: 9, R: 13 }); if (!k.lod) for (const S of [1627.5, 1641]) L(16.9, Q + .3, S, 0, () => WA.stoneLantern(k, 0, 0, 0, { h: 1.9 }));
    bank(p, 'R', 1604, 52, { D: 6.2, seed: 1605, step: 1.9, skip: [[39, 52]] }); R(19.8, Q, 1620, 18, W => T.brewery(k, { W, seed: 3 })); R(20.4, Q, 1639.6, 10.5, W => WA.bathHouse(k, { W, seed: 4 })); R(20.6, Q, 1608, 9.4, W => WA.machiya(k, { W, D: 10, seed: 14, storeys: 2 })); R(19.6, Q, 1650.8, 5.2, W => { WA.minka(k, { W, D: 7, seed: 3 }); });
    R(20.6, Q, 1608, 9.4, W => T.eavesLight(k, .6, W - .6, 2.75, 1.15, { n: 5, red: 2 })); R(19.8, Q, 1620, 18, W => T.eavesLight(k, 1, W - 1, 3.0, 1.75, { n: 7, ink: 'wa-ink-sake' })); R(20.4, Q, 1639.6, 10.5, W => T.eavesLight(k, 1, W - 1, 2.8, 1.3, { n: 4, ink: 'wa-ink-naka' })); R(19.6, Q, 1650.8, 5.2, W => T.eavesLight(k, .6, W - .6, 2.5, 1.1, { n: 3 }));
    fire(p, 'R', 15.1, 1613.4, { I: 12, R: 14, h: 1.25, wash: 9 }); fire(p, 'R', 15.0, 1645.6, { I: 11, R: 13, h: 1.25, wash: 8 });
    if (!k.lod) { R(15.5, Q, 1626.6, 0, () => T.sledge(k, 0, 0, { yaw: -.10 })); R(17.8, Q, 1637.6, 0, () => T.snowman(k, 0, 0, { yaw: -.9 })); R(18.6, Q, 1617, 0, () => WA.barrelStack(k, 0, .2, 0, { n: 3, rows: 2 })); } for (const [S, w, h] of [[1606.6, 1.2, 1.1], [1618.7, 1.1, 1.25], [1638.7, 1.0, 1.1], [1650.3, 1.2, 1.2]]) N.snowBank(k, [[18.9, Q + .1, -(S - s0 - 1.3)], [19.4, Q + .1, -(S - s0 - .4)], [19.5, Q + .1, -(S - s0 + .4)], [19.0, Q + .1, -(S - s0 + 1.3)]], { r: w, h, seed: S | 0 });
    field(p, 'R', 1604, 52, 19, 74); up(p, 'R', 23.5, 7.4, 1606.6, 8, 9); up(p, 'R', 26, 6.5, 1618.8, 9, 10); for (const S of [1618.6, 1639]) R(16.4, Q + .1, S, 0, () => WA.lampPost(k, 0, 0, 0, { kind: 'arm', h: 2.7 }));
  }, (o, z) => {
    life.trees(o, { kind: 'pine', list: [[-24.5, 5.3, z(1618), .75], [-26, 5.3, z(1631), .95], [-24.4, 5.3, z(1652), .7]], snow: .8, ropes: 1, seed: 31 }); life.trees(o, { kind: 'bush', list: [[-19.6, Q + .3, z(1624), 1], [-19.4, Q + .3, z(1638), 1.2]], snow: .9, seed: 3 });
    life.smoke(o, [[25, 14.6, z(1626.5), 1.4]], { kind: 'steam' }); life.smoke(o, [[25.5, 10, z(1645), 1.8], [22, 7, z(1642), 1.2]], { kind: 'steam' });
    life.people(o, { x0: 14.7, x1: 18, y: Q + .13, z0: z(1622), z1: z(1650), count: 7, walk: .5, dress: 'winter', seed: 12, wave: .3 }); life.people(o, { list: [[16.3, Q + .16, z(1612.2), -2.2, { options: ['scarf', 'haori'], pose: 'fold' }], [16.4, Q + .16, z(1614.6), -.9, { options: ['hat', 'cape'], pose: 'hold' }], [16.2, Q + .16, z(1646.6), -.8, { options: ['child', 'scarf'], scale: .66 }], [-15.6, Q + .13, z(1630), 2.7, { options: ['stick', 'hat', 'cape'], pose: 'stick', body: 1 }], [-16.2, Q + .13, z(1644), 3.0, { options: ['umbrella', 'lantern'], pose: 'hold' }]], dress: 'winter', seed: 6 });
    life.boats(o, { list: [[12, z(1633), 0, 'goods', { speed: 0 }]] });
  });

  // ===== 1656..1700: the square of the snow huts ==============================================================================
  part(1656, 1700, 'd', p => { const { k, L, R, s0 } = p;
    bank(p, 'L', 1656, 44, { D: 7.6, seed: 1656 }); wall(p, 'L', 21.2, 1656, 36, 4.6, { white: false, D: 4 }); L(21.9, Q + 4.75, 1656, 36, W => WA.whiteWall(k, { W, seed: 6, H: 1.5, holes: false })); field(p, 'L', 1656, 44, 25, 74, 3); for (const S of [1661, 1675, 1688]) fire(p, 'L', 17.4, S, { I: 9, R: 13 });
    bank(p, 'R', 1656, 44, { D: 14, seed: 1657, path: [1.4, 5], drift: .3, step: 1.3 }); field(p, 'R', 1656, 44, 27, 74);
    for (const [S, x, r, t] of [[1661, 19.2, 1.9, .7], [1666.5, 23.4, 1.7, .5], [1670.4, 18.6, 1.55, .9], [1676, 22.6, 2.0, .6], [1681.5, 18.9, 1.8, .8], [1686, 24, 1.6, .5]]) R(x, Q + .2, S, 0, () => N.kamakura(k, 0, 0, 0, { r, yaw: N.facing(k, t), seed: S % 7 | 0 })); if (!k.lod) for (let i = 0; i < 22; i++) R(17 + 9.5 * hash(i, 1, 5), Q + .28, 1658.5 + 30 * (i + hash(i, 2, 5)) / 22, 0, () => N.candle(k, 0, 0, 0, { r: .26 + .1 * hash(i, 3, 5), yaw: N.facing(k, .7) }));
    // houses round the square stand back, a rope of lanterns over the canal
    R(29, Q, 1656, 12, W => WA.machiya(k, { W, D: 10, seed: 23, storeys: 2 })); R(30, Q, 1669, 8, W => WA.minka(k, { W, D: 8, seed: 5 })); R(28.6, Q, 1678.6, 7, W => { WA.kura(k, { W, D: 9, seed: 2 }); T.storeSide(k, W, 9, 5.4, { seed: 2 }); }); R(30, Q, 1687, 9, W => WA.minka(k, { W, D: 9, seed: 9 }));
    k.push().translate(0, 0, -(1667 - s0)); WA.festoon(k, { x: 14.6, h: 15, sag: 2.6, n: 16, flags: false }); k.pop(); R(17.2, Q + .15, 1675, 0, () => WA.bench(k, 0, 0, 0, { yaw: 0 })); if (!k.lod) { R(20.6, Q, 1664, 0, () => T.snowman(k, 0, 0, { s: 1.15, yaw: -.8 })); R(16.2, Q, 1690.4, 0, () => T.sledge(k, 0, 0, { yaw: .2, load: 'wood' })); } R(29, Q, 1656, 12, W => T.eavesLight(k, .8, W - .8, 2.75, 1.15, { n: 6, red: 2 })); R(30, Q, 1669, 8, W => T.eavesLight(k, 1, W - 1, 2.4, 1.0, { n: 3 })); R(30, Q, 1687, 9, W => T.eavesLight(k, 1, W - 1, 2.4, 1.0, { n: 3 }));
  }, (o, z) => {
    life.people(o, { list: [[17.6, Q + .2, z(1663.5), 1.6, { options: ['child', 'scarf'], scale: .62, pose: 'wave' }], [17.2, Q + .2, z(1664.6), 1.4, { options: ['child', 'cape'], scale: .68 }], [16.6, Q + .2, z(1668), 1.2, { options: ['scarf', 'haori'], pose: 'fold' }], [20.6, Q + .2, z(1673), 2.0, { options: ['umbrella'], pose: 'hold' }], [17.4, Q + .2, z(1678.4), 1.6, { options: ['lantern', 'hat'], pose: 'hold' }], [16.4, Q + .2, z(1684), 1.7, { options: ['child', 'scarf'], scale: .6, pose: 'wave' }], [16.9, Q + .2, z(1685), 1.6, { options: ['hat', 'cape', 'stick'], pose: 'stick', body: 1 }], [15.5, Q + .16, z(1658), 2.9, { options: ['umbrella', 'scarf'], pose: 'hold' }], [-15.9, Q + .13, z(1668), 2.8, { options: ['lantern', 'cape', 'hat'], pose: 'hold' }], [-16.3, Q + .13, z(1682), 2.6, { options: ['stick', 'hat', 'cape'], pose: 'stick', body: 1 }]], dress: 'winter', seed: 15, wave: .5 });
    life.trees(o, { kind: 'pine', list: [[-25, 4.6, z(1664), .7], [-26, 4.6, z(1680), .8], [27, Q, z(1692), 1.1], [25.5, Q, z(1657.4), .9]], snow: .8, ropes: 1, seed: 41 }); life.animals?.(o, { kind: 'dog', list: [[16.2, Q + .2, z(1671.5), .6]], seed: 2 });
  });

  // ===== 1700..1750: at the foot of the keep; the quiet garden =================================================================
  part(1692, 1750, 'e', p => { const { k, L, R, s0 } = p;
    bank(p, 'L', 1700, 50, { D: 9.5, seed: 1700, step: 1.25 }); field(p, 'L', 1692, 58, 22, 80); for (const S of [1696, 1706, 1716, 1726, 1737]) L(18.6, Q + .2, S, 0, () => N.fireBasket(k, 0, 0, 0, { I: 14, R: 17, h: 1.7, size: 1.2 }));
    bank(p, 'R', 1700, 38, { D: 12, seed: 1701, path: [1.4, 2.8], drift: .2, cluster: 7.5 }); field(p, 'R', 1692, 46, 25, 74); R(15.6, Q + .2, 1700, 37, W => { if (!k.lod) WA.fence(k, 0, W, 0, 0, { h: .95, style: 'poles' }); }); R(23.6, Q + .2, 1700, 38, W => { WA.wall(k.g, 0, W, 0, 1.9, 0, SURF.PLASTER, '#e6dfd2', { lod: k.lod }); WA.roof(k, { W, D: .5, y: 1.9, eave: .4, pitch: .5, cover: 'hon', layers: 2, wood: '#5a4a3e' }); });
    T.plum(k, 17.6, Q + .1, -(1709 - s0), { s: 1.35, seed: 4, lean: .4 }); T.plum(k, 20.6, Q + .1, -(1717 - s0), { s: 1.0, seed: 9, lean: -.6 }); R(20.4, Q + .5, 1721.4, 6, () => WA.teaHouse(k, { W: 6, D: 4.6, y0: -.5, f: .4, seed: 2 })); R(17.8, Q + .1, 1705, 0, () => WA.stoneLantern(k, 0, 0, 0, { h: 1.8 })); R(18, Q + .1, 1719.6, 0, () => WA.stoneLantern(k, 0, 0, 0, { h: 1.5 })); if (!k.lod) for (let i = 0; i < 9; i++) R(16.8 + 4 * hash(i, 1, 8), Q + .3, 1702 + 3.9 * i, 0, () => N.candle(k, 0, 0, 0, { r: .27, yaw: N.facing(k, .8) }));
    // bamboo bowed over the water: he runs under it
    R(15.6, Q, 1725, 12, () => { const B = []; for (let i = 0; i < 13; i++) B.push([.5 + 11 * hash(i, 1, 3), 0, -.2 - 3 * hash(i, 2, 3), 18 + 7 * hash(i, 3, 3), (hash(i, 4, 3) - .5) * .8, 1.25 + .45 * hash(i, 5, 3)]); T.bamboo(k, B); });
  }, (o, z) => {
    life.birds?.(o, { kind: 'crow', from: [-70, z(1735)], to: [30, z(1700)], y: 37, count: 9, speed: 5, seed: 4 });
    life.people(o, { list: [[-15.8, Q + .13, z(1704), 1.5, { options: ['pole', 'hat'], body: 1, pose: 'stick' }], [-15.8, Q + .13, z(1712), 1.5, { options: ['pole', 'hat'], body: 1, pose: 'stick' }], [-15.8, Q + .13, z(1721), 1.5, { options: ['pole', 'hat'], body: 1, pose: 'stick' }], [-16.4, Q + .13, z(1733), 2.8, { options: ['umbrella', 'lantern'], pose: 'hold' }], [16.7, Q + .2, z(1713), 1.4, { options: ['umbrella'], pose: 'hold' }]], dress: 'winter', seed: 19, wave: .1 });
    life.trees(o, { kind: 'pine', list: [[-21, Q + .2, z(1744.5), 1.05], [23, Q, z(1735.5), .95]], snow: .8, ropes: 1, seed: 51 }); life.trees(o, { kind: 'bush', list: [[18.4, Q + .1, z(1703), 1.1], [21, Q + .1, z(1711.6), 1.3], [18, Q + .1, z(1726), 1]], snow: .9, seed: 8 });
  });
  part(1600, 1700, 'back', p => { behind(p, 'R', 1604, 50, 40, 3); behind(p, 'R', 1602, 96, 58, 5); behind(p, 'R', 1656, 44, 46, 8); }, null, { farLod: false, far: 420, cast: false, noMirror: true });
  part(1700, 1796, 'back2', p => { behind(p, 'R', 1700, 60, 38, 11); behind(p, 'R', 1702, 92, 56, 13); behind(p, 'L', 1752, 42, 38, 17); behind(p, 'L', 1758, 36, 55, 19); }, null, { farLod: false, far: 420, cast: false, noMirror: true });
  part(1690, 1756, 'keep', p => p.F(-44, .2, 1717, 0, () => { p.k.rotateY(.30); C.keepGroup(p.k); }), null, { lodDist: 260, far: 900, behind: 30 });

  // ===== 1738..1800: last walls, the house over the water =======================================================================
  part(1738, 1800, 'f', p => { const { k, L, R, F } = p;
    wall(p, 'R', 17.0, 1739, 24, 9.4, { D: 13, faces: 'flr', y: 0, whole: true, white: false, size: 1.2 }); R(17.8, 9.5, 1740, 11, () => C.tower(k, { W: 10.6, D: 8.6, tiers: 2, h: 3.2, seed: 31, axis: 'z', orn: 1 })); R(17.9, 9.55, 1751.4, 11, W => WA.whiteWall(k, { W, seed: 3 })); for (const S of [1738.6, 1743, 1749]) up(p, 'R', S < 1739 ? 20 : 16.5, 10, S, 9); watch(p, 'R', 1749);
    // where the castle ends on the left: last corner of the wall with a small tower, it closes the view behind the keep
    wall(p, 'L', 25.4, 1742, 9.5, 8.8, { D: 34, faces: 'fl', white: false, seed: 1742 }); L(26.2, Q + 8.9, 1742.8, 9, () => C.tower(k, { W: 8.6, D: 8, tiers: 2, h: 3.0, seed: 44, axis: 'x', orn: .9 })); F(-59, Q + 8.9, 1742.4, 24, W => WA.whiteWall(k, { W, seed: 5 })); up(p, 'L', 29, Q + 9.4, 1741.2, 9); up(p, 'L', 24.6, Q + 9.4, 1746, 8); up(p, 'L', 32, 4, 1739.4, 14, 13); up(p, 'L', 40, 4.5, 1739.4, 12, 12); L(22.3, Q + .2, 1740.6, 0, () => N.fireBasket(k, 0, 0, 0, { I: 14, R: 17, h: 1.5 }));
    bank(p, 'R', 1763, 33, { D: 6, seed: 1763, step: 1.9 }); R(19.8, Q, 1764, 13, W => WA.machiya(k, { W, D: 10, seed: 31, storeys: 2 })); R(20.2, Q, 1777.6, 8, W => { WA.kura(k, { W, D: 9, seed: 6 }); T.storeSide(k, W, 9, 5.4, { seed: 6 }); }); R(19.8, Q, 1764, 13, W => T.eavesLight(k, .8, W - .8, 2.75, 1.15, { n: 6, red: 3 })); fire(p, 'R', 15.1, 1780.6, { I: 11, R: 13, h: 1.25, wash: 8 }); if (!k.lod) R(15.5, Q, 1768.4, 0, () => T.sledge(k, 0, 0, { yaw: .1 })); field(p, 'R', 1750, 50, 20, 74); R(16.5, Q + .1, 1776.4, 0, () => WA.lampPost(k, 0, 0, 0, { kind: 'arm', h: 2.6 }));
    bank(p, 'L', 1750, 46, { D: 6, seed: 1750, cluster: 5.6 }); L(19.8, Q, 1752, 19, W => T.nagayamon(k, { W, gate: .6, seed: 8 })); L(20, Q, 1772, 7, W => WA.kura(k, { W, D: 9, seed: 12, black: true })); L(19.6, Q, 1779.8, 7, W => WA.machiya(k, { W, D: 9, seed: 41, storeys: 2 })); field(p, 'L', 1750, 50, 20, 74); fire(p, 'L', 16.8, 1750.6); L(16.6, Q + .1, 1771.4, 0, () => WA.lampPost(k, 0, 0, 0, { kind: 'arm', h: 2.6 })); L(12.4, 0, 1758, 0, () => T.snowBoat(k, 0, 0, { yaw: HP }));
    // the last houses before the gate are inhabited too: a fire in front of the dark store house, lanterns under the eaves, somebody has built a snowman
    fire(p, 'L', 15.1, 1770.2, { I: 11, R: 13, h: 1.25, wash: 8 }); L(19.6, Q, 1779.8, 7, W => T.eavesLight(k, .7, W - .7, 2.75, 1.15, { n: 4, red: 2 })); if (!k.lod) { L(16.0, Q, 1775.2, 0, () => T.snowman(k, 0, 0, { s: .9, yaw: .3, seed: 5 })); L(15.6, Q, 1761.5, 0, () => T.sledge(k, 0, 0, { yaw: -.12, seed: 4 })); }
  }, (o, z) => {
    life.trees(o, { kind: 'pine', list: [[24, 9.8, z(1757), 1.0], [-25, Q, z(1750), 1.2], [25, Q, z(1787), 1.0]], snow: .8, ropes: 1, seed: 61 });
    life.people(o, { x0: -18, x1: -14.8, y: Q + .13, z0: z(1754), z1: z(1786), count: 6, walk: .6, dress: 'winter', seed: 22, wave: .3 }); life.people(o, { x0: 14.8, x1: 18, y: Q + .13, z0: z(1766), z1: z(1786), count: 6, walk: .5, dress: 'winter', seed: 23, wave: .3 });
  });
  part(1788, 1800, 'gate', p => p.F(0, 0, 1790, 0, () => C.waterHouse(p.k)), null, { lodDist: 170, far: 420 });

  const out = { postUpdate() { lights(ctx).see(course.flow()); }, stats, ms: 0 }; out.ms = Math.round(performance.now() - t0); N.forget(); if (ctx.params.get('castlelog')) console.warn('castle', out.ms, 'ms', lights(ctx).n, 'sprites', JSON.stringify(stats)); return out;
}
const HP = Math.PI / 2;
