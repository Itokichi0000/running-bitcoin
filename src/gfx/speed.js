// How fast is the graphics card? A stopwatch around a known amount of arithmetic, about 100 ms, never more than about 250 (plus the compiler of the driver).
//   flopsOf(samples)       pure: [[draws, ms], ...] -> GFLOPS, 0 = cannot tell. Checked with the raw numbers of real Safari in tests/scale.test.mjs
//   speedTest(run)         which loads to try: run(n) draws n times and resolves to the milliseconds until the card has finished
//   gpuFlops(gl)           both on a real context. gpuFlops.raw = the samples, for tools/phone.mjs
// What makes a short test lie, always in the same direction (too slow): a card at rest needs some ten ms of load before it raises its clock; Safari's clock ticks in whole ms; a fence is only seen from the next
// task on and through another process. The first version stopped after 8 ms and gave 215 to 268 for a card of 2100. So: one draw is a large piece of work, the load grows until a run takes 28 ms, that run is repeated
// until it gets no faster, and what counts is not a time but the difference between two loads: everything that is the same in both falls out.
const N = 512, STEPS = 64, WORK = N * N * STEPS * 4 * 16 / 1e9, GOAL = 28;      // GFLOP of one draw: 4 rounds per step, each two vec4 multiply-adds

export function flopsOf(samples, work = WORK) {
  const best = new Map(); for (const [n, ms] of samples) if (ms >= 0 && !(best.get(n) <= ms)) best.set(n, ms);      // noise, a low clock, a late fence: all of them only add time, so the shortest run of each size is the true one
  const n1 = Math.max(0, ...best.keys()), t1 = best.get(n1) ?? 0; if (!n1 || t1 < 12) return 0;                     // too short for a clock of 1 ms
  let k = 0, low = t1; const some = [...best.keys()].some(n => n && n < n1 * .75); for (const [n, t] of best) { if (n < n1 * .75 && (n || !some)) k = Math.max(k, (t1 - t) / (n1 - n)); if (n <= n1 / 3) low = Math.min(low, t); }      // ms per draw: a smaller run may have caught the card asleep, that makes the difference too small. The slowest pair is the honest one. No draws at all only count where one draw is the whole test: that run ends without the usual delay
  return k && low < t1 * .6 ? Math.round(work / k * 1000) : 0;      // hardly longer for three times the work: something else was measured (a fence that waits for the display, a clock of 100 ms)
}

export async function speedTest(run, cap = 250) {
  const S = []; let spent = 0; const go = async n => { const ms = await run(n); spent += Math.max(0, ms); S.push([n, ms]); return ms; };
  await run(1); await go(0); let n = 1, t = 0;                                   // the very first draw waits for the compiler
  for (;;) { t = await go(n); if (t >= GOAL * .85 || n >= 8192 || spent > cap * .6) break; n = Math.min(8192, Math.ceil(n * (t < 3.5 ? 8 : Math.max(1.3, GOAL / t)))); }
  // the same again, with a smaller run in between, until it gets no faster. A card that has woken up in the meantime gets more to do
  for (let i = 0; i < 5 && t > 0 && spent + t * 1.3 < cap; i++) { await go(n < 4 ? n >> 1 : n >> 2); const b = await go(n), done = b > t * .92; t = Math.min(t, b); if (done && i) break; if (t < GOAL * .6) { n = Math.min(8192, Math.ceil(n * GOAL / Math.max(t, 1))); if (spent + GOAL * 1.3 > cap) break; t = await go(n); } }
  return S;
}

// The triangles are blended: Apple, Adreno and Mali throw away what a later opaque triangle covers, and would measure a hundred times their speed.
// The end is seen through a fence: finish() does not wait in Chrome, and readPixels() leaves a warning in the console.
export async function gpuFlops(gl) {
  gpuFlops.raw = [];
  try {
    const now = () => performance.now(); let tick = 1e9; for (let k = 0; k < 4; k++) { const a0 = now(); let d = 0; for (let i = 0; i < 3e5 && !d; i++) d = now() - a0; if (!d) return 0; tick = Math.min(tick, d); } if (tick > 3) return 0;      // a browser that hides the time (steps of 16 or 100 ms). Four tries: a busy processor makes one step look long
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2(gl_VertexID&1, gl_VertexID>>1)*4.-1.; gl_Position = vec4(p, 0., 1.); }'),
      b = sh(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; uniform vec4 k; out vec4 o; void main(){ vec4 v = gl_FragCoord.xyxy*k, w = v.yzwx; for (int i=0;i<${STEPS};i++){ ${'v = v*w+k; w = w*v.wxyz-k; '.repeat(4)}} o = clamp(v+w, 0., 1.); }`);
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); const t = gl.createTexture(), f = gl.createFramebuffer(), va = gl.createVertexArray(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindVertexArray(va); gl.useProgram(p); gl.viewport(0, 0, N, N); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform4f(gl.getUniformLocation(p, 'k'), .0011, .0007, .0013, .0009);
    const ch = new MessageChannel(), run = n => new Promise(res => { const t0 = now(); for (let i = 0; i < n; i++) gl.drawArrays(gl.TRIANGLES, 0, 3); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); ch.port1.onmessage = () => { if (s && !gl.isContextLost() && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED && now() - t0 < 400) return ch.port2.postMessage(0); if (s) gl.deleteSync(s); res(now() - t0); }; ch.port2.postMessage(0); });
    const S = gpuFlops.raw = await speedTest(run); ch.port1.close();
    gl.disable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ZERO); gl.bindVertexArray(null); gl.useProgram(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.deleteFramebuffer(f); gl.deleteTexture(t); gl.deleteVertexArray(va); gl.deleteProgram(p); gl.deleteShader(a); gl.deleteShader(b);
    return gl.isContextLost() ? 0 : flopsOf(S);
  } catch { return 0; }
}
