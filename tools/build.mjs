// Bundles src/main.js into ONE self-contained index.html (no network requests at runtime).
//   node tools/build.mjs [--dev] [--out file.html]
import { build, transform } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const dev = argv.includes('--dev');
const outIdx = argv.indexOf('--out');
const out = resolve(root, outIdx >= 0 ? argv[outIdx + 1] : 'index.html');

const override = new Set();   // dev only: files that broke this build and are replaced by their last working version
const lastOk = f => { const r = relative(root, f); try { return readFileSync(resolve(root, '.cache/ok', r), 'utf8'); } catch {} return execFileSync('git', ['show', `HEAD:${r}`], { cwd: root, encoding: 'utf8' }); };
const loaded = new Map();

// strip comments / indentation from /* glsl */`...` strings in production builds
const glslMin = {
  name: 'glsl-min',
  setup(b) {
    b.onLoad({ filter: /src[\\/].*\.js$/, namespace: 'file' }, async args => {
      let code = readFileSync(args.path, 'utf8');
      // several people edit this tree at once: if a file is momentarily broken, fall back to its last good version (dev builds only)
      if (dev && override.has(args.path)) return { contents: lastOk(args.path), loader: 'js' };
      if (dev) {
        const lg = resolve(root, '.cache/lastgood', relative(root, args.path));
        try { await transform(code, { loader: 'js' }); mkdirSync(dirname(lg), { recursive: true }); writeFileSync(lg, code); }
        catch (e) { console.warn(`!! SYNTAX ERROR in ${relative(root, args.path)} — using last good copy if any\n   ${String(e.message).split('\n').slice(0, 3).join('\n   ')}`); try { code = readFileSync(lg, 'utf8'); } catch { throw e; } }
        loaded.set(args.path, code); return { contents: code, loader: 'js' };
      }
      code = code.replace(/\/\*\s*glsl\s*\*\/\s*`([\s\S]*?)`/g, (m, s) =>
        '`' + s.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s+/g, '\n').replace(/\n{2,}/g, '\n') + '`');
      return { contents: code, loader: 'js' };
    });
  },
};

// import CODE from 'worker:./x.js'  ->  the bundled worker source as a string
const workerText = { name: 'worker-text', setup(b) {
  b.onResolve({ filter: /^worker:/ }, a => ({ path: resolve(a.resolveDir, a.path.slice(7)), namespace: 'worker' }));
  b.onLoad({ filter: /.*/, namespace: 'worker' }, async a => { const r = await build({ entryPoints: [a.path], bundle: true, write: false, format: 'iife', target: 'es2022', minify: !dev, legalComments: 'none' }); return { contents: r.outputFiles[0].text, loader: 'text' }; });
} };
const run = () => build({
  entryPoints: [resolve(root, 'src/main.js')],
  bundle: true, write: false, format: 'iife', target: 'es2022',
  minify: !dev, legalComments: 'none', charset: 'utf8', logLevel: dev ? 'silent' : 'warning',
  loader: { '.woff2': 'dataurl', '.css': 'text', '.html': 'text' },
  plugins: [glslMin, workerText],
});
let res; for (let i = 0; ; i++) {
  try { res = await run(); break; } catch (e) {
    if (!dev || i > 8) throw e; const bad = (e.errors || []).map(x => x.location?.file && resolve(root, x.location.file)).filter(f => f && !override.has(f)); if (!bad.length) throw e;
    for (const er of e.errors) console.warn(`!! ${er.location?.file}:${er.location?.line} ${er.text} — using the last working version of that file`); for (const f of bad) override.add(f);
  }
}
if (dev) for (const [f, code] of loaded) if (!override.has(f)) { const o = resolve(root, '.cache/ok', relative(root, f)); mkdirSync(dirname(o), { recursive: true }); writeFileSync(o, code); }
// Japanese text needs its characters in the cut-down fonts
{ const have = new Set(readFileSync(resolve(root, 'src/fonts/glyphs.txt'), 'utf8')), miss = new Set(); for (const c of res.outputFiles[0].text.replace(/base64,[A-Za-z0-9+/=]+/g, '')) if (c >= '\u3000' && c <= '\u9fff' && !have.has(c)) miss.add(c); if (miss.size) console.warn(`!! characters missing in the fonts: ${[...miss].join('')} — run  python3 tools/fonts.py`); }
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const css = readFileSync(resolve(root, 'src/ui/style.css'), 'utf8');
const html = readFileSync(resolve(root, 'src/template.html'), 'utf8')
  .replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`built ${out} (${(html.length / 1024).toFixed(0)} KB)`);
