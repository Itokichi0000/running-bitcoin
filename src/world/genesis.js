// ---------------------------------------------------------------------------
// GENESIS QUARTER (S 0-360) — the opening shot. Dense brick tenements left and right of the line.
//   genesis_building.js : designs + assembler      genesis_lots.js : streets, court, park, station
//   genesis_signs.js    : murals, neon, lettering  buildkit.js     : reusable building parts
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { SURF as S } from '../gfx/surf_ids.js';
import './genesis_signs.js';
import { makeRng as makeR } from '../util.js';
import * as K from './buildkit.js';
import { building, buildingHeight, backBlock } from './genesis_building.js';
import * as Lot from './genesis_lots.js';

const aw = { red: ['#b8322a', '#f2e8d6'], green: ['#2f6a4c', '#f2ead8'], blue: ['#23507e', '#f0eadc'], org: ['#e8791c', '#fff2dc'], solid: ['#7a1f1f'], dk: ['#25332d'], tan: ['#c9a878', '#8a5a34'] };
const sh = (sign, awning, trim, o = {}) => ({ sign: sign && 'gen-s-' + sign, awning, trim, ...o });
const n = s => 'gen-n-' + s;

// ---- LEFT street wall: facade line x, S start, width, design, upper storeys -----------------------------------
const LEFT = [
  { s: 32, W: 13.4, D: 33, st: 'quoinRed', n: 5, seed: 1, shops: [sh('saloon', aw.solid, '#3a1a16', { lamps: 1 }), sh('books', aw.dk, '#1c3a34')], fe: [1, 3], flags: [{ x: 1.3, y: 12.4 }], blades: [{ x: 12.9, y: 9.4, sign: n('node'), h: 5 }], sideWins: [2.4, 15.6, 18.4, 21.2, 24, 26.8, 29.6, 5.2, 8, 10.8], sideWin: { w: 1.05, h: 1.85, rise: .24, hood: 'arch', frame: '#3b4a42', trimmed: 1 }, art: [{ sign: 'gen-ghost', d0: 4.1, d1: 13.9, y0: 12.6, y1: 21 }], laundry: .6, corner: true, sideTint: '#ffe8dc', sideExtra: (T, q) => { if (!T.lod) K.ivy(T.c, -33, -26.5, 0, 17, makeR(3)); } },
  { s: 45.4, W: 7.8, D: 16, st: 'tan', n: 5, seed: 2, shops: [sh('pizza', aw.red, '#6a1a16', { lamps: 1 })], blades: [{ x: 7.4, y: 9.2, sign: n('pizza'), h: 4.6 }] },
  { s: 53.2, W: 8.6, D: 16, st: 'terra', n: 5, seed: 3, shops: [sh('florist', aw.green, '#2f5a3c')], laundry: .8, tower: true, flags: [{ x: .8, y: 10.9 }] },
  { s: 61.8, W: 7.4, D: 16, st: 'mustard', n: 5, seed: 4, shops: [sh('barber', null, '#23262e', { lamps: 1 })], blades: [{ x: .6, y: 9.6, sign: n('keys'), h: 4.2 }] },
  { s: 69.2, W: 10.4, D: 15, st: 'redPlain', n: 1, seed: 5, terrace: true, fe: null, shops: [sh('noodle', aw.org, '#a81f18', { lamps: 1 })], over: { fe: -1, cornT: '#8f5a3a' }, roof: roofGarden },
  { s: 79.6, W: 8.4, D: 17, st: 'hotel', n: 5, seed: 6, shops: [sh('keys', aw.tan, '#2b2622')], art: [{ sign: 'gen-phoenix', d0: 1.2, d1: 11.6, y0: 13.1, y1: 25.1, lamps: 3 }], tower: [4, 6, 1.1, 1], over: { quoins: null } },
  { s: 88, W: 8.2, D: 16, st: 'terra', n: 5, seed: 7, tint: '#ffc49a', shops: [sh('laundry', aw.blue, '#174a78')], laundry: .9, blades: [{ x: 7.8, y: 9.4, sign: n('noodles'), h: 5.4 }] },
  { s: 96.2, W: 9.2, D: 16, st: 'iron', n: 4, seed: 8, shops: [sh('books', null, '#1c3a34', { lamps: 1 })], flags: [{ x: 1, y: 10.8 }, { x: 8.2, y: 10.8 }] },
  { s: 105.4, W: 7.8, D: 16, st: 'quoinRed', n: 6, seed: 9, pat: 'a a a a', laundry: .9, tint: '#ffd0c0', shops: [sh('saloon', aw.solid, '#3a1a16')], tower: [4, 4.4, 1, 2] },
  { s: 113.2, W: 8.4, D: 16, st: 'bayGreen', n: 5, seed: 10, shops: [sh('florist', aw.green, '#355a48')], lines: [[.4, 2.2, 13]] },
  { s: 121.6, W: 8, D: 16, st: 'redPlain', n: 5, seed: 11, laundry: .8, shops: [sh('pizza', aw.red, '#5a1c18')], blades: [{ x: 7.4, y: 9, sign: n('books'), h: 4.6 }] },
  { s: 129.6, W: 8.4, D: 16, st: 'roman', n: 5, seed: 12, laundry: .7, shops: [sh('noodle', aw.org, '#a81f18')], tower: true },
  { s: 138, W: 10, D: 16, st: 'tan', n: 6, seed: 13, pat: 'a a a a a', tint: '#f6dcb8', laundry: .8, shops: [sh('laundry', aw.blue, '#174a78'), sh('keys', null, '#2b2622')], flags: [{ x: .8, y: 14 }] },
  // community garden 148-162
  { s: 162, W: 9.4, D: 19, st: 'copper', n: 5, seed: 14, shops: [sh('saloon', aw.dk, '#2a3a34', { lamps: 1 })], art: [{ sign: 'gen-vires', d0: 2.6, d1: 13, y0: 9, y1: 21.7, lamps: 3 }], tower: [4.6, 5, 1.15, 0] },
  { s: 171.4, W: 7.6, D: 16, st: 'terra', n: 5, seed: 15, laundry: .9, shops: [sh('florist', aw.green, '#2f5a3c')], blades: [{ x: 7.2, y: 9.2, sign: n('keys'), h: 4.4 }] },
  { s: 179, W: 8.8, D: 16, st: 'brownstone', n: 5, seed: 16, shops: [sh('books', aw.dk, '#1c3a34')], flags: [{ x: 1.2, y: 11 }] },
  { s: 187.8, W: 8, D: 16, st: 'teal', n: 5, seed: 17, laundry: .7, shops: [sh('barber', null, '#23262e')], tower: true },
  { s: 195.8, W: 8.6, D: 16, st: 'quoinRed', n: 5, seed: 18, pat: 'a a a a', laundry: .8, shops: [sh('pizza', aw.red, '#6a1a16')], blades: [{ x: 8, y: 9, sign: n('diner'), h: 4.8 }] },
  { s: 204.4, W: 11.4, D: 16, st: 'whiteLoft', n: 5, seed: 19, shops: [sh('laundry', aw.blue, '#174a78'), sh('noodle', aw.org, '#a81f18')], flags: [{ x: 1, y: 11 }, { x: 10.4, y: 11 }] },
  { s: 215.8, W: 8.2, D: 16, st: 'mustard', n: 5, seed: 20, tint: '#d99a5a', laundry: .8, shops: [sh('keys', aw.tan, '#2b2622')] },
  { s: 224, W: 8, D: 16, st: 'redPlain', n: 6, seed: 21, laundry: .9, shops: [sh('saloon', aw.solid, '#3a1a16')], tower: true },
  { s: 232, W: 12, D: 15, st: 'tan', n: 1, seed: 22, terrace: true, fe: null, over: { fe: -1 }, shops: [sh('florist', aw.green, '#355a48'), sh('barber', aw.dk, '#23262e')], roof: roofGarden },
  { s: 244, W: 9, D: 18, st: 'hotel', n: 6, seed: 23, tint: '#ffd8c0', art: [{ sign: 'gen-pizza', d0: 1.4, d1: 13.4, y0: 13.4, y1: 22.4, lamps: 3 }], shops: [sh('pizza', aw.red, '#6a1a16', { lamps: 1 })], blades: [{ x: 8.4, y: 9.4, sign: n('pizza'), h: 5 }], roof: hotelSign },
  { s: 253, W: 9.4, D: 16, st: 'roman', n: 5, seed: 24, tint: '#ffd6c0', laundry: .7, shops: [sh('books', aw.dk, '#1c3a34')] },
  { s: 262.4, W: 8.4, D: 16, st: 'terra', n: 6, seed: 25, tint: '#ffdcb8', laundry: .8, shops: [sh('noodle', aw.org, '#a81f18')], tower: true },
  { s: 270.8, W: 10.4, D: 16, st: 'iron', n: 5, seed: 26, shops: [sh('saloon', null, '#3a1a16', { lamps: 1 })], flags: [{ x: 1, y: 11.4 }, { x: 9.4, y: 11.4 }] },
  { s: 281.2, W: 9, D: 16, st: 'bayGreen', n: 5, seed: 27, tint: '#ffe2c0', orielT: '#8a5a44', shops: [sh('laundry', aw.blue, '#174a78')] },
  { s: 290.2, W: 9.6, D: 16, st: 'deco', n: 6, seed: 28, shops: [sh('keys', aw.tan, '#2b2622')], blades: [{ x: 9, y: 9.4, sign: n('node'), h: 5.2 }] },
  { s: 299.8, W: 8.6, D: 16, st: 'quoinRed', n: 5, seed: 29, pat: 'a a a a', laundry: .7, shops: [sh('pizza', aw.red, '#6a1a16')], tower: true },
  { s: 308.4, W: 12.4, D: 17, st: 'stoneApt', n: 6, seed: 30, pat: 'a a a a a', over: { first: 'r r r r r' }, shops: [sh('books', aw.dk, '#1c3a34'), sh('florist', aw.green, '#2f5a3c')], flags: [{ x: 1.6, y: 11 }, { x: 10.8, y: 11 }] },
  { s: 320.8, W: 8.4, D: 16, st: 'tan', n: 6, seed: 31, laundry: .6, shops: [sh('barber', null, '#23262e')] },
  { s: 329.2, W: 9.4, D: 16, st: 'brownstone', n: 6, seed: 32, shops: [sh('saloon', aw.solid, '#3a1a16')], tower: true, blades: [{ x: 8.8, y: 9.4, sign: n('books'), h: 4.8 }] },
  { s: 338.6, W: 10, D: 16, st: 'copper', n: 5, seed: 33, shops: [sh('noodle', aw.org, '#a81f18')], flags: [{ x: 1.2, y: 11 }] },
  { s: 348.6, W: 11.4, D: 16, st: 'stoneApt', n: 6, seed: 34, shops: [sh('keys', aw.tan, '#2b2622')], flags: [{ x: 1.6, y: 11 }] },
].map(b => ({ side: 'L', x: -15 - (b.seed % 3) * .12, base: 'el', ...b }));

// ---- RIGHT side: opens with court + park, then a street wall that steps back twice -----------------------------
const RIGHT = [
  { s: 80, W: 17.6, D: 28, x: 17, st: 'copper', n: 5, seed: 50, pat: 'aa aa aa aa', base: 'el', fe: [2, 5], shops: [sh('saloon', aw.dk, '#2a3a34', { lamps: 1 }), sh('books', aw.green, '#1c3a34')], art: [{ sign: 'gen-stack', d0: 3.4, d1: 15.4, y0: 6.4, y1: 20.6, emit: .3, lamps: 4 }, { sign: 'gen-ledger', d0: 16.6, d1: 25.4, y0: 16.6, y1: 20.6 }], sideWins: [18, 21, 24, 26.6], sideWin: { w: 1.0, h: 1.8, rise: .16, hood: 'arch2', frame: '#d6ccb8' }, tower: [5, 6, 1.25, 0], roof: stackRoof, laundry: .6, corner: true, sideExtra: (T, q) => { if (T.lod) return; K.ivy(T.c, .3, 3, 0, 15, makeR(5)); K.ivy(T.c, 15.7, 20, 0, 12, makeR(6), 2); } },
  { s: 97.6, W: 8.2, D: 16, x: 17, st: 'quoinRed', n: 5, seed: 51, pat: 'a a a a', base: 'el', laundry: .9, blades: [{ x: .8, y: 9.2, sign: n('noodles'), h: 5.6, w: 1.1 }], shops: [sh('noodle', aw.org, '#a81f18')] },
  { s: 105.8, W: 8, D: 16, x: 17, st: 'roman', n: 6, seed: 52, base: 'el', laundry: .8, tower: true, shops: [sh('pizza', aw.red, '#6a1a16')] },
  { s: 113.8, W: 8.4, D: 16, x: 17.2, st: 'redPlain', n: 5, seed: 53, base: 'el', laundry: .9, shops: [sh('laundry', aw.blue, '#174a78')], tower: [4, 4, 1.1, 1] },
  { s: 122.2, W: 9, D: 16, x: 17, st: 'brownstone', n: 5, seed: 54, base: 'el', fe: [0, 2], laundry: .8, blades: [{ x: .9, y: 9.2, sign: n('books'), h: 5 }], shops: [sh('books', aw.dk, '#1c3a34')] },
  { s: 131.2, W: 8.4, D: 16, x: 17.1, st: 'terra', n: 6, seed: 55, tint: '#ffcfae', base: 'el', laundry: .9, shops: [sh('florist', aw.green, '#2f5a3c')] },
  { s: 139.6, W: 8.4, D: 16, x: 17, st: 'copper', n: 5, seed: 56, base: 'el', tower: true, laundry: .7, pat: 'aa aa', fe: [0, 3], shops: [sh('keys', aw.tan, '#2b2622')] },
  { s: 148, W: 8, D: 16, x: 17, st: 'mustard', n: 5, seed: 47, base: 'el', laundry: .9, shops: [sh('saloon', aw.solid, '#3a1a16')], flags: [{ x: 7.2, y: 11 }] },
  { s: 156, W: 8, D: 16, x: 17.1, st: 'teal', n: 5, seed: 48, base: 'el', laundry: .8, shops: [sh('pizza', aw.red, '#6a1a16')], blades: [{ x: 7.2, y: 9.2, sign: n('diner'), h: 5 }] },
  { s: 164, W: 8, D: 16, x: 17, st: 'quoinRed', n: 6, seed: 49, pat: 'a a a', base: 'el', laundry: .8, shops: [sh('florist', aw.green, '#355a48')], tower: true },
  // station stretch: facades step back to x = 20.4
  { s: 172, W: 16, D: 16, x: 20.4, st: 'redPlain', n: 0, seed: 57, terrace: true, base: 'el', fe: null, over: { fe: -1 }, shops: [sh('barber', null, '#23262e'), sh('saloon', aw.solid, '#3a1a16')], noPipe: true, roof: roofGarden },
  { s: 188, W: 9, D: 19.4, x: 20.4, st: 'hotel', n: 5, seed: 58, base: 'el', fe: [1, 4], art: [{ sign: 'gen-whale', d0: .9, d1: 18.2, y0: 9.5, y1: 21.4, lamps: 4, emit: .26 }], blades: [{ x: 8.4, y: 13.6, sign: n('keys'), h: 5.4 }], shops: [sh('laundry', aw.blue, '#174a78')], over: { quoins: null } },
  { s: 197, W: 8.2, D: 16, x: 20.4, st: 'quoinRed', n: 5, seed: 59, pat: 'a a a a', base: 'el', laundry: .9, tower: true },
  { s: 205.2, W: 8.6, D: 16, x: 20.4, st: 'tan', n: 6, seed: 60, tint: '#f0d2ac', base: 'el', laundry: .9 },
  { s: 213.8, W: 8.2, D: 16, x: 20.4, st: 'roman', n: 5, seed: 61, base: 'el', laundry: .8, tower: [4, 4, 1.2, 2] },
  { s: 222, W: 9.4, D: 16, x: 20.4, st: 'bayGreen', n: 5, seed: 62, base: 'el' },
  { s: 231.4, W: 8.6, D: 16, x: 20.4, st: 'terra', n: 6, seed: 63, base: 'el', laundry: .9, blades: [{ x: .9, y: 13.7, sign: n('pizza'), h: 5 }] },
  { s: 240, W: 10, D: 16, x: 20.4, st: 'copper', n: 5, seed: 64, pat: 'aa aa aa', base: 'el', laundry: .7, tower: true, fe: [2, 3] },
  // cross street 250-266
  { s: 266, W: 14.6, D: 25, x: 23, st: 'whiteLoft', n: 5, seed: 65, base: 'shop', pat: 'a a a a', fe: [1, 2], sideTint: '#f0c8b0', sideSurf: S.BRICK_RED, shops: [sh('noodle', aw.org, '#a81f18', { lamps: 1 }), sh('florist', aw.green, '#2f5a3c')], art: [{ sign: 'gen-garden', d0: 3.8, d1: 15.6, y0: 7.6, y1: 20.5, lamps: 4, emit: .24 }], blades: [{ x: 13.9, y: 5.4, sign: n('diner'), h: 6.4 }], sideWins: [1.9, 17.6, 20.4, 23.2], sideWin: { w: .95, h: 1.75, rise: .16, hood: 'soldier', frame: '#e2d9c6' }, tower: [6, 5, 1.2, 1], corner: true, sideExtra: (T, q) => { if (!T.lod) K.ivy(T.c, 15.9, 19, 0, 14, makeR(8)); } },
  { s: 280.6, W: 8.4, D: 16, x: 23, st: 'quoinRed', n: 6, seed: 66, pat: 'a a a a', base: 'shop', laundry: .9, shops: [sh('pizza', aw.red, '#6a1a16', { lamps: 1 })] },
  { s: 289, W: 8, D: 16, x: 23, st: 'mustard', n: 5, seed: 67, base: 'shop', laundry: .8, shops: [sh('laundry', aw.blue, '#174a78')], tower: true },
  { s: 297, W: 8.8, D: 16, x: 23, st: 'brownstone', n: 5, seed: 68, base: 'shop', fe: [0, 2], laundry: .8, shops: [sh('books', aw.dk, '#1c3a34')], blades: [{ x: .9, y: 5.4, sign: n('books'), h: 5 }] },
  { s: 305.8, W: 9, D: 16, x: 23, st: 'redPlain', n: 6, seed: 69, base: 'shop', laundry: .9, shops: [sh('saloon', aw.solid, '#3a1a16')] },
  { s: 314.8, W: 10.4, D: 16, x: 23, st: 'iron', n: 5, seed: 70, base: 'shop', shops: [sh('keys', aw.tan, '#2b2622'), sh('barber', null, '#23262e')], flags: [{ x: 1, y: 8 }, { x: 9.4, y: 8 }], tower: true },
  { s: 325.2, W: 8.6, D: 16, x: 23, st: 'terra', n: 5, seed: 71, base: 'shop', laundry: .9, shops: [sh('florist', aw.green, '#355a48')] },
  { s: 333.8, W: 9.6, D: 16, x: 23, st: 'roman', n: 6, seed: 72, base: 'shop', laundry: .7, shops: [sh('noodle', aw.org, '#a81f18')], tower: true },
  { s: 343.4, W: 16.6, D: 17, x: 23, st: 'stoneApt', n: 6, seed: 73, pat: 'a a a a a a', over: { first: 'r r r r r r' }, base: 'shop', shops: [sh('books', aw.dk, '#1c3a34'), sh('saloon', aw.solid, '#3a1a16')], flags: [{ x: 1.4, y: 8.6 }, { x: 15, y: 8.6 }] },
].map(b => ({ side: 'R', base: 'el', ...b }));

// ---- one-off roof features -------------------------------------------------------------------------------------
function roofGarden(T, { W, D, y }) { const { g, c, lod } = T, z1 = -D + 1.4, r = makeR(W * 7); const P = [[.7, y + 2.35, -.7], [W - .7, y + 2.35, -.7], [W - .7, y + 2.35, z1], [.7, y + 2.35, z1], [W / 2, y + 2.7, -D / 2]]; for (const p of P) g.set(S.WOOD_PLANK, '#7a5a3e').box(p[0] - .05, y, p[2] - .05, p[0] + .05, p[1] + .1, p[2] + .05, { skip: '-y' }); for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4], [2, 4], [3, 4]]) K.stringLights(g, P[a], P[b], { sag: .4, step: .5, lod, emit: 26 });
  if (lod) return; for (let i = 0; i < W / .9; i++) K.pot(g, c, .6 + i * .9, y, -.75, 1.1 + r(), r); for (let i = 0; i < 6; i++) { K.leaves(c, 1 + r() * (W - 2), y + 1, z1 + .6 - r(), .8, 46, r); } for (let i = 0; i < 3; i++) { const x = 2 + i * (W - 4) / 2, z = -3 - (i % 2) * 3.4; g.set(S.WOOD_PLANK, '#a07a50').cyl([x, y + .72, z], [x, y + .77, z], .55, .55, 12); g.set(S.PAINTED_METAL, '#333').cyl([x, y, z], [x, y + .72, z], .04, .04, 5); for (let q = 0; q < 3; q++) { const a = q * 2.1 + i; g.set(S.WOOD_PLANK, '#6a4a30').box(x + Math.cos(a) * .95 - .2, y + .42, z + Math.sin(a) * .95 - .2, x + Math.cos(a) * .95 + .2, y + .46, z + Math.sin(a) * .95 + .2); } if (i !== 1) { g.set(S.PAINTED_METAL, '#eee').cyl([x, y + .7, z], [x, y + 2.5, z], .025, .025, 5); g.set(S.FABRIC, i ? '#e8761a' : '#f1e8d6').cyl([x, y + 2.2, z], [x, y + 2.7, z], 1.5, .05, 10, { caps: false }); } } }
function hotelSign(T, { W, D, y }) { const { g, lod } = T; g.push().translate(W / 2, 0, -3).rotateY(-Math.PI / 2 + .35); K.billboard(g, 0, y, 0, 8, 3.6, 'gen-hotel', { emit: 5.5, legs: 3.4, lod: true, frame: '#2a2321' }); g.pop(); }
function stackRoof(T, { W, D, y }) { const { g, lod } = T; g.push().translate(W, 0, 0).rotateY(Math.PI / 2); K.billboard(g, 9.2, y, -1.5, 9.4, 4.2, 'gen-bill', { legs: 2.6, lod, emit: .35 }); g.pop(); K.waterTower(g, 4.5, y, -18, 1.1, 1, lod); K.waterTower(g, 11, y, -21.5, 1.25, 2, lod); K.bulkhead(g, 8, y, -13.5, { w: 4, d: 5, h: 3.6, lod, tint: '#8a6654' }); }

// near-side neighbour heights (what already hides the camera-facing wall)
for (const L of [LEFT, RIGHT]) for (let i = 0; i < L.length; i++) { const p = L[i - 1], b = L[i]; b.near = p && Math.abs(p.s + p.W - b.s) < .3 && Math.abs(p.x - b.x) < .8 ? buildingHeight(p) + (p.terrace ? .9 : .9) : 0; if (p && p.D < b.D - 3) b.near = Math.min(b.near, buildingHeight(p)); }

const CUTS = [0, 52, 97, 148, 196, 250, 304, 360];

// builders are recycled between chunks: their buffers are already grown, which halves the build time (geometry() copies the data out)
const pool = {}, fresh = (key, tris) => { const g = pool[key] ||= new GeoBuilder(); g.P.n = 0; g.P.need(tris * 7); g.P.n = g.N.n = g.U.n = g.C.n = g.M.n = g.I.n = 0; return g.set(0).seed(0).identity(); };

export default function build(ctx) {
  const { world, mats, quality } = ctx, cloth = K.clothMaterial(ctx), mural = K.muralMaterial(ctx), dens = quality.density, stats = [];
  // The right-hand facades face away from the sun: only their silhouette can throw a shadow, so their detail never casts.
  // Per chunk: near = full detail (left / right separately, better culling), far = cheap walls, parts = cheap projecting parts (cornices, fire
  // escapes, awnings, towers): drawn in the lod version AND used as the shadow caster while the chunk is not right in front of the camera.
  for (let q = 0; q < CUTS.length - 1; q++) {
    const s0 = CUTS[q], s1 = CUTS[q + 1], L = s1 - s0, near = new THREE.Group(), far = new THREE.Group(), live = new THREE.Group(); let end = s1; const detail = [];
    const c = fresh('c', 9e3), m = fresh('m', 100), G = { L: fresh('L', 5e4), R: fresh('R', 5e4) }, F = { g: fresh('Fg', 8e3), p: fresh('Fp', 1e4), q: fresh('Fq', 1e4), b: fresh('Fb', 500), c: fresh('Fc', 2e3) };
    for (const b of [...LEFT, ...RIGHT]) if (b.s >= s0 && b.s < s1) { const B = { ...b, k: b.s - s0 }; building({ g: G[b.side], c, m, density: dens }, B); building({ ...F, p: b.side === 'L' ? F.q : F.p, lod: true, density: dens }, B); end = Math.max(end, b.s + b.W); }
    const r = fresh('r', 6e3); lots(ctx, { g: G.R, gl: G.L, c, m, r, density: dens }, q, s0, L); lots(ctx, { ...F, g: F.p, gl: F.p, lod: true, density: dens }, q, s0, L);   // streets and lots cast from the proxy too
    for (const g of [G.L, G.R]) if (g.tris) { const o = g.mesh(mats.surface, { cast: false }); near.add(o); if (g === G.L) detail.push(o); } if (c.tris) { const o = c.mesh(cloth); near.add(o); detail.push(o); }
    far.add(F.g.mesh(mats.surface, { cast: false })); if (F.c.tris) far.add(F.c.mesh(cloth, { cast: false })); if (m.tris) live.add(m.mesh(mural, { cast: false })); if (r.tris) live.add(r.mesh(ctx.kit.roadMat || mats.surface, { cast: false }));
    const parts = F.p.mesh(mats.surface), partsL = F.q.mesh(mats.surface), box = F.b.mesh(mats.surface); box.layers.set(1); live.add(parts, partsL, box); parts.layers.set(3); partsL.layers.set(3); // 3 = parked (probes and cameras skip it)
    stats.push([q, G.L.tris + G.R.tris + c.tris + m.tris, F.g.tris + F.p.tris + F.q.tris + F.c.tris]); life(ctx, live, q, s0, L);
    const near0 = LOD_DIST, cam = ctx.camera, len = end - s0, chunk = world.add({ s0, s1: end, object: near, lod: far, lodDist: near0, name: 'genesis' });
    world.add({ s0, s1: end, object: live, name: 'genesis-live', update(dt, t, me) { const d = cam.position.z - me.z, fine = d < CAST_DIST && d > -len - 6; // distance to the chunk start
      for (const o of detail) fine ? o.layers.enable(1) : o.layers.disable(1); const v = chunk.near ? 0 : 1, far = d < 210 ? 2 : 0; parts.layers.mask = v | far; partsL.layers.mask = v | (fine ? 0 : far); } });
  }
  for (const k in pool) delete pool[k]; return { stats };
}
const LOD_DIST = 105, CAST_DIST = 42;

// static ground, lots, back blocks per chunk. T.r (near pass only) collects roads and pavements for the road material
function lots(ctx, T, q, s0, L) {
  const { g, gl, c, r, lod } = T, kit = ctx.kit, z1 = -L, Y = Lot.Y; const road = (x0, x1, a, b, o) => r && kit.road(r, { x0, x1, z0: -a, z1: -b, y: Y, lanes: 1, wet: .3, seed: q + 1, ...o }), walk = (x0, x1, a, b, o) => r && kit.sidewalk(r, { x0, x1, z0: -a, z1: -b, y: Y, seed: q + 3, ...o });
  if (r) { r.set(S.ASPHALT, '#cfcac4'); for (const [x0, x1] of [[-13.5, 0], [0, 13.5]]) r.quad([x0, Y - .02, 0], [x1, Y - .02, 0], [x1, Y - .02, z1], [x0, Y - .02, z1], { uv: [x0, s0, x1, s0 + L] }); }
  if (q === 0) { // cross street + court
    Lot.crossStreet(ctx, T, -110, -13.5, 3, 32, 1); Lot.crossStreet(ctx, T, 13.5, 130, 1, 19, 2); walk(-15, -13.5, 32, L); Lot.courtAndPark(ctx, T);
    Lot.lowRow(ctx, T, { side: 'R', x: 47, k: 19, widths: [8, 9.5, 7.5, 9, 8.4], seed: 3, shops: [sh('noodle', aw.org, '#a81f18'), sh('books', aw.dk, '#1c3a34'), sh('pizza', aw.red, '#6a1a16'), sh('florist', aw.green, '#2f5a3c'), sh('laundry', aw.blue, '#174a78')].map(o => ({ ...o, emit: .8 })) });
    // left: houses continue behind the corner building
    building(T, { side: 'F', x: -61.5, k: 33, W: 13, D: 14, st: 'tan', n: 4, seed: 90, base: 'shop', shops: [sh('florist', aw.green, '#355a48'), sh('barber', null, '#23262e')], near: 99, noPipe: true }); building(T, { side: 'F', x: -75, k: 33, W: 13.4, D: 14, st: 'roman', n: 5, seed: 91, base: 'shop', shops: [sh('noodle', aw.org, '#a81f18'), sh('books', aw.dk, '#1c3a34')], near: 99, tower: true });
    if (!lod) { const P = kit.parts; for (const x of [-21, -40, -60]) P.lamp(g, x, Y + .15, -28.6, -1); for (const x of [-30, -50]) P.lamp(g, x, Y + .15, -7.4, 1); P.hydrant(g, -24, Y + .15, -28.4); P.bin(g, -29, Y + .15, -28.5); P.mailbox(g, -33, Y + .15, -28.6); P.bikes(g, -38, Y + .15, -28.8, 5); P.kiosk(g, -44, Y + .15, -30, 0); }
    Lot.ground(gl, -112, 31.8, -47, 62, Y + .1, S.SIDEWALK, '#a9a196', 8, 6);
  } else walk(-15.6, -13.5, 0, L);
  if (q === 1) Lot.lowRow(ctx, T, { side: 'F', x: 45, k: 80 - s0, widths: [9, 8.4, 10, 9], seed: 8, D: 14, floors: [2, 2], shops: [sh('saloon', aw.solid, '#3a1a16'), sh('laundry', aw.blue, '#174a78'), sh('keys', aw.tan, '#2b2622'), sh('noodle', aw.org, '#a81f18')].map(o => ({ ...o, emit: .8 })) });
  if (q === 1) walk(13.5, 17.2, 28, L); if (q === 2) walk(13.5, 17.2, 0, L);
  if (q === 3) { Lot.garden(ctx, T, 0, 14); Lot.ground(gl, -80, -6, -43, 24, Y - .02, S.SIDEWALK, '#8f887c', 8, 7); walk(13.5, 17.2, 0, 24); walk(13.5, 20.4, 24, L); Lot.station(ctx, T, 23, L); backBlock(gl, -58, -46, 0, 18, 23, { seed: 5, surf: S.BRICK_TAN, tint: '#e8d0b0', tower: 1 }); }
  if (q === 4) { walk(13.5, 20.4, 0, L); Lot.station(ctx, T, 0, 48); }
  if (q === 5) { Lot.crossStreet(ctx, T, 13.5, 110, 0, 16, 5); walk(18.2, 23, 16, L, { kerb: 'x0' }); road(13.5, 18.2, 16, L); backBlock(g, 60, 78, 18, 44, 30, { seed: 8, surf: S.BRICK_BROWN }); backBlock(g, 50, 58, 17, 40, 22, { seed: 18, surf: S.BRICK_TAN }); }
  if (q === 6) { walk(18.2, 23, 0, L, { kerb: 'x0' }); road(13.5, 18.2, 0, L); }
  // festoons along the shaded shop fronts on the right
  if (q === 1 || q === 2 || q === 3) for (const b of RIGHT) if (b.s >= s0 && b.s < s0 + L && b.base === 'el' && b.x < 18) K.stringLights(g, [b.x - .42, 2.35, -(b.s - s0) - .25], [b.x - .42, 2.35, -(b.s - s0 + b.W) + .25], { sag: .55, step: .62, lod, emit: 22 });
  if (q >= 5) for (const b of RIGHT) if (b.s >= s0 && b.s < s0 + L && b.s > 270) K.stringLights(g, [b.x - .42, -1.75, -(b.s - s0) - .25], [b.x - .42, -1.75, -(b.s - s0 + b.W) + .25], { sag: .5, step: .62, lod, emit: 22 });
  if (q >= 5 && !lod) kit.furniture(g, { x: 18.2, y: Y + .15, z0: q === 5 ? -17 : -1, z1: -L, side: 1, seed: q });
  // mid-distance blocks behind the right-hand lots
  if (q === 0) for (const [x0, x1, k0, k1, H, sf, tn, sd] of [[62, 78, 24, 48, 27, S.BRICK_BROWN, '#e8d0c0', 1], [80, 98, 30, 52, 44, S.CONCRETE_PANEL, '#e6dcc8', 2]]) backBlock(g, x0, x1, k0, k1, H, { surf: sf, tint: tn, seed: sd, tower: 1 });
  if (q === 1) for (const [x0, x1, k0, k1, H, sf, tn, sd] of [[60, 74, 4, 24, 22, S.BRICK_TAN, '#f0d8b4', 3], [78, 96, 16, 40, 38, S.BRICK_RED, '#e0c0b0', 4], [48, 64, 46, 64, 27, S.BRICK_BROWN, '#e2c8b4', 7]]) backBlock(g, x0, x1, k0, k1, H, { surf: sf, tint: tn, seed: sd, tower: 1.1 });
}
// moving / instanced life from the street kit (it lives in global pools and has its own lods; nothing to update here)
function life(ctx, group, q, s0, L) {
  const kit = ctx.kit, Y = Lot.Y, W = Y + .15, ppl = (x0, x1, a, b, count, walk, seed, y = W) => kit.people(group, { x0, x1, y, z0: -a, z1: -b, count, walk, seed }), trees = (seed, ...list) => kit.trees(group, { list: list.map(([x, k, s = 1, y = W]) => [x, y, -k, s]), seed });
  if (q === 0) { trees(5, [-19.5, 28.8], [-27, 28.9, 1.15], [-35.4, 28.8, .95], [-47, 28.9, 1.1], [-24, 7, 1.1], [18.8, 24, 1.05], [18.6, 33, .95], [19, 43, 1.1], [18.7, 52, 1], [25, 55, 1.2], [28.5, 66, 1.1], [38, 56, 1.25], [41.5, 66, 1.1], [37, 73, 1], [18.8, 64, 1.05], [24.6, 74, 1.05], [45.4, 34, 1], [45.3, 47, 1.1]);
    ppl(-46, -16, 28.6, 31.4, 18, .8, 2); ppl(28, 40, 26, 46, 9, .9, 3, Y + .08); ppl(24, 44, 54, 76, 16, .5, 4); ppl(14, 20.4, 20, 78, 18, .8, 5); ppl(44, 46.6, 22, 60, 14, .8, 6); kit.parked(group, { x: 22.4, y: Y + .02, z0: -21, z1: -52, dir: 1, seed: 7 });
    kit.traffic(group, { axis: 'x', x0: -110, x1: -13.5, z: -13, y: Y, dir: 1, speed: 6, gap: 13, seed: 3 }); kit.traffic(group, { axis: 'x', x0: -110, x1: -13.5, z: -21.6, y: Y, dir: -1, speed: 7, gap: 11, seed: 4 }); kit.traffic(group, { axis: 'x', x0: 13.5, x1: 120, z: -12.8, y: Y, dir: -1, speed: 7, gap: 14, seed: 5 }); }
  if (q === 3) { trees(8, [-20, 4, 1.1], [-27, 10, 1.2], [-35, 5, 1], [-18.6, 11, .95]); ppl(14.3, 17.4, 24, L, 40, .25, 11, 1.05); }
  if (q === 4) ppl(14.3, 17.4, 0, 47, 68, .25, 12, 1.05);
  if (q === 5) { ppl(19, 22.6, 17, L, 26, .8, 13); kit.traffic(group, { x: 16, y: Y, z0: -17, z1: -L, dir: 1, speed: 6, gap: 12, seed: 4, mix: 'side' }); kit.traffic(group, { axis: 'x', x0: 13.5, x1: 108, z: -8, y: Y, dir: -1, speed: 6, gap: 11, seed: 9 }); trees(9, [25, 14.6, 1], [33, 14.6, 1.1], [41, 14.6, 1], [19.2, 27, .85], [19.2, 46, .9]); }
  if (q === 6) { ppl(19, 22.6, 0, L, 34, .8, 14); kit.traffic(group, { x: 16, y: Y, z0: 0, z1: -L, dir: 1, speed: 6, gap: 12, seed: 6, mix: 'side' }); trees(10, [19.2, 10, .85], [19.2, 30, .95], [19.2, 47, .85]); }
}
