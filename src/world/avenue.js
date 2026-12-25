// HODL AVENUE (S 360-690): sunlit cast-iron, stone and brick fronts on the left; on the right a wide avenue close below the viaduct, an open
// plaza with trees, parasols and the Bitcoin monument, a flatiron landmark where a diagonal street leaves the avenue, a square with a brick
// corner block, and the road underpass beside the tunnel portal.
//
// Light: the low sun stands 26 degrees right of the axis (13 high), so whatever stands right and ahead shades the street and the left fronts.
// Shadows come from a separate invisible massing (GS): masses are capped (`cap`) so that the sun floods the left row and rakes over the plaza.
// Level: the street lies at Y = -2.2 and reaches right up to the deck, which ends at x = 8.1 between S 370 and 638 (track.js, 'av'): taxis and vans
// roll a few metres beside the runner. It ramps down to -7 between S 632 and 668 for the underpass. The left row keeps its own foot at YL.
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { makeRng, smooth } from '../util.js';
import { registerSign, bitcoinB } from './signs.js';
import { sheetUV } from './streetkit_cars.js';
import { leafUV } from './streetkit_trees.js';
import { facade, building, fireEscape, flagPole, cell, cornice, mold, bayStack, blade } from './avenue_facade.js';
import { avenueMaterial } from './avenue_light.js';

const Y = -2.2, YL = -3.8, T = Y + .15, dip = S => (-7 - Y) * smooth(632, 668, S);   // street, foot of the left row, top of pavement, ramp to the underpass (road level -7)
const SH = 1024, R = { flag: [8, 8, 240, 156], flagB: [8, 180, 196, 122], flagC: [8, 314, 196, 122], hotel: [262, 8, 72, 420], hodl: [350, 8, 110, 330], ghost: [474, 8, 330, 220], bill: [474, 244, 400, 190], arch: [8, 446, 800, 56], s0: [8, 520, 400, 62], s1: [8, 598, 400, 62], s2: [8, 676, 400, 62], s3: [8, 754, 400, 62], s4: [424, 520, 400, 62], s5: [424, 598, 400, 62], s6: [424, 676, 400, 62], s7: [424, 754, 400, 62], ledger: [8, 832, 600, 56], under: [8, 904, 600, 60], node: [820, 8, 110, 220], satoshi: [840, 446, 84, 480] };
registerSign('ave-sheet', SH, SH, c => {
  const box = (k, bg, fn) => { const [x, y, w, h] = R[k]; c.save(); c.beginPath(); c.rect(x - 6, y - 6, w + 12, h + 12); c.clip(); if (bg) { c.fillStyle = bg; c.fillRect(x - 6, y - 6, w + 12, h + 12); } c.translate(x, y); c.textAlign = 'center'; c.textBaseline = 'middle'; fn(w, h); c.restore(); };
  const t = (s, x, y, f, col) => { c.font = f; c.fillStyle = col; c.fillText(s, x, y); }; const vert = (s, x, y0, dy, f, col) => [...s].forEach((ch, i) => t(ch, x, y0 + i * dy, f, col));
  box('flag', '#f28a12', (w, h) => { c.fillStyle = '#fff6e6'; c.fillRect(-6, h * .8, w + 12, 9); c.fillRect(-6, h * .9, w + 12, 9); c.beginPath(); c.arc(w / 2, h * .39, 50, 0, 7); c.fill(); c.fillStyle = '#e07b0a'; bitcoinB(c, w / 2, h * .39, 62); });
  // two quiet house flags: a hash sign on dark blue, a node with its peers on cream
  box('flagB', '#1b2a45', (w, h) => { c.fillStyle = '#e8dcc0'; c.fillRect(-6, 8, w + 12, 4); c.fillRect(-6, h - 12, w + 12, 4); t('#', w / 2, h / 2 + 3, '76px Anton', '#e8dcc0'); });
  box('flagC', '#e6dbc2', (w, h) => { c.fillStyle = '#34507a'; c.fillRect(-6, -6, 34, h + 12); const X = w / 2 + 16, Y = h / 2, P = [0, 1, 2, 3, 4].map(i => [X + Math.cos(i * 1.2566 - 1.57) * 42, Y + Math.sin(i * 1.2566 - 1.57) * 42]); c.strokeStyle = '#34507a'; c.lineWidth = 4; for (const q of P) { c.beginPath(); c.moveTo(X, Y); c.lineTo(q[0], q[1]); c.stroke(); } for (const q of [...P, [X, Y, 1]]) { c.fillStyle = q[2] ? '#c8741a' : '#34507a'; c.beginPath(); c.arc(q[0], q[1], q[2] ? 14 : 8, 0, 7); c.fill(); } });
  box('hotel', '#3a0f12', (w, h) => { c.strokeStyle = '#ffd9a0'; c.lineWidth = 3; c.strokeRect(5, 5, w - 10, h - 10); vert('HOTEL', w / 2, 52, 62, '58px Anton', '#ffe9c8'); c.fillStyle = '#ffb02e'; bitcoinB(c, w / 2, h - 58, 58); });
  box('hodl', '#141722', (w, h) => { vert('HODL', w / 2, 52, 70, '72px Anton', '#ffb347'); t('SINCE 2009', w / 2, h - 26, '600 20px Oswald', '#e8e2d2'); });
  box('ghost', '#4a2a22', (w, h) => { t('SEED & SONS', w / 2, 38, '700 40px Playfair', '#d9c7ad'); t('COLD WALLETS', w / 2, 96, '54px Anton', '#e2cfb4'); t('· KEYS · SEEDS · VAULTS ·', w / 2, 146, '600 24px Oswald', '#d0b999'); t('EST. BLOCK 1', w / 2, 188, '700 28px Playfair', '#d9c7ad'); });
  box('bill', '#efe2c6', (w, h) => { c.fillStyle = '#e07b12'; c.fillRect(-6, h * .68, w + 12, h * .4); t('21,000,000', w / 2, 64, '84px Anton', '#1b1a18'); t('AND NOT ONE MORE', w / 2, h * .84, '42px Anton', '#fff6e6'); });
  box('arch', '#c9bda4', (w, h) => { t('VIRES · IN · NUMERIS', w / 2, h / 2 + 2, '700 46px Playfair', '#55493a'); });
  const S = [['HALVING DINER', '#7a1512', '#ffe2b0', '44px Alfa'], ['NONCE NOODLES', '#0f3b36', '#ffd27a', '46px Anton'], ['WHITEPAPER BOOKS', '#efe6d0', '#22303f', '700 38px Playfair'], ['SEED PHRASE FLORIST', '#23412c', '#f3e6c4', '40px Lobster'], ['MEMPOOL BAR', '#101218', '#ff9a2e', '48px Anton'], ['DIFFICULTY GYM', '#1c2f66', '#ffffff', '46px Anton'], ['SATS SALOON', '#54230f', '#ffdf9e', '44px Alfa'], ['THE GENESIS CAFE', '#e8dcc0', '#7a3b0c', '42px Lobster']]; S.forEach(([s, b, f, font], i) => box('s' + i, b, (w, h) => t(s, w / 2, h / 2 + 2, font, f)));
  box('ledger', '#cdbf9f', (w, h) => { t('HODL AVENUE TRUST CO.', w / 2, h / 2 + 2, '700 42px Playfair', '#4a3f30'); });
  box('under', '#a99d88', (w, h) => { t('GENESIS TUNNEL · ROAD LEVEL', w / 2, h / 2 + 2, '600 36px Oswald', '#393226'); });
  box('node', '#f7931a', (w, h) => { t('RUN', w / 2, 46, '58px Anton', '#fff'); t('A', w / 2, 104, '48px Anton', '#40210a'); t('NODE', w / 2, 166, '56px Anton', '#fff'); });
  box('satoshi', '#1c1210', (w, h) => { c.strokeStyle = '#e07b12'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12); vert('SATOSHI', w / 2, 50, 63, '66px Anton', '#ffc27a'); });
});
const uv = k => sheetUV('ave-sheet', SH, SH, R[k]);

// extruded Bitcoin B with ticks, cap height s, thickness d, centred at the origin, facing +z
export function bitcoin3D(g, s, d) {
  const bez = (o, p, n = 7) => { const a = o[o.length - 1]; for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; o.push([u * u * u * a[0] + 3 * u * u * t * p[0] + 3 * u * t * t * p[2] + t * t * t * p[4], u * u * u * a[1] + 3 * u * u * t * p[1] + 3 * u * t * t * p[3] + t * t * t * p[5]]); } };
  const O = [[-40, -50], [8, -50]]; bez(O, [28, -50, 38, -40, 38, -26]); bez(O, [38, -13, 30, -5, 20, -2]); bez(O, [34, 1, 43, 10, 43, 24]); bez(O, [43, 41, 30, 50, 9, 50]); O.push([-40, 50], [-40, 37], [-28, 37], [-28, -37], [-40, -37]);
  const h1 = [[-10, -36], [-10, -8], [2, -8]]; bez(h1, [13, -8, 18, -14, 18, -22]); bez(h1, [18, -31, 12, -36, 2, -36]); const h2 = [[-10, 6], [-10, 36], [4, 36]]; bez(h2, [16, 36, 22, 30, 22, 21]); bez(h2, [22, 11, 16, 6, 4, 6]);
  const k = s / 100, fix = (P, ccw) => { const q = P.map(([x, y]) => [x * k, -y * k]).filter((p, i, A) => { const b = A[(i + 1) % A.length]; return Math.hypot(p[0] - b[0], p[1] - b[1]) > 1e-4; }); let a = 0; q.forEach((p, i) => { const b = q[(i + 1) % q.length]; a += p[0] * b[1] - b[0] * p[1]; }); return (a > 0) === ccw ? q : q.reverse(); };
  const o = fix(O, true), H = [fix(h1, false), fix(h2, false)], z = d / 2; g.shape(o.slice(), H.map(h => h.slice()), z, 1); g.shape(o.slice(), H.map(h => h.slice()), -z, -1); for (const p of [o, ...H]) g.extrudeZ(p, z, -z, { closed: true, crease: .7 }); for (const tx of [-18, 2]) for (const y of [48, -66]) g.box(tx * k, y * k, -z * .98, (tx + 11) * k, (y + 18) * k, z * .98);
}

// ---- material sets ---------------------------------------------------------------------------------------------
const L = SURF.LIMESTONE, PM = SURF.STUCCO, M = {
  lime: { wall: L, tint: '#ece4d4', trimS: L, trim: '#fbf4e8', frame: '#3b3a34' }, lime2: { wall: L, tint: '#ddd2c0', trimS: L, trim: '#efe7d8', frame: '#2c3a34' }, grey: { wall: L, tint: '#cfcbc2', trimS: L, trim: '#e6e2d8', frame: '#2a2c2e' }, sand: { wall: L, tint: '#d9cfc0', trimS: L, trim: '#f0dcba', frame: '#3a2f24' },
  iron: { wall: PM, tint: '#ddd6c6', trimS: PM, trim: '#efe9db', frame: '#2c3a36' }, white: { wall: PM, tint: '#ece6da', trimS: PM, trim: '#f8f3e8', frame: '#3a3f3e' }, iron2: { wall: PM, tint: '#b9b6a6', trimS: PM, trim: '#cac6b4', frame: '#1f2a26', cor: '#5f8a76' },
  red: { wall: SURF.BRICK_RED, tint: '#f0d8cc', trimS: L, trim: '#eadcc4', frame: '#e8e0d0' }, green: { wall: SURF.BRICK_RED, tint: '#e6c8b8', trimS: L, trim: '#dccdb2', frame: '#d8d4c4', cor: '#4f7a66' }, brown: { wall: SURF.BRICK_BROWN, tint: '#f0e0d4', trimS: SURF.TERRACOTTA, trim: '#d8b094', frame: '#2a2520' }, tan: { wall: SURF.BRICK_TAN, tint: '#dcd6cf', trimS: L, trim: '#f0e0c0', frame: '#33302a', cor: '#a98f68' },
  corner: { wall: SURF.BRICK_RED, tint: '#ab7a6c', trimS: L, trim: '#dccdb4', frame: '#ded2be', lit: .4, blind: .2, lamp: 2 }, hotel: { wall: SURF.BRICK_RED, tint: '#c9aa9a', trimS: L, trim: '#e6d8c0', frame: '#e4dccb', lit: .26, lamp: 1.5 } };
const stone = { wall: L, tint: '#dccfb8', trimS: L, trim: '#efe4d0' };              // stone base below a brick shaft (floor override)
const W = (h, ow, oh, sill, o = {}) => ({ h, ow, oh, sill, ...o });
const rep = (n, f) => Array.from({ length: n }, () => ({ ...f }));
const blank = (h = 3.2) => ({ h, blank: true });                                    // left row: the street floor is hidden behind deck and trains

// facade recipes for the left row: functions of the number of regular floors; bays are per 27 m of front
const STYLE = {
  palazzo: n => ({ bays: 9, cornice: 'big', quoins: true, floors: [blank(), W(4.8, 1.6, 3.5, .7, { arch: 'round', hood: 1, belt: true, depth: .45 }), W(4.3, 1.35, 2.5, .95, { hood: 'ped', alt: 'flat', depth: .35 }), ...rep(n, W(3.9, 1.3, 2.25, .9, { hood: 'flat', depth: .32 })), W(1.0, 0.01, .01, .5, { belt: true, flat: true }), W(4.2, 1.35, 2.7, .7, { arch: 'round', hood: 1, depth: .35 })] }),
  castiron: n => ({ bays: 8, edge: .45, cornice: 'big', floors: [blank(), ...rep(n, W(4.35, 2.05, 3.1, .55, { arch: 'round', hood: 1, ring: .16, depth: .5, cols: .42, round: true, belt: true, sillBox: false })), W(3.9, 1.95, 2.6, .55, { arch: 'seg', depth: .45, cols: .42, round: true, belt: true, sillBox: false })] }),
  ironflat: n => ({ bays: 7, edge: .5, cornice: 'med', floors: [blank(), ...rep(n, W(4.05, 2.75, 2.95, .6, { n: 2, depth: .45, cols: .5, belt: true, sillBox: false }))] }),
  piers: n => ({ bays: 9, edge: .7, cornice: 'big', pil: [{ from: 2, to: 2 + n, w: .85 }], floors: [blank(), W(4.9, 1.9, 3.5, .7, { arch: 'round', hood: 1, belt: true, depth: .5 }), ...rep(n, W(3.7, 1.55, 2.6, .55, { depth: .5 })), W(3.9, 1.5, 2.6, .7, { arch: 'round', hood: 1, depth: .45, belt: true })] }),
  roman: n => ({ bays: 6, edge: 1.1, cornice: 'big', pil: [{ from: 2, to: 2 + n, w: .8 }], floors: [blank(), W(4.8, 2.6, 3.3, .7, { n: 2, arch: 'seg', hood: 1, belt: true, depth: .5 }), ...rep(n - 1, W(3.85, 2.7, 2.45, .75, { n: 2, depth: .45, sillBox: true })), W(4.6, 2.7, 3.7, .6, { n: 2, arch: 'round', hood: 1, depth: .5 }), W(3.6, 1.0, 2.0, .8, { hood: 'lintel', depth: .3 })] }),
  brick: n => ({ bays: 8, cornice: 'med', floors: [blank(), W(4.5, 1.4, 2.9, .8, { arch: 'round', hood: 1, belt: true, depth: .35 }), ...rep(n, W(3.65, 1.2, 2.15, .8, { hood: 'lintel', depth: .26 })), W(3.8, 1.2, 2.2, .8, { arch: 'seg', hood: 1, depth: .26 })] }),
  // brick shaft on a stone base with pedimented windows
  corner: n => ({ bays: 9, cornice: 'big', quoins: true, floors: [blank(), W(4.9, 1.5, 3.2, .8, { arch: 'round', hood: 1, belt: true, depth: .45, m: stone }), ...rep(n, W(3.75, 1.3, 2.3, .8, { hood: 'ped', depth: .3 })), W(3.9, 1.3, 2.3, .8, { hood: 'lintel', depth: .3, belt: true })] }),
  chicago: n => ({ bays: 6, edge: .7, cornice: 'big', pil: [{ from: 1, to: 2 + n, w: .62 }], floors: [blank(), W(4.6, 3.1, 3.2, .7, { n: 3, depth: .45, belt: true }), ...rep(n, W(3.85, 3.1, 2.4, .8, { n: 3, depth: .4 })), W(4, 3.0, 2.8, .6, { n: 3, arch: 'seg', hood: 1, depth: .45, belt: true })] }),
};
const spec = (style, n, W_, D, m, o = {}) => { const s = STYLE[style](n); return { ...s, W: W_, D, y: YL, m: { lit: .1, ...M[m], ...o.mo }, bays: Math.max(2, Math.round(s.bays * W_ / 27)), ...o }; };

export default async function build(ctx) {
  const { kit, world, mats, quality } = ctx, K = kit.parts, dens = quality.density, wallMat = avenueMaterial(ctx);
  // chunk helper: g casts shadows, gb does not (right side, backs), gs = invisible shadow massing, gr = road, gf = cloth & leaves
  // The massing of the whole zone is one mesh (each shadow mesh is drawn once per cascade) and relief only casts near the camera.
  const GS = new GeoBuilder(), pause = () => new Promise(r => setTimeout(r));      // a breath between the chunks keeps the loading bar moving
  const chunk = (s0, s1, fn, o = {}) => { const C = { s0, s1, L: s1 - s0, g: new GeoBuilder(), gb: new GeoBuilder(), gs: GS.push().translate(0, 0, -(s0 - 360)), gr: new GeoBuilder(), gf: new GeoBuilder(), o: new THREE.Group(), r: makeRng(s0 * 3 + 17), z: S => -(S - s0) };
    // content that follows the ramp down to the underpass
    C.ramp = f => { const B = [C.g, C.gb, C.gr, C.gf], n = B.map(b => b.P.n); f(); B.forEach((b, i) => { const P = b.P.a; for (let k = n[i]; k < b.P.n; k += 3) P[k + 1] += dip(s0 - P[k + 2]); }); };
    fn(C); GS.pop(); let relief = null;
    for (const [b, m, c, n] of [[C.g, wallMat, true, 'detail'], [C.gb, wallMat, false, 'back'], [C.gr, kit.roadMat, false, 'road'], [C.gf, kit.treeMat, false, 'cloth']]) if (b.tris) { const q = b.mesh(m, { cast: c, name: 'ave-' + n }); C.o.add(q); if (c) relief = q;
      if (n === 'cloth' || o.haze) { q.onBeforeRender = (R, S, cam) => { if (cam.projectionMatrix.elements[2] !== 0) q.geometry.drawRange.count = -1; }; q.onAfterRender = () => { q.geometry.drawRange.count = Infinity; }; } }   // not worth a draw in the roof mirror (known by its oblique near plane)
    const update = relief && ((dt, t, c) => { const a = ctx.camera.position.z - c.z; if (a < 60 && a > -C.L - 20) relief.layers.enable(1); else relief.layers.disable(1); }); world.add({ s0, s1, object: C.o, name: 'avenue', behind: 60, update, ...o }); return C; };
  // place a building. left row: front at x = -15 facing +x; right: front at x facing -x; face: front at S facing the runner. S0 = nearer end, x0 = left end
  const left = (C, S0, sp, x = -15, fn) => { C.g.push().translate(x, 0, C.z(S0)).rotateY(Math.PI / 2); C.gf.push().translate(x, 0, C.z(S0)).rotateY(Math.PI / 2); const top = building(C.g, sp, C.r); fn?.(C.g, C.gf, top); C.g.pop(); C.gf.pop(); };
  const mass = (C, x0, x1, S0, S1, top) => C.gs.set(0).box(x0, -8, C.z(S1), x1, top, C.z(S0));
  const right = (C, S0, sp, x, fn, cap = 99) => { const B = C.gb, f = b => b.push().translate(x, 0, C.z(S0 + sp.W)).rotateY(-Math.PI / 2); f(B); f(C.gf); const top = building(B, sp, C.r); fn?.(B, C.gf, top); B.pop(); C.gf.pop(); mass(C, x, x + sp.D, S0, S0 + sp.W, Math.min(cap, top + .8)); };
  const face = (C, x0, S, sp, fn, cap = 99) => { const B = C.gb; B.push().translate(x0, 0, C.z(S)); C.gf.push().translate(x0, 0, C.z(S)); const top = building(B, sp, C.r); fn?.(B, C.gf, top); B.pop(); C.gf.pop(); mass(C, x0, x0 + sp.W, S, S + sp.D, Math.min(cap, top + .8)); };
  // a few house flags on the fronts, each stretch its own design
  const flags = (g, gf, list, y, flip, r, k = 'flag') => { for (const x of list) flagPole(g, gf, x, flip ? y + 3.4 : y, uv(k), r, { flip, L: 3.1, w: 2.0, h: 1.3 }); };
  const signs = off => ({ signs: Array.from({ length: 8 }, (_, i) => ({ uv: uv('s' + (i + off) % 8), asp: 400 / 62, emit: 1.3 })) });
  const shop = (h = 5.2, off = 0, o = {}) => ({ h, shop: true, warm: true, ...signs(off), ...o });

  // ---- ground: avenue x 8.3..36.6 (five lanes towards the runner, two away, bus lane), pavement to 43, plaza beyond. From S 631 on only the lanes from x = 14 (LANE0) go down to the underpass
  const XL = 8.3, LANES = [.45, 3.75, 7.1, 10.45, 13.8, 17.15, 20.5, 23.85, 27.6], LANE0 = [1.4, 4.75, 8.1, 11.45, 14.8, 18.15, 21.9], XR = 36.6, CW = [377.5, 446, 500, 529.6, 612.4], lx = i => XL + (LANES[i] + LANES[i + 1]) / 2;
  const base = (C, x0 = 28, x1 = 190) => { for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) { const a = x0 + (x1 - x0) * i / 5, b = x0 + (x1 - x0) * (i + 1) / 5, p = -C.L * k / 4, q = -C.L * (k + 1) / 4; C.gr.set(SURF.ASPHALT, '#8d877d', { rough: -.12 }).quad([a, Y - .05, p], [b, Y - .05, p], [b, Y - .05, q], [a, Y - .05, q], { uv: [a, C.s0 - p, b, C.s0 - q] }); } C.gr.set(SURF.ASPHALT, '#8a8a88', { rough: -.2 }).quad([-60, Y - .06, 0], [14, Y - .06, 0], [14, Y - .06, -C.L], [-60, Y - .06, -C.L], { uv: [0, 0, 74, C.L] }); };
  const road = (C, Sa, Sb, x1 = XR, o = {}) => kit.road(C.gr, { x0: XL, x1, z0: C.z(Sa), z1: C.z(Sb), y: Y, lanes: LANES, center: 5, busLane: 7, crosswalks: CW.filter(s => s > Sa && s < Sb).map(C.z), wet: .32, v0: Sa - 360, seed: Sa, ...o });
  const walk = (C, x0, x1, Sa, Sb, o = {}) => kit.sidewalk(C.gr, { x0, x1, z0: C.z(Sa), z1: C.z(Sb), y: Y, kerb: 'x0', seed: Sa, ...o });
  const cross = (C, S0, S1, x0 = XR, x1 = 120, seed = 1, o = {}) => { const w = S1 - S0; kit.road(C.gr, { dir: 'x', x0, x1, z0: C.z(S0), z1: C.z(S1), y: Y, lanes: [.6, w / 2, w - .6], center: 1, wet: .35, crosswalks: [x0 + 3.5], crossDepth: 3.2, stop: 'none', seed, ...o }); };
  const litter = (C, x0, x1, Sa, Sb, n) => { const { gf, r } = C; n *= dens; for (let i = 0; i < n; i++) { const x = r.range(x0, x1), z = C.z(r.range(Sa, Sb)), s = r.range(.35, .9), a = r() * 6.28, c = Math.cos(a) * s, d = Math.sin(a) * s, y = T + .02 + r() * .02; const t = r.range(.7, 1); gf.set(SURF.LEAF, '#fff', { ao: .9, seed: i & 255 }).rgb(t, t * .82, t * .3); const u = leafUV(r.chance(.5) ? 2 : r.int(0, 1)); const V = [[-c + d, -d - c], [c + d, d - c], [c - d, d + c], [-c - d, -d + c]].map(([p, q], k) => gf.v(x + p, y, z + q, 0, 1, 0, u[k === 1 || k === 2 ? 2 : 0], u[k > 1 ? 3 : 1])); gf.tri(V[0], V[2], V[1]).tri(V[0], V[3], V[2]); } };
  const lawn = (C, x0, x1, Sa, Sb) => { const g = C.gr, r = C.r, n = 6; g.set(SURF.CONCRETE, '#cfc8ba', { ao: .9 }).box(x0 - .12, Y, C.z(Sb) - .12, x1 + .12, T + .14, C.z(Sa) + .12, { skip: '-y+y' }); for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const t = r.range(.75, 1.1), p = i => x0 + (x1 - x0) * i / n, q = k => C.z(Sa + (Sb - Sa) * k / n); g.set(SURF.BALLAST, '#fff', { ao: 1 }).rgb(.50 * t, .60 * t, .2 * t).quad([p(i), T + .13, q(k)], [p(i + 1), T + .13, q(k)], [p(i + 1), T + .13, q(k + 1)], [p(i), T + .13, q(k + 1)], { uv: [p(i), -q(k), p(i + 1), -q(k + 1)] }); } };
  const plazaFloor = (C, x0, x1, Sa, Sb, tint = '#d9cdb8') => { const n = Math.ceil((Sb - Sa) / 12), r = C.r; for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const t = r.range(.86, 1); C.gr.set(SURF.SIDEWALK, tint, { ao: t, rough: r.chance(.3) ? -.15 : 0 }).quad([x0 + (x1 - x0) * k / 4, T, C.z(Sa + (Sb - Sa) * i / n)], [x0 + (x1 - x0) * (k + 1) / 4, T, C.z(Sa + (Sb - Sa) * i / n)], [x0 + (x1 - x0) * (k + 1) / 4, T, C.z(Sa + (Sb - Sa) * (i + 1) / n)], [x0 + (x1 - x0) * k / 4, T, C.z(Sa + (Sb - Sa) * (i + 1) / n)]); } };
  const pits = (C, list, s = 1.45) => kit.trees(C.o, { seed: C.s0, list: list.map(([x, S, k = s]) => { const y = T + dip(S); C.gr.set(SURF.BALLAST, '#7a6248', { ao: .8 }).box(x - .75, y - .15, C.z(S) - .75, x + .75, y + .02, C.z(S) + .75, { skip: '-y' }); return [x, y, C.z(S), k]; }) });

  // ---- traffic for the whole zone (own chunk, stays alive while any part is visible) ----------------------------------
  // five lanes come towards the runner: the two beside the deck are fed from the cross street at S 616-630 (mostly taxis and white vans), three come up from the underpass.
  // Of three going away one stays on the avenue, two leave on the diagonal at the landmark and start again beyond it
  { const o = new THREE.Group(), z = S => -(S - 360); world.add({ s0: 360, s1: 690, object: o, name: 'avenue-traffic' }); const sig = CW.map(S => kit.signal(o, z(S))); sig[3] = sig[2];
    const h = z0 => dip(360 - z0), IN = [[380.8, 0], [449.4, 1], [533, 3], [632.6, 4]], all = { y: Y, h, z0: -1, z1: z(686), fade: 4 }, X = { taxi: 2.2, taxi2: 1.1, sedan: 5, suv: 3.8, van: .9, van2: .6, truck: .5, truck2: .3 };
    for (const i of [0, 1, 2]) kit.traffic(o, { ...all, x: lx(i + 2), dir: -1, speed: 7.5 + i * .7, gap: 15 + i * 5, mix: X, seed: 11 + i, stops: IN.map(([S, k]) => ({ z: z(S), signal: sig[k] })) });
    for (const [i, S1] of [[0, 621.6], [1, 618.2]]) kit.traffic(o, { y: Y, path: [[118, z(S1)], [lx(i), z(S1)], [lx(i), -1]], turn: 7, fade: 4, speed: 7 + i * .5, gap: 8.5 + i * 3, mix: i ? { van: 1.7, van2: 1, sedan: 2.8, suv: 2.4, taxi: 1.3, truck: .5 } : { taxi: 2.4, taxi2: 1.6, sedan: 3, van: .9, van2: .5, suv: 2.6 }, seed: 91 + i * 4, stops: [{ at: 118 - 44, signal: sig[4], invert: true }, ...IN.slice(0, 3).map(([S, k]) => ({ at: 118 - lx(i) + S1 - S, signal: sig[k] }))] });
    const OUT = [[374, 0], [442.5, 1], [496.4, 2], [608.8, 4]], hBus = { bus: 1, tour: 1, taxi: 1.6, taxi2: 1, sedan: 2.4 }; kit.traffic(o, { ...all, x: lx(5), dir: 1, speed: 7.2, gap: 7, mix: X, seed: 34, stops: OUT.map(([S, k]) => ({ z: z(S), signal: sig[k] })) });
    for (const [i, S1, mix, gap] of [[6, 514.9, X, 6], [7, 512.8, hBus, 9]]) { kit.traffic(o, { y: Y, path: [[lx(i), -1], [lx(i), z(S1)], [lx(i) + 88, z(S1 + 88)]], turn: 9, speed: 7.2, gap, mix, seed: 29 + i, stops: OUT.slice(0, 3).map(([S, k]) => ({ at: S - 361, signal: sig[k] })) }); kit.traffic(o, { ...all, z0: z(581), x: lx(i), dir: 1, speed: 7, gap, mix: X, seed: 41 + i, stops: [{ z: z(608.8), signal: sig[4] }] }); }
    const Q = (S, d, sg, seed, x0 = 6, at = 44) => kit.traffic(o, { axis: 'x', x0, x1: 118, z: z(S), y: Y, dir: d, speed: 8, gap: 8, mix: { sedan: 4, suv: 3, taxi: 3 }, seed, stops: d < 0 ? [{ x: at, signal: sg, invert: true }] : [] }); Q(370.6, 1, sig[0], 61); Q(363.8, -1, sig[0], 62); Q(522.6, 1, sig[2], 63); Q(515.6, -1, sig[2], 64); Q(626.4, 1, sig[4], 65);
    kit.steam(o, [[29, Y, z(446), 1.7], [32.2, Y, z(405), 1.4], [28.8, Y, z(474), 2.1], [25.4, Y, z(492), 1.6], [16.5, Y, z(505.6), 1.7], [35.4, Y, z(487), 1.5], [28.8, Y, z(520), 2], [22, Y, z(556), 1.6], [28.8, Y, z(594), 1.7], [22, Y, z(606), 1.5], [32, Y, z(622), 1.5], [25, Y, z(388), 1.4], [38, Y, z(456), 1.2]]);
    [34, 80, 62, 30, 60].forEach((n, i) => kit.people(o, { y: Y, seed: 70 + i, count: n, cross: { x0: XL + .6, x1: [XR, XR, XR, 29.6, XR][i], z: z(CW[i]), depth: 3.8, signal: sig[i] } })); }

  // ==== A  S 360-436 ==================================================================================================
  await pause(); chunk(360, 436, C => { const { g, gf, gb, gr, o, r, z } = C; base(C); road(C, 360, 436); walk(C, XR, 43, 374.5, 436); cross(C, 360, 374.5, XR, 120, 5); plazaFloor(C, 43, 100, 424, 436);
    gr.set(SURF.GRANITE_BLOCK, '#b9ad98').quad([XL, -7.2, 0], [120, -7.2, 0], [120, Y, 0], [XL, Y, 0]);          // step down to the neighbouring street
    left(C, 361, spec('brick', 4, 18, 17, 'red', { tank: true }), -15, (g, gf) => { fireEscape(g, 6.4, 5.2, [.1, 4.6, 8.25, 11.9, 15.5]); });
    left(C, 379, spec('chicago', 5, 25, 17, 'lime'), -15.2, (g, gf) => flags(g, gf, [16.4], 1.4, true, r, 'flagC'));
    left(C, 404, spec('corner', 4, 31.6, 17, 'hotel', { mo: { lit: .1 }, tank: true }), -15, (g, gf) => { fireEscape(g, 17.4, 5.2, [4.4, 8.1, 11.9, 15.6]); });
    right(C, 377, { ...spec('chicago', 2, 45, 24, 'brown', { r: {}, tank: true, y: Y }), floors: [shop(5.4, 0), ...STYLE.chicago(2).floors.slice(1)] }, 43.4, (b, gf) => flags(b, gf, [28], 3.4, false, r, 'flagB'), 9);
    K.row(g, { x: XR, y: T, z0: z(376), z1: z(436), side: 1, seed: 3, every: 22, clear: [[z(372), z(381)]] }); pits(C, [[39.6, 384], [39.6, 393], [39.6, 402], [39.6, 411], [39.6, 420], [39.6, 429]]);
    K.signal(g, 37.3, T, z(381.2), -1, { arm: 7.5, col: 'r' }); K.signal(g, 37.3, T, z(359), -1, { arm: 7, col: 'g' });
    kit.people(o, { x0: 37.7, x1: 42.6, y: T, z0: z(376), z1: z(436), count: 36, walk: .75, seed: 5 }); litter(C, 37, 43, 376, 436, 60);
  });

  // ==== B  S 436-512 ==== plaza: cafe terrace, trees, arch, fountain with the monument ==================================
  await pause(); chunk(436, 512, C => { const { g, gf, gb, o, r, z } = C; base(C); road(C, 436, 512); walk(C, XR, 43, 436, 510);
    { const q = (x0, x1, S0, S1, h, t, wet) => C.gr.set(SURF.ASPHALT, '#fff', { rough: -wet }).rgb(t, t * .985, t * .96).quad([x0, Y + h, z(S0)], [x1, Y + h, z(S0)], [x1, Y + h, z(S1)], [x0, Y + h, z(S1)], { uv: [x0, S0 - 360, x1, S1 - 360] });
      for (const [x, S, w, l, t] of [[11, 486.5, 2.4, 6.2, .5], [15.4, 474, 1.7, 9.5, .58], [19.2, 489.2, 3.0, 3.4, .44], [25.6, 480.6, 2.1, 7, .52], [30.4, 488.4, 2.6, 4.6, .47], [13.2, 503.6, 3.6, 2.4, .46], [22.6, 504.4, 2.2, 4.8, .54], [31.8, 505, 1.8, 3.6, .5]]) { q(x - .06, x + w + .06, S - .06, S + l + .06, .0045, .12, .3); q(x, x + w, S, S + l, .0075, t, .42); }
      for (let S = 440; S < 509; S += 4.5) { q(XL + .02, XL + .62, S, S + 4.5, .006, .5, .92); q(XR - .85, XR - .02, S, S + 4.5, .006, .5, .92); }
      for (const [x, S] of [[17.6, 483.6], [24.6, 494.2], [29.1, 477.5], [12.3, 495.4], [20.6, 507.4]]) { C.gr.set(SURF.ASPHALT, '#1c1c1c', { rough: -.1 }).quad([x - .5, Y + .009, z(S - .5)], [x + .5, Y + .009, z(S - .5)], [x + .5, Y + .009, z(S + .5)], [x - .5, Y + .009, z(S + .5)], { uvo: [x, S] }); C.gr.set(SURF.PAINTED_METAL, '#4a4743', { ao: .85, rough: -.25 }).cyl([x, Y, z(S)], [x, Y + .014, z(S)], .37, .37, 14); } } plazaFloor(C, 43, 104, 436, 511, '#e2d4ba'); kit.sidewalk(C.gr, { x0: XR, x1: 104, z0: z(510), z1: z(511.6), y: Y, kerb: 'all' });
    // left row: pale cast-iron arcades with a fire escape, warm stone piers, a narrow white front, brick with a green cornice, tall tan front
    left(C, 436, spec('castiron', 4, 20.5, 17, 'iron', { l: 'plain', r: 'plain', tank: true }), -15, (g, gf) => { fireEscape(g, 11.6, 5, [3.8, 8.1, 12.4, 16.7]); });
    left(C, 456.5, spec('piers', 5, 14.5, 18, 'sand', { l: 'plain', r: 'plain' }), -15.1, (g, gf) => flags(g, gf, [11.3], 1.6, true, r, 'flagB'));
    left(C, 471, spec('ironflat', 4, 9.4, 17, 'white', { r: 'plain' }), -15);
    left(C, 480.4, spec('brick', 2, 12.6, 17, 'green', { cornice: 'big', r: 'plain', tank: true }), -14.9, g => fireEscape(g, 3.6, 5.2, [.4, 4.1, 7.8, 11.4]));
    left(C, 493, spec('palazzo', 5, 19, 18, 'tan', { l: 'plain', r: 'plain', tank: true }), -15.2);
    lawn(C, 60, 80, 446, 470); lawn(C, 86, 102, 440, 478); lawn(C, 63, 76, 478, 494);
    for (let i = 0; i < 12; i++) { const x = 45.8 + (i % 3) * 3.7 + r.range(-.4, .4), S = [450, 471, 476, 490][Math.floor(i / 3)] + r.range(-.6, .6); K.umbrella(g, x, T, z(S), '#f4ead6', i % 4 === 1 ? '#f7931a' : '#e9dcc2', 1.6); }
    K.kiosk(g, 47, T, z(459), -Math.PI / 2, { w: 4.2 }); K.kiosk(g, 53, T, z(466), -Math.PI / 2, { w: 3.6, body: '#7a1f1c' }); K.kiosk(g, 56, T, z(479), 0, { w: 4 }); K.kiosk(g, 45.4, T, z(486), -Math.PI / 2, { w: 4.4, body: '#23355c' });
    const PL = [[44.2, 440], [44.2, 453], [44.2, 466], [44.2, 480], [57, 440], [57, 453], [57, 466], [57, 480]]; for (const [x, S] of PL) K.twinLamp(g, x, T, z(S), 4.8); for (const [a, b] of [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [0, 5], [4, 1], [1, 6], [5, 2], [2, 7], [6, 3]]) K.festoon(g, [PL[a][0], T + 4.9, z(PL[a][1])], [PL[b][0], T + 4.9, z(PL[b][1])], 1.1, 1);
    for (let i = 0; i < 7; i++) K.bench(g, 43.6, T, z(440 + i * 9), Math.PI / 2); for (const S of [444, 471, 494]) K.planter(g, 44, T, z(S), .8, 2.6, .6, S);
    // three tall masts with flags in the wind
    for (const [x, S, h, k0] of [[47.5, 482, 14.5, 'flagB'], [55, 487.5, 16, 'flag'], [63.5, 494, 17, 'flagC']]) { const F = uv(k0), t0 = Y + h - 4.6, wd = 6.2, n = 10; g.set(SURF.PAINTED_METAL, '#d8d2c4').cyl([x, Y, z(S)], [x, Y + h, z(S)], .13, .07, 8).set(SURF.GOLD).sphere(x, Y + h + .14, z(S), .2, 8, 6); g.set(L, '#e8dcc6').box(x - .6, Y, z(S) - .6, x + .6, T + .7, z(S) + .6, { skip: '-y' });
      const pt = (u, v) => [x + .1 + u * wd * .97, t0 + v * 4 - u * u * .5 + Math.sin(u * 5) * .12, z(S) + Math.sin(u * 7.5 + S) * .42 * u + (1 - v) * u * .3], U = u => F[0] + (F[2] - F[0]) * u, V = v => F[1] + (F[3] - F[1]) * v; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) gf.set(SURF.SIGN, '#fff').quad(pt(i / n, k / 3), pt((i + 1) / n, k / 3), pt((i + 1) / n, (k + 1) / 3), pt(i / n, (k + 1) / 3), { uv: [U(i / n), V(k / 3), U((i + 1) / n), V((k + 1) / 3)], ao: [i / n, (i + 1) / n, (i + 1) / n, i / n] }); }
    // arch at the far end of the lawns
    g.push().translate(87, T, z(502)).scale(.8); const A = { wall: L, tint: '#f0e4cc', trimS: L, trim: '#fff3dc', frame: '#333' }; const front = d => { cell(g, -8.5, 8.5, 0, 14.6, { ow: 7.4, oh: 12.8, sill: 0, arch: 'round', depth: d, hood: 1, ring: .7, open: true, sillBox: false }, A, r); g.set(L, A.trim); for (const x of [-7.6, -4.9, 4.9, 7.6]) { g.cyl([x, 1.7, .55], [x, 12.6, .55], .5, .43, 12, { caps: false }).box(x - .7, 0, 0, x + .7, 1.7, 1.15, { skip: '-z-y' }).box(x - .62, 12.6, 0, x + .62, 13.5, 1.1, { skip: '-z' }); } cornice(g, -8.5, 8.5, 15.6, A, 'big', .9); g.set(L, A.tint).box(-8.3, 15.6, -6, 8.3, 19.2, 0, { skip: '-y-z' }); cornice(g, -8.3, 8.3, 20, A, 'med', .9); g.set(SURF.SIGN, '#fff').quad([-6.6, 16.5, .02], [6.6, 16.5, .02], [6.6, 17.7, .02], [-6.6, 17.7, .02], { uv: uv('arch') }); };
    front(6); g.set(L, A.tint).box(-8.5, 0, -6, -8.48, 14.6, 0, { skip: '+x' }).box(8.48, 0, -6, 8.5, 14.6, 0, { skip: '-x' }).box(-8.3, 14.6, -6, 8.3, 20, -5.9); for (const x of [-8.5, 3.7]) g.box(x, 0, -6, x + 4.8, 14.6, -5.98); g.push().rotateY(-Math.PI / 2).translate(-6, 0, 8.5); cornice(g, 0, 6, 15.6, A, 'big', .9); cornice(g, 0, 6, 20, A, 'med', .9); g.pop(); g.set(SURF.GOLD).push().translate(0, 23.4, -3); bitcoin3D(g, 5, .8); g.pop(); g.set(L, A.trim).box(-2.6, 20, -4.6, 2.6, 20.7, -1.4); g.pop();
    // fountain + golden B on a granite drum at the tip of the plaza
    g.push().translate(50.5, T, z(501.5)); g.set(SURF.GRANITE_BLOCK, '#e8ddca', { ao: .95 }).lathe([[6.4, 0], [6.4, .55], [6.6, .6], [6.6, .75], [6.0, .75], [6.0, .3]], 32); g.set(SURF.DARK_GLASS, '#9fd0d8').lathe([[6.0, .52], [2.0, .53]], 32); g.set(SURF.GRANITE_BLOCK, '#d9ccb8', { ao: .9 }).lathe([[2.1, .3], [2.1, 1.0], [1.7, 1.1], [1.55, 3.1], [1.9, 3.3], [1.9, 3.6], [0.01, 3.62]], 20); g.set(SURF.GOLD).push().translate(0, 6.35, 0).rotateY(-.12); bitcoin3D(g, 4.0, .75); g.pop(); g.set(SURF.FABRIC, '#f2f5f4', { emit: .25 }); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; const p = t => [Math.cos(a) * (5.4 - 3 * t), .55 + 2.3 * 4 * t * (1 - t) * .5, Math.sin(a) * (5.4 - 3 * t)]; g.tube([0, .2, .4, .6, .8, 1].map(p), .035, 4); } g.pop();
    K.row(g, { x: XR, y: T, z0: z(436), z1: z(508), side: 1, seed: 6, every: 22, clear: [[z(442), z(450)], [z(496), z(504)]] }); K.signal(g, 37.3, T, z(442.4), -1, { arm: 7.5, col: 'r' }); K.signal(g, 37.3, T, z(496), -1, { arm: 7.5, col: 'r' });
    pits(C, [[39.6, 453], [39.6, 459], [39.6, 473], [39.6, 484], [39.6, 495]]);
    kit.trees(o, { seed: 21, list: [[48, 443, 1.3], [50.5, 456, 1.3], [55, 449, 1.35], [49, 473, 1.3], [54, 491, 1.3], [46, 492.5, 1.2], [62, 444, 1.45], [69, 452, 1.6], [75, 441, 1.45], [61, 458, 1.5], [82, 456, 1.55], [89, 446, 1.55], [96, 458, 1.6], [90, 470, 1.55], [66, 468, 1.6], [75, 474, 1.45], [98, 482, 1.55], [64, 484, 1.45], [71, 491, 1.5], [88, 488, 1.6], [97, 497, 1.5], [66, 503, 1.35], [92, 505, 1.5]].map(([x, S, k]) => [x, T, z(S), k * 1.16]) });
    kit.people(o, { x0: 37.7, x1: 42.6, y: T, z0: z(436), z1: z(509), count: 62, walk: .7, seed: 8 }); kit.people(o, { x0: 43.6, x1: 58, y: T, z0: z(438), z1: z(496), count: 74, walk: .3, seed: 9 }); kit.people(o, { x0: 57, x1: 76, y: T, z0: z(494), z1: z(509), count: 34, walk: .4, seed: 10 }); litter(C, 37, 100, 436, 510, 330);
  });

  // ==== C  S 512-580 ==== crossing, flatiron landmark, diagonal street ==================================================
  await pause(); chunk(512, 580, C => { const { g, gf, gb, gr, o, r, z } = C; base(C); road(C, 512, 580, 29.5, { lanes: LANES.slice(0, 7), busLane: undefined }); cross(C, 512, 526, XR, 120, 9);
    left(C, 512, spec('roman', 4, 23, 18, 'grey', { l: 'plain', r: 'plain' }), -15, (g, gf) => flags(g, gf, [19.5], 1.3, true, r));
    left(C, 535, spec('brick', 5, 30.5, 18, 'brown', { l: 'plain', r: 'plain', tank: true }), -15.2, (g, gf) => { fireEscape(g, 11.8, 5.6, [.8, 4.45, 8.1, 11.75, 15.4]); });
    // red brick with green bay windows on a stone base (its near half passes while the corner building behind the mews is in view)
    { const n = 5, h = 3.85, sp = { ...spec('corner', n, 24, 18, 'red', { l: 'plain', r: 'plain', mo: { lit: .24 } }), bays: 8, edge: .5 }; sp.floors = [blank(), W(5.6, 1.55, 3.7, .8, { arch: 'round', hood: 1, belt: true, depth: .45, m: stone }), ...rep(n, W(h, 1.25, 2.3, .85, { hood: 'flat', depth: .3 })), W(1.2, .01, .01, .5, { flat: true, belt: true })]; sp.floors.forEach((f, i) => { if (i > 1) f.omit = [1, 3, 5, 7]; }); const bw = 23 / 8;
      left(C, 565.6, sp, -15.3, (g, gf) => { const m = { ...sp.m, lit: .3 }; for (const i of [1, 3, 5, 7]) bayStack(g, .5 + bw * (i + .5), 2.95, Array.from({ length: n }, (_, k) => YL + 8.8 + k * h), h, m, r); }); }
    // the landmark: rounded prow towards the runner, one face on the avenue, one on the diagonal
    const n = 14, mF = { wall: L, tint: '#ece7df', trimS: L, trim: '#faf6ee', frame: '#4a4640', cor: '#f0ebe2', gao: .5, lit: .13, blind: .42 }; const FL = [shop(6.2, 3, { awnings: false, n: 8 }), W(4.6, 1.25, 3.2, .7, { arch: 'round', hood: 1, belt: true, depth: .35 }), ...rep(3, W(3.55, 1.4, 2.35, .7, { depth: .34, hood: 'lintel' })), W(3.7, 1.4, 2.35, .7, { depth: .34, belt: true }), ...Array.from({ length: n - 6 }, (_, i) => W(3.5, 1.38, 2.3, .7, { depth: .32, hood: i % 4 === 1 ? 'flat' : 'lintel', belt: i % 4 === 3 })), W(3.8, 1.4, 2.35, .7, { depth: .34, belt: true }), W(4.6, 1.3, 3.2, .7, { arch: 'round', hood: 1, depth: .35 })];
    const side = (x, S, ry, w, bays, shopN, edge = .3) => { gb.push().translate(x, 0, z(S)).rotateY(ry); const t = facade(gb, { W: w, y: Y, bays, edge, m: mF, cornice: 'big', floors: FL.map((f, i) => i ? f : { ...f, n: shopN }) }, r); gb.pop(); return t; };
    const cx = 40, cS = 548, R0 = 7, N = 8, be = Math.PI / 4, ang = i => Math.PI - (Math.PI - be) * i / N, pr = i => [cx + Math.cos(ang(i)) * R0, cS - Math.sin(ang(i)) * R0], q = pr(N), D = 27;   // S decreases towards the runner
    for (let i = 0; i < N; i++) { const p = pr(i), e = pr(i + 1), w = Math.hypot(e[0] - p[0], e[1] - p[1]); side(p[0], p[1], Math.atan2(e[1] - p[1], e[0] - p[0]), w, 1, 1, .12); }
    const top = side(33, 577, -Math.PI / 2, 577 - cS, 11, 5); side(q[0], q[1], Math.PI / 2 - be, D, 10, 5); const P = [...Array.from({ length: N + 1 }, (_, i) => pr(i)), [q[0] + D * Math.sin(be), q[1] + D * Math.cos(be)], [33, 577]];
    C.gs.set(0); P.forEach((a, i) => { const b = P[(i + 1) % P.length]; C.gs.quad([a[0], -8, z(a[1])], [b[0], -8, z(b[1])], [b[0], 5, z(b[1])], [a[0], 5, z(a[1])]); }); gb.set(SURF.BRICK_BROWN, '#d8c8b8').quad([P[N + 1][0], Y, z(P[N + 1][1])], [33, Y, z(577)], [33, top, z(577)], [P[N + 1][0], top, z(P[N + 1][1])]);
    walk(C, 29.5, 34, 541, 580, { seed: 8 }); kit.sidewalk(gr, { x0: 31, x1: 46, z0: z(532.5), z1: z(543), y: Y, kerb: 'all', seed: 4 });
    // diagonal street, local frame along the right face of the landmark
    gr.push().translate(q[0], 0, z(q[1])).rotateY(-be); kit.sidewalk(gr, { x0: -1, x1: 4, z0: 3, z1: -84, y: Y, kerb: 'x1', seed: 14 }); kit.road(gr, { x0: 4, x1: 16, z0: 2, z1: -84, y: Y, lanes: [.4, 4, 7.6, 11.6], wet: .4, crosswalks: [-1.6], seed: 15 }); kit.sidewalk(gr, { x0: 16, x1: 21, z0: -4, z1: -84, y: Y, kerb: 'x0', seed: 16 }); gr.pop();
    // far side of the crossing: low warm blocks facing the plaza
    kit.sidewalk(gr, { x0: 60, x1: 120, z0: z(526), z1: z(531), y: Y, kerb: 'all', seed: 21 });
    const low = (x0, W_, D, n, m, off, o = {}) => face(C, x0, 531, { W: W_, D, y: Y, bays: Math.round(W_ / 2.9), edge: .5, m: { lit: .24, ...M[m] }, cornice: 'med', l: {}, tank: true, floors: [shop(5, off, { awnP: .9 }), W(4.4, 1.5, 2.9, .8, { depth: .3, belt: true, arch: 'round', hood: 1 }), ...rep(n, W(3.6, 1.3, 2.2, .8, { hood: 'lintel', depth: .25 }))], ...o }, null, 2);
    low(74, 14, 12, 2, 'red', 1); low(88, 17, 18, 1, 'sand', 4); low(105, 18, 18, 3, 'brown', 6);
    { const x = 74.4, y = 15.4, S = 532.4; gb.set(SURF.PAINTED_METAL, '#2c2622'); for (const a of [1, 5, 9, 13]) gb.box(x + a, y - 3, z(S + 1), x + a + .18, y, z(S + .8), { skip: '-y' }); gb.box(x, y - .3, z(S + .8), x + 14, y + 6.2, z(S + .5)); gb.set(SURF.SIGN, '#fff', { emit: .9 }).quad([x + .2, y - .1, z(S) - .48], [x + 13.8, y - .1, z(S) - .48], [x + 13.8, y + 6, z(S) - .48], [x + .2, y + 6, z(S) - .48], { uv: uv('bill') }); }
    K.signal(g, 31, T, z(526.8), -1, { arm: 8, col: 'r' }); pits(C, [[31.6, 556], [31.6, 566], [31.6, 575], [34, 535.4, 1.35], [38.6, 534.4, 1.45], [44, 536.6, 1.5], [58, 528.5, 1.2], [70, 528.6], [80, 528.6], [90, 528.6], [100, 528.6]], 1.15); K.kiosk(g, 40, T, z(537), 0, { w: 4.2 }); for (const x of [34.5, 44]) K.twinLamp(g, x, T, z(534), 4.8);
    kit.people(o, { x0: 32, x1: 45.4, y: T, z0: z(533), z1: z(540.6), count: 30, walk: .4, seed: 15 }); kit.people(o, { x0: 61, x1: 118, y: T, z0: z(526.8), z1: z(530.4), count: 34, walk: .7, seed: 14 }); kit.people(o, { x0: 30, x1: 32.6, y: T, z0: z(544), z1: z(579), count: 14, walk: .8, seed: 18 });
  });

  // ==== D  S 580-672 ==== mews, corner building, last fronts; square and brick corner block on the right; ramp to the underpass ==
  await pause(); chunk(580, 672, C => { const { g, gf, gb, gr, o, r, z } = C, X1 = XR; C.ramp(() => { base(C); road(C, 580, 631); road(C, 631, 669, XR, { x0: 14, lanes: LANE0, center: 3, busLane: 5 }); });
    left(C, 601, spec('corner', 7, 26, 24, 'hotel', { l: { bays: 7 }, tank: true }), -15, (g, gf) => { blade(g, 12.6, 4.4, 14.4, 1.8, uv('hotel'), { emit: 1.3 }); });
    left(C, 627, spec('castiron', 5, 13, 18, 'iron2', { mo: { lit: .2 }, l: 'plain', r: 'plain' }), -15.1, g => fireEscape(g, 4, 4.8, [3.8, 8.1, 12.4, 16.7, 21]));
    left(C, 640, spec('palazzo', 4, 12.5, 18, 'lime', { mo: { lit: .2 }, l: 'plain', r: {} }), -15, (g, gf) => flags(g, gf, [10], 3.2, true, r, 'flagC'));
    pits(C, [[-19, 594.6, 1.35], [-26.5, 596.5, 1.4]]); gb.set(SURF.BRICK_BROWN, '#e8d2be').quad([-60, Y, z(602)], [-38, Y, z(602)], [-38, 16, z(602)], [-60, 16, z(602)]);
    // square behind the landmark, cross street, corner block with the painted wall and glowing shops
    walk(C, X1, 100, 580, 614.6, { kerb: 'x0', seed: 11 }); cross(C, 616, 630, X1, 118, 13); C.ramp(() => { walk(C, X1, 41, 631, 668, { seed: 12 }); walk(C, 41, 96, 630.4, 636, { kerb: 'none', seed: 13 }); });
    const cb = { ...STYLE.corner(5), W: 38, D: 52, y: Y, m: M.corner, bays: 10, cornice: 'big', quoins: true, tank: true, floors: [shop(6.8, 2, { awn: ['#1f5a40', '#24644a', '#6e1f1b'], awnP: .4, zt: 4.6 }), W(5.8, 2, 4, .9, { arch: 'round', hood: 1, belt: true, depth: .5, m: stone }), ...rep(4, W(4.2, 1.6, 2.75, .8, { hood: 'flat', depth: .32 })), W(4.3, 1.6, 2.8, .8, { arch: 'seg', hood: 1, depth: .32 })] };
    cb.r = { bays: 13, floors: cb.floors.map((f, i) => i > 2 && i < 5 ? { ...f, omit: [3, 4, 5, 6] } : f) };
    right(C, 632, cb, 41, (b, gf) => { blade(b, 36.2, 9.6, 21.8, 2.1, uv('satoshi'), { emit: 1.1 });
      b.push().translate(cb.W, 0, 0).rotateY(Math.PI / 2); const bx = .5 + 51 / 13 * 3; b.set(SURF.SIGN, '#fff').quad([bx + .8, 13.4, .03], [bx + 14.9, 13.4, .03], [bx + 14.9, 21.2, .03], [bx + .8, 21.2, .03], { uv: uv('ghost') }); b.pop(); }, 20);
    { const n = 7; gb.set(SURF.GRANITE_BLOCK, '#cfc0a6', { ao: .92 }); for (let i = 0; i < n; i++) { const a = 632 + 38 * i / n, b = 632 + 38 * (i + 1) / n; gb.quad([40.96, Y + dip(b) - .1, z(b)], [40.96, Y + dip(a) - .1, z(a)], [40.96, Y + .35, z(a)], [40.96, Y + .35, z(b)], { uv: [a, 0, b, 5] }); } }   // stone base that follows the ramp down
    K.signal(g, 37.3, T, z(609.4), -1, { arm: 8, col: 'r' }); K.kiosk(g, 42, T, z(600), -Math.PI / 2, { w: 4.2 }); for (const [x, S] of [[38, 588], [38, 601], [52, 611]]) K.twinLamp(g, x, T, z(S), 4.8); C.ramp(() => K.row(g, { x: X1, y: T, z0: z(633), z1: z(664), side: 1, seed: 17, every: 16 }));
    pits(C, [[45.5, 606.4, 1.3], [54, 609, 1.4], [39, 594, 1.2], [38.4, 635.6, 1.2], [38.4, 643, 1.2], [38.4, 650.4, 1.2], [38.4, 657.8, 1.2]]); litter(C, 37, 60, 582, 614, 60);
    kit.people(o, { x0: 37, x1: 60, y: T, z0: z(582), z1: z(613), count: 46, walk: .5, seed: 24 }); kit.people(o, { x0: 42, x1: 90, y: T, z0: z(630.8), z1: z(631.9), count: 26, walk: .8, seed: 25 }); kit.people(o, { x0: 36.6, x1: 40.6, y: T - .6, z0: z(637), z1: z(648), count: 10, walk: .8, seed: 26 });
    // forecourt left of the portal: the row ends early so that the wing with its lantern and fan window stays in view
    kit.trees(o, { seed: 77, list: [[-16.6, T + .4, z(666.8), 1.12], [-24, T, z(667.5), 1.2], [-21, T, z(657), 1.1]] }); gr.set(SURF.SIDEWALK, '#e2d4ba').quad([-60, Y, z(652)], [-13, Y, z(652)], [-13, Y, z(672)], [-60, Y, z(672)]);
  }, { far: 760 });

  // ==== E  S 669-760 ==== road underpass below the right half of the portal, bluff beyond its wings ==========================
  await pause(); chunk(669, 760, C => { const { g, gb, gr, o, r, z } = C, st = '#dccfb6', G2 = SURF.GRANITE_BLOCK, V = -7;
    kit.road(gr, { x0: 14, x1: 40, z0: 0, z1: z(690), y: V, lanes: LANE0, center: 4, wet: .4, v0: 309, seed: 9, marks: false }); gr.set(SURF.ASPHALT, '#8a8a88', { rough: -.2 }).quad([-60, V - .02, 0], [14, V - .02, 0], [14, V - .02, z(680)], [-60, V - .02, z(680)], { uv: [0, 0, 74, 11] });
    { const yT = -1.72, ze = z(690); g.set(G2, st, { ao: .95 }).box(13.7, V, ze, 14.6, yT, 0, { skip: '-y' }).box(39.6, V, ze, 41, yT, 0, { skip: '-y' }).box(26, V, ze, 27, yT, .1, { skip: '-y' }).box(13.7, yT - .9, ze, 41, yT, 0, {}); g.set(L, '#efe4cf'); mold(g, 13.6, 41.1, [[0, yT - .15], [.15, yT - .1], [.3, yT + .05], [.3, yT + .2], [0, yT + .24]]); g.set(SURF.SIGN, '#fff').quad([21.5, yT - .82, .02], [32.5, yT - .82, .02], [32.5, yT - .12, .02], [21.5, yT - .12, .02], { uv: uv('under') }); g.set(SURF.PLAIN, '#1a1714', { ao: .25 }).box(14.6, V, ze - .1, 39.6, yT, ze); g.set(SURF.LIGHT, '#ffcf90', { emit: 9 }); for (let S = 671; S < 689; S += 4) for (const x of [20.3, 33.3]) g.box(x - 1.4, yT - .98, z(S) - .12, x + 1.4, yT - .92, z(S) + .12); g.set(SURF.ROOF_TAR, '#a39a88').quad([13.7, yT + .01, 0], [41, yT + .01, 0], [41, yT + .01, z(674)], [13.7, yT + .01, z(674)]); }
    // bluff right of the portal: buttressed wall, terrace with trees; the left side only closes the view
    const bluff = (x0, x1, S, y1, bays) => { const w = x1 - x0, bw = w / bays, MW = { wall: G2, tint: st, trimS: L, trim: '#efe4cf' }; g.push().translate(x0, 0, z(S)); g.set(G2, st).quad([0, V, 0], [w, V, 0], [w, y1, 0], [0, y1, 0], { uvo: [0, V], ao: [.75, .75, 1, 1] }); for (let i = 0; i <= bays; i++) g.box(i * bw - .8, V, 0, i * bw + .8, y1 - 1, .7, { skip: '-z-y', aoY: [.7, 1] }); cornice(g, 0, w, y1 + .4, MW, 'med', 1.1); g.set(L, '#efe4cf').box(0, y1 + 1.25, .15, w, y1 + 1.45, .55); for (let x = .3; x < w; x += .7) g.box(x, y1 + .4, .25, x + .22, y1 + 1.25, .45, { skip: '-y+y-z' }); g.pop(); g.set(SURF.BALLAST, '#fff', { ao: .9 }).rgb(.5, .54, .24).quad([x0, y1 + .38, z(S)], [x1, y1 + .38, z(S)], [x1, y1 + .38, z(756)], [x0, y1 + .38, z(756)]); };
    bluff(46.2, 124, 672.4, 15.2, 9); bluff(-90, -46.2, 672.4, 15.2, 5); kit.trees(o, { seed: 41, list: Array.from({ length: 9 }, (_, i) => [50 + i * 7.4, 15.6, z(676 + (i % 3) * 3), 1.15]) });
  }, { far: 760 });

  // ==== hazy blocks behind the plaza and along the diagonal (no relief, cheap) ================================================
  await pause(); chunk(440, 700, C => { const { r } = C, fl = (n, m, o = {}) => ({ y: Y, edge: .5, m: { lit: .16, blind: .4, ...M[m] }, cornice: 'med', tank: r.chance(.7), floors: [W(5.4, 1.6, 3.4, .8, { flat: true }), W(4.4, 1.5, 2.9, .8, { flat: true, belt: true, arch: 'round' }), ...rep(n, W(3.7, 1.35, 2.2, .85, { flat: true })), W(4, 1.4, 2.6, .7, { flat: true, belt: true, arch: 'seg' })], ...o });
    const east = (x, S, W_, D, n, m) => right(C, S, { ...fl(n, m), W: W_, D, bays: Math.round(W_ / 3), r: {} }, x, null, 8), south = (x, S, W_, D, n, m, o) => face(C, x, S, { ...fl(n, m, o), W: W_, D, bays: Math.round(W_ / 3), l: {} }, null, 8);
    east(120, 440, 34, 22, 3, 'tan'); east(121, 476, 30, 22, 2, 'red'); south(124, 531, 26, 22, 5, 'sand'); south(152, 540, 30, 22, 8, 'lime');
    south(96, 596, 22, 20, 4, 'red'); south(119, 590, 26, 20, 6, 'tan'); south(95, 640, 30, 22, 8, 'brown'); south(148, 610, 34, 24, 9, 'red'); 
    // stepped white hotel tower in the haze
    for (const [x, w, n, y] of [[116, 40, 8, Y], [121, 30, 5, 38], [127, 18, 3, 60]]) south(x, 668 + (40 - w) / 2, w, 24 - (40 - w) * .4, n, 'white', { y, tank: false, floors: rep(n + 1, W(3.9, 1.3, 2.3, .85, { flat: true })) });
    south(168, 660, 34, 26, 12, 'lime2');
  }, { behind: 60, far: 900, haze: true });
  { const m = GS.mesh(mats.surface, { name: 'ave-shadow' }), o = new THREE.Group(); m.layers.set(1); o.add(m); world.add({ s0: 360, s1: 760, object: o, name: 'avenue-massing', behind: 40 }); }
  return {};
}
