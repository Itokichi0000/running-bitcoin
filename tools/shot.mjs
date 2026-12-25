#!/usr/bin/env node
// Deterministic screenshots of the game (software GL, so keep sizes small).
//   node tools/shot.mjs --html .shots/x.html --out .shots/x.png [--w 960 --h 540] [--q medium] [--query "only=a,b&probes=0"] \
//        --S 120,700  [--cam '{"y":7,"pitch":-14,"yaw":0,"x":0,"speed":23}'] [--steps 10] [--eval "js run before stepping"] [--full (page screenshot incl. DOM UI)]
// Several --S values reuse one page (much faster than several runs). Output: x-<S>.png. Prints console errors + draw stats.
import { createRequire } from 'node:module'; import { mkdirSync, openSync, closeSync, unlinkSync, statSync, writeFileSync } from 'node:fs'; import { resolve, dirname } from 'node:path';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const A = {}; const av = process.argv.slice(2); for (let i = 0; i < av.length; i++) if (av[i].startsWith('--')) { const k = av[i].slice(2); A[k] = av[i + 1] === undefined || av[i + 1].startsWith('--') ? true : av[++i]; }
const html = resolve(A.html || 'index.html'), out = A.out || '.shots/shot.png'; mkdirSync(dirname(resolve(out)), { recursive: true });
// at most SLOTS renders run at once on this machine
const SLOTS = 3; const lockDir = '/tmp/rb-slots'; mkdirSync(lockDir, { recursive: true }); let lock; const free = () => { if (lock) { try { unlinkSync(lock); } catch {} lock = null; } }; process.on('exit', free); process.on('SIGINT', () => process.exit(1)); process.on('SIGTERM', () => process.exit(1));
while (!lock) { for (let i = 0; i < SLOTS && !lock; i++) { const f = `${lockDir}/${i}`; try { closeSync(openSync(f, 'wx')); lock = f; } catch { try { if (Date.now() - statSync(f).mtimeMs > 6e5) unlinkSync(f); } catch {} } } if (!lock) await new Promise(r => setTimeout(r, 700)); }
const W = +(A.w || 960), H = +(A.h || 540); const t0 = Date.now(); const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); let errs = 0;
  p.on('console', m => { const t = m.type(); if ((t === 'error' || t === 'warning') && !/GPU stall|useProgram: program/.test(m.text()) && errs++ < 14) console.log(`[${t}]`, m.text().slice(0, 1800)); }); p.on('pageerror', e => console.log('[pageerror]', e.stack?.slice(0, 1200)));
  await p.goto(`file://${html}?manual&q=${A.q || 'medium'}&${A.query || ''}`); await p.waitForFunction(() => window.RB?.bootMs || window.__fatal, null, { timeout: 420000, polling: 300 });
  const fatal = await p.evaluate(() => window.__fatal); if (fatal) { console.log('FATAL', fatal); process.exitCode = 1; }
  console.log('boot', await p.evaluate(() => RB.bootMs + 'ms ' + JSON.stringify(RB.timing)));
  const Ss = String(A.S ?? '0').split(',').map(Number); const steps = +(A.steps || 10);
  for (const S of Ss) {
    if (A.cam) await p.evaluate(([S, c]) => RB.cam({ S, ...c }), [S, A.cam === true ? {} : JSON.parse(A.cam)]); else await p.evaluate(S => RB.seek(S), S);
    if (A.eval) { const r = await p.evaluate(A.eval); if (r !== undefined) console.log('eval ->', typeof r === 'string' ? r : JSON.stringify(r)); }
    const t1 = Date.now(); let st; for (let i = 0; i < steps; i++) st = await p.evaluate(() => RB.step(1)); const f = Ss.length > 1 ? out.replace(/(\.\w+)$/, `-${S}$1`) : out;
    if (A.full) await p.screenshot({ path: f }); else { const d = await p.evaluate(() => document.getElementById('gl').toDataURL('image/png')); writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); }
    console.log(`S=${S} -> ${f}  ${((Date.now() - t1) / steps).toFixed(0)}ms/frame  calls=${st.calls} tris=${(st.tris / 1e6).toFixed(2)}M`);
  }
} finally { await b.close(); free(); } console.log(`total ${((Date.now() - t0) / 1000).toFixed(1)}s`);
