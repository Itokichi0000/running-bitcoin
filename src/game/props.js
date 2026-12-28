// ---------------------------------------------------------------------------
// Obstacles, coins, pickups and effects of the three lanes. Everything solid lives in ctx.boatFrame, effects in ctx.fxScene. pos = world position, k = strength 0 .. 1 (3 for a pickup)
//   lintel(seed, S) cargo(seed, S) pickup('bolt' | 'shield')  -> pooled Object3D, origin: roof at lane centre (pickup: its own centre). release(o) gives any of them back. S = place on the ring: every zone has its own kinds (KINDS);
//                                      a load is chosen when it is first seen, by the roof below it: never straw on straw, never red on red
//   special(o, S)                      the standing part of what comes with the steps of the difficulty (props_block.js, props_move.js), or null
//   event(kind, dir)                   the standing part of a machine (props_ev.js) or of a lantern to touch; dir -1: mirrored, for the left lane      smash(o, v) he ran into it: loads burst into their pieces, curtains fly up
//   slip                               { a, b, off } metres: what lies between a and b is drawn off closer (the boat that breaks away, game.js)
//   coins(list, t)                     list of { x, y, s, taken, k? } drawn every frame, turning; near ones in full detail, far ones flat (both: coin_mat.js)
//   burst(pos, vel, n)                 he loses coins        sparkle(pos, k)     he takes one
//   dust(pos, k, sliding)              feet on the roof: wood dust, straw and chips. Below 1 m it is water: splash, drops, rings        splash(pos, k)  the same, always water
//   sparks(pos, k, side)               sliding: chips fly; real sparks only from iron (gangplanks between two hulls and the iron straps)
//   shield(pos, on, dt) shatter(pos)   shell of the charm: call shield every frame with the place between his feet, shatter once when it takes the blow
//   magnet(feet, k)                    lightning at his feet: two world positions, every frame while the thunder drum works
//   The last three write into the effects of this frame: call them from a postUpdate that runs after ours (game.js) and then fx.end()
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { finishMesh } from '../gfx/geo.js';
import { BOAT, LANES, LOOP } from '../config.js';
import { makeRng, mod, clamp } from '../util.js';
import { boatMaterials, Batch } from './boats_mat.js';
import { coinMaterial } from './coin_mat.js';
import { FINE, NG, NC, HANG, lintel as lintelGeo, cargo as cargoGeo, coinNear, coinFar, pickup as pickupGeo, LAMPS, CARGO_LAMPS } from './props_geo.js';
import { Events, STAND } from './props_ev.js';
import { FAR_STAND, STANDS } from './props_far.js';
import { GEO as GB } from './props_block.js';
import { GEO as GM } from './props_move.js';
import { Fx } from './props_fx.js';
import { course } from '../course.js';

// ring S from which a zone begins, its lintels, its loads (kinds of props_geo.js). Pale cords only where it is dark behind them, dark cloth before a bright sky, white cloth in the city
const KINDS = [[0, [0, 2, 0], [0, 1, 0, 2]], [360, [0, 4, 2], [0, 3, 1]], [680, [2, 1], [1, 0, 3]], [800, [4, 1], [1, 2]], [940, [3, 2], [2, 0]], [1060, [2, 0], [0, 1]], [1500, [3, 0], [0, 2, 3]], [1700, [5, 5, 3], [2, 0, 3]], [1800, [5], [0, 3, 2]],
  [2040, [3, 0], [0, 1]], [2310, [4, 1], [1, 2]], [2560, [4, 1], [1, 0]], [2800, [2, 1], [1, 0, 3]], [3060, [0, 2], [0, 1]], [3310, [4, 1], [1, 2]], [3570, [0, 3], [0, 3, 1]], [3830, [5], [2, 0, 3]]], kindsAt = S => { let q = KINDS[0]; for (const k of KINDS) if (S >= k[0]) q = k; return q; };
const OK = [[0, 1, 3], [2, 3, 0], [0, 1, 3], [0, 1, 2], [0, 1, 2], [3, 2, 0]];      // loads that stand out on roof 0 cedar 1 straw mats 2 copper 3 lacquer 4 tar 5 pale cypress
const R = BOAT.ROOF_Y, NEAR = 16, FAR = 240, PITCH = BOAT.HULL_LEN + BOAT.HULL_GAP;
export default function build(ctx) {
  const { boatFrame, camera, G } = ctx, M = boatMaterials(ctx); FINE.on = ctx.quality.level > 1;
  // --- obstacles -------------------------------------------------------------
  const geoG = Array.from({ length: NG }, (_, k) => lintelGeo(k)), geoB = Array.from({ length: NC }, (_, k) => cargoGeo(k)), part = (g, a, n) => { const q = new THREE.BufferGeometry(); q.attributes = g.attributes; q.index = g.index; q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; q.setDrawRange(a, n); return q; }, geoF = geoG.map((g, k) => (HANG[k] ? part(g, 0, g.userData.hang) : null)), geoH = geoG.map((g, k) => (HANG[k] ? part(g, g.userData.hang, g.index.count - g.userData.hang) : null)), geoS = { swing: STAND.swing(1), swingL: STAND.swing(-1), odoshi: FAR_STAND.odoshi(1), odoshiL: FAR_STAND.odoshi(-1), hammer: STAND.hammer(), grille: STAND.grille(), lamp: STAND.lamp() }, pool = [], active = []; let cG = 0, cB = 0;
  const take = (geo, name, lamps) => { let o = pool.pop(); if (!o) { o = finishMesh(new THREE.Mesh(geo, M.solo), { dynamic: true, name }); o.userData.mask = o.layers.mask; } const u = o.userData; o.geometry = geo; o.name = name; u.lamps = lamps; u.pick = u.load = u.dir = undefined; u.hang = -1; o.layers.mask = u.mask; u.cut = false; o.visible = true; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); u.fresh = true; active.push(o); return o; };
  const pick = (l, seed) => l[mod(seed | 0, l.length)], lintel = (seed = cG++, S = 0) => { const k = pick(kindsAt(mod(S, LOOP))[1], seed), o = take(geoG[k], 'lintel', LAMPS[k]); o.userData.hang = HANG[k] ? k : -1; return o; }, cargo = (seed = cB++, S = 0) => { const k = pick(kindsAt(mod(S, LOOP))[2], seed), o = take(geoB[k], 'cargo', CARGO_LAMPS); o.userData.load = k; o.userData.seed = seed; return o; };
  // the roof under a load is known when its boat has been dressed (boats.js), and that is before anybody can see it
  function suit(o) { const u = o.userData, p = o.position; for (const h of ctx.mods.boats?.active ?? []) { const q = h.position, d = q.z - p.z, t = h.userData.boat; if (Math.abs(q.x - p.x) > 1 || d < 0 || d > h.userData.length || t.fresh) continue; const ok = OK[t.kinds[Math.min(t.cars - 1, Math.floor(d / PITCH))]] ?? OK[0]; if (!ok.includes(u.load)) { const like = kindsAt(course.sAt(p.z + boatFrame.position.z))[2].filter(k => ok.includes(k)); u.load = pick(like.length ? like : ok, u.seed); o.geometry = geoB[u.load]; } return; } }
  const geoK = {}; for (const G of [GB, GM]) for (const k in G) geoK[k] = G[k]();
  // standing part of an obstacle that came with a step of the difficulty, or null
  const special = (o, S = 0) => { const q = events.of(o).make(o, mod(S, LOOP)); return q ? take(geoK[q.geo], 'k-' + o.kind, q.lamps ?? NOLAMP) : null; };
  const NOLAMP = [], event = (ev, dir = 1) => { const kind = STANDS[ev] || ev, o = take((dir < 0 && geoS[kind + 'L']) || geoS[kind], 'ev-' + kind, NOLAMP); o.userData.dir = dir; return o; };
  const geoP = { bolt: pickupGeo.bolt(), shield: pickupGeo.shield() }, PLAMP = { bolt: [[0, 0, .10, .26, .40, .80, 1.0]], shield: [[0, 0, .10, 1, .66, .26, 1.05]] }, pickup = type => { const o = take(geoP[type] || geoP.bolt, 'pickup', PLAMP[type] || PLAMP.bolt); o.userData.pick = type; return o; };
  // the curtain he is about to go through hangs from hinges of its own: frame and cloth are drawn apart as long as he is near
  let hung = null, sA = 0, sW = 0, sD = 0; const hang = finishMesh(new THREE.Mesh(geoH[0], M.solo), { dynamic: true, name: 'hang' }); hang.visible = false; boatFrame.add(hang);
  function swing(dt, t) {
    const P = hero(); let b = null, bd = 9; if (P) for (const o of active) { if (o.userData.hang < 0 || !o.parent || o.userData.cut) continue; const d = -o.position.z - P.s, q = Math.abs(o.position.x - P.x) > 2 ? 99 : d > 0 ? d * .4 : -d; if (d < 20 && d > -9 && q < bd) { b = o; bd = q; } }
    if (b !== hung) { if (hung) hung.geometry = geoG[hung.userData.hang]; hung = b; if (b) { const k = b.userData.hang; b.geometry = geoF[k]; hang.geometry = geoH[k]; sA = sW = 0; sD = 9; } } hang.visible = !!b && b.visible; if (!b) return;
    const d = -b.position.z - P.s; if (sD > .2 && d <= .2 && P.y < R + 1) sW = Math.min(13, 4.5 + P.speed * .30); sD = d; const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { sW += (-sA * 24 - sW * 1.5) * h; sA += sW * h; if (sA > 1.75) { sA = 1.75; sW *= -.2; } }
    const a = sA + .028 * Math.sin(t * 2.3 + b.position.z) - .03, r = HANG[b.userData.hang]; hang.position.set(b.position.x, b.position.y + r * (1 - Math.cos(a)), b.position.z - r * Math.sin(a)); hang.rotation.set(a, 0, 0); hang.updateMatrix(); hang.updateMatrixWorld(true);      // turned about its rod
  }
  function release(o) { o.removeFromParent(); if (o === hung) hung = null; const i = active.indexOf(o); if (i < 0) return; active[i] = active[active.length - 1]; active.pop(); pool.push(o); }
  // --- coins -------------------------------------------------------------------
  const far = coinFar(), coinMat = coinMaterial(ctx), mk = (geo, max, o) => { const b = new Batch(geo, coinMat, max, o); boatFrame.add(b.mesh); return b; };
  const bN = mk(coinNear(ctx.quality.level > 2 ? 72 : 36), 64, { name: 'coins', noMirror: true }), bF = mk(far, 220, { name: 'coinsFar', noMirror: false }), bS = mk(far, 90, { visible: false, name: 'coinShadow' });
  let list = null, time = 0; const coins = (l, t) => { list = l; time = t; };
  // spilled coins: pooled, simulated in the boat frame. They keep most of his speed at first (c = share of his way that a coin goes along), fan out beside and ahead of him and fall behind bit by bit:
  // thrown straight up they would stand still in the frame and hit the camera a fifth of a second later
  const MAXB = 48, B = { n: 0 }; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 't', 'a', 'b', 'wa', 'wb', 'c']) B[k] = new Float32Array(MAXB); const BK = Object.keys(B).filter(k => k !== 'n');
  const rng = makeRng(991), fx = new Fx(ctx), L = p => p.z - boatFrame.position.z, hero = () => ctx.mods.game?.player; let lastS = 0;
  // a splinter of wood or a blade of straw, lying in the light like everything else
  function chip(x, y, z, vx, vy, vz, life, k = 1) { const st = rng.chance(.45), v = rng.range(.7, 1.15); fx.spawn(7, x, y, z, vx, vy, vz, life, rng.range(.020, .042) * k, .018 * k, (st ? .72 : .42) * v, (st ? .56 : .25) * v, (st ? .27 : .13) * v, 1, -13, 1.1, rng.range(-22, 22)); }
  function burst(pos, vel, n = 12) {
    const z = L(pos); for (let i = 0; i < n && B.n < MAXB; i++) { const j = B.n++, s = i & 1 ? 1 : -1, hi = (i >> 1) & 1, out = rng.range(1.5, 2.6) + (hi ? 0 : rng.range(.8, 2.0)); B.x[j] = pos.x + s * .30; B.y[j] = pos.y - .1; B.z[j] = z - .25; B.vx[j] = s * out; B.vz[j] = -rng.range(-.6, 3.4); B.vy[j] = hi ? rng.range(6.0, 7.4) : rng.range(3.4, 5.4); B.t[j] = -rng() * .10; B.a[j] = rng() * 6.28; B.b[j] = rng() * 6.28; B.wa[j] = rng.range(8, 15) * rng.sign(); B.wb[j] = rng.range(6, 13) * rng.sign(); B.c[j] = rng.range(.86, 1.0); }
    // the blow itself: a short flash and flying straw and splinters, in front of his knees. Nothing may cover him, his stumble is what tells the story
    const y = pos.y - .50, z1 = z - .55, sp = -(hero()?.speed ?? 15) * .8; fx.spawn(0, pos.x, y, z1, 0, 0, sp, .10, .42, .60, 3.2, 1.7, .42); for (let i = 0; i < 22; i++) { const a = rng() * 6.283, e = rng.range(-.1, 1.0), s = rng.range(2.5, 7), c = Math.cos(a) * Math.cos(e) * s; chip(pos.x + c * .06, y + rng.range(-.1, .2), z1, c * 1.2, Math.sin(e) * s, sp - Math.abs(Math.sin(a)) * Math.cos(e) * s, rng.range(.35, .75), 1.4); }
  }
  function stepBurst(dt, camZ) {
    const s = hero()?.s ?? 0, go = s - lastS > 0 && s - lastS < 3 ? s - lastS : 0; lastS = s; let i = 0; while (i < B.n) { B.t[i] += dt; if (B.t[i] > 1.95 || B.y[i] < -1) { const l = --B.n; if (i !== l) for (const k of BK) B[k][i] = B[k][l]; continue; }
      const along = go * B.c[i]; B.c[i] *= Math.exp(-dt * 1.1); B.vy[i] -= 17 * dt; B.x[i] += B.vx[i] * dt; B.y[i] += B.vy[i] * dt; B.z[i] += B.vz[i] * dt - along; B.a[i] += B.wa[i] * dt; B.b[i] += B.wb[i] * dt; let on = false; for (let k = 0; k < 3; k++) if (Math.abs(B.x[i] - LANES[k]) < 1.5) on = true;
      if (on && B.vy[i] < 0 && B.y[i] < R + .24 && B.y[i] > R - .3) { B.y[i] = R + .24; B.vy[i] *= -.52; B.vx[i] *= .78; B.vz[i] *= .78; B.c[i] *= .62; B.wa[i] *= .8; B.wb[i] *= .6; if (B.vy[i] > 1.2) fx.spawn(3, B.x[i], R + .1, B.z[i], 0, 0, 0, .16, .3, .42, 3, 1.7, .4); }
      const q = clamp((camZ - B.z[i] - 1.6) / 1.7, 0, 1); if (q <= 0) { i++; continue; }                    // they melt away before they can fill the screen
      const t = Math.max(0, B.t[i]), k = Math.min(1, .5 + t * 4) * (t > 1.6 ? Math.max(.01, 1 - (t - 1.6) / .35) : 1) * q * q * (3 - 2 * q); bN.addRot(B.x[i], B.y[i], B.z[i], B.a[i], B.b[i], k * .92, B.vx[i], B.vy[i], B.vz[i] - (dt > 0 ? along / dt : 0), 0, 0, .5, 0); bS.addRot(B.x[i], B.y[i], B.z[i], B.a[i], B.b[i], k * .9, 0, 0, 0, 0, 0, 0, 0); i++; }
  }
  // What he runs into gives way: a load bursts into its barrels, bales or chests, and they fly on ahead of him, faster than he runs (events.burst). A curtain only flies up, a machine springs back by itself (props_ev.js)
  function smash(o, v) {
    const m = o.obj, S = hero(), z = -o.s; if (o.kind) { events.of(o).smash(o, v); return; } if (!m) return; if (m.userData.load === undefined) { if (hung === m) sW = 14; return; } const k = m.userData.load; m.visible = false; events.burst(k, o.x, z, v); ctx.mods.audio?.sfx?.('burst', k === 1 ? 0 : k === 2 ? 2 : 1);
    for (let i = 0; i < 26; i++) { const x = o.x + rng.range(-1.2, 1.2); chip(x, R + rng.range(.1, .7), z, (x - o.x) * 1.5 + rng.range(-2, 2), rng.range(1.5, 6.5), -v * rng.range(.75, 1.4), rng.range(.4, .9), 1.7); } for (let i = 0; i < 12; i++) puff(o.x + rng.range(-1.2, 1.2), R + rng.range(.05, .4), z + rng.range(-.4, .3), .9, -v * rng.range(.5, .9));
  }
  // --- one-shot effects ---------------------------------------------------------
  // pick-up: a short, fine burst that runs ahead of the runner (frame-relative speed) so that it never covers him
  function sparkle(p, k = 1) {
    const z = L(p) - .5, big = k > 1 ? 1.6 : 1, side = rng.chance(.5) ? 1 : -1; fx.spawn(3, p.x + side * .30, p.y + .30, z, side * .5, .9, -21, .26, .15 * big, .27 * big, 13, 8.4, 3.0, 0, 0, 1); if (k > 1) fx.spawn(4, p.x, p.y + .1, z, 0, 0, -20, .30, .30, .72, 2.0, 1.1, .28, 0, 0, 1);
    for (let i = 0, n = 12 + 5 * k; i < n; i++) { const a = -.5 + (i + rng() * .8) / n * 4.14, c = Math.cos(a), s = Math.sin(a), v = rng.range(1.5, 3.0) * big; fx.spawn(1, p.x + c * .24, p.y + .12 + s * .22, z, c * v, s * v + .5, -21.5 + rng.range(-1.5, 1.5), rng.range(.16, .36), rng.range(.0050, .0085), .002, 24, 14.5, 4.2, 0, -5, 2.6); }      // upper fan: it opens around his shoulders
  }
  const puff = (x, y, z, k, vz, sn = snow) => fx.spawn(2, x + rng.range(-.16, .16), y + rng.range(.02, .08), z + rng.range(-.1, .15), rng.range(-.7, .7), rng.range(.15, .6), vz + rng.range(-1, 1), rng.range(.35, .7), .10, rng.range(.30, .55) * (.6 + k * .6), rng(), rng(), sn, .20 + .24 * k, -.2, 2.2, rng.range(-1, 1));
  let snow = 0;      // 1 between the castle's snowed-in roofs: white powder instead of wood dust
  // iron under his feet? the hooks at both ends of a gangplank; the place comes from the chain he stands on
  function onIron(p, z) { const l = ctx.mods.boats?.active; if (l) for (const o of l) { const q = o.position, d = q.z - z; if (Math.abs(q.x - p.x) < 1.6 && d > 0 && d < o.userData.length) { const m = d % PITCH; return m > BOAT.HULL_LEN - .25 || m < .12; } } return false; }
  // side -1 | 1: the way they fly off, 0: both
  function sparks(p, k = 1, side = 0) {
    const z = L(p); if (p.y < 1) return splash(p, k * .5); const iron = onIron(p, z), n = Math.floor(.6 + (iron ? 6 : 3) * k + rng()); for (let i = 0; i < n; i++) { const x = p.x + rng.range(-.05, .05), q = z + rng.range(-.05, .15), vx = side ? side * rng.range(.3, 2.2) : rng.range(-1.6, 1.6), vy = rng.range(.4, 2.2); iron ? fx.spawn(1, x, p.y + .02, q, vx, vy, rng.range(-13, -5), rng.range(.12, .34), .0055, .002, 30, 13, 3.0, 0, -13, 1.0) : chip(x, p.y + .02, q, vx, vy, rng.range(-12, -5), rng.range(.25, .5), .75); }
  }
  // Water: a crown of drops, white spray above it and two rings that stay behind on the canal
  function splash(p, k = .5) {
    const z = L(p), y = Math.max(.02, Math.min(p.y, .10)), sp = -(hero()?.speed ?? 15), big = k > .55, n = Math.round(4 + 44 * k); for (let i = 0; i < n; i++) { const a = rng() * 6.283, v = rng.range(.5, 1.5) * (1 + k * 1.3), up = rng.range(1.2, 3.0) * (.8 + k * 1.05); fx.spawn(5, p.x + Math.cos(a) * .12, y + .03, z + Math.sin(a) * .12, Math.cos(a) * v, up, sp * rng.range(.25, .60) + Math.sin(a) * v, rng.range(.35, .8), rng.range(.009, .022) * (big ? 1.7 : 1), .008, 1, 1, 1, .95, -9.8, .4); }
    for (let i = 0, m = Math.round(1 + 13 * k); i < m; i++) { const a = rng() * 6.283; fx.spawn(2, p.x + Math.cos(a) * .18, y + rng.range(.05, .15), z + Math.sin(a) * .18, Math.cos(a) * 1.6 * k, rng.range(.8, 2.6) * (.5 + k), sp * .45 + Math.sin(a) * k, rng.range(.35, .75), .10, rng.range(.35, .75) * (.5 + k), rng(), rng(), 1, .30 + .45 * k, -4.5, 1.6, rng.range(-1, 1)); }
    fx.spawn(6, p.x, .05, z, 0, 0, 0, .9 + .5 * k, .10, .60 + 1.3 * k, 1, 1, 1, .7 + .28 * k); if (big) fx.spawn(6, p.x, .055, z - .1, 0, 0, 0, 1.6, .05, 2.6, 1, 1, 1, .9);
  }
  function dust(p, k = .5, slide = false) {
    if (p.y < 1) return splash(p, k); const z = L(p), S = course.sAt(p.z); snow = S > 1530 && S < 1790 ? 1 : 0; if (slide) { sparks(p, k); if (rng.chance(.55)) puff(p.x, p.y, z + .25, k * .7, -5); return; }
    const n = Math.round(1 + 7 * k); for (let i = 0; i < n; i++) puff(p.x, p.y, z, k, -6 * (1 - k * .5)); if (k > .3) for (let i = 0, m = Math.round(6 * k); i < m; i++) { const a = rng() * 6.283; chip(p.x + Math.cos(a) * .1, p.y + .03, z + Math.sin(a) * .1, Math.cos(a) * 1.6, rng.range(.8, 2.6), -6 + Math.sin(a) * 1.6, rng.range(.3, .6), .8); }
  }
  // shell and lightning, called by the game once per frame
  const shield = (p, on, dt) => fx.ward(p.x, p.y, L(p), on, dt), shatter = p => { fx.shatter(p.x, p.y, L(p), -(hero()?.speed ?? 15)); for (let i = 0; i < 6; i++) puff(p.x, p.y, L(p), .6, -8); }, magnet = (feet, k = 1, y0 = R, dt = 1 / 60, speed = 15) => fx.magnet(feet, k, y0, dt, speed);
  // the charm he carries: tied to the right side of the box, small, with a light of its own. box: uBox of the hero (centre and axes in the world)
  let tied = null; function charm(box, on, t) { if (!tied) { tied = finishMesh(new THREE.Mesh(geoP.shield, M.solo), { dynamic: true, name: 'charm' }); boatFrame.add(tied); } tied.visible = on; if (!on || !box) return; const c = box[0], r = box[1], u = box[2], b = box[3], z0 = boatFrame.position.z, q = tied.position; q.set(c.x + r.x * .33 + b.x * .10 - u.x * .02, c.y + r.y * .33 + b.y * .10 - u.y * .02, c.z + r.z * .33 + b.z * .10 - u.z * .02 - z0); tied.scale.setScalar(.36); tied.rotation.set(.12 * Math.sin(t * 9), .35 + .25 * Math.sin(t * 5.3), .16 * Math.sin(t * 7.1)); tied.updateMatrix(); tied.updateMatrixWorld(true); const k = .8 + .2 * Math.sin(t * 4); fx.put(0, q.x, q.y, q.z + .05, .34, 0, 0, 0, 0, .9 * k, .52 * k, .18 * k, 0); }

  // the thunder drum throws small lightning from its wreath of drums to its skin
  function drumArcs(o, d) { const c = Math.cos(o.rotation.y), q = Math.sin(o.rotation.y), p = o.position, n = d < 20 ? 3 : 1; for (let i = 0; i < n; i++) { const a = Math.floor(rng() * 8) * .7854 + .39, b = a + rng.range(-.7, .7), f = rng.chance(.5) ? 1 : -1, X = Math.cos(a) * .5, Y = Math.sin(a) * .5, x = Math.cos(b) * .24, y = Math.sin(b) * .24, w = .0045 + d * .0003; fx.arc(p.x + X * c, p.y + Y, p.z - X * q, p.x + x * c + .13 * f * q, p.y + y, p.z - x * q + .13 * f * c, 5, w, rng.range(.4, 1.1), .04); } if (rng.chance(.5)) { const a = rng() * 6.283, r = rng.range(.62, .82); fx.arc(p.x + Math.cos(a) * .5 * c, p.y + Math.sin(a) * .5, p.z - Math.cos(a) * .5 * q, p.x + Math.cos(a + .3) * r * c, p.y + Math.sin(a + .3) * r, p.z - Math.cos(a) * r * q, 4, .004, .6, .05); } }
  const events = new Events(ctx, M, fx, puff), slip = { a: 1, b: 0, off: 0 };
  function postUpdate(dt, t) {
    if (ctx.mods.game?.paused) dt = 0; const camZ = camera.position.z - boatFrame.position.z; bN.begin(); bF.begin(); bS.begin(); fx.begin();
    if (list) for (let i = 0; i < list.length; i++) { const c = list[i]; if (c.taken) continue; const cs = c.s > slip.a && c.s < slip.b ? c.s - slip.off : c.s, d = camZ + cs; if (d < 1.1 || d > FAR) continue; const a = time * 3.1 + c.s * .55, side = Math.abs(c.x - camera.position.x) > 1.7 ? 2.0 : 0, near = clamp((d - 1.1 - side) / (2.1 + side * .3), 0, 1), k = (c.k ?? 1) * near * near * (3 - 2 * near);      // missed coins melt away before they can fill the screen; those in the lanes beside us (never collected from here) already level with the runner
      (d < NEAR ? bN : bF).addRot(c.x, c.y, -cs, a, 0, k, 0, 0, 0, 0, 0, .3, 0); if (d < 60) bS.addRot(c.x, c.y, -cs, a, 0, k, 0, 0, 0, 0, 0, 0, 0);
      if (d < 70) { const g = Math.cos(a - .62), h = g * g * g * g; if (h > .93 && d > 3) { const q = (h - .93) * 14.3, f = q * q * (3 - 2 * q); fx.put(3, c.x - .13 * near, c.y + .17 * near, -cs + .06, (.10 + d * .0050) * (.6 + .4 * f), 0, 0, 0, .3 + c.s % 1, 7.5 * f, 5.4 * f, 2.6 * f, 0); } } }
    stepBurst(dt, camZ); events.step(dt, t); swing(dt, t); bN.end(); bF.end(); bS.end();
    // lamp glows: boats first, then obstacles
    const lm = ctx.mods.boats?.lamps; if (lm) for (let i = 0; i < lm.n; i++) { const o = i * 7, A = lm.a; fx.put(0, A[o], A[o + 1], A[o + 2], A[o + 6], 0, 0, 0, 0, A[o + 3] * 2.2, A[o + 4] * 2.2, A[o + 5] * 2.2, 0); }
    const lk = G.uLamp?.value ?? .5; for (const o of active) {
      o.userData.fresh = false; if (!o.parent || !o.visible) continue; if (o.userData.pick) { const p = o.position, d = camZ - p.z; if (d > 1 && d < 200) { const q = o.userData.lamps[0], b = .55 + .15 * Math.sin(t * 5 + p.x); fx.put(0, p.x, p.y, p.z, q[6] * (1 + d * .010), 0, 0, 0, 0, q[3] * b, q[4] * b, q[5] * b, 0); if (o.userData.pick === 'bolt' && d < 45) drumArcs(o, d); } continue; }
      const p = o.position, d = camZ - p.z, cut = d > 165; if (cut !== o.userData.cut) { if (!cut && o.userData.load !== undefined) suit(o); o.userData.cut = cut; o.layers.mask = cut ? 0 : o.userData.mask; }      // further away only its lights are seen: every body is a draw call of its own
      if (d < -1 || d > 320) continue; const Q = o.userData.lamps, far = 1 + d * .012; for (let i = 0; i < Q.length; i++) { const q = Q[i], b = (.35 + .65 * lk) * (.94 + .06 * Math.sin(t * 9 + i * 2 + p.z)); fx.put(0, p.x + q[0], p.y + q[1], p.z + q[2], q[6] * far, 0, 0, 0, 0, q[3] * 1.1 * b, q[4] * 1.1 * b, q[5] * 1.1 * b, 0); } }
    fx.step(dt); fx.end();
  }
  return { lintel, cargo, pickup, event, special, smash, slip, events, release, coins, burst, sparkle, dust, splash, sparks, shield, shatter, magnet, charm, postUpdate, fx, seek() { B.n = 0; fx.P.n = 0; events.seek(); slip.off = 0; fx.wk = fx.wb = 0; for (let i = active.length - 1; i >= 0; i--) if (!active[i].userData.fresh) release(active[i]); }, variants: NG, cargoes: NC };
}
