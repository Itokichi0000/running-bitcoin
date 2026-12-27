// The seven couriers (src/game/cast): their shading, their bodies, their places in the shop. Without a browser, in two halves that can run side by side. Run: node tests/cast.test.mjs [shade|body]
//   What has to hold: every change of skins.js finds its words in the texts of runner_mat.js, in the dev build and in the release build; whoever has been somebody else is afterwards the same as before, to the byte; the budgets; every one of them has a price, a name, an art, a picture
import { readFileSync, existsSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { strip } from '../tools/glsl.mjs';
import { CAST, become } from '../src/game/cast/index.js';
import { buildHero } from '../src/game/runner_body.js';
import { compose } from '../src/game/runner_compose.js';
import { Frames, NB } from '../src/game/runner_rig.js';
import { Animator } from '../src/game/runner_anim.js';
import { WHO, ARTS, kitOf } from '../src/game/goods.js';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), half = process.argv[2] || '', ids = Object.keys(CAST); if (half && !['shade', 'body'].includes(half)) { console.log(`unknown half ${half}`); process.exit(2); }
let bad = 0; const ok = (n, v, m = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, m); }, md5 = a => createHash('md5').update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)).digest('hex').slice(0, 8);

if (half !== 'body') {
  // --- 1. shop and folder know the same seven
  ok('the shop sells whom the folder holds', WHO.length === 7 && WHO.every(w => CAST[w.id]?.id === w.id) && ids.every(i => WHO.some(w => w.id === i)), ids.join(' '));
  ok('one is free, the others cost more and more', WHO.filter(w => !w.price).map(w => w.id).join() === 'ichi' && WHO.slice(1).every((w, i) => w.price > (WHO[i].price || 0)), WHO.map(w => w.price || 0).join(' '));
  const arts = WHO.map(w => w.art).filter(Boolean); ok('everybody but the first has an art of his own', arts.length === 6 && new Set(arts).size === 6 && arts.every(a => ARTS[a]) && WHO.every(w => (kitOf({}, w.id).art || '') === (w.art || '')), arts.join(' '));
  ok('everybody has a picture', ids.every(i => existsSync(resolve(root, `src/ui/faces/${i}.webp`))));
  { const words = readFileSync(resolve(root, 'src/ui/text.js'), 'utf8'), signs = readFileSync(resolve(root, 'src/ui/art.js'), 'utf8'), can = words.slice(words.indexOf('export const CAN'), words.indexOf('};', words.indexOf('export const CAN'))), about = words.slice(words.indexOf('  about: {')), draw = signs.slice(signs.indexOf('export const ART')); ok('every art has words and a sign, every courier a line', arts.every(a => new RegExp(`\\n  ${a}: `).test(can) && new RegExp(`\\n  ${a}: `).test(draw)) && ids.every(i => new RegExp(`\\b${i}: t\\(`).test(about)) && ids.slice(1).every(i => new RegExp(`\\n  ${i}: \\[`).test(words))); }

  // --- 2. shading, in both forms
  for (const [name, f] of [['dev', c => c], ['release', strip]]) {
    const r = await build({ stdin: { contents: `export { shader } from './src/game/runner_mat.js'; export { CAST } from './src/game/cast/index.js';`, resolveDir: root }, bundle: true, write: false, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], target: 'es2022', logLevel: 'silent', plugins: [{ name: 'form', setup(b) { b.onLoad({ filter: /src[\\/].*\.js$/ }, a => ({ contents: f(readFileSync(a.path, 'utf8')), loader: 'js' })); } }] });
    const M = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].contents).toString('base64')), one = M.shader(M.CAST.ichi), wrong = [], sizes = [];
    for (const id of ids) { let T; try { T = M.shader(M.CAST[id]); } catch (e) { wrong.push(`${id}: ${e.message}`); continue; } const all = Object.values(T).join('\n'), b = (c, d) => all.split(c).length === all.split(d).length; if (!b('{', '}') || !b('(', ')')) wrong.push(`${id}: brackets`); if (/undefined|NaN|\[object/.test(all)) wrong.push(`${id}: a hole in the text`); if (id !== 'ichi' && Object.keys(T).every(k => T[k] === one[k])) wrong.push(`${id} looks like the first`); sizes.push(`${id} ${(all.length / 1000).toFixed(1)}k`); }
    ok(`${name}: every change finds its place`, !wrong.length, wrong.join(' | ') || sizes.join(' ')); if (name === 'release') ok('release: no remark is left in them', ids.every(i => !/\/\/|\/\*/.test(Object.values(M.shader(M.CAST[i])).join('\n'))));
  }
}

if (half !== 'shade') {
  // --- 3. bodies. Budgets: what one figure may have on the card (he is alone there), triangles near the camera, triangles of the outline for the shadow
  const at = (b, n) => b.attr.find(a => a[0] === n)[1], print = b => b.attr.map(a => md5(a[1])).join('') + md5(b.index), TIERS = [[.45, 'mobile', 4.6, 62000, 15000], [1, 'high', 13, 190000, 15000]]; become('ichi'); const first = print(buildHero(.45));
  for (const [d, name, MB, near, far] of TIERS) for (const id of ids) {
    become(id); const t = performance.now(), b = buildHero(d), ms = performance.now() - t, c = compose(b, {}), P = at(b, 'position'), W = at(b, 'skinWeight'), I = at(b, 'skinIndex'), n = P.length / 3, bytes = b.attr.reduce((s, a) => s + a[1].byteLength, 0) + b.index.byteLength, wrong = [];
    let nan = 0, sum = 0, bone = 0, top = 0, out = 0; for (let i = 0; i < P.length; i++) if (!Number.isFinite(P[i])) nan++; for (let i = 0; i < n; i++) { const s = W[i * 4] + W[i * 4 + 1] + W[i * 4 + 2] + W[i * 4 + 3]; if (s < 252 || s > 258) sum++; for (let k = 0; k < 4; k++) if (W[i * 4 + k]) bone = Math.max(bone, I[i * 4 + k]); top = Math.max(top, P[i * 3 + 1]); out = Math.max(out, Math.abs(P[i * 3])); } for (const i of c.index) if (i >= n) nan++;
    if (nan) wrong.push(`${nan} broken numbers`); if (sum) wrong.push(`${sum} vertices not held`); if (bytes > MB * 1048576) wrong.push('too heavy'); if (c.near > near) wrong.push('too many triangles'); if (c.far > far) wrong.push('too many in the shadow'); if (top > 2.25 || top < 1.2) wrong.push('height'); if (d < .5 && n >= 65536) wrong.push('too many vertices for short numbers'); if (bone > 255) wrong.push('bone');
    ok(`${name} ${id}`, !wrong.length, `${wrong.join(', ')} ${(bytes / 1048576).toFixed(1)} MB, ${n} vertices, ${c.near} + ${c.far} triangles, ${top.toFixed(2)} m, ${ms.toFixed(0)} ms`);
  }
  become('ichi'); ok('after all the others the first is what he was', print(buildHero(.45)) === first);

  // --- 4. moving: nobody comes apart or sinks into the roof
  for (const id of ids) { become(id); const an = new Animator(), fr = new Frames(), wrong = []; an.snap = true; let low = 9; for (const [state, speed, T] of [['idle', 0, 1.5], ['run', 16, 1.5], ['run', 34, 1], ['jump', 24, .7], ['fall', 24, .3], ['land', 24, .2], ['slide', 24, .6], ['hit', 12, .4]]) { const st = { state, phaseT: 0, speed, vy: state === 'jump' ? 6 : state === 'fall' ? -7 : 0, vel: { x: 0, y: 0, z: -speed } }; for (let i = 0; i < T * 60; i++) { st.phaseT = i / 60; an.update(1 / 60, st, fr); let far = 0, y = 9; for (let k = 0; k < NB * 3; k++) if (!Number.isFinite(fr.p[k])) far = 99; else if (k % 3 === 1) y = Math.min(y, fr.p[k]); else far = Math.max(far, Math.abs(fr.p[k])); if (far > 3) { wrong.push(`${state} ${i}: ${far}`); break; } if (state === 'run') low = Math.min(low, y); } } ok(`${id} runs, jumps and slides in one piece`, !wrong.length && low > -.35, wrong.slice(0, 3).join(' | ') || `lowest joint in the run ${low.toFixed(2)} m`); }
}
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
