// ---------------------------------------------------------------------------
// Obstacles that come with the steps of the difficulty (tuning.js STEPS), part two: what comes towards him. Interface: see props_block.js (names of the batches start with m-)
//   roll   something round lies across the lane and rolls towards him, jump over it. Where it is follows from his distance alone (lie()), so it meets him at o.s at every speed. Two of them, by place:
//            0 by daylight a cooper's barrel: three panels of staves in saffron and three in persimmon lacquer, plaited bamboo hoops, iron at the ends        1 in the halls, in the snow and at night two short drums on one axle: a fire behind paper, black shutters round it
//          Every stave is a piece of its own: it moves with the speed of its own place on the wheel, so the picture knows where it was a frame ago, and when he runs into it the thing falls apart into just these staves.
//          At both ends an arm with a lantern hangs freely on the axle and stays upright. It waits behind two chocks that are knocked out when it starts
//   top    a spinning top as high as he is, a wide disc below, a paper drum with a light in it, a small disc above from which eight ribbons fly outwards: they close the lane. It stands on the roof of lane o.from, leans over at tau LEAN, jumps the gap between the boats and stays in his lane from TOP_T on.
//          Its rim is red and white like everything that has to be run round; nothing red and white is on what is jumped over
// No machine here keeps a clock of its own while it matters: place and turn are functions of tau. Only the pieces after a hit fly by their own (bits, fall).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { SURF } from '../gfx/surf_ids.js';
import { BOAT, HULL_PITCH, LANES, LANE_W, LOOP } from '../config.js';
import { clamp, makeRng, mod, smooth } from '../util.js';
import { bar, bev, pole, lantern } from './boats_hull.js';
import { FINE } from './props_geo.js';
import { ROLL_K, TOP_T } from './tuning.js';
import { course } from '../course.js';

const R = BOAT.ROOF_Y, PI2 = Math.PI * 2, OY = 10, LR = [-1, 1], HOOPS = [.20, .60], sq = x => x * x;
export const KINDS = ['roll', 'top'], GEO = {};
// --- shapes ----------------------------------------------------------------------------------------------------------------------------------------
// a net of n x m fields. f(j, i) gives the vertex; its front is where (along i) x (along j) points
const net = (g, n, m, f) => { let p = null; for (let j = 0; j <= n; j++) { const q = []; for (let i = 0; i <= m; i++) q.push(f(j, i)); if (p) for (let i = 0; i < m; i++) g.tri(p[i], p[i + 1], q[i + 1]).tri(p[i], q[i + 1], q[i]); p = q; } return g; };
// turned on the lathe about y: one smooth strip through the points [radius, y], from below outside up. Grain and scratches run round it
function turn(g, P, n, ao = 1) { const N = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }); let v = 0; const V = P.map((p, i) => (v += i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0)); return net(g, P.length - 1, n, (j, i) => { const t = i / n * PI2, s = Math.sin(t), c = Math.cos(t), [r, y] = P[j]; return g.v(s * r, y, c * r, s * N[j][0], N[j][1], c * N[j][0], t * Math.max(r, .06), V[j] + P[0][1], Array.isArray(ao) ? ao[j] : ao); }); }
// ring about the x axis, radius r. h(t, a) = thickness of its section at the angle t round the ring and a round the section
const hoop = (g, r, x, h, n, m, ku = 1) => net(g, n, m, (j, i) => { const t = j / n * PI2, a = -i / m * PI2, q = h(t, a), c = Math.cos(a), s = Math.sin(a), C = Math.cos(t), S = Math.sin(t); return g.v(x + s * q, (r + c * q) * C, (r + c * q) * S, s, c * C, c * S, t * r * ku, a * .02, .55 + .45 * Math.max(0, c)); });

// the barrel: half length, radius of the wood at x, and how high its axle lies (the fattest hoop runs on the roof)
const HL = 1.14, RAD = .398, R0 = .355, wood = x => .374 - .036 * sq(x / HL), NS = 18, SA = Math.PI / NS;
// one stave, its own middle in the origin (R0 above the axle): round on its back, edges taken off, thick enough to fly on its own
function stave(g, id, tints, o) {
  const X = FINE.on ? [-1.14, -1.125, -.98, -.72, -.42, -.12, .12, .42, .72, .98, 1.125, 1.14] : [-1.14, -.72, -.24, .24, .72, 1.14], A = [[-.985, .010], [-.80, .001], [.80, .001], [.985, .010]], u0 = tints.length * 1.7; g.set(id, tints[0], o);
  net(g, X.length - 1, 3, (j, i) => { const x = X[j], [k, d] = A[i], a = SA * k, r = wood(x) - d - (Math.abs(x) > 1.13 ? .008 : 0), t = a + (i === 0 ? -.9 : i === 3 ? .9 : 0) * .8; return g.v(x, Math.cos(a) * r - R0, Math.sin(a) * r, Math.abs(x) > 1.13 ? Math.sign(x) * .8 : 0, Math.cos(t), Math.sin(t), x + u0, a * r * 1.6 + u0, i === 0 || i === 3 ? .34 : 1); });
  g.set(SURF.WOOD_BEAM, '#b58a5c', { ao: .62 }); net(g, 4, 1, (j, i) => { const x = HL * (j / 2 - 1), a = SA * (i ? -.93 : .93), r = wood(x) - .034; return g.v(x, Math.cos(a) * r - R0, Math.sin(a) * r, 0, -1, 0, x, a * r); });      // inside
  for (const s of LR) net(g, 4, 1, (j, i) => { const x = HL * (j / 2 - 1), a = SA * .96 * s, r = wood(x) - ((i ? 1 : 0) === (s > 0 ? 1 : 0) ? .034 : .010); return g.v(x, Math.cos(a) * r - R0, Math.sin(a) * r, 0, 0, s, x, r, .5); });      // the two edges
  g.set(SURF.WOOD_BEAM, '#f0d0a0', { ao: .9 }); for (const s of LR) { const a = SA * .94, r = wood(HL) - .009, q = r - .026, P = [[r, -a], [r, a], [q, a], [q, -a]].map(([k, b]) => g.v(s * HL, Math.cos(b) * k - R0, Math.sin(b) * k, s, 0, 0, b, k)); s > 0 ? g.tri(P[0], P[1], P[2]).tri(P[0], P[2], P[3]) : g.tri(P[0], P[2], P[1]).tri(P[0], P[3], P[2]); }
}
const DL = .53, SH = 2, shut = (a, i) => a + Math.floor(i / SH) * PI2 / 3 + (i % SH - (SH - 1) / 2) * .345;      // half length of a drum; shutters in each of its three groups, and where round the drum number i lies: two thirds of the fire stay open
export const MOVE = {
  // Saffron and persimmon lacquer: while it rolls the eye sees the mean of the two, and that has to stand out from every deck, half a second before it matters and in the shade as well. Bare wood does not
  'm-stave': [96, true, g => stave(g, SURF.VERMILION, ['#ffd67a'], { emit: .70, rough: -.05 })],
  'm-dyed': [96, true, g => { stave(g, SURF.VERMILION, ['#ff7a14'], { emit: .85, rough: -.1 }); g.set(SURF.VERMILION, '#1c2f6a', { emit: .10 }); const r = x => wood(x) + .0015, a = SA * .80; for (const [x0, x1] of [[-.86, -.80], [-.03, .03], [.80, .86]]) g.quad([x0, Math.cos(a) * r(x0) - R0, a * r(x0)], [x1, Math.cos(a) * r(x1) - R0, a * r(x1)], [x1, Math.cos(a) * r(x1) - R0, -a * r(x1)], [x0, Math.cos(a) * r(x0) - R0, -a * r(x0)], {}); }],      // and three indigo lines across it
  // a shutter of the drums: black lacquer, gilt shoes, a gilt line down its back
  'm-bar': [96, true, g => { g.set(SURF.LACQUER, '#1a1210', { emit: .1 }); bev(g, -DL, -.020, -.060, DL, .024, .060, 'x', .012); g.set(SURF.GOLD, '#fff', { emit: .35 }); for (const s of LR) bar(g, s * (DL - .075), -.024, -.064, s * (DL + .006), .029, .064, 'z'); if (FINE.on) for (const z of [-.036, .036]) bar(g, -.40, .02, z - .005, .40, .0265, z + .005, 'x', '-y'); }],
  // the fire: paper round a frame of thin rods, on an iron axle
  'm-core': [12, false, g => { const n = FINE.on ? 28 : 16, r = .312; net(g, 6, n, (j, i) => { g.set(SURF.PAPER, ['#f06a1c', '#ff9234', '#ffae54', '#ffc272'][3 - Math.abs(j - 3)], { emit: 4.6 + 2.0 * (1 - Math.abs(j - 3) / 3) }); const t = i / n * PI2, x = (j / 3 - 1) * .50; return g.v(x, Math.cos(t) * r, Math.sin(t) * r, 0, Math.cos(t), Math.sin(t), t * r, x, 1); }); g.set(SURF.WOOD_BEAM, '#3a2416', { emit: .02 }); for (let i = 0; i < 5; i++) hoop(g, r + .003, (i / 2 - 1) * .40, () => .0065, n, 4); for (let i = 0; i < 12; i++) { const t = (i + .5) / 12 * PI2; pole(g, [[-.5, Math.cos(t) * (r + .004), Math.sin(t) * (r + .004)], [.5, Math.cos(t) * (r + .004), Math.sin(t) * (r + .004)]], .006, 4); }
    g.set(SURF.LACQUER, '#1a1210'); for (const s of LR) g.cyl([s * .50, 0, 0], [s * .518, 0, 0], .352, .352, n); g.set(SURF.IRON, '#8a847c'); g.cyl([-.66, 0, 0], [.66, 0, 0], .042, .042, 10); }],
  // two strands of split bamboo plaited round the barrel
  'm-braid': [40, false, g => { const n = FINE.on ? 84 : 26, m = FINE.on ? 7 : 4; g.set(SURF.BAMBOO, '#e6cf7a', { emit: .08 }); for (const s of LR) hoop(g, .376, s * .021, (t, a) => .0125 + .0085 * Math.abs(Math.cos(a * 1 + t * 17 * s)), n, m, .4); }],
  // iron hoop, riveted where it overlaps
  'm-iron': [40, true, g => { const n = FINE.on ? 40 : 18, r = .352, P = [[-.036, 0], [-.033, .008], [.033, .008], [.036, 0]]; g.set(SURF.IRON, '#a09a92'); net(g, n, 3, (j, i) => { const t = j / n * PI2, [x, h] = P[3 - i], e = i === 0 ? .7 : i === 3 ? -.7 : 0, C = Math.cos(t), S = Math.sin(t); return g.v(x, C * (r + h), S * (r + h), e, C, S, t * r, x, i % 3 ? 1 : .5); }); for (let k = 0; k < 3; k++) { g.push().rotateX(k * PI2 / 3); bar(g, -.034, r + .006, -.045, .034, r + .0125, .045, 'z', '-y'); for (const z of [-.024, .024]) g.sphere(0, r + .012, z, .010, 6, 3); g.pop(); } }],
  // the end of a barrel: boards, a batten across them, a round iron plate with a square hole, the stub of the axle. Looks along +x, its rim .30 from the middle
  'm-head': [16, false, g => { const r = .322, B = 5; for (let b = 0; b < B; b++) { const y0 = -r + b * 2 * r / B + .003, y1 = y0 + 2 * r / B - .006, x = 1.088 + (b * 7 % 3) * .003; g.set(SURF.WOOD_BEAM, ['#e8bf8a', '#d8ac78', '#f2cd9a'][b % 3], { ao: .85 }); net(g, 3, 1, (j, i) => { const y = y0 + (y1 - y0) * j / 3, w = Math.sqrt(Math.max(0, r * r - y * y)); return g.v(x, y, i ? -w : w, 1, 0, 0, (i ? -w : w) + b * 1.3, y); }); } g.set(SURF.PLAIN, '#120c08', { ao: .5 }); g.cyl([1.06, 0, 0], [1.082, 0, 0], r + .006, r + .006, 16);
    g.set(SURF.WOOD_BEAM, '#a87448'); bev(g, 1.086, -.30, -.045, 1.122, .30, .045, 'y', .008); g.set(SURF.IRON, '#8a847c'); for (const y of [-.24, -.16, .16, .24]) g.sphere(1.122, y, 0, .013, 6, 3); g.set(SURF.BRASS, '#f0c878', { emit: .1 }); g.cyl([1.10, 0, 0], [1.138, 0, 0], .108, .098, FINE.on ? 20 : 12); g.set(SURF.PLAIN, '#0a0705'); bar(g, 1.137, -.048, -.048, 1.1395, .048, .048, 'z', '-x'); g.set(SURF.IRON, '#8a847c'); g.cyl([1.10, 0, 0], [1.33, 0, 0], .030, .026, 8); }],
  // hangs on the axle and stays upright: an iron ball below, a lantern above. Origin: the axle
  'm-arm': [16, false, g => { g.set(SURF.IRON, '#8a847c'); hoop(g, .043, 0, () => .012, 14, 5); bar(g, -.011, .045, -.016, .011, .80, .016, 'y'); bar(g, -.010, -.22, -.013, .010, -.045, .013, 'y'); g.sphere(0, -.255, 0, .062, 10, 7); pole(g, [[0, .795, 0], [0, .835, .05], [0, .825, .11]], .010, 6); g.set(SURF.BRASS, '#f0c878'); g.sphere(0, .815, 0, .022, 8, 5); lantern(g, 0, .81, .115, .108, .31, '#ffe2b0', { emit: 9, seg: FINE.on ? 14 : 8 }); }],
  // a chock: oak with an iron edge, a rope through it. It lies before the barrel, its steep side towards +z
  'm-chock': [12, false, g => { const w = .13; g.set(SURF.WOOD_BEAM, '#e8bc84'); const P = [[0, 0], [.30, 0], [.30, .17], [.235, .185]]; for (const s of LR) { const q = P.map(([z, y]) => g.v(s * w, y, z, s, 0, 0, z, y)); s > 0 ? g.tri(q[0], q[2], q[1]).tri(q[0], q[3], q[2]) : g.tri(q[0], q[1], q[2]).tri(q[0], q[2], q[3]); } g.quad([-w, 0, .30], [w, 0, .30], [w, .17, .30], [-w, .17, .30], { ao: [.6, .6, 1, 1] }); g.quad([-w, .17, .30], [w, .17, .30], [w, .185, .235], [-w, .185, .235]); g.quad([w, 0, 0], [-w, 0, 0], [-w, .185, .235], [w, .185, .235], { ao: [.5, .5, 1, 1] }); g.set(SURF.IRON, '#8a847c'); bar(g, -w - .006, .150, .236, w + .006, .180, .310, 'x'); g.set(SURF.ROPE, '#e8d6a0'); pole(g, [[-w - .02, .09, .20], [-w - .16, .06, .26], [-w - .30, .03, .36]], .013, 5); pole(g, [[w + .02, .09, .20], [w + .05, .06, .26]], .013, 5); }],

  // the top, standing on its tip in the origin, 1.78 m high
  'm-koma': [10, true, g => {
    const n = FINE.on ? 48 : 22, paint = (c, o) => g.set(SURF.VERMILION, c, { rough: -.18, emit: .22, ...o }), gilt = () => g.set(SURF.GOLD, '#fff', { emit: .45 }), RED = '#d42a18', WHITE = '#fff4e0', BLUE = '#1f3d78', YEL = '#ffb62e';
    g.set(SURF.IRON, '#b0aaa2'); turn(g, [[.003, 0], [.020, .025], [.030, .13], [.036, .18]], 12); g.set(SURF.BRASS, '#f0c878'); turn(g, [[.036, .17], [.085, .175], [.105, .20], [.105, .24], [.080, .265]], 16);
    g.set(SURF.WOOD_BEAM, '#f0bc80', { ao: .8 }); turn(g, [[.078, .255], [.115, .31], [.20, .40]], n); paint(BLUE); turn(g, [[.20, .40], [.30, .465], [.42, .525]], n); paint(YEL); turn(g, [[.42, .525], [.50, .560]], n); paint(RED); turn(g, [[.50, .560], [.64, .615], [.76, .655]], n); g.set(SURF.LACQUER, '#17100e'); turn(g, [[.76, .655], [.82, .675], [.875, .700]], n, [.9, .8, .6]);
    // the rim: red below, white above, between gilt edges. Two broad bands: narrower ones melt into pink before he is near enough
    const rim = [[.900, .690], [.922, .702], [.930, .718]]; gilt(); turn(g, [[.872, .698], ...rim, [.930, .738]], n); for (const [c, a, b] of [[RED, .738, .880], [WHITE, .880, 1.022]]) { paint(c, { emit: c === RED ? 1.1 : .75 }); turn(g, [[.926, a], [.926, b]], n); } gilt(); turn(g, [[.930, 1.022], [.930, 1.044], [.918, 1.060], [.880, 1.068]], n);
    // the face, seen from above: rings of colour that stay rings however fast it spins
    const y = r => 1.066 + (.88 - r) * .155; for (const [c, a, b] of [[WHITE, .88, .76], [RED, .76, .62], [BLUE, .605, .47], [YEL, .47, .40]]) { paint(c, { emit: c === RED ? .5 : .22 }); turn(g, [[a, y(a)], [(a + b) / 2, y((a + b) / 2) + .004], [b, y(b)]], n); } gilt(); turn(g, [[.62, y(.62)], [.6125, y(.61) + .007], [.605, y(.605)]], n); g.set(SURF.LACQUER, '#17100e'); turn(g, [[.40, y(.40)], [.385, 1.175], [.33, 1.185]], n);
    // six painted flames laid into the rings: while it spins they are streaks, when it falls one sees what they are
    if (FINE.on) for (let k = 0; k < 6; k++) { paint(k & 1 ? WHITE : YEL, { emit: .4 }); net(g, 8, 1, (j, i) => { const u = j / 8, t = k * PI2 / 6 + u * .92, w = .075 * Math.pow(Math.sin(Math.PI * Math.min(1, .10 + u * .90) ** .55), .8) * (1 - u * .4), r = .69 - .10 * u * u + (i ? w : -w); return g.v(Math.sin(t) * r, y(r) + .007, Math.cos(t) * r, 0, 1, 0, t * r, r); }); }
    for (let k = 0; k < (FINE.on ? 18 : 6); k++) { const t = k / (FINE.on ? 18 : 6) * PI2; gilt(); g.sphere(Math.sin(t) * .82, y(.82) + .004, Math.cos(t) * .82, .020, 6, 3); }
    // the paper drum with its light, six gilt posts round it
    g.set(SURF.LANTERN, '#ffcf8a', { emit: 9, seed: 21 }); const L = [[.262, 1.182], [.290, 1.24], [.296, 1.33], [.290, 1.42], [.262, 1.478]]; net(g, 4, FINE.on ? 24 : 12, (j, i) => { const m = FINE.on ? 24 : 12, t = i / m * PI2, [r, h] = L[j], s = Math.sin(t), c = Math.cos(t); return g.v(s * r, h, c * r, s, (2 - j) * -.18, c, i / m, (h - 1.182) / .296); }); gilt(); for (let k = 0; k < 6; k++) { const t = k / 6 * PI2; pole(g, [[Math.sin(t) * .325, 1.175, Math.cos(t) * .325], [Math.sin(t) * .325, 1.49, Math.cos(t) * .325]], .016, 6); }
    // the small disc the ribbons are tied to, the spindle and its gilt knob
    g.set(SURF.LACQUER, '#17100e'); turn(g, [[.25, 1.478], [.36, 1.482], [.44, 1.495]], n); paint(RED, { emit: .55 }); turn(g, [[.448, 1.495], [.448, 1.545]], n); gilt(); turn(g, [[.452, 1.545], [.452, 1.560], [.43, 1.566]], n); paint(WHITE); turn(g, [[.43, 1.566], [.33, 1.585]], n); paint(BLUE); turn(g, [[.33, 1.585], [.20, 1.608]], n); g.set(SURF.LACQUER, '#b8261a', { emit: .4 }); turn(g, [[.20, 1.608], [.10, 1.625], [.055, 1.66], [.046, 1.70]], 18); gilt(); turn(g, [[.046, 1.695], [.075, 1.715], [.082, 1.745], [.058, 1.778], [.002, 1.790]], 16);
  }],
  // two of its eight ribbons, a red one and a white one: tied to the small disc, pulled out by the turning and set at a slant like the blades of a fan, so that their broad side is seen from ahead; their ends trailing behind and a little down
  'm-ribbon': [40, false, g => { for (let k = 0; k < 2; k++) { const a0 = k * PI2 / 8; g.set(SURF.FABRIC, k ? '#fff2dc' : '#dc2c18', { emit: k ? .55 : .95 }); const n = FINE.on ? 9 : 4, f = (u, e) => { const r = .44 + u * .97, t = a0 - .42 * u ** 1.6, w = .085 + .055 * u, y = 1.535 - .24 * u ** 1.5 + .022 * Math.sin(u * 9 + k * 2), s = Math.sin(t), c = Math.cos(t), q = e * w, tail = u > .99 ? (Math.abs(e) - .5) * .11 : 0; return [s * (r + tail) + c * q, y - e * (.05 + .06 * u), c * (r + tail) - s * q]; };
    for (const d of [1, -1]) net(g, n, 2, (j, i) => { const u = j / n, e = (1 - i) * d, p = f(u, e); return g.v(p[0], p[1] + d * .0015, p[2], .10 * Math.sin(u * 9 + k * 2), d, .10 * e, u, e * .06, (.62 + .38 * u) * (d > 0 ? 1 : .8)); }); } }],
};

// --- how they move --------------------------------------------------------------------------------------------------------------------------------
const _a = new THREE.Matrix4(), _b = new THREE.Matrix4(), F = new Float64Array(9);      // F: how the thing as a whole stands, columns right, up, back
const face = m => { const e = m.elements; for (let i = 0; i < 3; i++) { F[i] = e[i]; F[3 + i] = e[4 + i]; F[6 + i] = e[8 + i]; } };
const LEAN = 2.0, SPIN = 15.5, RAMP = 2.2;                     // LEAN: seconds before he arrives at which the top leans over. SPIN: rad / s, 15 degrees between two pictures, so a pattern that repeats six times never seems to stand still or to turn back. RAMP: half the way on which the barrel gathers speed, in metres
const DARK = [[790, 1060], [1500, 2040], [2310, 3060], [3310, 3570], [3830, 4080]];                       // where the drums with the fire roll
const shift = { d: 0, k: 0 };                                // what lie() found: no new object in every picture
export class Mover {
  constructor(ev, ctx) {
    this.ev = ev; this.ctx = ctx; this.rng = makeRng(131);
    this.bits = Array.from({ length: 64 }, () => ({ on: false, o: null, k: '', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, c: 0, wa: 0, wb: 0, wc: 0, wet: false, s: 1 })); this.next = 0;
  }
  // nothing of theirs stands still. Which barrel it is depends on where he will meet it, not on where it lies now: the boats drift on until then
  make(o, S) { if (o.kind === 'roll') { const L = this.ctx.mods.game?.level, Q = L?.city ? course.S(L.city(o.s)) : S; o.look = DARK.some(([a, b]) => Q >= a && Q < b) ? 1 : 0; } return null; }
  step(o, e, P, dt, t, tau, x, z) {
    if (o.kind === 'roll') this.roll(o, e, P, dt, t, tau, x, z); else if (o.kind === 'top') this.top(o, e, P, dt, t, tau, x, z); if (o.hit) this.scatter(o, dt);
  }
  // one piece of the thing that stands as F says: at p + F (ox, oy, oz), turned by the angle with cosine c and sine s about its own x axis, size k, dir -1: the other way round. v: its speed in the boat frame
  piece(name, px, py, pz, ox, oy, oz, c, s, k, dir, vx, vy, vz) {
    const X = px + F[0] * ox + F[3] * oy + F[6] * oz, Y = py + F[1] * ox + F[4] * oy + F[7] * oz, Z = pz + F[2] * ox + F[5] * oy + F[8] * oz, b = this.ev.b[name], i = b.add(X, Y, Z, vx, vy, vz, 0, 0, .5, 0); if (i < 0) return; const m = b.mat, o = i * 16;
    for (let j = 0; j < 3; j++) { const u = F[3 + j] * c + F[6 + j] * s, w = F[6 + j] * c - F[3 + j] * s; m[o + j] = F[j] * k * dir; m[o + 4 + j] = u * k; m[o + 8 + j] = w * k * dir; } m[o + 12] = X - OY * m[o + 4]; m[o + 13] = Y - OY * m[o + 5]; m[o + 14] = Z - OY * m[o + 6];
  }
  // --- the barrel ---------------------------------------------------------------------------------------------------------------------------------
  // how far beyond o.s it lies when q metres of its way are left (q < 0: it has passed), and how fast it comes in shares of its full speed. It waits at the end of its run and gathers way on the first metres (RAMP)
  lie(q, run) { const w = Math.min(RAMP, run * .3); if (q >= run + w) { shift.d = run; shift.k = 0; } else if (w > 0 && q > run - w) { const u = run + w - q; shift.d = run - u * u / (4 * w); shift.k = u / (2 * w); } else { shift.d = q; shift.k = 1; } return shift; }
  roll(o, e, P, dt, t, tau, x, z) {
    const run = o.run ?? 0, q = (o.s - P.s) * ROLL_K, l = this.lie(q, run), fx = this.ev.fx, r = this.rng, look = o.look ?? 0, lamp = .65 + .35 * this.ctx.G.uLamp.value, vb = l.k * P.speed * ROLL_K, wait = l.k === 0, camZ = this.ctx.camera.position.z - this.ctx.boatFrame.position.z;
    if (o.hit) return; const left = (o.s - P.s - (run + RAMP) / ROLL_K) / e.v;      // seconds until it starts
    // while it waits it leans on its chocks and falls back, harder and harder
    const rock = wait ? (.030 + .055 * smooth(1.2, .1, left)) * Math.sin(t * (2.6 + 2.2 * smooth(1.2, .1, left)) + o.seed) : 0, way = run - l.d + rock * RAD, zb = z - l.d + rock * RAD, d = camZ - zb; if (d < -2 || d > 235) return;
    if (!wait && !e.go) { e.go = true; e.t0 = 0; if (tau > .4) this.ev.sfx('roll', x); } if (e.go) e.t0 += dt;
    // the seams: where one hull ends and the next begins it jumps, a hand's breadth high and then once more, lower. Its place says when, no clock
    const B = e.boat ||= this.ctx.mods.game.level.roofAt(o.lane, o.s) ?? { s0: 0 }, u = mod(o.s + l.d - B.s0, HULL_PITCH), th = (HULL_PITCH - u) / Math.max(vb, 2), h = wait ? 0 : th < .19 ? 6.8 * th * (.19 - th) : th < .30 ? 5.5 * (th - .19) * (.30 - th) : 0, seam = Math.floor((o.s + l.d - B.s0) / HULL_PITCH), tilt = h * (seam & 1 ? .28 : -.28);
    if (e.go && th > .19 && e.seam !== seam) { if (e.seam !== undefined && d < 70) for (let i = 0; i < 7; i++) this.ev.puff(x + r.range(-1.2, 1.2), R + .04, zb, .5, vb * .3); e.seam = seam; }
    _a.makeRotationZ(tilt); _b.makeRotationY(.012 * Math.sin(way * .9 + o.seed)); face(_a.multiply(_b)); const y = R + RAD + h, a = way / RAD, w = vb / RAD, near = d < 95;
    if (look === 0) {      // eighteen staves, three painted panels of three
      for (let i = 0; i < NS; i++) { const b = a + i * 2 * SA, c = Math.cos(b), s = Math.sin(b); this.piece(i % 6 < 3 ? 'm-dyed' : 'm-stave', x, y, zb, 0, c * R0, s * R0, c, s, 1, 1, 0, -w * s * R0, vb + w * c * R0); }
      const c = Math.cos(a), s = Math.sin(a); if (near) for (const q of LR) { for (const X of HOOPS) this.piece('m-braid', x, y, zb, q * X, 0, 0, c, s, wood(X) / .374, 1, 0, 0, vb); this.piece('m-iron', x, y, zb, q * .97, 0, 0, c, s, (wood(.97) + .001) / .352, 1, 0, 0, vb); this.piece('m-head', x, y, zb, 0, 0, 0, c, s * q, 1, q, 0, 0, vb); }
    } else for (const q of LR) {      // the two drums stand a sixth of a turn apart: where one shows its fire the other shows its shutters, so the light stays even while they roll
      const a1 = a + (q > 0 ? 0 : Math.PI / 3), X = q * .635, c = Math.cos(a1), s = Math.sin(a1); for (let i = 0; i < SH * 3; i++) { const b = shut(a1, i), C = Math.cos(b), S = Math.sin(b); this.piece('m-bar', x, y, zb, X, C * .362, S * .362, C, S, 1, 1, 0, -w * S * .362, vb + w * C * .362); }
      this.piece('m-core', x, y, zb, X, 0, 0, c, s, 1, 1, 0, 0, vb); if (near) { for (const k of LR) this.piece('m-iron', x, y, zb, X + k * .40, 0, 0, c, s, .387 / .352, 1, 0, 0, vb); this.piece('m-head', x, y, zb, q * .075, 0, 0, c, s * q, 1, q, 0, 0, vb); }
      fx.put(0, x + X, y + .12, zb - .62, 1.15 * (1 + d * .010), 0, 0, 0, 0, 1.1 * lamp, .46 * lamp, .12 * lamp, 0); }
    // a low line of amber light before it, from edge to edge: the same sign as on the low row (jump). It keeps its size in the picture while it is far away
    if (tau > -.1) for (let i = 0; i < 4; i++) fx.put(0, x + (i - 1.5) * .62, R + .30, zb + .62, .62 * (1 + d * .018), 0, 0, 0, 0, 1.5 * lamp, .60 * lamp, .12 * lamp, 0);
    // the arms with the lanterns nod when it starts and when it jumps
    const nod = .05 * Math.sin(t * 5.3 + o.seed) - (e.go ? .42 * Math.exp(-e.t0 * 3) * Math.sin(e.t0 * 9) : 0) + h * 1.6, cn = Math.cos(nod), sn = Math.sin(nod), br = .94 + .06 * Math.sin(t * 9 + z); for (const q of LR) { this.piece('m-arm', x, y, zb, q * 1.275, 0, 0, cn, sn, 1, 1, 0, 0, vb); fx.put(0, x + q * 1.275, y + .66 * cn, zb + .115 + .66 * sn, .72 * (1 + d * .012), 0, 0, 0, 0, 1.6 * lamp * br, .84 * lamp * br, .32 * lamp * br, 0); }
    // the chocks: before it starts one on each side, then they fly off over the edges
    if (d < 110) for (const q of LR) { const f = e.go ? e.t0 : 0, y1 = R + (e.go ? 3.6 * f - 9.5 * f * f : 0); if (f > .9 || y1 < 0) continue; this.ev.put('m-chock', x + q * (.62 + f * 5.2), y1, z - run + .155 + f * 2.2, f * 9, q * f * 6, -q * f * 11, 1, 1, e.go ? q * 5.2 : 0, e.go ? 3.6 - 19 * f : 0, e.go ? 2.2 : 0); }
    // what it leaves behind: dust and torn straw
    if (!wait && vb > 1 && d < 85 && d > 0) { if (r() < dt * 26) this.ev.puff(x + r.range(-1.15, 1.15), R + .04, zb - .30, .55, vb * .25); if (r() < dt * 30) { const g = r.range(.7, 1.1); fx.spawn(7, x + r.range(-1.15, 1.15), R + .06, zb - .25, r.range(-1.2, 1.2), r.range(.8, 3.2), vb * r.range(.1, .6), r.range(.4, .8), r.range(.022, .045), .018, .72 * g, .55 * g, .26 * g, 1, -12, 1.0, r.range(-20, 20)); } if (look && r() < dt * 24) fx.spawn(1, x + r.range(-1.1, 1.1), y + r.range(-.2, .4), zb - .2, r.range(-.6, .6), r.range(.5, 2.4), vb * .3, r.range(.3, .7), .010, .003, 22, 9, 1.8, 0, -3, 1.2); }
  }
  // --- the top ------------------------------------------------------------------------------------------------------------------------------------
  top(o, e, P, dt, t, tau, x, z) {
    const fx = this.ev.fx, r = this.rng, x0 = LANES[o.from ?? (o.lane === 1 ? 0 : 1)], dir = Math.sign(x - x0) || 1, d = this.ctx.camera.position.z - this.ctx.boatFrame.position.z - z, idt = dt > 1e-4 ? 1 / dt : 0, lamp = .65 + .35 * this.ctx.G.uLamp.value; if (e.f) { this.fall(o, e, dt, t); return; } if (d < -3 || d > 175) return;
    // u: from the moment it leans over to the moment it has arrived. First it only leans, then it runs; p: share of the way. In the middle, over the gap between the boats, it jumps
    const u = clamp((LEAN - tau) / (LEAN - TOP_T), 0, 1), v = clamp((u - .10) / .90, 0, 1), p = v * v * (3 - 2 * v), X = x0 + (x - x0) * p, Z = z - 1.35 * Math.sin(Math.PI * p), g = clamp((p - .33) / .34, 0, 1), h = .27 * 4 * g * (1 - g), since = Math.max(0, TOP_T - tau);
    const vx = e.px === undefined ? 0 : clamp((X - e.px) * idt, -20, 20), vz = e.px === undefined ? 0 : clamp((Z - e.pz) * idt, -20, 20); e.px = X; e.pz = Z;
    if (!e.ran && tau < LEAN) { e.ran = true; if (tau > .4) this.ev.sfx('koma', x0); } if (!e.up && g > 0) { e.up = true; this.ring(X, Z, 16, d); } if (!e.down && g >= 1) { e.down = true; this.ring(X, Z, 34, d); if (tau > -.5) this.ev.thud(X, Z, P, .05, .5); }
    // its axis: always a slow circle, over into the way it runs, and a wobble when it has come to a stop
    const on = u > 0 && u < 1 ? Math.sin(Math.PI * Math.pow(u, .75)) : 0, wob = tau < TOP_T ? .20 * Math.exp(-since * 3.2) : 0, ax = dir * (.40 * on + wob * Math.cos(since * 11)) + .050 * Math.cos(t * 3.3 + o.seed), az = .050 * Math.sin(t * 3.3 + o.seed) + wob * Math.sin(since * 11) * .6 - .10 * on; this.stand(X, R + h, Z, ax, az, t * SPIN + o.seed, SPIN, vx, vz);
    fx.put(0, X + ax * 1.33, R + h + 1.36, Z + az * 1.33 - .80, 1.25 * (1 + d * .010), 0, 0, 0, 0, 1.15 * lamp, .55 * lamp, .18 * lamp, 0);      // behind it: a halo round the dark outline, no veil over the paint
    if (d < 100 && h < .02) { fx.put(0, X, R + .07, Z, .20, 0, 0, 0, 0, 1.8, .66, .15, 0); if (r() < dt * (on ? 120 : 42)) { const a = r() * PI2, k = r.range(1.6, 4.2); fx.spawn(1, X, R + .03, Z, Math.cos(a) * k - vx * .2, r.range(.4, 2.4), Math.sin(a) * k, r.range(.18, .5), .010, .003, 32, 14, 3.4, 0, -11, 1); } }
    // where it will be: red lights at both edges of his lane, and small ones that run ahead of it along its way
    this.ev.alarm(x, R + .35, z + .2, 1.36, tau, t); if (tau < LEAN + .7 && tau > TOP_T && d < 120) for (let i = 1; i < 8; i++) { const k = i / 8; if (k < p + .06) continue; const b = Math.max(0, Math.sin(t * 15 - i * .85)) * smooth(LEAN + .7, LEAN + .4, tau); fx.put(0, x0 + (x - x0) * k, R + .20 + .24 * Math.sin(Math.PI * clamp((k - .33) / .34, 0, 1)), z - 1.35 * Math.sin(Math.PI * k), .46, 0, 0, 0, 0, 6.5 * b, 1.7 * b, .45 * b, 0); }
  }
  // the top and its ribbons: tip at x y z, axis leaning by (ax, az), turned by a, spinning with w
  stand(x, y, z, ax, az, a, w, vx, vz, vy = 0) {
    const l = Math.hypot(ax, az), f = l > 1e-5 ? Math.atan2(ax, az) : 0; _a.makeRotationY(f).multiply(_b.makeRotationX(l)).multiply(_b.makeRotationY(a - f)); face(_a); this.piece('m-koma', x, y, z, 0, 0, 0, 1, 0, 1, 1, vx, vy, vz);
    for (let i = 0; i < 4; i++) { const b = a - f + i * Math.PI / 2, q = b + f + Math.PI / 8 - .2; _a.makeRotationY(f).multiply(_b.makeRotationX(l)).multiply(_b.makeRotationY(b)); face(_a); this.piece('m-ribbon', x, y, z, 0, 0, 0, 1, 0, 1, 1, vx + w * Math.cos(q), vy, vz - w * Math.sin(q)); }
  }
  // sparks in a circle where its iron tip leaves the roof or comes down on it
  ring(x, z, n, d) { if (d > 90) return; const r = this.rng; for (let i = 0; i < n; i++) { const a = i / n * PI2, k = r.range(2, 5); this.ev.fx.spawn(1, x, R + .03, z, Math.cos(a) * k, r.range(.8, 3), Math.sin(a) * k, r.range(.2, .5), .012, .003, 34, 15, 3.6, 0, -11, 1); } this.ev.fx.spawn(0, x, R + .42, z, 0, 0, 0, .18, .45, .85, 5, 2.2, .6); }      // a glow is drawn a little nearer than it is: a wide one that lies low would be cut off by the roof in a straight line
  // --- after a hit --------------------------------------------------------------------------------------------------------------------------------
  smash(o, v) {
    const e = o.e, r = this.rng, fx = this.ev.fx, x = o.x, z = -o.s; if (!e) return true; this.ctx.mods.audio?.sfx?.('burst', o.kind === 'top' ? 4 : 1);
    for (let i = 0; i < 24; i++) { const X = x + r.range(-1.2, 1.2), g = r.range(.7, 1.1); fx.spawn(7, X, R + r.range(.1, .8), z, (X - x) * 1.6 + r.range(-2, 2), r.range(1.5, 6.5), -v * r.range(.75, 1.4), r.range(.4, .9), r.range(.03, .07), .02, .60 * g, .42 * g, .20 * g, 1, -13, 1.1, r.range(-22, 22)); } for (let i = 0; i < 10; i++) this.ev.puff(x + r.range(-1.2, 1.2), R + r.range(.05, .4), z + r.range(-.4, .3), .9, -v * r.range(.5, .9));
    if (o.kind === 'top') { e.f = { x, y: R + .95, z, vx: (o.lane === 1 ? Math.sign(LANES[o.from ?? 0] - x) * -1 || 1 : Math.sign(x)) * 5.2, vy: 4.6, vz: -v * 1.18, l: .15, wl: 3.4, a: 0, w: SPIN, wet: false }; for (let i = 0; i < 22; i++) fx.spawn(1, x, R + r.range(.6, 1.2), z + .5, r.range(-5, 5), r.range(0, 5), -v * r.range(.6, 1.2), r.range(.25, .6), .012, .003, 34, 15, 3.6, 0, -11, 1); return true; }
    // every stave goes its own way: outwards from the axle, up, and on ahead of him, faster than he runs
    const look = o.look ?? 0, a = (o.run ?? 0) / RAD, n = look ? SH * 6 : NS; for (let i = 0; i < n; i++) { const b = look ? shut(a, i % (SH * 3)) : a + i * 2 * SA, c = Math.cos(b), s = Math.sin(b), X = look ? (i < SH * 3 ? -.635 : .635) : 0; this.fling(o, look ? 'm-bar' : i % 6 < 3 ? 'm-dyed' : 'm-stave', x + X, R + RAD + c * R0, z + s * R0, X * 2 + (i & 1 ? 1 : -1) * r.range(.6, 5.2), 3.0 + c * 2.6 + r.range(-.8, 1.4), -v * r.range(1.08, 1.5) + s * 1.2, b, 5); }
    for (const q of LR) { this.fling(o, 'm-iron', x + q * .8, R + RAD, z, q * r.range(1.5, 3.5), r.range(3, 5), -v * r.range(1.2, 1.5), 0, 8); this.fling(o, 'm-head', x + q * .2, R + RAD, z, q * r.range(2.5, 4.5), r.range(2, 4.4), -v * r.range(1.1, 1.3), 0, 6); this.fling(o, 'm-arm', x + q * 1.27, R + RAD, z, q * r.range(3, 5), r.range(3.5, 5.5), -v * r.range(1.0, 1.25), 0, 7); if (!look) for (const X of HOOPS) this.fling(o, 'm-braid', x + q * X, R + RAD, z, q * X * 5, r.range(3, 6), -v * r.range(1.15, 1.45), 0, 7); }
    if (look) { for (let i = 0; i < 40; i++) fx.spawn(1, x + r.range(-1.1, 1.1), R + r.range(.2, .7), z, r.range(-3, 3), r.range(1, 6.5), -v * r.range(.7, 1.4), r.range(.4, 1.0), .016, .004, 30, 12, 2.4, 0, -8, 1); fx.spawn(0, x, R + .5, z - .4, 0, 0, -v * .9, .25, 1.0, 2.4, 6, 2.6, .6); }
    return true;
  }
  fling(o, k, x, y, z, vx, vy, vz, a, w) { const j = this.bits[this.next = (this.next + 1) % this.bits.length], r = this.rng; j.on = true; j.wet = false; j.o = o; j.k = k; j.x = x; j.y = y; j.z = z; j.vx = vx; j.vy = vy; j.vz = vz; j.a = a; j.b = j.c = 0; j.wa = -r.range(.5, 1.2) * w; j.wb = r.range(-.6, .6) * w; j.wc = r.range(-.7, .7) * w; }
  // where they come down they lose way, so he runs past them and none has to vanish before his eyes
  scatter(o, dt) {
    for (const j of this.bits) { if (!j.on || j.o !== o) continue; j.vy -= 19 * dt; j.vz *= Math.exp(-dt * .35); j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt; j.a += j.wa * dt; j.b += j.wb * dt; j.c += j.wc * dt;
      const X = Math.abs(j.x); if ((X < 1.5 || Math.abs(X - LANE_W) < 1.5) && j.y < R + .12 && j.y > R - .4 && j.vy < 0) { j.y = R + .12; j.vy *= -.38; j.vz *= .62; j.vx *= 1.15; j.wa *= .7; j.wb *= .6; j.wc *= .5; } if (j.y < 0 && !j.wet) { j.wet = true; if (this.rng.chance(.4)) this.ctx.mods.props?.splash?.({ x: j.x, y: 0, z: j.z + this.ctx.boatFrame.position.z }, .5); } if (j.y < -1.2) { j.on = false; j.o = null; continue; }
      this.ev.put(j.k, j.x, j.y, j.z, j.a, j.b, j.c, 1, 1, j.vx, j.vy, j.vz); }
  }
  // the top is thrown off its tip: it lies over, bounces off the roof with its rim, spins out and drops into the canal
  fall(o, e, dt, t) {
    const f = e.f, r = this.rng; f.vy -= 17 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vz *= Math.exp(-dt * .5); f.l = Math.min(1.75, f.l + f.wl * dt); f.w *= Math.exp(-dt * .8); f.a += f.w * dt; if (f.y < -2) return;
    const X = Math.abs(f.x), low = .95 - .35 * smooth(.3, 1.4, f.l); if ((X < 1.6 || Math.abs(X - LANE_W) < 1.6) && f.y < R + low && f.y > R - .3 && f.vy < 0) { f.y = R + low; f.vy *= -.45; f.vx *= 1.35; f.w *= .75; f.wl *= -.35; this.ring(f.x, f.z, 20, 10); for (let i = 0; i < 6; i++) this.ev.puff(f.x + r.range(-.8, .8), R + .05, f.z, .7, f.vz * .4); }
    if (f.y < .5 && !f.wet) { f.wet = true; f.vy *= .35; f.vx *= .4; f.vz *= .5; this.ctx.mods.props?.splash?.({ x: f.x, y: 0, z: f.z + this.ctx.boatFrame.position.z }, 1.5); }
    const s = Math.sign(f.vx) || 1, ax = s * f.l * .8, az = -f.l * .6, l = Math.hypot(ax, az), k = Math.sin(l) / l; this.stand(f.x - ax * k * .95, f.y - Math.cos(l) * .95, f.z - az * k * .95, ax, az, f.a, f.w, f.vx, f.vz, f.vy); this.ev.fx.put(0, f.x, f.y + .3, f.z, 1.2, 0, 0, 0, 0, .9, .45, .15, 0);
  }
}
