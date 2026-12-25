// Parametric stone / cast-iron / brick facades with real relief: recessed windows, arches, hoods, pilasters, cornices.
// Facade frame: x = 0..W left to right seen from the street, y up, wall plane z = 0, street side = +z.
import { SURF } from '../gfx/surf_ids.js';
import { makeRng } from '../util.js';

const ST = (g, s, t, ao = 1, o) => g.set(s, t, { ao, ...o });

// Window casting: the WINDOW shader derives room, lamp and blinds from the 8-bit seed. The same hash here sorts the seeds, so a facade can ask for
// lit rooms, pale blinds, drapes or plain dark glass that mirrors the sky. rough = lamp level (read by the avenue material only).
const fr = x => x - Math.floor(x), h32 = (x, y) => { let a = fr(x * .1031), b = fr(y * .1030), c = fr(x * .0973); const d = a * (b + 33.33) + b * (a + 33.33) + c * (c + 33.33); a += d; b += d; c += d; return [fr((a + b) * c), fr((a + c) * b), fr((b + c) * a)]; };
const CAST = { lit: [], blind: [], drape: [], dark: [] }; for (let k = 0; k < 256; k++) { const A = h32(k + .5, 3.7), B = h32(k + .5, 41.3); (A[1] > .7 ? CAST.lit : B[0] > .58 && B[0] < .9 ? CAST.blind : B[0] < .58 ? CAST.drape : CAST.dark).push(k); }
export function windowOf(g, m, r, ao) { const q = r(), lit = m.lit ?? .2, k = q < lit ? 'lit' : q < lit + (m.blind ?? .3) ? 'blind' : q < lit + (m.blind ?? .3) + .2 ? 'dark' : 'drape', a = r(); return g.set(SURF.WINDOW, m.frame, { ao, seed: r.pick(CAST[k]), rough: k === 'lit' ? Math.min(.99, (m.lamp ?? 1) * (.25 + 1.1 * a * a) - 1) : 0 }); }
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
  const zg = flat ? zoff + .012 : zoff - d + .02, n = o.n || 1; for (let i = 0; i < n; i++) { const p = a + ow * i / n, q = a + ow * (i + 1) / n; windowOf(g, m, r, m.gao ?? (flat ? .7 : .8)).quad([p, s, zg], [q, s, zg], [q, t, zg], [p, t, zg], { uv: [0, 0, 1, 1] }); if (i && !flat) { trim(.7); g.box(p - .07, s, zg, p + .07, t, zg + .12, { skip: '-z-y+y' }); } }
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
    if (f.blank) { ST(g, f.m?.wall ?? m.wall, f.m?.tint ?? m.tint).quad([0, y0, 0], [W, y0, 0], [W, y1, 0], [0, y1, 0], { uvo: [0, y0] }); return; }
    if (edge > 0) { ST(g, f.m?.wall ?? m.wall, f.m?.tint ?? m.tint); g.quad([0, y0, 0], [edge, y0, 0], [edge, y1, 0], [0, y1, 0], { uvo: [0, y0] }).quad([W - edge, y0, 0], [W, y0, 0], [W, y1, 0], [W - edge, y1, 0], { uvo: [W - edge, y0] }); }
    for (let i = 0; i < spec.bays; i++) { const a = edge + bw * i, b = a + bw; if ((f.omit || spec.omit)?.includes(i)) ST(g, f.m?.wall ?? m.wall, f.m?.tint ?? m.tint, .9, { seed: 0 }).quad([a, y0, 0], [b, y0, 0], [b, y1, 0], [a, y1, 0], { uvo: [a, y0] }); else cell(g, a, b, y0, y1, f.alt && i & 1 ? { ...f, hood: f.alt } : f, f.m ? { ...m, ...f.m } : m, r); }
    if (f.belt) cornice(g, 0, W, y1, m, 'belt'); if (f.cols && !f.flat) for (let i = 0; i <= spec.bays; i++) column(g, edge + bw * i, y0 + (f.belt ? .0 : 0), y1 - (f.belt ? .3 : 0), 0, f.cols, m, f.round);
  });
  for (const p of spec.pil || []) { const a = lv[p.from], b = lv[p.to]; for (let i = 0; i <= spec.bays; i++) if (!p.skip || i % p.skip === 0) column(g, edge + bw * i, a, b - .3, 0, p.w ?? .5, m, p.round); }
  if (spec.quoins) { ST(g, m.trimS, m.trim); for (let q = lv[1]; q < Y - 1.6; q += .62) for (const s of [0, 1]) { const w = (Math.round((q - lv[1]) / .62) & 1) ? .42 : .7; s ? g.box(W - w, q + .03, 0, W + .05, q + .58, .06, { skip: '-z' }) : g.box(-.05, q + .03, 0, w, q + .58, .06, { skip: '-z' }); } }
  if (spec.cornice) cornice(g, 0, W, Y + (spec.cornice === 'big' ? .9 : .5), m, spec.cornice); return Y;
}

// glazed shop floor with piers, transom sign band and awnings
export function shopfront(g, W, y0, y1, spec, r, f) {
  const m = spec.m, n = f.n || Math.max(1, Math.round(W / 5.2)), w = W / n, pal = f.awn || ['#2c5a40', '#7a1f1c', '#e07b12', '#23355c', '#d8c9a4']; const zt = y0 + (f.zt ?? 3.1);
  ST(g, m.trimS, m.trim, .95); for (let i = 0; i <= n; i++) g.box(Math.max(0, w * i - .28), y0, -.4, Math.min(W, w * i + .28), y1, .1, { skip: '-z-y', aoY: [.6, 1] }); g.box(0, zt + .75, -.4, W, y1, .04, { skip: '-z-y' });
  for (let i = 0; i < n; i++) { const a = w * i + .28, b = w * (i + 1) - .28; const L = f.warm ? r.pick(['#ffc98a', '#ffdcae', '#ffe6c4', '#ffd29a']) : '#ffd9a8'; const dc = r.pick(['#1c2a24', '#2a1c16', '#15181c', '#3a2418']);
    ST(g, SURF.PAINTED_METAL, dc, .8).box(a, y0, -.36, b, y0 + .5, -.05, { skip: '-z-y', aoY: [.5, 1] }).box(a, zt, -.36, b, zt + .75, .02, { skip: '-z' }); const nm = Math.max(1, Math.round((b - a) / 3.4)); for (let k = 0; k < nm; k++) { const p = a + (b - a) * k / nm, q = a + (b - a) * (k + 1) / nm; g.set(SURF.SHOPFRONT, L, { seed: r.int(0, 255) }).quad([p, y0 + .5, -.22], [q, y0 + .5, -.22], [q, zt, -.22], [p, zt, -.22], { uv: [0, 0, 1, 1] }); }
    if (f.signs) { const s = f.signs[(i + (f.sOff || 0)) % f.signs.length]; if (s) { const sw = Math.min(b - a - .2, .62 * s.asp), cx = (a + b) / 2; g.set(SURF.SIGN, '#fff', { emit: s.emit ?? .9 }).quad([cx - sw / 2, zt + .07, .05], [cx + sw / 2, zt + .07, .05], [cx + sw / 2, zt + .69, .05], [cx - sw / 2, zt + .69, .05], { uv: s.uv }); } }
    if (f.awnings !== false && r.chance(f.awnP ?? .6)) awning(g, a, b, zt + .02, .02, 1.5, r.pick(pal), r.chance(.6) ? '#efe6d2' : null); }
  if (f.belt !== false) cornice(g, 0, W, y1, m, 'belt');
}
// stack of projecting bay windows: canted plan, moulded sills, panelled spandrels, bracketed foot and a copper roof. ys = floor levels, c = joinery colour
export function bayStack(g, cx, w, ys, h, m, r, { d = 1.35, c = '#4f7a66', c2 = '#3f6655', surf = SURF.PAINTED_METAL } = {}) {
  const a = w / 2, b = a - d * .62, P = [[-a, 0], [-b, d], [b, d], [a, 0]], F = P.slice(0, 3).map((p, i) => { const q = P[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { p, q, l, ry: Math.atan2(-(q[1] - p[1]), q[0] - p[0]) }; }); const jm = { ...m, frame: m.bayFrame || '#cfd3c4' };
  const each = fn => { for (const f of F) { g.push().translate(cx + f.p[0], 0, f.p[1]).rotateY(f.ry); fn(f); g.pop(); } }, ring = (y0, y1, o0, o1, ao = 1) => { const O = o => [[-a - o, 0], [-b - o * .5, d + o], [b + o * .5, d + o], [a + o, 0]], A = O(o0), B = O(o1); g.ao(ao); for (let i = 0; i < 3; i++) g.quad([cx + A[i][0], y0, A[i][1]], [cx + A[i + 1][0], y0, A[i + 1][1]], [cx + B[i + 1][0], y1, B[i + 1][1]], [cx + B[i][0], y1, B[i][1]]); };
  ys.forEach((y, k) => { const sp = .92, wh = Math.min(2.05, h - 1.5), t = y + sp + wh;
    each(({ l }) => { const e = .13; g.set(surf, c, { ao: .95 }).quad([0, y, 0], [l, y, 0], [l, y + sp, 0], [0, y + sp, 0]).quad([0, y + sp, 0], [e, y + sp, 0], [e, t, 0], [0, t, 0]).quad([l - e, y + sp, 0], [l, y + sp, 0], [l, t, 0], [l - e, t, 0]).quad([0, t, 0], [l, t, 0], [l, y + h, 0], [0, y + h, 0]);
      const n = l > 1.9 ? 2 : 1, bw = (l - e * 2) / n; for (let i = 0; i < n; i++) { const p = e + bw * i, q = p + bw; windowOf(g, jm, r, .85).quad([p, y + sp, -.02], [q, y + sp, -.02], [q, t, -.02], [p, t, -.02], { uv: [0, 0, 1, 1] }); if (i) g.set(surf, c).box(p - .06, y + sp, -.02, p + .06, t, .06, { skip: '-z-y+y' });
        g.set(surf, c2, { ao: .7 }).quad([p + .14, y + .2, .012], [q - .14, y + .2, .012], [q - .14, y + sp - .2, .012], [p + .14, y + sp - .2, .012]); g.set(surf, c).box(p + .12, y + sp - .2, 0, q - .12, y + sp - .15, .05, { skip: '-z' }).box(p + .12, y + .15, 0, q - .12, y + .2, .05, { skip: '-z' }); } });
    g.set(surf, c); ring(y + sp - .1, y + sp - .04, 0, .1, .6); ring(y + sp - .04, y + sp + .02, .1, .1); ring(y + sp + .02, y + sp + .03, .1, 0); ring(t + .12, t + .3, .02, .16, .7); ring(t + .3, t + .42, .16, .16); ring(t + .42, t + .5, .16, 0); });
  const y0 = ys[0], y1 = ys[ys.length - 1] + h; g.set(surf, c); for (let i = 0; i < 4; i++) { const p = [-1.25, -.8, -.4, -.14, 0], o = [1.3, .9, .5, .18, 0]; ring(y0 + p[i], y0 + p[i + 1], -d * o[i] * .72, -d * o[i + 1] * .72, .42 + .1 * i); }
  ring(y1, y1 + .16, 0, .22, .7); ring(y1 + .16, y1 + .4, .22, .26); g.set(SURF.COPPER_PATINA, m.cap || '#cfe0d6'); const R = [[-a - .26, 0], [-b - .13, d + .26], [b + .13, d + .26], [a + .26, 0]]; for (let i = 0; i < 3; i++) g.quad([cx + R[i][0], y1 + .4, R[i][1]], [cx + R[i + 1][0], y1 + .4, R[i + 1][1]], [cx + R[i + 1][0] * .3, y1 + 1.5, .01], [cx + R[i][0] * .3, y1 + 1.5, .01]);
}
// blade sign: lit box on two brackets, readable from both sides. x = position along the facade
export function blade(g, x, y0, y1, w, uv, { emit = 2.4, frame = '#2a1c14', gap = .5 } = {}) { const t = .13, a = gap, b = gap + w; g.set(SURF.PAINTED_METAL, frame).box(x - t, y0 - .1, a - .08, x + t, y1 + .1, b + .08, { skip: '+x-x' }); for (const s of [1, -1]) { const X = x + s * t; g.set(SURF.PAINTED_METAL, frame); const q = (z0, z1, p, q2, e = 0) => s > 0 ? g.quad([X + e, p, z1], [X + e, p, z0], [X + e, q2, z0], [X + e, q2, z1]) : g.quad([X - e, p, z0], [X - e, p, z1], [X - e, q2, z1], [X - e, q2, z0]); q(a - .08, b + .08, y0 - .1, y1 + .1); g.set(SURF.SIGN, '#fff', { emit }); s > 0 ? g.quad([X + .01, y0, b], [X + .01, y0, a], [X + .01, y1, a], [X + .01, y1, b], { uv }) : g.quad([X - .01, y0, a], [X - .01, y0, b], [X - .01, y1, b], [X - .01, y1, a], { uv }); } g.set(SURF.PAINTED_METAL, frame).box(x - .04, y0 + (y1 - y0) * .12, 0, x + .04, y0 + (y1 - y0) * .12 + .1, gap).box(x - .04, y1 - (y1 - y0) * .1, 0, x + .04, y1 - (y1 - y0) * .1 + .1, gap); }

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
    if (v === 'plain') { ST(g, sm.sideS ?? SURF.BRICK_BROWN, sm.sideT ?? '#d8c8b8', 1).quad([0, y, 0], [D, y, 0], [D, top + par, 0], [0, top + par, 0], { uvo: [0, y], ao: [.6, .6, 1, 1] }); for (let i = 0; i < 3; i++) for (let k = 0; k < Math.floor((top - y - 14) / 3.8); k++) if (r.chance(.45)) { const x = D * (i + .7) / 3.4, yy = top - 3 - k * 3.8; windowOf(g, m, r, .9).quad([x, yy, .015], [x + 1.1, yy, .015], [x + 1.1, yy + 1.8, .015], [x, yy + 1.8, .015], { uv: [0, 0, 1, 1] }); } }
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
  // cloth hangs from the outer part of the pole: deep folds that gather towards the lower hem, every flag in its own phase
  const n = 14, k = 4, ph = r() * 6, sw = .1 + .16 * r(), pt = (u, v) => { const q = L * (.96 - (u * (1 - .2 * v) + .1 * v) * w / L); const fold = (Math.sin(u * 10.5 + ph + v * 1.1) * .15 + Math.sin(u * 23 + ph * 2.3 - v) * .045) * (.12 + v * .9) * h * .75; return [x + fold + v * sw * Math.sin(ph), y + q * s - v * h * (1 - .07 * Math.sin(u * 10.5 + ph + 1.2)), q * c - v * .12 + Math.cos(u * 10.5 + ph) * .06 * v]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = pt(i / n, (j + 1) / k), b = pt((i + 1) / n, (j + 1) / k), cc = pt((i + 1) / n, j / k), d = pt(i / n, j / k); const U = t => uv[0] + (uv[2] - uv[0]) * (flip ? 1 - t : t), V = t => uv[3] + (uv[1] - uv[3]) * t; gf.set(SURF.SIGN, '#fff', { ao: 1 }).quad(a, b, cc, d, { uv: [U(i / n), V((j + 1) / k), U((i + 1) / n), V(j / k)], ao: [(j + 1) / k, (j + 1) / k, j / k, j / k] }); }
}
