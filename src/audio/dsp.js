// ---------------------------------------------------------------------------
// Tiny offline sound kit: everything the game plays is worked out into Float32Arrays at start-up (no samples are shipped).
// Pure JavaScript without browser APIs: runs in a worker and can be measured from Node (tests/audio.mjs).
//   Track     a stretch of stereo or mono sound. loop = true (music, beds): whatever runs over the end lands on the beginning, so tails and echoes of a loop are seamless
//   note      a single tone or stroke as a plain mono Float32Array; instruments (instruments.js) make them once, keep them, and Track.add() places them as often as needed: this is what keeps the boot short
//   string()  waveguide string (plucked at a point, losses per frequency, bends, buzz of the bridge)      wave() / Track.osc()  wavetable tones with slow envelopes      Track.modal()  ringing wood, skin, metal
// ---------------------------------------------------------------------------
// 32 kHz: everything up to 15 kHz, a quarter less to work out and to keep than at 44.1 kHz, and one bar of the music is exactly 48000 samples. The browser brings each buffer to the rate of the device
export const SR = 32000, TAU = Math.PI * 2;
export const hz = m => 440 * 2 ** ((m - 69) / 12);
let seed = 1; export const reseed = s => { seed = s | 0 || 1; }; export const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647; export const nz = () => rnd() * 2 - 1;

export class Track {
  constructor(sec, stereo = true, loop = true) { this.n = Math.round(sec * SR); this.L = new Float32Array(this.n); this.R = stereo ? new Float32Array(this.n) : this.L; this.stereo = stereo; this.loop = loop; }
  // fn(t, i) -> sample. pan -1..1
  voice(at, dur, gain, pan, fn) {
    const { n, L, R, stereo, loop } = this; let N = Math.floor(dur * SR), p = Math.round(at * SR); if (loop) { p %= n; if (p < 0) p += n; } else N = Math.min(N, n - p); const a = (pan + 1) * Math.PI / 4, gl = gain * Math.cos(a) * 1.414, gr = gain * Math.sin(a) * 1.414;
    if (stereo) for (let i = 0; i < N; i++) { const y = fn(i / SR, i); L[p] += y * gl; R[p] += y * gr; if (++p === n) p = 0; } else for (let i = 0; i < N; i++) { L[p] += fn(i / SR, i) * gain; if (++p === n) p = 0; }
    return this;
  }
  // places a finished note. len: seconds after which the string is stopped (a finger, or the next note on it), rel: how fast (s). late: the other ear hears it that much later (s), gives width without phase tricks
  add(b, at, gain = 1, pan = 0, len = 0, rel = .012, late = 0) {
    const { n, L, R, stereo, loop } = this, a = (pan + 1) * Math.PI / 4, gl = gain * (stereo ? Math.cos(a) * 1.414 : 1), gr = gain * Math.sin(a) * 1.414, cut = len ? Math.round(len * SR) : b.length, r = Math.exp(-1 / (rel * SR)); let N = len ? Math.min(b.length, cut + Math.round(rel * 7 * SR)) : b.length;
    const put = (out, g, p) => { if (loop) { p %= n; if (p < 0) p += n; } let i = 0, M = N; if (!loop) { if (p < 0) { i = -p; p = 0; } M = Math.min(N, i + n - p); } let e = g; for (; i < M; i++) { if (i > cut) e *= r; out[p] += b[i] * e; if (++p === n) p = 0; } };
    const p = Math.round(at * SR), q = Math.round(late * SR); put(L, gl, p + (pan > 0 ? q : 0)); if (stereo) put(R, gr, p + (pan > 0 ? 0 : q)); return this;
  }
  // sum of ringing modes [Hz, strength, decay 1/s] (two-pole resonators, very cheap)
  modal(at, modes, gain = 1, pan = 0) { for (const [f, a, d] of modes) if (f < SR * .47) this.add(ring(f, a, d, Math.min(9 / d, this.loop ? 1e9 : this.n / SR - at)), at, gain, pan); return this; }
  // wavetable tone. env(t) is read every 64 samples; mod(t) (optional) = pitch factor, also slow
  osc(at, dur, f, table, gain, pan, env, mod) {
    const { n, L, R, stereo, loop } = this; let N = Math.floor(dur * SR), p = Math.round(at * SR); if (loop) { p %= n; if (p < 0) p += n; } else N = Math.min(N, n - p); const a = (pan + 1) * Math.PI / 4, gl = gain * (stereo ? Math.cos(a) * 1.414 : 1), gr = gain * Math.sin(a) * 1.414;
    let ph = rnd() * WT, e = env(0), inc = f * WT / SR; for (let i = 0; i < N; i += 64) { const e1 = env((i + 64) / SR), de = (e1 - e) / 64, M = Math.min(N, i + 64); if (mod) inc = f * mod(i / SR) * WT / SR;
      for (let j = i; j < M; j++) { const k = ph | 0, x = table[k] + (table[k + 1] - table[k]) * (ph - k), y = x * e; e += de; ph += inc; if (ph >= WT) ph -= WT; L[p] += y * gl; if (stereo) R[p] += y * gr; if (++p === n) p = 0; } e = e1; }
    return this;
  }
  each(fn) { const { L, R, n, stereo } = this; for (let i = 0; i < n; i++) { L[i] = fn(L[i], i, 0); if (stereo) R[i] = fn(R[i], i, 1); } return this; }
  gain(g) { return this.each(x => x * g); }
  drive(d, out = 1) { const k = out / Math.tanh(d); return this.each(x => Math.tanh(x * d) * k); }
  mix(o, g = 1) { for (let i = 0; i < this.n; i++) { this.L[i] += o.L[i % o.n] * g; if (this.stereo) this.R[i] += o.R[i % o.n] * g; } return this; }
  rms() { let s = 0; for (let i = 0; i < this.n; i++) s += this.L[i] ** 2 + this.R[i] ** 2; return Math.sqrt(s / this.n / 2); }
  peak() { let p = 0; for (let i = 0; i < this.n; i++) p = Math.max(p, Math.abs(this.L[i]), Math.abs(this.R[i])); return p; }
  norm(peak) { const p = this.peak(); return p > 0 ? this.gain(peak / p) : this; }
  // brings the average to `rms` and rounds off whatever still sticks out above `top`: for percussive stems, whose peaks say nothing about how loud they are
  level(rms, top = .95) { const p = this.rms(); if (p > 0) this.gain(rms / p); if (this.peak() > top) { const k = top * .6, w = top - k; this.each(x => { const a = Math.abs(x); return a <= k ? x : Math.sign(x) * (k + w * Math.tanh((a - k) / w)); }); } return this; }
  filter(type, fc, q = .707) { for (const b of this.stereo ? [this.L, this.R] : [this.L]) { const f = svf(q); const fx = typeof fc === 'function'; if (!fx) f.set(fc); for (let pass = this.loop ? 0 : 1; pass < 2; pass++) for (let i = pass ? 0 : Math.max(0, this.n - 8000); i < this.n; i++) { if (fx && !(i & 31)) f.set(fc(i / SR)); const y = f[type](b[i]); if (pass) b[i] = y; } } return this; }
  shelf(fc, db) { const a = 1 - Math.exp(-TAU * fc / SR), g = 10 ** (db / 20) - 1; for (const b of this.stereo ? [this.L, this.R] : [this.L]) { let z = this.loop ? b[this.n - 1] : 0; for (let i = 0; i < this.n; i++) { z += (b[i] - z) * a; b[i] += (b[i] - z) * g; } } return this; }
  // stereo ping-pong delay, wraps with the loop
  delay(time, fb, mix, damp = 3500) { const { n, L, R } = this, d = Math.round(time * SR), dl = new Float32Array(d), dr = new Float32Array(d), a = 1 - Math.exp(-TAU * damp / SR); let zl = 0, zr = 0; for (let pass = this.loop ? 0 : 1; pass < 2; pass++) for (let i = 0, k = 0; i < n; i++) { const wl = dl[k], wr = dr[k]; zl += (wr * fb - zl) * a; zr += (wl * fb - zr) * a; dl[k] = (L[i] + R[i]) * .5 + zl; dr[k] = zr; if (pass) { L[i] += wl * mix; R[i] += wr * mix; } if (++k === d) k = 0; } return this; }
  // 8-line feedback delay network. Runs at half the rate (a room is dark anyway: `damp`), so it costs half; the wet signal is drawn straight between its points
  reverb({ mix = .25, decay = 1.6, damp = 5000, pre = .015, low = 180, size = 1, wet = false } = {}) {
    const { n, L, R, loop, stereo } = this, H = SR / 2, len = [1117, 1373, 1619, 1867, 2153, 2437, 2749, 3067].map(x => Math.round(x * size * H / 44100) | 1), ln = len.map(x => new Float32Array(x)), ix = new Int32Array(8), z = new Float64Array(8), g = len.map(x => 10 ** (-3 * x / H / decay)), a = 1 - Math.exp(-TAU * Math.min(damp, 7400) / H), hp = 1 - Math.exp(-TAU * low / H), pd = Math.max(1, Math.round(pre * H)), pb = new Float32Array(pd); let pk = 0, hl = 0, hr = 0, ol = 0, or = 0; const s = new Float64Array(8), m = n - n % 2, dry = wet ? 0 : 1;
    for (let pass = loop ? 0 : 1; pass < 2; pass++) for (let i = pass ? 0 : Math.max(0, m - 2 * Math.round(decay * H * 1.2)); i < m; i += 2) {
      const xi = pb[pk]; pb[pk] = stereo ? (L[i] + R[i] + L[i + 1] + R[i + 1]) * .25 : (L[i] + L[i + 1]) * .5; if (++pk === pd) pk = 0; let sum = 0; for (let k = 0; k < 8; k++) { z[k] += (ln[k][ix[k]] - z[k]) * a; s[k] = z[k] * g[k]; sum += s[k]; } sum *= .25;
      for (let k = 0; k < 8; k++) { ln[k][ix[k]] = s[k] - sum + (k & 1 ? -xi : xi); if (++ix[k] === len[k]) ix[k] = 0; }
      let wl = (s[0] - s[2] + s[4] - s[6]) * .5, wr = (s[1] - s[3] + s[5] - s[7]) * .5; hl += (wl - hl) * hp; hr += (wr - hr) * hp; wl = (wl - hl) * mix; wr = (wr - hr) * mix; if (pass) { L[i] = L[i] * dry + (ol + wl) * .5; L[i + 1] = L[i + 1] * dry + wl; if (stereo) { R[i] = R[i] * dry + (or + wr) * .5; R[i + 1] = R[i + 1] * dry + wr; } } ol = wl; or = wr;
    } return this;
  }
  chorus(depth = .0022, rate = .35, mix = .5, base = .011) { const { n, L, R } = this; const w = Math.max(1, Math.round(rate * n / SR)) / n; for (const [b, ph] of [[L, 0], [R, .25]]) { const src = b.slice(); for (let i = 0; i < n; i++) { const d = (base + depth * Math.sin(TAU * (i * w + ph))) * SR; let p = i - d; if (p < 0) p += n; const k = p | 0, f = p - k; b[i] = src[i] * (1 - mix * .5) + (src[k] * (1 - f) + src[(k + 1) % n] * f) * mix; } if (!this.stereo) break; } return this; }
  fade(a = .002, r = .01) { const A = a * SR | 0, N = r * SR | 0; for (const b of this.stereo ? [this.L, this.R] : [this.L]) { for (let i = 0; i < A; i++) b[i] *= i / A; for (let i = 0; i < N; i++) b[this.n - 1 - i] *= i / N; } return this; }
  // one channel is enough: half the memory. audio.js gives it its place on the stage (PAN in mixer.js)
  mono() { if (this.stereo) { for (let i = 0; i < this.n; i++) this.L[i] = (this.L[i] + this.R[i]) * .5; this.R = this.L; this.stereo = false; } return this; }
  // dark material (sub bass, pads) is kept at half the sample rate: half the memory. The browser brings it back
  halve() { const h = this.n >> 1; for (const k of this.stereo ? ['L', 'R'] : ['L']) { const b = this[k], o = new Float32Array(h), f = svf(.54), g = svf(1.31); f.set(SR * .208); g.set(SR * .208); const run = i => g.lp(f.lp(b[i])); for (let i = this.loop ? this.n - 2000 : this.n; i < this.n; i++) run(i); for (let i = 0; i < h; i++) { o[i] = run(i * 2); run(i * 2 + 1); } this[k] = o; } if (!this.stereo) this.R = this.L; this.n = h; this.rate = SR / 2; return this; }
}
export const shot = (sec, stereo = true) => new Track(sec, stereo, false);

// zero-delay state-variable filter (Simper)
export function svf(q = .707) {
  let a1 = 0, a2 = 0, a3 = 0, k = 1 / q, i1 = 0, i2 = 0, v1 = 0, v2 = 0; const run = x => { const v3 = x - i2; v1 = a1 * i1 + a2 * v3; v2 = i2 + a2 * i1 + a3 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2; };
  return { set(fc, Q) { if (Q) k = 1 / Q; const g = Math.tan(Math.PI * Math.min(fc, SR * .45) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }, lp(x) { run(x); return v2; }, bp(x) { run(x); return v1 * k; }, hp(x) { run(x); return x - k * v1 - v2; } };
}
export const pink = () => { let a = 0, b = 0, c = 0; return () => { const w = nz(); a = .997 * a + w * .029591; b = .985 * b + w * .032534; c = .95 * c + w * .048056; return (a + b + c + w * .05) * 2.4; }; };
export const brown = () => { let a = 0; return () => { a = a * .998 + nz() * .045; return a; }; };

// --- wavetables: amplitudes of the harmonics 1, 2, 3 .. -------------------------------------------------------------------------------------
const WT = 2048;
export function wave(amps) { const t = new Float32Array(WT + 1); let top = 0; for (let k = 0; k < amps.length; k++) if (amps[k]) { const ph = k * k * 2.4; for (let i = 0; i < WT; i++) t[i] += amps[k] * Math.sin(TAU * (k + 1) * i / WT + ph); } for (const v of t) top = Math.max(top, Math.abs(v)); for (let i = 0; i < WT; i++) t[i] /= top || 1; t[WT] = t[0]; return t; }
export const SINE = wave([1]);
// saw-like table that stops before the limit of hearing for the pitch f, darkened above `fc`
export const sawTable = (f, fc = 3000, slope = 2) => wave(Array.from({ length: Math.min(80, Math.floor(15000 / f)) }, (_, k) => 1 / (k + 1) / Math.sqrt(1 + ((k + 1) * f / fc) ** (2 * slope))));

// --- notes ----------------------------------------------------------------------------------------------------------------------------------
export function ring(f, a, d, dur) { const N = Math.max(2, Math.floor(dur * SR)), b = new Float32Array(N), w = TAU * f / SR, r = Math.exp(-d / SR), c = 2 * r * Math.cos(w), q = r * r; let y1 = a * r * Math.sin(w), y2 = 0; b[1] = y1; for (let i = 2; i < N; i++) { const y = c * y1 - q * y2; y2 = y1; y1 = y; b[i] = y; } return b; }
// filtered burst of noise. fc(t) or number, env(t)
export function burst(dur, type, fc, q, env) { const N = Math.floor(dur * SR), b = new Float32Array(N), f = svf(q), fx = typeof fc === 'function'; if (!fx) f.set(fc); for (let i = 0; i < N; i++) { const t = i / SR; if (fx && !(i & 15)) f.set(fc(t)); b[i] = f[type](nz()) * env(t); } return b; }
export const sum = (a, b, g = 1, at = 0) => { const p = Math.round(at * SR), o = a.length >= b.length + p ? a : new Float32Array(b.length + p); if (o !== a) o.set(a); for (let i = 0; i < b.length; i++) o[i + p] += b[i] * g; return o; };
export const peak = b => { let p = 0; for (let i = 0; i < b.length; i++) { const a = Math.abs(b[i]); if (a > p) p = a; } return p; };
export const scale = (b, g) => { for (let i = 0; i < b.length; i++) b[i] *= g; return b; };
export const normal = (b, p = 1) => scale(b, p / (peak(b) || 1));
// resonances of a body: the direct sound times `dry` plus band-passes [Hz, Q, strength]
export function body(b, modes, dry = 1) { const f = modes.map(([fc, q]) => { const s = svf(q); s.set(fc); return s; }), g = modes.map(m => m[2]), o = new Float32Array(b.length); for (let i = 0; i < b.length; i++) { const x = b[i]; let y = x * dry; for (let k = 0; k < f.length; k++) y += f[k].bp(x) * g[k]; o[i] = y; } return o; }

// Waveguide string. f: Hz, dur: s
//   at     where it is plucked, as a part of its length from the bridge: harmonics 1/at, 2/at .. are missing (.05 metallic, .3 round)      soft   Hz, how broad the plectrum or finger is
//   ring   seconds until the fundamental has lost 60 dB       high   the same for the partials around 4 kHz: this is what separates silk (.12) from steel (1)
//   buzz   samples: the string wraps round the curved bridge at every swing (sawari). Harmonics are born again and again: the snarl of a shamisen's thick string
//   bend(t)   pitch in semitones over time (pressing the string behind the bridge, sliding, vibrato)       rough  share of noise in the pluck
export function string(f, dur, { at = .12, soft = 5000, ring: t0 = 2, high = .3, buzz = 0, bend = null, rough = .05 } = {}) {
  const N = Math.floor(dur * SR), out = new Float32Array(N), P = SR / f, G0 = 10 ** (-3 / (f * t0)), R = Math.min(.9999, 10 ** (-3 / (f * high)) / G0), c = Math.cos(TAU * 4000 / SR), R2 = R * R, q = (1 - R2 * c), a = (q - Math.sqrt(Math.max(0, q * q - (1 - R2) ** 2))) / (1 - R2), lag = a / (1 - a);
  const size = 1 << Math.ceil(Math.log2(P * 1.3 + 16)), mask = size - 1, d = new Float32Array(size), M = Math.round(P), k = 1 - Math.exp(-TAU * soft / SR); let z = 0, z2 = 0, m = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < M; i++) { const x = (i / M < at ? 1 - at : -at) + nz() * rough; z += (x - z) * k; z2 += (z - z2) * k; if (pass) { d[i] = z2; m += z2 / M; } } for (let i = 0; i < M; i++) d[i] -= m;
  buzz *= SR / 44100; let w = M, lp = 0, y0 = 0, del = P - lag, dc = 0;
  for (let i = 0; i < N; i++) {
    if (bend && !(i & 15)) del = P * 2 ** (-bend(i / SR) / 12) - lag;
    let r = w - del + (buzz && y0 > 0 ? buzz * y0 : 0), b = Math.floor(r), x = r - b; if (b > w - 3) { b = w - 3; x = 0; } const A = d[(b - 1) & mask], B = d[b & mask], C = d[(b + 1) & mask], D = d[(b + 2) & mask];      // cubic between the samples: linear would swallow the brilliance of high notes
    const c1 = .5 * (C - A), c3 = 1.5 * (B - C) + .5 * (D - A), c2 = A - B + c1 - c3; y0 = ((c3 * x + c2) * x + c1) * x + B; lp += (y0 - lp) * (1 - a); dc += (lp - dc) * .0004; d[w & mask] = (lp - dc) * G0; w++; out[i] = y0;
  }
  return out;
}
