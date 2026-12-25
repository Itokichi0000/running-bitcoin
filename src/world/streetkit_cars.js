// Procedural vehicles. Model space: origin on the ground in the middle of the car, nose towards -z, metres.
import { OPEN_GLSL } from './avenue_light.js';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { registerSign, signUV, bitcoinB, bitcoinBadge } from './signs.js';
import { loft } from './streetkit_pool.js';
import { lerp, smooth } from '../util.js';

// ---- one shared sheet of vehicle graphics (sub-rects in pixels) ------------------------------------------
const SW = 1024, SH = 640, R = { ad0: [8, 8, 320, 112], ad1: [344, 8, 320, 112], door: [680, 8, 144, 72], plate: [840, 8, 96, 48], dest: [680, 92, 330, 44], van0: [8, 148, 496, 200], van1: [516, 148, 328, 130], truck0: [8, 360, 500, 240], truck1: [520, 360, 490, 160], tour: [520, 532, 490, 68], only: [852, 236, 160, 112] };
registerSign('kit-sheet', SW, SH, c => {
  const box = (k, bg, fn) => { const [x, y, w, h] = R[k]; c.save(); c.beginPath(); c.rect(x - 6, y - 6, w + 12, h + 12); c.clip(); if (bg) { c.fillStyle = bg; c.fillRect(x - 6, y - 6, w + 12, h + 12); } c.translate(x, y); c.textAlign = 'center'; c.textBaseline = 'middle'; fn(w, h); c.restore(); };
  const t = (s, x, y, f, col) => { c.font = f; c.fillStyle = col; c.fillText(s, x, y); };
  box('ad0', '#f7931a', (w, h) => { bitcoinBadge(c, 56, h / 2, 44, '#fff', '#f7931a'); t('STACK SATS', 212, 42, '46px Anton', '#fff'); t('NEXT BLOCK IN 10 MIN.', 212, 88, '600 21px Oswald', '#40210a'); });
  box('ad1', '#10131c', (w, h) => { c.fillStyle = '#f7931a'; bitcoinB(c, 52, h / 2, 74); t('RUN A NODE', 200, 44, '46px Anton', '#ffd9a0'); t("DON'T TRUST, VERIFY", 202, 88, '600 21px Oswald', '#8fb4ff'); });
  box('door', null, (w, h) => { t('GENESIS', w / 2 - 14, 20, '30px Anton', '#181410'); t('BLOCK CAB CO.', w / 2, 52, '600 19px Oswald', '#181410'); c.fillStyle = '#181410'; bitcoinB(c, w - 16, 18, 24); });
  box('plate', '#e9e4d2', (w, h) => { t('21M·HODL', w / 2, 27, '600 24px Oswald', '#27324e'); });
  box('dest', '#070706', (w, h) => { t('B21  HODL AVENUE', w / 2, 24, '34px ShareMono', '#ffb02e'); });
  box('van0', null, (w, h) => { t('SEED & SONS', w / 2, 62, '700 58px Playfair', '#8a4b10'); t('PARCELS SETTLED EVERY 10 MINUTES', w / 2, 118, '600 23px Oswald', '#40382e'); c.fillStyle = '#f7931a'; c.fillRect(20, 150, w - 40, 14); c.fillStyle = '#a65c08'; c.fillRect(20, 170, w - 40, 6); });
  box('van1', null, (w, h) => { c.scale(1, .78); t('LIGHTNING', w / 2 + 34, 58, 'italic 54px Anton', '#5a2fb0'); t('LAUNDRY · INSTANT', w / 2 + 34, 112, '600 24px Oswald', '#3a3350'); c.fillStyle = '#ffc21f'; c.beginPath(); c.moveTo(52, 6); c.lineTo(10, 90); c.lineTo(36, 90); c.lineTo(20, 160); c.lineTo(76, 70); c.lineTo(46, 70); c.lineTo(74, 6); c.fill(); });
  box('only', null, (w, h) => { c.save(); c.translate(w / 2, h / 2); c.scale(1, .5); t('BUS', 0, 58, '96px Anton', '#fff'); t('ONLY', 0, -54, '84px Anton', '#fff'); c.restore(); });
  box('truck0', '#e8e1d0', (w, h) => { t('COLD STORAGE', w / 2, 70, '76px Anton', '#17324f'); t('MOVING & VAULTING CO.', w / 2, 130, '600 32px Oswald', '#17324f'); t('NOT YOUR KEYS, NOT YOUR COINS', w / 2, 200, '600 24px Oswald', '#c0641a'); c.fillStyle = '#c0641a'; c.fillRect(40, 158, w - 80, 6); });
  box('truck1', '#1f3d33', (w, h) => { t('MERKLE TREE', w / 2, 56, '50px Alfa', '#f1dfae'); t('NURSERY · ROOTS SINCE BLOCK 0', w / 2, 116, '600 25px Oswald', '#e6b04a'); });
  box('tour', '#b3130f', (w, h) => { t('SATOSHI SIGHTSEEING', w / 2 + 20, 36, 'italic 44px Anton', '#fff3d8'); c.fillStyle = '#ffb02e'; bitcoinB(c, 30, 34, 44); });
});
export const sheetUV = (name, W, H, [x, y, w, h]) => { const s = signUV(name), U = p => s[0] + (s[2] - s[0]) * p / W, V = p => s[3] - (s[3] - s[1]) * p / H; return [U(x), V(y + h), U(x + w), V(y)]; };
export const uvK = k => sheetUV('kit-sheet', SW, SH, R[k]);

const interp = (tab, z, k) => { for (let i = 1; i < tab.length; i++) if (z <= tab[i][0]) { const a = tab[i - 1], b = tab[i], t = (z - a[0]) / (b[0] - a[0] || 1); return lerp(a[k], b[k], Math.max(0, t)); } return tab[tab.length - 1][k]; };
// same table as a smooth curve without overshoot (bonnet, waist line)
const curve = (tab, z, k) => { let i = 1; while (i < tab.length - 1 && z > tab[i][0]) i++; const a = tab[i - 1], b = tab[i], h = b[0] - a[0], d = (b[k] - a[k]) / h, sl = (p, q) => p && q ? (q[k] - p[k]) / (q[0] - p[0]) : 0, m = (l, r) => l * r <= 0 ? 0 : 2 * l * r / (l + r); const da = i > 1 ? m(sl(tab[i - 2], a), d) : d, db = i < tab.length - 1 ? m(d, sl(b, tab[i + 1])) : d, t = Math.max(0, Math.min(1, (z - a[0]) / h)), t2 = t * t, t3 = t2 * t; return a[k] * (2 * t3 - 3 * t2 + 1) + da * h * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + db * h * (t3 - t2); };
const paint = (g, ao = 1, tint = '#fff') => g.set(SURF.CARPAINT, tint, { ao, seed: 0 });       // seed 0 = takes the instance paint colour, 1 = keeps its own tint
const trim = (g, tint = '#1b1c1e', rough = 0) => g.set(SURF.PAINTED_METAL, tint, { ao: .8, rough });
const glass = g => g.set(SURF.DARK_GLASS, '#8fa0a8', { ao: 1 });

function wheel(g, x, y, z, r, w, lod) {
  const s = Math.sign(x), n = lod ? 7 : 14, xo = x, xi = x - s * w, pt = (a, q, X) => [X, y + Math.sin(a) * q, z + Math.cos(a) * q * -s];
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; g.set(SURF.RUBBER, '#3a3a3a', { ao: .5 }).quad(pt(a, r, xi), pt(a, r, xo), pt(b, r, xo), pt(b, r, xi)); if (lod) { g.set(SURF.RUBBER, i & 1 ? '#55585c' : '#8b8f94', { ao: .7 }); const c = [xo, y, z]; g.quad(pt(a, r, xo), pt(b, r, xo), c, c); continue; }
    g.set(SURF.RUBBER, '#444', { ao: .75 }).quad(pt(a, r * .66, xo), pt(a, r, xo), pt(b, r, xo), pt(b, r * .66, xo)); g.set(SURF.PAINTED_METAL, '#0c0c0d', { ao: .4 }).quad(pt(a, r * .66, xo), pt(b, r * .66, xo), pt(b, r * .15, xo - s * .05), pt(a, r * .15, xo - s * .05)); }
  if (!lod) { g.set(SURF.STEEL_BRUSHED, '#c3c6ca', { ao: .9, rough: .1 }); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.2832, d = .2; g.quad(pt(a - d * .7, r * .67, xo + s * .004), pt(a + d * .7, r * .67, xo + s * .004), pt(a + d * 1.6, r * .16, xo - s * .02), pt(a - d * 1.6, r * .16, xo - s * .02)); g.quad(pt(a - d * .7, r * .67, xo + s * .004), pt(a - d * 1.6, r * .16, xo - s * .02), pt(a + d * 1.6, r * .16, xo - s * .02), pt(a + d * .7, r * .67, xo + s * .004)); }
    g.cyl([xo - s * .03, y, z], [xo + s * .006, y, z], r * .2, r * .17, 7); }
}

// --- passenger cars: lower body loft with real wheel arches + rounded greenhouse ---------------------------
const SEDAN = { L: 4.78, W: .93, H: 1.45, R: .335, ax: [-1.44, 1.4], top: [[-2.39, .60, .64], [-2.3, .71, .76], [-2.0, .80, .86], [-1.05, .95, 1.0], [-.9, .96, 1.0], [1.5, 1.0, 1.02], [1.72, 1.0, 1.05], [2.25, .97, 1.02], [2.39, .84, .88]],
  gh: { y0: .955, y1: 1.38, yr: 1.44, w0: .845, w1: .665, zf0: -1.08, zf1: -.28, zr0: 1.72, zr1: .92, pil: [.18, 1.02] }, door: [-1.0, .2, 1.1] };
const SUV = { L: 4.72, W: .945, H: 1.7, R: .36, ax: [-1.42, 1.38], top: [[-2.36, .72, .76], [-2.26, .86, .92], [-1.95, .97, 1.03], [-1.2, 1.07, 1.13], [-1.0, 1.08, 1.12], [2.1, 1.12, 1.12], [2.3, 1.1, 1.1], [2.36, .98, .98]],
  gh: { y0: 1.07, y1: 1.6, yr: 1.69, w0: .87, w1: .72, zf0: -1.12, zf1: -.42, zr0: 2.26, zr1: 1.92, pil: [.22, 1.12] }, door: [-1.0, .24, 1.2] };

function car(spec, lod, { taxi = false } = {}) {
  const g = new GeoBuilder(), { L, W, ax } = spec, h = L / 2, RA = spec.R + .055, yc = spec.R, gh0 = spec.gh.zf0;
  // stations
  let zs = lod ? [-h, -h + .12, -h + .55, ax[0] - .42, ax[0], ax[0] + .42, 0, ax[1] - .42, ax[1], ax[1] + .42, h - .14, h] : [-h, -h + .03, -h + .08, -h + .16, -h + .27, -h + .42, gh0 - .22, gh0 + .05, -.62, -.1, .5, h - .3, h - .13, h - .04, h];
  if (!lod) for (const a of ax) for (let k = 0; k <= 8; k++) zs.push(a - Math.cos(k / 8 * Math.PI) * RA * 1.0001); zs = [...new Set(zs)].sort((a, b) => a - b);
  const arch = z => { let y = 0; for (const a of ax) { const d = Math.abs(z - a); if (d < RA) y = Math.max(y, yc + Math.sqrt(RA * RA - d * d)); } return y; };
  const sec = z => { const e = Math.min(z + h, h - z), k = Math.pow(1 - Math.min(1, e / 1.0), 2.4), w = W - .2 * k, ys = curve(spec.top, z, 1), yt = curve(spec.top, z, 2), yb = Math.max(.2 + .1 * k, arch(z)), dome = f => ys + (yt - ys) * f + .004, Y = y => Math.max(y, yb);
    const mid = lerp(.2, ys, .55), pts = lod ? [[w - .02, yb], [w, Y(mid)], [w - .06, ys], [0, yt]] : [[w - .035, yb], [w - .012, Y(.3) + (yb > .3 ? .012 : 0)], [w, Math.max(Y(mid), yb + .03)], [w - .012, Math.max(ys - .13, yb + .05)], [w - .035, ys - .035], [w - .11, dome(0)], [w * .78, dome(.42)], [w * .55, dome(.76)], [w * .28, dome(.94)], [0, dome(1)]];
    const l = pts.map(([x, y]) => [-x, y, z]), r = pts.slice(0, -1).reverse().map(([x, y]) => [x, y, z]); return [...l, ...r]; };
  const rows = zs.map(sec), nj = rows[0].length - 1, half = rows[0].length >> 1; const gh = spec.gh;
  loft(g, rows, { crease: .5, mat: (i, j) => { const z = (zs[i] + zs[i + 1]) / 2, inner = Math.min(j, nj - 1 - j); if (inner >= half - 4 && !lod && z > gh.zf0 + .25 && z < gh.zr0 - .25) return false; const y = Math.min(rows[i][j][1], rows[i][j + 1][1]); paint(g, .45 + .55 * smooth(.2, .75, y)); } });
  // nose and tail caps
  for (const [z, s] of [[-h, -1], [h, 1]]) { const P = sec(z); for (let j = 0; j < half; j++) { const a = P[j], b = P[P.length - 1 - j], c = P[P.length - 2 - j], d = P[j + 1]; paint(g, .55 + .12 * j); s > 0 ? g.quad(a, b, c, d) : g.quad(b, a, d, c); } }
  // under-body: dark, fills the wheel wells
  g.set(SURF.PLAIN, '#050505', { ao: .15 }).box(-W + .13, .17, -h + .18, W - .13, spec.R + .42, h - .18, { skip: '+y' });
  // greenhouse rings
  const ring = (y, w, zf, zr, rr, bow) => { const b = Math.min(rr, .3), side = [gh.pil[0] - .045, gh.pil[0] + .045, gh.pil[1] - .04, gh.pil[1] + .05].map(z => Math.min(zr - b - .02, Math.max(zf + b + .02, z)));
    const F = lod ? [[w - b, zf]] : [[w * .45, zf - bow], [w - b, zf]]; const half = [...F, [w - b * .32, zf + b * .3], [w, zf + b], ...side.map(z => [w, z]), [w, zr - b], [w - b * .32, zr - b * .3], [w - b, zr], ...(lod ? [] : [[w * .45, zr + bow * .6]])];
    return [...half.map(([x, z]) => [x, y, z]), ...half.slice().reverse().map(([x, z]) => [-x, y, z])]; };
  const nh = lod ? 10 : 12, fc = lod ? 0 : 1; // points per half ring, first corner cell
  const kind = j => { const m = j < nh ? j : nh * 2 - 2 - j; if (j === nh - 1 || j === nh * 2 - 1 || m < fc) return 'glass'; if (m < fc + 2) return 'pillar'; const q = m - fc - 2; return q === 1 || q === 3 ? 'black' : q === 5 || q === 6 ? 'pillar' : 'glass'; };
  const RG = [ring(gh.y0, gh.w0, gh.zf0, gh.zr0, .16, .1), ring(gh.y0 + .03, gh.w0 - .012, gh.zf0 + .05, gh.zr0 - .04, .16, .1), ring(gh.y1, gh.w1, gh.zf1, gh.zr1, .16, .06), ring(gh.y1 + .035, gh.w1 - .02, gh.zf1 + .06, gh.zr1 - .05, .18, .05), ring(gh.yr - .005, gh.w1 - .14, gh.zf1 + .26, gh.zr1 - .2, .16, .03)];
  loft(g, RG, { closed: true, crease: .55, mat: (k, j) => { if (k === 1) { const m = kind(j); m === 'glass' ? glass(g) : m === 'black' ? trim(g, '#0c0d0e') : paint(g, .9); } else if (k === 0) trim(g, '#111'); else paint(g, 1); } });
  { const top = RG[4], c = [0, gh.yr + .012, (gh.zf1 + gh.zr1) / 2]; paint(g); const ci = g.v(...c, 0, 1, 0, 0, 0), ids = top.map(p => g.v(p[0], p[1], p[2], p[0] * .12, 1, 0, p[2], p[0])); for (let i = 0; i < ids.length; i++) g.tri(ci, ids[(i + 1) % ids.length], ids[i]); }
  // wheels
  for (const a of ax) for (const s of [-1, 1]) wheel(g, s * (W - .015), spec.R, a, spec.R, .23, lod);
  // lights
  const yL = interp(spec.top, -h + .1, 1) - .08, yT = interp(spec.top, h - .06, 1) - .06, wE = W - .2;
  for (const s of [-1, 1]) {
    if (lod) g.set(SURF.LIGHT, '#fff2dc', { emit: 9 }).box(s * (wE - .32), yL - .1, -h - .012, s * (wE - .08), yL - .02, -h + .1, { skip: '+z' });
    else { trim(g, '#0a0b0c', -.2).box(s * (wE - .42), yL - .15, -h - .01, s * (wE + .02), yL + .015, -h + .12, { skip: '+z' }); g.set(SURF.STEEL_BRUSHED, '#dfe3e6', { rough: -.2 }).box(s * (wE - .40), yL - .032, -h - .016, s * (wE - .02), yL - .012, -h, { skip: '+z' }); g.set(SURF.LIGHT, '#fff4e2', { emit: 10 }); for (const x of [.115, .30]) g.poly(Array.from({ length: 10 }, (_, i) => [s * (wE - x) - Math.cos(i * .6283) * .056, yL - .085 + Math.sin(i * .6283) * .046]).reverse(), -h - .017, -1); }
    g.set(SURF.LIGHT, '#ff1808', { emit: 3.2 }).box(s * (wE - .3), yT - .2, h - .1, s * (wE + .015), yT - .05, h + .014, { skip: '-z' }); if (!lod) { g.box(s * (wE + .02), yT - .19, h - .34, s * (wE + .105), yT - .07, h - .08, { skip: '-z' }); g.set(SURF.LIGHT, '#ffd9a0', { emit: 2 }).box(s * (wE - .22), yT - .24, h - .1, s * (wE - .05), yT - .2, h + .013, { skip: '-z' }); g.set(SURF.LIGHT, '#ffb347', { emit: 5 }).box(s * (wE - .04), yL - .1, -h - .008, s * (wE + .03), yL - .03, -h + .1, { skip: '+z' }); }
  }
  // grille, bumpers, plates
  trim(g, '#0b0b0c').box(-wE + .36, yL - .14, -h - .01, wE - .36, yL + .0, -h + .05, { skip: '+z' }); trim(g, '#141516').box(-wE + .06, .2, -h - .022, wE - .06, .37, -h + .1, { skip: '+z' }); trim(g, '#141516').box(-wE + .02, .2, h - .1, wE - .02, .38, h + .022, { skip: '-z' });
  if (!lod) {
    g.set(SURF.STEEL_BRUSHED, '#c9ccd0').box(-wE + .36, yL - .02, -h - .018, wE - .36, yL + .005, -h + .02, { skip: '+z' });
    const pu = uvK('plate'); g.set(SURF.SIGN, '#d8d4c8').quad([-.16, .5, h + .017], [.16, .5, h + .017], [.16, .62, h + .017], [-.16, .62, h + .017], { uv: pu }).quad([.16, .4, -h - .026], [-.16, .4, -h - .026], [-.16, .5, -h - .026], [.16, .5, -h - .026], { uv: pu });
    // door shut lines + sill + mirrors + handles
    for (const s of [-1, 1]) { for (const z of spec.door) { const S = sec(z).slice(0, 6).map(p => [p[0] * -s, p[1]]); g.set(SURF.PLAIN, '#060606', { ao: .5 }); for (let k = 1; k < 5; k++) { const a = S[k], b = S[k + 1], o = .0035 * s; s > 0 ? g.quad([a[0] + o, a[1], z + .009], [a[0] + o, a[1], z - .009], [b[0] + o, b[1], z - .009], [b[0] + o, b[1], z + .009]) : g.quad([a[0] + o, a[1], z - .009], [a[0] + o, a[1], z + .009], [b[0] + o, b[1], z + .009], [b[0] + o, b[1], z - .009]); } }
      trim(g).box(s * (W - .05), .2, ax[0] + RA, s * (W + .006), .29, ax[1] - RA); trim(g, '#17181a').box(s * (W - .1), gh.y0 + .0, gh.zf0 + .5, s * (W + .1), gh.y0 + .04, gh.zf0 + .56); paint(g).bevelBox(s * (W + .02), gh.y0 + .01, gh.zf0 + .44, s * (W + .2), gh.y0 + .15, gh.zf0 + .56, .03); trim(g, '#b9bcc0').box(s * (W - .02), spec.gh.y0 - .14, spec.door[1] - .22, s * (W + .02), spec.gh.y0 - .11, spec.door[1] - .06); trim(g, '#b9bcc0').box(s * (W - .02), spec.gh.y0 - .14, spec.door[2] - .22, s * (W + .02), spec.gh.y0 - .11, spec.door[2] - .06); }
    if (spec === SUV) for (const s of [-1, 1]) g.set(SURF.STEEL_BRUSHED, '#8d9094').box(s * (gh.w1 - .12), gh.yr + .02, gh.zf1 + .4, s * (gh.w1 - .085), gh.yr + .055, gh.zr1 - .25);
  }
  if (taxi) { // roof ad: lit triangular prism + "for hire" lamp, door lettering
    const y = gh.yr + .035, z0 = .02, z1 = 1.12; trim(g, '#222').box(-.1, y - .04, z0 + .1, .1, y + .02, z1 - .1); 
    for (const s of [-1, 1]) { g.set(SURF.SIGN, '#fff', { emit: 1.7 }); const a = [s * .21, y + .02, s > 0 ? z1 : z0], b = [s * .21, y + .02, s > 0 ? z0 : z1], c = [s * .035, y + .36, s > 0 ? z0 : z1], d = [s * .035, y + .36, s > 0 ? z1 : z0]; g.quad(a, b, c, d, { uv: uvK(s > 0 ? 'ad0' : 'ad1') }); }
    trim(g, '#2a2a2c').box(-.21, y, z0 - .015, .21, y + .02, z1 + .015); trim(g, '#2a2a2c').box(-.04, y + .35, z0 - .01, .04, y + .375, z1 + .01); g.poly([[-.21, y + .02], [.21, y + .02], [.035, y + .36], [-.035, y + .36]], z1, 1); g.poly([[-.21, y + .02], [.21, y + .02], [.035, y + .36], [-.035, y + .36]], z0, -1);
    g.set(SURF.LIGHT, '#ffe6b0', { emit: 5 }).box(-.17, y - .01, z0 - .34, .17, y + .1, z0 - .2);
    if (!lod) for (const s of [-1, 1]) { const x = s * (W + .005), yb = .58, yt = .84, za = -.86, zb = -.86 + .56; g.set(SURF.SIGN, '#fff'); s > 0 ? g.quad([x, yb, zb], [x, yb, za], [x, yt, za], [x, yt, zb], { uv: uvK('door') }) : g.quad([x, yb, za], [x, yb, zb], [x, yt, zb], [x, yt, za], { uv: uvK('door') }); }
  }
  return g;
}

// --- one-box vehicles: st = [z, halfWidth, yBottom, yTopEdge, yRoof, tumble] --------------------------------
function shell(g, st, mat, lod, crease = .5) {
  const sec = ([z, w, yb, yt, yr, tb]) => { const t = tb ?? .06, P = [[w - .03, yb], [w, yb + .1], [w, lerp(yb, yt, .5)], [w - t, yt - .1], [w - t - .035, yt - .035], [w - t - .13, yt], [0, yr]]; return [...P.map(([x, y]) => [-x, y, z]), ...P.slice(0, -1).reverse().map(([x, y]) => [x, y, z])]; };
  const rows = st.map(sec); loft(g, rows, { crease, mat: (i, j) => mat ? mat(i, Math.min(j, 11 - j), rows[i][j][1]) : paint(g, .5 + .5 * smooth(.3, 1.1, rows[i][j][1])) });
  for (const [P, s] of [[rows[0], -1], [rows[rows.length - 1], 1]]) for (let j = 0; j < 6; j++) { const a = P[j], b = P[12 - j], c = P[11 - j], d = P[j + 1]; paint(g, .55 + .07 * j); s > 0 ? g.quad(a, b, c, d) : g.quad(b, a, d, c); }
  return rows;
}
const sideQuad = (g, s, x0, x1, z0, z1, y0, y1, uv) => { const e = s * .006; const a = s > 0 ? [z1, z0] : [z0, z1]; return g.quad([s * x0 + e, y0, a[0]], [s * x0 + e, y0, a[1]], [s * x1 + e, y1, a[1]], [s * x1 + e, y1, a[0]], uv ? { uv } : {}); };
const lamps = (g, h, w, y, s2 = .24) => { for (const s of [-1, 1]) { trim(g, '#0a0b0c', -.2).box(s * (w - .14 - s2), y - .12, -h - .012, s * (w - .05), y + .12, -h + .06, { skip: '+z' }); g.set(SURF.LIGHT, '#fff2dc', { emit: 10 }).box(s * (w - .1 - s2 * .8), y - .055, -h - .018, s * (w - .12), y + .05, -h + .05, { skip: '+z' }); } };
const tails = (g, h, w, y, H = .3) => { for (const s of [-1, 1]) { g.set(SURF.LIGHT, '#ff1808', { emit: 3.2 }).box(s * (w - .2), y, h - .05, s * (w - .06), y + H, h + .014, { skip: '-z' }); g.set(SURF.LIGHT, '#ffa030', { emit: 2 }).box(s * (w - .2), y - .1, h - .05, s * (w - .06), y - .02, h + .014, { skip: '-z' }); } };

function van(lod, sign) {
  const g = new GeoBuilder(), h = 2.95, W = 1.0; const st = [[-h, W - .16, .36, .84, .9, .03], [-h + .08, W - .07, .32, 1.0, 1.06, .03], [-h + .5, W - .01, .3, 1.16, 1.24, .03], [-h + .72, W, .3, 1.24, 1.32, .03], [-h + 1.42, W, .3, 2.36, 2.42, .12], [-h + 1.75, W, .3, 2.55, 2.62, .11], [h - .14, W, .3, 2.55, 2.62, .11], [h, W - .05, .34, 2.48, 2.52, .1]];
  shell(g, st, (i, j) => { if (i === 3 && j >= 5) glass(g); else if (i === 3 && j >= 4) trim(g, '#0d0e0f'); else paint(g, .55 + .08 * j); }, lod);
  g.set(SURF.PLAIN, '#050505', { ao: .15 }).box(-W + .1, .2, -h + .2, W - .1, .62, h - .1, { skip: '+y' });
  for (const s of [-1, 1]) { glass(g); const X = y => W - .11 * Math.max(0, (y - 1.42) / 1.03); sideQuad(g, s, X(1.36), X(2.1), -h + 1.28, -h + 2.02, 1.36, 2.1); if (!lod) { const a = s > 0 ? [-h + 1.28, -h + .94] : [-h + .94, -h + 1.28]; const e = s * .006; g.quad([s * W + e, 1.36, a[0]], [s * W + e, 1.36, a[1]], [s * W + e, 1.42, a[1]], [s * (W - .07) + e, 2.05, a[0]]); if (s < 0) { /* front quarter light, mirrored winding */ } }
    trim(g, '#0b0b0b').box(s * (W + .02), 1.42, -h + 1.02, s * (W + .24), 1.78, -h + 1.12); trim(g, '#101112').box(s * (W - .06), .28, -h + 1.5, s * (W + .012), .46, h - 1.6);
    g.set(SURF.SIGN, '#fff'); sideQuad(g, s, W, X(1.98), -h + 2.6, -h + 5.2, 1.0, 1.98, uvK(sign)); if (!lod) { g.set(SURF.PLAIN, '#0a0a0a', { ao: .5 }); for (const z of [-h + 1.02, -h + 2.1, -h + 2.4, h - 1.0]) { sideQuad(g, s, W, W, z, z + .016, .42, 1.4); sideQuad(g, s, W, X(2.38), z, z + .016, 1.4, 2.38); } g.set(SURF.PLAIN, '#17181a').box(s * W, 1.18, -h + 2.12, s * (W + .012), 1.24, h - .2); } }
  glass(g); for (const s of [-1, 1]) g.quad([s > 0 ? .06 : -.78, 1.5, h - .035], [s > 0 ? .78 : -.06, 1.5, h - .035], [s > 0 ? .74 : -.06, 2.15, h - .018 + .02], [s > 0 ? .06 : -.74, 2.15, h - .018 + .02]);
  if (!lod) { g.set(SURF.PLAIN, '#0a0a0a').box(-.01, .5, h - .02, .01, 2.4, h + .006); const pu = uvK('plate'); g.set(SURF.SIGN, '#d8d4c8').quad([-.16, .62, h + .02], [.16, .62, h + .02], [.16, .74, h + .02], [-.16, .74, h + .02], { uv: pu }).quad([.16, .5, -h - .03], [-.16, .5, -h - .03], [-.16, .61, -h - .03], [.16, .61, -h - .03], { uv: pu }); if (sign === 'van1') { trim(g, '#8d9194'); for (const s of [-1, 1]) g.box(s * .74, 2.72, -h + 1.9, s * .69, 2.77, h - .3); for (const z of [-.9, 0, .9, 1.8, 2.5]) g.box(-.78, 2.6, z, .78, 2.72, z + .05); g.set(SURF.WOOD_PLANK, '#b98c52'); for (const x of [-.45, -.08]) g.box(x, 2.77, -h + 2.2, x + .06, 2.86, h - .1); for (let z = -.6; z < 2.7; z += .32) g.box(-.42, 2.79, z, -.05, 2.83, z + .05); } else trim(g, '#cfd1d2').box(-.5, 2.6, -.4, .5, 2.7, .7); }
  trim(g, '#0e0f10').box(-W + .1, .3, -h - .02, W - .1, .52, -h + .1).box(-W + .06, .3, h - .1, W - .06, .52, h + .03); trim(g, '#0a0a0b').box(-.42, .62, -h - .012, .42, .8, -h + .05); lamps(g, h, W - .16, .76); tails(g, h, W - .04, .95, .4);
  for (const a of [-h + 1.02, h - 1.28]) for (const s of [-1, 1]) { const R = .37; trim(g, '#060606', .3); const x = s * (W + .004); const n = lod ? 5 : 9; for (let k = 0; k < n; k++) { const p = k / n * Math.PI, q = (k + 1) / n * Math.PI, P = (t, r) => [x, R + Math.sin(t) * r, a + Math.cos(t) * r]; const c = [x, R, a]; s > 0 ? g.quad(c, P(p, .44), P(q, .44), c) : g.quad(c, P(q, .44), P(p, .44), c); } wheel(g, s * (W + .012), R, a, R, .25, lod); }
  return g;
}

function truck(lod, sign) {
  const g = new GeoBuilder(), h = 3.7, W = 1.08; const st = [[-h, W - .14, .5, 1.02, 1.08, .03], [-h + .08, W - .06, .46, 1.18, 1.24, .03], [-h + .42, W, .45, 1.34, 1.4, .03], [-h + .85, W, .45, 2.3, 2.36, .1], [-h + 1.1, W, .45, 2.46, 2.52, .09], [-h + 1.95, W, .45, 2.46, 2.52, .09]];
  shell(g, st, (i, j) => { if (i === 2 && j >= 5) glass(g); else if (i === 2 && j >= 4) trim(g, '#0d0e0f'); else paint(g, .6 + .07 * j); }, lod);
  for (const s of [-1, 1]) { glass(g); sideQuad(g, s, W, W - .08, -h + .92, -h + 1.62, 1.46, 2.12); trim(g, '#0b0b0b').box(s * (W + .03), 1.5, -h + .62, s * (W + .27), 1.98, -h + .72); }
  const bz0 = -h + 2.05, bw = 1.18, by0 = .98, by1 = 3.45; paint(g, 1, '#ece8de').seed(1); g.bevelBox(-bw, by0, bz0, bw, by1, h, .035); g.set(SURF.STEEL_BRUSHED, '#9a9da0', { ao: .8 }); for (const s of [-1, 1]) g.box(s * (bw - .02), by0 - .02, bz0, s * (bw + .015), by0 + .08, h + .01).box(s * (bw - .02), by1 - .06, bz0, s * (bw + .015), by1 + .01, h + .01).box(s * (bw - .06), by0, h - .02, s * (bw + .015), by1, h + .016);
  if (!lod) { g.set(SURF.SHUTTER, '#cfcac0', { ao: .9 }).box(-bw + .08, by0 + .1, h, bw - .08, by1 - .12, h + .012, { skip: '-z' }); }
  for (const s of [-1, 1]) { g.set(SURF.SIGN, '#fff'); const z0 = bz0 + .3, z1 = h - .3, H = sign === 'truck0' ? 2.0 : 1.55; sideQuad(g, s, bw, bw, z0, z1, by0 + .24, by0 + .24 + H, uvK(sign)); }
  g.set(SURF.PLAIN, '#070707', { ao: .3 }).box(-.8, .45, -h + .5, .8, by0, h - .1, { skip: '+y' }); trim(g, '#121314').box(-W + .06, .42, -h - .03, W - .06, .66, -h + .1).box(-bw + .1, .5, h - .2, bw - .1, .62, h + .06); trim(g, '#0a0a0b').box(-.5, .76, -h - .012, .5, .98, -h + .05); lamps(g, h, W - .14, .86); tails(g, h, bw - .02, .72, .16);
  g.set(SURF.LIGHT, '#ffa030', { emit: 4 }); for (const x of [-.9, -.3, 0, .3, .9]) g.box(x - .05, by1 - .02, bz0 - .02, x + .05, by1 + .03, bz0 + .02);
  for (const a of [-h + 1.05, h - 1.45]) for (const s of [-1, 1]) { wheel(g, s * (W + (a > 0 ? .06 : 0)), .44, a, .44, .3, lod); trim(g, '#0a0a0a').box(s * (W - .3), .9, a - .52, s * (W + .08), .97, a + .52); }
  return g;
}

function people2(g, x, y, z, k) { const c = ['#b23a2c', '#29456e', '#e0d8c8', '#2c2c30', '#c98b2a', '#5e7a4c', '#7d5aa0'][k % 7]; g.set(SURF.FABRIC, c, { ao: .85 }).box(x - .2, y, z - .13, x + .2, y + .52, z + .13, { skip: '-y' }); g.set(SURF.SKIN, ['#c58f6c', '#8a5a3c', '#e0b392'][k % 3], { ao: .9 }).sphere(x, y + .68, z, .115, 6, 4, 1.15); g.set(SURF.SKIN, ['#241a14', '#5a3b22', '#b08a4e', '#f7931a'][k % 4], { ao: .8 }).box(x - .1, y + .72, z - .08, x + .1, y + .83, z + .12, { skip: '-y' }); }

function bus(lod, deck) { // deck=false: 12 m city bus; true: open-top double decker
  const g = new GeoBuilder(), h = deck ? 5.3 : 6, W = 1.26, top = deck ? 2.62 : 3.0, roof = deck ? 2.66 : 3.08; const st = [[-h, W - .12, .36, top - .16, roof - .14, .06], [-h + .12, W - .02, .32, top - .03, roof - .02, .05], [-h + .4, W, .32, top, roof, .05], [h - .3, W, .32, top, roof, .05], [h, W - .07, .36, top - .1, roof - .08, .06]];
  shell(g, st, (i, j, y) => paint(g, .6 + .07 * j), lod);
  g.set(SURF.PLAIN, '#060606', { ao: .15 }).box(-W + .1, .22, -h + .3, W - .1, .5, h - .3, { skip: '+y' });
  const wy0 = deck ? 1.12 : 1.2, wy1 = deck ? 2.12 : 2.5, X = W - .02;
  for (const s of [-1, 1]) { // window band (lit interior, seed 7 -> bus glass in the vehicle shader; uv.x in metres) with thin posts
    g.set(SURF.TRAIN_WINDOW, '#ffe9c8', { emit: 1 }); const z0 = -h + .5, z1 = h - .5; const e = s * .012, a = s > 0 ? [z1, z0] : [z0, z1]; g.quad([s * X + e, wy0, a[0]], [s * X + e, wy0, a[1]], [s * (X - .02) + e, wy1, a[1]], [s * (X - .02) + e, wy1, a[0]], { uv: [0, 0, z1 - z0, 1] });
    trim(g, '#0c0d0e'); const nW = lod ? 4 : 8; for (let k = 0; k <= nW; k++) { const z = lerp(z0, z1, k / nW); g.box(s * (X - .02), wy0 - .02, z - .045, s * (X + .02), wy1 + .02, z + .045); }
    if (s > 0) for (const z of [-h + .75, .3]) { trim(g, '#101112').box(X - .02, .4, z, X + .022, wy1 + .08, z + 1.2); glass(g); sideQuad(g, s, X + .02, X + .018, z + .08, z + .56, .55, wy1); sideQuad(g, s, X + .02, X + .018, z + .64, z + 1.12, .55, wy1); } // doors
    if (deck) { g.set(SURF.SIGN, '#fff', { emit: .12 }); sideQuad(g, s, W + .004, W + .004, -h + 1.0, -h + 1.0 + 5.4, 2.24, 2.99, uvK('tour')); } else { g.set(SURF.PAINTED_METAL, '#e07b12', { ao: .9 }); sideQuad(g, s, W, W, -h + .3, h - .3, .82, 1.0); g.set(SURF.PAINTED_METAL, '#23355c', { ao: .8 }); sideQuad(g, s, W, W, -h + .3, h - .3, .5, .82); }
    trim(g, '#0a0a0a').box(s * (W + .02), 1.9, -h - .16, s * (W + .26), 2.4, -h - .04); }
  // front: big windscreen + destination display; rear: engine grille + window
  glass(g).quad([W - .2, 1.0, -h - .008], [-W + .2, 1.0, -h - .008], [-W + .24, 2.2, -h + .003], [W - .24, 2.2, -h + .003]); if (!deck) { g.set(SURF.SIGN, '#fff', { emit: 4 }).quad([.95, 2.4, -h - .012], [-.95, 2.4, -h - .012], [-.95, 2.68, -h - .008], [.95, 2.68, -h - .008], { uv: uvK('dest') }); }
  trim(g, '#0b0c0d').box(-W + .16, 2.2, -h - .004, W - .16, deck ? 2.4 : 2.76, -h + .1); glass(g).quad([-W + .3, 1.5, h + .01], [W - .3, 1.5, h + .01], [W - .32, 2.25, h + .004], [-W + .32, 2.25, h + .004]); g.set(SURF.GRILLE, '#555', { ao: .7 }).box(-W + .3, .6, h - .05, W - .3, 1.2, h + .012); trim(g, '#101112').box(-W + .1, .3, -h - .04, W - .1, .5, -h + .1).box(-W + .1, .3, h - .1, W - .1, .5, h + .04); lamps(g, h, W - .1, .72, .3); tails(g, h, W - .02, .75, .5);
  if (!deck) { paint(g, .9, '#dcdcd6').seed(1); g.bevelBox(-.9, roof - .04, -h + 1.2, .9, roof + .24, -h + 3.6, .06).bevelBox(-.85, roof - .04, h - 3.4, .85, roof + .2, h - 1, .06); }
  else { // open upper deck
    const y = 2.62, yt = 3.42; for (const s of [-1, 1]) { paint(g, .95).seed(0); g.box(s * (W - .09), y, -h + .2, s * (W - .03), yt - .25, h - .25); g.set(SURF.STEEL_BRUSHED, '#aab', { ao: .9 }).box(s * (W - .08), yt - .12, -h + .3, s * (W - .045), yt - .08, h - .3); for (let k = 0; k <= 6; k++) { const z = lerp(-h + .35, h - .35, k / 6); g.box(s * (W - .08), yt - .28, z - .02, s * (W - .045), yt - .08, z + .02); } }
    paint(g, .95).seed(0); g.box(-W + .05, y, -h + .16, W - .05, yt - .1, -h + .22).box(-W + .05, y, h - .3, W - .05, yt, h - .24); glass(g).box(-W + .08, yt - .1, -h + .16, W - .08, yt + .32, -h + .19); g.set(SURF.RUBBER, '#3b3d42', { ao: .5 }).box(-W + .1, y + .02, -h + .2, W - .1, y + .06, h - .3, { skip: '-y' });
    const rowsN = 10; for (let k = 0; k < rowsN; k++) { const z = -h + 1.0 + k * .92; for (const x of [-.82, -.36, .36, .82]) { const q = (k * 7 + Math.round(x * 10) * 3 + 100) % 11; if (lod && q % 3) continue; g.set(SURF.FABRIC, '#23407c', { ao: .75 }).box(x - .2, y + .06, z + .16, x + .2, y + .92, z + .23, { skip: '-y' }); if (q > 2) people2(g, x, y + .42, z, k * 4 + q); } } }
  for (const a of [-h + 2.1, h - 2.5]) for (const s of [-1, 1]) { const x = s * (W + .006), n = lod ? 5 : 9, Rw = .5; trim(g, '#050505', .3); for (let k = 0; k < n; k++) { const p = k / n * Math.PI, q = (k + 1) / n * Math.PI, P = t => [x, Rw + Math.sin(t) * .6, a + Math.cos(t) * .6], c = [x, Rw - .1, a]; s > 0 ? g.quad(c, P(p), P(q), c) : g.quad(c, P(q), P(p), c); } wheel(g, s * (W + .014), Rw, a, Rw, .3, lod); }
  return g;
}

// name -> { len, wid, hgt, weight, colors (linear rgb), build(lod) }
const hex = s => { const f = i => { const c = parseInt(s.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return [f(1), f(3), f(5)]; };
const CARS = ['#0d0e10', '#17191c', '#8e9296', '#c9ccce', '#eceae4', '#dfdcd2', '#3a4048', '#6b1814', '#14305c', '#1e4238', '#7a7f80', '#54402f', '#0d0e10', '#b8bbbd', '#2f4a5e', '#8a7a5c'].map(hex);
export const VEHICLES = {
  taxi: { len: 4.72, wid: 1.9, hgt: 1.75, box: .35, colors: [hex('#f5b400'), hex('#f2ab00'), hex('#f7ba0a')], build: l => car(SUV, l, { taxi: true }) },
  taxi2: { len: 4.78, wid: 1.86, hgt: 1.5, box: .3, colors: [hex('#f5b400'), hex('#efa600')], build: l => car(SEDAN, l, { taxi: true }) },
  sedan: { len: 4.78, wid: 1.86, hgt: 1.45, box: .3, colors: CARS, build: l => car(SEDAN, l) },
  suv: { len: 4.72, wid: 1.9, hgt: 1.7, box: .35, colors: CARS, build: l => car(SUV, l) },
  van: { len: 5.9, wid: 2, hgt: 2.62, box: .8, colors: ['#eeece6', '#e4dfd2', '#c9ccca', '#eeece6'].map(hex), build: l => van(l, 'van0') },
  van2: { len: 5.9, wid: 2, hgt: 2.62, box: .8, colors: ['#eeece6', '#cfd3d6', '#b9c4c9', '#d9cfb4'].map(hex), build: l => van(l, 'van1') },
  truck: { len: 7.4, wid: 2.36, hgt: 3.45, box: 1, colors: [hex('#eeece6'), hex('#24466e'), hex('#8c1c14')], build: l => truck(l, 'truck0') },
  truck2: { len: 7.4, wid: 2.36, hgt: 3.45, box: 1, colors: [hex('#1f3d33')], build: l => truck(l, 'truck1') },
  bus: { len: 12, wid: 2.52, hgt: 3.1, box: 1, colors: [hex('#eceae4')], build: l => bus(l, false) },
  tour: { len: 10.6, wid: 2.52, hgt: 3.4, box: 1, colors: [hex('#b3130f')], build: l => bus(l, true) },
};

export function vehicleMaterial(ctx) {
  return ctx.mats.make({ name: 'vehicle', defines: { INST_VEL: 1, INST_DATA: 1 }, fragmentPars: OPEN_GLSL, surf: /* glsl */`
    int id = int(vMat.x+.5); float em = vMat.y/255.; em = em*em*60.;
    float brake = step(1., vInst.w), rnd = fract(vInst.w);
    if (id == 47) {
      vec3 pc = vMat.w < .5 ? vInst.rgb : vCol.rgb; float dirt = (1.-smoothstep(.15,.95,vOPos.y))*(.35+.4*rnd);
      vec2 w = vOPos.zy*vec2(1.9,2.7)+rnd*31.; vec3 dent = vec3(vnoise(w)-.5, vnoise(w+17.)-.5, vnoise(w+41.)-.5);      // pressed sheet metal is never quite flat: the sky in the clear coat bends a little
      float film = vnoise(vOPos.xz*3.1+rnd*9.)*.6+vnoise(vOPos.xz*11.+3.)*.4;
      s.albedo = mix(pc*(.94+.10*film), vec3(.17,.145,.115), dirt*.7+.05*film); s.coat = 1.-dirt*.8; s.rough = .36+.12*film+.3*dirt; s.f0 = .045; s.N = normalize(s.N+dent*.055);
    } else if (id == 46) { // behind the glass: a grey dashboard, headrests, on moving cars a driver, all under the reflected sky
      vec3 rd = V; float up = smoothstep(-.2, .9, reflect(-V, s.N).y); vec2 p = vOPos.xy; float hi = vOPos.y > 1.75 ? 1. : 0., y0 = mix(1.0, 1.55, hi), y = p.y-y0, front = step(vOPos.z, -.15);
      float dash = 1.-smoothstep(.05,.09,y), seat = 0.; vec2 a = vec2(abs(p.x)-.38, y-.20); seat = 1.-smoothstep(.10,.13,length(a*vec2(1.,.8))); vec2 b = vec2(p.x-.38, y-.27); float man = (1.-smoothstep(.075,.10,length(b*vec2(1.15,.9))))*step(0., vInst.w); man = max(man, (1.-smoothstep(.17,.2,abs(b.x)))*step(b.y,-.12)*step(0., vInst.w));
      vec3 c = vec3(.014,.017,.019); c = mix(c, vec3(.050,.047,.043), dash); c = mix(c, vec3(.030,.029,.028), seat*(1.-dash)); c = mix(c, mix(vec3(.13,.075,.05), hash32(vec2(rnd*77.,3.))*.09+.015, step(b.y,-.10)), man*(1.-dash*.6)); c = mix(vec3(.016,.018,.019), c, front);
      s.albedo = c; s.rough = .05; s.f0 = .075; s.emissive = c*.35+vec3(.045,.058,.075)*up*.55;
    } else if (id == 48) { // bus side glass: lit saloon with seated passengers
      vec3 rd = -V; float k = .5/max(abs(rd.x), .25); vec2 q = vec2(vUv.x + rd.z*k*sign(vOPos.x)*-1., vUv.y+rd.y*k+.03); float c = floor(q.x/.78), hs = hash11(c+rnd*97.);
      vec2 r = vec2((fract(q.x/.78)-.5)*.78, q.y-.1-.1*hs); float head = smoothstep(.12,.1,length(r-vec2(0.,.42))), body = smoothstep(.25,.22,abs(r.x))*step(r.y,.3); float p = max(head,body)*step(.35,hs);
      vec3 back = mix(vec3(.5,.46,.38), vec3(1.,.86,.62), smoothstep(.72,.95,q.y)); vec3 pc = head > .5 ? vec3(.36,.23,.16) : hash32(vec2(c,rnd*9.))*.4+.04;
      s.albedo = vec3(.02); s.rough = .06; s.f0 = .06; s.emissive = mix(back, pc, p)*(.25+.5*vUv.y)*vCol.rgb*.9*step(0., vInst.w);
    } else if (id == 45) { float red = step(vCol.g, .08); s.albedo = vCol.rgb*.4; s.rough = .3; s.emissive = vCol.rgb*em*mix(1., 1.+brake*3.2, red)*step(0., vInst.w);
    } else if (id < 40) { surfLib(s, id, vUv, 1.); s.albedo *= vCol.rgb; s.rough = clamp(s.rough+(vMat.z-128.)/128., .04, 1.); s.emissive = vCol.rgb*em; }
    else specialSurf(s, id, V, Ng, em);
    if (id != 45) s.emissive += s.albedo*openFill(vWPos, s.N)*.17*s.ao;` });
}
