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

export const MAX_MOVE = 8, PER = 12;
const GX = 22, GY = 8, GZ = 1020, GS = 2, SOFT = 1.1;      // the volume: 2 m cells, x -22..22, y 0..16, all the way round; SOFT: a source is never nearer than this to the middle of a cell
const W = 512, H = 64, CELL = 4, NS = LOOP / CELL, X0 = -22, COLS = 8, XW = -X0 * 2 / COLS, ROW0 = COLS * PER / 4, LPR = Math.floor(W / 3), MAX = (H - ROW0) * LPR;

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
vec3 lampGlow(vec3 p, vec3 N, float burn){
  vec3 q = vec3((clamp(p.x,-21.,21.)+22.)/44., clamp(p.y+.6,1.,15.)/32., -p.z/uLoop); vec4 c = textureLod(uGlowTex, q, 0.); if (c.a < 1e-4) return vec3(0.); vec4 e = textureLod(uGlowTex, q+vec3(0.,.5,0.), 0.); vec3 d = e.xyz/c.a; d.z = -d.z;
  float k = min(length(d),1.), n = dot(N,d)/max(k,1e-3); return c.rgb*mix(1.,burn,min(e.w/c.a,1.))*mix(.25, saturate(n*.86+.14), k)*(1.-smoothstep(20.,24.,abs(p.x)))*(1.-smoothstep(13.,17.,p.y)); }
// light of all lamps near p. returns irradiance / PI, sp: what they mirror towards the eye. dist: metres to the camera
vec3 lampLight(vec3 p, vec3 N, vec3 V, float NoV, float a, vec3 F0, float dist, float burn, out vec3 sp){
  sp = vec3(0.); vec3 E = vec3(0.); if (uLampN.z <= 0.) return E; float g = uLampN.z*(LAMPS_OWN); vec3 G = lampGlow(p,N,burn)*g*GLOW; float far = 1.-smoothstep(uLampN.y*.7,uLampN.y,dist); if (far <= 0.) return G; vec3 R = reflect(-V,N); int n = int(uLampN.x), m = int(uLampN.w);
  if (n > 0 && abs(p.x) < ${-X0}.-.01 && p.y < 26.) {
    float S = mod(-p.z,uLoop); int cx = int(S*${1 / CELL}), cy = int((p.x+${-X0}.)*${(1 / XW).toFixed(6)})*${PER / 4}; vec4 c = vec4(-1.);
    for (int i=0;i<${PER};i++) { if (i >= n) break; int j = i&3; if (j == 0) c = texelFetch(uLampTex, ivec2(cx,cy+(i>>2)), 0); float id = j == 0 ? c.x : j == 1 ? c.y : j == 2 ? c.z : c.w; if (id < 0.) break;
      int q = int(id+.5); ivec2 t = ivec2((q%${LPR})*3, ${ROW0}+q/${LPR}); vec4 A = texelFetch(uLampTex, t, 0); vec3 L = vec3(A.xy-p.xy, S-A.z); L.z -= uLoop*floor(L.z/uLoop+.5); float d2 = dot(L,L), k = 1.-d2*A.w; if (k <= 0.) continue;
      vec4 C = texelFetch(uLampTex, t+ivec2(1,0), 0), D = texelFetch(uLampTex, t+ivec2(2,0), 0); C.rgb *= D.w >= 2. ? burn : 1.; lampAdd(L, d2, k*k, C, D, N, V, R, NoV, a, F0, E, sp); }
  }
  for (int i=0;i<${MAX_MOVE};i++) { if (i >= m) break; vec4 A = uLampM[i*2]; vec3 L = A.xyz-p; float d2 = dot(L,L), k = 1.-d2*A.w; if (k <= 0.) continue; lampAdd(L, d2, k*k, uLampM[i*2+1], vec4(0.), N, V, R, NoV, a, F0, E, sp); }
  g *= far; sp *= g*(fract(uLampN.x) > .2 && N.y > .7 && abs(p.y-3.8) < .3 ? .15 : .45); return G+E*g*.31831;      // where the decks have a mirror (tier key deck) the lamps are in that picture already. A mirrored lamp is never brighter than the lamp: the gain is for the diffuse light
}
`;

// What a face of each glowing surface gives off for 1 of its emissive strength, and its hue: averages of the shaders in special.js. code 0 = lit by itself
const WARM = [1, .56, .25], LIT = {
  51: { k: .36, hue: [1, .60, .29], burn: 1 },                    // LANTERN
  45: { k: .9, burn: 0 },                                         // LIGHT
  40: { k: .30, hue: WARM, burn: 1, own: 2.0, pale: 1 },          // SHOJI: vCol is the colour of the wood
  41: { k: .13, hue: WARM, burn: 1, own: 2.0, pale: 1 },          // LATTICE
  42: { k: .26, burn: 1, own: 3 },                                // SHOP
  43: { k: .30, burn: 0 },                                        // SIGN
  50: { k: .20, hue: [1, .74, .46], burn: 1, own: 2.0, pale: 1 }, // OFFICE_WINDOW
};
const FLAME = { 69: LIT[51] };                                    // the lanterns of the boats that somebody built into the world
const lin = new Float32Array(256).map((_, i) => { const c = i / 255; return c * (c * (c * .305306011 + .682171111) + .012522878); });

export class Lamps {
  constructor() {
    this.list = []; this.stats = {}; this.data = new Float32Array(W * H * 4).fill(-1); this.tex = new THREE.DataTexture(this.data, W, H, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; G.uLampTex.value = this.tex; this.done = false; this.glow = new THREE.Data3DTexture(new Uint16Array(GX * GY * 2 * GZ * 4), GX, GY * 2, GZ); Object.assign(this.glow, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true }); G.uGlowTex.value = this.glow;
    this.mv = Array.from({ length: MAX_MOVE + 1 }, () => ({ d: 1e9, x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, s: 0 })); this.n = 0;
  }
  add({ x, y, z = 0, S = -z, r = 1, g = .55, b = .25, size = .3, reach = 0, burn = 1 }) { this.list.push({ x, y, S: ((S % LOOP) + LOOP) % LOOP, r, g, b, s: size, R: reach, burn, nx: 0, ny: 0, nz: 0, f: 0 }); return this; }

  // --- the standing lamps, once -------------------------------------------------------------------------------------------------
  // glowing faces of one geometry, gathered in cells of about the size of a lantern (windows: of a window). Positions stay in the space of the vertices, `u` = metres per unit: a packed geometry (gfx/geo.js) runs from -1 to 1, and the cells must not grow with it, or all lanterns of a street become one lamp in its middle
  _gather(geo, u, gain) {
    const M = geo.attributes.aMat, P = geo.attributes.position, C = geo.attributes.aCol, I = geo.index; if (!M || !P || !I || !C || !M.array.length || !P.array.length) return null; const ma = M.array, ia = I.array, pa = P.array, ps = P.itemSize, ca = C.array, pn = P.normalized ? 1 / 32767 : 1, map = new Map(); let any = false;
    const has = new Uint8Array(256); for (const k in LIT) has[k] = 1; if (gain) has.fill(1); else has[69] = 1; for (let i = 0; i < ma.length; i += 4) if (has[ma[i]]) { any = true; break; } if (!any) return null; const ph = pn, tiny = 1e-6 / (u * u);
    for (let i = 0; i < ia.length; i += 3) {
      const a = ia[i], id = ma[a * 4]; if (!has[id]) continue; const L = gain || LIT[id] || FLAME[id], code = ma[a * 4 + 1] / 255; let em = code * code * 60; if (id === 40 || id === 41 || id === 50) { if (ma[a * 4 + 2] < 77) continue; em = em > 0 ? em / 3 * L.own : L.own * .6; } else if (id === 42 && !gain) em = em > 0 ? em : L.own; if (em < .15) continue;
      const b = ia[i + 1], c = ia[i + 2], ax = pa[a * ps] * ph, ay = pa[a * ps + 1] * ph, az = pa[a * ps + 2] * ph, bx = pa[b * ps] * ph - ax, by = pa[b * ps + 1] * ph - ay, bz = pa[b * ps + 2] * ph - az, cx = pa[c * ps] * ph - ax, cy = pa[c * ps + 1] * ph - ay, cz = pa[c * ps + 2] * ph - az;
      const nx = (by * cz - bz * cy) / 2, ny = (bz * cx - bx * cz) / 2, nz = (bx * cy - by * cx) / 2, A = Math.hypot(nx, ny, nz); if (!(A > tiny)) continue; const x = ax + (bx + cx) / 3, y = ay + (by + cy) / 3, z = az + (bz + cz) / 3, q = (id === 51 || id === 45 || id === 69 ? 1.1 : 2.4) / u;
      const key = ((Math.round(x / q) + 256) * 512 + Math.round(y / q) + 256) * 4096 + Math.round(z / q) + 2048; let o = map.get(key); if (!o) map.set(key, o = { w: 0, x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, A: 0, nx: 0, ny: 0, nz: 0, B: 0 });
      const hue = L.hue, w = em * L.k * A, r = (L.pale ? 1 : lin[ca[a * 4]]) * (hue ? hue[0] : 1) * w, g = (L.pale ? 1 : lin[ca[a * 4 + 1]]) * (hue ? hue[1] : 1) * w, bl = (L.pale ? 1 : lin[ca[a * 4 + 2]]) * (hue ? hue[2] : 1) * w, l = r * .3 + g * .6 + bl * .1 + 1e-9;
      o.w += l; o.x += x * l; o.y += y * l; o.z += z * l; o.r += r; o.g += g; o.b += bl; o.A += A; o.nx += nx * l / A; o.ny += ny * l / A; o.nz += nz * l / A; o.B += (L.burn ? 1 : 0) * l;
    }
    const out = []; for (const o of map.values()) { const w = o.w; out.push({ x: o.x / w, y: o.y / w, z: o.z / w, r: o.r / 4, g: o.g / 4, b: o.b / 4, A: o.A, nx: o.nx / w, ny: o.ny / w, nz: o.nz / w, B: o.B / w }); } return out.length ? out : null;
  }
  scan(ctx) {
    if (this.done) return; this.done = true; this.ctx = ctx; ctx.lamps = this; const t0 = performance.now(), cache = new Map(), m = new THREE.Matrix4(), im = new THREE.Matrix4(), v = new THREE.Vector3(), nrm = new THREE.Vector3(), raw = [], LED = { k: .22, burn: 0 };
    for (const c of ctx.world.chunks) {
      if (c.name === 'canal') continue; const root = c.object, same = (a, b) => { const p = a.geometry?.userData.pack, q = b.geometry?.userData.pack; return !!(root.userData.mirror && p && q && a.name === b.name && a.layers.mask & 1 && p.c.distanceTo(q.c) < 2 && Math.abs(p.s / q.s - 1) < .08); },      // the near and the middle version of a street (wa.js, chunk): the same lanterns twice
        hall = c.s0 >= INDOOR.S0 - 1 && c.s1 <= INDOOR.S1 + 1;
      const walk = (o, M) => { if (o.isMesh && o.layers.mask & 1 && !/foliage|people|koi|horizon|water/.test(o.material.name || '')) this._mesh(o, M, c.s0, hall, cache, raw, im, v, nrm, LED); for (const k of o.children) { if (o === root && k === o.children[1] && same(o.children[0], k)) continue; if (k.matrixAutoUpdate) k.updateMatrix(); walk(k, new THREE.Matrix4().multiplyMatrices(M, k.matrix)); } };
      walk(root, m.identity().clone());
    }
    this._bake([...this.list, ...raw], ctx.quality); this.stats.ms = Math.round(performance.now() - t0);
  }
  _mesh(o, M, s0, hall, cache, raw, im, v, nrm, LED) {
    const geo = o.geometry, led = o.material.name === 'neon-led', key = geo.uuid; let L = cache.get(key); if (L === undefined) cache.set(key, L = this._gather(geo, geo.userData.pack?.s || 1, led ? LED : null)); if (!L) return;
    const n = o.isInstancedMesh ? o.count : 1; for (let i = 0; i < n; i++) { let T = M; if (o.isInstancedMesh) { o.getMatrixAt(i, im); T = im.premultiply(M); } const e = T.elements, sc = Math.cbrt(Math.abs(T.determinant())) || 1, s2 = sc * sc;
      for (const l of L) { v.set(l.x, l.y, l.z).applyMatrix4(T); nrm.set(l.nx, l.ny, l.nz); const f = Math.min(1, nrm.length()); nrm.transformDirection(T); const g = hall ? .5 : 1, r = l.r * s2 * g, gg = l.g * s2 * g, b = l.b * s2 * g; if (Math.abs(v.x) > 26 || v.y > 22 || v.y < -.5) continue;
        raw.push({ x: v.x, y: v.y, S: (((s0 - v.z) % LOOP) + LOOP) % LOOP, r, g: gg, b, s: Math.min(1.6, Math.sqrt(l.A * s2 / 12.6)), R: 0, burn: l.B > .5 ? 1 : 0, nx: nrm.x * f, ny: nrm.y * f, nz: nrm.z * f, f, hall }); } }
  }
  _bake(L, q) {
    const lum = l => l.r * .3 + l.g * .6 + l.b * .1; this.stats.found = L.length; L = L.filter(l => lum(l) > .012); L.sort((a, b) => a.S - b.S);
    // the pieces of one lantern that fell into two cells, and strings of small lamps, become one
    for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead) continue; for (let j = i + 1; j < L.length && L[j].S - a.S < 2.2; j++) { const b = L[j]; if (b.dead || a.burn !== b.burn) continue; const d = Math.hypot(a.x - b.x, a.y - b.y, a.S - b.S), wa = lum(a), wb = lum(b), dir = a.nx * b.nx + a.ny * b.ny + a.nz * b.nz; if (d > (Math.max(a.f, b.f) > .7 ? (dir > .7 ? 2.2 : 0) : a.s + b.s < .5 && wa + wb < 2 ? 1.5 : .8)) continue;
        const w = wa + wb, p = wa / w, k = 1 - p; a.x = a.x * p + b.x * k; a.y = a.y * p + b.y * k; a.S = a.S * p + b.S * k; a.r += b.r; a.g += b.g; a.b += b.b; a.nx = a.nx * p + b.nx * k; a.ny = a.ny * p + b.ny * k; a.nz = a.nz * p + b.nz * k; a.f = Math.hypot(a.nx, a.ny, a.nz); a.s = Math.min(1.8, Math.hypot(a.s, b.s) + d * .25); b.dead = true; } }
    L = L.filter(l => !l.dead); const N = Math.min(PER, Math.max(1, q.lamps ?? 4));
    for (const l of L) l.R = l.R || Math.min(13, Math.max(2.2, Math.sqrt(lum(l) / .012)));
    L.sort((a, b) => lum(b) - lum(a)); if (L.length > MAX) L.length = MAX;
    const cells = Array.from({ length: NS * COLS }, () => []), gap = (l, cx, cy) => { let s = l.S - cx * CELL; s -= LOOP * Math.round((s - CELL / 2) / LOOP); const x = l.x - (X0 + cy * XW), ds = Math.max(0, -s, s - CELL), dx = Math.max(0, -x, x - XW); return Math.hypot(ds, dx, l.y > 9 ? l.y - 9 : 0); };
    const each = (l, f) => { const a = Math.floor((l.S - l.R) / CELL), b = Math.floor((l.S + l.R) / CELL), c = Math.max(0, Math.floor((l.x - l.R - X0) / XW)), d = Math.min(COLS - 1, Math.floor((l.x + l.R - X0) / XW)); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) f(((i % NS) + NS) % NS, j); };
    for (const l of L) each(l, (i, j) => { const g = gap(l, i, j); if (g < l.R) cells[i * COLS + j].push(l); });
    let crowded = 0; for (let i = 0; i < NS; i++) for (let j = 0; j < COLS; j++) { const c = cells[i * COLS + j]; if (c.length <= N) continue; const e = c.map(l => ({ l, d: gap(l, i, j) })).filter(o => o.d < o.l.R).sort((a, b) => lum(b.l) / (b.d * b.d + 1.5) * (1 - (b.d / b.l.R) ** 2) - lum(a.l) / (a.d * a.d + 1.5) * (1 - (a.d / a.l.R) ** 2)); if (e.length > N) crowded++; for (const o of e.slice(N)) o.l.R = Math.min(o.l.R, o.d); }
    this._glow(L); L = L.filter(l => l.R > 1.1); const D = this.data; D.fill(-1); let used = 0;
    L.forEach((l, n) => { const p = ((ROW0 + Math.floor(n / LPR)) * W + (n % LPR) * 3) * 4; D[p] = l.x; D[p + 1] = l.y; D[p + 2] = l.S; D[p + 3] = 1 / (l.R * l.R); D[p + 4] = l.r; D[p + 5] = l.g; D[p + 6] = l.b; D[p + 7] = l.s; D[p + 8] = l.nx; D[p + 9] = l.ny; D[p + 10] = l.nz; D[p + 11] = Math.min(.999, l.f) + (l.burn ? 2 : 0); l.n = n; });
    for (let i = 0; i < NS; i++) for (let j = 0; j < COLS; j++) { const c = cells[i * COLS + j].map(l => ({ l, d: gap(l, i, j) })).filter(o => o.l.n !== undefined && o.d < o.l.R).sort((a, b) => lum(b.l) / (b.d * b.d + 1.5) - lum(a.l) / (a.d * a.d + 1.5)).slice(0, PER); if (c.length) used++; c.forEach((o, k) => { D[((j * PER / 4 + (k >> 2)) * W + i) * 4 + (k & 3)] = o.l.n; }); }
    this.tex.needsUpdate = true; Object.assign(this.stats, { kept: L.length, cells: used, crowded }); this.dbg = L; G.uLampN.value.x = 0; this.N = N;
  }

  // everything that the pixels do not look at one by one: what is left of every lamp outside its reach R (all of it, if it was dropped), added up in the volume. First half of the height: colour and sum, second half: direction (S grows forwards) and the share that follows uLamp
  // Up to 11 m lamp by lamp; beyond that the lamps of a few metres count as one, which carries their light across the canal to the boats
  _glow(L) {
    const n = GX * GY * GZ, C = new Float32Array(n * 4), V = new Float32Array(n * 4), lum = l => l.r * .3 + l.g * .6 + l.b * .1, MID = 11, far = new Map();
    const add = (l, near, r0, r1) => { const f2 = r1 * r1, m = r0 ? 1 / (r0 * r0) : 0, w = lum(l), z0 = Math.floor((l.S - r1) / GS), z1 = Math.ceil((l.S + r1) / GS), x0 = Math.max(0, Math.floor((l.x + 22 - r1) / GS)), x1 = Math.min(GX - 1, Math.ceil((l.x + 22 + r1) / GS)), y1 = Math.min(GY - 1, Math.ceil((l.y + r1) / GS)), y0 = Math.max(0, Math.floor((l.y - r1) / GS));
      for (let k = z0; k <= z1; k++) { const dz = l.S - (k + .5) * GS, kk = ((k % GZ) + GZ) % GZ; for (let j = y0; j <= y1; j++) { const dy = l.y - (j * GS + .4), h = dz * dz + dy * dy; if (h > f2) continue; for (let i = x0; i <= x1; i++) {
        const dx = l.x - ((i + .5) * GS - 22), d2 = h + dx * dx; if (d2 > f2) continue; const d = Math.sqrt(d2 + .01), a = near && d2 * near < 1 ? (1 - d2 * near) ** 2 : 0, b = m && d2 * m < 1 ? (1 - d2 * m) ** 2 : 0; let e = (1 - a) * (m ? 1 - b : 1) * (1 - d2 / f2) ** 2 / (d2 + l.s * l.s * 1.5 + SOFT * SOFT); if (l.f > .01) e *= 1 - l.f + 4 * Math.max(0, -(l.nx * dx + l.ny * dy - l.nz * dz) / d); if (!(e > 0)) continue;
        const q = (((kk * GY) + j) * GX + i) * 4, u = e * w; C[q] += l.r * e; C[q + 1] += l.g * e; C[q + 2] += l.b * e; C[q + 3] += u; V[q] += u * dx / d; V[q + 1] += u * dy / d; V[q + 2] += u * dz / d; if (l.burn) V[q + 3] += u; } } } };
    for (const l of L) { if (l.hall) continue; add(l, l.R > 1.1 ? 1 / (l.R * l.R) : 0, 0, MID);
      const w = lum(l), key = (Math.floor(l.S / 6) * 16 + Math.floor((l.x + 24) / 6)) * 8 + Math.floor(Math.max(0, l.y) / 6) * 2 + (l.burn ? 1 : 0); let o = far.get(key); if (!o) far.set(key, o = { S: 0, x: 0, y: 0, r: 0, g: 0, b: 0, w: 0, s: .5, nx: 0, ny: 0, nz: 0, f: 0, burn: l.burn }); o.w += w; o.S += l.S * w; o.x += l.x * w; o.y += l.y * w; o.r += l.r; o.g += l.g; o.b += l.b; o.nx += l.nx * w; o.ny += l.ny * w; o.nz += l.nz * w; }
    for (const o of far.values()) { if (o.w < .05) continue; for (const k of ['S', 'x', 'y', 'nx', 'ny', 'nz']) o[k] /= o.w; o.f = Math.min(1, Math.hypot(o.nx, o.ny, o.nz)); add(o, 0, MID, 28); }
    const H = THREE.DataUtils.toHalfFloat, T = this.glow.image.data, row = GX * GY * 4; for (let k = 0; k < GZ; k++) for (let i = 0; i < row; i++) { T[k * row * 2 + i] = H(C[k * row + i]); T[k * row * 2 + row + i] = H(V[k * row + i]); } this.glow.needsUpdate = true;
  }

  // --- every frame: which of the moving ones count. No allocation -----------------------------------------------------------------
  _near(x, y, z, r, g, b, s, camZ, far, mine = false) {
    const ahead = camZ - z; if (!mine && (ahead < -3 || ahead > far)) return; const d = mine ? 0 : Math.abs(ahead - 5) + Math.abs(x) * .3, M = this.mv, K = this.K; if (d >= M[K].d) return; let i = K; const o = M[K]; while (i > 0 && M[i - 1].d > d) { M[i] = M[i - 1]; i--; } M[i] = o; o.d = d; o.x = x; o.y = y; o.z = z; o.r = r; o.g = g; o.b = b; o.s = s;
  }
  update() {
    const ctx = this.ctx; if (!ctx) return; const q = ctx.quality, N = G.uLampN.value, n = q.lamps | 0; if (!n) { N.set(0, 0, 0, 0); return; } const camZ = ctx.camera.position.z, K = this.K = Math.min(MAX_MOVE, q.lampsM | 0), S = ((-camZ % LOOP) + LOOP) % LOOP, L = G.uLamp.value, hall = S > INDOOR.S0 - 40 && S < INDOOR.S1, k = hall ? 1 : Math.min(1, Math.max(0, (L - .12) / .2)), lite = ctx.pipeline?.lite | 0;      // lite: a slow machine only gets the lamps close by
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
