// HODL AVENUE (S 360-680): limestone / cast-iron facades on the left, a wide avenue below the viaduct on the right, park, plaza with the
// Bitcoin monument, a flatiron tower, and the terraces around the tunnel portal.
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { makeRng } from '../util.js';
import { registerSign, bitcoinB } from './signs.js';
import { sheetUV } from './streetkit_cars.js';
import { leafUV } from './streetkit_trees.js';
import { facade, building, fireEscape, flagPole, cell, cornice, mold, waterTank, archPts } from './avenue_facade.js';

const Y = -7, T = Y + .15;                       // street, top of pavement
const SH = 1024, R = { flag: [8, 8, 240, 156], hotel: [262, 8, 72, 420], hodl: [350, 8, 110, 330], ghost: [474, 8, 330, 220], bill: [474, 244, 400, 190], arch: [8, 446, 800, 56], s0: [8, 520, 400, 62], s1: [8, 598, 400, 62], s2: [8, 676, 400, 62], s3: [8, 754, 400, 62], s4: [424, 520, 400, 62], s5: [424, 598, 400, 62], s6: [424, 676, 400, 62], s7: [424, 754, 400, 62], ledger: [8, 832, 600, 56], under: [8, 904, 600, 60], node: [820, 8, 110, 220], satoshi: [840, 446, 150, 480] };
registerSign('ave-sheet', SH, SH, c => {
  const box = (k, bg, fn) => { const [x, y, w, h] = R[k]; c.save(); c.beginPath(); c.rect(x - 6, y - 6, w + 12, h + 12); c.clip(); if (bg) { c.fillStyle = bg; c.fillRect(x - 6, y - 6, w + 12, h + 12); } c.translate(x, y); c.textAlign = 'center'; c.textBaseline = 'middle'; fn(w, h); c.restore(); };
  const t = (s, x, y, f, col) => { c.font = f; c.fillStyle = col; c.fillText(s, x, y); }; const vert = (s, x, y0, dy, f, col) => [...s].forEach((ch, i) => t(ch, x, y0 + i * dy, f, col));
  box('flag', '#f28a12', (w, h) => { c.fillStyle = '#fff6e6'; c.fillRect(-6, h * .8, w + 12, 9); c.fillRect(-6, h * .9, w + 12, 9); c.beginPath(); c.arc(w / 2, h * .39, 50, 0, 7); c.fill(); c.fillStyle = '#e07b0a'; bitcoinB(c, w / 2, h * .39, 62); });
  box('hotel', '#3a0f12', (w, h) => { c.strokeStyle = '#ffd9a0'; c.lineWidth = 3; c.strokeRect(5, 5, w - 10, h - 10); vert('HOTEL', w / 2, 52, 62, '58px Anton', '#ffe9c8'); c.fillStyle = '#ffb02e'; bitcoinB(c, w / 2, h - 58, 58); });
  box('hodl', '#141722', (w, h) => { vert('HODL', w / 2, 52, 70, '72px Anton', '#ffb347'); t('SINCE 2009', w / 2, h - 26, '600 20px Oswald', '#e8e2d2'); });
  box('ghost', '#4a2a22', (w, h) => { t('LEDGER & SONS', w / 2, 38, '700 40px Playfair', '#d9c7ad'); t('COLD WALLETS', w / 2, 96, '54px Anton', '#e2cfb4'); t('· KEYS · SEEDS · VAULTS ·', w / 2, 146, '600 24px Oswald', '#d0b999'); t('EST. BLOCK 1', w / 2, 188, '700 28px Playfair', '#d9c7ad'); });
  box('bill', '#efe2c6', (w, h) => { c.fillStyle = '#e07b12'; c.fillRect(-6, h * .68, w + 12, h * .4); t('21,000,000', w / 2, 64, '84px Anton', '#1b1a18'); t('AND NOT ONE MORE', w / 2, h * .84, '42px Anton', '#fff6e6'); });
  box('arch', '#c9bda4', (w, h) => { t('VIRES · IN · NUMERIS', w / 2, h / 2 + 2, '700 46px Playfair', '#55493a'); });
  const S = [['HALVING DINER', '#7a1512', '#ffe2b0', '44px Alfa'], ['NONCE NOODLES', '#0f3b36', '#ffd27a', '46px Anton'], ['WHITEPAPER BOOKS', '#efe6d0', '#22303f', '700 38px Playfair'], ['SEED PHRASE FLORIST', '#23412c', '#f3e6c4', '40px Lobster'], ['MEMPOOL BAR', '#101218', '#ff9a2e', '48px Anton'], ['DIFFICULTY GYM', '#1c2f66', '#ffffff', '46px Anton'], ['SATS SALOON', '#54230f', '#ffdf9e', '44px Alfa'], ['THE GENESIS CAFE', '#e8dcc0', '#7a3b0c', '42px Lobster']]; S.forEach(([s, b, f, font], i) => box('s' + i, b, (w, h) => t(s, w / 2, h / 2 + 2, font, f)));
  box('ledger', '#cdbf9f', (w, h) => { t('HODL AVENUE TRUST CO.', w / 2, h / 2 + 2, '700 42px Playfair', '#4a3f30'); });
  box('under', '#a99d88', (w, h) => { t('GENESIS TUNNEL · ROAD LEVEL', w / 2, h / 2 + 2, '600 36px Oswald', '#393226'); });
  box('node', '#f7931a', (w, h) => { t('RUN', w / 2, 46, '58px Anton', '#fff'); t('A', w / 2, 104, '48px Anton', '#40210a'); t('NODE', w / 2, 166, '56px Anton', '#fff'); });
  box('satoshi', '#1c1210', (w, h) => { c.strokeStyle = '#e07b12'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12); vert('SATOSHI', w / 2, 62, 58, '58px Anton', '#ffc27a'); });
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
const L = SURF.LIMESTONE, M = {
  lime: { wall: L, tint: '#ece6da', trimS: L, trim: '#fbf6ec', frame: '#3b3a34' }, lime2: { wall: L, tint: '#d9d0c2', trimS: L, trim: '#ece5d8', frame: '#2c3a34' }, grey: { wall: L, tint: '#cfcdc8', trimS: L, trim: '#e6e4de', frame: '#2a2c2e' },
  iron: { wall: SURF.STUCCO, tint: '#ded6c4', trimS: SURF.STUCCO, trim: '#ece5d6', frame: '#23302b' }, iron2: { wall: SURF.STUCCO, tint: '#b9b6a6', trimS: SURF.STUCCO, trim: '#cac6b4', frame: '#1f2a26', cor: '#5f8a76' },
  red: { wall: SURF.BRICK_RED, tint: '#e8d6cc', trimS: L, trim: '#eadcc4', frame: '#e8e0d0' }, brown: { wall: SURF.BRICK_BROWN, tint: '#f0e0d4', trimS: SURF.TERRACOTTA, trim: '#d8b094', frame: '#2a2520' }, tan: { wall: SURF.BRICK_TAN, tint: '#f2e6d4', trimS: L, trim: '#f0e4cc', frame: '#33302a', cor: '#6f9a84' } };
const W = (h, ow, oh, sill, o = {}) => ({ h, ow, oh, sill, ...o });
const rep = (n, f) => Array.from({ length: n }, () => ({ ...f }));
const blank = h => ({ h, blank: true });

// facade recipes: functions of the number of regular floors
const STYLE = {
  palazzo: n => ({ bays: 9, cornice: 'big', quoins: true, floors: [blank(5.2), W(4.8, 1.6, 3.5, .7, { arch: 'round', hood: 1, belt: true, depth: .45 }), W(4.3, 1.35, 2.5, .95, { hood: 'ped', alt: 'flat', depth: .35 }), ...rep(n, W(3.9, 1.3, 2.25, .9, { hood: 'flat', depth: .32 })), W(1.0, 0.01, .01, .5, { belt: true, flat: true }), W(4.2, 1.35, 2.7, .7, { arch: 'round', hood: 1, depth: .35 })] }),
  castiron: n => ({ bays: 8, edge: .45, cornice: 'big', floors: [blank(5.2), ...rep(n, W(4.35, 2.05, 3.1, .55, { arch: 'round', hood: 1, ring: .16, depth: .5, cols: .42, round: true, belt: true, sillBox: false })), W(3.9, 1.95, 2.6, .55, { arch: 'seg', depth: .45, cols: .42, round: true, belt: true, sillBox: false })] }),
  ironflat: n => ({ bays: 7, edge: .5, cornice: 'med', floors: [blank(5.2), ...rep(n, W(4.05, 2.75, 2.95, .6, { n: 2, depth: .45, cols: .5, belt: true, sillBox: false }))] }),
  roman: n => ({ bays: 6, edge: 1.1, cornice: 'big', pil: [{ from: 2, to: 2 + n, w: .8 }], floors: [blank(5.2), W(4.8, 2.6, 3.3, .7, { n: 2, arch: 'seg', hood: 1, belt: true, depth: .5 }), ...rep(n - 1, W(3.85, 2.7, 2.45, .75, { n: 2, depth: .45, sillBox: true })), W(4.6, 2.7, 3.7, .6, { n: 2, arch: 'round', hood: 1, depth: .5 }), W(3.6, 1.0, 2.0, .8, { hood: 'lintel', depth: .3 })] }),
  brick: n => ({ bays: 8, cornice: 'med', floors: [blank(5.2), W(4.5, 1.4, 2.9, .8, { arch: 'round', hood: 1, belt: true, depth: .35 }), ...rep(n, W(3.65, 1.2, 2.15, .8, { hood: 'lintel', depth: .26 })), W(3.8, 1.2, 2.2, .8, { arch: 'seg', hood: 1, depth: .26 })] }),
  chicago: n => ({ bays: 6, edge: .7, cornice: 'big', pil: [{ from: 1, to: 2 + n, w: .62 }], floors: [blank(5.2), W(4.6, 3.1, 3.2, .7, { n: 3, depth: .45, belt: true }), ...rep(n, W(3.85, 3.1, 2.4, .8, { n: 3, depth: .4 })), W(4, 3.0, 2.8, .6, { n: 3, arch: 'seg', hood: 1, depth: .45, belt: true })] }),
};
const spec = (style, n, W_, D, m, o = {}) => { const s = STYLE[style](n); return { ...s, W: W_, D, y: Y, m: M[m], bays: Math.max(2, Math.round(s.bays * W_ / 27)), ...o }; };

export default function build(ctx) {
  const { kit, world, mats, quality } = ctx, K = kit.parts, dens = quality.density;
  // chunk helper: g casts shadows, gb does not (backs, distant things), gs = invisible shadow massing, gr = road, gf = cloth & leaves
  // The massing of the whole zone is one mesh (each shadow mesh is drawn once per cascade) and relief only casts near the camera.
  const GS = new GeoBuilder();
  const chunk = (s0, s1, fn, o = {}) => { const C = { s0, s1, L: s1 - s0, g: new GeoBuilder(), gb: new GeoBuilder(), gs: GS.push().translate(0, 0, -(s0 - 360)), gr: new GeoBuilder(), gf: new GeoBuilder(), o: new THREE.Group(), r: makeRng(s0 * 3 + 17), z: S => -(S - s0) }; fn(C); GS.pop(); let relief = null;
    for (const [b, m, c, n] of [[C.g, mats.surface, true, 'detail'], [C.gb, mats.surface, false, 'back'], [C.gr, kit.roadMat, false, 'road'], [C.gf, kit.treeMat, false, 'cloth']]) if (b.tris) { const q = b.mesh(m, { cast: c, name: 'ave-' + n }); C.o.add(q); if (c) relief = q; }
    const update = relief && ((dt, t, c) => { const a = ctx.camera.position.z - c.z; if (a < 85 && a > -C.L - 30) relief.layers.enable(1); else relief.layers.disable(1); }); world.add({ s0, s1, object: C.o, name: 'avenue', behind: 60, update, ...o }); return C; };
  // place a building: left row (front at x = -15 facing +x) / right side (front at x facing -x); S0 = nearer end
  const left = (C, S0, sp, x = -15, fn) => { C.g.push().translate(x, 0, C.z(S0)).rotateY(Math.PI / 2); C.gf.push().translate(x, 0, C.z(S0)).rotateY(Math.PI / 2); const top = building(C.g, sp, C.r); fn?.(C.g, C.gf, top); C.g.pop(); C.gf.pop(); };
  const right = (C, S0, sp, x, fn) => { const B = C.gb, f = b => b.push().translate(x, 0, C.z(S0 + sp.W)).rotateY(-Math.PI / 2); f(B); f(C.gf); const top = building(B, sp, C.r); fn?.(B, C.gf, top); B.pop(); C.gf.pop(); C.gs.set(0).box(x, Y, C.z(S0 + sp.W), x + sp.D, top + .8, C.z(S0)); };
  const flags = (g, gf, list, y, flip, r) => { for (const x of list) flagPole(g, gf, x, flip ? y + 3.4 : y, uv('flag'), r, flip ? { flip, L: 4.3, w: 3.1, h: 1.95 } : { flip }); };
  const signs = off => ({ signs: Array.from({ length: 8 }, (_, i) => ({ uv: uv('s' + (i + off) % 8), asp: 400 / 62, emit: 1.3 })) });
  const shop = (h = 5.2, off = 0, o = {}) => ({ h, shop: true, warm: true, ...signs(off), ...o });

  // ---- ground: avenue x 14..40, pavement 40..47, park / plaza beyond ------------------------------------------
  const LANES = [1.4, 4.75, 8.1, 11.45, 14.8, 18.15, 21.5, 25], CW = [377.5, 452, 534, 553.5, 649.5];
  const base = (C, La = C.L, x0 = 39.9, x1 = 190) => { for (let i = 0; i < 5; i++) { const a = x0 + (x1 - x0) * i / 5, b = x0 + (x1 - x0) * (i + 1) / 5; C.gr.set(SURF.ASPHALT, '#b9b2a6', { rough: -.12 }).quad([a, Y - .05, 0], [b, Y - .05, 0], [b, Y - .05, -La], [a, Y - .05, -La], { uv: [a, C.s0, b, C.s0 + La] }); } };
  const ground = (C, o) => { const { s0, s1 } = C; base(C); kit.road(C.gr, { x0: 14, x1: 40, z0: 0, z1: -C.L, y: Y, lanes: LANES, center: 3, busLane: 6, crosswalks: CW.filter(s => s > s0 && s < s1).map(C.z), wet: o.wet ?? .4, v0: s0 - 360, seed: s0 }); C.gr.set(SURF.ASPHALT, '#8a8a88', { rough: -.2 }).quad([-15, Y - .02, 0], [14, Y - .02, 0], [14, Y - .02, -C.L], [-15, Y - .02, -C.L], { uv: [0, 0, 29, C.L] }); 
    for (const [a, b] of o.walk || []) kit.sidewalk(C.gr, { x0: 40, x1: 47, z0: C.z(a), z1: C.z(b), y: Y, kerb: 'x0', seed: a }); };
  const cross = (C, S0, S1, x1 = 120, seed = 1, lx = -70) => { const w = S1 - S0; kit.road(C.gr, { dir: 'x', x0: 40, x1, z0: C.z(S0), z1: C.z(S1), y: Y, lanes: [.6, w / 2, w - .6], center: 1, wet: .35, crosswalks: [43.5], crossDepth: 3.2, stop: 'none', seed }); kit.road(C.gr, { dir: 'x', x0: lx, x1: -14.9, z0: C.z(S0), z1: C.z(S1), y: Y, lanes: [.6, w / 2, w - .6], center: 1, wet: .3, seed: seed + 1 }); };
  const litter = (C, x0, x1, Sa, Sb, n) => { const { gf, r } = C; n *= dens; for (let i = 0; i < n; i++) { const x = r.range(x0, x1), z = C.z(r.range(Sa, Sb)), s = r.range(.35, .9), a = r() * 6.28, c = Math.cos(a) * s, d = Math.sin(a) * s, y = T + .02 + r() * .02; const t = r.range(.7, 1); gf.set(SURF.LEAF, '#fff', { ao: .9, seed: i & 255 }).rgb(t, t * .82, t * .3); const u = leafUV(r.chance(.5) ? 2 : r.int(0, 1)); const V = [[-c + d, -d - c], [c + d, d - c], [c - d, d + c], [-c - d, -d + c]].map(([p, q], k) => gf.v(x + p, y, z + q, 0, 1, 0, u[k === 1 || k === 2 ? 2 : 0], u[k > 1 ? 3 : 1])); gf.tri(V[0], V[2], V[1]).tri(V[0], V[3], V[2]); } };
  const lawn = (C, x0, x1, Sa, Sb) => { const g = C.gr, r = C.r, n = 6; g.set(SURF.CONCRETE, '#cfc8ba', { ao: .9 }).box(x0 - .12, Y, C.z(Sb) - .12, x1 + .12, T + .14, C.z(Sa) + .12, { skip: '-y+y' }); for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const t = r.range(.75, 1.1), p = i => x0 + (x1 - x0) * i / n, q = k => C.z(Sa + (Sb - Sa) * k / n); g.set(SURF.BALLAST, '#fff', { ao: 1 }).rgb(.44 * t, .56 * t, .2 * t).quad([p(i), T + .13, q(k)], [p(i + 1), T + .13, q(k)], [p(i + 1), T + .13, q(k + 1)], [p(i), T + .13, q(k + 1)], { uv: [p(i), -q(k), p(i + 1), -q(k + 1)] }); } };
  const plazaFloor = (C, x0, x1, Sa, Sb, tint = '#d9cdb8') => { const n = Math.ceil((Sb - Sa) / 12), r = C.r; for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const t = r.range(.86, 1); C.gr.set(SURF.SIDEWALK, tint, { ao: t, rough: r.chance(.3) ? -.15 : 0 }).quad([x0 + (x1 - x0) * k / 4, T, C.z(Sa + (Sb - Sa) * i / n)], [x0 + (x1 - x0) * (k + 1) / 4, T, C.z(Sa + (Sb - Sa) * i / n)], [x0 + (x1 - x0) * (k + 1) / 4, T, C.z(Sa + (Sb - Sa) * (i + 1) / n)], [x0 + (x1 - x0) * k / 4, T, C.z(Sa + (Sb - Sa) * (i + 1) / n)]); } };
  const streetTrees = (C, Ss, x = 43) => kit.trees(C.o, { seed: C.s0, list: Ss.map(S => { C.g.set(SURF.BALLAST, '#7a6248', { ao: .8 }).box(x - .75, Y, C.z(S) - .75, x + .75, T + .02, C.z(S) + .75, { skip: '-y' }); return [x, T, C.z(S), 1.3]; }) });

  // ---- traffic for the whole zone (own chunk, stays alive while any part is visible) ----------------------------------
  { const o = new THREE.Group(), z = S => -(S - 360); world.add({ s0: 360, s1: 680, object: o, name: 'avenue-traffic' }); const sig = CW.map(S => kit.signal(o, z(S), S === 553.5 ? { period: 34 } : {})); sig[3] = sig[2];
    // stop lines lie before the junctions (cross streets S 360-374, 537-550, 652-664): nobody waits inside one
    const st = d => (d > 0 ? [[361.4, 0], [448.7, 1], [530.7, 2], [646.2, 4]] : [[380.8, 0], [455.3, 1], [556.8, 2], [667, 4]]).map(([S, i]) => ({ z: z(S), signal: sig[i] })); const x = i => 14 + (LANES[i] + LANES[i + 1]) / 2, all = { y: Y, z0: -1, z1: z(678) };
    for (const i of [0, 1, 2]) kit.traffic(o, { ...all, x: x(i), dir: -1, speed: 8 + i, gap: 6.5, seed: 11 + i, stops: st(-1) }); for (const i of [3, 4, 5]) kit.traffic(o, { ...all, x: x(i), dir: 1, speed: 7.5, gap: 5.8, seed: 31 + i, stops: st(1) }); kit.traffic(o, { ...all, x: x(6), dir: 1, speed: 7, gap: 17, mix: { bus: 1, tour: 1, taxi: 1 }, seed: 47, stops: st(1) });
    const X = (S, d, sg, seed) => kit.traffic(o, { axis: 'x', x0: -62, x1: 116, z: z(S), y: Y, dir: d, speed: 8, gap: 13, mix: 'side', seed, stops: [{ x: d > 0 ? -17 : 48, signal: sg, invert: true }] }); X(370.6, 1, sig[0], 61); X(363.8, -1, sig[0], 62); X(547, 1, sig[2], 63); X(541, -1, sig[2], 64); X(661, 1, sig[4], 65); X(655, -1, sig[4], 66);
kit.steam(o, [[24.4, Y, z(438), 1.5], [31.5, Y, z(405), 1.4], [28.3, Y, z(468), 1.8], [21.6, Y, z(497), 1.4], [35, Y, z(484), 1.3], [27.2, Y, z(543), 1.7], [32, Y, z(588), 1.4], [23, Y, z(616), 1.5], [30, Y, z(657), 1.6], [25, Y, z(388), 1.4], [37, Y, z(458), 1.2]]);
    CW.forEach((S, i) => kit.people(o, { y: Y, seed: 70 + i, count: [34, 46, 38, 30, 40][i], cross: { x0: 14, x1: 40, z: z(S), depth: 3.6, signal: sig[i] } })); }

  // ==== A  S 360-430 ==================================================================================================
  chunk(360, 430, C => { const { g, gf, gb, o, r, z } = C; ground(C, { walk: [[374.5, 430]] }); cross(C, 360, 374.5, 120, 5); plazaFloor(C, 47, 100, 424, 430);
    left(C, 376, spec('brick', 5, 25, 17, 'red', { l: {}, tank: true }), -15, (g, gf, top) => { fireEscape(g, 9.4, 5.4, [2.4, 6.1, 9.7, 13.4, 17]); flags(g, gf, [4, 21], 1.6, true, r); });
    left(C, 401, spec('castiron', 5, 28.5, 17, 'iron', { r: 'plain', tank: true }), -15, (g, gf) => { fireEscape(g, 16.6, 5, [2.6, 6.95, 11.3, 15.6]); flags(g, gf, [3.4, 12, 24.6], 1.2, true, r); });
    // right corner block with lit shops
    right(C, 377, { ...spec('chicago', 3, 45, 24, 'brown', { r: {}, tank: true }), floors: [shop(5.4, 0), ...STYLE.chicago(3).floors.slice(1)] }, 47.4, (b, gf, top) => { flags(b, gf, [6, 16, 28, 39], 1.4, false, r); b.set(SURF.SIGN, '#fff', { emit: 2.2 }).box(44, 4, .3, 44.5, 4.1, .3); const u = uv('satoshi'); });
    K.row(g, { x: 40, y: T, z0: z(376), z1: z(430), side: 1, seed: 3, every: 22, clear: [[z(372), z(381)]] }); streetTrees(C, [384, 393, 402, 411, 420]);
    K.signal(g, 40.7, T, z(381.2), -1, { arm: 7.5, col: 'r' }); K.signal(g, 40.7, T, z(359), -1, { arm: 7, col: 'g' });
    kit.people(o, { x0: 41.2, x1: 46.6, y: T, z0: z(376), z1: z(430), count: 34, walk: .75, seed: 5 }); litter(C, 40.5, 47, 376, 430, 60);
  });

  // ==== B  S 430-480 ==== park ==========================================================================================
  chunk(430, 480, C => { const { g, gf, gb, o, r, z } = C; ground(C, { walk: [[430, 480]] }); plazaFloor(C, 47, 104, 430, 480);
    left(C, 429.5, spec('chicago', 6, 28.5, 18, 'lime', { l: 'plain', tank: true }), -15.2, (g, gf) => flags(g, gf, [2, 10.6, 19, 27], 1.4, true, r));
    left(C, 458, spec('roman', 5, 22, 18, 'brown', { l: 'plain', r: 'plain' }), -15, (g, gf) => flags(g, gf, [3, 19], 1.2, true, r));
    lawn(C, 63, 80, 434, 458); lawn(C, 86, 102, 434, 476); lawn(C, 66, 80, 464, 478);
    // cafe terrace: umbrellas, kiosks, festoon lights
    for (let i = 0; i < 9; i++) { const x = 50.5 + (i % 3) * 3.7 + r.range(-.4, .4), S = 437 + Math.floor(i / 3) * 4.4; K.umbrella(g, x, T, z(S), '#f4ead6', i % 4 === 1 ? '#f7931a' : '#e9dcc2', 1.6); }
    K.kiosk(g, 53, T, z(459), -Math.PI / 2, { w: 4.2 }); K.kiosk(g, 53, T, z(466), -Math.PI / 2, { w: 3.6, body: '#7a1f1c' }); K.kiosk(g, 60, T, z(474), 0, { w: 4 });
    const PL = [[48.5, 433], [48.5, 446], [48.5, 459], [48.5, 472], [62, 433], [62, 446], [62, 459], [62, 472]]; for (const [x, S] of PL) K.twinLamp(g, x, T, z(S), 4.8); for (const [a, b] of [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [0, 5], [4, 1], [1, 6], [5, 2], [2, 7], [6, 3]]) K.festoon(g, [PL[a][0], T + 4.9, z(PL[a][1])], [PL[b][0], T + 4.9, z(PL[b][1])], 1.1, 1);
    for (let i = 0; i < 6; i++) K.bench(g, 47.7, T, z(434 + i * 8), Math.PI / 2); for (const S of [432, 456, 478]) K.planter(g, 48, T, z(S), .8, 2.6, .6, S);
    K.row(g, { x: 40, y: T, z0: z(430), z1: z(480), side: 1, seed: 6, every: 22, clear: [[z(447), z(457)]] }); K.signal(g, 40.7, T, z(455.6), -1, { arm: 7.5, col: 'r' }); streetTrees(C, [433, 442, 461, 470, 479]);
    kit.trees(o, { seed: 21, list: [[52, T, z(440.5), 1.25], [52.5, T, z(453), 1.35], [61, T, z(463.5), 1.3], [51.5, T, z(474), 1.3], [74, T, z(460), 1.4], [57, T, z(431), 1.41], [66, T, z(438), 1.47], [73, T, z(446), 1.6], [78, T, z(436), 1.41], [66, T, z(455), 1.54], [58, T, z(480), 1.34], [84, T, z(450), 1.54], [90, T, z(440), 1.54], [97, T, z(452), 1.66], [92, T, z(466), 1.54], [70, T, z(469), 1.6], [78, T, z(474), 1.41], [100, T, z(474), 1.54], [84, T, z(462), 1.41]] });
    kit.people(o, { x0: 41.2, x1: 46.6, y: T, z0: z(430), z1: z(480), count: 34, walk: .7, seed: 8 }); kit.people(o, { x0: 48, x1: 63, y: T, z0: z(432), z1: z(478), count: 52, walk: .3, seed: 9 }); kit.people(o, { x0: 63, x1: 100, y: T, z0: z(458), z1: z(465), count: 18, walk: .8, seed: 10 }); litter(C, 40.5, 100, 430, 480, 330);
  });

  // ==== C  S 480-550 ==== plaza: arch, fountain, monument; cross street B ================================================
  chunk(480, 550, C => { const { g, gf, gb, o, r, z } = C; ground(C, { walk: [[480, 536.5]] }); cross(C, 537.5, 550, 120, 9); plazaFloor(C, 47, 104, 480, 537.5, '#e2d4ba'); kit.sidewalk(C.gr, { x0: 47, x1: 104, z0: z(536.4), z1: z(537.5), y: Y, kerb: 'none' });
    left(C, 480, spec('palazzo', 6, 27, 18, 'lime2', { l: 'plain' }), -15.3, (g, gf) => flags(g, gf, [2.5, 9.5, 17.5, 24.5], 3.2, true, r));
    left(C, 507, spec('brick', 6, 29, 18, 'tan', { l: 'plain', r: {}, tank: true }), -15, (g, gf) => { flags(g, gf, [4, 14.5, 25], 1.4, true, r); fireEscape(g, 11.6, 5.6, [2.3, 5.95, 9.6, 13.25, 16.9]); });
    // triumphal arch
    g.push().translate(66, T, z(503)); const A = { wall: L, tint: '#f0e4cc', trimS: L, trim: '#fff3dc', frame: '#333' }; const face = d => { cell(g, -8.5, 8.5, 0, 14.6, { ow: 7.4, oh: 12.8, sill: 0, arch: 'round', depth: d, hood: 1, ring: .7, open: true, sillBox: false }, A, r); g.set(L, A.trim); for (const x of [-7.6, -4.9, 4.9, 7.6]) { g.cyl([x, 1.7, .55], [x, 12.6, .55], .5, .43, 12, { caps: false }).box(x - .7, 0, 0, x + .7, 1.7, 1.15, { skip: '-z-y' }).box(x - .62, 12.6, 0, x + .62, 13.5, 1.1, { skip: '-z' }); } cornice(g, -8.5, 8.5, 15.6, A, 'big', .9); g.set(L, A.tint).box(-8.3, 15.6, -6, 8.3, 19.2, 0, { skip: '-y-z' }); cornice(g, -8.3, 8.3, 20, A, 'med', .9); g.set(SURF.SIGN, '#fff').quad([-6.6, 16.5, .02], [6.6, 16.5, .02], [6.6, 17.7, .02], [-6.6, 17.7, .02], { uv: uv('arch') }); };
    face(6); g.set(L, A.tint).box(-8.5, 0, -6, -8.48, 14.6, 0, { skip: '+x' }).box(8.48, 0, -6, 8.5, 14.6, 0, { skip: '-x' }).box(-8.3, 14.6, -6, 8.3, 20, -5.9); for (const x of [-8.5, 3.7]) g.box(x, 0, -6, x + 4.8, 14.6, -5.98); g.push().rotateY(-Math.PI / 2).translate(-6, 0, 8.5); cornice(g, 0, 6, 15.6, A, 'big', .9); cornice(g, 0, 6, 20, A, 'med', .9); g.pop(); g.set(SURF.GOLD).push().translate(0, 23.4, -3); bitcoin3D(g, 5, .8); g.pop(); g.set(L, A.trim).box(-2.6, 20, -4.6, 2.6, 20.7, -1.4); g.pop();
    // fountain + golden B on a granite drum at the tip of the plaza
    const fx = 53, fS = 519; g.push().translate(fx, T, z(fS)); g.set(SURF.GRANITE_BLOCK, '#e8ddca', { ao: .95 }).lathe([[6.4, 0], [6.4, .55], [6.6, .6], [6.6, .75], [6.0, .75], [6.0, .3]], 32); g.set(SURF.DARK_GLASS, '#9fd0d8').lathe([[6.0, .52], [2.0, .53]], 32); g.set(SURF.GRANITE_BLOCK, '#d9ccb8', { ao: .9 }).lathe([[2.1, .3], [2.1, 1.0], [1.7, 1.1], [1.55, 3.1], [1.9, 3.3], [1.9, 3.6], [0.01, 3.62]], 20); g.set(SURF.GOLD).push().translate(0, 6.35, 0).rotateY(-.12); bitcoin3D(g, 4.0, .75); g.pop(); g.set(SURF.FABRIC, '#f2f5f4', { emit: .25 }); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; const p = t => [Math.cos(a) * (5.4 - 3 * t), .55 + 2.3 * 4 * t * (1 - t) * .5, Math.sin(a) * (5.4 - 3 * t)]; g.tube([0, .2, .4, .6, .8, 1].map(p), .035, 4); } g.pop();
    for (const [x, S] of [[49.5, 484], [49.5, 497], [49.5, 510], [49.5, 529], [60, 528], [61, 512]]) K.twinLamp(g, x, T, z(S), 4.8); for (let i = 0; i < 5; i++) K.bench(g, 47.7, T, z(484 + i * 9), Math.PI / 2); for (const [x, S] of [[56, 486], [59.5, 488], [56, 491], [60, 493]]) K.umbrella(g, x, T, z(S), '#f4ead6', '#f7931a', 1.6); K.kiosk(g, 58, T, z(533), 0, { w: 4.4, body: '#23355c' }); lawn(C, 80, 102, 484, 512);
    K.row(g, { x: 40, y: T, z0: z(480), z1: z(531), side: 1, seed: 12, every: 23 }); K.signal(g, 40.7, T, z(537.2), -1, { arm: 7.5, col: 'r' }); streetTrees(C, [488, 497, 506, 516, 525]);
    kit.trees(o, { seed: 33, list: [[52, T, z(491), 1.3], [54, T, z(500), 1.25], [60.5, T, z(522), 1.2], [78, T, z(482), 1.54], [86, T, z(488), 1.6], [94, T, z(495), 1.54], [82, T, z(502), 1.47], [90, T, z(508), 1.66], [99, T, z(504), 1.54], [80, T, z(518), 1.41], [88, T, z(526), 1.47], [97, T, z(520), 1.54], [74, T, z(530), 1.34], [57, T, z(505), 1.22]] });
    kit.people(o, { x0: 41.2, x1: 46.6, y: T, z0: z(480), z1: z(533), count: 38, walk: .7, seed: 14 }); kit.people(o, { x0: 47.5, x1: 74, y: T, z0: z(506), z1: z(534), count: 60, walk: .35, seed: 15 }); kit.people(o, { x0: 47.5, x1: 60, y: T, z0: z(482), z1: z(504), count: 22, walk: .4, seed: 16 }); litter(C, 40.5, 100, 480, 536, 260);
  });

  // ==== D  S 550-602 ==== flatiron ======================================================================================
  chunk(550, 602, C => { const { g, gf, gb, o, r, z } = C; ground(C, { walk: [[550.6, 602]] });
    left(C, 551, spec('brick', 8, 27, 18, 'red', { l: {}, cornice: 'big', tank: true }), -15, (g, gf) => { flags(g, gf, [3, 24], 1.4, true, r); const u = uv('hotel'); for (const s of [1, -1]) { const x = 14 + s * .16; g.set(SURF.SIGN, '#fff', { emit: 3 }); s < 0 ? g.quad([x, 8, .5], [x, 8, 2.3], [x, 18.4, 2.3], [x, 18.4, .5], { uv: u }) : g.quad([x, 8, 2.3], [x, 8, .5], [x, 18.4, .5], [x, 18.4, 2.3], { uv: u }); } g.set(SURF.PAINTED_METAL, '#2a0e10').box(13.86, 7.9, .45, 14.14, 18.5, 2.35, { skip: '+x-x' }).box(13.95, 9, 0, 14.05, 9.1, .5).box(13.95, 17, 0, 14.05, 17.1, .5); });
    left(C, 578, spec('ironflat', 6, 24.5, 18, 'iron2', { l: 'plain', r: 'plain' }), -15.2, (g, gf) => flags(g, gf, [4, 20], 1.6, true, r));
    // the landmark: wedge with its prow towards the runner
    const n = 14, mF = { wall: L, tint: '#f1eadc', trimS: L, trim: '#fffaf0', frame: '#4a4236', cor: '#f4ecdc', gao: .34 }; const FL = [shop(6.2, 3, { awnings: false, n: 9 }), W(4.6, 1.25, 3.2, .7, { arch: 'round', hood: 1, belt: true, depth: .35 }), ...rep(3, W(3.55, 1.4, 2.35, .7, { depth: .34, hood: 'lintel' })), W(3.7, 1.4, 2.35, .7, { depth: .34, belt: true }), ...Array.from({ length: n - 6 }, (_, i) => W(3.5, 1.38, 2.3, .7, { depth: .32, hood: i % 4 === 1 ? 'flat' : 'lintel', belt: i % 4 === 3 })), W(3.8, 1.4, 2.35, .7, { depth: .34, belt: true }), W(4.6, 1.3, 3.2, .7, { arch: 'round', hood: 1, depth: .35 })];
    const side = (x, S, ry, w, bays, shopN, edge = .3) => { gb.push().translate(x, 0, z(S)).rotateY(ry); const t = facade(gb, { W: w, y: Y, bays, edge, m: mF, cornice: 'big', floors: FL.map((f, i) => i ? f : { ...f, n: shopN }) }, r); gb.pop(); return t; };
    const cx = 52.2, cS = 560.5, Rr = 4.2, Rn = 6; // prow: arc from the avenue face round to the normal of the right face
    let top = 0; const N = Rn, beta = Math.atan2(27, 50); // right face normal angle
    const ang = i => Math.PI - (Math.PI - beta) * i / N; const pr = i => [cx + Math.cos(ang(i)) * Rr, cS - Math.sin(ang(i)) * Rr]; // S decreases towards the runner
    for (let i = 0; i < N; i++) { const p = pr(i), q = pr(i + 1), w = Math.hypot(q[0] - p[0], q[1] - p[1]); side(p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]), w, 1, 1, .12); }
    top = side(48, 606, -Math.PI / 2, 606 - cS, 17, 8); { const q = pr(N); side(q[0], q[1], Math.PI / 2 - beta, 46, 17, 8); }
    C.flatTop = top; const S = gs => { gs.set(0); const P = []; for (let i = 0; i <= N; i++) P.push(pr(i)); const q = pr(N); P.push([q[0] + 46 * Math.sin(beta), q[1] + 46 * Math.cos(beta)], [48, 606]); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; gs.quad([a[0], Y, z(a[1])], [b[0], Y, z(b[1])], [b[0], top + 1, z(b[1])], [a[0], top + 1, z(a[1])]); } }; S(C.gs);
    kit.sidewalk(C.gr, { x0: 47, x1: 96, z0: z(550.6), z1: z(602), y: Y, kerb: 'none', seed: 8 });
    K.row(g, { x: 40, y: T, z0: z(552), z1: z(602), side: 1, seed: 15, every: 22 }); K.signal(g, 40.7, T, z(557), -1, { arm: 7.5, col: 'r' }); streetTrees(C, [563, 572, 581, 590, 599], 42.6);
    kit.people(o, { x0: 41.2, x1: 47, y: T, z0: z(552), z1: z(602), count: 36, walk: .75, seed: 18 }); kit.people(o, { x0: 47, x1: 62, y: T, z0: z(551), z1: z(556), count: 16, walk: .5, seed: 19 }); litter(C, 40.5, 47, 552, 602, 60);
  });

  // ==== E  S 602-664 ==== last blocks before the tunnel, cross street C ====================================================
  chunk(602, 664, C => { const { g, gf, gb, o, r, z } = C; ground(C, { walk: [[602, 651.5]] }); cross(C, 652, 664, 118, 13);
    left(C, 602.5, spec('palazzo', 5, 25, 18, 'grey', { l: 'plain' }), -15, (g, gf) => flags(g, gf, [2.5, 9.5, 16, 22.5], 3.2, true, r));
    left(C, 627.5, spec('roman', 6, 23.5, 18, 'red', { l: 'plain', r: {}, tank: true }), -15.2, (g, gf) => flags(g, gf, [3, 20], 1.3, true, r));
    right(C, 611, { ...spec('brick', 3, 40, 24, 'red', { r: {}, tank: true }), floors: [shop(5.6, 2), ...STYLE.brick(3).floors.slice(1)] }, 47.2, (b, gf) => { flags(b, gf, [6, 20, 34], 1.8, false, r); });
    { const x = 46.2, S = 611.4, u = uv('satoshi'); gb.set(SURF.SIGN, '#fff', { emit: 3 }).quad([x - 1.5, 4, z(S)], [x + .9, 4, z(S)], [x + .9, 11.7, z(S)], [x - 1.5, 11.7, z(S)], { uv: u }); gb.set(SURF.PAINTED_METAL, '#231512').box(x - 1.6, 3.9, z(S) - .3, x + 1, 11.8, z(S) - .02).box(x + .9, 5, z(S) - .2, x + 1.2, 5.2, z(S) - .1).box(x + .9, 10.6, z(S) - .2, x + 1.2, 10.8, z(S) - .1); const v = uv('ghost'); gb.set(SURF.SIGN, '#cbb9a8').quad([54, 9.5, z(611) + .03], [66, 9.5, z(611) + .03], [66, 17.5, z(611) + .03], [54, 17.5, z(611) + .03], { uv: v }); }
    kit.sidewalk(C.gr, { x0: 47, x1: 94, z0: z(602), z1: z(611), y: Y, kerb: 'none', seed: 5 });
    K.row(g, { x: 40, y: T, z0: z(602), z1: z(649), side: 1, seed: 17, every: 22 }); K.signal(g, 40.7, T, z(652.6), -1, { arm: 7.5, col: 'r' }); K.kiosk(g, 45.2, T, z(607), -Math.PI / 2, { w: 3.6 }); streetTrees(C, [608, 617, 626, 635, 644]);
    kit.people(o, { x0: 41.2, x1: 46.6, y: T, z0: z(602), z1: z(650), count: 34, walk: .7, seed: 24 }); litter(C, 40.5, 47, 602, 650, 60);
  });

  // ==== F  S 664-760 ==== road underpass, retaining walls, terraces and houses on the bluff ==================================
  chunk(664, 760, C => { const { g, gf, gb, gs, o, r, z } = C; base(C, 8); const stone = '#d6cbb6', G2 = SURF.GRANITE_BLOCK, MW = { wall: G2, tint: stone, trimS: L, trim: '#e6dcc8', frame: '#222' };
    kit.road(C.gr, { x0: 14, x1: 40, z0: 0, z1: z(690), y: Y, lanes: LANES, center: 3, busLane: 6, wet: .4, v0: 304, seed: 9 }); C.gr.set(SURF.ASPHALT, '#8a8a88', { rough: -.2 }).quad([-15, Y - .02, 0], [14, Y - .02, 0], [14, Y - .02, z(680)], [-15, Y - .02, z(680)], { uv: [0, 0, 29, 16] });
    kit.sidewalk(C.gr, { x0: 41, x1: 118, z0: z(664.6), z1: z(669.8), y: Y, kerb: 'none', seed: 12 }); kit.people(o, { x0: 42, x1: 90, y: T, z0: z(665.4), z1: z(668.6), count: 22, walk: .7, seed: 27 });
    // underpass box: stone front with two lit mouths, planted deck on top
    const uS = 669, yT = -1.7; { const zf = z(uS), ze = z(690); g.set(G2, stone, { ao: .9 }).box(13.7, Y, ze, 14.6, yT, zf, { skip: '-y' }).box(39.6, Y, ze, 41, yT, zf, { skip: '-y' }).box(26, Y, ze, 27, yT, zf + .1, { skip: '-y' }); g.box(13.7, yT - .9, ze, 41, yT, zf, {}); g.push().translate(0, 0, zf); g.set(L, '#e6dcc8'); mold(g, 13.6, 41.1, [[0, yT - .15], [.15, yT - .1], [.3, yT + .05], [.3, yT + .2], [0, yT + .24]]); g.set(SURF.SIGN, '#fff').quad([21.5, yT - .82, .02], [32.5, yT - .82, .02], [32.5, yT - .12, .02], [21.5, yT - .12, .02], { uv: uv('under') }); g.pop(); g.set(SURF.PLAIN, '#1a1714', { ao: .25 }).box(14.6, Y, ze - .1, 39.6, yT, ze); g.set(SURF.LIGHT, '#ffcf90', { emit: 9 }); for (let S = uS + 2; S < 689; S += 4) for (const x of [20.3, 33.3]) g.box(x - 1.4, yT - .98, z(S) - .12, x + 1.4, yT - .92, z(S) + .12); }
    // bluff: battered retaining wall with piers, blind arches, cornice and balustrade. side frame faces the runner
    const wall = (x0, x1, S, y0, y1, bays) => { const w = x1 - x0, bw = w / bays; g.push().translate(x0, 0, z(S)); for (let i = 0; i < bays; i++) { cell(g, i * bw, (i + 1) * bw, y0, y1, { ow: bw * .62, oh: (y1 - y0) * .74, sill: 0, arch: 'round', depth: .9, open: true, hood: 1, ring: .5, sillBox: false }, MW, r); g.set(G2, '#a89c88', { ao: .7 }).quad([i * bw + bw * .15, y0, -.9], [i * bw + bw * .85, y0, -.9], [i * bw + bw * .85, y1, -.9], [i * bw + bw * .15, y1, -.9], { uvo: [i * bw, y0] }); g.set(G2, stone).box(i * bw - .8, y0, 0, i * bw + .8, y1, .55, { skip: '-z-y', aoY: [.6, 1] }); } cornice(g, 0, w, y1 + .4, MW, 'med', 1.1); g.set(L, '#e6dcc8').box(0, y1 + 1.25, .15, w, y1 + 1.45, .55); for (let x = .3; x < w; x += .62) g.box(x, y1 + .4, .25, x + .2, y1 + 1.25, .45, { skip: '-y+y-z' }); for (let i = 0; i <= bays; i++) g.box(i * bw - .35, y1 + .4, .05, i * bw + .35, y1 + 1.7, .65, { skip: '-y' }); g.pop(); };
    wall(41, 118, 670, Y, 7.5, 9); wall(24, 118, 684, 7.5, 17, 10); wall(-90, -24, 668, Y, 9, 7); wall(-90, -22, 684, 9, 18, 7);
    for (const [x0, x1, y, Sa, Sb] of [[41, 118, 7.5, 670, 684], [24, 118, 17, 684, 760], [-90, -24, 9, 668, 684], [-90, -22, 18, 684, 760]]) g.set(SURF.BALLAST, '#fff', { ao: .9 }).rgb(.4, .47, .2).quad([x0, y + .38, z(Sa)], [x1, y + .38, z(Sa)], [x1, y + .38, z(Sb)], [x0, y + .38, z(Sb)]); wall(23.6, 41, 676, -1.7, 7.5, 2); g.set(SURF.BALLAST, '#fff', { ao: .9 }).rgb(.4, .47, .2).quad([23.6, 7.88, z(676)], [41, 7.88, z(676)], [41, 7.88, z(684)], [23.6, 7.88, z(684)]); g.set(SURF.ROOF_TAR, '#8b8578').quad([13.7, yT + .01, z(uS)], [41, yT + .01, z(uS)], [41, yT + .01, z(684)], [13.7, yT + .01, z(684)]);
    kit.trees(o, { seed: 41, list: [...Array.from({ length: 9 }, (_, i) => [45 + i * 8.2, 7.9, z(676 + (i % 2) * 3), 1.05]), ...Array.from({ length: 12 }, (_, i) => [27 + i * 7.6, 17.4, z(688 + (i % 3) * 2.4), 1.15]), ...Array.from({ length: 7 }, (_, i) => [-27 - i * 8, 9.4, z(675), 1.05]), ...Array.from({ length: 8 }, (_, i) => [-25 - i * 7.5, 18.4, z(688 + (i % 2) * 3), 1.15])] });
    // houses on the bluff (seen from far away: flat windows)
    const far = (W_, D, n, m, o = {}) => ({ W: W_, D, y: 17, bays: Math.round(W_ / 2.9), edge: .5, m: M[m], cornice: 'med', l: { flat: 1 }, r: {}, tank: true, floors: [W(4.6, 1.4, 2.8, .9, { flat: true, belt: true, arch: 'round' }), ...rep(n, W(3.6, 1.25, 2.1, .9, { flat: true })), W(4, 1.3, 2.3, .8, { flat: true, belt: true })], ...o });
    const hill = (x0, S, sp) => { gb.push().translate(x0, 0, z(S)); const t = building(gb, sp, r); gb.pop(); gs.set(0).box(x0, 7, z(S + sp.D), x0 + sp.W, t, z(S)); };
    hill(30, 700, far(30, 20, 7, 'red')); hill(63, 703, far(26, 20, 10, 'tan')); hill(92, 700, far(26, 20, 6, 'lime2')); hill(-52, 702, far(27, 20, 8, 'brown', { y: 18 })); hill(-84, 700, far(28, 20, 10, 'lime', { y: 18 }));
  }, { far: 900 });

  // ==== background blocks east of the park and behind the flatiron (no relief, cheap) =======================================
  chunk(424, 664, C => { const { gb, gs, r, z } = C; const bg = (x, S, W_, D, n, m, o = {}) => { const sp = { W: W_, D, y: Y, bays: Math.round(W_ / 3), edge: .5, m: M[m], cornice: 'med', r: {}, tank: r.chance(.7), floors: [shop(5.4, r.int(0, 7), { awnP: .5 }), W(4.4, 1.5, 2.9, .8, { flat: true, belt: true, arch: 'round' }), ...rep(n, W(3.7, 1.35, 2.2, .85, { flat: true })), W(4, 1.4, 2.6, .7, { flat: true, belt: true, arch: 'seg' })], ...o }; gb.push().translate(x, 0, z(S + W_)).rotateY(-Math.PI / 2); const t = building(gb, sp, r); gb.pop(); gs.set(0).box(x, Y, z(S + W_), x + D, t, z(S)); };
    bg(120, 426, 30, 22, 3, 'tan'); bg(120, 457, 34, 24, 4, 'red'); bg(121, 492, 26, 22, 3, 'lime2'); bg(120, 519, 18, 22, 5, 'brown'); bg(96, 552, 26, 22, 5, 'red'); bg(96, 579, 30, 24, 8, 'lime'); bg(94, 611, 38, 24, 7, 'tan'); bg(150, 540, 40, 26, 9, 'lime2'); bg(154, 590, 44, 26, 10, 'brown'); bg(158, 480, 36, 30, 7, 'grey');
  }, { behind: 40 });
  { const m = GS.mesh(mats.surface, { name: 'ave-shadow' }), o = new THREE.Group(); m.layers.set(1); o.add(m); world.add({ s0: 360, s1: 760, object: o, name: 'avenue-massing', behind: 40 }); }
  return {};
}
