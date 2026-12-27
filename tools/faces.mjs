// The pictures of the couriers for the shelf 飛脚 (src/ui/faces/*.webp): the real models against the sky of the day. node tools/faces.mjs [--html .shots/x.html] [--only tsugi,ito] [--sheet .shots/faces.png]   (about 6 s each after 50 s of start: two halves can run side by side)
// needs a dev build (node tools/build.mjs --dev --out .shots/x.html), Chromium and python3 with Pillow (it makes the small ones)
import { createRequire } from 'node:module'; import { writeFileSync, mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { dirname, resolve, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), av = process.argv, arg = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; }, html = resolve(arg('html', join(root, '.shots/cast.html'))), out = join(root, '.shots/faces'), PX = 512, SIZE = 184; mkdirSync(out, { recursive: true });
// where the picture has its middle: a step to the right, height above the roof; and its height, in metres
const SET = { ichi: [.025, 1.588, .64], chahakobi: [.055, 1.342, .66], hako: [.025, 1.194, .84], tomoshibi: [.032, 1.522, .64], ito: [.047, 1.654, .54], tokei: [.005, 1.72, .66], tsugi: [.016, 1.339, .72] };
const ids = arg('only', Object.keys(SET).join()).split(','), b = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: PX, height: PX }, deviceScaleFactor: 1 }); p.on('pageerror', e => console.log('[page]', e.message)); await p.goto(`file://${html}?manual&q=${arg('q', 'medium')}&noprobe&probes=0&only=runner,game,boats,canal`); await p.waitForFunction(() => window.RB?.bootMs || window.__fatal, null, { timeout: 200000, polling: 300 });
  for (const id of ids) {
    const d = await p.evaluate(async ([id, cx, cy, h]) => {
      const { ctx } = RB, R = ctx.mods.runner; await R.become(id); RB.seek(60); ctx.mods.game.hold = true; ctx.daylight.force('day'); R.debug('idle', 1.2); const g = R.group.position;
      const l = 3.4, a = .52, fov = 2 * Math.atan(h / 2 / l), x = g.x - Math.cos(a) * cx, z = g.z + Math.sin(a) * cx; ctx.freeCam = () => { const C = ctx.camera; C.fov = fov * 180 / Math.PI; C.updateProjectionMatrix(); C.position.set(x - Math.sin(a) * l, g.y + cy + .16, z - Math.cos(a) * l); C.lookAt(x, g.y + cy, z); }; ctx.pipeline.reset = true;
      for (let i = 0; i < 10; i++) RB.step(1); return document.getElementById('gl').toDataURL('image/png'); }, [id, ...SET[id]]);
    writeFileSync(join(out, id + '.png'), Buffer.from(d.split(',')[1], 'base64')); console.log(id);
  }
} finally { await b.close(); }
execFileSync('python3', ['-c', `import sys
from PIL import Image
o,src,px,sheet,*ids=sys.argv[1:]; px=int(px); a=[]
for i in ids:
  m=Image.open(f'{src}/{i}.png').convert('RGB').resize((px,px),Image.LANCZOS); m.save(f'{o}/{i}.webp',quality=82,method=6); a.append(m)
if sheet!='-':
  s=Image.new('RGB',(px*len(a),px)); [s.paste(m,(k*px,0)) for k,m in enumerate(a)]; s.save(sheet)`, join(root, 'src/ui/faces'), out, String(SIZE), arg('sheet', '-'), ...ids]);
