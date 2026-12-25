// ---------------------------------------------------------------------------------------------------------------------
// Skyscraper kit for HASHRATE CANYON and SATOSHI SQUARE.
// WALL FRAME: local x runs along the wall (left -> right seen from the street), y is world height, z points out of the wall.
// Plans are polygons listed  front-left, front-right, back-right, back-left  (counter-clockwise on a map whose top is -z).
// Wall skins:  skin(g, L, y0, y1, o, r, u)   L = wall length, u = metres already walked round the plan (keeps bays continuous).
// ---------------------------------------------------------------------------------------------------------------------
import { SURF as S } from '../gfx/surf_ids.js';
import { rect, aspect } from './midtown_signs.js';

export const STREET = -7, WALK = -6.85, FH = 3.8;       // FH: storey of the curtain-wall shader
// The window shader picks room, lamp and blinds from the seed alone. Drawn blinds are pale and catch the low sun: with free seeds half a facade turns into bright white
// tiles. So the seeds are sorted here with the shader's own hash (special.js, windowSurf) and the towers ask for what they want: mostly bare dark glass, a few warm rooms.
const SEEDS = (() => { const fr = x => x - Math.floor(x), h = (x, y) => { let a = fr(x * .1031), b = fr(y * .1030), c = fr(x * .0973); const d = a * (b + 33.33) + b * (a + 33.33) + c * (c + 33.33); a += d; b += d; c += d; return [fr((a + b) * c), fr((a + c) * b), fr((b + c) * a)]; }, T = { dark: [], half: [], warm: [], bare: [] };
  for (let s = 0; s < 256; s++) { const A = h(s + .5, 3.7), B = h(s + .5, 41.3), C = h(s + .5, 77.1), k = B[0], shade = k < .42 ? .3 : k < .58 ? 1 : k < .80 ? .10 + .92 * C[0] * C[0] : k < .90 ? .05 + .60 * C[0] : 0; if (A[1] > .69) { if (A[2] < .6 && shade < .5) T.warm.push(s); } else if (shade < .22) { T.dark.push(s); if (shade < .02) T.bare.push(s); } else if (shade < .55 && k > .58) T.half.push(s); } return T; })();
export const winSeed = (r, warm = .08, half = .12) => { const q = r(); return r.pick(q < warm ? SEEDS.warm : half < 0 ? SEEDS.bare : q < warm + half ? SEEDS.half : SEEDS.dark); };      // half < 0: no blinds at all, for dark towers that face the sun
const NB = { skip: '-z' }, V3 = { skip: '-z-y+y' }, H3 = { skip: '-z-x+x' };

export function frame(g, a, b, fn) { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); g.push().translate(a[0], 0, a[1]).rotateY(Math.atan2(-dz, dx)); fn(L); g.pop(); }
export const seen = (a, b, side) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; return nz > .04 || (nz > -.55 && (side === 0 || nx * side < -.12)); };
// walk round a plan and skin every wall the runner can see
export function prism(g, P, y0, y1, side, skin, { roof = '#8f8a82', u = 0, only } = {}) {
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .01) continue; if (seen(a, b, side) && (!only || only(i))) frame(g, a, b, () => skin(g, L, y0, y1, u, i)); u += L; }
  if (roof) cap(g, P, y1, roof); return g;
}
export function cap(g, P, y, tint = '#8f8a82', surf = S.ROOF_TAR, up = 1, ao = 1) { g.set(surf, tint, { ao }); const ids = P.map(p => g.v(p[0], y, p[1], 0, up, 0, p[0], -p[1])); for (let i = 1; i < P.length - 1; i++) up > 0 ? g.tri(ids[0], ids[i], ids[i + 1]) : g.tri(ids[0], ids[i + 1], ids[i]); }
export const boxPlan = (x0, x1, zn, zf) => [[x0, zn], [x1, zn], [x1, zf], [x0, zf]];
export function inset(P, d) { const n = P.length, E = P.map((p, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; }); return P.map((p, i) => { const e = E[(i + n - 1) % n], f = E[i], k = d / (1 + e[0] * f[0] + e[1] * f[1]); return [p[0] + (e[0] + f[0]) * k, p[1] + (e[1] + f[1]) * k]; }); }
// replace corner i of the plan by an arc of radius r
export function roundCorner(P, i, r, n = 8) { const c = P[i], a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], U = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }, ua = U(c, a), ub = U(c, b); const cs = ua[0] * ub[0] + ua[1] * ub[1], h = Math.acos(cs) / 2, t = r / Math.tan(h), m = r / Math.sin(h), bis = [(ua[0] + ub[0]), (ua[1] + ub[1])], bl = Math.hypot(...bis), O = [c[0] + bis[0] / bl * m, c[1] + bis[1] / bl * m];
  const A = [c[0] + ua[0] * t, c[1] + ua[1] * t], B = [c[0] + ub[0] * t, c[1] + ub[1] * t]; let a0 = Math.atan2(A[1] - O[1], A[0] - O[0]), a1 = Math.atan2(B[1] - O[1], B[0] - O[0]); while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; while (a1 - a0 < -Math.PI) a1 += 2 * Math.PI; const out = []; for (let k = 0; k <= n; k++) { const t2 = a0 + (a1 - a0) * k / n; out.push([O[0] + Math.cos(t2) * r, O[1] + Math.sin(t2) * r]); } return [...P.slice(0, i), ...out, ...P.slice(i + 1)]; }

// ---- skins -----------------------------------------------------------------------------------------------------------
// The seed of a curtain wall also picks its metal (special.js/curtainWall: hash32(seed+.5, 3.7)): .y < .5 light aluminium, .5-.8 dark bronze, above gold; .z < .5 dark
// spandrels. Light metal is a wide mirror: walls on the left throw the low sun at the runner as one white sheet, so towers there take dark seeds:
// 1 6 8 11 23 27 30 48 55 58 62 71 104 122 131 148 149 152 155 158 179 183 195 200 201 203 212 218 221 227 230 241 248
// glass curtain wall, optional vertical fins and projecting floor ledges. ao < 1 also dims the mirror image (walls that would throw the low sun at the runner)
export function glass(g, L, y0, y1, o, r, u = 0) {
  const { tint = '#7f97a3', seed = 1, base = y0, z = 0, ao = 1, fin, ledge } = o; g.set(S.CURTAIN_WALL, tint, { seed, ao }); const ym = Math.min(y1, y0 + 14);
  g.quad([0, y0, z], [L, y0, z], [L, ym, z], [0, ym, z], { uv: [u, y0 - base, u + L, ym - base], ao: [.62, .62, 1, 1] }); if (y1 > ym) g.quad([0, ym, z], [L, ym, z], [L, y1, z], [0, y1, z], { uv: [u, ym - base, u + L, y1 - base] });
  if (fin) { const { step = 1.6, d = .32, w = .11, tint: ft = '#b9b6ae', surf = S.PAINTED_METAL, rough = -.2 } = fin; g.set(surf, ft, { rough }); for (let x = Math.ceil(u / step - 1e-3) * step - u; x < L + .01; x += step) g.box(x - w / 2, y0, z, x + w / 2, y1, z + d, V3); }
  if (ledge) { const { d = .22, h = .34, k = 1, tint: lt = '#8d8a84', surf = S.PAINTED_METAL, lit, rough = .15 } = ledge; for (let y = base + Math.ceil((y0 - base) / (FH * k) - 1e-3) * FH * k; y < y1; y += FH * k) { g.set(surf, lt, { rough }); if (y > y0 - .01) g.box(-.0, y - .04, z, L, y + h, z + d, H3); if (lit) g.set(S.LIGHT, lit, { emit: 5 }).quad([0, y - .05, z], [L, y - .05, z], [L, y - .05, z + .05], [0, y - .05, z + .05]); } }
}
// stone / terracotta piers running the full height, recessed windows and spandrels between them
export function piers(g, L, y0, y1, o, r, u = 0) {
  const { bay = 3.3, pier = .85, d = .55, fh = 3.7, n = 2, wall = S.LIMESTONE, tint = '#d8ccb6', trim = tint, sp = [S.TERRACOTTA, '#a88f74'], frame: fr = '#2c2a27', sh = 1.15, crown = 1.4, sub = 1, mull = .16, wao = .72, warm, half, dull = 0 } = o;                              // dull: extra roughness of piers and spandrels (dark walls that the low sun grazes throw it at the runner as white dashes)
  const nb = Math.max(1, Math.round((L - pier) / bay)), bw = (L - pier) / nb, nf = Math.max(1, Math.round((y1 - y0) / fh)), f = (y1 - y0) / nf, zw = -d, zs = -d * .5;
  for (let i = 0; i <= nb; i++) { const x = i * bw, main = i % sub === 0 || i === nb, z = main ? 0 : -d * .3; g.set(wall, tint, { ao: 1, rough: dull }).box(x, y0, zw, x + pier, y1 + (main ? crown : crown * .35), z, { skip: '-z-y' }); if (main && crown > 1) g.set(S.LIMESTONE, trim).box(x - .06, y1 + crown, zw, x + pier + .06, y1 + crown + .28, z + .08, NB); }
  g.set(wall, tint, { ao: .9 }).quad([0, y1 - .5, zs], [L, y1 - .5, zs], [L, y1 + .5, zs], [0, y1 + .5, zs]).quad([0, y1 + .5, zs], [L, y1 + .5, zs], [L, y1 + .5, zw - .5], [0, y1 + .5, zw - .5]);
  for (let i = 0; i < nb; i++) { const a = i * bw + pier, b = (i + 1) * bw, w = (b - a) / n;
    for (let k = 0; k < nf; k++) { const y = y0 + k * f, ys = y + sh, yt = y + f; g.set(sp[0], sp[1], { ao: .82, rough: dull }).quad([a, y - .0, zs], [b, y - .0, zs], [b, ys, zs], [a, ys, zs], { ao: [.75, .75, 1, 1] }); g.ao(.32); if (y > 3) g.quad([a, y, zw], [b, y, zw], [b, y, zs], [a, y, zs]); if (ys < 12) g.set(S.LIMESTONE, trim, { ao: .8 }).quad([a, ys, zs], [b, ys, zs], [b, ys, zw], [a, ys, zw]);
      for (let j = 0; j < n; j++) g.set(S.OFFICE_WINDOW, fr, { ao: wao, seed: winSeed(r, warm, half) }).quad([a + w * j, ys, zw + .02], [a + w * (j + 1), ys, zw + .02], [a + w * (j + 1), yt, zw + .02], [a + w * j, yt, zw + .02], { uv: [0, 0, 1, 1] }); }
    for (let j = 1; j < n; j++) g.set(sp[0], sp[1], { ao: .8, rough: dull }).box(a + w * j - mull / 2, y0, zw, a + w * j + mull / 2, y1, zs + .1, V3); }
}
// punched stone wall: recessed windows with sills and lintels, belts at given floors
export function punched(g, L, y0, y1, o, r) {
  const { bay = 3, ow = 1.5, oh = 2.2, sill = .9, d = .34, fh = 3.6, wall = S.LIMESTONE, tint = '#d2c6b0', trim = '#e6dcc8', frame: fr = '#3a332c', n = 1, belt = 0, hood = true, edge = .5, pil = 0, arch = -1, warm, half } = o;
  const nb = Math.max(1, Math.round((L - 2 * edge) / bay)), bw = (L - 2 * edge) / nb, nf = Math.max(1, Math.round((y1 - y0) / fh)), f = (y1 - y0) / nf, W = (ao = 1) => g.set(wall, tint, { ao });
  W(); if (edge) g.quad([0, y0, 0], [edge, y0, 0], [edge, y1, 0], [0, y1, 0], { uvo: [0, y0] }).quad([L - edge, y0, 0], [L, y0, 0], [L, y1, 0], [L - edge, y1, 0], { uvo: [L - edge, y0] });
  for (let k = 0; k < nf; k++) { const y = y0 + k * f, s = y + sill, t = Math.min(s + oh, y + f - .25); W(); g.quad([edge, y, 0], [L - edge, y, 0], [L - edge, s, 0], [edge, s, 0], { uvo: [edge, y] }).quad([edge, t, 0], [L - edge, t, 0], [L - edge, y + f, 0], [edge, y + f, 0], { uvo: [edge, t], ao: [.9, .9, 1, 1] });
    for (let i = 0; i < nb; i++) { const x = edge + i * bw, a = x + (bw - ow) / 2, b = a + ow; W(); g.quad([x, s, 0], [a, s, 0], [a, t, 0], [x, t, 0], { uvo: [x, s] }).quad([b, s, 0], [x + bw, s, 0], [x + bw, t, 0], [b, t, 0], { uvo: [b, s] }); g.ao(.55).quad([a, s, 0], [a, s, -d], [a, t, -d], [a, t, 0], { ao: [1, .6, .6, 1] }).quad([b, s, -d], [b, s, 0], [b, t, 0], [b, t, -d], { ao: [.6, 1, 1, .6] }); if (t > 5) g.ao(.35).quad([a, t, -d], [b, t, -d], [b, t, 0], [a, t, 0]);
      for (let j = 0; j < n; j++) g.set(n > 1 ? S.OFFICE_WINDOW : S.WINDOW, fr, { ao: .75, seed: winSeed(r, warm, half) }).quad([a + ow * j / n, s, -d + .02], [a + ow * (j + 1) / n, s, -d + .02], [a + ow * (j + 1) / n, t, -d + .02], [a + ow * j / n, t, -d + .02], { uv: [0, 0, 1, 1] }); for (let j = 1; j < n; j++) g.set(S.PAINTED_METAL, fr, { ao: .8 }).box(a + ow * j / n - .06, s, -d, a + ow * j / n + .06, t, -d + .14, V3);
      g.set(S.LIMESTONE, trim).box(a - .1, s - .16, 0, b + .1, s, .13, NB); if (hood) g.box(a - .14, t, 0, b + .14, t + .26, .07, { skip: y > 8 ? '-z+y' : '-z-y' }); }
    if (belt && k % belt === belt - 1) cornice(g, 0, L, y + f, trim, .28, .4); }
  if (pil) for (let i = 0; i <= nb; i += 1) g.set(S.LIMESTONE, trim).box(edge + i * bw - pil / 2, y0, 0, edge + i * bw + pil / 2, y1, .22, V3);
}
export function cornice(g, x0, x1, y, tint = '#ddd2bc', p = .9, h = 1.3, dent = 0, surf = S.LIMESTONE) {
  const Q = [[.05, 0], [.12, .12], [.12, .3], [.30, .42], [.72, .55], [.78, .8], [1, 1], [0, 1.02]], y0 = y - h * .75; g.set(surf, tint);
  for (let i = 0; i < Q.length - 1; i++) { const [a, b] = Q[i], [c, d] = Q[i + 1], ao = i === 3 ? .45 : i === 2 ? .7 : 1; g.quad([x0 - a * p, y0 + b * h, a * p], [x1 + a * p, y0 + b * h, a * p], [x1 + c * p, y0 + d * h, c * p], [x0 - c * p, y0 + d * h, c * p], { ao: [ao, ao, ao, ao] }); }
  if (dent) { g.ao(.75); const n = Math.round((x1 - x0) / dent); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; g.box(x - .11, y0 + h * .28, 0, x + .11, y0 + h * .52, p * .62, { skip: '-z+y' }); } }
}
// white concrete frame with big glass panels set back in it
export function grid(g, L, y0, y1, o, r, u = 0) {
  const { bw: B = 4.2, fh = 5.7, d = .7, t = .5, surf = S.STUCCO, tint = '#ece6da', glassT = '#8fa7ad', seed = 3, rail, glow = 0 } = o;     // glow: light of the open sky on a white frame that faces away from the sun
  const nb = Math.max(1, Math.round((L - t) / B)), bw = (L - t) / nb, nf = Math.max(1, Math.round((y1 - y0) / fh)), f = (y1 - y0) / nf;
  g.set(S.CURTAIN_WALL, glassT, { seed, ao: .8 }).quad([0, y0, -d], [L, y0, -d], [L, y1, -d], [0, y1, -d], { uv: [u, 0, u + L, nf * FH * Math.max(1, Math.round(f / FH))] });
  g.set(surf, tint, { emit: glow }); for (let i = 0; i <= nb; i++) g.box(i * bw, y0, -d, i * bw + t, y1, 0, V3); for (let k = 0; k <= nf; k++) { const y = y0 + k * f; g.set(surf, tint, { emit: glow }).box(0, y - t / 2, -d, L, y + t / 2, -.02, { skip: '-z-x+x', }); }
  if (rail) { g.set(S.PAINTED_METAL, '#4a4d4c', { rough: -.2 }); for (let k = 0; k < nf; k++) for (const h of [.5, .8, 1.1]) g.box(0, y0 + k * f + t / 2 + h - .03, -.12, L, y0 + k * f + t / 2 + h, -.08, H3); }
}
// diagonal bar in the wall plane, square section w, between z0 and z1
export function bar(g, x0, y0, x1, y1, w, z0, z1) { const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2, A = [x0 - nx, y0 - ny], B = [x1 - nx, y1 - ny], C = [x1 + nx, y1 + ny], D = [x0 + nx, y0 + ny]; const f = (P, Q, R, T, k = 1) => g.quad([...P, z1], [...Q, z1], [...R, z1], [...T, z1]); f(A, B, C, D); const s = (P, Q, ao) => g.quad([...P, z0], [...Q, z0], [...Q, z1], [...P, z1], { ao: [ao, ao, 1, 1] }); s(A, B, .45); s(C, D, .7); }

// ---- retail podium: stone or metal piers, tall lit shop fronts, sign band, canopy -------------------------------------
export function podium(g, L, y0, y1, o, r) {
  const { pitch = 5.6, pw = .7, d = .5, surf = S.GRANITE_BLOCK, tint = '#8c867e', signs = [0, 1, 2, 3, 4, 5], levels = 1, band = 1.05, glow = '#ffcf94', dark = '#17181a', canopy = 0, awn, lintel = tint, k0 = 0 } = o; const n = Math.max(1, Math.round((L - pw) / pitch)), w = (L - pw) / n, H = (y1 - y0) / levels;
  g.set(surf, tint); for (let i = 0; i <= n; i++) g.box(i * w, y0, -d, i * w + pw, y1, 0, { skip: '-z-y+y', aoY: [.5, 1] });
  for (let q = 0; q < levels; q++) { const a0 = y0 + q * H, yt = a0 + H - band; g.set(surf, lintel).quad([0, yt, 0], [L, yt, 0], [L, a0 + H, 0], [0, a0 + H, 0], { uvo: [0, yt] }); g.ao(.4).quad([0, yt, -d], [L, yt, -d], [L, yt, 0], [0, yt, 0]); g.set(S.LIGHT, glow, { emit: 5 }).quad([0, yt - .01, -d + .06], [L, yt - .01, -d + .06], [L, yt - .01, -d + .16], [0, yt - .01, -d + .16]);
    for (let i = 0; i < n; i++) { const a = i * w + pw, b = (i + 1) * w, hs = Math.min(3.5, yt - a0 - .35), m = Math.max(1, Math.round((b - a) / 2.6)); g.set(S.PAINTED_METAL, dark, { ao: .7 }).box(a, a0, -d, b, a0 + .35, -d + .1, { skip: '-z-y-x+x' }); if (yt - a0 - .35 > hs + .3) { const yy = a0 + .35 + hs; g.set(S.DARK_GLASS, '#8a98a0', { ao: .8, emit: .0 }).quad([a, yy, -d + .02], [b, yy, -d + .02], [b, yt, -d + .02], [a, yt, -d + .02]); g.set(S.PAINTED_METAL, dark).box(a, yy - .06, -d, b, yy + .06, -d + .12, { skip: '-z-x+x' }); }
      for (let j = 0; j < m; j++) g.set(S.SHOPFRONT, r.pick([glow, '#ffdcae', '#fff0d8', '#ffc98a']), { seed: r.int(0, 255) }).quad([a + (b - a) * j / m, a0 + .35, -d + .02], [a + (b - a) * (j + 1) / m, a0 + .35, -d + .02], [a + (b - a) * (j + 1) / m, a0 + .35 + hs, -d + .02], [a + (b - a) * j / m, a0 + .35 + hs, -d + .02], { uv: [0, 0, 1, 1] });
      if (signs) { const k = 's-' + signs[(i + q * 2 + k0) % signs.length], sw = Math.min(b - a - .3, (band - .24) * aspect(k)), c = (a + b) / 2, sh = sw / aspect(k), ym = yt + band / 2; g.set(S.PAINTED_METAL, '#1c1b1a').box(c - sw / 2 - .06, ym - sh / 2 - .06, 0, c + sw / 2 + .06, ym + sh / 2 + .06, .13, NB); g.set(S.SIGN, '#fff', { emit: r.range(1.3, 2.6) }).quad([c - sw / 2, ym - sh / 2, .14], [c + sw / 2, ym - sh / 2, .14], [c + sw / 2, ym + sh / 2, .14], [c - sw / 2, ym + sh / 2, .14], { uv: rect(k) }); }
      if (awn && q === 0 && r.chance(.55)) { const c0 = r.pick(awn), c1 = '#efe6d2', N = Math.round((b - a) / .55); for (let j = 0; j < N; j++) { const p = a + (b - a) * j / N, e = a + (b - a) * (j + 1) / N; g.set(S.FABRIC, j & 1 ? c1 : c0).quad([p, yt - .9, 1.5], [e, yt - .9, 1.5], [e, yt, .02], [p, yt, .02]).quad([p, yt - 1.12, 1.5], [e, yt - 1.12, 1.5], [e, yt - .9, 1.5], [p, yt - .9, 1.5]); } } } }
  if (canopy) { g.set(S.PAINTED_METAL, '#23262a', { rough: -.15 }).box(0, y0 + 4.0, 0, L, y0 + 4.3, canopy, { skip: '-z' }); g.set(S.LIGHT, '#ffdcae', { emit: 7 }); for (let x = 1; x < L; x += 1.6) g.quad([x - .12, y0 + 3.99, canopy * .4], [x + .12, y0 + 3.99, canopy * .4], [x + .12, y0 + 3.99, canopy * .6], [x - .12, y0 + 3.99, canopy * .6]); }
}

// ---- things on walls (still in the wall frame). near = -1: the runner looks along +x (left-hand walls), +1: along -x (right-hand walls), 0: wall faces him ----
const facing = (g, x, y0, y1, z0, z1, near, uv, opt = {}) => near < 0 ? g.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], { uv, ...opt }) : g.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], { uv, ...opt });
export function banner(g, c, x, yt, near, k, { w = 1.9, h = w / aspect(k), z = .3, emit = .12 } = {}) {
  g.set(S.PAINTED_METAL, '#2b2b2b', { rough: -.1 }); for (const y of [yt + .06, yt - h - .06]) g.cyl([x, y, 0], [x, y, z + w + .15], .045, .04, 6); const u = rect(k), n = 4, m = 5, P = (i, j) => { const s = i / n, t = j / m; return [x + Math.sin(s * 5.5 + t * 3 + x) * .10 * Math.sin(t * 3.14), yt - h + h * t, z + w * s]; }; c.set(S.SIGN, '#fff', { emit });
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = P(i, j), b = P(i + 1, j), d = P(i + 1, j + 1), e = P(i, j + 1), v = [u[1] + (u[3] - u[1]) * j / m, u[1] + (u[3] - u[1]) * (j + 1) / m], U = s => near < 0 ? u[0] + (u[2] - u[0]) * s : u[2] - (u[2] - u[0]) * s; near < 0 ? c.quad(a, b, d, e, { uv: [U(i / n), v[0], U((i + 1) / n), v[1]] }) : c.quad(b, a, e, d, { uv: [U((i + 1) / n), v[0], U(i / n), v[1]] }); }
}
// neon blade sign standing out from the wall
export function blade(g, x, y0, h, near, k, line, { z = .5, emit = 2.6, t = .4 } = {}) {
  const rot = aspect(k) > 1, w = h * (rot ? 1 / aspect(k) : aspect(k)), y1 = y0 + h, z1 = z + w, a = x - t / 2, b = x + t / 2; g.set(S.PAINTED_METAL, '#1b1c20').box(a, y0 - .12, z - .12, b, y1 + .12, z1 + .12); g.cyl([x, y0 + h * .2, 0], [x, y0 + h * .2, z], .07, .07, 6, { caps: false }).cyl([x, y0 + h * .8, 0], [x, y0 + h * .8, z], .07, .07, 6, { caps: false });
  g.set(S.SIGN, '#fff', { emit }); const xf = near < 0 ? a - .012 : b + .012, u = rect(k); if (!rot) facing(g, xf, y0, y1, z, z1, near, u); else { const zl = near < 0 ? z : z1, zr = near < 0 ? z1 : z, N = near < 0 ? -1 : 1, i = [g.v(xf, y0, zl, N, 0, 0, u[0], u[3]), g.v(xf, y0, zr, N, 0, 0, u[0], u[1]), g.v(xf, y1, zr, N, 0, 0, u[2], u[1]), g.v(xf, y1, zl, N, 0, 0, u[2], u[3])]; g.tri(i[0], i[1], i[2]).tri(i[0], i[2], i[3]); }
  g.set(S.LIGHT, line, { emit: 4 }); for (const zz of [z - .09, z1 + .09]) g.box(xf - .03, y0 - .1, zz - .03, xf + .03, y1 + .1, zz + .03); for (const yy of [y0 - .09, y1 + .09]) g.box(xf - .03, yy - .03, z - .09, xf + .03, yy + .03, z1 + .09);
}
export function flag(g, c, x, y, near, k, { L = 3.4, w = 2.3, h = 1.6, tilt = .5 } = {}) { const cs = Math.cos(tilt), sn = Math.sin(tilt); g.set(S.PAINTED_METAL, '#d8cfba').cyl([x, y, 0], [x, y + L * sn, L * cs], .05, .03, 6); g.set(S.GOLD).sphere(x, y + L * sn, L * cs, .1, 6, 4); const u = rect(k), n = 6, m = 3, P = (i, j) => { const s = i / n, q = L * (.97 - s * w / L), t = j / m; return [x + Math.sin(s * 7 + x + t) * .14 * (.3 + t), y + q * sn - t * h, q * cs - t * .1]; }; c.set(S.SIGN, '#fff', { emit: .06 });
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = P(i, j + 1), b = P(i + 1, j + 1), d = P(i + 1, j), e = P(i, j), U = s => u[0] + (u[2] - u[0]) * s, V = t => u[3] + (u[1] - u[3]) * t; near < 0 ? c.quad(b, a, e, d, { uv: [U(1 - (i + 1) / n), V((j + 1) / m), U(1 - i / n), V(j / m)] }) : c.quad(a, b, d, e, { uv: [U(i / n), V((j + 1) / m), U((i + 1) / n), V(j / m)] }); } }
export function sign(g, x, y, h, k, { emit = 6, tint = '#fff', z = .2, w = h * aspect(k) } = {}) { g.set(S.SIGN, tint, { emit }).quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], { uv: rect(k) }); }

// ---- roofs -------------------------------------------------------------------------------------------------------------
export function mast(g, x, y, z, h, r = .35) { g.set(S.PAINTED_METAL, '#a9a59c', { rough: -.1 }).cyl([x, y, z], [x, y + h * .45, z], r, r * .7, 8).cyl([x, y + h * .45, z], [x, y + h, z], r * .4, r * .12, 6); g.set(S.LIGHT, '#ff3a22', { emit: 30 }).sphere(x, y + h + .2, z, .28, 6, 5); }
export function mech(g, x0, x1, zn, zf, y, r, h = 4) { g.set(S.GRILLE, '#9a968e', { ao: .9 }).box(x0, y, zf, x1, y + h, zn, { skip: '-y' }); for (let i = 0; i < 3; i++) { const x = r.range(x0 + 1.5, x1 - 1.5), z = r.range(zf + 1.5, zn - 1.5); g.set(S.PAINTED_METAL, '#b5b1a8').cyl([x, y + h, z], [x, y + h + 1.6, z], 1.1, 1.1, 10); } }
export function parapet(g, P, y, h, side, surf, tint) { prism(g, P, y, y + h, side, (g, L) => { g.set(surf, tint).quad([0, y, 0], [L, y, 0], [L, y + h, 0], [0, y + h, 0]).quad([0, y + h, 0], [L, y + h, 0], [L, y + h, -.35], [0, y + h, -.35]); }, { roof: null }); }
// 1930s setback tower: list of tiers [inset, height]; every tier gets piers
export function deco(g, P, y0, tiers, side, o, r, tag) { let y = y0, Q = P; tiers.forEach(([d, h], i) => { Q = d ? inset(Q, d) : Q; prism(g, Q, y, y + h, side, (g, L, a, b, u) => piers(g, L, a, b, o, r, u), { roof: '#8a8378' }); y += h; }); tag?.(g, Q, y); return [Q, y]; }
export function pyramidRoof(g, P, y, h, surf = S.COPPER_PATINA, tint = '#fff') { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]); g.set(surf, tint); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, m = Math.hypot(c[0] - (a[0] + b[0]) / 2, c[1] - (a[1] + b[1]) / 2), k = m / Math.hypot(m, h), s = h / Math.hypot(m, h); g.tri(g.v(a[0], y, a[1], nx * s, k, nz * s, 0, 0), g.v(b[0], y, b[1], nx * s, k, nz * s, L, 0), g.v(c[0], y + h, c[1], nx * s, k, nz * s, L / 2, Math.hypot(m, h))); } }
