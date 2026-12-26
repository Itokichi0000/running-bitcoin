// ---------------------------------------------------------------------------
// PLAN of the thousand gates (S 680 .. 800): where every gate, clearing, path, brook and hill stands. Pure numbers, no geometry; all torii_*.js files read the same plan.
//
//   680-684   edge of the forest: two tall stone lanterns, the dark wall of trees, the great first gate with the thick rope
//   684-707   FIRST ROW     gates every 2.9 m, fresh paint, sun flecks
//   707-724   CLEARING I    left: a flight of mossy steps climbs into the wood under small gates, a shrine house at its top. Right: lanterns sunk into the moss, a fallen trunk
//   724-752   THE DARK ROW  the oldest gates, faded to grey, under a closed roof of boughs; a small lantern hangs at every post, fireflies
//   752-769   CLEARING II   left: the great cedar with its straw rope. Right: a brook falls over boulders, a small stone bridge
//   769-789   LAST ROW      ropes and paper, the newest gates; the frame for the front of the mill
//   789-800   the wood draws back, the front of the mill hall stands at S 800 (world/mill.js)
//
// d = -1 left, +1 right bank. u = |x| - EDGE = metres behind the edge of the water. S in metres of the ring.
// ---------------------------------------------------------------------------
import { makeRng, lerp, smooth, clamp } from '../util.js';
import { noise2 } from './wa_core.js';

export const S0 = 680, S1 = 800, EDGE = 13.35;
export const ROWS = [ // s0 first gate, n gates, step; age: from .. to (0 new, 1 grey); lamps: a lantern on every post; hum: how much the heights breathe
  { s0: 684.2, n: 9, step: 2.9, age: [.10, .45], lamps: 0 },
  { s0: 724.0, n: 11, step: 2.8, age: [.55, 1.0], lamps: 1 },
  { s0: 769.0, n: 8, step: 2.85, age: [.0, .25], lamps: 0 },
].map(r => ({ ...r, s1: r.s0 + (r.n - 1) * r.step }));

// every big gate: S, y of the lower beam, height of the top beam over it, half width at the water, radius, age, tilt ..
export const GATES = (() => {
  const r = makeRng(681), L = []; let id = 0;
  ROWS.forEach((R, q) => { for (let i = 0; i < R.n; i++, id++) { const t = i / (R.n - 1), great = q === 0 && i === 0, age = clamp(lerp(R.age[0], R.age[1], q === 1 ? Math.sin(t * Math.PI) * .9 + .1 : t) + r.range(-.16, .16), 0, 1), wave = Math.sin(id * .62) * .35;
    L.push({ id, row: q, i, S: R.s0 + i * R.step + (great ? 0 : r.range(-.16, .16)), yb: great ? 13.0 : 11.35 + .35 * (.5 + wave) + r.range(0, .22), gap: great ? 2.9 : 1.75 + r.range(-.2, .3) + (q === 2 ? .25 : 0), X: great ? 12.72 : 12.32 + r.range(-.13, .16), r: great ? .54 : r.range(.30, .375), age: great ? .3 : age,
      roll: r.range(-.011, .011), pitch: r.range(-.013, .013), yaw: r.range(-.012, .012), great, rope: great || (q === 0 && i === 5) || (q === 2 && (i === 1 || i === 4 || i === 7)), plate: great ? 1 : q === 1 && i === 5 ? 2 : 0, lamp: !!R.lamps, ink: [(r.int(0, 99), id * 7 + 13), (r.int(0, 99), id * 7)], beam: r() < .5 ? (r.int(0, 99), id) : -1, wood: age > .9 }); } });
  return L;
})();

// --- the ground ------------------------------------------------------------------------------------------------------------------------------
// path up the left slope (clearing I): from A in the direction D, a landing first, then steps. brook on the right (clearing II)
export const PATH = { u: 1.7, S: 708.6, du: .60, dS: .80, y: 1.25, flat: 2.6, slope: .31, L: 17.5, w: 1.25 };
export const BROOK = { u: 0, S: 757.5, du: .66, dS: .75, w: 1.5, falls: [[.9, -.05, 1.35], [4.6, 1.5, 2.9], [10.5, 3.2, 5.0]] };      // falls: [metres along, y below, y above]
export const GREAT = { d: -1, u: 6.6, S: 763.5, r: 1.75 };                                                                                 // the great cedar
export const STONES = [[1, 1.7, 727.2, 1.9], [-1, 1.7, 731.4, 2.3], [-1, 2.8, 733.0, 1.6], [1, 1.9, 737.6, 2.5], [-1, 1.8, 743.6, 2.1], [1, 1.7, 747.3, 1.8], [1, 2.9, 748.8, 2.3], [-1, 2.0, 776.4, 2.0], [1, 1.9, 780.2, 2.2]];       // upright stones of the dark row: side, u, S, height
export const atStone = (d, u, S) => { for (const q of STONES) if (q[0] === d && u < q[1] + .7 && Math.hypot(q[1] - u, q[2] - S) < 1.75) return true; return false; };
// place along and beside a line that starts at (u, S)
const along = (P, u, S) => { const a = u - P.u, b = S - P.S; return [a * P.du + b * P.dS, a * P.dS - b * P.du]; };
export const pathAt = (u, S) => along(PATH, u, S), brookAt = (u, S) => along(BROOK, u, S);
export const pathY = t => PATH.y + Math.max(0, Math.min(t, PATH.flat + PATH.L) - PATH.flat) * PATH.slope + Math.max(0, t - PATH.flat - PATH.L) * .25;
export const brookY = t => { let y = -.35; for (const [a, , top] of BROOK.falls) y = t > a ? top - .12 : y; return y + Math.max(0, t - 11) * .3; };
export function ground(d, u, S) {
  const n1 = noise2(S * .062 + d * 9, u * .075 + 3, 5) - .5, n2 = noise2(S * .31 + d * 5, u * .33, 7) - .5, n3 = noise2(S * 1.1, u * 1.1 + d * 3, 9) - .5, steep = d > 0 ? .50 : .43;
  const lip = lerp(1.0, 1.7, noise2(S * .21 + d * 31, 2.2, 3)), b = lerp(.45, 1.35, noise2(S * .16 + d * 13, 8.1, 4));                             // the bank: how high and how steep it comes out of the water
  let y = -.75 + (lip + .75) * smooth(-.9, b, u) + steep * Math.max(0, u - b) * (1 - .22 * smooth(12, 34, u)) + n1 * 3.6 * smooth(2, 11, u) + n2 * .75 * smooth(.6, 3, u) + n3 * .22 * smooth(.2, 1.5, u);
  const shore = smooth(-.7, .3, u); y = lerp(lerp(-.8, 1.35 + n3 * .1, shore), y, smooth(681, 693 + .62 * Math.max(0, u - 9), S + u * .12)); y = lerp(lerp(-.8, 1.3 + n2 * .3, shore), y, 1 - smooth(787, 797, S) * smooth(20, 10, u) * .85);         // level with the quays of the festival, low again in front of the mill
  if (d < 0) { const [t, q] = pathAt(u, S); if (t > -2 && t < 26) { const k = smooth(3.4, 1.35, Math.abs(q)) * smooth(-2, .2, t); y = lerp(y, pathY(t) - .10, k); }
    const e = Math.hypot(u - GREAT.u, S - GREAT.S); y = lerp(y, 2.55 + (e < 3 ? .5 * smooth(3, 1, e) : 0) + n2 * .3, smooth(8.5, 3.5, e) * smooth(.4, 2.2, u)); }
  else { const [t, q] = brookAt(u, S), a = Math.abs(q), k = smooth(3.6, 1.1, a) * smooth(24, 15, t); if (k > 0) y = lerp(y, Math.min(y, brookY(t) - .30 * smooth(1.5, .4, a)), k); }
  return y;
}
// nothing big may stand here: on the path, in the brook, round the great tree, in the light of the clearings
export function open(d, u, S, m = 0) {
  if (d < 0) { const [t, q] = pathAt(u, S); if (t > -4 && t < 23 && Math.abs(q) < 2.1 + m) return true; if (S > 706.5 && S < 716 && u < 6.5) return true; if (Math.hypot(u - GREAT.u, S - GREAT.S) < 5.6 + m) return true; if (S > 751.5 && S < 766 && u < 3.6) return true; }
  else { const [t, q] = brookAt(u, S); if (t > -3 && t < 17 && Math.abs(q) < 2.6 + m) return true; if (S > 707.5 && S < 721 && u < 6.8) return true; if (S > 753 && S < 760 && u < 7) return true; }
  if (S > 790 && u < 7) return true; return S < 683.5 && u < 12;
}
// 0 .. 1: how closed the roof of boughs is over the canal
export const roofAt = S => { let k = 0; for (const [a, b, h] of [[687, 706, .8], [724, 754, 1], [771, 787, .62]]) k = Math.max(k, h * smooth(a - 3, a + 3, S) * (1 - smooth(b - 3, b + 3, S))); return k; };
