// ---------------------------------------------------------------------------
// 大蔵 — COLD STORAGE, S 940 .. 1060: the storehouse behind the mill, and the opposite of it. White plaster and black timber, three storeys of iron-barred cells with bound chests, frost, silence, thousands of keys.
//
//   S 938.6  a wall 3.4 m thick with a round door: opening 22.8 m, its middle 8.4 m above the water, so that all lanes and every jump pass under a crown of 19.8 m. Stepped plaster edges, two half-round leaves
//            that stand open towards the mill at different angles
//   every 10 m a pair of piers with its number, a black rib and a curtain of keys (never below y 11 over the lanes, 7.5 m at the sides)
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
const { SURF, HP, DEG = Math.PI / 180, bar } = WA, { GATE } = V;
export const openAt = S => .035 + .965 * smooth(962, 1024, S);      // never quite shut: a line of fire at the end of the cold

export default function build(ctx) {
  const { canal, life } = ctx;
  for (let s = 940, i = 0; s < 1060; s += 20, i++) { const v = 1 + i % 2; piece(ctx, { s0: s, s1: s + 20, name: 'vault-hall', seed: v, share: 'vault' + v, lodDist: 62, build: (k, L) => V.bay(k, L, { seed: v }), small: (k, L) => V.bits(k, L, v) }); }
  // --- the round door ------------------------------------------------------------------------------------------------------------------------------------
  piece(ctx, { s0: 938.6, s1: 942, name: 'vault-door', lodDist: 130, build: V.doorWall });
  for (const [sd, open] of [[-1, 74], [1, 97]]) piece(ctx, { s0: 926, s1: 938.6, name: 'vault-leaf', share: 'leaf' + sd, flip: sd > 0, lodDist: 120, build: k => V.leaf(k, sd > 0) }).leaf = [sd, open];
  for (const c of ctx.world.chunks) if (c.leaf) { const [sd, open] = c.leaf; for (const o of [c.object, c.lod]) for (const m of o.children) { m.position.set(-12.55, 0, -12.6 + 1.5); m.rotation.y = -open * DEG; m.updateMatrix(); } }      // the hinge stands before the collar of the ring
  piece(ctx, { s0: 936, s1: 939, name: 'vault-boards', build(k) { WA.uprightBoard(k, -17.6, 9.2, -2.55, 1.5, 'vault-kagi', { h: 8.1 }); WA.uprightBoard(k, 17.6, 9.6, -2.55, 1.5, 'vault-ban', { h: 5.4 }); for (const s of [-1, 1]) WA.lantern(k, s * 17.6, 8.2, -1.6, { kind: 'long', r: .5, h: 1.7, em: 7, col: '#f4f2ea', cord: .3, seed: 9 }); } });
  // --- keys and numbers ---------------------------------------------------------------------------------------------------------------------------------------
  for (let i = 1; i < 12; i++) mover(ctx, { s0: 940 + i * 10 - 1, s1: 940 + i * 10 + 1, name: 'vault-keys', share: 'keys' + i % 2, flip: i % 4 > 1, lodDist: 44, far: 108, build: (m, lod) => V.keyCurtain(m, -1, lod, 3 + i % 2) });
  for (let h = 0; h < 2; h++) piece(ctx, { s0: 940 + h * 60, s1: 1000 + h * 60, name: 'vault-numbers', lodDist: 400, build(k) { const g = k.g; for (let i = 0; i < 6; i++) { const n = h * 6 + i; if (!n) continue; for (const s of [-1, 1]) { const uv = signUV('vault-num-' + (n * 2 - 2 + (s > 0 ? 1 : 0)) % 12), z = -i * 10, x = s * 14.375; g.set(SURF.SIGN, '#fff', { rough: .2 }); g.quad([x - .72, 8.7, z + .77], [x + .72, 8.7, z + .77], [x + .72, 10.14, z + .77], [x - .72, 10.14, z + .77], { uv }); }
      // white paper lamps on the quay, one tall one hanging over the water every 20 m
      for (const s of [-1, 1]) { WA.lampPost(k, s * 14.2, 1.6, -i * 10 - 5, { kind: 'andon', col: '#eef4fb' }); } } } });
  piece(ctx, { s0: 940, s1: 1060, name: 'vault-lamps', lodDist: 400, build(k) { for (let i = 0; i < 6; i++) for (const s of [-1, 1]) WA.lantern(k, s * 10.2, 14.2, -(s < 0 ? 5 : 15) - i * 20, { kind: 'long', r: .62, h: 2.9, em: 8, col: '#eef2f6', cord: .6, seed: i * 9 + s }); const g = k.g; g.set(SURF.IRON, '#fff'); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const z = -(s < 0 ? 5 : 15) - i * 20; bar(g, [s * 10.2, 14.2, z], [s * 10.2, V.vaultY(10.2), z], .04, .04, { ends: 0 }); } } });
  // --- single things, so that the two sides are not the same: ice on the right, stairs, the open chest, and THE key in the light of the gate -------------------------------------------
  piece(ctx, { s0: 940, s1: 1000, name: 'vault-single', lodDist: 60, far: 120, build(k) { V.ice(k, 13.75, -22.2, 4); V.ice(k, 13.75, -42.2, 9); V.stair(k, -15.5, -13.0, 1.6, 5.0, 3.6); V.treasure(k, -14.9, -36.4); V.stair(k, 15.55, -53.2, 1.6, 5.0, 3.6); } });
  piece(ctx, { s0: 1000, s1: 1060, name: 'vault-single', lodDist: 60, build(k) { V.stair(k, -15.5, -4.2, 1.6, 5.0, 3.6); V.ice(k, -15.75, -32.0, 7); V.treasure(k, 14.9, -26.0); k.push().translate(0, 13.5, -20.0); V.greatKey(k, 3.1); k.pop(); } });
  // --- the gate ------------------------------------------------------------------------------------------------------------------------------------------------------
  const gate = piece(ctx, { s0: 1057, s1: 1060, name: 'vault-gate', lodDist: 200, build: V.gateWall }), leaves = [-1, 1].map(sd => { const k = new WA.Kit({ mid: true }); V.gateLeaf(k, sd); const m = finishMesh(new THREE.Mesh(k.g.geometry(), ctx.mats.surfaceMoving()), { cast: true, name: 'vault-gate-leaf' }); m.position.set(0, 0, .55); return m; });
  const moving = new THREE.Group(); moving.add(...leaves); let open = 0;
  ctx.world.add({ s0: 1057, s1: 1060, object: moving, name: 'vault-gate-leaves', update(dt) { const o = openAt(mod(-ctx.camera.position.z, LOOP)), d = (o - open) * 7.95, snap = Math.abs(d) > 1.5; open = o; leaves.forEach((m, i) => { const s = i ? 1 : -1; m.position.x = s * o * 7.95; m.material.uniforms.uVel.value.x = snap ? 0 : s * d; m.updateMatrix(); }); } });
  shell(ctx, { s0: 940, s1: 1060, name: 'vault-shadow', build(g, L) { for (const s of [-1, 1]) { g.quad([s * 21.2, -1, 2], [s * 21.2, -1, -L], [s * 21.2, 17, -L], [s * 21.2, 17, 2]); for (let i = 0; i < 6; i++) { const X = q => s * 21.3 * Math.cos(q / 6 * HP), YY = q => 16.6 + 7.4 * Math.sin(q / 6 * HP); g.quad([X(i), YY(i), 2], [X(i + 1), YY(i + 1), 2], [X(i + 1), YY(i + 1), -L], [X(i), YY(i), -L]); } g.quad([s * GATE.x, -1, -L + 1], [s * 22, -1, -L + 1], [s * 22, 24, -L + 1], [s * GATE.x, 24, -L + 1]); for (let z = -10; z > -L; z -= 10) { g.box(s * 13.6, 1.6, z - .8, s * 15.1, 13.4, z + .8, { skip: '-y' }); } for (const y of [5, 8.4, 11.8]) g.quad([s * 21, y, 0], [s * 15, y, 0], [s * 15, y, -L], [s * 21, y, -L]); g.quad([s * 13.4, 1.55, 0], [s * 21, 1.55, 0], [s * 21, 1.55, -L], [s * 13.4, 1.55, -L]); } g.quad([-GATE.x, GATE.y, -L + 1], [GATE.x, GATE.y, -L + 1], [GATE.x, 24, -L + 1], [-GATE.x, 24, -L + 1]); for (const s of [-1, 1]) g.quad([s * 13.2, -1, 1.4], [s * 22, -1, 1.4], [s * 22, 24, 1.4], [s * 13.2, 24, 1.4]); g.quad([-14, 20.5, 1.4], [14, 20.5, 1.4], [14, 24, 1.4], [-14, 24, 1.4]); } });
  // --- light and breath ---------------------------------------------------------------------------------------------------------------------------------------------------
  const cold = [.55, .78, 1.15], warm = [1, .34, .08], C = [], G = []; for (let S = 942.5; S < 1056; S += 5) for (const s of [-1, 1]) { const q = ((S * 7 + s * 3) | 0) % 5; if (q === 0) continue; C.push({ a: [s * 20.3, 14.4, S], b: [s * (6.0 + q), 1.0, S - 2.6], wa: .8, wb: 2.0, col: cold, k: .030 + .010 * (q % 3) }); }
  for (let i = 0; i < 7; i++) { const x = -6 + i * 2; G.push({ a: [x, 5 + (i * 5 % 7) * 1.7, 1057], b: [x - 13 - i % 3, 1.2 + (i * 5 % 7) * .5, 1018 - (i % 3) * 5], wa: .8, wb: 1.7, col: warm, k: .20 }); } G.push({ p: [0, 9, 1056], r: 15, col: warm, k: .30 });
  const fx = [beams(ctx, C, 'vault'), beams(ctx, G, 'gate')];
  if (canal) { const r = makeRng(12), m = []; for (let S = 936; S < 1052; S += 9) m.push({ x: r.range(-9, 9), y: .75, S, w: 7.5, h: 1.0, a: .20, kind: 0 }, { x: r() < .5 ? -11 : 11, y: 1.2, S: S + 4, w: 4, h: 1.5, a: .15, kind: 0 }); canal.mist(m); }
  if (life) { const cs = ctx.world.chunks.filter(c => c.name === 'vault-hall'), r = makeRng(5); for (const c of cs) { const list = []; for (const s of [-1, 1]) { if (r() < .75) list.push([s * 15.6, [5.0, 8.4][r.int(0, 1)], -r.range(1, 19), s * HP + r.range(-.4, .4), { pose: 'fold' }]); if (r() < .6) list.push([s * r.range(15.5, 16), 1.6, -r.range(2, 18), s * -HP + r.range(-.8, .8)]); } life.people(c.object, { list, dress: 'winter', seed: c.s0 }); }
    life.boats?.(cs[1].object, { list: [[-12, -12, 0, 'goods', { speed: 0 }]], seed: 3 }); life.boats?.(cs[4].object, { list: [[12, -4, 0, 'goods', { speed: 0 }]], seed: 4 }); }
  return { postUpdate() { const S = mod(-ctx.camera.position.z, LOOP); showBetween(fx[0], S, 800, 1058); const o = openAt(S); showBetween(fx[1], S, 930, 1058); fx[1].material.uniforms.uGain.value = o; } };
}
