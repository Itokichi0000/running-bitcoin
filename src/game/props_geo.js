// Geometry + artwork of the obstacles and the coin. Obstacle origin: on the roof at lane centre, facing +z.
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { registerSign, signUV, bitcoinB } from '../world/signs.js';
import { makeRng } from '../util.js';
import { TS } from './trains_mat.js';
import { softBox } from './trains_car.js';

// --- yellow message panels: one big line, one small line -----------------------------------------------------
const TEXT = [['LOW CLEARANCE', '1.2 M · KEEP DOWN'], ['LOW BLOCK', 'HEIGHT 1.2 M · SLIDE'], ['MIND THE DIP', 'KEEP LOW · KEEP GOING'], ['FEES AHEAD', 'STAY LOW'], ['DUCK!', 'BEAR ABOVE'], ['PROOF OF SLIDE', 'HEAD DOWN · HASH ON']];
export const NG = TEXT.length;
TEXT.forEach((T, i) => registerSign('pr-board-' + i, 448, 168, (c, w, h) => {
  const r = makeRng(i + 50); c.fillStyle = '#e2a90c'; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,240,170,.28)'); g.addColorStop(.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(70,35,0,.34)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#15120b'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#15120b'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const fit = (t, y, max, mw) => { c.font = `${max}px Anton`; const k = Math.min(1, mw / c.measureText(t).width); c.font = `${max * k}px Anton`; c.fillText(t, w / 2, y); };
  fit(T[0], 66, 84, w - 56); c.fillRect(44, 114, w - 88, 3); c.letterSpacing = '2px'; fit(T[1], 137, 32, w - 80); c.letterSpacing = '0px';
  for (const [x, y] of [[21, 21], [w - 21, 21], [21, h - 21], [w - 21, h - 21]]) { c.fillStyle = '#3a342a'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(x - 1.5, y - 1.5, 1.8, 0, 7); c.fill(); }
  for (let k = 0; k < 46; k++) { const x = r() * w, y = r() * h; c.fillStyle = r.chance(.6) ? `rgba(60,38,14,${r.range(.1, .4)})` : `rgba(180,176,160,${r.range(.2, .55)})`; c.beginPath(); c.ellipse(x, y, r.range(1, 4), r.range(.6, 2.4), r() * 3, 0, 7); c.fill(); }
  for (let k = 0; k < 9; k++) { const x = r() * w, y0 = r() * h * .6, s = c.createLinearGradient(0, y0, 0, y0 + r.range(30, 90)); s.addColorStop(0, 'rgba(70,38,12,.32)'); s.addColorStop(1, 'rgba(70,38,12,0)'); c.fillStyle = s; c.fillRect(x, y0, r.range(1.5, 6), 90); }
}));

const steel = g => g.set(TS.PAINT, '#25292d', { rough: -.1 });
// front (+z) and back faces hazard-striped, edges painted
function hazard(g, x0, y0, z0, x1, y1, z1, emit = .12, seed = 3) { g.set(TS.HAZARD, '#fff', { emit, seed }); g.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], { uvo: [x0, y0] }); g.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], { uvo: [-x1, y0] }); g.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], { uvo: [-z1, y0] }); g.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], { uvo: [z0, y0] }); }
// round lamp facing +z: bezel, visor, lens (BLINK surface)
function lamp(g, x, y, z, r, color, emit, seed) {
  g.push().translate(x, y, z); g.set(SURF.RUBBER, '#0f1012', { rough: -.2 }); const n = 16; let pr = null; for (const [q, d, nr, nz] of [[r * 1.42, 0, 1, .2], [r * 1.38, r * .45, .5, 1], [r * 1.12, r * .45, -.5, 1], [r, r * .16, -1, .6]]) { const p = []; for (let i = 0; i <= n; i++) { const t = i / n * 6.28319, C = Math.cos(t), S = Math.sin(t); p.push(g.v(C * q, S * q, d, C * nr, S * nr, nz, t, q)); } if (pr) for (let i = 0; i < n; i++) g.tri(pr[i], pr[i + 1], p[i + 1]).tri(pr[i], p[i + 1], p[i]); pr = p; }
  { let a = null; for (let i = 0; i <= 8; i++) { const t = (i / 8) * Math.PI, C = Math.cos(t) * r * 1.44, S = Math.sin(t) * r * 1.44, d = r * (.45 + 1.0 * Math.sin(t)); const p = [g.v(C, S, 0, C, S, 0, i, 0), g.v(C, S, d, C, S, 0, i, 1), g.v(C * .95, S * .95, 0, -C, -S, 0, i, 0, .4), g.v(C * .95, S * .95, d, -C, -S, 0, i, 1, .4)]; if (a) g.tri(a[0], a[1], p[1]).tri(a[0], p[1], p[0]).tri(a[2], p[3], a[3]).tri(a[2], p[2], p[3]); a = p; } }
  g.set(TS.BLINK, color, { emit, seed }); const c = g.v(0, 0, r * .46, 0, 0, 1, 0, 0); let a = null; for (const [q, d] of [[r * .6, r * .36], [r, r * .14]]) { const p = []; for (let i = 0; i <= n; i++) { const t = i / n * 6.28319, C = Math.cos(t), S = Math.sin(t); p.push(g.v(C * q, S * q, d, C * q * 6, S * q * 6, 1, 0, 0)); } for (let i = 0; i < n; i++) a ? g.tri(a[i], p[i], p[i + 1]).tri(a[i], p[i + 1], a[i + 1]) : g.tri(c, p[i], p[i + 1]); a = p; }
  g.pop();
}
// beacon dome on a small base, axis +y
function beacon(g, x, y, z, r, h, color, emit, seed) { g.push().translate(x, y, z); steel(g).lathe([[r * 1.25, 0], [r * 1.25, h * .16], [r, h * .2]], 12); g.set(TS.BLINK, color, { emit, seed }).lathe([[r, h * .16], [r * .98, h * .6], [r * .72, h * .88], [r * .3, h * .985], [.001, h]], 12); g.pop(); }

// Sandbag of old canvas lying flat: hollowed underneath, sewn shut at one end, the neck tied off at the other; folds run out from the neck, the side seam is a dark line all round. Long axis x, half length .30
const BAG = [[-1, .90, .10], [-.93, .98, .34], [-.74, 1.02, .82], [-.40, 1.03, 1], [0, 1, .94], [.36, .97, .97], [.62, .82, .84], [.78, .50, .62], [.86, .21, .36], [.92, .30, .42], [1, .44, .30]];      // station, width, height
function sandbag(g, x, y, z, ry, seed, k = 1) {
  g.push().translate(x, y, z).rotateY(ry).scale(k); const r = makeRng(seed * 7 + 3), n = 18, ph = r() * 6, tint = ['#dcc096', '#c9ae86', '#e6cda4'][seed % 3], P = [];
  BAG.forEach(([u, w, h], j) => { const f = .025 + .085 * Math.max(0, u) ** 1.5, sk = .022 * Math.sin(u * 4 + ph), row = []; for (let i = 0; i < n; i++) { const t = i / n * 6.28319, C = Math.cos(t), S = Math.sin(t), fold = Math.sin(t * 5 + ph + u * 1.3), q = 1 + f * fold + .03 * Math.sin(u * 13 + ph + t * 2);
    row.push([u * .30, .096 * h * (S > 0 ? S ** .75 * q + .10 : S * .10 + .10) + (u > .8 ? .012 : 0), sk + .150 * w * Math.sign(C) * Math.abs(C) ** .72 * q * (S > 0 ? 1 - .10 * S : 1), .80 + .20 * fold * Math.min(1, f * 14)]); } P.push(row); });
  const m = P.length, ids = P.map((row, j) => row.map((p, i) => { const a = P[Math.max(0, j - 1)][i], b = P[Math.min(m - 1, j + 1)][i], c = row[(i + n - 1) % n], d = row[(i + 1) % n], X = b[0] - a[0], Y = b[1] - a[1], Z = b[2] - a[2], U = d[1] - c[1], V = d[2] - c[2], up = p[1] / .1;
    const tie = j === 8, seam = i === 0 || i === n / 2; g.set(SURF.FABRIC, tie ? '#241f1a' : tint, { ao: 1, seed, rough: .1 }); return g.v(p[0], p[1], p[2], Y * V - Z * U, -X * V, X * U, p[0] * 1.6, i / n * .8, p[3] * (seam ? .50 : .55 + .45 * Math.min(1, up)) * (j === 0 ? .6 : 1)); }));
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const i1 = (i + 1) % n; g.tri(ids[j][i], ids[j + 1][i], ids[j + 1][i1]).tri(ids[j][i], ids[j + 1][i1], ids[j][i1]); }
  for (const [j, d] of [[0, -1], [m - 1, 1]]) { const c = g.v(P[j][0][0] - d * .012, .05 * BAG[j][2] + .01, .022 * Math.sin(BAG[j][0] * 4 + ph), d, .2, 0, 0, 0, .35); for (let i = 0; i < n; i++) d > 0 ? g.tri(c, ids[j][(i + 1) % n], ids[j][i]) : g.tri(c, ids[j][i], ids[j][(i + 1) % n]); }
  g.pop();
}

// Portal: two stout posts on the roof edges, deep striped beam with a message plate and two red lamps, truss above. Free height 1.2, beam 1.2-1.95, frame to 3.2 m
export const GANTRY_LAMPS = [[-.93, 1.575, .20, 1, .13, .06, .62], [.93, 1.575, .20, 1, .13, .06, .62], [-1.42, 3.29, .04, 1, .04, .02, .42], [1.42, 3.29, .04, 1, .04, .02, .42]];
export function gantry(k) {
  const g = new GeoBuilder(), X = 1.42, a = .066;
  for (const s of [-1, 1]) { const x0 = s * X - a, x1 = s * X + a;
    // shoe gripping the roof edge, post: stripes to 1.08 m, dark steel above, red-white collar beside the beam
    g.set(TS.PAINT, '#3b4147', { ao: .85 }); g.bevelBox(s * X - .15, -.34, -.30, s * X + .12, -.012, .30, .018); g.set(TS.PAINT, '#5d6266', { ao: .9, rough: -.05 }); g.bevelBox(s > 0 ? .80 : -1.53, -.014, -.47, s > 0 ? 1.53 : -.80, .012, .47, .008); g.set(SURF.STEEL_BRUSHED, '#8a8780'); for (const z of [-.42, .42]) for (const q of [.86, 1.47]) g.cyl([s * q, .010, z], [s * q, .032, z], .020, .020, 6);
    hazard(g, x0, -.12, -a, x1, 1.06, a, .06, 5); steel(g); g.box(x0 + .008, 1.06, -a + .008, x1 - .008, 3.18, a - .008, { skip: '-y' }); const col = (y0, y1, c) => { g.set(TS.PAINT, c, { rough: -.1 }); g.box(x0 - .010, y0, -a - .010, x1 + .010, y1, a + .010); }; col(1.40, 1.52, '#dcd8cc'); col(1.52, 1.65, '#b01f18'); col(1.65, 1.77, '#dcd8cc');
    // brace towards the rear
    steel(g); g.push(); { const p0 = [s * X, 1.02, -a], p1 = [s * X, -.04, -.62]; g.tube([p0, p1], .024, 6); g.tube([[s * X, .02, -a], [s * X, .02, -.66]], .020, 5); } g.pop();
    for (const [x, z, ry, q] of [[1.165, .255, .10, 0], [1.175, -.27, -.13, 1]]) sandbag(g, s * x, .012, z, s > 0 ? ry + (q ? 0 : 3.14) : (q ? 3.14 : 0) - ry, k * 3 + q + (s > 0 ? 4 : 0), 1.06);        // two bags lie flat on the base plate, before and behind the post
    beacon(g, s * X, 3.18, 0, .062, .15, '#ff2012', 24, s < 0 ? 40 : 60);
  }
  // top truss: two chords with zig-zag lacing
  steel(g); g.box(-X, 3.08, -.035, X, 3.15, .035); g.box(-X, 2.74, -.028, X, 2.80, .028); { const n = 9; for (let i = 0; i < n; i++) { const x0 = -X + i / n * 2 * X, x1 = -X + (i + 1) / n * 2 * X; g.tube([[x0, i % 2 ? 3.09 : 2.78, 0], [x1, i % 2 ? 2.78 : 3.09, 0]], .012, 4); } }
  for (const x of [-1.05, 1.05]) g.box(x - .016, 1.94, -.02, x + .016, 2.75, .012, { skip: '-y+y' });
  // beam: a box 15 cm deep in a dark frame, brackets to the posts
  steel(g); for (const x of [-1, 1]) for (const y of [1.36, 1.74]) g.box(x * 1.29, y, -.045, x * 1.38, y + .06, .045);
  hazard(g, -1.31, 1.215, -.075, 1.31, 1.945, .075, .07, 9); g.set(TS.PAINT, '#d2a01a', { rough: -.05, emit: .02 }); const fr = (x0, y0, x1, y1) => g.box(x0, y0, -.088, x1, y1, .092); fr(-1.330, 1.20, 1.330, 1.228); fr(-1.330, 1.932, 1.330, 1.96); g.set(TS.PAINT, '#1b1d20', { rough: -.15 }); fr(-1.335, 1.228, -1.312, 1.932); fr(1.312, 1.228, 1.335, 1.932);
  g.set(TS.PAINT, '#15120b'); g.box(-.605, 1.355, .070, .605, 1.805, .100, { skip: '-z' }); g.set(SURF.SIGN, '#fff', { emit: .55, rough: -.05 }); g.quad([-.587, 1.370, .102], [.587, 1.370, .102], [.587, 1.790, .102], [-.587, 1.790, .102], { uv: signUV('pr-board-' + k) });
  for (const s of [-1, 1]) lamp(g, s * .93, 1.58, .078, .108, '#ff2a14', 40, s < 0 ? 0 : 128);
  g.set(SURF.RUBBER, '#111'); g.tube([[1.36, 2.6, .05], [1.24, 2.2, .06], [1.1, 1.95, .04]], .012, 5);
  return g.geometry();
}

// Hurdle: two hazard boards on dark posts with amber beacons; 0.95 m high
export const BARRIER_LAMPS = [[-1.10, .95, .07, 1, .40, .05, .36], [1.10, .95, .07, 1, .40, .05, .36]];
export function barrier(k) {
  const g = new GeoBuilder(); const dark = () => g.set(TS.PAINT, '#33383d', { rough: -.1 });
  for (const s of [-1, 1]) { const x = s * 1.10; dark(); g.cyl([x, .02, .075], [x, .87, .075], .031, .031, 8); g.push().translate(x, 0, 0).rotateX(.30); g.box(-.020, .02, -.02, .020, .78, .02, { aoY: [.55, 1] }); g.pop(); g.box(x - .024, .16, -.22, x + .024, .20, .075); g.set(TS.PAINT, '#202326', { ao: .85 }); g.bevelBox(x - .10, -.01, -.32, x + .10, .035, .22, .012);
    dark(); g.cyl([x, .86, .075], [x, .885, .075], .062, .062, 10); g.set(TS.BLINK, k ? '#ff7a10' : '#ff6a0a', { emit: 22, seed: s < 0 ? 0 : 110 }).push().translate(x, .885, .075).lathe([[.054, 0], [.054, .10], [.046, .122], [.001, .13]], 10); g.pop(); }
  const board = (y0, y1) => { hazard(g, -1.34, y0, .012, 1.34, y1, .044, .08, 11 + k * 5); g.set(TS.PAINT, '#c79a1e', { rough: -.05 }); g.box(-1.345, y1, .008, 1.345, y1 + .012, .048); g.box(-1.345, y0 - .012, .008, 1.345, y0, .048); }; board(.545, .80); board(.205, .365);
  // red reflectors on the upper board
  for (const s of [-1, 1]) { g.set(SURF.RUBBER, '#141516'); g.box(s * .60 - .046, .625, .044, s * .60 + .046, .725, .054, { skip: '-z' }); g.set(TS.BLINK, '#ff1c12', { emit: 5, seed: 60 }); g.box(s * .60 - .036, .635, .054, s * .60 + .036, .715, .062, { skip: '-z' }); }
  for (const s of [-1, 1]) { sandbag(g, s * 1.10, .03, -.20, .15 * s, 5 + k * 3 + (s > 0 ? 1 : 0), 1.0); if (k) sandbag(g, s * 1.02, .02, .24, 1.2 * s, 9 + s, .74); }
  return g.geometry();
}

// ---- coin: axis along z, radius 0.24, reeded edge, raised rim, bevelled B on both faces -------------------
function bShapes() { // same outline as bitcoinB() in signs.js, y up, unit = cap height 100
  const S = () => new THREE.Shape(), s = S(); s.moveTo(-40, 50); s.lineTo(8, 50); s.bezierCurveTo(28, 50, 38, 40, 38, 26); s.bezierCurveTo(38, 13, 30, 5, 20, 2); s.bezierCurveTo(34, -1, 43, -10, 43, -24); s.bezierCurveTo(43, -41, 30, -50, 9, -50); s.lineTo(-40, -50); s.lineTo(-40, -37); s.lineTo(-28, -37); s.lineTo(-28, 37); s.lineTo(-40, 37); s.closePath();
  const h = new THREE.Path(); h.moveTo(-10, 36); h.lineTo(2, 36); h.bezierCurveTo(12, 36, 18, 31, 18, 22); h.bezierCurveTo(18, 14, 13, 8, 2, 8); h.lineTo(-10, 8); h.closePath(); const j = new THREE.Path(); j.moveTo(-10, -6); j.lineTo(4, -6); j.bezierCurveTo(16, -6, 22, -11, 22, -21); j.bezierCurveTo(22, -30, 16, -36, 4, -36); j.lineTo(-10, -36); j.closePath(); s.holes.push(h, j);
  const o = [s]; for (const x of [-18, 2]) for (const y of [50, -66]) { const t = S(); t.moveTo(x, y); t.lineTo(x + 11, y); t.lineTo(x + 11, y + 16); t.lineTo(x, y + 16); t.closePath(); o.push(t); } return o;
}
const RC = .42, KC = .57;       // drawn at 42 cm, scaled to 24
export function coinNear() {
  const g = new GeoBuilder(), n = 28, gold = (ao = 1, r = 0) => g.set(TS.COIN, '#ffffff', { emit: 1, ao, rough: r });
  g.scale(KC); const face = () => { // rings from the rim to the centre: [radius, z, normal r, normal z, ao]
    const rows = [[RC, .036, .95, .35, 1], [RC - .010, .048, .75, .65, 1], [RC - .022, .055, .25, .97, 1], [RC - .046, .056, -.10, 1, 1], [RC - .060, .049, -.70, .72, .95], [RC - .074, .034, -.80, .60, .55], [RC - .084, .030, -.15, 1, .30], [RC - .112, .030, 0, 1, .54], [RC - .15, .030, 0, 1, .60]]; let p = null;
    for (const [r, z, nr, nz, ao] of rows) { gold(ao); const q = []; for (let i = 0; i <= n; i++) { const t = i / n * 6.283185, C = Math.cos(t), S = Math.sin(t); q.push(g.v(C * r, S * r, z, C * nr, S * nr, nz, C * r, S * r)); } if (p) for (let i = 0; i < n; i++) g.tri(p[i], p[i + 1], q[i + 1]).tri(p[i], q[i + 1], q[i]); p = q; }
    gold(.60); const c = g.v(0, 0, .030, 0, 0, 1, 0, 0); for (let i = 0; i < n; i++) g.tri(c, p[i], p[i + 1]);
    const k = .00415; g.push().rotateZ(-.24).scale(k, k, 1); gold(1, -.03); for (const s of bShapes()) g.addGeometry(new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: true, bevelThickness: .020, bevelSize: 4.6, bevelOffset: -3.7, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, .030)); g.pop();
  };
  face(); g.push().rotateY(Math.PI); face(); g.pop();
  // reeded edge
  const m = 48; let p = null; for (let i = 0; i <= m * 2; i++) { const t = i / (m * 2) * 6.283185, r = RC - (i & 1 ? 0 : .009), C = Math.cos(t), S = Math.sin(t); gold(i & 1 ? 1 : .45); const q = [g.v(C * r, S * r, .037, C, S, .15, t, 0), g.v(C * r, S * r, -.037, C, S, -.15, t, 1)]; if (p) g.tri(p[0], p[1], q[1]).tri(p[0], q[1], q[0]); p = q; }
  return g.geometry();
}
export function coinFar() {
  const g = new GeoBuilder(), n = 16; g.scale(KC); const face = () => { g.set(TS.COIN_FACE, '#ffffff', { emit: 1 }); const c = g.v(0, 0, .045, 0, 0, 1, .5, .5), id = []; for (let i = 0; i <= n; i++) { const t = i / n * 6.283185, C = Math.cos(t), S = Math.sin(t); id.push(g.v(C * RC, S * RC, .042, C * .15, S * .15, 1, .5 + C * .5, .5 + S * .5)); } for (let i = 0; i < n; i++) g.tri(c, id[i], id[i + 1]); };
  face(); g.push().rotateY(Math.PI); face(); g.pop(); g.set(TS.COIN, '#ffffff', { emit: 1 }); g.cyl([0, 0, -.043], [0, 0, .043], RC, RC, n, { caps: false }); return g.geometry();
}
