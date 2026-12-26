// Obstacles that come with the steps of the difficulty (tuning.js STEPS), part one: what stands on the roof. stack (a wall of barrels), row (one line over all lanes), kasa (an umbrella that springs open).
// Interface, the same as in props_move.js; props.js and props_ev.js call it:
//   MOVE   { name: [max, casts shadow, g => geometry] }   moving parts, drawn by Events.put(name, ..) in instance batches: no draw call while nobody needs them (names start with b-)
//   GEO    { name: () => geometry }                       standing parts, one pooled mesh each. All of them are built while the world is built, never during play
//   class  make(o, S) -> { geo, lamps } | null            what stands still for obstacle o at ring position S (lamps as in props_geo.js), null: nothing stands still
//          step(o, e, P, dt, t, tau, x, z)                once per frame while it is less than 230 m ahead. e: scratch object of this obstacle (e.v speed there), tau: seconds until he arrives, x z: where the rules see it, in the boat frame
//          smash(o, v) -> true                            he ran into it
//   stack  sake casks, chests and rice bales, or lacquered chests with lamps, by place and by the seed of the obstacle (PLACE). When he hits it the standing mesh goes away and the same pieces fly on as loose ones (FALL, Events.junk)
//   row    every lane has its own mesh and draws what joins it to the next lane on its right, so any set of lanes is one unbroken line. The lamps of the high row hang freely and swing after him
//   kasa   the roof of the umbrella is one shape, the open one: folded, open and blown inside out are only its size across and along (kasa())
// The language of the picture: a band of red and white arrow feathers (sash) that point outwards means "go round", on every wall and nowhere else; indigo cloth with the white crest of the canal and a line of amber lamps means "this goes over all lanes": high up = slide, low = jump.
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { signUV } from '../world/signs.js';
import { BOAT, LANE_W } from '../config.js';
import { clamp, smooth } from '../util.js';
import { TS } from './boats_mat.js';
import { bar, bev, pole, lantern, lid } from './boats_hull.js';
import { FINE, SPIRAL } from './props_geo.js';
import { runSpeed, KASA_T } from './tuning.js';

const R = BOAT.ROOF_Y, OY = 10, PI2 = Math.PI * 2, LR = [-1, 1], WARM = [1, .52, .20];
const ring = (x, y, z, r, n = 14) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * PI2) * r, y + Math.sin(i / n * PI2) * r, z]);
const build = f => () => { const g = new GeoBuilder(); f(g); return g.geometry(); };
// rows of vertices to a skin. flip: seen from the other side
const skin = (g, rows, flip) => { for (let j = 1; j < rows.length; j++) { const p = rows[j - 1], q = rows[j]; for (let i = 0; i < p.length - 1; i++) flip ? g.tri(p[i], q[i + 1], p[i + 1]).tri(p[i], q[i], q[i + 1]) : g.tri(p[i], p[i + 1], q[i + 1]).tri(p[i], q[i + 1], q[i]); } };

// --- the band of arrow feathers (yabane): a red and white cloth from x0 to x1 at height y, w high, tied round what stands behind it. front(x) = how far that comes forward. The feathers point away from its middle: go round
const FEATHER = .205;      // metres of one feather along the band
export function sash(g, x0, x1, y, w, front, { wrap = .30, tip = .17, sag = .035, red = '#c4190d', emit = .55, tails = true } = {}) {
  const n = FINE.on ? 26 : 12, V = FINE.on ? [-1, -.5, 0, .5, 1] : [-1, 0, 1], k = .34 / FEATHER, cx = (x0 + x1) / 2, h = (x1 - x0) / 2, rows = V.map(() => []), P = [[-h - .012, -wrap]]; for (let i = 0; i <= n; i++) P.push([-h + 2 * h * i / n, 0]); P.push([h + .012, -wrap]); g.set(TS.CLOTH, red, { emit });
  // pulled tight at both ends, where it is gathered; there the folds start and run out towards the middle
  for (const [X, d] of P) { const q = Math.min(1, Math.abs(X) / h), e = smooth(.55, 1, q), s = d ? Math.sign(X) : 0, nar = 1 - .30 * smooth(.84, 1, q), z = front(clamp(cx + X, x0, x1)) + d, dy = -sag * (1 - q * q);
    V.forEach((v, j) => { const f = v * 5.2 + X * 2.1, A = .003 + .013 * e; rows[j].push(g.v(cx + X, y + dy + v * w / 2 * nar + .005 * Math.sin(X * 7 + v * 2), z + .012 + A * Math.cos(f) + .005 * Math.sin(X * 11 + v), s, 5.2 * 2 / w * A * Math.sin(f), s ? .15 : 1 - .06 * e, (Math.abs(X) + (d ? wrap : 0) + Math.abs(v) * tip) * k + .17, y + v * w / 2, (.80 + .20 * Math.cos(f)) * (s ? .6 : 1) * (Math.abs(v) === 1 ? .9 : 1))); }); } skin(g, rows);
  if (tails) for (const s of LR) { const X = cx + s * (h - .17), z = front(X) + .03; for (const [i, l] of [[0, .40], [1, .31]]) { const q = []; for (let a = 0; a < 4; a++) { const u = a / 3, r = []; for (let b = 0; b < 3; b++) { const e = (b - 1) * (.030 + .042 * u); g.set(SURF.FABRIC, i ? '#efe6d6' : red, { emit: emit * .8 }); r.push(g.v(X + s * (i - .35) * .13 * u + e, y - sag * .3 - u * l + (b === 1 ? .02 * u : 0), z + .02 + .03 * Math.sin(u * 3 + i * 2) + (b === 1 ? .014 : 0), (b - 1) * .8, 0, 1, e, u * l, .7 + .3 * u)); } q.unshift(r); } skin(g, q); } g.set(SURF.FABRIC, red, { emit: emit * .7 }); g.push().translate(X, y - sag * .3, z + .022).scale(1, 1.25, .62); g.sphere(0, 0, 0, .058, FINE.on ? 10 : 7, FINE.on ? 7 : 5); g.pop(); }
}
// the pair of lamps that goes with it, white above and red below: round paper lanterns on an iron arm
function lamp2(g, x, y, z, r, h) {
  const P = [[.60, 0], [.90, .13], [1, .38], [1.01, .47], [1.01, .47], [1, .62], [.90, .87], [.60, 1]], seg = FINE.on ? 14 : 9, rows = [[], []]; P.forEach(([k, v], j) => { const lo = j < 4, a = P[Math.max(0, j - 1)], b = P[Math.min(7, j + 1)], ny = -(b[0] - a[0]) * r / (Math.max(.05, b[1] - a[1]) * h), q = []; g.set(SURF.LANTERN, lo ? '#e02a14' : '#fff2dc', { emit: lo ? 9 : 10, seed: 17 }); for (let i = 0; i <= seg; i++) { const t = i / seg * PI2, c = Math.sin(t), s = Math.cos(t); q.push(g.v(x + c * r * k, y - h + v * h, z + s * r * k, c, ny, s, i / seg, v)); } rows[lo ? 0 : 1].push(q); });
  for (const q of rows) skin(g, q); g.set(SURF.LACQUER, '#17110e', { ao: .9 }); for (const [a, b, c, d] of [[y - .012, y + .022, .62, .55], [y - h - .020, y - h + .012, .55, .62]]) g.cyl([x, a, z], [x, b, z], r * c, r * d, 8);
}
// the same on an iron rod that stands on the edge of the roof and bends outwards at its end
function lamp(g, s, x, y, z, r = .15, h = .40) { g.set(SURF.IRON, '#8a847c'); pole(g, [[s * (x + .10), 0, z - .10], [s * (x + .10), y + .10, z - .10], [s * (x + .06), y + .16, z - .06], [s * x, y + .16, z]], .014, 5); pole(g, [[s * x, y + .16, z], [s * x, y, z]], .006, 4); bar(g, s * (x + .04), 0, z - .17, s * (x + .16), .03, z - .03, 'x', '-y'); lamp2(g, s * x, y, z, r, h); }
// dark tarpaulin under every load: it cuts it out of every roof
function tarp(g, d0 = -.66, d1 = .74) { g.set(SURF.FABRIC, '#17130f', { rough: .2 }); g.box(-1.46, .002, d0, 1.46, .012, d1, { skip: '-y' }); g.set(SURF.ROPE, '#a08858'); for (const z of [d0 + .03, d1 - .03]) pole(g, [[-1.45, .014, z], [1.45, .014, z]], .010, 4); }
// a flat rope laid round something: three rows of vertices, round in the light. P: points with the direction it looks to
function strap(g, P, r, tint = '#e0cc96') { g.set(SURF.ROPE, tint); const rows = [[], [], []]; let u = 0; P.forEach(([x, y, z, nx, ny, nz], i) => { if (i) u += Math.hypot(x - P[i - 1][0], y - P[i - 1][1], z - P[i - 1][2]); const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, s = [(ny * d[2] - nz * d[1]) / l, (nz * d[0] - nx * d[2]) / l, (nx * d[1] - ny * d[0]) / l]; [-1, 0, 1].forEach((k, j) => rows[j].push(g.v(x + s[0] * k * r + nx * (j === 1 ? r * .9 : 0), y + s[1] * k * r + ny * (j === 1 ? r * .9 : 0), z + s[2] * k * r + nz * (j === 1 ? r * .9 : 0), nx + s[0] * k * 1.2, ny + s[1] * k * 1.2, nz + s[2] * k * 1.2, u, k * r * 1.5 + .1, j === 1 ? 1 : .6))); }); skin(g, rows); }

// --- stack ------------------------------------------------------------------------------------------------------------------------------------------------------
// one barrel of the pile, only the side he can see: straw mat with the brush label of its brew, two ropes. top: its lid is seen
function taru(g, x, y, z, b, top, sd) {
  const uv = signUV('pr-taru'), n = FINE.on ? 13 : 8, A = 2.05, R0 = .322, S = [[.96, 0, 0], [1.025, .16, .24], [1.03, .46, .70], [.955, .65, 1]], a0 = (sd % 7 - 3) * .055, rows = [], W = i => { const t = (i / n * 2 - 1) * A; return [Math.sin(t + a0), Math.cos(t + a0), t]; };
  g.set(SURF.SIGN, ['#fff', '#f2e8d4', '#fffaf0'][sd % 3], { rough: .3, emit: .12 }); S.forEach(([k, h, v], j) => { const q = []; for (let i = 0; i <= n; i++) { const [s, c, t] = W(i); q.push(g.v(x + s * R0 * k, y + h, z + c * R0 * k, s, [-.25, -.05, .05, .3][j], c, uv[0] + (uv[2] - uv[0]) * (b + clamp(.5 + t / Math.PI, .02, .98)) / 3, uv[1] + (uv[3] - uv[1]) * v, (.45 + .55 * v) * (.55 + .45 * Math.max(0, Math.cos(t))) * (j === 3 && !top ? .6 : 1))); } rows.push(q); }); skin(g, rows);
  for (const h of [.055, .595]) { const P = []; for (let i = 0; i <= n; i++) { const [s, c] = W(i), r = R0 * (h < .3 ? .985 : .975); P.push([x + s * r, y + h, z + c * r, s, 0, c]); } strap(g, P, .021); }
  if (top) { g.set(SURF.STRAW, '#f0dca8'); const m = 14, q = [[], []]; for (let i = 0; i <= m; i++) { const t = i / m * PI2, s = Math.sin(t), c = Math.cos(t); q[0].push(g.v(x + s * R0 * .97, y + .645, z + c * R0 * .97, s * .5, .9, c * .5, t * .3, 0)); q[1].push(g.v(x + s * R0 * .70, y + .69, z + c * R0 * .70, s * .2, 1, c * .2, t * .3, .1)); } skin(g, q); const c = g.v(x, y + .705, z, 0, 1, 0, .5, .3); for (let i = 0; i < m; i++) g.tri(c, q[1][i], q[1][i + 1]); }
}
const PILE = [[-1.005, -.335, .335, 1.005], [-1.005, -.335, .335, 1.005], [-1.005, -.335, .335, 1.005], [-.335, .335]];
function casks(g) {
  tarp(g, -.50, .74); const H = .69; g.set(SURF.WOOD_BEAM, '#a8784e'); for (const z of [-.22, .20]) bar(g, -1.36, .012, z, 1.36, .055, z + .08, 'x', '-y');
  PILE.forEach((q, j) => { const y = .055 + j * H; q.forEach((x, i) => { const top = j === 3 || j === 2 && Math.abs(x) > 1; taru(g, x + (i * 7 + j * 3) % 3 * .006 - .006, y, .02 + ((i + j) & 1) * .025, (i + j * 2 + (j >> 1)) % 3, top, i * 5 + j * 3); }); if (j < 3) { g.set(SURF.WOOD_CEDAR, '#d8b48a'); const w = 1.36; bar(g, -w, y + .652, .05, w, y + .688, .30, 'x', '-z'); bar(g, -w, y + .652, -.28, w, y + .688, -.05, 'x', '-y+z'); } });
  // back of the pile: nobody sees it, but the sun does
  g.set(SURF.STRAW, '#a08a60', { ao: .4 }); g.box(-1.30, .03, -.26, 1.30, 2.05, -.12); g.box(-.62, 2.05, -.26, .62, 2.70, -.12);
}

// head of a forged nail, looks at him: five vertices
const stud = (g, x, y, z, r) => { const c = g.v(x, y, z + r * .7, 0, 0, 1, .5, .5), q = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => g.v(x + a * r, y + b * r, z, a, b, .5, a * r, b * r)); for (let i = 0; i < 4; i++) g.tri(c, q[i], q[(i + 1) % 4]); };
// iron-bound chest, only what one sees from the front
function coffer(g, x, y, z, w, h, d, t) {
  g.set(SURF.WOOD_BEAM, t, { seed: 240, emit: .10 }); bev(g, x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, 'x', .012, .5); g.set(SURF.IRON, '#8a847c'); for (const q of [-.45, -.17, .17, .45]) { const X = x + q * w; bar(g, X - .022, y, z, X + .022, y + h + .008, z + d / 2 + .009, 'y', '-y-z'); if (FINE.on) for (const v of [.16, .50, .84]) stud(g, X, y + h * v, z + d / 2 + .009, .017); }
  bar(g, x - w / 2 - .007, y + h * .60, z, x + w / 2 + .007, y + h * .60 + .030, z + d / 2 + .012, 'x', '-z'); g.set(SURF.BRASS, '#e8c070'); bar(g, x - .062, y + h * .40, z + d / 2, x + .062, y + h * .80, z + d / 2 + .026, 'y', '-z'); g.set(SURF.PLAIN, '#0a0806'); bar(g, x - .011, y + h * .48, z + d / 2 + .020, x + .011, y + h * .64, z + d / 2 + .0275, 'y', '-z');
}
// rice bale lying along z, its plaited lid towards him
function hyo(g, x, y, z, l, r, sd) {
  const n = FINE.on ? 14 : 9, S = [[l, .80], [l - .03, .96], [l * .80, 1.02], [l * .52, .97], [l * .20, 1.03], [-l * .3, 1.0]], rows = []; g.set(SURF.STRAW, ['#fff0d8', '#f4dcc0', '#ffe9cc'][sd % 3], { seed: sd * 31, emit: .10 });
  S.forEach(([Z, k], j) => { const q = []; for (let i = 0; i <= n; i++) { const t = i / n * PI2, c = Math.cos(t), s = Math.sin(t); q.push(g.v(x + c * r * k, y + s * r * k, z + Z, c, s, j < 2 ? .7 : 0, Z + sd, t * r, (.62 + .38 * s) * (j > 3 ? .6 : 1))); } rows.push(q); }); skin(g, rows, true);
  g.set(TS.LID, ['#fff6e4', '#ffffff', '#f2e6cc', '#fffaf0'][sd & 3], { seed: sd * 13 & 255 }); { const c = g.v(x, y, z + l + .03, 0, 0, 1, 0, 0), id = []; for (let i = 0; i <= n; i++) { const t = i / n * PI2 + sd, a = Math.sin(t), b = Math.cos(t); id.push(g.v(x + b * r * .81, y + a * r * .81, z + l, b * .12, a * .12, 1, b, a)); } for (let i = 0; i < n; i++) g.tri(c, id[i], id[i + 1]); }
  for (const [Z, k] of [[l * .80, 1.02], [l * .66, .995]]) { const P = []; for (let i = 0; i <= n; i++) { const t = i / n * PI2, c = Math.cos(t), a = Math.sin(t); P.push([x + c * r * k, y + a * r * k, z + Z, c, a, 0]); } strap(g, P, .017, '#dcc68c'); }
}
function bales(g) { // two layers of money chests, seven rice bales on top of them, roped down
  tarp(g, -.50, .74); g.set(SURF.WOOD_BEAM, '#a8784e'); for (const z of [-.26, .22]) bar(g, -1.36, .012, z, 1.36, .07, z + .10, 'x', '-y'); const T = ['#ffd8a4', '#ffe4b8', '#f0c890'];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) coffer(g, -.905 + i * .905 + (j ? .012 : -.01) * (i - 1), .07 + j * .455, .02 - ((i + j) & 1) * .035, .885, .445, .62, T[(i + j * 2) % 3]);
  const y0 = .07 + .91; for (const [x, j, i] of [[-.99, 0, 0], [-.33, 0, 1], [.33, 0, 2], [.99, 0, 3], [-.66, 1, 4], [0, 1, 5], [.66, 1, 6], [-.33, 2, 7], [.33, 2, 8]]) hyo(g, x, y0 + .325 + j * .565, ((i * 5) % 3 - 1) * .03 - .04, .40, .322, i);
  g.set(SURF.STRAW, '#a08a60', { ao: .4 }); g.box(-1.30, .98, -.30, 1.30, 1.60, -.16); g.box(-.95, 1.60, -.30, .95, 2.20, -.16);
}
// lacquered travelling chest: black or deep red, lid with an overhang, gilt corners, the crest of the canal in gilt on its front
const RUNS = (() => { const o = []; let a = SPIRAL[0], p = a, d = null; for (const q of SPIRAL.slice(1)) { const e = [q[0] - p[0], q[1] - p[1]]; if (d && (e[0] !== d[0] || e[1] !== d[1])) { o.push([a, p]); a = p; } d = e; p = q; } o.push([a, p]); return o; })();
function hako(g, x, y, z, w, h, d, col, crest) {
  const F = z + d / 2, lidH = h * .22, e = col === '#17100e' ? 0 : .35; g.set(SURF.LACQUER, col, { emit: e }); bev(g, x - w / 2 + .012, y, z - d / 2 + .012, x + w / 2 - .012, y + h - lidH, F - .012, 'x', .012, .6); bev(g, x - w / 2, y + h - lidH + .006, z - d / 2, x + w / 2, y + h, F, 'x', .018);
  const c = .10, gilt = FINE.on ? (...a) => bev(g, ...a, 'x', .006) : (...a) => bar(g, ...a, 'x', '-z'); g.set(SURF.GOLD, '#fff', { emit: .12 });
  for (const s of LR) { const X = x + s * (w / 2 - .012); for (const [a, b] of [[y, y + c], [y + h - lidH - c, y + h - lidH]]) { gilt(X - s * c, a, F - .05, X + s * .004, b, F - .007); gilt(X - s * c * .42, a > y ? a - .05 : a, F - .05, X + s * .004, a > y ? b : b + .05, F - .0055); } gilt(x + s * (w / 2 - .10), y + h - lidH + .004, F - .10, x + s * (w / 2 + .004), y + h + .004, F + .005); } gilt(x - w / 2 + .02, y + h - lidH - .016, F - .04, x + w / 2 - .02, y + h - lidH + .004, F - .004);
  { const X0 = x - w / 2 + .055, X1 = x + w / 2 - .055, Y0 = y + .045, Y1 = y + h - lidH - .055, Z = F - .0105, l = .007, n = { uv: [0, 0, 1, .05] }; g.set(SURF.GOLD, '#ffe6b0', { emit: .16 }); for (const v of [Y0, Y1]) g.quad([X0, v, Z], [X1, v, Z], [X1, v + l, Z], [X0, v + l, Z], n); for (const u of [X0, X1]) g.quad([u, Y0, Z], [u + l, Y0, Z], [u + l, Y1, Z], [u, Y1, Z], n); }
  if (crest) { const k = h * .068, cy = y + (h - lidH) / 2; g.set(SURF.GOLD, '#fff', { emit: .30 }); for (const [a, b] of RUNS) { const X0 = Math.min(a[0], b[0]) - 3.4, X1 = Math.max(a[0], b[0]) - 2.6, Y0 = Math.min(a[1], b[1]) - 3.4, Y1 = Math.max(a[1], b[1]) - 2.6; gilt(x + crest * X0 * k, cy - Y1 * k, F - .02, x + crest * X1 * k, cy - Y0 * k, F); } }
  else { g.set(SURF.BRASS, '#f0c878'); pole(g, ring(x, y + (h - lidH) * .52, F + .012, .062, FINE.on ? 12 : 8), .011, 4); bar(g, x - .05, y + (h - lidH) * .52 + .045, F - .02, x + .05, y + (h - lidH) * .52 + .085, F + .016, 'x', '-z'); }
}
// standing paper lamp in a lacquer frame
function andon(g, x, y, z, w, h, paper = '#ffe6b8', emit = 9) { g.set(SURF.LANTERN, paper, { emit, seed: 17 }); const a = w / 2 - .012, S = [[1, 0], [0, 1], [-1, 0], [0, -1]]; S.forEach(([c, s], i) => { const q = [-1, 1].flatMap(v => [-1, 0, 1].map(u => g.v(x + (s * a - c * -u * a), y + (v + 1) / 2 * h, z + (c * a - s * u * a), s, 0, c, .25 + u * .22, (v + 1) / 2 * .86 + .07))); g.tri(q[0], q[1], q[4]).tri(q[0], q[4], q[3]).tri(q[1], q[2], q[5]).tri(q[1], q[5], q[4]); }); g.set(SURF.LACQUER, '#17110e'); for (const s of LR) for (const t of LR) bar(g, x + s * w / 2 - .012, y - .02, z + t * w / 2 - .012, x + s * w / 2 + .012, y + h + .02, z + t * w / 2 + .012, 'y', '-y'); for (const [b, e] of [[y - .03, y + .012], [y + h - .01, y + h + .035]]) bar(g, x - w / 2 - .02, b, z - w / 2 - .02, x + w / 2 + .02, e, z + w / 2 + .02, 'x'); }
function boxes(g) { // the baggage of a great house: lacquered chests in three tiers, lamps on their shoulders and on top
  const K = '#17100e', V = '#8a1c12'; tarp(g, -.52, .74); g.set(SURF.WOOD_BEAM, '#6a4a34'); for (const z of [-.28, .22]) bar(g, -1.38, .012, z, 1.38, .08, z + .10, 'x', '-y');
  hako(g, -.70, .08, 0, 1.36, .78, .80, K, 1); hako(g, .70, .08, .02, 1.36, .78, .80, K, -1); hako(g, -.94, .88, 0, .86, .62, .72, V, 0); hako(g, 0, .88, .02, .96, .62, .74, K, 0); hako(g, .94, .88, -.01, .86, .62, .72, V, 0); hako(g, 0, 1.52, 0, 1.24, .66, .68, K, 1);
  for (const s of LR) andon(g, s * .98, 1.55, .05, .30, .46); andon(g, 0, 2.22, 0, .34, .48);
}

// --- row --------------------------------------------------------------------------------------------------------------------------------------------------------
// indigo cloth with the white crest: n panels of width w from x0, from y1 down to y0 in the plane z
function valance(g, x0, w, n, y1, y0, z, emit = .4, col = '#1d3f78') { const m = FINE.on ? 6 : 3; for (let p = 0; p < n; p++) { const rows = [[], []]; [y1, y0].forEach((y, j) => { for (let i = 0; i <= m; i++) { const u = i / m, a = u * PI2 * 1.5 + p * 1.7, A = j ? .020 : .008; g.set(TS.INK, col, { seed: 5, emit }); rows[1 - j].push(g.v(x0 + (p + .012 + .976 * u) * w, y + (j ? .006 * Math.sin(a * .7) : 0), z + A * Math.cos(a), j ? .30 * Math.sin(a) : .1 * Math.sin(a), 0, 1, u, 1 - j, .74 + .26 * Math.cos(a))); } }); skin(g, rows); } }
const PITCH = LANE_W / 9, GLOBE = LANE_W / 6;      // nine panels of cloth and six lamps from lane to lane: the line goes on over the water without a break
function gate(g) { // one lane of the high row: two posts, beam, bamboo lattice, cloth above and the rod for the lamps
  for (const s of LR) { g.set(SURF.WOOD_BEAM, '#7a5a48'); bev(g, s * 1.37, -.10, -.075, s * 1.51, 3.16, .075, 'y', .010); g.set(SURF.BRASS, '#e8c070'); bar(g, s * 1.355, -.02, -.09, s * 1.525, .26, .09, 'y', '-y'); bar(g, s * 1.355, 1.95, -.09, s * 1.525, 2.02, .09, 'y', ''); bar(g, s * 1.355, 3.12, -.09, s * 1.525, 3.24, .09, 'y', '-y'); g.set(SURF.WOOD_BEAM, '#8a6a4c', { ao: .9 }); bar(g, s * 1.17, -.004, -.44, s * 1.53, .055, .44, 'z', '-y'); g.set(SURF.WOOD_BEAM, '#7a5a48', { ao: .85 }); for (const e of LR) { g.push().translate(s * 1.44, .05, e * .38).rotateX(e * -.60); bar(g, -.035, 0, -.03, .035, .56, .03, 'y', '-y+y'); g.pop(); } }
  g.set(SURF.WOOD_BEAM, '#7a5a48'); bar(g, -1.44, 2.98, -.055, 1.44, 3.10, .055, 'x', '-x+x'); g.set(SURF.BAMBOO, '#d8c890'); pole(g, [[-1.44, 1.955, .10], [1.44, 1.955, .10]], .030, 7); for (let i = 0; i < 8; i++) { const x = -1.225 + i * .35; pole(g, [[x, 1.95, 0], [x, 3.0, 0]], .013, 4); } pole(g, [[-1.38, 2.32, .016], [1.38, 2.32, .016]], .013, 4); valance(g, -PITCH * 3.5, PITCH, 7, 3.02, 2.62, .085);
}
function log(g, x0, x1, y, z, r, sd, ends) { const n = FINE.on ? 11 : 8, m = 4, rows = [], c = ['#f2cf9c', '#e8c08c', '#f8dcb0'][sd % 3]; g.set(SURF.WOOD_BEAM, c, { emit: .08 }); for (let j = 0; j <= m; j++) { const x = x0 + (x1 - x0) * j / m, w = j % m ? 1 : 0, k = 1 + .035 * w * Math.sin(j * 2.1 + sd * 3), q = []; for (let i = 0; i <= n; i++) { const t = i / n * PI2, a = Math.cos(t), b = Math.sin(t), rr = r * k * (1 + .03 * w * Math.sin(t * 3 + sd)); q.push(g.v(x, y + b * rr, z + a * rr, 0, b, a, x + sd * 1.7, t * r, .5 + .5 * Math.max(0, .5 + b * .7))); } rows.push(q); } skin(g, rows, true); if (ends) for (const s of LR) { g.set(SURF.WOOD_BEAM, '#ffe8c4', { seed: 240 }); const X = s < 0 ? x0 : x1, k = g.v(X + s * .004, y, z, s, 0, 0, 0, 0), id = []; for (let i = 0; i <= n; i++) { const t = i / n * PI2; id.push(g.v(X, y + Math.sin(t) * r, z + Math.cos(t) * r, s, 0, 0, Math.sin(t) * r, Math.cos(t) * r)); } for (let i = 0; i < n; i++) s > 0 ? g.tri(k, id[i + 1], id[i]) : g.tri(k, id[i], id[i + 1]); } }
const LOGS = [[.182, .185, .180], [.182, -.185, .180], [.495, 0, .175]];
// cloth of the low row: over the upper log and down its front
function apron(g, x, w) { const Y = [[.650, -.10], [.688, .01], [.652, .122], [.53, .198], [.40, .238], [.338, .300], [.255, .372], [.125, .392]], m = FINE.on ? 6 : 3, rows = []; let L = 0; const D = Y.map(([y, z], i) => (L += i ? Math.hypot(y - Y[i - 1][0], z - Y[i - 1][1]) : 0)); Y.forEach(([y, z], j) => { const a = Y[Math.max(0, j - 1)], b = Y[Math.min(Y.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = []; g.set(TS.INK, '#1d3f78', { seed: 5, emit: .4 }); for (let i = 0; i <= m; i++) { const u = i / m, k = .012 * Math.sin(u * 9 + x * 5 + j * .5) * (j > 2 ? 1 : .3); q.push(g.v(x + (u - .5) * w, y, z + k + .008, .25 * Math.cos(u * 9 + x * 5), (b[1] - a[1]) / l, (a[0] - b[0]) / l, u, clamp((L - D[j]) / (w * 1.05), .02, .98), .9)); } rows.unshift(q); }); skin(g, rows); }
const lash = (g, x) => { for (const d of [-.028, .028]) { const P = [], n = FINE.on ? 14 : 9; for (let i = 0; i <= n; i++) { const t = -.75 + i / n * 4.65, Y = Math.sin(t), Z = Math.cos(t); P.push([x + d, .335 + Y * (Y > 0 ? .342 : .20), Z * (Y > 0 ? .378 - .20 * Y * Y : .378), 0, Y, Z]); } strap(g, P, .020); } };      // rope round all three logs
function fence(g) { // one lane of the low row
  tarp(g, -.62, .66); g.set(SURF.WOOD_BEAM, '#7a5638'); for (const x of [-1.22, -.41, .41, 1.22]) for (const e of LR) bar(g, x - .05, .012, e * .30, x + .05, .13, e * .46, 'z', '-y'); LOGS.forEach(([y, z, r], i) => log(g, -1.42, 1.42, y, z, r, i, true));
  for (const x of [-1.22, -.30, .30, 1.22]) lash(g, x); for (const x of [-1.3875, -.4625, .4625, 1.3875]) { g.set(SURF.IRON, '#8a847c'); pole(g, [[x, .60, .14], [x, .60, .32], [x, .50, .32]], .009, 4); lantern(g, x, .50, .32, .098, .27, '#ffc46a', { emit: 9, seg: FINE.on ? 10 : 7, rows: FINE.on ? 6 : 2 }); }
  for (const x of [-.925, 0, .925]) apron(g, x, .40);
}

// --- kasa -------------------------------------------------------------------------------------------------------------------------------------------------------
const SLANT = 1.52, OPEN = 1.23, SHUT = .15, SPRUNG = .22;      // length of a rib (m), half angle of the open and of the folded roof (rad), seconds it takes to open
// The oil-paper roof, open: axis y, its tip at the origin, facing +y. One white whirl is pasted on the coloured paper: when the roof turns it runs outwards. The last ring is the red and white of all walls, its feathers point away from the middle
function canopy(g, col) {
  const N = FINE.on ? 20 : 14, C = [.045, .5, .955], r1 = SLANT * Math.sin(OPEN), d1 = SLANT * Math.cos(OPEN), y = r => -d1 * Math.pow(r / r1, 1.18), sl = r => d1 * 1.18 * Math.pow(Math.max(r, .02) / r1, .18) / r1, cr = Math.cos(Math.PI / N);
  // a point of the skin: radius, place in ribs (i.0 = on a rib, i.5 = between two, where the paper hangs in), lift above it
  const at = (r, p, up, u, v, ao) => { const f = p - Math.floor(p), t = 1 - Math.abs(f * 2 - 1), a = p / N * PI2, s = Math.sin(a), k = Math.cos(a), m = r * (1 - (1 - cr) * t) * (1 - .035 * t * smooth(.7, 1, r / r1)), e = (f < .5 ? -1 : 1) * (t > .97 ? 0 : 1) * .42 * Math.min(1, r * 1.5); return g.v(s * m, y(r) - .045 * t * r / r1 + up, k * m, s * sl(r) - k * e, 1, k * sl(r) + s * e, u, v, ao); };
  const zone = (id, tint, rr, o, u) => { g.set(id, tint, o); skin(g, rr.map(r => { const q = []; for (let i = 0; i <= N; i++) for (const c of i < N ? C : [C[0]]) q.push(at(r, i + c, 0, u(r, c === .5), r, c === .5 ? 1 : .20)); return q; }), true); };
  zone(SURF.LACQUER, '#17100e', [.012, .10, .17], { rough: .1 }, r => r); zone(TS.CLOTH, col, [.17, .60, 1.04], { emit: .32 }, () => .51); zone(TS.CLOTH, '#c4190d', [1.04, 1.40], { emit: .42 }, (r, mid) => (r - 1.04 - (mid ? .13 : 0)) / .23 * .34 + .34); zone(TS.CLOTH, '#2a1c18', [1.40, r1], { emit: .1 }, () => .51);
  { g.set(TS.CLOTH, col, { emit: .32 }); const T = 1.9, n = Math.round(T * N * 2), a = [], b = []; for (let i = 0; i <= n; i++) { const q = i / n, p = i / 2 + .001, r = .25 + .70 * q, w = .030 + .062 * Math.sin(Math.min(1, q * 1.25 + .05) * Math.PI * .5) * (q > .93 ? (1 - q) / .07 : 1), k = i & 1 ? .035 : 0; a.push(at(r + k - w, p, .004, .17, r, i & 1 ? 1 : .45)); b.push(at(r + k + w, p, .004, .17, r, i & 1 ? 1 : .45)); } skin(g, [a, b], true); }
  g.set(SURF.GOLD, '#fff', { emit: .4 }); pole(g, Array.from({ length: 13 }, (_, i) => [Math.sin(i / 12 * PI2) * .165, y(.165) + .008, Math.cos(i / 12 * PI2) * .165]), .012, 4); g.sphere(0, .004, 0, .040, 8, 5); g.set(SURF.BAMBOO, '#e8d8a4', { emit: .1 }); for (let i = 0; i < N; i++) { const a = i / N * PI2, s = Math.sin(a), k = Math.cos(a), p = r => [s * r, y(r) + .004, k * r]; pole(g, [p(1.36), p(r1 + .055)], [.010, .014], 3); }      // the ends of the ribs stand out over the rim
}
// what it lies on: a sledge with a spring and two wheels of brass; the band in front says from the start what is coming
function sledge(g) {
  tarp(g, -.80, .82); for (const s of LR) { g.set(SURF.WOOD_BEAM, '#7a4a34'); bev(g, s * .40, .012, -.78, s * .52, .15, .60, 'z', .012); bar(g, s * .20, .012, .50, s * 1.10, .10, .58, 'x', '-y'); g.set(SURF.WOOD_BEAM, '#7a4a34'); for (const z of [-.62, .10]) { g.push().translate(0, 0, z); bar(g, s * .26, .15, -.05, s * .34, .42, .05, 'y', '-y'); g.pop(); } }
  g.set(SURF.LACQUER, '#17100e'); bev(g, -.60, .15, -.50, .60, .30, .34, 'x', .014); g.set(SURF.BRASS, '#e8c070'); for (const s of LR) for (const z of [-.46, .30]) bar(g, s * .52, .14, z - .05, s * .612, .312, z + .05, 'x', '-y'); { const P = []; for (let i = 0; i <= (FINE.on ? 40 : 22); i++) { const t = i / (FINE.on ? 40 : 22); P.push([Math.cos(t * PI2 * 5) * .095, .30 + t * .16, -.10 + Math.sin(t * PI2 * 5) * .095]); } g.set(SURF.IRON, '#b0aaa2'); pole(g, P, .013, 4); }
  g.set(SURF.WOOD_BEAM, '#8a5a40'); bar(g, -1.12, .035, .60, 1.12, .325, .635, 'x', '-y'); sash(g, -1.13, 1.13, .185, .25, () => .632, { wrap: .06, sag: 0, tails: false, tip: .11 }); for (const s of LR) lamp(g, s, 1.28, .80, .52, .14, .37);
}

export const KINDS = ['stack', 'row', 'kasa'], GEO = {
  casks: build(g => { casks(g); sash(g, -1.36, 1.36, 1.10, .40, () => .385); for (const s of LR) lamp(g, s, 1.28, .92, .50); }),
  bales: build(g => { bales(g); sash(g, -1.36, 1.36, 1.06, .40, () => .42); for (const s of LR) lamp(g, s, 1.28, .88, .52); }),
  boxes: build(g => { boxes(g); sash(g, -1.40, 1.40, .84, .36, () => .425); for (const s of LR) lamp(g, s, 1.28, .70, .54); }),
  gate: build(gate), fence: build(fence), sledge: build(sledge),
};
// How many: the course lays up to 11 umbrellas and 12 lanes of rows into the 230 m that are looked at. One that does not fit is a wall nobody sees, so there is room to spare
export const MOVE = {
  'b-globe': [72, false, g => { lantern(g, 0, -.035, 0, .232, .56, '#ffc46a', { ink: 5, emit: 8, seg: FINE.on ? 16 : 10 }); g.set(SURF.FABRIC, '#1d3f78', { emit: .5 }); pole(g, [[0, -.60, 0], [0, -.67, 0]], [.012, .026], 5); g.set(SURF.ROPE, '#e8d6a0'); pole(g, [[0, .02, 0], [0, -.04, 0]], .010, 4); }],
  // what joins the lanes of a row over the water between two roofs
  'b-gate': [8, true, g => { g.set(SURF.WOOD_BEAM, '#7a5a48'); bar(g, -.42, 2.98, -.055, .42, 3.10, .055, 'x', '-x+x'); g.set(SURF.BAMBOO, '#d8c890'); pole(g, [[-.42, 1.955, .10], [.42, 1.955, .10]], .030, 7); valance(g, -PITCH, PITCH, 2, 3.02, 2.62, .085); }],
  'b-fence': [8, true, g => { LOGS.forEach(([y, z, r], i) => log(g, -.46, .46, y, z, r, i, false)); for (const x of [-.425, .425]) lash(g, x); apron(g, 0, .40); }],
  'b-log': [8, true, g => log(g, -.72, .72, 0, 0, .18, 1, true)],
  'b-hako': [8, true, g => hako(g, 0, -.30, 0, .92, .60, .70, '#17100e', 1)],
  'b-strut': [20, false, g => { g.set(SURF.BAMBOO, '#d8c890'); pole(g, [[0, 0, 0], [0, 1, 0]], .026, 6); }],
  'b-cog': [20, false, g => { const r = .150; g.set(SURF.BRASS, '#f0c878', { emit: .15 }); pole(g, ring(0, 0, 0, r, 18), .022, 5); for (let i = 0; i < 12; i++) { const a = i / 12 * PI2; g.push().translate(Math.cos(a) * (r + .03), Math.sin(a) * (r + .03), 0).rotateZ(a); bar(g, -.022, -.018, -.018, .022, .018, .018, 'x', '-x-z'); g.pop(); } for (let i = 0; i < 5; i++) { const a = i / 5 * PI2; pole(g, [[0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0]], .012, 4); } g.sphere(0, 0, .012, .036, 8, 5); }],
  ...Object.fromEntries([['b-kasa0', '#1e6a44'], ['b-kasa1', '#d0641a'], ['b-kasa2', '#d89a1c'], ['b-kasa3', '#0f6a70']].map(([k, c]) => [k, [10, true, g => canopy(g, c)]])),
};
// which pile stands where: [ring S from which it counts, kinds]
const PLACE = [[0, ['casks']], [360, ['casks', 'bales']], [680, ['casks']], [800, ['bales']], [940, ['bales', 'boxes']], [1060, ['bales', 'casks']], [1500, ['boxes', 'casks']], [1800, ['boxes', 'boxes', 'casks']]], at = (T, S) => { let q = T[0]; for (const p of T) if (S >= p[0]) q = p; return q[1]; };
const SIDE = y => LR.map(s => [s * 1.28, y, .52, ...WARM, .75]), LAMPS = { casks: SIDE(.74), bales: SIDE(.70), boxes: [...SIDE(.52), [0, 2.45, .2, ...WARM, .8]], gate: [], fence: [-1.3875, -.4625, .4625, 1.3875].map(x => [x, .37, .42, 1, .60, .22, .50]), sledge: SIDE(.62) };
const TONE = [[0, 0], [360, 1], [680, 0], [800, 2], [1060, 3], [1500, 1], [1800, 3]], HUE = [[.12, .42, .27], [.62, .13, .01], [.68, .33, .01], [.01, .15, .17]];      // colour of the umbrella by place: green, persimmon, ochre, teal
// what a pile falls into: [batch, x, y] from below
const FALL = { casks: PILE.flatMap((q, j) => q.filter((_, i) => j !== 1 || i % 3).map(x => ['cask', x, .38 + j * .69])), bales: [...[-.9, 0, .9].flatMap(x => [['chest', x, .30]]), ['chest', .45, .75], ...[[-.99, 1.3], [-.33, 1.3], [.33, 1.3], [.99, 1.3], [-.66, 1.87], [0, 1.87], [.66, 1.87], [0, 2.43]].map(q => ['bale', ...q])], boxes: [[-.7, .45], [.7, .45], [-.94, 1.2], [0, 1.2], [.94, 1.2], [0, 1.85]].map(q => ['b-hako', ...q]), fence: [[-.72, .18], [.72, .18], [-.72, .5], [.72, .5]].map(q => ['b-log', ...q]) };
// opening of the spring, u = seconds since it was let go: starts softly, is open after .15 s, swings beyond and comes to rest
const spring = u => u <= 0 ? 0 : 1 - Math.exp(-u * 11) * (Math.cos(u * 15) + 11 / 15 * Math.sin(u * 15));
export class Block {
  constructor(ev, ctx) { this.ev = ev; this.ctx = ctx; }
  make(o, S) {
    if (o.kind === 'stack') { const l = at(PLACE, S), geo = o.geo = l[(o.seed | 0) % l.length]; return { geo, lamps: LAMPS[geo] }; }
    if (o.kind === 'row') { const geo = o.geo = o.type === 'lintel' ? 'gate' : 'fence'; return { geo, lamps: LAMPS[geo] }; }
    o.tone = at(TONE, S); return { geo: 'sledge', lamps: LAMPS.sledge };
  }
  // one piece whose axis y looks into the direction d (unit), turned by spin about it; s across, sy along the axis. Models stand OY above their origin like all of the batches
  aim(k, x, y, z, dx, dy, dz, spin, s, sy, vx = 0, vy = 0, vz = 0) {
    const b = this.ev.b[k], i = b.add(x, y, z, vx, vy, vz, 0, 0, .5, 0); if (i < 0) return; let ax = 1 - dx * dx, ay = -dx * dy, az = -dx * dz; const l = 1 / Math.max(1e-4, Math.hypot(ax, ay, az)); ax *= l; ay *= l; az *= l; const bx = ay * dz - az * dy, by = az * dx - ax * dz, bz = ax * dy - ay * dx, c = Math.cos(spin), q = Math.sin(spin), m = b.mat, o = i * 16;
    m[o] = (ax * c - bx * q) * s; m[o + 1] = (ay * c - by * q) * s; m[o + 2] = (az * c - bz * q) * s; m[o + 4] = dx * sy; m[o + 5] = dy * sy; m[o + 6] = dz * sy; m[o + 8] = (ax * q + bx * c) * s; m[o + 9] = (ay * q + by * c) * s; m[o + 10] = (az * q + bz * c) * s; m[o + 12] = x - OY * m[o + 4]; m[o + 13] = y - OY * m[o + 5]; m[o + 14] = z - OY * m[o + 6];
  }
  step(o, e, P, dt, t, tau, x, z) {
    if (!this.seen) { this.seen = true; for (const k in this.ev.b) if (/^b-(globe|kasa)/.test(k)) this.ev.b[k].mesh.userData.noMirror = false; }      // the line of lamps and the umbrella show in the water between the boats
    if (o.kind === 'row') this.line(o, e, P, dt, t, tau, x, z); else if (o.kind === 'kasa') this.kasa(o, e, P, dt, t, tau, x, z);
  }
  // the pieces of a row that hang or that lie between two lanes. Every lane draws what is on its right, if there is a neighbour
  line(o, e, P, dt, t, tau, x, z) {
    const d = -z - P.s; if (d > 175) return; const ev = this.ev, hi = o.type === 'lintel', next = o.lanes.includes(o.lane + 1), lamp = .65 + .35 * this.ctx.G.uLamp.value; if (next) ev.put(hi ? 'b-gate' : 'b-fence', x + LANE_W / 2, R, z); if (!hi) return;
    // he slides through below them: they swing after him. If he runs into them they fly up
    if (e.a === undefined) { e.a = e.w = 0; e.d = d; } if (e.d > 0 && d <= 0 && Math.abs(P.x - x) < 1.9) e.w += o.hit ? 13 : 2.2 + P.speed * .06; e.d = d; if (e.a || e.w) { const n = Math.max(1, Math.ceil(dt / .008)), q = dt / n; for (let i = 0; i < n; i++) { e.w += (-e.a * 24 - e.w * 1.4) * q; e.a += e.w * q; if (e.a > 1.7) { e.a = 1.7; e.w *= -.2; } } }
    for (let i = 0; i < (next ? 6 : 5); i++) { const X = x + (i - 2) * GLOBE, a = (i === 5 ? .3 : 1 - .12 * Math.abs(i - 2)) * -e.a + .035 * Math.sin(t * 1.7 + X); ev.put('b-globe', X, R + 1.935, z + .10, a, 0, .03 * Math.sin(t * 1.3 + X * 2)); if (d < 90 || i & 1) ev.fx.put(0, X, R + 1.94 - .34 * Math.cos(a), z + .16 - .34 * Math.sin(a), .60 + d * .006, 0, 0, 0, 0, 1.3 * lamp, .66 * lamp, .2 * lamp, 0); }
  }
  // folded it leans on its sledge, its tip down before him; then the spring lifts the tip and throws the ribs open. half angle of the roof -> size across and along
  kasa(o, e, P, dt, t, tau, x, z) {
    const ev = this.ev, fx = ev.fx, r = ev.rng, lamp = .65 + .35 * this.ctx.G.uLamp.value; if (-z - P.s > 175) return; if (!e.warned && tau < 1.9) { e.warned = true; if (tau > .4) ev.sfx('warn', x); } const u = KASA_T + SPRUNG - tau, f = spring(u), sh = u < 0 ? smooth(1.9, 1.4, tau) * (.4 + .6 * smooth(1.6, 1.3, tau)) : 0, j = sh * Math.sin(t * 63);
    if (u > 0 && !e.open) { e.open = true; if (tau > .1) { ev.sfx('kasa', x); for (let i = 0; i < 7; i++) ev.puff(x + r.range(-.9, .9), R + r.range(.05, .3), z + r.range(.2, .7), .6, r.range(-1, 2)); } }
    let h = SHUT + (OPEN - SHUT) * f + sh * (.05 + .03 * Math.sin(t * 41)), k = clamp(f, 0, 1.06), px = x, py = R + .42 + .86 * k + .012 * j, pz = z + .56 - .18 * k, tilt = -.46 + .58 * k + .02 * j, yaw = .03 * j, spin = -2.6 * k - .35 * t, vy = 0, vz = 0;
    // he ran into it: the wind turns it inside out and carries it off
    if (e.off !== undefined) { e.off += dt; const q = e.off; if (e.gone) return; h = OPEN + 1.05 * smooth(0, .14, q); tilt += 2.4 * q; yaw += e.side * 1.6 * q; spin -= 9 * q; px += e.side * 3.4 * q; vy = 6.4 - 15 * q; py += 6.4 * q - 7.5 * q * q; vz = -e.v0 * 1.18; pz += vz * q; if (py < .1) { e.gone = true; this.ctx.mods.props?.splash?.({ x: px, y: 0, z: pz + this.ctx.boatFrame.position.z }, .8); return; } }
    const cy = Math.cos(tilt), dx = Math.sin(yaw) * cy, dy = Math.sin(tilt), dz = Math.cos(yaw) * cy; let sy = Math.cos(h) / Math.cos(OPEN); if (Math.abs(sy) < .05) sy = sy < 0 ? -.05 : .05; this.aim('b-kasa' + (o.tone ?? 0), px, py, pz, dx, dy, dz, spin, Math.sin(h) / Math.sin(OPEN), sy, 0, vy, vz);
    if (e.off === undefined) for (const s of LR) { const X = x + s * .30, Y = R + .40, Z = z - .10, qx = px - X, qy = py - .06 - Y, qz = pz - .30 - Z, l = Math.hypot(qx, qy, qz); this.aim('b-strut', X, Y, Z, qx / l, qy / l, qz / l, 0, 1, l); }
    const w = u < 0 ? Math.floor(t * 4) * .2618 + sh * t * .4 : e.off === undefined ? 14 * k + t : 14 + t * 6; for (const s of LR) ev.put('b-cog', x + s * .47, R + .43, z + .46, 0, 0, s * w); if (tau < 2.2) ev.alarm(x, R + .66, z + .70, 1.02, tau, t); if (k > .3 && e.off === undefined) fx.put(0, x, R + 1.25, z - .55, 1.9, 0, 0, 0, 0, .9 * lamp, .5 * lamp, .18 * lamp, 0);
  }
  // pieces fly on ahead of him and off the roof, chips and dust with them
  smash(o, v) {
    const ev = this.ev, r = ev.rng, fx = ev.fx, z = -o.s, x = o.x, e = o.e ||= { v: runSpeed(o.s) };
    const chips = (n, h, c) => { for (let i = 0; i < n; i++) { const X = x + r.range(-1.2, 1.2), k = r.range(.7, 1.15), q = c[i % c.length]; fx.spawn(7, X, R + r.range(.1, h), z + .2, (X - x) * 1.5 + r.range(-2, 2), r.range(1.5, 6.5), -v * r.range(.75, 1.4), r.range(.4, .9), r.range(.034, .070), .030, q[0] * k, q[1] * k, q[2] * k, 1, -13, 1.1, r.range(-22, 22)); } for (let i = 0; i < 12; i++) ev.puff(x + r.range(-1.2, 1.2), R + r.range(.05, h * .6), z + r.range(-.4, .3), .9, -v * r.range(.5, .9)); }, sound = k => this.ctx.mods.audio?.sfx?.('burst', k);
    if (o.kind === 'kasa') { e.off = 0; e.v0 = v; e.side = Math.abs(x) > 1 ? Math.sign(x) : r.chance(.5) ? 1 : -1; const c = HUE[o.tone ?? 0]; chips(34, 2.2, [c, [.72, .69, .60], [.55, .05, .02], c]); ev.sfx('kasa hit', x); return true; }
    if (o.geo === 'gate') { e.w = 13; e.a ??= 0; e.d = 0; return true; }
    if (o.obj) o.obj.visible = false; const set = FALL[o.geo]; if (set) for (const [k, dx, y] of set) { let j = ev.junk[0]; for (const q of ev.junk) if (!q.on) { j = q; break; } const s = Math.abs(dx) < .1 ? r.sign() : Math.sign(dx), up = y / 2.6; Object.assign(j, { on: true, k, t: 0, x: x + dx, y: R + y, z: z + r.range(-.1, .1), vx: s * (r.range(1.2, 3.6) + Math.abs(dx) * 1.6), vy: r.range(2.2, 5.0) + up * 1.6, vz: -v * (r.range(1.08, 1.34) + up * .22), a: 0, b: k === 'bale' ? 1.571 : 0, c: 0, wa: -r.range(3, 10), wb: r.range(-3, 3), wc: s * -r.range(1, 6), wet: false }); }
    chips(o.geo === 'fence' ? 22 : 34, o.geo === 'fence' ? .7 : 2.4, o.geo === 'boxes' ? [[.30, .03, .015], [.62, .42, .14], [.05, .03, .03]] : [[.72, .56, .27], [.42, .25, .13]]); sound(o.geo === 'casks' ? 5 : o.geo === 'bales' ? 0 : o.geo === 'fence' ? 1 : 2); return true;
  }
}
