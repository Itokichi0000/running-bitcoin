// Quality tiers. Chosen automatically (GPU string / mobile), overridable with ?q=low|medium|high|ultra
//   scale / maxPixels : internal resolution     shadow : size of ONE cascade      surf/sign/sky/env/cube : texture sizes
//   ao     : ambient-occlusion slices per pixel (0 = off; 8 taps each, half res)
//   ssr    : screen-space reflection steps (0 = off, half res)
//   mirror : planar reflection of the train-roof plane, resolution relative to the internal one (0 = off): a second, clipped, low-res scene render
//   vol    : steps of the quarter-res sun-shaft march (0 = analytic haze only)
//   blur   : motion blur taps          bloom : pyramid levels          density : multiplier for people / cars / leaves
export const TIERS = {
  low:    { name: 'low',    scale: 0.62, maxPixels: 0.75e6, shadow: 1024, surf: 256, sign: 2048, sky: 2048, env: 64,  cube: 64,  ao: 0, ssr: 0,  mirror: 0,   vol: 0,  blur: 6,  bloom: 4, view: 520, density: 0.45 },
  medium: { name: 'medium', scale: 0.8,  maxPixels: 1.5e6,  shadow: 1536, surf: 512, sign: 4096, sky: 4096, env: 128, cube: 128, ao: 1, ssr: 16, mirror: .4, vol: 10, blur: 10,  bloom: 5, view: 660, density: 0.75 },
  high:   { name: 'high',   scale: 1.0,  maxPixels: 2.3e6,  shadow: 2048, surf: 512, sign: 4096, sky: 4096, env: 128, cube: 128, ao: 2, ssr: 24, mirror: .45,  vol: 16, blur: 12, bloom: 6, view: 760, density: 1 },
  ultra:  { name: 'ultra',  scale: 1.0,  maxPixels: 4.2e6,  shadow: 3072, surf: 1024,sign: 4096, sky: 4096, env: 128, cube: 256, ao: 3, ssr: 32, mirror: .5,  vol: 24, blur: 16, bloom: 6, view: 760, density: 1 },
};
const ORDER = ['low', 'medium', 'high', 'ultra'], lower = (a, b) => ORDER[Math.min(ORDER.indexOf(a), ORDER.indexOf(b))];

// Which tier to start with. Pure function of what the browser tells us, checked by tests/scale.test.mjs. A wrong guess is not fatal: AutoScale corrects the resolution within a second.
//   name: renderer string   phone / touch: device class   memory: GB (Chrome only, 0 = unknown)   cores   maxTex: MAX_TEXTURE_SIZE   flops: measured GFLOPS (0 = not measured)
export function guessTier({ name = '', phone = false, tablet = false, memory = 0, cores = 0, maxTex = 16384, flops = 0 }) {
  if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(name) || maxTex < 8192) return 'low'; if (phone) return 'low';                // phones: memory and heat are the limit, not the peak speed
  let t = 'high'; if (tablet) t = flops > 900 ? 'medium' : 'low';
  else if (/Intel|\bUHD\b|Iris|Adreno|Mali|PowerVR|Radeon\(TM\) Graphics|Radeon (Vega|Graphics)|\bMX ?\d{3}|GeForce (GT |8|9)|Quadro K/i.test(name) && !/\bArc\b/i.test(name)) t = 'medium';
  if (flops) t = lower(t, flops < 170 ? 'low' : flops < 700 ? 'medium' : 'high'); if ((memory && memory <= 4) || (cores && cores <= 2)) t = lower(t, 'medium'); if (memory && memory <= 2) t = 'low'; return t;
}
// Rough arithmetic speed of the graphics card in GFLOPS: a small target, a loop of multiply-adds, doubled until it takes long enough to be measured. 20 to 60 ms on a real card, never more than about 150.
// The end is seen through a fence: finish() does not wait in Chrome, and readPixels() leaves a warning in the console.
export async function gpuFlops(gl) {
  try {
    const N = 256, K = 64, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2(gl_VertexID&1, gl_VertexID>>1)*4.-1.; gl_Position = vec4(p, 0., 1.); }'),
      b = sh(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; uniform vec4 k; out vec4 o; void main(){ vec4 v = gl_FragCoord.xyxy*k, w = v.yzwx; for (int i=0;i<${K};i++){ v = v*w+k; w = w*v.wxyz-k; } o = clamp(v+w, 0., 1.); }`);
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); const t = gl.createTexture(), f = gl.createFramebuffer(), va = gl.createVertexArray(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindVertexArray(va); gl.useProgram(p); gl.viewport(0, 0, N, N); gl.uniform4f(gl.getUniformLocation(p, 'k'), .0011, .0007, .0013, .0009);
    const ch = new MessageChannel(), T0 = performance.now(), run = n => new Promise(res => { const t0 = performance.now(); for (let i = 0; i < n; i++) gl.drawArrays(gl.TRIANGLES, 0, 3); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); ch.port1.onmessage = () => { if (s && !gl.isContextLost() && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t0 < 100) return ch.port2.postMessage(0); if (s) gl.deleteSync(s); res(performance.now() - t0); }; ch.port2.postMessage(0); });
    await run(1); const base = Math.min(await run(0), await run(0), await run(0)); let n = 4, ms = 0; for (;;) { ms = await run(n) - base; if (ms > 8 || n >= 4096 || performance.now() - T0 > 110) break; n *= ms < 2 ? 4 : 2; } ch.port1.close();
    gl.bindVertexArray(null); gl.useProgram(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.deleteFramebuffer(f); gl.deleteTexture(t); gl.deleteVertexArray(va); gl.deleteProgram(p); gl.deleteShader(a); gl.deleteShader(b);
    return ms > 1.5 && !gl.isContextLost() ? Math.round(N * N * K * 16 * n / ms / 1e6) : 0;      // 0: too coarse a clock, nothing learnt
  } catch { return 0; }
}
export async function pickQuality(params, gl) {
  // every post effect can be switched from the url for profiling: ?ao=0&ssr=0&mirror=0&vol=0&blur=0&bloom=0
  const pick = t => { const q = { ...TIERS[t] }; for (const k of ['ao', 'ssr', 'mirror', 'vol', 'blur', 'bloom', 'scale']) if (params.has(k) && isFinite(+params.get(k))) q[k] = +params.get(k); return q; };
  if (TIERS[params.get('q')]) return pick(params.get('q'));
  const ext = gl.getExtension('WEBGL_debug_renderer_info'), nav = navigator, touch = nav.maxTouchPoints > 1, coarse = matchMedia('(pointer: coarse)').matches, side = Math.min(screen.width, screen.height);
  const small = /Android.*Mobile|iPhone|iPod|Windows Phone/i.test(nav.userAgent) || (coarse && touch && side < 600), slate = !small && (/Android|iPad/i.test(nav.userAgent) || (touch && /Mac/.test(nav.userAgent)));       // an iPad calls itself a Mac
  const info = { name: String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''), phone: small, tablet: slate, memory: nav.deviceMemory || 0, cores: nav.hardwareConcurrency || 0, maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE) }; if (!small && !/SwiftShader|llvmpipe|Software/i.test(info.name)) info.flops = await gpuFlops(gl);
  return Object.assign(pick(guessTier(info)), { guess: info });
}

// Refresh period of the display in seconds, measured while the page is idle (0 = could not tell). 30 Hz displays and battery savers exist, and they look exactly like a slow graphics card later on.
export function refreshPeriod(ms = 260, raf = f => requestAnimationFrame(f)) {
  return new Promise(res => { const d = []; let last = 0, t0 = 0, end = false; const fin = () => { if (end) return; end = true; res(periodOf(d)); }; const f = t => { if (end) return; if (last) d.push((t - last) / 1000); else t0 = t; last = t; if (d.length >= 24 || (t - t0 > ms && d.length >= 6)) fin(); else raf(f); }; raf(f); setTimeout(fin, ms * 3); });
}
// the shortest beat that shows up regularly; a slow one is only believed if nearly all frames agree on it
export function periodOf(d) {
  if (d.length < 5) return 0; const s = [...d].sort((a, b) => a - b), q = s[s.length >> 2], same = s.filter(x => Math.abs(x - q) < q * .12).length / s.length; if (q > 1 / 24 || q < 1 / 400) return 0; return q > 1 / 55 && same < .75 ? 0 : q;
}

// Keeps the frame time at the display's budget: tick(dt) once per animation frame. Reacts within half a second, then settles.
//   goal   what we aim for: the display's period, or the longest multiple of it that is still 58 fps or better (120 Hz: 60, 144 Hz: 72, 90 Hz: 90, 30 Hz: 30)
//   slow   a window of 12 frames is late      -> jump straight to the resolution that should fit (cost ~ pixels), not one step at a time
//   floor  still late at the lowest scale     -> drop whole effects (pipeline.lite 1, 2): helps where geometry or the CPU is the limit
//   stuck  the smaller picture is no faster   -> the limit is not the card: full picture again, first without the second scene render of the mirror. Faster now? Then it is the processor, stay there.
//                                                Not faster and a dead even beat: the display or a battery saver, everything on and that is the new goal
//   fast   everything on time for `hold` s    -> try 8 % more. If that turns out to be too much, go back and remember it as the ceiling;
//          every failed try doubles the waiting time (4 s .. 64 s), so the picture never pumps
export class AutoScale {
  constructor(ctx, { min = .5, period = 0 } = {}) { this.ctx = ctx; this.min = min; this.buf = new Float32Array(12); this.n = 0; this.best = period || 1 / 60; this.hold = 4; this.calm = 0; this.tried = false; this.ceil = 1; this.wait = 0; this.full = 0; this.fixed = 0; this.trial = 0; this.late = 0; ctx.dynScale ??= 1; }
  get goal() { return this.best * Math.max(1, Math.floor(1 / 58 / this.best + .02)); }
  _set(s) { s = Math.min(1, Math.max(this.min, s)); if (Math.abs(s - this.ctx.dynScale) < .01) return false; this.ctx.dynScale = s; this.ctx.resize(); this.wait = 6; return true; }   // the first frames after a resize allocate targets: do not judge them
  tick(dt) {
    if (dt > .2) { this.n = 0; return; }                                       // tab switch, breakpoint
    if (this.wait > 0) { this.wait--; return; } this.buf[this.n++] = dt; if (this.n < 12) return; this.n = 0;
    const b = this.buf; b.sort(); let mean = 0; for (let i = 0; i < 12; i++) mean += b[i] / 12; const med = b[6], even = b[9] - b[2] < med * .12; if (b[3] < this.best * .97) this.best = Math.max(1 / 360, b[3]);
    const goal = this.goal, t = Math.max(med, mean * .92), s = this.ctx.dynScale, P = this.ctx.pipeline;
    if (this.fixed) { if (t < this.fixed * 1.12) return; if (++this.late < 3) return; this.fixed = 0; }       // the processor is the limit: leave the picture alone until it gets clearly worse
    if (this.trial) { const was = this.trial; this.trial = 0; if (t < was * .93 || !even) { this.fixed = t; this.late = 0; } else { this.best = med; P.lite = 0; this.wait = 6; } return; }
    if (t > goal * 1.22) {
      this.calm = 0; if (this.tried) { this.ceil = s / 1.08; this.hold = Math.min(64, this.hold * 2); this.tried = false; this._set(this.ceil); return; } if (s > .99) this.full = t;
      if (s > this.min + .01) this._set(s * Math.min(.94, Math.max(.6, Math.sqrt(goal / t) * .98)));
      else if (this.full && t > this.full * .93) { this.trial = this.full; this.full = 0; P.lite = 1; this._set(1); }
      else if (P.lite < 2) { P.lite++; this.wait = 6; }
    } else if (t < goal * 1.1) {
      this.calm += mean * 12; if (this.tried && this.calm > 2.5) this.tried = false;       // the last raise held
      if (this.calm > this.hold && s < 1 && !P.lite) { if (s * 1.08 > this.ceil + .02 && this.calm < 60) return; this.ceil = 1; this.calm = 0; this.tried = this._set(s * 1.08); }
    }
  }
}
