#!/usr/bin/env node
// Cost table of the game: triangles and draw calls per pass and per owner at several places, geometry memory per zone. Nothing is drawn, so it is quick and disturbs nobody. Eight frames per place: every shadow map is drawn in at least one of them.
//   --way: metres of the way (src/course.js, 0 .. 16320) and not of the ring: with the seams where he runs through a place again
//   node tests/cost.mjs [html] [--way] [--S 0,60,120 | --from 0 --to 2040 --step 60] [--q medium] [--query "only=canal,spring,life,boats,props,runner,game,weather,horizon"]
import { createRequire } from 'node:module'; import { resolve } from 'node:path'; const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const A = {}, pos = []; const av = process.argv.slice(2); for (let i = 0; i < av.length; i++) if (av[i].startsWith('--')) { const k = av[i].slice(2); A[k] = av[i + 1] === undefined || av[i + 1].startsWith('--') ? true : av[++i]; } else pos.push(av[i]);
const S = A.S ? String(A.S).split(',').map(Number) : Array.from({ length: Math.ceil(((+A.to || 2040) - (+A.from || 0)) / (+A.step || 60)) }, (_, i) => (+A.from || 0) + i * (+A.step || 60));
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist'] }); try {
  const p = await b.newPage({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1 }); p.on('console', m => m.type() === 'error' && console.log('[error]', m.text().slice(0, 600))); p.on('pageerror', e => console.log('[pageerror]', e.message));
  await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype; for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'generateMipmap', 'clear']) P[n] = function () {}; });      // three.js counts what it asks for: nothing has to be drawn
  await p.goto(`file://${resolve(pos[0] || 'index.html')}?manual&noprobe&q=${A.q || 'medium'}&${A.query || ''}`); await p.waitForFunction(() => window.RB?.bootMs || window.__fatal, null, { timeout: 1500000, polling: 300 });
  const head = []; for (let i = 0; i < S.length; i += 4) { const L = (await p.evaluate(l => RB.report(l, 8), S.slice(i, i + 4).map(s => (A.way ? { V: s } : s)))).split('\n'); if (!i) console.log(L[0]); for (const l of L.slice(1, -1)) console.log(l); head[0] = L.at(-1); } console.log(head[0]);
} finally { await b.close(); }
