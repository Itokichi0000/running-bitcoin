// ---------------------------------------------------------------------------
// Drifting paper lanterns: a square of cedar, four paper walls, a light inside. canal.lanterns([[x, S, scale?], ...])
// One instanced mesh per 60 m, 90 triangles each. They bob and turn a little; the paper follows the light of the day (SURF.LANTERN).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder, instanced } from '../gfx/geo.js';
import { makeRng } from '../util.js';

export function makeLanterns(ctx) {
  const { SURF, mats, world } = ctx, groups = []; let geo = null; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3();
  function shape() { const g = new GeoBuilder(), w = .15, h = .30, t = .125; g.set(SURF.WOOD_CEDAR, '#d8c6a8').box(-.2, -.03, -.2, .2, .035, .2, {});
    for (let i = 0; i < 4; i++) { g.push().rotateY(i * Math.PI / 2); g.set(SURF.LANTERN, '#ffd9a0', { emit: 6 }).quad([-w, .035, w], [w, .035, w], [t, .035 + h, t], [-t, .035 + h, t], { uv: [i * .25, 0, i * .25 + .25, 1] }); g.set(SURF.WOOD_CEDAR, '#8a6a48').box(-w - .008, .03, w - .008, -w + .010, .035 + h, w + .010, {}).box(-t - .01, .025 + h, t - .012, t + .01, .045 + h, t + .006, {}); g.pop(); } return g.geometry(); }
  function add(list) { const cells = new Map(); for (const e of list) { const k = Math.floor(e[1] / 60); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(e); } geo ||= shape();
    for (const [k, L] of cells) { const rng = makeRng(k * 7 + 1), s0 = k * 60, items = L.map(([x, S, sc = 1]) => ({ x, z: -(S - s0), sc: sc * rng.range(.85, 1.2), yaw: rng() * 6.28, a: rng() * 6.28, b: rng.range(.7, 1.2) })), col = [0xffd9a0, 0xffe8c8, 0xffb27a, 0xffc9b0, 0xfff0dc], me = instanced(geo, mats.surface, items.map(i => new THREE.Matrix4().makeTranslation(i.x, 0, i.z)), { cast: false, name: 'floating-lanterns', colors: items.map(() => new THREE.Color(rng.pick(col))) });
      const o = new THREE.Group(); o.add(me); me.instanceMatrix.setUsage(THREE.DynamicDrawUsage); groups.push(world.add({ s0, s1: s0 + 60, object: o, name: 'lanterns', far: 280, update: (dt, t) => { for (let i = 0; i < items.length; i++) { const q = items[i]; V.set(q.x + Math.sin(t * .11 * q.b + q.a) * .35, .012 * Math.sin(t * 1.7 * q.b + q.a), q.z + Math.sin(t * .07 * q.b + q.a * 2) * 1.1); E.set(.05 * Math.sin(t * 1.3 * q.b + q.a), q.yaw + t * .08 * q.b, .05 * Math.sin(t * 1.1 * q.b + q.a * 3)); me.setMatrixAt(i, M.compose(V, Q.setFromEuler(E), Sc.setScalar(q.sc))); } me.instanceMatrix.needsUpdate = true; } })); } }
  // the festival river, and a few that came through from the last night of the year
  const r = makeRng(12), L = []; for (let S = 372; S < 672; S += r.range(5, 13)) { const s = r.sign(), n = r.chance(.3) ? r.int(2, 4) : 1; for (let i = 0; i < n; i++) L.push([s * (r.chance(.55) ? r.range(5.7, 7.2) : r.range(11.5, 12.9)), S + i * r.range(.5, 1.6)]); } for (let S = 1806; S < 2036; S += r.range(7, 20)) { const s = r.sign(), n = r.int(1, 3); for (let i = 0; i < n; i++) L.push([s * r.range(5.8, 7.4), S + i * r.range(.5, 1.4)]); } add(L);
  return { add, update() {} };
}
