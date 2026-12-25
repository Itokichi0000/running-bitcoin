// "Proof of Groove" — original disco-house tune, 120 BPM, A minor. Rendered once into looping stems of 16 bars
// (A: bars 0-7 = running groove, B: bars 8-15 = the hook that drops when the train leaves the tunnel).
import { SR, TAU, hz, Track, svf, saw, sqr, ar, pink, pluck, nz, rnd, reseed } from './dsp.js';
export const BPM = 120, BEAT = 60 / BPM, BAR = BEAT * 4, STEP = BEAT / 4, BARS = 16, LEN = BAR * BARS;
const SW = .16; const at = (bar, step) => bar * BAR + step * STEP + (Math.floor(step) & 1 ? SW * STEP : 0);      // light 16th swing
const { sin, exp, pow, tanh, min, max, abs, floor } = Math;

//               bass  keys voicing                 upper triad for guitar / strings
const C = { Am9: [33, [55, 59, 60, 64, 71], [72, 76, 79]], D9: [38, [54, 57, 60, 64, 69], [72, 74, 78]], F9: [29, [52, 57, 60, 64, 67], [72, 76, 81]], G13: [31, [53, 57, 59, 64, 69], [71, 74, 77]], Em7: [28, [55, 59, 62, 66, 71], [71, 74, 79]], E7: [28, [56, 59, 62, 67, 71], [71, 74, 80]], G6: [31, [55, 59, 62, 64, 69], [71, 74, 79]], Am7: [33, [55, 60, 64, 67, 72], [72, 76, 81]] };
export const PROG = ['Am9', 'D9', 'Am9', 'D9', 'F9', 'G13', 'Em7', 'E7', 'F9', 'G6', 'Em7', 'Am7', 'F9', 'G6', 'Am7', 'E7'].map(k => C[k]);

function drums() {
  reseed(11); const kick = new Track(LEN / 4, true), top = new Track(LEN / 4, true); const bars = 4;
  const K = (t, v = 1) => { let p = 0; kick.voice(t, .42, v, 0, T => { const f = 47 + 190 * exp(-T * 46) + 46 * exp(-T * 13); p += f / SR; const e = min(1, T * 900) * exp(-T * 7.2) * ar(T, .0005, .3, .12); return tanh((sin(TAU * p) * 1.35 + (T < .004 ? nz() * .35 * (1 - T / .004) : 0)) * e * 1.5); }); };
  const clap = (t, v = 1) => { for (const [pan, sd] of [[-.35, 0], [.35, .0007]]) { const f = svf(1.1), h = svf(.7); f.set(1450); h.set(620); top.voice(t + sd, .34, v * .8, pan, T => { let e = 0; for (const d of [0, .0105, .0215]) if (T >= d) e = max(e, exp(-(T - d) * (d > .02 ? 15 : 260))); return h.hp(f.lp(nz()) * .6 + f.bp(nz()) * .9) * e; }); } let p = 0; top.voice(t, .16, v * .42, 0, T => { p += (185 + 60 * exp(-T * 60)) / SR; return sin(TAU * p) * exp(-T * 28); }); };
  const metal = [205.3, 304.4, 369.6, 522.7, 800, 1141].map(f => f * 1.52); const hat = (t, v, open, pan = .18) => { const o = metal.map(f => sqr(f)), h = svf(.8), b = svf(1.2); h.set(7600); b.set(10400); const d = open ? 11 : 62 + rnd() * 14; top.voice(t, open ? .3 : .1, v * .3, pan, T => { let s = 0; for (const q of o) s += q(); s = s / 6 * .8 + nz() * .55; return h.hp(s * .55 + b.bp(s) * .8) * exp(-T * d) * min(1, T * 2500) * ar(T, 0, open ? .2 : .08, .08); }); };
  const shaker = (t, v) => { const b = svf(1.3); b.set(6200); top.voice(t, .09, v * .34, -.4, T => b.bp(nz()) * min(1, T * 60) * exp(-T * 44)); };
  const conga = (t, f, v, pan) => { let p = 0; top.voice(t, .28, v * .4, pan, T => { p += f * (1 + .5 * exp(-T * 70)) / SR; return (sin(TAU * p) + .3 * sin(TAU * p * 1.58) * exp(-T * 30)) * exp(-T * 15) + nz() * .16 * exp(-T * 300); }); };
  for (let b = 0; b < bars; b++) {
    for (let q = 0; q < 4; q++) K(at(b, q * 4)); clap(at(b, 4)); clap(at(b, 12)); if (b === 3) { clap(at(b, 15), .45); K(at(b, 14.98), .55); } if (b & 1) clap(at(b, 7), .16);
    for (let s = 0; s < 16; s++) { if (s % 4 === 2) hat(at(b, s), .9, 1); else hat(at(b, s), [.55, .26, 0, .34][s % 4], 0); shaker(at(b, s), [.9, .4, .75, .5][s % 4]); }
    for (const [s, f, v, p] of [[3, 196, .5, .5], [6, 262, .75, .55], [7, 262, .4, .55], [10, 196, .7, .5], [13, 262, .55, .55], [14, 330, .7, .6], ...(b === 3 ? [[11, 330, .6, .6], [15, 196, .8, .45]] : [])]) conga(at(b, s), f, v, p);
  }
  top.reverb({ mix: .13, decay: .55, damp: 7500, low: 500, size: .55 }); kick.norm(.92); top.shelf(3000, 3).norm(.8); return { kick, top };
}

function bass() {
  reseed(5); const t = new Track(LEN, false); const f = svf(1.7); let ph1 = 0, sp = 0;
  const note = (bar, s, len, m, v = 1, slide = 0) => { const o = saw(hz(m), 0), q = sqr(hz(m), .25, .42), d = len * STEP * .94, f0 = hz(m), flt = svf(1.55); sp = 0; t.voice(at(bar, s), d + .05, v, 0, (T, i) => { const b = slide ? 2 ** (slide * max(0, 1 - T / .05) / 12) : 1; sp += f0 * b / SR; if (!(i & 15)) flt.set(min(5200, 130 + f0 * 1.6 + (900 + 1500 * v) * exp(-T * 13) + 260 * exp(-T * 3))); const e = min(1, T * 420) * (.72 + .28 * exp(-T * 9)) * (T < d ? 1 : max(0, 1 - (T - d) / .05)); return tanh((flt.lp(o(b) * .62 + q(b) * .34) * 1.25 + sin(TAU * sp) * .62) * 1.35) * e * .8; }); };
  for (let b = 0; b < BARS; b++) { const R = PROG[b][0], nx = PROG[(b + 1) % BARS][0], r = R < 31 ? R : R; const O = r + 12;
    if (b < 8) { // syncopated funk line
      note(b, 0, 2.6, r); note(b, 3, 1, O, .75); note(b, 5, 1, r, .6); note(b, 6, 1.6, O, .95, -2); note(b, 8, 1.4, r, .85); note(b, 10, 1, r + 7, .8); note(b, 11, 1, O, .9); if (b & 1) { note(b, 13, 1, O - 2, .8); note(b, 14, 1, r + 7, .8); note(b, 15, 1, nx + (nx > r ? -1 : 1), .85); } else { note(b, 13, .8, O, .6); note(b, 14, 1.8, r + 10, .9, -1); }
    } else for (let q = 0; q < 8; q++) { const last = q > 5; const m = q & 1 ? O : r; if (last && b % 4 === 3) note(b, q * 2, 1.7, [r + 7, nx + 11][q - 6] ?? r, .95); else note(b, q * 2, q & 1 ? 1.5 : 1.8, m, q & 1 ? .88 : 1); if (q === 3 || q === 6) note(b, q * 2 + 1, .8, O, .55); }
  } return t.norm(.9);
}

function keys() {
  reseed(21); const t = new Track(LEN), st = new Track(LEN);
  const rhodes = (time, len, ms, v) => ms.forEach((m, j) => { const f = hz(m), w = TAU * f / SR, d = len * STEP; let p = rnd() * 6; const dt = 1 + (rnd() - .5) * .0016; t.voice(time + j * .004, d + .16, v * .22, (j - 2) * .22, T => { p += w * dt; const I = (.35 + 1.5 * v) * exp(-T * 5) + .28; return (sin(p + I * sin(p)) + .11 * v * sin(p * 14) * exp(-T * 24)) * min(1, T * 600) * exp(-T * 1.9) * (T < d ? 1 : exp(-(T - d) * 26)); }); });
  const stab = (time, len, ms, v, fc) => ms.forEach((m, j) => { for (const s of [-1, 1]) { const o = saw(hz(m) * (1 + s * .0036)), q = saw(hz(m) * (1 - s * .0061)), f = svf(1.5), d = len * STEP; st.voice(time, d + .12, v * .1, s * .75, (T, i) => { if (!(i & 15)) f.set(fc * (.35 + 1.1 * exp(-T * 11))); return f.lp(o() + q()) * min(1, T * 350) * (T < d ? 1 : exp(-(T - d) * 40)); }); } });
  for (let b = 0; b < BARS; b++) { const v = PROG[b][1]; const sweep = 900 + 2600 * (.5 - .5 * Math.cos(TAU * b / 8));
    if (b < 8) { rhodes(at(b, 0), 3, v, .9); rhodes(at(b, 6), 1.2, v, .65); rhodes(at(b, 11), 3.4, v, .85); if (b & 1) rhodes(at(b, 15), .8, v, .5); for (const [s, l, k] of [[2, 1, .8], [5, .8, .55], [9, 1, .9], [10, .6, .4], [14, 1.1, .85]]) stab(at(b, s), l, v.slice(1), k, sweep); }
    else { rhodes(at(b, 0), 5.5, v, .95); rhodes(at(b, 6), 5, v, .8); rhodes(at(b, 12), 3, v, .7); for (const s of [2, 6, 10, 14]) stab(at(b, s), 1.5, v, 1, sweep * 1.3 + 700); for (const s of [5, 13]) stab(at(b, s), .7, v, .5, sweep + 500); } }
  t.chorus(.0016, .6, .5).filter('hp', 170); st.filter('hp', 330).delay(STEP * 3, .32, .2, 3200); t.each((x, i, c) => x * (1 + .16 * sin(TAU * i / SR * 2.5 + c * Math.PI))); return t.mix(st, .95).shelf(1400, 7).reverb({ mix: .16, decay: 1.1, damp: 5200, low: 300 }).norm(.85);
}

function guitar() {
  reseed(33); const t = new Track(LEN); const wah = svf(2.6);
  const strum = (time, ms, len, v, mute) => ms.forEach((m, j) => { const p = pluck(hz(m) * (1 + (rnd() - .5) * .002), mute ? .25 : .75, mute ? .93 : .9945), d = len * STEP; t.voice(time + j * .0035, d + .05, v * .3, .55, T => p() * (T < d ? 1 : exp(-(T - d) * 90))); });
  for (let b = 0; b < BARS; b++) { const u = PROG[b][2]; const hits = b < 8 ? [[0, 1.1, .8, 0], [2, .4, .5, 1], [3, .4, .6, 1], [4, 1.3, .9, 0], [6, .4, .5, 1], [7, .9, .85, 0], [9, .4, .5, 1], [10, 1.2, .9, 0], [12, .4, .55, 1], [13, .9, .8, 0], [15, .5, .65, 1]] : [[0, .5, .6, 1], [2, 1.4, 1, 0], [3, .5, .5, 1], [5, .7, .7, 0], [6, 1.4, 1, 0], [8, .5, .5, 1], [10, 1.4, 1, 0], [11, .5, .5, 1], [13, .7, .7, 0], [14, 1.5, 1, 0]]; for (const [s, l, v, m] of hits) strum(at(b, s), u, l, v, m); }
  const dry = new Track(LEN).mix(t); t.filter('bp', T => 1050 + 750 * sin(TAU * T / BEAT * .5) + 350 * sin(TAU * T / BAR * .25), 1.6); return t.mix(dry, .35).filter('hp', 380).chorus(.0012, .8, .35).shelf(1800, 8).reverb({ mix: .12, decay: .8, damp: 6000, low: 400 }).norm(.8);
}

// hook: [bar, step, length in steps, midi]
const HOOK = [[8, 0, 2.6, 76], [8, 3, 2.6, 74], [8, 6, 1.8, 72], [8, 8, 2.6, 74], [8, 11, 4.4, 76], [9, 0, 2.6, 79], [9, 3, 2.6, 76], [9, 6, 1.8, 74], [9, 8, 5.4, 71], [9, 14, 1.8, 72], [10, 0, 2.6, 74], [10, 3, 2.6, 76], [10, 6, 1.8, 74], [10, 8, 2.6, 71], [10, 11, 4.4, 67], [11, 0, 5.4, 69], [11, 8, 1.8, 72], [11, 10, 1.8, 74], [11, 12, 3.6, 76],
  [12, 0, 2.6, 76], [12, 3, 2.6, 74], [12, 6, 1.8, 72], [12, 8, 2.6, 76], [12, 11, 4.4, 81], [13, 0, 2.6, 79], [13, 3, 2.6, 81], [13, 6, 1.8, 79], [13, 8, 5.4, 76], [13, 14, 1.8, 74], [14, 0, 2.6, 72], [14, 3, 2.6, 74], [14, 6, 1.8, 76], [14, 8, 7, 81], [15, 0, 2.6, 79], [15, 3, 2.6, 76], [15, 6, 3.6, 74], [15, 11, 4, 71]];
const BRASS = [[1, 10, 1.2], [1, 13, 1], [1, 14, 1.6], [3, 10, 1.2], [3, 13, 1], [3, 14, 1.6], [5, 0, 1], [5, 3, 1], [5, 6, 2], [7, 0, 1.4], [7, 3, 1.4], [7, 6, 1.4], [7, 8, 6]];
function lead() {
  reseed(44); const t = new Track(LEN);
  const brass = (time, len, m, v, pan) => { const f0 = hz(m), a = [saw(f0), saw(f0 * 1.0045), saw(f0 * .9952)], f = svf(1.05), d = len * STEP * .92; let vib = 0; t.voice(time, d + .12, v * .16, pan, (T, i) => { if (!(i & 15)) { f.set(min(9000, f0 * 1.4 + (f0 * 3.2 + 1300) * min(1, T / .035) * (.55 + .45 * exp(-T * 7)) * (.6 + .5 * v))); vib = T > .16 ? sin(TAU * 5.3 * T) * .0045 * min(1, (T - .16) * 5) : -.02 * exp(-T * 70); } const m1 = 1 + vib; return tanh(f.lp(a[0](m1) + a[1](m1) + a[2](m1)) * .7) * min(1, T * 90) * (T < d ? 1 : exp(-(T - d) * 45)); }); };
  for (const [b, s, l, m] of HOOK) { brass(at(b, s), l, m, 1, -.22); brass(at(b, s), l, m - 12, .72, .28); const th = PROG[b][2].reduce((x, y) => y < m && y >= m - 9 ? max(x, y) : x, 0); if (th) brass(at(b, s), l, th, .5, .12); }
  for (const [b, s, l] of BRASS) PROG[b][2].forEach((m, j) => brass(at(b, s), l, m - (j === 2 ? 12 : 0), .85, (j - 1) * .35));
  return t.delay(STEP * 3, .3, .16, 2600).reverb({ mix: .2, decay: 1.5, damp: 5500, low: 350 }).shelf(2200, 5).norm(.85);
}

function strings() { // disco strings in B, soft swells in A
  reseed(55); const t = new Track(LEN);
  const S = (bar, len, m, v, a = .12) => { for (const s of [-1, 0, 1]) { const o = saw(hz(m) * (1 + s * .005)), f = svf(.8); f.set(min(8000, 1500 + hz(m) * 2.2)); const d = len * BAR; t.voice(bar * BAR, d + .3, v * .085, s * .8, T => f.lp(o(1 + .003 * sin(TAU * 5.6 * T + s))) * min(1, T / a) * (T < d ? 1 : exp(-(T - d) * 11))); } };
  for (let b = 0; b < BARS; b++) { const u = PROG[b][2]; u.forEach((m, j) => S(b, 1, m + (b >= 8 ? (j === 0 ? 12 : 0) : 0), b >= 8 ? .95 : .55, b >= 8 ? .05 : .3)); }
  const run = [69, 71, 72, 74, 76, 79, 81, 83]; run.forEach((m, i) => { const o = saw(hz(m + 5)), q = saw(hz(m + 5) * 1.006); t.voice(at(7, 8 + i), .15, .13, .3, T => (o() + q()) * min(1, T * 90) * exp(-T * 12)); });
  return t.filter('hp', 420).chorus(.003, .5, .6).reverb({ mix: .28, decay: 2, damp: 5200, low: 400 }).shelf(2200, 6).norm(.8);
}

function pad() { // breakdown layer: warm analog pad + breathy choir + bell notes, no pulse
  reseed(66); const t = new Track(LEN);
  for (let b = 0; b < BARS; b += 1) { const [r, v] = PROG[b]; [r + 24, ...v.slice(0, 4)].forEach((m, j) => { for (const s of [-1, 1]) { const o = saw(hz(m) * (1 + s * .0032)), q = sqr(hz(m) * (1 - s * .002), rnd(), .5), f = svf(.9), g = svf(5), g2 = svf(6); g.set(620 + j * 40); g2.set(1150); t.voice(b * BAR - .12, BAR + .5, .075, s * .7, (T, i) => { if (!(i & 63)) f.set(420 + 520 * sin(Math.PI * min(1, T / BAR))); const x = o() + q() * .4; return (f.lp(x) + (g.bp(x) * .5 + g2.bp(x) * .3) * .6) * min(1, T / .35) * (T < BAR ? 1 : exp(-(T - BAR) * 6)); }); } }); }
  for (let b = 0; b < BARS; b++) for (const [s, k] of [[0, 2], [6, 1], [12, 0]]) { const f = hz(PROG[b][2][k] + (s === 12 ? 12 : 0)); let p = 0; t.voice(at(b, s), 1.6, .12, (k - 1) * .6, T => { p += TAU * f / SR; return sin(p + 1.1 * exp(-T * 4) * sin(p * 3.5)) * exp(-T * 2.6) * min(1, T * 500); }); }
  return t.delay(STEP * 6, .42, .3, 2400).reverb({ mix: .5, decay: 3.4, damp: 4200, low: 160, pre: .03 }).shelf(1200, 5).norm(.8);
}

function arp() { // glittering 16ths for the towers and for the lightning power-up
  reseed(77); const t = new Track(LEN); const pat = [0, 2, 1, 3, 2, 4, 3, 1];
  for (let b = 0; b < BARS; b++) { const u = PROG[b][2], n = [u[0], u[1], u[2], u[0] + 12, u[1] + 12]; for (let s = 0; s < 16; s++) { const m = n[pat[(s + (b & 1 ? 3 : 0)) % 8]] + (s % 8 === 7 ? 12 : 0), o = sqr(hz(m), 0, .3), q = saw(hz(m) * 1.004), f = svf(2.2); const v = [1, .55, .75, .6][s % 4]; t.voice(at(b, s), .2, v * .16, (s & 1 ? .5 : -.5), (T, i) => { if (!(i & 15)) f.set(700 + 4200 * v * exp(-T * 22)); return f.lp(o() * .7 + q() * .6) * min(1, T * 700) * exp(-T * 15); }); } }
  return t.filter('hp', 500).delay(STEP * 3, .45, .35, 4200).reverb({ mix: .2, decay: 1.6, damp: 7000, low: 500 }).norm(.7);
}

function riser() { // 4 s, ends exactly at the drop
  reseed(88); const D = 4, t = new Track(D); for (const s of [-1, 1]) { const f = svf(2.2); let g = 0; t.voice(0, D, .5, s * .8, (T, i) => { const x = T / D; if (!(i & 15)) f.set(300 * pow(28, x)); g = x * x; return f.bp(nz()) * g; }); }
  for (const s of [-1, 0, 1]) { let p = rnd(); const f = svf(1.4); t.voice(0, D, .15, s * .6, (T, i) => { const x = T / D; const fr = 110 * pow(8, x) * (1 + s * .006); p += fr / SR; p -= floor(p); if (!(i & 15)) f.set(400 + 6500 * x * x); return f.lp(2 * p - 1) * x; }); }
  let tt = 0; for (let i = 0; tt < D - .02; i++) { const x = tt / D, v = .12 + .5 * x * x; const b = svf(.9); b.set(1500 + 1200 * x); let p = 0; t.voice(tt, .12, v, 0, T => { p += (190 + 160 * x) / SR; return (b.bp(nz()) * 1.1 + sin(TAU * p) * .5) * exp(-T * 32); }); tt += x < .5 ? BEAT / 2 : x < .75 ? BEAT / 4 : BEAT / 8; }
  return t.reverb({ mix: .25, decay: 1.4, loop: false, low: 300 }).fade(.02, .004).norm(.8);
}
function impact() { // sub drop + crash on the first beat after the silence
  reseed(99); const t = new Track(3.2); let p = 0; t.voice(0, 1.6, .9, 0, T => { p += (34 + 95 * exp(-T * 9)) / SR; return tanh(sin(TAU * p) * 1.6) * exp(-T * 3) * min(1, T * 900); });
  for (const s of [-1, 1]) { const h = svf(.7), m = [317, 421, 533, 798, 1123, 1571, 2217].map(f => sqr(f * 1.9 * (1 + s * .004))); h.set(3800); t.voice(0, 3.1, .5, s * .8, T => { let x = 0; for (const q of m) x += q(); return h.hp(x / 7 * .5 + nz() * .8) * exp(-T * 1.7) * min(1, T * 1500); }); }
  return t.fade(.0005, .3).norm(.85);
}
// one duck envelope per beat, used as a control signal
function duck() { const t = new Track(BEAT, false); for (let i = 0; i < t.n; i++) { const x = i / t.n; t.L[i] = -(1 - pow(min(1, x / .72), 1.5)) * min(1, i / 60); } return t; }

export const STEMS = { drums, bass, keys, guitar, lead, strings, pad, arp, riser, impact, duck };
