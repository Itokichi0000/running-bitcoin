// ---------------------------------------------------------------------------
// LAMPS THAT LIGHT. Every paper lantern, lit window, shop, neon tube and glowing sign near the camera throws diffuse light and a highlight on what is near it: wet wood, water, stone, the hero, people.
// All of it happens in shade() (gfx/glsl.js): whoever makes a material with ctx.mats gets it without doing anything. A material that carries baked light of the same lamps switches it down: defines { LAMPS_OWN: '.3' }.
//
//   standing lamps   found by themselves: scan() reads the finished world once (boot step "probe0"), gathers the faces of the glowing surfaces (LANTERN, LIGHT, SHOJI, LATTICE, SHOP, SIGN ...) into lamps with a place, a colour, a
//                    power and, for flat ones, a direction, and writes them into ONE small texture: a grid of 4 m along the ring x 8 columns across, up to PER lamps per cell, strongest first. A pixel reads its cell and looks at
//                    2 to 4 lamps, however many hundred there are. Nothing is worked out or sent to the card during play
//   the glow of all  a lamp gives its light to the pixels in two parts: the near one, up to the reach R, pixel by pixel as above; and everything beyond that, which is added up once in a coarse volume along the ring (uGlowTex, 2 m):
//                    colour and mean direction of the light that arrives there. The two parts together are the whole 1/d^2 of the lamp, so a crowded street stays as bright as its lamps, and nothing pops
//   moving lamps     the lamps at the bow of the boats of the boats (boats.lamps) and of the obstacles (userData.lamps of the children of ctx.boatFrame, [x, y, z, r, g, b, size]): the nearest uLampN.w of them go into uniforms every frame, fading in and out
//
//   ctx.lamps.add({ x, y, S | z, r, g, b, size = .3, reach?, burn = 1 })   for light whose source is not a glowing surface (fire, the glow of a pit): before the end of the boot. r, g, b: linear light power, a common lantern has about 1, .55, .25
//                    burn: 1 follows the light of the day (uLamp), 0 always burns
//   ctx.lamps.stats  { found, kept, cells, crowded }
//
// No light leaks out at the edge of a cell: a lamp that does not fit into a crowded cell gets a shorter reach, so that it ends before that cell begins (the rest of its light is in the volume). Lamps throw no shadows; below their horizon (N.L < 0) there is no light, so what
// hangs under an eave never lights the deck above. The closed halls have their own lamps (world/indoor_light.js), here they only get what is small and near.
// Tiers: `lamps` = lamps per cell that a pixel looks at, `lampsM` = moving ones, `lampFar` = metres.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { G } from './uniforms.js';
import { LOOP, INDOOR } from '../config.js';
import { gather, merge, cells, glow, put, PER, W, H, CELL, NS, X0, COLS, XW, ROW0, ROWS, FROW, LPR, GX, GY, GZ } from './lamps_bake.js';
import { course } from '../course.js';

export const MAX_MOVE = 8;

export const GLSL_LAMPS = /* glsl */`
uniform highp sampler2D uLampTex; uniform highp sampler3D uGlowTex; uniform vec4 uLampN; uniform vec4 uLampM[${MAX_MOVE * 2}];      // uLampN: lamps per cell, reach of the whole thing from the camera, strength, moving lamps
#ifndef LAMPS_OWN
#define LAMPS_OWN 1.
#endif
#define GLOW .80      // 1/PI and a bit more: a lantern on a photograph lights its surroundings longer than the eye believes
// one lamp. L: from the surface to the lamp, C: rgb power, size; D: direction of a flat source (length = how flat), k: window
void lampAdd(vec3 L, float d2, float k, vec4 C, vec4 D, vec3 N, vec3 V, vec3 R, float NoV, float a, vec3 F0, inout vec3 E, inout vec3 sp){
  float d = sqrt(d2+1e-4); vec3 l = L/d; float w = C.w/(d+C.w)*.5, NoL = dot(N,l), nl = saturate((NoL+w)/(1.+w)); if (nl <= 0.) return;      // the source is as big as a head: its light reaches a little round the corner
  float f = fract(D.w*.5)*2.; vec3 I = C.rgb*(k/(d2+C.w*C.w*1.5+.03)*(1.-f+4.*max(-dot(D.xyz,l),0.)));
  E += I*nl;
  // highlight: the point of the ball that lies nearest to the mirrored ray, so that on gloss the lamp is a round spot with an edge
  vec3 cr = R*dot(L,R)-L, p = L+cr*saturate(min(C.w,.32)*.5/(length(cr)+1e-4)); vec3 lp = p/max(length(p),1e-3), h = lp+V; h /= max(length(h),1e-3); float a2 = saturate(a+C.w*.5/(d+.05)), q = a/a2, NoH = saturate(dot(N,h));
  float A2 = a*a, dn = (NoH*A2-NoH)*NoH+1.; float s = min(A2*q*q/(PI*dn*dn+1e-7),4000.), kk = a*.5+.02; s *= .25/((NoV*(1.-kk)+kk)*(nl*(1.-kk)+kk))*nl;
  float u = 1.-saturate(dot(V,h)); u *= u*u*u*u; sp += I*s*(F0+(1.-F0)*u);
}
// the light of the lamps that are too far or too many to be looked at one by one, as it falls on N
vec3 lampGlowAt(vec3 p, float S, vec3 N, float burn){
  vec3 q = vec3((clamp(p.x,-21.,21.)+22.)/44., clamp(p.y+.6,1.,15.)/32., S/uLoop); vec4 c = textureLod(uGlowTex, q, 0.); if (c.a < 1e-4) return vec3(0.); vec4 e = textureLod(uGlowTex, q+vec3(0.,.5,0.), 0.); vec3 d = e.xyz/c.a; d.z = -d.z;
  float k = min(length(d),1.), n = dot(N,d)/max(k,1e-3); return c.rgb*mix(1.,burn,min(e.w/c.a,1.))*mix(.25, saturate(n*.86+.14), k)*(1.-smoothstep(20.,24.,abs(p.x)))*(1.-smoothstep(13.,17.,p.y)); }
vec3 lampGlow(vec3 p, vec3 q, vec3 N, float burn){ vec3 g = lampGlowAt(p,q.x,N,burn); float w = ringBlend(q,14.); return w > 0. ? mix(g, lampGlowAt(p,q.y,N,burn), w) : g; }
// light of all lamps near p. returns irradiance / PI, sp: what they mirror towards the eye. dist: metres to the camera
vec3 lampLight(vec3 p, vec3 N, vec3 V, float NoV, float a, vec3 F0, float dist, float burn, out vec3 sp){
  sp = vec3(0.); vec3 E = vec3(0.); if (uLampN.z <= 0.) return E; float g = uLampN.z*(LAMPS_OWN); vec3 rs = ringSeam(p.z), G = lampGlow(p,rs,N,burn)*g*GLOW; float far = 1.-smoothstep(uLampN.y*.7,uLampN.y,dist); if (far <= 0.) return G; vec3 R = reflect(-V,N); int n = int(uLampN.x), m = int(uLampN.w);
  if (n > 0 && abs(p.x) < ${-X0}.-.01 && p.y < 26.) {
    // where a piece of the place begins again (course.js) the lamps on this side of the seam come from one cell and those beyond it from the other
    for (int e=0;e<2;e++) { if (e > 0 && abs(rs.z) > 10.) break; float S = e > 0 ? rs.y : rs.x; int cx = int(S*${1 / CELL}), cy = int((p.x+${-X0}.)*${(1 / XW).toFixed(6)})*${PER / 4}; vec4 c = vec4(-1.);
    for (int i=0;i<${PER};i++) { if (i >= n) break; int j = i&3; if (j == 0) c = texelFetch(uLampTex, ivec2(cx,cy+(i>>2)), 0); float id = j == 0 ? c.x : j == 1 ? c.y : j == 2 ? c.z : c.w; if (id < 0.) break;
      int q = int(id+.5); ivec2 t = ivec2((q%${LPR})*3, ${ROW0}+q/${LPR}); vec4 A = texelFetch(uLampTex, t, 0); vec3 L = vec3(A.xy-p.xy, S-A.z); L.z -= uLoop*floor(L.z/uLoop+.5); if (((-L.z >= rs.z) == (rs.z > 0.)) != (e > 0)) continue; float d2 = dot(L,L), k = 1.-d2*A.w; if (k <= 0.) continue;
      vec4 C = texelFetch(uLampTex, t+ivec2(1,0), 0), D = texelFetch(uLampTex, t+ivec2(2,0), 0); C.rgb *= D.w >= 2. ? burn : 1.; lampAdd(L, d2, k*k, C, D, N, V, R, NoV, a, F0, E, sp); } }
  }
  for (int i=0;i<${MAX_MOVE};i++) { if (i >= m) break; vec4 A = uLampM[i*2]; vec3 L = A.xyz-p; float d2 = dot(L,L), k = 1.-d2*A.w; if (k <= 0.) continue; lampAdd(L, d2, k*k, uLampM[i*2+1], vec4(0.), N, V, R, NoV, a, F0, E, sp); }
  g *= far; sp *= g*(fract(uLampN.x) > .2 && N.y > .7 && abs(p.y-3.8) < .3 ? .15 : .45); return G+E*g*.31831;      // where the decks have a mirror (tier key deck) the lamps are in that picture already. A mirrored lamp is never brighter than the lamp: the gain is for the diffuse light
}
`;

export class Lamps {
  constructor() {
    this.list = []; this.stats = {}; this.data = new Float32Array(W * H * 4).fill(-1); this.tex = new THREE.DataTexture(this.data, W, H, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; G.uLampTex.value = this.tex; this.done = false; this.glow = new THREE.Data3DTexture(new Uint16Array(GX * GY * 2 * GZ * 4), GX, GY * 2, GZ); Object.assign(this.glow, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true }); G.uGlowTex.value = this.glow;
    this.mv = Array.from({ length: MAX_MOVE + 1 }, () => ({ d: 1e9, x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, s: 0 })); this.n = 0;
  }
  add({ x, y, z = 0, S = -z, r = 1, g = .55, b = .25, size = .3, reach = 0, burn = 1 }) { this.list.push({ x, y, S: ((S % LOOP) + LOOP) % LOOP, r, g, b, s: size, R: reach, burn, nx: 0, ny: 0, nz: 0, f: 0 }); return this; }

  // --- the standing lamps, once -------------------------------------------------------------------------------------------------
  scan(ctx) {
    if (this.done) return; this.done = true; this.ctx = ctx; ctx.lamps = this; const t0 = performance.now(), cache = new Map(), m = new THREE.Matrix4(), im = new THREE.Matrix4(), raw = [], LED = { k: .22, burn: 0 };
    for (const c of ctx.world.chunks) {
      if (c.name === 'canal') continue; const root = c.object, same = (a, b) => { const p = a.geometry?.userData.pack, q = b.geometry?.userData.pack; return !!(root.userData.mirror && p && q && a.name === b.name && a.layers.mask & 1 && p.c.distanceTo(q.c) < 2 && Math.abs(p.s / q.s - 1) < .08); },      // the near and the middle version of a street (wa.js, chunk): the same lanterns twice
        hall = c.s0 >= INDOOR.S0 - 1 && c.s1 <= INDOOR.S1 + 1;
      const walk = (o, M) => { if (o.isMesh && o.layers.mask & 1 && !/foliage|people|koi|horizon|water/.test(o.material.name || '')) this._mesh(o, M, c.s0, hall, cache, raw, im, LED); for (const k of o.children) { if (o === root && k === o.children[1] && same(o.children[0], k)) continue; if (k.matrixAutoUpdate) k.updateMatrix(); walk(k, new THREE.Matrix4().multiplyMatrices(M, k.matrix)); } };
      walk(root, m.identity().clone());
    }
    this._bake([...this.list, ...raw], ctx.quality); this.stats.ms = Math.round(performance.now() - t0);
  }
  _mesh(o, M, s0, hall, cache, raw, im, LED) {
    const geo = o.geometry, led = o.material.name === 'neon-led', key = geo.uuid; let L = cache.get(key); if (L === undefined) cache.set(key, L = gather(geo, geo.userData.pack?.s || 1, led ? LED : null)); if (!L) return;
    const n = o.isInstancedMesh ? o.count : 1; for (let i = 0; i < n; i++) { let T = M; if (o.isInstancedMesh) { o.getMatrixAt(i, im); T = im.premultiply(M); } put(L, T, s0, hall, raw); }
  }
  _bake(list, q) {
    const N = this.N = Math.min(PER, Math.max(1, q.lamps ?? 4)), L = merge(list), R = cells(L, ROW0, ROWS * LPR, 0, NS, N), D = this.data; D.fill(-1); D.set(R.lamps, ROW0 * W * 4); for (let y = 0; y < ROW0; y++) D.set(R.grid.subarray(y * NS * 4, (y + 1) * NS * 4), y * W * 4);
    this.glow.image.data = glow(L, 0, GZ); this.glow.needsUpdate = this.tex.needsUpdate = true; Object.assign(this.stats, { found: list.length, kept: R.kept.length, cells: R.used, crowded: R.crowded }); this.dbg = R.kept; G.uLampN.value.x = 0;
  }
  // the lamps of a place that has just been built (world/far.js). i: which of the eight; R: what cells() made for the cells a .. a + n; V: slices k .. of the volume. Only these texels go to the card
  patch(r, i, R, a, V, k) {
    const send = (w, h, d, type, data, dst, at) => { const t = d ? new THREE.Data3DTexture(data, w, h, d) : new THREE.DataTexture(data, w, h); t.format = THREE.RGBAFormat; t.type = type; t.unpackAlignment = 1; r.copyTextureToTexture(t, dst, null, at); t.dispose(); }, at = new THREE.Vector3();
    const n = R.grid.length / ROW0 / 4; send(W, R.rows, 0, THREE.FloatType, R.lamps, this.tex, at.set(0, ROW0 + ROWS + i * FROW, 0)); send(n, ROW0, 0, THREE.FloatType, R.grid, this.tex, at.set(a, 0, 0)); send(GX, GY * 2, V.length / (GX * GY * 8), THREE.HalfFloatType, V, this.glow, at.set(0, 0, k));
  }

  // --- every frame: which of the moving ones count. No allocation -----------------------------------------------------------------
  _near(x, y, z, r, g, b, s, camZ, far, mine = false) {
    const ahead = camZ - z; if (!mine && (ahead < -3 || ahead > far)) return; const d = mine ? 0 : Math.abs(ahead - 5) + Math.abs(x) * .3, M = this.mv, K = this.K; if (d >= M[K].d) return; let i = K; const o = M[K]; while (i > 0 && M[i - 1].d > d) { M[i] = M[i - 1]; i--; } M[i] = o; o.d = d; o.x = x; o.y = y; o.z = z; o.r = r; o.g = g; o.b = b; o.s = s;
  }
  update() {
    const ctx = this.ctx; if (!ctx) return; const q = ctx.quality, N = G.uLampN.value, n = q.lamps | 0; if (!n) { N.set(0, 0, 0, 0); return; } const camZ = ctx.camera.position.z, K = this.K = Math.min(MAX_MOVE, q.lampsM | 0), L = G.uLamp.value, hall = (course.within(INDOOR.S0, INDOOR.S1) || course.ahead(course.first(INDOOR.S0)) < 40), k = hall ? 1 : Math.min(1, Math.max(0, (L - .12) / .2)), lite = ctx.pipeline?.lite | 0;      // lite: a slow machine only gets the lamps close by
    N.set(k > 0 ? n + (q.deck && !lite ? .5 : 0) : 0, (q.lampFar || 70) * [1, .7, .5][lite], this.gain * k, 0); if (k <= 0) return; const M = this.mv; for (let i = 0; i <= K; i++) M[i].d = 1e9;
    const f = ctx.boatFrame, z0 = f.position.z, b = ctx.mods.boats?.lamps, far = 42; if (b) for (let i = 0; i < b.n; i++) { const o = i * 7, A = b.a; this._near(A[o] + f.position.x, A[o + 1], A[o + 2] + z0, A[o + 3] * .8, A[o + 4] * .8, A[o + 5] * .8, .14, camZ, far); }
    { const me = ctx.mods.runner?.lamp; if (me && me[3] > 0) this._near(me[0], me[1], me[2], me[3], me[4], me[5], me[6], camZ, far, true); }      // the lantern that runs (cast/tomoshibi.js)
    const F = f.children; for (let j = 0; j < F.length; j++) { const c = F[j], l = c.userData.lamps; if (!l || !c.visible) continue; const p = c.position; for (let i = 0; i < l.length; i++) { const a = l[i], h = a[3] + a[4] + a[5]; this._near(p.x + a[0], p.y + a[1], p.z + a[2] + z0, a[3] * 1.1 * L, a[4] * 1.1 * L, a[5] * 1.1 * L, h > 0 ? .13 : 0, camZ, far); } }
    // the last place fades with the distance to the one that did not get in, so nobody pops
    const end = Math.min(far - 3, M[K].d); let c = 0; for (let i = 0; i < K; i++) { const o = M[i]; if (o.d >= 1e8) break; const w = Math.min(1, Math.max(0, (end - o.d) / 4)); if (w <= 0) break; const U = G.uLampM.value, R = 6.5; U[c * 2].set(o.x, o.y, o.z, 1 / (R * R)); U[c * 2 + 1].set(o.r * w, o.g * w, o.b * w, o.s); c++; } N.w = c;
  }
}
Lamps.prototype.gain = 3.2;
export const lamps = new Lamps();
