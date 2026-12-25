// MEMPOOL CENTRAL (S 800-940): smooth plaster vault with cross lunettes, platforms, chandeliers, skylights, mining racks. (owner: tunnel)
// Modelled in chunks of two 17.5 m bays (35 m): hallBase() is shared, hallTrim(i) is unique per chunk.
import { GeoBuilder } from '../gfx/geo.js';
import { makeRng } from '../util.js';
import { HALL, IN } from './tunnel_light.js';
import { vault, band, tunnelProfile, beam, quadX, signX, signZ } from './track_util.js';

const { W, SPRING, CROWN, BAY, PLAT, CH_X, CH_Y } = HALL, RC = 2.2; const SK = { skip: '-y-z' };
const HO = 5.7, ARCH_Y = 4.35, ARCH_H = 5.1, BACK = 22;                         // half width / springing / rise of the side arches, back wall
const archY = d => ARCH_Y + ARCH_H * Math.sqrt(Math.max(0, 1 - (d / HO) ** 2));
const vx = y => y <= SPRING ? W : W * Math.sqrt(Math.max(0, 1 - ((y - SPRING) / (CROWN - SPRING)) ** 2));
const vAt = t => { const c = Math.cos(t), s = Math.sin(t), B = CROWN - SPRING; const nx = -c / W, ny = -s / B, l = Math.hypot(nx, ny); return [W * c, SPRING + B * s, nx / l, ny / l]; };

export function hallBase(SURF) {
  const g = new GeoBuilder(), L = BAY * 2; const TILE = IN.PLASTER, tone = '#a48e7a';
  for (let b = 0; b < 2; b++) {
    const zc = -(b + .5) * BAY;
    // columns of the main vault: z samples dense across the opening
    const zs = [-BAY / 2, -7.6, -6.6]; for (let i = 0; i <= 16; i++) zs.push(-HO * Math.cos(i / 16 * Math.PI)); zs.push(6.6, 7.6, BAY / 2);
    for (const s of [-1, 1]) {
      g.set(TILE, tone); const N = 20; let prev = null;
      for (const d of zs) { const inside = Math.abs(d) < HO - 1e-6, y0 = inside ? Math.max(archY(d), SPRING) : SPRING; const t0 = Math.asin(Math.min(1, (y0 - SPRING) / (CROWN - SPRING))); const row = [];
        for (let i = 0; i <= N; i++) { const t = t0 + (Math.PI / 2 - t0) * i / N, p = vAt(t); const arc = t * 14.4; const aoB = i === 0 && inside ? .8 : 1; row.push(g.v(p[0] * s, p[1], zc - d, p[2] * s, p[3], 0, d + 40, arc, aoB)); }
        if (prev) for (let i = 0; i < N; i++) { const a = prev[i], b2 = row[i], c = row[i + 1], e = prev[i + 1]; s > 0 ? g.tri(a, e, c).tri(a, c, b2) : g.tri(a, c, e).tri(a, b2, c); }
        prev = row; }
      // lunette barrel from the vault out to the back wall
      let pr = null; const n = 20; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, d = -HO * Math.cos(a), y = ARCH_Y + ARCH_H * Math.sin(a); const nz = Math.cos(a) / HO, ny = -Math.sin(a) / ARCH_H, l = Math.hypot(nz, ny); const xi = vx(y); const u = a * 5.4;
        const row = [g.v(s * xi, y, zc - d, 0, ny / l, -nz / l, 0, u, .95), g.v(s * (xi + 1.4), y, zc - d, 0, ny / l, -nz / l, 1.4, u, 1), g.v(s * BACK, y, zc - d, 0, ny / l, -nz / l, BACK - xi, u, .7)];
        if (pr) for (let k = 0; k < 2; k++) { s < 0 ? g.tri(pr[k], pr[k + 1], row[k + 1]).tri(pr[k], row[k + 1], row[k]) : g.tri(pr[k], row[k + 1], pr[k + 1]).tri(pr[k], row[k], row[k + 1]); } pr = row; }
      // arris moulding around the lunette
      g.set(TILE, '#b09a85'); { let q = null; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; const P = r => { const d = -(HO + r) * Math.cos(a), y = ARCH_Y + (ARCH_H + r) * Math.sin(a); return [s * (vx(y) - .14), y, zc - d]; }; const A = P(-.06), B = P(.30); if (q) { s < 0 ? g.quad(q[0], A, B, q[1]) : g.quad(A, q[0], q[1], B); const dz = (v, k) => [v[0] + s * .5, v[1], v[2]]; s < 0 ? g.quad(dz(q[0]), dz(A), A, q[0]) : g.quad(dz(A), dz(q[0]), q[0], A); } q = [A, B]; } }
      // pier: faces from platform to springing (centre at the bay border)
      for (const [d0, d1] of [[-BAY / 2, -HO], [HO, BAY / 2]]) {
        const za = zc - d0, zb = zc - d1; g.set(TILE, '#9c8672'); quadX(g, s * W, PLAT + 1.3, SPRING, za, zb, -s, { uvo: [0, 0], ao: [.85, .85, 1, 1] }); g.set(SURF.STUCCO, '#6c6054'); quadX(g, s * (W - .12), PLAT, PLAT + 1.3, za, zb, -s, { ao: [.6, .6, 1, 1] }); g.quad(s > 0 ? [W - .12, PLAT + 1.3, za] : [-W, PLAT + 1.3, za], s > 0 ? [W, PLAT + 1.3, za] : [-W + .12, PLAT + 1.3, za], s > 0 ? [W, PLAT + 1.3, zb] : [-W + .12, PLAT + 1.3, zb], s > 0 ? [W - .12, PLAT + 1.3, zb] : [-W, PLAT + 1.3, zb]);
        // reveal of the pier facing the runner (only the near side of each opening's far pier is visible)
        if (d0 > 0) { const z = zc - HO, x0 = s * (W - .12), x1 = s * 19; const q = (y0, y1, t, a, c) => { g.set(a, c); g.quad([Math.min(x0, x1), y0, z + t], [Math.max(x0, x1), y0, z + t], [Math.max(x0, x1), y1, z + t], [Math.min(x0, x1), y1, z + t], { ao: [.8, .8, 1, 1] }); }; q(PLAT + 1.3, ARCH_Y + .1, 0, TILE, '#a48e7a'); q(PLAT, PLAT + 1.3, .1, SURF.STUCCO, '#6c6054'); }
        // passage behind the pier: ceiling
        g.set(SURF.STUCCO, '#cbb994', { ao: .7 }); const c0 = s * 19, c1 = s * BACK; g.quad([Math.min(c0, c1), ARCH_Y, zb], [Math.max(c0, c1), ARCH_Y, zb], [Math.max(c0, c1), ARCH_Y, za], [Math.min(c0, c1), ARCH_Y, za]);
        quadX(g, s * 19, PLAT, ARCH_Y, zb, za, s, { ao: [.5, .5, .7, .7] });
      }
      // back wall: green dado, mosaic bands, cream tile above; follows the barrel
      const yT = [PLAT, 2.35, 2.55, 4.55, 4.75]; const mat = [[SURF.SUBWAY_TILE, '#2e5a49'], [SURF.SUBWAY_TILE, '#b8772c'], [SURF.SUBWAY_TILE, '#efe2c4'], [SURF.SUBWAY_TILE, '#8d3b22']];
      for (let i = 0; i < 4; i++) { g.set(mat[i][0], mat[i][1], { ao: i ? .95 : .8 }); quadX(g, s * BACK, yT[i], yT[i + 1], zc + BAY / 2, zc - BAY / 2, -s, { ao: i ? [1, 1, 1, 1] : [.6, .6, 1, 1] }); }
      g.set(SURF.SUBWAY_TILE, '#e9dbbb'); { const pts = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI; pts.push([-HO * Math.cos(a), Math.max(4.75, ARCH_Y + ARCH_H * Math.sin(a))]); } for (let i = 0; i < 16; i++) { const [d0, y0] = pts[i], [d1, y1] = pts[i + 1], x = s * BACK; const A = [x, 4.75, zc - d0], B = [x, 4.75, zc - d1], C = [x, y1, zc - d1], D = [x, y0, zc - d0]; s < 0 ? g.quad(A, B, C, D, { uv: [d0, 4.75, d1, (y0 + y1) / 2], ao: [1, 1, .7, .7] }) : g.quad(B, A, D, C, { uv: [-d1, 4.75, -d0, (y0 + y1) / 2], ao: [1, 1, .7, .7] }); } }
      // platform globes on brackets, wall clocks
      for (const dz of [-3.4, 3.4]) { const x = s * 21.2, z = zc - dz; g.set(SURF.PAINTED_METAL, '#5c4a2c'); beam(g, [s * BACK, 3.75, z], [x, 4.1, z], .06, .06); g.cyl([x, 4.05, z], [x, 4.16, z], .1, .12, 8); g.set(SURF.LIGHT, '#fff0d2', { emit: 20 }).sphere(x, 4.36, z, .22, 10, 8); }
    }
    // transverse arch on the piers (between bays) with stone edges
    { const zr = -(b) * BAY, w = .95, o = tunnelProfile(W, SPRING, CROWN, PLAT + 1.3, 40, .32), i0 = tunnelProfile(W, SPRING, CROWN, PLAT + 1.3, 40, 0); g.set(TILE, '#b19b87'); vault(g, o, zr + (b ? w : 0), zr - w); band(g, i0, o, zr + (b ? w : -.001), 1, .7, 1); if (!b) { vault(g, o, -L + w, -L); band(g, i0, o, -L + w, 1, .7, 1); } }
    // chandeliers
    for (const s of [-1, 1]) { const x = s * CH_X, z = zc, y = CH_Y; g.set(SURF.GOLD, '#b98a44', { rough: .12 });
      const ring = (R, yy, r) => { for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832, b2 = (i + 1) / 28 * 6.2832; beam(g, [x + Math.cos(a) * R, yy, z + Math.sin(a) * R], [x + Math.cos(b2) * R, yy, z + Math.sin(b2) * R], r, r * 1.5); } }; ring(RC, y, .07); ring(RC * .56, y - .36, .06); ring(RC, y + .24, .04);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; beam(g, [x + Math.cos(a) * RC, y + .2, z + Math.sin(a) * RC], [x, y + 1.95, z], .03, .03); beam(g, [x + Math.cos(a) * RC, y, z + Math.sin(a) * RC], [x + Math.cos(a) * RC * .56, y - .36, z + Math.sin(a) * RC * .56], .035, .035); }
      const top = SPRING + (CROWN - SPRING) * Math.sqrt(1 - (CH_X / W) ** 2); g.cyl([x, y + 1.95, z], [x, top, z], .03, .03, 5, { caps: false }); g.cyl([x, top - .25, z], [x, top, z], .12, .3, 8); g.sphere(x, y + 1.95, z, .13, 8, 6);
      for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832, X = x + Math.cos(a) * RC, Z = z + Math.sin(a) * RC; g.set(SURF.GOLD, '#b98a44').cyl([X, y + .02, Z], [X, y + .13, Z], .07, .09, 6, { caps: false }); g.set(SURF.LIGHT, '#ffce86', { emit: 8 }).sphere(X, y + .31, Z, .20, 9, 7); }
      for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * 6.2832; g.set(SURF.LIGHT, '#ffce86', { emit: 8 }).sphere(x + Math.cos(a) * RC * .56, y - .58, z + Math.sin(a) * RC * .56, .19, 9, 7); } }
  }
  // round skylight in the crown, middle of the chunk
  { const z = -L / 2, y = CROWN - .42; g.set(SURF.LIMESTONE, '#e2d3b4'); const R = 2.5; for (let i = 0; i < 36; i++) { const a = i / 36 * 6.2832, b2 = (i + 1) / 36 * 6.2832, P = (r, yy, t) => [Math.cos(t) * r, yy, z + Math.sin(t) * r]; g.quad(P(R, y - .12, a), P(R, y - .12, b2), P(2.02, y - .12, b2), P(2.02, y - .12, a)); g.quad(P(R, y + .5, a), P(R, y + .5, b2), P(R, y - .12, b2), P(R, y - .12, a)); g.quad(P(2.02, y - .12, a), P(2.02, y - .12, b2), P(2.02, y + .3, b2), P(2.02, y + .3, a)); }
    g.set(IN.SKYLIGHT, '#f4f0e4', { emit: 30 }); g.quad([-2.05, y, z - 2.05], [2.05, y, z - 2.05], [2.05, y, z + 2.05], [-2.05, y, z + 2.05], { uv: [-1, -1, 1, 1] }); }
  // platforms
  for (const s of [-1, 1]) { const S = (a, b) => s > 0 ? [a, b] : [-b, -a]; const strip = (a, b, y, id, c, o) => { const [p, q] = S(a, b); g.set(id, c, o); g.quad([p, y, 0], [q, y, 0], [q, y, -L], [p, y, -L]); };
    strip(11.25, 11.5, PLAT, SURF.LIMESTONE, '#d8cbb0'); strip(11.5, 12.05, PLAT + .012, SURF.PLAIN, '#d9ab2a', { rough: .1 }); strip(12.05, 16.88, PLAT, SURF.SIDEWALK, '#d6c2b8', { rough: -.3 }); strip(16.88, BACK, PLAT, SURF.SIDEWALK, '#c8b6ab', { rough: -.25, ao: .8 });
    g.set(SURF.PLAIN, '#c19423'); for (let z = .1; z < L; z += .5) { const [p, q] = S(11.56, 12.0); g.quad([p, PLAT + .02, -z], [q, PLAT + .02, -z], [q, PLAT + .02, -z - .22], [p, PLAT + .02, -z - .22]); }
    quadX(g, s * 11.25, PLAT - .16, PLAT, 0, -L, -s); g.set(SURF.LIMESTONE, '#d8cbb0'); quadX(g, s * 11.18, PLAT - .16, PLAT, 0, -L, -s); g.quad([S(11.18, 11.25)[0], PLAT, 0], [S(11.18, 11.25)[1], PLAT, 0], [S(11.18, 11.25)[1], PLAT, -L], [S(11.18, 11.25)[0], PLAT, -L]); }
  return g;
}

// K = kit.parts (street furniture)
export function hallTrim(SURF, k, K) {
  const g = new GeoBuilder(), rng = makeRng(800 + k);
  for (let b = 0; b < 2; b++) for (const s of [-1, 1]) {
    const zc = -(b + .5) * BAY, x = s * (BACK - .03), racks = s > 0 && (k * 2 + b) % 3 === 1;
    if (racks) {                                                                 // glass-fronted machine hall
      g.set(IN.RACK, '#fff', { ao: .9 }); g.seed(k * 2 + b); quadX(g, s * (BACK - .12), PLAT + .35, 4.8, zc + 5.4, zc - 5.4, -s, { uvo: [0, 0] }); g.set(SURF.PAINTED_METAL, '#20262a'); g.box(s * (BACK - .5), PLAT, zc - 5.5, s * BACK, PLAT + .35, zc + 5.5, { skip: '-y-z' }); g.box(s * (BACK - .5), 4.72, zc - 5.5, s * BACK, 5.0, zc + 5.5, { skip: '-z' });
      for (let i = 0; i <= 6; i++) g.box(s * (BACK - .5), PLAT + .3, zc - 5.45 + i * 1.8, s * (BACK - .38), 4.8, zc - 5.37 + i * 1.8, { skip: '-z' }); g.box(s * (BACK - .5), 3.1, zc - 5.45, s * (BACK - .4), 3.16, zc + 5.45, { skip: '-z' });
      g.set(SURF.LIGHT, '#ffb25a', { emit: 9 }).box(s * (BACK - .34), 4.66, zc - 5.3, s * (BACK - .28), 4.72, zc + 5.3, {});
      g.surf(SURF.SIGN).tint('#fff').ao(1).emit(1.1); signX(g, 'tn-central', s * (BACK - .52), 5.62, zc, 6.4, .8, -s);
    } else {
      const ps = rng.shuffle([0, 1, 2, 3, 4]); for (let i = 0; i < 4; i++) { const z = zc + 4.4 - i * 2.55 - (i > 1 ? 1.15 : 0); g.set(SURF.STEEL_BRUSHED, '#b9b2a4').box(s * (BACK - .1), 1.85, z - .82, s * BACK, 4.2, z + .82, { skip: '-z' }); g.surf(SURF.SIGN).tint('#fff').ao(1).emit(i % 2 ? 1.2 : 1.55); signX(g, 'tn-p' + ps[i], s * (BACK - .105), 3.03, z, 1.5, 2.17, -s); }
      g.surf(SURF.SIGN).tint('#fff').ao(1).emit(.9); signX(g, 'tn-central', x, 5.45, zc, 6.4, .8, -s);
    }
    // name tablet on the pier + bench + bin
    const zp = zc - BAY / 2 + .1; g.surf(SURF.SIGN).tint('#fff').ao(1).emit(.5); if (b === 0) signX(g, 'tn-central', s * (W - .02), 3.95, zp, 4.4, .55, -s);
    for (const d of [-2.15, 2.15]) { const zq = zp + d, X = s * (W - .2); g.set(SURF.PAINTED_METAL, '#2a2622').box(X - .06, 1.98, zq - .72, X + .06, 3.68, zq + .72, { skip: '-z' }); g.surf(SURF.SIGN).tint('#fff').ao(1).emit(1.4); signX(g, 'tn-p' + rng.int(0, 4), X - s * .065, 2.83, zq, 1.08, 1.56, -s); }
    g.set(SURF.WOOD_PLANK, '#9a6b42'); const bx = s * (W - .5); g.box(bx - .24, PLAT + .42, zp - 1.4, bx + .24, PLAT + .48, zp + 1.4, { skip: '-z' }); g.box(s * (W - .2) - .03, PLAT + .5, zp - 1.4, s * (W - .2) + .03, PLAT + .95, zp + 1.4, { skip: '-z' }); g.set(SURF.PAINTED_METAL, '#26312c'); for (const d of [-1.2, 0, 1.2]) g.box(bx - .2, PLAT, zp + d - .04, bx + .22, PLAT + .42, zp + d + .04, SK);
    g.set(SURF.PAINTED_METAL, '#2f3d37').cyl([s * 15.9, PLAT, zp + 2.6], [s * 15.9, PLAT + .85, zp + 2.6], .24, .28, 10);
    // under every second arch a coffee stand, under the others a pair of benches; luggage that waits beside them
    if (!racks && (k * 2 + b + (s > 0 ? 1 : 0)) % 2 === 0) K.kiosk(g, s * 20.1, PLAT, zc + (b ? 1.6 : -1.4), s * -Math.PI / 2, { w: 3.6, d: 1.9, h: 2.55, body: (k + b) % 2 ? '#1f4636' : '#5a1d1a' }); else if (!racks) for (const d of [-1.3, 1.3]) K.bench(g, s * 20.6, PLAT, zc + d, s * -Math.PI / 2);
    for (let i = 0, n = rng.int(2, 4); i < n; i++) { const w = rng.range(.18, .26), h = rng.range(.42, .68), lx = s * rng.range(15.6, 16.3), lz = zp - 1.9 - i * rng.range(.42, .6); g.set(SURF.PAINTED_METAL, rng.pick(['#1d2024', '#3a2a20', '#26323f', '#4a1a18', '#55504a']), { rough: .1 }).bevelBox(lx - w / 2, PLAT + .05, lz - .2, lx + w / 2, PLAT + .05 + h, lz + .2, .025); g.set(SURF.STEEL_BRUSHED, '#8c8f92').box(lx - .02, PLAT + h, lz - .1, lx + .02, PLAT + h + .32, lz - .08, SK).box(lx - .02, PLAT + h, lz + .08, lx + .02, PLAT + h + .32, lz + .1, SK).box(lx - .025, PLAT + h + .32, lz - .1, lx + .025, PLAT + h + .35, lz + .1, SK); }
    // hanging direction boards over the platform edge
    if (b === 1) { const X = s * 14.3, Y = 5.0, z = zc; g.set(SURF.PAINTED_METAL, '#1d1c1a').box(X - 2.2, Y - .46, z - .1, X + 2.2, Y + .46, z + .1, {}); g.surf(SURF.SIGN).tint('#fff').ao(1).emit(3.2); signZ(g, 'tn-board', X, Y, z + .105, 4.27, .8); g.set(SURF.PAINTED_METAL, '#6a5a3c'); for (const d of [-1.5, 1.5]) { const xx = X + d; const top = SPRING + (CROWN - SPRING) * Math.sqrt(Math.max(0, 1 - (xx / W) ** 2)); beam(g, [xx, Y + .3, z], [xx, top, z], .05, .05); } }
  }
  return g;
}

// end wall S = 940: hall section minus the steel tube, with a voussoir ring and lettering (faces the runner)
export function hallEnd(SURF, tube) {
  const g = new GeoBuilder(); const n = 40, inner = tunnelProfile(tube.W, tube.SPRING, tube.CROWN, -.35, n), mid = tunnelProfile(tube.W, tube.SPRING, tube.CROWN, -.35, n, -1.15).map(p => [Math.sign(p[0]) * Math.min(Math.abs(p[0]), 16.8), p[1]]), outer = tunnelProfile(24, SPRING, CROWN + 1.2, -.35, n);
  g.set(IN.PLASTER, '#a48e7a'); band(g, mid, outer, 0, 1, .8, .7); g.set(IN.PLASTER, '#b6a08b'); band(g, inner, mid, .3, 1); vault(g, mid.map((p, i) => [p[0], p[1], -inner[i][2], -inner[i][3]]), .3, 0); vault(g, inner, .3, -.6);
  g.set(SURF.PLAIN, '#4a4032', { ao: .5 }); for (let i = 4; i < inner.length - 4; i += 2) { const a = inner[i], b = mid[i]; beam(g, [a[0], a[1], .3], [b[0], b[1], .3], .04, .03, { up: [0, 0, 1] }); }
  return g;
}
