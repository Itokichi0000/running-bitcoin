// Quality tiers. Chosen automatically (GPU string / mobile), overridable with ?q=low|medium|high|ultra
//   scale / maxPixels : internal resolution     shadow : size of ONE cascade      surf/sign/env/cube : texture sizes      sky : width of the sharp part of the day and sunset skies (the other three have two thirds of it)
//   ao     : ambient-occlusion slices per pixel (0 = off; 8 taps each, half res)
//   ssr    : screen-space reflection steps (0 = off, half res)
//   mirror : planar reflection of the water (y = 0), resolution relative to the internal one (0 = off): a second, clipped, low-res scene render
//   vol    : steps of the quarter-res sun-shaft march (0 = analytic haze only)
//   blur   : motion blur taps          bloom : pyramid levels          density : multiplier for people / boats / leaves          canvas : pixels of the canvas, the final pass runs at that size
export const TIERS = {
  low:    { name: 'low',    tiles: false, scale: 0.62, maxPixels: 0.75e6, shadow: 1024, surf: 256, sign: 2048, sky: 1600, env: 64,  cube: 64,  ao: 0, ssr: 0,  mirror: 0,   vol: 0,  blur: 6,  bloom: 4, view: 520, density: 0.45, canvas: 1.5e6 },
  medium: { name: 'medium', scale: 0.87, maxPixels: 1.5e6,  shadow: 1536, surf: 512, sign: 4096, sky: 3072, env: 128, cube: 128, ao: 1, ssr: 16, mirror: .4, vol: 10, blur: 10,  bloom: 5, view: 660, density: 0.75, canvas: 2.5e6 },
  high:   { name: 'high',   scale: 1.0,  maxPixels: 2.3e6,  shadow: 2048, surf: 512, sign: 4096, sky: 3584, env: 128, cube: 128, ao: 2, ssr: 24, mirror: .45,  vol: 16, blur: 12, bloom: 6, view: 760, density: 1, canvas: 4e6 },
  ultra:  { name: 'ultra',  scale: 1.0,  maxPixels: 4.2e6,  shadow: 3072, surf: 1024,sign: 4096, sky: 4096, env: 128, cube: 256, ao: 3, ssr: 32, mirror: .5,  vol: 24, blur: 16, bloom: 6, view: 760, density: 1, canvas: 8.3e6 },
};
const ORDER = ['low', 'medium', 'high', 'ultra'], lower = (a, b) => ORDER[Math.min(ORDER.indexOf(a), ORDER.indexOf(b))];

// Sizes for a window of w x h css pixels: [internal w, h, canvas w, h]. The pixel limit of the tier comes first and the dynamic scale is applied to what is left of it:
// the other way round the limit swallows the first steps on every HiDPI screen, and AutoScale believes that a smaller picture is no faster. The canvas (sharpening, bloom,
// grading) has a limit of its own, which goes down with the lite levels, but it never gets smaller than the picture that is drawn into it.
export function renderSize(w, h, ratio, q, dyn = 1, lite = 0) {
  const dpr = Math.min(ratio || 1, 2), s = Math.min(q.scale * dpr, Math.sqrt(q.maxPixels / (w * h))) * dyn, c = Math.max(s, Math.min(dpr, 1.5, Math.sqrt((q.canvas ?? 4e6) * [1, .75, .5][lite] / (w * h)))); return [w * s, h * s, Math.round(w * c), Math.round(h * c)];
}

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
  if (TIERS[params.get('q')]) return pick(params.get('q')); const own = choice(); if (TIERS[own]) return Object.assign(pick(own), { chosen: true });
  const ext = gl.getExtension('WEBGL_debug_renderer_info'), nav = navigator, touch = nav.maxTouchPoints > 1, coarse = matchMedia('(pointer: coarse)').matches, side = Math.min(screen.width, screen.height);
  const small = /Android.*Mobile|iPhone|iPod|Windows Phone/i.test(nav.userAgent) || (coarse && touch && side < 600), slate = !small && (/Android|iPad/i.test(nav.userAgent) || (touch && /Mac/.test(nav.userAgent)));       // an iPad calls itself a Mac
  const info = { name: String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''), phone: small, tablet: slate, memory: nav.deviceMemory || 0, cores: nav.hardwareConcurrency || 0, maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE) }; if (!small && !/SwiftShader|llvmpipe|Software/i.test(info.name)) info.flops = await gpuFlops(gl);
  const t = guessTier(info), l = learnt(info.name); return Object.assign(pick(l ? lower(t, l) : t), { guess: info });
}
// What survives the page: `choice` = the player's own setting (ctx.setQuality in main.js), `learnt` = a tier that proved too heavy for this very card. localStorage, else the
// session, else the hash of the address: a sandboxed frame has no storage at all.
const STORES = ['localStorage', 'sessionStorage'], read = k => { for (const s of STORES) try { const v = window[s].getItem(k); if (v) return v; } catch {} return ''; }, write = (k, v) => { let ok = false; for (const s of STORES) try { if (v) window[s].setItem(k, v); else window[s].removeItem(k); ok = true; } catch {} return ok; };
export const choice = () => read('rb-quality') || (/\bq=(\w+)/.exec(location.hash) || [])[1] || '';
export function choose(name) { const v = TIERS[name] ? name : ''; if (!write('rb-quality', v)) try { location.hash = v ? 'q=' + v : ''; } catch {} write('rb-tier', ''); return v; }
function learnt(card) { try { const l = JSON.parse(read('rb-tier') || 'null'); return l && l.card === card && Date.now() - l.at < 14 * 864e5 && TIERS[l.tier] ? l.tier : ''; } catch { return ''; } }
// called by AutoScale after ten seconds at the smallest picture without the effects, and still late: start one tier lower next time (two weeks, only on the same card)
export function tooHeavy(q) { const i = ORDER.indexOf(q.name); if (i < 1 || q.chosen || !q.guess) return; write('rb-tier', JSON.stringify({ card: q.guess.name, tier: ORDER[i - 1], at: Date.now() })); }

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
//   slow   a window of 12 frames is late      -> jump straight to the resolution that should fit (cost ~ pixels), not one step at a time. Below 10 fps five frames are enough
//   crawl  three frames in a row over 200 ms  -> no time to measure: smallest picture and lite 2 at once, then take it back step by step if that was only a hiccup. One such frame alone is a tab switch
//   floor  still late at the lowest scale     -> drop whole effects (pipeline.lite 1, 2): helps where geometry or the CPU is the limit
//   stuck  the smaller picture is no faster   -> the limit is not the card: full picture again, first without the second scene render of the mirror. Faster now? Then it is the processor, stay there.
//                                                Not faster and a dead even beat: the display or a battery saver, everything on and that is the new goal
//   fast   everything on time for `hold` s    -> try 8 % more. If that turns out to be too much, go back and remember it as the ceiling;
//          every failed try doubles the waiting time (4 s .. 64 s), so the picture never pumps
//   ask    on time, but the goal is a beat below 45 Hz -> it may have been measured while the browser was holding the page back (frames of other sites before the first click, battery savers).
//          One short window with a clearly smaller picture tells: frames get shorter or they do not. Three times at most (after 3, 10, 30 s, a third of a second each), again from the start after the first input (wake)
export class AutoScale {
  constructor(ctx, { min = .5, period = 0 } = {}) { this.ctx = ctx; this.min = min; this.buf = new Float32Array(12); this.n = 0; this.sum = 0; this.best = period || 1 / 60; this.hold = 4; this.calm = 0; this.tried = false; this.ceil = 1; this.wait = 0; this.full = 0; this.fixed = 0; this.trial = 0; this.late = 0; this.long = 0; this.panic = false; this.back = false; this.asks = 0; this.asked = 0; this.rest = 0; this.bad = 0; ctx.dynScale ??= 1; }
  get goal() { return this.best * Math.max(1, Math.floor(1 / 58 / this.best + .02)); }
  _set(s) { s = Math.min(1, Math.max(this.min, s)); if (Math.abs(s - this.ctx.dynScale) < .01) return false; this.ctx.dynScale = s; this.ctx.resize(); this.wait = 6; return true; }   // the first frames after a resize allocate targets: do not judge them
  _lite(v) { const P = this.ctx.pipeline; if (P.lite === v) return; P.lite = v; this.ctx.resize(); this.wait = 6; }                                      // the canvas shrinks with it
  // the first click or key: browsers stop throttling an embedded page now
  wake() { this.asks = 0; this.rest = 0; }
  // the clock stood still for a reason (pause, change of the day): forget the frames so far
  clear() { this.n = 0; this.sum = 0; this.long = 0; this.wait = Math.max(this.wait, 2); }
  tick(dt) {
    if (dt > .2) { if (++this.long < 3) return; this.n = 0; this.sum = 0; this.long = 0; if (this.ctx.pipeline.lite < 2 || this.ctx.dynScale > this.min + .01) { this.panic = true; this.calm = this.full = this.trial = this.fixed = this.asked = 0; this.tried = this.back = false; this._lite(2); this._set(this.min); } else this._worse(.6); return; } this.long = 0;
    if (this.wait > 0) { this.wait--; return; } this.buf[this.n++] = dt; this.sum += dt; if (this.n < (this.asked ? 6 : 12) && !(this.n >= 5 && this.sum > .55)) return; const n = this.n; this.n = 0; this.sum = 0;
    const b = n < 12 ? this.buf.slice(0, n) : this.buf; b.sort(); let mean = 0; for (let i = 0; i < n; i++) mean += b[i] / n; const med = b[n >> 1], even = b[n * 3 >> 2] - b[n * 5 >> 5] < med * .12, span = mean * n, q = b[n >> 2];
    if (this.asked) { const was = this.asked; this.asked = 0; if (q < this.best * .8) { this.best = Math.max(1 / 360, q); this.asks = 0; this.calm = 0; return; } this._set(was); return; }      // yes, it can go faster: from here on the normal way up. No: back to the picture from before
    if (q < this.best * .97) this.best = Math.max(1 / 360, q);
    const goal = this.goal, t = Math.max(med, mean * .92), s = this.ctx.dynScale, P = this.ctx.pipeline;
    if (this.fixed) { if (t < this.fixed * 1.12) return; if (++this.late < 3) return; this.fixed = 0; }       // the processor is the limit: leave the picture alone until it gets clearly worse
    if (this.trial) { const was = this.trial; this.trial = 0; if (t < was * .93 || !even) { this.fixed = t; this.late = 0; } else { this.best = med; this.asks = this.rest = 0; this._lite(0); } return; }
    if (t > goal * 1.22) {
      this.calm = 0; if (this.tried) { this.ceil = s / 1.08; this.hold = Math.min(64, this.hold * 2); this.tried = false; this._set(this.ceil); return; } if (this.back) { this.back = this.panic = false; this._lite(P.lite + 1); return; } if (s > .99) this.full = t;
      if (s > this.min + .01) this._set(s * Math.min(.94, Math.max(.6, Math.sqrt(goal / t) * .98)));
      else if (this.full && t > this.full * .93) { this.trial = this.full; this.full = 0; this._lite(1); this._set(1); }
      else if (P.lite < 2) this._lite(P.lite + 1); else this._worse(span);
    } else if (t < goal * 1.1) {
      this.calm += span; this.rest += span; this.bad = 0; if (this.tried && this.calm > 2.5) this.tried = false; if (this.back && this.calm > 2.5) { this.back = false; this.panic = P.lite > 0; }       // the last raise held
      if (goal > 1 / 45 && this.asks < 3 && this.rest > [3, 10, 30][this.asks]) { this.asks++; this.rest = 0; const w = s; if (this._set(s * .6)) { this.asked = w; this.wait = 3; } return; }
      if (this.calm > this.hold && P.lite && this.panic && !this.back) { this.calm = 0; this.back = true; this._lite(P.lite - 1); return; }
      if (this.calm > this.hold && s < 1 && !P.lite) { if (s * 1.08 > this.ceil + .02 && this.calm < 60) return; this.ceil = 1; this.calm = 0; this.tried = this._set(s * 1.08); }
    }
  }
  _worse(sec) { this.bad += sec; if (this.bad > 10 && !this.told) { this.told = true; this.ctx.onTooHeavy?.(); } }      // nothing left to switch off
}
