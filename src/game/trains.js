// ---------------------------------------------------------------------------
// Trains. acquire() hands out light-weight Object3D handles; every frame all cars (lane trains + the endless
// decorative trains on the outer tracks) are gathered into a handful of InstancedMeshes, so the whole railway
// costs ~9 draw calls whatever the number of cars. Local z of a handle: 0 = cab facing the runner, -length = far end.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { TRAIN, CAR_PITCH, DECK, LOOP } from '../config.js';
import { makeRng, mod, clamp } from '../util.js';
import { LINES, trainMaterials, Batch } from './trains_mat.js';
import { body, cab, cabFar, bellows, housing, proxy } from './trains_car.js';
import { AV } from '../world/track.js';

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
  // They run to a timetable: d (near end ahead of the camera, m) as a function of our own place S, one list of [S, d] per train and lap, S counted on past
  // LOOP where the lap line lies inside. So every place always has the same picture: nothing on the left while the first cross street is in view (S 0-150),
  // a train beside us along the avenue and through the station, nothing on the right along HODL AVENUE (no track there between AV[0] and AV[1], see world/track.js:
  // the train that comes from the far side waits WAIT, a few metres behind the buffer stop, until we are near). Same direction: d falls by less than 1 m per metre, they are slower than we are. Oncoming: about 1.57.
  // A train also needs a life of its own while we are slow (title, pause between two runs): t.off is the way it has run ahead of the timetable; it is given back slowly, or at once while nobody sees it.
  // Where the timetable goes on to the next lap while the train is still in the picture, it runs on by itself until it is out of view. Checked from 0 to 44 m/s: no train jumps, none runs into another.
  const WAIT = AV[1] + 7;
  const mk = (x, dir, specs) => ({ x, dir, v: dir > 0 ? 20 : -14, trains: specs.map(([cars, line, seed, keys, minW]) => { const t = setup(blank(), { cars, line, seed, kind: dir > 0 ? 'tail' : 'head' }); t.keys = keys; t.minW = minW ?? -1e9; t.d = 1e4; t.off = 0; t.pd = null; t.v = 0; return t; }) });
  const outer = [
    mk(-DECK.OUTER_X, 1, [[14, 0, 3, [[1400, 765], [1700, 530], [2040, 290], [2100, 250], [2330, 95], [2470, 2], [2600, -40], [2970, -45], [3290, -215], [3415, -296]]], [7, 3, 4, [[0, 800], [600, 560], [1200, 330], [1470, 150], [1640, 45], [1810, -50], [1985, -152]]]]),
    mk(DECK.OUTER_X, -1, [[9, 1, 5, [[1470, 765], [1860, 375], [2085, 0], [2215, -205]]], [10, 2, 8, [[250, 842], [790, 0], [920, -204]], WAIT], [9, 4, 6, [[800, 772], [1295, 0], [1420, -192]], WAIT], [10, 5, 9, [[1205, 772], [1700, 0], [1830, -204]], WAIT]])];
  const key = (K, S) => { if (S <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (S < K[i][0]) { const a = K[i - 1], b = K[i]; return a[1] + (b[1] - a[1]) * (S - a[0]) / (b[0] - a[0]); } return K[K.length - 1][1]; };
  function due(t, S) { const K = t.keys; if (S < K[0][0]) S += LOOP; if (S > K[K.length - 1][0]) return 1e4; let s = 0; for (let i = -3; i < 4; i++) s += key(K, S + i * 9); return s / 7; }      // smoothed over 60 m: no jerks at the corners of the timetable
  let prevCam = null; const reset = () => { for (const o of outer) for (const t of o.trains) { t.off = 0; t.pd = null; } prevCam = null; };
  function stepOuter(dt) {
    const cz = camera.position.z, S = mod(-cz, LOOP); let disp = prevCam === null ? 0 : prevCam - cz; if (Math.abs(disp) > 6) disp = 0; prevCam = cz;
    for (const o of outer) { let near = 1e9; for (const t of o.trains) {
      const L = length(t.cars) + 20, slow = dt > 0 ? clamp(7 - disp / dt * .55, 2.4, 7) : 7, q = due(t, S), was = t.pq ?? q, vs = dt > 0 && q < 5e3 && was < 5e3 && Math.abs(q - was) < 30 ? (disp + q - was) / dt : o.v, seen = t.d < VIEW + 20 && t.d > -L; t.pq = q;
      if (!seen && (q > VIEW + 20 || q < -L)) t.off = 0;                                                                   // neither here nor there: back to the timetable
      else if (o.dir > 0 && vs < slow && t.d < 170) t.off += (slow - vs) * dt; else if (o.dir < 0 && vs > -11 && t.d < 270) t.off -= (vs + 11) * dt; else t.off -= clamp(t.off, -3 * dt, 3 * dt);
      let d = q > 5e3 ? 1e4 : Math.max(q + t.off, t.minW > 0 ? t.minW - S : -1e9); if (seen && t.pd !== null && d - t.pd > 30) d = t.d + clamp(t.v, -20, 20) * dt - disp;
      t.v = t.pd === null || Math.abs(d - t.pd) > 6 || !(dt > 0) ? (o.dir > 0 ? 18 : -14) : (disp + d - t.pd) / dt; t.d = t.pd = d;
      const c = Math.abs(d); if (c < near) { near = c; o.v = t.v; }                                                          // o.v: speed of the one next to us (sound)
    } }
  }

  let lastT = -1;
  function postUpdate(dt) {
    stepOuter(dt); for (const b of all) b.begin(); lamps.n = 0; const fz = trainFrame.position.z, camZ = camera.position.z - fz, fv = ctx.trainVel.z / Math.max(dt, 1e-4), idt = 1 / Math.max(dt, 1e-4);
    for (const h of active) { if (!h.parent || !h.visible) continue; const t = h.userData.train, p = h.position; let vx = 0, vy = 0, vz = 0; if (!t.fresh) { vx = (p.x - t.px) * idt; vy = (p.y - t.py) * idt; vz = (p.z - t.pz) * idt; if (Math.abs(vx) + Math.abs(vy) + Math.abs(vz) > 90) vx = vy = vz = 0; } t.fresh = false; t.px = p.x; t.py = p.y; t.pz = p.z; emit(t, p.x, p.y, p.z, vx, vy, vz, camZ); }
    for (const o of outer) for (const t of o.trains) if (t.d < VIEW) emit(t, o.x, 0, camZ - t.d, 0, 0, -t.v - fv, camZ);
    for (const b of all) b.end();
  }
  return { acquire, release, length, lines: LINES, lamps, active, outer, postUpdate, shift(dz) { if (prevCam !== null) prevCam += dz; }, seek() { reset(); for (let i = active.length - 1; i >= 0; i--) if (!active[i].userData.train.fresh) release(active[i]); }, setLod: (a, b) => { LOD0 = a; LOD1 = b; }, stats: () => all.map(b => [b.mesh.name, b.n, b.mesh.geometry.index.count / 3 | 0]) };
}
