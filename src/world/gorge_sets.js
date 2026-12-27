// What people built in the gorge, all of it by hand for this place: two rope bridges, the tea house on stilts, the pavilion on its crag, a village on the far slope; and who lives there.
import * as WA from './wa.js';
import { groundY } from './gorge_land.js';
import { signUV, signAspect } from './signs.js';
import './gorge_signs.js';
import { stoneBridge, STONE, GUTTERS, FOLK, DECK } from './gorge_stone.js';
const { SURF, TINT, bar } = WA;

// free standing crags. clear: nothing of them comes nearer to the axis than this up to 11 m above the water
export const CRAGS = [
  { x: -23, S: 1184, top: 22, r0: 16, r1: 8, lean: [2.5, -1], seed: 3, clear: 9.6 }, { x: 21, S: 1179, top: 13, r0: 13, r1: 7, lean: [-1.5, 1], seed: 7, clear: 9.8 },
  { x: -35, S: 1316, top: 15.4, r0: 16, r1: 7.6, seed: 11, rough: .3 }, { x: 58, S: 1146, top: 0, r0: 9, r1: 3.4, lean: [2, 0], seed: 5 }, { x: -60, S: 1262, top: -4, r0: 10, r1: 4, seed: 9 },
  { x: -19.5, S: 1404, top: 15, r0: 13, r1: 6.5, lean: [1, 0], seed: 13, clear: 9.8 }, { x: 24, S: 1401, top: 25, r0: 17, r1: 8.5, lean: [-4, 1], seed: 17, clear: 9.6 },
  { x: 41, S: 1352, top: 4, r0: 10, r1: 4.2, seed: 21 }, { x: -44, S: 1112, top: 4, r0: 12, r1: 4.5, lean: [2, 0], seed: 19 },
  { x: -18, S: 1484, top: 19, r0: 11, r1: 5, lean: [1.5, 0], seed: 43, clear: 9.8 }, { x: 18, S: 1489, top: 12.5, r0: 10, r1: 4.6, lean: [-1, 0], seed: 45, clear: 9.8 },
  // smaller ones lean against the great ones: without them the gates look like tree stumps
  { x: -34, S: 1191, top: 30, r0: 10, r1: 3, lean: [2, 0], seed: 31 }, { x: 32, S: 1171, top: 6, r0: 9, r1: 3.2, seed: 33 }, { x: -29.5, S: 1396, top: 21, r0: 9, r1: 3.2, lean: [1, 0], seed: 35 }, { x: 35, S: 1409, top: 17, r0: 10, r1: 4, seed: 37 }, { x: 18.5, S: 1391, top: 12, r0: 7, r1: 2.6, lean: [.5, 0], seed: 39, clear: 10 }, { x: -46, S: 1321, top: 8, r0: 9, r1: 4, seed: 41 },
  // a lonely tooth close to the water carries the great maple that leans over the boats (MOMIJI)
  { x: 19.4, S: 1356, top: 8.4, r0: 11, r1: 4.6, lean: [-1.2, 0], seed: 53, clear: 10.4, bare: true },
];
// the natural bridge: he runs under it and behind it the great bay opens. [x, y, half thickness, half width along the canal]
export const ARCH = { S: 1224, seed: 4, P: [[-30, -44, 7, 9], [-24.5, -24, 6, 8], [-19.4, -5, 4.8, 7], [-15.4, 7, 3.6, 5.8], [-9.6, 14.6, 2.9, 5.0], [-1.6, 17.6, 2.3, 4.2], [6.8, 16.6, 2.5, 4.4], [13.6, 10.6, 3.2, 5.4], [17.6, -1, 4.6, 6.6], [23, -22, 6, 8], [28, -44, 7, 9]] };
export const MOMIJI = [16.6, 7.6, 1356, 1.72];
// roofed platforms beside the walkway where one rests and looks. W along the canal
export const BAYS = [{ side: 1, S: 1212, W: 5.4, cover: 'shingle', form: 'irimoya' }, { side: -1, S: 1296, W: 4.6, cover: 'bronze', form: 'hogyo' }, { side: -1, S: 1420, W: 5.4, cover: 'thatch', form: 'yosemune' }, { side: 1, S: 1448, W: 4.2, cover: 'shingle', form: 'hogyo' }];
function bay(k, { W, cover, form, S }) { // front = edge of the walkway, open; the depth hangs over the gorge on struts
  const g = k.g, D = 3.0, wood = '#7d5a46'; g.set(SURF.WOOD_DECK, '#b8a28c').box(-.1, -.14, -D, W + .1, 0, .06, { skip: '-y' }); g.set(SURF.WOOD_BEAM, '#8f7a67'); for (const x of [.15, W / 2, W - .15]) { bar(g, [x, -.25, .1], [x, -.25, -D - .3], .2, .24); bar(g, [x, -2.6, .3], [x, -.3, -D * .85], .16, .2, { ends: 0 }); }
  g.set(SURF.VERMILION, TINT.red); const H = 2.45, P = [[.1, -.02], [W - .1, -.02], [.1, -D + .12], [W - .1, -D + .12]]; for (const [x, z] of P) g.cyl([x, 0, z], [x, H, z], .1, .09, k.lod ? 5 : 9, { caps: false }); g.set(SURF.WOOD_BEAM, wood); for (const z of [-.02, -D + .12]) bar(g, [-.2, H - .12, z], [W + .2, H - .12, z], .13, .2); for (const x of [.1, W - .1]) bar(g, [x, H - .12, .2], [x, H - .12, -D - .1], .13, .2);
  WA.railing(k, .1, W - .1, 0, -D + .12, { h: .85, style: 'red', caps: true, post: 1.4 }); for (const x of [.1, W - .1]) { k.push().translate(x, 0, 0).rotateY(HALF); WA.railing(k, 0, D - .12, 0, 0, { h: .85, style: 'red', caps: false, post: 1.4 }); k.pop(); }
  WA.roof(k, { form, W, D, y: H, eave: .75, pitch: cover === 'thatch' ? .8 : .55, sag: .16, lift: cover === 'thatch' ? 0 : .22, cover, wood, seed: S, finial: .5, crest: 'wave' }); g.set(SURF.WOOD_DECK, '#a08672').box(.5, .36, -D + .5, W - .5, .44, -D + .95); g.set(SURF.FABRIC ?? SURF.STRAW, '#b3261c').box(.7, .44, -D + .46, W - .7, .465, -D + .99, { skip: '-y' });
  WA.lantern(k, W / 2, H - .2, -.2, { kind: 'round', r: .24, col: '#ffb060' }); if (!k.lod) WA.lantern(k, .35, H - .2, -D + .5, { kind: 'long', r: .13, col: '#ffcf8a' }); }
const HALF = Math.PI / 2, at = (ctx, S, name, L, build, o = {}) => nearShade(WA.chunk(ctx, { s0: S, s1: S + L, name, lodDist: 170, tileDist: 60, lamp: 2, far: 620, behind: 20, ...o, build }));
// small things leave no shadow in the two maps of the far hills: that saves them two draw calls per picture
export function nearShade(c) { const f = c?.object.userData.cast; if (f) c.object.userData.cast = (a, b, lean, zMid) => zMid > 1e8 ? f(-1e7, -1e7 - 1, 0, zMid) : f(a, b, lean, zMid); return c; }

// two storeys of open woodwork under curved tiled roofs, four or five metres wide: one climbs up here to look at the mountain
function pavilion(k) {
  const g = k.g, W = 5.2, H = 2.75, w2 = 3.1, wood = '#6f4a38'; g.set(SURF.RAMPART, '#d8d2c6'); for (const [x0, x1, z] of [[-1.5, W + 1.5, 1.5]]) { g.box(x0, -3.2, -W - 1.5, x1, 0, z, { skip: '-y', aoY: [.5, 1] }); } g.set(SURF.STONE_CUT, '#cbc5b8').box(-1.6, -.02, -W - 1.6, W + 1.6, .16, 1.6, { skip: '-y' });
  const posts = (x0, x1, z0, z1, y0, y1, r, n) => { for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) if (i === 0 || j === 0 || i === n || j === n) g.cyl([x0 + (x1 - x0) * i / n, y0, z0 + (z1 - z0) * j / n], [x0 + (x1 - x0) * i / n, y1, z0 + (z1 - z0) * j / n], r, r * .95, k.lod ? 5 : 9, { caps: false }); };
  g.set(SURF.VERMILION, '#b8402a'); posts(0, W, 0, -W, .16, H, .13, 3); g.set(SURF.WOOD_DECK, '#b59a80').box(-.5, .30, -W - .5, W + .5, .42, .5); g.set(SURF.WOOD_BEAM, wood); for (const z of [0, -W]) { bar(g, [-.4, H - .15, z], [W + .4, H - .15, z], .16, .24); bar(g, [z ? W : 0, H - .15, .4], [z ? W : 0, H - .15, -W - .4], .16, .24); }
  for (const f of 'frbl') { k.push(); if (f === 'r') k.translate(W, 0, 0).rotateY(Math.PI / 2); if (f === 'b') k.translate(W, 0, -W).rotateY(Math.PI); if (f === 'l') k.translate(0, 0, -W).rotateY(-Math.PI / 2); WA.railing(k, -.42, f === 'f' ? 1.5 : W + .42, .42, .42, { h: .72, style: 'red', caps: true, post: 1.5 }); if (f === 'f') WA.railing(k, W - 1.5, W + .42, .42, .42, { h: .72, style: 'red', caps: true, post: 1.5 }); k.pop(); }
  WA.skirt(k, { W, D: W, y: H, eave: 1.25, inset: (W - w2) / 2, pitch: .52, lift: .42, cover: 'hon', wood, seed: 3 }); const y2 = H + 1.15; k.push().translate((W - w2) / 2, y2, -(W - w2) / 2); g.set(SURF.PLASTER, '#efe6d6').box(.05, -.6, -w2 + .05, w2 - .05, 1.5, -.05, { skip: '-y,+y' }); g.set(SURF.VERMILION, '#b8402a'); posts(0, w2, 0, -w2, -.6, 1.6, .10, 2);
  for (const z of [.02, null]) if (z !== null) for (const x of [.35, 1.75]) WA.shoji(k, x, .25, x + 1, 1.25, z, { wood, seed: 7 + x, n: 2 }); WA.roof(k, { form: 'hogyo', W: w2, D: w2, y: 1.6, eave: 1.15, pitch: .74, sag: .22, lift: .5, cover: 'hon', wood, seed: 4, finial: 1.15, gold: true, crest: 'wave' }); k.pop();
  for (const x of [.4, W - .4]) WA.lantern(k, x, H - .25, .35, { kind: 'long', r: .2, col: '#ffb45e' }); WA.stoneLantern(k, -1.0, .16, .9, { h: 1.7 });
}
// the tea garden behind the tea house: clipped hedges in long rows that follow the slope, dry stone walls between the terraces, a path up through the middle. S along the canal, X distance from the axis
export const TEA = { S0: 1230, S1: 1292, X0: 40, X1: 84 };
function teaField(k) {
  const g = k.g, { S0, S1, X0, X1 } = TEA, step = k.lod ? 6 : 2.6; let row = 0; for (let X = X0; X < X1; X += 1.75, row++) { const wall = row % 5 === 4; for (const [a, b] of [[S0 + 1 + 3 * WA.hash(row, 1, 5), 1259.6], [1262, S1 - 1 - 4 * WA.hash(row, 2, 5)]]) { const n = Math.max(2, Math.round((b - a) / step)); let pr = null;
      for (let i = 0; i <= n; i++) { const S = a + (b - a) * i / n, x = X + .5 * Math.sin(S * .07 + 1) + .12 * WA.hash(i, row, 7), y = groundY(1, S, x), z = -(S - S0), end = i && i < n ? 1 : .55, w = (.70 + .10 * WA.hash(i, row, 8)) * end, h = (.82 + .14 * WA.hash(i, row, 9)) * end, r = [];
        if (wall) { g.set(SURF.RAMPART, '#a89f92', { ao: .8 }); for (const [dx, dy, nx, ny, ao] of [[-.55, -.5, -1, .1, .5], [-.45, .75, -1, .2, 1], [-.4, .82, 0, 1, 1], [.5, .85, 0, 1, 1]]) { g.ao(ao); r.push(g.v(x + dx, y + dy, z, nx, ny, 0, S, dy + dx * .5)); } }
        else { g.set(SURF.MOSS, WA.shade('#a9c46a', .72 + .34 * WA.hash(i >> 1, row, 6))); for (const [dx, dy, nx, ny, ao] of [[-1, -.15, -.95, .1, .28], [-.92, .62, -.8, .6, .9], [-.35, 1, -.2, 1, 1], [.35, 1, .2, 1, 1], [.92, .62, .8, .6, .9], [1, -.15, .95, .1, .28]]) { g.ao(ao); r.push(g.v(x + dx * w, y + dy * h, z, nx, ny, 0, S, dx * w + dy * h)); } }
        if (pr) for (let j = 0; j < r.length - 1; j++) g.tri(pr[j], r[j], r[j + 1]).tri(pr[j], r[j + 1], pr[j + 1]); pr = r; } } }
  // the path: stone steps, a lamp at its foot, a little shed for the baskets
  g.set(SURF.STONE_CUT, '#b9b0a2'); for (let X = X0 - 1; X < X1 - 2; X += k.lod ? 2.4 : .8) { const y = groundY(1, 1260.8, X); g.box(X, y - .3, -(1261.5 - S0), X + (k.lod ? 2.4 : .72), y + .12, -(1260.1 - S0), { skip: '-y' }); }
  WA.lampPost(k, X0 - 1.2, groundY(1, 1259.4, X0 - 1.2), -(1259.4 - S0), { kind: 'andon', h: 1.8 }); k.at('R', 64, groundY(1, 1240, 66) - .2, 8, 4, () => WA.minka(k, { W: 4, D: 3.4, seed: 21, cover: 'thatch', porch: false }));
}
// smooth pines as on an ink painting stand on ledges: life.trees near the runner, nothing here

export function sets(ctx) {
  // --- the great stone bridge and what falls from it
  at(ctx, STONE.S - 3, 'gorge-stone', 10, k => { k.push().translate(0, 0, -3); stoneBridge(k); k.pop(); }, { tileDist: 60, lodDist: 150 });
  // --- rope bridges. Their lowest point is above y 10.9 where the canal passes below
  at(ctx, 1186, 'gorge-bridge', 30, k => { WA.ropeBridge(k, [-19, 19.6, -2], [47.5, 14.6, -26], { sag: 2.6, w: 1.4, seed: 4 }); }, { tileDist: 90 });
  at(ctx, 1314, 'gorge-bridge2', 24, k => { WA.ropeBridge(k, [-28, 15.4, -4], [52, 14.4, -14], { sag: 3.0, w: 1.4, seed: 9 }); const g = k.g; g.set(SURF.WOOD_BEAM, '#8b7768'); }, { tileDist: 90 });
  for (const b of BAYS) at(ctx, b.S - 1, 'gorge-bay', b.W + 2, k => k.at(b.side > 0 ? 'R' : 'L', b.side * 9.02, .30, 1, b.W, () => bay(k, b)));
  for (const [S, x, n, h] of [[1084, 8.55, 'gorge-name', 2.7], [1152, -8.55, 'gorge-deep', 2.4], [1243, 8.55, 'gorge-tea', 2.3]]) at(ctx, S, 'gorge-board', 1, k => board(k, x, .30, -.5, n, h), { cast: false, far: 200 });
  // --- pavilion on its crag
  at(ctx, 1308, 'gorge-pavilion', 14, k => { k.push().translate(-37.4, 13.9, -5.2).rotateY(.32); pavilion(k); k.pop(); });
  // --- tea house on stilts over the edge, right side, its lamps already burning in the shade of the slope
  at(ctx, 1262, 'gorge-tea', 24, k => { const y = 3.0; k.at('R', 23.6, y, 7, 8.4, () => { WA.teaHouse(k, { W: 8.4, D: 5.4, f: 1.5, y0: -19, seed: 5, form: 'irimoya', cover: 'thatch', wear: .7 }); });
    k.at('R', 30.4, y + 1.3, 2, 5.6, () => { WA.minka(k, { W: 7.4, D: 5, seed: 8, cover: 'shingle', porch: false }); }); const g = k.g; g.set(SURF.WOOD_DECK, '#a8937e').box(28.6, y + 1.38, -17.5, 34, y + 1.5, -5, { skip: '-y' }); g.set(SURF.WOOD_BEAM, '#7d6a5a'); for (const z of [-5.4, -11, -17]) for (const x of [28.9, 31.4]) g.cyl([x, -8, z], [x, y + 1.4, z], .13, .12, 6, { caps: false });
    if (!k.lod) { WA.bench(k, 29.6, y + 1.5, -16.2, { umbrella: true }); WA.pot(k, 29.2, y + 1.5, -6, {}); WA.hangingBoard && 0; } WA.lampPost(k, 29.2, y + 1.5, -17.2, { kind: 'andon', h: 1.9 }); });
  at(ctx, TEA.S0, 'gorge-teafield', TEA.S1 - TEA.S0, teaField, { cast: false, lodDist: 110, tileDist: 1, lamp: 2.4 });
  // --- a village on the slope in the haze: thatched roofs, a storehouse, lights in the windows
  at(ctx, 1392, 'gorge-village', 60, k => { const S = 1392, L = [[66, 8, 12.6, 'minka', 1], [84, 20, 11, 'minka', 2], [70, 30, 7, 'kura', 3], [98, 6, 12, 'minka', 4], [92, 36, 12, 'minka', 5], [116, 24, 11, 'minka', 6]], old = k.lod; k.lod = true; for (const [x, s, W, kind, seed] of L) { const y = Math.max(groundY(1, S + s + W / 2, x), groundY(1, S + s + W / 2, x + 7)) - .4; k.at('R', x, y, s, W, () => { k.g.set(SURF.STONE_CUT, '#b9b2a4').box(-.4, -5, -8.4, W + .4, .02, .6, { skip: '-y' }); WA[kind](k, { W, D: 8, seed }); }); } k.lod = old; }, { lodDist: 60, tileDist: 1, lamp: 3, cast: false });
}
// a board on two posts under a little roof, reading towards the runner
function board(k, x, y, z, name, h = 1.9) { const g = k.g, w = h * signAspect(name); g.set(SURF.WOOD_BEAM, '#7d6655'); for (const d of [-1, 1]) bar(g, [x + d * (w / 2 + .05), y, z], [x + d * (w / 2 + .05), y + h + .75, z], .1, .1, { ends: 0 }); g.set(SURF.WOOD_CEDAR, '#c9ad84').box(x - w / 2, y + .5, z - .05, x + w / 2, y + .5 + h, z + .01, { skip: '+z' }); g.set(SURF.SIGN, '#fff', { emit: .22 }).quad([x - w / 2, y + .5, z + .012], [x + w / 2, y + .5, z + .012], [x + w / 2, y + .5 + h, z + .012], [x - w / 2, y + .5 + h, z + .012], { uv: signUV(name) });
  k.push().translate(x - w / 2 - .12, 0, z + .12); WA.roof(k, { form: 'kirizuma', W: w + .24, D: .26, y: y + h + .66, eave: .16, verge: .1, pitch: .5, sag: 0, lift: 0, cover: 'bronze', wood: '#7d6655', detail: 0, rafter: 9 }); k.pop(); }
// people, birds, smoke: hung under the chunks of the ground. o: { S, len, object }
export function inhabit(ctx, o) {
  const { life } = ctx, { S, L, object: g } = o; if (!life) return; const here = s => s >= S && s < S + L, z = s => -(s - S);
  if (here(1130)) life.birds(g, { kind: 'crane', from: [-70, z(1140)], to: [90, z(1210)], y: 37, count: 7, seed: 3 }); if (here(1330)) life.birds(g, { kind: 'crane', from: [80, z(1330)], to: [-90, z(1400)], y: 33, count: 5, seed: 8 });
  if (here(STONE.S)) life.people(g, { list: FOLK.map(([x, op, a]) => [x, DECK, z(STONE.S) - .35, a, { dress: op === 'hat' ? 'worker' : 'autumn', options: [op] }]), seed: 44, wave: .6 });
  if (here(1240)) life.birds(g, { kind: 'kite', x: -38, y: 30, z: z(1250), r: 17, count: 2, seed: 5 }); if (here(1430)) life.birds(g, { kind: 'crow', x: 24, y: 20, z: z(1430), r: 12, count: 4, seed: 6 });
  if (here(1270)) { life.smoke(g, [[31.5, 9.2, z(1268), 1]], { kind: 'kitchen' }); life.people(g, { list: [[25.2, 4.55, z(1272.5), 1.4, { dress: 'autumn', pose: 'sit' }], [25.4, 4.55, z(1275), 1.9, { dress: 'autumn', pose: 'sit' }], [30.4, 4.5, z(1281), 1.6, { dress: 'autumn', options: ['haori'] }], [31, 4.5, z(1266), 1.2, { dress: 'worker' }]], seed: 4, wave: .5 }); }
  if (here(1240)) life.people(g, { list: [[43.4, 1248], [49.6, 1254], [56, 1246], [46.8, 1258]].map(([x, s], i) => [x, groundY(1, s, x), z(s), i * 1.9, { dress: 'worker', pose: i & 1 ? 'free' : 'stick', options: i & 1 ? ['hat', 'bundle'] : ['hat'] }]), seed: 31, wave: .3 });
  if (here(1430)) life.smoke(g, [[74, 24, z(1412), 1.1], [92, 28, z(1426), 1.2]], { kind: 'chimney' });
  // two porters on the second bridge, a few walkers on the planks beside the water
  if (here(1318)) { const P = t => [-28 + 80 * t, 15.44 - 1 * t - 3 * 4 * t * (1 - t), z(1318 + 10 * t)]; life.people(g, { list: [[...P(.30), -1.45, { dress: 'worker', pose: 'yoke', options: ['hat', 'yoke'] }], [...P(.36), -1.45, { dress: 'autumn', pose: 'stick', options: ['hat', 'bundle'] }], [...P(.66), 1.7, { dress: 'autumn', options: ['umbrella'] }]], seed: 12 }); }
  for (const b of BAYS) if (here(b.S)) life.people(g, { list: [[b.side * 11.45, .765, z(b.S + b.W * .36), b.side * -1.57 + .2, { dress: 'autumn', pose: 'sit' }], ...(b.S % 5 ? [[b.side * 11.45, .765, z(b.S + b.W * .62), b.side * -1.57 - .3, { dress: 'autumn', pose: 'sit' }]] : [])], seed: b.S, wave: .5 });
  const W = [[1092, 1, 'umbrella'], [1096, 1, 'hat'], [1150, -1, 'bundle'], [1168, 1, 'hat'], [1226, -1, 'umbrella'], [1238, 1, 'stick'], [1294, -1, 'child'], [1296, -1, 'haori'], [1356, 1, 'hat'], [1372, -1, 'umbrella'], [1430, 1, 'bundle'], [1446, -1, 'stick'], [1482, 1, 'umbrella']].filter(q => here(q[0]));
  if (W.length) life.people(g, { list: W.map(([s, d, op], i) => [d * 8.2, .30, z(s), i % 3 ? d * -1.2 : 3.1, { dress: 'autumn', pose: op === 'stick' ? 'stick' : 'free', options: op === 'stick' ? ['hat', 'stick'] : [op] }]), dress: 'autumn', seed: S, wave: .4 });
}
