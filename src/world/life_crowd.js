// Crowds: who is on the street in which season, where they walk and stand, who waves at the runner. Models and shader: life_people.js. API: head of life.js
import * as THREE from 'three';
import { personGeometry, peopleMaterial, OPT, POSE, DRESS } from './life_people.js';
import { GeoBuilder } from '../gfx/geo.js';
import { makeRng, mod, clamp } from '../util.js';

const B = (...n) => n.reduce((a, k) => a | 1 << OPT[k], 0);
// who: [weight, body, always these options, [option, chance]..., pose standing, pose walking, height lo, hi, { kid, slow }]
const WHO = {
  spring: [[5, 0, B('knot', 'bun'), [['umbrella', .10], ['bundle', .10]], 'fold', 'fold', 1.50, 1.62], [4, 0, B('haori'), [['hat', .14], ['bundle', .12]], 'free', 'free', 1.62, 1.75], [2, 0, 0, [['hat', .2], ['band', .15]], 'free', 'free', 1.60, 1.74], [1.2, 0, B('knot', 'child'), [], 'free', 'free', 1.02, 1.28, { kid: 1 }], [1, 0, B('haori', 'stick'), [['bun', .5]], 'stick', 'stick', 1.46, 1.58, { slow: 1 }], [1.6, 1, 0, [['band', .6], ['yoke', .25], ['hat', .2]], 'free', 'free', 1.60, 1.74]],
  summer: [[5, 0, B('knot', 'bun'), [['fan', .38], ['umbrella', .16]], 'fold', 'free', 1.50, 1.62], [3.4, 0, 0, [['fan', .35], ['band', .2], ['hat', .1]], 'free', 'free', 1.62, 1.75], [2.4, 1, B('band'), [['fan', .15], ['yoke', .12]], 'free', 'free', 1.62, 1.75], [1.8, 0, B('knot', 'child'), [['fan', .3]], 'free', 'free', 1.0, 1.3, { kid: 1 }], [.8, 0, B('stick'), [['bun', .5]], 'stick', 'stick', 1.46, 1.58, { slow: 1 }]],
  autumn: [[4, 0, B('knot', 'bun'), [['umbrella', .12], ['haori', .3], ['bundle', .15]], 'fold', 'fold', 1.50, 1.62], [4, 0, B('haori'), [['hat', .25], ['bundle', .15]], 'free', 'free', 1.62, 1.75], [1, 0, B('haori', 'child'), [], 'free', 'free', 1.02, 1.28, { kid: 1 }], [1.2, 0, B('haori', 'stick'), [['bun', .5], ['hat', .3]], 'stick', 'stick', 1.46, 1.58, { slow: 1 }], [1.4, 1, 0, [['band', .4], ['hat', .4], ['yoke', .2], ['bundle', .2]], 'free', 'free', 1.60, 1.74]],
  winter: [[3, 0, B('haori', 'scarf'), [['umbrella', .45], ['bun', .7], ['lantern', .2]], 'fold', 'fold', 1.50, 1.62], [3, 0, B('haori', 'scarf'), [['hat', .3], ['cape', .3], ['lantern', .25]], 'free', 'free', 1.62, 1.75], [2, 0, B('cape', 'hat'), [['lantern', .2]], 'free', 'free', 1.58, 1.72], [2.2, 2, B('scarf'), [['umbrella', .3], ['bun', .3], ['hat', .1]], 'free', 'free', 1.55, 1.75], [1, 0, B('haori', 'scarf', 'child'), [], 'free', 'free', 1.02, 1.28, { kid: 1 }], [.8, 0, B('haori', 'scarf', 'stick'), [['cape', .3]], 'stick', 'stick', 1.46, 1.58, { slow: 1 }]],
  neon: [[5, 2, 0, [['scarf', .5], ['umbrella', .34], ['bun', .25]], 'free', 'free', 1.55, 1.75], [2.4, 0, B('knot', 'bun'), [['umbrella', .4], ['haori', .5], ['scarf', .3]], 'fold', 'fold', 1.50, 1.62], [2, 0, B('haori'), [['umbrella', .2], ['lantern', .15], ['scarf', .3]], 'free', 'free', 1.62, 1.75], [.8, 2, B('scarf', 'child'), [], 'free', 'free', 1.05, 1.3, { kid: 1 }]],
  worker: [[5, 1, B('band'), [['yoke', .2], ['bundle', .15]], 'free', 'free', 1.60, 1.75], [2, 1, B('hat'), [['yoke', .3]], 'free', 'free', 1.58, 1.74], [1, 1, 0, [['bun', .5]], 'fold', 'free', 1.52, 1.66]],
};
const UMB = B('umbrella'), HANDS = B('umbrella', 'stick', 'fan', 'lantern', 'yoke');

export async function people(core) {
  const { ctx, cam, A, active, seen, dens } = core, mat = peopleMaterial(ctx), M = [], crowds = [], LOD = ctx.quality.name === 'low' ? 17 : ctx.quality.name === 'medium' ? 24 : 32;
  for (let k = 0; k < 3; k++) { M.push([core.pool(ctx.scene, personGeometry(k, 0).geometry(), mat, 56, { data: true, vel: true, name: 'life-man' + k + '-0' }), core.pool(ctx.scene, personGeometry(k, 1).geometry(), mat, 300, { data: true, vel: true, name: 'life-man' + k + '-1', passes: 'vm', lateCap: 90 })]); await core.pause(); }
  // shadow of a person: trunk, head, two legs. The real models cannot throw it, their hidden options would appear in the shadow map
  const shade = core.pool(ctx.scene, (() => { const g = new GeoBuilder(); g.cyl([0, .05, 0], [0, .9, 0], .13, .17, 6, { caps: false }).cyl([0, .9, 0], [0, 1.42, 0], .2, .2, 6).cyl([0, 1.42, 0], [0, 1.67, 0], .08, .08, 6); return g.geometry(); })(), ctx.mats.surface, 420, { passes: 's', name: 'life-man-shadow' }), dome = core.pool(ctx.scene, (() => { const g = new GeoBuilder(); g.cyl([0, 1.6, 0], [0, 1.83, 0], .6, .02, 9, { caps: false }).cyl([0, 1.55, 0], [0, 1.6, 0], .02, .6, 9, { caps: false }); return g.geometry(); })(), ctx.mats.surface, 60, { passes: 's', name: 'life-umbrella-shadow' });
  // soft contact shadow under feet, paws and bushes: multiplies whatever is below it
  const blob = core.blob = core.pool(ctx.fxScene, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, name: 'contact',
    vertexShader: `out vec2 q; out float k; void main(){ q = position.xz*2.; vec4 v = modelViewMatrix*instanceMatrix*vec4(position,1.); k = exp(-length(v.xyz)*.013); gl_Position = projectionMatrix*v; }`,
    fragmentShader: `in vec2 q; in float k; out vec4 o; void main(){ float d = length(q); o = vec4(.012,.011,.014, (1.-smoothstep(.1,1.,d))*.62*k); }` }), 300, { name: 'life-contact' }); blob.mesh.renderOrder = -10;

  // one person: fields of the list entries: k body, w options, d dress, sx sy scale, pose (standing), step phase per metre
  function person(r, dress, o = {}) {
    const T = WHO[dress] || WHO.spring; let sum = 0, e = T[0]; for (const q of T) sum += q[0]; let t = r() * sum; for (const q of T) if ((t -= q[0]) <= 0) { e = q; break; } let w = e[2]; for (const [n, p] of e[3]) if (r() < p && !(HANDS & w && HANDS & 1 << OPT[n]) && !(n === 'hat' && w & B('band', 'umbrella', 'bun')) && !(n === 'umbrella' && w & B('hat', 'cape'))) w |= 1 << OPT[n];
    const h = r.range(e[6], e[7]) / 1.64, pose = q => w & B('umbrella', 'lantern') ? POSE.hold : w & B('fan') ? POSE.fan : w & B('yoke') ? POSE.yoke : POSE[q];
    return { k: e[1], w, d: DRESS.indexOf(WHO[dress] ? dress : 'spring'), sy: h, sx: h * r.range(.95, 1.08) * (e[8]?.kid ? 1.06 : 1), seed: r() * .98 + .01, ps: pose(e[4]), pw: pose(e[5]), ph: r() * 6.283, f: (e[1] ? 4.7 : 6.6) / h, v: (e[1] ? r.range(1.1, 1.5) : r.range(.8, 1.15)) * (e[8]?.slow ? .6 : e[8]?.kid ? 1.1 : 1), sp: 0, wave: 0, yaw: 0, ...o };
  }
  function add(group, o) {
    const r = makeRng((o.seed ?? 1) * 41 + 3), dress = o.dress || 'spring', y = o.y ?? 1.6, list = [], wave = o.wave ?? .16;
    // explicit places: list [[x, y, z, yaw?, { dress, pose, body .. }]]
    if (o.list) { for (const [x, py, z, yaw, q] of o.list) { const m = person(r, q?.dress || dress, { x, y: py, z, yaw: yaw ?? (x > 0 ? Math.PI / 2 : -Math.PI / 2) }); if (q?.pose) m.ps = POSE[q.pose]; if (q?.options !== undefined) m.w = q.options.reduce((a, n) => a | 1 << OPT[n], 0); if (q?.body !== undefined) m.k = q.body; if (q?.scale) { m.sx *= q.scale; m.sy *= q.scale; } m.wave = r() < wave && !(m.w & HANDS) ? 1 : 0; list.push(m); } crowds.push({ group, list, L: 0 }); return null; }
    const x0 = Math.min(o.x0, o.x1), x1 = Math.max(o.x0, o.x1), zN = Math.max(o.z0, o.z1), zF = Math.min(o.z0, o.z1), n = Math.round((o.count || 10) * dens), ax = o.axis || (x1 - x0 > zN - zF ? 'x' : 'z'), W = Math.round(n * (o.walk === true ? 1 : +(o.walk ?? .6))), side = x0 + x1 > 0 ? 1 : -1;
    for (let i = 0; i < W; i++) { const x = r.range(x0, x1), z = r.range(zF, zN), dir = o.dir || r.sign(), m = person(r, dress, { x, y, z, dir }); m.sp = m.v; list.push(m); if (i < W - 1 && r() < .38) { i++; const q = person(r, dress, { x: clamp(x + (ax === 'z' ? r.range(.5, .7) : r.range(-.2, .2)), x0, x1), y, z: z + (ax === 'z' ? r.range(-.2, .2) : r.range(.5, .7)), dir }); q.sp = m.v; list.push(q); } }
    // the others stand in little groups, talk, or look over the water
    while (list.length < n) { const m = Math.min(n - list.length, r.int(1, 4)), x = r.range(x0, x1), z = r.range(zF, zN), a0 = r() * 6.283, look = r() < (o.look ?? .45); for (let i = 0; i < m; i++) { const a = a0 + i / m * 6.283 + r.range(-.3, .3), R = m > 1 ? .42 + .09 * m : 0, px = look ? clamp(x + r.range(-.25, .25), x0, x1) : clamp(x + Math.sin(a) * R, x0, x1), pz = look ? clamp(z + (i - (m - 1) / 2) * r.range(.6, .8), zF, zN) : clamp(z + Math.cos(a) * R, zF, zN); const q = person(r, dress, { x: px, y, z: pz, yaw: look ? side * Math.PI / 2 + r.range(-.45, .45) : a + r.range(-.35, .35) }); q.wave = look && !(q.w & HANDS) && r() < wave * 2.4 ? 1 : 0; list.push(q); } }
    crowds.push({ group, list, ax, x0, x1, zN, zF, L: ax === 'z' ? zN - zF : x1 - x0 }); return null;
  }
  // in: A[0..2] place, A[16] yaw, A[12] phase, A[13] stride, A[17] scale (people grow out of the ground at the ends of their path, far away from the camera or behind a corner)
  function put(m, pose, bare = false) {
    const dx = A[0] - cam.x, dz = A[2] - cam.z, q = dx * dx + dz * dz; if (q > 62500) return; const vis = seen(dx, dz, 1.2); if (!vis && q > 1600) return; const sc = A[17], P = M[m.k], c = Math.cos(A[16]), s = Math.sin(A[16]);
    A[3] = c; A[4] = s; A[5] = A[7] = m.sx * sc; A[6] = m.sy * sc; A[8] = A[10] = A[18] = A[19] = 0; A[13] += 2 * pose; A[14] = m.d + 8 * m.k + m.seed; A[15] = m.w;
    if (q < 3600) { shade.put(); if (m.w & UMB) dome.put(); } if (!vis) return; if (q < LOD * LOD && cam.cull && P[0].put()) P[1].late(); else P[1].put();
    if (q < 3600 && !bare) { A[1] += .025; A[5] = .78 * m.sx * sc; A[6] = 1; A[7] = .70 * m.sx * sc; blob.put(); }
  }
  function sync(dt, t) {
    for (let n = 0; n < crowds.length; n++) { const it = crowds[n]; if (!active(it)) continue; const e = it.group.matrixWorld.elements, ox = e[12], oy = e[13], oz = e[14], C = it.list, Z = it.ax === 'z', L = it.L;
      for (let i = 0; i < C.length; i++) { const m = C[i]; A[1] = oy + m.y; A[9] = A[11] = 0;
        if (!m.sp) { A[0] = ox + m.x; A[2] = oz + m.z; A[16] = m.yaw; A[12] = m.ph; A[13] = 0; A[17] = 1; const near = m.wave && cam.z - A[2] < 46 && cam.z - A[2] > -6; put(m, near ? POSE.wave : m.ps); continue; }
        const s = mod((Z ? m.z - it.zF : m.x - it.x0) + m.dir * m.sp * t, L); A[17] = clamp(Math.min(s, L - s) / .7, .01, 1); A[12] = m.ph + t * m.sp * m.f; A[13] = .9; A[0] = ox + (Z ? m.x : it.x0 + s); A[2] = oz + (Z ? it.zF + s : m.z); A[16] = Z ? (m.dir > 0 ? Math.PI : 0) : m.dir > 0 ? -Math.PI / 2 : Math.PI / 2; A[Z ? 11 : 9] = m.dir * m.sp; put(m, m.pw); } }
  }
  core.person = person; core.putPerson = put; core.OPT = OPT; core.POSE = POSE;
  return { api: { people: add }, sync };
}
