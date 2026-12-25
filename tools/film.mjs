#!/usr/bin/env node
// Records continuous autopilot gameplay frame by frame (offline, any speed of machine) and reports discontinuities.
//   node tools/film.mjs --html index.html --out .shots/film.mp4 --S 0 --sec 10 [--fps 30] [--w 640 --h 360] [--q medium] [--query ...] [--ui] [--sheet 12]
import { createRequire } from 'node:module'; import { spawn, execFileSync } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { resolve, dirname } from 'node:path';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const A = {}; const av = process.argv.slice(2); for (let i = 0; i < av.length; i++) if (av[i].startsWith('--')) { const k = av[i].slice(2); A[k] = av[i + 1] === undefined || av[i + 1].startsWith('--') ? true : av[++i]; }
const W = +(A.w || 640), H = +(A.h || 360), FPS = +(A.fps || 30), N = Math.round(+(A.sec || 8) * FPS), out = resolve(A.out || '.shots/film.mp4'), S = +(A.S || 0); mkdirSync(dirname(out), { recursive: true });
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
p.on('console', m => m.type() === 'error' && console.log('[error]', m.text().slice(0, 500))); p.on('pageerror', e => console.log('[pageerror]', e.message));
await p.goto(`file://${resolve(A.html || 'index.html')}?manual&q=${A.q || 'medium'}&${A.query || ''}`); await p.waitForFunction(() => window.RB?.bootMs || window.__fatal, null, { timeout: 420000, polling: 300 });
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
await p.evaluate(S => { RB.seek(S); RB.step(6, 1 / 60); }, S); const t0 = Date.now(); let log = [];
for (let i = 0; i < N; i++) {
  const r = await p.evaluate(([dt, ui]) => { const s = RB.step(1, dt), g = RB.ctx.mods.game; const o = { s: Math.round(-s.z), c: s.calls, t: +(s.tris / 1e6).toFixed(2), st: g.player.state, coins: g.player.coins, hits: g.player.hits | 0 }; if (!ui) o.img = document.getElementById('gl').toDataURL('image/jpeg', .93).split(',')[1]; return o; }, [1 / FPS, !!A.ui]);
  const img = A.ui ? await p.screenshot({ type: 'jpeg', quality: 93 }) : Buffer.from(r.img, 'base64'); delete r.img; log.push(r); if (!ff.stdin.write(img)) await new Promise(d => ff.stdin.once('drain', d));
  if (i % 60 === 59) console.log(`${i + 1}/${N} ${((Date.now() - t0) / (i + 1)).toFixed(0)}ms/frame S=${r.s} calls=${r.c} tris=${r.t}M coins=${r.coins} hits=${r.hits}`); }
ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close(); console.log(`film ${out} ${N} frames, max calls ${Math.max(...log.map(x => x.c))}, max tris ${Math.max(...log.map(x => x.t))}M, hits ${log.at(-1).hits}`);
if (A.sheet) { const n = +A.sheet, c = 3; execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', out, '-vf', `select='not(mod(n\\,${Math.max(1, Math.floor(N / n))}))',scale=640:-2,tile=${c}x${Math.ceil(n / c)}`, '-frames:v', '1', '-vsync', '0', out.replace(/\.mp4$/, '.png')]); console.log('sheet', out.replace(/\.mp4$/, '.png')); }
