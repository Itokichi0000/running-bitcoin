// ---------------------------------------------------------------------------
// WHAT STANDS IN THE CLEARINGS of the gate forest, made by hand for these places (torii_plan.js): the steps under small gates, the shrine house, lanterns in the moss, a fallen trunk,
// the great cedar with its rope, the brook with its bridge, the two tall lanterns at the edge of the forest. All in chunk space: z = -(S - s0).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { SURF, bar, sweep, rect, ring, hash, shade, hang } from './wa_core.js';
import { stoneLantern, lantern } from './wa_parts.js';
import { shrine } from './wa_props.js';
import { roof } from './wa_roof.js';
import { smallGate } from './torii_gate.js';
import { boulder, trunk, roots } from './torii_wood.js';
import { EDGE, PATH, BROOK, GREAT, STONES, ground, pathY, brookY } from './torii_plan.js';
import { makeRng } from '../util.js';
const { sin, cos, PI } = Math, TAU = PI * 2;
const X = (d, u) => d * (EDGE + u);
// frame of a line that starts at (u, S) and runs (du, dS): local -z goes along it, +x to its right (seen in walking direction), y = 0 at y0
const turn = (k, s0, d, P, y0, fn) => { k.push().translate(X(d, P.u), y0, -(P.S - s0)).rotateY(Math.atan2(-d * P.du, P.dS)); fn(); k.pop(); };

// --- clearing I, left: steps of split stone, cushions of moss, a row of small gates close behind each other, a shrine house at the top -------------------------------------
export function stairway(k, s0) {
  const g = k.g, r = makeRng(77), { flat, L, slope, w } = PATH, n = Math.round(L / .42), lv = k.lod;
  turn(k, s0, -1, PATH, 0, () => {
    // landing: big flat stones down to the water
    for (let i = 0; i < 9; i++) { const z = 1.6 - i * .52, x = r.range(-.5, .5) + (i % 2 ? .55 : -.55), y = PATH.y - .02 - Math.max(0, z) * .22; if (lv) continue; boulder(g, x, y, z, r.range(.5, .8), .14, r.range(.34, .5), i + 3, { tint: '#d6d3c6', n: k.mid ? 6 : 9, ao: 1 }); }
    if (lv) { g.set(SURF.STONE_CUT, '#c8c5b6'); g.quad([-w, PATH.y, 1], [w, PATH.y, 1], [w, pathY(flat + L), -flat - L], [-w, pathY(flat + L), -flat - L]); }
    else for (let i = 0; i < n; i++) { const t = flat + (i + .5) * L / n, y = pathY(t), h = .42 * slope, sag = r.range(-.03, .03), W = w * r.range(.94, 1.06), q = shade('#cfccbe', .74 + .34 * r()); // one step: two or three stones with worn front edges, moss in the joints
        const m = 2 + (r() < .4 ? 1 : 0); for (let j = 0; j < m; j++) { const a = -W + 2 * W * j / m + .015, b = -W + 2 * W * (j + 1) / m - .015, e = r.range(-.035, .035); g.set(SURF.STONE_CUT, shade(q, .92 + .16 * r())); const y1 = y + sag + e, z1 = -t + .24 + e, z0 = -t - .30; g.quad([a, y1, z1 - .05], [b, y1, z1 - .05], [b, y1 + .01, z0], [a, y1 + .01, z0], { ao: [1, 1, .72, .72], uvo: [i * .7 + j, i] }); g.quad([a, y1 - .05, z1], [b, y1 - .05, z1], [b, y1, z1 - .05], [a, y1, z1 - .05]); g.quad([a, y1 - h - .1, z1], [b, y1 - h - .1, z1], [b, y1 - .05, z1], [a, y1 - .05, z1], { ao: [.5, .5, .95, .95], uvo: [i * .7 + j, i * .3] }); }
        if (!k.mid) for (const s of [-1, 1]) if (r() < .75) boulder(g, s * (W + r.range(.05, .3)), y - .05, -t, r.range(.2, .42), r.range(.12, .24), r.range(.2, .36), i * 3 + s, { n: 7, tint: '#b9bba8' }); }
    // the small gates, a hand between each and the next, paler the higher they stand
    const m = 4; for (let i = 0; i < m; i++) { const t = flat + .3 + i * 4.6, y = pathY(t); k.push().translate(0, y, -t); smallGate(k, { W: 3.7 - .10 * i, H: 5.0 - .12 * i + .2 * hash(i, 2, 5), t: 1.45 - .05 * i, age: .05 + .5 * hash(i, 3, 5) * (i / m) + .1, seed: i + 5 }); k.pop(); }
    // lanterns on both sides of the first step
    for (const s of [-1, 1]) { const x = s * (w + 1.15); stoneLantern(k, x, pathY(1.2) - .12, -1.4, { h: 2.15, em: 5 }); }
    for (const s of [-1, 1]) { const x = s * (w + 2.3), t = .9; fox(k, x, Math.max(pathY(t) - .05, ground(-1, PATH.u + PATH.du * t - PATH.dS * x, PATH.S + PATH.dS * t + PATH.du * x) + .02), -t, -s * .22, s < 0); }
    // the house at the top: a small sanctuary house of plain cypress under a bark roof, two paper lanterns
    k.push().translate(0, pathY(flat + L) + .1, -flat - L - 2.4); house(k); k.pop();
  });
}
// a stone fox that sits and looks at the water, one with a key in its mouth (the key to the rice store), one with a wrapped scroll. x, y, z foot of its plinth, looks along +z. About 1100 triangles near
function fox(k, x, y, z, yaw, key) { const g = k.g, far = k.lod, n = k.mid || far ? 6 : 12, T = '#d9d7cb', up = 1.02; g.push().translate(x, y, z).rotateY(yaw); g.set(SURF.STONE_CUT, '#c4c1b4'); g.box(-.52, -.3, -.66, .52, .34, .62, { skip: '-y', aoY: [.6, 1] }); g.box(-.38, .34, -.52, .38, up - .10, .48, { skip: '-y' }); g.box(-.45, up - .10, -.60, .45, up, .55, {}); g.translate(0, up, 0);
  g.set(SURF.CONCRETE, T, { ao: .95 }); const S = (P, r, sc, rx = r) => sweep(g, P, ring(rx, n, r), { smooth: true, alongV: true, caps: 'ab', scale: t => { const q = t * (sc.length - 1), i = Math.min(sc.length - 2, q | 0); return sc[i] + (sc[i + 1] - sc[i]) * (q - i); } });
  S([[0, .06, -.34], [0, .26, -.27], [0, .50, -.10], [0, .74, .05], [0, .92, .10], [0, 1.02, .10]], .27, [.62, 1, .92, .70, .50, .42], .23);                                     // back, chest, neck
  if (!far) { for (const s of [-1, 1]) { S([[s * .17, .02, -.10], [s * .19, .20, -.16], [s * .15, .40, -.16]], .19, [.75, 1, .35], .11); S([[s * .11, .66, .10], [s * .115, .36, .19], [s * .115, .03, .23]], .075, [1.1, .78, .72]); S([[s * .115, .035, .16], [s * .115, .04, .30], [s * .115, .03, .38]], .055, [.9, 1.1, .6], .065); S([[s * .20, .035, -.02], [s * .21, .04, .14], [s * .21, .03, .22]], .055, [.9, 1.1, .6], .06);
      const e = [s * .085, 1.16, .06], tip = [s * .125, 1.42, .03]; g.tri(g.v(e[0] - .06, e[1], .09, 0, .2, 1, 0, 0), g.v(e[0] + .06, e[1], .09, 0, .2, 1, .1, 0), g.v(...tip, 0, .2, 1, .05, .2)); g.tri(g.v(e[0] + .06, e[1], .09, s, 0, -.4, 0, 0), g.v(e[0], e[1] - .01, -.02, s, 0, -.6, .1, 0), g.v(...tip, s, 0, -.4, .05, .2)); g.tri(g.v(e[0], e[1] - .01, -.02, -s, 0, -.6, 0, 0), g.v(e[0] - .06, e[1], .09, -s, 0, -.4, .1, 0), g.v(...tip, -s, 0, -.4, .05, .2)); } }
  S([[0, 1.05, -.05], [0, 1.09, .06], [0, 1.07, .18], [0, 1.025, .30], [0, 1.00, .42]], .135, [.55, 1, .92, .48, .24], .145);                                                   // the head with its pointed nose
  S([[0, .10, -.36], [.03, .22, -.56], [.05, .55, -.62], [.03, .92, -.52], [0, 1.22, -.50], [0, 1.44, -.60]], .17, [.35, .75, 1, .92, .62, .12]);                                    // the tail stands up like a flame
  if (!far) { g.set(SURF.FABRIC, '#c3301c', { ao: .95 }); const R = (y, r, q) => Array.from({ length: 9 }, (_, i) => { const a = -1.35 + i * .3375; return [sin(a) * r, y + q * Math.abs(sin(a)), .06 + cos(a) * r * 1.05]; }), A = R(.90, .150, .06), B = R(.60, .235, .22); for (let i = 0; i < 8; i++) { g.quad(B[i], B[i + 1], A[i + 1], A[i]); }                      // the red bib
    if (key) { g.set(SURF.GOLD, '#ffd98a'); g.cyl([-.24, .975, .375], [.20, .975, .375], .017, .017, 6); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = (i + 1) / 8 * TAU; g.cyl([.26 + cos(a) * .065, .975 + sin(a) * .065, .375], [.26 + cos(b) * .065, .975 + sin(b) * .065, .375], .015, .015, 5, { caps: false }); } g.box(-.24, .90, .363, -.20, .975, .387); g.box(-.17, .91, .363, -.13, .975, .387); } else { g.set(SURF.PAPER, '#e9dfc4'); g.cyl([-.17, .975, .375], [.17, .975, .375], .038, .038, 8); g.set(SURF.FABRIC, '#4a5a8a').cyl([-.02, .975, .375], [.02, .975, .375], .041, .041, 8); } }
  g.pop(); }
// the shrine house: raised floor, doors of lattice, steep shingle roof with crossed boards at the ends of the ridge, a flight of five wooden steps
function house(k) { const g = k.g, W = 2.6, D = 2.2, f = .75, h = 2.5; g.set(SURF.RAMPART, '#cfccc0').box(-W / 2 - .7, -.9, -D - .6, W / 2 + .7, .18, .9, { skip: '-y' });
  g.set(SURF.WOOD_BEAM, '#b09a80'); for (const x of [-W / 2, W / 2]) for (const z of [0, -D]) bar(g, [x, .18, z], [x, h, z], .17, .17, { ends: 0 }); g.set(SURF.WOOD_DECK, '#c2aa88').box(-W / 2 - .45, f - .1, -D - .3, W / 2 + .45, f, .5); g.set(SURF.WOOD_CEDAR, '#b89d7e').box(-W / 2 + .05, f, -D + .05, W / 2 - .05, h, -.08);
  g.set(SURF.LATTICE, '#8a6a4c', { emit: 5, seed: 33 }); g.quad([-W / 2 + .3, f + .1, -.05], [W / 2 - .3, f + .1, -.05], [W / 2 - .3, h - .35, -.05], [-W / 2 + .3, h - .35, -.05], { uv: [0, 0, 1, 1] }); if (!k.lod) for (let i = 0; i < 4; i++) g.set(SURF.WOOD_DECK, '#b59a78').box(-.6, .18 + i * .14, .5 + (3 - i) * .22, .6, .30 + i * .14, .76 + (3 - i) * .22, { skip: '-y' });
  k.push().translate(-W / 2, 0, 0); const R = roof(k, { form: 'kirizuma', W, D, y: h, eave: 1.0, verge: .55, pitch: .85, sag: .25, cover: 'shingle', layers: 1, end: null, wood: '#a58b6c', gable: { surf: SURF.WOOD_CEDAR, tint: '#b89d7e', struts: true }, bargeH: .16 }); k.pop();
  if (!k.lod) { const y = R.top ?? h + 1.6; g.set(SURF.WOOD_BEAM, '#a58b6c'); for (const x of [-W / 2 - .3, W / 2 + .3]) for (const s of [-1, 1]) bar(g, [x + s * .02, y - .5, -D / 2 - s * .45], [x + s * .02, y + .75, -D / 2 + s * .42], .07, .15); for (const x of [-.8, 0, .8]) g.cyl([x, y + .22, -D / 2 - .38], [x, y + .22, -D / 2 + .38], .10, .10, 8); }
  for (const s of [-1, 1]) lantern(k, s * (W / 2 + .3), h + .05, .35, { kind: 'long', r: .19, col: '#ffca8a', em: 6 }); }

// --- clearing I, right: a group of stone lanterns, some leaning, one half sunk, two little roadside houses, a fallen trunk with young ferns ----------------------------------
export function lanternGrove(k, s0) {
  const g = k.g, put = (u, S, h, lean = 0, o = {}) => { k.push().translate(X(1, u), ground(1, u, S) - .08, -(S - s0)).rotateZ(lean).rotateX(lean * .6); stoneLantern(k, 0, 0, 0, { h, em: 5, tint: '#c2c2b2', ...o }); k.pop(); };
  for (const [u, S, h, l] of [[1.7, 708.6, 1.9, .03], [2.1, 711.0, 2.35, -.02], [1.6, 713.3, 1.8, .05], [2.3, 715.4, 2.2, .0], [1.8, 717.8, 1.95, -.06], [4.6, 710.2, 1.7, .07], [5.0, 713.0, 2.1, -.03], [4.4, 716.4, 1.6, .10]]) put(u, S, h, l);
  shrine(k, X(1, 6.6), ground(1, 6.6, 712) - .05, -(712 - s0), { yaw: -.85, s: 1.15, red: true }); shrine(k, X(1, 7.1), ground(1, 7.1, 715.6) - .05, -(715.6 - s0), { yaw: -.95, s: .85, red: false });
  // the fallen trunk: lies down the slope, its top in the water
  if (!k.lod) { const a = [X(1, 8.4), ground(1, 8.4, 722.5) + .5, -(722.5 - s0)], b = [X(1, -2.6), -.1, -(719.0 - s0)], P = Array.from({ length: 9 }, (_, i) => [a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8 + .18 * sin(i * .39), a[2] + (b[2] - a[2]) * i / 8]); sweep(g.set(SURF.BARK, '#8f8a6a', { ao: .95 }), P, ring(.52, k.mid ? 7 : 12), { smooth: true, alongV: true, scale: t => 1.1 - .55 * t, caps: 'a' });
    const r = makeRng(5); g.set(SURF.BARK, '#7d7258', { ao: .8 }); for (let i = 0; i < 9; i++) { const p = P[1 + (i * 7 >> 3)], q = r.range(-1.2, 1.2); g.cyl(p, [p[0] + r.range(-.3, .3), p[1] + 1.1 * cos(q), p[2] + 1.1 * sin(q)], .06, .02, 5); } }
}

// --- clearing II, left: the great cedar, older than the gates, with a straw rope and paper round its waist ---------------------------------------------------------------------
export function greatCedar(k, s0) {
  const g = k.g, { u, S, r: R } = GREAT, x = X(-1, u), z = -(S - s0), y = ground(-1, u, S), H = 44, lv = k.lod ? 2 : k.mid ? 1 : 0; trunk(g, x, y - .15, z, R, H, lv, 4, 1, '#ffdcc0'); if (lv < 2) roots(g, { d: -1, u, S, R: R * 1.05, id: 400 }, s0, lv, 11, .82);
  if (lv > 1) return; const Y = y + 2.9, q = R * 1.12, N = lv ? 26 : 60, F = (a, o = 0) => [x + cos(a) * (q + o), Y + .10 * sin(a * 2 + 1), z + sin(a) * (q + o)]; g.set(SURF.ROPE, '#e0cb98'); for (const o of [0, PI]) sweep(g, Array.from({ length: N + 1 }, (_, i) => { const a = i / N * TAU, w = o + a * 13, p = F(a, .13 + .11 * cos(w)); return [p[0], p[1] + .11 * sin(w), p[2]]; }), ring(.125, lv ? 4 : 7), { smooth: true });
  const c = k.c; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .2, p = F(a, .30), tx = -sin(a), tz = cos(a); if (i % 3 === 0) { g.set(SURF.STRAW, '#dcc692'); g.push().translate(p[0], p[1] - .16, p[2]); g.lathe([[.17, -.95], [.15, -.6], [.07, -.18], [.10, -.05], [.03, 0]], 7); g.pop(); continue; }
    c.set(SURF.PAPER, '#f8f4ea'); const s = .24; for (let j = 0; j < 4; j++) { const e = (j % 2 ? .5 : -.2) * s, y1 = p[1] - .16 - j * s * .85; hang(c, [p[0] - tx * (e + s / 2) * -1 - tx * s, y1, p[2] + tz * (e - s / 2)], [p[0] + tx * (e + s / 2), y1, p[2] + tz * (e + s / 2)], s, { rows: 1, w0: .12 * j, w: .12 * (j + 1) }); } }
  for (const [du, dS, h] of [[-3.4, -3.1, 2.3], [-3.7, 1.7, 2.3]]) stoneLantern(k, X(-1, u + du), ground(-1, u + du, S + dS) - .1, -(S + dS - s0), { h, em: 5 });
  // a low fence of split bamboo keeps feet off the roots
  g.set(SURF.BAMBOO, '#b7a878'); for (let i = 0; i < 9; i++) { const a = -1.9 + i * .37, b = a + .37, p = e => [x + cos(e) * 4.1, ground(-1, u - cos(e) * 4.1, S - sin(e) * 4.1), z + sin(e) * 4.1], A = p(a), B = p(b); g.cyl([A[0], A[1] - .1, A[2]], [A[0], A[1] + .75, A[2]], .045, .045, 6); g.cyl([A[0], A[1] + .62, A[2]], [B[0], B[1] + .62, B[2]], .03, .03, 5, { caps: false }); }
}

// --- clearing II, right: the brook comes down over three ledges; an arched bridge of a few long stones leads the path over it ------------------------------------------------------
export function brook(k, s0) {
  const g = k.g, r = makeRng(91), lv = k.lod; turn(k, s0, 1, BROOK, 0, () => { // local: -z upstream, x to the right
    const F = BROOK.falls; g.set(SURF.GLASS, '#5f7a6a', { ao: .9 }); if (lv) for (let i = 0; i < F.length; i++) { const a = F[i][0] + .2, b = i + 1 < F.length ? F[i + 1][0] : 18, y = F[i][2] - .06, w = BROOK.w * (1 - .12 * i); g.quad([-w, y, -a], [w, y, -a], [w * .9, y + (b > 15 ? 1.6 : 0), -b], [-w * .9, y + (b > 15 ? 1.6 : 0), -b]); }
    // ledges and boulders that hold the water in
    for (const [a, , y1] of F) for (let i = 0; i < 7; i++) { const x = -2.3 + i * .78, c = Math.abs(x) < BROOK.w * .72; boulder(g, x + r.range(-.12, .12), y1 - (c ? .48 : .10), -a - r.range(-.05, .35), r.range(.45, .7), c ? .42 : r.range(.5, .85), r.range(.4, .7), i * 7 + (a * 3 | 0), { n: lv ? 5 : k.mid ? 7 : 11, tint: c ? '#a5a99a' : '#c4c5b6' }); }
    if (!lv) for (let i = 0; i < 26; i++) { const t = r.range(.2, 13), s = r.sign(); boulder(g, s * r.range(1.25, 2.4), brookY(t) + r.range(.0, .25), -t, r.range(.25, .6), r.range(.2, .45), r.range(.25, .6), i + 40, { n: k.mid ? 5 : 8, tint: '#bfc1b0' }); }
    // the bridge: two slabs with a slight rise, side stones, four short posts
    const t = 7.4, y = 4.35, w = .78, n = lv ? 3 : 8, A = i => { const q = 2 * i / n - 1; return [q * 3.0, y + .42 * (1 - q * q)]; }; for (let i = 0; i < n; i++) { const [x0, y0] = A(i), [x1, y1] = A(i + 1), z0 = -t + w, z1 = -t - w; g.set(SURF.STONE_CUT, '#d3d0c3'); g.quad([x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1], { ao: [.9, .9, .9, .9] }); g.quad([x0, y0 - .34, z0], [x1, y1 - .34, z0], [x1, y1, z0], [x0, y0, z0], { ao: [.6, .6, 1, 1] }); g.set(SURF.STONE_CUT, '#8d8c80', { ao: .4 }).quad([x1, y1 - .34, z0], [x0, y0 - .34, z0], [x0, y0 - .34, z1], [x1, y1 - .34, z1]); }
    if (!lv) for (const z of [-t + w - .08, -t - w + .08]) { sweep(g.set(SURF.STONE_CUT, '#c6c4b6'), Array.from({ length: n + 1 }, (_, i) => { const [x, h] = A(i); return [x, h + .55, z]; }), rect(.17, .15), { caps: 'ab' }); for (const i of [0, n / 2 | 0, n]) { const [x, h] = A(i); g.box(x - .10, h - .2, z - .10, x + .10, h + .74, z + .10, { skip: '-y' }); } }
    for (const s of [-1, 1]) boulder(g, s * 3.1, y - .55, -t, .9, .75, 1.2, 60 + s, { n: lv ? 5 : 10 });
  });
  if (!lv) for (const [u, S, h] of [[2.6, 755.4, 2.0], [7.3, 757.0, 1.8]]) stoneLantern(k, X(1, u), ground(1, u, S) - .1, -(S - s0), { h, em: 5 });
}
// The running water of the brook near by: one mesh that lies over the ledges, dark and clear in the pools, drawn out into threads where it runs faster, white where a fall has struck it.
// uv: x across in metres, y uphill in metres; colour r = how white, g = how fast
let BW = null;
export function brookWater(ctx, s0) {
  const mat = BW ||= ctx.mats.make({ name: 'brook-water', defines: { SURF_LITE: 1 }, uniforms: { uFoam: ctx.canal.uniforms.uFoam }, fragmentPars: `uniform sampler2D uFoam;
      float bh(vec2 q, float t, float v){ float a = vnoise(vec2(q.x*2.3, q.y*(1.7-v)+t*(.8+1.6*v))), b = vnoise(vec2(q.x*5.7+a*1.6, q.y*(3.6-2.2*v)+t*(1.6+2.6*v))); return a*.62+b*.38; }`, surf: /* glsl */`
      float t = uTime, v = vCol.g, px = length(vRel)*.0016, fade = 1.-smoothstep(.05,.22,px), e = .07; vec2 q = vUv; float h0 = bh(q,t,v), hx = bh(q+vec2(e,0.),t,v), hy = bh(q+vec2(0.,e),t,v); vec3 T = vec3(.75,0.,.66), B = vec3(.66,0.,-.75);      // across and along the bed
      s.N = normalize(Ng+((h0-hx)*T+(h0-hy)*B*.8)*(1.1+1.3*v)*fade); vec4 f = textureLod(uFoam, vec2(q.x*.33, q.y*.16+t*(.10+.22*v)), 1.), f2 = textureLod(uFoam, vec2(q.x*.95+.3, q.y*.42+t*(.24+.5*v)), 0.);
      float foam = smoothstep(.62,1.02, vCol.r*.95+(f.b-.45)*.55+(f2.a-.45)*.50+(h0-.5)*.35); float bed = vnoise(vec2(q.x*3.1,q.y*3.1)+7.);
      s.albedo = mix(mix(vec3(.020,.026,.013),vec3(.070,.064,.036),bed*(1.-v*.5)), vec3(.74,.80,.78), foam); s.rough = mix(.07,.62,foam); s.f0 = .028; s.metal = 0.; s.trans = foam*.35; s.transCol = vec3(.7,.8,.75);` });
  const g = new GeoBuilder(), F = BROOK.falls, o = new THREE.Vector3(X(1, BROOK.u), 0, -(BROOK.S - s0)), l = Math.hypot(BROOK.du, BROOK.dS), D = [BROOK.du / l, BROOK.dS / l], P = (x, y, t) => [o.x + D[0] * t + D[1] * x, y, o.z - D[1] * t + D[0] * x]; g.set(SURF.PLAIN, '#fff'); g._ao = 235;
  for (let i = -1; i < F.length; i++) { const a = i < 0 ? -2.2 : F[i][0] + .06, b = i + 1 < F.length ? F[i + 1][0] + .3 : 18, y = i < 0 ? -.02 : F[i][2] - .06, n = Math.max(4, Math.round((b - a) * 2)), rows = []; for (let j = 0; j <= n; j++) { const t = a + (b - a) * j / n, lip = i < 0 ? 0 : Math.exp(-(t - a) * 2.2), hit = i + 1 < F.length ? Math.exp(-(b - .3 - t) * (i < 0 ? .9 : 1.5)) : .15, w = BROOK.w * (1 - .10 * Math.max(i, 0)) * (i < 0 ? 1.5 : 1.05), row = []; for (let q = 0; q <= 6; q++) { const x = (q / 6 * 2 - 1) * w, up = b > 15 ? Math.max(0, t - 11) * .3 : 0; g.rgb(Math.min(1, hit * 1.05 + lip * .30 + .10 * Math.abs(q - 3) / 3), .25 + .7 * lip + .2 * hit, 0); row.push(g.v(...P(x, y + up - lip * .10 + (hash(q, j, i + 5) - .5) * .05, t), 0, 1, 0, x, t)); } rows.push(row); } for (let j = 0; j < n; j++) for (let q = 0; q < 6; q++) g.tri(rows[j][q], rows[j][q + 1], rows[j + 1][q + 1]).tri(rows[j][q], rows[j + 1][q + 1], rows[j + 1][q]); }
  return finishMesh(new THREE.Mesh(g.geometry(), mat), { cast: false, name: 'brook-water' });
}
// waterfalls of the brook: [x, y0, y1, z, w, yaw] in chunk space for canal.fall
export const brookFalls = s0 => BROOK.falls.map(([a, y0, y1], i) => ({ x: X(1, BROOK.u + BROOK.du * (a - .12)), z: -(BROOK.S + BROOK.dS * (a - .12) - s0), y0: i ? y0 - .15 : -.05, y1: y1 + .02, w: 2.1 - .3 * i, yaw: Math.atan2(-BROOK.du, BROOK.dS) * 180 / PI, s0, out: .5, lip: .35, split: .45, body: .95, mist: 0, foam: i === 0, seed: i + 3 }));

// --- the dark row: upright stones between the ferns, each with a straw rope, a heap of toy gates that visitors left leaning on it, and candles in glass --------------------------------------
export function stones(k, s0) { const g = k.g, r = makeRng(17); for (const [d, u, S, h] of STONES) { if (S < s0 || S >= s0 + 40) continue; const x = X(d, u), y = ground(d, u, S), z = -(S - s0);
    boulder(g, x, y + h * .42, z, .46, h * .62, .34, S | 0, { n: k.lod ? 5 : k.mid ? 7 : 12, tint: '#f4f2e4', ao: 1 }); if (k.lod) continue; boulder(g, x, y + .02, z + .1, .95, .26, .8, (S | 0) + 3, { n: k.mid ? 6 : 10, tint: '#a9ad98' });
    g.set(SURF.ROPE, '#dcc692'); const q = Array.from({ length: 11 }, (_, i) => { const a = i / 10 * TAU; return [x + cos(a) * .47, y + h * .62 + .05 * sin(a * 2), z + sin(a) * .36]; }); sweep(g, q, ring(.045, k.mid ? 4 : 6), { smooth: true });
    for (let i = 0; i < 7; i++) { const a = -d * PI / 2 + PI / 2 + (i - 3) * .36, R = r.range(.62, .95), sc = r.range(.13, .22); g.push().translate(x - d * sin(a) * R * .3 + cos(a) * R * .6 * -d, ground(d, u, S) + r.range(.08, .2), z + R * .8 * cos((i - 3) * .3)).rotateY(-d * .5 + r.range(-.7, .7)).rotateX(-r.range(.05, .3)).scale(sc); smallGate(k.mid ? { ...k, g, lod: true, push: () => (g.push(), kit(g)), pop: () => g.pop() } : { g, push: () => (g.push(), kit(g)), pop: () => g.pop() }, { W: 2.5, H: 2.7, age: r() * .5, seed: i + S, y0: 0 }); g.pop(); }
    for (let i = 0; i < 3; i++) { const cx = x - d * r.range(.55, .8), cz = z + r.range(.1, .75), cy = ground(d, u - .65, S - .4) + .22; g.set(SURF.LANTERN, '#ffb45a', { emit: 16 + 8 * r() }); g.push().translate(cx, cy, cz); g.lathe([[.045, 0], [.05, .05], [.045, .15]], 6); g.pop(); } } }
const kit = g => ({ rotateX(a) { g.rotateX(a); return this; }, rotateZ(a) { g.rotateZ(a); return this; } });

// --- the edge of the forest: two tall lanterns on boulder bases, where the festival ends ----------------------------------------------------------------------------------------------
// the quays of the festival and of the mill end with a short wall of boulders, or one would look under them where the bank dips into the water
export function ends(k, s0) { const g = k.g; g.set(SURF.RAMPART, '#b9b7a8', { ao: .8 }); for (const [S, y] of [[680.02, 1.56], [799.5, 1.25]]) if (S >= s0 && S < s0 + 40) for (const d of [-1, 1]) { const a = d * (EDGE + .05), b = d * (EDGE + 4); g.box(Math.min(a, b), -.9, -(S + .48 - s0), Math.max(a, b), y, -(S - s0), { skip: '-y', aoY: [.5, 1] }); } }
export function threshold(k, s0) { const g = k.g; for (const d of [-1, 1]) { const x = X(d, 1.75), z = -(682.4 - s0); g.set(SURF.RAMPART, '#d9d5c8'); const b = 1.15; for (const [a, y0, y1] of [[b, 1.1, 1.9], [b * .78, 1.9, 2.35]]) g.box(x - a, y0, z - a, x + a, y1, z + a, { skip: '-y', aoY: [.6, 1] }); stoneLantern(k, x, 2.33, z, { h: 3.6, em: 6, tint: '#d2cfc2' }); } }
