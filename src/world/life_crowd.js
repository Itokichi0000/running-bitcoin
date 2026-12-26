// Crowds: who is on the street in which season, where they walk and stand, what they do with their hands, who waves at the runner. Model and shader: life_people.js. API: head of life.js
import * as THREE from 'three';
import { personGeometry, shadowGeometry, peopleMaterial, OPT, POSE, DRESS, uBeat } from './life_people.js';
import { GeoBuilder } from '../gfx/geo.js';
import { makeRng, mod, clamp } from '../util.js';

const B = (...n) => n.reduce((a, k) => a | 1 << OPT[k], 0), HAIR = [['bun', .55], ['bob', .6]], MAN = [['topknot', .22]];
// what hands do while one stands: names of poses, one is drawn
const CHAT = ['talk', 'talk', 'free', 'free', 'fold', 'hips'], SHE = ['fold', 'fold', 'talk', 'talk', 'free'], FEAST = ['talk', 'talk', 'free', 'free', 'clap', 'point', 'fold', 'hips', 'shade', 'cheer'], SHEF = ['fold', 'talk', 'talk', 'clap', 'free', 'point'], KIDS = ['cheer', 'point', 'free', 'free', 'clap', 'talk'], WORK = ['hips', 'talk', 'free', 'work'];
// who: [weight, body, always these options, [option, chance].., poses standing, pose walking, height lo, hi, { kid, slow, slim }]
const WHO = {
  spring: [[5, 0, B('knot'), [...HAIR, ['umbrella', .10], ['bundle', .10], ['snack', .05], ['kerchief', .06], ['apron', .14]], SHE, 'fold', 1.50, 1.62, { slim: .92 }], [4, 0, B('haori'), [...MAN, ['hat', .14], ['bundle', .12]], CHAT, 'free', 1.62, 1.75], [2, 0, 0, [...MAN, ['hat', .2], ['band', .12], ['rider', .10]], CHAT, 'free', 1.60, 1.74], [1.2, 0, B('knot', 'child'), [['bob', .7]], KIDS, 'free', 1.02, 1.28, { kid: 1 }], [1, 0, B('haori', 'stick'), [['bun', .5]], ['stick'], 'stick', 1.46, 1.58, { slow: 1 }], [1.6, 1, 0, [['band', .5], ['yoke', .25], ['hat', .2], ['apron', .3], ['kerchief', .2]], WORK, 'free', 1.60, 1.74]],
  summer: [[5, 0, B('knot'), [...HAIR, ['fan', .28], ['umbrella', .13], ['snack', .16]], SHEF, 'free', 1.50, 1.63, { slim: .92 }], [3.4, 0, 0, [...MAN, ['fan', .32], ['band', .12], ['hat', .1], ['snack', .10], ['rider', .12]], FEAST, 'free', 1.62, 1.76], [2.2, 1, B('band'), [['fan', .15], ['yoke', .04], ['tray', .12]], FEAST, 'free', 1.62, 1.75], [1.9, 0, B('knot', 'child'), [['bob', .6], ['fan', .2], ['snack', .4]], KIDS, 'free', 1.0, 1.3, { kid: 1 }], [.8, 0, B('stick'), [['bun', .5]], ['stick'], 'stick', 1.46, 1.58, { slow: 1 }]],
  autumn: [[4, 0, B('knot'), [...HAIR, ['umbrella', .12], ['haori', .3], ['bundle', .15]], SHE, 'fold', 1.50, 1.62, { slim: .92 }], [4, 0, B('haori'), [...MAN, ['hat', .25], ['bundle', .15]], CHAT, 'free', 1.62, 1.75], [1, 0, B('haori', 'child'), [['bob', .6]], KIDS, 'free', 1.02, 1.28, { kid: 1 }], [1.2, 0, B('haori', 'stick'), [['bun', .5], ['hat', .3]], ['stick'], 'stick', 1.46, 1.58, { slow: 1 }], [1.4, 1, 0, [['band', .4], ['hat', .4], ['yoke', .2], ['bundle', .2]], WORK, 'free', 1.60, 1.74]],
  winter: [[3, 0, B('haori', 'scarf'), [...HAIR, ['umbrella', .45], ['kerchief', .2], ['lantern', .2]], SHE, 'fold', 1.50, 1.62, { slim: .95 }], [3, 0, B('haori', 'scarf'), [...MAN, ['hat', .3], ['cape', .3], ['lantern', .25]], CHAT, 'free', 1.62, 1.75], [2, 0, B('cape', 'hat'), [['lantern', .2], ['scarf', .5]], CHAT, 'free', 1.58, 1.72], [2.2, 2, B('scarf'), [['umbrella', .3], ['bob', .4], ['hat', .1]], CHAT, 'free', 1.55, 1.75], [1, 0, B('haori', 'scarf', 'child'), [['bob', .6]], KIDS, 'free', 1.02, 1.28, { kid: 1 }], [.8, 0, B('haori', 'scarf', 'stick'), [['cape', .3], ['bun', .4]], ['stick'], 'stick', 1.46, 1.58, { slow: 1 }]],
  neon: [[5, 2, 0, [['scarf', .5], ['umbrella', .30], ['bob', .45], ['snack', .05]], [...CHAT, 'point', 'shade'], 'free', 1.55, 1.76], [2.4, 0, B('knot'), [...HAIR, ['umbrella', .4], ['haori', .5], ['scarf', .3], ['fan', .05]], SHE, 'fold', 1.50, 1.62, { slim: .93 }], [2, 0, B('haori'), [['umbrella', .2], ['lantern', .15], ['scarf', .3]], CHAT, 'free', 1.62, 1.75], [.8, 2, B('scarf', 'child'), [['bob', .5]], KIDS, 'free', 1.05, 1.3, { kid: 1 }]],
  worker: [[5, 1, B('band'), [['yoke', .2], ['bundle', .15], ['tray', .12]], WORK, 'free', 1.60, 1.75], [2, 1, B('hat'), [['yoke', .3]], WORK, 'free', 1.58, 1.74], [1, 1, B('kerchief'), [['apron', .7], ['tray', .2]], WORK, 'free', 1.52, 1.66, { slim: .94 }]],
};
WHO.yukata = WHO.summer;
WHO.odori = [[1, 0, B('knot'), [['bun', .9]], ['dance'], 'free', 1.52, 1.62, { slim: .92 }]];
const UMB = B('umbrella'), HANDS = B('umbrella', 'stick', 'fan', 'lantern', 'yoke', 'snack', 'tray', 'pole'), HEAD = B('hat', 'band', 'kerchief', 'bun', 'bob', 'topknot'), GREET = ['wave', 'wave', 'wave', 'point', 'shade', 'cheer'];
// two things that cannot be worn or held together
const clash = (w, n) => { const b = 1 << OPT[n]; return !!((HANDS & b && HANDS & w) || (HEAD & b && HEAD & w && !(n === 'band' && w & B('topknot'))) || (n === 'umbrella' && w & B('hat', 'cape')) || (n === 'hat' && w & UMB) || (n === 'rider' && w & (HANDS | B('hat', 'haori', 'child'))) || (n === 'cape' && w & (UMB | B('bundle')))); };

export async function people(core) {
  const { ctx, cam, A, active, seen, dens } = core, mat = peopleMaterial(ctx), crowds = [], Q = ctx.quality.level, D0 = (Q < 2 ? 15 : Q < 3 ? 21 : 30) ** 2, D1 = (Q < 2 ? 38 : Q < 3 ? 52 : 80) ** 2, FAR = 270 ** 2, THIN = 165 ** 2;
  const near = core.pool(ctx.scene, personGeometry(0).geometry(), mat, Q < 2 ? 40 : 90, { data: true, vel: true, name: 'life-man-0' }); await core.pause();
  const mid = core.pool(ctx.scene, personGeometry(1).geometry(), mat, 230, { data: true, vel: true, name: 'life-man-1' }), far = core.pool(ctx.scene, personGeometry(2).geometry(), mat, 640, { data: true, vel: true, name: 'life-man-2' }), image = core.pool(ctx.scene, personGeometry(2).geometry(), mat, 420, { data: true, vel: true, name: 'life-man-water', passes: 'm' }); await core.pause();
  const shade = core.pool(ctx.scene, shadowGeometry().geometry(), ctx.mats.surface, 460, { passes: 's', name: 'life-man-shadow' }), dome = core.pool(ctx.scene, (() => { const g = new GeoBuilder(); g.cyl([0, 1.6, 0], [0, 1.83, 0], .6, .02, 9, { caps: false }).cyl([0, 1.55, 0], [0, 1.6, 0], .02, .6, 9, { caps: false }); return g.geometry(); })(), ctx.mats.surface, 60, { passes: 's', name: 'life-umbrella-shadow' });
  // soft contact shadow under feet, paws and bushes: multiplies whatever is below it
  const blob = core.blob = core.pool(ctx.fxScene, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, name: 'contact',
    vertexShader: `out vec2 q; out float k; void main(){ q = position.xz*2.; vec4 v = modelViewMatrix*instanceMatrix*vec4(position,1.); k = exp(-length(v.xyz)*.013); gl_Position = projectionMatrix*v; }`,
    fragmentShader: `in vec2 q; in float k; out vec4 o; void main(){ float d = length(q); o = vec4(.012,.011,.014, ((1.-smoothstep(.1,1.,d))*.62+(1.-smoothstep(.0,.55,d))*.26)*k); }` }), 340, { name: 'life-contact' }); blob.mesh.renderOrder = -10;

  // one person: k body, w options, d dress, sx sy scale, ps pw poses standing and walking, step phase per metre
  function person(r, dress, o = {}) {
    const T = WHO[dress] || WHO.spring; let sum = 0, e = T[0]; for (const q of T) sum += q[0]; let t = r() * sum; for (const q of T) if ((t -= q[0]) <= 0) { e = q; break; } let w = e[2]; for (const [n, p] of e[3]) if (r() < p && !clash(w, n)) w |= 1 << OPT[n];
    const X = e[8] || {}, h = r.range(e[6], e[7]) * r.range(.95, 1.06) / 1.64, m = { k: e[1], w, d: DRESS.indexOf(WHO[dress] ? dress : 'spring'), sy: h, sx: h * r.range(.92, 1.15) * (X.kid ? 1.10 : X.slim || 1), seed: r() * .98 + .01, ps: POSE[e[4][r() * e[4].length | 0]], pw: POSE[e[5]], ph: r() * 6.283, f: (e[1] ? 4.7 : 6.2) / h, v: (e[1] ? r.range(1.1, 1.5) : r.range(.8, 1.15)) * (X.slow ? .6 : X.kid ? 1.1 : 1), sp: 0, wave: 0, yaw: 0, dy: 0 };
    return Object.assign(hands(m), o);
  }
  // what one holds decides what the arms do
  function hands(m) { const w = m.w, p = w & B('umbrella', 'lantern') ? POSE.hold : w & B('fan') ? POSE.fan : w & B('yoke') ? POSE.yoke : w & B('snack') ? POSE.eat : w & B('tray') ? POSE.carry : w & B('stick') ? POSE.stick : -1; if (p >= 0) m.ps = m.pw = p; else if (w & B('rider')) { m.ps = POSE.free; m.pw = POSE.free; } return m; }
  // offset: { x, y, z } added to all places, for things that move
  function add(group, o) {
    const r = makeRng((o.seed ?? 1) * 41 + 3), dress = o.dress || 'spring', y = o.y ?? 1.6, list = [], wave = o.wave ?? .16, done = q => { q.greet = q.wave ? POSE[GREET[r() * GREET.length | 0]] : 0; q.c = Math.cos(q.yaw); q.s = Math.sin(q.yaw); };
    // explicit places: list [[x, y, z, yaw?, { dress, pose, options, body, scale, seed }]]
    if (o.list) { for (const [x, py, z, yaw, q] of o.list) { const m = person(r, q?.dress || dress, { x, y: py, z, yaw: yaw ?? (x > 0 ? Math.PI / 2 : -Math.PI / 2) }); if (q) { if (q.options !== undefined) m.w = q.options.reduce((a, n) => a | 1 << OPT[n], 0); if (q.add) for (const n of q.add) if (!(HANDS & m.w && HANDS & 1 << OPT[n])) m.w |= 1 << OPT[n]; if (q.body !== undefined) m.k = q.body; if (q.options !== undefined) { m.ps = POSE[WORK[r() * 3 | 0]]; hands(m); } if (q.pose !== undefined) m.ps = m.pw = typeof q.pose === 'number' ? q.pose : POSE[q.pose]; if (q.scale) { m.sx *= q.scale; m.sy *= q.scale; } if (q.size) { m.sx *= q.size / m.sy; m.sy = q.size; } if (q.seed !== undefined) m.seed = clamp(q.seed, .01, .99); }
      m.wave = r() < wave && !(m.w & HANDS) && (!q?.pose || m.ps === POSE.free || m.ps === POSE.talk) ? 1 : 0; done(m); list.push(m); } crowds.push({ group, list, L: 0, off: o.offset || null }); return null; }
    const x0 = Math.min(o.x0, o.x1), x1 = Math.max(o.x0, o.x1), zN = Math.max(o.z0, o.z1), zF = Math.min(o.z0, o.z1), n = Math.round((o.count || 10) * dens), ax = o.axis || (x1 - x0 > zN - zF ? 'x' : 'z'), W = Math.round(n * (o.walk === true ? 1 : +(o.walk ?? .6))), side = x0 + x1 > 0 ? 1 : -1;
    for (let i = 0; i < W; i++) { const x = r.range(x0, x1), z = r.range(zF, zN), dir = o.dir || r.sign(), m = person(r, dress, { x, y, z, dir }); m.sp = m.v; done(m); list.push(m); if (i < W - 1 && r() < .38) { i++; const q = person(r, dress, { x: clamp(x + (ax === 'z' ? r.range(.55, .75) : r.range(-.2, .2)), x0, x1), y, z: z + (ax === 'z' ? r.range(-.2, .2) : r.range(.55, .75)), dir }); q.sp = m.v; done(q); list.push(q); } }
    // the others stand in little groups and talk, face to face, or look over the water
    while (list.length < n) { const m = Math.min(n - list.length, r.int(1, 4)), x = r.range(x0, x1), z = r.range(zF, zN), a0 = r() * 6.283, look = m === 1 || r() < (o.look ?? .45); for (let i = 0; i < m; i++) { const a = a0 + i / m * 6.283 + r.range(-.3, .3), R = .36 + .11 * m, px = look ? clamp(x + r.range(-.25, .25), x0, x1) : clamp(x + Math.sin(a) * R, x0, x1), pz = look ? clamp(z + (i - (m - 1) / 2) * r.range(.65, .85), zF, zN) : clamp(z + Math.cos(a) * R, zF, zN); const q = person(r, dress, { x: px, y, z: pz, yaw: look ? side * Math.PI / 2 + r.range(-.45, .45) : a + r.range(-.35, .35) }); if (look && q.ps === POSE.talk) q.ps = POSE.fold; q.wave = look && !(q.w & HANDS) && r() < wave * 2.4 ? 1 : 0; done(q); list.push(q); } }
    crowds.push({ group, list, ax, x0, x1, zN, zF, L: ax === 'z' ? zN - zF : x1 - x0, off: null }); return null;
  }
  // in: A[0..2] place, A[3] A[4] cos and sin of the yaw, A[12] phase, A[13] stride, A[17] scale (people grow out of the ground at the ends of their path, far away from the camera or behind a corner)
  function draw(m, pose, bare, i) {
    const dx = A[0] - cam.x, dz = A[2] - cam.z, q = dx * dx + dz * dz; if (q > FAR || (q > THIN && i & 1)) return; const vis = seen(dx, dz, 1.2); if (!vis && q > 1600) return; const sc = A[17];
    A[5] = A[7] = m.sx * sc; A[6] = m.sy * sc; A[8] = A[10] = A[18] = A[19] = 0; A[13] += 2 * pose; A[14] = m.d + 8 * m.k + m.seed; A[15] = m.w; const sit = pose === POSE.sit; if (sit) A[1] -= .5 * A[6];
    if (q < 3600) { shade.put(); if (m.w & UMB) dome.put(); } if (sit) A[1] += .5 * A[6]; if (!vis) return; if (!(cam.cull && q < D0 && near.put()) && (q > D1 || !mid.put()) && !far.put()) return;
    // in the water always the cheap model, and only who can be seen there: the mirror image of somebody who stands further in on the quay is hidden behind its edge
    if (q < 16900) { const cx = A[0] < 0 ? -cam.x : cam.x, ax = Math.abs(A[0]), f = ax > 13.5 ? (13.5 - cx) / (ax - cx) : 1; if ((A[1] + 2.1 * A[6] + cam.y) * f - cam.y > 1.3) image.put(); }
    if (q < 3600 && !bare) { A[1] += .025; A[5] = .80 * m.sx * sc; A[6] = 1; A[7] = .72 * m.sx * sc; blob.put(); }
  }
  // for the crews of the boats: yaw in A[16]
  function put(m, pose, bare = false) { A[3] = Math.cos(A[16]); A[4] = Math.sin(A[16]); draw(m, pose, bare, 0); }
  function sync(dt, t) {
    const b = ctx.mods?.audio?.beat ?? -1; uBeat.value = b >= 0 ? b : t * 160 / 60;
    for (let n = 0; n < crowds.length; n++) { const it = crowds[n]; if (!active(it)) continue; const e = it.group.matrixWorld.elements, off = it.off, ox = e[12] + (off ? off.x : 0), oy = e[13] + (off ? off.y : 0), oz = e[14] + (off ? off.z : 0), C = it.list, Z = it.ax === 'z', L = it.L;
      for (let i = 0; i < C.length; i++) { const m = C[i]; A[1] = oy + m.y; A[9] = A[11] = 0;
        if (!m.sp) { A[0] = ox + m.x; A[2] = oz + m.z; A[3] = m.c; A[4] = m.s; A[12] = m.ph; A[17] = 1; let pose = m.ps; A[13] = pose === POSE.point || pose === POSE.wave || pose === POSE.shade ? clamp(.75 + 1.1 * Math.sin(t * .4 + m.ph * 3), 0, .98) : 0; if (m.wave) { const d = cam.z - A[2]; if (d < 52 && d > -6) { pose = m.greet; A[13] = clamp((52 - d) / 14, 0, .98); if (pose === POSE.cheer) A[13] = 0; } } draw(m, pose, false, i); continue; }
        const s = mod((Z ? m.z - it.zF : m.x - it.x0) + m.dir * m.sp * t, L); A[17] = clamp(Math.min(s, L - s) / .7, .01, 1); A[12] = m.ph + t * m.sp * m.f; A[13] = .9; A[0] = ox + (Z ? m.x : it.x0 + s); A[2] = oz + (Z ? it.zF + s : m.z); A[3] = Z ? (m.dir > 0 ? -1 : 1) : 0; A[4] = Z ? 0 : m.dir > 0 ? -1 : 1; A[Z ? 11 : 9] = m.dir * m.sp; draw(m, m.pw, false, i); } }
  }
  core.person = person; core.putPerson = put; core.OPT = OPT; core.POSE = POSE;
  return { api: { people: add }, sync };
}
