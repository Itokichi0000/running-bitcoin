// Rows that stand where a zone module is not written yet, made only from the architecture kit (wa.js): a demonstration of how a zone is built with it. ?wa=<room> shows the showroom instead.
import { zone, waterHalf, CANAL } from '../config.js';
import * as WA from './wa.js';
import show from './wa_show.js';

const { SURF } = WA, Y = CANAL.QUAY_Y;
// per zone: what bank() gets, and what stands once at a fixed place (metres after the start of the zone)
const ROWS = {
  spring: { bank: { kinds: [[7, 'machiya'], [2, 'hatago'], [1.4, 'kura'], [1, 'gap']], landings: 2 }, at: [[95, k => WA.archBridge(k, {}), 13], [215, k => WA.coveredBridge(k, {}), 6]] },
  matsuri: { bank: { kinds: [[4, 'machiya'], [4, 'hatago'], [.6, 'kura'], [.6, 'gap']], stalls: 5, strings: 3, dense: .3 }, at: [[60, k => WA.archBridge(k, { seed: 2 }), 13], [150, k => { k.translate(-23.4, Y, 0); WA.drumTower(k, {}); }], [230, k => WA.archBridge(k, {}), 13], ...[20, 100, 125, 185, 205, 270].map(a => [a, k => WA.festoon(k, {})])] },
  torii: { bank: { houses: false, face: 'boulder', ground: SURF.GROUND, groundTint: '#b7ad92', landings: 0, stairs: 1, lamps: 9, dense: 0, moor: 0 }, at: Array.from({ length: 13 }, (_, i) => [6 + i * 9, k => WA.torii(k, { W: 26.8, H: 15.2, y0: -1.5, seed: i, worn: i % 4 / 4, rope: i % 6 === 0 })]) },
  mill: { bank: { kinds: [[5, 'minka'], [2, 'kura'], [1, 'nagaya'], [2, 'gap']], opts: { nagaya: { cover: 'shingle' } }, landings: 2, face: 'boulder', back: 0 }, at: [[70, k => WA.stoneArch(k, {})]] },
  vault: { bank: { kinds: [[5, 'kura'], [1, 'machiya']], dense: .5 }, at: [[8, k => WA.waterGate(k, {})]] },
  gorge: { works: 1, at: [[90, k => WA.ropeBridge(k, [-34, 12.5, 0], [34, 13.5, 0], { sag: 2.2 })]] },
  castle: { snow: .75, bank: { houses: false, face: 'boulder', lamps: 14, dense: 0, stairs: 0, landings: 0 }, walls: 1, at: [[180, k => { k.translate(-62, Y, 0); WA.keep(k, {}); }], [296, k => WA.waterGate(k, {})]] },
  neon: { bank: { kinds: [[3, 'machiya'], [5, 'hatago']], strings: 3, stalls: 3 }, at: [[60, k => WA.archBridge(k, {}), 13], [160, k => WA.coveredBridge(k, { red: true }), 6], ...[25, 105, 200].map(a => [a, k => WA.festoon(k, { cols: ['#ff9a4a', '#ff4a5a', '#ffe0b0'] })])] },
};
export function massing(ctx, id, { kinds, snow = 0 } = {}) {
  const room = ctx.params.get('wa'); if (room) return show(ctx, id, room);
  const z = zone(id), R = ROWS[id] || ROWS.spring; snow = R.snow ?? snow;
  for (let s = z.s0, i = 0; s < z.s1; s += 60, i++) { const clear = R.at.filter(a => a[2]).map(a => [z.s0 + a[0] - s - 1, z.s0 + a[0] - s + a[2]]).filter(a => a[1] > 0 && a[0] < 60); const len = Math.min(60, z.s1 - s), x = waterHalf(s + 1) + .1, seed = z.s0 / 10 + i % 3 * 7 + 1;
    WA.chunk(ctx, { s0: s, s1: s + len, name: id, seed, snow, share: `${id}|${i % 3}|${clear}`, build(k) {
      if (R.works) WA.aqueduct(k, { L: len, seed }); else for (const side of ['L', 'R']) { WA.bank(k, side, { x, len, seed, clear, ...(kinds ? { kinds } : {}), ...R.bank });
        if (R.walls) k.at(side, (side === 'L' ? -1 : 1) * 20.6, Y, 0, len, () => { WA.castleBase(k, { W: len, D: 6, H: 6.5, faces: 'f', seed }); k.push().translate(0, 6.76, -.5); WA.whiteWall(k, { W: len, seed, boards: i % 2 === 0 }); k.pop(); if (i % 2) { k.push().translate(len * .4, 6.7, -1.5); WA.yagura(k, { seed }); k.pop(); } }); } } }); }
  for (const [p, fn] of R.at) if (z.s0 + p < z.s1) WA.chunk(ctx, { s0: z.s0 + p, s1: z.s0 + p + 8, name: id + '-piece', snow, lodDist: 220, build: fn });
  return {};
}
