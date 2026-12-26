import { gpuFlops } from './speed.js';
// Quality tiers. Chosen automatically (measured speed, GPU string, device class), overridable with ?q=low|mobile|medium|high|ultra and by the player (画質 in the pause panel)
//   level  : 0 low, 1 mobile, 2 medium, 3 high, 4 ultra: compare with this (level >= 3), never with names, or a new tier falls into the wrong branch
//   lean   : small geometry, small vertices, short lists of details (memory and vertices are what is short: low and mobile)      tiles : the near, modelled version of facades and roofs exists
//   canvas / dpr : pixels and pixel ratio of the canvas = the picture that is put together (TAA, blur, grading run at this size)      maxPixels / scale : what is drawn for it: at most this many pixels, at most this share of the canvas per axis; the rest comes from the frames before
//   top    : how far the dynamic scale may go above 1 per axis when real frames have proved that the card has the time (pace.js), 1 if not named
//   shadow : size of ONE cascade      surf/sign/env/cube : texture sizes (surf: 39 layers x 2: 368 = 54 MB, 432 = 74, 512 = 104, 768 = 234, 1024 = 416)      sky : width of the sharp part of the day and sunset skies (the other three have two thirds of it)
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
  // phones and tablets of the last years: the effects of a laptop on the geometry of low. The canvas has the pixels of the screen (402 x 714 @3 = 1206 x 2142), 1.15 M of them are drawn, up to 1.5 M where there is time (top), .55 M at the
  // least (pace.js). GPU memory at 430 x 860 @3 stays under 520 MB at the normal size (tests/limits.mjs --q mobile), at `top` it is some 20 MB more
  mobile: { name: 'mobile', level: 1, lean: true, tiles: false, scale: .85, maxPixels: 1.15e6, top: 1.14, shadow: 1024, surf: 432, sign: 2048, sky: 2048, env: 128, cube: 64,  ao: 1, ssr: 10, mirror: .33, deck: .45, vol: 6,  blur: 6,  bloom: 5, dof: 16, view: 560, density: 0.55, canvas: 2.6e6, dpr: 3, lamps: 3, lampsM: 2, lampFar: 45, gi: 0, contact: 0, soft: 0, leaf: 2048, trees: 0.75 },
  medium: { name: 'medium', level: 2, scale: .82, maxPixels: 1.25e6, shadow: 1536, surf: 512, sign: 4096, sky: 3072, env: 128, cube: 128, ao: 1, ssr: 16, mirror: .38, deck: .38, vol: 10, blur: 10,  bloom: 5, dof: 24, view: 660, density: 0.75, canvas: 2.6e6, dpr: 2, lamps: 4, lampsM: 4, lampFar: 70, gi: 0, contact: 0, soft: 0, leaf: 2048, trees: 0.9 },
  high:   { name: 'high',   level: 3, scale: 1,   maxPixels: 2.3e6,  shadow: 2048, surf: 696, sign: 4096, sky: 3584, env: 128, cube: 128, ao: 2, ssr: 24, mirror: .5, deck: .5,  vol: 16, blur: 12, bloom: 6, dof: 40, view: 760, density: 1, canvas: 5.3e6, dpr: 2, lamps: 8, lampsM: 6, lampFar: 130, gi: 1, contact: 1, soft: 12, leaf: 4096, trees: 1.15 },
  ultra:  { name: 'ultra',  level: 4, scale: 1,   maxPixels: 4e6,    shadow: 3072, surf: 1024,sign: 4096, sky: 4096, env: 128, cube: 256, ao: 3, ssr: 32, mirror: .66, deck: .7,  vol: 24, blur: 16, bloom: 6, dof: 64, view: 760, density: 1, canvas: 8.4e6, dpr: 2, lamps: 12, lampsM: 8, lampFar: 220, gi: 1, contact: 1, soft: 16, leaf: 4096, trees: 1.4 },
};
const ORDER = ['low', 'mobile', 'medium', 'high', 'ultra'], lower = (a, b) => ORDER[Math.min(ORDER.indexOf(a), ORDER.indexOf(b))];

// Sizes for a window of w x h css pixels: [drawn w, h, canvas w, h]. The canvas goes to the pixels of the screen (as far as the tier allows, less with the lite levels), the limits of the tier say how much of it is drawn,
// and the dynamic scale is applied to what is left: the other way round the limit swallows the first steps on every HiDPI screen, and AutoScale believes that a smaller picture is no faster.
// Between drawn and shown lies a factor of 1 to 2 per axis, the frames before cannot make up for more: a very small picture gets a smaller canvas, which then saves time as well. In the hand the canvas stays the same down to 1/2.2 (.55 M of
// 2.58 M pixels): there every new canvas costs Safari a late frame, and the pixels are too small to see the difference
export function renderSize(w, h, ratio, q, dyn = 1, lite = 0) {
  const c = Math.min(ratio || 1, q.dpr, Math.sqrt(q.canvas * [1, .75, .5][lite] / (w * h))), s = Math.min(c, Math.min(c * q.scale, Math.sqrt(q.maxPixels / (w * h))) * dyn), o = Math.min(c, s * (q.level === 1 ? 2.2 : 2)); return [w * s, h * s, Math.round(w * o), Math.round(h * o)];
}

// Which tier to start with. Pure function of what the browser tells us, checked by tests/scale.test.mjs. A wrong guess is not fatal: AutoScale corrects the resolution within a second.
//   name: renderer string   phone / tablet: device class   memory: GB (Chrome: 0 = unknown, never more than 8; our iPhone app: the true one)   cores   maxTex: MAX_TEXTURE_SIZE   flops: measured GFLOPS (0 = could not tell)   px: pixels of the canvas a large tier would fill (million)
//   apple: runs in WebKit on an Apple GPU   safari: its version, 0 = unknown   silicon: a Mac with a chip of Apple's   model: 'iPhone18,1' (our app)
// What the age proves counts more than a stopwatch: a measurement can only be too low (busy, hot or sleeping card), the year in which a chip was built cannot. Safari keeps three things to itself: memory (undefined), the number of
// processors (2, 4 or 8, whatever is inside) and the name of the card, always "Apple GPU".
// Other phones: memory comes first (a tab dies long before the card is too slow), then two witnesses, the name of the card and the measured speed. low only if both speak for it: a known fast name is believed until the measurement is hopeless,
// an unknown name has to show some speed. Without a measurement the name decides: Adreno 640 and up, the large Mali and Immortalis, Xclipse.
const POCKET = /Adreno.*\b(6[4-9]\d|[78]\d\d)(?!\d)|Immortalis|Mali-G(7\d\d?|61\d|[89]\d\d)(?!\d)|Xclipse|Apple/i;
// iPhones: iOS 26 runs from the A13 on (iPhone12,x, 2019). iPads: iPadOS 26 from the A12 on (iPad11,x), as fast as we need, but with 3 GB
const recent = ({ safari = 0, model = '' }) => { const m = /^(iPhone|iPad)(\d+)/.exec(model); return safari >= 26 || (!!m && +m[2] >= (m[1] === 'iPhone' ? 12 : 11)); };
export function guessTier(o) {
  const { name = '', phone = false, tablet = false, memory = 0, cores = 0, maxTex = 16384, flops = 0, px = 2, safari = 0, silicon = false } = o, apple = o.apple || /Apple/i.test(name);
  if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(name) || maxTex < 8192) return 'low';
  if (phone || tablet) {
    // medium takes 780 MB on a tablet: only where the memory is known, or where the speed is that of an M1 (2600), and every one of those has 8 GB. An A16 (1800) can have 6
    const young = apple && recent(o); if (memory && memory < (young ? 2.5 : 3.4)) return 'low'; if (apple) return young || (flops ? flops > (tablet ? 450 : 250) : !safari || safari >= 17) ? tablet && flops > (memory >= 7 ? 1700 : 2300) && !(memory && memory < 7) ? 'medium' : 'mobile' : 'low';      // not proved: iOS 17 needs an A12 at least, but iPads with an A10 and 2 or 3 GB have it as well
    return (cores && cores < 4) || !(POCKET.test(name) ? !flops || flops > 180 : flops > 400) ? 'low' : tablet && flops > (memory >= 8 ? 1700 : 2300) && !(memory && memory < 8) ? 'medium' : 'mobile'; }
  let t = 'ultra'; if (/Intel|\bUHD\b|Iris|Adreno|Mali|PowerVR|Radeon\(TM\) Graphics|Radeon (Vega|Graphics)|\bMX ?\d{3}|GeForce (GT |8|9)|Quadro K/i.test(name) && !/\bArc\b/i.test(name) && flops < 2600) t = 'medium';      // the newest of the built-in ones are as fast as a small card
  // ultra asks for a large card, the larger the more pixels the screen has. Not measured: high, the resolution finds its own way from there. A Mac with a chip of Apple's (M1 and later) is high at the least
  t = lower(t, !flops ? 'high' : flops >= 4000 + 900 * px ? 'ultra' : silicon || flops >= 700 ? 'high' : flops < 170 ? 'low' : 'medium'); if (memory && memory < 8) t = lower(t, 'high'); if ((memory && memory <= 4) || (cores && cores <= 2 && !apple)) t = lower(t, 'medium'); if (memory && memory <= 2) t = 'low'; return t;
}
// What the player can choose from. In the hand medium is the top, and only where the memory for it (720 MB on the card) is proved or likely: 8 GB, in our iPhone app 6, or a chip that was never sold with less. A phone never gets it by itself
// A page that was loaded from a blob: address cannot load itself again: no choice there
export const offers = q => { if (location.protocol === 'blob:') return []; const g = q.guess, small = g ? g.phone || g.tablet : matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 1100; return small ? ['low', 'mobile', ...(!g || roomy(g, 1500) || q.name === 'medium' ? ['medium'] : [])] : ['low', 'medium', 'high', 'ultra']; };
// (memory of an Apple device can only come from our app, and is the true one: 6 GB are enough. Chrome rounds, and says 8 for everything above)
const roomy = (g, flops) => (g.memory ? g.memory >= (g.apple || g.device?.memory ? 5.4 : 8) : g.flops >= flops);
// Inside a tier the cards still differ by a factor of three: a fast one gets more pixels, on the canvas and drawn. In the hand what is drawn is left to real frames (`top`, pace.js), a test of 100 ms does not know how a phone feels after ten
// minutes; where the memory is KNOWN (our app, a browser that tells) the canvas goes from 2.6 to 3.2 M (25 MB more: the pixels of a large iPhone, or of any in the app, where there are no bars) and the baked surfaces to 512 (30 MB more). Speed is no proof: a fast iPhone can have 4 GB. A fast tablet has twice the glass: 3.4 M.
// Any larger tier in the hand: the pixels of the screen as well, never a smaller canvas than mobile
export function stretch(q, flops = 0, g = {}) {
  const hand = g.phone || g.tablet, big = g.tablet ? 3.4e6 : 3.2e6; if (q.level === 1) { if (hand && roomy(g, Infinity)) { q.canvas = Math.max(q.canvas, big); q.surf = Math.max(q.surf, 512); } return q; }
  const k = Math.max(1, Math.min(1.5, flops / [1e9, 1e9, 1500, 2600, 1e9][q.level])); if (q.level > 1) q.canvas *= k; q.maxPixels *= Math.min(1.35, k); if (hand && q.level > 1) { q.dpr = 3; q.canvas = Math.max(q.canvas, big); } return q;
}
// Which device is this? What the browser says, and more if the page runs in our own app (window.RBNative.device = { model, memory, low, hz }, every field may be missing)
function look(gl) {
  const ext = gl.getExtension('WEBGL_debug_renderer_info'), nav = navigator, ua = nav.userAgent, touch = nav.maxTouchPoints > 1, coarse = matchMedia('(pointer: coarse)').matches, W = screen.width, H = screen.height, name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  let device = null; try { device = window.RBNative?.device || null; } catch {} const model = String(device?.model || ''), idev = /iPhone|iPad|iPod/.test(ua + model);
  const phone = /Android.*Mobile|iPhone|iPod|Windows Phone/i.test(ua) || /^iPhone/.test(model) || (coarse && touch && Math.min(W, H) < 600), tablet = !phone && (/Android|iPad/i.test(ua) || (touch && /Mac/.test(ua)));       // an iPad calls itself a Mac
  // Safari's own version is in the address of the browser, the one of the system is frozen there. Other browsers and apps on an iPhone leave it out: two things that came with version 26 tell as well
  const apple = idev || /^Apple GPU/.test(name), css = (a, b) => { try { return CSS.supports(a, b); } catch { return false; } }, safari = apple ? +(/Version\/(\d+)/.exec(ua)?.[1] || (css('animation-timeline', 'scroll()') && css('anchor-name', '--a') ? 26 : 0)) : 0;
  // only the chips of Apple's read ASTC textures, no card of an Intel Mac does
  const silicon = !phone && !tablet && /Mac/.test(ua) && (/Apple [AM]\d/.test(name) || (/^Apple GPU/.test(name) && !!gl.getExtension('WEBGL_compressed_texture_astc')));
  return { name, phone, tablet, apple, safari, silicon, model, device, card: phone || tablet ? `${name} ${Math.min(W, H)}x${Math.max(W, H)}` : name, memory: device?.memory || nav.deviceMemory || 0, cores: nav.hardwareConcurrency || 0, maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE), px: Math.min(8.3, W * H * Math.min(devicePixelRatio || 1, 2) ** 2 / 1e6), flops: 0 };
}
export async function pickQuality(params, gl) {
  // every post effect can be switched from the url for profiling: ?ao=0&ssr=0&mirror=0&vol=0&blur=0&bloom=0
  const pick = t => { const q = { ...TIERS[t] }; for (const k of ['ao', 'ssr', 'mirror', 'deck', 'vol', 'blur', 'bloom', 'scale', 'surf', 'canvas', 'maxPixels']) if (params.has(k) && isFinite(+params.get(k))) q[k] = +params.get(k); return q; };
  const info = look(gl), hand = info.phone || info.tablet; if (TIERS[params.get('q')]) return stretch(pick(params.get('q')), 0, info);
  if (!/SwiftShader|llvmpipe|Software/i.test(info.name)) { info.flops = await gpuFlops(gl); info.raw = gpuFlops.raw; }
  const own = choice(), t = TIERS[own] ? own : guessTier(info), l = t !== own && learnt(info.card, hand), k = fallen(l ? lower(t, l) : t, hand, info.card, gl.canvas); return Object.assign(stretch(pick(k), info.flops, info), { guess: info, chosen: k === own });
}
// A tab that dies while the world is built (memory) is loaded again by the browser, and would die again, for ever. So every start leaves a mark, and takes it away when the game has run for a while (survived() in main.js).
// A mark that is still there at the next start = this tier killed the page. Not if the player went away himself: then the page still hears `pagehide` or was hidden, a page that is killed hears nothing. A graphics card that was taken away counts, unless the page had been in the background.
// One death in the hand (elsewhere two in a row): one tier lower, also against the player's own choice, for a day; after that the tier gets another try. Died again: four days, then two weeks at a time. A start that comes through, or a new
// choice in the menu, wipes the slate clean. So nobody dies at every visit, and nobody is locked out for ever
const DAY = 864e5, REST = [1, 4, 14]; let start = null, deaf = null;
export function fallen(t, hand, card = '', canvas = null) {
  const now = Date.now(), was = get('rb-start'); let D = get('rb-died'); if (!D?.t || D.card !== card) D = { card, t: {} };
  if (was && was.card === card && TIERS[was.tier] && !was.away && now - was.at < 14 * DAY) { const d = D.t[was.tier] ||= { n: 0 }; d.n++; d.at = now; keep('rb-died', JSON.stringify(D)); }
  const need = hand ? 1 : 2, shut = k => { const d = D.t[k]; return !!d && d.n >= need && now - d.at < DAY * REST[Math.min(2, d.n - need)]; }; let i = ORDER.indexOf(t); while (i > 0 && shut(ORDER[i])) i--;
  start = { tier: ORDER[i], card, at: now }; const mark = away => { if (start) keep('rb-start', JSON.stringify(away ? { ...start, away } : start)); }; mark(0);
  deaf?.abort(); deaf = new AbortController(); const on = (o, e, f) => o?.addEventListener?.(e, f, { signal: deaf.signal }); let gone = false, hid = false; on(globalThis.document, 'visibilitychange', () => { const h = document.hidden; hid ||= h; if (!gone) mark(h ? 1 : 0); });
  on(globalThis.window, 'pagehide', () => { if (!gone) mark(1); }); on(canvas, 'webglcontextlost', () => { gone = !hid; }); return ORDER[i];
}
export const survived = () => { if (!start) return; const D = get('rb-died'); if (D?.t?.[start.tier]) { delete D.t[start.tier]; keep('rb-died', Object.keys(D.t).length ? JSON.stringify(D) : ''); } keep('rb-start', ''); start = null; deaf?.abort(); };
// What survives the page: `choice` = the player's own setting (ctx.setQuality in main.js), `learnt` = a tier that proved too heavy for this very card. localStorage, else the
// session. A sandboxed frame has neither: there the choice travels in the name of the window and in the hash of the address, both outlive a reload (tests/embed.mjs), and so do the marks above, in the name alone (they outlive a reload, not a dead page).
const STORES = ['localStorage', 'sessionStorage'], NAMED = k => new RegExp(`;${k}=([^;]*)`), read = k => { for (const s of STORES) try { const v = window[s].getItem(k); if (v) return v; } catch {} try { return decodeURIComponent(NAMED(k).exec(window.name)?.[1] || ''); } catch { return ''; } }, write = (k, v) => { let ok = false; for (const s of STORES) try { if (v) window[s].setItem(k, v); else window[s].removeItem(k); ok = true; } catch {} return ok; };
const get = k => { try { return JSON.parse(read(k) || 'null'); } catch { return null; } }, keep = (k, v) => { if (!write(k, v)) try { window.name = window.name.replace(NAMED(k), '') + (v ? `;${k}=${encodeURIComponent(v)}` : ''); } catch {} };
const TAG = /;?rb-q=(\w+)/; export const choice = () => read('rb-quality') || (/\bq=(\w+)/.exec(location.hash) || TAG.exec(window.name) || [])[1] || '';
export function choose(name) { const v = TIERS[name] ? name : ''; if (!write('rb-quality', v)) { try { window.name = window.name.replace(TAG, '') + (v ? ';rb-q=' + v : ''); } catch {} try { location.hash = v ? 'q=' + v : ''; } catch {} } for (const k of ['rb-tier', 'rb-died', 'rb-start']) keep(k, ''); start = null; return v; }
// A tier that proved too heavy: two weeks on this card, in the hand one day only, because there it may just have been a hot afternoon. `v`: what older versions wrote down is not believed, their tiers were others and their phones never got back up
const learnt = (card, hand) => { const l = get('rb-tier'); return l && l.v === 2 && l.card === card && Date.now() - l.at < (hand ? 1 : 14) * DAY && TIERS[l.tier] ? l.tier : ''; };
// called by AutoScale after ten seconds at the smallest picture without the effects, and still late: start one tier lower next time
export function tooHeavy(q) { const i = ORDER.indexOf(q.name); if (i < 1 || q.chosen || !q.guess) return; keep('rb-tier', JSON.stringify({ v: 2, card: q.guess.card, tier: ORDER[i - 1], at: Date.now() })); }

// the pace of the picture (refresh rate, dynamic resolution, clock) lives in pace.js
export { AutoScale, refreshPeriod, periodOf } from './pace.js';
// the stopwatch in speed.js
export { flopsOf, speedTest, gpuFlops } from './speed.js';
