// Quality tiers. Chosen automatically (GPU string / mobile), overridable with ?q=low|medium|high|ultra
//   scale / maxPixels : internal resolution     shadow : size of ONE cascade      surf/sign/sky/env/cube : texture sizes
//   ao     : ambient-occlusion slices per pixel (0 = off; 8 taps each, half res)
//   ssr    : screen-space reflection steps (0 = off, half res)
//   mirror : planar reflection of the train-roof plane, resolution relative to the internal one (0 = off): a second, clipped, low-res scene render
//   vol    : steps of the quarter-res sun-shaft march (0 = analytic haze only)
//   blur   : motion blur taps          bloom : pyramid levels          density : multiplier for people / cars / leaves
export const TIERS = {
  low:    { name: 'low',    scale: 0.62, maxPixels: 0.75e6, shadow: 1024, surf: 256, sign: 4096, sky: 2048, env: 64,  cube: 64,  ao: 0, ssr: 0,  mirror: 0,   vol: 0,  blur: 6,  bloom: 4, view: 520, density: 0.45 },
  medium: { name: 'medium', scale: 0.8,  maxPixels: 1.5e6,  shadow: 1536, surf: 512, sign: 4096, sky: 4096, env: 128, cube: 128, ao: 1, ssr: 16, mirror: .4, vol: 10, blur: 10,  bloom: 5, view: 660, density: 0.75 },
  high:   { name: 'high',   scale: 1.0,  maxPixels: 2.3e6,  shadow: 2048, surf: 512, sign: 4096, sky: 4096, env: 128, cube: 128, ao: 2, ssr: 24, mirror: .45,  vol: 16, blur: 12, bloom: 6, view: 760, density: 1 },
  ultra:  { name: 'ultra',  scale: 1.0,  maxPixels: 4.2e6,  shadow: 3072, surf: 1024,sign: 4096, sky: 4096, env: 128, cube: 256, ao: 3, ssr: 32, mirror: .5,  vol: 24, blur: 16, bloom: 6, view: 760, density: 1 },
};
export function pickQuality(params, gl) {
  // every post effect can be switched from the url for profiling: ?ao=0&ssr=0&mirror=0&vol=0&blur=0&bloom=0
  const pick = t => { const q = { ...TIERS[t] }; for (const k of ['ao', 'ssr', 'mirror', 'vol', 'blur', 'bloom', 'scale']) if (params.has(k) && isFinite(+params.get(k))) q[k] = +params.get(k); return q; };
  if (TIERS[params.get('q')]) return pick(params.get('q'));
  const ext = gl.getExtension('WEBGL_debug_renderer_info'); const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
  if (mobile) return pick('low'); if (/Intel|UHD|Iris|SwiftShader|llvmpipe/i.test(name) && !/Arc/i.test(name)) return pick('medium'); return pick('high');
}

// Keeps the frame time at the display's budget: tick(dt) once per animation frame. Reacts within a quarter of a second, then settles.
//   slow   a window of 12 frames is late      -> jump straight to the resolution that should fit (cost ~ pixels), not one step at a time
//   floor  still late at the lowest scale     -> drop whole effects (pipeline.lite 1, 2): helps where geometry or the CPU is the limit
//   fast   everything on time for `hold` s    -> try 8 % more. If that turns out to be too much, go back and remember it as the ceiling;
//          every failed try doubles the waiting time (4 s .. 64 s), so the picture never pumps
// The refresh rate is learnt from the fastest windows (60, 90, 120, 144 Hz); above 75 Hz we are content with 75.
export class AutoScale {
  constructor(ctx, { min = .5 } = {}) { this.ctx = ctx; this.min = min; this.buf = new Float32Array(12); this.n = 0; this.best = 1 / 60; this.hold = 4; this.calm = 0; this.tried = false; this.ceil = 1; this.wait = 0; ctx.dynScale ??= 1; }
  _set(s) { s = Math.min(1, Math.max(this.min, s)); if (Math.abs(s - this.ctx.dynScale) < .01) return false; this.ctx.dynScale = s; this.ctx.resize(); this.wait = 6; return true; }   // the first frames after a resize allocate targets: do not judge them
  tick(dt) {
    if (dt > .2) { this.n = 0; return; }                                       // tab switch, breakpoint
    if (this.wait > 0) { this.wait--; return; } this.buf[this.n++] = dt; if (this.n < 12) return; this.n = 0;
    const b = this.buf; b.sort(); const med = b[6], mean = b.reduce((a, x) => a + x, 0) / 12; if (b[3] < this.best) this.best = Math.max(1 / 240, b[3]);
    const goal = Math.max(this.best, 1 / 75), t = Math.max(med, mean * .92), s = this.ctx.dynScale, P = this.ctx.pipeline;
    if (t > goal * 1.22) {
      this.calm = 0; if (this.tried) { this.ceil = s / 1.08; this.hold = Math.min(64, this.hold * 2); this.tried = false; this._set(this.ceil); return; }
      if (s > this.min + .01) this._set(s * Math.min(.94, Math.max(.6, Math.sqrt(goal / t) * .98))); else if (P.lite < 2) { P.lite++; this.wait = 6; }
    } else if (t < goal * 1.1) {
      this.calm += mean * 12; if (this.tried && this.calm > 2.5) this.tried = false;       // the last raise held
      if (this.calm > this.hold && s < 1 && !P.lite) { if (s * 1.08 > this.ceil + .02 && this.calm < 60) return; this.ceil = 1; this.calm = 0; this.tried = this._set(s * 1.08); }
    }
  }
}
