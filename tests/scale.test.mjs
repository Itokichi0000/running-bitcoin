// Start quality and dynamic resolution on simulated machines: node tests/scale.test.mjs
import { AutoScale, guessTier, periodOf } from '../src/gfx/quality.js'; let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m); };

// --- start tier ---------------------------------------------------------------------------------------------------------
for (const [want, o] of [
  ['high', { name: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)', memory: 8, cores: 12, flops: 6000 }], ['high', { name: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 6GB Direct3D11 vs_5_0 ps_5_0, D3D11)', memory: 8, cores: 8, flops: 2200 }], ['high', { name: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', memory: 8, cores: 8, flops: 1600 }],
  ['high', { name: 'Apple GPU', cores: 8, flops: 1500 }], ['high', { name: 'ANGLE (Intel, Intel(R) Arc(TM) A750 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', memory: 8, cores: 12, flops: 5000 }], ['medium', { name: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', memory: 8, cores: 8, flops: 800 }], ['medium', { name: 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)', memory: 8, cores: 8, flops: 210 }],
  ['low', { name: 'ANGLE (Intel, Intel(R) HD Graphics 4000 Direct3D11 vs_5_0 ps_5_0, D3D11)', memory: 4, cores: 4, flops: 110 }], ['medium', { name: 'ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', memory: 8, cores: 12, flops: 900 }], ['medium', { name: 'ANGLE (NVIDIA, NVIDIA GeForce MX150 Direct3D11 vs_5_0 ps_5_0, D3D11)', memory: 8, cores: 8, flops: 600 }], ['medium', { name: 'some new card', memory: 8, cores: 8, flops: 400 }],
  ['medium', { name: 'NVIDIA GeForce RTX 3060', memory: 4, cores: 8, flops: 6000 }], ['low', { name: 'Apple GPU', phone: true, cores: 6 }], ['low', { name: 'Adreno (TM) 740', phone: true, memory: 8, cores: 8 }], ['low', { name: 'Mali-G57', tablet: true, memory: 4, cores: 8, flops: 150 }], ['medium', { name: 'Apple GPU', tablet: true, cores: 8, flops: 1500 }], ['low', { name: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)', cores: 4 }], ['low', { name: 'NVIDIA', maxTex: 4096 }],
]) ok(guessTier(o) === want, `start ${want.padEnd(6)} ${o.phone ? 'phone  ' : o.tablet ? 'tablet ' : ''}${o.name.slice(0, 70)}${o.flops ? ` ${o.flops} GFLOPS` : ''}${o.memory ? ` ${o.memory} GB` : ''}`);

// --- refresh rate -------------------------------------------------------------------------------------------------------
const rng = (s => () => ((s = Math.imul(s ^ s >>> 15, s | 1) + 0x6d2b79f5 | 0), ((s ^ s >>> 14) >>> 0) / 4294967296))(7); const jit = (hz, n, miss = 0) => Array.from({ length: n }, () => (1 + (rng() < miss ? 1 + Math.floor(rng() * 3) : 0)) / hz + (rng() - .5) * .0008);
for (const hz of [30, 40, 60, 90, 120, 144]) { const p = periodOf(jit(hz, 16, .1)); ok(Math.abs(1 / p - hz) < hz * .06, `display ${hz} Hz measured as ${(1 / p).toFixed(1)}`); } ok(Math.abs(1 / periodOf(jit(60, 16, .45)) - 60) < 4, 'busy start on 60 Hz is not taken for a 30 Hz display'); ok(periodOf(Array.from({ length: 10 }, () => .02 + rng() * .06)) === 0, 'noise is not a refresh rate');

// --- dynamic resolution -------------------------------------------------------------------------------------------------
// a machine: display rate, milliseconds per frame that do not depend on pixels, milliseconds of the full picture, cost factor of the lite levels. Frames wait for the display.
function sim({ hz, cpu = 3, gpu, known = true, sec = 60, mirror = .12, change = null, noise = .06 }) {
  const ctx = { dynScale: 1, pipeline: { lite: 0 }, sets: 0, resize() { this.sets++; } }, a = new AutoScale(ctx, { period: known ? 1 / hz : 0 }); let t = 0, first = 0, m = { hz, cpu, gpu }, log = [], carry = 0;
  while (t < sec) { if (change && t > change.at) Object.assign(m, change); const L = ctx.pipeline.lite, load = Math.max(m.cpu * (L ? .8 : 1), m.gpu * ctx.dynScale ** 2 * (1 - (L > 0 ? mirror : 0) - (L > 1 ? .1 : 0)) + 1) / 1000 * (1 + (rng() - .5) * noise); carry += load; let k = Math.max(1, Math.ceil(carry * m.hz - .02)); const dt = k / m.hz + (rng() - .5) * .0006; carry = Math.max(0, carry - k / m.hz); if (load < 1 / m.hz) carry = 0; t += dt; a.tick(dt); log.push([t, ctx.dynScale, dt, L]); if (!first && ctx.dynScale < 1) first = t; }
  const tail = log.filter(x => x[0] > sec * .6), fps = tail.length / (sec * .4); let flips = 0, dir = 0; for (let i = 1; i < log.length; i++) { const d = Math.sign(log[i][1] - log[i - 1][1]); if (d && dir && d !== dir) flips++; if (d) dir = d; } return { fps, first, scale: ctx.dynScale, lite: ctx.pipeline.lite, flips, sets: ctx.sets, goal: a.goal };
}
const show = r => `${r.fps.toFixed(0)} fps, scale ${r.scale.toFixed(2)}, lite ${r.lite}, first change after ${r.first.toFixed(1)} s, ${r.flips} turns, ${r.sets} resizes`;
for (const hz of [30, 40, 60, 90, 120, 144]) { let r = sim({ hz, gpu: 4 }); ok(r.scale === 1 && !r.lite && r.sets === 0 && r.fps > hz * .97, `${hz} Hz, fast card: stays at full size, ${show(r)}`); }
for (const hz of [30, 40, 60, 90, 120, 144]) { const g = 1000 / Math.min(hz, 60) * 1.7, r = sim({ hz, gpu: g }); ok(r.first < 1.1 && r.fps > Math.min(hz, 58) * .9 && r.flips <= 5 && r.scale > .5 && r.scale < .9, `${hz} Hz, card 1.7 x too slow: ${show(r)}`); }
{ const r = sim({ hz: 120, gpu: 14 }); ok(r.scale === 1 && r.fps > 57, `120 Hz, card good for 65: full size at 60 rather than a small picture at 120, ${show(r)}`); }
{ const r = sim({ hz: 30, gpu: 6, known: false }); ok(r.scale === 1 && !r.lite && r.fps > 29, `30 Hz display that was not recognised at the start: ${show(r)}`); }
{ const r = sim({ hz: 60, gpu: 6, change: { at: 10, hz: 30 } }); ok(r.scale === 1 && !r.lite && r.fps > 29, `battery saver switches to 30 Hz during play: ${show(r)}`); }
{ const r = sim({ hz: 60, gpu: 6, cpu: 19 }); ok(r.scale === 1 && r.lite === 1 && r.fps > 57 && r.flips <= 3, `slow processor: full picture, one effect less, ${show(r)}`); }
{ const r = sim({ hz: 60, gpu: 6, cpu: 28 }); ok(r.scale === 1 && r.fps > 29 && r.flips <= 3, `very slow processor: full picture at 30, ${show(r)}`); }
{ const r = sim({ hz: 60, gpu: 95 }); ok(r.scale <= .51 && r.lite > 0 && r.flips <= 3, `hopeless card: smallest size, ${show(r)}`); }
{ const r = sim({ hz: 60, gpu: 10, sec: 80, change: { at: 20, gpu: 24 } }); ok(r.fps > 54 && r.flips <= 5, `card gets hot after 20 s: ${show(r)}`); }
console.log(bad ? `${bad} FAILURES` : 'all good'); process.exit(bad ? 1 : 0);
