// ---------------------------------------------------------------------------
// THE WOOD round the gates: banks, boulders, roots, trunks (merged into the chunks, mats.surface) and everything green (instanced per chunk, the foliage shader of the life kit).
//   trees(sA, sB)              [{ d, u, S, y, R, H, bank, bough }]   all cedars of a stretch, from the plan
//   floor(k, s0, L)            ground of both sides, boulders at the water, roots, trunks
//   greens(ctx, s0, L)         -> { near: Group, far: Group }        crowns, boughs over the canal, ferns, bamboo grass, bushes
//   depth(ctx)                 -> Object3D                           what one sees between the last trunks: a painted wood in the haze behind both sides, one draw call
// A crown is only seen from below and from 25 m on (the picture ends 18 degrees above the horizon): it is built coarse on purpose. Its shadow is thrown by a second, cheaper set of cards.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder, instanced, M4 } from '../gfx/geo.js';
import { SURF, hash, noise2, sweep, rgb } from './wa_core.js';
import { leafUV } from './life_leaf.js';
import { puff, leafGeometry } from './life_trees.js';
import { makeRng, lerp, smooth, clamp } from '../util.js';
import { EDGE, S0, S1, ground, open, roofAt, brookAt, pathAt, atStone } from './torii_plan.js';

const { sin, cos, PI, max, min, pow, hypot } = Math, TAU = PI * 2;
const norm = v => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// --- where the cedars stand -------------------------------------------------------------------------------------------------------------------
let ALL = null;
export function trees(a = S0, b = S1) {
  if (!ALL) { ALL = []; const r = makeRng(7701), put = (d, u, S, o) => { for (const t of ALL) if (t.d === d && hypot(t.u - u, t.S - S) < (t.R + o.R) * 1.25 + 1.0) return; ALL.push({ d, u, S, y: ground(d, u, S), id: ALL.length, ...o }); };
    for (const d of [-1, 1]) {
      // the first line stands with its roots in the bank and holds the roof
      for (let S = 685; S < 797; S += r.range(3.0, 4.6)) { const u = r.range(1.7, 3.6); if (!open(d, u, S, .4) && !atStone(d, u - .8, S)) put(d, u, S, { R: r.range(.52, .92), H: r.range(33, 40), bank: true, bough: roofAt(S) }); }
      // the depth: looser and looser grid with noise, thicker trunks between thin ones
      for (let u = 5; u < 40; u += lerp(3.4, 5.4, smooth(5, 34, u))) for (let S = 684 + r() * 3; S < 799; S += lerp(3.6, 5.4, smooth(5, 34, u))) { const v = u + r.range(-1.5, 1.5), s = S + r.range(-1.5, 1.5); if (!open(d, v, s)) put(d, v, s, { R: r() < .16 ? r.range(.85, 1.15) : r.range(.36, .72), H: r.range(29, 39), bank: false, bough: 0 }); }
      // the edge of the wood towards the festival: a wall 70 m wide
      for (let u = 40; u < 74; u += 4.4) for (let j = 0; j < 3; j++) put(d, u + r.range(-1.4, 1.4), 685 + j * 5 + r.range(-1.6, 1.6), { R: r.range(.4, .8), H: r.range(28, 38), bank: false, bough: 0 });
    } }
  return ALL.filter(t => t.S >= a && t.S < b);
}
// the trees that stand free towards the festival have kept their boughs down to the ground: from outside the wood is one green wall, not a comb of trunks
const hem = t => t.u > 38 || (t.S < 693.5 && t.u > 7.5) || (t.S < 698 && t.u > 16);
const at = (t, s0) => [t.d * (EDGE + t.u), t.y, -(t.S - s0)];

// --- ground -----------------------------------------------------------------------------------------------------------------------------------
const US = [-.9, -.45, -.1, .25, .6, 1.0, 1.45, 1.95, 2.5, 3.1, 3.8, 4.6, 5.5, 6.5, 7.7, 9, 10.6, 12.5, 15, 18, 22, 27, 33, 41, 52, 72];
export function soil(g, d, s0, L, k) {
  const us = k.lod ? US.filter((_, i) => i % 3 === 0 || i === 4 || i === US.length - 1) : k.mid ? US.filter((_, i) => i < 5 || i % 2 === 0 || i === US.length - 1) : US, n = Math.round(L / (k.lod ? 5 : k.mid ? 1.6 : .6)), rows = []; g.set(SURF.GROUND, '#fff'); const C = [0, 0, 0]; g._rgb = C;
  for (let i = 0; i <= n; i++) { const S = s0 + L * i / n, row = []; for (const u of us) { const e = .35, y = ground(d, u, S), nx = -(ground(d, u + e, S) - ground(d, u - e, S)) / (2 * e) * d, nz = (ground(d, u, S + e) - ground(d, u, S - e)) / (2 * e);
      // needles and earth: red-brown, darker in the wood, black at the water. Moss comes by itself (settle) wherever there is light (ao)
      const w = noise2(S * .3, u * .4 + d * 7, 13), w2 = noise2(S * 1.7, u * 1.9 + d * 7, 17), wet = smooth(.75, .1, y), v = lerp(.42, .86, w * .5 + w2 * .5) * (1 - .55 * wet) * lerp(1, .42, smooth(5, 15, u)), free = u < 10 && open(d, u, S), gr = Math.max(smooth(.42, .62, noise2(S * .55 + 9, u * .6, 19)), free ? .85 : 0), mo = lerp(1, lerp(.36, .92, noise2(S * 2.9, u * 3.1 + d * 5, 23)), gr) * (d > 0 ? free ? 1.75 : 1.3 : free ? .8 : 1);      // (the right bank lies with its back to the sun)
      C[0] = lerp(188, 96, gr) * v * mo; C[1] = lerp(146, 132, gr) * v * mo; C[2] = lerp(108, 40, gr) * v * mo;      // moss in the sun is no lawn: every step another height, another green
      g._ao = 255 * clamp((.98 - .52 * smooth(3, 22, u)) * (.80 + .2 * w), .2, 1);
      row.push(g.v(d * (EDGE + u), y, -(S - s0), nx, 1, nz, u, S)); } rows.push(row); }
  for (let i = 0; i < n; i++) for (let j = 0; j < us.length - 1; j++) { const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], e = rows[i + 1][j]; if (d > 0) g.tri(a, b, c).tri(a, c, e); else g.tri(b, a, e).tri(b, e, c); }
  g.tint('#fff').ao(1);
}
// a boulder: a ball pushed about by noise. rx, ry, rz half sizes
export function boulder(g, x, y, z, rx, ry, rz, seed, { tint = '#c9c8bb', n = 9, ao = .9 } = {}) {
  const m = Math.max(4, Math.round(n * .6)), rows = [], q = rgb(tint); g.set(SURF.ROCK, tint, { ao }); for (let j = 0; j <= m; j++) { const b = j / m * PI, R = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, dx = sin(b) * cos(a), dy = cos(b), dz = sin(b) * sin(a), f = .78 + .44 * noise2((i % n) * .9 + seed * 3.1, j * .9 + seed, seed), wy = y + dy * ry * f, low = smooth(.35, -.1, wy); g._rgb = q.map(v => v * (1 - .5 * low)); g._ao = 255 * ao * (dy < -.2 ? .4 : .7 + .3 * dy); R.push(g.v(x + dx * rx * f, wy, z + dz * rz * f, dx / rx, dy / ry, dz / rz, i / n * TAU * rx + seed * 1.7, dy * ry + seed * .7)); } rows.push(R); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], e = rows[j + 1][i]; if (j) g.tri(a, b, c); if (j < m - 1) g.tri(a, c, e); } g.tint(tint);
}
// a trunk: fluted foot with roots as ribs, red-brown bark that turns green and dark near the ground. lv 0 near, 1 mid, 2 far
export function trunk(g, x, y, z, R, H, lv, id, ao = 1, tint) {
  const seg = [R > .9 ? 22 : 16, 9, 5][lv], Y = lv > 1 ? [-.5, 2.5, H] : lv ? [-.5, .5, 2.2, 12, H] : [-.6, .05, .45, 1.0, 1.9, 3.6, 8, 17, H], q = rgb(tint || ['#f2c6a8', '#dfb9a0', '#ead0b8', '#d2ac96'][id % 4]), f0 = hash(id, 3, 5) * TAU, lx = (hash(id, 1, 9) - .5) * .02, lz = (hash(id, 2, 9) - .5) * .02, C = [0, 0, 0], c0 = [0, 0, 0]; let prev = null; g.set(SURF.BARK, '#fff'); g._rgb = C;
  for (const h of Y) { const f = max(0, 1 - max(0, h) / (2.1 * (R + .35))), rad = R * (1 - .86 * pow(max(0, h) / H, 1.2)) + .02, m = smooth(3.0, .1, h) * .50 * (.6 + .8 * hash(id, h * 3 | 0, 77)), row = []; c0[0] = lerp(q[0], 150, m); c0[1] = lerp(q[1], 152, m); c0[2] = lerp(q[2], 74, m); g._ao = 255 * ao * lerp(.55, 1, smooth(-.1, 1.6, h));
    for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, w = rad * (1 + f * f * (.35 + .75 * max(0, sin(a * 5 + f0)) + .3 * max(0, sin(a * 3 + f0 * 2))) + .03 * sin(a * 7 + h * .25)); const st = .62 + .62 * hash(i % seg, id, 41); C[0] = min(255, c0[0] * st); C[1] = min(255, c0[1] * st); C[2] = min(255, c0[2] * st); row.push(g.v(x + cos(a) * w + lx * h, y + h, z - sin(a) * w + lz * h, cos(a), .05 + f * .5, -sin(a), i / seg * TAU * R + id * .37, h + id * 1.3)); }
    if (prev) for (let i = 0; i < seg; i++) g.tri(prev[i], prev[i + 1], row[i + 1]).tri(prev[i], row[i + 1], row[i]); prev = row; }
  g.tint('#fff').ao(1);
}
// one cushion of moss: a dome with a fine, lumpy skin, light on top, dark where it touches the next one. A patch is seven of them
function pad(g, d, x, z, R, H, s0, sd, m, v) { const rows = [], M = m > 6 ? 4 : 2; g.set(SURF.MOSS, '#fff'); const C = [0, 0, 0]; g._rgb = C; for (let j = 0; j <= M; j++) { const f = j / M, w = []; for (let c = 0; c <= m; c++) { const e = (c % m) / m * TAU + j * .3, n = .84 + .34 * hash(c % m, j, sd), q = R * sin(f * 1.45) * n, X = x + cos(e) * q, Z = z + sin(e) * q, t = 1 - f * f, k = v * (.42 + .72 * t) * (.86 + .28 * hash(c % m, j, sd + 5)); C[0] = min(255, (150 + 46 * t) * k); C[1] = min(255, (178 + 36 * t) * k); C[2] = min(255, (70 + 18 * t) * k); g._ao = 255 * clamp(.22 + .85 * t, 0, 1);
    w.push(g.v(X, ground(d, d * X - EDGE, s0 - Z) + H * cos(f * 1.6) * (.9 + .2 * n) - .05, Z, cos(e) * f, 1.05 - .75 * f, sin(e) * f, X * 1.6, Z * 1.6)); } rows.push(w); } for (let j = 0; j < M; j++) for (let c = 0; c < m; c++) g.tri(rows[j][c], rows[j + 1][c + 1], rows[j + 1][c]).tri(rows[j][c], rows[j][c + 1], rows[j + 1][c + 1]); g.tint('#fff').ao(1); }
// roots that run over the ground and disappear in it
export function roots(g, t, s0, lv, n = 6, reach = 1) {
  const r = makeRng(t.id * 13 + 5); for (let i = 0; i < n; i++) { const a = (i + r.range(-.3, .3)) / n * TAU, L = t.R * r.range(2.4, 4.6) * reach, m = lv ? 3 : 6, P = []; let b = a, u = t.u + cos(a) * t.R * .9, S = t.S + sin(a) * t.R * .9; for (let j = 0; j <= m; j++) { const f = j / m; P.push([t.d * (EDGE + u), max(-.5, ground(t.d, u, S)) + lerp(.34 * t.R + .06, -.10, f), -(S - s0)]); b += r.range(-.35, .35); u += cos(b) * L / m; S += sin(b) * L / m; }
    g.set(SURF.BARK, '#8d8566', { ao: .8 }); const q = lv ? 4 : 6, prof = Array.from({ length: q }, (_, j) => { const w = -PI / 2 + j / q * TAU; return [cos(w) * t.R * .24, sin(w) * t.R * .24]; }); sweep(g, P, prof, { smooth: true, alongV: true, scale: f => lerp(1.2, .22, f) }); }
}
export function floor(k, s0, L) {
  const g = k.g, lv = k.lod ? 2 : k.mid ? 1 : 0; for (const d of [-1, 1]) { soil(g, d, s0, L, k);
    // boulders in the edge of the water, some fallen into it
    const r = makeRng(s0 * 3 + d * 11); for (let S = s0 + .4; S < s0 + L; S += r.range(.8, 2.3)) { const u = r.range(-.75, .5), big = r() < .2, R = big ? r.range(.8, 1.3) : r.range(.28, .75), sd = r.int(1, 99), sy = r.range(.55, .85), sz = r.range(.8, 1.5), [t, q] = d > 0 ? brookAt(u, S) : [0, 9]; if (S < 683 || S > 796 || (d > 0 && Math.abs(q) < 1.4) || (lv > 1 && R < .6)) continue; void t; boulder(g, d * (EDGE + u + (big ? .3 : 0)), max(-.12, ground(d, u + .3, S) - .15) * .6, -(S - s0), R, R * sy, R * sz, sd, { n: lv > 1 ? 5 : lv ? 6 : 9, tint: ['#a9a898', '#98988c', '#b5b2a0'][sd % 3] }); }
    if (lv < 2) for (let i = 0; i < L * .35; i++) { const u = 2 + 14 * r() * r(), S = s0 + r() * L, R = r.range(.25, .7), sd = r.int(1, 99); if (open(d, u, S, -.8) && r() < .7) continue; boulder(g, d * (EDGE + u), ground(d, u, S) + .05, -(S - s0), R * 1.2, R * .6, R, sd, { n: lv ? 5 : 8, ao: lerp(.9, .5, u / 16), tint: '#a3a392' }); } }
  if (lv < 2) { const r = makeRng(s0 + 5); for (const [d, a, b] of [[-1, 707, 722], [1, 706, 723], [-1, 751, 769], [1, 751, 770]]) for (let i = 0; i < 34; i++) { const S = r.range(a, b), u = .5 + 7 * r() * r(), R = r.range(.2, .52), sd = r.int(1, 99); if (S < s0 || S >= s0 + L || Math.abs((d < 0 ? pathAt(u, S) : brookAt(u, S))[1]) < 1.9) continue; const g = k.g, N = lv ? 3 : 7, x0 = d * (EDGE + u), z0 = -(S - s0); for (let e = 0; e < N; e++) { const a = e * 2.39996 + sd, f = Math.sqrt(e / N), r1 = R * (e ? .30 + .34 * hash(sd, e, 3) : .62), cx = x0 + cos(a) * R * f * 1.05, cz = z0 + sin(a) * R * f * 1.05; pad(g, d, cx, cz, r1, r1 * (.72 + .3 * hash(sd, e, 4)), s0, sd + e * 7, lv ? 6 : 9, .40 + .38 * hash(sd, e, 5)); } g.ao(1); } }
  for (const t of trees(s0, s0 + L)) { const [x, y, z] = at(t, s0), deep = lerp(.96, .74, smooth(4, 26, t.u)) * (t.S < 691 ? .8 : 1); trunk(g, x, y - .1, z, t.R, t.H, max(lv, t.u > 24 ? 1 : 0), t.id, deep); if (t.u < (lv ? 5 : 9) && lv < 2) roots(g, t, s0, lv, t.bank ? 7 : 4);
    if (lv < 1 && t.u < 14) { const r = makeRng(t.id + 9); g.set(SURF.BARK, '#7d6a5c', { ao: .7 }); for (let i = 0; i < 7; i++) { const h = r.range(3.5, 14), a = r() * TAU, l = r.range(.3, 1.5), q = t.R * (1 - .8 * h / t.H); g.cyl([x + cos(a) * q * .8, y + h, z + sin(a) * q * .8], [x + cos(a) * (q + l), y + h + r.range(-.25, .1), z + sin(a) * (q + l)], .035, .008, 4, { caps: false }); } } }
}

// --- green ----------------------------------------------------------------------------------------------------------------------------------------
const NEEDLE = 3, SOFT = 4, GREEN = 1;
function card(g, p, X, Y, n, cell, { hang = false, f0 = 40, f1 = 90, mirror = false } = {}) { const [u0, v0, u1, v1] = leafUV(cell), a = mirror ? u1 : u0, b = mirror ? u0 : u1, vb = hang ? v1 : v0, vt = hang ? v0 : v1; g._ro = f0; const i0 = g.v(p[0] - X[0], p[1] - X[1], p[2] - X[2], ...n, a, vb), i1 = g.v(p[0] + X[0], p[1] + X[1], p[2] + X[2], ...n, b, vb); g._ro = f1; const i2 = g.v(p[0] + X[0] + Y[0], p[1] + X[1] + Y[1], p[2] + X[2] + Y[2], ...n, b, vt), i3 = g.v(p[0] - X[0] + Y[0], p[1] - X[1] + Y[1], p[2] - X[2] + Y[2], ...n, a, vt); g.tri(i0, i1, i2).tri(i0, i2, i3); }
const leaf = (g, kind, v, ao, seed) => { g.surf(SURF.LEAF).ao(ao).rgb(min(1, v), min(1, v), min(1, v * .95)).seed(seed); g._em = kind; return g; };
// a spray that hangs from p in the direction a, w wide and long, drooping
const spray = (g, r, p, a, w, v, ao, n) => { const dir = norm([cos(a) * .62, -r.range(.55, .95), sin(a) * .62]), s = norm([-sin(a) + r.range(-.4, .4), r.range(-.25, .25), cos(a) + r.range(-.4, .4)]), X = [s[0] * w / 2, s[1] * w / 2, s[2] * w / 2]; leaf(g, NEEDLE, v, ao, r.int(0, 255)); g.rgb(v * .68, v * .82, v * .58); card(g, p, X, [dir[0] * w, dir[1] * w, dir[2] * w], n, r() < .5 ? 'cedA' : 'cedB', { f0: 30, f1: 75, mirror: r() < .5 }); };
const stick = (g, P, r0, r1, seg, tint = '#6f5d50', ao = .6) => { g.set(SURF.BARK, tint, { ao }); g._em = 0; g._ro = 12; for (let i = 0; i < P.length - 1; i++) { const a = i / (P.length - 1), b = (i + 1) / (P.length - 1); g._ro = 12 + 18 * a | 0; g.cyl(P[i], P[i + 1], lerp(r0, r1, a), lerp(r0, r1, b), seg, { caps: false }); } };
// crown of a tree at the edge of the wood: boughs from the ground to the top, a dark heart inside, so that no sky shines through. lv 0 near, 1 far
function skirt(v, lv) {
  const g = new GeoBuilder(), r = makeRng(911 + v), H = 36, rows = lv ? 14 : 23, m = lv ? 6 : 8, R0 = [6.0, 7.0][v], rad = t => R0 * pow(1 - t, .72) * (.86 + .14 * sin(t * 23 + v)) + .25;
  g.set(SURF.MOSS, '#93a862', { ao: .72 }); g._em = 0; g._ro = 8; const q = lv ? 6 : 9, ring = []; for (let i = 0; i <= 7; i++) { const t = i / 7, w = []; for (let j = 0; j <= q; j++) { const a = j / q * TAU, k = rad(t) * (.50 + .24 * hash(i, j % q, v)); w.push(g.v(cos(a) * k, .4 + (H - 2.5) * t, sin(a) * k, cos(a), .25, sin(a), j, t * 9)); } ring.push(w); } for (let i = 0; i < 7; i++) for (let j = 0; j < q; j++) g.tri(ring[i][j], ring[i + 1][j + 1], ring[i][j + 1]).tri(ring[i][j], ring[i + 1][j], ring[i + 1][j + 1]);
  for (let i = 0; i < rows; i++) { const t = pow((i + .4) / rows, .92), y = .9 + (H - 1.2) * t; for (let j = 0; j < m; j++) { const a = i * 2.1 + j / m * TAU + r.range(-.4, .4), l = rad(t) * r.range(.70, 1.12), w = (lv ? 2.3 : r.range(1.25, 1.75)) * (.50 + .50 * (1 - t)), lit = r.range(.80, 1.16); const c = lv ? 1 : 2; for (let q = 0; q < c; q++) { const f = c > 1 ? .66 + .36 * q : .88, b = a + (q ? .24 : -.24); leaf(g, NEEDLE, lit * (.70 + .30 * f), clamp(.50 + .50 * f * (.6 + .4 * t), 0, 1), r.int(0, 255)); puff(g, [cos(b) * l * f, y - l * .10 * f, sin(b) * l * f], w * r.range(.95, 1.25), w * r.range(.62, .86), r.range(-.35, .35), norm([cos(b) * .9, .55, sin(b) * .9]), r() < .6 ? 'pinC' : 'bush', { f: 60, mirror: r() < .5 }); } } }
  for (let i = 0; i < 3; i++) { leaf(g, NEEDLE, 1, .95, i * 80); puff(g, [0, H - .5 + i * .8, 0], .85 - i * .22, .9, 0, [0, 1, 0], 'pinC', { f: 70 }); } return leafGeometry(g);      // clusters that turn to the eye, like the crowns of the other trees (life_trees.js): single cards of this size read as maple leaves
}
// crown for a trunk of height 1 (scaled by the instance: 36 m): narrow cone, cords of needles hanging from boughs that sink. lv 0 for the camera, 1 far, 2 only for the shadow
function crown(v, lv) {
  const g = new GeoBuilder(), r = makeRng(311 + v), H = 36, c0 = [.34, .42, .30][v], rows = [17, 9, 7][lv], m = [6, 4, 3][lv]; for (let i = 0; i < rows; i++) { const t = (i + .5) / rows, y = H * (c0 + (1 - c0) * t), L = [4.6, 4.1, 5.0][v] * pow(1 - t, .66) * (t < .10 ? .62 : 1) + .4; for (let j = 0; j < m; j++) { if (t < .3 && r() < .22) continue; const a = i * 2.1 + j / m * TAU + r.range(-.4, .4), l = L * r.range(.68, 1.15), sink = .20 + .12 * t, e = [cos(a) * l, y - l * sink, sin(a) * l]; if (lv < 1 && t < .24) stick(g, [[cos(a) * .15, y, sin(a) * .15], [cos(a) * l * .55, y - l * sink * .35, sin(a) * l * .55], e], .07, .015, 3);
      const cs = lv ? 1 : 2; for (let q = 0; q < cs; q++) { const f = lv ? .62 : .48 + .42 * q, w = lv ? L * .8 + 1.1 : r.range(2.0, 3.0) * (.62 + .38 * (1 - t)); spray(g, r, [e[0] * f, lerp(y, e[1], f) + w * .22, e[2] * f], a + r.range(-.6, .6), w, r.range(.72, 1.02), clamp((.34 + .5 * f) * (.62 + .45 * t), 0, 1), norm([cos(a) * .85, .6, sin(a) * .85])); } } }
  if (lv < 2) for (let i = 0; i < 4; i++) spray(g, r, [0, H + .6, 0], i * 1.57, 2.2, .95, .9, [0, 1, 0]); return g.geometry();
}
// a heavy bough that reaches over the water: runs along +x from the trunk, 11 m long, a curtain of sprays below it
function bough(v, lv) {
  const g = new GeoBuilder(), r = makeRng(511 + v), L = [11.5, 9.5, 12.5][v], n = lv ? 4 : 8, P = []; for (let i = 0; i <= n; i++) { const t = i / n; P.push([t * L, 1.1 * sin(t * 2.6) - 1.7 * t * t + (lv ? 0 : r.range(-.10, .10)), .9 * sin(t * 2.2 + v) * t + (lv ? 0 : r.range(-.15, .15))]); }
  if (lv < 2) stick(g, P, .24, .03, lv ? 4 : 7, '#75614f', .55); const at = t => { const q = t * n, i = min(n - 1, q | 0), f = q - i; return [0, 1, 2].map(j => lerp(P[i][j], P[i + 1][j], f)); };
  const m = [13, 8, 7][lv]; for (let i = 0; i < m; i++) for (const s of [-1, 1]) { const t = .14 + .86 * (i + r() * .7) / m, p = at(min(1, t)), l = (1 - .55 * t) * r.range(1.8, 3.4), a = s * r.range(.8, 1.35), e = [p[0] + cos(a) * l, p[1] - l * .16 + r.range(-.2, .25), p[2] + sin(a) * l]; if (!lv) stick(g, [p, e], .045, .01, 3); const cs = lv ? 1 : 3; for (let q = 0; q < cs; q++) { const f = lv ? .6 : .3 + .32 * q, w = lv ? 2.7 : r.range(1.5, 2.3); spray(g, r, [lerp(p[0], e[0], f), lerp(p[1], e[1], f) + .15, lerp(p[2], e[2], f)], a + r.range(-.7, .7), w, r.range(.72, 1.0), .5 + .3 * f, norm([cos(a) * .4, .85, sin(a) * .4])); } }
  return g.geometry();
}
// a frond that rises from the heart of the plant and bends over: three pieces of card, dark at the foot, light at the tip
function frond(g, x, y, z, a, w, h, out, cell, z0, ao, seed) { const [u0, v0, u1, v1] = leafUV(cell), c = cos(a), s = sin(a), n = 3; leaf(g, SOFT, 1, 1, seed); let p = null; for (let i = 0; i <= n; i++) { const t = i / n, b = t * 1.75, X = out * (1 - cos(b)) * .82, Y = h * sin(b), W = w * (.55 + .45 * sin(t * 2.4 + .3)) / 2, k = z0 * lerp(.42, 1.08, t), N = norm([-c * cos(b) * .55 + c * t * .5, .55 + .6 * t, -s * cos(b) * .55 + s * t * .5]); g.rgb(min(1, k * lerp(.50, .74, seed / 255)), min(1, k * lerp(.66, .78, seed / 255)), min(1, k * lerp(.52, .40, seed / 255))); g._ao = 255 * lerp(ao * .28, ao, pow(t, .7)); g._ro = 110 * t;
    const e = .62, NL = norm([N[0] - s * e, N[1], N[2] + c * e]), NR = norm([N[0] + s * e, N[1], N[2] - c * e]);      // the leaflets of the two sides fall away from the rib: light on one half, shade on the other
    const q = [g.v(x + c * X - s * W, y + Y - W * .22, z + s * X + c * W, ...NL, u0, lerp(v0, v1, t)), g.v(x + c * X + s * W, y + Y - W * .22, z + s * X - c * W, ...NR, u1, lerp(v0, v1, t))]; if (p) g.tri(p[0], p[1], q[1]).tri(p[0], q[1], q[0]); p = q; } }
// what grows on the ground: 0 fern, 1 bamboo grass (knee-high, broad pointed leaves), 2 evergreen bush, 3 grass
function clump(v) {
  const g = new GeoBuilder(), r = makeRng(611 + v), n = [9, 12, 16, 7][v]; if (v === 0) { for (let i = 0; i < 12; i++) { const a = i * 2.39996 + r.range(-.25, .25), old = i < 7; frond(g, cos(a) * .06, -.05, sin(a) * .06, a, r.range(.62, .82), (old ? .50 : .92) * r.range(.85, 1.15), (old ? .98 : .55) * r.range(.9, 1.15), 'fern', r.range(.78, 1.12), old ? .82 : 1, r.int(0, 255)); } return g.geometry(); } for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * .5, c = cos(a), s = sin(a), q = v === 1 ? r() * .75 : v === 2 ? .28 : .08, h = [.95, .8, .85, .55][v] * r.range(.8, 1.15), out = [.62, .40, .34, .28][v] * h, w = [.98, .85, .85, .75][v] * r.range(.85, 1.15), y = v === 2 ? .25 + .75 * r() : v === 1 ? .15 * r() : 0, z0 = r.range(.68, .98);
    leaf(g, v === 2 ? GREEN : SOFT, z0, v === 2 ? .45 + .5 * y : .72, r.int(0, 255)); g.rgb(z0 * .66, z0 * .74, z0 * .66); card(g, [c * q, y - .06, s * q], [-s * w / 2, 0, c * w / 2], [c * out, h * (v === 2 ? .7 : 1), s * out], norm([c * .7, 1, s * .7]), ['fern', r() < .5 ? 'bamA' : 'bamB', 'leafy', 'grass'][v], { f0: 0, f1: [70, 60, 30, 110][v], mirror: r() < .5 }); }
  return g.geometry();
}
let MODEL = null; export const model = () => MODEL ||= { skirt: [0, 1].map(v => [0, 1].map(l => skirt(v, l))), crown: [0, 1, 2].map(v => [0, 1, 2].map(l => crown(v, l))), bough: [0, 1, 2].map(v => [0, 1, 2].map(l => bough(v, l))), clump: [0, 1, 2, 3].map(clump) };
const group = () => { const o = new THREE.Group(); o.matrixAutoUpdate = false; return o; };
export function greens(ctx, s0, L) {
  const M = model(), mat = ctx.scene.getObjectByName('life-cedar0-0').material, near = group(), far = group(), dens = ctx.quality.density, low = ctx.quality.name === 'low', r = makeRng(s0 + 71);
  const put = (o, geo, list, data, name, cast = false, seen = true) => { if (!list.length) return; const m = instanced(geo, mat, list, { cast, name, data }); if (!seen) m.layers.disable(0); o.add(m); return m; };
  const D = () => [0, .5, r(), 0];      // snow, hue, random, cell
  const T = trees(s0, s0 + L), C = [0, 1, 2].map(() => ({ m: [], d: [] })), B = [0, 1, 2].map(() => ({ m: [], d: [] })), Z = { m: [], d: [] }, E = [0, 1].map(() => ({ m: [], d: [] }));
  for (const t of T) { const [x, y, z] = at(t, s0), v = t.id % 3, q = hem(t) ? E[t.id % 2] : t.u > 13 ? Z : C[v], w = t.H / 36 * (hem(t) ? lerp(.98, 1.34, hash(t.id, 9, 4)) : 1), f = lerp(.85, 1.2, hash(t.id, 5, 1)) * (t.bank ? 1.12 : 1); q.m.push(M4(x, y, z, hash(t.id, 7, 2) * 6.28, w * f, w, w * f)); q.d.push(...D());
    if (t.bough > .05) { const n = t.bough > .7 ? 3 : 2; for (let i = 0; i < n; i++) { if (hash(t.id, i, 21) > t.bough * (t.d > 0 ? .80 : 1.15)) continue; const e = B[(t.id + i) % 3], h = 16.2 + i * 3.6 + 2.2 * hash(t.id, i, 23), a = (hash(t.id, i, 25) - .5) * .9, s = lerp(1.0, 1.32, hash(t.id, i, 27)); e.m.push(M4(x - t.d * t.R * .6, y * .3 + h, z, (t.d > 0 ? PI : 0) + a, s, s * .9, s)); e.d.push(...D()); } } }
  // the shadows need one shape only: all crowns of the chunk in one call, all boughs in another. Trees that stand behind three others show their coarse crown from the start
  const all = Q => ({ m: Q.flatMap(q => q.m), d: Q.flatMap(q => q.d) }), cs = all(C), bs = all(B), es = all(E); E.forEach((q, v) => { put(near, M.skirt[v][low ? 1 : 0], q.m, q.d, 'torii-skirt'); put(far, M.skirt[v][1], q.m, q.d, 'torii-skirt-far'); }); C.forEach((q, v) => put(near, M.crown[v][low ? 1 : 0], q.m, q.d, 'torii-crown')); put(near, M.crown[0][1], Z.m, Z.d, 'torii-crown-deep'); const zs = { m: [...cs.m, ...Z.m], d: [...cs.d, ...Z.d] }, thin = (q, k) => { const n = q.m.length; return { m: q.m.filter((_, i) => i % k), d: q.d.filter((_, i) => (i >> 2) % k), n }; }, sh = thin({ m: [...zs.m, ...es.m], d: [...zs.d, ...es.d] }, 3), bh = thin(bs, 3);      // every third crown and bough throws no shadow: the wood gets its flecks of sun and nobody counts
  put(near, M.crown[1][2], sh.m, sh.d, 'torii-crown-shade', true, false); put(far, M.crown[0][1], zs.m, zs.d, 'torii-crown-far', true);
  B.forEach((q, v) => put(near, M.bough[v][low ? 1 : 0], q.m, q.d, 'torii-bough')); put(near, M.bough[0][2], bh.m, bh.d, 'torii-bough-shade', true, false); put(far, M.bough[0][1], bs.m, bs.d, 'torii-bough-far', true);
  // ground cover: thick along the bank and in the light, thin in the depth
  const G = [0, 1, 2, 3].map(() => ({ m: [], d: [] })); for (const d of [-1, 1]) for (let i = 0; i < L * 19 * dens; i++) { const u = .5 + 15 * pow(r(), 1.7), S = s0 + r() * L, a = r() * 6.28, p = r(), z = r.range(.6, 1.15), rnd = r(); if (S < 682 || S > 797 || atStone(d, u, S)) continue; let v = p < .5 ? 0 : p < .78 ? 1 : p < .86 ? 2 : 3; const patch = noise2(S * .22, u * .3 + d * 9, 3); if (patch > .62 && v === 0) v = 1; if (patch < .25) continue;
    const free = open(d, u, S, -.75); if (free) { const q = Math.abs(d < 0 ? pathAt(u, S)[1] : brookAt(u, S)[1]); if (S > 790 || S < 685 || (q < 1.7 && S < (d < 0 ? 726 : 790) && S > (d < 0 ? 706 : 754)) || p > .82) continue; if (p > .34) v = 3; } const y = ground(d, u, S); if (y < .22) continue; G[v].m.push(M4(d * (EDGE + u), y, -(S - s0), a, z * (v === 1 ? 1.35 : 1.15), z * (free ? v === 3 ? .75 : .6 : 1), z * (v === 1 ? 1.35 : 1.15))); G[v].d.push(0, .5, rnd, 0); }
  if (s0 === S0) for (const d of [-1, 1]) for (let i = 0; i < 130 * dens; i++) { const u = 3 + 46 * r(), S = 683.6 + 7 * r() * r(), v = r() < .62 ? 2 : 0, q = v === 2 ? r.range(1.3, 2.9) : r.range(.9, 1.5); if (u < 5.5 && S < 685) continue; G[v].m.push(M4(d * (EDGE + u), ground(d, u, S) - .05, -(S - s0), r() * 6.28, q, q * r.range(.8, 1.15), q)); G[v].d.push(...D()); }      // the hem of the wood on the side of the festival
  G.forEach((q, v) => { const m = put(near, M.clump[v], q.m, q.d, 'torii-low', false); if (m) m.userData.noMirror = v !== 0; });
  return { near, far };
}
