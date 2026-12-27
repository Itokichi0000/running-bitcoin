// ---------------------------------------------------------------------------
// THE WATER of the whole ring (docs/WORLD.md, LOOK.md point 2). Shader: gfx/water_glsl.js, tiles: gfx/water_waves.js, mirror picture: Pipeline._mirror.
//
// API for zone builders: ctx.canal (the same object as ctx.mods.canal; exists before the zones are built)
//   canal.paint(list)          turbulence, foam and calm at fixed places, painted into one small map of the canal. Call it while building, never during play.
//                              list = [{ x, S, r, foam = 0, calm = 0, rough = 0 }] or arrays [x, S, r, foam, calm, rough]; r radius in m (>= .4), values 0..1.
//                              posts of a gate: { x: 5.4, S, r: .55, foam: .5 } · under a mill wheel: { x, S, r: 3, foam: .9, rough: 1 } · behind a jetty: { r: 4, calm: 1 }
//   canal.fall(opts)           waterfall, see world/canal_falls.js:  group.add(canal.fall({ x, y0, y1, z, w, yaw, s0 }))
//   canal.mist(list)           soft banks of mist / smoke, see world/canal_mist.js:  [{ x, y, S, w, h, a, kind }]
//   canal.SPILLS               [{ side, S0, S1 }]  where the water runs over the edge of the aqueduct: keep the railing open or the sill low there (the falling sheet is built here)
//   canal.lanterns(list)       drifting paper lanterns [[x, S, scale?], ...]
//   canal.uniforms             shared uniforms of the water (uWave, uFoam, ...) for other shaders
// Conventions: the surface is y = 0, |x| < waterHalf(S) and a hand's width under the walls. Nothing has to be cut out for walls, posts or boats, the water simply passes under them.
//   Everything above .45 m is mirrored (mesh.userData.noMirror = true takes it out; object.userData.mirrorFar = true keeps a landmark beyond 320 m;
//   object.userData.mirror = on => {} on a chunk object is called with true before and false after the mirror pass, to show something cheaper there). From 14 m on a chunk is mirrored in its lod version.
// Costs: 4 to 6 draw calls of two triangles each, one full-price pixel per pixel of water; hull table 20 KB per frame.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { LOOP, LANES, CANAL, HULL_PITCH, BOAT, ZONES, waterHalf } from '../config.js';
import { mod, clamp, lerp, smooth } from '../util.js';
import { waveTile, foamTile } from '../gfx/water_waves.js';
import { WATER_PARS, WATER_SURF } from '../gfx/water_glsl.js';
import { makeFalls, SPILLS } from './canal_falls.js';
import { makeMist } from './canal_mist.js';
import { makeLanterns } from './canal_floats.js';
import { makeSpray } from './canal_spray.js';

// Character of the water by zone:  chop (ripples, 1 = a fresh breeze) | clarity (how deep one sees) | petals | leaves | ice and slush | foam at the walls | body colour (diffuse, linear) | lit windows on the banks (only used where there is no mirror pass)
const PLACE = {
  spring:  [.38, .74, 1, 0, 0, .45, .0062, .0125, .0160, .45],      // clear and dark, nearly calm: it lives from the pale sky and the blossom
  matsuri: [1.00, .8, 0, 0, 0, .50, .0060, .0190, .0230, .15],      // the open river: deep blue-green, a warm wind on it
  torii:   [.17, .26, 0, .0, 0, .04, .0010, .0020, .0014, 0],     // still forest water, the gates stand on their own image
  mill:    [1.10, .8, 0, 0, 0, .90, .012, .014, .009, .15],
  vault:   [.16, 1.5, 0, 0, 0, .12, .005, .010, .013, .1],      // black glass
  gorge:   [.62, 2.2, 0, 1, 0, .60, .007, .026, .026, 0],      // mountain water over planks
  castle:  [.30, .8, 0, 0, 1, .10, .006, .013, .016, .06],
  neon:    [.48, .5, 0, 0, 0, .25, .0016, .0024, .0038, 1],    // black at night
  sea:     [1.25, 1.4, 0, 0, 0, .55, .0040, .0260, .0330, 0],      // the open sea in the first sun: deep green blue
  abyss:   [.26, 2.0, 0, 0, 0, .10, .0012, .0078, .0112, 0],      // the channel of the glass passage, lit from below
  crystal: [.14, 2.4, 0, 0, 0, .05, .0030, .0090, .0190, 0],      // a lake that never saw wind
  moon:    [.13, .6, 0, 0, 0, .05, .0012, .0036, .0044, 0],      // black silver
  lotus:   [.10, 1.0, 0, 0, 0, .02, .0110, .0230, .0190, 0],      // milk and jade
  forge:   [.55, .4, 0, 0, 0, .35, .0070, .0034, .0020, 0],      // cooling water, dark with soot
  cloud:   [.55, 2.4, 0, 0, 0, .50, .0060, .0300, .0420, 0],      // spring water high in the sun
  stars:   [.16, 1.6, 0, 0, 0, .03, .0010, .0022, .0062, 0],      // the night itself
};
const EDGE = { matsuri: 26, torii: 14, mill: 8, vault: 8, gorge: 8, castle: 10, neon: 16, spring: 14, sea: 12, abyss: 5, crystal: 6, moon: 10, lotus: 40, forge: 6, cloud: 6, stars: 30 };      // half length (m) of the change at the start of a zone
function placeAt(S) { const n = ZONES.length, i = ZONES.findIndex(z => S < z.s1), z = ZONES[i], a = PLACE[z.id]; const mix = (p, q, k) => p.map((v, j) => lerp(v, q[j], k)), h = EDGE[z.id], e = ZONES[(i + 1) % n], he = EDGE[e.id];
  const p0 = PLACE[ZONES[(i + n - 1) % n].id], pe = PLACE[e.id];      // [4] = ice: it never reaches back into the zone before (the aqueduct is narrow and ends in a wall), it grows inside its own place only
  if (S < z.s0 + h) { const k = smooth(0, 1, (S - z.s0) / h), v = mix(p0, a, .5 + .5 * k); if (a[4] > p0[4]) v[4] = lerp(p0[4], a[4], k); return v; }
  if (S > z.s1 - he) { const v = mix(a, pe, .5 * smooth(0, 1, 1 - (z.s1 - S) / he)); if (pe[4] > a[4]) v[4] = a[4]; return v; } return a; }

export default function build(ctx) {
  const { mats, world, renderer, quality: q, G, camera } = ctx, H = THREE.DataUtils.toHalfFloat, P = ctx.pipeline.u, A = ctx.pipeline.airUniforms; world.root.userData.chunks = world.chunks;      // for Pipeline._mirror
  // --- tables -----------------------------------------------------------------------------------------------------------
  const PW = 1024, pd = new Uint16Array(PW * 3 * 4); for (let i = 0; i < PW; i++) { const v = placeAt((i + .5) / PW * LOOP), o = i * 4; [0, 1, 2, 3].forEach(k => (pd[o + k] = H(v[k]))); pd[PW * 4 + o] = H(v[4]); pd[PW * 4 + o + 1] = H(v[5]); pd[PW * 4 + o + 2] = H(v[9]); for (let k = 0; k < 3; k++) pd[PW * 8 + o + k] = H(v[6 + k]); }
  const place = new THREE.DataTexture(pd, PW, 3, THREE.RGBAFormat, THREE.HalfFloatType); place.wrapS = THREE.RepeatWrapping; place.minFilter = place.magFilter = THREE.LinearFilter; place.needsUpdate = true;
  const MW = 64, MH = Math.min(8192, renderer.capabilities.maxTextureSize), md = new Uint8Array(MW * MH * 4), paintTex = new THREE.DataTexture(md, MW, MH); paintTex.wrapT = THREE.RepeatWrapping; paintTex.minFilter = paintTex.magFilter = THREE.LinearFilter; paintTex.needsUpdate = true; let painted = true;
  const paint = list => { for (const e of list) { const [x, S, r, foam = 0, calm = 0, rough = 0] = Array.isArray(e) ? e : [e.x, e.S, e.r, e.foam, e.calm, e.rough], R = Math.max(r, .4), i0 = Math.floor((x - R + 14) / 28 * MW), i1 = Math.ceil((x + R + 14) / 28 * MW), j0 = Math.floor((S - R) / LOOP * MH), j1 = Math.ceil((S + R) / LOOP * MH);
    for (let j = j0; j <= j1; j++) for (let i = Math.max(0, i0); i <= Math.min(MW - 1, i1); i++) { const d = Math.hypot((i + .5) / MW * 28 - 14 - x, (j + .5) / MH * LOOP - S) / R, k = 1 - smooth(.35, 1.15, d); if (k <= 0) continue; const o = (mod(j, MH) * MW + i) * 4; md[o] = Math.max(md[o], foam * k * 255); md[o + 1] = Math.max(md[o + 1], calm * k * 255); md[o + 2] = Math.max(md[o + 2], rough * k * 255); } } painted = true; };
  const HN = 256, hd = new Float32Array(HN * 5 * 4), hull = new THREE.DataTexture(hd, HN, 5, THREE.RGBAFormat, THREE.FloatType); hull.minFilter = hull.magFilter = THREE.NearestFilter; hull.needsUpdate = true;
  // --- the surface --------------------------------------------------------------------------------------------------------
  const u = { uWave: { value: waveTile(renderer) }, uFoam: { value: foamTile(renderer) }, uPlace: { value: place }, uPaint: { value: paintTex }, uHull: { value: hull }, uHullZ: { value: new THREE.Vector2() }, uHero: { value: new THREE.Vector4() }, uCam0: { value: new THREE.Vector3() }, uOff: { value: new THREE.Vector2() }, uMirOn: { value: 0 }, uStreak: { value: 0 },
    tMir: P.tMir, tMirD: P.tMirD, uMirVP: P.uMirVP, uMirIVP: P.uMirIVP, uMir: P.uMir, ...A };
  const mat = mats.make({ name: 'water', uniforms: u, defines: { WATER_TAPS: q.level < 1 ? 2 : q.level < 2 ? 4 : q.level < 3 ? 5 : q.level < 4 ? 6 : 8 }, fragmentPars: WATER_PARS, surf: WATER_SURF });
  const before = (r, s, c) => { const on = c === camera && q.mirror && ctx.pipeline.lite < 1 && P.uMir.value.x > 0 ? 1 : 0; if (u.uMirOn.value !== on) { u.uMirOn.value = on; mat.uniformsNeedUpdate = true; } };      // probes and the mirror pass itself must never read the mirror
  for (const [a, b] of ranges()) { const g = new GeoBuilder(), w = waterHalf(a + 1), e = w < 10 ? .10 : .5; g.set(0, '#fff').quad([-w - e, 0, 0], [w + e, 0, 0], [w + e, 0, a - b], [-w - e, 0, a - b], {}); const o = new THREE.Group(), m = g.mesh(mat, { cast: false, name: 'water' }); m.onBeforeRender = before; m.userData.noMirror = true; o.add(m); world.add({ s0: a, s1: b, object: o, name: 'canal', behind: 40 }); }
  const api = { paint, uniforms: u, SPILLS, material: mat }; ctx.canal = api;
  const mist = makeMist(ctx, u), falls = makeFalls(ctx, u, mist), floats = makeLanterns(ctx), spray = makeSpray(ctx, u); api.mist = mist.add; api.fall = falls.fall; api.lanterns = floats.add;

  // --- boats: which hull lies next to every piece of the canal ---------------------------------------------------------------
  const Z = u.uHullZ.value; let cols = 0;
  function row(lane, zs, zb, v) { const on = v < 0, j0 = Math.max(0, Math.floor((Z.x - (on ? zb : zs + 46)) / 2)), j1 = Math.min(HN - 1, Math.floor((Z.x - (on ? zs - 46 : zb)) / 2)); for (let j = j0; j <= j1; j++) { const o = (lane * HN + j) * 4; if (hd[o + 2] === 0 || (on ? zb < hd[o + 1] : zb > hd[o + 1])) { hd[o] = zs; hd[o + 1] = zb; hd[o + 2] = v; cols++; } } }      // zs: stern, zb: bow, v < 0: it comes towards us, its bow is the near end. 46 m of wake behind the stern
  function boats(dt) {
    hd.fill(0); cols = 0; Z.x = Math.ceil(camera.position.z / 2) * 2 + 20; const g = ctx.mods.game, f = ctx.boatFrame.position.z, v = dt > 0 ? clamp(-ctx.boatVel.z / dt, 0, 16) : 8; if (v > .1 && dt > 0) speed = v;
    const L = g?.level?.boats; if (L) for (const t of L) row(t.lane + 1, f - t.s0, f - t.s1, speed);
    const O = ctx.mods.boats?.outer; if (O) for (const o of O) { const lane = o.x < 0 ? 0 : 4; for (const t of o.boats || []) if (t.d < 480 && t.cars) { const z = camera.position.z - t.d, e = z - (t.cars * HULL_PITCH - BOAT.HULL_GAP), v = clamp(Math.abs(t.v) || .6, .6, 14); if (o.dir < 0) row(lane, e, z, -v); else row(lane, z, e, v); } }      // moored ones only stir the stream a little
    hull.needsUpdate = true;
  }
  let speed = 8, wet = 0; const prev = u.uCam0.value, last = new THREE.Vector3(NaN, 0, 0);
  function postUpdate(dt, t) {
    const c = camera.position; if (painted) { paintTex.needsUpdate = true; painted = false; } boats(dt);
    if (!(Math.abs(c.z - last.z) < 6)) last.copy(c); prev.copy(last); u.uStreak.value = dt > 0 ? Math.min(.35, Math.abs(c.z - last.z) / dt / 150 * .55) : 0; last.copy(c);      // about half the way of the camera while the shutter is open; a little more than in the picture, small ripples would flicker
    const p = ctx.mods.game?.player, on = p && p.onBed && p.grounded && !p.dead ? 1 : 0; wet = on ? Math.min(1, wet + dt * 12) : Math.max(0, wet - dt * 5); if (p) { const h = u.uHero.value; h.set(p.x, ctx.boatFrame.position.z - p.s, wet, p.speed); } spray.update(dt, t, p, on); mist.update(dt, t); floats.update(dt, t);
  }
  return Object.assign(api, { postUpdate, spray, stats: () => ({ cols, mirror: ctx.pipeline.mirCost }), shift(dz) { last.z += dz; const o = u.uOff.value; o.y -= dz; if (Math.abs(o.y) > LOOP * 5) o.y = 0; spray.shift(dz); }, seek() { last.x = NaN; last.z = NaN; wet = 0; spray.seek(); } });
}
// pieces of at most 120 m that never lie across a change of the width
function ranges() { const out = []; let a = 0; for (const z of ZONES) while (a < z.s1) { const b = Math.min(z.s1, a + 120); out.push([a, b]); a = b; } return out; }
