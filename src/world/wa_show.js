// Showroom of the architecture kit. Not part of the game: stub.js calls it when the page is opened with ?wa=<room>
//   tools/shot.mjs --query 'only=canal,spring&noprobe&wa=street&n=3'     both sides of a canal, 120 m, seed 3
//   ...&wa=machiya&c=4&dx=8&x0=-16&s=22                                   four variants of any function of wa.js side by side (o={"W":9} options)
//   ...&wa=list&f=[["pagoda",-3,40,{"tiers":5}],["torii",6,20,{}]]        anything anywhere: [function, x, metres ahead, options, height of the ground = 1.6, side = "F"]
//   ...&wa=props                                                          the small things in two rows        snow=.8  lod  land=0 (water instead of ground)
import * as THREE from 'three';
import * as WA from './wa.js';
import { SURF } from '../gfx/surf_ids.js';
import { zone } from '../config.js';
export default function show(ctx, id, room) {
  const q = (n, d) => ctx.params.has(n) ? +ctx.params.get(n) : d, z = zone(id), k = new WA.Kit({ lod: ctx.params.has('lod'), snow: q('snow', 0) }), o = new THREE.Group(), n = q('n', 1), S = q('s', 22), T0 = performance.now(), marks = [];
  const put = (f, x, s, opts = {}, y = 1.6, side = 'F') => k.at(side, x, y, s, opts.W || 0, () => { const t = k.tris, fn = WA[f]; fn.length === 4 ? fn(k, 0, 0, 0, opts) : fn(k, opts); marks.push(f + ' ' + (k.tris - t)); });
  if (q('land', 1) && room !== 'street') k.g.set(SURF.PAVING, '#ddd6c8').box(-70, -3, -300, 70, 1.6, 6, { skip: '-y,-z' });
  if (room === 'street') { for (const s of ['L', 'R']) { const d = s === 'L' ? -1 : 1; k.at(s, d * 13.4, 0, 0, 120, () => WA.quay(k, { W: 120, D: 40 })); const A = WA.street(k, s, { x: 16.8, y: 1.6, s: 0, len: 120, seed: n + (d > 0 ? 1 : 0) }); marks.push(A.map(b => b.kind[0] + b.W).join(' ')); } }
  else if (room === 'list') for (const a of JSON.parse(ctx.params.get('f'))) put(...a);
  else if (room === 'props') { const P = [['bucket'], ['tub'], ['pot'], ['barrel'], ['bale'], ['crate'], ['chest'], ['well'], ['shrine'], ['fireBuckets'], ['cart'], ['bench', { umbrella: true }], ['wagasa'], ['firewood'], ['ladder'], ['broom'], ['stoneLantern'], ['barrelStack'], ['baleStack'], ['yatai', { kind: 0 }], ['yatai', { kind: 1, a: '#2d5a86' }], ['yatai', { kind: 2, roofKind: 'wood' }], ['taiko']]; k.at('F', 0, 1.6, S, 0, () => { let x = -8, y = 0; for (const [f, opt] of P) { const w = { cart: 3.4, yatai: 3.4, bench: 3.4, barrelStack: 2.8, baleStack: 2, well: 2.2, shrine: 2, taiko: 1.8, wagasa: 2.6, firewood: 2 }[f] || 1; if (x + w > 9) { x = -8; y -= 3.6; } const t = k.tris; WA[f](k, x + w / 2, 0, y, opt); marks.push(f + ' ' + (k.tris - t)); x += w; } }); }
  else for (let i = 0; i < q('c', 3); i++) put(room, q('x0', -12) + i * q('dx', 9), S, { seed: n + i, ...JSON.parse(ctx.params.get('o') || '{}') });
  o.add(k.group(ctx)); ctx.world.add({ s0: z.s0, s1: z.s0 + 200, object: o, name: 'wa-show' }); console.warn('wa', room, 'triangles', k.g.tris, '+ cloth', k.c.tris, JSON.stringify(marks), Math.round(performance.now() - T0) + ' ms'); return {};
}
