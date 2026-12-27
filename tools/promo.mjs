#!/usr/bin/env node
// A short film of the game with its sound, for people who have never seen it. Needs only node (22 or later), ffmpeg and Chrome: nothing is installed.
//   node tools/promo.mjs --html index.html --out film.mp4 [--as wide|tall] [--q ultra] [--fps 60] [--scale 1] [--lang ja-JP] [--only 3,4] [--sheet 24] [--every 15] [--chrome path]
// Every picture is drawn for itself (RB.step), so the film is smooth on any machine. The clock of the page, its CSS animations and its sound (an OfflineAudioContext that is stopped at every picture)
// are moved on by the same 1/60 s: nothing can drift. Cuts lie on the bars of the music, which plays on through them as it does in the game when a new place begins.
// --every n: a quick look at the course of the film: everything moves as in the real one, but only every nth picture is drawn
// --js file: no film either: runs the function in this file in the page (frames by RB.step) and prints what it returns; --query "q=high|q=high&ao=0" one page after the other, those with `live` run by themselves
// --speed: no film, but how fast the game really runs here (30 s on autopilot, tier chosen by the game itself or --q)
import { spawn, spawnSync } from 'node:child_process'; import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, resolve, dirname } from 'node:path'; import { pathToFileURL } from 'node:url';
const A = {}; const av = process.argv.slice(2); for (let i = 0; i < av.length; i++) if (av[i].startsWith('--')) { const k = av[i].slice(2); A[k] = av[i + 1] === undefined || av[i + 1].startsWith('--') ? true : av[++i]; }
const TALL = A.as === 'tall', FPS = +(A.fps || 60), SC = +(A.scale || 1), CSS = TALL ? [450, 800] : [1280, 720], DPR = (TALL ? 2.4 : 1.5) * SC, out = resolve(A.out || '.shots/promo.mp4'), RATE = 48000, BAR = 1.5, EVERY = Math.max(1, +(A.every || 1));

// --- what is shown (the words: only characters of src/fonts/fude.woff2, the brush). bars: length in bars of 1.5 s; S: place on the ring; at: metres that lie behind him (the later, the harder and faster); way: seed of the course; who: the courier, with his art; say: words on the picture, name: a large word in front of them
//     play: [seconds, what, with what]: 'loose' the autopilot lets go until an art has acted, 'left' 'right' 'jump' 'slide' a push of his own, 'click' a button of the page
// (a courier is modelled by a worker, in real time: the film waits for him as soon as the smoke stands, see `due`)
const pick = (t, id) => [t, 'click', `.goods [data-id=${id}]`], SHOTS = existsSync(String(A.shots)) ? JSON.parse(readFileSync(A.shots, 'utf8')) : [
  { title: 0, bars: 2 },
  { start: true, bars: 3, say: ['からくり人形の飛脚が、', '舟から舟へ走る'] },
  { S: 420, at: 760, way: 1, bars: 3, say: ['左右に移る。跳ぶ。すべる。'] },
  { S: 60, at: 420, way: 14, bars: 2, say: ['小判を集めて、', '仲間を迎える'] },
  { title: 20, bars: 5, box: 24000, crane: 9, play: [[.02, 'click', '.t-wear'], pick(.8, 'chahakobi'), pick(2.2, 'tsugi'), pick(3.6, 'hako'), [5.1, 'click', '.panel .act']] },
  { S: 470, at: 700, way: 24, bars: 2, who: 'chahakobi', name: '茶運び', say: ['小判がよってくる'] },
  { S: 1290, at: 900, way: 21, bars: 2, who: 'hako', name: '箱', say: ['荷をくだいて、走りぬける'], play: [[.3, 'loose']] },
  { S: 690, at: 1300, way: 7, bars: 2, who: 'tomoshibi', name: 'ともしび', say: ['暗い道では、小判が二倍'] },
  { S: 1560, at: 1500, way: 7, bars: 2, who: 'ito', name: '糸切れ', say: ['空中で、もう一度跳ぶ'], play: [[.5, 'jump'], [.85, 'jump']] },
  { S: 860, at: 1500, way: 3, bars: 3, who: 'tokei', name: '和時計', say: ['寸前で、時がのびる'], play: [[.5, 'loose']] },
  { S: 1730, at: 1700, way: 9, bars: 2, who: 'tsugi', name: '継ぎはぎ', say: ['ぶつかっても、金で継ぐ'], play: [[.4, 'loose']] },
  { S: 950, at: 1700, bars: 5 },
  { S: 1590, at: 3000, way: 3, bars: 2, say: ['走るほど、速く、むずかしく'] },
  { S: 1830, at: 5200, way: 14, bars: 3 },
  { title: 1905, bars: 2, end: true },
];
const PICK = A.only ? String(A.only).split(',').map(Number) : null, LIST = SHOTS.filter((_, i) => !PICK || PICK.includes(i)), SEC = LIST.reduce((a, s) => a + s.bars * BAR, 0);

// --- Chrome, spoken to directly
const CH = [A.chrome, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && existsSync(p)); if (!CH) { console.error('no Chrome found, use --chrome'); process.exit(1); }
const home = mkdtempSync(join(tmpdir(), 'karakuri-')), args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(home, 'profile')}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--disable-background-networking', '--mute-audio', '--hide-scrollbars', '--force-color-profile=srgb', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--window-size=${CSS}`, `--lang=${A.lang || 'ja-JP'}`, ...(process.platform === 'linux' ? ['--no-sandbox'] : []), 'about:blank'];
const chrome = spawn(CH, args, { stdio: ['ignore', 'ignore', 'pipe'] }); let ended = false; const quit = code => { if (ended) return; ended = true; try { chrome.kill(); } catch {} setTimeout(() => { try { rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} process.exit(code); }, 700); };
process.on('SIGINT', () => quit(1)); process.on('SIGTERM', () => quit(1)); process.on('uncaughtException', e => { console.error(e); quit(1); }); process.on('unhandledRejection', e => { console.error(e); quit(1); });
const wsUrl = await new Promise((r, j) => { let s = ''; chrome.stderr.on('data', d => { s += d; const m = s.match(/DevTools listening on (ws:\S+)/); if (m) r(m[1]); }); chrome.on('exit', c => j(new Error('Chrome ended: ' + c + s.slice(-400)))); });
const ws = new WebSocket(wsUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('no connection to Chrome')); }); let id = 0; const wait = new Map(); let sid;
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); } else if (m.method === 'Runtime.exceptionThrown') console.log('[page]', m.params.exceptionDetails.exception?.description?.slice(0, 400)); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.log('[error]', m.params.args.map(a => a.value || a.description).join(' ').slice(0, 400)); };
const send = (method, params = {}) => new Promise((r, j) => { wait.set(++id, [r, j]); ws.send(JSON.stringify({ id, method, params, sessionId: sid })); });
const js = async (f, ...a) => { const r = await send('Runtime.evaluate', { expression: `(${f})(...${JSON.stringify(a)})`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
{ const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); ({ sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true })); }
await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: CSS[0], height: CSS[1], deviceScaleFactor: DPR, mobile: TALL }); if (TALL) await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await send('Emulation.setLocaleOverride', { locale: A.lang || 'ja-JP' }).catch(() => {});

// --- the page's own time, stopped and moved on by hand once the film begins
const shim = (SEC, RATE, lang) => {
  Object.defineProperty(navigator, 'language', { get: () => lang }); const real = performance.now.bind(performance), st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window), raf = window.requestAnimationFrame.bind(window), dn = Date.now.bind(Date), F = window.FILM = { on: false, t: 0, st }; let base = 0, d0 = 0, n = 1e9; const Q = new Map(), R = []; let ac = null, next = null, done = null; const quant = 128 / RATE;
  performance.now = () => F.on ? base + F.t : real(); Date.now = () => F.on ? d0 + F.t : dn();
  window.setTimeout = (f, ms = 0, ...a) => { if (!F.on || F.free) return st(f, ms, ...a); Q.set(++n, { f, a, at: F.t + Math.max(0, +ms || 0) }); return n; }; window.clearTimeout = k => { if (!Q.delete(k)) ct(k); };
  window.requestAnimationFrame = f => F.on ? R.push(f) : raf(f);
  const Off = window.OfflineAudioContext; window.AudioContext = window.webkitAudioContext = class extends Off { constructor() { super(2, Math.ceil((SEC + 1) * RATE), RATE); ac = this; } get state() { return 'running'; } resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } close() { return Promise.resolve(); } stopAt(t) { return super.suspend(t); } go() { return super.resume(); } };
  const stopAt = s => ac.stopAt(Math.max(1, Math.round(s / quant)) * quant);
  F.begin = async () => { base = real(); d0 = dn(); F.on = true; if (ac) { next = stopAt(1 / 1000); done = ac.startRendering(); await next; } };
  // one picture further: clocks, timers, style animations, then the game; the sound has been rendered up to here and waits
  F.tick = async (dt, go) => {
    F.t += dt * 1000; for (const [k, q] of [...Q].sort((a, b) => a[1].at - b[1].at)) if (q.at <= F.t && Q.delete(k)) q.f(...q.a); for (const f of R.splice(0)) f(base + F.t);
    if (go) RB.step(1, dt);
    for (const a of document.getAnimations()) { if (a.mine === undefined) { a.mine = +a.currentTime || 0; a.pause(); } else a.mine += dt * 1000; const e = a.effect.getComputedTiming().endTime; if (a.mine >= e) a.finish(); else a.currentTime = a.mine; }
    if (ac) { next = stopAt(F.t / 1000 + dt); ac.go(); await next; }
  };
  F.sound = async () => { if (!ac) return 0; ac.go(); const b = await done, L = b.getChannelData(0), R2 = b.getChannelData(1), u = F.pcm = new Uint8Array(L.length * 4), v = new DataView(u.buffer); for (let i = 0; i < L.length; i++) { v.setInt16(i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); v.setInt16(i * 4 + 2, Math.max(-1, Math.min(1, R2[i])) * 32767, true); } return u.length; };
  F.piece = (a, b) => { let s = ''; const y = F.pcm.subarray(a, b); for (let i = 0; i < y.length; i += 32768) s += String.fromCharCode(...y.subarray(i, i + 32768)); return btoa(s); };
};
if (!A.speed && !A.js) await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${shim})(${SEC}, ${RATE}, ${JSON.stringify(A.lang || 'ja-JP')});` });
const open = async query => { const t00 = Date.now(); await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: pathToFileURL(resolve(A.html || 'index.html')).href + '?' + query });
  for (;;) { await new Promise(r => setTimeout(r, 300)); const s = await js(() => [window.RB?.bootMs || 0, window.__fatal || '']).catch(() => [0, '']); if (s[1]) throw new Error(s[1]); if (s[0]) return ((Date.now() - t00) / 1000).toFixed(1); if (Date.now() - t00 > 9e5) throw new Error('the game does not start'); } };
if (A.js) { const f = readFileSync(A.js, 'utf8').trim(); for (const q of String(A.query || 'manual&q=high').split('|')) { const s = await open(q); console.log(`${q} (ready after ${s} s) ${JSON.stringify(await js(f, q))}`); } quit(0); await new Promise(() => {}); }
console.log(`ready after ${await open(A.speed ? `warm=1${A.q ? '&q=' + A.q : ''}` : `manual&sound&q=${A.q || 'ultra'}`)} s`);
console.log(await js(() => { const g = document.getElementById('gl').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'), P = RB.ctx.pipeline; return `${x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?'} | tier ${RB.ctx.quality.name} | drawn ${P.w}x${P.h}, canvas ${g.canvas.width}x${g.canvas.height}`; }));

if (A.speed) {
  const r = await js(async sec => { RB.seek(20, 0); const d = [], tiers = []; let last = performance.now(); const t0 = last; await new Promise(end => { const f = now => { d.push(now - last); last = now; if (now - t0 < sec * 1000) requestAnimationFrame(f); else end(); }; requestAnimationFrame(f); }); d.shift(); const s = [...d].sort((a, b) => a - b), q = p => s[Math.floor(p * (s.length - 1))], P = RB.ctx.pipeline; return { fps: +(d.length / (d.reduce((a, b) => a + b, 0) / 1000)).toFixed(1), median: q(.5), p99: q(.99), worst: q(1), over25ms: d.filter(x => x > 25).length, frames: d.length, tier: RB.ctx.quality.name, drawn: `${P.w}x${P.h}`, S: Math.round(-RB.ctx.camera.position.z) }; }, +(A.speed === true ? 30 : A.speed)); console.log(JSON.stringify(r)); quit(0);
} else {
  mkdirSync(dirname(out), { recursive: true }); const N = Math.round(SEC * FPS), dt = 1 / FPS;
  // sounds are made by workers of their own; and the words on the picture
  await js(async tall => {
    const A = RB.ctx.mods.audio; if (A.unlock) { for (let i = 0; i < 600 && !A.ready; i++) await new Promise(r => FILM.st(r, 100)); A.unlock(); }
    const s = document.createElement('style'); s.textContent = `.title .start,.rack,.title .keys,.say,.btns,.hint{display:none!important}#film{position:fixed;inset:0;pointer-events:none;z-index:9;opacity:0}#film p{position:absolute;margin:0;${tall ? 'left:0;right:0;bottom:7%;text-align:center;font-size:31px' : 'left:4.2%;bottom:7.5%;font-size:37px'};line-height:1.42;font-family:var(--brush);color:#fff8ea;text-shadow:0 0 3px #1b1410,0 0 9px rgba(20,12,8,.9),0 2px 26px rgba(20,12,8,.8)}#film b{font-weight:400;font-size:1.5em;margin-right:.45em;${tall ? 'display:block;margin:0;' : ''}}#film.black{background:#0f0b0a}`; document.head.append(s);
    const e = document.createElement('div'); e.id = 'film'; e.innerHTML = '<p></p>'; document.getElementById('ui').append(e); const v = document.createElement('div'); v.id = 'veil'; v.style.cssText = 'position:fixed;inset:0;background:#0f0b0a;opacity:1;pointer-events:none;z-index:10'; document.getElementById('ui').append(v);
    const G = RB.ctx.mods.game, em = G.player.emit; G.player.emit = function (e, ...a) { if (/^(ram|mend|clock|hit)$/.test(e)) G.loose = false; (window.SEEN ||= []).push(e); return em.call(this, e, ...a); };
    window.PLAY = (q, u) => { const g = RB.ctx.mods.game; for (const p of q.play || []) if (!p.done && u >= p[0]) { p.done = true; if (p[1] === 'loose') g.loose = true; else if (p[1] === 'click') document.querySelector(p[2])?.click(); else g.player.input(p[1]); } };
    window.CUT = async q => { const g = RB.ctx.mods.game, R = RB.ctx.mods.runner, st = g.stage; window.SHOT = q; g.loose = false; window.SEEN = []; st.swaps = (st.swaps || 0) + 1; st.due = st.fog = null; RB.ctx.mods.ui.close?.(); if ((q.who || 'ichi') !== R.who) { FILM.free = true; await R.become(q.who || 'ichi'); FILM.free = false; } if (q.box) g.book.d.box = q.box; if (q.title !== undefined) { if (q.title || q.end) g.toTitle(q.title); g.crane = q.crane ?? (q.end ? 5 : 2); } else if (q.start) { g.start(); g.auto = true; g.coach = null; } else { RB.seek(q.S, q.at, q.way, q.who); g.player.art = 1; const n = g.player.coins = q.coins ?? Math.round(40 + q.at * .13); RB.ctx.mods.ui.coins(n, 0); } document.querySelector('#film p').innerHTML = (q.name ? `<b>${q.name}</b>` : '') + (q.say || []).map(x => `<span style="display:inline-block">${x}</span>`).join(tall ? '<br>' : ''); };
    await FILM.begin();
  }, TALL);
  const silent = out.replace(/\.mp4$/, '.silent.mp4'), wav = out.replace(/\.mp4$/, '.wav'); const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS / EVERY), '-i', '-', '-vf', `scale=${Math.round(CSS[0] * DPR / 2) * 2}:${Math.round(CSS[1] * DPR / 2) * 2}:in_range=pc:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(A.crf || 18), '-maxrate', '24M', '-bufsize', '48M', '-profile:v', 'high', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', silent], { stdio: ['pipe', 'inherit', 'inherit'] }); const over = new Promise(r => ff.on('close', r));
  let i = 0; const t0 = Date.now(), log = [];
  for (const q of LIST) { const n = Math.round(q.bars * BAR * FPS); await js(q => CUT(q), q);
    for (let k = 0; k < n; k++, i++) {
      const r = await js(async (dt, u, left, first, say, draw) => { const c = v => Math.max(0, Math.min(1, v)); document.getElementById('film').style.opacity = say ? c((u - .25) / .3) * c((left - .1) / .3) : 0; document.getElementById('veil').style.opacity = first; PLAY(SHOT, u); const T = RB.ctx.mods.game.stage; if (T.due && T.fog?.t > .3) { FILM.free = true; for (let i = 0; i < 1200 && T.due; i++) await new Promise(r => FILM.st(r, 25)); FILM.free = false; } const L = RB.ctx.pipeline, w = L.render; if (!draw) L.render = () => {}; await FILM.tick(dt, true); if (!draw) L.render = w; const P = RB.ctx.mods.game.player; return [Math.round(P.S), P.hits | 0, RB.ctx.mods.game.step, [...new Set(window.SEEN)].filter(e => /^(ram|mend|clock|thread|hit)$/.test(e)).join()]; }, dt, k * dt, (n - k) * dt, Math.max(0, i < N / 2 ? 1 - i * dt / .5 : 1 - (N - 1 - i) * dt / .7), !!q.say, i % EVERY === EVERY - 1);
      if (i % EVERY === EVERY - 1) { const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 96, optimizeForSpeed: true }); if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise(d => ff.stdin.once('drain', d)); }
      if (k === n - 1) { log.push(r); console.log(`${i + 1}/${N} pictures, ${((Date.now() - t0) / (i + 1)).toFixed(0)} ms each; shot ${SHOTS.indexOf(q)} ends at S ${r[0]}, hits ${r[1]}, step ${r[2]} ${r[3]}`); } } }
  ff.stdin.end(); await over; const len = await js(() => FILM.sound()); const parts = []; for (let a = 0; a < len; a += 3 << 20) parts.push(Buffer.from(await js((a, b) => FILM.piece(a, b), a, Math.min(len, a + (3 << 20))), 'base64'));
  if (len) { const pcm = Buffer.concat(parts), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); writeFileSync(wav, Buffer.concat([h, pcm])); }
  const run = a => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) throw new Error('ffmpeg failed'); };
  run(['-i', silent, ...(len ? ['-i', wav, '-af', `afade=t=out:st=${(SEC - 1.2).toFixed(2)}:d=1.2`, '-c:a', 'aac', '-b:a', '256k', '-shortest'] : []), '-c:v', 'copy', '-movflags', '+faststart', out]); rmSync(silent); if (!A.wav) rmSync(wav, { force: true });
  if (A.sheet) { const n = +A.sheet, c = TALL ? 8 : 4; run(['-i', out, '-vf', `fps=${(n / SEC).toFixed(4)},scale=${TALL ? 270 : 480}:-2,tile=${c}x${Math.ceil(n / c)}`, '-frames:v', '1', out.replace(/\.mp4$/, '.jpg')]); }
  console.log(`film ${out}, ${SEC} s, ${N} pictures, ${len ? 'with' : 'WITHOUT'} sound`); quit(0);
}
