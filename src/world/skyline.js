// Skyline: everything beyond the zone builders' foreground (|x| > 70 m), the hill city above the tunnels, the far backdrop
// that travels with the camera, and the river world of the bridge zone (skyline_river.js).
// Order of work: all towers are first collected as specs, then shaded by their neighbours (cityShade), then merged per chunk.
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { makeRng, mod } from '../util.js';
import { LOOP } from '../config.js';
import { F, building, facadeMaterial, beacon, pyramid, cityShade } from './skyline_facade.js';
import { buildRiver } from './skyline_river.js';

const FAR = 1000, CH = 120, EYE = 6.4, TAN = d => Math.tan(d * Math.PI / 180);
// row: [x centre min,max, spacing, [w range], [height range], types]. Heights grow with the distance from the line, so that roofs and crowns stand
// inside the frame (top edge = 20 deg above the horizon) with sky between them instead of a wall that leaves it.
const ROWS = {
  genesis: { A: [82, 104, 40, [22, 32], [24, 46], ['loft', 'prewar', 'loft', 'slab']], B: [135, 185, 54, [22, 32], [42, 88], ['prewar', 'slab', 'deco', 'grid', 'dark']], C: [225, 330, 72, [26, 36], [85, 165], ['deco', 'glass', 'dark', 'deco', 'crane']], D: [400, 620, 100, [32, 46], [140, 240], ['deco', 'glass', 'dark', 'spire']] },
  avenue: { A: [84, 108, 42, [22, 32], [34, 62], ['prewar', 'deco', 'loft', 'prewar']], B: [135, 190, 56, [23, 32], [64, 125], ['deco', 'slab', 'glass', 'grid']], C: [225, 330, 74, [26, 36], [110, 200], ['deco', 'glass', 'dark']], D: [400, 620, 100, [32, 46], [160, 270], ['deco', 'glass', 'dark', 'spire']] },
  midtown: { A: [88, 112, 50, [24, 32], [38, 72], ['grid', 'bands', 'prewar', 'dark']], B: [145, 200, 62, [23, 31], [75, 140], ['glass', 'deco', 'grid', 'dark']], C: [240, 340, 80, [26, 36], [120, 205], ['glass', 'deco', 'dark', 'glass']], D: [420, 640, 110, [32, 46], [180, 285], ['deco', 'glass', 'dark']] },
};
const zoneKind = S => S < 360 ? 'genesis' : S < 1060 ? 'avenue' : 'midtown';
// Tallest roof (m above the rails) at (x > 0, S) that keeps the sun, the golden clouds and the harbour free for a camera anywhere on the bridge:
// inside 12..45 deg right of the axis nothing may rise more than 4.6 deg above the horizon
export function capRight(x, S) { let h = 1e3; for (let c = 1080; c <= 1430; c += 10) { const d = mod(S - c, LOOP), az = Math.atan2(x, d) * 180 / Math.PI; if (d < 1150 && az > 11 && az < 47) h = Math.min(h, EYE + TAN(4.6) * Math.hypot(x, d)); } return h; }
// what the zone builders put beside the line: [s0, s1, height], only used as shade on the towers behind
const NEAR = [[0, 360, 19], [360, 680, 26], [1500, 1800, 48], [1800, 2040, 36]];

export default function build(ctx) {
  const { world, mats, SURF } = ctx, mat = facadeMaterial(ctx, { fade: FAR }), deep = facadeMaterial(ctx, { fade: FAR, deep: 1 }), dens = ctx.quality.density;
  const stats = { tris: 0 }, chunks = []; const put = (g, s0, s1, name, { deep: dk, ...o } = {}) => { const obj = new THREE.Group(); obj.add(g.mesh(dk ? deep : mat, { cast: false, name })); stats.tris += g.tris; chunks.push(world.add({ s0, s1, object: obj, far: FAR, behind: 30, name, ...o })); return obj; };
  // the city register: spec = { x, S, w, d, h, type, near, ...building options }; group = merged mesh { s0, s1, g, name, o }
  const city = [], groups = []; const group = (s0, s1, name, o) => { const q = { s0, s1, name, o, g: new GeoBuilder(), list: [] }; groups.push(q); return q; }, add = (q, b) => { b.y ??= -7; q.list.push(b); city.push(b); return b; };
  // --- city rows, both sides -------------------------------------------------
  for (let s0 = 0; s0 < LOOP; s0 += CH) {
    if (s0 >= 1080 && s0 < 1500) continue; const q = group(s0, s0 + CH, 'skyline'), g = q.g, r = makeRng(900 + s0); const kind = zoneKind(s0 + CH / 2), rows = ROWS[kind];
    g.set(F.GROUND, '#4b4742', { ao: .8 }); for (const sd of [-1, 1]) { const X = sd > 0 && s0 >= 1440 && s0 < 1800 ? 129 : 760; sd < 0 ? g.quad([-X, -7.25, 0], [-62, -7.25, 0], [-62, -7.25, -CH], [-X, -7.25, -CH]) : g.quad([62, -7.25, 0], [X, -7.25, 0], [X, -7.25, -CH], [62, -7.25, -CH]); }
    for (const sd of [-1, 1]) for (const k of 'ABCD') { const [x0, x1, step, ws, hs, types] = rows[k]; if (k === 'D' && dens < .6) continue; if (sd > 0 && k !== 'A' && s0 >= 1440 && s0 < 1800) continue; if (sd > 0 && (k === 'A' || k === 'B') && s0 >= 360 && s0 < 700) continue;   // the park side of the avenue is open to the sun, the harbour side of the canyon is water
      let i = r.int(0, 9), last = 0; for (let z = r.range(0, step * .4); z < CH; z += step * r.range(.85, 1.25)) { const w = r.range(...ws), d = Math.min(step * .72, r.range(...ws)), X = r.range(x0, x1); let h = hs[0] + (hs[1] - hs[0]) * Math.pow(r(), 1.3); if (Math.abs(h - last) < (hs[1] - hs[0]) * .14) h = hs[0] + (hs[1] - hs[0]) * r(); last = h; if (r.chance(.07)) continue; i++;
        const S = s0 + Math.min(CH - d / 2, z + d / 2); let type = types[i % types.length]; if (sd > 0) { const c = capRight(X + w / 2, S) + 7; if (c < h) { h = c * r.range(.72, 1) - 6; if (h < 9) continue; type = h < 45 ? r.pick(['loft', 'bands', 'grid', 'loft']) : r.pick(['grid', 'slab', 'dark']); } }
        else if (S >= 1500 && S < 1800) h = Math.min(h, 13 + .36 * (S - 1360) * r.range(.62, 1.08));          // seen from the bridge the left bank keeps its rooftops inside the frame
        const tint = sd > 0 && k !== 'A' ? r.pick(['#e6e0d4', '#d8d4cc', '#cfc6b8', '#e2ddd6', '#c9c2ba']) : undefined;                            // the sunny side is seen against the light: pale stone still reads through the haze
        add(q, { x: sd * X, S, w, d, tint: type === 'glass' || type === 'dark' ? undefined : tint, h: type === 'spire' ? h * 1.35 : h, type, near: k === 'A' }); } }
    // landmarks of the left bank, composed for the view from the bridge
    for (const [x, S, w, d, h, type, o] of LAND) if (S >= s0 && S < s0 + CH) add(q, { x, S, w, d, h, type, fix: 1, ...o });
    // hill city standing on top of the tunnels, straight ahead of the avenue
    if (s0 >= 720 && s0 < 1060) { g.set(F.GROUND, '#5b5648').box(-62, 14, -CH, 62, 23.5, s0 === 720 ? -30 : 0, { skip: '-y' }); const hr = makeRng(77 + s0), L = [[-46, 24], [-20, 22], [6, 23], [33, 24]]; for (const [x, w] of L) for (let z = s0 === 720 ? 40 : 6; z < CH - 24; z += 44) add(q, { type: hr.pick(['prewar', 'deco', 'prewar', 'loft']), x: x + hr.range(-3, 3), S: s0 + z + 14, w, d: 25, h: hr.range(24, 56) + (s0 - 720) * .12, y: 23, near: true }); }
  }
  const river = buildRiver(ctx, mat, put, { group, add, capRight });
  // two footprints on one plot: the hand-placed one stays, otherwise the first come
  const hit = (a, b) => { let d = a.S - b.S; d -= Math.round(d / LOOP) * LOOP; return Math.abs(d) < (a.d + b.d) * .55 + 2 && Math.abs(a.x - b.x) < (a.w + b.w) * .55 + 2; }, kept = [];
  for (const f of [1, 0]) for (const b of city) if (!!b.fix === !!f && !kept.some(c => hit(b, c))) kept.push(b); city.length = 0; city.push(...kept); for (const q of groups) q.list = q.list.filter(b => kept.includes(b));
  // --- shade and merge -------------------------------------------------------
  cityShade(city.map(b => (b.h0 = b.h, b.h = b.h + b.y, b)), NEAR.map(([a, b, h]) => ({ x: -38, w: 40, S: (a + b) / 2, d: b - a, h }))); for (const b of city) b.h = b.h0;
  for (const q of groups) { const r = makeRng(q.s0 * 3 + 11); for (const b of q.list) building(q.g, r, b.type, { ...b, z: -(b.S - q.s0) }); put(q.g, q.s0, q.s1, q.name, q.o); }

  // --- backdrop: layered, misty skyline on the vanishing axis, glued to the camera in z ------------------
  const bmat = facadeMaterial(ctx, { fade: 1e6, backdrop: true }), bg = new GeoBuilder(), bt = new GeoBuilder(), br = makeRng(4242);   // bt = towers of the sunny side, hidden while the bridge needs its open sky
  const at = (g, D, hz, az, el, w, type, o = {}) => { const a = az * Math.PI / 180, x = Math.sin(a) * D, z = -Math.cos(a) * D; g.push().translate(x, 0, z).rotateY(o.turn || 0); building(g, br, type, { x: 0, z: 0, w, d: w, h: Math.tan(el * Math.PI / 180) * D + 13, y: -7, sh: Math.round(hz * 255), side: x > 0 ? -1 : 1, ...o }); g.pop(); };
  for (const [D, hz, step, e0, e1, bump, ws] of [[985, .46, 1.15, 1.2, 2.6, 2.2, [16, 30]], [915, .22, 1.9, 1.0, 2.6, 2.6, [18, 32]], [850, .02, 3.4, .8, 2.2, 2.4, [18, 30]]])
    for (let az = -62; az <= 62; az += step * br.range(.6, 1.4)) { const c = Math.exp(-Math.pow((az + 6) / 17, 2)), east = az > 9 ? Math.min(1, (az - 9) / 6) : 0; const el = Math.min(br.range(e0, e1) + c * br.range(.2, 1) * bump, 4.2 + 20 * (1 - east)); at(bg, D, hz + .10 * east, az, el, br.range(...ws), br.pick(el > 3.4 ? ['deco', 'dark', 'glass', 'deco', 'grid'] : ['slab', 'grid', 'dark', 'prewar'])); }
  for (const [az, el, w, type, hz, o] of [[-11.6, 19.9, 40, 'spire', 0, { tint: '#8f8b86' }], [-17.8, 11.2, 37, 'dark', .05], [-14.6, 8.7, 33, 'glass', .10, { v: 4 }], [-7.4, 13.3, 36, 'glass', .02, { v: 4 }], [-9.2, 8.2, 35, 'grid', .12], [-4.8, 12.4, 35, 'deco', 0, { crown: 0 }], [-2.0, 7.7, 33, 'grid', .12], [5.6, 10.1, 33, 'deco', .10, { crown: 3 }], [-22.4, 12.6, 37, 'deco', .05, { crown: 2 }], [-27, 10.1, 35, 'glass', .12, { v: 1 }]]) at(bg, 895, hz, az, el, w, type, { ...o, turn: az < -1 ? -.17 : 0 });      // the western towers stand a little askew: their sunlit side shows as a bright strip
  for (const [az, el, w, type, hz, o] of [[8.9, 10.8, 40, 'deco', .10, { crown: 1 }], [12.8, 10.5, 35, 'crane', .12], [15.9, 8.9, 33, 'dark', .05], [18.8, 15.4, 35, 'glass', .03, { v: 5 }], [23.4, 10.3, 37, 'deco', .03, { crown: 0 }], [29, 11.0, 35, 'grid', .08]]) at(bt, 895, hz, az, el, w, type, o);
  crownTower(bg, 700);
  const back = bg.mesh(bmat, { cast: false, name: 'backdrop' }), east = bt.mesh(bmat, { cast: false, name: 'backdrop-east' }); for (const m of [back, east]) { m.frustumCulled = false; m.renderOrder = 900; ctx.scene.add(m); } stats.tris += bg.tris + bt.tris;
  const cam = ctx.camera, vel = bmat.uniforms.uVel.value; let pz = null; if (ctx.manual) console.info('[skyline]', city.length, 'towers', Math.round(stats.tris / 1e3) + 'k tris');
  return { stats, back, postUpdate(dt, t) { const z = cam.position.z; vel.z = pz === null || Math.abs(z - pz) > 50 ? 0 : z - pz; pz = z; river?.update?.(dt, t);
    const S = mod(-z, LOOP), hole = (1060 - S) / 16.5; east.visible = S < 1000 || S > 1560;
    if (S > 700 && S < 1052) { for (const c of chunks) if (c.on && 82 > (c.s1 - S) / hole + 13) c.object.visible = false; back.visible = S > 900; }          // inside the tunnel only the cone through the exit arch is visible
    else back.visible = true; } };
}
// [x, S, w, d, h, type, options]
const LAND = [[-180, 1604, 46, 40, 76, 'bands', { tint: '#87837c' }], [-134, 1690, 25, 25, 140, 'deco', { crown: 0, tint: '#a1988a' }], [-176, 1752, 27, 26, 205, 'deco', { crown: 1, tint: '#958470' }], [-236, 1688, 26, 26, 122, 'glass', { v: 1, tint: '#7f949c' }]];

// The tower everybody runs towards: slim stone shaft, stepped neck and a bronze medallion with a gilded rim and B, needle and an orange beacon.
function crownTower(g, D) {
  const x = 25, z = -D, y = -7, t = '#b9b3a8', n = g.M.n, T = (w, a, b, st = F.RIBS, k = .12) => { g.set(st, t, { seed: 77 }); const c = w * k; g.box(x - w / 2 + c, y + a, z - w / 2, x + w / 2 - c, y + b, z + w / 2, { skip: '-y' }).box(x - w / 2, y + a, z - w / 2 + c, x + w / 2, y + b - .6, z + w / 2 - c, { skip: '-y' }); };
  T(46, 0, 34, F.STONE); T(36, 34, 62); T(28, 60, 128); T(23, 126, 146); T(17, 144, 158, F.STONE); g.set(F.PLAIN, t); for (const a of [-1, 1]) for (const b of [-1, 1]) { g.box(x + a * 12.4 - 1.4, y + 120, z + b * 12.4 - 1.4, x + a * 12.4 + 1.4, y + 138, z + b * 12.4 + 1.4, { skip: '-y' }); pyramid(g, x + a * 12.4 - 1.4, z + b * 12.4 - 1.4, x + a * 12.4 + 1.4, z + b * 12.4 + 1.4, y + 138, y + 145, .05); }
  // the medallion stands in a frame of its own: two piers on the shoulders of the tower, tie beams under and behind it, raking struts, a stone plinth
  const cy = y + 170, R = 11.6; g.set(F.PLAIN, t); for (const a of [-1, 1]) { const X = x + a * (R + 1.9); g.box(X - 1.3, y + 124, z - 2.6, X + 1.3, cy + 3, z + 2.2, { skip: '-y' }); pyramid(g, X - 1.7, z - 3, X + 1.7, z + 2.6, cy + 3, cy + 9, .08); } g.box(x - 9.6, y + 156, z - 4, x + 9.6, y + 160.6, z + 2.4, { skip: '-y' }).box(x - R - 2, cy - 1.4, z - 2.4, x + R + 2, cy + 1.4, z - 1.7).box(x - R - 2.6, y + 140, z - 2.2, x + R + 2.6, y + 142.6, z + 1.9);
  g.set(F.METAL, '#6d5436'); for (const a of [-1, 1]) for (const [p, q, u, v] of [[8.2, 142, 13, 157], [13, 143, 9.4, 157]]) g.cyl([x + a * p, y + q, z + 1.4], [x + a * u, y + v, z + 1.4], .55, .55, 5, { caps: false });
  g.set(F.EMIT, '#8a5a2a', { emit: .55 }).cyl([x, cy, z - 1.6], [x, cy, z + 1.2], R, R, 36);
  g.set(F.EMIT, '#ffc873', { emit: 1 }); const N = 40; for (let i = 0; i < N; i++) { const a = i / N * 6.28319, b = (i + 1) / N * 6.28319, P = (r, q) => [x + Math.cos(q) * r, cy + Math.sin(q) * r, z + 1.5]; g.quad(P(R - .5, a), P(R + .9, a), P(R + .9, b), P(R - .5, b)); }
  coinB(g, x, cy, z + 1.8, 13.4, '#ffdca4', 1.9); g.set(F.METAL, '#b79a5e'); pyramid(g, x - 2.4, z - 1.6, x + 2.4, z + 1.6, cy + R, cy + R + 9, .25); g.cyl([x, cy + R + 8, z], [x, cy + R + 33, z], .6, .1, 6, { caps: false }); for (let i = n + 2; i < g.M.n; i += 4) g.M.a[i] = 8; beacon(g, x, cy + R + 33.4, z, '#ff8a2a', 26, 1);
}
// extruded Bitcoin B out of a polygon outline (same path as signs.js bitcoinB, y up), size = cap height
export function coinB(g, x, y, z, s, col = '#ffe2b0', e = 9) {
  const bz = (p0, p1, p2, p3, n = 5) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [0, 1].map(k => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]); });
  const o = [[-40, -50], [8, -50], ...bz([8, -50], [28, -50], [38, -40], [38, -26]), ...bz([38, -26], [38, -13], [30, -5], [20, -2]), ...bz([20, -2], [34, 1], [43, 10], [43, 24]), ...bz([43, 24], [43, 41], [30, 50], [9, 50]), [-40, 50], [-40, 37], [-28, 37], [-28, -37], [-40, -37]];
  const h1 = [[-10, -36], [-10, -8], [2, -8], ...bz([2, -8], [13, -8], [18, -14], [18, -22]), ...bz([18, -22], [18, -31], [12, -36], [2, -36]).slice(0, -1), [2, -36]], h2 = [[-10, 6], [-10, 36], [4, 36], ...bz([4, 36], [16, 36], [22, 30], [22, 21]), ...bz([22, 21], [22, 11], [16, 6], [4, 6]).slice(0, -1), [4, 6]];
  const c = Math.cos(-.24), q = Math.sin(-.24), T = p => { const a = p[0] * s / 100, b = -p[1] * s / 100; return [x + a * c - b * q, y + a * q + b * c]; };
  g.set(F.EMIT, col, { emit: e }).shape(o.map(T), [h1.map(T), h2.map(T)], z, 1); for (const tx of [-18, 2]) for (const ty of [-66, 48]) g.shape([[tx, ty], [tx + 11, ty], [tx + 11, ty + 18], [tx, ty + 18]].map(T), [], z, 1);
}
