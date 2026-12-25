// ---------------------------------------------------------------------------
// The band. Every function returns one note or stroke as a mono Float32Array (see dsp.js) and keeps it: the same stroke is never worked out twice.
//   shamisen(midi, how, i)  how: 'u' the plectrum falls (string and skin together) | 's' the plectrum comes back up (thin, no skin) | 'h' plucked by the left hand (soft)     i: 0 or 1, two takes so that repeats do not sound like a machine
//   koto(midi, bend, i)     bend: 0 | 'push' the string is pressed behind the bridge after the attack (one step up and back) | 'pull' | 'yuri' slow vibrato
//   flute(midi, dur, {...}) shakuhachi and festival flute: harmonics that open with the breath, noise that rings in the tube, scoops, grace notes, vibrato that grows
//   sho                     wavetable of the mouth organ's reeds, for Track.osc
//   drums: odaiko nagado shime ka mokugyo hyoshigi kane chappa bell gear hammer     electronics: boom crack tick
//   kakegoe(word, i)        a handful of men calling. Only ever far back in the mix: alone it does not pass for people
// ---------------------------------------------------------------------------
import { SR, TAU, hz, rnd, nz, reseed, svf, wave, ring, burst, sum, scale, normal, body, string } from './dsp.js';
const { sin, exp, min, max, tanh, abs, floor } = Math;
const kept = new Map(), keep = (k, f) => { let b = kept.get(k); if (!b) { let h = 7; for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 99991; reseed(h + 1); kept.set(k, b = f()); } return b; };
export const forget = () => kept.clear();
const rings = (modes, dur) => { let b = new Float32Array(floor(dur * SR)); for (const [f, a, d] of modes) b = sum(b, ring(f, a, d, min(dur, 9 / d))); return b; };
const wobble = (modes, k) => modes.map(([f, a, d]) => [f * (1 + nz() * k), a * (1 + nz() * k * 6), d]);

// --- strings -----------------------------------------------------------------------------------------------------------------------------------
const DOU = [[245, 3, .5], [430, 3.5, .9], [760, 3, .9], [1350, 2.2, .7], [2700, 1.6, .55]];                                    // the skin box: nothing below 200 Hz, a nasal hump
const SKIN = [[220, .55, 52], [297, .5, 58], [440, .42, 70], [592, .32, 86], [885, .26, 110], [1310, .18, 150], [2100, .12, 220]];      // stretched so that it leans towards D and A: the crack of the plectrum does not quarrel with the tune
export const shamisen = (m, how = 'u', i = 0) => keep(`sh${m}${how}${i}`, () => {
  const low = max(0, (66 - m) / 12), f = hz(m) * (1 + nz() * .0012), slide = how === 'h' ? t => -1.6 * exp(-t * 70) : t => .22 * exp(-t * 38);                                                   // struck hard the string starts a little sharp
  let b = string(f, how === 'u' ? .95 : .6, { at: how === 'u' ? .075 : how === 's' ? .055 : .21, soft: how === 'h' ? 3000 : how === 's' ? 12000 : 10500, ring: 1.25 + .8 * min(1.4, low), high: .36 + .1 * low, buzz: how === 'h' ? .25 : .8 + 2.6 * min(1.3, low), bend: slide, rough: .07 });
  b = body(b, DOU, .42); normal(b, how === 'u' ? .8 : how === 's' ? .5 : .55); if (how !== 'h') for (let k = 0; k < b.length; k++) b[k] = tanh(b[k] * 1.7) * .62;      // the skin gives way: the first swings are held back and the tone stands behind them
  if (how === 'u') { b = sum(b, rings(wobble(SKIN, .008), .16), .28); b = sum(b, burst(.02, 'bp', 3400, .7, t => exp(-t * 330)), .5); } else if (how === 's') b = sum(b, burst(.008, 'hp', 4200, .8, t => exp(-t * 600)), .4);
  return b;
});
const PUSH = { push: t => 2 * max(0, min(1, (t - .13) * 9)) * (t > .5 ? max(0, 1 - (t - .5) * 5) : 1), half: t => max(0, min(1, (t - .1) * 9)) * (t > .42 ? max(0, 1 - (t - .42) * 5) : 1), pull: t => -.9 * max(0, min(1, (t - .1) * 7)) * (t > .4 ? max(0, 1 - (t - .4) * 4) : 1), yuri: t => .28 * min(1, t * 2.2) * sin(TAU * 5.1 * t) };
const KIRI = [[118, 3, .22], [205, 4, .36], [372, 3, .28], [690, 2.5, .2]];                                                      // paulownia board
export const koto = (m, bend = 0, i = 0) => keep(`ko${m}${bend}${i}`, () => {
  const hi = max(0, (m - 60) / 24); let b = string(hz(m) * (1 + nz() * .0008), 2.9 - .9 * hi, { at: .09 + .02 * rnd(), soft: 6200, ring: 4.6 - 2.1 * hi, high: .72 - .14 * hi, buzz: .3, bend: bend ? PUSH[bend] : t => .1 * exp(-t * 30), rough: .05 });
  b = body(b, KIRI, .85); normal(b, .8); b = sum(b, burst(.010, 'bp', 4300, 1, t => exp(-t * 480)), .34); const n = b.length, r = floor(.25 * SR); for (let k = 0; k < r; k++) b[n - 1 - k] *= k / r; return b;      // the ivory nail
});

// --- breath ------------------------------------------------------------------------------------------------------------------------------------
//   breath  how much air is heard beside the tone     open  strength of the overtones 2..7     scoop  semitones from which the tone rises     grace  semitones of the short note before it
//   vib     depth in semitones at the end of its growth     from  the note he slides up or down from     sigh  how far the pitch falls at the very end     hard  0..1 burst of air at the start (muraiki)
export function flute(m, dur, { v = 1, breath = .3, open = [.62, .4, .2, .13, .07, .04], vib = .25, rate = 5, wait = .22, scoop = .7, grace = 0, from = 0, sigh = 0, hard = .5, rise = .05, rel = .07 } = {}) {
  const N = floor((dur + rel * 3) * SR), b = new Float32Array(N), f = hz(m), H = open.length + 1, ph = new Float64Array(H), A = new Float64Array(H), dA = new Float64Array(H), n1 = svf(16), n2 = svf(18), n3 = svf(3), w0 = f / SR; for (let k = 0; k < H; k++) ph[k] = rnd(); let inc = w0, na = 0, dn = 0, gust = 0, shake = 0; const r0 = rate * (1 + nz() * .05), p0 = rnd() * 6;
  for (let i = 0; i < N; i += 32) {
    const t = i / SR, grow = max(0, min(1, (t - wait) * 2.4)), vb = sin(TAU * r0 * t + p0) * grow, e = min(1, t / rise) * (t > dur ? exp(-(t - dur) / rel) : 1) * (1 + .16 * vb) * (1 + .18 * exp(-t * 9)) * (.92 + .08 * sin(t * 2.7 + p0)), g = grace ? grace * (t < .045 ? 1 : max(0, 1 - (t - .045) * 90)) : 0;
    gust = gust * .9 + nz() * .16; shake = shake * .97 + nz() * .05; const semi = vib * vb - scoop * exp(-t * 22) + g + (from ? (from - m) * exp(-t * 24) : 0) - sigh * max(0, min(1, (t - dur + .16) / .16)) + nz() * .025; inc = w0 * 2 ** (semi / 12);
    for (let k = 0; k < H; k++) { const a = k ? open[k - 1] * e ** (1 + k * .55) * (1 + shake * (k & 1 ? 1.4 : -1)) : e * (1 + shake * .4); dA[k] = (a * v - A[k]) / 32; } const air = breath * (.6 * e * (1 + gust) + 2.1 * hard * exp(-t * 19) * min(1, t * 260)); dn = (air * v - na) / 32; n1.set(f * 2 ** (semi / 12)); n2.set(f * 2.01); n3.set(min(7800, f * 5.2));
    for (let j = i; j < min(N, i + 32); j++) { let y = 0; for (let k = 0; k < H; k++) { A[k] += dA[k]; let p = ph[k] + inc * (k + 1); if (p >= 1) p -= 1; ph[k] = p; y += A[k] * SIN[(p * 4096) | 0]; } na += dn; const w = nz(); b[j] = y * .5 + na * (n1.bp(w) * 2.1 + n2.bp(w) * 1.3 + n3.bp(w) * .33); }
  }
  return b;
}
const SIN = new Float32Array(4097); for (let i = 0; i < 4097; i++) SIN[i] = sin(TAU * i / 4096);
export const shakuhachi = (m, dur, o) => flute(m, dur, { breath: .52, open: m > 76 ? [.42, .2, .1, .05, .03] : [.7, .46, .22, .16, .08, .05], vib: .34, rate: 4.9, scoop: .9, ...o });
export const shinobue = (m, dur, o) => flute(m, dur, { breath: .26, open: [.34, .24, .1, .05], vib: .13, rate: 6, wait: .16, scoop: .35, hard: .35, rise: .018, rel: .03, ...o });
export const sho = wave([1, .62, .72, .42, .5, .3, .34, .22, .2, .13, .12, .08, .07, .05, .04, .03]);                               // free reeds: many harmonics, the odd ones a little ahead

// --- drums -------------------------------------------------------------------------------------------------------------------------------------
// a skin: modes with ratios of a drum head loaded by air; the two lowest slide down in pitch because a hard stroke stretches the skin
function skin(f, dur, { drop = .3, fall = 26, d = 5, lay = 1, stick = .5, dark = 900, hot = 1.6 }) {
  const b = new Float32Array(floor(dur * SR)); let p = 0, q = 0; for (let i = 0; i < b.length; i++) { const t = i / SR, g = 1 + drop * exp(-t * fall); p += f * g / SR; q += f * 1.594 * g / SR; b[i] = sin(TAU * p) * exp(-t * d) * min(1, t * 1400) + .62 * sin(TAU * q) * exp(-t * d * 2.1); }
  let o = sum(b, rings([[f * 2.14, .5 * lay, d * 3.4], [f * 2.30, .34 * lay, d * 4], [f * 2.92, .3 * lay, d * 5.2], [f * 3.6, .24 * lay, d * 7], [f * 4.7, .16 * lay, d * 9], [f * 6.1, .1 * lay, d * 12]].map(([a, c, e]) => [a * (1 + nz() * .02), c, e]), min(dur, .5)), 1);
  o = sum(o, burst(.05, 'lp', dark, .8, t => exp(-t * 95)), stick * 1.5); o = sum(o, burst(.045, 'bp', min(2600, dark * 2.2), .6, t => exp(-t * 130)), stick * 1.5);      /* the slap of wood on hide: all that a telephone can play of a big drum */ const k = 1 / tanh(hot), P = normal(o, 1); for (let i = 0; i < P.length; i++) P[i] = tanh(P[i] * hot) * k; const r = floor(.06 * SR); for (let i = 0; i < r; i++) P[P.length - 1 - i] *= i / r; return P;
}
export const odaiko = (i = 0) => keep('od' + i, () => skin(55 * (1 + i * .012), 1.5, { drop: .42, fall: 20, d: 3.4, lay: 1.1, stick: .8, dark: 620, hot: 2 }));
export const nagado = (i = 0) => keep('na' + i, () => skin([98, 110, 130.8, 146.8][i & 3], .75, { drop: .26, fall: 30, d: 6.6, lay: 1.3, stick: .8, dark: 1100, hot: 1.7 }));
export const shime = (i = 0) => keep('si' + i, () => { const f = 392 * (1 + .02 * (i & 1)); let b = rings(wobble([[f, .9, 24], [f * 1.52, .62, 29], [f * 1.97, .5, 36], [f * 2.41, .36, 44], [f * 3.02, .28, 58], [f * 3.9, .2, 80], [f * 5.2, .13, 110]], .01), .3); let p = 0; const N = floor(.05 * SR); for (let k = 0; k < N; k++) { const t = k / SR; p += f * (1 + .5 * exp(-t * 90)) / SR; b[k] += .5 * sin(TAU * p) * exp(-t * 60); } b = sum(b, burst(.012, 'bp', 3000 + 700 * (i & 1), .8, t => exp(-t * 360)), 1.1); return normal(b, .9); });
export const ka = (i = 0) => keep('ka' + i, () => normal(sum(rings(wobble([[760, .7, 75], [1240, 1, 90], [1980, .55, 120], [3150, .3, 160]], .03), .12), burst(.006, 'hp', 3500, .8, t => exp(-t * 700)), .8), .85));           // stick on the rim
export const mokugyo = (i = 0) => keep('mo' + i, () => normal(sum(rings([[[392, 440, 294, 587][i & 3], 1, 34], [[392, 440, 294, 587][i & 3] * 1.62, .32, 52], [[392, 440, 294, 587][i & 3] * 2.7, .13, 80]], .25), burst(.006, 'bp', 1800, .8, t => exp(-t * 500)), .4), .85));      // hollow wooden block, tuned to the notes that all keys share
export const hyoshigi = (i = 0) => keep('hy' + i, () => normal(sum(sum(rings(wobble([[1710, .4, 46], [2390, 1, 40], [3870, .7, 55], [5480, .5, 70], [7650, .28, 95], [10200, .14, 130]], .012), .24), burst(.004, 'hp', 5000, .8, t => exp(-t * 900)), 1), rings([[2440, .7, 60], [4020, .4, 80]], .1), .5, .0035), .9));   // two blocks of oak, not quite at the same time
const KANE = [[1148, .3, 8], [2596, .8, 6.5], [3380, .55, 8], [4822, .7, 9.5], [6290, .4, 12], [8110, .3, 16], [10350, .16, 22]];
export const kane = (open = 1, i = 0) => keep(`kn${open}${i}`, () => normal(sum(rings(wobble(KANE.map(([f, a, d]) => [f, a, open ? d : d * 9 + 30]), .003), open ? .7 : .1), burst(.004, 'hp', 6000, .8, t => exp(-t * 800)), .5), .9));      // hand gong, struck with horn: open "chan", damped "chiki"
export const chappa = (open = 1, i = 0) => keep(`cp${open}${i}`, () => { let b = burst(open ? .9 : .12, 'hp', 5200, .8, t => exp(-t * (open ? 6.5 : 42)) * min(1, t * 900)); scale(b, .55); for (let k = 0; k < 17; k++) b = sum(b, ring(1900 * 1.115 ** k * (1 + nz() * .03), .11, open ? 3.5 + k * .45 : 40, open ? .85 : .1)); return normal(b, .9); });        // hand cymbals
// a big bronze bell far away: partials in pairs that beat slowly, struck by a hanging log, so there is no click at the start
export const bell = (m, dur = 6, dark = 1) => keep(`be${m}${dur}${dark}`, () => { const f = hz(m), b = new Float32Array(floor(dur * SR)); let o = b; [[.5, .34, .32, .0021], [1, 1, .42, .0031], [1.19, .16, .8, .002], [1.503, .3, .75, .0024], [2.0, .5, .85, .0017], [2.61, .3, 1.4, .0012], [3.01, .2, 1.8, .001], [4.07, .14, 2.8, .0009], [5.3, .08, 4.4, .001], [6.7, .05, 6.5, .001]].forEach(([r, a, d, s], k) => { const x = k > 4 ? a * 1.5 / dark : a; o = sum(o, ring(f * r * (1 - s), x, d, dur)); o = sum(o, ring(f * r * (1 + s), x * .8, d * 1.05, dur)); }); o = sum(o, burst(.09, 'lp', 420, .8, t => exp(-t * 60)), .9); const a = floor(.004 * SR); for (let i = 0; i < a; i++) o[i] *= i / a; const r = floor(dur * .3 * SR); for (let i = 0; i < r; i++) o[o.length - 1 - i] *= i / r; return normal(o, .9); });
// clockwork: one tooth of a small brass wheel; one stroke of a big wooden hammer with an iron ring
export const gear = (i = 0) => keep('ge' + i, () => normal(sum(rings(wobble([[2350, .6, 210], [3900, 1, 260], [5650, .7, 300], [8200, .4, 380], [640, .3, 150]], .05), .05), burst(.003, 'hp', 4000, .8, t => exp(-t * 1200)), .9), .8));
export const hammer = (i = 0) => keep('ha' + i, () => normal(sum(sum(skin(62, .5, { drop: .5, fall: 45, d: 11, lay: 1.3, stick: 1, dark: 1500, hot: 2.2 }), rings(wobble([[186, .6, 22], [331, .5, 30], [522, .35, 38], [840, .25, 55]], .03), .3), .9), rings(wobble([[1370, .16, 14], [2210, .14, 18], [3630, .1, 24], [5180, .06, 34]], .01), .5), 1), .95));

// --- the city of tomorrow ------------------------------------------------------------------------------------------------------------------------
export const boom = () => keep('boom', () => { const b = new Float32Array(floor(.42 * SR)); let p = 0; for (let i = 0; i < b.length; i++) { const t = i / SR; p += (44 + 210 * exp(-t * 48) + 40 * exp(-t * 14)) / SR; b[i] = tanh((sin(TAU * p) * 1.5 + (t < .003 ? nz() * .4 : 0)) * exp(-t * 6.5) * min(1, t * 1200) * 1.5) * min(1, (.42 - t) * 14); } return normal(b, .95); });
export const crack = () => keep('crack', () => { let b = burst(.3, 'bp', 2100, .6, t => exp(-t * 17) * min(1, t * 900)); normal(b, .8); b = sum(b, burst(.2, 'hp', 5200, .8, t => exp(-t * 26)), .35); const o = rings([[196, .7, 24], [331, .4, 32]], .2); return normal(sum(b, o, .8), .95); });
export const tick = (open = 0, i = 0) => keep(`ti${open}${i}`, () => normal(sum(burst(open ? .26 : .06, 'hp', 8200, .9, t => exp(-t * (open ? 13 : 85))), rings([[7360, .2, open ? 14 : 90], [9120, .18, open ? 15 : 95], [11300, .14, open ? 17 : 100]], open ? .26 : .06), .8), .8));

// --- voices ------------------------------------------------------------------------------------------------------------------------------------
// Source and filter: a rough glottal pulse (it shuts with a snap: that edge makes a shout bright) through moving vowel resonances. Seven men who do not quite agree about pitch, throat or time.
const VOW = { a: [860, 1330, 2700, .95], o: [560, 940, 2600, .85], e: [590, 1900, 2650, .85], i: [370, 2250, 2950, .65], u: [400, 1200, 2450, .5], h: [700, 1500, 2700, 0], s: [450, 1500, 2700, 0], y: [340, 2100, 2850, .5], r: [480, 1450, 2350, .55] };      // shouted: every throat is wide open, the first resonance higher than in speech
const CALL = { yoi: [['y', .0], ['o', .035], ['o', .11], ['i', .17], ['i', .25]], sore: [['s', 0], ['o', .045], ['o', .13], ['r', .155], ['e', .185], ['e', .34]], ha: [['h', 0], ['a', .03], ['a', .22]] };
export const kakegoe = (word = 'ha', i = 0) => keep(`kk${word}${i}`, () => {
  const K = CALL[word], end = K[K.length - 1][1] + .1, out = new Float32Array(floor((end + .2) * SR));
  for (let who = 0; who < 7; who++) { const size = 1 + nz() * .09, f0 = 172 * (1 + nz() * .22), late = rnd() * .032, up = 1.12 + rnd() * .2, F = [svf(7), svf(9), svf(9), svf(4)], h = svf(.8); h.set(3600); let p = rnd(), jit = 0, tilt = 0, vow = 0, hiss = 0, s0 = 0; const N = floor((end + .1) * SR), o = floor(late * SR), g = .7 + rnd() * .5;
    for (let j = 0; j < N; j++) { const t = j / SR; if (!(j & 31)) { let k = 0; while (k < K.length - 1 && K[k + 1][1] <= t) k++; const [a, t0] = K[k], [b, t1] = K[min(k + 1, K.length - 1)], x = t1 > t0 ? min(1, (t - t0) / (t1 - t0)) : 1, A = VOW[a], B = VOW[b]; for (let q = 0; q < 3; q++) F[q].set((A[q] + (B[q] - A[q]) * x) * size); vow = (A[3] + (B[3] - A[3]) * x) * (t > end ? max(0, 1 - (t - end) / .09) : 1) * min(1, t * 60); hiss = (a === 's' ? 1 : a === 'h' ? .7 : .05) * min(1, t * 80) * (t > end ? 0 : 1); F[3].set(3500 * size); jit = jit * .8 + nz() * .012; }
      p += f0 * (1 + jit) * (up - .28 * t / end + .1 * exp(-((t - end * .4) ** 2) * 200)) / SR; if (p >= 1) p -= 1; const shut = p < .58 ? .22 * sin(Math.PI * p / .58) : -exp(-(p - .58) * 26); s0 += (shut - s0) * .55; const src = s0 * vow + nz() * .05 * vow, nn = nz() * hiss * .12, y = F[0].bp(src + nn * .3) + F[1].bp(src + nn * .5) * .9 + F[2].bp(src + nn) * .6 + F[3].bp(src + nn) * .4 + h.hp(nn) * .5; if (o + j < out.length) out[o + j] += y * g; } }
  return normal(out, .9);
});
