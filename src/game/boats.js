// ---------------------------------------------------------------------------
// 舟の鎖 — the chains of boats. acquire() hands out light-weight Object3D handles; every frame all hulls (the three lanes and the boats of other people further
// out) are gathered into a handful of InstancedMeshes, one per kind and level of detail, so the whole fleet costs about 20 draw calls for the camera and 10 in the water,
// whatever its size. In the water the nearest hulls are drawn in their middle model (Batch.mirrorFor).
// Local z of a handle: 0 = end facing the runner, -length = far end. Shapes: boats_hull.js, materials: boats_mat.js.
//
//   acquire({ cars, line?, kind: 'tail' | 'head' | 'parked', seed, type? }) -> Object3D     'tail' stern towards the runner, 'head' bow towards him. type 0..5 forces a kind of boat
//        (0 guest boat, 1 rice-bale freighter, 2 floating storehouse, 3 state barge, 4 charcoal boat, 5 fireworks boat); otherwise the place on the ring and the seed decide
//   release(o)   length(cars)   outer: [{ x, dir, v, boats: [{ d, cars, v }] }]   setLod(a, b)   stats() -> [[batch, instances, triangles]]
//   outerAt(S)   true where boats of other people may lie at x = ±9.4 (nobody may build inside |x| < 11.2 there)
//   press(x, z, y)  the runner stands at x, z (world) and presses the hull under him down by y (metres, negative; 0: not at all). The chain he is on lies still, all others heave
//   lamps        { n, a: [x, y, z, r, g, b, size] } glows of this frame in the space of the boat frame, drawn by props.js
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { BOAT, HULL_PITCH, CANAL, LOOP, YEAR, zoneAt, waterHalf } from '../config.js';
import { makeRng, mod, clamp } from '../util.js';
import { boatMaterials, Batch, KINDS, NAMES, ROWS } from './boats_mat.js';
import { body, link, clutter, proxy } from './boats_hull.js';
import { course } from '../course.js';

const LEN = BOAT.HULL_LEN, TURN = 1, FIRST = 2, LAST = 4, RIDE = 8;
// how often each kind turns up in each zone: guest, bales, storehouse, barge, charcoal, fireworks
const MIX = { spring: [5, 4, 2, 2, 1, 0], matsuri: [5, 3, 1, 2, 0, 2], torii: [3, 4, 1, 2, 2, 0], mill: [2, 5, 3, 0, 3, 0], vault: [2, 2, 6, 1, 1, 0], gorge: [4, 4, 1, 4, 1, 0], castle: [4, 2, 3, 2, 4, 0], neon: [5, 1, 1, 3, 1, 3],
  sea: [3, 4, 1, 3, 1, 1], abyss: [3, 2, 5, 1, 1, 1], crystal: [2, 3, 3, 3, 3, 0], moon: [4, 3, 2, 1, 2, 0], lotus: [5, 3, 1, 2, 0, 1], forge: [1, 2, 4, 3, 5, 0], cloud: [4, 4, 1, 3, 1, 1], stars: [5, 1, 3, 1, 1, 4] };
// Boats of other people drift only where the channel is wide and open: in the spring and at the festival, 0 .. 680, and from the castle to the last gate, 1500 .. 2040. They count in metres of the way (V, course.js)
const OUT0 = 1508, OUT1 = 672, spring = V => (V > course.total / 2 ? V - course.total : V);
export const outerAt = S => { S = mod(S, LOOP); return waterHalf(S) > 12 && (S > OUT0 && S < YEAR || S < OUT1); };

export default function build(ctx) {
  const { boatFrame, camera, quality, G } = ctx, mat = boatMaterials(ctx).inst, VIEW = quality.view, q = quality.level; let LOD0 = q < 1 ? 16 : q < 2 ? 20 : q < 3 ? 26 : 40, LOD1 = q < 2 ? 55 : q < 3 ? 95 : 130;
  const all = [], batch = (geo, max, o) => { const b = new Batch(geo, mat, max, o); boatFrame.add(b.mesh); all.push(b); return b; };
  const bB = Array.from({ length: KINDS }, (_, k) => [0, 1, 2].map(l => batch(body(k, l), [18, 58, 230][l], { name: 'boat' + k + 'abc'[l] }))); for (const b of bB) b[1].mirrorFor(b[0]);
  const bLink = [batch(link(0), 24, { name: 'link', noMirror: true }), batch(link(1), 260, { name: 'linkFar', noMirror: true })], bThing = [0, 1, 2, 3, 4].map(v => batch(clutter(v), 24, { name: 'things' + v, noMirror: true })), bProx = batch(proxy(), 240, { visible: false, name: 'boatShadow' });
  // lamps visible this frame (read by props.js for its glow sprites): x, y, z in frame space, r, g, b, size
  const COL = ROWS.map(r => new THREE.Color(r.light)), lamps = { n: 0, max: 120, a: new Float32Array(120 * 7) }, lamp = (x, y, z, c, s) => { if (lamps.n >= lamps.max) return; const o = lamps.n++ * 7, A = lamps.a, k = G.uLamp?.value ?? .5; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = c.r * k; A[o + 4] = c.g * k; A[o + 5] = c.b * k; A[o + 6] = s; };

  const dip = { x: 0, y: 0, z: 0 };      // place of the runner in the frame, how far the hull under him is pressed down (metres, negative)
  // one chain at (x, y, z) of the frame; v = velocity relative to the frame (m/s), camZ = camera z in frame space
  // amp 0 .. 1: how much it heaves on the water. The hull he comes down on dips under him (press(), called by the runner, who sinks with it)
  function emit(t, x, y0, z, vx, vy, vz, camZ, amp) {
    const { cars, turn } = t; if (z - cars * HULL_PITCH > camZ + 12 || camZ - z > VIEW) return;
    for (let i = 0; i < cars; i++) {
      const cz = z - i * HULL_PITCH, d = camZ - cz; if (d < -HULL_PITCH - 12) continue; if (d > VIEW) break; const y = dip.y && Math.abs(x - dip.x) < 1.9 && cz + .4 >= dip.z && cz - HULL_PITCH + .4 < dip.z ? y0 + dip.y : y0, k = t.kinds[i], seed = t.seeds[i], num = t.nums[i], a = k + 8 * t.names[i], fl = turn | (i ? 0 : FIRST) | (i < cars - 1 ? 0 : LAST) | RIDE, sw = amp * .49;
      if (d < 430) bProx.add(x, y - amp * .055, cz, 0, 0, 0, 0, 0, 0, 0); if (d < -HULL_PITCH - 1) continue;
      const l = d < LOD0 ? 0 : d < LOD1 ? 1 : 2, b = bB[k][l]; turn ? b.addTurned(x, y, cz, LEN, vx, vy, vz, a, fl + sw, seed, num) : b.add(x, y, cz, vx, vy, vz, a, fl + sw, seed, num);
      if (i < cars - 1 && d < 300) bLink[d < LOD0 + 6 ? 0 : 1].add(x, y, cz, vx, vy, vz, a, fl & ~RIDE, seed, num);
      if (d < 60) { const h = t.things[i]; if (h < 5) { const c = bThing[h]; seed > .5 ? c.addTurned(x, y, cz, LEN, vx, vy, vz, a, (RIDE | TURN) + sw, seed, num) : c.add(x, y, cz, vx, vy, vz, a, RIDE + sw, seed, num); } }
      if (!i && d > 1 && d < 460) {      // the glow sits in the middle of the lantern (boats_hull.js, ends()) and rides with the hull (the same sums as DEFORM in boats_mat.js), or it stands beside it like a sticker
        const far = 1 + d * .009, T = G.uTime.value, sg = turn ? -1 : 1, oz = turn ? cz - LEN : cz, zc = oz - sg * 8.6, q1 = T * 1.05 + zc * .115 + x * .7, q2 = T * 1.71 + zc * .19 + x, A = sw * 2, hv = .034 * Math.sin(q1) + .010 * Math.sin(q2), sl = .115 * .034 * Math.cos(q1) + .19 * .010 * Math.cos(q2), rl = (.0135 * Math.sin(T * .83 + zc * .21 + x) + .0055 * Math.sin(T * 1.57 + zc * .37 + x * 3)) * A, lz = turn ? -LEN + .16 : -.16;
        for (let s = -1; s < 2; s += 2) lamp(x + s * 1.14 - 3.23 * rl * sg, y + 3.23 + s * 1.14 * rl * sg + (hv + (lz + 8.6) * sg * sl) * A, cz - .16, COL[k], .60 * far); }
    }
  }

  // --- pooled handles ---------------------------------------------------------
  const pool = [], active = [], put = { r: null, sum: 0 };
  let lastName = 0; const pickKind = (r, id) => { const w = MIX[id] || MIX.spring; let n = r() * (w[0] + w[1] + w[2] + w[3] + w[4] + w[5]); for (let k = 0; k < KINDS; k++) if ((n -= w[k]) < 0) return k; return 0; };
  // what the hulls of a chain are is decided when the place of the chain is known: other boats in other parts of the ring. The block numbers count on from hull to hull, as they do in a chain
  function dress(t, S) {
    const r = makeRng(t.seed * 131 + 7 + (Math.floor(mod(S, LOOP) / 60) * 977 | 0)), id = zoneAt(mod(S, LOOP)).id, own = t.type ?? pickKind(r, id), n0 = 981000 + r.int(0, 8800), n1 = lastName = (lastName + 1 + r.int(0, 2)) % NAMES.length;      // neighbours never carry the same name
    for (let i = 0; i < t.cars; i++) { t.kinds[i] = t.type !== undefined || r.chance(.55) ? own : pickKind(r, id); t.seeds[i] = r(); t.nums[i] = n0 + (t.turn ? t.cars - i : i); t.names[i] = (n1 + i * 3) % NAMES.length; const h = r(); t.things[i] = h < .13 ? 3 : h < .36 ? 0 : h < .58 ? 1 : h < .80 ? 2 : 4; }
  }
  const blank = () => ({ cars: 0, turn: 0, seed: 0, type: undefined, kinds: new Uint8Array(64), names: new Uint8Array(64), things: new Uint8Array(64), amp: 0, seeds: new Float32Array(64), nums: new Uint32Array(64), px: 0, py: 0, pz: 0, fresh: true });
  const setup = (t, { cars = 3, line = 0, kind = 'tail', seed = 0, type } = {}) => { t.cars = cars; t.turn = kind === 'head' ? TURN : 0; t.seed = seed + line * 17; t.type = type; return t; };
  function acquire(o = {}) { const h = pool.pop() || new THREE.Object3D(); if (!h.userData.boat) h.userData.boat = blank(); h.name = 'boat'; h.visible = true; h.position.set(0, 0, 0); h.rotation.set(0, 0, 0); const t = setup(h.userData.boat, { ...o, cars: Math.min(64, o.cars ?? 3) }); t.fresh = true; h.userData.length = length(t.cars); active.push(h); return h; }
  function release(h) { h.removeFromParent(); const i = active.indexOf(h); if (i >= 0) { active[i] = active[active.length - 1]; active.pop(); pool.push(h); } }
  const length = n => n * HULL_PITCH - BOAT.HULL_GAP;

  // --- boats of other people ------------------------------------------------------------
  // Their place is a function of our own place S alone, so every place on the ring always shows the same picture: near end N(S) = P + k (S - P), where P is the place at which we come level with
  // them; k > 0: they drift our way, slower than we are, k < 0: they come towards us. Before that they lie moored at lo .. hi, where the channel is wide. Where one side is full the other one is open water.
  const mk = (x, dir, k, at, specs) => ({ x, dir, at, v: 0, boats: specs.map(([cars, P, lo, hi, seed]) => { const t = setup(blank(), { cars, seed, kind: dir > 0 ? 'tail' : 'head' }); t.P = P; t.k = k; t.lo = lo; t.hi = hi; t.d = 1e4; t.v = 0; dress(t, course.S(P + 60)); return t; }) });
  // one after the other: P = where he meets it, every `step` metres from P0 on, between a and b; cars: how long they are, in turn
  const row = (a, b, P0, step, cars, seed) => { const L = []; for (let P = P0, i = 0; P < b; P += step, i++) { const n = cars[i % cars.length], hi = Math.min(P + 190, b - n * HULL_PITCH - 7); if (hi > P + 20) L.push([n, P, Math.max(a, P - 190), hi, seed + 10 * i]); } return L; };
  const A1 = course.last(OUT1), B0 = course.first(OUT0) + 4, B1 = course.last(YEAR - 6), outer = [
    mk(-CANAL.OUTER_X, 1, .35, spring, row(14, A1, 156, 316, [6, 5, 4], 11)), mk(-CANAL.OUTER_X, 1, .35, null, row(B0, B1, B0 + 60, 470, [5, 6, 4], 3)),
    mk(CANAL.OUTER_X, -1, -.45, spring, row(14, A1, 82, 234, [3, 7, 4], 8)), mk(CANAL.OUTER_X, -1, -.45, null, row(B0, B1, B0 + 288, 470, [7, 4, 5], 5))];
  function near(t, S) { let s = 0; for (let i = -2; i < 3; i++) s += clamp(t.P + t.k * (S + i * 11 - t.P), t.lo, t.hi); return s / 5; }      // smoothed over 50 m: they set off and stop gently
  let prevS = null; function stepOuter(dt) {
    const S0 = course.v; let disp = prevS === null ? 0 : S0 - prevS; if (Math.abs(disp) > 6) disp = 0; prevS = S0;
    for (const o of outer) { const S = o.at ? o.at(S0) : S0; let best = 1e9; for (const t of o.boats) { const n = near(t, S); t.v = dt > 0 ? (n - near(t, S - disp)) / dt : 0; t.d = n - S; const c = Math.abs(t.d); if (c < best) { best = c; o.v = t.v; } } }      // o.v: speed of the one next to us (sound)
  }

  function postUpdate(dt) {
    stepOuter(dt); for (const b of all) b.begin(); lamps.n = 0; const fz = boatFrame.position.z, camZ = camera.position.z - fz, fv = ctx.boatVel.z / Math.max(dt, 1e-4), idt = 1 / Math.max(dt, 1e-4);
    for (const h of active) { if (!h.parent || !h.visible) continue; const t = h.userData.boat, p = h.position; let vx = 0, vy = 0, vz = 0; if (!t.fresh) { vx = (p.x - t.px) * idt; vy = (p.y - t.py) * idt; vz = (p.z - t.pz) * idt; if (Math.abs(vx) + Math.abs(vy) + Math.abs(vz) > 90) vx = vy = vz = 0; } else { dress(t, course.sAt(fz + p.z - 20)); t.fresh = false; } t.px = p.x; t.py = p.y; t.pz = p.z; { const mine = Math.abs(p.x - dip.x) < 2.4 && p.z - t.cars * HULL_PITCH < camZ && p.z > camZ - 45; t.amp += ((mine ? 0 : .55) - t.amp) * Math.min(1, dt * (mine ? 14 : .9)); } emit(t, p.x, p.y, p.z, vx, vy, vz, camZ, t.amp); }
    for (const o of outer) for (const t of o.boats) if (t.d < VIEW) emit(t, o.x, 0, camZ - t.d, 0, 0, -t.v - fv, camZ, 1);
    for (const b of all) b.end();
  }
  return { press(x, z, y) { dip.x = x - boatFrame.position.x; dip.z = z - boatFrame.position.z; dip.y = y; }, acquire, release, length, lamps, active, outer, outerAt, postUpdate, shift() { prevS = null; }, seek() { prevS = null; lastName = 0; for (let i = active.length - 1; i >= 0; i--) if (!active[i].userData.boat.fresh) release(active[i]); }, setLod: (a, b) => { LOD0 = a; LOD1 = b; }, stats: () => all.map(b => [b.mesh.name, b.n, b.mesh.geometry.index.count / 3 | 0]) };
}
