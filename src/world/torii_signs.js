// ---------------------------------------------------------------------------
// Brush writing of the donors on the gates: block numbers and the shops of docs/WORLD.md, black ink on red paint, everything else cut out.
//   torii-p-0 .. 15   64 x 512   on the posts, from top to bottom        torii-b-0 .. 5   448 x 52   on the lower beam, from left to right        torii-g-0, 1   112 x 224   boards in the middle
// Together .75 of the 1.05 megapixels this zone may use. A real gate says who gave it and when; here: the block, the shop, 建之 (put this up).
// ---------------------------------------------------------------------------
import { registerSign, bitcoinB } from './signs.js';
import { vertical, horizontal } from './wa_signs.js';
import { makeRng } from '../util.js';
const INK = '#15100d';
export const POSTS = ['第九八一〇〇〇塊', '中本屋 建之', '創世堂 建之', '半減庵 建之', '鍵屋又三郎', '稲妻そば 店主', '正直質店', '帳簿問屋 一同', '水車組合 建之', '不変紙店', '十分堂時計店', '第八四〇〇〇〇塊', '第二一〇〇〇〇塊', '第〇塊 正月三日', '種言葉染物店', '二十一万石'];
export const BEAMS = ['信じるな、確かめよ', '第六三〇〇〇〇塊', '鍵なくして銭なし', '第四二〇〇〇〇塊', 'ちりも積もれば山となる', '十分ごとに一基'];
// weather takes a little of the ink away: scratches along the grain and dots, more at the foot
function worn(c, w, h, r, k, along) { c.save(); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 46 * k; i++) { c.fillStyle = `rgba(0,0,0,${.35 + .6 * r()})`; if (along) c.fillRect(r() * w, r() * h, .8 + 1.2 * r(), 8 + 40 * r()); else c.fillRect(r() * w, r() * h, 8 + 40 * r(), .8 + 1.2 * r()); } for (let i = 0; i < 120 * k; i++) { c.fillStyle = 'rgba(0,0,0,.8)'; c.beginPath(); c.arc(r() * w, h * Math.pow(r(), .6), .5 + 1.2 * r(), 0, 7); c.fill(); } c.restore(); }
POSTS.forEach((t, i) => registerSign('torii-p-' + i, 64, 512, (c, w, h) => { const r = makeRng(i + 3); vertical(c, t.replace(' ', '\u3000'), w / 2, 6, h - 12, 58, 'Fude', INK); worn(c, w, h, r, .6 + (i % 3) * .5, true); }));
BEAMS.forEach((t, i) => registerSign('torii-b-' + i, 448, 52, (c, w, h) => { const r = makeRng(i + 31); horizontal(c, t, w / 2, h / 2, w - 16, 46, 'Fude', INK); worn(c, w, h, r, .8, false); }));
// boards: gilt writing on black lacquer in a vermilion frame
const board = (c, w, h, f) => { c.fillStyle = '#16100e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a8842f'; c.lineWidth = 5; c.strokeRect(9, 9, w - 18, h - 18); f(); };
registerSign('torii-g-0', 112, 224, (c, w, h) => board(c, w, h, () => vertical(c, '千の鳥居', w / 2, 18, h - 36, 60, 'Fude', '#e0b04a')));
registerSign('torii-g-1', 112, 224, (c, w, h) => board(c, w, h, () => { c.fillStyle = '#e0b04a'; bitcoinB(c, w / 2, h * .26, 62, 0); vertical(c, '創世', w / 2, h * .44, h * .48, 58, 'Fude', '#e0b04a'); }));
