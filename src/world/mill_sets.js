// ---------------------------------------------------------------------------
// WHAT IS WORKED ON IN THE BAYS of the great mill (mill.js): every 20 m another craft, always opposite a water wheel, so that no two bays look alike.
//   dayWall   the wall behind a water wheel: one window of oiled paper from the quay to the eaves, 18 x 9 m, the cool light of the wood outside. The wheel stands against it
//   smelter   S 830 right   two treadle bellows, a clay furnace as high as a house, a crucible on a crane that pours white gold into a mould, moulds that cool from white to black
//   press     S 850 left    a ram of bronze between two posts that falls on a white-hot block every fourth beat, two brass fly wheels
//   store     S 870 right   a wall of finished blocks with gilt edges, a crane, a block on the hook (writing: do not mirror it)
//   train     S 890 left    the great gear train: five wheels of polished brass in the plane of the canal, in full sun from the roof
// Left bank, z = 0 is the start of the bay, like mill_parts.js. *Parts(m, lod) are the moving halves for mover() in mill_kit.js.
// ---------------------------------------------------------------------------
import * as WA from './wa.js';
import * as M from './mill_parts.js';
const { SURF, HP, PI, TAU, bar, beamX, beamZ, sweep, rect, hash } = WA, { OAK, SMOKE, PALE, WALL } = M;
const HOT = ['#fff0d0', '#ffd08a', '#ff9a3c', '#ff6418', '#c23a10', '#5a2214'], GLOW = [26, 17, 9, 4.2, 1.5, .3];      // how a block cools
export const hot = (g, i, k = 1) => g.set(SURF.PLAIN, HOT[i], { emit: GLOW[i] * k, rough: .3 });
const face = (g, prof, seg) => { for (let i = 0; i < prof.length - 1; i++) g.lathe([prof[i], prof[i + 1]], seg); };

// panes of oiled paper, each with its own age; dark green of the cedars shines through the lowest, the sky through the highest
export function dayWall(k, seed) {
  const g = k.g, lod = k.lod, x = -WALL + .40, y0 = 3.25, y1 = 12.75, z0 = -1.1, z1 = -18.9, nx = lod ? 6 : 20, ny = lod ? 4 : 10, dz = (z1 - z0) / nx, dy = (y1 - y0) / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const h = hash(i + seed * 7, j, 5), t = (j + .5) / ny, b = hash(i >> 2, j >> 1, seed + 9), e = (1.5 + 4.2 * t) * (.72 + .5 * h) * (b < .18 ? .45 : 1), c = [.62 + .22 * t + .10 * h, .78 + .12 * t, .70 + .30 * t].map(v => Math.round(255 * Math.min(1, v)));
    g.surf(SURF.LIGHT).rgb(c[0] / 255, c[1] / 255, c[2] / 255).ao(1).rough(0).seed(0).emit(e); const a = z0 + i * dz, q = y0 + j * dy; g.quad([x, q, a], [x, q, a + dz], [x, q + dy, a + dz], [x, q + dy, a]); }
  g.set(SURF.WOOD_BEAM, SMOKE, { ao: .9 }); for (let i = 0; i <= nx; i += lod ? 2 : 1) { const w = i % 4 ? .07 : .22, z = z0 + i * dz; bar(g, [x + .06, y0, z], [x + .06, y1, z], w, w, { ends: 0 }); } for (let j = 0; j <= ny; j += lod ? 2 : 1) { const w = j % 5 ? .07 : .24; beamZ(g, x + .08, y0 + j * dy, z0, z1, w, w, { ends: 0 }); }
}

// --- the smelter ------------------------------------------------------------------------------------------------------------------------------------------------------------------
export const POUR = { x: -13.75, z: -9.6, y: 2.5 };
export function smelter(k) {
  const g = k.g, lod = k.lod, n = lod ? 8 : 20; k.push().translate(-18.3, 1.6, -10.4); k.scale(1.72, 1.62, 1.72); M.furnace(k, 1.35); k.pop();
  // iron hoops, a mantle beam with a straw rope, the fire that licks out of the mouth
  g.set(SURF.IRON, '#fff'); for (const y of [3.3, 4.5]) g.cyl([-18.3, y, -10.4], [-18.3, y + .16, -10.4], 2.46, 2.40, n, { caps: false });
  // glowing embers on the floor before it
  for (let i = 0; i < (lod ? 3 : 14); i++) { const a = hash(i, 3, 7), b = hash(i, 4, 7); hot(g, 2 + (i % 3), .9); g.push().translate(-15.9 + 1.0 * a, 1.62, -10.4 + (b - .5) * 2.4).rotateY(i); g.bevelBox(-.12 - .1 * b, 0, -.12, .12 + .1 * a, .16, .12, .04); g.pop(); }
  // bellows: a box of planks with a leather bag, the treadle plates are in smelterParts
  for (const z of [-3.6, -16.6]) { g.set(SURF.WOOD_DECK, '#c8a77c'); g.bevelBox(-19.6, 1.6, z - 1.25, -15.6, 2.15, z + 1.25, .05); g.set(SURF.LACQUER, '#6b3c26', { rough: .35 }); if (!lod) for (let i = 0; i < 3; i++) g.box(-19.4 + i * .06, 2.15 + i * .13, z - 1.15 + i * .04, -15.8 - i * .06, 2.24 + i * .13, z + 1.15 - i * .04, { skip: '-y' });
    g.set(SURF.WOOD_BEAM, OAK); for (const s of [-1, 1]) bar(g, [-17.6, 1.6, z + s * 1.45], [-17.6, 6.3, z + s * 1.45], .26, .26, { ends: 0 }); bar(g, [-17.6, 6.1, z - 1.7], [-17.6, 6.1, z + 1.7], .3, .3); g.set(SURF.BRONZE, '#fff').cyl([-18.1, 1.95, z + (z > -10 ? -1.2 : 1.2)], [-18.2, 2.3, z > -10 ? -8.2 : -12.6], .2, .16, lod ? 5 : 10); }
  // crane with the crucible: a post, a jib over the quay, chains, a pot that leans and pours
  const { x: px, z: pz } = POUR; g.set(SURF.WOOD_BEAM, PALE); bar(g, [-15.2, 1.6, pz + 2.6], [-15.2, 9.4, pz + 2.6], .46, .46, { ends: 'b' }); bar(g, [-15.2, 9.0, pz + 2.6], [px - .3, 9.2, pz - .7], .34, .42); bar(g, [-15.2, 6.6, pz + 2.6], [-14.5, 8.8, pz + 1.0], .22, .26, { ends: 0 }); g.set(SURF.BRASS, '#fff'); for (const y of [2.0, 8.4]) g.box(-15.46, y, pz + 2.34, -14.94, y + .3, pz + 2.86);
  if (lod) bar(g, [px - .5, 6.2, pz], [px - .5, 9.1, pz], .08, .08, { ends: 0 }); else for (const s of [-1, 1]) WA.chain(g, [px - .5, 9.0, pz], [px - .5, 5.9, pz + s * .55], { r: .09, w: .035 });
  g.push().translate(px - .5, 5.2, pz).rotateZ(-.62); g.set(SURF.IRON, '#fff'); face(g, [[0, -.75], [.42, -.72], [.62, -.45], [.70, .1], [.70, .62], [.60, .62], [.58, .3]], n); g.set(SURF.PLAIN, '#ff6a20', { emit: 2.4 }); face(g, [[.72, -.1], [.735, .1], [.72, .3]], n); hot(g, 0); g.lathe([[.59, .34], [0, .36]], n); g.pop();
  hot(g, 0, 1.3); g.cyl([px + .12, 5.35, pz], [px + .20, 4.6, pz], .13, .08, lod ? 5 : 9, { caps: false }); g.cyl([px + .20, 4.6, pz], [px + .22, 2.55, pz], .08, .055, lod ? 5 : 9, { caps: false });
  // moulds of stone and iron on the quay: the first is being filled, the others cool down
  for (let i = 0; i < 5; i++) { const z = pz - i * 1.95, x = px + (i ? -.55 : .05), q = .52; if (z < -18.6) break; g.set(SURF.STONE_CUT, '#b9b0a4'); for (const s of [-1, 1]) { g.bevelBox(x - q - .16, 1.6, z + s * (q + .1) - .1, x + q + .16, 2.62, z + s * (q + .1) + .1, .03); g.bevelBox(x + s * (q + .08) - .08, 1.6, z - q, x + s * (q + .08) + .08, 2.62, z + q, .03); } g.set(SURF.IRON, '#fff').box(x - q - .2, 2.15, z - q - .24, x + q + .2, 2.27, z + q + .24, { skip: '-y,+y' }); hot(g, Math.min(5, i)); g.quad([x - q, 2.48, z + q], [x + q, 2.48, z + q], [x + q, 2.48, z - q], [x - q, 2.48, z - q]); }
}
export function smelterParts(m, lod) { [-3.6, -16.6].forEach((z, i) => m.part({ how: 'bob', axis: 'y', c: [0, 0, 0], r: .25, ph: i * .5, a: .62 }, g => { g.set(SURF.WOOD_DECK, '#d8b88c'); g.bevelBox(-19.6, 2.56, z - 1.2, -15.6, 2.72, z + 1.2, .03); g.set(SURF.BRASS, '#fff'); for (const x of [-19.2, -17.6, -16.0]) g.box(x - .09, 2.72, z - 1.22, x + .09, 2.755, z + 1.22, { skip: '-y' }); if (!lod) { g.set(SURF.ROPE, '#e0cb98'); for (const s of [-1, 1]) g.cyl([-17.6, 2.7, z + s * .8], [-17.6, 6.0, z + s * .8], .035, .035, 5, { caps: false }); } })); }

// --- the press ------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const PX = -16.1, PZ = -10;
export function press(k) {
  const g = k.g, lod = k.lod; g.set(SURF.STONE_CUT, '#b5aca0').bevelBox(PX - 1.9, 1.55, PZ - 3.6, PX + 1.75, 2.35, PZ + 3.6, .08); g.set(SURF.IRON, '#fff').bevelBox(PX - 1.25, 2.35, PZ - 1.25, PX + 1.25, 2.72, PZ + 1.25, .06);
  g.set(SURF.WOOD_BEAM, OAK); for (const s of [-1, 1]) { bar(g, [PX, 2.3, PZ + s * 2.35], [PX, 11.0, PZ + s * 2.35], 1.05, 1.05, { ends: 'b' }); if (!lod) { g.set(SURF.BRASS, '#ffe6b8'); for (const y of [2.5, 5.0, 7.6, 9.4]) g.box(PX - .56, y, PZ + s * 2.35 - .56, PX + .56, y + .26, PZ + s * 2.35 + .56, { skip: '-y' }); g.set(SURF.WOOD_BEAM, OAK); bar(g, [PX - 1.6, 1.7, PZ + s * 3.2], [PX - .3, 7.0, PZ + s * 2.6], .3, .36, { ends: 0 }); } }
  g.set(SURF.WOOD_BEAM, PALE); beamZ(g, PX, 10.6, PZ + 3.5, PZ - 3.5, 1.2, 1.1); g.set(SURF.BRASS, '#ffe6b8'); for (const s of [-1, 1]) g.box(PX - .64, 10.02, PZ + s * 3.1 - .12, PX + .64, 11.18, PZ + s * 3.1 + .12);
  // the block: white hot, with cooler edges
  hot(g, 1, 1.15); g.bevelBox(PX - .72, 2.72, PZ - .72, PX + .72, 4.12, PZ + .72, .10); hot(g, 3, 1.2); g.quad([PX - 1.2, 2.735, PZ + 1.2], [PX + 1.2, 2.735, PZ + 1.2], [PX + 1.2, 2.735, PZ - 1.2], [PX - 1.2, 2.735, PZ - 1.2]);
  // next ones wait on rollers
  for (let i = 0; i < 3; i++) { hot(g, 2 + i, .8); g.bevelBox(PX - .1, 2.05, PZ + 5.0 + i * 1.5 - .5, PX + .9, 3.05, PZ + 5.0 + i * 1.5 + .5, .06); } g.set(SURF.IRON, '#fff'); if (!lod) for (let i = 0; i < 9; i++) g.cyl([PX - .4, 1.93, PZ + 4.2 + i * .56], [PX + 1.2, 1.93, PZ + 4.2 + i * .56], .1, .1, 7);
}
export function pressParts(m, lod) {
  m.part({ how: 'bob', axis: 'y', c: [0, 0, 0], r: .25, ph: 0, a: 2.5 }, g => { g.set(SURF.BRONZE, '#ffe9c4'); g.bevelBox(PX - 1.05, 4.14, PZ - 1.6, PX + 1.05, 5.55, PZ + 1.6, .12); g.set(SURF.BRASS, '#ffe2ae'); for (const y of [4.3, 5.2]) g.box(PX - 1.09, y, PZ - 1.64, PX + 1.09, y + .16, PZ + 1.64); g.set(SURF.STEEL, '#e6e0d4').cyl([PX, 5.5, PZ], [PX, 13.2, PZ], .52, .52, lod ? 8 : 18); if (!lod) { g.push().translate(PX + 1.06, 4.86, PZ).rotateY(HP); M.giltB(g, .95, .06, { tint: '#ffd27a', emit: .5 }); g.pop(); } });
  for (const s of [-1, 1]) m.part({ how: 'turn', axis: 'x', c: [PX + 1.0, 8.4, PZ + s * 2.35], w: s * .9 }, g => { g.push().translate(PX + 1.0, 8.4, PZ + s * 2.35).rotateY(HP); M.cog(g, 1.62, { surf: SURF.BRASS, tint: '#fff0d8', teeth: 'cut', rim: .2, spokes: 5, t: .3, lod }); g.pop(); });
}

// --- the wheel that stands: a scaffold of poles and planks on both sides of it, a rope round its rim, lamps where they work. Middle at z = 0 -------------------------------------------------
export function scaffold(k) {
  const g = k.g, lod = k.lod, X = [-14.4, -11.7]; for (const s of [-1, 1]) { const Z = [s * 6.0, s * 7.9]; g.set(SURF.WOOD_BEAM, '#c9a878'); for (const x of X) for (const z of Z) bar(g, [x, x < -13.4 ? 1.6 : -.9, z], [x, 11.6 + .5 * hash(x, z, 1), z + .1], .16, .16, { ends: 'b' }); for (const y of [3.0, 6.2, 9.2]) { for (const z of Z) bar(g, [X[0] - .3, y - .14, z], [X[1] + .3, y - .14, z], .12, .12); for (const x of X) bar(g, [x, y - .02, Z[0] - s * .4], [x, y - .02, Z[1] + s * .4], .11, .11); g.set(SURF.WOOD_DECK, '#c8a77c'); g.box(X[0] - .2, y + .04, Math.min(...Z) - .2, X[1] + .1, y + .11, Math.max(...Z) + .2); g.set(SURF.WOOD_BEAM, '#c9a878'); }
    if (!lod) { for (const x of X) { bar(g, [x, 3.1, Z[0]], [x, 6.1, Z[1]], .09, .09, { ends: 0 }); bar(g, [x, 9.1, Z[0]], [x, 6.3, Z[1]], .09, .09, { ends: 0 }); } WA.ladder(k, -13.0, 3.1, Z[1] + s * .3, { h: 6.4, lean: .05, w: .45, yaw: s > 0 ? 0 : PI }); g.set(SURF.ROPE, '#e0cb98'); for (const y of [3.0, 6.2, 9.2]) for (const x of X) g.cyl([x, y - .2, Z[0]], [x, y + .08, Z[0] + .02], .13, .13, 6, { caps: false }); } 
    for (const [y, x] of [[5.8, -12.0], [8.9, -13.9]]) WA.lantern(k, x, y, Z[0] + s * .5, { kind: 'long', r: .24, em: 13, col: '#ffd39a', cord: .2, seed: y * 7 + s }); }
  g.set(SURF.ROPE, '#e0cb98'); g.cyl([-11.42, 12.3, 1.4], [-11.42, 4.4, 1.2], .035, .035, 5, { caps: false }); g.cyl([-11.42, 12.3, -1.4], [-11.42, 4.4, -1.2], .035, .035, 5, { caps: false }); g.set(SURF.WOOD_DECK, '#c8a77c').box(-11.65, 4.32, -1.7, -11.18, 4.40, 1.7); g.set(SURF.IRON, '#fff').cyl([-11.42, 4.5, .9], [-11.42, 4.5, 1.3], .10, .10, 6);      // the swing board of the carpenters before the hub
  WA.lantern(k, -11.42, 8.2, 0, { kind: 'long', r: .30, em: 15, col: '#ffd39a', cord: .3, seed: 77 });
}
// --- the crane where no wheel turns (S 910): a mast on the quay, a jib with a counterweight that swings over the edge of the water, four blocks in a net ----------------------------------------
const CX = -15.7, CZ = -10.4;
export function crane(k) { const g = k.g; g.set(SURF.STONE_CUT, '#b5aca0').bevelBox(CX - 1.3, 1.55, CZ - 1.3, CX + 1.3, 2.3, CZ + 1.3, .07); g.set(SURF.WOOD_BEAM, OAK); for (const a of [0, 1, 2, 3]) { const c = Math.cos(a * HP + .78), s = Math.sin(a * HP + .78); bar(g, [CX + c * 1.5, 2.2, CZ + s * 1.5], [CX + c * .3, 6.0, CZ + s * .3], .26, .30, { ends: 0 }); } g.set(SURF.BRASS, '#ffe6b8').cyl([CX, 6.0, CZ], [CX, 6.4, CZ], .55, .5, k.lod ? 8 : 18);
  // bales of rice and sake for the workmen, piled in a pyramid
  if (!k.lod) for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) for (const d of [0, 1]) { const z = CZ + 7.6 - i * .78 - j * .39, x = -14.5 - d * 1.0, y = 1.98 + j * .62; g.set(SURF.STRAW, ['#e0cfa0', '#d2be8a'][(i + j + d) % 2]).cyl([x - .46, y, z], [x + .46, y, z], .37, .37, 10); g.set(SURF.ROPE, '#b89f68'); for (const u of [-.28, 0, .28]) g.cyl([x + u - .03, y, z], [x + u + .03, y, z], .385, .385, 10, { caps: false }); } }
export function craneParts(m, lod) { m.part({ how: 'swing', axis: 'y', c: [CX, 0, CZ], w: .42, ph: .4, a: .62 }, g => { const K = { g, lod, push() { g.push(); return K; }, pop() { g.pop(); return K; }, translate(x, y, z) { g.translate(x, y, z); return K; }, rotateY(a) { g.rotateY(a); return K; } }, hx = CX + 3.9, z = CZ;
    g.set(SURF.WOOD_BEAM, PALE); bar(g, [CX, 2.3, z], [CX, 11.4, z], .52, .52, { ends: 'b' }); bar(g, [CX - 2.9, 9.0, z], [hx + .35, 10.9, z], .40, .50); bar(g, [CX, 6.8, z], [CX + 2.4, 10.1, z], .26, .32, { ends: 0 }); g.set(SURF.STONE_CUT, '#b5aca0').bevelBox(CX - 3.3, 7.6, z - .7, CX - 1.9, 8.9, z + .7, .08); g.set(SURF.BRASS, '#ffe6b8'); for (const y of [6.6, 9.2]) g.box(CX - .3, y, z - .3, CX + .3, y + .24, z + .3); g.set(SURF.WOOD_BEAM, OAK).cyl([hx, 10.5, z - .2], [hx, 10.5, z + .2], .42, .42, lod ? 7 : 16);
    g.set(SURF.ROPE, '#e0cb98'); g.cyl([hx + .3, 10.4, z], [hx + .3, 7.2, z], .05, .05, 5, { caps: false }); g.cyl([hx, 10.9, z], [CX, 10.6, z], .045, .045, 5, { caps: false }); for (let i = 0; i < 4; i++) M.block(K, hx + .3 + (i % 2 ? .52 : -.52), 4.5 + (i >> 1) * 1.04, z + (i % 2 ? .06 : -.05), 1.02, i, { yaw: .05 * (i - 1), hot: i === 3 ? 1 : 0 }); g.set(SURF.WOOD_DECK, '#c8a77c').box(hx - .85, 4.38, z - .62, hx + 1.45, 4.5, z + .62); g.set(SURF.ROPE, '#e0cb98'); for (const u of [-1, 1]) for (const v of [-1, 1]) g.cyl([hx + .3 + u * 1.1, 4.42, z + v * .58], [hx + .3, 7.3, z], .035, .035, 4, { caps: false }); if (!lod) for (const y of [5.2, 6.2]) for (const v of [-1, 1]) bar(g, [hx - .78, y, z + v * .58], [hx + 1.38, y, z + v * .58], .03, .03, { ends: 0 }); }); }

// --- the store: k is NOT mirrored here (numbers on the blocks), sd = side of the canal --------------------------------------------------------------------------------------------------
export function store(k, sd) {
  const g = k.g, lod = k.lod, x = q => sd > 0 ? q : -q; for (let c = 0; c < 4; c++) for (let j = 0; j < 9; j++) { const H = Math.max(1, Math.round(([2.2, 3.6, 5.2, 6][c]) + 1.4 * Math.sin(j * 1.3 + c) + 1.6 * (hash(j, c, 3) - .5))); for (let q = 0; q < H; q++) { if (c < 3 && lod && q % 2) continue; M.block(k, x(14.55 + c * 1.16), 1.6 + q * 1.06, -7.3 - j * 1.2, 1.05, (hash(c, j * 7 + q, 5) * 97) | 0, { yaw: (hash(c + q, j, 8) - .5) * .10, hot: hash(c * 5 + q, j, 11) < .16 ? 1 : 0 }); } }
  // crane: a mast, a jib that reaches over the edge of the quay, a drum; the rope runs back to the men (dress() in mill.js puts them there)
  g.set(SURF.WOOD_BEAM, PALE); bar(g, [x(15.4), 1.6, -5.6], [x(15.4), 10.6, -5.6], .5, .5, { ends: 'b' }); bar(g, [x(16.6), 9.0, -5.4], [x(12.7), 10.3, -5.9], .36, .44); bar(g, [x(15.4), 7.0, -5.6], [x(13.7), 9.8, -5.8], .24, .28, { ends: 0 }); g.set(SURF.BRASS, '#ffe6b8'); for (const y of [2.1, 6.6, 9.6]) g.box(x(15.4) - .28, y, -5.88, x(15.4) + .28, y + .24, -5.32);
  g.set(SURF.WOOD_BEAM, OAK).cyl([x(12.9), 10.02, -6.05], [x(12.9), 10.02, -5.75], .34, .34, lod ? 7 : 16); g.set(SURF.ROPE, '#e0cb98'); g.cyl([x(12.75), 9.9, -5.9], [x(12.75), 7.3, -5.9], .04, .04, 5, { caps: false }); g.cyl([x(13.2), 10.1, -5.9], [x(15.0), 2.75, -2.1], .04, .04, 5, { caps: false }); g.cyl([x(15.0), 2.75, -2.1], [x(15.1), 2.5, -.4], .04, .04, 5, { caps: false });
  M.block(k, x(12.75), 5.4, -5.9, 1.25, 4, { yaw: .5, hot: 1 }); g.set(SURF.IRON, '#fff'); for (const u of [-1, 1]) for (const v of [-1, 1]) bar(g, [x(12.75) + u * .5, 6.6, -5.9 + v * .5], [x(12.75), 7.4, -5.9], .04, .04, { ends: 0 });
}

// --- the gear train: [y, z, radius, spokes]; every wheel touches the one before it ----------------------------------------------------------------------------------------------------------
const TRAIN = [[7.0, -7.9, 3.55, 8, 1], [10.55, -12.05, 1.9, 6, -3.55 / 1.9], [3.35, -11.55, 1.6, 5, -3.55 / 1.6], [4.9, -15.35, 2.5, 6, 3.55 / 2.5], [9.0, -15.6, 1.62, 5, -3.55 / 1.62]], TX = -13.85;
export function train(k) {
  const g = k.g, lod = k.lod; for (const [y, z, R] of TRAIN) { g.set(SURF.IRON, '#fff').cyl([TX - .4, y, z], [-17.2, y, z], .2, .2, lod ? 6 : 12); g.set(SURF.WOOD_BEAM, OAK); bar(g, [-16.4, 1.6, z], [-16.4, y + 1.0, z], .5, .6, { ends: 'b' }); g.set(SURF.BRONZE, '#fff').bevelBox(-16.75, y - .4, z - .42, -16.05, y + .4, z + .42, .06); void R; }
  g.set(SURF.WOOD_BEAM, SMOKE); for (const y of [2.6, 7.0]) beamZ(g, -16.9, y, -2.5, -18, .5, .44); g.set(SURF.STONE_CUT, '#b5aca0').bevelBox(-17.4, 1.55, -18, -15.6, 2.2, -3, .06);
  // the board with the hands: how many blocks today (no numbers that could be wrong, only marks)
  g.set(SURF.LACQUER, '#2a201a').push().translate(-15.7, 11.4, -4.2).rotateZ(-HP).rotateY(0); g.lathe([[1.15, -.12], [1.15, .12]], lod ? 10 : 28); g.set(SURF.PAPER, '#f3e6c8', { emit: .5 }); g.lathe([[1.06, .125], [0, .125]], lod ? 10 : 28); g.set(SURF.BRASS, '#fff'); face(g, [[1.16, .1], [1.24, .16], [1.12, .2], [1.06, .13]], lod ? 10 : 28); g.pop();
  if (!lod) { g.set(SURF.LACQUER, '#1a1412'); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = Math.cos(a), s = Math.sin(a); g.box(-15.57, 11.4 + s * .88 - .05, -4.2 + c * .88 - .05, -15.55, 11.4 + s * .88 + .05, -4.2 + c * .88 + .05); } }
}
export function trainParts(m, lod) {
  for (const [y, z, R, n, k] of TRAIN) m.part({ how: 'turn', axis: 'x', c: [TX, y, z], w: .30 * k }, g => { g.push().translate(TX, y, z).rotateY(HP); M.cog(g, R, { surf: SURF.BRASS, tint: R > 3 ? '#fff4e0' : '#ffe9c0', teeth: 'cut', rim: R > 3 ? .13 : .2, spokes: n, t: .42, hub: .2, lod }); if (R > 3 && !lod) { g.set(SURF.LACQUER, '#8e2418'); g.push().rotateX(HP); face(g, [[R * .87, .215], [R * .74, .19]].reverse(), 40); g.pop(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.push().translate(Math.cos(a) * R * .935, Math.sin(a) * R * .935, .21).rotateX(HP); g.set(SURF.BRASS, '#fff'); g.lathe([[.09, 0], [.07, .05], [0, .07]], 7); g.pop(); } g.push().translate(0, 0, .42); M.giltB(g, 1.0, .07, { tint: '#ffd27a', emit: .4 }); g.pop(); } g.pop(); });
  m.part({ how: 'turn', axis: 'x', c: [-15.5, 11.4, -4.2], w: .8 }, g => { g.set(SURF.LACQUER, '#b02a18'); bar(g, [-15.5, 11.2, -4.2], [-15.5, 12.25, -4.2], .05, .09); });
}
