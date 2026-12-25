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
  box('b-node', '#0f8a55', (w, h) => { c.fillStyle = lg(0, 0, w, h, '#19b36c', '#0b7a4b', '#075236'); c.fillRect(-3, -3, w + 6, h + 6); const N = [[40, 58], [150, 40], [95, 112], [28, 168], [162, 160], [98, 226]]; c.strokeStyle = '#d8ffe0'; c.lineWidth = 6; c.beginPath(); for (const [a, b] of [[0, 2], [1, 2], [0, 3], [1, 4], [2, 3], [2, 4], [3, 5], [4, 5], [2, 5]]) { c.moveTo(...N[a]); c.lineTo(...N[b]); } c.stroke(); N.forEach(([x, y], i) => { c.fillStyle = i === 2 ? '#ffd23c' : '#f4ffe6'; c.beginPath(); c.arc(x, y, i === 2 ? 27 : 17, 0, 7); c.fill(); }); t('RUN', w / 2, h * .70, '74px Anton', '#f4ffe6'); t('A NODE', w / 2, h * .87, '58px Anton', '#ffd23c'); });
  box('b-bolt', '#ffd60a', (w, h) => { c.fillStyle = lg(0, 0, 0, h, '#ffe92e', '#ffb800'); c.fillRect(-3, -3, w + 6, h + 6); c.fillStyle = '#15120e'; c.beginPath(); [[196, -6], [104, -6], [20, 176], [84, 176], [34, 330], [176, 126], [110, 126]].forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.fill(); c.save(); c.translate(w - 26, h * .60); c.rotate(-Math.PI / 2); t('COURIERS', 0, 0, '40px Anton', '#15120e', 190); c.restore(); t('LIGHTNING', w / 2, h * .90, '52px Anton', '#15120e', w - 18); });
  box('b-hash', '#1b1d22', (w, h) => { c.fillStyle = lg(0, 0, w, h, '#2c3038', '#14151a'); c.fillRect(-3, -3, w + 6, h + 6); c.save(); c.translate(w * .52, h * .30); c.rotate(-.16); c.strokeStyle = '#ff6a4a'; c.lineWidth = 27; c.beginPath(); for (const s of [-32, 32]) { c.moveTo(s, -112); c.lineTo(s, 112); c.moveTo(-104, s); c.lineTo(104, s); } c.stroke(); c.restore(); t('PROOF', w / 2, h * .74, '62px Anton', '#fff4e6'); t('OF WORK', w / 2, h * .89, '50px Anton', '#ff6a4a'); });
  box('b-key', '#0f5b58', (w, h) => { c.strokeStyle = '#ffd98a'; c.lineWidth = 17; c.beginPath(); c.arc(w / 2, 96, 40, 0, 7); c.moveTo(w / 2, 136); c.lineTo(w / 2, 262); c.moveTo(w / 2, 210); c.lineTo(w / 2 + 40, 210); c.moveTo(w / 2, 250); c.lineTo(w / 2 + 34, 250); c.stroke(); t('KEEP', w / 2, h * .72, '44px Anton', '#ffd98a'); t('YOUR KEYS', w / 2, h * .85, '44px Anton', '#ffffff', w - 18); });
  box('b-party', '#3c1257', (w, h) => { c.fillStyle = lg(0, 0, w, h, '#ff4d8d', '#8a2be2', '#241052'); c.fillRect(-3, -3, w + 6, h + 6); for (let i = 0; i < 5; i++) { c.strokeStyle = ['#ffd23c', '#ff8a3c', '#ffffff', '#4de0d0', '#ffd23c'][i]; c.lineWidth = 10; c.strokeRect(24 + i * 15, 40 + i * 15, w - 48 - i * 30, w - 48 - i * 30); } t('BLOCK', w / 2, h * .60, '56px Anton', '#fff'); t('PARTY', w / 2, h * .73, '56px Anton', '#ffd23c'); t('EVERY 10 MINUTES', w / 2, h * .88, '600 23px Oswald', '#fff'); });
  // --- neon blades
  const vert = (k, word, bg, ink, line, f, dy, y0) => box(k, bg, (w, h) => { c.fillStyle = lg(0, 0, 0, h, 'rgba(255,255,255,.10)', 'rgba(0,0,0,.25)'); c.fillRect(-3, -3, w + 6, h + 6); c.strokeStyle = line; c.lineWidth = 5; c.strokeRect(6, 6, w - 12, h - 12); c.shadowColor = ink; c.shadowBlur = 14; [...word].forEach((ch, i) => t(ch, w / 2, y0 + i * dy, f, ink)); });
  vert('v-hash', 'HASH', '#b3121c', '#fff1d8', '#ffd0a8', '82px Anton', 98, 66); vert('v-node', 'NODE', '#0a5fc0', '#eaf8ff', '#a8e4ff', '82px Anton', 98, 66); vert('v-keys', 'KEYS', '#0a7f6e', '#f2fff4', '#a8ffe0', '82px Anton', 98, 66); vert('v-roof', 'SATOSHI', '#f7ecd2', '#c4161c', '#ff7a5c', '50px Anton', 57, 40);
  // lying signs: turned so that the blade shows them upright, letters stacked
  const lying = (k, word, bg, ink, line, f, px) => box(k, bg, (w, h) => { c.fillStyle = lg(0, 0, 0, h, 'rgba(255,255,255,.14)', 'rgba(0,0,0,.16)'); c.fillRect(-3, -3, w + 6, h + 6); c.strokeStyle = line; c.lineWidth = 6; c.strokeRect(7, 7, w - 14, h - 14); c.translate(w / 2, h / 2); c.rotate(Math.PI / 2); c.shadowColor = line; c.shadowBlur = 10; const n = word.length, d = (w - 40) / n; [...word].forEach((ch, i) => t(ch, 0, (i - (n - 1) / 2) * d + px, f, ink)); });
  lying('v-vault', 'VAULT', '#14161c', '#ffd9a0', '#ffb347', '70px Anton', 3); lying('v-mempool', 'MEMPOOL', '#0b7a4b', '#f4ffe6', '#b8ffc4', '800 62px Inter', 3); lying('v-lightning', 'LIGHTNING', '#0b63c8', '#f2faff', '#cfeaff', '800 48px Inter', 3); lying('v-theatre', 'THEATRE', '#4a0e14', '#ffeed2', '#e8a25a', '64px Anton', 3);
  // --- shop fascias
  [['ZERO CONF ESPRESSO', '#f4ead2', '#5a2a16', '40px Alfa'], ['THE ORANGE PILL', '#e87a12', '#fff7e8', '46px Anton'], ['UTXO TAILORS', '#1b2a3a', '#f0dfba', '700 42px Playfair'],
   ['BLOCKSPACE REALTY', '#f6d22e', '#1d1a14', '44px Anton'], ['MERKLE & ROOT', '#1f4a33', '#f4e7c4', '42px Lobster'], ['SATS SQUARE DELI', '#a8181c', '#fff2d8', '42px Alfa'],
   ['HALVING RECORDS', '#111114', '#4de0d0', '44px Anton'], ['PAPER WALLETS', '#efe8da', '#7a1f1c', '700 42px Playfair'], ['NONCE DEPT. STORE', '#7a1230', '#ffe2b8', '700 38px Playfair'],
   ['STEADY HANDS GLOVES', '#0d3f73', '#ffffff', '42px Anton'], ['TEN MINUTE TEA', '#f2f0ea', '#1a1a1c', '800 33px Inter'], ['TIMECHAIN WATCHES', '#23262a', '#e9c46a', '40px Abril']]
    .forEach(([s, bg, fg, f], i) => box('s-' + i, bg, (w, h) => { c.fillStyle = lg(0, 0, 0, h, 'rgba(255,255,255,.12)', 'rgba(0,0,0,.14)'); c.fillRect(-3, -3, w + 6, h + 6); t(s, w / 2, h / 2 + 2, f, fg, w - 16); }));
  box('f-orange', '#f28a12', (w, h) => { c.fillStyle = '#fff4e0'; c.beginPath(); c.arc(w / 2, h / 2, 42, 0, 7); c.fill(); c.fillStyle = '#e67d0c'; bitcoinB(c, w / 2, h / 2, 52); });
  box('f-navy', '#f3ead4', (w, h) => { c.fillStyle = '#15120e'; c.fillRect(-3, h * .82, w + 6, h * .2); t('21', w / 2, h * .44, '84px Anton', '#15120e'); });
  // --- marquee boards: a coloured ticket with an emblem, then the bill in two sizes
  const board = (k, a, b, bg, mark) => box(k, '#fff1c8', (w, h) => { c.fillStyle = lg(0, 0, 0, h, 'rgba(255,255,255,.25)', 'rgba(140,90,30,.12)'); c.fillRect(-3, -3, w + 6, h + 6); c.fillStyle = bg; c.fillRect(-3, -3, 150, h + 6); c.fillStyle = '#fff1c8'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(147, i * 21 + 1, 7, 0, 7); c.fill(); } mark(70, h / 2); t(a, 146 + (w - 146) / 2, h * .34, '78px Anton', '#17130f', w - 186); t(b, 146 + (w - 146) / 2, h * .79, '800 38px Inter', bg, w - 186); });
  const star = (x, y) => { c.fillStyle = '#fff1c8'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i & 1 ? 22 : 52; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); }, half = (x, y) => { c.fillStyle = '#fff1c8'; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * 6, y - s * 8, 48, s < 0 ? Math.PI / 2 : -Math.PI / 2, s < 0 ? Math.PI * 1.5 : Math.PI / 2); c.fill(); } }, block = (x, y) => { [['#fff8e0', [[0, -54], [47, -27], [0, 0], [-47, -27]]], ['#f2c25a', [[-47, -27], [0, 0], [0, 54], [-47, 27]]], ['#c9822a', [[47, -27], [0, 0], [0, 54], [47, 27]]]].forEach(([f, P]) => { c.fillStyle = f; c.beginPath(); P.forEach(p => c.lineTo(x + p[0], y + p[1])); c.fill(); }); }, waves = (x, y) => { c.strokeStyle = '#fff1c8'; c.lineWidth = 9; for (const r of [14, 32, 50]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); } };
  board('m-0', 'THE GENESIS BLOCK', 'A MUSICAL IN 21 ACTS', '#b3121f', block); board('m-1', 'THE HALVING', 'EVERY 210,000 BLOCKS', '#123a7a', half); board('m-2', 'GENESIS THEATRE', 'CURTAIN UP EVERY NIGHT', '#0b6a48', star); board('m-3', 'NODE RADIO LIVE', 'ON THE AIR SINCE 2009', '#6a1a5c', waves);
  // --- crown letters
  const cut = (k, s, f) => box(k, null, (w, h) => t(s, w / 2, h / 2 + 3, f, '#ffffff', w - 10));
  cut('c-square', 'SATOSHI SQUARE', '86px Anton'); cut('c-hash', 'HASHRATE', '800 96px Inter'); cut('c-chain', 'TIMECHAIN', '800 92px Inter');
  box('l-node', null, (w, h) => [...'NODE'].forEach((ch, i) => t(ch, (i + .5) * w / 4, h / 2 + 3, '88px Anton', '#ffffff', w / 4 - 6)));
});

export function rect(k) { const u = signUV(NAME), [x, y, w, h] = R[k], a = u[2] - u[0], b = u[3] - u[1]; return [u[0] + x / W * a, u[3] - (y + h) / H * b, u[0] + (x + w) / W * a, u[3] - y / H * b]; }
export const aspect = k => R[k][2] / R[k][3];
