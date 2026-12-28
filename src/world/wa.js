// ===========================================================================================================================================
// WA — the architecture kit of the world: roofs, houses, castles, bridges, gates, quays, street things. Everything procedural, everything in mats.surface.
//
// HOW TO BUILD A ZONE
//   import * as WA from './wa.js';
//   WA.chunk(ctx, { s0, s1, name, seed, snow, share, build(k, L) {            // 30 .. 60 m per chunk is best
//     WA.bank(k, 'L', { len: L, seed: 3 }); WA.bank(k, 'R', { len: L, seed: 4, clear: [[20, 34]] });     // whole banks: quay, steps, landings, lamps, houses, clutter
//     k.at('L', -17, 1.6, 22, 9, () => WA.machiya(k, { W: 9, seed: 5 }));     // one house: side, world x of its front, ground, metres after s0, width
//     k.push().translate(0, 0, -40); WA.archBridge(k, {}); k.pop();           // pieces centred on x = 0 stand at z = -(metres after s0)
//   } });
//   build() runs three times (near, mid, far) and must place the same things: seeds only, no Math.random, no counters outside.
//   Look at pieces alone: ?wa=<function>&c=4&dx=9&s=22&o={"W":9}, ?wa=street, ?wa=props, ?wa=list&f=[...] (wa_show.js)
//
// FRAME OF A BUILDING   x 0..W along the front, front at z = 0 looking to +z, body z 0..-D, ground y = 0. Returns { W, D, H } (H = ridge).
//   k.at('L' | 'R' | 'F', x, y, s, W, fn): L stands on the left bank and looks right (local x grows away from the camera), R on the right bank (local x grows TOWARDS the camera), F looks at the camera (local x = world x).
//   Only the sides that can be seen are modelled: front and the end towards the camera. The far end and the back are flat. Do not turn finished houses by hand by more than some degrees; use the right side letter.
// k.g / k.c  GeoBuilders for solid parts and for cloth (double sided, sways; WA.sway(k.c, 0..1) sets how much, WA.hang() makes hanging pieces). Move both with k.push/pop/translate/rotateX/Y/Z/scale.
// k.lod true = far version | k.mid true = middle version | k.snow 0..1 | k.lamp factor of all lamps | k.lights [[x, y, z, r, colour]] of all lanterns (chunk.lights, in chunk space)
// Lamps (LANTERN, SHOJI, LATTICE, SHOP surfaces) follow the time of day of the zone by themselves. seed on SHOJI / LATTICE picks the room: same seed = same light.
//
// COST (triangles near / mid / far)   machiya 7 m 7k / 3.2k / .2k · hatago 16 m 31k / 18k / 1.7k · kura 7k / 2.5k / .1k · nagaya 18 m 7k / 2.7k / .1k · minka 4.5k / 4.2k / .3k · teaHouse 4k / 3k / .5k · boatHouse 4k / 2.2k / .1k · bathHouse 15k / 8k / .7k
//   yagura 19k / 8k / .6k · keep 59k / 40k / 2.3k · pagoda 30k / 15k / 1.6k · drumTower 4k / 3k / .9k · gateHouse 13k / 5k / .5k · waterGate 31k / 21k / 2k · archBridge 10k / 9k / 1.6k · coveredBridge 13k / 8k / 1.1k · stoneArch 1.2k / 1.2k / .3k · aqueduct 40 m 10k / 8k / .5k · torii .6k / .6k / .2k · festoon 4k / 2k / .4k · yatai .9k
//   chunk() shows the near version only up to tileDist (28 m), mid up to lodDist (95 m), and gives shadows and mirror the far one wherever nobody can tell. Measure your place with node tests/cost.mjs (docs/ARCHITECTURE.md, "What does my place cost?")
//   quality.tiles === false or quality.lean (low, mobile): no near version (a quarter of the memory). share: 'a' .. reuse the geometry of a chunk for others of the same length: use it for every zone longer than 120 m (a unique 60 m chunk is ~10 MB on the GPU).
//
// CHUNKS     chunk(ctx, { s0, s1, name, seed, snow, lamp, share, tileDist, lodDist, cast, far, behind, build(k, L) }) -> chunk { lights, tris: [near, mid, far] }
//            bank(k, side, { x: 13.5 edge, y: 1.6, s, len, front: 17, depth: 30, seed, kinds, opts, clear: [[from, to]], houses, back: rows of plain houses behind, face: 'cut' | 'boulder', ground: SURF id, groundTint, landings, stairs, boats: chance of a moored boat per landing, lamps: metres between, lampKind, dense: clutter, stalls, strings, stringCol, moor, wide: [[from, to]] broad flights of stairs down to the water })
//            street(k, side, { x, y, s, len, seed, kinds: [[weight, 'machiya' | 'hatago' | 'kura' | 'nagaya' | 'minka' | 'bathHouse' | 'gap']], opts: { machiya: {...} }, variants, jitter, clear }) -> [{ kind, s, W }]
//            prefab(k, key, k => piece, seed): builds once, copies afterwards (key must name everything that differs)
// ROOFS      roof(k, { form: 'kirizuma' | 'yosemune' | 'irimoya' | 'hogyo', W, D, y: top of the walls, axis: 'x' | 'z' ridge, eave, verge, pitch, sag, lift, liftR, cover: 'san' | 'hon' | 'thatch' | 'shingle' | 'bronze' | 'lacquer', tint, wood, seed,
//              crest: 'coin' | 'key' | 'gear' | 'wave', layers, end: 'wave' | 'coin' | 'gear' | 'key' | null, endScale, double, gold, plaster, gable: { surf, tint, struts, window }, barge, bargeSurf, bargeH, pendant, finial, detail }) -> { top, run, eaveY, X0, X1, Z0, Z1, h }
//            skirt(k, { W, D, y, eave, inset, pitch, cover ... }) roof round a smaller storey -> y of its upper edge · hisashi(k, { x0, x1, y, out, pitch, cover, brackets }) lean-to · karahafu(k, { W, y, out, back }) curved gable · dormer(k, { x, y, z, w, d })
//            ridge(k, path, { w, layers, end }) · ridgeEnd(k, kind, H, w)        tiles are modelled where the slope can be seen from the boats, higher up only the eaves row
// TOWN       machiya(k, { W: 5.4 .. 9.6, D, storeys: 1 | 1.5 | 2, seed, style: 'dark' | 'plaster' | 'red' | 'shop', sign, shop, goods, cover, wear, laundry }) · hatago(k, { W: 13 .. 18, D, storeys: 3 .. 5, seed, wood, red, wing, tower, name: 'wa-board-..', wear })
//            kura(k, { W, D, H, seed, gable: 'front' | 'side', black, base, doorAt, wear }) · nagaya(k, { W, D, seed, cover, H, wear }) · minka(k, { W, D, seed, form, cover, wear, porch }) · teaHouse(k, { W, D, f: floor, y0: foot of the piles, form, cover, wear })
//            boatHouse(k, { W, D, y0, seed, wear }) · boatHull(k, x, y, z, L, B, { tint, yaw }) keel at y, along z · bathHouse(k, { W, D, chimney, seed, wear }) -> also chimney: [x, y, z] of its mouth, for smoke     wear 0 new .. 1 old
// CASTLE     castleBase(k, { W, D, H, faces, batter, corners, seed, y0 }) boulder wall with its curve, sizes at the top, grows outwards below · fan(H, batter)(y) how far it stands out · whiteWall(k, { W, H, boards, holes }) · yagura(k, { W, D, tiers, base, seed, boards })
//            keep(k, { W, D, tiers, base, top }) · pagoda(k, { s, tiers, red, cover }) · drumTower(k, { W, H, top }) -> corners for ropes · taiko(k, x, y, z, { r, l, yaw }) · gateHouse(k, { W, D, o: opening, h, style: 'castle' | 'town', open })
//            waterGate(k, { x0: 13.6 half width, lift: 0 .. 1, leaf }) centred on the canal, y = 0 water, everything above |x| < 13 is higher than y 10.8 · waterGateLeaf(k, { x0, y, yB }) the hanging gate alone (own mesh when it moves) · chain(g, a, b) · snowCap(k, x0, x1, z0, z1, y)
// WATERSIDE  quay(k, { W, top, y0, D, face, gaps, moor, street, streetTint }) · steps(k, { x0, x1, top, y0, out }) · jetty(k, { x0, x1, out, y, lamp, rail }) · piles(k, x0, x1, z, { y, step, tie }) · mooringPost(k, x, y, z) · retaining(k, { W, H, kind: 'boulder' | 'cut' | 'timber' | 'bamboo' | 'rock', batter })
//            these use the facade frame with z = 0 at the EDGE of the quay and y = 0 at the water (k.at(side, +-13.5, 0, s, len, ...))
// BRIDGES    centred on x = 0, y = 0 water, deck z 0 .. -B: archBridge(k, { crown, end, half, B, red, stairs, lamps }) · coveredBridge(k, { half, y, B, towers, red, cover }) · stoneArch(k, { half, foot, crown, B, wing }) · ropeBridge(k, [x, y, z], [x, y, z], { sag, w }) · bowDeck(o)(x) height of the bow
//            festoon(k, { h: 14, sag, n, cols, flags }) lanterns across the canal between two masts
//            undersides are above y 10.6 for |x| < 6 with the default values. aqueduct(k, { L, half: 7.35, legs, bay, red, walk }) trough, walkways, railings, trestles from z 0 to -L
// GATES      torii(k, { W, H, y0, tint, rope, plate, worn, stone }) -> { clear } underside of the lower beam; over the canal W 26.8, H >= 15 · shimenawa(k, a, b, { r, sag, tassels, papers })       treat both with respect: whole, upright, never as obstacle or shop front
// PARTS      shoji, lattice, latticeBox, mushiko, frame (k, x0, y0, x1, y1, z, o) · shopFront · sudare · noren(k, x0, x1, y, z, { name, h }) · longCurtain · board / eavesBoard / hangingBoard / uprightBoard (signs) · futon · laundry · inuyarai · gutter · timbers · jamb · crateRow
//            railing(k, x0, x1, y, z, { h, style: 'plain' | 'cross' | 'fence' | 'red', caps }) · lantern(k, x, y, z, { kind: 'round' | 'long' | 'barrel' | 'box', r, col, ink: 'wa-ink-..' | 'wa-mark-..' }) hangs from y · lanternRow · lanternString(k, a, b, { n, sag }) · stoneLantern · lampPost(k, x, y, z, { kind: 'andon' | 'arm' })
// THINGS     (k, x, y, z, { yaw, .. }): bucket tub fireBuckets pot barrel barrelStack bale baleStack crate chest firewood ladder broom bench({ umbrella }) wagasa cart({ load }) yatai({ kind: 0 dango | 1 fruit and soba | 2 toys, a, b, roofKind }) well shrine lampPost taiko · fence(k, x0, x1, y, z, { style: 'poles' | 'lattice' | 'boards' }) · clutter(k, x0, x1, y, z, { seed, dense })
// SIGNS      signs.NOREN LONG BOARD UPRIGHT INK GOODS VALANCE (lists of names), 'wa-crest-*' and 'wa-mark-*' coin key gear wave (chain bolt). pickOf(list, n). 58 pictures, 3.4 of 4.2 megapixels: new boards belong to the zones, keep them small
// TOOLS      bar(g, a, b, w, h) beam with grain · beamX beamZ post · sweep(g, path, profile, { smooth, caps }) with rect() ring() · mould(g, [[z, y]..], x0, x1) profile along x · wall(g, x0, x1, y0, y1, z, surf, tint, { holes }) · sideShape · round(k, W, D, (L, face, side) => .., 'frbl') all sides of a box
//            TINT palette · shade(hex, k) · aged(hex, wear, to) · hash noise2 makeRng · hang(c, a, b, h, { uv, w, rows }) cloth
// STYLE LAW  no vermilion bridge or red inns next to a bath house, no real crests, no rising sun, no religious writing (docs/WORLD.md)
// ===========================================================================================================================================
import * as THREE from 'three';
import { Kit, HP, makeRng, prefab, clearPrefabs, clothMaterial } from './wa_core.js';
import { finishMesh, pack, place } from '../gfx/geo.js';
import * as T from './wa_town.js';
import * as C from './wa_castle.js';
import { quay, steps, jetty } from './wa_works.js';
import * as Q from './wa_props.js';
import { lanternString, stoneLantern } from './wa_parts.js';
export * from './wa_core.js';
export * from './wa_roof.js';
export * from './wa_parts.js';
export * from './wa_town.js';
export { fan, castleBase, snowCap, whiteWall, dormer, yagura, keep, pagoda, taiko, drumTower, gateHouse, waterGate, waterGateLeaf, chain } from './wa_castle.js';
export { quay, mooringPost, steps, jetty, piles, festoon, bowDeck, archBridge, coveredBridge, stoneArch, ropeBridge, aqueduct, torii, shimenawa, retaining } from './wa_works.js';
export { bucket, tub, fireBuckets, pot, barrel, barrelStack, bale, baleStack, crate, firewood, ladder, broom, bench, wagasa, cart, yatai, fence, well, shrine, chest, lampPost, clutter } from './wa_props.js';
export * as signs from './wa_signs.js';

// --- chunks ------------------------------------------------------------------------------------------------------------------------------
// A chunk of the world from S = s0 to s1. build(k, L) is called three times and must place the same things each time (use seeds, never Math.random):
//   near (every tile a tile)  up to tileDist (28 m) from the camera, cut along z in slices of 6 m, so that a long chunk costs only what is close
//   mid  (k.mid)              behind that, up to lodDist: flat tiled surfaces with a modelled eaves row, about half of the triangles
//   far  (k.lod)              beyond lodDist, and wherever nobody looks closely: shadows from 26 m on and the water mirror from 20 m on always use it
// Near and mid together are at most 2 draw calls (one index buffer each, drawRange), cloth 1 more, shadows 1 or 2 per cascade. On quality tiers without tiles (quality.tiles === false, or quality.lean) the near version is not built at all.
// The vertices are packed (geo.js pack(): 24 bytes) and the index is cut by the middle of each triangle: no single quad longer than about 20 m along the canal, please.
// share: any string. Chunks with the same share key and length use the same geometry (built once): repeat every second or third street row, it saves memory and start time.
const SL = 6, SHARED = new Map(), clampI = (v, a, b) => v < a ? a : v > b ? b : v;
// index buffer sorted by slices of 6 m; returns the offsets
function slices(geo, L) {
  const I = geo.index.array, P = geo.attributes.position.array, n = Math.max(1, Math.ceil(L / SL)), of = new Uint32Array(n + 1), T = I.length / 3, at = new Uint16Array(T); for (let i = 0; i < T; i++) { const z = (P[I[i * 3] * 3 + 2] + P[I[i * 3 + 1] * 3 + 2] + P[I[i * 3 + 2] * 3 + 2]) / 3; of[(at[i] = clampI(Math.floor(-z / SL), 0, n - 1)) + 1]++; }
  for (let i = 0; i < n; i++) of[i + 1] += of[i]; const p = of.slice(), J = new I.constructor(I.length); for (let i = 0; i < T; i++) { const q = p[at[i]]++ * 3; J[q] = I[i * 3]; J[q + 1] = I[i * 3 + 1]; J[q + 2] = I[i * 3 + 2]; } I.set(J); return of;
}
// the large work arrays go from chunk to chunk (geometry() copies out of them), otherwise most of the start time is spent on growing and collecting them
const POOL = {}, BUFS = ['P', 'N', 'U', 'C', 'M', 'I'];
const borrow = (g, key) => { const p = POOL[key]; if (p) for (const b of BUFS) g[b].a = p[b]; POOL[key] = null; }, giveBack = (g, key) => { const p = {}; for (const b of BUFS) p[b] = g[b].a; POOL[key] = p; };
// a second geometry object on the same buffers (own draw range)
const twin = g => { const t = new THREE.BufferGeometry(); for (const n in g.attributes) t.setAttribute(n, g.attributes[n]); t.setIndex(g.index); t.userData = g.userData; t.boundingBox = g.boundingBox; t.boundingSphere = g.boundingSphere; return t; };
export const chunk = (ctx, o) => raise(ctx, o, shape(o, ctx.quality));
// The arithmetic of a chunk without a graphics card: { near, mid, far, cloth, farCloth, ofN, ofM, ofF, lights, tris }. Also runs in a worker (far/worker.js); raise() makes the meshes of it
export function shape({ s0, s1, seed = 1, snow = 0, lamp = 1, share, build }, q) {
  const L = s1 - s0, tiles = q.tiles ?? !q.lean, id = share && `${share}|${L}|${snow}|${lamp}`; let p = id && SHARED.get(id);
  if (!p) { const make = o => { const k = new Kit({ ...o, seed, snow, lamp, density: q.density }); borrow(k.g, 'g'); build(k, L); const geo = g => g.verts ? g.geometry() : null, r = { g: geo(k.g), c: o.mid && tiles ? null : geo(k.c), lights: k.lights, tris: k.tris }; giveBack(k.g, 'g'); return r; }, a = tiles ? make({}) : null, m = make({ mid: true }), b = make({ lod: true });
    p = { near: a && a.g, mid: m.g, far: b.g, cloth: (a || m).c, farCloth: b.c, lights: (a || m).lights, tris: [a ? a.tris : m.tris, m.tris, b.tris] }; for (const [g, o] of [['near', 'ofN'], ['mid', 'ofM'], ['far', 'ofF']]) if (p[g]) { p[o] = slices(p[g], L); pack(p[g]); } if (id) SHARED.set(id, p); }
  clearTimeout(timer); timer = setTimeout(clearCaches, 8000); timer.unref?.(); return p;
}
export function raise(ctx, { s0, s1, name, lodDist = 95, tileDist, cast = true, far = 0, behind, share }, p) {
  const L = s1 - s0, id = share, reach = tileDist ?? ctx.quality.tileDist ?? 28, S = ctx.mats.surface, object = new THREE.Group(), lod = new THREE.Group(), N = Math.max(1, Math.ceil(L / SL)), put = (o, g, mat, { cast: c = cast, own = !!id } = {}) => { if (!g) return null; const m = place(finishMesh(new THREE.Mesh(own ? twin(g) : g, mat), { cast: c, name })); o.add(m); return m; };
  // what the camera sees never throws the shadow itself: `cm` (middle version, close by) and `cf` (far version, the rest) do, on layer 1 only. In the water: middle version for the first metres, then the far one
  const off = cast ? 2 : 0, near = put(object, p.near, S, { cast: false }), mid = put(object, p.mid, S, { cast: false }), only = g => { const m = put(object, g, S, { own: true, cast: false }); if (m) { m.layers.mask = off; m.visible = false; } return m; }, cm = cast ? only(p.mid) : null, cf = only(p.far);
  if (p.cloth) put(object, p.cloth, clothMaterial(ctx)); put(lod, p.far, S); if (p.farCloth) put(lod, p.farCloth, clothMaterial(ctx)); let oldA = -1, oldB = -1; if (near) near.visible = false; let c = null; object.userData.kit = { near, mid, cm, cf, off };      // for the echoes of world/index.js
  const show = (m, of, a, b) => { if (!m) return; const i0 = of[clampI(a, 0, N)] * 3, i1 = of[clampI(b, 0, N)] * 3; m.visible = i1 > i0; if (m.visible) m.geometry.setDrawRange(i0, i1 - i0); };
  // from, to: world z of the slab that receives the shadows (from > to); a wall of height h stands up to lean * h metres before it. zMid: the middle version up to there
  if (cast) object.userData.cast = (from, to, lean, zMid) => { const h = (p.top ??= p.mid ? p.mid.boundingBox.max.y * (p.mid.userData.pack?.s ?? 1) + (p.mid.userData.pack?.c.y ?? 0) : 0) + 1, a = Math.floor((c.z - from - Math.max(0, -lean) * h) / SL), b = Math.ceil((c.z - to + Math.max(0, lean) * h) / SL), m = zMid > 1e8 ? a : clampI(Math.ceil((c.z - zMid) / SL), Math.max(a, 0), Math.max(b, 0)); show(cm, p.ofM, a, m); show(cf, p.ofF, m > a && m > 0 ? m - 1 : a, b); };
  object.userData.mirror = on => { if (on) { const m = clampI(Math.ceil((c.z - ctx.camera.position.z + 20) / SL), 0, N), a = Math.max(0, m - 5); if (near) near.visible = false; show(mid, p.ofM, a, m); show(cf, p.ofF, m ? m - 1 : 0, N); if (cf) cf.layers.mask = 3; } else { if (cf) cf.layers.mask = off; if (near) { show(near, p.ofN, oldA, oldB); show(mid, p.ofM, oldB, N); } else show(mid, p.ofM, 0, N); } };      // Pipeline._mirror
  const update = near && mid ? (dt, t, c) => { const cam = ctx.camera, d = cam.position.z - c.z, back = cam.matrixWorld.elements[10] < .95 ? -20 : -8, a = clampI(Math.floor((back - d) / SL), 0, N), b = clampI(Math.ceil((reach - d) / SL), a, N); if (a === oldA && b === oldB) return; oldA = a; oldB = b; show(near, p.ofN, a, b); show(mid, p.ofM, b, N); // d: metres from the camera to the start of the chunk. Nothing beside or behind the camera is drawn as long as it looks down the canal
    } : null;
  c = ctx.world.add({ s0, s1, object, lod, lodDist, name, far, update, ...(behind ? { behind } : {}) }); c.lights = p.lights; c.tris = p.tris; return c;
}
// frees the CPU side caches (prefabs, shared chunk geometry records). Happens by itself some seconds after the last chunk()
let timer = 0;
export const clearCaches = () => { clearPrefabs(); SHARED.clear(); for (const k in POOL) POOL[k] = null; };

// A whole side of a street: fills `len` metres from s with houses of the given kinds, each one another variant, next to each other as in an old town.
// clear: list of [from, to] in metres that stay free (bridge landings, stairs, trees, gates)
// kinds: list of [weight, 'machiya' | 'hatago' | 'kura' | 'nagaya' | 'minka' | 'bathHouse' | 'gap'] ; x = world x of the fronts (positive), y = ground
export function street(k, side, { x, y, s = 0, len = 60, seed = 1, kinds = [[6, 'machiya'], [2, 'hatago'], [1, 'kura'], [1, 'gap']], jitter = .35, variants = 10, opts = {}, clear = [] } = {}) {
  const r = makeRng(seed * 31 + (side === 'L' ? 7 : 19)), d = side === 'L' ? -1 : 1, tot = kinds.reduce((a, q) => a + q[0], 0), out = []; let p = s; const end = s + len;
  for (let guard = 0; p < end - 4.6 && guard < 60; guard++) {
    let stop = end; for (const [a, b] of clear) { if (p >= s + a - .01 && p < s + b) p = s + b; else if (s + a > p && s + a < stop) stop = s + a; } if (stop - p < 4.6) { p = stop; if (stop === end) break; continue; }
    let q = r() * tot, kind = 'machiya'; for (const [w, n] of kinds) { if ((q -= w) < 0) { kind = n; break; } } const v = r.int(1, variants), left = stop - p; let W, D = 9;
    if (kind === 'hatago' && left < 14) kind = 'machiya'; if ((kind === 'nagaya' || kind === 'minka') && left < 15) kind = 'machiya'; if (kind === 'gap') { p += r.range(1.2, 2.6); continue; }
    if (kind === 'machiya') { W = r.pick([5.4, 7.2, 7.2, 9]); if (W > left) W = left; if (left - W < 4.6) W = Math.min(left, 9.6); W = Math.round(W * 10) / 10; } else if (kind === 'hatago') { W = r.pick([13.3, 15.2, 17.1]); if (W > left) W = Math.floor(left); D = 11; } else if (kind === 'kura') W = Math.min(left, r.pick([5.6, 6.4])); else if (kind === 'minka') { W = Math.min(left, r.pick([10.8, 12.6])); D = 8; p += 1.1; } else W = Math.min(left, 14.4);
    const set = kind === 'machiya' ? jitter * r() : kind === 'kura' ? r() * 1.2 : 0; k.at(side, d * (x + set), y, p, W, () => prefab(k, `${kind}|${W}|${v}|${JSON.stringify(opts[kind] || 0)}`, q => (T[kind] || C[kind])(q, { W, D, seed: v, ...(opts[kind] || {}) }))); out.push({ kind, s: p, W }); p += W + (kind === 'kura' ? .8 : kind === 'minka' ? 1.6 : r() < .3 ? .5 : .06);
  } return out;
}

// A complete bank for one side: quay with coping and moss, stone steps, timber landings, paved street, a row from street(), lamps, clutter at the walls, stalls, lantern strings.
// x = edge of the quay (13.5 in the canal, 7.4 on the aqueduct), front = distance of the house fronts, depth = how far the ground goes behind the edge. Returns the houses of the row
export function bank(k, side, { clear = [], x = 13.5, y = 1.6, s = 0, len = 60, front = 17, depth = 30, seed = 1, kinds, opts, variants, houses = true, back = 1, face = 'cut', ground, groundTint, landings = 1, stairs = 1, boats = 1, lamps = 12, lampKind = 'andon', dense = .8, stalls = 0, strings = 0, stringCol, moor = 7, wide = [] } = {}) {
  const r = makeRng(seed * 57 + (side === 'L' ? 3 : 11)), d = side === 'L' ? -1 : 1, f = front - x, gaps = [], land = [], keep = clear.map(([a, b]) => side === 'R' ? [len - b, len - a] : [a, b]).sort((p, q) => p[0] - q[0]), hit = (a, b) => keep.some(([p, q]) => a < q && b > p);   // keep: the free places in the frame of the quay
  for (let i = 0; i < stairs; i++) { const a = len * (i + .2 + .5 * r()) / stairs; if (!hit(a - .5, a + 3.1) && !wide.length) gaps.push([a, a + 2.6]); } for (const [a, b] of wide) gaps.push(side === 'R' ? [len - b, len - a] : [a, b]); for (let i = 0; i < landings; i++) land.push(len * (i + .1 + .6 * r()) / landings);
  k.at(side, d * x, 0, s, len, () => { quay(k, { W: len, top: y, D: depth, seed, face, gaps, gapD: 3.3, moor, ...(ground !== undefined ? { street: ground } : {}), ...(groundTint ? { streetTint: groundTint } : {}) });
    for (const [a, b] of gaps) steps(k, { x0: a, x1: b, top: y, out: false, seed: seed + a | 0, rise: .18, tread: .3 });
    for (const a of land) { const w = 4 + 3 * r(); if (a + w < len && !hit(a, a + w) && !gaps.some(([p, q]) => p < a + w + .4 && q > a - .4)) { jetty(k, { x0: a, x1: a + w, out: 1.5, y: .7, seed: seed + a | 0 }); if (r() < boats) { const X = a + w * (.3 + .4 * r()), load = r.int(0, 3); T.boatHull(k, X, -.14, 2.25, 5.2, 1.2, { yaw: HP + .05 * (r() - .5) }); if (load === 1) Q.baleStack(k, X - .5, -.04, 2.25, { n: 3, rows: 2, r: .19, l: .62, deep: 2 }); else if (load === 2) for (let i = 0; i < 3; i++) Q.barrel(k, X - .8 + i * .62, -.04, 2.25, { r: .25, h: .46 }); } } }
    const free = p => !gaps.some(([a, b]) => p > a - .5 && p < b + .5) && !hit(p - .3, p + .3); if (lamps) for (let p = lamps * (.3 + .3 * r()); p < len; p += lamps * (.8 + .4 * r())) if (free(p)) r() < .22 ? stoneLantern(k, p, y, -.75, { h: 1.7 }) : Q.lampPost(k, p, y, -.75, { kind: lampKind });
    for (let i = 0; i < stalls; i++) { const p = len * (i + .5) / stalls + (r() - .5) * 2; if (!free(p - 1.4) || !free(p + 1.4)) continue; Q.yatai(k, p, y, -f + 1.9, { kind: r.int(0, 2), a: r.pick(['#c43a28', '#2d5a86', '#3f6b4a', '#c98a2c']), seed: r.int(1, 99), roofKind: r() < .75 ? 'cloth' : 'wood' }); }
    if (dense) { let a = .5; for (const [p, q] of [...keep, [len - .5, len]]) { if (p - a > 1) Q.clutter(k, a, Math.min(p, len - .5), y, -f + .55, { seed: seed + 5 + (a | 0), dense }); a = Math.max(a, q); } } if (strings) for (let i = 0; i < strings; i++) { const p = len * (i + .5) / strings, w = len / strings * .46; lanternString(k, [p - w, y + 4.6, -f + 1.3], [p + w, y + 4.6, -f + 1.3], { n: Math.round(w * 1.5), sag: .8, r: .17, cols: stringCol }); } });
  // rows behind the fronts, always in the far version: roofs over roofs in the gaps and from the top of a jump
  if (houses) for (let i = 1; i <= back; i++) { const old = k.lod; k.lod = true; street(k, side, { x: front + 12.5 * i, y: y + .5 * i, s, len, seed: seed + 100 * i, kinds: [[7, 'machiya'], [2, 'kura'], [.7, 'hatago'], [1.5, 'gap']], jitter: 2.5 }); k.lod = old; }
  return houses ? street(k, side, { x: front, y, s, len, seed, kinds, opts, variants, clear }) : [];
}
