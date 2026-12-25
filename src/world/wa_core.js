// ---------------------------------------------------------------------------
// WA, the Japanese architecture kit — core: the Kit (two builders, one matrix stack), timber, sweeps, cloth, noise.
// Overview and list of everything: wa.js
//
// FACADE SPACE of every part:  +x to the right as seen from the street, +y up, +z out of the wall towards the water.
//   A building stands on x 0..W, z 0..-D, y = 0 is the ground. k.at(side, x, y, s, W, fn) puts it on a bank.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { makeRng } from '../util.js';

export const PI = Math.PI, HP = PI / 2, TAU = PI * 2;
export { SURF, makeRng };

// --- palette: tints for the library surfaces ----------------------------------------------------------------------
export const TINT = {
  dark: '#7d6656', mid: '#b39a82', pale: '#efe2cc', smoke: '#5b4c42', red: '#c8371f', redOld: '#b04a34', black: '#2b2422',
  white: '#f2ece0', cream: '#e6d8bd', ochre: '#e0c39a', sand: '#d8c9ae', grey: '#b9b6ae', indigo: '#26395c', tile: '#ffffff',
};
const _c = new THREE.Color(), RGB = new Map();
export const rgb = c => { let v = RGB.get(c); if (!v) { _c.set(c); const h = _c.getHex(THREE.SRGBColorSpace); v = [h >> 16 & 255, h >> 8 & 255, h & 255]; RGB.set(c, v); } return v; };
export const shade = (c, k) => { const v = rgb(c); return '#' + v.map(x => Math.max(0, Math.min(255, Math.round(x * k))).toString(16).padStart(2, '0')).join(''); };
const h2 = (x, y, s) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2246822519)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const hash = h2;
export function noise2(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = h2(i, j, s), b = h2(i + 1, j, s), c = h2(i, j + 1, s), d = h2(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }

// --- the Kit ------------------------------------------------------------------------------------------------------
// g: solid parts (mats.surface) | c: cloth and thin sheets (clothMaterial: double sided, sways in the wind). Both share one matrix stack: use k.push() / k.translate() ...
// lod: true = the cheap version for > ~170 m (a tenth of the triangles or less, same silhouette) | mid: true (lod false) = 60 .. 170 m: same parts, but flat tiled surfaces with a modelled eaves row, half the rafters | snow: 0..1 thickness of the snow on everything flat | lamp: factor on every lamp
// lights: [x, y, z, radius, '#colour'] of every lantern in chunk space (for halos, boats, whatever wants to know where lamps hang)
export class Kit {
  constructor({ lod = false, mid = false, seed = 1, snow = 0, lamp = 1, density = 1 } = {}) { this.mid = mid; this.g = new GeoBuilder(); this.c = new GeoBuilder(); this.lod = lod; this.snow = snow; this.lamp = lamp; this.density = density; this.rng = makeRng(seed); this.side = 'F'; this.lights = []; this.y0 = 0; }
  push() { this.g.push(); this.c.push(); return this; }
  pop() { this.g.pop(); this.c.pop(); return this; }
  translate(x, y, z) { this.g.translate(x, y, z); this.c.translate(x, y, z); return this; }
  rotateX(a) { this.g.rotateX(a); this.c.rotateX(a); return this; }
  rotateY(a) { this.g.rotateY(a); this.c.rotateY(a); return this; }
  rotateZ(a) { this.g.rotateZ(a); this.c.rotateZ(a); return this; }
  scale(x, y, z) { this.g.scale(x, y, z); this.c.scale(x, y, z); return this; }
  // side 'L': stands on the left bank and looks at the water (+x); its local x grows with S, the end x = 0 faces the camera.
  // side 'R': right bank, looks -x; local x runs towards the camera, the end x = W faces the camera. side 'F': looks at the camera (+z), local x = world x.
  // x = world x of the wall plane, y = ground, s = metres from the start of the chunk to the near end of the building
  at(side, x, y, s, W, fn) {
    const old = this.side; this.side = side; this.push().translate(x, y, side === 'R' ? -(s + W) : -s); if (side === 'L') this.rotateY(HP); else if (side === 'R') this.rotateY(-HP);
    const r = fn(this); this.pop(); this.side = old; return r;
  }
  // which way does the local direction (dx, dz) look? 'front' towards the water, 'near' towards the camera, 'back' away from both (never seen)
  faces(dx, dz) { const e = this.g.m.elements, X = e[0] * dx + e[8] * dz, Z = e[2] * dx + e[10] * dz, l = Math.hypot(X, Z) || 1, x = X / l, z = Z / l; if (this.side === 'F' ? z > .5 : this.side === 'L' ? x > .5 : x < -.5) return 'front'; return z > .4 || (this.side === 'F' && z > -.4) ? 'near' : 'back'; }
  height(y) { const e = this.g.m.elements; return e[5] * y + e[13] + this.y0; }                                     // chunk height of a local y
  light(x, y, z, r, col) { const e = this.g.m.elements; this.lights.push([e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], r, col]); }
  append(o) { const n = this.lights.length; this.g.append(o.g); if (o.c.verts) this.c.append(o.c); for (const l of o.lights) this.light(...l); return n; }
  get tris() { return this.g.tris + this.c.tris; }
  // one or two meshes. cast: shadows of the solid parts
  group(ctx, { cast = true, clothCast = true, name } = {}) { const o = new THREE.Group(); if (this.g.verts) o.add(this.g.mesh(ctx.mats.surface, { cast, name })); if (this.c.verts) o.add(this.c.mesh(clothMaterial(ctx), { cast: cast && clothCast, name })); return o; }
}
// Whole pieces are built once and appended many times (a street of 60 m costs a few milliseconds).
// They are built for one side of the canal because only what can be seen is modelled finely; key: anything unique
const CACHE = new Map();
export function prefab(k, key, fn, seed) {
  const id = `${key}|${k.side}|${k.lod ? 1 : k.mid ? 2 : 0}|${k.snow}|${k.lamp}|${Math.round(k.height(0))}`; let p = CACHE.get(id);
  if (!p) { p = new Kit({ lod: k.lod, mid: k.mid, seed: 1, snow: k.snow, lamp: k.lamp, density: k.density }); p.side = k.side; p.y0 = Math.round(k.height(0)); p.rng = makeRng(seed ?? 1); const s = k.side; p.push(); if (s === 'L') p.rotateY(HP); else if (s === 'R') p.rotateY(-HP); p.base = p.g.m.clone().invert(); fn(p); p.pop(); CACHE.set(id, p); }
  k.push(); k.g.mul(p.base); k.c.mul(p.base); k.append(p); k.pop(); return k;
}
// Colour of an old surface: wear 0 = new, .5 = as given, 1 = weathered towards `to`
export const aged = (hex, wear, to) => { const a = rgb(hex), b = rgb(to), t = Math.max(0, wear - .4) * .8, u = 1 + Math.max(0, .4 - wear) * .15; return '#' + [0, 1, 2].map(i => Math.min(255, Math.round((a[i] + (b[i] - a[i]) * t) * u)).toString(16).padStart(2, '0')).join(''); };
export const clearPrefabs = () => CACHE.clear();        // call when the world is built: gives the memory back

// --- timber -------------------------------------------------------------------------------------------------------
// Bar with a rectangular section from a to b, grain along its length. w = width, h = height (measured along `up`, default +y; for upright posts along z).
// ends: 0 none, 1 both, 'a' | 'b' only one. skip: faces that nobody sees, any of 't' (top) 'b' (bottom) 'l' 'r'
const V = () => new THREE.Vector3(), _d = V(), _s = V(), _u = V(), _p = V();
export function bar(g, a, b, w = .12, h = w, { ends = 1, skip = '', up, ao = 1, aoB = ao, uo = 0 } = {}) {
  _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _d.length() || 1e-6; _d.divideScalar(L);
  if (up) _u.set(...up); else if (Math.abs(_d.y) > .96) _u.set(0, 0, 1); else _u.set(0, 1, 0);
  _s.crossVectors(_d, _u).normalize(); _u.crossVectors(_s, _d); const X = _s.x * w / 2, Y = _s.y * w / 2, Z = _s.z * w / 2, U = _u.x * h / 2, W = _u.y * h / 2, Q = _u.z * h / 2;
  const P = (p, s, t) => [p[0] + X * s + U * t, p[1] + Y * s + W * t, p[2] + Z * s + Q * t], u0 = uo + (a[0] * 1.7 + a[2] * 2.3 + a[1]) % 1.6, u1 = u0 + L, f = (p, q, o, n, k) => g.quad(p, q, o, n, { uv: [u0, k, u1, k + (k & 1 ? w : h)], ao: [ao, aoB, aoB, ao] });
  if (!skip.includes('r')) f(P(a, 1, -1), P(b, 1, -1), P(b, 1, 1), P(a, 1, 1), 0);
  if (!skip.includes('l')) f(P(b, -1, -1), P(a, -1, -1), P(a, -1, 1), P(b, -1, 1), 2);
  if (!skip.includes('t')) f(P(a, 1, 1), P(b, 1, 1), P(b, -1, 1), P(a, -1, 1), 1);
  if (!skip.includes('b')) f(P(a, -1, -1), P(b, -1, -1), P(b, 1, -1), P(a, 1, -1), 3);
  if (ends === 1 || ends === 'a') g.quad(P(a, -1, -1), P(a, 1, -1), P(a, 1, 1), P(a, -1, 1), { uv: [0, 0, w * .3, h * .3], ao: [ao, ao, ao, ao] });
  if (ends === 1 || ends === 'b') g.quad(P(b, 1, -1), P(b, -1, -1), P(b, -1, 1), P(b, 1, 1), { uv: [0, 0, w * .3, h * .3], ao: [aoB, aoB, aoB, aoB] });
  return g;
}
// upright post standing at (x, z), beam along x, beam along z
export const post = (g, x, y0, y1, z, w = .13, d = w, o) => bar(g, [x, y0, z], [x, y1, z], w, d, { ends: 0, ao: .72, aoB: .8, ...o });
export const beamX = (g, x0, x1, y, z, h = .16, d = .1, o) => bar(g, [x0, y, z], [x1, y, z], d, h, o);
export const beamZ = (g, x, y, z0, z1, h = .16, w = .1, o) => bar(g, [x, y, z0], [x, y, z1], w, h, o);

// Sweep a profile [[side, up], ...] along a path [[x,y,z], ...] (looking along the path: side = right, up = up; profile counter-clockwise).
// closed: profile is a ring (default) | smooth: round normals | caps: 'ab' | ao: one value per profile point | scale: i => factor | alongV: grain runs along v instead of u
export function sweep(g, path, prof, { closed = true, smooth = false, caps = '', ao, scale, alongV = false, up = [0, 1, 0], uo = 0 } = {}) {
  const n = prof.length, m = path.length, cnt = closed ? n : n - 1, rows = []; let L = uo;
  const en = []; for (let i = 0; i < cnt; i++) { const p = prof[i], q = prof[(i + 1) % n], a = q[0] - p[0], b = q[1] - p[1], l = Math.hypot(a, b) || 1; en.push([b / l, -a / l, l]); }
  const nrm = (i, e) => { if (!smooth) return en[i]; const o = e ? (i + 1 < cnt ? en[i + 1] : closed ? en[0] : en[i]) : (i > 0 ? en[i - 1] : closed ? en[cnt - 1] : en[i]); if (en[i][0] * o[0] + en[i][1] * o[1] < .25) return en[i]; return [en[i][0] + o[0], en[i][1] + o[1]]; };
  for (let j = 0; j < m; j++) {
    const p = path[j], a = path[Math.max(0, j - 1)], b = path[Math.min(m - 1, j + 1)]; if (j) L += Math.hypot(p[0] - path[j - 1][0], p[1] - path[j - 1][1], p[2] - path[j - 1][2]);
    _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); _u.set(...up); _s.crossVectors(_d, _u).normalize(); _u.crossVectors(_s, _d); const k = scale ? scale(j / (m - 1)) : 1, row = []; let w = 0;
    for (let i = 0; i < cnt; i++) { const A = prof[i], B = prof[(i + 1) % n], n0 = nrm(i, 0), n1 = nrm(i, 1), put = (q, nn, v, o) => g.v(p[0] + (_s.x * q[0] + _u.x * q[1]) * k, p[1] + (_s.y * q[0] + _u.y * q[1]) * k, p[2] + (_s.z * q[0] + _u.z * q[1]) * k, _s.x * nn[0] + _u.x * nn[1], _s.y * nn[0] + _u.y * nn[1], _s.z * nn[0] + _u.z * nn[1], alongV ? v : L, alongV ? L : v, o); row.push([put(A, n0, w, ao ? ao[i] : 1), put(B, n1, w + en[i][2], ao ? ao[(i + 1) % n] : 1)]); w += en[i][2]; }
    rows.push(row);
  }
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < cnt; i++) { const [a, b] = rows[j][i], [d, c] = rows[j + 1][i]; g.tri(b, a, d).tri(b, d, c); }
  for (const e of caps) { const j = e === 'a' ? 0 : m - 1, p = path[j], q = path[e === 'a' ? 1 : m - 2], s = e === 'a' ? 1 : -1; _d.set((q[0] - p[0]) * s, (q[1] - p[1]) * s, (q[2] - p[2]) * s).normalize(); _u.set(...up); _s.crossVectors(_d, _u).normalize(); _u.crossVectors(_s, _d); const k = scale ? scale(e === 'a' ? 0 : 1) : 1;
    const mt = new THREE.Matrix4().makeBasis(_s, _u, _p.copy(_d).negate()).setPosition(p[0], p[1], p[2]); g.push().mul(mt); if (k !== 1) g.scale(k); g.shape(prof, [], 0, s); g.pop(); }
  return g;
}
export const rect = (w, h, y = 0) => [[-w / 2, y - h / 2], [w / 2, y - h / 2], [w / 2, y + h / 2], [-w / 2, y + h / 2]];       // profile for sweep()
export const ring = (r, n = 8, ry = r, y = 0) => Array.from({ length: n }, (_, i) => { const a = -HP + i / n * TAU; return [Math.cos(a) * r, y + Math.sin(a) * ry]; });
export const arcPath = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
// profile [[out, y], ...] bottom to top, drawn along x (cornices, plinths, copings)
export function mould(g, prof, x0, x1, { ends = true, ao } = {}) { let v = 0; for (let i = 0; i < prof.length - 1; i++) { const [z0, y0] = prof[i], [z1, y1] = prof[i + 1], l = Math.hypot(z1 - z0, y1 - y0); if (l < 1e-5) continue; g.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], { uv: [x0, v, x1, v + l], ao: ao && [ao[i], ao[i], ao[i + 1], ao[i + 1]] }); v += l; }
  if (ends) for (const [x, d] of [[x0, -1], [x1, 1]]) { g.push().translate(x, 0, 0).rotateY(d * HP); g.shape(prof.map(([z, y]) => [-d * z, y]), [], 0, 1); g.pop(); } return g; }
// vertical polygon in the plane x = const. pts [[z, y], ...]; dir +1 looks to +x
export function sideShape(g, x, pts, dir, holes = []) { g.push().translate(x, 0, 0).rotateY(dir * HP); const f = p => p.map(([z, y]) => [-dir * z, y]); g.shape(f(pts), holes.map(f), 0, 1); return g.pop(); }

// Wall from x0 to x1, y0 to y1 at depth z with dirt: darker under the eaves, splashed and damp at the foot, uneven colour. holes [[x0, y0, x1, y1], ...] are left open
export function wall(g, x0, x1, y0, y1, z, surf, tint, { holes = [], seed = 1, foot = .3, top = .4, step = 1.1, lod = false } = {}) {
  const cut = (a, b, vals) => { const r = [a, b]; for (const v of vals) if (v > a + .01 && v < b - .01) r.push(v); r.sort((p, q) => p - q); const o = [r[0]]; for (let i = 1; i < r.length; i++) { const p = o[o.length - 1], n = lod ? 1 : Math.max(1, Math.round((r[i] - p) / step)); for (let j = 1; j <= n; j++) o.push(p + (r[i] - p) * j / n); } return o.filter((v, i) => !i || v - o[i - 1] > .004); };
  const xs = cut(x0, x1, holes.flatMap(h => [h[0], h[2]])), ys = cut(y0, y1, lod ? holes.flatMap(h => [h[1], h[3]]) : [...holes.flatMap(h => [h[1], h[3]]), y0 + .5, y1 - .35]), B = rgb(tint), C = [0, 0, 0], nx = xs.length, base = g.verts; g.set(surf, tint); g._rgb = C;
  for (const y of ys) for (const x of xs) { const n = noise2(x * .4 + seed, y * .23, seed), m = noise2(x * 1.3, y * .4 + seed, seed + 9), t = Math.exp(-(y1 - y) / .45), f = Math.exp(-(y - y0) / .55), q = 1 + (n - .5) * .16 + (m - .5) * .12 - t * .12 - f * .2; for (let i = 0; i < 3; i++) C[i] = Math.min(255, B[i] * (i === 2 ? q - f * .05 : q)); g._ao = Math.max(30, 255 * (1 - top * t - foot * f)); g.v(x, y, z, 0, 0, 1, x, y); }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2; if (holes.some(h => cx > h[0] && cx < h[2] && cy > h[1] && cy < h[3])) continue; const a = base + j * nx + i; g.tri(a, a + 1, a + nx + 1).tri(a, a + nx + 1, a + nx); }
  return g.tint(tint).ao(1);
}
// the four faces round a box of W x D standing on z 0..-D: fn(length, face) in a frame where the wall is the plane z = 0
export function round(k, W, D, fn, faces = 'frbl') { for (const f of faces) { k.push(); if (f === 'r') k.translate(W, 0, 0).rotateY(HP); else if (f === 'b') k.translate(W, 0, -D).rotateY(PI); else if (f === 'l') k.translate(0, 0, -D).rotateY(-HP); fn(f === 'f' || f === 'b' ? W : D, k.faces(0, 1), f); k.pop(); } return k; }

// --- cloth --------------------------------------------------------------------------------------------------------
// weight of the sway of the next vertices of k.c: 0 hangs still, 1 = loose end
export const sway = (c, w) => { c._ro = Math.max(0, Math.min(255, Math.round(w * 255))); return c; };
// Hanging cloth, top edge from a to b, length h, n rows; front face looks along `nrm`. uv: [u0,v0,u1,v1] of a sign, or null = metres. slack: how far the lower edge hangs forward
export function hang(c, a, b, h, { uv, rows = 3, w = 1, w0 = 0, out = 0, sag = 0, cols = 1, belly = 0 } = {}) {
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, base = c.verts;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const s = i / cols, t = j / rows, S = Math.sin(s * PI), o = out * t * t + belly * S * Math.sin(t * PI * .8); sway(c, w0 + (w - w0) * t * t * (.45 + .55 * t)); c.v(a[0] + dx * s + nx * o, a[1] + (b[1] - a[1]) * s - h * t - sag * S, a[2] + dz * s + nz * o, nx, .1 * t, nz, uv ? uv[0] + (uv[2] - uv[0]) * s : s * L, uv ? uv[3] + (uv[1] - uv[3]) * t : -h * t, .82 + .18 * t); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const p = base + j * (cols + 1) + i, q = p + cols + 1; c.tri(q, q + 1, p + 1).tri(q, p + 1, p); }
  return c;
}
// Double sided, moved by the wind in the vertex shader. aMat.z (roughness code) carries the weight, aMat.w (seed) the phase
export function clothMaterial(ctx) {
  return ctx.mats.cloth ||= ctx.mats.make({ name: 'cloth', side: THREE.DoubleSide,
    vertexDeform: /* glsl */`float w = aMat.z/255.; vec3 q = (M*vec4(p,1.)).xyz; float ph = q.x*.9+q.z*1.1+aMat.w*.4;
      float gust = .55+.45*sin(uTime*.43+q.z*.06)*sin(uTime*.71+q.x*.11);
      float a = gust*(sin(uTime*1.7+ph)*.62 + sin(uTime*3.3+ph*1.9+q.y*2.6)*.30 + .30) ;
      p += n*(a*w*.16); p.y += abs(a)*w*.02; n = normalize(n+vec3(0.,1.,0.)*(a*w*.35));`,
    surf: /* glsl */`int id = int(vMat.x+.5); if (id >= 40) { specialSurf(s, id, V, Ng, vMat.y/255.*vMat.y/255.*60.); if (id == 43) { s.transCol = s.albedo; s.rough = .86; } }
      else { surfLib(s, id, vUv, .7); s.albedo *= vCol.rgb; s.rough = .9; s.transCol = s.albedo; s.sheen = .25; s.emissive = vCol.rgb*(vMat.y/255.*vMat.y/255.*60.); }
      s.trans = .5;` });
}
