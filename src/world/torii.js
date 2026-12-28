// ---------------------------------------------------------------------------
// ZONE torii, S 680 .. 800: 千の鳥居, a thousand gates through a dark cedar forest. The most hypnotic 120 metres of the lap.
// Layout and all places: torii_plan.js · gates: torii_gate.js · banks, trunks, green: torii_wood.js · clearings: torii_place.js · mist, beams, fireflies, far wood: torii_air.js · writing: torii_signs.js
//
// Three chunks of 40 m. Each: one merged mesh (near / mid / far by wa.chunk), one of cloth (paper on the ropes), instanced green (crowns and boughs; their shadows are thrown by cheaper cards on layer 1 only).
// While he is in the forest the sun shafts of the pipeline are turned up (look.shaft): real beams from the real shadow map. The value of the light of the day is put back at the edge.
// The sound hears every gate: ctx.mods.audio.gates always holds the row he is in.
// ---------------------------------------------------------------------------
import { chunk } from './wa.js';
import { S0, S1, EDGE, ROWS, GATES, GREAT, ground, roofAt } from './torii_plan.js';
import { gate } from './torii_gate.js';
import { floor, greens, trees } from './torii_wood.js';
import { stairway, lanternGrove, greatCedar, brook, brookFalls, brookWater, threshold, stones, ends } from './torii_place.js';
import { forestAir, depth } from './torii_air.js';
import { makeRng, smooth, mod, lerp } from '../util.js';
import { LOOP } from '../config.js';
import { course } from '../course.js';

export default async function build(ctx) {
  const canal = ctx.canal, STEP = 40, pause = () => new Promise(r => setTimeout(r));
  for (let s0 = S0; s0 < S1; s0 += STEP) {
    const c = chunk(ctx, { s0, s1: s0 + STEP, name: 'torii', seed: s0, lamp: 6, lodDist: 125, tileDist: 40, build(k, L) {      // lamp: by day the lamps of the world burn at .12 (uLamp); in here it is dark enough to see them
      floor(k, s0, L); for (const G of GATES) if (G.S >= s0 && G.S < s0 + L) gate(k, G, s0);
      stones(k, s0); ends(k, s0); if (s0 === 680) { threshold(k, s0); stairway(k, s0); lanternGrove(k, s0); } if (s0 === 760) greatCedar(k, s0); if (s0 === 720) brook(k, s0); } }); await pause();
    const g = greens(ctx, s0, STEP); c.object.add(g.near); c.lod.add(g.far); if (s0 === 720 && canal) { c.object.add(brookWater(ctx, s0)); for (const f of brookFalls(s0)) c.object.add(canal.fall(f)); }
    if (s0 !== 720) for (const o of [c.object, c.lod]) o.add(depth(ctx, S0, S1, s0 === S0, s0)); await pause();
  }
  // water: a little foam round every post, still between them
  if (canal) canal.paint([...GATES.flatMap(G => [-1, 1].map(s => ({ x: s * G.X, S: G.S, r: .7, foam: .30 }))), ...ROWS.flatMap(R => [-1, 0, 1].flatMap(j => [0, 1, 2, 3].map(i => ({ x: j * 8, S: R.s0 + (i + .5) * (R.s1 - R.s0) / 4, r: 7, calm: 1 }))))]);
  // --- air ----------------------------------------------------------------------------------------------------------------------------------------
  const r = makeRng(99), A = []; const mist = (x, y, S, w, h, a) => A.push({ kind: 0, x, y, S, w, h, a });
  for (const d of [-1, 1]) for (let S = 690; S < 792; S += 7) { const u = r.range(7, 11); mist(d * (EDGE + u), ground(d, u, S) + 1.6, S + r.range(-2, 2), r.range(7, 11), r.range(2, 3.4), r.range(.34, .5)); if (r() < .7) mist(d * (EDGE + u + 11), ground(d, u + 11, S) + 3, S, 13, 5, .5); if (r() < .6) mist(d * (EDGE + u + 21), ground(d, u + 21, S) + 6, S, 15, 9, .55); }      // three depths: a thin sheet between the first trunks, a denser one behind them, a tall pale one before the last
  for (let S = 692; S < 790; S += 9) mist(r.range(-9, 9), 1.0, S, r.range(8, 13), r.range(1.3, 2.0), .05 + .05 * roofAt(S));
  // beams: where the roof is open. x, y are the foot, the card runs up along the light
  const beam = (x, S, y, w, a, h = 17) => A.push({ kind: 1, x: x + .374 * h, y: y + .743 * h, S: S + .555 * h, w, h, a });
  for (const [x, S, y, w, a] of [[-17, 711, 1, 3.4, 1.0], [-20, 716, 4, 3.0, .9], [-14.5, 718, .5, 2.2, .8], [-8, 713, -.5, 2.6, .55], [5, 712, -.5, 2.4, .5], [-15.5, 754, 1, 3.0, .9], [-24, 768, 3, 3.2, .9], [-13.5, 766, .5, 2.2, .7], [-7, 759, -.5, 2.4, .5], [3, 763, -.5, 2.8, .45], [-16, 791, 1, 3.4, .7], [-9, 790, -.5, 2.2, .5],
    [15.5, 694, .6, 2.4, .8], [19, 703, 1.5, 3.0, .9], [16, 716, .6, 2.6, .9], [21, 731, 2, 3.2, .8], [16.5, 742, .8, 2.4, .8], [18.5, 757, 1.2, 3.0, .9], [23, 764, 2.4, 3.0, .8], [16, 777, .6, 2.6, .8]]) beam(x, S, y, w, a);
  for (let S = 690; S < 788; S += 6.4) { const k = roofAt(S); beam(r.range(-17, 3), S, -.5, r.range(2.6, 4.2), .46 * k); }      // wide and weak: narrow cards look like strips of tape
  // fireflies: over the water between the posts and in the ferns, most of them in the dark row
  for (let i = 0; i < 150; i++) { const S = r.range(690, 788), k = roofAt(S), d = r.sign(), u = r() < .55 ? -r.range(.6, 5) : r.range(.2, 7); if (r() > .06 + .9 * k) continue; A.push({ kind: 2, x: d * (EDGE + u), y: (u > 0 ? ground(d, u, S) : 0) + r.range(.35, 3.0), S, w: .1, h: .1, a: .5 + .5 * r(), r: r() }); }
  forestAir(ctx, A);
  // --- life ------------------------------------------------------------------------------------------------------------------------------------------
  const L = ctx.life, ch = s => ctx.world.chunks.find(c => c.name === 'torii' && c.s0 === s); if (L) {
    L.people(ch(680).object, { list: [[-(EDGE + 6.2), ground(-1, 6.2, 715) + .12, -(715.2 - 680), -.62, { dress: 'summer', pose: 'free', options: ['umbrella'], body: 0 }]], dress: 'summer', seed: 4 }); L.animals(ch(720).object, { kind: 'egret', list: [[EDGE + .1, .62, -(753.4 - 720), 1.2]], seed: 3 }); L.animals(ch(680).object, { kind: 'crow', list: [[EDGE + 2.1, ground(1, 2.1, 711) + 2.28, -(711 - 680), .6]], seed: 5 }); }
  // --- every frame ----------------------------------------------------------------------------------------------------------------------------------------
  // the eye gets used to the dark: shafts up, a little more exposure, shadows opened (local, toe) and green instead of blue (sR sG sB). base() is what the light of the day wants
  const look = ctx.pipeline.look, D = ctx.daylight, base = k => D.looks[D.name || 'day'][D.keys.indexOf(k)], IN = { shaft: .0022, exposure: 1.20, local: .66, toe: .0014, sR: .97, sG: 1.01, sB: .93 }; let was = 0, row = -1;
  return { trees, GREAT, postUpdate() {
    const F = course.flow(), S = course.s, w = smooth(664, 696, F) * (1 - smooth(782, 800, F)); if (w !== was) { for (const k in IN) look[k] = lerp(base(k), IN[k], w); was = w; }
    const g = ctx.mods.audio?.gates; if (g) { let i = 0; while (i < ROWS.length - 1 && S > ROWS[i].s1 + 3) i++; if (S < ROWS[0].s0 - 60) i = 0; if (i !== row) { row = i; const R = ROWS[i]; g.s0 = R.s0; g.s1 = R.s1 + R.step; g.step = R.step; } }
  } };
}
