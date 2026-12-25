// Tunnel portal at S = 680 (monumental granite arch, turrets, balustrade, terrace with old houses on the hill), the vault-door
// ring and the exit buttresses at S = 1060. Local z = 0 is the portal face; the building extends towards -z. (owner: tunnel)
import { GeoBuilder } from '../gfx/geo.js';
import { makeRng } from '../util.js';
import { TUBE } from './tunnel_light.js';
import { vault, band, tunnelProfile, beam, quadX, signZ, soffit } from './track_util.js';

const SK = { skip: '-y-z' };
const TOP = 19.2, STONE = '#bdb9b4', TRIM = '#d8d3cc';

// rectangular block wall with a stone cap
const block = (g, SURF, x0, y0, z0, x1, y1, z1, tint = STONE, o = {}) => g.set(SURF.LIMESTONE, tint, { ao: 1, rough: .06 }).box(x0, y0, z0, x1, y1, z1, { skip: '-z-y', ...o });
const cornice = (g, SURF, x0, x1, y, z, d = .5, zb = -1) => { g.set(SURF.LIMESTONE, TRIM); g.box(x0 - d * .4, y, zb, x1 + d * .4, y + .28, z + d * .4, { skip: '-z' }); g.box(x0 - d * .75, y + .28, zb, x1 + d * .75, y + .5, z + d * .75, { skip: '-z' }); g.box(x0 - d, y + .5, zb, x1 + d, y + .82, z + d, { skip: '-z' }); };

export function portal(SURF) {
  const g = new GeoBuilder(), { W, SPRING, CROWN } = TUBE, n = 40;
  // --- main wall with the arch cut out: fan from the arch to the rectangle |x| <= 15.4, y -7 .. TOP
  const A = tunnelProfile(W, SPRING, CROWN, -.35, n), out = r => tunnelProfile(W, SPRING, CROWN, -.35, n, -r), R1 = out(1.9), R2 = out(2.6);
  { const X = 15.45; const wallTo = R1.map(p => { const x = p[0], y = p[1]; if (y <= SPRING + .01) return [Math.sign(x) * X, y]; const dx = x, dy = y - 1.0; const t = Math.min(X / Math.max(Math.abs(dx), 1e-3), (TOP - 1.0) / Math.max(dy, 1e-3)); return [dx * t, 1.0 + dy * t]; });
    // rectangle corners are filled with two triangles
    g.set(SURF.LIMESTONE, '#c2beb8', { rough: .05 }); band(g, R1, wallTo, 0, 1, .92, 1); for (const s of [-1, 1]) { const P = wallTo.filter(p => p[0] * s > 0); let a = null, b = null; for (const p of P) { if (Math.abs(Math.abs(p[0]) - X) < 1e-3 && (!a || p[1] > a[1])) a = p; if (Math.abs(p[1] - TOP) < 1e-3 && (!b || Math.abs(p[0]) > Math.abs(b[0]))) b = p; } if (a && b) { const c = [s * X, TOP]; const i = [a, c, b].map(p => g.v(p[0], p[1], 0, 0, 0, 1, p[0], p[1])); s > 0 ? g.tri(i[0], i[1], i[2]) : g.tri(i[0], i[2], i[1]); } }
    g.set(SURF.GRANITE_BLOCK, '#4a4744', { ao: .25 }).box(-X, -7, -1.2, X, -.36, 0, { skip: '-z-y' }); }
  // voussoirs: alternating long and short wedge stones, slightly proud of the wall, with open joints
  { const N = 41, prof = r => t => { const a = W + r, b = CROWN - SPRING + r; return [a * Math.cos(t), SPRING + b * Math.sin(t)]; }; const rng = makeRng(77);
    for (let i = 0; i < N; i++) { if (i === (N - 1) / 2) continue; const t0 = (i + .035) / N * Math.PI, t1 = (i + .965) / N * Math.PI, len = i % 2 ? 1.95 : 2.6, z = .22 + (i % 2 ? 0 : .06), P = prof(0), Q = prof(len); const a = P(t0), b = Q(t0), c = Q(t1), d = P(t1); const tone = rng.range(.86, 1.06); g.set(SURF.LIMESTONE, '#d6d1ca', { rough: .05 }); g._rgb = g._rgb.map(v => Math.min(255, v * tone | 0)); const u = rng() * 6;
      const f = (p, zz) => [p[0], p[1], zz]; g.quad(f(b, z), f(c, z), f(d, z), f(a, z), { uvo: [u, u], ao: [1, 1, .9, .9] });
      g.ao(.6); g.quad(f(b, 0), f(c, 0), f(c, z), f(b, z)); g.quad(f(c, 0), f(d, 0), f(d, z), f(c, z)); g.quad(f(a, 0), f(b, 0), f(b, z), f(a, z)); }
    g.set(SURF.PLAIN, '#3b342b', { ao: .4 }); band(g, A, R1, .012, 1);
    for (const s of [-1, 1]) for (let y = -.35; y < SPRING - .1; y += .9) { const w = (Math.round(y / .9) % 2 ? 1.6 : 2.0), h = Math.min(.86, SPRING - y); g.set(SURF.LIMESTONE, '#e2dfda'); const a = s * W, b = s * (W + w); g.box(Math.min(a, b), y, 0, Math.max(a, b), y + h, .24, { skip: '-z' }); } }
  // arch soffit: deep reveal, green steel lining ring
  g.set(SURF.LIMESTONE, '#dad7d2'); vault(g, A, .24, -2.4); g.set(SURF.RIVETED_STEEL, '#3d574c'); vault(g, tunnelProfile(W, SPRING, CROWN, -.35, n, .22), .02, -.6); band(g, A, tunnelProfile(W, SPRING, CROWN, -.35, n, .22), .02, 1);
  // keystone with the B
  { const y0 = CROWN - .75, y1 = 16.75; g.set(SURF.LIMESTONE, TRIM); const f = [[-.62, y0], [.62, y0], [1.05, y1], [-1.05, y1]]; g.poly(f, .62, 1); g.quad([.62, y0, .62], [.62, y0, 0], [1.05, y1, 0], [1.05, y1, .62]); g.quad([-.62, y0, 0], [-.62, y0, .62], [-1.05, y1, .62], [-1.05, y1, 0]); g.ao(.45); g.quad([-.62, y0, 0], [.62, y0, 0], [.62, y0, .62], [-.62, y0, .62]); g.surf(SURF.SIGN).tint('#fff').ao(1).emit(0); signZ(g, 'tn-key', 0, 14.75, .64, 1.3, 1.62); }
  // entablature: architrave, lettered frieze, cornice, parapet with balusters
  g.set(SURF.LIMESTONE, TRIM); g.box(-15.45, 15.9, -1, 15.45, 16.35, .3, { skip: '-z' }); g.set(SURF.LIMESTONE, '#eeebe6').box(-15.45, 16.35, -1, 15.45, 18.55, .1, SK); g.surf(SURF.SIGN).tint('#fff').ao(1); signZ(g, 'tn-genesis', 0, 17.45, .115, 19.6, 1.4);
  cornice(g, SURF, -15.45, 15.45, 18.55, .1, .8); for (let x = -15; x <= 15.1; x += .75) g.set(SURF.LIMESTONE, '#dcd8d2', { ao: .8 }).box(x - .17, 18.2, .1, x + .17, 18.62, .5, SK);
  const balus = (x0, x1, y, z) => { g.set(SURF.LIMESTONE, TRIM); g.box(x0, y, z - .35, x1, y + .22, z + .1, SK); g.box(x0, y + .98, z - .38, x1, y + 1.18, z + .14, SK); const m = Math.max(1, Math.round((x1 - x0) / 4)); for (let i = 0; i <= m; i++) { const x = x0 + (x1 - x0) * i / m; g.box(x - .28, y + .2, z - .36, x + .28, y + 1.32, z + .14, SK); }
    for (let x = x0 + .32; x < x1; x += .36) { g.push().translate(x, y + .22, z - .13); g.lathe([[.1, 0], [.06, .1], [.115, .28], [.05, .58], [.09, .76]], 5); g.pop(); } };
  balus(-15.4, 15.4, 19.37, .5);
  for (const s of [-1, 1]) {
    const S = (a, b) => s > 0 ? [a, b] : [-b, -a];
    // --- turret |x| 15.45 .. 20.2, projecting 1.4 m, with lantern niche and copper roof
    const [a, b] = S(15.45, 20.2), zf = 1.5, xc = s * 17.82; const nx0 = xc - .95, nx1 = xc + .95, ny0 = 3.4, ny1 = 9.6;
    block(g, SURF, a, -7, -6, nx0, 20.6, zf, STONE); block(g, SURF, nx1, -7, -6, b, 20.6, zf, STONE); g.quad([nx0, -7, zf], [nx1, -7, zf], [nx1, ny0, zf], [nx0, ny0, zf], { uvo: [nx0, -7] }); g.quad([nx0, ny1, zf], [nx1, ny1, zf], [nx1, 20.6, zf], [nx0, 20.6, zf], { uvo: [nx0, ny1] });
    g.set(SURF.PLAIN, '#15120f', { ao: .5 }); g.quad([nx0, ny0, zf - .9], [nx1, ny0, zf - .9], [nx1, ny1, zf - .9], [nx0, ny1, zf - .9]); g.set(SURF.LIMESTONE, '#b9ac97', { ao: .55 }); quadX(g, nx0, ny0, ny1, zf, zf - .9, 1); quadX(g, nx1, ny0, ny1, zf, zf - .9, -1); g.quad([nx0, ny0, zf], [nx1, ny0, zf], [nx1, ny0, zf - .9], [nx0, ny0, zf - .9]);
    g.set(SURF.LIMESTONE, TRIM); g.box(nx0 - .32, ny0 - .35, zf, nx1 + .32, ny0, zf + .2, SK); g.box(nx0 - .32, ny1, zf, nx1 + .32, ny1 + .4, zf + .16, SK); g.box(nx0 - .32, ny0, zf, nx0, ny1, zf + .12, SK); g.box(nx1, ny0, zf, nx1 + .32, ny1, zf + .12, SK);
    { g.push().translate(xc, 4.35, zf - .28); g.set(SURF.COPPER_PATINA, '#ffffff'); g.lathe([[.05, 0], [.2, .1], [.14, .3], [.4, .62]], 8); g.set(SURF.LIGHT, '#ffe3b4', { emit: 15 }); g.lathe([[.4, .62], [.52, 2.3]], 8); g.set(SURF.COPPER_PATINA, '#fff'); for (let i = 0; i < 8; i++) { const t = i / 8 * 6.2832; beam(g, [Math.cos(t) * .42, .6, -Math.sin(t) * .42], [Math.cos(t) * .54, 2.32, -Math.sin(t) * .54], .05, .05); } g.lathe([[.64, 2.28], [.6, 2.42], [.3, 2.95], [.1, 3.35], [.04, 3.7], [.0, 4.1]], 8); beam(g, [0, 4, 0], [0, 5.2, 0], .05, .05); g.pop(); }
    for (const y of [2.2, 11.4]) { g.set(SURF.LIMESTONE, TRIM).box(a, y, zf, b, y + .42, zf + .16, SK); }
    for (let y = -6.5; y < 20; y += 1.5) for (const [p, q] of [[a, a + .75], [b - .75, b]]) g.set(SURF.LIMESTONE, '#e8e5e1').box(p, y, zf, q, y + .72, zf + .07, SK);
    cornice(g, SURF, a, b, 20.6, zf, .6, -6); for (const [p, q] of [[a, a + .9], [b - .9, b], [xc - .45, xc + .45]]) g.set(SURF.LIMESTONE, TRIM).box(p, 21.42, zf - .9, q, 22.3, zf + .2, SK);
    g.set(SURF.LIMESTONE, '#e8e5e1').box(a + .35, 21.42, -5.2, b - .35, 23.4, zf - .35, SK); for (const d of [-1.1, 0, 1.1]) g.set(SURF.PLAIN, '#1d1b18', { ao: .6 }).box(xc + d - .28, 21.9, zf - .35, xc + d + .28, 23.0, zf - .33, SK); g.set(SURF.LIMESTONE, TRIM).box(a, 23.4, -5.6, b, 23.75, zf + .05, { skip: '-z' });
    { const y0 = 23.75, y1 = 28.6, xa = a - .1, xb = b + .1, za = zf + .15, zb = -5.4, c = [xc, y1, (za + zb) / 2]; g.set(SURF.COPPER_PATINA, '#ffffff', { rough: -.05 }); const T = (p, q) => { const i = [[p, 0, 0], [q, 1, 0], [c, .5, 1]]; const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [c[0] - p[0], c[1] - p[1], c[2] - p[2]]; const N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const w = Math.hypot(...e1), h = Math.hypot(...e2); const id = i.map(([v, u, t]) => g.v(v[0], v[1], v[2], ...N, u * w, t * h)); g.tri(...id); };
      T([xa, y0, za], [xb, y0, za]); T([xb, y0, za], [xb, y0, zb]); T([xa, y0, zb], [xa, y0, za]); for (const [x, z] of [[xa, za], [xb, za]]) beam(g, [x, y0 + .05, z], c, .16, .12); g.push().translate(...c); g.lathe([[.22, -.3], [.3, 0], [.12, .3], [.2, .5], [.03, .8], [.02, 1.8]], 8); g.pop(); }
    // --- wing wall |x| 20.2 .. 25 with an arched fan window and a road arch at street level
    const [c0, d0] = S(20.2, 25.4), wc = s * 22.8, ww = 1.75, sp = 7.2; const Wn = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * Math.PI; Wn.push([wc + ww * Math.cos(t), sp + ww * Math.sin(t)]); } const hole = [[wc + ww, 2.4], ...Wn, [wc - ww, 2.4]];
    const rc = s * 22.0, rw = 2.9; // road arch (cars disappear into the hill)
    g.set(SURF.LIMESTONE, STONE, { rough: .06 }); { const rh = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI; rh.push([rc + rw * Math.cos(t), -3.6 + 1.9 * Math.sin(t)]); } const out2 = [[c0, -7], [rc - rw, -7], ...rh.slice().reverse(), [rc + rw, -7], [d0, -7], [d0, 14.2], [c0, 14.2]]; g.shape(out2, [hole], 0, 1);
      g.set(SURF.PLAIN, '#0c0b0a', { ao: .4 }); g.quad([rc - rw, -7, -5], [rc + rw, -7, -5], [rc + rw, -1.6, -5], [rc - rw, -1.6, -5]); g.set(SURF.LIMESTONE, '#9d917e', { ao: .5 }); soffit(g, [[rc + rw, -7], ...rh, [rc - rw, -7]], 0, -5); g.set(SURF.ASPHALT, '#8a8a8a', { ao: .5 }).box(rc - rw, -7.2, -5, rc + rw, -6.98, 0, SK); g.set(SURF.LIGHT, '#ffb04a', { emit: 14 }); for (const z of [-1.5, -3.8]) g.box(rc - .5, -2.0, z - .1, rc + .5, -1.92, z + .1, {});
      g.set(SURF.LIMESTONE, TRIM); band(g, [[rc + rw, -7], ...rh, [rc - rw, -7]], [[rc + rw + .5, -7], ...rh.map(p => [rc + (p[0] - rc) * 1.17, -3.6 + (p[1] + 3.6) * 1.26]), [rc - rw - .5, -7]], .1, 1); }
    g.set(SURF.LIMESTONE, TRIM); const ho = [[wc + ww + .42, 2.1], ...Wn.map(p => [wc + (p[0] - wc) * 1.24, sp + (p[1] - sp) * 1.24]), [wc - ww - .42, 2.1]]; band(g, hole, ho, .12, 1); g.box(wc - ww - .6, 1.75, 0, wc + ww + .6, 2.1, .3, SK); g.set(SURF.LIMESTONE, '#b3a690', { ao: .6 }); soffit(g, hole, .12, -.5);
    g.set(SURF.LIGHT, '#ffd59a', { emit: 1.5 }); g.shape([...hole], [], -.45, 1); g.set(SURF.PAINTED_METAL, '#33483f'); for (const x of [-1, -.35, .35, 1]) g.box(wc + x * 1.15 - .04, 2.4, -.44, wc + x * 1.15 + .04, sp, -.34, SK); for (const y of [3.6, 4.8, 6, sp]) g.box(wc - ww, y - .04, -.44, wc + ww, y + .04, -.34, SK); for (let i = 1; i < 8; i++) { const t = i / 8 * Math.PI; beam(g, [wc, sp, -.38], [wc + ww * Math.cos(t), sp + ww * Math.sin(t), -.38], .07, .08, { up: [0, 0, 1] }); } for (const r of [.6, 1.2]) for (let i = 0; i < 10; i++) { const t = i / 10 * Math.PI, u = (i + 1) / 10 * Math.PI; beam(g, [wc + r * Math.cos(t), sp + r * Math.sin(t), -.38], [wc + r * Math.cos(u), sp + r * Math.sin(u), -.38], .06, .08, { up: [0, 0, 1] }); }
    cornice(g, SURF, c0, d0, 14.2, 0, .5); balus(Math.min(c0, d0) + .1, Math.max(c0, d0) - .1, 15.02, .25);
    g.set(SURF.LIMESTONE, TRIM).box(c0, .35, 0, d0, .8, .12, SK); g.set(SURF.GRANITE_BLOCK, '#c4b7a2'); quadX(g, s * 25.4, -7, 15, 0, -14, s); g.set(SURF.GRANITE_BLOCK, '#b7aa96').box(Math.min(c0, d0), -7, 0, Math.max(c0, d0), -6.2, .25, { skip: '-z-y' });
  }
  return g;
}

// terrace, retaining wall and old houses on the hill behind the parapet
export function hillTown(SURF, trees) {
  const g = new GeoBuilder(), rng = makeRng(2009); const plane = (x0, z0, x1, z1, y, id, c) => { g.set(id, c); g.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]); };
  plane(-25.4, -.6, 25.4, -9, 19.3, SURF.SIDEWALK, '#b6ab98'); g.set(SURF.STUCCO, '#5c5f3c'); g.box(-24.8, 19.3, -4.6, 24.8, 19.85, -2.2, SK);
  for (let i = 0; i < 90; i++) { const x = rng.range(-24, 24), z = rng.range(-4.4, -2.4), r = rng.range(.35, .75); g.set(SURF.STUCCO, rng.pick(['#8a7a2c', '#6d6b2f', '#a37a25', '#55602f', '#9c8a35']), { ao: .85 }); g.sphere(x, 19.9 + r * .35, z, r, 7, 5, .75); }
  for (const x of [-21, -13.5, -7, .5, 6.5, 13, 21]) trees.push([x + rng.range(-1, 1), 19.6, -6.4 + rng.range(-.8, .8), rng.range(.6, .85)]);
  // hillside behind, then two rows of houses
  g.set(SURF.STUCCO, '#7d7346'); g.quad([-30, 14, -9], [30, 14, -9], [30, 25.5, -26], [-30, 25.5, -26]); g.set(SURF.LIMESTONE, '#a99c86'); g.box(-25.4, 19.3, -9.4, 25.4, 21.4, -8.6, SK);
  const house = (x, w, y, h, z, d, id, tint, o = {}) => {
    g.set(id, tint).box(x, y - 8, z - d, x + w, y + h, z, { skip: '-z-y' }); g.set(SURF.LIMESTONE, '#cdbfa6'); g.box(x - .15, y + h - .1, z - d, x + w + .15, y + h + .25, z + .35, SK); g.box(x - .3, y + h + .25, z - d, x + w + .3, y + h + .55, z + .6, SK); g.set(SURF.ROOF_TAR, '#777').box(x, y + h + .3, z - d, x + w, y + h + .56, z + .3, { skip: '-z-y+z' });
    const n = Math.max(2, Math.round(w / 2.3)), st = w / n; for (let f = 0; f * 3.3 + 2.6 < h; f++) for (let i = 0; i < n; i++) { const cx = x + (i + .5) * st, cy = y + f * 3.3 + .9; g.set(SURF.WINDOW, '#d9cfbd', { seed: rng.int(0, 255) }); g.quad([cx - .5, cy, z + .012], [cx + .5, cy, z + .012], [cx + .5, cy + 1.75, z + .012], [cx - .5, cy + 1.75, z + .012], { uv: [0, 0, 1, 1] }); g.set(SURF.LIMESTONE, '#d5c8b0'); g.box(cx - .68, cy + 1.75, z, cx + .68, cy + 2.02, z + .12, SK); g.box(cx - .62, cy - .16, z, cx + .62, cy, z + .16, SK); }
    if (h > 9 && rng() < .55) { const tx = x + w * rng.range(.3, .7), tz = z - d * .5, ty = y + h + .5; g.set(SURF.PAINTED_METAL, '#4b4038'); for (const a of [-1, 1]) for (const b of [-1, 1]) beam(g, [tx + a * .7, ty, tz + b * .7], [tx + a * .6, ty + 1.8, tz + b * .6], .12, .12); g.set(SURF.WOOD_PLANK, '#8a6a4c').cyl([tx, ty + 1.8, tz], [tx, ty + 4.4, tz], 1.15, 1.05, 12); g.set(SURF.PAINTED_METAL, '#5d4c3e').cyl([tx, ty + 4.4, tz], [tx, ty + 5.4, tz], 1.25, .04, 12); }
    if (o.chim !== false) { const cx = x + w * rng.range(.1, .8); g.set(SURF.BRICK_RED, '#b98f7a').box(cx, y + h, z - d * .7, cx + .8, y + h + 1.8, z - d * .7 + .8, SK); }
  };
  const B = [[SURF.BRICK_RED, '#c9a693'], [SURF.BRICK_BROWN, '#e0cdb8'], [SURF.BRICK_TAN, '#dad7d2'], [SURF.LIMESTONE, '#c7baa3'], [SURF.BRICK_RED, '#a9877a'], [SURF.STUCCO, '#c4ad8c']];
  let x = -44; while (x < 42) { const w = rng.range(6.5, 11), h = rng.range(7, 13.5), [id, c] = rng.pick(B); house(x, w - .02, 24.6, h, -27 - rng() * 1.2, 9, id, c); x += w; }
  x = -48; while (x < 46) { const w = rng.range(9, 15), h = rng.range(15, 27), [id, c] = rng.pick(B); if (rng() < .85) house(x, w - .4, 27, h, -44 - rng() * 5, 11, id, c, { chim: false }); x += w + rng.range(0, 1.6); }
  // houses at street level flanking the wing walls, closing the view beside the portal
  for (const s of [-1, 1]) for (let i = 0, xx = 25.5; i < 3; i++) { const w = rng.range(8, 11), h = rng.range(19, 29), [id, c] = rng.pick(B); house(s > 0 ? xx : -xx - w, w - .05, -6.4, h + 6, -2.5 - rng() * 1.5 + i * .6, 14, id, c); xx += w; }
  // string lights on the terrace
  g.set(SURF.LIGHT, '#ffcf8a', { emit: 14 }); for (let i = 0; i < 46; i++) { const u = i / 45, X = -23 + u * 46; g.sphere(X, 22.6 - Math.abs(Math.sin(u * Math.PI * 6)) * .7, -1.6, .07, 5, 4); }
  g.set(SURF.PAINTED_METAL, '#2c332f'); for (let i = 0; i <= 6; i++) { const X = -23 + i / 6 * 46; beam(g, [X, 19.4, -1.6], [X, 22.8, -1.6], .07, .07); }
  return g;
}

// giant bank-vault door frame: concentric steel steps with locking bolts. Local z = 0 is its front face.
export function vaultRing(SURF) {
  const g = new GeoBuilder(), CY = 1.15, n = 64; const ring = r => { const p = []; const a0 = -Math.asin((CY + .33) / r); for (let i = 0; i <= n; i++) { const t = a0 + (Math.PI - 2 * a0) * i / n; p.push([r * Math.cos(t), CY + r * Math.sin(t), -Math.cos(t), -Math.sin(t)]); } return p; };
  const steps = [[14.6, 13.35, 0], [13.35, 12.75, -.28], [12.75, 12.2, -.56], [12.2, 11.72, -.84]]; const tint = ['#c3c8cc', '#f2f4f5', '#d5d9dc', '#ffffff'];
  steps.forEach(([ro, ri, z], i) => { const A = ring(ri), B = ring(ro); g.set(SURF.STEEL_BRUSHED, tint[i], { rough: i % 2 ? -.06 : .06 }); band(g, A, B, z, 1, 1, i ? .5 : 1); vault(g, A, z, z - .3, { swap: false }); });
  g.set(SURF.STEEL_BRUSHED, '#8d9498', { rough: .05 }); vault(g, ring(11.72), -.84, -2.6, { swap: false }); g.set(SURF.LIGHT, '#fff1d8', { emit: 14 }); vault(g, ring(12.74), -.32, -.46, { swap: false });
  g.set(SURF.GOLD, '#ffe0a4', { rough: .06 }); band(g, ring(13.42), ring(13.62), .012, 1); band(g, ring(11.74), ring(11.84), -.83, 1);
  for (let i = 0; i <= 30; i++) { const t = -.08 + (Math.PI + .16) * i / 30, c = Math.cos(t), s = Math.sin(t), P = (r, z) => [c * r, CY + s * r, z]; g.set(SURF.STEEL_BRUSHED, '#e4e7e9', { rough: -.14 }); g.cyl(P(13.05, -.32), P(13.05, .34), .3, .3, 14); g.set(SURF.GOLD, '#ffe2a8').cyl(P(13.05, .34), P(13.05, .4), .21, .17, 12);
    g.set(SURF.STEEL_BRUSHED, '#7c8387', { rough: .08 }); if (i < 30) { const u = t + .053, C = Math.cos(u), S2 = Math.sin(u); g.cyl([C * 13.95, CY + S2 * 13.95, -.02], [C * 13.95, CY + S2 * 13.95, .1], .11, .1, 6); }
    if (i % 2 === 0) { g.set(SURF.STEEL_BRUSHED, '#d9dcde', { rough: -.12 }); g.cyl(P(12.1, -1.7), P(11.45, -1.7), .16, .16, 10); } }
  // back-lit motto plate under the crown
  g.set(SURF.PAINTED_METAL, '#23282b').box(-5.5, 11.42, -.3, 5.5, 12.42, .1, { skip: '-z' }); g.set(SURF.LIGHT, '#ffe9c4', { emit: 1.6 }); g.quad([-5.38, 11.5, .105], [5.38, 11.5, .105], [5.38, 12.34, .105], [-5.38, 12.34, .105]); g.surf(SURF.SIGN).tint('#fff').ao(1).emit(0); signZ(g, 'tn-vires', 0, 11.92, .115, 10.4, .975);
  // hinge blocks + gear racks at the sides
  for (const s of [-1, 1]) for (const y of [2.4, 6.2]) { const x = s * Math.sqrt(13.95 ** 2 - (y - CY) ** 2); g.set(SURF.PAINTED_METAL, '#3b4448').bevelBox(x - .55, y - .7, .02, x + .55, y + .7, .55, .06); g.set(SURF.STEEL_BRUSHED, '#d5d9db', { rough: -.1 }).cyl([x, y - .95, .3], [x, y + .95, .3], .2, .2, 12); }
  g.surf(SURF.SIGN).tint('#fff').ao(1).emit(0); return g;
}

// rubble buttresses flanking the exit, seen as a silhouette from the tunnel. local z = 0 at S = 1060
export function exitStone(SURF) {
  const g = new GeoBuilder(); const { W, SPRING, CROWN } = TUBE, n = 40;
  const A = tunnelProfile(W, SPRING, CROWN, -.35, n); g.set(SURF.LIMESTONE, '#d4d0c8'); vault(g, A, .4, -1.2);
  g.set(SURF.STEEL_BRUSHED, '#98a0a5'); vault(g, tunnelProfile(W, SPRING, CROWN, -.35, n, .4), .6, .1, { swap: false }); band(g, A, tunnelProfile(W, SPRING, CROWN, -.35, n, .4), .6, 1);
  for (const s of [-1, 1]) { const x0 = 13.3, x1 = 18; const top = z => 11.5 + z * .62; g.set(SURF.GRANITE_BLOCK, '#e6e2dc', { rough: .1 }); const L = 11, m = 6; for (let i = 0; i < m; i++) { const za = -1 - L * i / m, zb = -1 - L * (i + 1) / m, ya = top(za), yb = top(zb); s > 0 ? g.quad([x0, -8, zb], [x0, -8, za], [x0, ya, za], [x0, yb, zb], { uv: [zb, -8, za, (ya + yb) / 2] }) : g.quad([-x0, -8, za], [-x0, -8, zb], [-x0, yb, zb], [-x0, ya, za], { uv: [-za, -8, -zb, (ya + yb) / 2] });
      g.set(SURF.LIMESTONE, '#dcd8d0'); const a = s > 0 ? x0 - .15 : -x1, b = s > 0 ? x1 : -x0 + .15; g.quad([a, ya, za], [b, ya, za], [b, yb, zb], [a, yb, zb]); g.quad([a, ya - .3, za], [b, ya - .3, za], [b, ya, za], [a, ya, za]); g.set(SURF.GRANITE_BLOCK, '#e6e2dc'); }
    g.box(s * x0, -8, -1, s * x1, 11, -.98, SK); }
  return g;
}
