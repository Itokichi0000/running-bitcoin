// ---------------------------------------------------------------------------
// WA signs: shop curtains (noren), boards, crests, lantern writing, goods. All names start with 'wa-'. About 3.6 megapixels of the shared atlas.
//   wa-noren-*   512 x 224   curtain over a door (1.8 x .8 m), transparent outside the cloth. parts.noren() cuts it into strips
//   wa-long-*    256 x 384   sun curtain down to the ground
//   wa-board-*   512 x 150   board on the eaves; read from left to right (as shops write today)
//   wa-up-*      112 x 368   upright board or lantern banner, vertical writing
//   wa-crest-*   128 x 128   end tile of a roof, grey relief, round and cut out
//   wa-ink-*     112 x 224   black writing on lanterns, everything else cut out;  wa-mark-*: 128 x 128 the same with a crest
//   wa-goods-*   256 x 112   rows of goods on a stall
//   wa-valance-* 512 x 72    short curtain round a stall;  wa-notes: paper slips on a wall
// WORDS   what the kit writes stands in every town of the ring, so it is everyday life (貸舟あり, 火の用心, 猫に注意) and says each thing once. The jokes about blocks and keys belong to ONE zone each: 'null' as list = only used by name.
//   The coin sign stays away from cloth, tiles and barrels (crest 'coin' is an old coin with a square hole, 'btc' the sign itself).
// Everything written here is invented (docs/WORLD.md). Real characters only, vertical text from top to bottom, right column first.
// ---------------------------------------------------------------------------
import { registerSign, bitcoinB } from './signs.js';
import { makeRng } from '../util.js';
const TAU = Math.PI * 2;
export const NOREN = [], LONG = [], BOARD = [], UPRIGHT = [], INK = [], GOODS = [], VALANCE = [];
const reg = (list, name, w, h, draw) => { list?.push(name); registerSign(name, w, h, (c, W, H) => { c.save(); c.lineJoin = c.lineCap = 'round'; draw(c, W, H, makeRng(name.length * 77 + name.charCodeAt(name.length - 1) * 13)); c.restore(); }); };

// --- brushes -------------------------------------------------------------------------------------------------------
// one glyph centred on x, y. dry: streaks of a brush that runs out of ink
const glyph = (c, ch, x, y, s, font, col) => { c.font = `${s}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; if (ch === '₿') bitcoinB(c, x, y, s * .62, 0); else c.fillText(ch, x, y + s * .02); };
const TURN = new Set([...'ー〜―（）「」']), SMALL = new Set([...'ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ']);
// small kana stand to the right and high in a cell that is a fifth shorter, as in every printed column
export function vertical(c, text, x, y, h, s, font, col) { const L = [...text], q = L.map(ch => SMALL.has(ch) ? .80 : ch === '、' || ch === '。' ? .62 : 1), n = q.reduce((a, b) => a + b, 0); s = Math.min(s, h / n); const step = Math.min(h / n, s * 1.12); let Y = y + (h - step * n) / 2; L.forEach((ch, i) => { const m = Y + step * q[i] / 2; Y += step * q[i]; if (TURN.has(ch)) { c.save(); c.translate(x, m); c.rotate(Math.PI / 2); glyph(c, ch, 0, 0, s, font, col); c.restore(); } else if (ch === '、' || ch === '。') glyph(c, ch, x + s * .55, m - s * .38, s, font, col); else if (SMALL.has(ch)) glyph(c, ch, x + s * .12, m - s * .10, s, font, col); else glyph(c, ch, x, m, s, font, col); }); }
export function horizontal(c, text, x, y, w, s, font, col) { const L = [...text], step = Math.min(w / L.length, s * 1.16), x0 = x - step * (L.length - 1) / 2; L.forEach((ch, i) => glyph(c, ch, x0 + i * step, y, Math.min(s, step * .98), font, col)); }
// 稲妻文, the lightning of the old weavers: an angular spiral, here laid from the squares of the block chain, each tied to the next. No disc, no zigzag. r = half height of the diamond
export function inazuma(c, x, y, r, col) { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = col; const u = r / 3.2, k = u * .36, l = u * .13;      // arms two steps apart: air stays between them
  const Q = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [-1, 2], [-2, 2], [-2, 1], [-2, 0], [-2, -1], [-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2]].map(([a, b]) => [a * u, b * u]); Q.forEach(([a, b], i) => { c.fillRect(a - k, b - k, k * 2, k * 2); if (i) { const [e, f] = Q[i - 1]; c.fillRect(Math.min(a, e) - l, Math.min(b, f) - l, Math.abs(a - e) + 2 * l, Math.abs(b - f) + 2 * l); } }); c.restore(); }
// crests, invented: coin with a square hole | btc | key | gear | wave | chain | bolt (稲妻文). r = radius, drawn with the current fill
export function crest(c, kind, x, y, r, col, bg) {
  c.save(); c.translate(x, y); c.fillStyle = c.strokeStyle = col; const ringOf = (R, w) => { c.lineWidth = w; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke(); };
  if (kind === 'coin') { ringOf(r * .86, r * .17); c.lineWidth = r * .11; c.strokeRect(-r * .25, -r * .25, r * .5, r * .5); for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); c.fillRect(-r * .075, -r * .64, r * .15, r * .22); c.restore(); } }
  else if (kind === 'btc') { ringOf(r * .88, r * .16); bitcoinB(c, 0, 0, r * .92, 0); }
  else if (kind === 'key') { ringOf(r * .92, r * .09); c.lineWidth = r * .15; for (const [a, b] of [[0, -.46], [-.2, -.2], [.2, -.2]]) { c.beginPath(); c.arc(a * r, b * r, r * .17, 0, TAU); c.stroke(); } c.fillRect(-r * .075, -r * .1, r * .15, r * .8); c.fillRect(0, r * .32, r * .3, r * .13); c.fillRect(0, r * .54, r * .24, r * .13); }
  else if (kind === 'gear') { for (let i = 0; i < 12; i++) { c.save(); c.rotate(i / 12 * TAU); c.fillRect(-r * .11, -r * .95, r * .22, r * .3); c.restore(); } ringOf(r * .62, r * .2); ringOf(r * .2, r * .12); for (let i = 0; i < 4; i++) { c.save(); c.rotate(i / 4 * TAU); c.fillRect(-r * .05, -r * .55, r * .1, r * .32); c.restore(); } }
  else if (kind === 'wave') { ringOf(r * .92, r * .09); c.save(); c.beginPath(); c.arc(0, 0, r * .86, 0, TAU); c.clip(); c.lineWidth = r * .085; for (let j = 0; j < 4; j++) for (let i = -2; i <= 2; i++) for (const q of [.44, .27, .1]) { const X = (i + (j % 2) * .5) * r * .9, Y = (j - .72) * r * .42 + r * .3; c.save(); c.beginPath(); c.rect(X - r * .45, Y - r * .5, r * .9, r * .5); c.clip(); c.beginPath(); c.arc(X, Y, q * r, Math.PI, TAU); c.stroke(); c.restore(); } c.restore(); }
  else if (kind === 'chain') { ringOf(r * .92, r * .09); c.lineWidth = r * .13; for (let i = 0; i < 3; i++) { c.save(); c.rotate(-Math.PI / 4); c.translate((i - 1) * r * .46, 0); c.beginPath(); c.ellipse(0, 0, r * .3, r * .19, i === 1 ? Math.PI / 2 : 0, 0, TAU); c.stroke(); c.restore(); } }
  else inazuma(c, 0, 0, r, col);
  void bg; c.restore();
}
const CREST_KINDS = ['coin', 'key', 'gear', 'wave', 'chain', 'bolt'];
// cloth: woven threads, folds, faded towards the lower edge
function cloth(c, w, h, base, r, { fade = .2, folds = 7 } = {}) {
  c.fillStyle = base; c.fillRect(0, 0, w, h); c.globalAlpha = .06; for (let y = 0; y < h; y += 2) { c.fillStyle = r() < .5 ? '#fff' : '#000'; c.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 2) { c.fillStyle = r() < .5 ? '#fff' : '#000'; c.fillRect(x, 0, 1, h); } c.globalAlpha = 1;
}
function worn(c, w, h, r, { fade = .22, folds = 7, dirt = .2 } = {}) {
  c.save(); c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < folds; i++) { const x = (i + .3 + r() * .5) / folds * w, q = w / folds * .5, g = c.createLinearGradient(x - q, 0, x + q, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.42, `rgba(0,0,0,${.10 + .1 * r()})`); g.addColorStop(.58, `rgba(255,255,255,${.05 + .07 * r()})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - q, 0, q * 2, h); }
  let g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,.16)'); g.addColorStop(.2, 'rgba(0,0,0,0)'); g.addColorStop(.55, 'rgba(225,205,170,0)'); g.addColorStop(1, `rgba(225,205,170,${fade})`); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { c.fillStyle = r() < .6 ? `rgba(60,40,25,${dirt * .3 * r()})` : `rgba(255,240,215,${dirt * .3 * r()})`; c.beginPath(); c.ellipse(r() * w, h * (.4 + .6 * r()), w * .08 * r(), h * .12 * r(), r() * 3, 0, TAU); c.fill(); } c.restore();
}
// planks of a sign board, grain, frame; returns nothing, draws over the whole field
function board(c, w, h, r, { base = '#5b3d28', frame = 0, lacquer = false, vert = false } = {}) {
  c.fillStyle = base; c.fillRect(0, 0, w, h); const L = vert ? h : w, T = vert ? w : h; c.save(); if (vert) { c.translate(w, 0); c.rotate(Math.PI / 2); }
  if (!lacquer) for (let i = 0; i < 90; i++) { const y = r() * T, a = .05 + .12 * r(); c.strokeStyle = r() < .6 ? `rgba(20,10,5,${a})` : `rgba(255,220,170,${a * .7})`; c.lineWidth = .6 + 1.6 * r(); c.beginPath(); let x = r() * L * .6 - 20; c.moveTo(x, y); const wob = (r() - .5) * T * .1; c.bezierCurveTo(x + L * .2, y + wob, x + L * .4, y - wob, x + L * (.5 + r()), y + wob * .4); c.stroke(); }
  c.restore(); if (lacquer) { const g = c.createLinearGradient(0, 0, w * .3, h); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.3)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  if (frame) { c.strokeStyle = 'rgba(15,8,4,.85)'; c.lineWidth = frame * 2; c.strokeRect(0, 0, w, h); c.strokeStyle = 'rgba(255,215,160,.25)'; c.lineWidth = 1.5; c.strokeRect(frame, frame, w - frame * 2, h - frame * 2); }
}
function weathered(c, w, h, r, k = 1) { c.save(); c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 40 * k; i++) { c.fillStyle = `rgba(${r() < .5 ? '210,190,165' : '30,20,14'},${.05 + .10 * r()})`; const x = r() * w; c.fillRect(x, r() * h * .4, .8 + 2 * r(), h * (.2 + .7 * r())); } for (let i = 0; i < 160 * k; i++) { c.fillStyle = `rgba(150,125,100,${.2 + .4 * r()})`; c.fillRect(r() * w, r() * h, 1 + 5 * r() * r(), 1 + 1.5 * r()); } const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,.25)'); g.addColorStop(.25, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,240,220,.07)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore(); }

// --- shop curtains: [name, cloth, ink, text or crest, extra] ------------------------------------------------------------------
const NR = [['soba', '#22335a', '#efe6d2', '手打そば'], ['yu', '#8d2b20', '#f3e6cc', 'ゆ'], ['coin', '#5a2f1c', '#ecd9b2', '小間物', 'gear'], ['key', '#1d2a33', '#e8dfcb', '鍵屋', 'key'], ['dye', '#2d6a78', '#f4ecd8', '古着', 'wave'], ['tea', '#54602c', '#efe8cc', 'お茶', 'chain'], ['paper', '#e7dcc4', '#2a2420', '紙と筆', 'bolt'], ['ryo', '#b0762a', '#2b1a10', '両替', 'coin'], ['sake', '#2a2f52', '#f0e4c8', '酒']];
for (const [id, base, ink, text, mk] of NR) reg(NOREN, 'wa-noren-' + id, 512, 224, (c, w, h, r) => {
  cloth(c, w, h, base, r); if (id === 'dye') { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(10,30,50,.65)'); g.addColorStop(1, 'rgba(240,240,220,.18)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  c.fillStyle = ink; c.globalAlpha = .95; if (id === 'soba' || id === 'sake') { c.fillRect(0, h - 26, w, 7); c.fillRect(0, h - 14, w, 3); }
  if (id === 'yu') glyph(c, 'ゆ', w / 2, h * .53, 196, 'Fude', ink); else if (id === 'sake') { glyph(c, '酒', w / 2, h * .46, 150, 'Fude', ink); for (const s of [-1, 1]) crest(c, 'wave', w / 2 + s * 170, h * .46, 44, ink); }
  else if (mk) { crest(c, mk, w * .17, h * .5, 58, ink); horizontal(c, text, w * .64, h * .5, w * .62, 112, 'Fude', ink); } else horizontal(c, text, w / 2, h * .46, w * .92, 124, 'Fude', ink);
  c.globalAlpha = 1; worn(c, w, h, r, { fade: id === 'paper' ? .1 : .24 });
});
for (const [id, base, ink, text, mk] of [['toki', '#243a5e', '#efe6d2', 'お休み処', 'wave'], ['shichi', '#7c2a1e', '#f0e2c6', '味噌醤油', 'chain']]) reg(LONG, 'wa-long-' + id, 256, 384, (c, w, h, r) => { cloth(c, w, h, base, r); crest(c, mk, w / 2, 74, 50, ink); vertical(c, text, w / 2, 134, 236, 62, 'Fude', ink); worn(c, w, h, r, { folds: 4 }); });

// --- boards on the eaves -------------------------------------------------------------------------------------------------------
// everyday trades for all towns, then the houses that stand once
const BD = [['kashi', '御菓子', 'pale', '#1c120c'], ['kami', '髪結', 'wood', '#f0e2c0'], ['kasa', '傘と提灯', 'black', '#e9bb55'], ['tofu', '豆腐', 'white', '#1f2d3a'], ['kusuri', '薬種', 'red', '#f3cf74'], ['furu', '古道具', 'wood', '#f0e2c0'], ['fude', '筆と墨', 'pale', '#24180f'], ['kagi', '鍵屋又三郎', 'black', '#e9bb55'], ['tonya', '帳簿問屋', 'wood', '#f0e2c0'], ['kome', '米と豆', 'blue', '#f0e6cf']];
const ONCE = [['nakamoto', '中本屋', 'pale', '#1c120c'], ['tokei', '十分堂時計店', 'pale', '#24180f'], ['some', '種言葉染物店', 'blue', '#f0e6cf'], ['sosei', '創世堂', 'black', '#e9bb55']];
for (const [id, text, mat, ink] of [...BD, ...ONCE]) reg(ONCE.some(o => o[0] === id) ? null : BOARD, 'wa-board-' + id, 512, 150, (c, w, h, r) => {
  const base = { wood: '#6a4830', black: '#17110e', pale: '#c3a57c', blue: '#24425e', red: '#8e2416', white: '#d9d2c2' }[mat], lac = mat === 'black' || mat === 'red'; board(c, w, h, r, { base, frame: 9, lacquer: lac });
  if (lac) { c.save(); c.translate(3, 4); horizontal(c, text, w / 2, h / 2, w * .82, 104, 'Fude', 'rgba(0,0,0,.75)'); c.restore(); } horizontal(c, text, w / 2, h / 2, w * .82, 104, 'Fude', ink); if (lac) { c.save(); c.globalCompositeOperation = 'source-atop'; c.restore(); }
  weathered(c, w, h, r, lac ? .35 : 1);
});
// --- upright boards --------------------------------------------------------------------------------------------------------------
const UP = [['open', '商い中', 'red'], ['hi', '火の用心', 'pale'], ['neko', '猫に注意', 'white'], ['fune', '貸舟あり', 'blue'], ['heya', '御宿|空室あり', 'dark'], ['ashi', '足もと注意', 'pale'], ['key', '鍵なくして|銭なし', 'dark'], ['change', '両替 ₿', 'black']];
// the rules on the notice board of the notary, nowhere else
const RULES = [['trust', '信じるな、|確かめよ', 'pale'], ['fee', '手数料は|お気持ち次第', 'red'], ['diff', '難易度|調整中', 'white'], ['six', '六度確認', 'dark'], ['block', '本日の塊 九八一〇〇〇', 'pale']];
for (const [id, text, mat] of [...UP, ...RULES]) reg(RULES.some(o => o[0] === id) ? null : UPRIGHT, 'wa-up-' + id, 112, 368, (c, W, H, r) => { c.scale(W / 136, H / 448); const w = 136, h = 448, base = { pale: '#c9ad84', red: '#a8301c', dark: '#4a3122', blue: '#223d5c', black: '#15100d', white: '#ddd5c4' }[mat], ink = { pale: '#1f150e', red: '#f6e4c0', dark: '#efdfbd', blue: '#f1e7d0', black: '#e9bb55', white: '#a32a18' }[mat]; board(c, w, h, r, { base, frame: 7, vert: true, lacquer: mat === 'black' });
  const [a, b] = text.split(' '), two = text.split('|'); if (two.length > 1) { vertical(c, two[0], w * .70, 24, h - 70, 60, 'Fude', ink); vertical(c, two[1], w * .29, 58, h - 82, 60, 'Fude', ink); weathered(c, w, h, r, .8); return; }
  if (b && b !== '₿') { vertical(c, a, w * .62, 26, h - 52, 54, 'Fude', ink); vertical(c, 'ブロック', w * .865, 208, 84, 20, 'Fude', ink); vertical(c, b, w * .23, 60, h - 86, 50, 'Fude', '#a32a18'); } else vertical(c, text.replace(' ', ''), w / 2, 22, h - 44, 84, 'Fude', ink); weathered(c, w, h, r, .8); });

// --- end tiles: grey relief, lit from above ----------------------------------------------------------------------------------------
for (const kind of ['coin', 'key', 'gear', 'wave']) reg(null, 'wa-crest-' + kind, 128, 128, (c, w, h) => {
  const R = 62; c.translate(64, 64); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip(); c.fillStyle = '#8b9095'; c.fillRect(-64, -64, 128, 128); const lip = c.createLinearGradient(0, -R, 0, R); lip.addColorStop(0, '#eef1f3'); lip.addColorStop(.5, '#9ca1a6'); lip.addColorStop(1, '#4a4e53'); c.strokeStyle = lip; c.lineWidth = 13; c.beginPath(); c.arc(0, 0, R - 6, 0, TAU); c.stroke(); c.strokeStyle = 'rgba(25,27,30,.75)'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, R - 14, 0, TAU); c.stroke();
  crest(c, kind, 1.5, 3, 42, '#33363a'); crest(c, kind, -1, -1.6, 42, '#e3e7ea'); crest(c, kind, 0, 0, 42, '#aab0b5'); });
// --- writing for lanterns (cut out: only the ink stays) ------------------------------------------------------------------------------
for (const [id, text] of [['naka', '御宿'], ['ichi', '壱'], ['sake', '酒'], ['soba', 'そば'], ['yado', '宿'], ['sosei', 'お茶'], ['mame', 'めし']]) reg(INK, 'wa-ink-' + id, 112, 224, (c, w, h) => { const n = [...text].length; vertical(c, text, w / 2, 8, h - 16, n === 1 ? 104 : 98, 'Fude', '#17100c'); });
for (const kind of CREST_KINDS) reg(null, 'wa-mark-' + kind, 128, 128, (c) => crest(c, kind, 64, 64, 58, '#fff'));
// --- slips of paper on a wall --------------------------------------------------------------------------------------------------------
reg(null, 'wa-notes', 256, 192, (c, w, h, r) => { const T = [['貸間あり', '#efe6d0'], ['検証済', '#e9dcc0'], ['手数料は御随意に', '#e6c9a0'], ['尋ね猫 三毛', '#efe6d0'], ['火の用心', '#dfe0cc']]; T.forEach(([t, col], i) => { c.save(); c.translate(28 + i * 50, 92 + (r() - .5) * 14); c.rotate((r() - .5) * .09); const H = 130 + 34 * r(); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-20, -H / 2 + 3, 42, H); c.fillStyle = col; c.fillRect(-21, -H / 2, 42, H); vertical(c, t.replace(' ', ''), 0, -H / 2 + 8, H - 16, 28, 'Fude', i === 2 ? '#9c2415' : '#1d1612'); c.restore(); }); });
// --- goods on stalls, seen from the front, lit by the lamp above ---------------------------------------------------------------------
const G = (id, base, draw) => reg(GOODS, 'wa-goods-' + id, 256, 112, (c, w, h, r) => { c.fillStyle = base; c.fillRect(0, 0, w, h); draw(c, w, h, r); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,230,180,.25)'); g.addColorStop(.4, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,8,0,.45)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
G('dango', '#3b2415', (c, w, h, r) => { for (let i = 0; i < 26; i++) { const x = 8 + i * 9.6, y = 34 + (i % 3) * 18; c.strokeStyle = '#c9a56a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 14); c.lineTo(x, y + 44); c.stroke(); for (let k = 0; k < 3; k++) { c.fillStyle = [['#f0b7b4', '#f4ecd8', '#9fb06a'], ['#c98a3c', '#c98a3c', '#b87a30'], ['#f4ecd8', '#f0e2c0', '#e8d6b0']][i % 3][k]; c.beginPath(); c.arc(x, y - 6 + k * 11, 5.6, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x - 3, y - 9 + k * 11, 2, 2); } void r; } });
G('fruit', '#2c1a10', (c, w, h, r) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 18; i++) { const q = Math.floor(i / 4.6), col = ['#d9701c', '#b8301e', '#c9a22c', '#7d9a34'][q]; const x = 8 + i * 14.4 + (j % 2) * 7, y = 26 + j * 24 + r() * 3; c.fillStyle = col; c.beginPath(); c.arc(x, y, 9.5, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,245,220,.55)'; c.beginPath(); c.arc(x - 3, y - 3.4, 2.4, 0, TAU); c.fill(); } });
G('toys', '#40281a', (c, w, h, r) => { for (let i = 0; i < 15; i++) { const x = 14 + i * 16.4, y = 30 + (i % 2) * 40, a = r() * 3; for (let k = 0; k < 4; k++) { c.fillStyle = ['#d8402a', '#f2e2be', '#2f6f9a', '#e8b23a'][(i + k) % 4]; c.save(); c.translate(x, y); c.rotate(a + k * TAU / 4); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(3, -15, 13, -13); c.lineTo(0, 0); c.fill(); c.restore(); } c.strokeStyle = '#d9b983'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 40); c.stroke(); } });
G('cloth', '#2a1a14', (c, w, h, r) => { for (let i = 0; i < 16; i++) { const x = i * 16, col = r.pick(['#24406b', '#a13322', '#c9a24a', '#5d7a4c', '#7a4a78', '#e6dcc4', '#2f6f7a']); c.fillStyle = col; c.fillRect(x + 1, 10, 14, 92); c.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 7; k++) { if (i % 3 === 0) c.fillRect(x + 1, 16 + k * 13, 14, 3); else if (i % 3 === 1) { c.beginPath(); c.arc(x + 8, 18 + k * 13, 2.6, 0, TAU); c.fill(); } else c.fillRect(x + 3 + k * 1.6, 12 + k * 12, 5, 5); } c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 13, 10, 2, 92); } });
// --- curtain round a stall -------------------------------------------------------------------------------------------------------------
for (const [id, base, ink, text] of [['dango', '#b5301d', '#f6e8c8', 'だんご'], ['soba', '#21355e', '#f3e8d0', '手打そば'], ['toy', '#e4d6b4', '#a8301c', '風車']]) reg(VALANCE, 'wa-valance-' + id, 512, 72, (c, w, h, r) => { cloth(c, w, h, base, r); for (let i = 0; i < (text.length > 3 ? 2 : 3); i++) { const n = text.length > 3 ? 2 : 3; horizontal(c, text, w * (i + .5) / n, h * .52, w / n * .86, 58, 'Fude', ink); } worn(c, w, h, r, { folds: 12, fade: .12 }); });
