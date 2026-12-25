// Boards of the gorge: the name of the bridge, the tea house, how deep it goes down (22 ken = 40 m). Black ink on pale weathered wood. 0.2 megapixels of the atlas.
import { registerSign } from './signs.js';
import { vertical } from './wa_signs.js';
import { makeRng } from '../util.js';
const BOARDS = { 'gorge-name': ['紅葉の水道橋', 128, 512, 78], 'gorge-tea': ['もみじ茶屋', 128, 448, 84], 'gorge-deep': ['谷底まで二十二間', 112, 512, 60] };
for (const id in BOARDS) { const [t, w, h, s] = BOARDS[id]; registerSign(id, w, h, (c, W, H) => { const r = makeRng(t.length * 7); c.fillStyle = '#d9c19a'; c.fillRect(0, 0, W, H); for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(${90 + 60 * r() | 0},${60 + 40 * r() | 0},30,${.04 + .10 * r()})`; c.fillRect(r() * W, 0, .7 + 2.4 * r(), H); } c.strokeStyle = 'rgba(70,40,18,.75)'; c.lineWidth = 5; c.strokeRect(6, 6, W - 12, H - 12); vertical(c, t, W / 2, 22, H - 44, s, 'Fude', '#1a120d'); }); }
