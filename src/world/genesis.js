// ---------------------------------------------------------------------------
// GENESIS QUARTER (S 0-360) — the opening shot. Dense brick tenements left and right of the line.
//   genesis_building.js : designs + assembler      genesis_lots.js : streets, court, park, station
//   genesis_signs.js    : murals, neon, lettering  buildkit.js     : reusable building parts   genesis_mat.js : the material of a block
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { SURF as S } from '../gfx/surf_ids.js';
import './genesis_signs.js';
import { makeRng as makeR } from '../util.js';
import * as K from './buildkit.js';
import { building, buildingHeight, backBlock } from './genesis_building.js';
import * as Lot from './genesis_lots.js';
import { genesisMaterial } from './genesis_mat.js';

const aw = { red: ['#b8322a', '#f2e8d6'], green: ['#2f6a4c', '#f2ead8'], blue: ['#23507e', '#f0eadc'], org: ['#e8791c', '#fff2dc'], solid: ['#7a1f1f'], dk: ['#25332d'], tan: ['#c9a878', '#8a5a34'] };
const sh = (sign, awning, trim, o = {}) => ({ sign: sign && 'gen-s-' + sign, awning, trim, ...o });
const n = s => 'gen-n-' + s;

// ---- LEFT street wall: facade line x, S start, width, design, upper storeys -----------------------------------
const LEFT = [
  { s: 1.6, W: 15.4, D: 17, st: 'tan', n: 1, seed: 80, terrace: true, fe: null, over: { fe: -1, cornT: '#3f5a4c' }, shops: [sh('diner', aw.red, '#7a1a16', { lamps: 1 }), sh('cafe', aw.org, '#3a2418', { lamps: 1 })], roof: roofGarden, awn: aw.green, sideSurf: S.BRICK_RED, sideTint: '#ecc4b0', litS: .6, sideWins: [2.6, 5.8, 9, 12.2, 15], sideWin: { w: 1.05, h: 1.8, rise: .2, hood: 'arch', frame: '#33413b' } },
  { s: 17, W: 11.6, D: 17, st: 'whiteLoft', n: 3, seed: 81, tint: '#d6cab2', fe: [1, 2], laundry: .9, shops: [sh('tools', aw.dk, '#2b2622', { lamps: 1 }), sh('grocer', aw.green, '#1c4a30')], tower: true, blades: [{ x: .8, y: 9.4, sign: n('keys'), h: 4.6 }],
    sideSurf: S.BRICK_RED, sideTint: '#f2cdb8', litS: .6, sideWins: [2.2, 13.2, 15.6], sideWin: { w: 1.05, h: 1.85, rise: .2, hood: 'arch', frame: '#33413b' }, art: [{ sign: 'gen-ghost2', d0: 3.6, d1: 11.6, y0: 13.6, y1: 16.57 }] },                                // the first flank seen from the square
  // cross street 29-58, then THE corner of the opening shot
  { s: 58.4, W: 13.8, D: 33, st: 'quoinRed', n: 6, seed: 1, tint: '#e2a08a', quoinK: 1.45, over: { quoins: '#fff8e8' }, shops: [sh('saloon', aw.solid, '#3a1a16', { lamps: 1 }), sh('books', aw.dk, '#1c3a34')], fe: [1, 3], flags: [{ x: 1.3, y: 12.4 }], blades: [{ x: 13.3, y: 9.4, sign: n('node'), h: 5.4 }], sideWins: [2.4, 15.6, 18.4, 21.2, 24, 26.8, 29.6, 5.2, 8, 10.8], sideWin: { w: 1.05, h: 1.85, rise: .24, hood: 'arch', frame: '#3b4a42', trimmed: 1 }, art: [{ sign: 'gen-ghost', d0: 4.1, d1: 13.9, y0: 12.6, y1: 21 }], laundry: .75, corner: true, sideTint: '#f0c4b4', tower: [6, 3.4, 1.2, 1], sideExtra: (T, q) => { cornerFoot(T, q); if (!T.lod) K.ivy(T.c, -33, -26.5, 0, 17, makeR(3)); } },
  { s: 72.2, W: 7.4, D: 16, st: 'mustard', n: 5, seed: 4, fe: 'all', laundry: .9, shops: [sh('barber', null, '#23262e', { lamps: 1 })], blades: [{ x: .6, y: 9.6, sign: n('keys'), h: 4.6 }] },
  { s: 79.6, W: 8.4, D: 17, st: 'hotel', n: 5, seed: 6, fe: [1, 4], laundry: .8, shops: [sh('keys', aw.tan, '#2b2622')], art: [{ sign: 'gen-phoenix', d0: 1.2, d1: 11.6, y0: 13.1, y1: 25.1, lamps: 3 }], tower: [4, 4, 1.15, 1], over: { quoins: null }, flags: [{ x: 1, y: 10.8 }] },
  { s: 88, W: 8.2, D: 16, st: 'terra', n: 5, seed: 7, tint: '#f4b48c', shops: [sh('laundry', aw.blue, '#174a78')], laundry: .9, blades: [{ x: 7.8, y: 9.4, sign: n('noodles'), h: 5.4 }] },
  { s: 96.2, W: 9.2, D: 16, st: 'iron', n: 4, seed: 8, fe: [1, 2], laundry: .6, shops: [sh('tools', null, '#2b2622', { lamps: 1 })], flags: [{ x: 1, y: 10.8 }, { x: 8.2, y: 10.8 }], tower: [3, 3.2, 1.1, 0] },
  { s: 105.4, W: 7.8, D: 16, st: 'quoinRed', n: 6, seed: 9, pat: 'a a a a', fe: 'all', laundry: .9, tint: '#f0beac', shops: [sh('saloon', aw.solid, '#3a1a16')], tower: [4, 4.4, 1, 2] },
  { s: 113.2, W: 8.4, D: 16, st: 'bayGreen', n: 5, seed: 10, shops: [sh('florist', aw.green, '#355a48')], lines: [[.4, 2.2, 13]] },
  { s: 121.6, W: 8, D: 16, st: 'redPlain', n: 5, seed: 11, laundry: .9, fe: 'all', shops: [sh('pizza', aw.red, '#5a1c18')], blades: [{ x: 7.4, y: 9, sign: n('books'), h: 4.6 }] },
  { s: 129.6, W: 8.4, D: 16, st: 'roman', n: 5, seed: 12, laundry: .8, fe: 'all', shops: [sh('noodle', aw.org, '#a81f18')], tower: [4.4, 3.2, 1.15, 1], flags: [{ x: 7.4, y: 11 }] },
  { s: 138, W: 10, D: 16, st: 'tan', n: 6, seed: 13, pat: 'a a a a a', tint: '#ecd0aa', laundry: .9, shops: [sh('laundry', aw.blue, '#174a78'), sh('keys', null, '#2b2622')], flags: [{ x: .8, y: 14 }] },
  // community garden 148-162
  { s: 162, W: 9.4, D: 19, st: 'whiteLoft', n: 5, seed: 14, fe: [1, 2], laundry: .8, shops: [sh('saloon', aw.dk, '#2a3a34', { lamps: 1 })], art: [{ sign: 'gen-vires', d0: 4.4, d1: 14.8, y0: 9, y1: 21.7, lamps: 3 }], sideSurf: S.BRICK_RED, sideTint: '#e6b8a4', sideWins: [2.2, 16.8], sideWin: { w: 1, h: 1.8, rise: .2, hood: 'arch', frame: '#33413b' }, corner: true, sideExtra: T => { if (!T.lod) K.ivy(T.c, -4.2, -.3, 0, 9, makeR(12)); }, tower: [4.6, 5, 1.15, 0], flags: [{ x: 1.2, y: 11.2 }] },
  { s: 171.4, W: 9.4, D: 15, st: 'redPlain', n: 1, seed: 17, terrace: true, flags: [{ x: .9, y: 12.2 }, { x: 8.6, y: 12.2 }], fe: null, over: { fe: -1, cornT: '#3f6a5a' }, shops: [sh('cafe', aw.org, '#3a2418', { lamps: 1 })], roof: roofGarden, awn: aw.blue },
  { s: 180.8, W: 8.8, D: 17, st: 'quoinRed', n: 6, seed: 18, pat: 'a a a a', fe: 'all', laundry: .9, shops: [sh('pizza', aw.red, '#6a1a16')], blades: [{ x: 8.2, y: 9, sign: n('diner'), h: 4.8 }], art: [{ sign: 'gen-merkle', d0: 1.3, d1: 10.6, y0: 14.8, y1: 27.2, lamps: 3 }], over: { quoins: null } },
  { s: 189.6, W: 7.6, D: 16, st: 'terra', n: 5, seed: 15, laundry: .9, fe: 'all', shops: [sh('florist', aw.green, '#2f5a3c')], blades: [{ x: 7.2, y: 9.2, sign: n('keys'), h: 4.4 }] },
  { s: 197.2, W: 8, D: 16, st: 'roman', n: 5, seed: 16, tint: '#e2b8a2', laundry: .8, shops: [sh('books', aw.dk, '#1c3a34')], tower: true },
  { s: 205.2, W: 10.6, D: 16, st: 'whiteLoft', n: 5, seed: 19, tint: '#b9ab94', fe: [1, 2], laundry: .9, shops: [sh('laundry', aw.blue, '#174a78'), sh('noodle', aw.org, '#a81f18')], flags: [{ x: 1, y: 11 }] },
  { s: 215.8, W: 8.2, D: 16, st: 'mustard', n: 5, seed: 20, tint: '#c98a50', laundry: .9, fe: 'all', shops: [sh('keys', aw.tan, '#2b2622')], tower: [4, 3.4, 1.1, 2] },
  { s: 224, W: 8, D: 16, st: 'redPlain', n: 6, seed: 21, laundry: .9, fe: 'all', shops: [sh('saloon', aw.solid, '#3a1a16')], tower: true },
  { s: 232, W: 12, D: 15, st: 'tan', n: 1, seed: 22, terrace: true, fe: null, over: { fe: -1 }, shops: [sh('florist', aw.green, '#355a48'), sh('barber', aw.dk, '#23262e')], roof: roofGarden },
  { s: 244, W: 9, D: 18, st: 'hotel', n: 6, seed: 23, tint: '#ecc4ac', fe: [1, 4], laundry: .8, art: [{ sign: 'gen-pizza', d0: 1.4, d1: 13.4, y0: 13.4, y1: 22.4, lamps: 3 }], shops: [sh('pizza', aw.red, '#6a1a16', { lamps: 1 })], blades: [{ x: 8.4, y: 9.4, sign: n('pizza'), h: 5 }], tower: [4, 3.4, 1.15, 1] },
  { s: 253, W: 9.4, D: 16, st: 'roman', n: 5, seed: 24, tint: '#e8c0a8', laundry: .8, shops: [sh('books', aw.dk, '#1c3a34')], flags: [{ x: 8.4, y: 11 }] },
  { s: 262.4, W: 8.4, D: 16, st: 'terra', n: 6, seed: 25, tint: '#f0c49c', laundry: .9, fe: 'all', shops: [sh('noodle', aw.org, '#a81f18')], tower: true },
  { s: 270.8, W: 10.4, D: 16, st: 'iron', n: 5, seed: 26, fe: [1, 2], laundry: .7, shops: [sh('tools', null, '#3a1a16', { lamps: 1 })], flags: [{ x: 1, y: 11.4 }, { x: 9.4, y: 11.4 }] },
  { s: 281.2, W: 9, D: 16, st: 'quoinRed', n: 6, seed: 27, tint: '#e2b6a0', pat: 'a a a a', fe: 'all', laundry: .9, shops: [sh('laundry', aw.blue, '#174a78')], tower: [4, 3.2, 1.1, 0] },
  { s: 290.2, W: 9.6, D: 16, st: 'whiteLoft', n: 5, seed: 28, fe: [1, 2], laundry: .9, shops: [sh('grocer', aw.green, '#1c4a30', { lamps: 1 })], blades: [{ x: 9, y: 9.4, sign: n('node'), h: 5.2 }], flags: [{ x: 1, y: 11.2 }] },
  { s: 299.8, W: 8.6, D: 16, st: 'quoinRed', n: 5, seed: 29, tint: '#d0a898', pat: 'a a a a', fe: 'all', laundry: .9, shops: [sh('pizza', aw.red, '#6a1a16')], tower: true },
  { s: 308.4, W: 10.4, D: 17, st: 'redPlain', n: 6, seed: 30, pat: 'a a a a a', fe: 'all', laundry: .9, shops: [sh('books', aw.dk, '#1c3a34'), sh('florist', aw.green, '#2f5a3c')], flags: [{ x: 1.6, y: 11 }, { x: 9, y: 11 }] },
  { s: 318.8, W: 8.6, D: 16, st: 'copper', n: 6, seed: 31, laundry: .8, fe: [0, 3], pat: 'aa aa', shops: [sh('barber', null, '#23262e')], tower: [4.2, 3.4, 1.1, 2] },
  { s: 327.4, W: 9.2, D: 16, st: 'roman', n: 5, seed: 32, fe: 'all', laundry: .8, shops: [sh('saloon', aw.solid, '#3a1a16')], blades: [{ x: 8.6, y: 9.4, sign: n('books'), h: 4.8 }] },
  { s: 336.6, W: 8.6, D: 16, st: 'redPlain', n: 5, seed: 33, laundry: .8, fe: 'all', shops: [sh('noodle', aw.org, '#a81f18')], flags: [{ x: 1.2, y: 11 }] },
  { s: 345.2, W: 14.8, D: 18, st: 'hotel', n: 6, seed: 34, tint: '#c9a690', pat: 'aa aa aa aa', awn: aw.red, shops: [sh('keys', aw.tan, '#2b2622'), sh('cafe', aw.red, '#3a2418')], blades: [{ x: .7, y: 11, sign: n('hotel'), h: 7.6 }], flags: [{ x: 3.4, y: 11 }, { x: 11.4, y: 11 }], roof: hotelSign },
].map(b => ({ side: 'L', x: -15 - (b.seed % 3) * .12, base: 'el', ...b }));

const LOWS = [['noodle', aw.org, '#a81f18'], ['books', aw.dk, '#1c3a34'], ['pizza', aw.red, '#6a1a16'], ['cafe', aw.solid, '#3a2418'], ['laundry', aw.blue, '#174a78'], ['florist', aw.green, '#2f5a3c'], ['saloon', aw.red, '#3a1a16']], LOW = (i, k) => Array.from({ length: k }, (_, j) => sh(...LOWS[(i + j) % 7], { emit: .8 }));
// ---- RIGHT side: opens with court + park, then a street wall that steps back twice -----------------------------
const RIGHT = [
  { s: 80, W: 17.6, D: 28, x: 17, st: 'copper', n: 5, seed: 50, pat: 'aa aa aa aa', base: 'el', fe: [2, 5], shops: [sh('saloon', aw.dk, '#2a3a34', { lamps: 1 }), sh('books', aw.green, '#1c3a34')], art: [{ sign: 'gen-cakes', d0: 3.4, d1: 15.4, y0: 6.4, y1: 20.6, emit: .3, lamps: 4 }, { sign: 'gen-seed', d0: 16.6, d1: 25.4, y0: 16.6, y1: 20.6 }], sideWins: [18, 21, 24, 26.6], sideWin: { w: 1.0, h: 1.8, rise: .16, hood: 'arch2', frame: '#d6ccb8' }, tower: [5, 6, 1.25, 0], roof: stackRoof, laundry: .9, corner: true, blades: [{ x: 16.9, y: 9.2, sign: n('saloon'), h: 5.4 }], sideExtra: (T, q) => { if (T.lod) return; K.ivy(T.c, .3, 3, 0, 15, makeR(5)); K.ivy(T.c, 15.7, 20, 0, 12, makeR(6), 2); } },
  { s: 97.6, W: 8.2, D: 16, x: 17, st: 'quoinRed', n: 5, seed: 51, pat: 'a a a a', base: 'el', fe: 'all', laundry: .9, blades: [{ x: .8, y: 9.2, sign: n('noodles'), h: 5.6, w: 1.1 }], shops: [sh('noodle', aw.org, '#a81f18')] },
  { s: 105.8, W: 8, D: 16, x: 17, st: 'roman', n: 6, seed: 52, base: 'el', laundry: .9, tower: [4, 3, 1.15, 0], shops: [sh('pizza', aw.red, '#6a1a16')], flags: [{ x: 7, y: 11 }] },
  { s: 113.8, W: 8.4, D: 16, x: 17.2, st: 'whiteLoft', tint: '#c4b49a', n: 5, seed: 53, base: 'el', fe: [1, 2], laundry: .9, shops: [sh('laundry', aw.blue, '#174a78')], tower: [4, 4, 1.1, 1] },
  { s: 122.2, W: 9, D: 16, x: 17, st: 'brownstone', n: 5, seed: 54, base: 'el', fe: [0, 2], laundry: .9, blades: [{ x: .9, y: 9.2, sign: n('books'), h: 5 }], shops: [sh('grocer', aw.green, '#1c4a30')], awn: aw.org },
  { s: 131.2, W: 8.4, D: 16, x: 17.1, st: 'terra', n: 6, seed: 55, tint: '#ffcfae', base: 'el', fe: 'all', laundry: .9, shops: [sh('florist', aw.green, '#2f5a3c')] },
  { s: 139.6, W: 8.2, D: 16, x: 17, st: 'copper', n: 5, seed: 56, base: 'el', tower: [4, 3, 1.15, 2], laundry: .8, pat: 'aa aa', fe: [0, 3], shops: [sh('keys', aw.tan, '#2b2622')] },
  { s: 147.8, W: 8.2, D: 16, x: 17, st: 'mustard', n: 5, seed: 47, base: 'el', fe: 'all', laundry: .9, shops: [sh('saloon', aw.solid, '#3a1a16')], flags: [{ x: 7.2, y: 11 }] },
  // station stretch: facades step back to x = 20.4
  { s: 156, W: 14.6, D: 16, x: 20.4, st: 'redPlain', n: 0, seed: 57, terrace: true, base: 'el', fe: null, over: { fe: -1 }, shops: [sh('barber', null, '#23262e'), sh('saloon', aw.solid, '#3a1a16')], noPipe: true, roof: roofGarden },
  { s: 170.6, W: 9, D: 19.4, x: 20.4, st: 'hotel', n: 5, seed: 58, base: 'el', fe: [1, 4], laundry: .8, art: [{ sign: 'gen-light', d0: .9, d1: 18.2, y0: 9.5, y1: 21.4, lamps: 4, emit: .26 }], blades: [{ x: 8.4, y: 13.4, sign: n('noodles'), h: 6.2 }], shops: [sh('laundry', aw.blue, '#174a78')], over: { quoins: null }, tower: [5, 3.2, 1.2, 0] },
  { s: 179.6, W: 8.4, D: 16, x: 20.4, st: 'quoinRed', n: 6, seed: 59, pat: 'a a a a', base: 'el', fe: 'all', laundry: .9, tower: [4, 3, 1.15, 1] },
  { s: 188, W: 8.4, D: 16, x: 20.4, st: 'tan', n: 5, seed: 60, tint: '#e8c8a0', base: 'el', fe: 'all', laundry: .9, blades: [{ x: .9, y: 13.7, sign: n('keys'), h: 5 }] },
  { s: 196.4, W: 8.8, D: 16, x: 20.4, st: 'roman', n: 6, seed: 61, base: 'el', laundry: .9, tower: [4, 3, 1.2, 2] },
  { s: 205.2, W: 8.6, D: 16, x: 20.4, st: 'teal', n: 5, seed: 48, base: 'el', fe: 'all', laundry: .9 },
  { s: 213.8, W: 8.2, D: 16, x: 20.4, st: 'terra', n: 6, seed: 63, base: 'el', laundry: .9, blades: [{ x: .9, y: 13.7, sign: n('pizza'), h: 5 }], fe: 'all' },
  { s: 222, W: 9.4, D: 16, x: 20.4, st: 'copper', n: 5, seed: 64, pat: 'aa aa aa', base: 'el', laundry: .8, tower: [4, 3, 1.15, 0], fe: [1, 4] },
  { s: 231.4, W: 8.6, D: 16, x: 20.4, st: 'redPlain', n: 6, seed: 62, base: 'el', fe: 'all', laundry: .9 },
  { s: 240, W: 10, D: 16, x: 20.4, st: 'whiteLoft', tint: '#bfae94', n: 5, seed: 46, base: 'el', fe: [0, 1], laundry: .9, tower: [5, 3, 1.15, 1], flags: [{ x: 9, y: 13.6 }] },
  // cross street 250-266
  // shops on two levels: a pavement row and an upstairs row with its own awnings, level with the line
  { s: 266, W: 14.6, D: 25, x: 22, st: 'copper', n: 5, seed: 65, low: LOW(0, 2), pat: 'aa aa aa', fe: [1, 4], laundry: 1, shops: [sh('noodle', aw.org, '#a81f18', { lamps: 1 }), sh('florist', aw.green, '#2f5a3c', { lamps: 1 })], art: [{ sign: 'gen-cat', d0: 3.6, d1: 15.6, y0: 7.6, y1: 20.2, lamps: 4, emit: .3 }, { sign: 'gen-ghost2', d0: 16.6, d1: 24.4, y0: 17.6, y1: 20.5 }], blades: [{ x: 13.9, y: 9, sign: n('noodles'), h: 6.4 }], sideWins: [1.9, 17.6, 20.4, 23.2], sideWin: { w: .95, h: 1.75, rise: .16, hood: 'soldier', frame: '#e2d9c6' }, tower: [6, 3.6, 1.25, 1], corner: true, sideExtra: (T, q) => { if (!T.lod) K.ivy(T.c, 15.9, 19, 0, 14, makeR(8)); } },
  { s: 280.6, W: 8.4, D: 16, x: 22, st: 'quoinRed', n: 5, seed: 66, pat: 'a a a a', low: LOW(2, 1), fe: 'all', laundry: 1, shops: [sh('pizza', aw.red, '#6a1a16', { lamps: 1 })], blades: [{ x: .9, y: 9, sign: n('pizza'), h: 5 }] },
  { s: 289, W: 8, D: 16, x: 22, st: 'mustard', n: 5, seed: 67, low: LOW(3, 1), fe: 'all', laundry: 1, shops: [sh('laundry', aw.blue, '#174a78', { lamps: 1 })], tower: [4, 3, 1.15, 0] },
  { s: 297, W: 8.4, D: 16, x: 22, st: 'terra', n: 5, seed: 68, low: LOW(4, 1), fe: 'all', laundry: 1, shops: [sh('cafe', aw.solid, '#3a2418', { lamps: 1 })], blades: [{ x: .9, y: 9, sign: n('books'), h: 5 }] },
  // a low house with a roof terrace: it frees the view onto the flower wall
  { s: 305.4, W: 20.2, D: 17, x: 22, st: 'redPlain', n: 1, seed: 69, terrace: true, low: LOW(5, 3), fe: null, tint: '#ffd8c8', lit: .4, over: { fe: -1, cornT: '#d8ccb4', first: 'a a a a a a a' }, awn: aw.green, shops: [sh('florist', aw.solid, '#2f5a3c', { lamps: 1 }), sh('keys', aw.green, '#2b2622', { lamps: 1 }), sh('diner', aw.org, '#1c2c4a', { lamps: 1 })], roof: roofGarden },
  { s: 325.6, W: 9.6, D: 24, x: 22, st: 'tan', n: 6, seed: 70, tint: '#fff0d8', pat: 'aa aa aa', low: LOW(7, 1), fe: [1, 4], laundry: 1, shops: [sh('grocer', aw.green, '#1c4a30', { lamps: 1 })], art: [{ sign: 'gen-owl', d0: 1.7, d1: 14.1, y0: 13.6, y1: 27.1, lamps: 4, emit: .26, on: S.BRICK_BROWN, onTint: '#e6c6b4' }], sideTint: '#f0dcc8', sideSurf: S.BRICK_BROWN, blades: [{ x: 8.9, y: 12.4, sign: n('node'), h: 7 }], over: { quoins: '#f6ecd8' }, tower: [5, 3.2, 1.25, 1], sideWins: [16, 19, 22], corner: true },
  { s: 335.2, W: 13.2, D: 16, x: 22, st: 'whiteLoft', tint: '#e8dcc6', n: 5, seed: 72, pat: 'a a a a', low: LOW(8, 2), fe: 'all', laundry: 1, shops: [sh('saloon', aw.solid, '#3a1a16', { lamps: 1 })], tower: [4, 3, 1.15, 2], blades: [{ x: .9, y: 9, sign: n('saloon'), h: 5.4 }] },
  { s: 348.4, W: 11.6, D: 17, x: 22, st: 'redPlain', n: 6, seed: 73, pat: 'a a a a a', fe: [1, 3], laundry: 1, low: LOW(10, 2), shops: [sh('books', aw.dk, '#1c3a34', { lamps: 1 }), sh('keys', aw.tan, '#2b2622', { lamps: 1 })], flags: [{ x: 1.4, y: 11.6 }, { x: 10.2, y: 11.6 }] },
].map(b => ({ side: 'R', base: 'el', ...b }));

// ---- one-off roof features -------------------------------------------------------------------------------------
function roofGarden(T, { W, D, y }) { const { g, c, lod } = T, z1 = -D + 1.4, r = makeR(W * 7); const P = [[.7, y + 2.35, -.7], [W - .7, y + 2.35, -.7], [W - .7, y + 2.35, z1], [.7, y + 2.35, z1], [W / 2, y + 2.7, -D / 2]]; for (const p of P) g.set(S.WOOD_PLANK, '#7a5a3e').box(p[0] - .05, y, p[2] - .05, p[0] + .05, p[1] + .1, p[2] + .05, { skip: '-y' }); for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4], [2, 4], [3, 4]]) K.stringLights(g, P[a], P[b], { sag: .4, step: .5, lod, emit: 26 });
  if (lod) return; for (let i = 0; i < W / .9; i++) K.pot(g, c, .6 + i * .9, y, -.75, 1.1 + r(), r); for (let i = 0; i < 6; i++) { K.leaves(c, 1 + r() * (W - 2), y + 1, z1 + .6 - r(), .8, 46, r); } for (let i = 0; i < 3; i++) { const x = 2 + i * (W - 4) / 2, z = -3 - (i % 2) * 3.4; g.set(S.WOOD_PLANK, '#a07a50').cyl([x, y + .72, z], [x, y + .77, z], .55, .55, 12); g.set(S.PAINTED_METAL, '#333').cyl([x, y, z], [x, y + .72, z], .04, .04, 5); for (let q = 0; q < 3; q++) { const a = q * 2.1 + i; g.set(S.WOOD_PLANK, '#6a4a30').box(x + Math.cos(a) * .95 - .2, y + .42, z + Math.sin(a) * .95 - .2, x + Math.cos(a) * .95 + .2, y + .46, z + Math.sin(a) * .95 + .2); } if (i !== 1) { g.set(S.PAINTED_METAL, '#eee').cyl([x, y + .7, z], [x, y + 2.5, z], .025, .025, 5); g.set(S.FABRIC, i ? '#e8761a' : '#f1e8d6').cyl([x, y + 2.2, z], [x, y + 2.7, z], 1.5, .05, 10, { caps: false }); } } }
function hotelSign(T, { W, D, y }) { const { g, lod } = T; g.push().translate(W / 2, 0, -3).rotateY(-Math.PI / 2 + .35); K.billboard(g, 0, y, 0, 8, 3.6, 'gen-hotel', { emit: 5.5, legs: 3.4, lod: true, frame: '#2a2321' }); g.pop(); }
function stackRoof(T, { W, D, y }) { const { g, lod } = T; g.push().translate(W, 0, 0).rotateY(Math.PI / 2); K.billboard(g, 9.2, y, -1.5, 9.4, 4.2, 'gen-bill', { legs: 2.6, lod, emit: .35 }); g.pop(); K.waterTower(g, 4.5, y, -18, 1.1, 1, lod); K.waterTower(g, 11, y, -21.5, 1.25, 2, lod); K.bulkhead(g, 8, y, -13.5, { w: 4, d: 5, h: 3.6, lod, tint: '#8a6654' }); }

// foot of the corner house on the cross street: stone base course, cellar shops, doors, awnings
function cornerFoot(T, { U, D }) { const { g, lod } = T, r = makeR(9), P = T.p || g; g.set(S.LIMESTONE, '#d8cbb0').box(-D, 4.45, 0, 0, 4.78, .16, { skip: '-z' }); g.box(-D, 0, 0, 0, .7, .12, { skip: '-z' }); g.box(-D, 8.2, 0, 0, 8.5, .12, { skip: '-z' });
  for (const [d0, d1, o] of [[1.6, 9.2, sh('cafe', aw.org, '#3a2418', { lamps: 1, emit: .9 })], [10.2, 17.8, sh('grocer', aw.green, '#1c4a30', { lamps: 1, emit: .9 })], [18.8, 25.8, sh('barber', aw.red, '#23262e', { emit: .9 })]]) K.shopfront(g, { x0: -d1, x1: -d0, y0: .1, h: 4.1, lod, seed: d0, ...o }); }

// near-side neighbour heights (what already hides the camera-facing wall)
for (const L of [LEFT, RIGHT]) for (let i = 0; i < L.length; i++) { const p = L[i - 1], b = L[i]; b.near = p && Math.abs(p.s + p.W - b.s) < .3 && Math.abs(p.x - b.x) < .8 ? buildingHeight(p) + (p.terrace ? .9 : .9) : 0; if (p && p.D < b.D - 3) b.near = Math.min(b.near, buildingHeight(p)); }

const CUTS = [0, 58, 97, 148, 196, 250, 304, 360];

// builders are recycled between chunks: their buffers are already grown, which halves the build time (geometry() copies the data out)
const pool = {}, fresh = (key, tris) => { const g = pool[key] ||= new GeoBuilder(); g.P.n = 0; g.P.need(tris * 7); g.P.n = g.N.n = g.U.n = g.C.n = g.M.n = g.I.n = 0; return g.set(0).seed(0).identity(); };

export default function build(ctx) {
  const { world, mats, quality } = ctx, cloth = K.clothMaterial(ctx), block = genesisMaterial(ctx), dens = quality.density, stats = [];
  // The right-hand facades face away from the sun: only their silhouette can throw a shadow, so their detail never casts.
  // Per chunk: near = full detail (left / right separately, better culling); proxyR (right row, lots, sealed boxes behind every facade) and proxyL
  // (left row) = the cheap version: drawn far away AND the shadow casters. proxyL hands over to the detailed left row right in front of the camera.
  for (let q = 0; q < CUTS.length - 1; q++) {
    const s0 = CUTS[q], s1 = CUTS[q + 1], L = s1 - s0, near = new THREE.Group(), far = new THREE.Group(), live = new THREE.Group(); let end = s1; const detail = [];
    const c = fresh('c', 9e3), G = { L: fresh('L', 5e4), R: fresh('R', 5e4) }, F = { p: fresh('Fp', 2e4), q: fresh('Fq', 1.5e4), c: fresh('Fc', 2e3) };
    for (const b of [...LEFT, ...RIGHT]) if (b.s >= s0 && b.s < s1) { const B = { ...b, k: b.s - s0 }; building({ g: G[b.side], c, density: dens }, B); const f = b.side === 'L' ? F.q : F.p; building({ g: f, c: F.c, b: F.p, lod: true, density: dens }, B); end = Math.max(end, b.s + b.W); }
    const r = fresh('r', 6e3); lots(ctx, { g: G.R, gl: G.L, c, r, density: dens }, q, s0, L); lots(ctx, { g: F.p, gl: F.p, c: F.c, b: F.p, lod: true, density: dens }, q, s0, L);
    for (const g of [G.L, G.R]) if (g.tris) { const o = g.mesh(block, { cast: false }); near.add(o); if (g === G.L) detail.push(o); } if (c.tris) { const o = c.mesh(cloth); near.add(o); detail.push(o); }
    if (F.c.tris) far.add(F.c.mesh(cloth, { cast: false })); if (r.tris) live.add(r.mesh(ctx.kit.roadMat || mats.surface, { cast: false }));
    const proxyR = F.p.mesh(block), proxyL = F.q.mesh(block); live.add(proxyR, proxyL); proxyR.layers.set(3); proxyL.layers.set(3); // 3 = parked (probes and cameras skip it)
    stats.push([q, G.L.tris + G.R.tris + c.tris, F.p.tris + F.q.tris + F.c.tris]); life(ctx, live, q, s0, L);
    const near0 = LOD_DIST, cam = ctx.camera, len = end - s0, chunk = world.add({ s0, s1: end, object: near, lod: far, lodDist: near0, name: 'genesis' });
    world.add({ s0, s1: end, object: live, name: 'genesis-live', update(dt, t, me) { const d = cam.position.z - me.z, fine = d < CAST_DIST && d > -len - 6; // distance to the chunk start
      for (const o of detail) fine ? o.layers.enable(1) : o.layers.disable(1); const v = chunk.near ? 0 : 1, far = d < 210 ? 2 : 0; proxyR.layers.mask = v | far; proxyL.layers.mask = v | (fine ? 0 : far); } });
  }
  for (const k in pool) delete pool[k]; return { stats };
}
const LOD_DIST = 105, CAST_DIST = 42;

// static ground, lots, back blocks per chunk. T.r (near pass only) collects roads and pavements for the road material
function lots(ctx, T, q, s0, L) {
  const { g, gl, c, r, lod } = T, kit = ctx.kit, z1 = -L, Y = Lot.Y; const road = (x0, x1, a, b, o) => r && kit.road(r, { x0, x1, z0: -a, z1: -b, y: Y, lanes: 1, wet: .3, seed: q + 1, ...o }), walk = (x0, x1, a, b, o) => r && kit.sidewalk(r, { x0, x1, z0: -a, z1: -b, y: Y, seed: q + 3, ...o });
  if (r) { r.set(S.ASPHALT, '#cfcac4'); for (const [x0, x1] of [[-13.5, 0], [0, 13.5]]) r.quad([x0, Y - .02, 0], [x1, Y - .02, 0], [x1, Y - .02, z1], [x0, Y - .02, z1], { uv: [x0, s0, x1, s0 + L] }); }
  if (q === 0) { // cross street + court
    Lot.crossStreet(ctx, T, -110, -13.5, 29, 58, 1); walk(-15, -13.5, 0, 29); Lot.crossStreet(ctx, T, 13.5, 130, 1, 19, 2); Lot.courtAndPark(ctx, T);
    Lot.lowRow(ctx, T, { side: 'R', x: 47, k: 19, widths: [8, 9.5, 7.5, 9, 8.4], seed: 3, shops: [sh('noodle', aw.org, '#a81f18'), sh('books', aw.dk, '#1c3a34'), sh('pizza', aw.red, '#6a1a16'), sh('florist', aw.green, '#2f5a3c'), sh('laundry', aw.blue, '#174a78')].map(o => ({ ...o, emit: .8 })) });
    Lot.ground(g, 47, 60.8, 112, 84, Y, S.ASPHALT, '#a8a39b', 7, 3);
    // left: houses continue behind the corner building
    building(T, { side: 'F', x: -61.5, k: 59.4, W: 13, D: 14, st: 'tan', n: 4, seed: 90, base: 'shop', shops: [sh('florist', aw.green, '#355a48'), sh('barber', null, '#23262e')], near: 99, noPipe: true }); building(T, { side: 'F', x: -75, k: 59.4, W: 13.4, D: 14, st: 'roman', n: 5, seed: 91, base: 'shop', shops: [sh('noodle', aw.org, '#a81f18'), sh('books', aw.dk, '#1c3a34')], near: 99, tower: true });
    if (!lod) { const P = kit.parts, N = -54.9; for (const x of [-21, -40, -60]) P.lamp(g, x, Y + .15, N, -1); for (const x of [-30, -50]) P.lamp(g, x, Y + .15, -32.2, 1); P.hydrant(g, -24, Y + .15, N + .1); P.bin(g, -29, Y + .15, N); P.mailbox(g, -33, Y + .15, N - .1); P.bikes(g, -38, Y + .15, N - .3, 5); P.kiosk(g, -44, Y + .15, N - 1.3, 0); P.umbrella(g, -18.5, Y + .15, N - .9); P.umbrella(g, -22, Y + .15, N - 1.1); }
    Lot.ground(gl, -112, 57.8, -47, 88, Y + .1, S.SIDEWALK, '#a9a196', 8, 6);
  } else walk(-15.6, -13.5, 0, L);
  if (q === 1) Lot.lowRow(ctx, T, { side: 'F', x: 45, k: 80 - s0, widths: [9, 8.4, 10, 9], seed: 8, D: 14, floors: [2, 2], shops: [sh('saloon', aw.solid, '#3a1a16'), sh('laundry', aw.blue, '#174a78'), sh('keys', aw.tan, '#2b2622'), sh('noodle', aw.org, '#a81f18')].map(o => ({ ...o, emit: .8 })) });
  if (q === 1) walk(13.5, 17.2, 80 - s0, L); if (q === 2) walk(13.5, 17.2, 0, L);
  if (q === 3) { Lot.garden(ctx, T, 0, 14); Lot.ground(gl, -80, -6, -43, 24, Y - .02, S.SIDEWALK, '#8f887c', 8, 7); walk(13.5, 17.2, 0, 8); walk(13.5, 20.4, 8, L); Lot.station(ctx, T, 8.6, L); backBlock(gl, -58, -46, 0, 18, 23, { seed: 5, surf: S.BRICK_TAN, tint: '#e8d0b0', tower: 1 }); }
  if (q === 4) { walk(13.5, 20.4, 0, L); Lot.station(ctx, T, 0, 48); }
  if (q === 5) { Lot.crossStreet(ctx, T, 13.5, 110, 0, 16, 5); walk(18.2, 22, 16, L, { kerb: 'x0' }); road(13.5, 18.2, 16, L); backBlock(g, 60, 78, 18, 44, 30, { seed: 8, surf: S.BRICK_BROWN }); backBlock(g, 50, 58, 17, 40, 22, { seed: 18, surf: S.BRICK_TAN }); }
  if (q === 6) { walk(18.2, 22, 0, L, { kerb: 'x0' }); road(13.5, 18.2, 0, L); }
  // festoons along the shaded shop fronts on the right
  if (q === 1 || q === 2 || q === 3) for (const b of RIGHT) if (b.s >= s0 && b.s < s0 + L && b.base === 'el' && b.x < 18) K.stringLights(g, [b.x - .42, 2.35, -(b.s - s0) - .25], [b.x - .42, 2.35, -(b.s - s0 + b.W) + .25], { sag: .55, step: .62, lod, emit: 22 });
  if (q >= 5) for (const b of RIGHT) if (b.s >= s0 && b.s < s0 + L && b.s > 270) K.stringLights(g, [b.x - .42, 2.0, -(b.s - s0) - .25], [b.x - .42, 2.0, -(b.s - s0 + b.W) + .25], { sag: .5, step: .62, lod, emit: 22 });
  if (q >= 5 && !lod) kit.furniture(g, { x: 18.2, y: Y + .15, z0: q === 5 ? -17 : -1, z1: -L, side: 1, seed: q });
  // mid-distance blocks behind the right-hand lots
  if (q === 0) for (const [x0, x1, k0, k1, H, sf, tn, sd] of [[62, 78, 24, 48, 27, S.BRICK_BROWN, '#e8d0c0', 1], [80, 98, 30, 52, 44, S.CONCRETE_PANEL, '#e6dcc8', 2]]) backBlock(g, x0, x1, k0, k1, H, { surf: sf, tint: tn, seed: sd, tower: 1 });
  if (q === 1) for (const [x0, x1, k0, k1, H, sf, tn, sd] of [[60, 74, 0, 18, 22, S.BRICK_TAN, '#f0d8b4', 3], [78, 96, 10, 34, 38, S.BRICK_RED, '#e0c0b0', 4], [48, 64, 40, 58, 27, S.BRICK_BROWN, '#e2c8b4', 7]]) backBlock(g, x0, x1, k0, k1, H, { surf: sf, tint: tn, seed: sd, tower: 1.1 });
}
// moving / instanced life from the street kit (it lives in global pools and has its own lods; nothing to update here)
function life(ctx, group, q, s0, L) {
  const kit = ctx.kit, Y = Lot.Y, W = Y + .15, ppl = (x0, x1, a, b, count, walk, seed, y = W) => kit.people(group, { x0, x1, y, z0: -a, z1: -b, count, walk, seed }), trees = (seed, ...list) => kit.trees(group, { list: list.map(([x, k, s = 1, y = W]) => [x, y, -k, s]), seed });
  if (q === 0) { const sig = kit.signal(group, -43); trees(5, [-20.5, 55, .95], [-27.5, 55.1, 1.1], [-35.4, 55, .95], [-47, 55.1, 1.1], [-24, 31.4, 1.1], [-38, 31.4, 1], [18.8, 24, 1.05], [18.6, 33, .95], [19, 43, 1.1], [18.7, 52, 1], [25, 55, 1.2], [28.5, 66, 1.1], [38, 56, 1.25], [41.5, 66, 1.1], [37, 73, 1], [18.8, 64, 1.05], [24.6, 74, 1.05], [45.4, 34, 1], [45.3, 47, 1.1]);
    ppl(-46, -15.4, 54.8, 57.6, 26, .7, 2); ppl(-46, -16, 29.6, 32, 12, .8, 7); ppl(28, 40, 26, 46, 9, .9, 3, Y + .08); ppl(24, 44, 54, 76, 16, .5, 4); ppl(14, 20.4, 20, 78, 18, .8, 5); ppl(44, 46.6, 22, 60, 14, .8, 6); kit.parked(group, { x: 22.4, y: Y + .02, z0: -21, z1: -52, dir: 1, seed: 7 });
    kit.traffic(group, { axis: 'x', x0: -110, x1: -13.5, z: -40, y: Y, dir: 1, speed: 6, gap: 13, seed: 3, stops: [{ x: -17.5, signal: sig }] }); kit.traffic(group, { axis: 'x', x0: -110, x1: -13.5, z: -48.4, y: Y, dir: -1, speed: 7, gap: 11, seed: 4 }); kit.traffic(group, { axis: 'x', x0: 13.5, x1: 120, z: -12.8, y: Y, dir: -1, speed: 7, gap: 14, seed: 5 }); }
  if (q === 3) { trees(8, [-20, 4, 1.1], [-27, 10, 1.2], [-35, 5, 1], [-18.6, 11, .95]); ppl(14.3, 17.4, 9, L, 56, .25, 11, 1.05); }
  if (q === 4) ppl(14.3, 17.4, 0, 47, 68, .25, 12, 1.05);
  if (q === 5) { ppl(18.8, 21.6, 17, L, 26, .8, 13); kit.traffic(group, { x: 16, y: Y, z0: -17, z1: -L, dir: 1, speed: 6, gap: 12, seed: 4, mix: 'side' }); kit.traffic(group, { axis: 'x', x0: 13.5, x1: 108, z: -8, y: Y, dir: -1, speed: 6, gap: 11, seed: 9 }); trees(9, [25, 14.6, 1], [33, 14.6, 1.1], [41, 14.6, 1], [19.2, 47, .75]); }
  if (q === 6) { ppl(18.8, 21.6, 0, L, 34, .8, 14); kit.traffic(group, { x: 16, y: Y, z0: 0, z1: -L, dir: 1, speed: 6, gap: 12, seed: 6, mix: 'side' }); trees(10, [19.2, 36, .75], [19.2, 50, .8]); }
}
