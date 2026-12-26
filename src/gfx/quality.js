// Quality tiers. Chosen automatically (measured speed, GPU string, device class), overridable with ?q=low|mobile|medium|high|ultra and by the player (画質 in the pause panel)
//   level  : 0 low, 1 mobile, 2 medium, 3 high, 4 ultra: compare with this (level >= 3), never with names, or a new tier falls into the wrong branch
//   lean   : small geometry, small vertices, short lists of details (memory and vertices are what is short: low and mobile)      tiles : the near, modelled version of facades and roofs exists
//   canvas / dpr : pixels and pixel ratio of the canvas = the picture that is put together (TAA, blur, grading run at this size)      maxPixels / scale : what is drawn for it: at most this many pixels, at most this share of the canvas per axis; the rest comes from the frames before
//   shadow : size of ONE cascade      surf/sign/env/cube : texture sizes (surf: 39 layers x 2: 512 = 109 MB, 768 = 245 MB, 1024 = 436 MB)      sky : width of the sharp part of the day and sunset skies (the other three have two thirds of it)
//   ao     : ambient-occlusion slices per pixel (0 = off; 8 taps each, half res)
//   ssr    : screen-space reflection steps (0 = off, half res)
//   mirror : planar reflection of the water (y = 0), resolution relative to the internal one (0 = off): a second, clipped, low-res scene render
//   deck   : the same for the decks (y = 3.8): runner, coins, gates, houses, sky in every polished or wet roof (0 = off)
//   vol    : steps of the quarter-res sun-shaft march (0 = analytic haze only)
//   dof    : taps of the depth of field on the title and at the end of a run (0 = off), never while he runs
//   blur   : motion blur taps          bloom : pyramid levels          density : multiplier for people / boats / leaves
//   gi     : light that bounces from thing to thing on the screen, with the occlusion (needs ao)      contact : short shadows of small things through the depth buffer      soft : taps of the sun's shadow with edges that widen with the distance (0 = 8 taps, fixed width)
//   lamps  : lanterns and lit windows that a pixel looks at (gfx/lamps.js), lampsM: moving ones, lampFar: how far from the camera (m)
//   leaf   : width of the atlas of leaves and blossoms (4096: 43 MB with mips, 2048: 11 MB)      trees : how far the near models of trees reach (x their usual distance)
export const TIERS = {
  low:    { name: 'low',    level: 0, lean: true, tiles: false, scale: .68, maxPixels: .72e6, shadow: 1024, surf: 256, sign: 1536, sky: 1600, env: 64,  cube: 64,  ao: 0, ssr: 0,  mirror: 0, deck: 0,   vol: 0,  blur: 6,  bloom: 4, dof: 0, view: 520, density: 0.45, canvas: 1.5e6, dpr: 1.7, lamps: 0, lampsM: 0, lampFar: 0, gi: 0, contact: 0, soft: 0, leaf: 1024, trees: 0.7 },
  // phones and tablets of the last years: the effects of a laptop on the geometry of low. GPU memory at 430 x 860 @3 stays under 420 MB (tests/limits.mjs --q mobile)
  mobile: { name: 'mobile', level: 1, lean: true, tiles: false, scale: .67, maxPixels: .8e6, shadow: 1024, surf: 368, sign: 2048, sky: 2048, env: 128, cube: 64,  ao: 1, ssr: 10, mirror: .33, deck: .32, vol: 6,  blur: 6,  bloom: 5, dof: 16, view: 560, density: 0.55, canvas: 1.66e6, dpr: 3, lamps: 3, lampsM: 2, lampFar: 45, gi: 0, contact: 0, soft: 0, leaf: 2048, trees: 0.75 },
  medium: { name: 'medium', level: 2, scale: .82, maxPixels: 1.25e6, shadow: 1536, surf: 512, sign: 4096, sky: 3072, env: 128, cube: 128, ao: 1, ssr: 16, mirror: .38, deck: .38, vol: 10, blur: 10,  bloom: 5, dof: 24, view: 660, density: 0.75, canvas: 2.6e6, dpr: 2, lamps: 4, lampsM: 4, lampFar: 70, gi: 0, contact: 0, soft: 0, leaf: 2048, trees: 0.9 },
  high:   { name: 'high',   level: 3, scale: 1,   maxPixels: 2.3e6,  shadow: 2048, surf: 696, sign: 4096, sky: 3584, env: 128, cube: 128, ao: 2, ssr: 24, mirror: .5, deck: .5,  vol: 16, blur: 12, bloom: 6, dof: 40, view: 760, density: 1, canvas: 5.3e6, dpr: 2, lamps: 8, lampsM: 6, lampFar: 130, gi: 1, contact: 1, soft: 12, leaf: 4096, trees: 1.15 },
  ultra:  { name: 'ultra',  level: 4, scale: 1,   maxPixels: 4e6,    shadow: 3072, surf: 1024,sign: 4096, sky: 4096, env: 128, cube: 256, ao: 3, ssr: 32, mirror: .66, deck: .7,  vol: 24, blur: 16, bloom: 6, dof: 64, view: 760, density: 1, canvas: 8.4e6, dpr: 2, lamps: 12, lampsM: 8, lampFar: 220, gi: 1, contact: 1, soft: 16, leaf: 4096, trees: 1.4 },
};
const ORDER = ['low', 'mobile', 'medium', 'high', 'ultra'], lower = (a, b) => ORDER[Math.min(ORDER.indexOf(a), ORDER.indexOf(b))];

// Sizes for a window of w x h css pixels: [drawn w, h, canvas w, h]. The canvas goes to the pixels of the screen (as far as the tier allows, less with the lite levels), the limits of the tier say how much of it is drawn,
// and the dynamic scale is applied to what is left: the other way round the limit swallows the first steps on every HiDPI screen, and AutoScale believes that a smaller picture is no faster.
// Between drawn and shown lies a factor of 1 to 2 per axis, the frames before cannot make up for more: a very small picture gets a smaller canvas, which then saves time as well.
export function renderSize(w, h, ratio, q, dyn = 1, lite = 0) {
  const c = Math.min(ratio || 1, q.dpr, Math.sqrt(q.canvas * [1, .75, .5][lite] / (w * h))), s = Math.min(c * q.scale, Math.sqrt(q.maxPixels / (w * h))) * dyn, o = Math.min(c, s * 2); return [w * s, h * s, Math.round(w * o), Math.round(h * o)];
}

// Which tier to start with. Pure function of what the browser tells us, checked by tests/scale.test.mjs. A wrong guess is not fatal: AutoScale corrects the resolution within a second.
//   name: renderer string   phone / tablet: device class   memory: GB (Chrome only, 0 = unknown)   cores   maxTex: MAX_TEXTURE_SIZE   flops: measured GFLOPS (0 = not measured)   px: pixels of the canvas a large tier would fill (million)
// Phones: memory comes first (a tab dies long before the card is too slow), then the measured speed. A phone at rest runs its card at a low clock, so the test says about half of the truth: the bar is low, and a card that is too slow after all is learnt.
// Without a measurement the name decides: Adreno 640 and up, the large Mali and Immortalis, Xclipse, Apple.
const POCKET = /Adreno.*\b(6[4-9]\d|[78]\d\d)(?!\d)|Immortalis|Mali-G(7\d\d?|61\d|[89]\d\d)(?!\d)|Xclipse|Apple/i;
export function guessTier({ name = '', phone = false, tablet = false, memory = 0, cores = 0, maxTex = 16384, flops = 0, px = 2 }) {
  if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(name) || maxTex < 8192) return 'low';
  if (phone || tablet) return (memory && memory < 4) || (cores && cores < 4) ? 'low' : !(flops ? flops > 300 : POCKET.test(name)) ? 'low' : tablet && flops > 1200 && !(memory && memory < 8) ? 'medium' : 'mobile';
  let t = 'ultra'; if (/Intel|\bUHD\b|Iris|Adreno|Mali|PowerVR|Radeon\(TM\) Graphics|Radeon (Vega|Graphics)|\bMX ?\d{3}|GeForce (GT |8|9)|Quadro K/i.test(name) && !/\bArc\b/i.test(name) && flops < 2600) t = 'medium';      // the newest of the built-in ones are as fast as a small card
  // ultra asks for a large card, the larger the more pixels the screen has. Not measured: high, the resolution finds its own way from there
  t = lower(t, !flops ? 'high' : flops < 170 ? 'low' : flops < 700 ? 'medium' : flops < 3300 + 850 * px ? 'high' : 'ultra'); if (memory && memory < 8) t = lower(t, 'high'); if ((memory && memory <= 4) || (cores && cores <= 2)) t = lower(t, 'medium'); if (memory && memory <= 2) t = 'low'; return t;
}
// Rough arithmetic speed of the graphics card in GFLOPS: a small target, a loop of multiply-adds, doubled until it takes long enough to be measured. 20 to 60 ms on a real card, never more than about 150.
// The end is seen through a fence: finish() does not wait in Chrome, and readPixels() leaves a warning in the console.
// The triangles are blended: Apple, Adreno and Mali throw away what a later opaque triangle covers, and would measure a hundred times their speed.
export async function gpuFlops(gl) {
  try {
    const N = 256, K = 64, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2(gl_VertexID&1, gl_VertexID>>1)*4.-1.; gl_Position = vec4(p, 0., 1.); }'),
      b = sh(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; uniform vec4 k; out vec4 o; void main(){ vec4 v = gl_FragCoord.xyxy*k, w = v.yzwx; for (int i=0;i<${K};i++){ v = v*w+k; w = w*v.wxyz-k; } o = clamp(v+w, 0., 1.); }`);
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); const t = gl.createTexture(), f = gl.createFramebuffer(), va = gl.createVertexArray(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindVertexArray(va); gl.useProgram(p); gl.viewport(0, 0, N, N); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform4f(gl.getUniformLocation(p, 'k'), .0011, .0007, .0013, .0009);
    const ch = new MessageChannel(), T0 = performance.now(), run = n => new Promise(res => { const t0 = performance.now(); for (let i = 0; i < n; i++) gl.drawArrays(gl.TRIANGLES, 0, 3); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); ch.port1.onmessage = () => { if (s && !gl.isContextLost() && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t0 < 100) return ch.port2.postMessage(0); if (s) gl.deleteSync(s); res(performance.now() - t0); }; ch.port2.postMessage(0); });
    await run(1); const base = Math.min(await run(0), await run(0), await run(0)); let n = 4, ms = 0; for (;;) { ms = await run(n) - base; if (ms > 8 || n >= 4096 || performance.now() - T0 > 110) break; n *= ms < 2 ? 4 : 2; } ch.port1.close();
    gl.disable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ZERO); gl.bindVertexArray(null); gl.useProgram(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.deleteFramebuffer(f); gl.deleteTexture(t); gl.deleteVertexArray(va); gl.deleteProgram(p); gl.deleteShader(a); gl.deleteShader(b);
    return ms > 1.5 && !gl.isContextLost() ? Math.round(N * N * K * 16 * n / ms / 1e6) : 0;      // 0: too coarse a clock, nothing learnt
  } catch { return 0; }
}
// What the player can choose from. In the hand medium is the top, and only with the memory for it. A page that was loaded from a blob: address cannot load itself again: no choice there
export const offers = q => { if (location.protocol === 'blob:') return []; const g = q.guess, small = g ? g.phone || g.tablet : matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 1100; return small ? ['low', 'mobile', ...(g?.memory && g.memory < 8 ? [] : ['medium'])] : ['low', 'medium', 'high', 'ultra']; };
// Inside a tier the cards still differ by a factor of three: a fast one gets more pixels, on the canvas and drawn. In the hand only what is drawn (memory);
// a tablet has twice the glass of a phone and more memory: 30 % more canvas (about 20 MB)
export function stretch(q, flops = 0, slate = false) { if (slate && q.level === 1) { q.canvas *= 1.3; q.maxPixels *= 1.12; } const k = Math.max(1, Math.min(1.5, flops / [1e9, 1100, 1500, 2600, 1e9][q.level])); if (q.level > 1) q.canvas *= k; q.maxPixels *= Math.min(q.level > 1 ? 1.35 : 1.2, k); return q; }
export async function pickQuality(params, gl) {
  // every post effect can be switched from the url for profiling: ?ao=0&ssr=0&mirror=0&vol=0&blur=0&bloom=0
  const pick = t => { const q = { ...TIERS[t] }; for (const k of ['ao', 'ssr', 'mirror', 'deck', 'vol', 'blur', 'bloom', 'scale']) if (params.has(k) && isFinite(+params.get(k))) q[k] = +params.get(k); return q; };
  if (TIERS[params.get('q')]) return pick(params.get('q'));
  const ext = gl.getExtension('WEBGL_debug_renderer_info'), nav = navigator, touch = nav.maxTouchPoints > 1, coarse = matchMedia('(pointer: coarse)').matches, side = Math.min(screen.width, screen.height);
  const small = /Android.*Mobile|iPhone|iPod|Windows Phone/i.test(nav.userAgent) || (coarse && touch && side < 600), slate = !small && (/Android|iPad/i.test(nav.userAgent) || (touch && /Mac/.test(nav.userAgent)));       // an iPad calls itself a Mac
  const info = { name: String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''), phone: small, tablet: slate, memory: nav.deviceMemory || 0, cores: nav.hardwareConcurrency || 0, maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE), px: Math.min(8.3, screen.width * screen.height * Math.min(devicePixelRatio || 1, 2) ** 2 / 1e6) }; if (!/SwiftShader|llvmpipe|Software/i.test(info.name)) info.flops = await gpuFlops(gl);
  // Safari shows whole milliseconds and sees the end of the work late: the speed test says a tenth of the truth there (215 instead of 2100 on an Apple card). In the hand the name decides instead, AutoScale does the rest
  if ((small || slate) && /Apple/.test(info.name) && !(info.flops > 1200)) info.flops = 0;
  const own = choice(), t = TIERS[own] ? own : guessTier(info), l = t !== own && learnt(info.name), k = fallen(l ? lower(t, l) : t, small || slate); return Object.assign(stretch(pick(k), info.flops, slate), { guess: info, chosen: k === own });
}
// A tab that dies while the world is built (memory) is loaded again by the browser, and would die again, for ever. So every start leaves a mark, and takes it away when the game has run for a while (survived() in main.js):
// a start in the hand (elsewhere two) within the last three minutes that never came that far -> one tier lower this time, also against the player's own choice. The next visit tries again
function fallen(t, hand) {
  let m = null; try { m = JSON.parse(read('rb-start') || 'null'); } catch {} const again = m && m.tier === t && Date.now() - m.at < 18e4 ? m.n + 1 : 1, i = ORDER.indexOf(t); if (again > (hand ? 1 : 2) && i > 0) return ORDER[i - 1];
  write('rb-start', JSON.stringify({ tier: t, n: again, at: Date.now() })); return t;
}
export const survived = () => { write('rb-start', ''); };
// What survives the page: `choice` = the player's own setting (ctx.setQuality in main.js), `learnt` = a tier that proved too heavy for this very card. localStorage, else the
// session. A sandboxed frame has neither: there the choice travels in the name of the window and in the hash of the address, both outlive a reload (tests/embed.mjs).
const STORES = ['localStorage', 'sessionStorage'], read = k => { for (const s of STORES) try { const v = window[s].getItem(k); if (v) return v; } catch {} return ''; }, write = (k, v) => { let ok = false; for (const s of STORES) try { if (v) window[s].setItem(k, v); else window[s].removeItem(k); ok = true; } catch {} return ok; };
const TAG = /;?rb-q=(\w+)/; export const choice = () => read('rb-quality') || (/\bq=(\w+)/.exec(location.hash) || TAG.exec(window.name) || [])[1] || '';
export function choose(name) { const v = TIERS[name] ? name : ''; if (!write('rb-quality', v)) { try { window.name = window.name.replace(TAG, '') + (v ? ';rb-q=' + v : ''); } catch {} try { location.hash = v ? 'q=' + v : ''; } catch {} } write('rb-tier', ''); return v; }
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

// Keeps the frame time at the display's budget: tick(dt) once per drawn frame. Reacts within half a second, then settles.
//   beat   `div` = beats of the display per frame, main.js waits for them, so that every frame stands equally long. A fast display (90 Hz and up) starts at its full beat (up to 165 Hz: 120, 144, 165; 240 Hz: 120),
//          and stays there as long as the drawn picture keeps SOFT of its size. If it cannot, it goes to the longest beat that is still 58 fps or better, at full size: 120 Hz: 60, 144 Hz: 72.
//          peek() tells whether the card is done with a whole beat to spare: then the full beat is tried again. After a failure it waits twice as long (4 s .. 64 s)
//   goal   what we aim for: div beats (30 Hz display: 30)
//   slow   a window of 12 frames is late      -> jump straight to the resolution that should fit (cost ~ pixels), not one step at a time. Below 10 fps five frames are enough
//   ragged one frame in fifteen misses its beat although the average is fine: that is what the eye calls uneven -> 6 % less, three times at most. If it does not help it is not the card: picture back, a minute of peace
//   crawl  three frames in a row over 200 ms  -> no time to measure: smallest picture and lite 2 at once, then take it back step by step if that was only a hiccup. One such frame alone is a tab switch
//   floor  still late at the lowest scale     -> drop whole effects (pipeline.lite 1, 2): helps where geometry or the CPU is the limit
//   stuck  the smaller picture is no faster   -> the limit is not the card: full picture again, first without the second scene render of the mirror. Faster now? Then it is the processor, stay there.
//                                                Not faster and a dead even beat: the display or a battery saver, everything on and that is the new goal
//   fast   everything on time for `hold` s    -> try 8 % more. If that turns out to be too much, go back and remember it as the ceiling;
//          every failed try doubles the waiting time (4 s .. 64 s), so the picture never pumps
//   ask    on time, but the goal is a beat below 45 Hz -> it may have been measured while the browser was holding the page back (frames of other sites before the first click, battery savers).
//          One short window with a clearly smaller picture tells: frames get shorter or they do not. Three times at most (after 3, 10, 30 s, a third of a second each), again from the start after the first input (wake)
const SOFT = .8;
export class AutoScale {
  constructor(ctx, { min = .5, period = 0 } = {}) { this.ctx = ctx; this.min = min; this.buf = new Float32Array(12); this.five = this.buf.subarray(0, 5); this.six = this.buf.subarray(0, 6); this.n = 0; this.sum = 0; this.best = period || 1 / 60; this.hold = 4; this.calm = 0; this.tried = false; this.ceil = 1; this.wait = 0; this.full = 0; this.fixed = 0; this.trial = 0; this.late = 0; this.long = 0; this.panic = false; this.back = false; this.asks = 0; this.asked = 0; this.rest = 0; this.bad = 0; this.small = 0;
    this.quick = true; this.fresh = false; this.keep = 1; this.wish = 4; this.room = 0; this.seen = 0; this.miss = 0; this.rag = 0; this.ragWas = 0; this.ragAt = 1; this.peace = 0; ctx.dynScale ??= 1; }
  // beats per frame: slow = the longest that is still 58 fps, fast = the full beat of the display, up to 165 Hz
  get slowDiv() { return Math.max(1, Math.floor(1 / 58 / this.best + .02)); } get fastDiv() { return Math.max(1, Math.floor(1 / 115 / this.best + .02)); }
  get div() { return this.quick ? this.fastDiv : this.slowDiv; } get goal() { return this.best * this.div; }
  get waiting() { return !this.quick && this.fastDiv < this.slowDiv; }      // a faster beat exists and is not in use: main.js asks the card how long it takes
  _set(s) { s = Math.min(1, Math.max(this.min, s)); if (Math.abs(s - this.ctx.dynScale) < .01) return false; this.ctx.dynScale = s; this.ctx.resize(); this.wait = 6; return true; }   // the first frames after a resize allocate targets: do not judge them
  _lite(v) { const P = this.ctx.pipeline; if (P.lite === v) return; P.lite = v; this.ctx.resize(); this.wait = 6; }                                      // the canvas shrinks with it
  _beat(quick) { this.quick = quick; this.fresh = quick; this.tried = this.back = false; this.ceil = 1; this.hold = 4; this.calm = this.full = this.room = this.seen = this.miss = this.rag = this.n = this.sum = 0; this.wait = Math.max(this.wait, 4); }
  // the frame that was drawn one fast beat ago: is it done? (only while `waiting`)
  peek(done) { this.seen++; if (done) this.room++; }
  // the first click or key: browsers stop throttling an embedded page now
  wake() { this.asks = 0; this.rest = 0; }
  // the clock stood still for a reason (pause, change of the day): forget the frames so far
  clear() { this.n = 0; this.sum = 0; this.long = 0; this.wait = Math.max(this.wait, 2); }
  tick(dt) {
    if (dt > .2) { if (++this.long < 3) return; this.n = 0; this.sum = 0; this.long = 0; if (this.ctx.pipeline.lite < 2 || this.ctx.dynScale > this.min + .01) { this.panic = true; this.calm = this.full = this.trial = this.fixed = this.asked = 0; this.tried = this.back = false; if (this.quick && this.fastDiv < this.slowDiv) this._beat(false); this._lite(2); this._set(this.min); } else this._worse(.6); return; } this.long = 0;
    if (this.wait > 0) { this.wait--; return; } this.buf[this.n++] = dt; this.sum += dt; this.miss += ((dt > this.goal * 1.4 ? 1 : 0) - this.miss) / 90; if (this.n < (this.asked ? 6 : 12) && !(this.n >= 5 && this.sum > .55)) return; const n = this.n; this.n = 0; this.sum = 0;
    const b = n < 6 ? this.five : n < 12 ? this.six : this.buf; b.sort(); const m = b.length; let mean = 0; for (let i = 0; i < m; i++) mean += b[i] / m; const med = b[m >> 1], even = b[m * 3 >> 2] - b[m * 5 >> 5] < med * .12, span = mean * n, q = b[m >> 2]; this.fps = Math.round(1 / mean);
    if (this.asked) { const was = this.asked; this.asked = 0; if (q < this.goal * .8) { this.best = Math.max(1 / 360, q / this.div); this.asks = 0; this.calm = 0; return; } this._set(was); return; }      // yes, it can go faster: from here on the normal way up. No: back to the picture from before
    if (q < this.goal * .97) { const fast = q / this.div; if (fast < this.best * .8) { this.best = Math.max(1 / 360, fast); this._beat(true); return; } this.best = Math.max(1 / 360, fast); }
    const goal = this.goal, t = Math.max(med, mean * .92), s = this.ctx.dynScale, P = this.ctx.pipeline;
    if (this.fixed) { if (t < this.fixed * 1.12) return; if (++this.late < 3) return; this.fixed = 0; }       // the processor is the limit: leave the picture alone until it gets clearly worse
    if (this.trial) { const was = this.trial; this.trial = 0; if (t < was * .93 || !even) { this.fixed = t; this.late = 0; } else { this.best = med; this.quick = true; this.miss = 0; this.asks = this.rest = 0; this._lite(0); } return; }
    this.small = s < .66 && !this.ctx.pipeline.lite ? this.small + span : 0; if (this.small > 25) this._worse(11);      // half a minute at two thirds of the size: the tier below looks better at its full size
    // a fast display at its full beat. How far the card is off cannot be read from the frame times (10 ms at 120 Hz look like 16.7), so the smallest size that is still sharp gets one try, and from there it climbs. No good? Back to the slower beat at full size
    if (this.quick && this.fastDiv < this.slowDiv && mean > goal * 1.12) {
      this.calm = 0; if (this.tried) { this.ceil = s / 1.08; this.hold = Math.min(64, this.hold * 2); this.tried = false; this._set(this.ceil); return; } if (!this.fresh && s > SOFT + .01 && mean < goal * 2.6) { this._set(Math.max(SOFT, s * Math.min(.96, Math.sqrt(goal / mean) * .97))); return; }
      if (this.fresh) this.wish = Math.min(64, this.wish * 2); this._beat(false); this._set(1); return; }
    if (t > goal * 1.22) {
      this.calm = 0; const fit = s * Math.min(.94, Math.max(.6, Math.sqrt(goal / t) * .98));
      if (this.tried) { this.ceil = s / 1.08; this.hold = Math.min(64, this.hold * 2); this.tried = false; this._set(this.ceil); return; } if (this.back) { this.back = this.panic = false; this._lite(P.lite + 1); return; } if (s > .99) this.full = t;
      if (s > this.min + .01) this._set(fit);
      else if (this.full && t > this.full * .93) { this.trial = this.full; this.full = 0; this._lite(1); this._set(1); }
      else if (P.lite < 2) this._lite(P.lite + 1); else this._worse(span);
    } else if (t < goal * 1.1) {
      this.calm += span; this.rest += span; this.bad = 0; this.peace = Math.max(0, this.peace - span); if (this.tried && this.calm > 2.5) this.tried = false; if (this.fresh && this.calm > 2.5) this.fresh = false; if (this.back && this.calm > 2.5) { this.back = false; this.panic = P.lite > 0; }       // the last raise held
      // ragged: fine on average, but some frames come a beat late
      if (this.miss > .066 && !this.peace && !this.tried && this.calm > 2.5) { if (!this.rag) { this.ragWas = this.miss; this.ragAt = s; } if (this.rag < 3 && s > (this.quick && this.fastDiv < this.slowDiv ? SOFT : .62)) { this.rag++; this.calm = this.miss = 0; this.ceil = s * .94; this.hold = Math.min(64, this.hold * 2); this._set(s * .94); } else { this.peace = 60; this.calm = this.miss = this.rag = 0; this.ceil = 1; this._set(this.ragAt); } return; }
      if (this.rag && this.calm > 8) this.rag = 0;
      if (this.waiting) { if (this.room < this.seen * .93) this.room = this.seen = 0; else if (this.seen >= 24 && this.calm > this.wish && !P.lite && s > .99) { this._beat(true); return; } }
      if (goal > 1 / 45 && this.asks < 3 && this.rest > [3, 10, 30][this.asks]) { this.asks++; this.rest = 0; const w = s; if (this._set(s * .6)) { this.asked = w; this.wait = 3; } return; }
      if (this.calm > this.hold && P.lite && this.panic && !this.back) { this.calm = 0; this.back = true; this._lite(P.lite - 1); return; }
      if (this.calm > this.hold && s < 1 && !P.lite) { if (s * 1.08 > this.ceil + .02 && this.calm < 60) return; this.ceil = 1; this.calm = 0; this.tried = this._set(s * 1.08); }
    }
  }
  _worse(sec) { this.bad += sec; if (this.bad > 10 && !this.told) { this.told = true; this.ctx.onTooHeavy?.(); } }      // nothing left to switch off
}
