// ---------------------------------------------------------------------------------------------------------
// STREET KIT  (ctx.kit) — roads, traffic, people, trees, furniture for every zone.
//   Static parts go into your GeoBuilder; moving / repeated things live in GLOBAL instance pools (a constant ~30 draw calls for the
//   whole city, two LODs, separate cheap shadow casters). You only register them against your chunk object:
//     kit.road(g, {x0,x1,z0,z1,y,dir:'z'|'x',lanes,center,marks,crosswalks:[z..],busLane,wet,v0,seed})   mesh g with kit.roadMat for the best look
//     kit.sidewalk(g, {x0,x1,z0,z1,y,kerb:'both'|'x0'|'x1'|'all'|'none'})                                 top is at y + .15
//     kit.traffic(group, {x,y,z0,z1,dir:+1 away|-1 towards,speed,gap,mix,seed, stops:[{z,signal}]})        axis:'x' + {x0,x1,z} for cross streets
//         path:[[x,z],...] instead of x/z0/z1 = any polyline with rounded corners (stops:[{at: metres along it, signal}]); h: z => height above y (ramps)
//     kit.parked(group, {x,y,z0,z1,dir,seed,fill,mix})
//     kit.people(group, {x0,x1,y,z0,z1,count,walk:0..1,seed}) | cross:{x0,x1,z,depth,signal} for a crowd on a zebra
//     kit.trees(group, {list:[[x,y,z,scale]],seed})
//     kit.steam(group, [[x,y,z,scale]..])   sun-lit manhole steam
//     kit.furniture(g, {x,y,z0,z1,side,seed})            kit.parts.* single pieces (lamp, signal, kiosk, umbrella, festoon ...)
//     kit.signal(group, z) -> shared traffic-light state: cars stop at `stops`, crowds cross while it is red (it turns red as the player approaches)
//   Everything returns null: the kit updates itself in postUpdate, no per-chunk update needed.
// ---------------------------------------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { makeRng, mod, clamp } from '../util.js';
import { Pool, A } from './streetkit_pool.js';
import { VEHICLES, vehicleMaterial, uvK } from './streetkit_cars.js';
import { personGeometry, peopleMaterial, PEOPLE_VARIANTS } from './streetkit_people.js';
import { buildLeafAtlas, treeGeometry, treeMaterial, TREE_VARIANTS } from './streetkit_trees.js';
import { makeRoad, roadMaterial } from './streetkit_road.js';
import { parts } from './streetkit_furniture.js';
import { G } from '../gfx/uniforms.js';
import { GLSL_COMMON, GLSL_SHADOW } from '../gfx/glsl.js';

// polyline [[x,z],...] with corners rounded over r metres: at(s, out) -> out.x, out.z, unit direction out.dx, out.dz
function makePath(P, r) {
  const n = P.length - 1, S = [0], D = []; for (let i = 0; i < n; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz); D.push([dx / l, dz / l]); S.push(S[i] + l); }
  return { L: S[n], at(s, o) { let i = 0; while (i < n - 1 && s > S[i + 1]) i++; const k = s - S[i] < r && i > 0 ? i : S[i + 1] - s < r && i < n - 1 ? i + 1 : 0;   // k = the corner next to s
    if (!k) { const d = D[i], t = s - S[i]; o.x = P[i][0] + d[0] * t; o.z = P[i][1] + d[1] * t; o.dx = d[0]; o.dz = d[1]; return o; }
    const a = D[k - 1], b = D[k], t = (s - S[k] + r) / (2 * r), u = 1 - t; o.x = P[k][0] - a[0] * r * u * u + b[0] * r * t * t; o.z = P[k][1] - a[1] * r * u * u + b[1] * r * t * t; o.dx = a[0] * u + b[0] * t; o.dz = a[1] * u + b[1] * t; const l = Math.hypot(o.dx, o.dz); o.dx /= l; o.dz /= l; return o; } };
}
const PT = { x: 0, z: 0, dx: 0, dz: 0 };

const LOD_CAR = 62, LOD_MAN = 48, LOD_TREE = 78, SHADOW_DIST = 190;
export const MIX = { avenue: { taxi: 2.2, taxi2: 1.3, sedan: 4.6, suv: 3.6, van: 1.5, van2: .8, truck: .6, truck2: .3 }, bus: { bus: 1, tour: .7, taxi: 1.2 }, side: { sedan: 4, suv: 3, taxi: 2, van: .7 }, parked: { sedan: 5, suv: 4, van: .8, taxi: .5 } };

export default async function build(ctx) {
  const { scene, fxScene, world, quality } = ctx, dens = quality.density; buildLeafAtlas(quality.name === 'low' ? 512 : 1024);
  const vehMat = vehicleMaterial(ctx), manMat = peopleMaterial(ctx), treeMat = treeMaterial(ctx), roadMat = roadMaterial(ctx); const surf = ctx.mats.surface;

  // ---- pools ----------------------------------------------------------------------------------------------
  const pools = [], P = (...a) => { const p = new Pool(...a); pools.push(p); return p; };
  const pause = () => new Promise(r => setTimeout(r)), vNames = Object.keys(VEHICLES), veh = []; for (const n of vNames) { const V = VEHICLES[n]; veh.push({ ...V, name: n, hi: P(scene, V.build(0).geometry(), vehMat, 40, { data: true, vel: true, name: 'veh-' + n }), lo: P(scene, V.build(1).geometry(), vehMat, 120, { data: true, vel: true, name: 'veh1-' + n }) }); await pause(); } const vIdx = Object.fromEntries(vNames.map((n, i) => [n, i]));
  const proxy = (() => { const a = new GeoBuilder(); a.box(-.49, .12, -.49, .49, .56, .49); const t = [[-.42, .5], [.42, .5], [.33, 1], [-.33, 1]]; a.extrudeZ(t, .3, -.12, { closed: true, flat: true }); a.quad([-.42, .5, .42], [.42, .5, .42], [.33, 1, .3], [-.33, 1, .3]).quad([.42, .5, -.25], [-.42, .5, -.25], [-.33, 1, -.12], [.33, 1, -.12]).quad([.42, .5, .42], [.42, .5, -.25], [.33, 1, -.12], [.33, 1, .3]).quad([-.42, .5, -.25], [-.42, .5, .42], [-.33, 1, .3], [-.33, 1, -.12]); const b = new GeoBuilder(); b.box(-.49, .1, -.49, .49, 1, .49); return [a, b].map((g, i) => P(scene, g.geometry(), surf, 260, { layers: 'shadow', name: 'veh-shadow' + i })); })();
  const man = []; for (let k = 0; k < PEOPLE_VARIANTS; k++) { man.push({ hi: P(scene, personGeometry(k, 0).geometry(), manMat, 170, { data: true, vel: true, name: 'man' + k }), lo: P(scene, personGeometry(k, 1).geometry(), manMat, 420, { data: true, vel: true, name: 'man1-' + k }) }); if (k & 1) await pause(); }
  const manShadow = P(scene, (() => { const g = new GeoBuilder(); g.cyl([0, .85, 0], [0, 1.45, 0], .17, .2, 5).cyl([0, 1.48, 0], [0, 1.76, 0], .1, .09, 5).cyl([-.1, 0, -.22], [-.09, .9, 0], .06, .09, 4, { caps: false }).cyl([.1, 0, .24], [.09, .9, 0], .06, .09, 4, { caps: false }); return g.geometry(); })(), surf, 700, { layers: 'shadow', name: 'man-shadow' });
  const tree = []; for (let k = 0; k < TREE_VARIANTS; k++) { const lo = treeGeometry(k, 1); tree.push({ hi: P(scene, treeGeometry(k, 0).geometry(), treeMat, 48, { name: 'tree' + k }), lo: P(scene, lo.geometry(), treeMat, 120, { name: 'tree1-' + k }) }); await pause(); } const treeShadow = P(scene, treeGeometry(1, 1).geometry(), treeMat, 220, { layers: 'shadow', name: 'tree-shadow' });
  // soft contact shadow under vehicles, people and trees: multiplies whatever is below it
  const blob = P(fxScene, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, name: 'contact',
    vertexShader: `out vec2 q; out float k; void main(){ q = position.xz*2.; vec4 v = modelViewMatrix*instanceMatrix*vec4(position,1.); k = exp(-length(v.xyz)*.013); gl_Position = projectionMatrix*v; }`,
    fragmentShader: `in vec2 q; in float k; out vec4 o; void main(){ vec2 a = abs(q); float d = length(max(a-.45,0.)/.55); o = vec4(.012,.011,.013, (1.-smoothstep(0.,1.,d))*.78*k); }` }), 900, { name: 'contact' }); blob.mesh.renderOrder = -10;

  // sun-lit steam rising from manholes: soft camera-facing puffs, one draw call for the whole city
  const PUFFS = 8, steam = P(fxScene, new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, name: 'steam',
    uniforms: { uTime: G.uTime, uSunColor: G.uSunColor, uSunDir: G.uSunDir, uShadowMap: G.uShadowMap, uShadowM: G.uShadowM, uShadowTexel: G.uShadowTexel, uShadowOn: G.uShadowOn, uFrame: G.uFrame },
    vertexShader: GLSL_COMMON + GLSL_SHADOW + `uniform float uTime; uniform vec3 uSunColor, uSunDir; out vec2 q; flat out vec4 vC; flat out float vR;
      void main(){ vec3 o = instanceMatrix[3].xyz; float sc = instanceMatrix[1].y, id = float(gl_InstanceID%${PUFFS}); float sd = hash12(floor(o.xz*vec2(3.,0.)+.5)+vec2(id,1.)); float T = uTime*.17+id/${PUFFS}.+hash11(o.x*1.7)*5.; float t = fract(T), r = hash11(floor(T)+id*3.1+o.x);
        vec3 p = o + sc*vec3(-t*t*2.4+(r-.5)*.8*t, .2+t*4.6, t*t*3.2+(r-.5)*t); float s = sc*(.55+2.9*pow(t,.8)); vec3 f = normalize(cameraPosition-p), R = normalize(cross(vec3(0,1,0),f)), U = cross(f,R); vec2 c = position.xy; float a = r*6.28+t*.7, ca = cos(a), sa = sin(a); c = mat2(ca,sa,-sa,ca)*c;
        float d = distance(cameraPosition,p); float sh = shadow1(p+vec3(0.,.4,0.)); float mu = dot(-f,uSunDir); vec3 L = uSunColor*sh*(.05+.26*pow(saturate(mu*.5+.5),5.)) + vec3(.20,.21,.24)*.9;
        float al = smoothstep(0.,.1,t)*pow(1.-t,1.5)*.34*exp(-d*.006)*smoothstep(3.,14.,d); vC = vec4(L,al); q = position.xy*2.; vR = r*37.; gl_Position = projectionMatrix*viewMatrix*vec4(p+(R*c.x+U*c.y)*s,1.); }`,
    fragmentShader: GLSL_COMMON + `in vec2 q; flat in vec4 vC; flat in float vR; out vec4 o; void main(){ float d = dot(q,q); float n = vnoise(q*2.1+vR)*.62+vnoise(q*4.7+vR*2.)*.38; float a = vC.a*smoothstep(1.,.1,d+(1.-n)*.75-.2); o = vec4(vC.rgb*a, a); }` }), 24 * PUFFS, { name: 'steam' });

  // ---- registered content ------------------------------------------------------------------------------------
  const lanes = [], crowds = [], groves = [], lots = [], signals = [], vents = [];
  const chunkOf = group => { let o = group; while (o.parent && o.parent !== world.root) o = o.parent; return world.chunks.find(c => c.object === o || c.lod === o) || null; };
  const active = it => { if (it.chunk === undefined) it.chunk = chunkOf(it.group); return it.chunk ? it.chunk.on : it.group.visible; };
  const pickMix = (r, mix) => { const e = Object.entries(mix).filter(([k]) => k in vIdx); let s = 0; for (const [, w] of e) s += w; let q = r() * s; for (const [k, w] of e) if ((q -= w) <= 0) return vIdx[k]; return vIdx[e[0][0]]; };
  const mixOf = m => typeof m === 'string' ? MIX[m] || MIX.avenue : Array.isArray(m) ? Object.fromEntries(m.map(k => [k, 1])) : m || MIX.avenue;

  const kit = ctx.kit = { roadMat, treeMat, vehMat, parts: parts(), ...makeRoad(uvK), MIX,
    signal(group, z, o = {}) { const s = { group, z, red: true, t: 6, c: 0, near: false, period: 34, ...o }; signals.push(s); return s; },
    traffic(group, o) {
      const { y = -7, dir = 1, speed = 8, gap = 9, seed = 1, axis = 'z' } = o, r = makeRng(seed * 97 + 13), mix = mixOf(o.mix); const path = o.path && makePath(o.path, o.turn ?? 8), L = path ? path.L : axis === 'x' ? Math.abs(o.x1 - o.x0) : Math.abs(o.z0 - o.z1); const cars = []; let p = r.range(0, 4); const D = gap / Math.max(.4, dens);
      while (p < L) { const v = pickMix(r, mix), V = veh[v], c = r.pick(V.colors); cars.push({ v, s: p + V.len / 2, u: 0, len: V.len, r: r(), c, lat: r.range(-.18, .18), v0: speed * r.range(.9, 1.1) }); p += V.len + D * r.range(.55, 1.5); }
      if (!cars.length) return null; const ring = Math.max(L + 13, p + 6); const it = { group, axis, dir, y, L, ring, speed, path, h: o.h || null, x: o.x, z: o.z, a: path ? 0 : axis === 'x' ? (dir > 0 ? Math.min(o.x0, o.x1) : Math.max(o.x0, o.x1)) : dir > 0 ? Math.max(o.z0, o.z1) : Math.min(o.z0, o.z1), cars, fade: o.fade ?? 5, stops: (o.stops || []).map(s => ({ signal: s.signal, invert: s.invert, at: 0, pos: path ? s.at : s.z ?? s.x })), warm: false };
      for (const s of it.stops) s.at = Math.abs(s.pos - it.a); for (const c of cars) c.u = c.v0; lanes.push(it); return null; },
    parked(group, o) { const { y = -7, dir = 1, seed = 1, fill = .8 } = o, r = makeRng(seed * 61 + 29), mix = mixOf(o.mix || 'parked'), zN = Math.max(o.z0, o.z1), zF = Math.min(o.z0, o.z1), list = []; let z = zN - 1; while (z > zF + 6) { const v = pickMix(r, mix), V = veh[v]; if (r() < fill) list.push({ v, x: o.x + r.range(-.12, .12), y, z: z - V.len / 2, yaw: (dir > 0 ? 0 : Math.PI) + r.range(-.025, .025), c: r.pick(V.colors), r: r() * .98 + .01 }); z -= V.len + r.range(.7, 1.8); } lots.push({ group, list }); return null; },
    people(group, o) {
      const { y = -7, seed = 1, walk = .6 } = o, r = makeRng(seed * 41 + 3), n = Math.round((o.count || 10) * dens), list = []; const wf = walk === true ? 1 : +walk;
      const mk = e => list.push({ k: r.int(0, PEOPLE_VARIANTS - 1), h: r.range(.9, 1.07), w: r.range(.95, 1.12), a: r(), b: r(), ph: r() * 6.283, spd: 0, ...e });
      if (o.cross) { const c = o.cross; for (let i = 0; i < n; i++) mk({ side: r.chance(.55) ? 1 : -1, off: r.range(-.5, .5) * (c.depth ?? 3.4), delay: Math.pow(r(), 1.2) * 16 - 9, v: r.range(1.15, 1.75), wait: r.range(.3, 3.2), drift: r.range(-.6, .6) }); crowds.push({ group, y, cross: c, list }); return null; }
      const x0 = Math.min(o.x0, o.x1), x1 = Math.max(o.x0, o.x1), zN = Math.max(o.z0, o.z1), zF = Math.min(o.z0, o.z1), ax = (x1 - x0) > (zN - zF) ? 'x' : 'z', walkers = Math.round(n * wf);
      for (let i = 0; i < walkers; i++) { const x = r.range(x0, x1), z = r.range(zF, zN), d = r.sign(), s = r.range(1.05, 1.65), pair = r.chance(.35), cols = [r(), r()]; mk({ x, z, d, spd: s }); if (pair && i < walkers - 1) { i++; mk({ x: x + (ax === 'z' ? .62 : .1), z: z + (ax === 'z' ? .1 : .62), d, spd: s }); } }
      while (list.length < n) { const m = Math.min(n - list.length, r.int(1, 4)), x = r.range(x0, x1), z = r.range(zF, zN), a0 = r() * 6.283; for (let i = 0; i < m; i++) { const a = a0 + i / m * 6.283 + r.range(-.3, .3), R = m > 1 ? .48 + .08 * m : 0, px = clamp(x + Math.sin(a) * R, x0, x1), pz = clamp(z + Math.cos(a) * R, zF, zN); mk({ x: px, z: pz, yaw: a + r.range(-.35, .35) }); } }
      crowds.push({ group, y, list, ax, x0, x1, zN, zF }); return null; },
    trees(group, o) { const r = makeRng((o.seed ?? 1) * 23 + 7); groves.push({ group, list: o.list.map(([x, y, z, s = 1]) => ({ x, y, z, s: s * r.range(.80, 1.08), v: r.int(0, TREE_VARIANTS - 1), yaw: r() * 6.283, sy: r.range(.96, 1.24), sx: r.range(.88, 1.06), lean: r.range(-.05, .05) })) }); return null; },
    steam(group, list) { vents.push({ group, list }); return null; },       // list: [[x,y,z,scale], ...]
    furniture(g, o) { return kit.parts.row(g, { every: 24, ...o, x: o.x, side: o.side ?? 1, y: (o.y ?? -7) }); },
  };

  // ---- simulation --------------------------------------------------------------------------------------------
  function drive(it, dt) { // car-following along a ring; stop lines act as standing leaders
    const C = it.cars, n = C.length;
    for (let i = 0; i < n; i++) { const c = C[i], l = C[(i + 1) % n]; let g = n > 1 ? mod(l.s - c.s, it.ring) - (l.len + c.len) / 2 : 1e3, vl = l.u; if (g < 0) g = .1;
      for (const s of it.stops) { const red = s.signal ? s.signal.red !== !!s.invert : false; if (!red) continue; const d = s.at - 1.2 - (c.s + c.len / 2); if (d > -1 && d < g && d > c.u * c.u / 11 - .6) { g = Math.max(d, .05); vl = 0; } }
      const ss = 1.7 + c.u * 1.05 + c.u * (c.u - vl) / 4.9, a = 2.1 * (1 - (c.u / c.v0) ** 4 - (ss / Math.max(g, .3)) ** 2); c.acc = clamp(a, -7, 2.1); }
    for (let i = 0; i < n; i++) { const c = C[i]; c.u = Math.max(0, c.u + c.acc * dt); c.s += c.u * dt; if (c.s - c.len / 2 > it.L) { c.s -= it.ring; } }
  }
  const fwd = new THREE.Vector3(), cam = { x: 0, y: 0, z: 0, fx: 0, fz: -1, k: 1, cull: true };
  // conservative horizontal frustum test around (dx,dz) with radius r
  const seen = (dx, dz, r) => { if (!cam.cull) return true; const f = dx * cam.fx + dz * cam.fz, s = Math.abs(-dx * cam.fz + dz * cam.fx); return f > -r && s * cam.k < f + r * 1.6 + 1; };
  const LK = { x: 0, z: 0 };
  // position, yaw (slot 16), scale (17), speed and slope come in through the slots A (see streetkit_pool.js); w = random + 1 while braking, negative when parked
  const pushVeh = (v, c) => {
    const V = veh[v], x = A[0], y = A[1], z = A[2], dx = x - cam.x, dz = z - cam.z, d = Math.sqrt(dx * dx + dz * dz), sc = A[17]; A[3] = Math.cos(A[16]); A[4] = Math.sin(A[16]); A[10] = 0;
    if (d < SHADOW_DIST && dx * cam.fx + dz * cam.fz > -30) { A[5] = V.wid * sc; A[6] = V.hgt * sc; A[7] = V.len * sc; proxy[V.box > .5 ? 1 : 0].put(); }
    if (!seen(dx, dz, V.len * .6)) return; A[5] = A[6] = A[7] = sc; A[12] = c[0]; A[13] = c[1]; A[14] = c[2]; if (!(d < LOD_CAR && cam.cull && V.hi.put()) && !V.lo.put()) return;
    if (d < 170) { A[1] = y + .035; A[5] = V.wid * 1.42 * sc; A[6] = 1; A[7] = V.len * 1.13 * sc; blob.put(); }
  };
  const pushMan = m => { // 12 phase, 13 swing
    const x = A[0], y = A[1], z = A[2], dx = x - cam.x, dz = z - cam.z, d = Math.sqrt(dx * dx + dz * dz), sc = A[17]; if (d > 420) return; const M = man[m.k], h = m.h * sc, w = m.w * sc; A[3] = Math.cos(A[16]); A[4] = Math.sin(A[16]); A[8] = 0; A[10] = 0; A[5] = w; A[6] = h;
    if (d < 95 && dx * cam.fx + dz * cam.fz > -10) { A[7] = w * (.4 + .6 * A[13]); manShadow.put(); } if (!seen(dx, dz, 1.2)) return;
    A[7] = w; A[14] = m.a; A[15] = m.b; if (!(d < LOD_MAN && cam.cull ? M.hi : M.lo).put()) return; if (d < 70) { A[1] = y + .03; A[5] = .8 * sc; A[6] = 1; A[7] = .9 * sc; blob.put(); }
  };
  function sync(dt, t) { // no iterators and no fractions as arguments in here: hundreds of cars and people every frame
    for (let i = 0; i < pools.length; i++) pools[i].begin();
    for (let i = 0; i < signals.length; i++) { const s = signals[i]; if (!active(s)) { s.near = false; continue; } const d = cam.z - (s.group.matrixWorld.elements[14] + s.z), near = d > -25 && d < 200; s.t += dt; if (near) { if (!s.near) { if (!s.red || s.t > 5) s.t = Math.max(0, (200 - d) / 23); s.red = true; } } else { const T = s.red ? s.period * .55 : s.period * .45; if (s.t > T) { s.red = !s.red; s.t = 0; } } s.near = near; }
    for (let n = 0; n < lanes.length; n++) { const it = lanes[n];
      if (!active(it)) { it.warm = false; continue; } if (!it.warm) { it.warm = true; for (let i = 0; i < 90; i++) drive(it, .15); } else if (dt > 0) drive(it, dt);
      const e = it.group.matrixWorld.elements, ox = e[12], oy = e[13], oz = e[14], X = it.axis === 'x', yaw = X ? (it.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : it.dir > 0 ? 0 : Math.PI, C = it.cars, way = X ? it.dir : -it.dir;
      for (let i = 0; i < C.length; i++) { const c = C[i]; if (c.s < -c.len / 2 || c.s > it.L + c.len / 2) continue; A[17] = it.fade > 0 ? clamp(Math.min(c.s + c.len * .5, it.L - c.s + c.len * .5) / it.fade, 0.01, 1) : 1; A[15] = c.r * .98 + (c.acc < -.8 || c.u < .4 ? 1 : 0); const wob = c.lat + Math.sin(c.s * .05 + c.r * 9.) * .1;
        if (it.path) { it.path.at(c.s, PT); const z = PT.z + PT.dx * wob; A[0] = ox + PT.x - PT.dz * wob; A[1] = oy + it.y + (it.h ? it.h(z) : 0); A[2] = oz + z; A[16] = Math.atan2(-PT.dx, -PT.dz); A[9] = PT.dx * c.u; A[11] = PT.dz * c.u; A[8] = it.h ? (it.h(z + PT.dz * 2) - it.h(z - PT.dz * 2)) / 4 : 0; pushVeh(c.v, c.c); continue; }
        const q = it.a + way * c.s; A[0] = ox + (X ? q : it.x + wob); A[1] = oy + it.y + (it.h ? it.h(q) : 0); A[2] = oz + (X ? it.z + wob : q); A[16] = yaw; A[9] = X ? c.u * way : 0; A[11] = X ? 0 : c.u * way; A[8] = it.h ? (it.h(q - it.dir * 2) - it.h(q + it.dir * 2)) / 4 : 0; pushVeh(c.v, c.c); }
    }
    A[8] = A[9] = A[11] = 0; A[17] = 1; for (let n = 0; n < lots.length; n++) { const it = lots[n]; if (!active(it)) continue; const e = it.group.matrixWorld.elements, C = it.list; for (let i = 0; i < C.length; i++) { const c = C[i]; A[0] = e[12] + c.x; A[1] = e[13] + c.y; A[2] = e[14] + c.z; A[16] = c.yaw; A[15] = -c.r; pushVeh(c.v, c.c); } }
    for (let n = 0; n < crowds.length; n++) { const it = crowds[n]; if (!active(it)) continue; const e = it.group.matrixWorld.elements, ox = e[12], oy = e[13] + it.y, oz = e[14], C = it.list; A[11] = 0;
      if (it.cross) { const c = it.cross, W = c.x1 - c.x0, sg = c.signal, tt = sg ? (sg.red ? sg.t : -99) : mod(t, 42) - 9; A[17] = 1; for (let i = 0; i < C.length; i++) { const m = C[i], p = clamp((tt - m.delay) * m.v / (W + m.wait), 0, 1), go = p > 0 && p < 1; const from = m.side > 0 ? c.x0 - m.wait : c.x1 + m.wait, to = m.side > 0 ? c.x1 : c.x0, x = from + (to - from) * p;
          A[0] = ox + x; A[1] = oy + (x > c.x0 && x < c.x1 ? 0 : .15); A[2] = oz + c.z + m.off + m.drift * p; A[16] = go || p === 0 ? (m.side > 0 ? -Math.PI / 2 : Math.PI / 2) : m.ph; A[12] = go ? m.ph + (tt - m.delay) * m.v * 4.4 : m.ph; A[13] = go ? .85 : 0; A[9] = go ? m.side * m.v : 0; pushMan(m); } continue; }
      const Z = it.ax === 'z', L = Z ? it.zN - it.zF : it.x1 - it.x0;
      for (let i = 0; i < C.length; i++) { const m = C[i]; A[1] = oy; A[9] = A[11] = 0; if (!m.spd) { A[0] = ox + m.x; A[2] = oz + m.z; A[16] = m.yaw; A[12] = A[13] = 0; A[17] = 1; pushMan(m); continue; } const s = mod((Z ? m.z - it.zF : m.x - it.x0) + m.d * m.spd * t, L); A[17] = clamp(Math.min(s, L - s) / .8, .01, 1); A[12] = m.ph + t * m.spd * 4.4; A[13] = .85; A[0] = ox + (Z ? m.x : it.x0 + s); A[2] = oz + (Z ? it.zF + s : m.z); A[16] = Z ? (m.d > 0 ? Math.PI : 0) : m.d > 0 ? -Math.PI / 2 : Math.PI / 2; A[Z ? 11 : 9] = m.d * m.spd; pushMan(m); } }
    A[8] = 0; for (let n = 0; n < groves.length; n++) { const it = groves[n]; if (!active(it)) continue; const e = it.group.matrixWorld.elements, C = it.list; for (let i = 0; i < C.length; i++) { const c = C[i], x = e[12] + c.x, z = e[14] + c.z, dx = x - cam.x, dz = z - cam.z, d = Math.sqrt(dx * dx + dz * dz), T = tree[c.v]; A[0] = x; A[1] = e[13] + c.y; A[2] = z; A[3] = Math.cos(c.yaw); A[4] = Math.sin(c.yaw); A[5] = c.s * c.sx; A[6] = c.s * c.sy; A[7] = c.s * c.sx; A[8] = c.lean; if (d < 170 && dx * cam.fx + dz * cam.fz > -30) treeShadow.put(); if (!seen(dx, dz, 5)) continue; if (!(d < LOD_TREE && cam.cull && T.hi.put())) T.lo.put(); } }
    A[8] = 0; for (let n = 0; n < vents.length; n++) { const it = vents[n]; if (!active(it)) continue; const e = it.group.matrixWorld.elements; for (let j = 0; j < it.list.length; j++) { const c = it.list[j], dx = e[12] + c[0] - cam.x, dz = e[14] + c[2] - cam.z; if (dx * dx + dz * dz > 67600 || !seen(dx, dz, 6)) continue; A[0] = e[12] + c[0]; A[1] = e[13] + c[1]; A[2] = e[14] + c[2]; A[3] = 1; A[4] = 0; A[5] = A[6] = A[7] = c[3] || 1; for (let i = 0; i < PUFFS; i++) steam.put(); } }
    for (let i = 0; i < pools.length; i++) pools[i].end();
  }
  kit.postUpdate = (dt, t) => { const c = ctx.camera; fwd.set(0, 0, -1).applyQuaternion(c.quaternion); const l = Math.hypot(fwd.x, fwd.z) || 1; cam.fx = fwd.x / l; cam.fz = fwd.z / l; cam.x = c.position.x; cam.y = c.position.y; cam.z = c.position.z; cam.k = c.projectionMatrix.elements[0] * Math.max(.4, l); cam.cull = true; sync(dt, t); };
  kit.seek = () => { for (const l of lanes) l.warm = false; for (const s of signals) s.near = false; };
  // reflection probes: show the pools (cheap LODs) around the capture point too
  const f0 = world.focus.bind(world); world.focus = S => { const z = f0(S); cam.x = 0; cam.y = 7; cam.z = z; cam.fx = 0; cam.fz = -1; cam.cull = false; sync(0, 0); return z; };
  kit.stats = () => pools.map(p => [p.mesh.name, p.n]).filter(a => a[1]);
  return kit;
}
