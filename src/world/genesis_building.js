// Genesis Quarter — building designs and the assembler that turns a one-line spec into a detailed tenement.
// Local facade space (see buildkit.js): y = 0 is the pavement (world DECK.STREET_Y).
import { SURF } from '../gfx/surf_ids.js';
import { makeRng } from '../util.js';
import { signUV, signAspect } from './signs.js';
import * as K from './buildkit.js';
import { MURAL } from './genesis_mat.js';

const S = SURF, W = (surf, tint) => ({ surf, tint });
const stone = W(S.LIMESTONE, '#e2d6bd'), stoneW = W(S.STUCCO, '#f3ead8'), brown = W(S.STUCCO, '#9c6c55'), ironC = W(S.PAINTED_METAL, '#dccfb4');

// win: window types, pat: storey pattern, top/first: overrides for the top / first full storey
export const STYLES = {
  quoinRed:   { wall: W(S.BRICK_BROWN, '#ffe0d2'), trim: stoneW, win: { a: { w: 1.02, h: 1.85, rise: .24, hood: 'arch', frame: '#3b4a42' } }, pat: 'a a a a a', corn: 'metal', cornT: '#4a3a31', quoins: '#f0e6d2', course: '#d8cbb3', fe: 0 },
  tan:        { wall: W(S.BRICK_TAN, '#fff2dc'), trim: stone, win: { a: { w: .98, h: 1.8, hood: 'key', frame: '#ded6c4' } }, pat: 'a a a a', corn: 'metal', cornT: '#8d8368', course: '#e6dac0', fe: 0 },
  terra:      { wall: W(S.BRICK_RED, '#ffd6b4'), trim: W(S.TERRACOTTA, '#f0b48c'), win: { a: { w: 1.0, h: 1.62, rise: .42, hood: 'arch2', frame: '#2d3a36', sillCorbels: true } }, pat: 'a a a a', corn: 'brick', cope: '#c99a78', course: '#e9ab84', fe: 1 },
  iron:       { wall: ironC, trim: ironC, win: { a: { w: 1.72, h: 2.25, hood: 'none', sash: 'grid', nx: 2, ny: 2, frame: '#cbbd9f', depth: .3 } }, pat: 'a a a', corn: 'metal', cornT: '#dccfb4', columns: true, course: '#e6d9be', fh: 3.5, sh: .5, fe: -1, step: .9 },
  brownstone: { wall: brown, trim: W(S.STUCCO, '#a87860'), win: { a: { w: 1.0, h: 1.95, hood: 'shelf', frame: '#241d1a', sillCorbels: true }, p: { w: 1.0, h: 2.0, hood: 'pediment', frame: '#241d1a', sillCorbels: true } }, pat: 'a a a', first: 'p p p', corn: 'metal', cornT: '#5a3f34', fe: -1, step: 1 },
  bayGreen:   { wall: W(S.BRICK_TAN, '#f2dcc0'), trim: stone, win: { a: { w: .95, h: 1.8, hood: 'lintel', frame: '#d9d2c0' } }, pat: 'a   a', oriel: '#6f9384', corn: 'metal', cornT: '#5d8273', fe: -1, course: '#d9cdb4' },
  whiteLoft:  { wall: W(S.BRICK_PAINTED, '#fffaf0'), trim: W(S.CONCRETE, '#e4ddce'), win: { a: { w: 2.15, h: 2.05, hood: 'soldier', sash: 'grid', nx: 3, ny: 3, frame: '#2b3230' } }, pat: 'a a a', corn: 'brick', cope: '#a79d8b', fh: 3.45, sh: .75, fe: 0 },
  copper:     { wall: W(S.BRICK_BROWN, '#e6c6b4'), trim: stone, win: { a: { w: 1.0, h: 1.9, hood: 'splay', frame: '#d6ccb8' } }, pat: 'aa aa aa', corn: 'metal', cornT: '#7fb09a', cornS: S.COPPER_PATINA, quoins: null, course: '#cdbfa4', fe: 0 },
  mustard:    { wall: W(S.BRICK_PAINTED, '#dfb571'), trim: stoneW, win: { a: { w: .96, h: 1.85, hood: 'shelf', frame: '#f1eadb' } }, pat: 'a a a a', corn: 'metal', cornT: '#7c5a34', ped: { w: 1.4, h: 1.05 }, fe: 0 },
  roman:      { wall: W(S.BRICK_RED, '#e8c4b4'), trim: W(S.STUCCO, '#b98a6d'), win: { a: { w: .98, h: 1.8, hood: 'splay', frame: '#3a2620' }, r: { w: .98, h: 1.55, rise: .48, hood: 'arch2', frame: '#3a2620' } }, pat: 'aa aa', top: 'rr rr', corn: 'brick', cope: '#bfa98c', course: '#c49a7c', piers: true, fe: 1 },
  hotel:      { wall: W(S.BRICK_BROWN, '#ffe6cf'), trim: stone, win: { a: { w: .92, h: 1.72, hood: 'lintel', frame: '#e6dfcf' } }, pat: 'aa aa aa', corn: 'stone', cornT: '#dccfb5', course: '#ddd0b6', courseEvery: 2, quoins: '#e2d6bd', fe: -1 },
  teal:       { wall: W(S.BRICK_PAINTED, '#7fa9a0'), trim: stoneW, win: { a: { w: .98, h: 1.88, rise: .16, hood: 'arch', frame: '#f4eee0' } }, pat: 'a a a', corn: 'metal', cornT: '#efe6d3', fe: 2 },
  deco:       { wall: W(S.BRICK_TAN, '#ffe0a8'), trim: W(S.CONCRETE_PANEL, '#efe4ca'), win: { a: { w: 1.25, h: 1.8, hood: 'none', frame: '#4a4238' } }, pat: 'a a a a', corn: 'deco', piers: true, spandrel: '#c98a4e', fe: -1 },
  redPlain:   { wall: W(S.BRICK_RED, '#e6d6c6'), trim: W(S.CONCRETE, '#d9cfbc'), win: { a: { w: .98, h: 1.78, hood: 'lintel', frame: '#e9e3d4' } }, pat: 'a a a a', corn: 'metal', cornT: '#3f5a4c', fe: 0 },
  stoneApt:   { wall: W(S.LIMESTONE, '#f1e4c8'), trim: W(S.LIMESTONE, '#fff4dc'), win: { a: { w: 1.02, h: 1.9, hood: 'shelf', frame: '#39332c' }, r: { w: 1.02, h: 1.6, rise: .5, hood: 'arch2', frame: '#39332c' } }, pat: 'a a a a', first: 'r r r r', corn: 'stone', cornT: '#efe2c6', course: '#f3e7cd', courseEvery: 3, fe: -1 },
};
const PLAIN_SIDE = { h: 1.6, w: .9, hood: 'soldier', frame: '#4a443c' };

// b: { side:'L'|'R'|'F', x, k, W, D, st, n (upper storeys), base:'el'|'shop'|'plain'|'low', near (height covered by the nearer neighbour), seed, ...options }
export const GF = 4.5, EL = 8.1;     // left side: shops sit on the level of the line (y 4.5 .. 8.1 above the pavement)
export function buildingHeight(b) { const st = STYLES[b.st], fh = b.fh || st.fh || 3.25; return (b.base === 'shop' ? 4.4 : EL) + b.n * fh; }

export function building(T, b) {
  const { g, c, lod } = T, p = T.p || g, all = [...new Set([g, c, p, T.b])].filter(Boolean), st = { ...STYLES[b.st], ...(b.over || {}) }, { wall, trim } = { wall: b.tint ? W(b.surf ?? st.wall.surf, b.tint) : st.wall, trim: st.trim }, fh = b.fh || st.fh || 3.25, sh = st.sh ?? .82;
  const lit = b.lit ?? (b.side === 'R' ? .19 : .16), rng = makeRng(b.seed * 13 + 5), y0 = b.base === 'shop' ? 4.4 : EL, H = y0 + b.n * fh, Wd = b.W, near = b.side === 'R' ? 1 : -1, ch = st.corn === 'none' ? .9 : st.corn === 'stone' ? 1.2 : st.corn === 'brick' ? 1.3 : 1.5;
  const win = {}; for (const q in st.win) win[q] = { ...st.win[q], wall, trim }; const shade = K.weather(H + .4, b.seed, 1);
  for (const q of all) K.place(q, b.side, b.x, -7, b.k, Wd);
  if (T.b) T.b.set(S.RUBBER, '#1c1a18').box(.08, 0, -b.D + .1, Wd - .08, H + ch - (b.terrace ? 1.2 : .9), -.40, { skip: '-y' });   // sealed shadow caster behind the facade plane
  // ---- front, storey by storey
  const slots = []; let bays0 = null;
  for (let f = 0; f < b.n; f++) {
    const y = y0 + f * fh, pat = f === b.n - 1 && st.top ? st.top : f === 0 && st.first ? st.first : st.pat, bays = K.layoutBays(Wd, b.pat || pat, win, b.margin ?? .85); if (f === 0) bays0 = bays;
    K.storey(g, { x0: 0, x1: Wd, y0: y, fh, sh, bays, win, wall, shade, seed: b.seed * 7 + f, lod, lit, uo: b.seed * .37 % 2, onWindow: (w, i, yw, q, s) => slots.push({ x: w.x, y: yw, w: q.w, h: q.h + (q.rise || 0), f, i, r: s / 256 }) });
    if (st.course && f > 0 && f % (st.courseEvery || 1) === 0 && (!lod || f % 2)) K.course(g, Wd, y - .08, { surf: trim.surf, tint: st.course, h: st.courseEvery ? .3 : .17, d: st.courseEvery ? .14 : .06, lod });
    if (st.spandrel && !lod) { g.set(S.TERRACOTTA, st.spandrel, { ao: .8 }); for (const w of bays) g.box(w.x - w.w / 2, y + .1, 0, w.x + w.w / 2, y + sh - .2, .03, { skip: '-z' }); }
    if (st.columns) for (let i = 0; i <= bays.length; i++) { const x = i === 0 ? bays[0].x - bays[0].w / 2 - .32 : i === bays.length ? bays[i - 1].x + bays[i - 1].w / 2 + .32 : (bays[i - 1].x + bays[i].x) / 2; K.column(p, x, y, y + fh - .2, .17, { surf: trim.surf, tint: trim.tint, lod }); }
  }
  if (st.columns) for (let f = 1; f < b.n; f++) K.course(p, Wd, y0 + f * fh - .22, { surf: trim.surf, tint: trim.tint, h: .34, d: .26, lod });
  if (st.piers) { g.set(wall.surf, K.shadeHex(wall.tint, .96)); const ps = [0.02, ...bays0.slice(1).map((w, i) => (bays0[i].x + bays0[i].w / 2 + w.x - w.w / 2) / 2).filter((_, i) => bays0[i + 1].x - bays0[i].x > bays0[i].w + .6), Wd - .02]; for (const p of ps) { const a = p < .1 ? 0 : p > Wd - .1 ? Wd - .46 : p - .23; g.box(a, y0 + .1, 0, a + .46, H + (st.corn === 'deco' ? 1.1 : -.1), .14, { skip: '-z' }); if (st.corn === 'deco') { g.set(trim.surf, trim.tint).box(a - .03, H + 1.1, -.2, a + .49, H + 1.75, .2); g.set(wall.surf, wall.tint); } } }
  // ---- parapet + cornice
  g.set(wall.surf, wall.tint, { ao: .8 }).quad([0, H, 0], [Wd, H, 0], [Wd, H + ch - .05, 0], [0, H + ch - .05, 0], { uvo: [0, H] });
  if (st.corn === 'metal') K.corniceMetal(p, Wd, H, { tint: st.cornT, surf: st.cornS ?? S.PAINTED_METAL, step: st.step || 1.15, lod, pediment: st.ped, proj: b.proj ?? .85 });
  else if (st.corn === 'brick') K.corniceBrick(p, Wd, H, { wall, cope: st.cope, lod }); else if (st.corn === 'stone') K.corniceStone(p, Wd, H, { tint: st.cornT, lod });
  else if (st.corn === 'deco') { K.course(g, Wd, H + .3, { surf: trim.surf, tint: trim.tint, h: .5, d: .07, lod }); g.set(trim.surf, trim.tint).box(0, H + ch - .1, -.3, Wd, H + ch + .06, .08); }
  if (st.quoins) { K.quoins(g, near < 0 ? 0 : Wd, near < 0 ? 1 : -1, 4.4, H, { tint: st.quoins, lod, size: b.quoinK }); if (!lod) K.quoins(g, near < 0 ? Wd : 0, near < 0 ? -1 : 1, y0, H, { tint: st.quoins, lod, wrap: false }); }
  // ---- street level
  { const a = b.base === 'shop' ? 0 : GF - .2, z = y0 + .05; g.set(wall.surf, K.shadeHex(wall.tint, .4), { ao: .3 }).quad([0, a, -.33], [Wd, a, -.33], [Wd, z, -.33], [0, z, -.33]); }   // nothing shines through the joints between two shops
  if (b.base !== 'shop') { g.set(wall.surf, K.shadeHex(wall.tint, .7), { ao: .5 }); g.quad([0, 0, 0], [Wd, 0, 0], [Wd, GF, 0], [0, GF, 0], { ao: [.4, .4, 1, 1] }); const B = b.base === 'plain' ? 0 : 1, q = b.shops || [{}]; let x = .12; const w = (Wd - .24) / q.length; if (B) for (const o of q) { K.shopfront(p, { x0: x, x1: x + w - .08, y0: GF, h: EL - GF - .06, lod, seed: b.seed + x, ...o }); x += w; } else K.storey(g, { x0: 0, x1: Wd, y0: GF, fh: EL - GF, sh: 1, bays: bays0, win, wall, shade, seed: b.seed, lod }); }
  else { const q = b.shops || [{}], w = (Wd - .24) / q.length; let x = .12; for (const o of q) { K.shopfront(p, { x0: x, x1: x + w - .08, y0: .1, h: 4.2, lod, seed: b.seed + x, ...o }); x += w; } }
  if (b.low) { const w = (Wd - .24) / b.low.length; b.low.forEach((o, i) => K.shopfront(p, { x0: .12 + i * w, x1: .04 + (i + 1) * w, y0: .1, h: 4.2, lod: true, seed: b.seed + i + 9, ...o })); }   // a second row of shops on the pavement
  // ---- oriel bays
  if (st.oriel) { const fl = []; for (let f = 0; f < b.n; f++) fl.push({ y: y0 + f * fh + .1, h: fh }); K.orielBay(p, Wd / 2, fl, { w: Math.min(3.4, Wd - 4.4), front: Math.min(2.1, Wd - 5.6), tint: b.orielT || st.oriel, lod, seed: b.seed }); }
  // ---- fire escape over a run of bays
  const fe = b.fe === 'all' ? [0, bays0.length - 1] : b.fe ?? (st.fe >= 0 ? [bays0.length > 3 ? 1 : 0, bays0.length > 3 ? bays0.length - 2 : bays0.length - 1] : null), used = new Set(); let F = null;
  if (fe) { const a = bays0[fe[0]], z = bays0[fe[1]]; let x0 = a.x - a.w / 2 - .28, x1 = z.x + z.w / 2 + .28; if (x1 - x0 < 3.9) { const mid = (x0 + x1) / 2; x0 = Math.max(.1, mid - 1.95); x1 = Math.min(Wd - .1, x0 + 3.9); } const D = b.feD || 1.05, lv = []; for (let f = 0; f < b.n; f++) lv.push(y0 + f * fh + sh - .14); F = { x0, x1, lv, D };
    K.fireEscape(p, { x: x0, W: x1 - x0, levels: lv, D, tint: b.feT || rng.pick(['#2b2927', '#35302b', '#2a2f2c', '#3a2d26', '#3d4c45']), style: b.feS ?? (st.fe < 0 ? 0 : st.fe), lod, roofY: H + ch - .3, flip: b.seed % 2 === 0, ladder: b.base === 'shop' }); for (let i = fe[0]; i <= fe[1]; i++) used.add(i); }
  // ---- life: air conditioners, flower boxes, laundry, curtains blowing, pots
  const dr = makeRng(b.seed * 31 + 1), dens = T.density ?? 1; const orng = b.orange ?? .17;
  for (const w of slots) { const r = dr(), r2 = dr(), onFe = used.has(w.i); if (r < (b.ac ?? .16)) { K.acUnit(g, w.x + (r2 - .5) * .3, w.y + .02, lod, r2 < .3 ? '#d8cdb8' : r2 > .8 ? '#a9a59b' : undefined); } else if (!lod && r > 1 - (b.flowers ?? .08) && !onFe) K.flowerBox(g, c, w.x, w.y - .02, w.w + .1, dr);
    if (b.awn && !onFe && r2 < .55) K.awningPart(p, w.x - w.w / 2 - .1, w.x + w.w / 2 + .1, w.y + w.h + .02, .62, .5, b.awn, lod); }
  if (F && c) for (let f = 0; f < F.lv.length; f++) { const y = F.lv[f], r = dr(), WW = F.x1 - F.x0;
    if (r < (b.laundry ?? .5)) K.clothesline(g, c, F.x0 + .1, F.x1 - .1, y + 1.95 + dr() * .25, F.D - .06, dr, { orange: orng, dens: .85 }); else if (r < .72 && f > 0) K.clothesline(g, c, F.x0 + .1, F.x0 + WW * (.5 + dr() * .3), y + 1.02, F.D + .06, dr, { orange: orng, dens: .7 });
    if (!lod) { const n = dr.int(0, 3); for (let i = 0; i < n; i++) K.pot(g, c, F.x0 + .3 + dr() * (WW - .6), y, F.D - .2 - dr() * .12, .8 + dr() * .7, dr); if (dr() < .22) { K.leaves(c, F.x0 + dr() * WW, y + .75, F.D, .42, 34, dr); } } }
  if (c && !fe && b.lines) for (const [x0, x1, y] of b.lines) K.clothesline(g, c, x0, x1, y, .7, dr, { orange: orng });
  for (const q of b.flags || []) K.flag(p, c, q.x, q.y, { sign: 'gen-flag', lod, ...q }); for (const q of b.blades || []) K.blade(p, q.x, q.y, { near, lod, ...q });
  if (!b.noPipe) K.drainPipe(g, near < 0 ? Wd - .2 : .2, y0, H + .1, { lod, tint: rng.pick(['#4b4540', '#5a4a3e', '#6d7a70', '#3a3532']), r: .065 });
  if (!lod && dr() < .6) { const x = near < 0 ? Wd - .45 : .45; g.set(S.RUBBER, '#1e1c1b'); g.tube([[x, y0, .03], [x + .02, H * .5, .03], [x, H, .03]], .014, 4); }
  // painted / enamel signs on the front
  for (const q of b.wallSigns || []) { const a = signAspect(q.sign), w = q.w, h = w / a; if (q.paint) { g.set(MURAL + wall.surf, wall.tint, { emit: q.emit || 0 }).quad([q.x - w / 2, q.y, .02], [q.x + w / 2, q.y, .02], [q.x + w / 2, q.y + h, .02], [q.x - w / 2, q.y + h, .02], { uv: signUV(q.sign) }); } else { g.set(S.PAINTED_METAL, '#2b2724').box(q.x - w / 2 - .06, q.y - .06, 0, q.x + w / 2 + .06, q.y + h + .06, .12, { skip: '-z' }); g.set(S.SIGN, '#fff', { emit: q.emit || .3 }).quad([q.x - w / 2, q.y, .13], [q.x + w / 2, q.y, .13], [q.x + w / 2, q.y + h, .13], [q.x - w / 2, q.y + h, .13], { uv: signUV(q.sign) }); } }
  // ---- roof
  const D = b.D, top = H + ch - .35, rr = makeRng(b.seed * 17 + 3); if (b.terrace) { K.flatRoof(p, Wd, D, H + .1, .95, wall); } else { g.set(S.ROOF_TAR, '#8f8880').quad([0, top - .5, 0], [Wd, top - .5, 0], [Wd, top - .5, -D], [0, top - .5, -D]); }
  if (b.tower) { const [tx, tz, ts, tv] = b.tower === true ? [Wd * .5, 4.2, 1.1, b.seed] : b.tower; K.waterTower(p, tx, top - .5, -tz, ts, tv, lod); }
  if (!b.terrace) { if (rr() < .75) K.chimney(p, rr() < .5 ? .8 : Wd - .8, top - .4, -1.2 - rr() * 2, { h: 1.9 + rr() * 1.4, pots: rr.int(1, 3), wall, lod }); if (rr() < .55) K.bulkhead(p, Wd * (.3 + .4 * rr()), top - .5, -4.4, { h: 2.8, lod, tint: rr.pick(['#9a8a78', '#8a5f4c', '#b3a690']) }); if (!lod) { const n = rr.int(1, 3); for (let i = 0; i < n; i++) K.antenna(g, .8 + rr() * (Wd - 1.6), top - .5, -.8 - rr() * 3, 2.6 + rr() * 1.6, rr() * 3); if (rr() < .5) K.dish(g, .6 + rr() * (Wd - 1.2), top - .3, -.7, near < 0 ? -.8 : .8); for (let i = 0; i < 2; i++) K.roofVent(g, .8 + rr() * (Wd - 1.6), top - .5, -1.4 - rr() * 2, rr.int(0, 1)); } }
  b.roof && b.roof({ ...T, g: p }, { W: Wd, D, y: b.terrace ? H + .1 : top - .5, H, near });
  // ---- side wall that faces the camera: exposed above the nearer neighbour
  const yn = Math.max(0, (b.near ?? 0) - .6), sideH = H + ch - .12, dir = near; // dir: +1 -> the wall's local x' grows away from the street corner
  for (const q of [g, c]) if (q) { q.push().translate(near < 0 ? 0 : Wd, 0, 0).rotateY(near * Math.PI / 2); }
  const U = d => dir * d, X = (d0, d1) => dir > 0 ? [d0, d1] : [-d1, -d0], sw = b.sideTint ? W(b.sideSurf ?? wall.surf, b.sideTint) : wall, ss = K.weather(sideH, b.seed + 40, 1.25);
  if (yn > .5) { g.set(wall.surf, wall.tint, { ao: .75 }); const [a, z] = X(0, .9); g.quad([a, 0, 0], [z, 0, 0], [z, yn, 0], [a, yn, 0], { uvo: [a, 0] }); }
  if (sideH > yn + .4) {
    const sd = b.sideWins || [], [a, z] = X(0, D); let y = yn; const sWin = { s: { ...PLAIN_SIDE, ...(b.sideWin || {}), wall: sw, trim } };
    for (let f = -2; f <= b.n; f++) { const f0 = f === -2 ? 0 : f === -1 ? y0 - fh : y0 + f * fh, f1 = f === b.n ? sideH : f === -2 ? y0 - fh : f0 + fh; if (f1 <= y + .05) continue; const ys = Math.max(y, f0); const wins = f1 - ys >= fh - .02 && f < b.n ? sd.filter(q => !(b.art || []).some(r => q > r.d0 - .7 && q < r.d1 + .7 && f0 + 2.6 > r.y0 && f0 + .7 < r.y1)) : [];
      K.storey(g, { x0: a, x1: z, y0: ys, fh: f1 - ys, sh: .85, bays: wins.map(d => ({ x: U(d), t: 's' })).sort((p, q) => p.x - q.x), win: sWin, wall: sw, shade: ss, seed: b.seed * 3 + f, lod, lit: b.litS ?? .14, uo: 3.1, onWindow: (w, i, yw) => { if (dr() < .18) K.acUnit(g, w.x, yw + .02, lod); } }); y = f1; }
    if (b.corner && (st.corn === 'metal' || st.corn === 'stone')) { p.push().translate(near < 0 ? 0 : Wd, 0, 0).rotateY(near * Math.PI / 2).translate(a - (dir > 0 ? .8 : 0), 0, 0); const LL = z - a + .8; st.corn === 'metal' ? K.corniceMetal(p, LL, H, { tint: st.cornT, surf: st.cornS ?? S.PAINTED_METAL, step: (st.step || 1.15) * 1.25, lod, proj: b.proj ?? .85, dentils: false }) : K.corniceStone(p, LL, H, { tint: st.cornT, lod }); p.pop(); }
    else g.set(S.CONCRETE, '#b3a893').box(a - .02, sideH, -.32, z + .02, sideH + .12, .06, { skip: '-z' });
    if (!lod && D > 6) { const q = U(D * .62); if (!(b.art || []).length && !sd.length) { g.set(sw.surf, K.shadeHex(sw.tint, .84), { ao: .9 }).box(q - .55, yn, 0, q + .55, sideH + 1.6, .34, { skip: '-z' }); g.set(S.CONCRETE, '#968c7c').box(q - .62, sideH + 1.6, -.1, q + .62, sideH + 1.74, .42); } if (b.stars !== false) { const n = Math.floor(D / 3); for (let f = 1; f < b.n; f += 2) { const ysr = y0 + f * fh - .1; if (ysr > yn + 1 && !(b.art || []).some(r => ysr > r.y0 - .3 && ysr < r.y1 + .3)) K.ironStars(g, Array.from({ length: n }, (_, i) => U(1.6 + i * 3)), ysr); } } if (dir < 0 || D > 10) K.drainPipe(g, U(1.0), yn, sideH - .5, { tint: '#5a5048', r: .06, head: false }); }
    for (const q of b.art || []) { const [p0, p1] = X(q.d0, q.d1); g.set(MURAL + (q.on ?? sw.surf), q.onTint ?? sw.tint, { emit: q.emit ?? .05 }).quad([p0, q.y0, .022], [p1, q.y0, .022], [p1, q.y1, .022], [p0, q.y1, .022], { uv: signUV(q.sign) }); if (q.frame && !lod) { g.set(S.STUCCO, q.frame); g.box(p0 - .14, q.y0 - .14, 0, p1 + .14, q.y0, .09, { skip: '-z' }); g.box(p0 - .14, q.y1, 0, p1 + .14, q.y1 + .14, .09, { skip: '-z' }); g.box(p0 - .14, q.y0, 0, p0, q.y1, .09, { skip: '-z' }); g.box(p1, q.y0, 0, p1 + .14, q.y1, .09, { skip: '-z' }); }
      if (q.lamps && !lod) { const n = q.lamps; for (let i = 0; i < n; i++) { const x = p0 + (i + .5) * (p1 - p0) / n; g.set(S.PAINTED_METAL, '#56605a', { rough: -.1 }); g.tube([[x, q.y1 + .25, 0], [x, q.y1 + .85, .25], [x, q.y1 + .9, .8], [x, q.y1 + .62, 1.02]], .034, 5); g.box(x - .09, q.y1 + .1, 0, x + .09, q.y1 + .4, .05, { skip: '-z' }); g.cyl([x, q.y1 + .28, 1.12], [x, q.y1 + .66, 1.02], .34, .09, 9, { caps: false }); g.set(S.PLAIN, '#fff0d0', { emit: 1.2 }).cyl([x, q.y1 + .66, 1.02], [x, q.y1 + .285, 1.12], .06, .325, 9, { caps: false }); g.set(S.LIGHT, '#ffdcae', { emit: 14 }).cyl([x, q.y1 + .3, 1.11], [x, q.y1 + .42, 1.08], .1, .07, 6);} } }
    b.sideExtra && b.sideExtra(T, { U, X, D, H, yn, sideH });
  }
  for (const q of [g, c]) if (q) q.pop(); for (const q of all) q.pop();
  return H + ch;
}
// Cheap mid-distance block: box with flush windows, for the gaps between houses. World space.
export function backBlock(g, x0, x1, k0, k1, H, { surf = SURF.BRICK_BROWN, tint = '#d8c4b4', seed = 1, fh = 3.3, step = 2.5, tower = 0, y = -7, trim = '#cdbd9f' } = {}) {
  const r = makeRng(seed + 9), shade = K.weather(H, seed, .8); const wall = (w) => { K.wallGrid(g.set(surf, tint), K.span(0, w, 7), K.span(0, H, 6), 0, tint, shade); g.set(S.WINDOW, r.pick(['#d8d0c0', '#4c463e', '#b9b2a2']), { ao: .8 }); for (let yy = 1.2; yy < H - 2; yy += fh) for (let q = 1.1; q < w - 1.4; q += step) { g.seed(r.int(0, 255)); g.quad([q, yy, .03], [q + 1.15, yy, .03], [q + 1.15, yy + 1.75, .03], [q, yy + 1.75, .03], { uv: [0, 0, 1, 1] }); } g.set(S.STONE_TRIM, trim); for (let yy = 1.2; yy < H - 2; yy += fh) for (let q = 1.1; q < w - 1.4; q += step) { g.quad([q - .14, yy + 1.75, .06], [q + 1.29, yy + 1.75, .06], [q + 1.29, yy + 2.03, .06], [q - .14, yy + 2.03, .06]); g.quad([q - .12, yy - .16, .1], [q + 1.27, yy - .16, .1], [q + 1.27, yy, .1], [q - .12, yy, .1]); g.quad([q - .12, yy, .1], [q + 1.27, yy, .1], [q + 1.27, yy, 0], [q - .12, yy, 0]); } for (const yy of [fh * 1.0 + .45, H - fh * 1.15]) g.box(0, yy, 0, w, yy + .24, .14, { skip: '-z' }); g.box(0, H - 1.1, 0, w, H - .85, .16, { skip: '-z' }).box(0, H - .5, 0, w, H - .1, .4, { skip: '-z' }); for (let q = .4; q < w; q += 1.25) g.box(q - .12, H - .9, .1, q + .12, H - .45, .34, { skip: '-z' }); g.set(S.CONCRETE, '#a79c8a').box(-.15, H - .1, -.4, w + .15, H + .35, .25); };
  g.push().translate(x0, y, -k0); wall(x1 - x0); g.pop(); if (x0 > 0) { g.push().translate(x0, y, -k1).rotateY(-Math.PI / 2); wall(k1 - k0); g.pop(); } else { g.push().translate(x1, y, -k0).rotateY(Math.PI / 2); wall(k1 - k0); g.pop(); }
  g.set(S.ROOF_TAR, '#857d74').quad([x0, y + H, -k0], [x1, y + H, -k0], [x1, y + H, -k1], [x0, y + H, -k1]); if (tower) K.waterTower(g, (x0 + x1) / 2, y + H, -k0 - 4, tower, seed, true); g.set(S.STUCCO, '#a39684').box(x0 + 2, y + H, -k0 - 9, x0 + 5.5, y + H + 3, -k0 - 5, { skip: '-y' });
}
