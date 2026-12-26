// ---------------------------------------------------------------------------
// 採掘堂 — THE GREAT MILL, S 800 .. 940: the hall where blocks are dug. A cathedral of old timber over the canal, six water wheels of 14 m, wooden and brass clockwork overhead, rows of trip hammers
// that fall in time with the music on glowing blocks. Enters by a gable front at S 800 (seen from the gates of the forest), ends at the round door of the storehouse (vault.js, S 940).
//
//   every 20 m the same beat, crosswise: a water wheel before a wall of light on one bank, another craft on the other (mill_sets.js)
//     left   hammers 810  WHEEL 830    press 850  WHEEL 870  gear train 890  CRANE 910
//     right  WHEEL 810    smelter 830  WHEEL 850  store 870  WHEEL 890       hammers 910
//   no two wheels are alike (RIG): 810 in full flight · 830 fed over three steps · 850 stands still, scaffolds and lamps · 870 a pair of small fast ones · 890 slow, backwards, behind a broad curtain of water · 910 none, a crane swings a load of blocks
//   everything that strikes does it on the beat of the music (beat() in mill_kit.js), the light on the hall (indoor_light.js) and a ring on the water answer every blow
//   overhead (never below y 10.6 over the lanes): gears at S 818, 838, 866; the big wheel of the difficulty with its gilded ₿ at S 886
//   light  day until S 882 (gfx/daylight.js): sun comes from ahead right, 48 degrees high. The roof lantern (S 862 .. 876) throws the great shaft onto the roofs at S 849 .. 863; every bay has an opening of its own:
//          those beside the ridge on the left put the wheels 830 and 870 and the gear train into full sun, those on the right lay a patch of sun over the boats or light a wheel from behind.
//          All other light: indoor_light.js, which knows the places of forges and lanterns above. Change both together
// Parts: mill_parts.js, chunks and moving machinery: mill_kit.js
// ---------------------------------------------------------------------------
import * as WA from './wa.js';
import { CANAL, LOOP } from '../config.js';
import { signUV } from './signs.js';
import { makeRng, mod } from '../util.js';
import { piece, shell, mover, beat, beams, sparks, showBetween } from './mill_kit.js';
import * as M from './mill_parts.js';
import * as T from './mill_sets.js';
const { SURF, HP, PI, bar, beamX, beamZ, hash, sweep, rect } = WA, Y = CANAL.QUAY_Y, { WALL, roofY, OAK, SMOKE, PALE, HAMMERS: H } = M;

export const FORGES = [[-1, 810], [1, 910]], WHEELS = [[1, 810], [-1, 830], [1, 850], [-1, 870], [1, 890], [-1, 910]];
// openings in the roof per bay of 20 m: [side, x0, x1, z0, z1] in metres after the start of the bay
const HOLES = { 800: [[1, 3, 9.6, 10.4, 18]], 820: [[1, 8, 13.6, 2, 9], [-1, 1.4, 6.6, 12, 19.4]], 840: [[-1, 1.4, 6.6, .6, 7.6], [1, 12.6, 18.6, 8.6, 18]], 860: [[1, 3, 11.4, 2, 16], [-1, 1.4, 6.6, 12.5, 19.4]], 880: [[-1, 1.4, 6.6, .6, 7.6], [-1, 7.6, 13, 12, 19.4]], 900: [[-1, 5, 11, .6, 7.6], [1, 4, 9.6, 9, 16]] };
export const holesAt = [];      // [x, S, half width] of the middle of every opening, for the shafts in the dust
for (const s in HOLES) for (const [sg, x0, x1, z0, z1] of HOLES[s]) holesAt.push([sg * (x0 + x1) / 2, +s + (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2]);

// the six water places. k: size, y: height of the axle, w: rad/s, z: middles of the wheels, falls: [x from the wheel, top, bottom, z from the middle of the bay, width]
const RIG = [
  { k: 1, y: 5.6, w: .56, z: [0], falls: [[0, 10.75, 0, 6.75, 1.9]] },
  { k: 1, y: 5.6, w: .42, z: [0], falls: [[0, 10.75, 8.15, 6.75, 1.9], [.15, 8.15, 5.05, 8.25, 2.1], [0, 5.05, 0, 9.75, 1.7]], steps: [[8.05, 6.85, 8.2], [4.95, 8.2, 9.7]] },
  { k: 1, y: 5.6, w: 0, z: [0], falls: [], scaffold: true },
  { k: .64, y: 3.25, w: 1.02, z: [4.5, -4.5], falls: [[0, 8.55, 0, 8.95, 1.35]], flume: [8.25, 8.35] },
  { k: 1, y: 5.6, w: -.36, z: [0], falls: [[-.2, 12.05, 0, 7.6, 3.3]], flume: [11.75, 6.95, 1.75] },
  { k: 0, z: [], falls: [] }];
const CLEAR = { 860: [15], 920: [5, 15] };      // trusses without a tie beam: for the view of the big wheel, and of the round door

export default function build(ctx) {
  const { canal, life } = ctx;
  // --- hull, bay by bay ---------------------------------------------------------------------------------------------------------------------
  for (let s = 800, i = 0; s < 940; s += 20, i++) { const holes = HOLES[s] || []; piece(ctx, { s0: s, s1: s + 20, name: 'mill-hall', seed: 1 + i % 2, gloss: true, build(k, L) { M.frames(k, L, { holes, seed: 1 + i % 2, clear: CLEAR[s], day: i > 5 ? 0 : i % 2 ? -1 : 1 }); if (i < 6) still(k, i); for (const [S, len, list, extra] of GEARS) if (S >= s && S < s + 20) { k.push().translate(0, 0, -(S - s)); gearFrame(k, len, list, extra); k.pop(); } } }); }
  shell(ctx, { s0: 800, s1: 940, name: 'mill-shadow', build(g, L) { for (let s = 0; s < L; s += 20) { g.push().translate(0, 0, -s); const h = HOLES[800 + s] || []; for (const sg of [-1, 1]) { M.slope(g, sg, 20, h.filter(q => q[0] === sg).map(q => q.slice(1))); g.quad([sg * (WALL + .4), -1, 0], [sg * (WALL + .4), -1, -20], [sg * (WALL + .4), 14.4, -20], [sg * (WALL + .4), 14.4, 0]); g.quad([sg * 13.4, 1.55, 0], [sg * 22, 1.55, 0], [sg * 22, 1.55, -20], [sg * 13.4, 1.55, -20]);
          for (const q of h.filter(q => q[0] === sg)) { const n = Math.round((q[4] - q[3]) / 1.6), m = Math.max(2, Math.round((q[2] - q[1]) / 1.6)); for (let i = 1; i < n; i++) { const z = q[3] + (q[4] - q[3]) * i / n; bar(g, [sg * q[1], roofY(q[1]), -z], [sg * q[2], roofY(q[2]), -z], .18, .3, { ends: 0 }); } for (let i = 1; i < m; i++) { const x = q[1] + (q[2] - q[1]) * i / m; bar(g, [sg * x, roofY(x), -q[3]], [sg * x, roofY(x), -q[4]], .14, .2, { ends: 0 }); } } }
        for (const z of [5, 15]) { if (CLEAR[800 + s]?.includes(z)) continue; bar(g, [-14.9, 13, -z], [14.9, 13, -z], .9, .9, { ends: 0 }); beamX(g, -12, 12, 17.45, -z, .5, .42, { ends: 0 }); for (const sg of [-1, 1]) { bar(g, [sg * 14.6, 1.6, -z], [sg * 14.6, 16, -z], 1, 1, { ends: 0 }); bar(g, [sg * 7.1, 13, -z], [sg * 7.1, 20, -z], .4, .4, { ends: 0 }); } } g.pop(); }
      // the front above the opening, so that no daylight comes over the lintel
      g.quad([-22, 14.4, 0], [22, 14.4, 0], [22, 24, 0], [-22, 24, 0]); for (const sg of [-1, 1]) g.quad([sg * 13.4, -1, 0], [sg * 23, -1, 0], [sg * 23, 24, 0], [sg * 13.4, 24, 0]); } });

  front(ctx);
  // --- wheels, forges and the rail of the finished blocks: all that moves in a bay of 20 m is one mesh, alternately with the wheel on the right and on the left ----------------------
  for (let s = 800, i = 0; s < 920; s += 20, i++) { const wheel = i % 2 ? -1 : 1; mover(ctx, { s0: s, s1: s + 20, name: 'mill-machines', build(m, lod) { m.both(q => RIG[i].k ? wheelParts(q, lod, RIG[i]) : T.craneParts(q, lod), [wheel]); m.both(q => CRAFT[i][1]?.(q, lod), [-wheel]); m.both(q => railParts(q, lod)); } }); }
  WHEELS.forEach(([sd, S], i) => { if (!canal || !RIG[i].falls.length) return; const o = ctx.world.chunks.find(c => c.name === 'mill-hall' && S >= c.s0 && S < c.s1), z0 = -(S - o.s0), F = RIG[i].falls, [, , , zf, wf] = F[F.length - 1];
    for (const [dx, y1, y0, z, w] of F) o.object.add(canal.fall({ x: sd * (12.4 + dx), y0, y1, z: z0 + z, w, yaw: 0, s0: o.s0, out: .55, lip: .9, split: .8, body: .72, mist: 0, seed: S % 17 + z, tint: '#e2efff' }));
    canal.paint([{ x: sd * 12.3, S: S - zf - .4, r: 1.6 + wf * .55, foam: .95, rough: 1 }, { x: sd * 12, S: S - 4, r: 5, foam: .45, rough: .9 }, { x: sd * 11.4, S: S + 5, r: 6, foam: .22, rough: .7 }]); canal.mist([{ x: sd * 12.2, y: 1.2, S: S - zf - .8, w: 1 + wf * .55, h: 1.3, a: .34, kind: 1 }, { x: sd * 11.4, y: .7, S: S - zf + .8, w: 2.2, h: .9, a: .2, kind: 1 }]); });
  const hits = []; for (const [sd, S] of FORGES) for (let i = 0; i < H.n; i++) hits.push([sd * -H.x, 2.38, S - (H.n / 2 - i - .5) * H.pitch, H.rate, H.ph(i), -sd]);
  for (const e of [-.5, 0, .5]) hits.push([-15.5, 3.0, 850 + e, .25, 0, 1]); for (let i = 0; i < 4; i++) hits.push([13.6, 2.6, 830 - .4, 1.5, i / 4, -1]); for (let i = 0; i < 2; i++) hits.push([15.4, 3.4, 830.4 + i * .5, .5, .3 + i * .5, -1]);      // the press, the pour, the mouth of the great furnace
  gears(ctx); dress(ctx);
  // --- light in the dust --------------------------------------------------------------------------------------------------------------------------
  const L = [], sun = [1, .89, .68], fire = [1, .42, .12], K = [-.503, -1, -.746], down = (x, y, S, d) => [x + K[0] * d, y - d, S + K[2] * d];
  for (let i = 0; i < 5; i++) { const x = 4 + i * 1.6, S = 863.6 + (i * 2 % 5) * 2.7; L.push({ a: [x, roofY(x), S], b: down(x, roofY(x), S, roofY(x) - 2.6), wa: .9 + .5 * (i % 2), wb: 1.5 + .6 * (i % 3), col: sun, k: .26 }); }
  for (const [x, S, w, l] of holesAt) if (S !== 869) for (let i = 0; i < 4; i++) { const X = x + w * .62 * [-.9, .5, -.2, 1][i], Z = S + l * .7 * [-.8, -.2, .5, .9][i]; L.push({ a: [X, roofY(X), Z], b: down(X, roofY(X), Z, roofY(X) - 2.6), wa: .5 + .35 * (i % 3), wb: 1.0 + .5 * (i % 2), col: sun, k: .20 }); }
  // the cool day behind the wheels falls through their spokes
  for (const [sd, S] of WHEELS) for (let i = 0; i < 4; i++) L.push({ a: [sd * 20.6, 11.6 - (i % 2) * 2.2, S - 5.4 + i * 3.4], b: [sd * (9.4 - (i % 3)), .4, S - 8.6 + i * 3.4], wa: .9, wb: 1.7, col: [.62, .84, 1], k: .10 });
  for (const [sd, S] of FORGES) L.push({ p: [sd * 14.6, 2.9, S - 2.4], r: 4.2, col: fire, k: .30, t: 1.01 }, { p: [sd * 14.6, 2.9, S + 2.4], r: 4.2, col: fire, k: .30, t: 1.5 });
  L.push({ p: [13.9, 3.6, 829.6], r: 4.4, col: [1, .60, .24], k: .42 }, { p: [16.2, 3.4, 830.4], r: 5.6, col: fire, k: .42 }, { p: [-15.6, 3.6, 850], r: 5.4, col: fire, k: .46, t: 1.02 });
  WHEELS.forEach(([sd, S], i) => { if (i === 1 || !RIG[i].falls.length) return; const [, y1, , zf] = RIG[i].falls[0]; for (const e of [-.45, .5]) L.push({ a: [sd * (12.4 + e), y1 + .15, S - zf - .15], b: [sd * (12.4 + e * 1.4), -.3, S - zf - .75], wa: .6, wb: .8, col: [1, .95, .86], k: .10 }); });      // the lamps in the falling water
  for (const [sd, S] of WHEELS) if (RIG[(S - 810) / 20].w && RIG[(S - 810) / 20].k === 1) for (let i = 0; i < 9; i++) { const q = -1.15 + i * .29, z = 6.7 * Math.sin(q), y = 5.6 - 6.7 * Math.cos(q), x = 12.45 + (hash(S, i, 3) - .5) * 1.7; if (y > .3) L.push({ a: [sd * x, y, S - z], b: [sd * x, -.2, S - z + .1], wa: .03, wb: .07, col: [1, .93, .82], k: .15 }); }      // and what drips from the wheels
  // every blow runs over the canal as a ring of light
  for (const [sd, S] of FORGES) L.push({ ring: [sd * 13.2, S], r: 9, col: [1, .52, .18], k: .55, rate: .5 }); L.push({ ring: [-13.2, 850], r: 11, col: [1, .60, .26], k: .9, rate: .25 });
  const fx = [beams(ctx, L, 'mill'), sparks(ctx, hits, ctx.quality.density < .5 ? 8 : 16)];
  if (canal) canal.mist([[-15.5, 815], [15.5, 836], [-15, 856], [15.5, 877], [-16, 896], [15, 918], [-14.2, 850], [-13.6, 848.6]].map(([x, S]) => ({ x, y: 5.2, S, w: 3.4, h: 2.6, a: .11, kind: 2 })));
  return { postUpdate(dt) { const S = mod(-ctx.camera.position.z, LOOP); beat(ctx, dt); for (const f of fx) showBetween(f, S, 560, 930); } };
}

// --- the front at S 800 ------------------------------------------------------------------------------------------------------------------------------
function front(ctx) {
  const TOP = 31.5, RUN = .60, rake = x => TOP - RUN * Math.abs(x);
  piece(ctx, { s0: 800, s1: 801, name: 'mill-front', lodDist: 150, build(k) { const g = k.g, lod = k.lod;
    for (const sg of [-1, 1]) { k.push(); if (sg > 0) k.scale(-1, 1, 1);        // everything without writing: once for the left, once mirrored
      g.set(SURF.RAMPART, '#a9a296'); g.quad([-29, -.5, .4], [-13.2, -.5, .4], [-13.2, 3.2, .1], [-29, 3.2, .1]); g.quad([-13.2, -.5, .4], [-13.2, -.5, -2], [-13.2, 3.2, -2], [-13.2, 3.2, .1]); WA.wall(g, -29, -13.2, 3.2, 9.0, 0, SURF.WOOD_DARK, '#94806c', { seed: 3, lod }); WA.wall(g, -24, -13.2, 9.0, 14.6, 0, SURF.PLASTER, '#efe6d6', { seed: 5, lod });
      g.set(SURF.WOOD_BEAM, SMOKE); for (const y of [3.3, 9.0, 11.8, 14.5]) beamX(g, -29, -13, y, .14, .42, .34, { ends: 0 }); for (const x of [-26, -22.6, -19.2, -15.9]) bar(g, [x, 3.2, .14], [x, 15.4, .14], .40, .34, { ends: 0 });
      g.set(SURF.STONE_CUT, '#a7a196').bevelBox(-15.1, -1, -1.1, -13.0, 1.1, 1.3, .1); g.set(SURF.WOOD_BEAM, '#8d745d'); bar(g, [-14.0, 1.0, .1], [-14.0, 15.9, .1], 1.55, 1.7, { ends: 0 }); g.set(SURF.BRONZE, '#fff'); for (const y of [1.1, 5.9, 11.0]) g.box(-14.82, y, -.8, -13.18, y + .42, 1.0); g.set(SURF.WOOD_BEAM, OAK); bar(g, [-13.4, 11.3, .1], [-9.6, 14.6, .1], .6, .62, { ends: 0 });
      // the gable: white plaster between black timbers
      const P = [[-24, 14.6], [0, 14.6], [0, rake(0) - 1], [-24, rake(24) - 1 + .05]]; g.set(SURF.PLASTER, '#fff6e6', { ao: 1, emit: .035 }); g.shape(P, [], 0, 1); g.set(SURF.WOOD_BEAM, SMOKE); for (const x of [-20.2, -16.6, -13, -9.4, -5.9]) bar(g, [x, 15.6, .12], [x, rake(x) - 1, .12], .44, .36, { ends: 0 }); for (const y of [18.2, 21.6, 25.2]) beamX(g, -(TOP - 1 - y) / RUN, 0, y, .14, .42, .34, { ends: 0 }); bar(g, [-13, 18.2, .13], [-9.4, 21.4, .13], .32, .3, { ends: 0 }); bar(g, [-16.6, 18.2, .13], [-20.2, 15.8, .13], .32, .3, { ends: 0 });
      if (!lod) { g.set(SURF.SHOJI, '#54443a', { emit: 9, seed: 40 }); for (const x of [-12.4, -10.7]) g.quad([x, 15.9, .16], [x + 1.3, 15.9, .16], [x + 1.3, 17.7, .16], [x, 17.7, .16], { uv: [0, 0, 1, 1] }); }
      // thatch, a metre thick, over rafters; the gable board with its bronze fittings
      const xE = 31, z0 = 4.4, z1 = -6, th = 1.15, n = lod ? 2 : 6, e = i => -xE * i / n, y = x => rake(x) + .25 * Math.cos(x / xE * HP * 1.0) - .25; g.set(SURF.THATCH, '#f0dcb0'); for (let i = 0; i < n; i++) { const a = e(i + 1), b = e(i); g.quad([a, y(a) - th, z0], [b, y(b) - th, z0], [b, y(b), z0 - .25], [a, y(a), z0 - .25], { ao: [.85, .85, 1, 1] }); g.quad([a, y(a), z0 - .25], [b, y(b), z0 - .25], [b, y(b), z1], [a, y(a), z1]); g.ao(.45); g.quad([b, y(b) - th, z0], [a, y(a) - th, z0], [a, y(a) - th, z1], [b, y(b) - th, z1]); g.ao(1); }
      g.quad([-xE, y(-xE) - th, z1], [-xE, y(-xE) - th, z0], [-xE, y(-xE), z0 - .25], [-xE, y(-xE), z1]); g.set(SURF.WOOD_BEAM, '#c9a47c'); for (let i = 0; i < n; i++) { const a = e(i + 1), b = e(i); bar(g, [b, y(b) - th - .5, z0 - .35], [a, y(a) - th - .5, z0 - .35], .24, .95, { ends: 0 }); } if (!lod) { g.set(SURF.WOOD_BEAM, SMOKE); for (let x = -2; x > -xE; x -= 1.7) bar(g, [x, y(x) - th - .14, z0 - .5], [x, y(x) - th - .14, 0], .18, .22, { ends: 'a' }); for (const q of [-9.4, -20.2]) bar(g, [q, y(q) - th - .55, z0 - .3], [q, y(q) - th - .55, 0], .42, .5, { ends: 'a' }); } k.pop(); }
    // gegyo pendant, ridge beam, ridge logs on the thatch
    g.set(SURF.WOOD_BEAM, '#8a725c'); g.push().translate(0, TOP - 2.5, 4.0); WA.sweep(g, [[0, -2.1, 0], [0, -.9, 0], [0, .6, 0]], rect(1.5, .22), { caps: 'ab' }); for (const s of [-1, 1]) WA.sweep(g, WA.arcPath(lod ? 4 : 10, t => [s * (.5 + 1.0 * Math.sin(t * PI)), -.4 - 1.5 * t, 0]), rect(.34, .2)); g.set(SURF.GOLD, '#fff').cyl([0, -.2, .1], [0, -.2, .24], .42, .36, 12); g.pop(); g.set(SURF.WOOD_BEAM, '#7d6654'); for (let z = 3.6; z > -6; z -= lod ? 4.8 : 2.4) for (const s of [-1, 1]) bar(g, [s * 1.6, TOP - .9, z], [-s * .55, TOP + 1.0, z], .24, .28); g.set(SURF.THATCH, '#b7a27c').cyl([0, TOP + .15, 4.5], [0, TOP + .15, -6], .62, .62, lod ? 6 : 12);
    // lintel, the board with nothing on it: the name hangs on the curtain
    g.set(SURF.WOOD_BEAM, '#927861'); bar(g, [-15.6, 15.0, .25], [15.6, 15.0, .25], 1.3, 1.35); g.set(SURF.BRONZE, '#fff'); for (const x of [-15.62, 15.62]) g.box(x - .1, 14.25, -.5, x + .1, 15.75, 1.0); for (const x of [-9, -3, 3, 9]) g.cyl([x, 15.0, .9], [x, 15.0, 1.06], .30, .24, lod ? 6 : 14); g.set(SURF.WOOD_BEAM, SMOKE); beamX(g, -13, 13, 16.1, .5, .3, .5);
    g.set(SURF.LACQUER, '#241a16').push().translate(0, 21.5, .2).rotateX(HP); for (const q of [[[3.1, .25], [3.1, -.1]], [[0, .25], [3.1, .25]]]) g.lathe(q[0][0] ? q : [q[1], q[0]], lod ? 12 : 36); g.pop(); g.push().translate(0, 21.5, .42); M.giltB(g, 4.3, .34, { tint: '#ffd27a', emit: .55 }); g.pop();
    // lanterns: three at each post, a row over the curtain
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) WA.lantern(k, s * 14.0, 12.6 - i * 3.15, 2.1, { kind: 'long', r: .56, h: 2.1, em: 34, cord: .3, ink: i % 2 ? 'mill-ink-sai' : 'mill-ink-kaif', inkCol: '#17100c', col: '#ffe0b0', seed: i * 30 + s }); g.set(SURF.WOOD_BEAM, SMOKE); for (const s of [-1, 1]) { bar(g, [s * 14, 13.0, .9], [s * 14, 13.0, 2.7], .2, .24); bar(g, [s * 14, 9.9, .9], [s * 14, 9.9, 2.6], .14, .16); bar(g, [s * 14, 6.75, .9], [s * 14, 6.75, 2.6], .14, .16); }
    for (let i = 0; i < 12; i++) { const x = -11 + i * 2; WA.lantern(k, x, 16.05, 1.3, { kind: 'round', r: .34, em: 30, cord: .1, col: i % 2 ? '#ff8a5a' : '#ffe0b0', seed: i * 17 }); }
    WA.uprightBoard(k, -16.9, 4.0, .4, 1.35, 'mill-kumiai', { h: 4.7 }); WA.uprightBoard(k, 16.9, 4.0, .4, 1.2, 'mill-nando', { h: 5.0 });
    // five widths of indigo cloth under the lintel
    const N = ['btc', 'sai', 'kutsu', 'do', 'btc'], w = 4.9, c = k.c; g.set(SURF.BAMBOO, '#a48a5a').cyl([-13, 14.05, .75], [13, 14.05, .75], .1, .1, 8); for (let i = 0; i < 5; i++) { const x = (i - 2.5) * (w + .16) + .08; c.set(SURF.SIGN, '#fff', { ao: .95, seed: i * 40 }); WA.hang(c, [x, 14.0, .8], [x + w, 14.0, .8], 3.1, { uv: signUV('mill-n-' + N[i]), rows: lod ? 1 : 6, cols: lod ? 1 : 4, w: .9, belly: .22, out: .25 }); }
  } });
  shell(ctx, { s0: 799, s1: 801, name: 'mill-front-shadow', build(g) { for (const sg of [-1, 1]) g.quad([sg * 31, 13, 4], [0, 31.5, 4], [0, 31.5, -8], [sg * 31, 13, -8]); } });
  mover(ctx, { s0: 800, s1: 801, name: 'mill-front-wheel', build: (m, lod) => m.part({ how: 'turn', axis: 'z', c: [0, 21.5, .5], w: -.16 }, g => { g.push().translate(0, 21.5, .5); M.cog(g, 4.35, { t: .5, rim: .2, n: 32, spokes: 0, hub: 0, lod, tint: '#d3aa7a', tooth: '#e0bd90' }); g.pop(); }) });
}

// moving parts of a bay, on the left bank, middle of the bay at z = -10
function wheelParts(m, lod, R) { R.z.forEach((z, i) => m.part({ how: 'turn', axis: 'x', c: [-12.45, R.y, -10 + z], w: R.w * (i ? 1.07 : 1), ph: .4 + i * 1.3 }, g => { g.push().translate(-12.45, R.y, -10 + z).scale(R.k, R.k, R.k); M.waterWheel(g, lod); g.push().translate(-3.75, 0, 0).rotateY(HP); M.cog(g, 2.5, { teeth: 'crown', t: .3, n: 26, spokes: 6, lod }); g.pop().pop(); })); }
function hammerParts(m, lod) {
  const at = i => -10 + (H.n / 2 - i - .5) * H.pitch; for (let i = 0; i < H.n; i++) m.part({ how: 'hammer', axis: 'z', c: [H.px, H.py, at(i)], r: H.rate, ph: H.ph(i), a: H.lift }, g => M.hammer(g, at(i), lod));
  // cam shaft behind the hammers, line shaft with its pulleys high over the edge of the water
  m.part({ how: 'turn', axis: 'z', c: [-19.35, 2.75, 0], w: -2.1 }, g => { g.push().translate(-19.35, 2.75, 0); g.set(SURF.WOOD_BEAM, OAK); g.cyl([0, 0, -5.4], [0, 0, -14.8], .27, .27, lod ? 6 : 12); if (!lod) for (let i = 0; i < H.n; i++) for (let q = 0; q < 4; q++) { const a = q * HP + i * .4, z = at(i); g.set(SURF.IRON, '#fff'); bar(g, [Math.cos(a) * .2, Math.sin(a) * .2, z], [Math.cos(a) * .52, Math.sin(a) * .52, z], .2, .12, { up: [0, 0, 1] }); } g.push().translate(0, 0, -15.3); M.cog(g, .95, { tint: PALE, rim: .3, t: .5, n: 1, teeth: 'cut', spokes: 4, lod, bands: false }); g.pop().pop(); });
  m.part({ how: 'turn', axis: 'z', c: [-10.2, 11.15, 0], w: -3.1 }, g => { g.push().translate(-10.2, 11.15, 0); g.set(SURF.STEEL, '#cfc6b8'); g.cyl([0, 0, -3], [0, 0, -17], .11, .11, lod ? 5 : 10); for (const [z, R] of [[-15.3, .66], [-4.6, .8]]) { g.push().translate(0, 0, z); M.cog(g, R, { tint: PALE, rim: .24, t: .46, n: 1, spokes: 5, lod, bands: false }); g.pop(); } g.pop(); });
}
// the finished blocks travel along a rail under the tie beams towards the storehouse, one every 5 m
function railParts(m, lod) { m.part({ how: 'slide', axis: 'z', c: [0, 0, 0], w: -2.4, a: 5 }, g => { const K = { g, lod, push() { g.push(); return K; }, pop() { g.pop(); return K; }, translate(x, y, z) { g.translate(x, y, z); return K; }, rotateY(a) { g.rotateY(a); return K; } }; for (let i = 0; i < 4; i++) { const z = -i * 5 - 5, x = -6.75, y = 10.3; M.block(K, x, y, z, .92, i * 2 + 1, { yaw: .1 * (i - 1) }); g.set(SURF.IRON, '#fff'); for (const u of [-1, 1]) bar(g, [x + u * .42, y + .9, z], [x, y + 1.35, z], .04, .04, { ends: 0 }); bar(g, [x, y + 1.3, z], [x, y + 1.72, z], .06, .06, { ends: 0 }); if (!lod) for (const v of [-.14, .14]) g.cyl([x - .06, y + 1.80, z + v], [x + .06, y + 1.80, z + v], .1, .1, 8); } }); }
const hammers = k => { k.push().translate(0, 0, -10); M.forge(k); k.pop(); k.push().translate(0, 0, -3); drive(k, 7); for (const z of [-1.0, -13.2]) { k.push().translate(-19.7, 1.6, z); M.furnace(k); k.pop(); } k.pop(); };
// the craft of every bay opposite its wheel: [what stands, what moves]
const CRAFT = [[hammers, hammerParts], [T.smelter, T.smelterParts], [T.press, T.pressParts], [], [T.train, T.trainParts], [hammers, hammerParts]];
// what stands still in a bay: race of the wheel, forge, the rail; z = 0 is the start of the bay
function still(k, i) { const wheel = i % 2 ? -1 : 1, g = k.g; for (const [sd, fn] of [[wheel, () => { if (RIG[i].k) { k.push().translate(0, 0, -10); race(k, RIG[i]); if (RIG[i].scaffold) T.scaffold(k); k.pop(); } else T.crane(k); T.dayWall(k, i); }], [-wheel, () => CRAFT[i][0]?.(k)]]) { k.push(); if (sd > 0) k.scale(-1, 1, 1); fn(); k.pop(); } if (i === 3) T.store(k, 1);
  for (const x of [-6.75, 6.75]) { g.set(SURF.IRON, '#fff'); beamZ(g, x, 12.02, 0, -20, .12, .16, { ends: 0 }); if (!k.lod) for (const z of [-5, -15]) bar(g, [x, 12.1, z], [x, 12.9, z], .3, .1, { ends: 0 }); } }

// flume, trestles and bearings of a water wheel (RIG); middle at z = 0
function race(k, R) {
  const g = k.g, lod = k.lod, x = -12.45, q = R.k, cy = R.y; g.set(SURF.WOOD_BEAM, SMOKE); for (const z0 of R.z) for (const [X, w] of [[x + 1.5 * q, .42], [x - 1.5 * q, .5]]) { for (const s of [-1, 1]) bar(g, [X, -1, z0 + s * 1.9 * q], [X, cy - .2, z0 + s * .3], w * q, w * q, { ends: 0 }); bar(g, [X, cy * .4, z0 - 1.5 * q], [X, cy * .4, z0 + 1.5 * q], .26, .3); g.set(SURF.IRON, '#fff'); g.bevelBox(X - .3 * q, cy - .45 * q, z0 - .6 * q, X + .3 * q, cy + .45 * q, z0 + .6 * q, .05); g.set(SURF.WOOD_BEAM, SMOKE); }
  // the wooden channel that brings the water from the hill, half: half its width
  const [y, z, half] = [10.45, 6.1, .62].map((v, i) => R.flume?.[i] ?? v), dry = !R.falls.length; g.set(SURF.WOOD_CEDAR, '#8d7862'); g.box(-WALL, y, z - half, -11.45, y + .1, z + half); for (const s of [-1, 1]) g.box(-WALL, y, z + s * half - .06, s < 0 || dry ? -11.45 : -13.4, y + .72, z + s * half + .06); g.box(-11.5, y, z - half, -11.38, y + .72, z + half); if (!dry) g.set(SURF.GLASS, '#5d7a70').quad([-WALL, y + .52, z + half - .06], [-11.5, y + .52, z + half - .06], [-11.5, y + .52, z - half + .06], [-WALL, y + .52, z - half + .06]);
  if (!lod) { g.set(SURF.WOOD_BEAM, SMOKE); const h = half + .06, o = half + .16; for (const X of [-19, -16.6, -14.3, -12]) { g.box(X - .09, y - .12, z - o, X + .09, y + .86, z - h); g.box(X - .09, y - .16, z - o, X + .09, y, z + o); g.box(X - .09, y - .12, z + h, X + .09, y + (X > -13.4 ? .05 : .86), z + o); } for (const X of [-16.4, -13.9]) bar(g, [X, 1.6, z - .4], [X, y - .1, z - .1], .26, .26, { ends: 0 }); g.set(SURF.MOSS, '#6f8050', { ao: .8 }); for (let i = 0; i < 5; i++) g.box(-11.7 - i * .5, y - .02, z + half - .02, -11.95 - i * .5, y - .3 - .3 * hash(i, 1, 1), z + half + .04); }
  // steps of planks over which the water jumps down to the canal: [top, z from, z to]
  for (const [t, a, b] of R.steps || []) { g.set(SURF.WOOD_CEDAR, '#8d7862', { rough: -.2 }); g.box(-13.5, t - .16, a, -11.2, t, b); for (const X of [-13.5, -11.28]) g.box(X, t, a, X + .08, t + .34, b); g.set(SURF.WOOD_BEAM, SMOKE); for (const X of [-13.35, -11.35]) for (const Z of [a + .2, b - .25]) bar(g, [X, -1, Z], [X, t - .1, Z], .2, .2, { ends: 0 }); if (!lod) { bar(g, [-13.4, .8, b - .3], [-11.3, t - .5, b - .3], .12, .16); g.set(SURF.MOSS, '#6f8050', { ao: .8 }); for (let i = 0; i < 4; i++) g.box(-13.3 + i * .55, t - .02, b, -13.05 + i * .55, t - .35 - .4 * hash(i, 3, t | 0), b + .05); } }
  // gear train on the quay: the wheel drives an upright shaft
  g.set(SURF.STONE_CUT, '#8f887d').box(-17.2, 1.6, -1.2, -15.6, Math.max(2.1, cy - 1), -.4); g.set(SURF.IRON, '#fff').box(-17.0, Math.max(2.1, cy - 1), -1.0, -16.6, cy - .2, .7);
}
// belts, bearings, tools round a forge; middle at S = s
function drive(k, s) {
  const g = k.g, lod = k.lod; g.set(SURF.LACQUER, '#5b3a22', { rough: .35 }); for (const u of [-1, 1]) { const a = [-10.2 + u * .60, 11.15 + u * .5, -12.3], b = [-19.35 + u * .60, 2.75 + u * .55, -12.3], m = [(a[0] + b[0]) / 2 - (u < 0 ? .1 : .0), (a[1] + b[1]) / 2 - .22, -12.3]; sweep(g, [a, m, b], rect(.36, .035), { alongV: false }); }
  if (lod) return; g.set(SURF.IRON, '#fff'); for (const z of [-2, -12]) { bar(g, [-10.2, 11.3, z], [-10.2, 12.5, z], .1, .16, { ends: 0 }); g.bevelBox(-10.42, 10.95, z - .16, -9.98, 11.38, z + .16, .03); } g.set(SURF.WOOD_BEAM, SMOKE); for (const z of [-2.6, -11.6]) { bar(g, [-19.35, 1.6, z], [-19.35, 2.5, z], .4, .3, { ends: 0 }); g.box(-19.7, 2.4, z - .16, -19, 3.1, z + .16); }
}

// --- clockwork under the roof -----------------------------------------------------------------------------------------------------------------------------
const W = { surf: SURF.WOOD_BEAM, tint: '#a88a69' }, Br = { surf: SURF.BRASS, tint: '#eef0ff', teeth: 'cut', rim: .2 };
// [S, length of the axles, [[x, y, radius, rad/s, look], ...], what else hangs there]. They mesh: speeds go with the inverse radius
const GEARS = [
  [818, 2.6, [[9.0, 13.7, 3.75, .34, { ...W, spokes: 6 }], [3.3, 15.9, 2.3, -.34 * 3.75 / 2.3, { ...Br, spokes: 5 }]]],
  [838, 2.6, [[-8.6, 13.6, 4.1, -.30, { ...W, spokes: 8 }], [-2.2, 15.7, 2.6, .30 * 4.1 / 2.6, { ...Br, spokes: 6 }], [2.0, 15.0, 1.55, -.30 * 4.1 / 1.55, { ...Br, spokes: 4, tint: '#e6e9ff' }]]],
  [866, 2.6, [[4.9, 16.2, 2.5, .5, { ...Br, spokes: 6 }], [.7, 17.2, 1.75, -.5 * 2.5 / 1.75, { ...W, spokes: 4 }], [9.4, 14.4, 2.15, -.5 * 2.5 / 2.15, { ...W, spokes: 6 }]]],
  // the wheel of the difficulty: in its hub the gilded ₿ that stands still
  [886, 3.0, [[0, 16.5, 5.35, -.11, { ...W, tint: '#b08f6b', spokes: 10, t: .6, rim: .13, n: 48, hub: .3 }], [6.95, 14.9, 1.55, .11 * 5.35 / 1.55, { ...Br, spokes: 5 }], [-6.4, 13.6, 1.4, .11 * 5.35 / 1.4, { ...Br, spokes: 4 }]],
    k => { const g = k.g; g.push().translate(0, 16.5, 1.85); g.set(SURF.LACQUER, '#1d1512').push().rotateX(HP); g.lathe([[1.75, -.3], [1.75, .0]], k.lod ? 10 : 28); g.lathe([[1.75, 0], [0, 0]], k.lod ? 10 : 28); g.pop(); g.set(SURF.BRASS, '#fff').push().rotateX(HP); g.lathe([[1.62, .02], [1.78, .06], [1.86, .0], [1.78, -.05]], k.lod ? 10 : 28); g.pop(); M.giltB(g, 2.3, .2, { tint: '#ffd27a', emit: 1.0 }); g.pop(); }]];
function gearFrame(k, len, list, extra) { const g = k.g; for (const [x, y] of list) for (const z of [-len / 2 + .1, len / 2 - .1]) { g.set(SURF.WOOD_BEAM, SMOKE); bar(g, [x, y + .1, z], [x, roofY(x) - .3, z], .34, .30, { ends: 'a' }); g.set(SURF.BRONZE, '#fff').cyl([x, y, z - .2], [x, y, z + .2], .3, .3, k.lod ? 6 : 12); } extra?.(k); }
function gears(ctx) { for (const [S, len, list] of GEARS) mover(ctx, { s0: S - 2, s1: S + 2, name: 'mill-gears', lodDist: 110, build(m, lod) { for (const [x, y, R, w, o] of list) m.part({ how: 'turn', axis: 'z', c: [x, y, -2], w }, g => { g.push().translate(x, y, -2); M.cog(g, R, { ...o, lod }); g.set(SURF.IRON, '#fff').cyl([0, 0, -len / 2], [0, 0, len / 2], .13, .13, lod ? 5 : 10); g.pop(); }); } }); }

// --- things and people ----------------------------------------------------------------------------------------------------------------------------------------
function dress(ctx) {
  const { life } = ctx, LAMP = ink => ({ kind: 'barrel', r: 1.22, em: 9, ink: 'mill-ink-' + ink, inkCol: '#17100c', col: '#ffd9a4', h: 3.0, cord: .5 });
  // the lantern of every bay says what is done there: hammer, water, block, gear, fire. [left, right, height left, height right]
  const NAMES = [['tsuchi', 'mizu', 13.0, 12.3], ['mizu', 'hi', 12.0, 12.9], ['kaif', 'sai', 12.9, 11.9], ['mizu', 'kai', 11.8, 12.9], ['wa', 'mizu', 13.0, 12.2], ['sai', 'tsuchi', 12.2, 12.9], ['kai', 'sai', 13.0, 12.7]];
  // big lanterns, 20 m apart on each side, crosswise; their places are known to indoor_light.js
  for (let s = 800; s < 940; s += 20) piece(ctx, { s0: s, s1: s + 20, name: 'mill-things', seed: s, build(k) { const g = k.g, i = (s - 800) / 20;
    WA.lantern(k, -8.8, NAMES[i][2], -6, { ...LAMP(NAMES[i][0]), seed: i * 20 }); WA.lantern(k, 8.8, NAMES[i][3], -16, { ...LAMP(NAMES[i][1]), seed: i * 23 + 9 });
    { const sd = i % 2 ? 1 : -1, x = sd < 0 ? -13.95 : 12.55; g.set(SURF.BAMBOO, '#a48a5a').cyl([sd * 14.6, 11.72, -4.3], [sd * 12.4, 11.72, -4.3], .05, .05, 6); k.c.set(SURF.SIGN, '#fff', { ao: .95, seed: i * 31 }); WA.hang(k.c, [x, 11.66, -4.3], [x + 1.4, 11.66, -4.3], 5.4, { uv: signUV('mill-nobori-' + ['anzen', 'tsuchi', 'hinoyojin', 'seiton', 'anzen', 'tsuchi', 'hinoyojin'][i]), rows: k.lod ? 1 : 8, cols: k.lod ? 1 : 3, w: .7, belly: .12, out: .05 }); }
    for (const sg of [-1, 1]) for (let q = 0; q < 4; q++) WA.lantern(k, sg * 16.35, 9.6, -2.5 - q * 5, { kind: 'long', r: .22, em: 7, cord: .15, seed: q * 31 + i }); if (k.lod) return;
    // stacks of finished blocks in the gaps between forge and wheel
    for (const sg of [-1, 1]) { const q = hash(i, sg + 2, 7); const craft = i > 0 && i < 5 && sg === (i % 2 ? 1 : -1); if (s < 920 && !craft) { const [nx, nz, ny, z] = [[2, 3, 3, -.6], [1, 5, 2, -.4], [3, 2, 4, -1.4], [2, 2, 5, -16.6], [1, 3, 1, -17.0], [3, 4, 2, -.6]][i]; M.blockStack(k, sg > 0 ? 14.7 : -14.7 - (nx - 1) * .91, z, { nx, nz, ny, s: .86, seed: i * 3 + sg }); if (q > .3) WA.ladder(k, sg * 16.3, 1.6, -18.4, { h: 6.6, lean: .12, w: .5, yaw: -sg * HP }); } }
    if (s >= 900) for (const sg of [-1, 1]) if (s >= 920 || sg < 0 && s === 1) { M.blockStack(k, sg > 0 ? 14.6 : -17.2, -1.5, { nx: 3, nz: 5, ny: 5, s: .95, seed: 5 + sg }); M.blockStack(k, sg > 0 ? 15.2 : -17.0, -8.5, { nx: 2, nz: 6, ny: 4, s: .95, seed: 8 + sg }); }
  }, small(k) { const g = k.g, i = (s - 800) / 20, r = makeRng(s); for (const sg of [-1, 1]) { if (i > 0 && i < 5 && sg === (i % 2 ? 1 : -1)) continue; const at = (x, z) => [sg * x, 1.6, -z]; for (let q = 0; q < 5; q++) { const [x, y, z] = at(r.range(15.2, 19.6), r.range(1, 19)), t = r.int(0, 5); if (t === 0) WA.barrel(k, x, y, z, { r: .32, h: .6 }); else if (t === 1) WA.crate(k, x, y, z, { w: .8, h: .5, yaw: r() * 3 }); else if (t === 2) WA.bucket(k, x, y, z, { r: .24, h: .4, fill: '#ff7a20' }); else if (t === 3) WA.firewood(k, x, y, z, { w: 1.4, h: .8, yaw: HP, seed: i }); else WA.crate(k, x, y, z, { w: .6, h: .7, yaw: r() }); }
      // chain hoist with a block, hanging from the gallery beam
      const hz = -(6.4 + 9 * r()), hy = r.range(3.4, 5.2); WA.chain(g, [sg * 15.9, 12.9, hz], [sg * 15.9, hy + .95, hz], { r: .07, w: .03 }); g.set(SURF.IRON, '#fff').bevelBox(sg * 15.9 - .2, 12.5, hz - .2, sg * 15.9 + .2, 13.1, hz + .2, .04); M.block(k, sg * 15.9, hy, hz, .86, r.int(0, 5), { yaw: r() });
      g.set(SURF.IRON, '#fff'); for (const u of [-1, 1]) for (const v of [-1, 1]) bar(g, [sg * 15.9 + u * .4, hy + .86, hz + v * .4], [sg * 15.9, hy + 1.3, hz], .03, .03, { ends: 0 }); } if (s === 880) WA.uprightBoard(k, 13.3, 7.0, -4.3, .95, 'mill-nando', { h: 4.4 }); for (const [S, x, n, h] of [[820, -14.6, 'mill-banto', 4.6], [860, 14.6, 'mill-machi', 2.1], [880, -14.6, 'mill-yasumazu', 5.0]]) if (s === S) WA.uprightBoard(k, x, 8.4 - h, -4.40, .9, n, { h }); if (i % 3 === 1) WA.uprightBoard(k, -15.2, 8.6, -4.9 + .62, .9, 'mill-zujo'); } });
  if (!life) return; const chunks = ctx.world.chunks.filter(c => c.name === 'mill-things'), r = makeRng(77);
  for (const c of chunks) { const list = []; for (const sg of [-1, 1]) { const f = FORGES.find(q => q[0] === sg && Math.abs(q[1] - c.s0 - 10) < 6); if (f) for (let i = 0; i < 3; i++) list.push([sg * r.range(16.3, 16.9), Y, -(f[1] - c.s0) + (i - 1) * 3.2, sg * -HP + r.range(-.5, .5), { pose: i % 2 ? 'hold' : 'free' }]); for (let i = 0; i < 2; i++) list.push([sg * r.range(16.9, 18.2), 7.2, -r.range(1, 19), sg * HP + r.range(-.6, .6) + (sg > 0 ? 0 : 0), { pose: r() < .5 ? 'fold' : 'free' }]); if (r() < .7 && c.s0 !== 860 && c.s0 !== 820) list.push([sg * r.range(14.2, 15.5), Y, -r.range(1, 5), sg * -HP + r.range(-1, 1)]); }
    if (c.s0 === 860) for (let i = 0; i < 4; i++) list.push([14.35 + i * .32, Y, -3.2 + i * .85, HP * .1 + r.range(-.15, .15), { pose: 'hold' }]); if (c.s0 === 820) for (const z of [-3.6, -16.6]) list.push([15.2, Y, z + .3, -HP, { pose: 'hold' }], [15.1, Y, z - .8, -HP + .3, { pose: 'hold' }]); if (c.s0 === 840) list.push([13.6, 6.32, -3.2, .3, { pose: 'hold' }], [13.4, 3.12, -16.8, PI - .3, { pose: 'stick', options: ['pole'] }], [12.9, 9.32, -3.3, -.4, { pose: 'free' }]); if (c.s0 === 840) list.push([-14.0, Y, -13.4, HP * .8, { pose: 'stick', options: ['pole'] }], [-14.1, Y, -6.2, HP * 1.2, { pose: 'hold' }]);
    life.people(c.object, { list, dress: 'worker', seed: c.s0, wave: .3 }); life.people(c.object, { x0: 17.2, x1: 18.6, y: Y, z0: -19, z1: -1, count: 1, walk: 1, dress: 'worker', seed: c.s0 + 1 }); }
}
