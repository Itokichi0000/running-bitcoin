// ---------------------------------------------------------------------------
// BUILDKIT — reusable parts for old masonry buildings (tenements, lofts, brownstones).
//
// Everything is modelled in FACADE SPACE:  +x to the right as seen from the street, +y up, +z out of the wall
// (z = 0 is the wall plane, y = 0 the pavement).  Put a facade anywhere with the GeoBuilder matrix stack, see place().
//
// Parts push into an ordinary GeoBuilder `g` (mats.surface). Cloth / foliage / flags go to a second GeoBuilder `c`
// that must be drawn with clothMaterial(ctx) (double sided, wind sway: weight = sticky state set by sway(c, 0..1)).
// Painted wall murals are quads with surface id MURAL + wall id (genesis_mat.js): paint on real brick relief, soft alpha, same draw call.
// Repeated parts are cached prefabs that are append()ed, so a whole block costs a few milliseconds.
// Most parts take `lod` (bool): silhouette-preserving cheap version for chunks > ~170 m away.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { makeRng } from '../util.js';
import { signUV, signAspect } from './signs.js';
import { leafUV } from './streetkit_trees.js';
import { iron, appendSeed, windowSeed, CANYON } from './genesis_mat.js';

const PI = Math.PI, HP = PI / 2;
// --- colour + noise helpers -------------------------------------------------
const _c = new THREE.Color(), RGB = new Map();
export const rgb = c => { let v = RGB.get(c); if (!v) { _c.set(c); const h = _c.getHex(THREE.SRGBColorSpace); v = [h >> 16 & 255, h >> 8 & 255, h & 255]; RGB.set(c, v); } return v; };
export const shadeHex = (c, k) => { const v = rgb(c); return '#' + v.map(x => Math.max(0, Math.min(255, Math.round(x * k))).toString(16).padStart(2, '0')).join(''); };
const h2 = (x, y, s) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2246822519)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise2(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = h2(i, j, s), b = h2(i + 1, j, s), c = h2(i, j + 1, s), d = h2(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }

// --- placement ----------------------------------------------------------------
// side 'L': facade on the left of the line, looking +x; local x grows with S. side 'R': facade on the right looking -x; local x runs
// towards the camera, x = W is the camera end. side 'F': facade faces the camera (+z), local x = world x.
export function place(g, side, x, y, k, W = 0) { g.push().translate(x, y, side === 'R' ? -(k + W) : -k); return side === 'L' ? g.rotateY(HP) : side === 'R' ? g.rotateY(-HP) : g; }

// --- primitives in facade space -------------------------------------------------
// profile [[out, y], ...] bottom -> top, extruded along x
export function extrudeX(g, prof, xa, xb, { capA = false, capB = false, ao } = {}) {
  let v = 0; for (let i = 0; i < prof.length - 1; i++) { const [z0, y0] = prof[i], [z1, y1] = prof[i + 1], l = Math.hypot(z1 - z0, y1 - y0); if (l < 1e-5) continue;
    g.quad([xa, y0, z0], [xb, y0, z0], [xb, y1, z1], [xa, y1, z1], { uv: [xa, v, xb, v + l], ao: ao && [ao[i], ao[i], ao[i + 1], ao[i + 1]] }); v += l; }
  if (capA) capX(g, prof, xa, -1); if (capB) capX(g, prof, xb, 1); return g;
}
export function capX(g, prof, x, dir) { g.push().translate(x, 0, 0).rotateY(dir * HP); const p = prof.map(([z, y]) => [-dir * z, y]); g.shape(p, [], 0, 1); return g.pop(); }
export const rod = (g, a, b, r = .012, seg = 3) => g.cyl(a, b, r, r, seg, { caps: false });
// rectangular bar between two points lying in a plane x = const or z = const (w = thickness)
export function beam(g, a, b, w = .06) { return g.cyl(a, b, w * .7, w * .7, 4, { caps: false }); }
export const sway = (c, w) => { c._ro = Math.max(0, Math.min(255, Math.round(w * 255))); return c; };

// Subdivided wall with weathering. xs, ys sorted; shade(x, y, out) writes out[0] = albedo multiplier, out[1] = ao; hole(i, j) skips cells
const SH = [1, 1];
export function wallGrid(g, xs, ys, z, tint, shade, hole, uo = 0) {
  const B = rgb(tint), nx = xs.length, ny = ys.length, base = g.verts, C = [0, 0, 0], keepC = g._rgb, keepA = g._ao; g._rgb = C;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { SH[0] = SH[1] = 1; shade && shade(xs[i], ys[j], SH, i, j); const m = SH[0]; C[0] = Math.min(255, B[0] * m); C[1] = Math.min(255, B[1] * m); C[2] = Math.min(255, B[2] * m); g._ao = Math.max(0, Math.min(255, SH[1] * 255)); g.v(xs[i], ys[j], z, 0, 0, 1, xs[i] + uo, ys[j]); }
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { if (hole && hole(i, j)) continue; const a = base + j * nx + i; g.tri(a, a + 1, a + nx + 1).tri(a, a + nx + 1, a + nx); }
  g._rgb = keepC; g._ao = keepA; return g;
}
export const span = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)), r = []; for (let i = 0; i <= n; i++) r.push(a + (b - a) * i / n); return r; };
// standard masonry weathering for a wall of height H
export const weather = (H, seed, k = 1) => (x, y, o) => {
  const n = noise2(x * .23, y * .15, seed), n1 = noise2(x * .9, y * .28, seed + 7), top = Math.exp(-(H - y) / 1.1), low = Math.exp(-y / 1.6);
  o[0] = 1 + k * ((n - .5) * .34 + (n1 - .5) * .2 - top * .26 - low * .22); o[1] = 1 - .5 * top - .4 * low;
};

// --- windows ----------------------------------------------------------------------
const cache = new Map(); const memo = (key, f) => { let v = cache.get(key); if (!v) cache.set(key, v = f()); return v; };
// circle through (+-a, 0) with sagitta r: returns {R, c} with centre at y = c
const circ = (a, r) => { const R = (a * a + r * r) / (2 * r); return { R, c: r - R }; };
function arcBand(g, a, y, r, t, z0, z1, n = 6) { // stone band following an arc of half width a, rise r, thickness t, from z0 (wall) to z1 (front)
  const { R, c } = circ(a, r), th = Math.asin(Math.min(1, a / R)) * (r > a * .999 ? 1 : 1), P = i => { const f = -th + 2 * th * i / n, s = Math.sin(f), k = Math.cos(f); return [[R * s, y + c + R * k], [(R + t) * s, y + c + (R + t) * k]]; };
  for (let i = 0; i < n; i++) { const [a0, b0] = P(i), [a1, b1] = P(i + 1);
    g.quad([a0[0], a0[1], z1], [a1[0], a1[1], z1], [b1[0], b1[1], z1], [b0[0], b0[1], z1]);
    g.quad([b0[0], b0[1], z1], [b1[0], b1[1], z1], [b1[0], b1[1], z0], [b0[0], b0[1], z0]);
    g.quad([a0[0], a0[1], z0], [a1[0], a1[1], z0], [a1[0], a1[1], z1], [a0[0], a0[1], z1], { ao: [.4, .4, .8, .8] }); }
  for (const [i, d] of [[0, -1], [n, 1]]) { const [p, q] = P(i); d < 0 ? g.quad([p[0], p[1], z0], [p[0], p[1], z1], [q[0], q[1], z1], [q[0], q[1], z0]) : g.quad([p[0], p[1], z1], [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1]); }
}
function keystone(g, x, y, h, w, z) { const a = w * .36, b = w * .6; g.quad([x - a, y, z], [x + a, y, z], [x + b, y + h, z], [x - b, y + h, z]); g.quad([x - a, y, 0], [x - a, y, z], [x - b, y + h, z], [x - b, y + h, 0]); g.quad([x + a, y, z], [x + a, y, 0], [x + b, y + h, 0], [x + b, y + h, z]); g.quad([x - b, y + h, z], [x + b, y + h, z], [x + b, y + h, 0], [x - b, y + h, 0]); g.quad([x - a, y, 0], [x + a, y, 0], [x + a, y, z], [x - a, y, z]); }

// o: { w, h, rise, depth, wall:{surf,tint}, trim:{surf,tint}, frame, sash:'dh'|'grid'|'case', nx, ny, hood:'lintel'|'key'|'arch'|'shelf'|'pediment'|'soldier'|'splay'|'none', sill:bool, shutters }
// origin: bottom centre of the opening on the wall plane.
export function windowPrefab(o, lod = false) {
  return memo('w' + JSON.stringify(o) + lod, () => {
    const g = new GeoBuilder(), { w, h, rise = 0, depth = .17, wall, trim, frame = '#e8e2d4', hood = 'lintel', sill = true } = o, a = w / 2, H = h + rise, ts = trim.surf, tt = trim.tint;
    const zg = lod ? .012 : -depth;
    // reveals
    if (!lod) { g.set(wall.surf, wall.tint);
      g.quad([-a, 0, 0], [-a, 0, -depth], [-a, h, -depth], [-a, h, 0], { uv: [0, 0, depth, h], ao: [.95, .5, .4, .85] }); g.quad([a, 0, -depth], [a, 0, 0], [a, h, 0], [a, h, -depth], { uv: [0, 0, depth, h], ao: [.5, .95, .85, .4] });
      if (rise > 0) { const { R, c } = circ(a, rise), n = 6, th = Math.asin(Math.min(1, a / R)); for (let i = 0; i < n; i++) { const f0 = -th + 2 * th * i / n, f1 = -th + 2 * th * (i + 1) / n, p = [R * Math.sin(f0), h + c + R * Math.cos(f0)], q = [R * Math.sin(f1), h + c + R * Math.cos(f1)]; g.quad([p[0], p[1], -depth], [q[0], q[1], -depth], [q[0], q[1], 0], [p[0], p[1], 0], { ao: [.25, .25, .6, .6] }); } }
      else g.quad([-a, h, -depth], [a, h, -depth], [a, h, 0], [-a, h, 0], { ao: [.25, .25, .6, .6] });
      g.set(ts, tt).quad([-a, 0, 0], [a, 0, 0], [a, .02, -depth], [-a, .02, -depth], { ao: [.8, .8, .5, .5] }); }
    // sashes
    if (o.sash === 'grid') { // multi-pane loft window: every light is its own WINDOW cell
      const nx = o.nx || 3, ny = o.ny || 2, pw = w / nx, ph = H / ny; g.set(SURF.WINDOW, frame, { ao: .75 });
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { g.seed(i * 0 + (j > ny / 2 ? 3 : 0)); g.quad([-a + i * pw, j * ph, zg], [-a + (i + 1) * pw, j * ph, zg], [-a + (i + 1) * pw, (j + 1) * ph, zg], [-a + i * pw, (j + 1) * ph, zg], { uv: [0, 0, 1, 1] }); }
      if (!lod) { g.set(SURF.PAINTED_METAL, frame, { ao: .7 }); for (let i = 0; i <= nx; i++) { const x = -a + i * pw, t = i === 0 || i === nx ? .05 : .035; g.box(Math.max(-a, x - t), 0, zg, Math.min(a, x + t), H, zg + .06, { skip: '-z,-y,+y' }); } for (let j = 0; j <= ny; j++) { const y = j * ph; g.box(-a, Math.max(0, y - .03), zg, a, Math.min(H, y + .03), zg + .05, { skip: '-z,-x,+x' }); } }
    } else {
      g.set(SURF.WINDOW, frame, { ao: .7, seed: 0 }); const m = H * .5;
      if (lod) g.quad([-a, 0, zg], [a, 0, zg], [a, H, zg], [-a, H, zg], { uv: [0, 0, 1, 1] });
      else { g.quad([-a, 0, zg], [a, 0, zg], [a, m, zg], [-a, m, zg], { uv: [0, 0, 1, .5] }); g.quad([-a, m, zg + .035], [a, m, zg + .035], [a, H, zg + .035], [-a, H, zg + .035], { uv: [0, .5, 1, 1] });
        g.set(SURF.PAINTED_METAL, frame, { ao: .72 }); g.box(-a, m - .03, zg + .02, a, m + .035, zg + .07, { skip: '-z,-x,+x' }); }
    }
    // stone dressings
    const P = lod ? '-z,-y,-x,+x' : '-z'; g.set(ts, tt);
    if (sill) { g.box(-a - .13, -.15, 0, a + .13, 0, .13, { skip: P }); if (!lod && o.sillCorbels) for (const s of [-1, 1]) g.box(s * a - .07, -.3, 0, s * a + .07, -.15, .09, { skip: '-z,+y' }); }
    if (hood === 'lintel' || hood === 'key') { g.box(-a - .16, H, 0, a + .16, H + .27, .055, { skip: P }); if (hood === 'key' && !lod) keystone(g, 0, H - .03, .38, .24, .11); }
    else if (hood === 'shelf') { g.box(-a - .1, H, 0, a + .1, H + .2, .05, { skip: P }); extrudeX(g, [[0, H + .2], [.08, H + .2], [.13, H + .27], [.2, H + .3], [.2, H + .36], [0, H + .4]], -a - .22, a + .22, { capA: !lod, capB: !lod }); if (!lod) for (const s of [-1, 1]) g.box(s * (a + .06) - .06, H - .12, 0, s * (a + .06) + .06, H + .2, .12, { skip: '-z' }); }
    else if (hood === 'pediment') { const y = H + .2; g.box(-a - .12, H, 0, a + .12, y, .06, { skip: P }); extrudeX(g, [[0, y], [.16, y + .04], [.16, y + .1], [0, y + .1]], -a - .22, a + .22, { capA: !lod, capB: !lod });
      g.poly([[-a - .2, y + .1], [a + .2, y + .1], [0, y + .46]], .06, 1); for (const s of [-1, 1]) { const p = [s * (a + .22), y + .1], q = [0, y + .5]; s < 0 ? g.quad([p[0], p[1], .17], [q[0], q[1], .17], [q[0], q[1], 0], [p[0], p[1], 0]).quad([p[0], p[1], .17], [p[0] + .12, p[1], .17], [q[0], q[1] - .08, .17], [q[0], q[1], .17]) : g.quad([q[0], q[1], .17], [p[0], p[1], .17], [p[0], p[1], 0], [q[0], q[1], 0]).quad([p[0] - .12, p[1], .17], [p[0], p[1], .17], [q[0], q[1], .17], [q[0], q[1] - .08, .17]); } }
    else if (hood === 'arch') { if (lod) { g.box(-a - .14, h + rise * .3, 0, a + .14, H + .24, .05, { skip: P }); g.set(wall.surf, wall.tint); } else { arcBand(g, a + .02, h, Math.max(rise, .12), .24, 0, .1, 6); for (const s of [-1, 1]) g.box(s * (a + .13) - .13, h - .16, 0, s * (a + .13) + .13, h + .1, .12, { skip: '-z' }); keystone(g, 0, H - .04, .4, .26, .16); } }
    else if (hood === 'arch2') { if (lod) g.box(-a - .08, H, 0, a + .08, H + .2, .04, { skip: P }); else { arcBand(g, a + .01, h, Math.max(rise, .1), .2, 0, .05, 6); arcBand(g, a + .21, h + .02, Math.max(rise, .1) + .1, .08, 0, .12, 6); } }
    else if (hood === 'soldier') { g.set(wall.surf, shadeHex(wall.tint, .74)); if (rise > 0 && !lod) arcBand(g, a, h, rise, .24, 0, .018, 6); else g.quad([-a - .06, H, .012], [a + .06, H, .012], [a + .06, H + .24, .012], [-a - .06, H + .24, .012], { uv: [0, 0, .24, w] }); }
    else if (hood === 'splay') { g.quad([-a, H, .03], [a, H, .03], [a + .16, H + .3, .03], [-a - .16, H + .3, .03]); g.quad([-a - .16, H + .3, .03], [a + .16, H + .3, .03], [a + .16, H + .3, 0], [-a - .16, H + .3, 0]); if (!lod) keystone(g, 0, H - .02, .36, .24, .08); }
    if (o.shutters && !lod) { g.set(SURF.WOOD_PLANK, o.shutters, { ao: .9 }); for (const s of [-1, 1]) g.box(s * (a + .3) - .25, 0, .01, s * (a + .3) + .25, h, .05, { skip: '-z' }); }
    return g;
  });
}

// Lay out windows from a pattern: letters = window types, blank = flexible pier, no blank = narrow pier. -> [{x, w, t}]
export function layoutBays(W, pattern, win, margin = .75, narrow = .34) {
  const groups = pattern.trim().split(/\s+/), tot = groups.reduce((s, q) => s + [...q].reduce((a, t) => a + win[t].w, 0) + (q.length - 1) * narrow, 0), n = groups.length, gap = n > 1 ? (W - 2 * margin - tot) / (n - 1) : 0, out = []; let x = n > 1 ? margin : (W - tot) / 2;
  for (const q of groups) { for (const t of q) { out.push({ x: x + win[t].w / 2, w: win[t].w, t }); x += win[t].w + narrow; } x += gap - narrow; } return out;
}

// One storey of punched wall between x0..x1, y0..y0+fh with windows `bays` ([{x, t}]) of types `win` (see windowPrefab), sill height sh
// lit = share of lit rooms
export function storey(g, { x0, x1, y0, fh, sh = .8, bays, win, wall, shade, seed = 1, lod = false, uo = 0, onWindow, lit = .25 }) {
  const cuts = [x0, x1], t0 = bays.length ? win[bays[0].t] : null; g.set(wall.surf, wall.tint);
  if (!t0) { if (lod) wallGrid(g, span(x0, x1, 6), [y0, y0 + fh], 0, wall.tint, shade, null, uo); else wallGrid(g, span(x0, x1, 1.7), [y0, y0 + fh * .5, y0 + fh], 0, wall.tint, shade, null, uo); return; }
  if (lod) wallGrid(g, span(x0, x1, 5), [y0, y0 + fh], 0, wall.tint, shade, null, uo);
  else {
    for (const b of bays) { const w = win[b.t].w; cuts.push(b.x - w / 2, b.x + w / 2); } cuts.sort((a, b) => a - b);
    const xs = [cuts[0]]; for (let i = 1; i < cuts.length; i++) { const d = cuts[i] - cuts[i - 1]; if (d < 1e-4) continue; if (d > 2.4 && i % 2) for (let k = 1, n = Math.round(d / 1.5); k < n; k++) xs.push(cuts[i - 1] + d * k / n); xs.push(cuts[i]); }
    const hmax = Math.max(...bays.map(b => win[b.t].h)), rmax = Math.max(...bays.map(b => win[b.t].rise || 0)), ys = [y0]; if (sh > .7) ys.push(y0 + sh - .5); ys.push(y0 + sh, y0 + sh + hmax); if (rmax > 0) ys.push(y0 + sh + hmax + rmax + .06); ys.push(y0 + fh);
    const jS = ys.indexOf(y0 + sh), jH = jS + (rmax > 0 ? 2 : 1), isB = new Uint8Array(xs.length); for (const b of bays) { const i = xs.findIndex(x => Math.abs(x - (b.x - win[b.t].w / 2)) < 1e-4); isB[i] = 1; }
    const sd = (x, y, o, i, j) => { shade && shade(x, y, o, i, j); const edge = isB[i] || (i > 0 && isB[i - 1]); if (edge) { if (j === jS) o[0] *= .76; else if (j === jS - 1) o[0] *= .93; else if (j === jH) { o[0] *= .92; o[1] *= .85; } } };
    wallGrid(g, xs, ys, 0, wall.tint, sd, (i, j) => isB[i] && j >= jS && j < jH, uo);
    // infill above arched or shorter openings
    for (const b of bays) { const q = win[b.t], a = q.w / 2, yT = ys[jH], n = q.rise > 0 ? 6 : 1; if (yT - (y0 + sh + q.h) < .01 && !q.rise) continue; const C = q.rise > 0 ? circ(a, q.rise) : null, yy = x => y0 + sh + q.h + (C ? C.c + Math.sqrt(Math.max(0, C.R * C.R - x * x)) : 0);
      SH[0] = SH[1] = 1; shade && shade(b.x, yT, SH); g.tint(shadeHex(wall.tint, Math.round(SH[0] * 24) / 24)).ao(SH[1] * .9); for (let i = 0; i < n; i++) { const xa = -a + q.w * i / n, xb = -a + q.w * (i + 1) / n; g.quad([b.x + xa, yy(xa), 0], [b.x + xb, yy(xb), 0], [b.x + xb, yT, 0], [b.x + xa, yT, 0], { uv: [0, 0, 1, 1] }); const n0 = g.verts - 4, U = g.U.a; for (let k = 0; k < 4; k++) { const P = [[xa, yy(xa)], [xb, yy(xb)], [xb, yT], [xa, yT]][k]; U[(n0 + k) * 2] = b.x + P[0] + uo; U[(n0 + k) * 2 + 1] = P[1]; } } }
    g.ao(1);
  }
  bays.forEach((b, i) => { const s = h2(i, Math.round(y0 * 10), seed) * 256 | 0; g.push().translate(b.x, y0 + sh, 0); g.append(windowPrefab(win[b.t], lod), null, { seed: appendSeed(windowSeed(h2(i, Math.round(y0 * 7), seed + 11), s / 256, lit)) }); g.pop(); onWindow && onWindow(b, i, y0 + sh, win[b.t], s); });
}

// --- cornices, courses, quoins ------------------------------------------------------
const consolePrefab = (w, h, d, surf, tint) => memo(`br${w},${h},${d},${surf}${tint}`, () => { const g = new GeoBuilder(); g.set(surf, tint); extrudeX(g, [[0, 0], [d * .22, h * .02], [d * .34, h * .14], [d * .26, h * .3], [d * .3, h * .5], [d * .58, h * .68], [d * .96, h * .78], [d, h * .9], [d, h]], -w / 2, w / 2, { capA: true, capB: true, ao: [.5, .7, .8, .75, .75, .8, .85, .8, .5] }); return g; });
// Pressed-metal cornice with frieze, dentils and scroll brackets. y = underside. Returns its height.
export function corniceMetal(g, W, y, { tint = '#4a5a50', surf = SURF.PAINTED_METAL, proj = .85, h = 1.5, step = 1.15, lod = false, pediment = null, seed = 0, dentils = true } = {}) {
  const s = h / 1.5, p = proj / .85, f = (z, yy) => [z * p, y + yy * s]; g.set(surf, tint);
  extrudeX(g, lod ? [f(0, 0), f(.1, .1), f(.05, .22), f(.05, .8), f(.6, .95), f(.62, 1.12), f(.84, 1.36), f(.84, 1.42), f(0, 1.5)] : [f(0, 0), f(.07, 0), f(.07, .08), f(.13, .12), f(.13, .19), f(.05, .22), f(.05, .74), f(.12, .78), f(.12, .84), f(.2, .9), f(.6, .93), f(.6, 1.1), f(.66, 1.12), f(.72, 1.2), f(.82, 1.32), f(.86, 1.34), f(.86, 1.42), f(0, 1.52)], 0, W, { capA: true, capB: true, ao: lod ? undefined : [1, 1, 1, 1, 1, .9, .6, .55, .5, .45, .55, .95, 1, 1, 1, 1, 1, 1] });
  const n = Math.max(2, Math.round(W / step)), sp = (W - .4) / n, B = consolePrefab(.17, .72 * s, .52 * p, surf, tint);
  for (let i = 0; i <= n; i++) { const x = .2 + i * sp; if (lod) { if (i % 2 === 0) g.set(surf, tint).box(x - .1, y + .3 * s, 0, x + .1, y + .93 * s, .45 * p, { skip: '-z,+y' }); } else { g.push().translate(x, y + .2 * s, .04 * p); g.append(B); g.pop(); if (i < n) { g.set(surf, tint, { ao: .7 }); g.box(x + .2, y + .32 * s, .05 * p, x + sp - .2, y + .64 * s, .085 * p, { skip: '-z' }); } } }
  if (dentils && !lod) { g.set(surf, tint, { ao: .7 }); for (let x = .1; x < W - .16; x += .3) g.box(x, y + .79 * s, .12 * p, x + .15, y + .9 * s, .27 * p, { skip: '-z,+y' }); }
  if (pediment) { const c = W / 2, a = pediment.w || 1.3, H = pediment.h || .95, y1 = y + 1.42 * s; g.set(surf, tint); const pts = pediment.arc ? Array.from({ length: 9 }, (_, i) => { const t = PI * i / 8; return [c + Math.cos(t) * a, y1 + .15 + Math.sin(t) * H * .85]; }) : [[c + a, y1 + .2], [c, y1 + H], [c - a, y1 + .2]]; const poly = [[c - a, y1], [c + a, y1], ...pts]; g.push().translate(0, 0, .72 * p); g.shape(poly, [], .1, 1); g.extrudeZ(poly, .1, -.45, { closed: true, flat: true }); g.pop(); }
  return h;
}
// Brick corbel table: stepped courses, little arches, coping
export function corniceBrick(g, W, y, { wall, cope = '#b9ad97', lod = false, h = 1.3, drop = .42, copeSurf = SURF.LIMESTONE } = {}) {
  g.set(wall.surf, wall.tint); const s = h / 1.3; extrudeX(g, [[0, y], [.0, y + .55 * s], [.06, y + .55 * s], [.06, y + .67 * s], [.12, y + .67 * s], [.12, y + .8 * s], [.18, y + .8 * s], [.18, y + 1.15 * s]], 0, W, { capA: true, capB: true, ao: [1, .6, .6, .8, .7, .9, .8, 1] });
  if (!lod) { const n = Math.round(W / .44), d = W / n; for (let i = 0; i < n; i++) { const x = (i + .5) * d; g.set(wall.surf, shadeHex(wall.tint, .92), { ao: .85 }); g.box(x - .1, y + .55 * s - drop, 0, x + .1, y + .56 * s, .1, { skip: '-z' }); g.box(x - .06, y + .55 * s - drop - .1, 0, x + .06, y + .55 * s - drop, .06, { skip: '-z,+y' }); } }
  g.set(copeSurf, cope); extrudeX(g, [[.0, y + 1.15 * s], [.27, y + 1.17 * s], [.27, y + 1.26 * s], [-.4, y + 1.32 * s]], 0, W, { capA: true, capB: true }); return h;
}
// Classical stone cornice with modillions
export function corniceStone(g, W, y, { surf = SURF.LIMESTONE, tint = '#d8cbb2', proj = .7, h = 1.2, lod = false } = {}) {
  const s = h / 1.2, p = proj / .7, f = (z, yy) => [z * p, y + yy * s]; g.set(surf, tint);
  extrudeX(g, [f(0, 0), f(.08, .02), f(.08, .12), f(.14, .18), f(.04, .22), f(.04, .5), f(.12, .54), f(.2, .62), f(.55, .66), f(.55, .84), f(.62, .9), f(.7, 1.04), f(.7, 1.1), f(0, 1.2)], 0, W, { capA: true, capB: true, ao: [1, 1, 1, 1, .8, .55, .5, .45, .6, 1, 1, 1, 1, 1] });
  if (!lod) { g.ao(.75); for (let x = .15; x < W - .2; x += .52) g.box(x, y + .52 * s, .1 * p, x + .22, y + .66 * s, .5 * p, { skip: '-z,+y' }); } return h;
}
export const course = (g, W, y, { surf = SURF.LIMESTONE, tint = '#cfc1a6', h = .22, d = .08, x0 = 0, lod = false } = {}) => { g.set(surf, tint); return extrudeX(g, lod ? [[0, y], [d, y + .01], [d, y + h]] : [[0, y], [d * .5, y + .01], [d * .5, y + h * .4], [d, y + h * .55], [d, y + h * .9], [0, y + h]], x0, W, { capA: true, capB: true }); };
// Quoins on a corner at x (dir: +1 the wall extends to +x of the corner, -1 to -x), wrapping onto the side wall behind (z < 0)
export function quoins(g, x, dir, y0, y1, { surf = SURF.LIMESTONE, tint = '#cfc3ab', lod = false, wrap = true, size = 1 } = {}) {
  g.set(surf, tint); const H = .43 * size; let i = 0; for (let y = y0; y < y1 - .1; y += H, i++) { const l = (i % 2 ? .62 : .38) * size, m = (i % 2 ? .38 : .62) * size, e = .035, t = Math.min(H - .03, y1 - y); g.tint(shadeHex(tint, .9 + .16 * h2(i, 3, 5))); g.box(x - dir * e, y, wrap ? -m : 0, x + dir * l, y + t, e, { skip: (lod ? '-y,+y,-z,' : '-z,') + (wrap ? '' : dir > 0 ? '-x' : '+x') }); }
}
// Iron tie-rod star plates, vents: small things scattered on a side wall
export function ironStars(g, xs, y, z = .02) { g.set(SURF.PAINTED_METAL, '#2c2723'); for (const x of xs) { g.box(x - .16, y - .035, 0, x + .16, y + .035, z + .02, { skip: '-z' }); g.box(x - .035, y - .16, 0, x + .035, y + .16, z + .03, { skip: '-z' }); } }

// --- fire escapes ---------------------------------------------------------------------
// one level: platform top at y = 0, spans x 0..W, z 0..D. up: stairs to the next level (height fh)
// Floors, railings and ladders are see-through quads (iron(), genesis_mat.js); beams, rails and stairs are real. The lod keeps every silhouette line.
function escapeLevel(W, D, fh, tint, style, up, hole, lod) {
  return memo(`fe${W},${D},${fh},${tint},${style},${up},${hole},${lod}`, () => {
    const g = new GeoBuilder(), RH = .95, metal = (ao = 1) => g.set(SURF.PAINTED_METAL, tint, { ao });
    const floor = (x0, x1, z0, z1) => { iron(g, tint, 1, .85).quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], { uv: [x0, z0, x1, z1] }); iron(g, tint, 1, .5).quad([x0, -.03, z0], [x1, -.03, z0], [x1, -.03, z1], [x0, -.03, z1], { uv: [x0, z0, x1, z1] }); };
    if (hole && !lod) { floor(0, W, 0, D - .7); floor(0, W - 3.35, D - .7, D); floor(W - 1.8, W, D - .7, D); } else floor(0, W, 0, D);
    metal(.9).box(0, -.12, D - .045, W, .012, D, { skip: '-z,+y' }); for (const x of [0, W]) g.quad([x, -.1, 0], [x, -.1, D], [x, .012, D], [x, .012, 0]).quad([x, -.1, D], [x, -.1, 0], [x, .012, 0], [x, .012, D]);
    if (!lod) for (const x of W > 4.4 ? [.1, W / 2, W - .1] : [.1, W - .1]) beam(g, [x, -.75, .02], [x, -.09, D - .12], .036);
    // railing: rails and posts are solid, the bars are a panel (style 2 is bellied)
    metal(); for (const x of lod ? [.02, W - .02] : [.02, W / 2, W - .02]) g.box(x - .022, 0, D - .045, x + .022, RH + .03, D, { skip: '-y,+y,-z' }); g.box(0, RH - .03, D - .045, W, RH + .014, D + .01, { skip: '-x,+x' + (lod ? ',-y' : '') }); for (const x of [0, W - .045]) g.box(x, RH - .03, 0, x + .045, RH + .014, D, { skip: '-z,+z,-y' });
    const panel = (a, b, y0, y1, d = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), P = (p, y, o) => [p[0], y, p[1] + o]; iron(g, tint, 0).quad(P(a, y0, d), P(b, y0, d), P(b, y1, d), P(a, y1, d), { uv: [0, y0, L, y1] }).quad(P(b, y0, d), P(a, y0, d), P(a, y1, d), P(b, y1, d), { uv: [L, y0, 0, y1] }); };
    const zf = D - .02; if (style === 2 && !lod) { const q = [[.09, 0], [.34, .1], [.6, .06], [RH, 0]]; for (let i = 0; i < 3; i++) { const [y0, o0] = q[i], [y1, o1] = q[i + 1]; for (const s of [1, -1]) { const A = [0, y0, zf + o0], B = [W, y0, zf + o0], C = [W, y1, zf + o1], E = [0, y1, zf + o1]; iron(g, tint, 0); s > 0 ? g.quad(A, B, C, E, { uv: [0, y0, W, y1] }) : g.quad(B, A, E, C, { uv: [W, y0, 0, y1] }); } } } else panel([0, zf], [W, zf], .09, RH);
    panel([.02, 0], [.02, D], .09, RH); panel([W - .02, 0], [W - .02, D], .09, RH);
    if (style === 1 && !lod) { metal(); const m = Math.round(W / .52); rod(g, [0, RH - .17, zf], [W, RH - .17, zf], .012); for (let i = 0; i < m; i++) { const x = W * i / m, d = W / m; rod(g, [x, RH - .17, zf], [x + d / 2, RH, zf], .009); rod(g, [x + d / 2, RH, zf], [x + d, RH - .17, zf], .009); } }
    if (up) { // stair flight
      const a = .85, run = 2.4, b = a + run, z1 = D - .06, z0 = D - .62, L = Math.hypot(run, fh), nx = -fh / L * .08, ny = run / L * .08; metal();
      for (const z of [z0, z1]) g.quad([a - nx, -ny, z], [b - nx, fh - ny, z], [b + nx, fh + ny, z], [a + nx, ny, z]).quad([b - nx, fh - ny, z], [a - nx, -ny, z], [a + nx, ny, z], [b + nx, fh + ny, z]);
      if (lod) { iron(g, tint, 1, .7).quad([a, 0, z1], [b, fh, z1], [b, fh, z0], [a, 0, z0], { uv: [0, 0, z1 - z0, L] }).quad([a, 0, z0], [b, fh, z0], [b, fh, z1], [a, 0, z1], { uv: [0, 0, z1 - z0, L] }); metal(); }
      else { const N = 12; for (let i = 1; i < N; i++) { const t = i / N, x = a + run * t, y = fh * t; g.ao(.9).quad([x - .11, y, z1], [x + .11, y, z1], [x + .11, y, z0], [x - .11, y, z0]); g.ao(.45).quad([x - .11, y - .02, z0], [x + .11, y - .02, z0], [x + .11, y - .02, z1], [x - .11, y - .02, z1]); } metal(); }
      for (const z of lod ? [z1] : [z0, z1]) rod(g, [a, .86, z], [b, fh + .86, z], .02); for (let i = 0; i <= 4; i++) { if (lod && i % 2) continue; const t = i / 4; rod(g, [a + run * t, fh * t, z1], [a + run * t, fh * t + .86, z1], .011); } }
    return g;
  });
}
// Complete fire escape on a facade: x = left end, W width, levels = platform heights (ascending). ladder: drop ladder down from the first one
export function fireEscape(g, { x, W, levels, D = 1.05, tint = '#2a2826', style = 0, lod = false, roofY = 0, flip = false, ladder = true }) {
  const n = levels.length; levels.forEach((y, i) => { const up = i < n - 1, fh = up ? levels[i + 1] - y : 0, m = (i % 2 === 1) !== flip; g.push().translate(x + (m ? W : 0), y, 0); if (m) g.scale(-1, 1, 1); g.append(escapeLevel(+W.toFixed(2), D, +fh.toFixed(2), tint, style, up, i > 0, lod)); g.pop(); });
  const rail = (x0, z, y0, y1) => { for (const s of [1, -1]) iron(g, tint, 2).quad([x0 - s * .23, y0, z], [x0 + s * .23, y0, z], [x0 + s * .23, y1, z], [x0 - s * .23, y1, z], { uv: [-.23, 0, .23, y1 - y0] }); };
  if (ladder) rail(x + (flip ? W - 1 : 1), D - .12, levels[0] - 2.6, levels[0] + .9);
  if (roofY) { const lx = x + W * .5 + (flip ? -1.2 : 1.2); rail(lx, .16, levels[n - 1], roofY + .9); g.set(SURF.PAINTED_METAL, tint); if (!lod) for (const s of [-.2, .2]) { rod(g, [lx + s, roofY + .9, .16], [lx + s, roofY + 1.1, -.1], .02); rod(g, [lx + s, roofY + 1.1, -.1], [lx + s, roofY + .9, -.45], .02); rod(g, [lx + s, roofY + .9, -.45], [lx + s, roofY, -.5], .02); } }
}

// --- facade furniture --------------------------------------------------------------------
const acPrefab = lod => memo('ac' + lod, () => { const g = new GeoBuilder(); g.set(SURF.PAINTED_METAL, '#c9c4b8'); g.box(-.31, 0, -.12, .31, .42, .34, { skip: '-z' + (lod ? ',-y' : '') }); if (!lod) { g.set(SURF.GRILLE, '#8f8b82', { ao: .8 }).quad([-.27, .04, .345], [.27, .04, .345], [.27, .38, .345], [-.27, .38, .345]); g.set(SURF.PAINTED_METAL, '#3a3733', { ao: .7 }); for (const s of [-.24, .24]) beam(g, [s, -.3, .01], [s, -.01, .3], .025); g.set(SURF.PLAIN, '#d9d5cb').box(-.5, .0, -.14, -.31, .5, -.1, { skip: '-z' }); g.box(.31, 0, -.14, .5, .5, -.1, { skip: '-z' }); } return g; });
export const acUnit = (g, x, y, lod = false, tint) => { g.push().translate(x, y, 0); g.append(acPrefab(lod), null, { tint }); return g.pop(); };
// foliage tuft: a few crossed, alpha-tested leaf cards (goes to the cloth builder). n = density (about n / 6 cards)
export function leaves(c, x, y, z, r, n, rng, tints = ['#6d8a44', '#557538', '#7f8f4a', '#4c6a34'], flat = .7) {
  const k = Math.max(2, Math.round(n / 6)); for (let i = 0; i < k; i++) { const a = rng() * 6.283, el = (rng() - .35) * 1.3, s = r * (1.0 + .45 * rng()), nx = Math.cos(a) * Math.cos(el), ny = Math.sin(el), nz = Math.sin(a) * Math.cos(el), ux = -Math.sin(a), uz = Math.cos(a), wx = -Math.cos(a) * ny, wy = Math.cos(el), wz = -Math.sin(a) * ny; const ox = x + (rng() - .5) * r * .9, oy = y + (rng() - .4) * r * flat, oz = z + (rng() - .5) * r * .9, uv = leafUV(rng.int(0, 3));
    c.set(SURF.LEAF, rng.pick(tints), { ao: .95 }); const v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { sway(c, q > 0 ? .22 : .05); return c.v(ox + (ux * p + wx * q) * s, oy + wy * q * s * .9, oz + (uz * p + wz * q) * s, nx * .5 + ux * p * .5, .7 + q * .4, nz * .5 + uz * p * .5, p > 0 ? uv[2] : uv[0], q > 0 ? uv[3] : uv[1], q > 0 ? 1 : .55); }); c.tri(v[0], v[1], v[2]).tri(v[0], v[2], v[3]); }
}
// Climbing ivy over a wall area in facade space (z = 0 plane): overlapping leaf cards, ragged upper edge. dens = cards per m2
export function ivy(c, x0, x1, y0, y1, rng, dens = 2.6, tints = ['#5f7c3a', '#6f8842', '#4a6a30', '#9a8444', '#b0703c']) { const W = x1 - x0, H = y1 - y0, n = Math.round(W * H * dens), s0 = rng.int(0, 99); for (let i = 0; i < n; i++) { const u = rng(), v = rng(), x = x0 + u * W, side = Math.min(u, 1 - u) * W, top = noise2(x * .7, 3, s0) * .55 + noise2(x * 2.6, 9, s0) * .45; if (v > .2 + top * .85 || side < noise2(v * H * .8, 1, s0) * .8 || noise2(x * 1.1, (y0 + v * H) * .8, s0 + 5) < .3) continue; const y = y0 + v * H, s = .3 + .22 * rng(), a = rng() * 6.283, z = .05 + rng() * .16, ca = Math.cos(a) * s, sa = Math.sin(a) * s, uv = leafUV(rng.int(0, 3)); sway(c.set(SURF.LEAF, rng.pick(tints), { ao: .55 + .4 * rng() }), .04); const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, t]) => c.v(x + ca * p - sa * t, y + sa * p + ca * t, z + t * p * .05 + (ca * p - sa * t) * .15, (ca * p - sa * t) * .9, .35 + (sa * p + ca * t) * .9, 1, p > 0 ? uv[2] : uv[0], t > 0 ? uv[3] : uv[1])); c.tri(q[0], q[1], q[2]).tri(q[0], q[2], q[3]); } }
export function flowerBox(g, c, x, y, w, rng, bloom = ['#e8762a', '#f4f0e6', '#d8432f']) { g.set(SURF.WOOD_PLANK, rng.pick(['#6b4a34', '#3c4a3a', '#8a5a3c'])).box(x - w / 2, y, .14, x + w / 2, y + .2, .36, { skip: '' }); if (!c) return; const n = Math.round(w / .28); for (let i = 0; i < n; i++) { const px = x - w / 2 + (i + .5) * w / n; leaves(c, px, y + .3, .26, .2, 12, rng); leaves(c, px, y + .36, .3, .15, 6, rng, bloom); leaves(c, px, y + .1, .38, .17, 6, rng); } }
export function pot(g, c, x, y, z, s, rng) { g.set(SURF.TERRACOTTA, rng.pick(['#c07a52', '#a9603c', '#d8d0c0', '#5c6a6a'])).cyl([x, y, z], [x, y + .26 * s, z], .1 * s, .15 * s, 8); if (c) leaves(c, x, y + .5 * s, z, .3 * s, 18, rng); }
// Clothes line from (xa, y, za) to (xb, y, zb): sagging rope + garments
export function clothesline(g, c, xa, xb, y, z, rng, { orange = .3, dens = 1, z2 = z } = {}) {
  const L = Math.abs(xb - xa), sag = L * .035, Y = t => y - sag * 4 * t * (1 - t), Z = t => z + (z2 - z) * t; g.set(SURF.FABRIC, '#cfc8b8'); let p = [xa, Y(0), Z(0)]; for (let i = 1; i <= 6; i++) { const t = i / 6, q = [xa + (xb - xa) * t, Y(t), Z(t)]; rod(g, p, q, .007); p = q; }
  let u = .18 + rng() * .2; while (u < L - .7) { if (rng() > dens) { u += .5 + rng() * .8; continue; } const k = rng(), col = rng() < orange ? rng.pick(['#e8842a', '#d96f1e', '#e09a55']) : rng.pick(['#f3efe6', '#ece7db', '#f7f5ef', '#f3efe6', '#e9e4da', '#cfdbe4', '#b9c9d8', '#e7d9c0', '#d8d3c8', '#a8453a', '#53697c', '#8f9a86']); const w = k < .32 ? .55 : k < .55 ? 1 + rng() * .5 : k < .75 ? .36 : .62; const t = (u + w / 2) / L; garment(c, xa + (xb - xa) * t, Y(t), Z(t), w, k < .32 ? 'shirt' : k < .55 ? 'sheet' : k < .75 ? 'pants' : 'towel', col, rng); u += w + .06 + rng() * .28; }
}
function garment(c, x, y, z, w, kind, col, rng) {
  const ph = rng() * 6.28, bend = (xx, yy) => z + .03 * Math.sin(xx * 9 + ph) + .045 * Math.sin(yy * 5 + ph * 1.7) * (-yy); c.set(SURF.FABRIC, col, { ao: .95, seed: rng.int(0, 255) });
  const strip = rows => { let prev = null; for (const [yy, a, b] of rows) { const r = []; for (let i = 0; i <= 3; i++) { const xx = a + (b - a) * i / 3; sway(c, Math.min(1, -yy * .55)); r.push(c.v(x + xx, y + yy, bend(xx, yy), .25 * Math.cos(xx * 9 + ph), .05, 1, xx, yy)); } if (prev) for (let i = 0; i < 3; i++) c.tri(prev[i], r[i], r[i + 1]).tri(prev[i], r[i + 1], prev[i + 1]); prev = r; } };
  const a = w / 2; if (kind === 'shirt') { strip([[.02, -a * .55, a * .55], [-.12, -a * .62, a * .62], [-.42, -a * .56, a * .56], [-.78, -a * .6, a * .6]]); for (const s of [-1, 1]) { const q = [[s * a * .55, .02], [s * a * 1.12, -.26], [s * a * .86, -.4], [s * a * .56, -.2]]; sway(c, .15); const v = q.map(([xx, yy]) => c.v(x + xx, y + yy, bend(xx, yy), 0, 0, 1, xx, yy)); s > 0 ? c.tri(v[0], v[2], v[1]).tri(v[0], v[3], v[2]) : c.tri(v[0], v[1], v[2]).tri(v[0], v[2], v[3]); } }
  else if (kind === 'pants') { strip([[.02, -a, a], [-.3, -a * 1.02, a * 1.02]]); strip([[-.3, -a * 1.02, -a * .04], [-.62, -a, -a * .16], [-.98, -a * .96, -a * .2]]); strip([[-.3, a * .04, a * 1.02], [-.62, a * .16, a], [-.98, a * .2, a * .96]]); }
  else { const h = kind === 'sheet' ? 1.15 + rng() * .4 : .7 + rng() * .25; if (rng() < .35) { const c2 = shadeHex(col, .72), nb = 6; for (let i = 0; i < nb; i++) { c.tint(i % 2 ? c2 : col); strip([[.02 - h * i / nb, -a, a], [.02 - h * (i + 1) / nb, -a, a]]); } } else strip([[.02, -a, a], [-h * .33, -a, a], [-h * .66, -a * .99, a * .99], [-h, -a * 1.01, a * .98]]); }
}
// Flag on a raked pole: pole foot on the wall at (x, y), out/up length L, angle a. The cloth hangs from the pole in the plane x = const
export function flag(g, c, x, y, { L = 3.2, a = .9, w = 2.5, h = 1.66, sign, lod = false }) {
  const dz = Math.cos(a), dy = Math.sin(a); g.set(SURF.PAINTED_METAL, '#d9d2c2').cyl([x, y, 0], [x, y + dy * L, dz * L], .028, .02, 5, { caps: false }); g.set(SURF.GOLD, '#ffd27a').sphere(x, y + dy * L, dz * L, .06, 6, 4); g.set(SURF.PAINTED_METAL, '#3a3632').box(x - .07, y - .12, 0, x + .07, y + .12, .1, { skip: '-z' });
  const nu = lod ? 3 : 9, nv = lod ? 2 : 5, uv = signUV(sign), row = []; c.set(SURF.SIGN, '#fff', { ao: .95, seed: Math.round(x * 31 + y * 17) }); // u along the pole from the tip inwards, v hangs down
  for (let j = 0; j <= nv; j++) { const r = []; for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, t = L - .06 - u * w; const fold = Math.sin(u * 9 + v * 1.4) * .09 * (.25 + v), droop = v * h * (1 - .1 * u), pull = v * .28 * (1 - u); sway(c, .12 + v * .5); r.push(c.v(x + fold, y + dy * t - droop, dz * t - pull + v * .1, -1, 0, .25 * Math.cos(u * 9), uv[0] + (uv[2] - uv[0]) * u, uv[3] + (uv[1] - uv[3]) * v)); } row.push(r); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) c.tri(row[j][i], row[j + 1][i], row[j + 1][i + 1]).tri(row[j][i], row[j + 1][i + 1], row[j][i + 1]);
}
export function drainPipe(g, x, y0, y1, { tint = '#4b4540', r = .06, z = .1, lod = false, head = true } = {}) { g.set(SURF.PAINTED_METAL, tint).cyl([x, y0, z], [x, y1, z], r, r, lod ? 4 : 7, { caps: false }); if (lod) return; for (let y = y0 + 1; y < y1; y += 2.4) g.box(x - r - .03, y, 0, x + r + .03, y + .07, z + r + .02, { skip: '-z' }); if (head) g.box(x - .15, y1 - .02, .0, x + .15, y1 + .24, .24, { skip: '-z' }); }
// Vertical blade sign, perpendicular to the wall. near: which x side faces the camera (-1 for side 'L', +1 for 'R')
export function blade(g, x, y, { sign, h = 4.2, w = h * signAspect(sign), z = .3, t = .22, frame = '#2b2623', emit = 1.9, near = -1, lod = false }) {
  const uv = signUV(sign), X = t / 2; g.set(SURF.PAINTED_METAL, frame).box(x - X, y, z, x + X, y + h, z + w); for (const s of [-1, 1]) { if (lod && s !== near) continue; const q = x + s * (X + .008), a = z + .02, b = z + w - .02, y0 = y + .02, y1 = y + h - .02; g.set(SURF.SIGN, '#fff', { emit }); s > 0 ? g.quad([q, y0, b], [q, y0, a], [q, y1, a], [q, y1, b], { uv }) : g.quad([q, y0, a], [q, y0, b], [q, y1, b], [q, y1, a], { uv }); }
  g.set(SURF.PAINTED_METAL, '#2b2826'); for (const yy of [y + h * .12, y + h * .86]) g.box(x - .03, yy, 0, x + .03, yy + .06, z + .02, { skip: '-z' }); if (!lod) rod(g, [x, y + h + .75, 0], [x, y + h, z + w * .8], .012);
}

// --- shopfronts ------------------------------------------------------------------------------
// o: { x0, x1, y0, h, sign, signTint, emit, trim, light, awning:[c1, c2] | null, lamps, seed, lod, bulk }
export function shopfront(g, o) {
  const { x0, x1, y0, h, sign, trim = '#2f3a34', light = '#ffd9a0', awning, lod = false, seed = 1, signTint = '#fff', emit = .35, panes = Math.max(1, Math.round((x1 - x0) / 2.3)), bandH = .72, sideWin = .22 } = o, W = x1 - x0, yb = y0 + h - bandH - .18, dep = .32, surf = o.trimSurf ?? SURF.PAINTED_METAL;
  // glass (recessed), bulkhead, mullions
  const gx0 = x0 + sideWin, gx1 = x1 - sideWin, pw = (gx1 - gx0) / panes, z = lod ? .02 : -dep, y1 = y0 + .55; const rng = makeRng(seed + 5);
  for (let i = 0; i < panes; i++) { g.set(SURF.SHOPFRONT, light, { ao: .6, seed: rng.int(0, 255) }).quad([gx0 + i * pw + .03, y1, z], [gx0 + (i + 1) * pw - .03, y1, z], [gx0 + (i + 1) * pw - .03, yb, z], [gx0 + i * pw + .03, yb, z], { uv: [0, 0, 1, 1] }); }
  g.set(surf, trim, { ao: .75 }); g.quad([gx0, y0, z], [gx1, y0, z], [gx1, y1, z + .001], [gx0, y1, z + .001], { ao: [.4, .4, .8, .8] });
  if (!lod) { g.quad([gx0, y0, 0], [gx1, y0, 0], [gx1, y0, -dep], [gx0, y0, -dep], { ao: .5 }); g.quad([gx0, y0, -dep], [gx0, y0, 0], [gx0, yb, 0], [gx0, yb, -dep], { ao: [.3, .7, .6, .25] }); g.quad([gx1, y0, 0], [gx1, y0, -dep], [gx1, yb, -dep], [gx1, yb, 0], { ao: [.7, .3, .25, .6] }); g.quad([gx0, yb, -dep], [gx1, yb, -dep], [gx1, yb, 0], [gx0, yb, 0], { ao: [.3, .3, .6, .6] }); for (let i = 0; i <= panes; i++) { const x = gx0 + i * pw; g.box(x - .04, y1, -dep, x + .04, yb, -dep + .08, { skip: '-z' }); } g.box(gx0, yb - .62, -dep, gx1, yb - .56, -dep + .07, { skip: '-z' }); }
  g.set(surf, trim); for (const [a, b] of [[x0, gx0], [gx1, x1]]) { g.box(a, y0, 0, b, yb, .1, { skip: '-z' }); if (!lod) { g.box(a - .02, y0, 0, b + .02, y0 + .35, .14, { skip: '-z' }); g.box(a - .02, yb - .22, 0, b + .02, yb, .15, { skip: '-z' }); } }
  // sign band + small cornice
  g.box(x0, yb, 0, x1, yb + bandH, .13, { skip: '-z' }); extrudeX(g, [[.0, yb + bandH], [.17, yb + bandH], [.2, yb + bandH + .07], [.32, yb + bandH + .12], [.32, yb + bandH + .18], [0, yb + bandH + .24]], x0 - .05, x1 + .05, { capA: true, capB: true });
  if (sign) { const asp = signAspect(sign), sh = bandH - .1, sw = Math.min(W - .3, sh * asp), c = (x0 + x1) / 2, hh = sw / asp; g.set(SURF.SIGN, signTint, { emit }).quad([c - sw / 2, yb + bandH / 2 - hh / 2, .14], [c + sw / 2, yb + bandH / 2 - hh / 2, .14], [c + sw / 2, yb + bandH / 2 + hh / 2, .14], [c - sw / 2, yb + bandH / 2 + hh / 2, .14], { uv: signUV(sign) }); }
  if (awning) awningPart(g, x0 + .1, x1 - .1, yb - .04, o.awnOut ?? 1.15, .62, awning, lod);
  if (o.lamps && !lod) { const n = Math.max(2, Math.round(W / 1.9)); for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * W / n, y = yb + bandH + .2; g.set(SURF.PAINTED_METAL, '#26221f'); g.tube([[x, y, .1], [x, y + .28, .25], [x, y + .3, .45], [x, y + .16, .56]], .014, 4); g.cyl([x, y + .03, .58], [x, y + .17, .55], .13, .03, 8, { caps: false }); g.set(SURF.LIGHT, '#ffdca8', { emit: 14 }).cyl([x, y + .04, .578], [x, y + .06, .575], .07, .05, 6); } }
}
export function awningPart(g, x0, x1, y, out, drop, cols, lod) {
  const n = lod ? 4 : Math.max(4, Math.round((x1 - x0) / .32)), d = (x1 - x0) / n, z1 = out, y1 = y - drop, val = .24; for (let i = 0; i < n; i++) { const a = x0 + i * d, b = a + d; g.set(SURF.FABRIC, cols[i % cols.length]); g.quad([a, y1, z1], [b, y1, z1], [b, y, .12], [a, y, .12], { ao: [1, 1, .75, .75] }); g.ao(.55).quad([a, y, .11], [b, y, .11], [b, y1 - .01, z1 - .01], [a, y1 - .01, z1 - .01]); g.ao(1);
    if (lod) g.quad([a, y1 - val, z1], [b, y1 - val, z1], [b, y1, z1], [a, y1, z1]); else { const m = (a + b) / 2; g.push().translate(0, 0, z1); g.poly([[a, y1 - val * .7], [a + d * .2, y1 - val * .92], [m, y1 - val], [b - d * .2, y1 - val * .92], [b, y1 - val * .7], [b, y1], [a, y1]], 0, 1); g.pop(); } }
  g.set(SURF.FABRIC, cols[0], { ao: .85 }); for (const [x, s] of [[x0, -1], [x1, 1]]) { g.push().translate(x, 0, 0).rotateY(s * HP); g.poly(s > 0 ? [[-z1, y1 - val * .6], [-z1 + .001, y1 - val * .6], [-.12, y1 - val * .6], [-.12, y], [-z1, y1]] : [[.12, y1 - val * .6], [z1, y1 - val * .6], [z1, y1], [.12, y]], 0, 1); g.pop(); }
}

// --- roofs ---------------------------------------------------------------------------------------
// Wooden water tower standing at (x, y, z); s = scale
const towerPrefab = (lod, v) => memo('wt' + lod + v, () => {
  const g = new GeoBuilder(), seg = lod ? 9 : 20, R = 1.75, y0 = 2.9, H = 3.3, rng = makeRng(v + 77), wood = ['#8a6a4d', '#6f5a48', '#9a7a58'][v % 3];
  // staves: one tinted facet per board
  for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832, b = (i + 1) / seg * 6.2832, r1 = R * .965; g.set(SURF.WOOD_PLANK, shadeHex(wood, .78 + .4 * rng())); const P = (t, r, y) => [Math.cos(t) * r, y, -Math.sin(t) * r]; g.quad(P(a, R, y0), P(b, R, y0), P(b, r1, y0 + H), P(a, r1, y0 + H), { uv: [i * .4, 0, i * .4 + .5, H], ao: [.75, .75, .7, .7] }); }
  g.set(SURF.PAINTED_METAL, '#2d2723'); if (!lod) for (const f of [.04, .16, .29, .44, .61, .8, .95]) { const r = R - .035 * R * f + .012; for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832, b = (i + 1) / seg * 6.2832, y = y0 + H * f; g.quad([Math.cos(a) * r, y, -Math.sin(a) * r], [Math.cos(b) * r, y, -Math.sin(b) * r], [Math.cos(b) * r, y + .045, -Math.sin(b) * r], [Math.cos(a) * r, y + .045, -Math.sin(a) * r]); } }
  g.set(SURF.ROOF_TAR, ['#7a6250', '#5d5a56', '#74503c'][v % 3]); for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832, b = (i + 1) / seg * 6.2832, r = R + .22; g.tint(shadeHex(['#a5805f', '#77736c', '#98694c'][v % 3], .85 + .3 * rng())); const m0 = g.v(Math.cos(a) * r, y0 + H - .08, -Math.sin(a) * r, Math.cos(a), .9, -Math.sin(a), i * .5, 0), m1 = g.v(Math.cos(b) * r, y0 + H - .08, -Math.sin(b) * r, Math.cos(b), .9, -Math.sin(b), i * .5 + .5, 0), m2 = g.v(0, y0 + H + 1.35, 0, Math.cos(a), .9, -Math.sin(a), i * .5 + .25, 2); g.tri(m0, m1, m2); }
  g.set(SURF.PAINTED_METAL, '#4a4038').cyl([0, y0 + H + 1.25, 0], [0, y0 + H + 1.6, 0], .06, .02, 5); g.set(SURF.WOOD_PLANK, '#5a4636', { ao: .5 }); g.cyl([0, y0 - .16, 0], [0, y0, 0], R + .1, R + .1, seg);
  g.set(SURF.PAINTED_METAL, '#3b332d'); const L = 1.15, leg = [[-L, -L], [L, -L], [L, L], [-L, L]]; for (let i = 0; i < 4; i++) { const [a, b] = leg[i], [p, q] = leg[(i + 1) % 4]; g.box(a - .07, 0, b - .07, a + .07, y0 - .14, b + .07, { skip: '-y,+y' }); beam(g, [a, y0 - .3, b], [p, y0 - .3, q], .08); if (!lod) { beam(g, [a, .2, b], [p, y0 - .4, q], .035); beam(g, [a, y0 - .4, b], [p, .2, q], .035); beam(g, [a, y0 * .5, b], [p, y0 * .5, q], .05); } }
  if (!lod) { g.set(SURF.PAINTED_METAL, '#2f2925').cyl([.3, 0, .2], [.3, y0, .2], .09, .09, 6, { caps: false }); for (const s of [-.18, .18]) rod(g, [R * .99 + .12, .1, s], [R * .97 + .1, y0 + H + .1, s], .018); for (let y = .4; y < y0 + H; y += .36) rod(g, [R + .11, y, -.18], [R + .11, y, .18], .012); }
  return g;
});
export const waterTower = (g, x, y, z, s = 1, v = 0, lod = false) => { g.push().translate(x, y, z).rotateY(v * 1.3).scale(s); g.append(towerPrefab(lod, v % 3)); return g.pop(); };
export function chimney(g, x, y, z, { w = .9, d = .7, h = 2.2, pots = 2, wall = { surf: SURF.BRICK_RED, tint: '#a08070' }, lod = false } = {}) {
  g.set(wall.surf, shadeHex(wall.tint, .82)).box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, { skip: '-y,+y' }); g.set(SURF.CONCRETE, '#8f877a').box(x - w / 2 - .07, y + h, z - d / 2 - .07, x + w / 2 + .07, y + h + .12, z + d / 2 + .07); if (lod) return;
  for (let i = 0; i < pots; i++) { const px = x - w / 2 + (i + .5) * w / pots; g.set(SURF.TERRACOTTA, '#b06a48').cyl([px, y + h + .12, z], [px, y + h + .62, z], .13, .1, 8, { caps: false }); }
}
export function bulkhead(g, x, y, z, { w = 2.6, d = 3.2, h = 2.4, tint = '#8a7a6c', surf = SURF.STUCCO, lod = false } = {}) { // stair house with a sloped roof
  g.set(surf, tint).box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, { skip: '-y' }); g.set(SURF.ROOF_TAR, '#6c665f').box(x - w / 2 - .08, y + h, z - d / 2 - .08, x + w / 2 + .08, y + h + .1, z + d / 2 + .08, { skip: '-y' }); if (!lod) { g.set(SURF.PAINTED_METAL, '#4c4038').box(x - .45, y, z + d / 2, x + .45, y + 2, z + d / 2 + .03, { skip: '-z' }); g.box(x + w / 2, y, z - .45, x + w / 2 + .03, y + 2, z + .45, { skip: '-x' }); } }
export function antenna(g, x, y, z, h = 2.6, v = 0) { g.set(SURF.PAINTED_METAL, '#8a8580'); rod(g, [x, y, z], [x, y + h, z], .022, 4); const c = Math.cos(v), s = Math.sin(v); rod(g, [x - c * .8, y + h - .15, z - s * .8], [x + c * .8, y + h - .15, z + s * .8], .013); for (let i = -4; i <= 4; i++) { const t = i * .18, l = .42 - .03 * (i + 4); rod(g, [x + c * t - s * l, y + h - .15, z + s * t + c * l], [x + c * t + s * l, y + h - .15, z + s * t - c * l], .008); } }
export function dish(g, x, y, z, a = 0) { g.set(SURF.PAINTED_METAL, '#c9c6bf'); rod(g, [x, y, z], [x, y + .7, z], .025, 4); g.push().translate(x, y + .8, z).rotateY(a).rotateX(-.5); g.push().rotateX(HP); g.lathe([[0, 0], [.2, .03], [.36, .1], [.44, .17]], 10); g.lathe([[.44, .175], [.36, .105], [.2, .035], [0, .005]], 10); g.pop(); rod(g, [0, -.3, .1], [0, 0, .42], .01); g.pop(); }
export function roofVent(g, x, y, z, k = 0) { g.set(SURF.PAINTED_METAL, '#8d8a84'); if (k === 0) { g.cyl([x, y, z], [x, y + .7, z], .14, .14, 8, { caps: false }); g.cyl([x, y + .75, z], [x, y + .95, z], .26, .06, 8); } else if (k === 1) { g.cyl([x, y, z], [x, y + .5, z], .16, .16, 8, { caps: false }); g.sphere(x, y + .72, z, .26, 10, 6); } else { g.box(x - .6, y + .15, z - .5, x + .6, y + 1.05, z + .5, { skip: '-y' }); g.set(SURF.GRILLE, '#77736c').quad([x - .55, y + .25, z + .505], [x + .55, y + .25, z + .505], [x + .55, y + .95, z + .505], [x - .55, y + .95, z + .505]); g.set(SURF.DARK_GLASS, '#222').cyl([x, y + 1.05, z], [x, y + 1.08, z], .36, .36, 12); } }
// Billboard on a steel trestle. Origin: bottom centre, faces +z
export function billboard(g, x, y, z, w, h, sign, { emit = .12, legs = 2.2, lod = false, frame = '#3a342f' } = {}) {
  const uv = signUV(sign); g.set(SURF.PAINTED_METAL, frame).box(x - w / 2 - .12, y + legs - .12, z - .12, x + w / 2 + .12, y + legs + h + .12, z); g.set(SURF.SIGN, '#fff', { emit }).quad([x - w / 2, y + legs, z + .012], [x + w / 2, y + legs, z + .012], [x + w / 2, y + legs + h, z + .012], [x - w / 2, y + legs + h, z + .012], { uv });
  g.set(SURF.PAINTED_METAL, '#2f2a27'); const n = Math.max(2, Math.round(w / 2.4)); for (let i = 0; i <= n; i++) { const px = x - w / 2 + i * w / n; g.box(px - .06, y, z - .2, px + .06, y + legs + h, z - .1, { skip: '-y' }); if (!lod) { beam(g, [px, y, z - 2.2], [px, y + legs + h * .7, z - .2], .07); beam(g, [px, y + legs, z - .2], [px, y + legs * .4, z - 1.7], .05); if (i < n) { beam(g, [px, y, z - .15], [px + w / n, y + legs, z - .15], .05); beam(g, [px + w / n, y, z - .15], [px, y + legs, z - .15], .05); } } }
  if (!lod) { g.box(x - w / 2, y + legs - .32, z + .02, x + w / 2, y + legs - .27, z + .75); for (let i = 0; i < n * 2; i++) { const px = x - w / 2 + (i + .5) * w / n / 2; rod(g, [px, y + legs - .28, z + .7], [px, y + legs - .1, z + .9], .015); g.set(SURF.LIGHT, '#ffe2b0', { emit: 16 }).box(px - .12, y + legs - .12, z + .86, px + .12, y + legs - .06, z + .96); g.set(SURF.PAINTED_METAL, '#2f2a27'); } }
}
// Sagging string of warm bulbs between two points
export function stringLights(g, a, b, { sag = .5, step = .6, emit = 34, tint = '#ffcf87', lod = false } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.round(L / step)), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; g.set(SURF.RUBBER, '#2a2522'); if (!lod) { let p = at(0); for (let i = 1; i <= n; i += 2) { const q = at(Math.min(1, i / n)); rod(g, p, q, .009); p = q; } }
  g.set(SURF.LIGHT, tint, { emit }); for (let i = 0; i < n; i += lod ? 2 : 1) { const [x, y, z] = at((i + .5) / n), r = lod ? .11 : .065, k = y - .07, base = g.verts; for (const [dx, dy, dz] of [[r, 0, 0], [0, 0, -r], [-r, 0, 0], [0, 0, r], [0, r, 0], [0, -r * 1.4, 0]]) g.v(x + dx, k + dy, z + dz, dx, dy, dz, 0, 0); for (let q = 0; q < 4; q++) g.tri(base + q, base + (q + 1) % 4, base + 4).tri(base + (q + 1) % 4, base + q, base + 5); }
}
// Flat roof with gravel/tar, parapet back faces and coping. Local facade space: x 0..W, z 0..-D at height y; ph = parapet height
export function flatRoof(g, W, D, y, ph, wall, { cope = '#a59a86', tint = '#8c867d' } = {}) {
  g.set(SURF.ROOF_TAR, tint); wallGridFloor(g, W, D, y); g.set(wall.surf, shadeHex(wall.tint, .8), { ao: .8 }); g.quad([W, y, -.3], [0, y, -.3], [0, y + ph, -.3], [W, y + ph, -.3], { ao: [.5, .5, 1, 1] }); g.quad([.28, y, -.3], [.28, y, -D], [.28, y + ph, -D], [.28, y + ph, -.3], { ao: [.5, .5, 1, 1] }); g.quad([W - .28, y, -D], [W - .28, y, -.3], [W - .28, y + ph, -.3], [W - .28, y + ph, -D], { ao: [.5, .5, 1, 1] }); g.quad([0, y, -D + .28], [W, y, -D + .28], [W, y + ph, -D + .28], [0, y + ph, -D + .28], { ao: [.5, .5, 1, 1] });
  g.set(SURF.CONCRETE, cope); const t = y + ph; g.box(-.05, t, -.34, W + .05, t + .1, .05); g.box(-.05, t, -D, .34, t + .1, -.34); g.box(W - .34, t, -D, W + .05, t + .1, -.34); g.box(0, t, -D - .05, W, t + .1, -D + .34);
}
function wallGridFloor(g, W, D, y) { const B = g._rgb.slice(), nx = Math.max(1, Math.round(W / 2)), nz = Math.max(1, Math.round(D / 2)), base = g.verts, C = [0, 0, 0]; g._rgb = C; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = W * i / nx, z = -D * j / nz, k = .75 + .5 * noise2(x * .4, z * .4, 5), e = i === 0 || j === 0 || i === nx || j === nz ? .6 : 1; C[0] = Math.min(255, B[0] * k); C[1] = Math.min(255, B[1] * k); C[2] = Math.min(255, B[2] * k); g._ao = 255 * e; g.v(x, y, z, 0, 1, 0, x, -z); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i; g.tri(a, a + 1, a + nx + 2).tri(a, a + nx + 2, a + nx + 1); } g._rgb = B; g._ao = 255; }

// Projecting pressed-metal bay (oriel) running over several storeys. x = centre, floors [{y, h}]
export function orielBay(g, x, floors, { w = 2.7, front = 1.6, out = .8, tint = '#5d7a6c', frame = '#d9d2c0', lod = false, seed = 0, surf = SURF.PAINTED_METAL } = {}) {
  const P = [[-w / 2, 0], [-front / 2, out], [front / 2, out], [w / 2, 0]], y0 = floors[0].y - .25, last = floors[floors.length - 1], y1 = last.y + last.h - .2; const rng = makeRng(seed + 3);
  for (let i = 0; i < 3; i++) { const [xa, za] = P[i], [xb, zb] = P[i + 1], L = Math.hypot(xb - xa, zb - za), an = Math.atan2(-(zb - za), xb - xa); g.push().translate(x + xa, 0, za).rotateY(an);
    for (const f of floors) { const ww = L - .34, wh = 1.95, ys = f.y + .7; g.set(surf, tint, { ao: .95 }); g.quad([0, f.y - .25, 0], [L, f.y - .25, 0], [L, ys, 0], [0, ys, 0]); g.quad([0, ys + wh, 0], [L, ys + wh, 0], [L, f.y + f.h - .25, 0], [0, f.y + f.h - .25, 0]); g.quad([0, ys, 0], [.17, ys, 0], [.17, ys + wh, 0], [0, ys + wh, 0]); g.quad([L - .17, ys, 0], [L, ys, 0], [L, ys + wh, 0], [L - .17, ys + wh, 0]);
      g.push().translate(L / 2, ys, 0); g.append(windowPrefab({ w: +ww.toFixed(2), h: wh, depth: .08, wall: { surf, tint }, trim: { surf, tint }, frame, hood: 'none', sill: false }, lod), null, { seed: rng.int(0, 255) }); g.pop();
      if (!lod) { g.set(surf, tint, { ao: .9 }); g.box(.2, f.y - .02, 0, L - .2, f.y + .5, .035, { skip: '-z' }); extrudeX(g, [[0, ys - .12], [.06, ys - .1], [.06, ys - .03], [0, ys]], 0, L); extrudeX(g, [[0, ys + wh + .1], [.05, ys + wh + .14], [.1, ys + wh + .24], [.1, ys + wh + .3], [0, ys + wh + .34]], 0, L); } }
    g.pop(); }
  g.set(surf, tint); g.push().translate(x, 0, 0); const pl = P.map(([a, b]) => [a, b]); // cap, tapered foot
  const cap = (y, k, up) => { const r = pl.map(([a, b]) => [a * k, y, b * k]); up ? g.quad(r[0], r[1], r[2], r[3]) : g.quad(r[3], r[2], r[1], r[0], { ao: [.4, .7, .7, .4] }); }; for (let i = 0; i < 3; i++) { const a = pl[i], b = pl[i + 1]; g.quad([a[0], y1, a[1]], [b[0], y1, b[1]], [b[0] * 1.12, y1 + .35, b[1] * 1.16], [a[0] * 1.12, y1 + .35, a[1] * 1.16]); g.quad([a[0] * .62, y0 - .6, a[1] * .2], [b[0] * .62, y0 - .6, b[1] * .2], [b[0], y0, b[1]], [a[0], y0, a[1]], { ao: [.5, .5, .85, .85] }); } cap(y1 + .35, 1.13, true); g.pop();
}
// Engaged iron column / pilaster
export function column(g, x, y0, y1, r, { surf = SURF.PAINTED_METAL, tint = '#d8cdb6', lod = false } = {}) { g.set(surf, tint); if (lod) { g.box(x - r, y0, 0, x + r, y1, r * 1.1, { skip: '-z,-y,+y' }); return; } const h = y1 - y0; g.box(x - r * 1.35, y0, 0, x + r * 1.35, y0 + .28, r * 1.5, { skip: '-z' }); g.box(x - r * 1.4, y1 - .16, 0, x + r * 1.4, y1, r * 1.6, { skip: '-z' }); g.push().translate(x, y0, r * .3); g.lathe([[r * 1.2, .28], [r * 1.2, .34], [r, .42], [r * .86, h - .5], [r, h - .48], [r * .9, h - .42], [r * 1.3, h - .16]], 10); g.pop(); }

// --- materials ----------------------------------------------------------------------------------------
export function clothMaterial(ctx) {
  return ctx.mats.cloth ||= ctx.mats.make({ name: 'cloth', side: THREE.DoubleSide, fragmentPars: CANYON,
    vertexDeform: /* glsl */`float w = aMat.z/255.; float ph = position.x*.8+position.z*1.1+aMat.w*.4;
      if (aMat.x > 42.5 && aMat.x < 43.5) {                                  // flag: w grows from the hoist; a wave runs down the cloth, gusts lift it
        float g0 = sin(uTime*.63+aMat.w*.37), g1 = .62+.38*g0, q = position.y*3.1-position.x*1.7+uTime*(4.6+.4*g0)+aMat.w*.7, q2 = position.y*6.3+position.x*3.+uTime*7.3;
        float A = w*.21*g1, B = w*w*.05; float d = A*sin(q)+B*sin(q2)+w*w*(.40*g0+.28*sin(uTime*1.7+aMat.w)); p += n*d; p.y += w*w*.34*g1*g1;
        n = normalize(n-vec3(0.,1.,0.)*(A*3.1*cos(q)+B*6.3*cos(q2))+vec3(1.,0.,0.)*(A*1.7*cos(q)-B*3.*cos(q2)));
      } else {
        float a = sin(uTime*1.9+ph)*.7 + sin(uTime*3.1+ph*1.9+position.y*2.6)*.3 + .35*sin(uTime*.6+position.z*.21);
        p += n*(a*w*.17); p.y += abs(a)*w*.02; }`,
    surf: /* glsl */`int id = int(vMat.x+.5); if (id >= 40) { specialSurf(s, id, V, Ng, 0.); if (id == 44) { s.albedo *= .82; s.transCol = s.albedo*vec3(.85,.8,.35); } else { s.albedo *= .86; s.transCol = s.albedo; s.rough = .85; } } else { surfLib(s, id, vUv, .5); s.albedo *= vCol.rgb; s.albedo *= 1.1/(1.+(vWPos.x > 12. ? .1 : 1.1)*luma(s.albedo)); s.rough = .9; s.transCol = s.albedo; s.sheen = .25; }
      s.trans = .5; canyon(s, vWPos, Ng); if (vWPos.x > 12.) s.ao *= 1.7;` });
}
