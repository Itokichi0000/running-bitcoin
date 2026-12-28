// ---------------------------------------------------------------------------
// ZONE gorge, S 1060..1500: 紅葉の水路橋. He leaps out of the dark storehouse and the ground is gone: the canal crosses a gorge on a wooden aqueduct, forty metres above a river, maples burn on both sides,
// waterfalls stand in the low sun and straight ahead is the mountain.
//   gorge_land.js      the shape of cliffs, hills, crags and river (numbers)      gorge_mat.js   rock, river, haze
//   gorge_aqueduct.js  the trough, the railing, the trestle                       gorge_sets.js  bridges, tea house, pavilion, village
//   horizon.js         the volcano and everything behind
// The film: 1062 out of the vault, rock shoulders fall away · 1100..1170 the gorge opens to the right, the river swings out under the sun · 1182 first rock gate · 1224 the natural bridge, behind it the great bay on the left with
// three waterfalls, tea house on the right at 1272, pavilion on its crag at 1316, second bridge 1326, the great maple over the boats 1356 · 1402 second gate, its shadow lies over the canal · 1440..1500 the walls close in, first snow, the castle
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { finishMesh, GeoBuilder } from '../gfx/geo.js';
import { makeRng, smooth, lerp } from '../util.js';
import * as WA from './wa.js';
import show from './wa_show.js';
import { gorgeMaterials, haze } from './gorge_mat.js';
import { ground, grid, crag, arch, lump, scatter, river, rim, cascade, RIVER_Y } from './gorge_land.js';
import { forest } from './horizon_trees.js';
import { span } from './gorge_aqueduct.js';
import { sets, inhabit, nearShade, CRAGS, BAYS, TEA, ARCH, MOMIJI } from './gorge_sets.js';
import { STONE, GUTTERS, growth } from './gorge_stone.js';
import { PLAN } from '../course.js';

const LEN = 50, FIRST = 1060, LAST = 1500, FAR = 3;      // the forest far from the canal comes in pieces of FAR chunks
// What throws shadows: only the triangles near enough to the canal to matter, only their positions, 150 m in one mesh. dz: where the chunk lies in it
function shade(list, mat) { const P = [], ix = []; for (const [geo, dz] of list) { const p = geo.attributes.position.array, q = geo.index.array, map = new Map(), ok = i => Math.abs(p[i * 3]) < 80 && p[i * 3 + 1] > -16, id = i => { let k = map.get(i); if (k === undefined) { map.set(i, k = P.length / 3); P.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2] + dz); } return k; }; for (let i = 0; i < q.length; i += 3) if (ok(q[i]) && ok(q[i + 1]) && ok(q[i + 2])) ix.push(id(q[i]), id(q[i + 1]), id(q[i + 2])); }
  if (!ix.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(P.length / 3 < 65536 ? new THREE.BufferAttribute(new Uint16Array(ix), 1) : ix); g.computeBoundingSphere(); g.computeBoundingBox(); const m = new THREE.Mesh(g, mat); m.layers.set(1); m.matrixAutoUpdate = false; m.name = 'gorge-shade'; return m; }
export default function build(ctx) {
  const room = ctx.params.get('wa'); if (room) return show(ctx, 'gorge', room);
  const { world, life, quality } = ctx, M = gorgeMaterials(ctx), low = quality.lean, dens = quality.density / .75, t0 = performance.now(), N = {}, count = (k, l) => { N[k] = (N[k] || 0) + l.length; return l; }; let wide = null;
  // --- ground, crags and the forest on it, 50 m at a time -------------------------------------------------------------------
  for (let S = FIRST, i = 0; S < LAST; S += LEN, i++) { const E = Math.min(S + LEN, LAST), snowAt = s => .62 * smooth(1456, 1500, s), fallen = s => smooth(1448, 1492, s);      // the year turns within 50 m, and only when he leaves (behind the piece that comes several times, course.js): first the maples darken and lose their leaves, then a dusting on the twigs, thick snow only at the gate of winter
    const g = new GeoBuilder(), f = new GeoBuilder(), object = new THREE.Group(), lod = new THREE.Group(), shrub = [], rows = ground(S, E, low ? 2.6 : 1.35), far = ground(S, E, 6.25, 2), crown = [[], []], r = makeRng(S);
    rows.forEach((q, side) => grid(g, q, side === 1)); far.forEach((q, side) => grid(f, q, side === 1));
    for (const c of CRAGS) if (c.S >= S && c.S < S + LEN) { const C = crag(c, S, low); grid(g, C, false, true); grid(f, crag(c, S, true), false, true); for (const [x, y, z] of scatter(C, { seed: c.seed, per: 14, flat: .5, y0: -26 })) if (Math.abs(x) > 11 || y > 13) shrub.push([x, y - .3, z, 1.2 + 2.6 * WA.hash(x * 9 | 0, z * 9 | 0), .3 + .6 * WA.hash(z * 9 | 0, 3)]);
      if (c.top > 3 && c.S !== 1316 && !c.bare) for (let j = 0; j < (c.r1 > 5 ? 4 : 2); j++) { const a = r() * 6.28, q = c.r1 * r.range(.2, .7); crown[j < 2 ? 1 : 0].push([c.x + (c.lean?.[0] || 0) + Math.cos(a) * q, c.top - 3.2, -(c.S - S) + Math.sin(a) * q, r.range(.7, 1.05)]); } }
    if (ARCH.S >= S && ARCH.S < E) { const A = arch(ARCH, S); grid(g, A, false, true); grid(f, arch(ARCH, S, true), false, true); for (const [x, y, z] of scatter(A, { seed: 7, per: 30, flat: .50, y0: -8, under: true })) shrub.push([x, y - .4, z, 1.0 + 1.9 * r(), .45 + .5 * r()]); crown[0].push([-5.4, 18.3, -(ARCH.S - S) - 1.0, .72], [-10.2, 16.2, -(ARCH.S - S) + 1.6, .60]); crown[1].push([4.6, 18.4, -(ARCH.S - S) + .6, .78]); }
    // fallen blocks at the foot of the walls and on their steps, big ones where water comes down: only where one can see them from the boats
    rows.forEach((q, side) => { let n = 0; for (const [x, y, z] of scatter(q, { seed: S + 77 + side, per: 5, flat: .28, x1: 120, y0: RIVER_Y - 1 })) { const X = Math.abs(x); if (y < 3 - .59 * X || X < 14 || y > rim(side, S - z).y - 4 || n > (low ? 8 : 18)) continue; n++; const k = WA.hash(x * 7 | 0, z * 7 | 0, 3), t = lump(x, y + .1, z, .6 + 2.4 * k * k, n + S); grid(g, t, false, true); if (k > .5) grid(f, lump(x, y + .1, z, .6 + 2.4 * k * k, n + S, true), false, true); } });
    if (S === FIRST) for (const b of [g, f]) back(b);
    if (i % FAR === 0) wide = { S, maple: [], cedar: [], pine: [], ledge: [], bare: [], near: [], rock: [] };
    for (const [b, o] of [[g, object], [f, lod]]) { const geo = b.geometry(); o.add(finishMesh(new THREE.Mesh(geo, M.rock), { name: 'gorge-rock', cast: false })); if (b === g) wide.rock.push([geo, -(S - wide.S)]); }
    // forest: maples everywhere, cedars in dark groups between them, pines along the rim
    const maple = [], [nearM, nearP] = crown; rows.forEach((R, side) => {
      for (const [x, y, z, up] of scatter(R, { seed: S + side, per: 3.8 * dens, flat: .36, x1: 330, y0: RIVER_Y + 1.5 })) { const X = Math.abs(x), s = S - z, q = WA.noise2(x * .028 + 9, s * .028, 61), rm = X - rim(side, s).x, wz = -(s - wide.S), thin = X > 200 ? .24 : X > 150 ? .36 : X > 100 ? .6 : 1; if (X < 13 || r() > thin || side && s > TEA.S0 - 1 && s < TEA.S1 + 1 && X > TEA.X0 - 2.5 && X < TEA.X1 + 2) continue; if (x > 12 && x < 46 && s > 1230 && s < 1292 && y > -9) { shrub.push([x, y - .2, z, r.range(1.2, 3.2), r.range(.25, .95)]); if (r() < .7) shrub.push([x + r.range(-2, 2), y - .6, z + r.range(-2, 2), r.range(1, 2), r.range(.25, .95)]); continue; }      // the slope around the tea house stays open
        if (X < 27 && y > -7 && r() < .45) { (r() < .2 ? nearP : nearM).push([x, y - .1, z, r.range(.75, 1.15)]); continue; }
        const near = X < 42, zz = near ? z : wz; if (X > 32 && q > .66 + .1 * r()) wide.cedar.push([x, y, wz, 9 + 17 * Math.pow(r(), 1.2) * (.6 + .8 * WA.noise2(x * .06, s * .06, 63)), .5, snowAt(s)]); else if (rm > -2 && rm < 9 && r() < .22) wide.pine.push([x, y, wz, r.range(6, 10), .5, snowAt(s)]);
        else if (r() < fallen(s) * .92) { if (r() < .6) wide.bare.push([x, y, wz, r.range(5, 8), .5, snowAt(s)]); }
        else (near ? maple : wide.maple).push([x, y, zz, r.range(5.5, 9.5) * (up > .8 ? 1 : .8), Math.min(1, Math.max(.16, .20 + (WA.noise2(x * .03, s * .03, 62) - .5) * 1.1 + r() * .75)) * (1 - fallen(s)) + .94 * fallen(s), snowAt(s)]); } });
    for (let j = 1; j < shrub.length; j += 3) { const [x, y, z, h, u] = shrub[j], w = fallen(S - z); if (WA.hash(j, S, 12) > w * .85) maple.push([x, y, z, h, lerp(u, .94, w), snowAt(S - z) * .7]); } for (const [x, y, z, h] of shrub.filter((_, j) => j % 3 !== 1)) wide.ledge.push([x, y, z - (S - wide.S), h * .8, .5, snowAt(S - z)]);
    // plants on every step of the rock that one can see from the boats
    rows.forEach((R, side) => { for (const [x, y, z] of scatter(R, { seed: S + 5 + side, per: 9 * dens, flat: .22, x1: 74, y0: -22 })) if (y > 4 - .59 * Math.abs(x) && r() < .55) wide.ledge.push([x, y - .1, z - (S - wide.S), r.range(.7, 1.9), .5, snowAt(S - z)]); });
    for (const m of maple) if (Math.abs(m[0]) < 40 && m[1] > -10) wide.near.push([m[0], m[1], m[2] - (S - wide.S), m[3]]); const q = low ? 1 : 0; count('maple', maple); count('near', nearM); count('near', nearP);
    for (const [o, l] of [[object, 0], [lod, 1]]) { forest(ctx, o, { kind: 'maple', list: maple, lod: l + q, seed: S }); }
    world.add({ s0: S, s1: E, object, lod, lodDist: 78, name: 'gorge', behind: 60, far: 900 });
    if (STONE.S >= S && STONE.S < E) for (const [x, y, z, h] of growth()) wide.ledge.push([x, y, z - (STONE.S - wide.S), h, .5, 0]);
    if (i % FAR === FAR - 1 || E === PLAN.gorge[1] || S + LEN >= LAST) { const o = new THREE.Group(), l = new THREE.Group(); forest(ctx, o, { kind: 'maple', list: wide.near, lod: 2, seed: S, cast: 'only' }); const sh = shade(wide.rock, M.rock); if (sh) o.add(sh); for (const [t, d] of [[o, 1], [l, 2]]) for (const kind of ['maple', 'cedar', 'pine', 'ledge', 'bare']) forest(ctx, t, { kind, list: d === 1 ? count(kind + ' far', wide[kind]) : wide[kind], lod: kind === 'pine' || kind === 'ledge' ? 1 : kind === 'bare' ? d - 1 : d, seed: S + kind.length }); world.add({ s0: wide.S, s1: E, object: o, lod: l, lodDist: 24, name: 'gorge-forest', behind: 60, far: 900 }); }
    // the other side: masonry under the wider canal of the castle, or one looks through beneath its water
    if (E === LAST) { const a = new GeoBuilder(), z = -(E - S) + .12; a.set(WA.SURF.RAMPART, '#b5aea6', { ao: .85 }); for (const [x0, x1, y] of [[-48, -13.45, .9], [-13.45, 13.45, -.12], [13.45, 48, .9]]) a.quad([x0, -42, z], [x1, -42, z], [x1, y, z], [x0, y, z], { uvo: [x0, -42], ao: [.4, .4, .9, .9] }); for (const o of [object, lod]) o.add(a.mesh(ctx.mats.surface, { cast: false, name: 'gorge-abutment' })); }
    if (life) for (let a = S; a < E; a += 25) { const L = l => l.filter(p => S - p[2] >= a - (a === S ? 9 : 0) && S - p[2] < a + 25 + (a + 25 >= E ? 9 : 0)), w = fallen(a + 12); life.trees(object, { kind: 'maple', list: L(nearM).filter((_, j) => WA.hash(j, a, 9) > w * .9), hue: [lerp(.25, .86, w), 1], seed: a, snow: snowAt(a + 12) * .6 }); life.trees(object, { kind: 'pine', list: L(nearP), seed: a + 1, snow: snowAt(a + 12) * 1.1 }); }
    if (life && MOMIJI[2] >= S && MOMIJI[2] < E) life.trees(object, { kind: 'momiji', list: [[MOMIJI[0], MOMIJI[1], -(MOMIJI[2] - S), MOMIJI[3], Math.PI]], hue: [.70, .76], exact: 1, seed: 5 });
    inhabit(ctx, { S, L: E - S, object });
  }
  { const object = new THREE.Group(), w = river(FIRST, 1500).mesh(M.river, { cast: false, name: 'gorge-river' }); w.userData.noMirror = true; object.add(w); world.add({ s0: FIRST, s1: 1500, object, name: 'gorge-river', behind: 60, far: 900 }); }
  // the trestle and its railings: only what is near throws a shadow one could see
  for (let S = 1060; S < 1500; S += 40) nearShade(span(ctx, S, ctx.canal?.SPILLS || [], BAYS));
  // --- waterfalls ------------------------------------------------------------------------------------------------------------
  // canal.fall() makes one sheet; a cascade of several stages, the lower ones parted by rocks, becomes one mesh here. Only its last stage throws up spray, only the first is seen from everywhere
  const falls = (side, S, w, yaw, o = {}) => { if (!ctx.canal) return; const s0 = S - 10, object = new THREE.Group(), T = cascade(side, S, o.out ?? 1.1), A = {}; let src; T.forEach(([x, y0, y1], n) => { const last = n === T.length - 1, q = yaw * Math.PI / 180; for (const [at, part, dy] of w > 7 && n ? [[-.27, .52, 0], [.33, .34, .9]] : w > 12 ? [[-.16, .68, 0], [.38, .24, -.8]] : [[0, 1, 0]]) ctx.canal.fall({ x: (side ? 1 : -1) * x + Math.cos(q) * at * w, y0: y1, y1: y0 + dy, z: -10 - Math.sin(q) * at * w, w: w * part * (1 + .16 * n), yaw, s0, split: .45, body: 1, tint: '#fff0dc', seed: S % 40 + n + (at > 0 ? 7 : 0), mist: last ? 1.5 : 0, ...o }).traverse(m => { if (!m.isMesh) return; src ||= m; const g = m.geometry, at = A.at ||= {}, off = A.n || 0; for (const k in g.attributes) { const q = g.attributes[k]; (at[k] ||= { size: q.itemSize, norm: q.normalized, type: q.array.constructor, list: [] }).list.push(q.array); } (A.ix ||= []).push(...Array.from(g.index.array, i => i + off)); A.n = off + g.attributes.position.count; }); }); if (!src) return;
    const g = new THREE.BufferGeometry(); for (const k in A.at) { const { size, norm, type, list } = A.at[k], q = new type(list.reduce((n, l) => n + l.length, 0)); let i = 0; for (const l of list) { q.set(l, i); i += l.length; } g.setAttribute(k, new THREE.BufferAttribute(q, size, norm)); } g.setIndex(A.ix); g.computeBoundingSphere(); g.computeBoundingBox(); const m = new THREE.Mesh(g, src.material); m.name = 'gorge-fall'; m.matrixAutoUpdate = false; m.userData.noMirror = true; object.add(m); world.add({ s0, s1: s0 + 20, object, name: 'gorge-fall', behind: 30, far: o.far ?? 520 }); };
  falls(0, 1116, 4.5, 80, { far: 200 }); falls(0, 1351, 15, 50, { split: .5, out: 3.5 }); falls(1, 1339, 6, -52, { far: 260 }); falls(0, 1428, 4, 70, { far: 200 }); falls(0, 1262, 8, 78, { out: 2.5 }); falls(1, 1168, 9, -28, { split: .55, out: 3 });
  if (ctx.canal) for (const [x, y, z] of GUTTERS) { const s0 = STONE.S - 6, object = new THREE.Group(), o = { x, y1: y, y0: RIVER_Y + 2, z: z - 6, w: 2.7, yaw: 0, out: 2.6, lip: 1.3, split: .22, seed: x > 0 ? 5 : 8, s0 }; object.add(ctx.canal.fall(o)); const lod = new THREE.Group(); lod.add(ctx.canal.fall({ ...o, lod: 1, mist: 0 })); world.add({ s0, s1: s0 + 6, object, lod, lodDist: 90, name: 'gorge-sluice', far: 420, behind: 20 }); }
  sets(ctx);
  haze(ctx, HAZE.map(([x, y, S, w, h, a, warm]) => ({ x, y, S, w, h, a, warm })));
  return { trees: N, ms: Math.round(performance.now() - t0), materials: M };
}
// a chunk of the building kit that keeps out of the two far shadow maps (zMid is huge there, see WA.chunk)
// x, y, S, half width, half height, opacity, share of the sun
const HAZE = [[70, -22, 1190, 60, 15, .34, 1.2], [-70, -24, 1330, 60, 15, .15, 1], [60, -24, 1290, 50, 13, .40, 1.2], [30, -14, 1440, 70, 14, .45, 1.3], [-60, -10, 1450, 60, 13, .35, .8], [-90, 6, 1390, 60, 10, .25, .8], [90, 4, 1400, 70, 10, .30, 1.3], [0, -6, 1500, 120, 12, .30, 1.1], [-46, -26, 1200, 40, 12, .15, .9], [100, -10, 1250, 60, 10, .28, 1.2]];
// the abutment under the canal where the trestle begins
function back(g) { g.set(0, '#cfc6bc', { ao: .8 }); g._em = 60; g._ro = 0; g._seed = 0; g.quad([13.6, -44, 0], [-13.6, -44, 0], [-13.6, -2.2, 0], [13.6, -2.2, 0], { uvo: [-13.6, -44] }); }
