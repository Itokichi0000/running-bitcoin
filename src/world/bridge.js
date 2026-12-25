// LIGHTNING BRIDGE (S 1060-1500, |x| <= 20): two neo-gothic towers (bridge_tower.js), four main cables, suspenders and stays (bridge_wires.js),
// blue lattice trusses, promenades, portal frames, anchor houses. The river and its shores belong to skyline.js. (owner: tunnel)
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { makeRng } from '../util.js';
import { registerSign } from './signs.js';
import { beam, rivet, quadX, signZ } from './track_util.js';
import { casterOnly } from './tunnel_light.js';
import { TD, tower, anchorHouses, stoneMaterial } from './bridge_tower.js';
import { buildWires } from './bridge_wires.js';

registerSign('br-name', 1152, 112, (c, w, h) => { const t = 'LIGHTNING BRIDGE  ·  21'; let z = 84; c.letterSpacing = '12px'; do c.font = `700 ${z -= 2}px Playfair`; while (c.measureText(t).width > w - 40); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#efe4cd'; c.fillText(t, w / 2 + 8, h / 2 + 6); c.fillStyle = '#262018'; c.fillText(t, w / 2 + 6, h / 2 + 3); c.letterSpacing = '0px'; });

const SK = { skip: '-y-z' }, S0 = 1060, S1 = 1500, TW = [1114, 1410];           // tower front faces: the first one frames the way out of the tunnel, then 290 m of open river
const CX = [13.7, 15.8], TOPY = 45.6, BLUE = '#5687ab', BLUE2 = '#456e93', ENDS = [1492, 1492];
// main cable height at ring position s. The low point lies past mid-span, close to the camera's eye line, and the curve is a little tighter than a
// parabola there: the cables swoop past the runner. j = cable (0 inner, 1 outer)
const T0 = TW[0] + TD / 2, T1 = TW[1] + TD / 2, LOW = 1300, YL = 7.2, EPS = .1;
export const cableY = (s, j = 0) => { if (s < T0) { const t = (T0 - s) / (T0 - 1062); return TOPY + (25 - TOPY) * t - 3 * t * (1 - t); } if (s > T1) { const t = (s - T1) / (ENDS[j] - T1); return TOPY + (8.3 - TOPY) * t - 4 * t * (1 - t); } const u = (s - LOW) / (s < LOW ? LOW - T0 : T1 - LOW), f = x => Math.pow(x * x + EPS * EPS, .8) - Math.pow(EPS, 1.6); return YL + (TOPY - YL) * f(u) / f(1); };

export default function build(ctx) {
  const { SURF, mats, world } = ctx, t0 = performance.now(), log = [];
  const stone = stoneMaterial(ctx);
  const mesh = (g, m = mats.surface, cast = true) => finishMesh(new THREE.Mesh(g.geometry ? g.geometry() : g, m), { cast });

  // ------------------------------------------------------------------------------------------------ truss + promenade, 60 m
  function truss(L, lod) {
    const g = new GeoBuilder(), rng = makeRng(1060), B = 3.0, y0 = .12, y1 = 3.35;
    for (const s of [-1, 1]) {
      const X = s * 13.62, inn = -s; g.set(SURF.PAINTED_METAL, BLUE, { rough: -.08 });
      // chords: box sections with flange plates
      const bx = (x0, x1, a, b, o = { skip: '-z' }) => g.box(Math.min(x0, x1), a, -L, Math.max(x0, x1), b, 0, o);
      bx(X - .3, X + .3, y1, y1 + .07); bx(X - .22, X + .22, y1 - .38, y1, SK); g.set(SURF.STUCCO, '#4a6883', { rough: .3 }); bx(X - .3, X + .3, y0 - .05, y0 + .02); g.set(SURF.PAINTED_METAL, BLUE, { rough: -.08 }); bx(X - .2, X + .2, y0 - .6, y0 - .05, SK); if (!lod) { g.tint(BLUE2); bx(X - .06, X + .06, y1 - .62, y1 - .38, SK); }
      for (let z = 0, i = 0; z < L - .1; z += B, i++) {
        const v = rng.range(.9, 1.06); g.set(SURF.PAINTED_METAL, BLUE, { rough: -.05 }); g._rgb = g._rgb.map(q => Math.min(255, q * v | 0));
        // vertical post: two angles, and X bracing in two planes
        g.box(X - .17, y0, -z - .16, X + .17, y1 - .1, -z + .16, SK); if (!lod) g.box(X - .24, y0, -z - .05, X + .24, y1 - .1, -z + .05, SK);
        const pl = lod ? [0] : [-.15, .15]; for (const o of pl) { g.tint(o < 0 ? BLUE : BLUE2); beam(g, [X + o, y0, -z], [X + o, y1 - .2, -z - B], .09, .24); beam(g, [X + o, y1 - .2, -z], [X + o, y0, -z - B], .09, .24); }
        if (lod) continue;
        // gusset plates with rivets at the nodes and at the crossing
        const xi = X + inn * .245; const plate = (cz, cy, w, h, n) => { g.set(SURF.PAINTED_METAL, '#6388a8', { rough: -.06 }); g.box(xi - .02, cy - h, cz - w, xi + .02, cy + h, cz + w, { skip: '-z' }); g.tint('#7094b2'); for (let a = 0; a < n; a++) for (const k of [-1, 1]) rivet(g, xi + inn * .02, cy + k * h * .74, cz - w * .8 + a * w * 1.6 / (n - 1), .032, .02, s > 0 ? 'x-' : 'x'); };
        plate(-z, y1 - .42, .42, .3, 4); plate(-z, y0 + .3, .42, .28, 4); plate(-z - B / 2, (y0 + y1 - .2) / 2, .26, .24, 3);
      }
      if (!lod) { g.set(SURF.PAINTED_METAL, '#7094b2'); for (let z = .25; z < L; z += .5) for (const y of [y1 - .1, y1 - .3]) rivet(g, X + inn * .22, y, -z, .026, .016, s > 0 ? 'x-' : 'x'); }
      // promenade outside the truss: planks, kerb, railing, lamp posts
      const a = s * 13.7, b = s * 16.4; g.set(SURF.WOOD_PLANK, '#a5937c'); const x0 = Math.min(a, b), x1 = Math.max(a, b);
      if (lod) g.quad([x0, -.35, 0], [x1, -.35, 0], [x1, -.35, -L], [x0, -.35, -L]); else for (let z = 0; z < L; z += .4) { g.tint(rng.pick(['#a5937c', '#8f7e69', '#b5a48c', '#9a8a75'])); const y = -.35 + rng.range(-.01, .005); g.quad([x1, y, -z], [x1, y, -z - .385], [x0, y, -z - .385], [x0, y, -z], { uvo: [rng() * 4, rng() * 4] }); }
      g.set(SURF.PAINTED_METAL, BLUE2); quadX(g, b, -1.3, -.3, 0, -L, s); quadX(g, a, -1.3, -.35, 0, -L, -s, { ao: [.4, .4, .8, .8] }); g.set(SURF.PAINTED_METAL, '#5f83a2'); const xr = s * 16.3; for (const y of [.75, .25, -.1]) beam(g, [xr, y, 0], [xr, y, -L], .05, .05); for (let z = 1; z < L; z += lod ? 6 : 2) g.box(xr - .035, -.35, -z - .035, xr + .035, .78, -z + .035, SK);
      for (let z = 10; z < L; z += 20) { const xl = s * 14.35; g.set(SURF.PAINTED_METAL, '#28333a'); g.cyl([xl, -.35, -z], [xl, 4.6, -z], .09, .05, 7); g.cyl([xl, 4.6, -z], [xl, 4.72, -z], .16, .16, 7); g.set(SURF.LIGHT, '#ffe2b0', { emit: 1.4 }).sphere(xl, 4.95, -z, .15, 8, 6); }
      // lower road deck edge, seen past the promenade
      g.set(SURF.CONCRETE, '#8b8883', { ao: .7 }); g.quad([-13.4, -.62, -L], [13.4, -.62, -L], [13.4, -.62, 0], [-13.4, -.62, 0]);
    }
    if (!lod) { g.set(SURF.PAINTED_METAL, BLUE2, { ao: .6 }); for (let z = 3; z < L; z += 6) g.box(-16.4, -2.1, -z - .2, 16.4, -1.0, -z + .2, { skip: '-z' }); g.set(SURF.ASPHALT, '#8d8d8d', { ao: .5 }); g.quad([-13, -6.4, 0], [13, -6.4, 0], [13, -6.4, -L], [-13, -6.4, -L]); }
    return g;
  }
  // ------------------------------------------------------------------------------------------------ overhead portal frame
  function frame(g, z, H, W, lamps, plaque) {
    const y0 = H, y1 = H + 1.7, ts = [-.55, .55]; g.set(SURF.PAINTED_METAL, BLUE, { rough: -.05 });
    for (const s of [-1, 1]) { const x = s * W; for (const o of ts) { beam(g, [x - .22, -.3, z + o], [x - .22, y1, z + o], .16, .16, { up: [0, 0, 1] }); beam(g, [x + .22, -.3, z + o], [x + .22, y1, z + o], .16, .16, { up: [0, 0, 1] }); }
      for (let y = 0; y < y1 - .8; y += 1) { beam(g, [x - .22, y, z + ts[1]], [x + .22, y + 1, z + ts[1]], .07, .04, { up: [0, 0, 1] }); beam(g, [x + .22, y, z + ts[1]], [x - .22, y + 1, z + ts[1]], .07, .04, { up: [0, 0, 1] }); beam(g, [x - s * .22, y, z - .55], [x - s * .22, y + 1, z + .55], .05, .08); beam(g, [x - s * .22, y, z + .55], [x - s * .22, y + 1, z - .55], .05, .08); }
      beam(g, [x, y0 - 3.2, z], [x - s * 3.4, y0, z], .24, .3); beam(g, [x, y0 - 1.6, z], [x - s * 1.7, y0, z], .14, .2); g.box(x - .5, -.3, z - .85, x + .5, .4, z + .85, SK); }
    for (const o of ts) { for (const y of [y0, y1]) beam(g, [-W, y, z + o], [W, y, z + o], .18, .2); const n = Math.round(W * 2 / 1.7), d = W * 2 / n; for (let i = 0; i < n; i++) { const a = -W + i * d; g.tint(i % 2 ? BLUE : BLUE2); beam(g, [a, y0, z + o], [a + d, y1, z + o], .1, .06, { up: [0, 0, 1] }); beam(g, [a, y1, z + o], [a + d, y0, z + o], .1, .06, { up: [0, 0, 1] }); beam(g, [a, y0, z + o], [a, y1, z + o], .12, .08, { up: [0, 0, 1] }); } }
    g.tint(BLUE2); for (let x = -W; x <= W + .1; x += 3.4) { beam(g, [x, y0, z - .55], [x, y0, z + .55], .1, .1); beam(g, [x, y1, z - .55], [x, y1, z + .55], .1, .1); }
    if (lamps) for (const x of [-9.4, -3.7, 3.7, 9.4]) { g.set(SURF.PAINTED_METAL, '#c9ccca').box(x - .7, y0 - .22, z + .3, x + .7, y0 - .1, z + .55, { skip: '-z' }); g.set(SURF.LIGHT, '#fff0d4', { emit: 20 }).box(x - .62, y0 - .27, z + .34, x + .62, y0 - .22, z + .52, { skip: '-z' }); }
    if (plaque) { g.set(SURF.PAINTED_METAL, '#1c2f42').box(-5.4, y0 + .25, z + .66, 5.4, y1 - .2, z + .74, { skip: '-z' }); g.surf(SURF.SIGN).tint('#ffffff').ao(1).emit(.35); g.set(SURF.LIMESTONE, '#e6dcc6').box(-5.2, y0 + .36, z + .74, 5.2, y1 - .32, z + .76, { skip: '-z' }); g.surf(SURF.SIGN).tint('#fff').emit(0); signZ(g, 'br-name', 0, (y0 + y1) / 2 + .02, z + .775, 9.6, .93); }
  }
  // ------------------------------------------------------------------------------------------------ cables
  function cables() {
    const g = new GeoBuilder(); for (const s of [-1, 1]) CX.forEach((c, j) => { const x = s * c, end = ENDS[j]; const seg = (a, b, n) => { const P = []; for (let i = 0; i <= n; i++) { const S = a + (b - a) * i / n; P.push([x, cableY(S, j), -(S - S0)]); } g.set(SURF.STEEL_BRUSHED, '#aab2ba', { rough: .1 }); g.tube(P, .25, 10);
        g.set(SURF.STEEL_BRUSHED, '#949ca4', { rough: .1 }); for (let S = Math.ceil(a / 12) * 12 + 3; S < b; S += 12) { if (Math.min(Math.abs(S - T0), Math.abs(S - T1)) < 5) continue; const y = cableY(S - .24, j), y2 = cableY(S + .24, j); g.cyl([x, y, -(S - S0) + .24], [x, y2, -(S - S0) - .24], .282, .282, 10); } };
      seg(1062, T0, 14); seg(T0, T1, 64); seg(T1, end, 20); });
    return g;
  }
  // suspenders, diagonal stays and hand ropes: ribbons in the FX pass (bridge_wires.js) + coarse shadow casters
  function wires() {
    const L = [], g = new GeoBuilder(); g.set(SURF.PLAIN, '#888'); const add = (a, b, r, br, n) => { L.push([a, b, r, br, n]); if (r > .03) g.cyl([a[0], a[1], -(a[2] - S0)], [b[0], b[1], -(b[2] - S0)], .05, .05, 3, { caps: false }); };
    for (const s of [-1, 1]) CX.forEach((c, j) => { const x = s * c, yb = j ? -.3 : 3.42; for (let q = 1065; q < ENDS[j] - 4; q += 6) { if (Math.min(Math.abs(q - T0), Math.abs(q - T1)) < 6) continue; const y = cableY(q, j); if (y - yb < .8) continue; for (const o of [-.17, .17]) add([x, yb, q + o], [x, y - .1, q + o], .05, 1, 1); }
      // fan of stays from the tower heads; hand ropes above the main cables
      for (const T of [T0, T1]) for (const d of [-1, 1]) for (let k = 1; k <= 8; k++) { const q = T + d * (6 + k * 9.6); if (q < 1066 || q > 1470) continue; add([x + s * .14, yb, q], [x + s * .14, TOPY - 4.6, T + d * 4.6], .042, .85, 8); }
      for (const o of [-.34, .34]) for (const [a, b, n] of [[1062, T0 - 5, 10], [T0 + 5, T1 - 5, 44], [T1 + 5, ENDS[j], 14]]) for (let i = 0; i < n; i++) { const S = a + (b - a) * i / n, Q = a + (b - a) * (i + 1) / n; L.push([[x + o, cableY(S, j) + 1.05, S], [x + o, cableY(Q, j) + 1.05, Q], .014, .9, 1]); } });
    return { L, g };
  }

  // ---- register ------------------------------------------------------------------------------------------------------------
  const tg = truss(60), tl = truss(60, true), t20 = truss(20), geo = tg.geometry(), gl = tl.geometry(); log.push('truss ' + tg.tris + '/' + tl.tris);
  for (let s = S0, i = 0; s < S1 - 1; s += 60, i++) { const L = Math.min(60, S1 - s), o = new THREE.Group(), f = new THREE.Group(); const a = finishMesh(new THREE.Mesh(L < 60 ? t20.geometry() : geo, mats.surface)); o.add(a); if (L === 60) f.add(finishMesh(new THREE.Mesh(gl, mats.surface)));
    const us = []; for (const sd of [-1, 1]) { const u = ctx.kit?.people?.(o, { x0: sd > 0 ? 14.6 : -16, x1: sd > 0 ? 16 : -14.6, y: -.35, z0: -1, z1: -L + 1, count: Math.round(7 * ctx.quality.density * L / 60), walk: .9, seed: 31 + i * 2 + sd }); if (typeof u === 'function') us.push(u); }
    world.add({ s0: s, s1: s + L, object: o, lod: L === 60 ? f : null, lodDist: 170, name: 'truss', update: us.length ? (dt, t) => { for (const u of us) u(dt, t); } : null }); }
  { const g = tower(SURF), geoT = g.geometry(); log.push('tower ' + g.tris); TW.forEach(s => { const o = new THREE.Group(); o.add(mesh(geoT, stone)); world.add({ s0: s, s1: s + TD, object: o, name: 'tower', far: 1000, behind: 60 }); }); }
  const w = wires(), fx = buildWires(ctx, w.L, S0, S1);
  { const g = cables(); log.push('cables ' + g.tris + ' wires ' + w.L.length); const o = new THREE.Group(); o.add(mesh(g)); o.add(casterOnly(mesh(w.g))); world.add({ s0: S0, s1: S1, object: o, name: 'cables', far: 900 }); }
  { const g = new GeoBuilder(); frame(g, -14, 11.6, 12.6, true, true); frame(g, -35, 11.6, 12.6, false, false); const o = new THREE.Group(); o.add(mesh(g)); log.push('frames ' + g.tris); world.add({ s0: S0, s1: S0 + 40, object: o, name: 'frames' }); }
  { const g = new GeoBuilder(); frame(g, -10, 11.6, 12.6, true, false); frame(g, -34, 11.6, 12.6, false, false); frame(g, -61, 11.6, 12.6, true, false); frame(g, -78, 11.6, 12.6, false, false); const a = anchorHouses(SURF, [[-69, 4.0, 6.4, 7.6]]); const o = new THREE.Group(); o.add(mesh(g)); o.add(mesh(a, stone)); world.add({ s0: 1420, s1: 1500, object: o, name: 'anchor' }); }
  if (ctx.manual) console.info('[bridge]', log.join(' | '), Math.round(performance.now() - t0) + 'ms');
  return { cableY, postUpdate() { fx.update(); } };
}
