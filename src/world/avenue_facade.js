// Parametric stone / cast-iron / brick facades with real relief: recessed windows, arches, hoods, pilasters, cornices.
// Facade frame: x = 0..W left to right seen from the street, y up, wall plane z = 0, street side = +z.
import { SURF } from '../gfx/surf_ids.js';
import { makeRng } from '../util.js';

const ST = (g, s, t, ao = 1, o) => g.set(s, t, { ao, ...o });
export const archPts = (cx, cy, r, n, k = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * k]; });

// moulding: profile [[z, y], ...] bottom to top swept along x, with end caps
export function mold(g, x0, x1, prof, ao = [1, 1]) {
  const n = prof.length; for (let i = 0; i < n - 1; i++) { const p = prof[i], q = prof[i + 1], A = ao[0] + (ao[1] - ao[0]) * i / (n - 1); const down = q[1] - p[1] < .01 && q[0] > p[0] ? .55 : 1; g.quad([x0, p[1], p[0]], [x1, p[1], p[0]], [x1, q[1], q[0]], [x0, q[1], q[0]], { uvo: [x0, p[1]], ao: [A * down, A * down, A * down, A * down] }); }
  for (const [x, s] of [[x0, -1], [x1, 1]]) { const c = prof.map(([z, y]) => g.v(x, y, z, s, 0, 0, z, y)); const b = g.v(x, prof[0][1], 0, s, 0, 0, 0, prof[0][1]); for (let i = 0; i < n - 1; i++) s > 0 ? g.tri(b, c[i], c[i + 1]) : g.tri(b, c[i + 1], c[i]); }
}

// one wall cell x0..x1, y0..y1 with an opening. o: ow, oh, sill, arch ('round'|'seg'|0), depth, n (sashes), hood, sillBox
export function cell(g, x0, x1, y0, y1, o, m, r) {
  const cx = (x0 + x1) / 2, ow = Math.min(o.ow, x1 - x0 - .1), a = cx - ow / 2, b = cx + ow / 2, s = y0 + o.sill, d = o.depth ?? .3, R = ow / 2, flat = o.flat; let t = s + o.oh; const wall = (ao = 1) => ST(g, m.wall, m.tint, ao, { seed: 0 }), trim = (ao = 1) => ST(g, m.trimS, m.trim, ao);
  const zoff = o.z || 0, Q = (p0, p1, q0, q1, z = zoff, ao) => g.quad([p0, q0, z], [p1, q0, z], [p1, q1, z], [p0, q1, z], { uvo: [p0, q0], ao });
  wall(); Q(x0, a, y0, y1); Q(b, x1, y0, y1); if (o.sill > .02) Q(a, b, y0, s);
  if (o.arch) { const k = o.arch === 'seg' ? .32 : 1, ys = t - R * k, P = archPts(cx, ys, R, o.arch === 'seg' ? 5 : 8, k); wall(); for (let i = 0; i < P.length - 1; i++) g.quad([P[i][0], P[i][1], zoff], [P[i + 1][0], P[i + 1][1], zoff], [P[i + 1][0], y1, zoff], [P[i][0], y1, zoff], { uv: [P[i][0], P[i][1], P[i + 1][0], y1] });
    if (!flat) { wall(.45); for (let i = 0; i < P.length - 1; i++) g.quad([P[i + 1][0], P[i + 1][1], zoff], [P[i][0], P[i][1], zoff], [P[i][0], P[i][1], zoff - d], [P[i + 1][0], P[i + 1][1], zoff - d]);
      if (o.hood) { trim(); const e = .06 + zoff, w = o.ring ?? .2, O = archPts(cx, ys, R + w, P.length - 1, (R * k + w) / (R + w)); for (let i = 0; i < P.length - 1; i++) { g.quad([P[i][0], P[i][1], e], [P[i + 1][0], P[i + 1][1], e], [O[i + 1][0], O[i + 1][1], e], [O[i][0], O[i][1], e]); g.quad([O[i][0], O[i][1], e], [O[i + 1][0], O[i + 1][1], e], [O[i + 1][0], O[i + 1][1], zoff], [O[i][0], O[i][1], zoff]); } g.box(cx - .13, ys + R * k - .06, zoff, cx + .13, ys + R * k + w + .1, zoff + .16, { skip: '-z' }); } }
    if (!flat) { wall(.5); g.quad([a, s, zoff], [a, s, zoff - d], [a, ys, zoff - d], [a, ys, zoff]).quad([b, s, zoff - d], [b, s, zoff], [b, ys, zoff], [b, ys, zoff - d]); }
  } else { Q(a, b, t, y1); if (!flat) { wall(.5); g.quad([a, s, zoff], [a, s, zoff - d], [a, t, zoff - d], [a, t, zoff]).quad([b, s, zoff - d], [b, s, zoff], [b, t, zoff], [b, t, zoff - d]); wall(.28).quad([a, t, zoff - d], [b, t, zoff - d], [b, t, zoff], [a, t, zoff]); } }
  if (!flat) { trim(.8); g.quad([a, s, zoff], [b, s, zoff], [b, s, zoff - d], [a, s, zoff - d]); }
  if (o.open) return;
  // glazing
  const zg = flat ? zoff + .012 : zoff - d + .02, n = o.n || 1; for (let i = 0; i < n; i++) { const p = a + ow * i / n, q = a + ow * (i + 1) / n; g.set(SURF.WINDOW, m.frame, { ao: m.gao ?? (flat ? .7 : .8), seed: r.int(0, 255) }).quad([p, s, zg], [q, s, zg], [q, t, zg], [p, t, zg], { uv: [0, 0, 1, 1] }); if (i && !flat) { trim(.7); g.box(p - .07, s, zg, p + .07, t, zg + .12, { skip: '-z-y+y' }); } }
  if (flat) return;
  if (o.sillBox !== false) { trim(); g.box(a - .1, s - .13, zoff, b + .1, s, zoff + .13, { skip: '-z' }); }
  if (!o.arch && o.hood === 'flat') { trim(); g.box(a - .14, t + .02, zoff, b + .14, t + .24, zoff + .07, { skip: '-z' }).box(a - .2, t + .24, zoff, b + .2, t + .33, zoff + .17, { skip: '-z' }); }
  if (!o.arch && o.hood === 'ped') { trim(); g.box(a - .22, t + .06, zoff, b + .22, t + .2, zoff + .18, { skip: '-z' }); const z = zoff + .16; g.quad([a - .22, t + .2, z], [b + .22, t + .2, z], [cx, t + .62, z], [cx, t + .62, z]); g.quad([a - .24, t + .2, z + .05], [cx, t + .66, z + .05], [cx, t + .66, zoff], [a - .24, t + .2, zoff]).quad([cx, t + .66, z + .05], [b + .24, t + .2, z + .05], [b + .24, t + .2, zoff], [cx, t + .66, zoff]); g.box(a - .16, t - .2, zoff, a - .02, t + .06, zoff + .12, { skip: '-z' }).box(b + .02, t - .2, zoff, b + .16, t + .06, zoff + .12, { skip: '-z' }); }
  if (!o.arch && o.hood === 'lintel') { trim(); g.box(a - .16, t, zoff, b + .16, t + .28, zoff + .035, { skip: '-z' }).box(cx - .1, t - .02, zoff, cx + .1, t + .34, zoff + .08, { skip: '-z' }); }
}

// engaged round / flat column with base and capital
const column = (g, x, y0, y1, z, w, m, round) => { ST(g, m.trimS, m.trim); if (round) { g.push().translate(0, 0, z); const n = 6, R = w / 2; for (let i = 0; i < n; i++) { const a = Math.PI * (1 - i / n), b = Math.PI * (1 - (i + 1) / n), A = [x + Math.cos(a) * R, Math.sin(a) * R], B = [x + Math.cos(b) * R, Math.sin(b) * R]; const i0 = g.v(A[0], y0 + .3, A[1], Math.cos(a), 0, Math.sin(a), A[0], y0), i1 = g.v(B[0], y0 + .3, B[1], Math.cos(b), 0, Math.sin(b), B[0], y0), i2 = g.v(B[0], y1 - .32, B[1], Math.cos(b), 0, Math.sin(b), B[0], y1), i3 = g.v(A[0], y1 - .32, A[1], Math.cos(a), 0, Math.sin(a), A[0], y1); g.tri(i0, i1, i2).tri(i0, i2, i3); } g.pop(); } else g.box(x - w / 2, y0 + .3, z - .02, x + w / 2, y1 - .32, z + .16, { skip: '-z-y+y' });
  g.box(x - w * .62, y0, z - .02, x + w * .62, y0 + .3, z + .24, { skip: '-z-y' }).box(x - w * .6, y1 - .32, z - .02, x + w * .6, y1 - .14, z + .22, { skip: '-z' }).box(x - w * .72, y1 - .14, z - .02, x + w * .72, y1, z + .3, { skip: '-z+y' }); };

export const CORNICES = {
  big: y => [[.0, y - 1.5], [.1, y - 1.5], [.1, y - 1.15], [.22, y - 1.1], [.22, y - .75], [.95, y - .7], [.98, y - .4], [1.12, y - .3], [1.2, y], [0, y + .06]],
  med: y => [[0, y - 1], [.08, y - 1], [.08, y - .65], [.2, y - .6], [.62, y - .5], [.66, y - .24], [.78, y], [0, y + .05]],
  belt: y => [[0, y - .3], [.1, y - .28], [.12, y - .12], [.24, y - .08], [.24, y + .02], [0, y + .08]],
};
export function cornice(g, x0, x1, y, m, kind = 'big', step = .72) {
  ST(g, m.trimS, m.cor || m.trim); mold(g, x0 - (kind === 'belt' ? 0 : .15), x1 + (kind === 'belt' ? 0 : .15), CORNICES[kind](y)); if (kind === 'belt') return; const [zo, yb, h] = kind === 'big' ? [.86, y - .7, .42] : [.52, y - .5, .3];
  const n = Math.max(2, Math.round((x1 - x0) / step)); ST(g, m.trimS, m.cor || m.trim, .8); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; g.box(x - .1, yb - h, .1, x + .1, yb, zo, { skip: '-z+y' }); }
}

// spec: { W, y, bays, floors:[{h, ...cell, pil, belt}], m:{wall,tint,trimS,trim,frame,cor}, cornice, quoins, pilasters:[from,to,round] , detail:false -> flat windows }
export function facade(g, spec, r) {
  const { W, y = 0, floors, m } = spec, edge = spec.edge ?? .5, bw = (W - edge * 2) / spec.bays; let Y = y; const lv = [Y]; for (const f of floors) lv.push(Y += f.h); 
  floors.forEach((f, k) => { const y0 = lv[k], y1 = lv[k + 1];
    if (f.shop) { shopfront(g, W, y0, y1, spec, r, f); return; }
    if (f.blank) { ST(g, m.wall, m.tint).quad([0, y0, 0], [W, y0, 0], [W, y1, 0], [0, y1, 0], { uvo: [0, y0] }); return; }
    if (edge > 0) { ST(g, m.wall, m.tint); g.quad([0, y0, 0], [edge, y0, 0], [edge, y1, 0], [0, y1, 0], { uvo: [0, y0] }).quad([W - edge, y0, 0], [W, y0, 0], [W, y1, 0], [W - edge, y1, 0], { uvo: [W - edge, y0] }); }
    for (let i = 0; i < spec.bays; i++) cell(g, edge + bw * i, edge + bw * (i + 1), y0, y1, f.alt && i & 1 ? { ...f, hood: f.alt } : f, m, r);
    if (f.belt) cornice(g, 0, W, y1, m, 'belt'); if (f.cols && !f.flat) for (let i = 0; i <= spec.bays; i++) column(g, edge + bw * i, y0 + (f.belt ? .0 : 0), y1 - (f.belt ? .3 : 0), 0, f.cols, m, f.round);
  });
  for (const p of spec.pil || []) { const a = lv[p.from], b = lv[p.to]; for (let i = 0; i <= spec.bays; i++) if (!p.skip || i % p.skip === 0) column(g, edge + bw * i, a, b - .3, 0, p.w ?? .5, m, p.round); }
  if (spec.quoins) { ST(g, m.trimS, m.trim); for (let q = lv[1]; q < Y - 1.6; q += .62) for (const s of [0, 1]) { const w = (Math.round((q - lv[1]) / .62) & 1) ? .42 : .7; s ? g.box(W - w, q + .03, 0, W + .05, q + .58, .06, { skip: '-z' }) : g.box(-.05, q + .03, 0, w, q + .58, .06, { skip: '-z' }); } }
  if (spec.cornice) cornice(g, 0, W, Y + (spec.cornice === 'big' ? .9 : .5), m, spec.cornice); return Y;
}

// glazed shop floor with piers, transom sign band and awnings
export function shopfront(g, W, y0, y1, spec, r, f) {
  const m = spec.m, n = f.n || Math.max(1, Math.round(W / 5.2)), w = W / n, pal = f.awn || ['#2c5a40', '#7a1f1c', '#e07b12', '#23355c', '#d8c9a4']; const zt = y0 + 3.1;
  ST(g, m.trimS, m.trim, .95); for (let i = 0; i <= n; i++) g.box(Math.max(0, w * i - .28), y0, -.4, Math.min(W, w * i + .28), y1, .1, { skip: '-z-y', aoY: [.6, 1] }); g.box(0, zt + .75, -.4, W, y1, .04, { skip: '-z-y' });
  for (let i = 0; i < n; i++) { const a = w * i + .28, b = w * (i + 1) - .28; const L = f.warm ? r.pick(['#ffc98a', '#ffdcae', '#ffe6c4', '#ffd29a']) : '#ffd9a8'; const dc = r.pick(['#1c2a24', '#2a1c16', '#15181c', '#3a2418']);
    ST(g, SURF.PAINTED_METAL, dc, .8).box(a, y0, -.36, b, y0 + .5, -.05, { skip: '-z-y', aoY: [.5, 1] }).box(a, zt, -.36, b, zt + .75, .02, { skip: '-z' }); const nm = Math.max(1, Math.round((b - a) / 3.4)); for (let k = 0; k < nm; k++) { const p = a + (b - a) * k / nm, q = a + (b - a) * (k + 1) / nm; g.set(SURF.SHOPFRONT, L, { seed: r.int(0, 255) }).quad([p, y0 + .5, -.22], [q, y0 + .5, -.22], [q, zt, -.22], [p, zt, -.22], { uv: [0, 0, 1, 1] }); }
    if (f.signs) { const s = f.signs[(i + (f.sOff || 0)) % f.signs.length]; if (s) { const sw = Math.min(b - a - .2, .62 * s.asp), cx = (a + b) / 2; g.set(SURF.SIGN, '#fff', { emit: s.emit ?? .9 }).quad([cx - sw / 2, zt + .07, .05], [cx + sw / 2, zt + .07, .05], [cx + sw / 2, zt + .69, .05], [cx - sw / 2, zt + .69, .05], { uv: s.uv }); } }
    if (f.awnings !== false && r.chance(f.awnP ?? .6)) awning(g, a, b, zt + .02, .02, 1.5, r.pick(pal), r.chance(.6) ? '#efe6d2' : null); }
  if (f.belt !== false) cornice(g, 0, W, y1, m, 'belt');
}
export function awning(g, a, b, y, z, out, c0, c1) { const n = c1 ? Math.max(2, Math.round((b - a) / .5)) : 1; for (let i = 0; i < n; i++) { const p = a + (b - a) * i / n, q = a + (b - a) * (i + 1) / n; g.set(SURF.FABRIC, c1 && i & 1 ? c1 : c0).quad([p, y - .85, z + out], [q, y - .85, z + out], [q, y, z], [p, y, z]).quad([p, y - 1.08, z + out], [q, y - 1.08, z + out], [q, y - .85, z + out], [p, y - .85, z + out]); g.ao(.4).quad([q, y - .85, z + out - .01], [p, y - .85, z + out - .01], [p, y - .02, z], [q, y - .02, z]); } }

// ---- roof objects (model space y up from the roof slab) -------------------------------------------------------
export function waterTank(g, x, y, z, s = 1) {
  g.push().translate(x, y, z).scale(s); ST(g, SURF.PAINTED_METAL, '#2c2a28'); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 1.25 - .07, 0, b * 1.25 - .07, a * 1.25 + .07, 2.6, b * 1.25 + .07, { skip: '-y+y' }); g.box(-1.5, 2.45, -1.5, 1.5, 2.65, 1.5); for (const a of [-1, 1]) g.cyl([-1.25, .1, a * 1.25], [1.25, 2.4, a * 1.25], .035, .035, 3, { caps: false }).cyl([a * 1.25, .1, 1.25], [a * 1.25, 2.4, -1.25], .035, .035, 3, { caps: false });
  ST(g, SURF.WOOD_PLANK, '#a98a68').cyl([0, 2.65, 0], [0, 5.9, 0], 1.6, 1.55, 14, { caps: false }); ST(g, SURF.PAINTED_METAL, '#1f1e1d'); for (const h of [3, 3.8, 4.7, 5.5]) g.cyl([0, h, 0], [0, h + .07, 0], 1.63, 1.63, 14, { caps: false }); ST(g, SURF.ROOF_TAR, '#8a7f74').cyl([0, 5.85, 0], [0, 7.1, 0], 1.78, .06, 14, { caps: false }); g.pop();
}
export function roofStuff(g, x0, x1, z0, z1, y, r, tank) { // bulkheads, vents, tank on a roof rectangle
  ST(g, SURF.ROOF_TAR, '#9a938a').quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]); const X = () => r.range(x0 + 2, x1 - 2), Z = () => r.range(z0 + 2, z1 - 2); ST(g, SURF.BRICK_BROWN, '#cbb'); { const a = X(), b = Z(); g.box(a - 1.6, y, b - 2, a + 1.6, y + 2.8, b + 2, { skip: '-y' }); } ST(g, SURF.PAINTED_METAL, '#9a9d9c'); for (let i = 0; i < 3; i++) { const a = X(), b = Z(); g.box(a - .8, y, b - .6, a + .8, y + 1.1, b + .6, { skip: '-y' }); } if (tank) waterTank(g, X(), y, Z(), r.range(.9, 1.25));
}

// ---- complete building in the facade frame: front at z = 0, body behind (z < 0) ----------------------------------
// sides: 'l'/'r' value: null (hidden), 'plain', or a facade spec override
export function building(g, spec, r) {
  const { W, D, y = -7 } = spec; const top = facade(g, spec, r), m = spec.m, par = spec.cornice ? (spec.cornice === 'big' ? 1 : .6) : .8; const sm = spec.side || m;
  for (const s of ['l', 'r']) { const v = spec[s]; if (!v) continue; g.push(); s === 'l' ? g.rotateY(-Math.PI / 2).translate(-D, 0, 0) : g.translate(W, 0, 0).rotateY(Math.PI / 2); // both frames look outwards with x running 0..D
    if (v === 'plain') { ST(g, sm.sideS ?? SURF.BRICK_BROWN, sm.sideT ?? '#d8c8b8', 1).quad([0, y, 0], [D, y, 0], [D, top + par, 0], [0, top + par, 0], { uvo: [0, y], ao: [.6, .6, 1, 1] }); for (let i = 0; i < 3; i++) for (let k = 0; k < Math.floor((top - y - 14) / 3.8); k++) if (r.chance(.45)) { const x = D * (i + .7) / 3.4, yy = top - 3 - k * 3.8; g.set(SURF.WINDOW, m.frame, { seed: r.int(0, 255) }).quad([x, yy, .015], [x + 1.1, yy, .015], [x + 1.1, yy + 1.8, .015], [x, yy + 1.8, .015], { uv: [0, 0, 1, 1] }); } }
    else { const bays = Math.max(1, Math.round((D - 1) / ((W - 1) / spec.bays))); facade(g, { ...spec, W: D, bays, ...(typeof v === 'object' ? v : {}) }, r); }
    g.pop(); }
  // parapet back faces + roof
  ST(g, SURF.BRICK_BROWN, '#cfc0b0', .8); g.box(0, top, -.3, W, top + par, 0, { skip: '-y+z' }); if (!spec.noRoof) roofStuff(g, .2, W - .2, -D, -.3, top + .05, r, spec.tank); return top;
}

export function fireEscape(g, x, w, ys, m = '#1d1f1e') { // balconies at heights ys with zig-zag stairs
  ST(g, SURF.PAINTED_METAL, m, .85); const d = 1.05; ys.forEach((y, i) => { g.box(x, y - .05, 0, x + w, y, d); for (const yy of [.5, 1]) g.box(x, y + yy - .02, d - .03, x + w, y + yy + .02, d).box(x, y + yy - .02, 0, x + .03, y + yy + .02, d).box(x + w - .03, y + yy - .02, 0, x + w, y + yy + .02, d); for (let k = 0; k <= w / .32; k++) g.box(x + k * .32 - .008, y, d - .02, x + k * .32 + .008, y + 1, d - .004, { skip: '-y+y-z' });
    if (i < ys.length - 1) { const y2 = ys[i + 1], dir = i & 1, a = dir ? x + w - .6 : x + .6, b = dir ? x + .9 : x + w - .9; for (const z of [.5, .95]) g.cyl([a, y, z], [b, y2, z], .035, .035, 4, { caps: false }).cyl([a, y + .85, z], [b, y2 + .85, z], .018, .018, 3, { caps: false }); const n = 10; for (let k = 1; k < n; k++) { const t = k / n; g.box(a + (b - a) * t - .11, y + (y2 - y) * t - .015, .5, a + (b - a) * t + .11, y + (y2 - y) * t + .015, .95); } } });
}
export function flagPole(g, gf, x, y, uv, r, { L = 3.6, w = 2.5, h = 1.55, tilt = .62, flip = false } = {}) { // angled pole on the wall; the cloth goes into gf (double sided, waves in the foliage material)
  const c = Math.cos(tilt), s = Math.sin(tilt); ST(g, SURF.PAINTED_METAL, '#cfc6b0').cyl([x, y, 0], [x, y + L * s, L * c], .045, .03, 6); g.set(SURF.GOLD, '#fff').sphere(x, y + L * s + .06, L * c, .09, 6, 5); ST(g, SURF.PAINTED_METAL, '#222').box(x - .12, y - .3, 0, x + .12, y + .12, .12);
  // cloth hangs from the outer part of the pole, folds sag towards the ground
  const n = 7, k = 3, ph = r() * 6, pt = (u, v) => { const q = L * (.96 - u * w / L), sag = u * u * .0; const fold = Math.sin(u * 7 + ph + v * 1.2) * .11 * (.25 + v); return [x + fold + (v * .22) * Math.sin(ph), y + q * s - v * h - sag, q * c - v * .12]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = pt(i / n, (j + 1) / k), b = pt((i + 1) / n, (j + 1) / k), cc = pt((i + 1) / n, j / k), d = pt(i / n, j / k); const U = t => uv[0] + (uv[2] - uv[0]) * (flip ? 1 - t : t), V = t => uv[3] + (uv[1] - uv[3]) * t; gf.set(SURF.SIGN, '#fff', { ao: 1 }).quad(a, b, cc, d, { uv: [U(i / n), V((j + 1) / k), U((i + 1) / n), V(j / k)], ao: [(j + 1) / k, (j + 1) / k, j / k, j / k] }); }
}
