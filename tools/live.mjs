#!/usr/bin/env node
// A page that stays open, for work on the far places: a new version of a place is swapped in without a boot.
//   node tools/live.mjs --dir /tmp/live1 [--html .shots/x.html --w 960 --h 540 --q high --query "only=far,canal,life,horizon,weather&noprobe&farprobe"] &
//   then drop jobs into the folder:  <n>.json = { id: 'sea', S: [2050, 2110], cam: {..}, steps: 6, out: '.shots/sea.png', eval: 'js', keep: true (no new version), ms: 300 }      answer: <n>.txt
import { createRequire } from 'node:module'; import { mkdirSync, readdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs'; import { resolve, dirname } from 'node:path'; import { build } from 'esbuild';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const A = {}; const av = process.argv.slice(2); for (let i = 0; i < av.length; i++) if (av[i].startsWith('--')) { const k = av[i].slice(2); A[k] = av[i + 1] === undefined || av[i + 1].startsWith('--') ? true : av[++i]; }
const root = resolve(import.meta.dirname, '..'), dir = A.dir || '/tmp/live1', html = resolve(A.html || '.shots/x.html'); mkdirSync(dir, { recursive: true }); let log = []; const W = +(A.w || 960), H = +(A.h || 540);
const three = { name: 'three-of-the-page', setup(b) { b.onResolve({ filter: /^three$/ }, () => ({ path: 'three', namespace: 'page' })); b.onLoad({ filter: /.*/, namespace: 'page' }, () => ({ contents: 'module.exports = window.RB.THREE;', loader: 'js' })); } };
const hot = async () => (await build({ stdin: { contents: `import { make } from './src/world/far/make.js'; import { PLACES } from './src/world/far/places.js'; import { FORMAT } from './src/gfx/geo.js'; import { setSigns, signTable } from './src/world/signs.js';
  window.__hot = async id => { const c = RB.ctx, t = performance.now(); FORMAT.lean = c.quality.lean; setSigns(c.mods.far.signTable()); const d = make(id, c.quality, c.mods.far.around(id)), ms = Math.round(performance.now() - t); const n = d.parts.map(({ o, p }) => (o.name || '') + ' ' + ['near', 'mid', 'far'].map(k => p[k] ? Math.round(p[k].index.count / 300) / 10 : '-').join('/')).join(', '), mb = d.parts.reduce((a, { p }) => a + Object.values(p).reduce((s, g) => s + (g?.isBufferGeometry ? g.index.array.byteLength + Object.values(g.attributes).reduce((x, y) => x + y.array.byteLength, 0) : 0), 0), 0) / 1e6; await c.mods.far.swap(id, PLACES[id], d); return id + ' ' + ms + ' ms, ' + mb.toFixed(1) + ' MB, k tris: ' + n; };`, resolveDir: root }, bundle: true, write: false, format: 'iife', target: 'es2022', loader: { '.woff2': 'empty', '.webp': 'empty' }, plugins: [three], logLevel: 'silent' })).outputFiles[0].text;
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
p.on('console', m => { const t = m.type(); if ((t === 'error' || t === 'warning') && !/GPU stall|useProgram: program/.test(m.text()) && log.length < 14) log.push(`[${t}] ` + m.text().slice(0, 1500)); }); p.on('pageerror', e => log.push('[pageerror] ' + e.stack?.slice(0, 900)));
await p.goto(`file://${html}?manual&q=${A.q || 'high'}&${A.query || 'only=far,canal,life,horizon,weather&noprobe&farprobe'}`); await p.waitForFunction(() => window.RB?.bootMs || window.__fatal, null, { timeout: 420000, polling: 300 });
writeFileSync(`${dir}/ready.txt`, `boot ${await p.evaluate(() => window.__fatal || RB.bootMs)} ms\n${log.join('\n')}\n`); let idle = Date.now();
while (Date.now() - idle < 3 * 3600e3 && !existsSync(`${dir}/stop`)) {
  const f = readdirSync(dir).filter(x => /^\d+\.json$/.test(x)).sort((a, b) => parseInt(a) - parseInt(b))[0]; if (!f) { await new Promise(r => setTimeout(r, 250)); continue; }
  idle = Date.now(); log = []; const J = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')), t0 = Date.now(), n = parseInt(f); renameSync(`${dir}/${f}`, `${dir}/${n}.run`);
  try {
    if (J.id && !J.keep) { await p.evaluate(await hot()); log.push(await p.evaluate(id => __hot(id), J.id)); }
    for (const S of J.S || []) { if (J.cam) await p.evaluate(([S, c]) => RB.cam({ S, ...c }), [S, J.cam]); else await p.evaluate(([S, at, way]) => RB.seek(S, at, way), [S, J.at, J.way]); if (J.eval) { const r = await p.evaluate(J.eval); if (r !== undefined) log.push('eval -> ' + (typeof r === 'string' ? r : JSON.stringify(r))); }
      const t1 = Date.now(); let st; for (let i = 0; i < (J.steps || 6); i++) st = await p.evaluate(() => RB.step(1)); const o = (J.out || `${dir}/${n}.png`).replace(/(\.\w+)$/, (J.S.length > 1 ? `-${S}` : '') + '$1'); mkdirSync(dirname(resolve(root, o)), { recursive: true });
      const d = await p.evaluate(() => document.getElementById('gl').toDataURL('image/png')); writeFileSync(resolve(root, o), Buffer.from(d.split(',')[1], 'base64')); log.push(`S=${S} ${Date.now() - t1} ms calls=${st.calls} tris=${(st.tris / 1e6).toFixed(2)}M -> ${o}`); }
  } catch (e) { log.push('FAILED ' + String(e.stack || e).slice(0, 1500)); }
  writeFileSync(`${dir}/${n}.tmp`, log.join('\n') + `\n${((Date.now() - t0) / 1000).toFixed(1)} s\n`); renameSync(`${dir}/${n}.tmp`, `${dir}/${n}.txt`);
}
await b.close();
