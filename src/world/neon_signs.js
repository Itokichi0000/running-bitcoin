// ---------------------------------------------------------------------------
// Writing of the city of tomorrow (names 'neon-*', .93 megapixels of the shared atlas). These pictures are DATA, not colours: neon_mat.js makes a tube sign, a light box or a counter of any colour out of one and the same writing.
//   red    the whole brush stroke        green  the glass tube that runs round its edge (and round the frame of the sign)        blue  the glow: writing and tube, blurred
// So 両替 ₿ can hang once as an orange tube sign and once as a white box without costing the atlas anything. Use only with the 'neon-led' material (kinds TUBE_SIGN, BOX_SIGN, COUNTER).
// Vertical text from top to bottom, right column first; 24時間 with upright 24 as on any real sign (tate-chu-yoko).
// ---------------------------------------------------------------------------
import { registerSign, bitcoinB } from './signs.js';
const TURN = new Set([...'ー〜（）「」']);
const font = (f, s) => `${s}px ${f}`;
// draws one line of cells. put(c, ch, x, y, s) paints with the present fill / stroke style
function cell(c, ch, x, y, s, f, mode) {
  if (ch === '₿') { bitcoinB(c, x, y, s * .66, 0); return; }                 // the coin mark burns as a whole
  c.font = font(f, [...ch].length > 1 ? s * .74 : s); c.textAlign = 'center'; c.textBaseline = 'middle'; const w = [...ch].length > 1 ? s * .98 : undefined;
  if (ch === '、' || ch === '。') { x += s * .56; y -= s * .56; } c.save(); c.translate(x, y + s * .02); if (TURN.has(ch)) c.rotate(Math.PI / 2); mode === 'stroke' ? c.strokeText(ch, 0, 0, w) : c.fillText(ch, 0, 0, w); c.restore();
}
// all three channels one after the other, added up
function channels(c, w, h, paint, { line = 5, blur = 16, frame = 0 } = {}) {
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter'; c.lineJoin = c.lineCap = 'round';
  const box = () => { if (frame) { const r = frame * 1.6; c.beginPath(); c.roundRect(frame, frame, w - 2 * frame, h - 2 * frame, r); c.stroke(); } };
  c.fillStyle = '#f00'; paint('fill'); c.strokeStyle = c.fillStyle = '#0f0'; c.lineWidth = line; paint('stroke'); box();
  c.strokeStyle = c.fillStyle = '#00f'; c.shadowColor = '#00f'; c.shadowBlur = blur; c.lineWidth = line * 1.5; paint('fill'); c.globalAlpha = .7; box(); c.globalAlpha = 1; c.shadowBlur = 0;
}
const V = (name, w, h, cols, f = 'Fude', o = {}) => registerSign('neon-' + name, w, h, (c, W, H) => channels(c, W, H, mode => {
  const n = cols.length, m = o.frame ? o.frame * 2.4 : 4; cols.forEach((L, j) => { const cw = (W - 2 * m) / n, x = W - m - cw * (j + .5), hh = H - 2 * m - (j ? (o.drop || 0) : 0), s = Math.min(cw * .99, hh / L.length / 1.02), st = Math.min(hh / L.length, s * 1.16), y0 = H - m - hh + (o.top ? 0 : (hh - st * L.length) / 2) + st / 2; L.forEach((ch, i) => cell(c, ch, x, y0 + i * st, s, f, mode)); });
}, { line: Math.max(3, w * .034), blur: w * .13, ...o }));
const H = (name, w, h, text, f = 'Fude', o = {}) => registerSign('neon-' + name, w, h, (c, W, HH) => channels(c, W, HH, mode => { const L = [...text], m = o.frame ? o.frame * 2.2 : 3, st = (W - 2 * m) / L.length, s = Math.min(st * 1.0, HH - 2 * m); L.forEach((ch, i) => cell(c, ch, m + st * (i + .5), HH / 2, s, f, mode)); }, { line: Math.max(3, h * .036), blur: h * .13, ...o }));

// --- upright signs: [cells of the first (right) column], [second column] --------------------------------------------------------------------
V('ryogae', 128, 384, [['両', '替', '₿']], 'Fude', { frame: 6 });
V('soba', 128, 448, [[...'夜鳴きそば']], 'Fude', { frame: 6 });
V('yu', 128, 352, [[...'採掘湯']], 'Fude');
V('kensho', 112, 336, [[...'検証所']], 'Dela', { frame: 5 });
V('hangen', 128, 352, [[...'半減庵']], 'Reggae');
V('24h', 112, 304, [['24', '時', '間']], 'Dela', { frame: 5 });
V('nando', 96, 480, [[...'難易度調整中']], 'Dela');
V('shinjiru', 176, 400, [[...'信じるな、'], [...'確かめよ']], 'Fude', { frame: 6, drop: 40 });
V('honjitsu', 160, 448, [[...'本日の塊'], [...'九八一〇〇〇']], 'Fude', { frame: 6 });
V('tesuryo', 160, 400, [[...'手数料は'], [...'お気持ち次第']], 'Fude', { frame: 6, drop: 24 });
V('toshikoshi', 96, 448, [[...'年越しそば']], 'Reggae');
V('tokei', 96, 448, [[...'十分堂時計店']], 'Mincho', { frame: 5 });
// What this street says for itself (no other zone uses these words): half of them everyday life on the last evening of the year, half of them house rules of people who keep an open ledger
V('kane', 112, 400, [[...'除夜の鐘']], 'Fude');
V('amazake', 96, 440, [[...'甘酒あります']], 'Reggae', { frame: 5 });
V('nabe', 96, 440, [[...'鍋焼きうどん']], 'Fude');
V('choubo', 176, 448, [[...'帳簿はどなたでも'], [...'ご覧になれます']], 'Mincho', { frame: 6, drop: 34, top: 1 });
V('satoshi', 96, 512, [[...'一サトシより両替']], 'Fude', { frame: 5 });
V('kaki', 96, 480, [[...'書き直しお断り']], 'Dela');
V('furui', 96, 512, [[...'古い塊ほど動かぬ']], 'Fude', { frame: 5 });
// --- lying ones ------------------------------------------------------------------------------------------------------------------------------
H('title', 640, 160, '電光横丁', 'Fude');
H('kinga', 448, 112, '謹賀新年', 'Fude');
H('yoitoshi', 448, 100, 'よいお年を', 'Fude');
H('saimatsu', 448, 84, '歳末大売出し', 'Dela');
// the newest block, on the lap gate and one shop: the small reading ブロック over 塊 explains the word once, after that every 塊 explains itself
registerSign('neon-block', 352, 116, (c, W, HH) => channels(c, W, HH, mode => { const st = (W - 8) / 4; [...'本日の塊'].forEach((ch, i) => cell(c, ch, 4 + st * (i + .5), HH - 44, Math.min(st, 84), 'Fude', mode)); if (mode === 'stroke') return; [...'ブロック'].forEach((ch, i) => cell(c, ch, 4 + st * 3.5 + (i - 1.5) * 21, 17, 24, 'Dela', mode)); }, { line: 4, blur: 11 }));
// 迎春, 'welcoming spring', for the two halves of the last gate: behind it the blossoms begin
for (const [id, ch] of [['gei', '迎'], ['shun', '春']]) registerSign('neon-' + id, 232, 232, (c, w, h) => channels(c, w, h, mode => cell(c, ch, w / 2, h / 2, 212, 'Fude', mode), { line: 7, blur: 18 }));
H('digits', 640, 80, '〇一二三四五六七八九', 'Fude');
// round marks: sake, tea, bath, coin
for (const [id, ch] of [['sake', '酒'], ['cha', '茶'], ['coin', '₿'], ['an', '庵']]) registerSign('neon-o-' + id, 112, 112, (c, w, h) => channels(c, w, h, mode => { if (mode === 'stroke') { c.beginPath(); c.arc(w / 2, h / 2, w * .44, 0, 7); c.stroke(); } cell(c, ch, w / 2, h / 2, w * .66, 'Fude', mode); }, { line: 5, blur: 12 }));
export const TALL = ['ryogae', 'soba', 'yu', 'kensho', 'hangen', '24h', 'nando', 'shinjiru', 'honjitsu', 'tesuryo', 'toshikoshi', 'tokei', 'kane', 'amazake', 'nabe', 'choubo', 'satoshi', 'kaki', 'furui'].map(n => 'neon-' + n);
