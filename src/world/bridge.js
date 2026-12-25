// LIGHTNING BRIDGE (S 1060-1500, |x| <= 17): two neo-gothic granite towers, four main cables, suspenders, stays, blue lattice
// trusses, promenades, portal frames, anchor houses. The river and its shores belong to skyline.js. (owner: tunnel)
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { makeRng } from '../util.js';
import { registerSign } from './signs.js';
import { beam, rivet, band, soffit, pointedArch, quadX, signZ } from './track_util.js';
import { casterOnly } from './tunnel_light.js';

registerSign('br-name', 1152, 112, (c, w, h) => { const t = 'LIGHTNING BRIDGE  ·  21'; let z = 84; c.letterSpacing = '12px'; do c.font = `700 ${z -= 2}px Playfair`; while (c.measureText(t).width > w - 40); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#efe4cd'; c.fillText(t, w / 2 + 8, h / 2 + 6); c.fillStyle = '#262018'; c.fillText(t, w / 2 + 6, h / 2 + 3); c.letterSpacing = '0px'; });

const SK = { skip: '-y-z' }, S0 = 1060, S1 = 1500, TW = [1180, 1400], TD = 8;           // tower front faces and depth
const CX = [13.7, 15.8], TOPY = 45.2, BLUE = '#5b7f9f', BLUE2 = '#4a6d8c', STONE = '#d9e1ec', TRIM = '#e8edf4';
// main cable height at ring position s
const T0 = TW[0] + TD / 2, T1 = TW[1] + TD / 2;
export const cableY = s => { if (s < T0) { const t = (T0 - s) / (T0 - 1064); return TOPY + (5.2 - TOPY) * t - 5 * t * (1 - t); } if (s > T1) { const t = (s - T1) / (1487 - T1); return TOPY + (6.4 - TOPY) * t - 4 * t * (1 - t); } const m = (T0 + T1) / 2, u = (s - m) / ((T1 - T0) / 2); return 7.4 + (TOPY - 7.4) * u * u; };

export default function build(ctx) {
  const { SURF, mats, world } = ctx, t0 = performance.now(), log = [];
  // thin members keep at least ~1 px of width: no shimmering suspenders at a distance
  const wire = mats.make({ name: 'surface-wire', vertexPars: 'uniform vec2 uRes;', vertexDeform: 'vec3 wq = (M*vec4(p,1.)).xyz; float wd = distance(wq, cameraPosition); p += n*max(0., wd*.72/uRes.y-.034);',
    surf: 'surfLib(s, int(vMat.x+.5), vUv, .3); s.albedo *= vCol.rgb; s.rough = clamp(s.rough+(vMat.z-128.)/128.,.04,1.);' });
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
      for (let z = 10; z < L; z += 20) { const xl = s * 14.35; g.set(SURF.PAINTED_METAL, '#28333a'); g.cyl([xl, -.35, -z], [xl, 4.6, -z], .09, .05, 7); g.cyl([xl, 4.6, -z], [xl, 4.72, -z], .16, .16, 7); g.set(SURF.LIGHT, '#ffe2b0', { emit: 13 }).sphere(xl, 4.95, -z, .2, 8, 6); }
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
  // ------------------------------------------------------------------------------------------------ tower. z = 0 front face
  function tower() {
    const g = new GeoBuilder(), D = -TD, rng = makeRng(44); const gb = (x0, y0, z0, x1, y1, z1, c = STONE, o = SK) => g.set(SURF.GRANITE_BLOCK, c).box(x0, y0, z0, x1, y1, z1, o); const lt = (x0, y0, z0, x1, y1, z1, c = TRIM, o = { skip: '-z' }) => g.set(SURF.LIMESTONE, c).box(x0, y0, z0, x1, y1, z1, o);
    const AC = (off = 0) => pointedArch(0, 5.72, -.9, 12, 10.6, 14, off), AS = (s, off = 0) => pointedArch(s * 9.42, 1.92, -.9, 6.2, 4, 9, off), AW = (x, off = 0) => pointedArch(x, 1.35, 28.2, 32.2, 2.4, 8, off);
    // facade slabs with openings (front and, for the way out, back is never seen)
    const out = [[-17, -2], [17, -2], [17, 25], [16, 25], [16, 41.5], [-16, 41.5], [-16, 25], [-17, 25]];
    const holes = [AC(), AS(1), AS(-1), AW(-2.6), AW(2.6)].map(h => h.map(p => [p[0], Math.max(p[1], -1.95)]));
    g.set(SURF.LIMESTONE, '#cdd6e2', { rough: .05 }); g.shape(out, holes, 0, 1);
    for (const h of holes) { g.set(SURF.GRANITE_BLOCK, '#dde0e3', { ao: .85 }); soffit(g, h, 0, D, { segs: 1 }); }
    for (const s of [-1, 1]) { quadX(g.set(SURF.GRANITE_BLOCK, STONE), s * 17, -2, 25, 0, D, s); quadX(g, s * 16, 25, 41.5, 0, D, s); }
    // foot in the river
    gb(-18.6, -26, D - 1.4, 18.6, -2, 1.4, '#cfd2d5', { skip: '-z-y' }); lt(-18.8, -2.3, D - 1.6, 18.8, -1.9, 1.6); g.set(SURF.GRANITE_BLOCK, '#6d675d', { ao: .7 }).box(-19, -26, D - 1.8, 19, -21.5, 1.8, { skip: '-z-y' });
    // archivolts: three receding orders + hood mould
    for (const [o0, o1, z, c] of [[0, .42, .34, '#e2e5e8'], [.42, .8, .2, '#d4d7da'], [.8, 1.12, .5, TRIM]]) for (const f of [AC, r => AS(1, r * .55), r => AS(-1, r * .55), r => AW(-2.6, r * .5), r => AW(2.6, r * .5)]) { const A = f(o0), B = f(o1); g.set(SURF.LIMESTONE, c); band(g, A, B, z, 1); soffit(g, B, z, 0, { flip: -1 }); soffit(g, A, z, 0); }
    // buttresses with sloped set-offs
    const butt = (x0, x1, steps) => { let y = -2; for (const [y1, d] of steps) { g.set(SURF.GRANITE_BLOCK, STONE); g.box(x0, y, 0, x1, y1, d, SK); g.set(SURF.LIMESTONE, TRIM); g.quad([x0 - .08, y1, d + .1], [x1 + .08, y1, d + .1], [x1 + .08, y1 + d * 1.1, .02], [x0 - .08, y1 + d * 1.1, .02]); g.box(x0 - .08, y1 - .3, 0, x1 + .08, y1, d + .1, SK); y = y1 + .0; } };
    for (const s of [-1, 1]) { const S = (a, b) => s > 0 ? [a, b] : [-b, -a]; butt(...S(5.86, 7.38), [[11.6, 1.5], [21.5, 1.0], [26.6, .55]]); butt(...S(12.2, 14.4), [[10.8, 1.9], [23.6, 1.3], [38.6, .7]]);
      // blind lancets between the buttresses
      for (const [x, w, y, sp, h] of [[8.9, .75, 13.6, 19.2, 1.5], [10.7, .75, 13.6, 19.2, 1.5], [8.2, .5, 28.4, 32, 1], [9.8, .5, 28.4, 32, 1], [11.4, .5, 28.4, 32, 1]]) { const A = pointedArch(s * x, w, y, sp, h, 6), B = pointedArch(s * x, w, y, sp, h, 6, .22); g.set(SURF.PLAIN, '#2a2621', { ao: .55 }); g.shape(A, [], .02, 1); g.set(SURF.LIMESTONE, TRIM); band(g, A, B, .22, 1); soffit(g, A, .22, 0); soffit(g, B, .22, 0, { flip: -1 }); g.box(s * x - w - .3, y - .3, 0, s * x + w + .3, y, .34, SK); } }
    // string courses, machicolated crown
    for (const [y, w, d] of [[11.2, 17, .28], [25, 17, .5], [36.8, 16, .35]]) { for (const [a, b] of y < 24 ? [[-w - d, -7.4], [7.4, w + d]] : [[-w - d, w + d]]) { lt(a, y, -TD - d, b, y + .35, d); lt(a - .0, y + .35, -TD - d * 1.5, b, y + .6, d * 1.5); } }
    for (let x = -15.6; x <= 15.7; x += 1.2) { lt(x - .22, 38.9, 0, x + .22, 40.1, .55, '#dde0e3', SK); lt(x - .22, 40.1, 0, x + .22, 40.7, 1.0, '#dde0e3', SK); } lt(-17.1, 40.7, D - 1.1, 17.1, 41.4, 1.15); gb(-16.9, 41.4, D - .9, 16.9, 43.4, .95); lt(-17.3, 43.4, D - 1.3, 17.3, 44.0, 1.35); for (let x = -16.4; x <= 16.5; x += 2.05) { gb(x - .62, 44, .1, x + .62, 45.1, .9); lt(x - .72, 45.1, 0, x + .72, 45.35, 1.0); }
    for (const s of [-1, 1]) for (const c of CX) { g.set(SURF.PAINTED_METAL, '#35495a').box(s * c - .6, 44, D * .5 - 2, s * c + .6, 45, D * .5 + 2, SK); g.set(SURF.COPPER_PATINA, '#fff').cyl([s * c, 45.35, D * .5 - 2.2], [s * c, 45.35, D * .5 + 2.2], .75, .75, 12); }
    // corner pinnacles
    for (const s of [-1, 1]) for (const x of [16.1]) { gb(s * x - .8, 44, -1.0, s * x + .8, 47.2, .6); lt(s * x - .95, 47.2, -1.15, s * x + .95, 47.5, .75); g.set(SURF.COPPER_PATINA, '#fff').cyl([s * x, 47.5, -.2], [s * x, 51, -.2], 1.0, .03, 8); }
    // ironwork above the lanes: tracery band with a lightning bolt in a ring, gilded
    // roundel over the central arch: a bronze lightning bolt in a stone ring
    { const cy = 27.45, circ = r => Array.from({ length: 33 }, (_, i) => [Math.cos(i / 32 * 6.28319) * r, cy + Math.sin(i / 32 * 6.28319) * r]); g.set(SURF.LIMESTONE, TRIM); band(g, circ(1.02), circ(1.4), .3, 1); soffit(g, circ(1.4), .3, 0, { flip: -1 }); g.set(SURF.PLAIN, '#3a3a3c', { ao: .7 }); band(g, circ(.02), circ(1.03), .06, 1);
      g.set(SURF.GOLD, '#e8c07a', { rough: .1 }); for (const q of [[[-.5, .02], [.12, -.02], [.3, .82], [-.16, .82]], [[-.3, -.86], [.52, .1], [-.02, .14], [-.12, -.1]]]) g.poly(q.map(p => [p[0], p[1] + cy]), .2, 1); }
    { const cx = 0, cy = 30.9, R = .82, n = 26; const C = r => { const a = []; for (let i = 0; i <= n; i++) { const t = i / n * 6.28319; a.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return a; }; g.set(SURF.LIMESTONE, TRIM); band(g, C(R), C(R + .22), .3, 1); g.set(SURF.PAINTED_METAL, '#1d2a38'); g.shape(C(R).slice(0, -1), [], .1, 1); g.set(SURF.GOLD, '#ffd27a', { rough: -.05 }); const k = R * .78; const bolt = [[.18, 1], [-.5, -.1], [-.06, -.1], [-.22, -1], [.52, .16], [.08, .16]].map(([a, b]) => [cx + a * k, cy + b * k]); g.shape(bolt, [], .2, 1); }
    // iron tie grille across the central arch springing with lightning bolts (clear of the trains: y > 12.4)
    { g.set(SURF.PAINTED_METAL, '#2c3f50', { rough: -.1 }); const z = -1.0; for (const y of [12.6, 13.9]) beam(g, [-5.75, y, z], [5.75, y, z], .16, .14); for (let i = 0; i < 9; i++) { const x = -5.75 + 1.278 * (i + .5); g.set(SURF.GOLD, '#f2c36a', { rough: .02 }); const k = .58, b = [[.18, 1], [-.5, -.1], [-.06, -.1], [-.22, -1], [.52, .16], [.08, .16]].map(([a, c]) => [x + a * k, 13.25 + c * k]); g.shape(b, [], z + .08, 1); g.set(SURF.PAINTED_METAL, '#2c3f50'); beam(g, [x + .64, 12.6, z], [x + .64, 13.9, z], .07, .07); } }
    // little arrow-slit windows, lamps
    for (const s of [-1, 1]) { for (const y of [4, 8.6, 16, 20.4]) { g.set(SURF.PLAIN, '#151310').box(s * 15.7 - .22, y, 0, s * 15.7 + .22, y + 1.5, .015, SK); lt(s * 15.7 - .4, y + 1.5, 0, s * 15.7 + .4, y + 1.75, .16, TRIM, SK); }
      const x = s * 6.62, y = 5.6; g.set(SURF.PAINTED_METAL, '#28302c'); beam(g, [x, y + 1.1, 1.5], [x, y + 1.1, 2.1], .08, .08); g.push().translate(x, y, 2.05); g.set(SURF.LIGHT, '#ffd9a0', { emit: 15 }); g.lathe([[.16, .1], [.24, .75]], 7); g.set(SURF.PAINTED_METAL, '#28302c'); g.lathe([[.02, -.1], [.17, .08]], 7); g.lathe([[.3, .74], [.14, 1.0], [.02, 1.15]], 7); g.pop(); }
    return g;
  }

  // ------------------------------------------------------------------------------------------------ cables
  function cables() {
    const g = new GeoBuilder(); for (const s of [-1, 1]) for (const c of CX) { const x = s * c; const seg = (a, b, n) => { const P = []; for (let i = 0; i <= n; i++) { const S = a + (b - a) * i / n; P.push([x, cableY(S), -(S - S0)]); } g.set(SURF.PAINTED_METAL, '#8f979c', { rough: -.18 }); g.tube(P, .27, 9);
        g.set(SURF.PAINTED_METAL, '#5d676e', { rough: -.1 }); for (let S = Math.ceil(a / 6) * 6 + 3; S < b; S += 6) { const y = cableY(S), y2 = cableY(S + .5); if (Math.min(Math.abs(S - T0), Math.abs(S - T1)) < 4) continue; g.cyl([x, y, -(S - S0) + .25], [x, y2, -(S - S0) - .25], .35, .35, 8); }
        g.set(SURF.PAINTED_METAL, '#a2a8ab'); for (const o of [-.32, .32]) for (let i = 0; i < n; i++) beam(g, [P[i][0] + o, P[i][1] + 1.0, P[i][2]], [P[i + 1][0] + o, P[i + 1][1] + 1.0, P[i + 1][2]], .035, .035); };
      seg(1062, T0, 22); seg(T0, T1, 48); seg(T1, 1490, 18); }
    return g;
  }
  function wires(S = S0) {
    const g = new GeoBuilder(); g.set(SURF.PAINTED_METAL, '#d4d8d9', { rough: -.12 });
    for (const s of [-1, 1]) CX.forEach((c, j) => { const x = s * c, yb = j ? -.3 : 3.42; for (let q = Math.ceil(S / 6) * 6 + 3; q < 1488; q += 6) { if (Math.min(Math.abs(q - T0), Math.abs(q - T1)) < 5) continue; const y = cableY(q); if (y - yb < .8) continue; for (const o of [-.16, .16]) g.cyl([x, yb, -(q - S) + o], [x, y - .1, -(q - S) + o], .034, .034, 4, { caps: false }); }
      // fan of diagonal stays
      for (const T of [T0, T1]) for (const d of [-1, 1]) for (let k = 1; k <= 9; k++) { const q = T + d * (5 + k * 9.2); if (q < 1066 || q > 1486) continue; g.cyl([x + s * .12, yb, -(q - S)], [x + s * .12, 42.2, -(T + d * 3.8 - S)], .034, .034, 4, { caps: false }); } });
    return g;
  }
  // ------------------------------------------------------------------------------------------------ anchor houses (S ~ 1466-1496)
  function anchor() {
    const g = new GeoBuilder(); for (const s of [-1, 1]) for (const [z, w, d, h] of [[-6, 5.4, 9, 8.6], [-22, 4.6, 8, 7.2]]) { const x0 = 13.9, x1 = 13.9 + w; const a = s > 0 ? x0 : -x1, b = s > 0 ? x1 : -x0, c = s * (x0 + x1) / 2; g.set(SURF.GRANITE_BLOCK, STONE).box(a, -8, z - d, b, h, z, { skip: '-z-y' }); g.set(SURF.LIMESTONE, TRIM); g.box(a - .2, h - .9, z - d - .2, b + .2, h - .6, z + .2, SK); g.box(a - .3, h, z - d - .3, b + .3, h + .45, z + .3, { skip: '-z' }); g.box(a - .55, h + .45, z - d - .55, b + .55, h + .85, z + .55, { skip: '-z' }); g.box(a - .15, -.4, z - d, b + .15, .7, z + .15, SK);
      const yt = h + .85, ap = [c, yt + 3.4, z - d / 2], A = [a - .5, yt, z + .5], B = [b + .5, yt, z + .5], C2 = [b + .5, yt, z - d - .5], D2 = [a - .5, yt, z - d - .5]; g.set(SURF.COPPER_PATINA, '#ffffff'); const T = (p, q) => { const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [ap[0] - p[0], ap[1] - p[1], ap[2] - p[2]], N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], w2 = Math.hypot(...e1), h2 = Math.hypot(...e2); g.tri(g.v(...p, ...N, 0, 0), g.v(...q, ...N, w2, 0), g.v(...ap, ...N, w2 / 2, h2)); }; T(A, B); T(B, C2); T(D2, A); for (const p of [A, B]) beam(g, p, ap, .16, .12); g.sphere(ap[0], ap[1] + .2, ap[2], .25, 8, 6);
      const A1 = pointedArch(c, .8, 1.4, 3.6, 1.2, 6), B1 = pointedArch(c, .8, 1.4, 3.6, 1.2, 6, .3); g.set(SURF.LIGHT, '#ffbf73', { emit: 1.2 }); g.shape(A1, [], z + .02, 1); g.set(SURF.LIMESTONE, TRIM); band(g, A1, B1, z + .2, 1); soffit(g, A1, z + .2, z); g.set(SURF.PAINTED_METAL, '#2a3a36').box(c - .04, 1.4, z + .02, c + .04, 4.6, z + .08, SK); }
    return g;
  }

  // ---- register ------------------------------------------------------------------------------------------------------------
  const tg = truss(60), tl = truss(60, true), t20 = truss(20), geo = tg.geometry(), gl = tl.geometry(); log.push('truss ' + tg.tris + '/' + tl.tris);
  for (let s = S0, i = 0; s < S1 - 1; s += 60, i++) { const L = Math.min(60, S1 - s), o = new THREE.Group(), f = new THREE.Group(); const a = finishMesh(new THREE.Mesh(L < 60 ? t20.geometry() : geo, mats.surface)); o.add(a); if (L === 60) f.add(finishMesh(new THREE.Mesh(gl, mats.surface)));
    const us = []; for (const sd of [-1, 1]) { const u = ctx.kit?.people?.(o, { x0: sd > 0 ? 14.6 : -16, x1: sd > 0 ? 16 : -14.6, y: -.35, z0: -1, z1: -L + 1, count: Math.round(7 * ctx.quality.density * L / 60), walk: .9, seed: 31 + i * 2 + sd }); if (typeof u === 'function') us.push(u); }
    world.add({ s0: s, s1: s + L, object: o, lod: L === 60 ? f : null, lodDist: 170, name: 'truss', update: us.length ? (dt, t) => { for (const u of us) u(dt, t); } : null }); }
  { const g = tower(), geoT = g.geometry(); log.push('tower ' + g.tris); TW.forEach(s => { const o = new THREE.Group(); o.add(mesh(geoT)); world.add({ s0: s, s1: s + TD, object: o, name: 'tower', far: 1000, behind: 40 }); }); }
  { const g = cables(), w = wires(); log.push('cables ' + g.tris + ' wires ' + w.tris); const o = new THREE.Group(); o.add(mesh(g)); o.add(mesh(w, wire)); world.add({ s0: S0, s1: S1, object: o, name: 'cables', far: 900 }); }
  { const g = new GeoBuilder(); frame(g, -14, 11.6, 12.6, true, true); for (const z of [-34, -56, -78]) frame(g, z, 11.6, 12.6, z === -56, false); const o = new THREE.Group(); o.add(mesh(g)); log.push('frames ' + g.tris); world.add({ s0: S0, s1: S0 + 82, object: o, name: 'frames' }); }
  { const g = new GeoBuilder(); frame(g, -10, 11.6, 12.6, true, false); frame(g, -34, 11.6, 12.6, false, false); frame(g, -76, 11.6, 12.6, true, false); const a = anchor(); g.push().translate(0, 0, -50).append(a).pop(); const o = new THREE.Group(); o.add(mesh(g)); world.add({ s0: 1420, s1: 1500, object: o, name: 'anchor' }); }
  if (ctx.manual) console.info('[bridge]', log.join(' | '), Math.round(performance.now() - t0) + 'ms');
  return { cableY };
}
