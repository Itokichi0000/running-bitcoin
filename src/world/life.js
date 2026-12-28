// ---------------------------------------------------------------------------------------------------------
// LIFE KIT  (ctx.life): trees, people, boats of other people, cloth, birds, animals, koi, smoke. Everything here is instanced and shared by the whole ring.
//
// HOW TO USE IT.  Call the functions while a zone is built. `group` is the object of a chunk (or any group inside it); positions are LOCAL to it: x and y as in the world, z = -(S - s0).
//   The calls only store what stands where. Every frame the pools are filled from the chunks that are switched on, so nothing has to be updated, removed or cleaned up, and a hundred calls cost
//   as many draw calls as one. Same seed = same result. A group must hang under its chunk (world.add) before the first frame, it may be rotated only by the fields given here (yaw), not by the group.
//   Local yaw 0 looks towards -z (the way we travel), positive = to the left. y of the quay: CANAL.QUAY_Y. Water: y = 0.
//
// PLANTS     trees(group, { kind, list: [[x, y, z, scale = 1, yaw?], ..], seed, snow: 0..1, hue, variant: 0 | 1, exact, ropes })
//   kind     'sakura' cherry in bloom 6 to 7 m high, 11 m wide | 'pine' black pine in clouds 6 to 8 m (ropes: 1 = winter ropes from a pole) | 'maple' 6 to 8.5 m | 'willow' 7 m, strands to 1 m above the ground
//            'bamboo' clump of 7 to 9 culms, 9 to 12 m | 'cedar' 27 to 33 m, bare below, for the gate forest | 'bush' clipped, 1.5 m wide | 'azalea' the same in flower
//            'fern' 'grass' 'susuki' (plume grass) 'reed' 'iris'   clumps about 1 m wide and high | 'moss' cushions 1.5 m wide | 'wisteria' 2 m of blossom hanging 1.1 m down from y (yaw 0: runs along x)
//   hue      maples only: 'green' 'mixed' 'gold' 'orange' 'red' 'crimson' or [lo, hi] (0 green .. 1 crimson)
//   yaw      without it sakura, willow and pine lean and reach towards x = 0, over the water; the rest is turned at random. Size varies by about 10 %, exact: 1 keeps it as given.
//   Crowns are wide: a sakura on the edge of the quay reaches 5 m over the water. Keep them out of the lanes (|x| < 5) below 9 m or scale them.
// PEOPLE     people(group, { x0, x1, y, z0, z1, count, walk: 0..1, dress, seed, wave: 0..1, look, axis, dir })      a strip of quay with `count` people; walk = share of them that walks up and down
//            people(group, { list: [[x, y, z, yaw?, { dress, pose, options: ['umbrella', ..], body, scale }], ..], dress, seed, wave })                         people at given places
//   dress    'spring' 'summer' 'autumn' 'winter' 'neon' 'worker' 'yukata' (festival, strong colours) 'odori' (dancers, all alike)      body 0 robe, 1 jacket and leggings, 2 long coat
//   pose     free wave hold punt fold stick fan yoke sit (on the heels) point lean (on a railing) eat carry clap dance drum pull cheer talk shade hips work perch (on a bench or edge .45 high)      dance, drum, pull and clap keep the beat of the music
//   options  knot (bow at the back: a woman) bun bob topknot haori hat band kerchief scarf cape apron umbrella bundle yoke stick fan lantern pole snack tray child rider (a child on the shoulders)   (one hand holds one thing)
//   wave     this share lifts an arm when the runner comes near. Nobody is nearer than what you give: keep them .4 m from the edge.
// BOATS      boats(group, { list: [[x, z, yaw?, kind?, { speed, crew: false, dress }], ..] })      or      boats(group, { x, z0, z1, count, speed, kinds, guests, seed })
//   kind     'ferry' 7.4 m slim, man at the pole, guests | 'fishing' 6.6 m with nets, rod, lamp | 'goods' 8.4 m with straw awning | 'sail' 9.6 m, sail 5 m wide 7 m high | 'raft' 8.5 m of logs, two men
//   speed    m/s, 0 = moored, > 0 away from the runner, < 0 towards him. In the strip form the boats go round inside z0..z1. Their hull is up to 2.2 m wide: x = 12 beside the quay.
// CLOTH      banners(group, { list: [[x, y, z, scale?, yaw?, name?], ..], name, seed, wind })      standing banners 5.3 m high; name: natsu sake soba juku yuku machi oku toshi, for the festival oiri ame maigo suzu taiko (NOBORI in life_cloth.js)
//            koinobori(group, { list: [[x, y, z, height = 11, carps = 3], ..], seed })               masts of peeled cedar with a wheel of arrows, a ribbon and carp streamers; carps 0 = only the mast, to tie ropes to
//            streamers(group, { a: [x, y, z], b: [x, y, z], kind: 'flags' | 'koi' | 'cloth' | 'rope', size, count, sag, length, tone, seed, wind })      a rope with things on it. cloth = dyed strips hung to dry
// AIR        birds(group, { kind: 'crane' | 'gull' | 'swallow' | 'crow' | 'kite', x, y, z, r, count, speed, seed })      circle round a place; cranes and crows fly in a line: { from: [x, z], to: [x, z], y }
//            smoke(group, [[x, y, z, scale?], ..], { kind: 'chimney' | 'kitchen' | 'steam' })      rises and drifts from this point (chimney 5 m, the others 2 m high)
// ANIMALS    animals(group, { kind: 'cat' | 'loaf' | 'dog' | 'sitdog' | 'egret' | 'crow' | 'gull' | 'duck', list: [[x, y, z, yaw?, scale?], ..], seed })      ducks(group, { x, z, r, count })      koi(group, { list: [[x, z, r, count], ..] })
//
// ALL AT ONCE strip(group, { zone, side: -1 | 1, len, x = 13.6, w = 3, y = 1.6, seed, density, people, boats, skip: [] })      a ready mixture for one side of a chunk, see life_strip.js
//
// COST, measured with strip() on both sides of the whole ring (medium): 21 to 32 pools are drawn by the camera (gorge, castle, matsuri), 70 to 120 draw calls with the water mirror and the shadow maps, 0.10 to 0.24 M triangles for the
//   camera, 0.05 to 0.6 ms of script per frame (on a loaded machine), no allocation. life.stats() tells what is drawn right now. Near models: sakura 9 to 13 k triangles up to 34 m, 3 to 4 k up to 105 m; person 2 k up to 24 m, then 450.
//   Pools have a fixed size: what does not fit is drawn with the next cheaper model or, when that is full too, left out in the order of the calls. SPECIES (life_trees.js) and life_crowd.js hold the sizes. Good density per 60 m and side: 4 trees, 8 to 18 people, 1 or 2 boats, 5 banners.
// WIND blows down the canal (-z) and a little to the right, like the wind of weather.js; it is a function of place and time in each vertex shader. Lights, shadows, water mirror and probes are handled by the pools (pool.js).
// ---------------------------------------------------------------------------------------------------------
import * as THREE from 'three';
import { Pool, A } from './pool.js';
import { makeRng } from '../util.js';
import { buildLeafAtlas } from './life_leaf.js';
import { SPECIES, TUFTS, treeMaterial } from './life_trees.js';
import { people } from './life_crowd.js';
import { cloth } from './life_cloth.js';
import { boats } from './life_boats.js';
import { animals } from './life_animals.js';
import { strip } from './life_strip.js';

export default async function build(ctx) {
  const { scene, world, quality } = ctx, t0 = [performance.now()], pause = () => performance.now() - t0[0] < 30 ? null : new Promise(r => setTimeout(() => { t0[0] = performance.now(); r(); }));      // let the loading bar move, but not more often than needed: every pause costs some ms
  buildLeafAtlas(quality.leaf || 2048); await pause();
  const E = new Float64Array(16), cam = { x: 0, y: 0, z: 0, fx: 0, fz: -1, k: 1, cull: true, dt: 0, t: 0 }, pools = [], parts = [];
  // --- what every part of the kit shares ------------------------------------------------------------------------
  const chunkOf = group => { let o = group; while (o.parent && o.parent !== world.root) o = o.parent; return world.chunks.find(c => c.object === o || c.lod === o) || null; };
  const core = { ctx, cam, A, quality, dens: quality.density, pause,
    pool(...a) { const p = new Pool(...a); pools.push(p); return p; },
    active(it) { if (it.chunk === undefined) it.chunk = chunkOf(it.group); return it.chunk ? it.chunk.on : it.group.visible; },
    // a chunk can stand at several spots of the way at once (world/index.js):   for (let u = 0, U = spots(it); u < U; u++) { const e = at(it, u); ... }   e[12], e[13], e[14] = world position of the group there
    spots(it) { return core.active(it) ? it.chunk ? it.chunk.n : 1 : 0; }, at(it, u) { const e = it.group.matrixWorld.elements; E[12] = e[12]; E[13] = e[13]; E[14] = e[14] + (it.chunk ? it.chunk.off[u] : 0); return E; },
    // conservative horizontal frustum test of a circle with radius r around (dx, dz) from the camera
    seen(dx, dz, r) { if (!cam.cull) return true; const f = dx * cam.fx + dz * cam.fz, s = Math.abs(-dx * cam.fz + dz * cam.fx); return f > -r && s * cam.k < f + r * 1.6 + 1; } };
  const life = ctx.life = {};
  for (const f of [trees, people, cloth, boats, animals]) { const p = await f(core); parts.push(p); Object.assign(life, p.api); await pause(); }

  life.strip = (group, o) => strip(life, group, o);

  // the lower the sun, the further ahead stands what throws its shadow to here (trees of up to 12 m)
  function sync(dt, t) { cam.dt = dt; cam.t = t; const L = ctx.G.uSunDir.value, N = Pool.near; N[0] = cam.z + 24; N[1] = cam.z - 50 - Math.min(120, 12 * Math.max(0, -L.z) / Math.max(L.y, .08)); for (let i = 0; i < pools.length; i++) pools[i].begin(); for (let i = 0; i < parts.length; i++) parts[i].sync(dt, t); for (let i = 0; i < pools.length; i++) pools[i].end(); }
  const fwd = new THREE.Vector3();
  life.postUpdate = (dt, t) => { const c = ctx.camera; fwd.set(0, 0, -1).applyQuaternion(c.quaternion); const l = Math.hypot(fwd.x, fwd.z) || 1; cam.fx = fwd.x / l; cam.fz = fwd.z / l; cam.x = c.position.x; cam.y = c.position.y; cam.z = c.position.z; cam.k = c.projectionMatrix.elements[0] * Math.max(.4, l); cam.cull = true; sync(dt, t); };
  // reflection probes: show the pools (cheap models) around the capture point too
  const f0 = world.focus.bind(world); world.focus = S => { const z = f0(S); cam.x = 0; cam.y = 7; cam.z = z; cam.fx = 0; cam.fz = -1; cam.cull = false; sync(0, 0); return z; };
  // for tests: [[pool, instances, only mirror + shadow, triangles of the model] ..], and how many draw calls all pools made since the last question
  life.stats = () => { const d = Pool.draws; Pool.draws = 0; return { draws: d, camera: pools.filter(p => p.n && p.passes.includes('v')).length, tris: pools.reduce((a, p) => a + p.n * p.mesh.geometry.index.count / 3, 0) | 0, pools: pools.map(p => [p.mesh.name, p.n, p.nl, (p.mesh.geometry.index.count / 3) | 0]).filter(a => a[1] + a[2]) }; };
  return life;
}

// ---- trees and plants -----------------------------------------------------------------------------------------
async function trees(core) {
  const { ctx, cam, A, spots, at, seen, quality } = core, mat = treeMaterial(ctx), S = {}, groves = [], kq = quality.trees || .9;
  for (const k in SPECIES) { const s = SPECIES[k], V = []; for (let v = 0; v < s.n; v++) { const L = []; for (let l = 0; l < s.lods; l++) { const last = l === s.lods - 1; L.push(core.pool(ctx.scene, s.make(v, l, quality).geometry(), mat, s.cap[l], { data: true, name: `life-${k}${v}-${l}`, passes: l === 0 && s.lods > 1 ? 'v' : k === 'moss' ? 'v' : k === 'wisteria' ? 'vm' : k === 'tuft' || k === 'yukitsuri' ? 'vm' : 'vms', lateCap: l === 1 ? s.cap[0] + 24 : 0 })); } V.push(L); await core.pause(); } S[k] = { ...s, V, d2: s.dist.map(d => (d * kq) ** 2) }; }
  // colour ranges of a maple by name
  const HUE = { green: [.02, .22], mixed: [.18, .95], gold: [.26, .46], orange: [.45, .66], red: [.66, .84], crimson: [.84, 1] };
  function add(group, o) {
    const kind = o.kind || 'sakura', tuft = TUFTS.indexOf(kind), azalea = kind === 'azalea', s = S[tuft >= 0 ? 'tuft' : azalea ? 'bush' : kind]; if (!s) { console.warn('life.trees: unknown kind', kind); return null; }
    const r = makeRng((o.seed ?? 1) * 23 + 7), hue = HUE[o.hue] || (Array.isArray(o.hue) ? o.hue : HUE.mixed), list = [], lean = kind === 'sakura' || kind === 'willow' || kind === 'pine';
    for (const [x, y, z, sc = 1, yaw] of o.list) { const w = yaw !== undefined ? yaw : lean ? (x > 0 ? Math.PI : 0) + r.range(-.7, .7) : kind === 'wisteria' ? 0 : r() * 6.283, q = sc * (o.exact ? 1 : r.range(.88, 1.1)), sy = o.exact ? 1 : r.range(.94, 1.1);
      const it = { x, y, z, c: Math.cos(w), s: Math.sin(w), sx: q, sy: q * sy, v: r.int(0, s.n - 1), snow: o.snow || 0, hue: r.range(hue[0], hue[1]), rnd: tuft === 0 ? .55 : tuft === 2 ? .3 : tuft > 0 ? .08 : azalea ? 0 : r(), cell: tuft >= 0 ? 1 + tuft : azalea ? 2 : 0 }; list.push(it); }
    if (o.variant !== undefined) for (const it of list) it.v = o.variant % s.n; groves.push({ group, s, list }); if (kind === 'pine' && o.ropes) groves.push({ group, s: S.yukitsuri, list }); return null;
  }
  function sync() {
    A[8] = A[18] = A[19] = 0; const cull = cam.cull;
    for (let n = 0; n < groves.length; n++) for (let u = 0, U = spots(groves[n]); u < U; u++) { const it = groves[n], e = at(it, u), L = it.list, s = it.s, d2 = s.d2, last = s.lods - 1, far = s.far ? s.far * s.far : 1e9;
      for (let i = 0; i < L.length; i++) { const c = L[i], x = e[12] + c.x, z = e[14] + c.z, dx = x - cam.x, dz = z - cam.z, q = dx * dx + dz * dz; if (q > far) continue; const vis = seen(dx, dz, s.r * c.sx); if (!vis && (q > 8100 || last === 0)) continue;
        const V = s.V[c.v]; let l = 0; if (cull) while (l < last && q > d2[l]) l++; else l = last;
        A[0] = x; A[1] = e[13] + c.y; A[2] = z; A[3] = c.c; A[4] = c.s; A[5] = A[7] = c.sx; A[6] = c.sy; A[12] = c.snow; A[13] = c.hue; A[14] = c.rnd; A[15] = c.cell;
        if (!vis) { if (last > 0) V[1].late(); continue; }
        if (l === 0 && last > 0) { if (V[0].put()) { V[1].late(); continue; } l = 1; }
        while (!V[l].put() && l < last) l++; } }
  }
  return { api: { trees: add }, sync };
}
