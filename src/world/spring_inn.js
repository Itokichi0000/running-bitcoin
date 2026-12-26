// ---------------------------------------------------------------------------------------------------------
// SPRING, the inn 半減庵 (the hermitage of the halving). A house that says its own name: every second floor is half as long as the one below, 28 m, 14 m, 7 m, 3.5 m. The steps climb away from the water town's
// entrance towards a lantern room at the far end, so that from the boats one sees a staircase of roofs against the sky, each step butting with its gable against the next tower.
//   inn(k) in the frame of the kit: x 0..W (28), front z = 0, body -D, ground 0. Near end (left bank) = the low end with the entrance. -> { W, D, H }
// ---------------------------------------------------------------------------------------------------------
import * as WA from './wa.js';
const { SURF, HP, bar, post, wall, round, shade, hash } = WA;

const WOOD = '#74513b', DARK = '#4e392d', PL = '#f1e6d2', TILE = '#e6e9ee', LAMP = '#ffcf90';

// one floor with a gallery on the front (and on the ends that show): paper windows stand back, posts and rail in front, lanterns under the eaves
function floor(k, x0, x1, y, h, D, o = {}) {
  const { dep = 1.0, bay = 1.75, seed = 1, rail = 'plain', ends = 'lr', lamps = 1, solid = 0 } = o, g = k.g, W = x1 - x0, n = Math.max(1, Math.round(W / bay)), b = W / n; k.push().translate(x0, y, 0);
  const wallRow = (L, m, bw, z, sd) => { const yh = 2.02; if (k.lod) { g.set(SURF.PLASTER, PL, { ao: .8 }).quad([0, 0, z], [L, 0, z], [L, h, z], [0, h, z]); for (let i = 0; i < m; i++) g.set(SURF.SHOJI, WOOD, { ao: .85, seed: sd + (i >> 1) * 5 }).quad([i * bw + .1, .05, z + .02], [(i + 1) * bw - .1, .05, z + .02], [(i + 1) * bw - .1, yh, z + .02], [i * bw + .1, yh, z + .02], { uv: [0, 0, 1, 1] }); return; }
    wall(g, 0, L, yh + .08, h, z, SURF.PLASTER, PL, { seed: sd, foot: 0 }); g.set(SURF.WOOD_BEAM, WOOD); bar(g, [0, yh + .05, z + .05], [L, yh + .05, z + .05], .14, .14, { ends: 0, ao: .7 }); bar(g, [0, h - .16, z + .05], [L, h - .16, z + .05], .12, .2, { ends: 0, ao: .5 });
    for (let i = 0; i <= m; i++) { g.set(SURF.WOOD_BEAM, WOOD); post(g, Math.min(L - .08, Math.max(.08, i * bw)), 0, h, z + .03, .16); } for (let i = 0; i < m; i++) { const a = i * bw + .09, e = (i + 1) * bw - .09, s = sd + (i >> 1) * 5, t = hash(i, sd, 3); if (t < solid) { wall(g, a, e, 0, .8, z + .01, SURF.WOOD_DARK, '#fff', {}); WA.lattice(k, a, .8, e, yh, z + .01, { wood: DARK, seed: s }); } else WA.shoji(k, a, .04, e, yh, z, { wood: WOOD, seed: s, n: 2, open: t > .9 ? 1 : 0 }); if (t > .72 && t < .86) WA.sudare(k, a, yh, e, 1.9, z + .2, { up: .25 + t * .3 }); } };
  // front
  if (dep) { g.set(SURF.WOOD_DECK, shade(WOOD, 1.35)).box(-.15, -.18, -dep, W + .15, 0, .3, { skip: '-z' }); g.set(SURF.WOOD_CEDAR, WOOD, { ao: .4 }).quad([0, h, -dep], [W, h, -dep], [W, h, .1], [0, h, .1]); } wallRow(W, n, b, -dep, seed);
  if (dep) { WA.railing(k, -.1, W + .1, 0, .2, { h: .84, wood: WOOD, style: rail, post: b, caps: rail === 'cross' }); if (!k.lod) for (let i = 0; i <= n; i += 1) { g.set(SURF.WOOD_BEAM, WOOD); post(g, Math.min(W - .08, Math.max(.08, i * b)), 0, h, .02, .13); if (i < n) { bar(g, [i * b, h - .42, .02], [(i + 1) * b, h - .42, .02], .05, .1, { ends: 0, ao: .6 }); } } }
  if (lamps) WA.lanternRow(k, b * .5, W - b * .5, h - .08, .5, { n: k.lod ? Math.ceil(n / 2) : n, kind: 'round', r: .2, col: LAMP, em: 7 });
  // ends: boards, plaster, a lattice window; the gallery turns the corner on the end that looks at the runner
  for (const e of ends) { k.push(); if (e === 'l') k.translate(0, 0, -D).rotateY(-HP); else k.translate(W, 0, 0).rotateY(HP); const f = k.faces(0, 1); if (k.lod || f === 'back') g.set(SURF.PLASTER, PL, { ao: .8 }).quad([0, -.2, 0], [D, -.2, 0], [D, h, 0], [0, h, 0]); else { wall(g, 0, D, -.2, .85, 0, SURF.WOOD_DARK, '#fff', { seed }); wall(g, 0, D, .85, h, 0, SURF.PLASTER, PL, { seed: seed + 1 }); WA.timbers(k, D, 5, -.1, h, [.85, h - .1], { wood: WOOD, w: .16 }); for (const x of [D * .28, D * .62]) { WA.shoji(k, x - .8, .95, x + .8, 2.05, .03, { wood: WOOD, seed: seed + 40 + (x | 0), n: 2 }); WA.frame(k, x - .8, .95, x + .8, 2.05, .05, { wood: WOOD }); } } k.pop(); }
  k.pop();
}

export function inn(k) {
  const g = k.g, lod = k.lod, W = 28, D = 11.5, C = { cover: 'san', tint: TILE, wood: WOOD }, y1 = .5, h1 = 3.35, y2 = 4.15, h2 = 2.9; let r;
  g.set(SURF.STONE_CUT, '#c9c4ba').box(-.2, -.1, -D, W + .2, y1, .5, { skip: '-y,-z' });
  // 28 m: ground floor and first gallery
  floor(k, 0, W, y1, h1, D, { dep: 0, seed: 11, solid: .45, lamps: 0 }); WA.hisashi(k, { x0: -.7, x1: W + .7, y: y2 - .02, out: 1.75, pitch: .36, ...C, seed: 3, brackets: 3.5 });
  if (!lod) for (let i = 0; i < 10; i++) if (Math.abs(1.6 + i * 2.8 - 7) > 3.4) WA.lantern(k, 1.6 + i * 2.8, y1 + h1 - .42, 1.1, { kind: 'long', r: .22, col: LAMP, ink: 'wa-ink-yado', em: 7, seed: i * 7 });
  floor(k, 0, W, y2, h2, D, { seed: 31, rail: 'cross' });
  // its roof: the free half is a gabled house of its own, the other half only carries eaves round the next tower
  const top2 = y2 + h2 + .1; k.push().translate(0, 0, 0); r = WA.roof(k, { form: 'irimoya', W: 14.6, D: D - .2, y: top2, eave: 1.35, pitch: .5, sag: .2, lift: .16, ...C, seed: 4, layers: 6, end: 'coin', crest: 'coin', gold: true, barge: DARK, bargeH: .32, gable: { tint: PL, window: 1.1 } }); k.pop(); void r;
  WA.hisashi(k, { x0: 14.6, x1: W + .9, y: top2 + .42, out: 1.5, pitch: .36, ...C, seed: 5, brackets: 0, ends: 'b' });
  // 14 m: two more floors
  const y3 = top2 + .5, h3 = 2.75, y4 = y3 + h3 + .55, h4 = 2.65; floor(k, 14, W, y3, h3, D - .6, { seed: 57, ends: 'lr' }); WA.hisashi(k, { x0: 13.4, x1: W + .7, y: y3 + h3 + .5, out: 1.35, pitch: .34, ...C, seed: 6, brackets: 0 }); floor(k, 14, W, y4, h4, D - .6, { seed: 83, rail: 'cross' });
  const top4 = y4 + h4 + .1; k.push().translate(14, 0, -.2); WA.roof(k, { form: 'irimoya', W: 7.4, D: D - 1, y: top4, eave: 1.25, pitch: .5, sag: .2, lift: .18, ...C, seed: 7, layers: 5, end: 'coin', crest: 'coin', gold: true, barge: DARK, bargeH: .28, gable: { tint: PL, window: .9 } }); k.pop(); WA.hisashi(k, { x0: 21.4, x1: W + .8, y: top4 + .4, out: 1.35, pitch: .36, ...C, seed: 8, brackets: 0, ends: 'b' });
  // 7 m: one floor, then the lantern room of 3.5 m with windows to all sides
  const y5 = top4 + .45, h5 = 2.6; floor(k, 21, W, y5, h5, 7.4, { seed: 101, dep: .8 }); const top5 = y5 + h5; k.push().translate(21, 0, 0); WA.roof(k, { form: 'hogyo', W: 7, D: 7.4, y: top5, eave: 1.2, pitch: .52, sag: .22, lift: .2, ...C, seed: 9, layers: 4 }); k.pop();
  const s = 3.5, y6 = top5 + 1.35; k.push().translate(22.75, y6, -1.95); round(k, s, s, (L, f) => { if (lod || f === 'back') { g.set(SURF.SHOJI, WOOD, { seed: 77, emit: 1 }).quad([0, .1, 0], [L, .1, 0], [L, 2.3, 0], [0, 2.3, 0], { uv: [0, 0, 1, 1] }); return; } wall(g, 0, L, -1.2, .35, 0, SURF.WOOD_DARK, '#fff'); WA.shoji(k, .14, .35, L - .14, 1.95, -.02, { wood: WOOD, seed: 77, n: 4 }); wall(g, 0, L, 1.95, 2.4, 0, SURF.PLASTER, PL); WA.timbers(k, L, 2, -1.0, 2.4, [.32, 2.0], { wood: WOOD }); g.set(SURF.WOOD_DECK, WOOD).box(-.5, .04, 0, L + .5, .16, .55, { skip: '-z' }); WA.railing(k, -.4, L + .4, .16, .45, { h: .6, wood: WOOD, style: 'cross' }); WA.lanternRow(k, .5, L - .5, 2.3, .5, { n: 3, r: .19, col: LAMP, em: 8 }); }); WA.roof(k, { form: 'hogyo', W: s, D: s, y: 2.4, eave: 1.15, pitch: .74, sag: .34, lift: .28, cover: 'hon', tint: TILE, wood: WOOD, seed: 10, layers: 4, crest: 'coin', finial: 1.5 }); k.pop();
  // entrance: porch under a wide bow on four posts, a second bow above it in the eaves of the gallery
  const dx = 7, dw = 6.4; k.push().translate(dx - dw / 2, 0, 0); WA.karahafu(k, { W: dw, y: 3.7, h: 1.35, out: 3.3, back: -.1, ...C, cover: 'hon', wood: DARK, eave: .7 }); g.set(SURF.WOOD_BEAM, DARK); for (const x of [.15, dw - .15]) for (const z of [2.75, 1.35]) { post(g, x, .1, 3.62, z, .3); g.set(SURF.STONE_CUT, '#c9c4ba').box(x - .28, -.1, z - .28, x + .28, .3, z + .28, { skip: '-y' }).set(SURF.WOOD_BEAM, DARK); } for (const x of [.15, dw - .15]) bar(g, [x, 3.5, .2], [x, 3.5, 3.0], .16, .26); k.pop();
  if (!lod) { WA.shopFront(k, dx - 2.4, y1, dx + 2.4, 2.95, -.25 + .3, { light: '#ffdfa6', seed: 60, bench: false }); g.set(SURF.WOOD_BEAM, DARK); for (const x of [dx - 2.45, dx + 2.45]) post(g, x, y1, 3.0, .12, .2); bar(g, [dx - 2.5, 3.02, .12], [dx + 2.5, 3.02, .12], .2, .2); }
  WA.noren(k, dx - 2.3, dx + 2.3, 2.98, .34, { name: 'spring-noren-inn', h: 1.0, strips: 6 }); WA.board(k, dx, 3.02, 2.98, 3.3, 'spring-inn-wide', { wood: '#1c120c', h: 1.13, tilt: .10, t: .12 });
  g.set(SURF.STONE_CUT, '#c4bfb4'); for (let i = 0; i < 2; i++) g.box(dx - 2.8, 0, .3, dx + 2.8, .33 - .17 * i, 1.0 + i * .45, { skip: '-y,-z' }); for (const e of [-1, 1]) WA.lantern(k, dx + e * 2.35, 3.1, 3.05, { kind: 'long', r: .42, h: 1.25, col: '#ffdca0', ink: 'wa-ink-naka', em: 8, seed: 3 + e });
  // the tall board on the corner of the 14 m tower, seen from far down the canal, and a bow in the third roof over it
  k.push().translate(14.1, 0, .9).rotateY(-HP * .62); WA.board(k, 0, y3 - .3, 0, 1.55, 'spring-inn-tall', { wood: '#120d0a', h: 4.5, t: .14, both: true }); if (!lod) { g.set(SURF.IRON, '#fff'); for (const y of [y3 + .2, y3 + 3.9]) bar(g, [-.1, y, -.05], [.1, y, -1.4], .05, .05); } k.pop();
  // bedding aired on the rails: small things that say people live here
  if (!lod) { for (const [x, y] of [[2.6, y2], [9.8, y2], [11.2, y2], [18.4, y4], [24.5, y4], [25.6, y5]]) WA.futon(k, x, y + .88, .22, {}); WA.laundry(k, 16, 20.4, y3 + 2.1, .5, { seed: 5 }); }
  return { W, D, H: y6 + 5.2 };
}
