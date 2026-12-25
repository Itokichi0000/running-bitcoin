// Bundles src/main.js into ONE self-contained index.html (no network requests at runtime).
//   node tools/build.mjs [--dev] [--out file.html]
import { build, transform } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const dev = argv.includes('--dev');
const outIdx = argv.indexOf('--out');
const out = resolve(root, outIdx >= 0 ? argv[outIdx + 1] : 'index.html');

// strip comments / indentation from /* glsl */`...` strings in production builds
const glslMin = {
  name: 'glsl-min',
  setup(b) {
    b.onLoad({ filter: /src[\\/].*\.js$/ }, async args => {
      let code = readFileSync(args.path, 'utf8');
      // several people edit this tree at once: if a file is momentarily broken, fall back to its last good version (dev builds only)
      if (dev) {
        const lg = resolve(root, '.cache/lastgood', relative(root, args.path));
        try { await transform(code, { loader: 'js' }); mkdirSync(dirname(lg), { recursive: true }); writeFileSync(lg, code); }
        catch (e) { console.warn(`!! SYNTAX ERROR in ${relative(root, args.path)} — using last good copy if any\n   ${String(e.message).split('\n').slice(0, 3).join('\n   ')}`); try { code = readFileSync(lg, 'utf8'); } catch { throw e; } }
        return { contents: code, loader: 'js' };
      }
      code = code.replace(/\/\*\s*glsl\s*\*\/\s*`([\s\S]*?)`/g, (m, s) =>
        '`' + s.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s+/g, '\n').replace(/\n{2,}/g, '\n') + '`');
      return { contents: code, loader: 'js' };
    });
  },
};

const res = await build({
  entryPoints: [resolve(root, 'src/main.js')],
  bundle: true, write: false, format: 'iife', target: 'es2022',
  minify: !dev, legalComments: 'none', logLevel: 'warning',
  loader: { '.woff2': 'dataurl', '.css': 'text', '.html': 'text' },
  plugins: [glslMin],
});
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const css = readFileSync(resolve(root, 'src/ui/style.css'), 'utf8');
const html = readFileSync(resolve(root, 'src/template.html'), 'utf8')
  .replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`built ${out} (${(html.length / 1024).toFixed(0)} KB)`);
