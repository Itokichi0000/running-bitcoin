// Everything on the screen that is not a letter, drawn once on small canvases: koban, vermilion seal, brush ring, handmade paper, line icons.
// Three materials and no more: paper = what is read, black lacquer = what counts, the vermilion seal = the season and "now".
import { bitcoinB } from '../world/signs.js';
import { makeRng } from '../util.js';
export const PAPER = '#f1e8d6', INK = '#1b1410', RED = '#bd3420';
const sq = v => v * v, cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// oval gold coin, upright: hammered ridges, raised rim, struck B, two punch marks. h = height in pixels
export function koban(h) {
  const w = Math.round(h * .66), [c, x] = cv(w, h), oval = k => { x.beginPath(); x.ellipse(w / 2, h / 2, w / 2 * k, h / 2 * k, 0, 0, 7); }, fill = (k, a, b, d) => { const g = x.createLinearGradient(w * .1, 0, w * .9, h); g.addColorStop(0, a); g.addColorStop(.5, b); g.addColorStop(1, d); x.fillStyle = g; oval(k); x.fill(); };
  fill(.99, '#ffe6a0', '#cf922a', '#6d3f08'); fill(.92, '#8f5a10', '#d9a23a', '#ffe9ac'); fill(.87, '#ffdc86', '#e9b244', '#bd7d1c');
  x.save(); oval(.87); x.clip(); for (let i = 0, n = Math.max(9, Math.round(h / 9)); i < n; i++) { const y = h * (i + .5) / n; x.fillStyle = 'rgba(96,54,4,.34)'; x.fillRect(0, y, w, h * .012); x.fillStyle = 'rgba(255,246,206,.42)'; x.fillRect(0, y + h * .014, w, h * .012); } x.restore();
  for (const y of [.2, .8]) { x.fillStyle = 'rgba(96,54,4,.8)'; x.beginPath(); x.ellipse(w / 2, h * y, w * .13, h * .052, 0, 0, 7); x.fill(); x.fillStyle = '#f3c763'; x.beginPath(); x.ellipse(w / 2, h * y + h * .008, w * .092, h * .034, 0, 0, 7); x.fill(); }
  const s = h * .33; x.fillStyle = 'rgba(255,248,214,.9)'; bitcoinB(x, w / 2 + h * .008, h / 2 + h * .01, s, .1); x.fillStyle = '#6b3c06'; bitcoinB(x, w / 2, h / 2, s, .1);
  const l = x.createRadialGradient(w * .34, h * .26, 0, w * .34, h * .26, h * .42); l.addColorStop(0, 'rgba(255,255,255,.5)'); l.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = l; oval(.87); x.fill(); return c;
}

// Seal: paper-coloured letters in vermilion, the edge worn and a few specks where no ink came down. One letter gives a square; three stand in one column of a tall seal.
// Letters come from the font 'Fude': call it after loadFonts() (before that the system serif stands in).
export function seal(text, px, seed = 1) {
  const n = [...text].length, w = px, h = n > 1 ? Math.round(px * (n * .6 + .3)) : px, [c, x] = cv(w, h), r = makeRng(seed * 77 + 5), e = px * .035, pts = [];
  const side = (ax, ay, bx, by) => { for (let i = 0; i < 9; i++) { const t = i / 9; pts.push([ax + (bx - ax) * t + (r() - .5) * e, ay + (by - ay) * t + (r() - .5) * e]); } }, m = px * .045;
  side(m, m * 1.4, w - m, m); side(w - m, m, w - m * 1.2, h - m); side(w - m * 1.2, h - m, m * 1.2, h - m * 1.2); side(m * 1.2, h - m * 1.2, m, m * 1.4);
  x.lineJoin = 'round'; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fillStyle = RED; x.fill(); x.strokeStyle = RED; x.lineWidth = px * .035; x.stroke();
  x.save(); x.clip(); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,120,70,.16)'); g.addColorStop(1, 'rgba(70,0,0,.22)'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.restore();
  x.fillStyle = '#fbf1df'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const f = n > 1 ? px * .62 : px * .78; x.font = `400 ${f}px Fude, "Hiragino Mincho ProN", "Yu Mincho", serif`;
  [...text].forEach((ch, i) => { const q = x.measureText(ch), cy = n > 1 ? h * ((i + .5) / n) * .94 + h * .03 : h / 2; x.fillText(ch, w / 2 + (q.actualBoundingBoxLeft - q.actualBoundingBoxRight) / 2, cy + (q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2); });
  x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 46; i++) { x.fillStyle = r() < .5 ? 'rgba(120,20,8,.5)' : 'rgba(246,226,200,.55)'; x.beginPath(); x.arc(r() * w, r() * h, px * (.003 + r() * .009), 0, 7); x.fill(); } return c;
}

// A circle in one stroke of a wide brush, gold dust on lacquer: it begins full and wet at the lower left, runs round clockwise and ends dry, where the hairs part.
export const RING_START = 214;      // degrees, clockwise from the top: where the brush comes down
export function ring(px) {
  const [c, x] = cv(px, px), r = makeRng(41), R = px * .395, N = 150; x.lineCap = 'round';
  const G = ['#f8e6b4,#d3a24a,#f3d894,#b58232', '#e2bd6c,#a97b30,#dcb665,#8f631f', '#c79a48,#84591c,#b98a3c,#6f4a14'].map(s => { const g = x.createLinearGradient(0, 0, px, px); s.split(',').forEach((c, i) => g.addColorStop(i / 3, c)); return g; });
  for (let b = 0; b < 104; b++) {
    x.strokeStyle = G[r() < .42 ? 0 : r() < .7 ? 1 : 2]; const from = r() * .012 + sq((b / 104) * 2 - 1) * .016; const o = (b + r()) / 104 * 2 - 1, wet = .52 + r() * .75 - Math.abs(o) * .16, ph = r() * 9, f1 = 5 + r() * 9; x.globalAlpha = .42 + r() * .5; x.lineWidth = px * (.0022 + r() * .0026); x.beginPath(); let on = false;
    for (let i = 0; i <= N; i++) {
      const t = i / N * 1.03, a = (RING_START + t * 360 - 90) * Math.PI / 180, press = Math.min(1, .35 + t * 9) * (1.02 - .42 * t) * (1 + .1 * Math.sin(t * 11 + 1)), w = px * .052 * press, rr = R * (1 + .014 * Math.sin(a * 2 + .6) - .03 * t) + o * w + Math.sin(t * f1 + ph) * px * .0012;
      const ink = wet - t + .16 * Math.sin(t * 23 + ph * 3) * t + .1 * Math.sin(t * 61 + ph) * t, y = px / 2 + Math.sin(a) * rr, z = px / 2 + Math.cos(a) * rr; if (ink > 0 && t > from) { if (on) x.lineTo(z, y); else x.moveTo(z, y); on = true; } else on = false;
    } x.stroke();
  } x.globalAlpha = 1; for (let i = 0; i < 26; i++) { const a = (RING_START - 90 + r() * 16 - 5) * Math.PI / 180, q = R * (.8 + r() * .42); x.fillStyle = 'rgba(232,196,120,.55)'; x.beginPath(); x.arc(px / 2 + Math.cos(a) * q, px / 2 + Math.sin(a) * q, px * (.0012 + r() * .0028), 0, 7); x.fill(); } return c;
}

// handmade paper: long fibres and a little mottling, as a tile for CSS
export function paper(n = 220) { const [c, x] = cv(n, n); paperOn(x, n); return c.toDataURL('image/png'); }
function paperOn(x, n) {
  const r = makeRng(9); x.fillStyle = PAPER; x.fillRect(0, 0, n, n); for (let i = 0; i < 60; i++) { const a = r() * n, b = r() * n, q = 14 + r() * 34; for (const dx of [0, -n, n]) for (const dy of [0, -n, n]) { const g = x.createRadialGradient(a + dx, b + dy, 0, a + dx, b + dy, q); g.addColorStop(0, i & 1 ? 'rgba(150,116,66,.035)' : 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(a + dx - q, b + dy - q, q * 2, q * 2); } }
  x.lineWidth = .7; for (let i = 0; i < 90; i++) { const a = r() * n, b = r() * n, t = r() * 6.283, l = 8 + r() * 26, k = (r() - .5) * 1.2; x.strokeStyle = i % 3 ? 'rgba(120,88,48,.13)' : 'rgba(255,255,255,.5)'; for (const dx of [0, -n, n]) for (const dy of [0, -n, n]) { x.beginPath(); x.moveTo(a + dx, b + dy); x.quadraticCurveTo(a + dx + Math.cos(t + k) * l * .5, b + dy + Math.sin(t + k) * l * .5, a + dx + Math.cos(t) * l, b + dy + Math.sin(t) * l); x.stroke(); } }
}

// the end of a run as a picture to keep: the last view, the title slip of the book, the distance on black lacquer. gl = the canvas of the game (it has to be read in the frame it was drawn in),
// dist and coins = finished strings, unit = of the coins, level = the difficulty he reached, in words, mark = letters of the seal (record) or the season, sub = the name in the reader's language or ''
export function keepsake(gl, { dist, coins, unit, level, mark, sub }) {
  const tall = gl.height > gl.width, W = tall ? 1080 : 1600, H = tall ? 1350 : 900, [c, x] = cv(W, H), k = Math.max(W / gl.width, H / gl.height), u = Math.min(W, H) / 100; x.imageSmoothingQuality = 'high';
  x.drawImage(gl, (W - gl.width * k) / 2, (H - gl.height * k) * (tall ? .62 : .5), gl.width * k, gl.height * k);
  const g = x.createLinearGradient(0, H * .62, 0, H); g.addColorStop(0, 'rgba(14,8,6,0)'); g.addColorStop(1, 'rgba(14,8,6,.62)'); x.fillStyle = g; x.fillRect(0, H * .62, W, H * .38);
  const soft = (b, y, a) => { x.shadowColor = `rgba(20,10,4,${a})`; x.shadowBlur = b; x.shadowOffsetY = y; }, flat = () => { x.shadowColor = 'transparent'; };
  // the slip: paper, double rule, the name from top to bottom
  { const w = u * 17, h = u * 61, X = W - w - u * 6, Y = u * 6, f = u * 8.6; soft(u * 3, u, .5); const t = cv(220, 220)[1]; paperOn(t, 220); x.fillStyle = x.createPattern(t.canvas, 'repeat'); x.fillRect(X, Y, w, h); flat(); x.strokeStyle = INK; x.lineWidth = u * .32; x.strokeRect(X + u * 1.1, Y + u * 1.1, w - u * 2.2, h - u * 2.2); x.lineWidth = 1.2; x.strokeRect(X + u * 1.75, Y + u * 1.75, w - u * 3.5, h - u * 3.5);
    x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `400 ${f}px Fude, "Hiragino Mincho ProN", "Yu Mincho", serif`; [...'からくり飛脚'].forEach((q, i) => x.fillText(q, X + w * .5, Y + u * 8.2 + i * f * 1.045)); const s = seal(mark, Math.round(u * 8.5), 8); x.save(); x.translate(X - u * .5, Y + h - u * 1.5); x.rotate(-.07); x.drawImage(s, -s.width / 2, -s.height / 2); x.restore(); }
  // the distance and the coins
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; const L = u * 6, B = H - u * 7; soft(u * 1.6, u * .3, .8); x.fillStyle = '#f6eddb'; x.font = `800 ${u * 13}px Mincho, "Hiragino Mincho ProN", serif`; x.fillText(dist, L, B - u * 7.4); let a = x.measureText(dist).width; x.font = `500 ${u * 4.4}px Gothic, sans-serif`; x.fillText('m', L + a + u * 1.4, B - u * 7.4);
  const o = koban(Math.round(u * 5.4)); x.drawImage(o, L, B - u * 4.4); x.font = `900 ${u * 4.4}px Gothic, sans-serif`; x.fillText(coins, L + o.width + u * 1.4, B - u * .2); a = x.measureText(coins).width; x.font = `500 ${u * 2.7}px Gothic, sans-serif`; if (unit) { x.fillText(unit, L + o.width + u * 2 + a, B - u * .2); a += u * .6 + x.measureText(unit).width; }
  if (level) { const X = L + o.width + u * 4.2 + a; x.fillStyle = 'rgba(246,237,219,.55)'; x.fillRect(X, B - u * 3.7, u * .16, u * 4); x.fillStyle = '#f6eddb'; x.font = `900 ${u * 3.4}px Gothic, sans-serif`; x.fillText(level, X + u * 2.6, B - u * .2); } if (sub) { x.textAlign = 'right'; x.font = `800 ${u * 3.4}px Mincho, Georgia, serif`; x.fillText(sub, W - u * 6, B - u * .2); } flat(); return c;
}

// line icons (viewBox 24, stroke = current colour): thunder drum, charm with a key, wind-up key, sound, full screen
const I = (s, k = 1.7) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${s}</svg>`;
export const ICON = {
  drum: I('<path d="M4 20.500V3.500h16.500v16.500H9V8.500h6.500v6.500h-2"/>', 2.4),
  charm: I('<path d="M12 2.2v3M8.6 5.2h6.8L18 8.4v12.4H6V8.4Z"/><circle cx="12" cy="11.4" r="1.9"/><path d="M12 13.3v4.6M12 16.1h1.8"/>'),
  key: I('<g transform="rotate(38 12 12)"><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M10.7 9.6V18h-1v3.2h4.6V18h-1V9.6c1 .7 2.2 1 3.4 1a4.6 4.6 0 0 0 0-9.2c-2 0-3.8 1.2-4.7 2.7C11.1 2.6 9.300 1.400 7.300 1.400a4.6 4.6 0 0 0 0 9.2c1.200 0 2.400-.3 3.400-1ZM7.300 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm9.400 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z"/></g>'),
  sound: I('<path fill="currentColor" d="M3.4 9.4h3.4L11.4 5v14l-4.6-4.4H3.4Z"/><path class="on" d="M15 8.8c1.8 1.8 1.8 4.6 0 6.4M17.8 6c3.3 3.3 3.3 8.7 0 12"/><path class="off" d="m15.4 9.6 5 4.8m0-4.8-5 4.8"/>'),
  full: I('<path class="on" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path class="off" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>'),
  pic: I('<path d="M12 3.5v11.200M7.600 10.400 12 14.800l4.400-4.400M4 16.500V20h16v-3.500"/>', 2),
  look: I('<path d="M4 7.500h8.500M18.500 7.500H20M4 16.500h1.500M11.500 16.500H20"/><circle cx="15.500" cy="7.500" r="2.600"/><circle cx="8.500" cy="16.500" r="2.600"/>', 1.9),
  pause: I('<path d="M8.6 5v14M15.4 5v14"/>', 2.6),
};
// what comes with the steps of the difficulty (text.js NEW), in a few strokes: barrels piled up, a barrel on its way, a bar over three roofs, a spinning top, an umbrella that opens
const TUB = (x, y) => `<path d="M${x} ${y}h7l.9 1.700v4.200l-.9 1.700h-7l-.9-1.700v-4.200Z"/><path d="M${x + 1.9} ${y}v7.600M${x + 5.1} ${y}v7.600" stroke-width="1.100"/>`;
export const THING = {
  stack: I(TUB(8.5, 3.800) + TUB(3.900, 13) + TUB(13.100, 13), 1.6),
  roll: I('<circle cx="14" cy="12.500" r="7.600"/><circle cx="14" cy="12.500" r="5"/><path d="M14 7.500v10M9 12.500h10M2 21.600h20M1.600 8.500H4M1 12.500h2.600M1.600 16.500H4" stroke-width="1.300"/>'),
  row: I('<path d="M1.500 6.500h21M1.500 10.500h21"/><path d="M3.800 4v16.500M9.300 4v16.500M14.700 4v16.500M20.200 4v16.500" stroke-width="1.300"/>', 2),
  top: I('<path d="M12 2.200v4.600M2.500 10.200c0-4.500 19-4.500 19 0 0 3.600-7.200 5-9.500 11.200C9.700 15.200 2.500 13.800 2.500 10.200Z"/><path d="M2.700 10.600c1.700 3.200 16.900 3.200 18.600 0" stroke-width="1.300"/>'),
  kasa: I('<path d="M12 2.200v2.600M1.800 14C3 8.200 7.400 4.800 12 4.800S21 8.200 22.200 14c-2-1.300-3.900-1.300-5.100 0-1.500-1.300-3.600-1.300-5.100 0-1.500-1.300-3.600-1.300-5.100 0-1.200-1.300-3.100-1.300-5.100 0Z"/><path d="M12 4.800 6.900 14M12 4.800V22M12 4.800 17.100 14" stroke-width="1.300"/>'),
};
