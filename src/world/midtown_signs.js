// HASHRATE CANYON + SATOSHI SQUARE: one shared sheet of small signs (banners, neon blades, shop fascias, marquee boards, crown letters).
import { registerSign, signUV, bitcoinB } from './signs.js';

const W = 1400, H = 1398, NAME = 'mid-sheet';
export const R = {};
const row = (y, h, x, w, gap, names) => names.forEach((n, i) => { R[n] = [x + i * (w + gap), y, w, h]; });
row(6, 420, 6, 190, 10, ['b-node', 'b-bolt', 'b-hash', 'b-key', 'b-party']);                 // banners
row(6, 420, 1010, 88, 10, ['v-hash', 'v-node', 'v-keys', 'v-roof']);                         // vertical neon blades
for (let k = 0; k < 4; k++) row(434 + k * 66, 60, 6, 400, 8, [`s-${k * 3}`, `s-${k * 3 + 1}`, `s-${k * 3 + 2}`]); // shop fascias
row(434, 118, 1232, 160, 0, ['f-orange']); row(560, 118, 1232, 160, 0, ['f-navy']);          // flags
row(702, 130, 6, 456, 10, ['v-mempool', 'v-lightning', 'v-theatre']);                        // long vertical signs, stored lying on their side like v-vault
row(1042, 170, 6, 688, 12, ['m-0', 'm-1']); row(1220, 170, 6, 688, 12, ['m-2', 'm-3']);      // marquee boards
row(842, 92, 6, 680, 10, ['c-square', 'c-hash']); row(942, 92, 6, 680, 10, ['c-chain']);      // crown letters (cut out)
row(942, 88, 696, 420, 10, ['v-vault']); R['l-node'] = [1126, 942, 264, 92];                // v-vault is stored lying on its side; l-node = 4 letter cells

registerSign(NAME, W, H, c => {
  const box = (k, bg, fn) => { const [x, y, w, h] = R[k]; c.save(); c.beginPath(); c.rect(x - 3, y - 3, w + 6, h + 6); c.clip(); if (bg) { c.fillStyle = bg; c.fillRect(x - 3, y - 3, w + 6, h + 6); } c.translate(x, y); c.textAlign = 'center'; c.textBaseline = 'middle'; fn(w, h); c.restore(); };
  const t = (s, x, y, f, col, max) => { c.font = f; c.fillStyle = col; c.fillText(s, x, y, max); };
  const lg = (x0, y0, x1, y1, ...st) => { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach((s, i) => g.addColorStop(i / (st.length - 1), s)); return g; };
  // --- banners: flat poster shapes, one idea each
  box('b-node', '#f28b16', (w, h) => { c.fillStyle = lg(0, 0, 0, h, '#ffb545', '#f0761a', '#b5321d'); c.fillRect(-3, -3, w + 6, h + 6); c.fillStyle = '#3a1420'; for (let i = 0; i < 9; i++) c.fillRect(i * 22 - 4, h * .56 - [30, 64, 42, 96, 70, 120, 58, 84, 36][i], 20, 300); c.fillStyle = '#ffe9c4'; c.beginPath(); c.arc(w * .5, h * .25, 44, 0, 7); c.fill(); c.fillStyle = '#e8751a'; bitcoinB(c, w * .5, h * .25, 52); t('RUN', w / 2, h * .70, '66px Anton', '#ffe9c4'); t('A NODE', w / 2, h * .855, '52px Anton', '#ffb545'); });
  box('b-bolt', '#15306e', (w, h) => { c.strokeStyle = '#2c55a8'; c.lineWidth = 9; for (let i = -10; i < 22; i++) { c.beginPath(); c.moveTo(-10, i * 26); c.lineTo(w + 10, i * 26 + 120); c.stroke(); } c.fillStyle = '#ffd23c'; c.beginPath(); [[112, 60], [48, 196], [92, 196], [70, 300], [146, 158], [100, 158], [128, 60]].forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.fill(); c.fillStyle = '#f5f1e6'; c.fillRect(-3, h * .77, w + 6, h * .25); t('LIGHTNING', w / 2, h * .85, '37px Anton', '#15306e'); t('FAST AS THOUGHT', w / 2, h * .935, '600 20px Oswald', '#15306e'); });
  box('b-hash', '#efe5cf', (w, h) => { c.strokeStyle = '#d4552a'; c.lineWidth = 15; c.beginPath(); c.arc(w / 2, h * .31, 62, 0, 7); c.stroke(); c.lineWidth = 11; c.strokeStyle = '#1d3b3a'; c.beginPath(); for (const s of [-16, 16]) { c.moveTo(w / 2 + s + 9, h * .31 - 38); c.lineTo(w / 2 + s - 9, h * .31 + 38); c.moveTo(w / 2 - 40, h * .31 + s); c.lineTo(w / 2 + 40, h * .31 + s); } c.stroke(); t('PROOF', w / 2, h * .62, '54px Anton', '#1d3b3a'); t('OF WORK', w / 2, h * .755, '50px Anton', '#d4552a'); t('EST. 2009', w / 2, h * .90, '600 25px Oswald', '#1d3b3a'); });
  box('b-key', '#0f5b58', (w, h) => { c.strokeStyle = '#ffd98a'; c.lineWidth = 17; c.beginPath(); c.arc(w / 2, 96, 40, 0, 7); c.moveTo(w / 2, 136); c.lineTo(w / 2, 262); c.moveTo(w / 2, 210); c.lineTo(w / 2 + 40, 210); c.moveTo(w / 2, 250); c.lineTo(w / 2 + 34, 250); c.stroke(); t('KEEP', w / 2, h * .72, '44px Anton', '#ffd98a'); t('YOUR KEYS', w / 2, h * .85, '44px Anton', '#ffffff', w - 18); });
  box('b-party', '#3c1257', (w, h) => { c.fillStyle = lg(0, 0, w, h, '#ff4d8d', '#8a2be2', '#241052'); c.fillRect(-3, -3, w + 6, h + 6); for (let i = 0; i < 5; i++) { c.strokeStyle = ['#ffd23c', '#ff8a3c', '#ffffff', '#4de0d0', '#ffd23c'][i]; c.lineWidth = 10; c.strokeRect(24 + i * 15, 40 + i * 15, w - 48 - i * 30, w - 48 - i * 30); } t('BLOCK', w / 2, h * .60, '56px Anton', '#fff'); t('PARTY', w / 2, h * .73, '56px Anton', '#ffd23c'); t('EVERY 10 MINUTES', w / 2, h * .88, '600 23px Oswald', '#fff'); });
  // --- neon blades
  const vert = (k, word, bg, ink, line, f, dy, y0) => box(k, bg, (w, h) => { c.fillStyle = lg(0, 0, 0, h, 'rgba(255,255,255,.10)', 'rgba(0,0,0,.25)'); c.fillRect(-3, -3, w + 6, h + 6); c.strokeStyle = line; c.lineWidth = 5; c.strokeRect(6, 6, w - 12, h - 12); c.shadowColor = ink; c.shadowBlur = 14; [...word].forEach((ch, i) => t(ch, w / 2, y0 + i * dy, f, ink)); });
  vert('v-hash', 'HASH', '#b3121c', '#fff1d8', '#ffd0a8', '82px Anton', 98, 66); vert('v-node', 'NODE', '#0a5fc0', '#eaf8ff', '#a8e4ff', '82px Anton', 98, 66); vert('v-keys', 'KEYS', '#0a7f6e', '#f2fff4', '#a8ffe0', '82px Anton', 98, 66); vert('v-roof', 'ROOFTOP', '#2c1247', '#f3d8ff', '#b46cff', '50px Anton', 57, 40);
  // lying signs: turned so that the blade shows them upright, letters stacked
  const lying = (k, word, bg, ink, line, f, px) => box(k, bg, (w, h) => { c.fillStyle = lg(0, 0, 0, h, 'rgba(255,255,255,.14)', 'rgba(0,0,0,.16)'); c.fillRect(-3, -3, w + 6, h + 6); c.strokeStyle = line; c.lineWidth = 6; c.strokeRect(7, 7, w - 14, h - 14); c.translate(w / 2, h / 2); c.rotate(Math.PI / 2); c.shadowColor = line; c.shadowBlur = 10; const n = word.length, d = (w - 40) / n; [...word].forEach((ch, i) => t(ch, 0, (i - (n - 1) / 2) * d + px, f, ink)); });
  lying('v-vault', 'VAULT', '#14161c', '#ffd9a0', '#ffb347', '70px Anton', 3); lying('v-mempool', 'MEMPOOL', '#c2121c', '#fff4e2', '#fff1dc', '800 62px Inter', 3); lying('v-lightning', 'LIGHTNING', '#0b63c8', '#f2faff', '#cfeaff', '800 48px Inter', 3); lying('v-theatre', 'THEATRE', '#4a0e14', '#ffeed2', '#e8a25a', '64px Anton', 3);
  // --- shop fascias
  [['ZERO CONF ESPRESSO', '#f4ead2', '#5a2a16', '40px Alfa'], ['THE ORANGE PILL', '#e87a12', '#fff7e8', '46px Anton'], ['UTXO TAILORS', '#1b2a3a', '#f0dfba', '700 42px Playfair'],
   ['BLOCKSPACE REALTY', '#f6d22e', '#1d1a14', '44px Anton'], ['MERKLE & ROOT', '#1f4a33', '#f4e7c4', '42px Lobster'], ['SATS SQUARE DELI', '#a8181c', '#fff2d8', '42px Alfa'],
   ['HALF-LIFE RECORDS', '#111114', '#4de0d0', '44px Anton'], ['PAPER WALLETS', '#efe8da', '#7a1f1c', '700 42px Playfair'], ['NONCE DEPT. STORE', '#7a1230', '#ffe2b8', '700 38px Playfair'],
   ['DIAMOND GRIP GLOVES', '#0d3f73', '#ffffff', '42px Anton'], ['SIGNAL OVER NOISE', '#f2f0ea', '#1a1a1c', '800 33px Inter'], ['TIMECHAIN WATCHES', '#23262a', '#e9c46a', '40px Abril']]
    .forEach(([s, bg, fg, f], i) => box('s-' + i, bg, (w, h) => { c.fillStyle = lg(0, 0, 0, h, 'rgba(255,255,255,.12)', 'rgba(0,0,0,.14)'); c.fillRect(-3, -3, w + 6, h + 6); t(s, w / 2, h / 2 + 2, f, fg, w - 16); }));
  box('f-orange', '#f28a12', (w, h) => { c.fillStyle = '#fff4e0'; c.beginPath(); c.arc(w / 2, h / 2, 42, 0, 7); c.fill(); c.fillStyle = '#e67d0c'; bitcoinB(c, w / 2, h / 2, 52); });
  box('f-navy', '#14264f', (w, h) => { c.strokeStyle = '#ffce5a'; c.lineWidth = 12; c.beginPath(); c.arc(w * .4, h / 2, 26, 0, 7); c.stroke(); c.beginPath(); c.arc(w * .6, h / 2, 26, 0, 7); c.stroke(); });
  // --- marquee boards: black letters on a white light box
  const board = (k, a, b, bc) => box(k, '#fff8ea', (w, h) => { c.fillStyle = lg(0, 0, 0, h, 'rgba(255,240,215,.0)', 'rgba(120,80,40,.10)'); c.fillRect(-3, -3, w + 6, h + 6); c.fillStyle = 'rgba(90,70,50,.42)'; for (const y of [h * .05, h * .105, h * .52, h * .575, h * .955]) c.fillRect(0, y, w, 1.6); t(a, w / 2, h * .325, '800 62px Inter', '#141012', w - 40); t(b, w / 2, h * .775, '800 47px Inter', bc, w - 60); });
  board('m-0', 'MIDNIGHT IN MEMPOOL', 'TONIGHT 8 PM · LAST SEATS', '#c0231c'); board('m-1', 'THE HALVING', 'EVERY 210,000 BLOCKS', '#c0231c'); board('m-2', 'GENESIS THEATRE', 'OPEN SINCE BLOCK ZERO', '#c0231c'); board('m-3', 'LIGHTNING JAZZ', 'ALL CHANNELS OPEN TONIGHT', '#c0231c');
  // --- crown letters
  const cut = (k, s, f) => box(k, null, (w, h) => t(s, w / 2, h / 2 + 3, f, '#ffffff', w - 10));
  cut('c-square', 'SATOSHI SQUARE', '86px Anton'); cut('c-hash', 'HASHRATE', '800 96px Inter'); cut('c-chain', 'TIMECHAIN', '800 92px Inter');
  box('l-node', null, (w, h) => [...'NODE'].forEach((ch, i) => t(ch, (i + .5) * w / 4, h / 2 + 3, '88px Anton', '#ffffff', w / 4 - 6)));
});

export function rect(k) { const u = signUV(NAME), [x, y, w, h] = R[k], a = u[2] - u[0], b = u[3] - u[1]; return [u[0] + x / W * a, u[3] - (y + h) / H * b, u[0] + (x + w) / W * a, u[3] - y / H * b]; }
export const aspect = k => R[k][2] / R[k][3];
