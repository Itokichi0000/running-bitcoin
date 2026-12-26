// ---------------------------------------------------------------------------
// 大蔵 — COLD STORAGE, S 940 .. 1060: the storehouse behind the mill, and the opposite of it. White plaster and black timber, three storeys of iron-barred cells with bound chests, frost, silence, thousands of keys.
//
//   S 938.6  a wall 3.4 m thick with a round door: opening 22.8 m, its middle 8.4 m above the water, so that all lanes and every jump pass under a crown of 19.8 m. Stepped plaster edges, two half-round leaves
//            that stand open towards the mill at different angles
//   every 10 m a pair of piers with its number, a black rib and a curtain of keys (never below y 11 over the lanes, 7.5 m at the sides)
//   between them, one after the other (vault_sets.js): ice with a light inside S 961 right, the bridge with the guard S 975, the wall of gold S 980 .. 1000 left, the glowing block on its chains S 995, THE key S 1020
//   S 1057   the gate to the aqueduct, 15.5 x 16.6 m. Its two leaves stand half a metre apart and slide open between S 962 and 1024 of the CAMERA (openAt(), same curve in indoor_light.js: gateOpen()), and the low sun of the evening falls in. Before
//            that only a line of light is seen from here, in the mill it is still noon. The leaves end 4.3 m above the water, the boats pass under them
// Light: indoor_light.js. Parts: vault_parts.js, chunks and beams: mill_kit.js
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import * as WA from './wa.js';
import { signUV } from './signs.js';
import { LOOP } from '../config.js';
import { finishMesh } from '../gfx/geo.js';
import { mod, smooth, makeRng } from '../util.js';
import { piece, shell, mover, beams, showBetween } from './mill_kit.js';
import * as V from './vault_parts.js';
import * as T from './vault_sets.js';
const PI_ = Math.PI, { SURF, HP, DEG = Math.PI / 180, bar } = WA, { GATE } = V;
export const openAt = S => .035 + .965 * smooth(962, 1024, S);      // never quite shut: a line of fire at the end of the cold

export default function build(ctx) {
  const { canal, life } = ctx;
  for (let s = 940, i = 0; s < 1060; s += 20, i++) { const v = 1 + i % 2, hoard = s === 980, c = piece(ctx, { s0: s, s1: s + 20, name: 'vault-hall', seed: v, share: hoard ? undefined : 'vault' + v, lodDist: 62, gloss: true, build: (k, L) => { V.bay(k, L, { seed: v, hoard }); if (hoard) T.hoardBars(k, L); }, small: hoard ? undefined : (k, L) => V.bits(k, L, v) }); if (hoard) { T.hoardGold(ctx, c.object, 20, false); T.hoardGold(ctx, c.lod, 20, true); } }
  // --- the round door ------------------------------------------------------------------------------------------------------------------------------------
  piece(ctx, { s0: 938.6, s1: 942, name: 'vault-door', lodDist: 130, build: V.doorWall });
  for (const [sd, open] of [[-1, 74], [1, 97]]) piece(ctx, { s0: 926, s1: 938.6, name: 'vault-leaf', share: 'leaf' + sd, flip: sd > 0, lodDist: 120, build: k => V.leaf(k, sd > 0) }).leaf = [sd, open];
  for (const c of ctx.world.chunks) if (c.leaf) { const [sd, open] = c.leaf; for (const o of [c.object, c.lod]) for (const m of o.children) { m.position.set(-12.55, 0, -12.6 + 1.5); m.rotation.y = -open * DEG; m.updateMatrix(); } }      // the hinge stands before the collar of the ring
  piece(ctx, { s0: 936, s1: 939, name: 'vault-boards', build(k) { WA.uprightBoard(k, -17.6, 9.2, -2.55, 1.5, 'vault-kagi', { h: 8.1 }); WA.uprightBoard(k, 17.6, 9.6, -2.55, 1.5, 'vault-ban', { h: 5.4 }); for (const s of [-1, 1]) WA.lantern(k, s * 17.6, 8.2, -1.6, { kind: 'long', r: .5, h: 1.7, em: 7, col: '#f4f2ea', cord: .3, seed: 9 }); } });
  // --- keys and numbers ---------------------------------------------------------------------------------------------------------------------------------------
  for (let i = 1; i < 12; i++) if (i < 3 || i > 5) mover(ctx, { s0: 940 + i * 10 - 1, s1: 940 + i * 10 + 1, name: 'vault-keys', share: 'keys' + i % 2, flip: i % 4 > 1, lodDist: 44, far: 108, build: (m, lod) => V.keyCurtain(m, -1, lod, 3 + i % 2) });
  piece(ctx, { s0: 974, s1: 976, name: 'vault-bridge', lodDist: 60, far: 60, gloss: true, build(k) { k.push().translate(0, 0, -1); T.bridge(k); k.pop(); } });
  mover(ctx, { s0: 994, s1: 996, name: 'vault-block', lodDist: 60, far: 80, build: (m, lod) => T.lowered(m, lod, -1) });
  for (let h = 0; h < 2; h++) piece(ctx, { s0: 940 + h * 60, s1: 1000 + h * 60, name: 'vault-numbers', lodDist: 400, build(k) { const g = k.g; for (let i = 0; i < 6; i++) { const n = h * 6 + i; if (!n) continue; for (const s of [-1, 1]) { const uv = signUV('vault-num-' + (n * 2 - 2 + (s > 0 ? 1 : 0)) % 12), z = -i * 10, x = s * 14.375; g.set(SURF.SIGN, '#fff', { rough: .2 }); g.quad([x - .72, 8.7, z + .77], [x + .72, 8.7, z + .77], [x + .72, 10.14, z + .77], [x - .72, 10.14, z + .77], { uv }); }
      // white paper lamps on the quay, one tall one hanging over the water every 20 m
      for (const s of [-1, 1]) { WA.lampPost(k, s * 14.2, 1.6, -i * 10 - 5, { kind: 'andon', col: '#eef4fb' }); } } } });
  piece(ctx, { s0: 940, s1: 1060, name: 'vault-lamps', lodDist: 400, build(k) { for (let i = 0; i < 6; i++) for (const s of [-1, 1]) WA.lantern(k, s * 10.2, 14.2, -(s < 0 ? 5 : 15) - i * 20, { kind: 'long', r: .62, h: 2.9, em: 8, col: '#eef2f6', cord: .6, seed: i * 9 + s }); const g = k.g; g.set(SURF.IRON, '#fff'); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const z = -(s < 0 ? 5 : 15) - i * 20; bar(g, [s * 10.2, 14.2, z], [s * 10.2, V.vaultY(10.2), z], .04, .04, { ends: 0 }); } } });
  // --- single things, so that the two sides are not the same: ice on the right, stairs, the open chest, and THE key in the light of the gate -------------------------------------------
  const A = piece(ctx, { s0: 940, s1: 1000, name: 'vault-single', lodDist: 60, far: 120, build(k) { T.iceDress(k, 13.75, -21.2, 7.8, 1); V.ice(k, 13.75, -42.2, 9); V.stair(k, -15.5, -13.0, 1.6, 5.0, 3.6); V.treasure(k, -14.9, -34.4); V.stair(k, 15.55, -53.2, 1.6, 5.0, 3.6); } }); for (const [o, lod] of [[A.object, false], [A.lod, true]]) T.iceStack(ctx, o, 13.75, -21.4, 5, { cols: 5, lod });
  const Z = piece(ctx, { s0: 1000, s1: 1060, name: 'vault-single', lodDist: 60, build(k) { V.stair(k, -15.5, -4.2, 1.6, 5.0, 3.6); T.iceDress(k, -13.75, -31.2, 7.8, -1); V.treasure(k, 14.9, -26.0); k.push().translate(0, 13.5, -20.0); V.greatKey(k, 3.1); k.pop(); } }); for (const [o, lod] of [[Z.object, false], [Z.lod, true]]) T.iceStack(ctx, o, -13.75, -31.4, 8, { cols: 5, rows: 3, sg: -1, lod });
  // --- the gate ------------------------------------------------------------------------------------------------------------------------------------------------------
  const gate = piece(ctx, { s0: 1057, s1: 1060, name: 'vault-gate', lodDist: 200, build: V.gateWall }), leaves = [-1, 1].map(sd => { const k = new WA.Kit({ mid: true }); V.gateLeaf(k, sd); const m = finishMesh(new THREE.Mesh(k.g.geometry(), ctx.mats.surfaceMoving()), { cast: true, name: 'vault-gate-leaf' }); m.position.set(0, 0, .55); return m; });
  const moving = new THREE.Group(); moving.add(...leaves); let open = 0;
  ctx.world.add({ s0: 1057, s1: 1060, object: moving, name: 'vault-gate-leaves', update(dt) { const o = openAt(mod(-ctx.camera.position.z, LOOP)), d = (o - open) * 7.95, snap = Math.abs(d) > 1.5; open = o; leaves.forEach((m, i) => { const s = i ? 1 : -1; m.position.x = s * o * 7.95; m.material.uniforms.uVel.value.x = snap ? 0 : s * d; m.updateMatrix(); }); } });
  shell(ctx, { s0: 940, s1: 1060, name: 'vault-shadow', build(g, L) { for (const s of [-1, 1]) { g.quad([s * 21.2, -1, 2], [s * 21.2, -1, -L], [s * 21.2, 17, -L], [s * 21.2, 17, 2]); for (let i = 0; i < 6; i++) { const X = q => s * 21.3 * Math.cos(q / 6 * HP), YY = q => 16.6 + 7.4 * Math.sin(q / 6 * HP); g.quad([X(i), YY(i), 2], [X(i + 1), YY(i + 1), 2], [X(i + 1), YY(i + 1), -L], [X(i), YY(i), -L]); } g.quad([s * GATE.x, -1, -L + 1], [s * 22, -1, -L + 1], [s * 22, 24, -L + 1], [s * GATE.x, 24, -L + 1]); for (let z = -10; z > -L; z -= 10) { g.box(s * 13.6, 1.6, z - .8, s * 15.1, 13.4, z + .8, { skip: '-y' }); } for (const y of [5, 8.4, 11.8]) g.quad([s * 21, y, 0], [s * 15, y, 0], [s * 15, y, -L], [s * 21, y, -L]); g.quad([s * 13.4, 1.55, 0], [s * 21, 1.55, 0], [s * 21, 1.55, -L], [s * 13.4, 1.55, -L]); } g.quad([-GATE.x, GATE.y, -L + 1], [GATE.x, GATE.y, -L + 1], [GATE.x, 24, -L + 1], [-GATE.x, 24, -L + 1]); for (const s of [-1, 1]) g.quad([s * 13.2, -1, 1.4], [s * 22, -1, 1.4], [s * 22, 24, 1.4], [s * 13.2, 24, 1.4]); g.quad([-14, 20.5, 1.4], [14, 20.5, 1.4], [14, 24, 1.4], [-14, 24, 1.4]); } });
  // --- light and breath ---------------------------------------------------------------------------------------------------------------------------------------------------
  const cold = [.55, .78, 1.15], warm = [1, .34, .08], C = [], G = []; for (let S = 942.5; S < 1056; S += 5) for (const s of [-1, 1]) { const q = ((S * 7 + s * 3) | 0) % 5; if (q === 0) continue; C.push({ a: [s * 20.3, 14.4, S], b: [s * (6.0 + q), 1.0, S - 2.6], wa: .8, wb: 2.0, col: cold, k: .030 + .010 * (q % 3) }); }
  for (let i = 0; i < 7; i++) { const x = -6 + i * 2; G.push({ a: [x, 7 + (i * 5 % 7) * 1.4, 1057], b: [x - 11 - i % 3, 5.2 + (i * 5 % 7) * .5, 1024 - (i % 3) * 5], wa: .9, wb: 2.2, col: warm, k: .075 }); }      // (their feet stay above the water, or its surface cuts them into hard wedges)
  G.push({ p: [0, 9, 1056], r: 15, col: warm, k: .22 });
  C.push({ p: [14.4, 3.4, 964.6], r: 4.2, col: [.40, .80, 1.1], k: .20 }, { p: [-14.4, 3.0, 1034.6], r: 3.6, col: [.40, .80, 1.1], k: .14 }, { p: [0, 13.4, 994.6], r: 5.2, col: [1, .60, .22], k: .42 }, { p: [0, 12.6, 975], r: 5.0, col: [1, .66, .30], k: .16 }, { p: [-16.6, 6.4, 985], r: 4.6, col: [1, .66, .24], k: .16 }, { p: [-16.6, 6.4, 995], r: 4.6, col: [1, .66, .24], k: .16 });      // the ice, the block on its chains, the gold
  const fx = [beams(ctx, C, 'vault'), beams(ctx, G, 'gate')];
  if (canal) { const r = makeRng(12), m = []; for (let S = 936; S < 1000; S += 9) m.push({ x: r.range(-9, 9), y: 1.5, S, w: 8, h: 2.2, a: .06, kind: 0 }, { x: r() < .5 ? -11 : 11, y: 1.6, S: S + 4, w: 5, h: 2.2, a: .06, kind: 0 });      // none where the evening falls in: low sun on a flat card draws a hard wedge over the water
    canal.mist(m); }
  if (life) { const cs = ctx.world.chunks.filter(c => c.name === 'vault-hall'), r = makeRng(5); for (const c of cs) { const list = []; for (const s of [-1, 1]) { if (r() < .75) list.push([s * 15.6, [5.0, 8.4][r.int(0, 1)], -r.range(1, 19), s * HP + r.range(-.4, .4), { pose: 'fold' }]); if (r() < .6) list.push([s * r.range(15.5, 16), 1.6, -r.range(2, 18), s * -HP + r.range(-.8, .8)]); } if (c.s0 === 960) list.push([1.35, T.DECK, -14.75, PI_ + .2, { pose: 'stick', options: ['pole', 'hat'], body: 1, dress: 'summer', scale: 1.12 }], [-4.3, T.DECK, -15.1, PI_ - .5, { pose: 'wave', options: ['band'], body: 1, dress: 'worker' }]); if (c.s0 === 980) list.push([-14.3, 1.6, -4.4, HP + .3, { pose: 'fold' }], [-14.2, 1.6, -6.0, HP - .5, { pose: 'hold', options: ['lantern'] }]); life.people(c.object, { list: c.s0 === 980 ? list.filter(p => !(p[0] < 0 && p[1] > 2)) : list, dress: 'winter', seed: c.s0 }); }
    life.boats?.(cs[1].object, { list: [[-12, -12, 0, 'goods', { speed: 0 }]], seed: 3 }); life.boats?.(cs[4].object, { list: [[12, -4, 0, 'goods', { speed: 0 }]], seed: 4 }); }
  return { postUpdate() { const S = mod(-ctx.camera.position.z, LOOP); showBetween(fx[0], S, 800, 1058); const o = openAt(S); showBetween(fx[1], S, 930, 1058); fx[1].material.uniforms.uGain.value = o; } };
}
