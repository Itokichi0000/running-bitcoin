// Tunnel portal at S = 672: one wide wall of calm warm-grey ashlar across the whole street (|x| <= 46), a clean arch of long voussoirs,
// two projecting pylons with lantern niches and copper roofs, fan windows in the wings, planted terraces and old houses on the hill.
// Also the vault-door ring and the exit buttresses at S = 1060. Local z = 0 is the stone face, the block extends towards -z. (owner: tunnel)
import { GeoBuilder } from '../gfx/geo.js';
import { makeRng } from '../util.js';
import { TUBE, PORTAL, IN } from './tunnel_light.js';
import { vault, splay, band, tunnelProfile, beam, quadX, signZ, soffit } from './track_util.js';

const SK = { skip: '-y-z' };
const STONE = '#867a6b', PALE = '#a59884', TRIM = '#a0937f', PLINTH = '#8d8477', COPPER = '#ffffff', IRON = '#2c4339';
const XC = 18.8, XP = 25.8, XW = 46;                                            // half width of the centre bay, outer edge of the pylons, outer edge of the wings
const Y1 = 17.55, YF = 18.2, YC = 20.35, YT = 21.45, WT = 15.2;                 // architrave, frieze, cornice, terrace; top of the wing walls
const ROAD = { x0: 13.6, x1: 41, y: -1.72 };                                     // the right half stands on the roof of the road underpass (avenue.js, S 669-690)

export function portal(SURF) {
  const g = new GeoBuilder(), { W, SPRING, CROWN } = PORTAL, n = 48, rng = makeRng(77), ST = IN.ASHLAR;
  const flat = (x0, y0, x1, y1, z, o) => g.quad([Math.min(x0, x1), y0, z], [Math.max(x0, x1), y0, z], [Math.max(x0, x1), y1, z], [Math.min(x0, x1), y1, z], { uvo: [Math.min(x0, x1), y0], ...o });
  const mould = (x0, x1, y, h, z, d, tint = TRIM, zb = -1) => g.set(SURF.STUCCO, tint, { rough: -.05 }).box(Math.min(x0, x1), y, zb, Math.max(x0, x1), y + h, z + d, { skip: '-z' });
  const cornice = (x0, x1, y, z, k = 1, zb = -1) => { const a = Math.min(x0, x1), b = Math.max(x0, x1); mould(a - .1 * k, b + .1 * k, y, .26 * k, z, .16 * k, TRIM, zb); g.set(SURF.STUCCO, PALE); for (let x = a + .2; x < b - .1; x += .62) g.box(x, y + .26 * k, z, x + .3, y + .52 * k, z + .42 * k, { skip: '-z+y' }); mould(a, b, y + .26 * k, .26 * k, z, .12 * k, '#8f8370', zb); mould(a - .3 * k, b + .3 * k, y + .52 * k, .3 * k, z, .62 * k, PALE, zb); mould(a - .4 * k, b + .4 * k, y + .82 * k, .2 * k, z, .78 * k, TRIM, zb); };
  const balus = (x0, x1, y, z) => { g.set(SURF.STUCCO, TRIM); g.box(x0, y, z - .35, x1, y + .2, z + .1, SK); g.box(x0, y + 1.0, z - .38, x1, y + 1.2, z + .14, SK); const m = Math.max(1, Math.round((x1 - x0) / 4.2)); for (let i = 0; i <= m; i++) { const x = x0 + (x1 - x0) * i / m; g.box(x - .3, y + .1, z - .4, x + .3, y + 1.34, z + .18, SK); }
    g.set(SURF.STUCCO, PALE); for (let x = x0 + .4; x < x1; x += .42) g.push().translate(x, y + .2, z - .13).lathe([[.1, 0], [.06, .1], [.12, .3], [.05, .6], [.09, .8]], 5).pop(); };
  // --- centre bay with the arch cut out: fan from the opening to the rectangle |x| <= XC, y <= Y1
  const A = tunnelProfile(W, SPRING, CROWN, -.35, n);
  { const to = A.map(p => { const [x, y] = p; if (y <= SPRING + .01) return [Math.sign(x) * XC, y]; const dy = y - 1, t = Math.min(XC / Math.max(Math.abs(x), 1e-3), (Y1 + .1 - 1) / Math.max(dy, 1e-3)); return [x * t, 1 + dy * t]; }); g.set(ST, STONE); band(g, A, to, 0, 1, .96, 1);
    for (const s of [-1, 1]) { let a = null, b = null; for (const p of to) { if (p[0] * s <= 0) continue; if (Math.abs(Math.abs(p[0]) - XC) < 1e-3 && (!a || p[1] > a[1])) a = p; if (Math.abs(p[1] - Y1 - .1) < 1e-3 && (!b || Math.abs(p[0]) > Math.abs(b[0]))) b = p; } if (a && b) { const i = [a, [s * XC, Y1 + .1], b].map(p => g.v(p[0], p[1], 0, 0, 0, 1, p[0], p[1])); s > 0 ? g.tri(i[0], i[1], i[2]) : g.tri(i[0], i[2], i[1]); } } }
  // long voussoirs normal to the curve, flush with the wall and of its colour: only the thin shadowed joints and a regular step at the outer edge draw the ring; plain jamb stones below the springing
  { const N = 37, H = CROWN - SPRING, P = t => { const c = Math.cos(t), s = Math.sin(t), nx = c / W, ny = s / H, l = Math.hypot(nx, ny); return [W * c, SPRING + H * s, nx / l, ny / l]; }, off = (p, r) => [p[0] + p[2] * r, p[1] + p[3] * r], z = .03;
    // equal arc length, not equal angle
    const arc = [0]; for (let i = 1; i <= 400; i++) { const a = P((i - 1) / 400 * Math.PI), b = P(i / 400 * Math.PI); arc.push(arc[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1])); } const at = u => { const L = u * arc[400]; let i = 1; while (arc[i] < L && i < 400) i++; return (i - 1 + (L - arc[i - 1]) / (arc[i] - arc[i - 1])) / 400 * Math.PI; };
    for (let i = 0; i < N; i++) { const k = Math.abs(i - (N - 1) / 2); if (k < 1) continue; const len = i % 2 ? 2.55 : 2.95, t0 = at((i + .012) / N), t1 = at((i + .988) / N), tm = at((i + .5) / N), v = rng.range(.95, 1.03), warm = rng.range(-.015, .015), e = .03, zb = .008;
      g.set(ST, STONE, { seed: 20 + i }); g._rgb = g._rgb.map((q, k) => Math.min(255, q * v * (1 + (1 - k) * warm) | 0)); const a = P(t0), m = P(tm), b = P(t1), y0 = CROWN; const O = p => { const q = off(p, len); return q[1] > Y1 ? off(p, (Y1 - p[1]) / p[3]) : q; }, a1 = O(a), b1 = O(b), u = rng() * 9, f = (p, zz) => [p[0], p[1], zz];
      const tl = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / tl * e, ty = (b[1] - a[1]) / tl * e, rx = m[2] * e, ry = m[3] * e, Q = [a1, b1, b, a], I = [[a1[0] + tx - rx, a1[1] + ty - ry], [b1[0] - tx - rx, b1[1] - ty - ry], [b[0] - tx + rx, b[1] - ty + ry], [a[0] + tx + rx, a[1] + ty + ry]];
      g.quad(f(I[0], z), f(I[1], z), f(I[2], z), f(I[3], z), { uv: [u, u, u + 1.05, u + len], ao: [1, 1, .94, .94] }); for (let k = 0; k < 4; k++) g.quad(f(Q[k], zb), f(Q[(k + 1) % 4], zb), f(I[(k + 1) % 4], z), f(I[k], z), { ao: [.82, .82, 1, 1] }); g.poly([a, m, b].map(p => [p[0], p[1]]), zb, 1);
      g.ao(.6); g.quad(f(b1, 0), f(b1, zb), f(b, zb), f(b, 0)); g.quad(f(a, 0), f(a, zb), f(a1, zb), f(a1, 0)); g.quad(f(a1, 0), f(b1, 0), f(b1, zb), f(a1, zb));
      const c = P(at(i / N)), jl = 2.95, d = c[1] + c[3] * jl > Y1 ? off(c, (Y1 - c[1]) / c[3]) : off(c, jl), w = .022; g.set(SURF.PLAIN, '#3b342b', { ao: .6 }); g.quad([c[0] - c[3] * w, c[1] + c[2] * w, .02], [c[0] + c[3] * w, c[1] - c[2] * w, .02], [d[0] + c[3] * w, d[1] - c[2] * w, .02], [d[0] - c[3] * w, d[1] + c[2] * w, .02]); }
    for (const s of [-1, 1]) for (let y = -.35, i = 0; y < SPRING - .1; y += .94, i++) { const h = Math.min(.9, SPRING - .04 - y), w = i % 2 ? 2.55 : 2.95; { const v = rng.range(.95, 1.03); g.set(ST, STONE, { seed: 60 + i + (s > 0 ? 20 : 0) }); g._rgb = g._rgb.map(q => q * v | 0); } g.box(s * W, y, 0, s * (W + w), y + h, z, { skip: '-z' }); } g.seed(0); }
  // steel lip of the opening, splayed stone reveal down to the brick tube
  { const L0 = tunnelProfile(W, SPRING, CROWN, -.35, n, .30), T = tunnelProfile(TUBE.W, TUBE.SPRING, TUBE.CROWN, -.35, n, .02); g.set(SURF.PAINTED_METAL, IRON, { rough: -.12 }); band(g, A, L0, .24, 1); vault(g, A.map(p => [p[0], p[1], -p[2], -p[3]]), .24, .0); vault(g, L0, .24, -.42); g.set(ST, '#7d6f5c'); splay(g, L0, -.42, T, PORTAL.S - PORTAL.TUBE0, .9, .7); }
  // keystone
  { const y0 = CROWN - .55, y1 = Y1 + .02, z = .62, a = .82, b = 1.08; g.set(SURF.STUCCO, PALE, { rough: -.05 }); g.poly([[-a, y0], [a, y0], [b, y1], [-b, y1]], z, 1); g.ao(.8); g.quad([a, y0, z], [a, y0, 0], [b, y1, 0], [b, y1, z]); g.quad([-a, y0, 0], [-a, y0, z], [-b, y1, z], [-b, y1, 0]); g.ao(.5); g.quad([-a, y0, 0], [a, y0, 0], [a, y0, z], [-a, y0, z]); g.surf(SURF.SIGN).tint('#fff').ao(1).emit(0); signZ(g, 'tn-key', 0, 15.7, z + .02, 1.36, 1.7); }
  // entablature with the name, terrace balustrade
  mould(-XC, XC, Y1, .3, 0, .26); mould(-XC, XC, Y1 + .3, .36, 0, .4, PALE); g.set(ST, PALE); flat(-XC, YF, XC, YC, .12); g.set(ST, STONE).ao(.7); flat(-XC, Y1 - .5, XC, Y1, .02); g.surf(SURF.SIGN).tint('#fff').ao(1).emit(0); signZ(g, 'tn-genesis', 0, 19.27, .14, 23, 1.64);
  cornice(-XC, XC, YC, .1, 1.05); balus(-XC, XC, YT, .55);
  // below the deck
  g.set(SURF.GRANITE_BLOCK, '#4a4744', { ao: .3 }).box(-XC, -7, -1.2, ROAD.x0, -.36, 0, { skip: '-z-y' });
  for (const s of [-1, 1]) {
    const S = (a, b) => s > 0 ? [a, b] : [-b, -a], low = s > 0 ? ROAD.y : -7;   // underside of the masonry on this side
    g.set(ST, STONE); flat(s * W, low, s * XC, -.34, 0);
    // --- pylon |x| 18.8 .. 25.8, 1.3 m proud, with a lantern niche and a copper roof
    const zf = 1.3, xc = s * 22.3, hw = 1.32, ny0 = 2.9, ny1 = 11.3, top = 22.5, [a, b] = S(XC, XP), za = zf + .1;
    g.set(ST, STONE); flat(a, low, xc - hw, top, zf); flat(xc + hw, low, b, top, zf); flat(xc - hw, low, xc + hw, ny0, zf); flat(xc - hw, ny1, xc + hw, top, zf);
    g.set(ST, PALE); quadX(g, s * XC, low, top, zf, -8, -s, { uvo: [0, low] }); quadX(g, s * XP, low, top, zf, -8, s, { uvo: [0, low] });
    for (let y = Math.ceil(low / 1.04) * 1.04, i = 0; y < top - 1.1; y += 1.04, i++) for (const [e, d] of [[s * XC, s], [s * XP, -s]]) { const w = i % 2 ? .95 : 1.5; { const v = rng.range(.84, .97); g.set(ST, TRIM, { seed: 100 + i * 2 + (d > 0 ? 1 : 0) }); g._rgb = g._rgb.map(q => q * v | 0); } flat(e, y + .015, e + d * w, y + 1.025, zf + .05); g.set(SURF.PLAIN, '#7b705f'); quadX(g, e + d * w, y + .015, y + 1.025, zf + .05, zf, d); g.seed(0); }
    g.set(SURF.PLAIN, '#1c1814', { ao: .5 }); flat(xc - hw, ny0, xc + hw, ny1, zf - 1); g.set(ST, '#6f6456', { ao: .6 }); quadX(g, xc - hw, ny0, ny1, zf, zf - 1, 1, { ao: [1, .4, .4, 1] }); quadX(g, xc + hw, ny0, ny1, zf, zf - 1, -1, { ao: [.4, 1, 1, .4] }); g.quad([xc - hw, ny0, zf], [xc + hw, ny0, zf], [xc + hw, ny0, zf - 1], [xc - hw, ny0, zf - 1]);
    { const f = .36, x0 = xc - hw, x1 = xc + hw; mould(x0 - f, x0, ny0 - f, ny1 - ny0 + 2 * f, zf, .14, PALE, zf); mould(x1, x1 + f, ny0 - f, ny1 - ny0 + 2 * f, zf, .14, PALE, zf); mould(x0, x1, ny1, f, zf, .14, PALE, zf); mould(x0 - .12, x1 + .12, ny0 - f, f, zf, .26, PALE, zf); }
    // lantern: teardrop copper cap, eight-sided frosted glass, bronze foot, hung from the niche head
    { g.push().translate(xc, 4.35, zf - .36); g.set(SURF.COPPER_PATINA, COPPER); g.lathe([[.02, 0], [.12, .12], [.10, .32], [.30, .5], [.46, .78]], 10); g.set(IN.PANE, '#ffe9c6', { emit: 11 }); { const R0 = .5, R1 = .66, y0 = .8, y1 = 2.75; for (let i = 0; i < 8; i++) { const t = i / 8 * 6.2832, u = (i + 1) / 8 * 6.2832; g.quad([Math.sin(t) * R0, y0, Math.cos(t) * R0], [Math.sin(u) * R0, y0, Math.cos(u) * R0], [Math.sin(u) * R1, y1, Math.cos(u) * R1], [Math.sin(t) * R1, y1, Math.cos(t) * R1], { uv: [i * .4, 5, i * .4 + .4, 6.9] }); } g.set(SURF.COPPER_PATINA, '#a9b8ae'); for (let i = 0; i < 8; i++) { const t = i / 8 * 6.2832; beam(g, [Math.sin(t) * R0, y0, Math.cos(t) * R0], [Math.sin(t) * R1, y1, Math.cos(t) * R1], .05, .05, { up: [0, 0, 1] }); } }
      g.set(SURF.COPPER_PATINA, COPPER); g.lathe([[.80, 2.72], [.78, 2.86], [.60, 3.12], [.34, 3.62], [.15, 4.2], [.05, 4.75], [.02, 5.2]], 10); beam(g, [0, 5, 0], [0, ny1 - 4.35, 0], .06, .06); g.pop(); }
    // architrave runs around the pylon, then its own cornice, attic and roof
    mould(a - .1, b + .1, Y1, .3, zf, .14, TRIM, -8); mould(a - .18, b + .18, Y1 + .3, .34, zf, .26, PALE, -8); cornice(a, b, top, zf, 1, -8);
    g.set(ST, PALE); flat(a + .5, 23.5, b - .5, 25.2, zf - .5); quadX(g, s * (XC + .5), 23.5, 25.2, zf - .5, -7, -s); g.set(SURF.PLAIN, '#231f1a', { ao: .6 }); for (const d of [-1.5, 0, 1.5]) flat(xc + d - .34, 23.9, xc + d + .34, 24.8, zf - .48); mould(a + .3, b - .3, 25.2, .34, zf - .5, .2, TRIM, -7.4);
    { const y0 = 25.54, y1 = 31, xa = a + .1, xb = b - .1, zn = zf - .1, zb = -7.2, c = [xc, y1, (zn + zb) / 2]; g.set(SURF.COPPER_PATINA, COPPER, { rough: -.05 }); const T = (p, q) => { const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [c[0] - p[0], c[1] - p[1], c[2] - p[2]], N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], w = Math.hypot(...e1), h = Math.hypot(...e2); g.tri(...[[p, 0, 0], [q, 1, 0], [c, .5, 1]].map(([v, u, t]) => g.v(v[0], v[1], v[2], ...N, u * w, t * h))); };
      T([xa, y0, zn], [xb, y0, zn]); T([xb, y0, zn], [xb, y0, zb]); T([xa, y0, zb], [xa, y0, zn]); for (const x of [xa, xb]) beam(g, [x, y0 + .05, zn], c, .18, .13); g.push().translate(...c); g.lathe([[.24, -.3], [.32, 0], [.13, .3], [.22, .5], [.03, .8], [.02, 1.9]], 8); g.pop(); }
    // --- wing |x| 25.8 .. 46 with two tall fan windows
    const [c0, d0] = S(XP, XW), hole = (wc, hw2) => { const sp = 6.1, sill = -.35, p = [[wc + hw2, sill]]; for (let i = 0; i <= 18; i++) { const t = i / 18 * Math.PI; p.push([wc + hw2 * Math.cos(t), sp + hw2 * Math.sin(t)]); } p.push([wc - hw2, sill]); return { p, wc, sp, sill, hw: hw2 }; };
    const wins = [hole(s * 31.4, 2.75), hole(s * 40.3, 2.75)]; g.set(ST, STONE); g.shape([[c0, low], [d0, low], [d0, WT], [c0, WT]], wins.map(w => w.p), 0, 1); if (s > 0) { g.set(SURF.GRANITE_BLOCK, PLINTH); flat(ROAD.x1, -7, XW, low, 0); }
    for (const { p, wc, sp, sill, hw: q } of wins) {
      const out = r => p.map(([x, y]) => y <= sp + .01 ? [x + Math.sign(x - wc) * r, y] : [wc + (x - wc) * (1 + r / q), sp + (y - sp) * (1 + r / q)]); g.set(SURF.STUCCO, PALE, { rough: -.05 }); band(g, p, out(.55), .16, 1); soffit(g, out(.55), .16, 0, { flip: -1 }); g.set(ST, '#8f826e', { ao: .7 }); soffit(g, p, .16, -.55); mould(wc - q - .75, wc + q + .75, sill - .36, .36, 0, .34, TRIM);
      g.set(IN.PANE, '#ffe6bd', { emit: 1.9 }); g.push().translate(wc, sill, -.5).shape(p.map(([x, y]) => [x - wc, y - sill]), [], 0, 1).pop(); }   // own origin: uv 0 = sill
    for (const { wc, sp, sill, hw: q } of wins) { g.set(SURF.PAINTED_METAL, IRON, { rough: -.1 }); const z = -.42; for (const x of [-.62, -.31, 0, .31, .62]) g.box(wc + x * q - .045, sill, z - .06, wc + x * q + .045, sp, z + .06, SK); for (const y of [1.4, 3.1, 4.7]) g.box(wc - q, y - .035, z - .05, wc + q, y + .035, z + .05, SK); g.box(wc - q, sp - .16, z - .1, wc + q, sp + .06, z + .12, { skip: '-z' });
      const R = (r, t) => [wc + r * Math.cos(t), sp + r * Math.sin(t), z]; for (let i = 1; i < 9; i++) beam(g, R(.5, i / 9 * Math.PI), R(q, i / 9 * Math.PI), .07, .09, { up: [0, 0, 1] }); for (const r of [.5, q * .62]) for (let i = 0; i < 12; i++) beam(g, R(r, i / 12 * Math.PI), R(r, (i + 1) / 12 * Math.PI), .07, .09, { up: [0, 0, 1] }); }
    mould(c0, d0, 10.6, .34, 0, .14, TRIM); cornice(c0, d0, WT, 0, .9); balus(Math.min(c0, d0) + .1, Math.max(c0, d0) - .1, WT + .92, .3); g.set(ST, STONE); quadX(g, s * XW, -7, WT, 0, -18, s, { uvo: [0, -7] });
    if (s < 0) g.set(SURF.GRANITE_BLOCK, PLINTH).box(c0, -7, 0, d0, -5.4, .3, { skip: '-z-y' }).box(a, -7, 0, b, -5.4, zf + .25, { skip: '-z-y' });
  }
  return g;
}

// planted terraces behind the balustrades and the old houses on the hill (local z = 0 is S = 672)
export function hillTown(SURF, trees) {
  const g = new GeoBuilder(), rng = makeRng(2009); const plane = (x0, z0, x1, z1, y, id, c) => { g.set(id, c); g.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]); };
  plane(-XC, -.6, XC, -20, YT - .02, SURF.SIDEWALK, '#b6ab98'); g.set(SURF.STUCCO, '#5c5f3c'); g.box(-XC, YT, -4.6, XC, YT + .55, -1.8, SK);
  for (const s of [-1, 1]) { const a = Math.min(s * XP, s * XW), b = Math.max(s * XP, s * XW); plane(a, -.4, b, -18, WT + .9, SURF.STUCCO, '#6f7040'); }
  const tone = ['#8a7a2c', '#6d6b2f', '#a37a25', '#55602f', '#9c8a35'];
  for (let i = 0; i < 80; i++) { const x = rng.range(-XC + .5, XC - .5), z = rng.range(-4.4, -1.9), r = rng.range(.35, .8); g.set(SURF.STUCCO, rng.pick(tone), { ao: .85 }); g.sphere(x, YT + .6 + r * .35, z, r, 7, 5, .75); }
  for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, x = s * rng.range(XP + .6, XW - .6), z = rng.range(-3.6, -1), r = rng.range(.4, .95); g.set(SURF.STUCCO, rng.pick(tone), { ao: .85 }); g.sphere(x, WT + 1 + r * .4, z, r, 7, 5, .8); }
  for (const [x, k, z] of [[-16.2, .74, -7.6], [-12.6, .5, -6.1], [-4.4, .92, -8.6], [9.2, .58, -6.3], [12.4, .86, -8.2]]) trees.push([x, YT, z, k]);      // an open row: tall and short, gaps between
  for (const s of [-1, 1]) for (const [x, k] of s > 0 ? [[28.4, .8], [32, .52], [41.2, .88]] : [[29.6, .6], [38.4, .86], [42, .56]]) trees.push([s * x, WT + .9, -7 + rng.range(-2.5, 1.5), k]);
  // hillside behind, then two rows of houses
  g.set(SURF.STUCCO, '#7d7346'); g.quad([-30, 15, -20], [30, 15, -20], [30, 25.5, -33], [-30, 25.5, -33]);
  const house = (x, w, y, h, z, d, id, tint, chim) => {
    g.set(id, tint).box(x, y - 8, z - d, x + w, y + h, z, { skip: '-z-y' }); g.set(SURF.LIMESTONE, '#cdbfa6'); g.box(x - .15, y + h - .1, z - d, x + w + .15, y + h + .25, z + .35, SK); g.box(x - .3, y + h + .25, z - d, x + w + .3, y + h + .55, z + .6, SK); g.set(SURF.ROOF_TAR, '#777').box(x, y + h + .3, z - d, x + w, y + h + .56, z + .3, { skip: '-z-y+z' });
    const n = Math.max(2, Math.round(w / 2.3)), st = w / n; for (let f = 0; f * 3.3 + 2.6 < h; f++) for (let i = 0; i < n; i++) { const cx = x + (i + .5) * st, cy = y + f * 3.3 + .9; g.set(SURF.WINDOW, '#d9cfbd', { seed: rng.int(0, 255) }); g.quad([cx - .5, cy, z + .012], [cx + .5, cy, z + .012], [cx + .5, cy + 1.75, z + .012], [cx - .5, cy + 1.75, z + .012], { uv: [0, 0, 1, 1] }); g.set(SURF.LIMESTONE, '#d5c8b0'); g.box(cx - .68, cy + 1.75, z, cx + .68, cy + 2.02, z + .12, SK); g.box(cx - .62, cy - .16, z, cx + .62, cy, z + .16, SK); }
    if (h > 9 && rng() < .55) { const tx = x + w * rng.range(.3, .7), tz = z - d * .5, ty = y + h + .5; g.set(SURF.PAINTED_METAL, '#4b4038'); for (const a of [-1, 1]) for (const b of [-1, 1]) beam(g, [tx + a * .7, ty, tz + b * .7], [tx + a * .6, ty + 1.8, tz + b * .6], .12, .12); g.set(SURF.WOOD_PLANK, '#8a6a4c').cyl([tx, ty + 1.8, tz], [tx, ty + 4.4, tz], 1.15, 1.05, 12); g.set(SURF.PAINTED_METAL, '#5d4c3e').cyl([tx, ty + 4.4, tz], [tx, ty + 5.4, tz], 1.25, .04, 12); }
    if (chim) { const cx = x + w * rng.range(.1, .8); g.set(SURF.BRICK_RED, '#b98f7a').box(cx, y + h, z - d * .7, cx + .8, y + h + 1.8, z - d * .7 + .8, SK); }
  };
  const B = [[SURF.BRICK_RED, '#c9a693'], [SURF.BRICK_BROWN, '#e0cdb8'], [SURF.BRICK_TAN, '#dad7d2'], [SURF.LIMESTONE, '#c7baa3'], [SURF.BRICK_RED, '#a9877a'], [SURF.STUCCO, '#c4ad8c']];
  let x = -24.5; while (x < 24) { const w = Math.min(rng.range(6.5, 11), 29.4 - x), h = rng.range(7, 12.5), [id, c] = rng.pick(B); house(x, w - .02, 25, h, -34 - rng() * 1.2, 9, id, c, true); x += w; }
  x = -24; while (x < 20) { const w = Math.min(rng.range(9, 14), 29 - x), h = rng.range(14, 23), [id, c] = rng.pick(B); if (rng() < .85) house(x, w - .4, 27, h, -50 - rng() * 5, 11, id, c, false); x += w + rng.range(0, 1.6); }
  // string lights on the terrace
  g.set(SURF.LIGHT, '#ffcf8a', { emit: 14 }); for (let i = 0; i < 40; i++) { const u = i / 39, X = -18 + u * 36; g.sphere(X, YT + 3.3 - Math.abs(Math.sin(u * Math.PI * 5)) * .7, -1.3, .07, 5, 4); }
  g.set(SURF.PAINTED_METAL, '#2c332f'); for (let i = 0; i <= 5; i++) { const X = -18 + i / 5 * 36; beam(g, [X, YT, -1.3], [X, YT + 3.5, -1.3], .07, .07); }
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
  // name plate under the crown: glowing letters on dark steel
  g.set(SURF.PAINTED_METAL, '#1c2529').box(-5.0, 11.36, -.3, 5.0, 12.48, .1, { skip: '-z' }); g.set(SURF.GOLD, '#ffe0a4', { rough: .06 }); for (const y of [11.4, 12.38]) g.box(-4.94, y, .1, 4.94, y + .06, .13, { skip: '-z' }); g.surf(SURF.SIGN).tint('#ffe0b0').ao(1).emit(2.2); signZ(g, 'tn-cold', 0, 11.92, .115, 8.6, .86);
  // hinge blocks + gear racks at the sides
  for (const s of [-1, 1]) for (const y of [2.4, 6.2]) { const x = s * Math.sqrt(13.95 ** 2 - (y - CY) ** 2); g.set(SURF.PAINTED_METAL, '#3b4448').bevelBox(x - .55, y - .7, .02, x + .55, y + .7, .55, .06); g.set(SURF.STEEL_BRUSHED, '#d5d9db', { rough: -.1 }).cyl([x, y - .95, .3], [x, y + .95, .3], .2, .2, 12); }
  g.surf(SURF.SIGN).tint('#fff').ao(1).emit(0); return g;
}

// rubble buttresses flanking the exit, seen as a silhouette from the tunnel. local z = 0 at S = 1060
export function exitStone(SURF) {
  const g = new GeoBuilder(); const { W, SPRING, CROWN } = TUBE, n = 40;
  const A = tunnelProfile(W, SPRING, CROWN, -.35, n); g.set(SURF.LIMESTONE, '#d4d0c8'); vault(g, A, .4, -1.2);
  g.set(SURF.STEEL_BRUSHED, '#98a0a5'); vault(g, tunnelProfile(W, SPRING, CROWN, -.35, n, .4), .6, .1, { swap: false }); band(g, A, tunnelProfile(W, SPRING, CROWN, -.35, n, .4), .6, 1);
  // rubble in rough courses: every stone its own size, depth and tone, dark joints; the far edge leans back and breaks off in steps
  const rng = makeRng(1060), TONE = ['#5b4c3b', '#6d5a44', '#4a3f33', '#7b674d', '#5f5140', '#54483b'];
  for (const s of [-1, 1]) { const x0 = 13.3, end = y => -10.4 + Math.max(0, y) * .17; g.set(SURF.PLAIN, '#1d1814', { ao: .5 }); const e0 = end(0) + .5, e1 = end(15) + .5; s > 0 ? g.quad([x0, -8, e0], [x0, -8, -1], [x0, 15, -1], [x0, 15, e1]) : g.quad([-x0, -8, -1], [-x0, -8, e0], [-x0, 15, e1], [-x0, 15, -1]);
    for (let y = -1.2; y < 14.6;) { const h = rng.range(.55, 1.15), stop = end(y) + rng.range(-.55, .55); for (let z = -1 + rng.range(-.2, .3); z > stop;) { const w = Math.min(rng.range(.7, 1.9), Math.max(.5, z - stop + .3)), j = rng.range(.08, .42), y1 = y + h * rng.range(.88, 1.02), a = s * (x0 - j), b = s * (x0 + 1.1);
        g.set(IN.ASHLAR, rng.pick(TONE), { seed: rng.int(1, 250), rough: .05 }).bevelBox(Math.min(a, b), y + rng.range(0, .05), z - w + .05, Math.max(a, b), y1, z, rng.range(.05, .13)); z -= w; }
      y += h; }
    g.seed(0); }
  return g;
}
