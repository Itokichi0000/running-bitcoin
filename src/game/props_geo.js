// Geometry + artwork of the obstacles and the coin. Obstacle origin: on the roof at lane centre, facing +z.
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { registerSign, signUV, bitcoinB } from '../world/signs.js';
import { makeRng } from '../util.js';
import { TS } from './trains_mat.js';
import { softBox } from './trains_car.js';

// --- yellow message panels -----------------------------------------------------
const TEXT = [['LOW', 'CLEARANCE'], ['RESISTANCE'], ['FEES', 'AHEAD'], ['DUCK!', 'BEAR ABOVE'], ['MIND', 'THE DIP'], ['DIFFICULTY', '+7.1 %']];
export const NG = TEXT.length;
TEXT.forEach((T, i) => registerSign('pr-board-' + i, 400, 176, (c, w, h) => {
  const r = makeRng(i + 50); c.fillStyle = '#e9b413'; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,240,170,.35)'); g.addColorStop(.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(70,35,0,.38)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#15120b'; c.lineWidth = 7; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = '#15120b'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const fit = (t, y, max, mw) => { c.font = `${max}px Anton`; const k = Math.min(1, mw / c.measureText(t).width); c.font = `${max * k}px Anton`; c.fillText(t, w / 2, y); };
  if (T.length === 1) fit(T[0], h / 2 + 5, 104, w - 60); else { fit(T[0], 57, 66, w - 60); fit(T[1], 122, 66, w - 60); }
  for (const [x, y] of [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]]) { c.fillStyle = '#3a342a'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(x - 1.5, y - 1.5, 1.8, 0, 7); c.fill(); }
  for (let k = 0; k < 46; k++) { const x = r() * w, y = r() * h; c.fillStyle = r.chance(.6) ? `rgba(60,38,14,${r.range(.1, .4)})` : `rgba(180,176,160,${r.range(.2, .55)})`; c.beginPath(); c.ellipse(x, y, r.range(1, 5), r.range(.6, 3), r() * 3, 0, 7); c.fill(); }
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

// Portal: four hazard legs, truss, hanging board. Free height 1.2, board 1.2-1.95, frame to 3.2 m
export const GANTRY_LAMPS = [[-.93, 1.575, .14, 1, .16, .05, .5], [.93, 1.575, .14, 1, .16, .05, .5], [-1.42, 3.27, .30, 1, .04, .02, .5], [1.42, 3.27, .30, 1, .04, .02, .5]];
export function gantry(k) {
  const g = new GeoBuilder(), X = 1.42, Z = .27, a = .043;
  for (const s of [-1, 1]) {
    // clamp shoes gripping the roof edge
    g.set(TS.PAINT, '#4c5a50', { ao: .9 }); g.bevelBox(s * X - .15, -.36, -Z - .16, s * X + .13, -.13, Z + .16, .015); g.set(SURF.STEEL_BRUSHED, '#8a8780'); for (const z of [-Z - .08, Z + .08]) g.cyl([s * X - .08, -.13, z], [s * X - .08, -.09, z], .028, .028, 6);
    for (const z of [-Z, Z]) { const x0 = s * X - a, x1 = s * X + a; hazard(g, x0, -.13, z - a, x1, 1.05, z + a, .1, 5); g.set(TS.PAINT, '#c9c4b8'); g.box(x0 - .006, 1.05, z - a - .006, x1 + .006, 1.11, z + a + .006); steel(g); g.box(x0, 1.11, z - a, x1, 3.16, z + a); g.set(TS.PAINT, '#d8d4ca'); g.box(x0 - .008, 1.98, z - a - .008, x1 + .008, 2.16, z + a + .008); g.set(TS.PAINT, '#c8241c'); g.box(x0 - .010, 2.03, z - a - .010, x1 + .010, 2.11, z + a + .010); }
    // side lacing between front and rear leg
    steel(g); for (let y = 1.15, i = 0; y < 3.0; y += .46, i++) g.tube([[s * X, y, i % 2 ? Z : -Z], [s * X, y + .46, i % 2 ? -Z : Z]], .014, 5); g.box(s * X - .03, .52, -Z, s * X + .03, .58, Z);
    beacon(g, s * X, 3.16, Z, .062, .16, '#ff2012', 26, 40); beacon(g, s * X, 3.16, -Z, .05, .12, '#ff2012', 14, 168);
  }
  // top truss
  steel(g); for (const z of [-Z, Z]) { g.box(-X, 3.08, z - .035, X, 3.16, z + .035); g.box(-X, 2.70, z - .028, X, 2.76, z + .028); const n = 8; for (let i = 0; i < n; i++) { const x0 = -X + i / n * 2 * X, x1 = -X + (i + 1) / n * 2 * X; g.tube([[x0, i % 2 ? 3.09 : 2.74, z], [x1, i % 2 ? 2.74 : 3.09, z]], .013, 5); } } for (let i = 1; i < 6; i++) { const x = -X + i / 6 * 2 * X; g.box(x - .018, 3.10, -Z, x + .018, 3.14, Z); g.box(x - .014, 2.71, -Z, x + .014, 2.74, Z); }
  // hangers + board
  for (const x of [-1.05, -.35, .35, 1.05]) { g.box(x - .016, 1.94, Z - .05, x + .016, 2.72, Z - .02); } g.push().translate(0, 0, Z - .02);
  for (const x of [-1.28, 1.28]) g.box(x - .10, 1.30, -.03, x + .10, 1.36, .0); hazard(g, -1.31, 1.215, -.035, 1.31, 1.935, .035, .22, 9); g.set(TS.PAINT, '#1b1d20', { rough: -.15 }); const fr = (x0, y0, x1, y1) => g.box(x0, y0, -.05, x1, y1, .055); fr(-1.335, 1.20, 1.335, 1.225); fr(-1.335, 1.925, 1.335, 1.95); fr(-1.335, 1.225, -1.31, 1.925); fr(1.31, 1.225, 1.335, 1.925);
  g.set(TS.PAINT, '#15120b'); g.box(-.585, 1.315, .03, .585, 1.835, .052); g.set(SURF.SIGN, '#fff', { emit: .85, rough: -.05 }); g.quad([-.56, 1.335, .054], [.56, 1.335, .054], [.56, 1.815, .054], [-.56, 1.815, .054], { uv: signUV('pr-board-' + k) });
  for (const s of [-1, 1]) lamp(g, s * .93, 1.575, .04, .088, '#ff3010', 40, s < 0 ? 0 : 128);
  g.set(SURF.RUBBER, '#111'); g.tube([[-1.38, 2.6, .0], [-1.2, 2.2, .02], [-1.1, 1.95, 0]], .012, 5); g.tube([[1.38, 2.6, .0], [1.2, 2.2, .02], [1.1, 1.95, 0]], .012, 5); g.pop();
  return g.geometry();
}

// Hurdle: two hazard rails on A-stands with orange beacons; 0.95 m high
export const BARRIER_LAMPS = [[-1.12, .90, .06, 1, .42, .06, .34], [1.12, .90, .06, 1, .42, .06, .34]];
export function barrier(k) {
  const g = new GeoBuilder();
  for (const s of [-1, 1]) { const x = s * 1.12; g.set(TS.PAINT, '#2b2f33', { rough: -.1 }); for (const d of [-1, 1]) { g.push().translate(x, 0, 0).rotateX(d * -.24); g.box(-.03, .02, -.022, .03, .84, .022, { aoY: [.55, 1] }); g.pop(); } g.box(x - .028, .20, -.17, x + .028, .24, .17); g.set(SURF.RUBBER, '#141516', { ao: .85 }); softBox(g, x, -.012, 0, .17, .058, .62, .05, .025, 2, 2); g.set(TS.PAINT, '#2b2f33'); g.box(x - .055, .82, -.05, x + .055, .848, .05); beacon(g, x, .845, 0, .052, .125, k ? '#ff7a10' : '#ff6a0a', 26, s < 0 ? 0 : 110); }
  g.push().translate(0, 0, .075); const rail = (y0, y1, z) => { hazard(g, -1.34, y0, z - .022, 1.34, y1, z + .022, .22, 11 + k * 5); g.set(TS.PAINT, '#d2c9ae'); g.box(-1.345, y1, z - .026, 1.345, y1 + .014, z + .026); g.box(-1.345, y0 - .012, z - .026, 1.345, y0, z + .026); g.set(SURF.STEEL_BRUSHED, '#8d8a84'); for (const x of [-1.12, 1.12]) for (const y of [y0 + .06, y1 - .06]) g.cyl([x, y, z + .02], [x, y, z + .034], .017, .015, 6); }; rail(.56, .80, .0); rail(.20, .41, .055); g.pop();
  if (k) { g.set(TS.PAINT, '#9c958a'); for (const x of [-.62, .62]) { g.box(x - .02, .2, .02, x + .02, .8, .045); } g.set(SURF.FABRIC, '#b0a27e', { ao: .9 }); for (const x of [-1.12, 1.12]) { softBox(g, x, .045, .16, .30, .11, .20, .08, .05, 2, 2); softBox(g, x + .02, .045, -.19, .27, .10, .19, .08, .05, 2, 2); } }
  return g.geometry();
}

// ---- coin: axis along z, radius 0.42, reeded edge, raised rim, bevelled B on both faces -------------------
function bShapes() { // same outline as bitcoinB() in signs.js, y up, unit = cap height 100
  const S = () => new THREE.Shape(), s = S(); s.moveTo(-40, 50); s.lineTo(8, 50); s.bezierCurveTo(28, 50, 38, 40, 38, 26); s.bezierCurveTo(38, 13, 30, 5, 20, 2); s.bezierCurveTo(34, -1, 43, -10, 43, -24); s.bezierCurveTo(43, -41, 30, -50, 9, -50); s.lineTo(-40, -50); s.lineTo(-40, -37); s.lineTo(-28, -37); s.lineTo(-28, 37); s.lineTo(-40, 37); s.closePath();
  const h = new THREE.Path(); h.moveTo(-10, 36); h.lineTo(2, 36); h.bezierCurveTo(12, 36, 18, 31, 18, 22); h.bezierCurveTo(18, 14, 13, 8, 2, 8); h.lineTo(-10, 8); h.closePath(); const j = new THREE.Path(); j.moveTo(-10, -6); j.lineTo(4, -6); j.bezierCurveTo(16, -6, 22, -11, 22, -21); j.bezierCurveTo(22, -30, 16, -36, 4, -36); j.lineTo(-10, -36); j.closePath(); s.holes.push(h, j);
  const o = [s]; for (const x of [-18, 2]) for (const y of [50, -66]) { const t = S(); t.moveTo(x, y); t.lineTo(x + 11, y); t.lineTo(x + 11, y + 16); t.lineTo(x, y + 16); t.closePath(); o.push(t); } return o;
}
const RC = .42;
export function coinNear() {
  const g = new GeoBuilder(), n = 40, gold = (ao = 1, r = 0) => g.set(TS.COIN, '#ffffff', { emit: 1, ao, rough: r });
  const face = () => { // rings from the rim to the centre: [radius, z, normal r, normal z, ao]
    const rows = [[RC - .012, .040, .8, .6, 1], [RC - .022, .050, .35, .95, 1], [RC - .036, .053, 0, 1, 1], [RC - .062, .052, -.2, 1, 1], [RC - .074, .044, -.85, .5, .8], [RC - .084, .034, -.3, 1, .45], [RC - .115, .032, 0, 1, .9], [RC - .15, .032, 0, 1, 1]]; let p = null;
    for (const [r, z, nr, nz, ao] of rows) { gold(ao); const q = []; for (let i = 0; i <= n; i++) { const t = i / n * 6.283185, C = Math.cos(t), S = Math.sin(t); q.push(g.v(C * r, S * r, z, C * nr, S * nr, nz, C * r, S * r)); } if (p) for (let i = 0; i < n; i++) g.tri(p[i], p[i + 1], q[i + 1]).tri(p[i], q[i + 1], q[i]); p = q; }
    gold(.95); const c = g.v(0, 0, .034, 0, 0, 1, 0, 0); for (let i = 0; i < n; i++) g.tri(c, p[i], p[i + 1]);
    const k = .00415; g.push().rotateZ(-.24).scale(k, k, 1); gold(1, -.03); for (const s of bShapes()) g.addGeometry(new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: true, bevelThickness: .011, bevelSize: 2.6, bevelOffset: -2.6, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, .030)); g.pop();
  };
  face(); g.push().rotateY(Math.PI); face(); g.pop();
  // reeded edge
  const m = 72; let p = null; for (let i = 0; i <= m * 2; i++) { const t = i / (m * 2) * 6.283185, r = RC - (i & 1 ? 0 : .009), C = Math.cos(t), S = Math.sin(t); gold(i & 1 ? 1 : .45); const q = [g.v(C * r, S * r, .040, C, S, .15, t, 0), g.v(C * r, S * r, -.040, C, S, -.15, t, 1)]; if (p) g.tri(p[0], p[1], q[1]).tri(p[0], q[1], q[0]); p = q; }
  return g.geometry();
}
export function coinFar() {
  const g = new GeoBuilder(), n = 20; const face = () => { g.set(TS.COIN_FACE, '#ffffff', { emit: 1 }); const c = g.v(0, 0, .045, 0, 0, 1, .5, .5), id = []; for (let i = 0; i <= n; i++) { const t = i / n * 6.283185, C = Math.cos(t), S = Math.sin(t); id.push(g.v(C * RC, S * RC, .042, C * .15, S * .15, 1, .5 + C * .5, .5 + S * .5)); } for (let i = 0; i < n; i++) g.tri(c, id[i], id[i + 1]); };
  face(); g.push().rotateY(Math.PI); face(); g.pop(); g.set(TS.COIN, '#ffffff', { emit: 1 }); g.cyl([0, 0, -.043], [0, 0, .043], RC, RC, n, { caps: false }); return g.geometry();
}
