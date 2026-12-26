// ---------------------------------------------------------------------------
// "Kusari-bune" (chain of boats) — original score for a clockwork courier. 160 beats a minute, one bar = 1.5 s = 48000 samples, everything sits on D.
// Four keys share the notes D and A (three of them G as well), so parts can hand over to each other at any beat and the coins always fit:
//   YO      D E G A B    spring: light, open                          (sub on G D E C | G D C D)
//   MINYO   D F G A C    matsuri, gorge, neon: strong, folk; storehouse: the same notes frozen         (hook over Bb C Am Dm | Gm C Eb D)
//   MIYAKO  D Eb G A Bb  title, gates, mill: old, dark
//   YONA    D E F A Bb   snow: the wistful one of winter songs         (Dm Bb A Dm)
// Every stem is a seamless loop of 4, 8 or 16 bars. What sounds when, bar by bar (who asks, who answers, breaks, builds), is written in mixer.js; the fills between two sections are played live, stroke by stroke, by audio.js.
// HOOK (16 bars) is the tune that drops when he leaps out of the storehouse; the second half answers it an octave higher in the neon street. The storehouse rings its first two bars at half speed, in ice (kori): he hears the tune before it is played.
// One-shots of the score: iki (a long breath at the gates), kaze (its answer to the music box in the snow), riser and impact (the leap into the gorge).
// ---------------------------------------------------------------------------
import { SR, TAU, hz, Track, shot, svf, wave, sawTable, SINE, rnd, nz, reseed, burst } from './dsp.js';
import { shamisen, koto, shakuhachi, shinobue, sho, odaiko, nagado, shime, ka, mokugyo, hyoshigi, kane, chappa, bell, gear, hammer, boom, crack, tick, kakegoe } from './instruments.js';
export const BPM = 160, BEAT = 60 / BPM, BAR = BEAT * 4, STEP = BEAT / 4;
export const KEY = { yo: [2, 4, 7, 9, 11], minyo: [2, 5, 7, 9, 0], miyako: [2, 3, 7, 9, 10], yona: [2, 4, 5, 9, 10] };
export const ladder = key => { const s = KEY[key].map(n => (n + 10) % 12).sort((a, b) => a - b), o = []; for (const k of [-12, 0]) for (const n of s) o.push(n + k); return [...o, 12]; };       // semitones from the note of the koban (D)
const HANE = .011;      // the festival limps a little: every second sixteenth comes late (chan-chi-ki)
const at = (bar, step) => bar * BAR + step * STEP, { sin, exp, pow, min, max, tanh, floor, PI } = Math, hu = ms => nz() * ms / 1000, ve = (v, k = .1) => v * (1 + nz() * k);       // hu, ve: nobody plays exactly on the grid, no two strokes are equally strong

export const SUB_A = [31, 38, 28, 36, 31, 38, 36, 38], SUB_B = [38, 38, 36, 31], SUB_H = [34, 36, 33, 38, 31, 36, 39, 38];
const CH = [[58, 62, 65, 69, 72], [60, 64, 67, 74], [57, 60, 64, 67, 72], [57, 62, 65, 69, 74], [58, 62, 65, 67, 74], [60, 64, 67, 72, 74], [58, 63, 67, 70, 75], [57, 62, 69, 74]];                      // the eight chords of the hook

// ================================================================ drums =====================================================================
// the run: big drum, one player. Mono, 4 bars. "Don - - (do) - - don - DON - - do - - don -"
const DON = [[[0, 1], [6, .62], [8, .9], [11, .4], [14, .66]], [[0, 1], [3, .42], [6, .7], [8, .92], [14, .55]], [[0, 1], [6, .62], [8, .9], [11, .4], [14, .66]], [[0, 1], [6, .7], [8, .9], [10, .6], [12, .8], [13, .5], [14, .95], [15, .6]]];
function don() { reseed(11); const t = new Track(BAR * 4, false); DON.forEach((b, i) => b.forEach(([s, v]) => t.add(odaiko(s & 8 ? 1 : 0), at(i, s) + hu(2), ve(v, .07), 0, .5, .16))); return t.shelf(700, 6).level(.17).halve(); }
// small high drums at a gallop (don-doko don-doko), rims and a few strokes of a tuned wooden block: goes with everything
function tetsuke() {
  reseed(12); const t = new Track(BAR * 4); const V = [.95, 0, .42, .5, .68, 0, .4, .46, .85, 0, .42, .5, .7, .3, .46, .55];
  for (let b = 0; b < 4; b++) { for (let s = 0; s < 16; s++) { const v = V[s] * (b === 3 && s > 11 ? 1.25 : 1); if (v) t.add(shime((s & 1) + (v < .55 ? 2 : 0)), at(b, s) + hu(3) + (s & 1 ? .004 : 0), ve(v * .8, .14), -.3); if (s % 4 === 2 || (s % 8 === 7 && b & 1)) t.add(ka(s & 1), at(b, s) + hu(4), ve(.34, .2), .42); }
    for (const [s, k, v] of [[[3, 2, .5], [6, 0, .7], [11, 1, .5], [14, 0, .55]], [[3, 1, .5], [6, 0, .7], [10, 2, .6], [12, 2, .4]]][b & 1]) t.add(mokugyo(k), at(b, s) + hu(3), v * .6, .2); }
  return t.shelf(3500, 2).reverb({ mix: .14, decay: .7, damp: 7000, low: 400, size: .6 }).level(.075);
}
// one more player with the smallest drum, who falls in when it gets difficult: a chopping hand that never rests, three against two, with double strokes and a run at the end of every second bar. Mono, 4 bars
function kizami() { reseed(19); const t = new Track(BAR * 4, false), V = [.95, .3, .42, .8, .3, .45, .85, .34, .9, .3, .46, .82, .34, .5, .8, .55]; for (let b = 0; b < 4; b++) { for (let s = 0; s < 16; s++) { const v = V[s]; t.add(shime((s & 1) + (v < .6 ? 2 : 0)), at(b, s) + hu(2.5), ve(v * .8, .12)); if (b & 1 ? s > 11 : s === 5 || s === 13) t.add(shime(2 + (s & 1)), at(b, s + .5) + hu(2), .3 + (b & 1 ? .07 * (s - 11) : 0)); }
    for (const [s, k, v] of b === 3 ? [[4, 3, .5], [7, 3, .6], [10, 3, .7], [12, 3, .7], [13, 3, .75], [14, 3, .85], [15, 3, .9]] : [[4, 3, .5], [7, 3, .6], [12, 3, .5], [15, 3, .7]]) t.add(nagado(k), at(b, s) + hu(3), v * .5); t.add(ka(1), at(b, 4) + hu(3), .3); t.add(ka(0), at(b, 12) + hu(3), .3); } return t.shelf(3000, 2).level(.075); }
// the clockwork inside him: gear teeth in sixteenths, the wooden block as pendulum. Mono, 4 bars
function tokei() { reseed(13); const t = new Track(BAR * 4, false); for (let b = 0; b < 4; b++) for (let s = 0; s < 16; s++) { t.add(gear(s % 3), at(b, s) + hu(1.5), ve([.62, .22, .38, .26][s & 3], .12)); if (s % 4 === 0) t.add(mokugyo([2, 0, 1, 0][(s >> 2) & 3]), at(b, s), s % 8 ? .34 : .5); if (b === 3 && s > 11) t.add(gear(s % 3), at(b, s + .5), .3); } return t.level(.05); }
// summer festival: two big barrel drums, hand gong "chan-chiki", rims, a roll into the next round, men calling far behind. 4 bars
function hayashi() {
  reseed(14); const t = new Track(BAR * 4), far = new Track(BAR * 4);
  for (let b = 0; b < 4; b++) {
    for (let s = 0; s < 16; s++) { const g = s % 4; if (g === 0) t.add(kane(1, s >> 2 & 1), at(b, s) + hu(3), s % 8 ? .36 : .5, .5, s % 8 ? .12 : .26, .05); else if (g > 1) t.add(kane(0, g & 1), at(b, s) + hu(3) + (g & 1) * HANE, ve(g === 2 ? .34 : .42), .5); }
    const D = [[[0, 0, 1], [2, 0, .5], [3, 0, .6], [4, 1, .8], [8, 0, .95], [10, 1, .5], [11, 1, .6], [12, 0, .8], [14, 2, .6]], [[0, 0, 1], [4, 1, .7], [6, 0, .6], [7, 0, .6], [8, 2, .8], [10, 2, .55], [12, 1, .9]], [[0, 0, 1], [2, 0, .5], [3, 0, .6], [4, 1, .8], [8, 0, .95], [11, 1, .6], [12, 2, .8], [14, 3, .7], [15, 3, .5]], [[0, 0, 1], [3, 1, .7], [6, 2, .8], [8, 0, .5], [9, 0, .5], [10, 1, .6], [11, 1, .6], [12, 2, .8], [13, 2, .7], [14, 3, .9], [15, 3, .8]]][b];
    for (const [s, k, v] of D) { t.add(nagado(k), at(b, s) + hu(5) + (s & 1) * HANE, ve(v * .72), k & 1 ? .3 : -.35, 0, 0, .0004); t.add(nagado(k), at(b, s) + .008 + hu(6), v * .3, k & 1 ? -.6 : .65); }
  }
  for (const [b, s, w, v] of [[1, 12, 'sore', .8], [3, 4, 'yoi', .75], [3, 12, 'ha', .9]]) far.add(kakegoe(w), at(b, s) - .02, v, .1);
  far.reverb({ mix: .7, decay: 1.1, damp: 3200, low: 300, pre: .03 }).filter('lp', 3800); t.reverb({ mix: .16, decay: .9, damp: 6000, low: 300 }); return t.mix(far, VOICES).level(.12);
}
const VOICES = .34;         // 0 = nobody calls
// the whole ensemble for the gorge: two big drums, barrel drums running across the stage, hand cymbals. 4 bars
function kumi() {
  reseed(15); const t = new Track(BAR * 4), top = new Track(BAR * 4);
  for (let b = 0; b < 4; b++) {
    for (const [s, v] of [[0, 1], [8, .95], ...(b === 1 ? [[14, .7]] : b === 3 ? [[12, .7], [14, .8]] : [])]) { t.add(odaiko(0), at(b, s) + hu(3), v, -.25, .8, .2); t.add(odaiko(1), at(b, s) + .006 + hu(4), v * .8, .35, .8, .2); }
    const R = [[3, 0], [6, 1], [7, 1], [11, 2], [14, 1], [15, 0]], Q = [[2, 3], [3, 3], [5, 2], [6, 2], [10, 1], [11, 1], [13, 0], [14, 0], [15, 0]]; (b === 3 ? Q : R).forEach(([s, k], j) => t.add(nagado(k), at(b, s) + hu(4), ve(.5) + .12 * (s % 2) + (b === 3 ? j * .035 : 0), [-.7, -.2, .25, .7][k]));
    for (let s = 0; s < 16; s += 2) { const o = s === 0 && !(b & 1) || s === 8; top.add(chappa(o ? 1 : 0, s >> 1 & 1), at(b, s) + hu(4), o ? .5 : s % 4 === 2 ? .4 : .24, .25, o ? .5 : 0, .1); } top.add(ka(1), at(b, 4), .5, -.5); top.add(ka(0), at(b, 12), .5, -.5); if (b & 1) top.add(ka(0), at(b, 7), .35, -.5);
    top.add(shime(0), at(b, 8), .6, -.15); top.add(shime(1), at(b, 8) + .011, .5, .2);
  }
  top.shelf(4000, 4); return t.mix(top, 1.35).reverb({ mix: .2, decay: 1.2, damp: 5200, low: 220 }).level(.13);
}
// electronic kit of the last street, 4 bars
function denko() {
  reseed(16); const t = new Track(BAR * 4); for (let b = 0; b < 4; b++) { for (const [s, v] of b & 1 ? [[0, 1], [7, .6], [10, .92]] : [[0, 1], [10, .95]]) t.add(boom(), at(b, s), v); for (const s of [4, 12]) t.add(crack(), at(b, s), 1, .05); if (b === 3) for (const [s, v] of [[13, .3], [14, .42], [15, .55]]) t.add(crack(), at(b, s), v, .1, .07, .02);
    for (let s = 0; s < 16; s++) t.add(tick(s % 8 === 6 ? 1 : 0, s & 1), at(b, s), [.34, .16, .3, .2][s & 3], s & 1 ? .4 : -.3); } return t.reverb({ mix: .07, decay: .5, damp: 7000, low: 500, size: .6 }).level(.16);
}
// the great mill: hammers fall in time, wooden teeth, a ratchet, the wheels lift water every half bar, all of it over the hum of the shafts. 4 bars
function suisha() {
  reseed(17); const t = new Track(BAR * 4); for (let b = 0; b < 4; b++) { for (const [s, v, p] of [[0, 1, -.3], [8, .9, .3], [6, .4, .5], [14, .45, -.5]]) t.add(hammer(p > 0 ? 1 : 0), at(b, s) + hu(3), v, p); for (const [s, v, p] of [[4, .55, .6], [5, .35, .6], [12, .55, -.6], [13, .35, -.6]]) t.add(mokugyo(s < 8 ? 2 : 1), at(b, s) + hu(3), v, p);
    for (let s = 0; s < 32; s++) t.add(gear(s % 3), at(b, s / 2) + hu(1.5), (s % 8 === 0 ? .7 : s % 2 ? .2 : .36), sin(s * .8) * .8); if (b & 1) for (let k = 0; k < 7; k++) t.add(ka(k & 1), at(b, 9 + k * .5), .12 + k * .04, .7 - k * .1);
    for (const h of [0, 1]) t.add(burst(.7, 'bp', T => 500 + 1500 * sin(PI * T / .7), .7, T => sin(PI * min(1, T / .7)) ** 2), at(b, h * 8 + 2), .22, h ? .7 : -.7); }
  const hum = wave([1, .5, .7, .3, .24, .3, .1, .14, .06]); for (const [m, g, p] of [[26, .2, 0], [38, .13, -.5], [45, .07, .5]]) t.osc(0, BAR * 4 + .5, hz(m), hum, g, p, T => min(1, T * 2, (BAR * 4 + .5 - T) * 2) * (.75 + .25 * sin(TAU * T / BAR * 2)));
  return t.reverb({ mix: .34, decay: 2.2, damp: 3600, low: 160, pre: .02 }).level(.12);
}
// snow: one big drum, muffled, and the string of a bass under it. Mono, 4 bars
function yuki() { reseed(18); const t = new Track(BAR * 4, false); for (let b = 0; b < 4; b++) { t.add(odaiko(0), at(b, 0), 1, 0, .9, .3); t.add(odaiko(1), at(b, 3), .45, 0, .6, .2); if (b & 1) t.add(odaiko(1), at(b, 11), .35, 0, .6, .2); } t.filter('lp', 1100, .6); [38, 34, 33, 38].forEach((m, b) => t.osc(at(b, 0), BAR, hz(m), SINE, .22, 0, T => min(1, T * 30) * exp(-T * 1.1) * min(1, (BAR - T) * 20))); return t.level(.16).halve(); }

// ================================================================= bass =====================================================================
// sine with a little grit so that small loudspeakers have something to hold on to. Notes [step, length, octave up, strength]
const ROUND = wave([1, .22, .16, .07, .05, .03]);
function sub(roots, pat, seed) { reseed(seed); const t = new Track(BAR * roots.length, false); roots.forEach((r, b) => { const nx = roots[(b + 1) % roots.length]; for (const [s, l, o, v] of pat[b % pat.length]) { const m = o === 9 ? nx + (nx > r ? -2 : 2) : r + o * 12 + (r < 30 ? 0 : 0), d = l * STEP; t.osc(at(b, s), d + .03, hz(m), ROUND, v, 0, T => min(1, T * 160) * (.78 + .22 * exp(-T * 9)) * (T < d ? 1 : max(0, 1 - (T - d) / .03))); } }); return t.drive(1.5).filter('lp', 900, .6).level(.2).halve(); }
const run = [[0, 5, 0, 1], [6, 1.7, 0, .8], [8, 2.6, 0, .95], [11, 1.6, 1, .6], [14, 1.8, 0, .8]], run2 = [[0, 2.7, 0, 1], [3, 1.6, 1, .6], [6, 1.7, 0, .85], [8, 5, 0, .95], [14, 1.8, 1, .55]];
const subA = () => sub(SUB_A, [run, run2], 21), subB = () => sub(SUB_B, [[[0, 1.7, 0, 1], [2, .8, 0, .6], [3, .8, 0, .7], [4, 1.8, 0, .9], [8, 1.7, 0, 1], [10, .8, 0, .6], [11, .8, 0, .7], [12, 1.8, 1, .7]]], 22);
const subH = () => sub(SUB_H, [[[0, 7, 0, 1], [8, 3.6, 0, .95], [12, 1.7, 1, .6], [14, 1.7, 0, .85]], [[0, 5.5, 0, 1], [6, 1.7, 1, .6], [8, 3.6, 0, .95], [12, 1.7, 0, .8], [14, 1.8, 1, .6]]], 23);

// ================================================================= koto =====================================================================
// spring: a tune of the morning, broken chords of the left hand, ripples up and down the thirteen strings. 8 bars, YO. [bar, step, midi, strength, bend]
const HARU = [[0, 0, 74, 1], [0, 3, 76, .8], [0, 6, 79, 1, 'half'], [0, 10, 76, .7], [0, 12, 74, .85], [0, 14, 71, .7], [1, 0, 69, .95], [1, 3, 71, .75], [1, 6, 74, 1, 'yuri'], [1, 12, 69, .7], [1, 14, 71, .75], [2, 0, 67, .9], [2, 3, 69, .7], [2, 6, 71, .85], [2, 8, 74, .9], [2, 10, 76, .8], [2, 12, 79, .95], [3, 0, 76, 1, 'yuri'],
  [4, 0, 74, 1], [4, 3, 76, .8], [4, 6, 79, 1], [4, 10, 81, .8], [4, 12, 83, 1, 'yuri'], [5, 0, 81, .95], [5, 3, 79, .75], [5, 6, 76, .95, 'push'], [5, 12, 74, .75], [5, 14, 76, .7], [6, 0, 79, .95], [6, 3, 76, .75], [6, 6, 74, .9], [6, 8, 71, .7], [6, 10, 74, .8], [6, 12, 76, .85], [7, 0, 74, 1, 'yuri']];
const YO = [50, 52, 55, 57, 59, 62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86], LEFT = [[43, 55, 59, 62], [50, 57, 62, 66], [52, 59, 64, 67], [48, 55, 60, 64], [43, 55, 59, 62], [50, 57, 62, 69], [48, 55, 60, 67], [50, 57, 62, 64]];
function haru() {
  reseed(31); const t = new Track(BAR * 8); for (const [b, s, m, v, w] of HARU) { t.add(koto(m, w || 0, s & 1), at(b, s) + hu(4), v * .8, .12); if (v > .95) t.add(koto(m - 12), at(b, s) + .012, v * .42, -.1); }
  LEFT.forEach((c, b) => { [[0, 0, .7], [2, 1, .4], [4, 2, .45], [6, 3, .4], [8, 1, .5], [10, 2, .38], [12, 3, .45], [14, 2, .34]].forEach(([s, k, v]) => t.add(koto(c[k] === 66 ? 67 : c[k], 0, 1), at(b, s) + hu(5), v * .72, -.45 + k * .12, .9, .2)); });
  for (let k = 0; k < 11; k++) t.add(koto(YO[15 - k]), at(3, 8) + k * .042 + k * k * .0016, .5 - .012 * k, .5 - k * .08); for (let k = 0; k < 13; k++) t.add(koto(YO[3 + k] ?? 86), at(7, 9.5) + k * .046, .26 + .028 * k, -.5 + k * .08);
  return t.shelf(3200, 4).reverb({ mix: .2, decay: 1.6, damp: 6000, low: 260 }).level(.085);
}
// gorge and neon: the chords as running sixteenths, always one hand higher at the end of the bar. 8 bars, over CH
function nagare() { reseed(32); const t = new Track(BAR * 8); CH.forEach((c, b) => { const n = [...c, ...c.map(m => m + 12)].filter(m => m < 87), P = [0, 2, 1, 3, 2, 4, 3, 5, 4, 3, 5, 4, 6, 5, 7, 6]; for (let s = 0; s < 16; s++) t.add(koto(n[P[s] % n.length], 0, s >> 1 & 1), at(b, s) + hu(3), [.62, .3, .46, .36][s & 3], s & 1 ? .45 : -.45, .6, .12); }); return t.filter('hp', 180).shelf(3200, 4).delay(STEP * 3, .3, .2, 4200).reverb({ mix: .16, decay: 1.4, damp: 6500, low: 400 }).level(.06); }
// stillness: single strings and the time between them. 8 bars, MIYAKO
const SABI = [[0, 0, 62, .9], [0, 4, 69, .75], [0, 8, 70, .9, 'half'], [0, 14, 69, .55], [1, 4, 67, .7], [1, 8, 63, .8], [1, 12, 62, .8, 'yuri'], [2, 4, 57, .6], [2, 6, 62, .6], [2, 8, 67, .7], [2, 12, 69, .9, 'yuri'], [3, 8, 74, .85, 'yuri'], [4, 0, 75, .8, 'pull'], [4, 6, 74, .6], [4, 8, 70, .75], [4, 14, 69, .6], [5, 0, 67, .8], [5, 6, 70, .7], [5, 8, 69, .85, 'yuri'], [6, 4, 63, .8], [6, 8, 62, .75], [6, 14, 57, .5], [7, 0, 62, .8, 'yuri'], [7, 1, 50, .7]];
function sabi() { reseed(33); const t = new Track(BAR * 8); for (const [b, s, m, v, w] of SABI) { t.add(koto(m, w || 0), at(b, s) + hu(9), v, (m - 66) / 24); } [74, 70, 69, 67, 63].forEach((m, k) => t.add(koto(m), at(3, 11) + k * .07, .34, .3 - k * .1)); return t.delay(STEP * 6, .3, .16, 2600).reverb({ mix: .42, decay: 3.2, damp: 4200, low: 200, pre: .03 }).level(.07); }

// =============================================================== shamisen ====================================================================
// each bar 16 places: note, or note + 's' upstroke, 'h' left hand, 'g' slide from below; '.' rest, '_' the thick open string
const RIFF_A = [['55', '.', '67s', '67', '.', '.', '69', '.', '55', '.', '67s', '71', '.', '.', '69', '67h'], ['50', '.', '69s', '69', '.', '.', '71', '.', '50', '.', '69s', '67', '.', '64s', '62', '.'], ['52', '.', '64s', '64', '.', '.', '67', '.', '52', '.', '71', '69h', '.', '.', '67', '.'], ['55', '.', '64s', '67', '.', '.', '64', '.', '55', '.', '67', '69s', '71', '.', '69', '71s'],
  ['55', '.', '67s', '67', '.', '.', '74g', '.', '55', '.', '71s', '71', '.', '.', '69', '67h'], ['50', '.', '69s', '69', '.', '.', '71', '.', '50', '.', '74g', '71h', '.', '69s', '67', '.'], ['55', '.', '67s', '67', '.', '.', '64', '.', '55', '.', '64', '67s', '69', '.', '71', '.'], ['50', '.', '62s', '69', '.', '62s', '69', '.', '50', '62', '62s', '62', '64s', '67', '69s', '71']];
const RIFF_B = [['74', '74s', '72h', '69', '72', '69s', '67h', '65', '67', '67s', '69', '72s', '69', '62s', '_', '62s'], ['74', '74s', '77g', '74s', '72', '74s', '72h', '69', '67', '69s', '67h', '65', '62', '_', '62s', '_'], ['69', '69s', '72g', '69s', '67', '69s', '67h', '65', '67', '65s', '62h', '60', '62', '65s', '67', '69s'], ['72', '69s', '67h', '69', '67', '65s', '62h', '65', '62', '62s', '_', '62s', '62', '.', '_', '.']];
function strings(t, bars, k = 1, late = 0) { bars.forEach((bar, b) => bar.forEach((c, s) => { if (c === '.') return; const m = c === '_' ? 50 : parseInt(c), how = /[shg]$/.exec(c)?.[0] || 'u', v = (how === 'u' || how === 'g' ? (s % 4 ? .66 : .95) : how === 's' ? .5 : .52) * k; let n = 1; while (n < 5 && bar[s + n] === '.') n++; t.add(shamisen(m, how, b & 1), at(b, s) + hu(3.5) + (s & 1) * late, ve(v, .08), .28, n * STEP * 1.05, .02); })); return t; }
const shaA = () => { reseed(41); return strings(new Track(BAR * 8), RIFF_A).filter('hp', 150).shelf(3500, 3).reverb({ mix: .1, decay: .8, damp: 6000, low: 300, size: .7 }).mono().level(.075); };
const shaB = () => { reseed(42); return strings(new Track(BAR * 4), RIFF_B, 1, HANE).filter('hp', 150).shelf(3500, 3).reverb({ mix: .12, decay: .9, damp: 6000, low: 300, size: .7 }).mono().level(.085); };
// the mill: a riff on the thick string that pushes against the hammers, D Eb G A, and the men at the wheel who answer every second bar. 4 bars, MIYAKO
const RIFF_U = [['50', '.', '50s', '50', '51', '.', '50', '.', '55', '.', '.', '57', '.', '55h', '51', '.'], ['50', '.', '50s', '50', '51', '.', '50', '.', '57', '.', '58g', '57h', '55', '.', '51', '.'], ['50', '.', '50s', '50', '51', '.', '50', '.', '55', '.', '.', '57', '.', '58', '57h', '55'], ['62', '.', '58s', '57h', '55', '.', '57s', '55h', '51', '.', '50s', '50', '.', '.', '_', '.']];
function usu() { reseed(44); const t = strings(new Track(BAR * 4), RIFF_U), far = new Track(BAR * 4, false); for (const [b, s, w] of [[1, 12, 'yoi'], [3, 12, 'sore']]) far.add(kakegoe(w), at(b, s) - .02, .8); far.reverb({ mix: .8, decay: 1.6, damp: 2800, low: 250, pre: .03 }).filter('lp', 3200); return t.filter('hp', 110).shelf(3500, 2).mono().mix(far, .3).reverb({ mix: .22, decay: 1.5, damp: 4500, low: 250 }).level(.085); }

// what drives him on when it gets difficult: the thick open string and its fifth, nothing but D and A, so it goes under every key. Mono, 4 bars
const RIFF_S = [['50', '.', '50s', '50', '.', '50s', '57', '.', '50', '.', '50s', '57', '.', '57s', '50', '50s'], ['50', '.', '50s', '50', '.', '50s', '57', '.', '62', '.', '57s', '57', '50s', '.', '57', '50s'], ['50', '.', '50s', '50', '.', '50s', '57', '.', '50', '.', '50s', '57', '.', '57s', '50', '50s'], ['50', '50s', '57', '50s', '50', '50s', '57', '50s', '62', '57s', '50', '50s', '62', '62s', '57', '57s']];
const semari = () => { reseed(45); return strings(new Track(BAR * 4), RIFF_S).filter('hp', 130).shelf(3500, 2).reverb({ mix: .1, decay: .8, damp: 5000, low: 300, size: .7 }).mono().level(.08); };

// the tune: [bar, step, length in steps, midi]
export const HOOK = [[0, 0, 3, 74], [0, 3, 3, 77], [0, 6, 6, 81], [0, 12, 4, 79], [1, 0, 6, 79], [1, 6, 2, 77], [1, 8, 4, 74], [1, 12, 4, 72], [2, 0, 3, 72], [2, 3, 3, 74], [2, 6, 6, 69], [2, 12, 4, 72], [3, 0, 12, 74], [3, 12, 2, 69], [3, 14, 2, 72],
  [4, 0, 3, 74], [4, 3, 3, 77], [4, 6, 6, 79], [4, 12, 4, 81], [5, 0, 6, 84], [5, 6, 2, 81], [5, 8, 4, 79], [5, 12, 4, 81], [6, 0, 4, 79], [6, 4, 4, 77], [6, 8, 4, 75], [6, 12, 4, 70], [7, 0, 10, 74], [7, 10, 2, 81], [7, 12, 2, 84], [7, 14, 2, 86],
  [8, 0, 3, 86], [8, 3, 3, 89], [8, 6, 6, 86], [8, 12, 4, 84], [9, 0, 6, 84], [9, 6, 2, 81], [9, 8, 4, 79], [9, 12, 4, 81], [10, 0, 3, 84], [10, 3, 3, 81], [10, 6, 6, 79], [10, 12, 4, 81], [11, 0, 3, 77], [11, 3, 3, 79], [11, 6, 10, 81],
  [12, 0, 3, 82], [12, 3, 3, 81], [12, 6, 6, 79], [12, 12, 4, 74], [13, 0, 3, 79], [13, 3, 3, 81], [13, 6, 6, 84], [13, 12, 4, 86], [14, 0, 6, 87], [14, 6, 2, 86], [14, 8, 4, 82], [14, 12, 4, 79], [15, 0, 14, 81]];
// the thick-necked shamisen of the north carries the tune an octave lower and fills every sixteenth: the tone again on the upstroke, the open string between
function shaH() {
  reseed(43); const t = new Track(BAR * 16); for (const [b, s, l, m0] of HOOK) { const m = m0 - 12, R = SUB_H[b & 7], low = R + (R < 34 ? 24 : 12) + (R === 34 || R === 36 ? 0 : 0); for (let k = 0; k < l; k++) { const S = s + k, a = at(b, S) + hu(3), up = l < 6 ? 1 : .72 + .5 * k / l;      /* a long tone is struck again and again, softly first */ if (k === 0) { t.add(shamisen(m, l >= 6 ? 'g' : 'u', b & 1), a, S % 4 ? .85 : 1, .3, STEP * 1.9, .03); if (S % 8 === 0) t.add(shamisen(max(50, low), 'u', 1), a - .006, .5, .3, .3, .04); } else if (k & 1) t.add(shamisen(m, 's', S & 2 ? 1 : 0), a, .42 * up, .3, STEP * 1.1, .02); else t.add(shamisen(k % 4 ? m : [62, 57][b & 1], k % 4 ? 'u' : 'h', 1), a, (k % 4 ? .52 : .4) * up, .3, STEP * 1.1, .02); } }
  return t.filter('hp', 150).shelf(3500, 3).reverb({ mix: .12, decay: 1, damp: 6000, low: 300, size: .8 }).mono().level(.085);
}

// ================================================================ flutes =====================================================================
// the hook: shakuhachi with all its air, a koto an octave above it that marks every attack
function fueH() {
  reseed(51); const t = new Track(BAR * 16); let last = 0; for (const [b, s, l, m] of HOOK) { const d = l * STEP * .96, near = last && Math.abs(last - m) < 4, big = l >= 6; t.add(shakuhachi(m, d, { from: near && l < 4 ? last : 0, scoop: near ? .25 : big ? 1.1 : .6, grace: big && !near ? 3 : 0, vib: big ? .42 : .18, wait: big ? .2 : .1, hard: big ? .9 : .45, breath: .42, sigh: l > 8 ? 1.2 : 0, rel: l < 4 ? .035 : .08 }), at(b, s) - .012, 1, -.14); t.add(koto(m, big ? 'yuri' : 0, s & 1), at(b, s), .30, .35, d + .3, .15); last = m; }
  return t.filter('hp', 260).delay(STEP * 6, .28, .15, 2600).reverb({ mix: .24, decay: 1.9, damp: 5000, low: 350, pre: .02 }).mono().level(.1);
}
// spring, other mornings: a bamboo flute sings over the same chords in long breaths where the koto hops. 8 bars, YO
const HANA = [[0, 0, 6, 83], [0, 6, 2, 81], [0, 8, 6, 79], [0, 14, 2, 81], [1, 0, 4, 81], [1, 4, 4, 79], [1, 8, 7, 74], [2, 0, 6, 76], [2, 6, 2, 79], [2, 8, 4, 83], [2, 12, 4, 81], [3, 0, 11, 79], [3, 12, 2, 76], [3, 14, 2, 79],
  [4, 0, 6, 83], [4, 6, 2, 86], [4, 8, 6, 88], [4, 14, 2, 86], [5, 0, 6, 86], [5, 6, 2, 83], [5, 8, 7, 81], [6, 0, 3, 79], [6, 3, 3, 81], [6, 6, 6, 83], [6, 12, 4, 81], [7, 0, 3, 79], [7, 3, 11, 81]];
function hana() {
  reseed(55); const t = new Track(BAR * 8); let last = 0; for (const [b, s, l, m] of HANA) { const near = last && Math.abs(last - m) < 4, big = l >= 6; t.add(shakuhachi(m, l * STEP * (big ? .93 : .98), { from: near && l < 4 ? last : 0, scoop: big ? .9 : .3, grace: big && !near ? 2 : 0, vib: big ? .4 : .12, wait: .22, hard: big ? .55 : .25, breath: .4, sigh: l > 9 ? 1 : 0, rel: big ? .09 : .04 }), at(b, s) + hu(6), l > 3 ? 1 : .86, 0); last = m; }
  return t.filter('hp', 300).delay(STEP * 6, .25, .14, 2600).reverb({ mix: .28, decay: 1.9, damp: 5000, low: 350, pre: .02 }).mono().level(.09);
}
// festival flute, 8 bars, MINYO. The left hand hits the holes instead of the tongue: short upper notes inside repeated tones
const MATSURI = [[0, 0, 2, 81], [0, 2, 2, 84], [0, 4, 4, 86], [0, 8, 2, 86], [0, 10, 2, 84], [0, 12, 4, 81], [1, 0, 2, 79], [1, 2, 2, 81], [1, 4, 2, 84], [1, 6, 2, 81], [1, 8, 2, 79], [1, 10, 2, 77], [1, 12, 3, 74], [2, 0, 2, 77], [2, 2, 2, 79], [2, 4, 4, 81], [2, 8, 2, 84], [2, 10, 2, 81], [2, 12, 2, 79], [2, 14, 2, 77], [3, 0, 6, 79], [3, 6, 2, 81], [3, 8, 7, 79],
  [4, 0, 4, 86], [4, 4, 2, 89], [4, 6, 2, 86], [4, 8, 2, 84], [4, 10, 2, 86], [4, 12, 4, 81], [5, 0, 2, 84], [5, 2, 2, 86], [5, 4, 2, 84], [5, 6, 2, 81], [5, 8, 2, 79], [5, 10, 2, 81], [5, 12, 3, 84], [6, 0, 2, 81], [6, 2, 2, 79], [6, 4, 2, 77], [6, 6, 2, 79], [6, 8, 2, 81], [6, 10, 2, 84], [6, 12, 2, 81], [6, 14, 2, 79], [7, 0, 2, 77], [7, 2, 2, 79], [7, 4, 9, 74]];
function fueM() {
  reseed(52); const t = new Track(BAR * 8); let last = 0; for (const [b, s, l, m] of MATSURI) { const d = l * STEP * .97, again = m === last; for (const [dt, det, pan, g] of [[0, 0, -.3, 1], [.011, .07, .5, .5]]) t.add(shinobue(m + det, d, { grace: again || (l > 3 && s % 8 === 4) ? 3 : 0, from: !again && last ? last : 0, scoop: again ? 0 : .3, vib: l > 3 ? .16 : .04 }), at(b, s) + dt + hu(3), g, pan); if (l >= 4) t.add(shinobue(m, .05, { grace: 0, scoop: -2.5, vib: 0 }), at(b, s + 2), .5, -.3); last = m; }
  return t.filter('hp', 400).delay(STEP * 3, .22, .1, 4200).reverb({ mix: .18, decay: 1.1, damp: 6200, low: 500 }).mono().level(.075);
}
// the gates: one long breath over the big drum that audio.js strikes with it. One-shot of 5.4 s, MIYAKO
const breath = (seed, line, mix) => { reseed(seed); const t = shot(line.reduce((a, q) => a + q[1], .9), false); let x = .04; for (const [m, d, o] of line) { t.add(shakuhachi(m, d, { breath: .72, ...o }), x, .5); x += d; } return t.reverb({ mix, decay: 2.8, damp: 4000, low: 160, pre: .035 }).fade(.001, .8).norm(.8); };
const iki = () => breath(53, [[69, 1.55, { hard: 1.9, scoop: 2.4, vib: .55, wait: .35 }], [70, .34, { from: 69, hard: .1, scoop: .1 }], [69, .26, { from: 70, hard: .1, scoop: .1 }], [67, .42, { hard: .5, grace: 2, vib: .2 }], [63, .36, { from: 67, hard: .2 }], [62, 1.7, { from: 63, hard: .3, vib: .6, wait: .3, rate: 4.4, sigh: 1.6, rel: .16 }]], .46);
// the wind over the walls answers the music box: A . Bb A F . E D, three bars, YONA
const kaze = () => breath(54, [[81, 1.12, { hard: .8, scoop: 1.6, vib: .42, wait: .3 }], [82, .19, { from: 81, hard: .1, scoop: .1 }], [81, .37, { from: 82, hard: .1, scoop: .1 }], [77, .75, { hard: .4, grace: 2, vib: .3, wait: .2 }], [76, .37, { from: 77, hard: .15 }], [74, 1.5, { from: 76, hard: .2, vib: .5, wait: .3, rate: 4.5, sigh: 1.4, rel: .15 }]], .5);

// ============================================================ held sounds and bells ============================================================
// mouth organ: a cluster that breathes in and out every two bars. Only D, G and A, therefore good for every key. 8 bars
function shoA() { reseed(61); const t = new Track(BAR * 8); [[69, 74, 81, 86], [69, 74, 79, 81], [67, 74, 79, 86], [69, 74, 81, 86]].forEach((c, k) => c.forEach((m, j) => { for (const s of [-1, 1]) t.osc(k * 2 * BAR - .25 + j * .06, BAR * 2 + .7, hz(m) * (1 + s * .0011), sho, .1, s * (.25 + j * .18), T => { const D = BAR * 2 + .7; return min(1, T / .7, (D - T) / .8) * (.55 + .45 * sin(PI * T / D) ** 2); }); })); return t.filter('lp', 5200, .6).reverb({ mix: .4, decay: 2.8, damp: 5200, low: 300, pre: .02 }).level(.07).halve(); }
// warm wide chords under the hook. 8 bars
function kasumi() { reseed(62); const t = new Track(BAR * 8); CH.forEach((c, b) => [c[0] - 12, ...c].forEach((m, j) => { const tb = sawTable(hz(m), 1500 + (b & 1) * 250, 1.2); for (const s of [-1, 0, 1]) t.osc(b * BAR - .02, BAR + .16, hz(m) * (1 + s * .0046), tb, .1, s * .85, T => min(1, T / .05, (BAR + .16 - T) / .15), T => 1 + .0016 * sin(TAU * 4.7 * T + j + s)); })); return t.filter('hp', 130).chorus(.0024, .5, .5).reverb({ mix: .22, decay: 1.8, damp: 5200, low: 300 }).level(.1).halve(); }
// cold storage: the first two bars of the hook at half speed on glass, sparks of ice between them, a very high reed cluster, a slow heartbeat. 4 bars, MINYO
function kori() {
  reseed(63); const t = new Track(BAR * 4), G = [[1, 1, 2.6], [2.32, .34, 4], [4.25, .2, 6.5], [6.63, .1, 10]], pling = (s, m, v, p) => t.modal(at(0, s) + hu(6), G.map(([r, a, d]) => [hz(m) * r, a, d]), v * .3, p);
  for (const [s, m, v] of [[0, 86, .9], [6, 89, .75], [12, 93, 1], [24, 91, .8], [32, 91, .85], [44, 89, .65], [48, 86, .85], [56, 84, .7]]) { pling(s, m, v, -.15); pling(s + 3, m, v * .22, .7); pling(s + 6, m, v * .1, -.7); }
  for (const [s, m] of [[3, 101], [9, 98], [17, 105], [20, 98], [29, 101], [37, 105], [40, 98], [53, 101], [61, 96]]) pling(s, m, ve(.2, .3), nz() * .9);
  for (const [m, g] of [[86, .05], [91, .03], [93, .04], [98, .02]]) for (const s of [-1, 1]) t.osc(0, BAR * 4 + 1, hz(m) * (1 + s * .0014), sho, g, s * .8, T => min(1, T, BAR * 4 + 1 - T) * (.6 + .4 * sin(TAU * T / BAR / 2 + m)));
  for (const s of [0, 1, 2, 3]) { t.osc(at(s, 0), 1.2, hz(38), ROUND, .22, 0, T => min(1, T * 90) * exp(-T * 3.2)); t.osc(at(s, 2.5), .8, hz(38), ROUND, .11, 0, T => min(1, T * 90) * exp(-T * 4.5)); } return t.delay(STEP * 5, .4, .25, 4600).reverb({ mix: .42, decay: 3.4, damp: 6500, low: 220, pre: .04 }).level(.06);
}
// his own music box: a steel comb plucked by pins, with the tick of the governor. It runs a little unevenly, as such things do. 8 bars, YONA over Dm Bb A Dm
const ORGEL = [[0, 0, 86], [0, 4, 81], [0, 6, 82], [0, 8, 81], [0, 12, 77], [1, 0, 81], [1, 4, 77], [1, 6, 76], [1, 8, 74], [2, 0, 76], [2, 4, 77], [2, 6, 81], [2, 8, 86], [2, 12, 88], [3, 0, 89], [3, 8, 88], [3, 12, 86], [4, 0, 86], [4, 4, 88], [4, 6, 86], [4, 8, 82], [4, 12, 81], [5, 0, 77], [5, 4, 81], [5, 6, 82], [5, 8, 81], [5, 10, 77], [5, 12, 76], [6, 0, 76], [6, 4, 77], [6, 6, 76], [6, 8, 81], [6, 12, 77], [7, 0, 74], [7, 6, 81], [7, 8, 86]];
export const TINE = [[1, 1, 3.4], [2.01, .1, 5], [6.27, .3, 17], [11.6, .07, 40]];
function orgel() { reseed(64); const t = new Track(BAR * 8), pin = (a, m, v, p) => { t.modal(a, TINE.map(([r, k, d]) => [hz(m) * r, k, d * (m > 80 ? 1.2 : .8)]), v, p); t.add(gear(m % 3), a - .004, v * .22, p); }; for (const [b, s, m] of ORGEL) pin(at(b, s) + hu(7) + (b & 3) * .003, m, ve(.5, .12), .25); [[62, 69], [58, 65], [57, 64], [62, 69], [62, 69], [58, 65], [57, 64], [62, 69]].forEach((c, b) => { pin(at(b, 0) + .006, c[0], .4, -.35); pin(at(b, 8) + hu(5), c[1], .28, -.2); pin(at(b, 4) + hu(5), c[0] + 12, .16, -.45); pin(at(b, 12) + hu(5), c[0] + 12, .18, -.3); }); for (let s = 0; s < 128; s += 2) t.add(gear(s % 3), s * STEP, .035, .4); return t.chorus(.0007, .7, .3).reverb({ mix: .3, decay: 2.6, damp: 5600, low: 300, pre: .02 }).level(.07).halve(); }
// neon: the chords as a hard sixteenth pattern that opens and closes over 8 bars
function denshi() {
  reseed(65); const t = new Track(BAR * 8), pat = [0, 2, 1, 3, 2, 4, 1, 3], sq = m => (SQ[m] ??= wave(Array.from({ length: 40 }, (_, k) => k & 1 ? .12 / (k + 1) : 1 / (k + 1)))), SQ = {};
  CH.forEach((c, b) => { const n = [...c.slice(1), c[1] + 12, c[2] + 12]; for (let s = 0; s < 16; s++) { const m = n[pat[(s + (b & 1 ? 3 : 0)) % 8] % n.length] + 12, v = [1, .55, .8, .6][s & 3]; t.osc(at(b, s), .2, hz(m), sq(m), v * .2, s & 1 ? .55 : -.55, T => min(1, T * 500) * exp(-T * 15)); t.osc(at(b, s), .1, hz(m - 12) * 1.004, sq(m), v * .12, s & 1 ? -.3 : .3, T => min(1, T * 500) * exp(-T * 24)); } });
  return t.filter('lp', T => 1300 + 3600 * (.5 - .5 * Math.cos(TAU * T / (BAR * 8))), 1.6).filter('hp', 400).delay(STEP * 3, .42, .32, 4600).reverb({ mix: .16, decay: 1.4, damp: 7000, low: 500 }).level(.06).halve();
}

// ============================================================= the leap into the gorge ==========================================================
export const RISE = 3;      // seconds; ends exactly where the silence before the leap begins
function riser() { // the spring is wound up: a ratchet that gets faster, drums that close up, wind, reeds sliding upwards
  reseed(71); const D = RISE, t = shot(D); for (const s of [-1, 1]) t.voice(0, D, .42, s * .8, (() => { const f = svf(2); return (T, i) => { const x = T / D; if (!(i & 31)) f.set(300 * pow(24, x)); return f.bp(nz()) * x * x; }; })());
  for (const [m, g] of [[62, .1], [69, .09], [74, .09], [81, .07]]) for (const s of [-1, 1]) t.osc(0, D, hz(m), sho, g, s * .6, T => (T / D) ** 1.6, T => 2 ** ((12 * (T / D) ** 2 + s * .08) / 12));
  for (let x = 0; x < D - .02;) { const k = x / D, v = .2 + .8 * k * k; t.add(nagado(k > .66 ? 3 : k > .33 ? 2 : 1), x + hu(3), v * .6, sin(x * 7) * .5); t.add(shime(0), x + hu(3), v * .5, -sin(x * 7) * .5); x += k < .375 ? BEAT / 2 : k < .75 ? BEAT / 4 : BEAT / 8; }
  for (let x = .3, g = .19; x < D - .01; x += g) { g = max(.022, .19 * (1 - x / D) ** .8); t.add(gear(floor(x * 97) % 3), x, .16 + .4 * x / D, .3); } return t.reverb({ mix: .25, decay: 1.4, low: 260 }).fade(.02, .004).norm(.85);
}
function impact() { // the first beat after the silence: every drum at once, a bronze bell on D, cymbals, a fall into the depth
  reseed(72); const t = shot(3.4); let p = 0; t.voice(0, 1.7, .85, 0, T => { p += (32 + 92 * exp(-T * 9)) / SR; return tanh(sin(TAU * p) * 1.6) * exp(-T * 2.9) * min(1, T * 900); }); t.add(odaiko(0), 0, .9, -.3); t.add(odaiko(1), .007, .8, .3); t.add(nagado(0), .003, .5, -.6); t.add(nagado(2), .012, .4, .6); t.add(chappa(1, 0), 0, .8, -.7); t.add(chappa(1, 1), .009, .8, .7); t.add(hyoshigi(0), 0, .5, 0); t.add(bell(50, 6), 0, .3, 0);
  t.voice(0, 3.2, .26, 0, (() => { const h = svf(.7); h.set(4200); return T => h.hp(nz()) * exp(-T * 1.9); })()); return t.reverb({ mix: .22, decay: 2.4, low: 200 }).fade(.0004, .6).norm(.9);
}
// ================================================================ the title ===================================================================
// single tones for the score of title.js, which audio.js plays live: one channel each, the room comes from the hall of the graph. The flute holds its breath for 3.3 s, audio.js lets go earlier.
// The koto is played with the finger, not with the ivory nail: the blow is held back, what sings after it stands forward (6 dB more tone at the same peak), and the short thin strings ring nearly as long as the thick ones
const pluck = m => () => { reseed(400 + m); const b = koto(m), k = max(0, m - 50) * .05, t = shot(b.length / SR, false).add(b, 0).shelf(3200, 2).each((x, i) => x * (1 - .6 * exp(-i / SR / .045)) * exp(min(1.5, i / SR) * k)).norm(1).drive(1.8).filter('hp', hz(m) * .7).fade(.0003, .4).norm(.7); return m < 60 ? t.halve() : t; };
const breathe = m => () => { reseed(400 + m); return shot(3.6, false).add(shakuhachi(m, 3.3, { hard: .3, breath: .46, scoop: .7, vib: .32, wait: .7, rate: 4.6, rise: .09, rel: .06 }), 0).filter('hp', 300).fade(.001, .15).norm(.7).halve(); };
const TONES = { ...Object.fromEntries([50, 57, 64, 71, 78].map(m => ['k' + m, pluck(m)])), ...Object.fromEntries([70, 75, 80].map(m => ['f' + m, breathe(m)])), moku: () => shot(.25, false).add(mokugyo(3), 0).fade(.0002, .05).norm(.7) };
// the breath of the side chain: everything but the drums steps back on 1 and 3. A control signal, half a bar
function duck() { const t = new Track(BAR / 2, false); for (let i = 0; i < t.n; i++) { const x = i / t.n; t.L[i] = -(1 - min(1, x / .55) ** 1.4) * min(1, i / 60); } return t; }

export const STEMS = { don, tetsuke, tokei, kizami, hayashi, kumi, denko, suisha, yuki, subA, subB, subH, haru, nagare, sabi, shaA, shaB, usu, semari, shaH, hana, fueM, fueH, shoA, kasumi, kori, orgel, denshi, iki, kaze, riser, impact, duck, ...TONES };
// bars of the loops (the tests check them)
export const BARS = { don: 4, tetsuke: 4, tokei: 4, kizami: 4, hayashi: 4, kumi: 4, denko: 4, suisha: 4, yuki: 4, subA: 8, subB: 4, subH: 8, haru: 8, nagare: 8, sabi: 8, shaA: 8, shaB: 4, usu: 4, semari: 4, shaH: 16, hana: 8, fueM: 8, fueH: 16, shoA: 8, kasumi: 8, kori: 4, orgel: 8, denshi: 8 };
