// ---------------------------------------------------------------------------
// Trains. acquire() hands out light-weight Object3D handles; every frame all cars (lane trains + the endless
// decorative trains on the outer tracks) are gathered into a handful of InstancedMeshes, so the whole railway
// costs ~9 draw calls whatever the number of cars. Local z of a handle: 0 = cab facing the runner, -length = far end.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { TRAIN, CAR_PITCH, DECK, LOOP } from '../config.js';
import { makeRng, mod, damp, clamp } from '../util.js';
import { LINES, trainMaterials, Batch } from './trains_mat.js';
import { body, cab, cabFar, bellows, housing, proxy } from './trains_car.js';

const KIND = { tail: 0, head: 1, parked: 2 };
// roof types (roofSurf in trains_mat.js) and the air-conditioning housings that go with them: [centre along the car, stretch]
const HOUSINGS = [[[4.5, .92], [12.7, .92]], [], [[2.9, 1.08], [8.6, 1.08], [14.3, 1.08]], [[4.6, 1.0], [12.6, 1.0]], [[2.7, .8], [14.5, .8]], [[3.6, .9], [13.6, .9]]];
const DECK_OF = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5];       // how often each type turns up
export default function build(ctx) {
  const { trainFrame, camera, quality } = ctx, mat = trainMaterials(ctx).inst, VIEW = quality.view; let LOD0 = quality.name === 'low' ? 20 : quality.name === 'medium' ? 30 : 44, LOD1 = quality.name === 'low' ? 60 : quality.name === 'medium' ? 100 : 130;
  const all = [], batch = (geo, max, o) => { const b = new Batch(geo, mat, max, o); trainFrame.add(b.mesh); all.push(b); return b; };
  const FARN = 320, bB = [batch(body(0), 40, { name: 'car' }), batch(body(1), 60, { name: 'carMid' }), batch(body(2), FARN, { name: 'carFar' })];
  const bCab = batch(cab(), 24, { name: 'cab' }), bBel = batch(bellows(), 90, { name: 'bellows' }), bCabFar = batch(cabFar(), 48, { name: 'cabFar' }), bHouse = batch(housing(0), 90, { name: 'housing', cast: true }), bHouseFar = batch(housing(1), 700, { name: 'housingFar' }), bProx = batch(proxy(), FARN, { visible: false, name: 'carShadow' });
  // lamps visible this frame (read by props.js for its glow sprites): x, y, z in frame space, r, g, b, size
  const lamps = { n: 0, max: 160, a: new Float32Array(160 * 7) }; const lamp = (x, y, z, r, g, b, s) => { if (lamps.n >= lamps.max) return; const o = lamps.n++ * 7, A = lamps.a; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = r; A[o + 4] = g; A[o + 5] = b; A[o + 6] = s; };

  // one train at (x, y, z) of the frame; v = velocity relative to the frame (m/s), camZ = camera z in frame space
  function emit(t, x, y, z, vx, vy, vz, camZ) {
    const { cars, line, kind } = t; if (z - cars * CAR_PITCH > camZ + 12 || camZ - z > VIEW) return;
    for (let i = 0; i < cars; i++) {
      const cz = z - i * CAR_PITCH, d = camZ - cz; if (d < -CAR_PITCH - 12) continue; if (d > VIEW) break; const seed = t.seeds[i], num = t.nums[i], v = t.vars[i], ln = line + 8 * v;
      if (d < 430) bProx.add(x, y, cz, 0, 0, 0, 0, 0, 0, 0); if (d < -CAR_PITCH - 1) continue;
      const l = d < LOD0 ? 0 : d < LOD1 ? 1 : 2; bB[l].add(x, y, cz, vx, vy, vz, ln, kind + (i ? 0 : 4) + (i < cars - 1 ? 0 : 8), seed, num); if (l < 2 && i < cars - 1) bBel.add(x, y, cz, vx, vy, vz, line, kind, seed, num);
      if (!i && d > -1) (l < 2 ? bCab : bCabFar).add(x, y, cz, vx, vy, vz, line, kind, seed, num);
      const H = HOUSINGS[v]; if (d < 420) for (let j = 0; j < H.length; j++) (d + H[j][0] < 52 ? bHouse : bHouseFar).addS(x, y, cz - H[j][0], H[j][1], vx, vy, vz, line, kind, seed, num);
      if (!i && d > 1 && d < 520) { const far = clamp(d / 260, 0, 1); if (kind === 1) for (let s = -1; s < 2; s += 2) lamp(x + s * 1.13, y + 1.435, cz + .3, 1, .86, .64, .95 + 2.6 * far); else if (kind === 0) for (let s = -1; s < 2; s += 2) lamp(x + s * .845, y + 1.435, cz + .15, 1, .05, .03, .42 + .5 * far); }
    }
  }

  // --- pooled handles ---------------------------------------------------------
  const pool = [], active = [];
  function setup(t, { cars = 3, line = 0, kind = 'tail', seed = 0 } = {}) {
    const r = makeRng(seed * 131 + line * 17 + 7 + (Math.floor(mod(-trainFrame.position.z, LOOP) / 60) * 977 | 0));      // the place counts too: other cars in other parts of the city
    t.cars = cars; t.line = mod(typeof line === 'string' ? Math.max(0, LINES.findIndex(l => l.name === line)) : line | 0, LINES.length); t.kind = KIND[kind] ?? 0;
    const own = r.pick(DECK_OF); for (let i = 0; i < cars; i++) { t.vars[i] = r.chance(.62) ? own : r.pick(DECK_OF); t.seeds[i] = r(); t.nums[i] = r.int(1009, 9809); } return t;
  }
  const blank = () => ({ cars: 0, line: 0, kind: 0, vars: new Uint8Array(64), seeds: new Float32Array(64), nums: new Uint16Array(64), px: 0, py: 0, pz: 0, fresh: true });
  function acquire(o = {}) { const h = pool.pop() || new THREE.Object3D(); if (!h.userData.train) h.userData.train = blank(); h.name = 'train'; h.visible = true; h.position.set(0, 0, 0); h.rotation.set(0, 0, 0); const t = setup(h.userData.train, { ...o, cars: Math.min(64, o.cars ?? 3) }); t.fresh = true; h.userData.length = length(t.cars); active.push(h); return h; }
  function release(h) { h.removeFromParent(); const i = active.indexOf(h); if (i >= 0) { active[i] = active[active.length - 1]; active.pop(); pool.push(h); } }
  const length = n => n * CAR_PITCH - TRAIN.CAR_GAP;

  // --- outer decorative trains ------------------------------------------------------------
  // d = distance of the near end ahead of the camera. Both trains of a side share a track, so they share a speed.
  const RING = VIEW + 420, mk = (x, dir, specs) => ({ x, dir, v: dir > 0 ? 26 : -14, trains: specs.map(([d, cars, line, seed]) => { const t = setup(blank(), { cars, line, seed, kind: dir > 0 ? 'tail' : 'head' }); t.d = d; t.cars = cars; return t; }) });
  const outer = [mk(-DECK.OUTER_X, 1, [[-70, 14, 0, 3], [RING / 2 - 40, 12, 3, 4]]), mk(DECK.OUTER_X, -1, [[46, 11, 1, 5], [RING / 2 + 90, 13, 4, 6]])];
  const START = outer.map(o => o.trains.map(t => t.d)); let prevCam = null, camV = 23, time = 0;
  const reset = () => { outer.forEach((o, i) => { o.trains.forEach((t, j) => { t.d = START[i][j]; }); o.v = o.dir > 0 ? 26 : -14; }); prevCam = null; };
  function stepOuter(dt) {
    const cz = camera.position.z; let disp = prevCam === null ? 0 : prevCam - cz; if (Math.abs(disp) > 6) disp = 0; prevCam = cz; if (dt > 0) camV = damp(camV, clamp(disp / dt, 0, 60), 1.5, dt); time += dt;
    for (const o of outer) {
      if (o.dir > 0) { // same direction as us: creeps forward past the runner; hurries while there is a gap beside us
        let beside = false; for (const t of o.trains) if (t.d < 34 && t.d + length(t.cars) > 60) beside = true; const rel = beside ? 2.6 + 1.6 * Math.sin(time * .21) : 14; o.v = damp(o.v, Math.max(15, camV + rel), .8, dt); }
      else o.v = damp(o.v, -(13.5 + 2 * Math.sin(time * .13)), .6, dt);
      for (const t of o.trains) { t.d += o.v * dt - disp; const lo = -length(t.cars) - 30; if (t.d < lo) t.d += RING; else if (t.d > lo + RING) t.d -= RING; }
    }
  }

  let lastT = -1;
  function postUpdate(dt) {
    stepOuter(dt); for (const b of all) b.begin(); lamps.n = 0; const fz = trainFrame.position.z, camZ = camera.position.z - fz, fv = ctx.trainVel.z / Math.max(dt, 1e-4), idt = 1 / Math.max(dt, 1e-4);
    for (const h of active) { if (!h.parent || !h.visible) continue; const t = h.userData.train, p = h.position; let vx = 0, vy = 0, vz = 0; if (!t.fresh) { vx = (p.x - t.px) * idt; vy = (p.y - t.py) * idt; vz = (p.z - t.pz) * idt; if (Math.abs(vx) + Math.abs(vy) + Math.abs(vz) > 90) vx = vy = vz = 0; } t.fresh = false; t.px = p.x; t.py = p.y; t.pz = p.z; emit(t, p.x, p.y, p.z, vx, vy, vz, camZ); }
    for (const o of outer) for (const t of o.trains) emit(t, o.x, 0, camZ - t.d, 0, 0, -o.v - fv, camZ);
    for (const b of all) b.end();
  }
  return { acquire, release, length, lines: LINES, lamps, active, outer, postUpdate, shift(dz) { if (prevCam !== null) prevCam += dz; }, seek() { reset(); for (let i = active.length - 1; i >= 0; i--) if (!active[i].userData.train.fresh) release(active[i]); }, setLod: (a, b) => { LOD0 = a; LOD1 = b; }, stats: () => all.map(b => [b.mesh.name, b.n, b.mesh.geometry.index.count / 3 | 0]) };
}
