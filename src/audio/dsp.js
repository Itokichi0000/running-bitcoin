// Tiny offline DSP kit: everything the game plays is synthesised into Float32Arrays at start-up (no samples shipped).
// Pure JS without browser APIs, so it runs in a worker and can be checked from Node.
export const SR = 44100, TAU = Math.PI * 2;
export const hz = m => 440 * 2 ** ((m - 69) / 12);
let seed = 1; export const reseed = s => { seed = s | 0 || 1; }; export const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647; export const nz = () => rnd() * 2 - 1;
const blep = (t, d) => t < d ? (t /= d, t + t - t * t - 1) : t > 1 - d ? (t = (t - 1) / d, t * t + t + t + 1) : 0;

export class Track {
  constructor(sec, stereo = true) { this.n = Math.round(sec * SR); this.L = new Float32Array(this.n); this.R = stereo ? new Float32Array(this.n) : this.L; this.stereo = stereo; }
  // fn(t, i) -> sample. Wraps around the end, so note tails of a loop land on its beginning. pan -1..1
  voice(at, dur, gain, pan, fn) {
    const { n, L, R, stereo } = this, N = Math.floor(dur * SR); let p = Math.round(at * SR) % n; if (p < 0) p += n; const a = (pan + 1) * Math.PI / 4, gl = gain * Math.cos(a) * 1.414, gr = gain * Math.sin(a) * 1.414;
    if (stereo) for (let i = 0; i < N; i++) { const y = fn(i / SR, i); L[p] += y * gl; R[p] += y * gr; if (++p === n) p = 0; } else for (let i = 0; i < N; i++) { L[p] += fn(i / SR, i) * gain; if (++p === n) p = 0; }
    return this;
  }
  each(fn) { const { L, R, n, stereo } = this; for (let i = 0; i < n; i++) { L[i] = fn(L[i], i, 0); if (stereo) R[i] = fn(R[i], i, 1); } return this; }
  gain(g) { return this.each(x => x * g); }
  drive(d, out = 1) { const k = out / Math.tanh(d); return this.each(x => Math.tanh(x * d) * k); }
  mix(o, g = 1) { for (let i = 0; i < this.n; i++) { this.L[i] += o.L[i % o.n] * g; if (this.stereo) this.R[i] += o.R[i % o.n] * g; } return this; }
  rms() { let s = 0; for (let i = 0; i < this.n; i++) s += this.L[i] ** 2 + this.R[i] ** 2; return Math.sqrt(s / this.n / 2); }
  peak() { let p = 0; for (let i = 0; i < this.n; i++) p = Math.max(p, Math.abs(this.L[i]), Math.abs(this.R[i])); return p; }
  norm(peak) { const p = this.peak(); return p > 0 ? this.gain(peak / p) : this; }
  level(rms) { const p = this.rms(); return p > 0 ? this.gain(rms / p) : this; }
  filter(type, fc, q = .707, loop = true) { for (const b of this.stereo ? [this.L, this.R] : [this.L]) { const f = svf(q); const fx = typeof fc === 'function'; if (!fx) f.set(fc); for (let pass = loop ? 0 : 1; pass < 2; pass++) for (let i = pass ? 0 : Math.max(0, this.n - 8000); i < this.n; i++) { if (fx && !(i & 31)) f.set(fc(i / SR)); const y = f[type](b[i]); if (pass) b[i] = y; } } return this; }
  shelf(fc, db) { const a = 1 - Math.exp(-TAU * fc / SR), g = 10 ** (db / 20) - 1; for (const b of this.stereo ? [this.L, this.R] : [this.L]) { let z = b[this.n - 1]; for (let i = 0; i < this.n; i++) { z += (b[i] - z) * a; b[i] += (b[i] - z) * g; } } return this; }
  // stereo ping-pong delay, wraps with the loop
  delay(time, fb, mix, damp = 3500) { const { n, L, R } = this, d = Math.round(time * SR), dl = new Float32Array(d), dr = new Float32Array(d), a = 1 - Math.exp(-TAU * damp / SR); let zl = 0, zr = 0; for (let pass = 0; pass < 2; pass++) for (let i = 0, k = 0; i < n; i++) { const wl = dl[k], wr = dr[k]; zl += (wr * fb - zl) * a; zr += (wl * fb - zr) * a; dl[k] = (L[i] + R[i]) * .5 + zl; dr[k] = zr; if (pass) { L[i] += wl * mix; R[i] += wr * mix; } if (++k === d) k = 0; } return this; }
  // 8-line feedback delay network
  reverb({ mix = .25, decay = 1.6, damp = 5000, pre = .015, low = 180, size = 1, wet = false, loop = true } = {}) {
    const { n, L, R } = this, len = [1117, 1373, 1619, 1867, 2153, 2437, 2749, 3067].map(x => Math.round(x * size) | 1), ln = len.map(x => new Float32Array(x)), ix = new Int32Array(8), z = new Float64Array(8), g = len.map(x => 10 ** (-3 * x / SR / decay)), a = 1 - Math.exp(-TAU * damp / SR), hp = 1 - Math.exp(-TAU * low / SR), pd = Math.max(1, Math.round(pre * SR)), pb = new Float32Array(pd); let pk = 0, hl = 0, hr = 0; const s = new Float64Array(8);
    for (let pass = loop ? 0 : 1; pass < 2; pass++) for (let i = pass ? 0 : Math.max(0, n - Math.round(decay * SR * 1.2)); i < n; i++) {
      const xi = pb[pk]; pb[pk] = (L[i] + (this.stereo ? R[i] : L[i])) * .5; if (++pk === pd) pk = 0; let sum = 0; for (let k = 0; k < 8; k++) { z[k] += (ln[k][ix[k]] - z[k]) * a; s[k] = z[k] * g[k]; sum += s[k]; } sum *= .25;
      for (let k = 0; k < 8; k++) { ln[k][ix[k]] = s[k] - sum + (k & 1 ? -xi : xi); if (++ix[k] === len[k]) ix[k] = 0; }
      let wl = (s[0] - s[2] + s[4] - s[6]) * .5, wr = (s[1] - s[3] + s[5] - s[7]) * .5; hl += (wl - hl) * hp; hr += (wr - hr) * hp; wl -= hl; wr -= hr; if (pass) { L[i] = (wet ? 0 : L[i]) + wl * mix; if (this.stereo) R[i] = (wet ? 0 : R[i]) + wr * mix; }
    } return this;
  }
  chorus(depth = .0022, rate = .35, mix = .5, base = .011) { const { n, L, R } = this; const w = Math.max(1, Math.round(rate * n / SR)) / n; for (const [b, ph] of [[L, 0], [R, .25]]) { const src = b.slice(); for (let i = 0; i < n; i++) { const d = (base + depth * Math.sin(TAU * (i * w + ph))) * SR; let p = i - d; if (p < 0) p += n; const k = p | 0, f = p - k; b[i] = src[i] * (1 - mix * .5) + (src[k] * (1 - f) + src[(k + 1) % n] * f) * mix; } if (!this.stereo) break; } return this; }
  fade(a = .002, r = .01) { const A = a * SR | 0, N = r * SR | 0; for (const b of this.stereo ? [this.L, this.R] : [this.L]) { for (let i = 0; i < A; i++) b[i] *= i / A; for (let i = 0; i < N; i++) b[this.n - 1 - i] *= i / N; } return this; }
}

// zero-delay state-variable filter (Simper)
export function svf(q = .707) {
  let a1 = 0, a2 = 0, a3 = 0, k = 1 / q, i1 = 0, i2 = 0, v1 = 0, v2 = 0; const run = x => { const v3 = x - i2; v1 = a1 * i1 + a2 * v3; v2 = i2 + a2 * i1 + a3 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2; };
  return { set(fc, Q) { if (Q) k = 1 / Q; const g = Math.tan(Math.PI * Math.min(fc, SR * .45) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }, lp(x) { run(x); return v2; }, bp(x) { run(x); return v1 * k; }, hp(x) { run(x); return x - k * v1 - v2; } };
}
export const saw = (f, ph = rnd()) => { let p = ph; const d = f / SR; return (m = 1) => { const dd = d * m; const y = 2 * p - 1 - blep(p, dd); p += dd; if (p >= 1) p -= 1; return y; }; };
export const sqr = (f, ph = rnd(), w = .5) => { let p = ph; const d = f / SR; return (m = 1) => { const dd = d * m; let q = p + 1 - w; if (q >= 1) q -= 1; const y = (p < w ? 1 : -1) + blep(p, dd) - blep(q, dd); p += dd; if (p >= 1) p -= 1; return y; }; };
export const ar = (t, a, d, r) => t < a ? t / a : t < d ? 1 : Math.max(0, 1 - (t - d) / r);                   // gate envelope
export const pink = () => { let a = 0, b = 0, c = 0; return () => { const w = nz(); a = .997 * a + w * .029591; b = .985 * b + w * .032534; c = .95 * c + w * .048056; return (a + b + c + w * .05) * 2.4; }; };
export const brown = () => { let a = 0; return () => { a = a * .998 + nz() * .045; return a; }; };
// plucked string
export function pluck(f, bright = .5, damp = .996) { const N = Math.max(2, Math.floor(SR / f - .5)), b = new Float32Array(N); let z = 0; for (let i = 0; i < N; i++) { z += (nz() - z) * (.25 + .75 * bright); b[i] = z; } let k = 0, last = 0; const fr = SR / f - .5 - N; return () => { const nx = (k + 1) % N; const y = b[k] * (1 - fr) + b[nx] * fr; const v = (y + last) * .5 * damp; last = y; b[k] = v; k = nx; return y; }; }
