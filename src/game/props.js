// ---------------------------------------------------------------------------
// Obstacles, coins and effects of the three lanes. Everything solid lives in ctx.trainFrame, effects in ctx.fxScene.
//   gantry(seed) barrier(seed) release(o) | coins(list, t) | burst(posWorld, vel, n) sparkle(posWorld, k) dust(posWorld, k, sliding) sparks(posWorld, k)
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { finishMesh } from '../gfx/geo.js';
import { TRAIN, LANES } from '../config.js';
import { makeRng, mod, clamp } from '../util.js';
import { trainMaterials, Batch } from './trains_mat.js';
import { NG, gantry as gantryGeo, barrier as barrierGeo, coinNear, coinFar, GANTRY_LAMPS, BARRIER_LAMPS } from './props_geo.js';
import { Fx } from './props_fx.js';

const R = TRAIN.ROOF_Y, NEAR = 16, FAR = 240;
export default function build(ctx) {
  const { trainFrame, camera, G } = ctx, M = trainMaterials(ctx);
  // --- obstacles -------------------------------------------------------------
  const geoG = Array.from({ length: NG }, (_, k) => gantryGeo(k)), geoB = [0, 1].map(barrierGeo), pool = new Map(), active = []; let cG = 0, cB = 0;
  const take = (geo, name, lamps, phase) => { const p = pool.get(geo); let o = p?.pop(); if (!o) { o = finishMesh(new THREE.Mesh(geo, M.solo), { dynamic: true, name }); o.userData.lamps = lamps; o.userData.geo = geo; o.userData.phase = phase; } o.visible = true; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.userData.fresh = true; active.push(o); return o; };
  const gantry = seed => { const g = geoG[mod((seed ?? cG++) | 0, NG)]; return take(g, 'gantry', GANTRY_LAMPS, [0, 128 / 255, 40 / 255, 60 / 255]); }, barrier = seed => { const g = geoB[mod((seed ?? cB++) | 0, 2)]; return take(g, 'barrier', BARRIER_LAMPS, [0, 110 / 255]); };
  function release(o) { o.removeFromParent(); const i = active.indexOf(o); if (i < 0) return; active[i] = active[active.length - 1]; active.pop(); const g = o.userData.geo; let p = pool.get(g); if (!p) pool.set(g, p = []); p.push(o); }
  // --- coins -------------------------------------------------------------------
  const far = coinFar(), mk = (geo, max, o) => { const b = new Batch(geo, M.inst, max, o); trainFrame.add(b.mesh); return b; };
  const bN = mk(coinNear(), 64, { name: 'coins', low: false }), bF = mk(far, 220, { name: 'coinsFar', low: false }), bS = mk(far, 90, { visible: false, name: 'coinShadow' });
  let list = null, time = 0; const coins = (l, t) => { list = l; time = t; };
  // spilled coins (Sonic-style): pooled, simulated in the train frame
  const MAXB = 48, B = { n: 0 }; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 't', 'a', 'b', 'wa', 'wb']) B[k] = new Float32Array(MAXB); const BK = Object.keys(B).filter(k => k !== 'n');
  const rng = makeRng(991), fx = new Fx(ctx), L = p => p.z - trainFrame.position.z;
  function burst(pos, vel, n = 12) {
    const z = L(pos), iv = vel?.isVector3 ? clamp(vel.z * .10, -2, 2) : 0, a0 = rng() * 6.28; for (let i = 0; i < n && B.n < MAXB; i++) { const j = B.n++, a = a0 + i / n * 6.283 + rng.range(-.15, .15), s = i & 1 ? rng.range(2.2, 3.3) : rng.range(3.6, 5.0); B.x[j] = pos.x + Math.cos(a) * .25; B.y[j] = pos.y; B.z[j] = z + Math.sin(a) * .25; B.vx[j] = Math.cos(a) * s; B.vz[j] = Math.sin(a) * s * .9 + iv; B.vy[j] = i & 1 ? rng.range(6.2, 7.6) : rng.range(4.2, 5.6); B.t[j] = -rng() * .15; B.a[j] = rng() * 6.28; B.b[j] = rng() * 6.28; B.wa[j] = rng.range(8, 15) * rng.sign(); B.wb[j] = rng.range(6, 13) * rng.sign(); }
    fx.spawn(0, pos.x, pos.y, z, 0, 0, 0, .28, 1.2, 2.2, 5, 2.6, .5); fx.spawn(4, pos.x, pos.y, z, 0, 0, 0, .20, .25, 1.15, 1.3, .7, .15); for (let i = 0; i < 22; i++) { const a = rng() * 6.283, e = rng.range(-.2, 1.2), s = rng.range(3, 9); fx.spawn(1, pos.x, pos.y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, rng.range(.25, .6), .012, .004, 14, 7, 1.6, 0, -11, 1.2); }
  }
  function stepBurst(dt) {
    let i = 0; while (i < B.n) { B.t[i] += dt; if (B.t[i] > 1.95 || B.y[i] < -1) { const l = --B.n; if (i !== l) for (const k of BK) B[k][i] = B[k][l]; continue; }
      B.vy[i] -= 17 * dt; B.x[i] += B.vx[i] * dt; B.y[i] += B.vy[i] * dt; B.z[i] += B.vz[i] * dt; B.a[i] += B.wa[i] * dt; B.b[i] += B.wb[i] * dt; let on = false; for (let k = 0; k < 3; k++) if (Math.abs(B.x[i] - LANES[k]) < 1.5) on = true;
      if (on && B.vy[i] < 0 && B.y[i] < R + .24 && B.y[i] > R - .3) { B.y[i] = R + .24; B.vy[i] *= -.52; B.vx[i] *= .78; B.vz[i] *= .78; B.wa[i] *= .8; B.wb[i] *= .6; if (B.vy[i] > 1.2) fx.spawn(3, B.x[i], R + .1, B.z[i], 0, 0, 0, .16, .3, .42, 3, 1.7, .4); }
      const t = Math.max(0, B.t[i]), k = Math.min(1, .5 + t * 4) * (t > 1.6 ? Math.max(.01, 1 - (t - 1.6) / .35) : 1); bN.addRot(B.x[i], B.y[i], B.z[i], B.a[i], B.b[i], k * .92, B.vx[i], B.vy[i], B.vz[i], 0, 0, .5, 0); bS.addRot(B.x[i], B.y[i], B.z[i], B.a[i], B.b[i], k * .9, 0, 0, 0, 0, 0, 0, 0); i++; }
  }
  // --- one-shot effects ---------------------------------------------------------
  // pick-up: a short, fine burst that runs ahead of the runner (frame-relative speed) so that it never covers him
  function sparkle(p, k = 1) {
    const z = L(p) - .5, big = k > 1 ? 1.6 : 1, side = rng.chance(.5) ? 1 : -1; fx.spawn(3, p.x + side * .30, p.y + .30, z, side * .5, .9, -21, .24, .16 * big, .26 * big, 10, 6.2, 2.0, 0, 0, 1); if (k > 1) fx.spawn(4, p.x, p.y + .1, z, 0, 0, -20, .30, .30, .72, 2.0, 1.1, .28, 0, 0, 1);
    for (let i = 0, n = 7 + 4 * k; i < n; i++) { const a = -.5 + (i + rng() * .8) / n * 4.14, c = Math.cos(a), s = Math.sin(a), v = rng.range(1.5, 3.0) * big; fx.spawn(1, p.x + c * .24, p.y + .12 + s * .22, z, c * v, s * v + .5, -21.5 + rng.range(-1.5, 1.5), rng.range(.20, .38), .0105, .003, 15, 8.8, 2.2, 0, -5, 2.2); }      // upper fan: it opens around his shoulders
  }
  const puff = (x, y, z, k, vz) => fx.spawn(2, x + rng.range(-.16, .16), y + rng.range(.02, .08), z + rng.range(-.1, .15), rng.range(-.7, .7), rng.range(.15, .6), vz + rng.range(-1, 1), rng.range(.35, .7), .10, rng.range(.30, .55) * (.6 + k * .6), rng(), rng(), 0, .22 + .26 * k, -.2, 2.2, rng.range(-1, 1));
  // side -1 | 1: the way they fly off, 0: both
  function sparks(p, k = 1, side = 0) { const z = L(p), n = Math.floor(.6 + 4 * k + rng()); for (let i = 0; i < n; i++) fx.spawn(1, p.x + rng.range(-.05, .05), p.y + .02, z + rng.range(-.05, .15), side ? side * rng.range(.3, 2.2) : rng.range(-1.6, 1.6), rng.range(.4, 2.2), rng.range(-13, -5), rng.range(.12, .34), .0055, .002, 30, 13, 3.0, 0, -13, 1.0); }
  function dust(p, k = .5, slide = false) { const z = L(p); if (slide) { sparks(p, k); if (rng.chance(.55)) puff(p.x, p.y, z + .25, k * .7, -5); return; } const n = Math.round(1 + 8 * k); for (let i = 0; i < n; i++) puff(p.x, p.y, z, k, -6 * (1 - k * .5)); if (k > .55) sparks(p, k * .6); }

  const blink = (t, ph) => { const f = Math.abs(((t * 1.15 + ph) % 1) - .5) * 2, x = clamp((f - .35) / .1, 0, 1); return x * x * (3 - 2 * x); };
  function postUpdate(dt, t) {
    const camZ = camera.position.z - trainFrame.position.z; bN.begin(); bF.begin(); bS.begin(); fx.begin();
    if (list) for (let i = 0; i < list.length; i++) { const c = list[i]; if (c.taken) continue; const d = camZ + c.s; if (d < 1.1 || d > FAR) continue; const a = time * 3.1 + c.s * .55, side = Math.abs(c.x - camera.position.x) > 1.7 ? 2.0 : 0, near = clamp((d - 1.1 - side) / (2.1 + side * .3), 0, 1), k = (c.k ?? 1) * near * near * (3 - 2 * near);      // missed coins melt away before they can fill the screen; those in the lanes beside us (never collected from here) already level with the runner
      (d < NEAR ? bN : bF).addRot(c.x, c.y, -c.s, a, 0, k, 0, 0, 0, 0, 0, .3, 0); if (d < 60) bS.addRot(c.x, c.y, -c.s, a, 0, k, 0, 0, 0, 0, 0, 0, 0);
      if (d < 70) { const g = Math.cos(a - .62), h = g * g * g * g; if (h > .95 && d > 3) { const q = (h - .95) * 20; fx.put(3, c.x - .13 * near, c.y + .17 * near, -c.s + .06, .085 + d * .0045, 0, 0, 0, .3, 5 * q, 3.4 * q, 1.4 * q, 0); } } }
    stepBurst(dt); bN.end(); bF.end(); bS.end();
    // lamp glows: trains first, then obstacles
    const lm = ctx.mods.trains?.lamps; if (lm) for (let i = 0; i < lm.n; i++) { const o = i * 7, A = lm.a; fx.put(0, A[o], A[o + 1], A[o + 2], A[o + 6], 0, 0, 0, 0, A[o + 3] * 2.2, A[o + 4] * 2.2, A[o + 5] * 2.2, 0); }
    for (const o of active) { o.userData.fresh = false; if (!o.parent || !o.visible) continue; const p = o.position, d = camZ - p.z; if (d < -1 || d > 320 || o.rotation.x) continue; const L = o.userData.lamps, ph = o.userData.phase, far = 1 + d * .012; for (let i = 0; i < L.length; i++) { const q = L[i], b = .06 + blink(t, ph[i]); fx.put(0, p.x + q[0], p.y + q[1], p.z + q[2], q[6] * far, 0, 0, 0, 0, q[3] * 1.7 * b, q[4] * 1.7 * b, q[5] * 1.7 * b, 0); } }
    fx.step(dt); fx.end();
  }
  return { gantry, barrier, release, coins, burst, sparkle, dust, sparks, postUpdate, fx, seek() { B.n = 0; fx.P.n = 0; for (let i = active.length - 1; i >= 0; i--) if (!active[i].userData.fresh) release(active[i]); }, variants: NG };
}
