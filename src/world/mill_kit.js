// ---------------------------------------------------------------------------
// What the two closed halls (mill.js, vault.js) are built with: chunks for interiors, machinery that moves in the shader, additive beams of light and sparks.
//
//   piece(ctx, { s0, s1, name, seed, share, lodDist = 95, far, build(k, L), small(k, L), flip })   a chunk of the hall, local z = -(S - s0)
//       build  runs twice: near (k.mid: the kit leaves out single roof tiles) and far (k.lod). small: things nobody misses in the water and in the distance (no mirror, near version only)
//       share  same key and length = same geometry. Nothing in here throws sun shadows: a hall needs them only from its hull, see shell()
//       flip   mirrored left to right: the same geometry on the other bank (no writing in it)
//   shell(ctx, { s0, s1, name, build(g) })    walls, roof and big timbers once more, as rough as possible, drawn ONLY into the shadow maps. What is open in here lets the real sun in
//   mover(ctx, { s0, s1, name, build(m, lod), share, flip })     machinery, ONE draw call per piece. m.part({ how, axis, c: [x, y, z], w, ph, a, r }, g => { ... }) : vertices as they stand at rest, in chunk space
//       how 'turn'   round the axis through c, w rad/s, phase ph
//           'hammer' lifted by the angle a round c and dropped: r blows per beat of the music, ph 0..1 its turn in the row. At rest (angle 0) it lies on the block
//           'rise'   goes up by a as he comes near: shut from w metres before him on, open 26 m later (uRun: where he is, not where the camera of the mirror or of a shadow map stands)
//           'slide'  along the axis with w m/s, repeats every a metres (model a row of equal things a metres apart)
//           'swing'  a * sin(w t + ph) round c          'bob'  up and down by a, r per beat
//   beat(ctx, dt)   one clock for all hammers: follows the music if it plays, else 160 a minute. Called once per frame by the mill
//   beams(ctx, list)  shafts of light and glows, one additive draw call for a whole hall
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { GLSL_COMMON, GLSL_RING, GLSL_AHEAD } from '../gfx/glsl.js';
import { G } from '../gfx/uniforms.js';
import { Kit, clothMaterial, SURF, TAU } from './wa_core.js';
import { QUAD, BLEND, ECHO, echo } from './canal_spray.js';
import { course } from '../course.js';

const SHARE = new Map(); let timer = 0;
const later = () => { clearTimeout(timer); timer = setTimeout(() => SHARE.clear(), 9000); timer.unref?.(); };
// second geometry object on the same buffers: three keeps one vertex state per geometry and material, the buffers themselves exist once
const put = (o, g, mat, name, noMirror) => { if (!g) return null; const m = finishMesh(new THREE.Mesh(g, mat), { cast: false, name }); if (noMirror) m.userData.noMirror = true; o.add(m); return m; };
// oiled timber, wet stone, rubbed iron: how much smoother than in the open. Only for halls that ask for it (gloss: true)
const GLOSS = { [SURF.WOOD_BEAM]: .24, [SURF.WOOD_DECK]: .22, [SURF.WOOD_CEDAR]: .16, [SURF.WOOD_DARK]: .14, [SURF.STONE_CUT]: .30, [SURF.RAMPART]: .26, [SURF.IRON]: .10 };
const polish = k => { const g = k.g, set = g.set.bind(g); g.set = (id, t, o) => GLOSS[id] ? set(id, t, { ...o, rough: (o?.rough || 0) - GLOSS[id] }) : set(id, t, o); return k; };
export function piece(ctx, { s0, s1, name, seed = 1, share, lodDist = 95, far = 0, behind, build, small, flip = false, gloss = false }) {
  const L = s1 - s0, id = share && `${share}|${L}`; let p = id && SHARE.get(id);
  if (!p) { const make = (fn, o) => { if (!fn) return {}; const k = new Kit({ ...o, seed, density: ctx.quality.density }); if (gloss) polish(k); fn(k, L); return { g: k.g.verts ? k.g.geometry() : null, c: k.c.verts ? k.c.geometry() : null, t: k.tris }; }; p = { a: make(build, { mid: true }), s: make(small, { mid: true }), b: make(build, { lod: true }) }; if (id) { SHARE.set(id, p); later(); } }
  const object = new THREE.Group(), lod = new THREE.Group(); put(object, p.a.g, ctx.mats.surface, name); put(object, p.a.c, clothMaterial(ctx), name); put(object, p.s.g, ctx.mats.surface, name + '-small', true); put(object, p.s.c, clothMaterial(ctx), name + '-small', true); put(lod, p.b.g, ctx.mats.surface, name); put(lod, p.b.c, clothMaterial(ctx), name);
  if (flip) object.scale.x = lod.scale.x = -1; const c = ctx.world.add({ s0, s1, object, lod, lodDist, far, name, ...(behind ? { behind } : {}) }); c.tris = [p.a.t, p.s.t || 0, p.b.t]; return c;
}
export function shell(ctx, { s0, s1, name, build, behind }) { const g = new GeoBuilder(); g.surf(SURF.PLAIN); build(g, s1 - s0); const o = new THREE.Group(), m = g.mesh(ctx.mats.surface, { cast: true, name }); m.layers.set(1); o.add(m); return ctx.world.add({ s0, s1, object: o, name, ...(behind ? { behind } : {}) }); }

// --- moving parts ---------------------------------------------------------------------------------------------------------------------------------
const HOW = { turn: 0, hammer: 1, slide: 2, swing: 3, bob: 4, rise: 5 }, AX = { x: 0, y: 1, z: 2 }, U = { uBeat: G.uBlow, uRun: { value: new THREE.Vector2() } };      // (uBlow: every surface shader sees the clock of the hammers, so that the light of a blow falls on the hall)
const DEFORM = /* glsl */`{ int hx = int(aHow.x+.5), how = hx/8, ax = hx-how*8; vec3 c = aPiv.xyz; float w = aPiv.w, a1 = 0., a0 = 0.; vec3 d1 = vec3(0.), d0 = vec3(0.), dir = ax == 0 ? vec3(1.,0.,0.) : ax == 1 ? vec3(0.,1.,0.) : vec3(0.,0.,1.);
    if (how == 0) { a1 = mod(w*uTime,6.2831853)+aHow.y; a0 = a1-w*uDt; } else if (how == 1) { a1 = aHow.z*lift(uBeat.x*w+aHow.y); a0 = aHow.z*lift(uBeat.y*w+aHow.y); }
    else if (how == 2) { d1 = dir*mod(uTime*w,aHow.z); d0 = d1-dir*w*uDt; } else if (how == 3) { a1 = aHow.z*sin(w*uTime+aHow.y); a0 = aHow.z*sin(w*(uTime-uDt)+aHow.y); } else if (how == 5) { float zp = (M*vec4(c,1.)).z; d1 = dir*aHow.z*rise(uRun.x-zp,w); d0 = dir*aHow.z*rise(uRun.y-zp,w); } else { d1 = dir*aHow.z*lift(uBeat.x*w+aHow.y); d0 = dir*aHow.z*lift(uBeat.y*w+aHow.y); }
    vec3 q = p-c, p1 = c+rotA(q,ax,a1)+d1, p0 = c+rotA(q,ax,a0)+d0; p = p1; n = rotA(n,ax,a1); vVel += mat3(M)*(p1-p0); }`;
const PARS = /* glsl */`in vec4 aPiv; in vec3 aHow; uniform vec2 uBeat, uRun;      // uRun: z of the runner's camera now and one frame ago. aPiv: centre, speed   aHow: kind * 8 + axis, phase, size   uBeat: beats of the music now and one frame ago
vec3 rotA(vec3 v, int ax, float a){ float c = cos(a), s = sin(a); return ax == 0 ? vec3(v.x, c*v.y-s*v.z, s*v.y+c*v.z) : ax == 1 ? vec3(c*v.x+s*v.z, v.y, c*v.z-s*v.x) : vec3(c*v.x-s*v.y, s*v.x+c*v.y, v.z); }
float rise(float d, float w){ float x = saturate((w-d)/26.); return x*x*(3.-2.*x)+.025*sin(x*18.85)*(1.-x); }      // a jerk when the windlass bites
float lift(float b){ b = fract(b); return b < .10 ? .05*sin(b*31.416)*(1.-b*10.) : smoothstep(.12,.80,b)*(1.-pow(saturate((b-.82)/.18),2.2)); }      // the blow falls at 0: a small bounce, a slow rise by the cam, a free fall
`;
export function moverMaterial(ctx) {
  return ctx.mats.machine ||= ctx.mats.make({ name: 'machine', uniforms: U, defines: { SURF_LITE: 1 }, vertexPars: PARS, vertexDeform: DEFORM, surf: /* glsl */`int id = int(vMat.x+.5); float em = vMat.y/255.; em = em*em*60.;
    if (id < 40) { surfLib(s, id, vUv, 1.); s.albedo *= vCol.rgb; s.rough = clamp(s.rough+(vMat.z-128.)/128., .04, 1.); s.emissive = vCol.rgb*em; } else specialSurf(s, id, V, Ng, em);
    if (id == 3) s.rough = max(.22, s.rough-.20);
    float zS = ringS(vWPos.z); if (zS > 945. && s.metal > .5 && vWPos.y > 7.5 && vWPos.y < 16.) { float q = hash12(vec2(floor(vWPos.x*1.51), floor(vWPos.y*.74)+floor(zS*.1)*7.)), d = -vRel.z-(8.+30.*q); s.emissive += vec3(1.,.76,.36)*(10.*exp(-d*d*.55)+2.*exp(-sq(d-6.)*.2))*s.albedo; }      // the keys of the storehouse: one after the other flashes as he comes near
    if (vWPos.y < 13. && id == 2) { s.albedo *= .80; s.rough = max(.14, s.rough-.46); float px = length(vRel)*.0012, d = vnoise(vec2(vUv.x*26.+vWPos.x*7., vUv.y*2.6-uTime*2.3))*vnoise(vec2(vUv.x*3.1+4., vUv.y*1.1-uTime*.6)); s.rough = mix(s.rough, .06, smoothstep(.25,.5,d)); s.emissive += vec3(.62,.80,1.)*.11*smoothstep(.42,.75,d)*(1.-smoothstep(.02,.06,px)); }` });      // the boards of the water wheels (cedar) are dripping wet, water runs down them and catches the light of the great windows
}
class Mover { constructor() { this.g = new GeoBuilder(); this.runs = []; }
  part({ how = 'turn', axis = 'x', c = [0, 0, 0], w = 1, ph = 0, a = 0, r }, fn) { const v0 = this.g.verts; fn(this.g); this.runs.push([v0, this.g.verts, c, r ?? w, HOW[how] * 8 + AX[axis], ph, a]); return this; }
  // the same parts again on the other side of the canal (x -> -x): what turns round y or z turns the other way
  both(fn, sides = [-1, 1]) { for (const sd of sides) { const t = sd < 0 ? this : { part: (o, f) => this.part({ ...o, c: [-(o.c?.[0] || 0), o.c?.[1] || 0, o.c?.[2] || 0], ...(o.axis === 'x' || o.how === 'slide' || o.how === 'bob' ? {} : o.how === 'turn' ? { w: -o.w, ph: -(o.ph || 0) } : { a: -o.a }) }, g => { g.push().scale(-1, 1, 1); f(g); g.pop(); }) }; fn(t, sd); } return this; }
  geometry() { const n = this.g.verts; if (!n) return null; const P = new Float32Array(n * 4), H = new Float32Array(n * 3); for (const [a, b, c, w, h, ph, s] of this.runs) for (let i = a; i < b; i++) { P[i * 4] = c[0]; P[i * 4 + 1] = c[1]; P[i * 4 + 2] = c[2]; P[i * 4 + 3] = w; H[i * 3] = h; H[i * 3 + 1] = ph; H[i * 3 + 2] = s; }
    const g = this.g.geometry(); g.setAttribute('aPiv', new THREE.BufferAttribute(P, 4)); g.setAttribute('aHow', new THREE.BufferAttribute(H, 3)); return g; } }
export function mover(ctx, { s0, s1, name, build, share, flip = false, lodDist = 80, far = 0, noMirror = false }) {
  const id = share && 'm|' + share; let p = id && SHARE.get(id); if (!p) { p = [false, true].map(l => { const m = new Mover(); build(m, l); return { g: m.geometry(), t: m.g.tris }; }); if (id) { SHARE.set(id, p); later(); } }
  const object = new THREE.Group(), lod = new THREE.Group(), mat = moverMaterial(ctx); put(object, p[0].g, mat, name, noMirror); put(lod, p[1].g, mat, name, noMirror); if (flip) object.scale.x = lod.scale.x = -1; const c = ctx.world.add({ s0, s1, object, lod, lodDist, far, name }); c.tris = p.map(q => q.t); return c;
}
const B = U.uBeat.value; let own = 0;
export function beat(ctx, dt) { const m = ctx.mods.audio?.beat ?? -1; B.y = B.x; const R = U.uRun.value, z = ctx.camera.position.z; R.y = Math.abs(z - R.x) < 9 ? R.x : z; R.x = z; own += dt * 160 / 60; if (m >= 0) { const e = m - own; own = Math.abs(e) > .6 ? m : own + e * .08; } B.x = own % 4096; if (B.y > B.x) B.y = B.x; }      // the clock of the sound card moves in steps, the hammers follow it softly
export const beatUniform = U.uBeat;

// --- light that hangs in the dust ----------------------------------------------------------------------------------------------------------------------
// list of { a: [x, y, S], b: [x, y, S], wa, wb, col: [r, g, b], k, sharp }     a soft ribbon from a to b that always turns its face to the eye, wa / wb half widths. Dust drifts through it
//      or { p: [x, y, S], r, col, k }                                            a round glow. t: 1 = flickers with the blows of the hammers
//      or { ring: [x, S], r, col, k, rate }                                         a ring of light that runs out over the water with every blow (rate: blows per beat)
export function beams(ctx, list, name = 'beams') {
  list = list.map(q => q.ring ? { a: [q.ring[0], .12, q.ring[1]], b: [q.ring[0], .12, q.ring[1]], wa: q.r, wb: -99, col: q.col, k: q.k, t: q.rate } : q);
  const n = list.length, g = QUAD(), A = new Float32Array(n * 4), E = new Float32Array(n * 4), C = new Float32Array(n * 4); g.instanceCount = n;
  list.forEach((q, i) => { const o = i * 4, a = q.a || q.p, b = q.b || q.p; A.set([a[0], a[1], a[2], q.wa ?? q.r], o); E.set([b[0], b[1], b[2], q.b ? (q.wb ?? q.wa) : -q.r], o); C.set([q.col[0] * q.k, q.col[1] * q.k, q.col[2] * q.k, q.t || 0], o); });
  for (const [k, v] of [['iA', A], ['iB', E], ['iC', C]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(v, 4)); echo(g);
  const m = new THREE.ShaderMaterial({ name: 'hall-' + name, glslVersion: THREE.GLSL3, ...BLEND, uniforms: { uTime: ctx.G.uTime, uLoop: ctx.G.uLoop, uLeg: ctx.G.uLeg, uFold: ctx.G.uFold, uGain: { value: 1 }, ...U },
    vertexShader: /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iA, iB, iC; uniform float uTime; uniform vec2 uBeat; out vec2 vP; out vec3 vC; out vec3 vW; flat out float vR, vT;
      vec3 at(vec3 q, float z){ return vec3(q.xy, z-(q.z-iA.z)); }
      void main(){ float d = ringTo(iA.z,60.,gl_InstanceID%${ECHO}), z0 = cameraPosition.z-d; vec3 a = at(iA.xyz,z0), b = at(iB.xyz,z0); vP = position.xy; vR = iB.w < -90. ? 2. : iB.w < 0. ? 1. : 0.; vT = iC.w; vec3 w;
        if (vR > 1.5) w = a+vec3(position.x,0.,position.y)*iA.w;
        else if (vR > .5) { vec3 e = a-cameraPosition, f = normalize(e), r = normalize(cross(f,vec3(0.,1.,0.))), u = cross(r,f); w = a+(r*position.x+u*position.y)*iA.w; w -= f*min(iA.w*.4,length(e)*.3); }
        else { vec3 t = normalize(b-a), m = mix(a,b,position.y*.5+.5), s = normalize(cross(t, m-cameraPosition)); w = m+s*position.x*mix(iA.w,iB.w,position.y*.5+.5); }
        float far = length(w.xz-cameraPosition.xz), ax = vR > .5 ? 0. : abs(dot(normalize(b-a),normalize(mix(a,b,position.y*.5+.5)-cameraPosition+1e-4))); vC = iC.rgb*(1.-smoothstep(.82,.97,ax))*(1.-smoothstep(190.,260.,far))*smoothstep(2.,vR > .5 ? 9. : 16.,far); if (iC.w > .5 && vR < 1.5) { float q = fract(uBeat.x*.5+fract(iC.w)); vC *= .35+1.3*exp(-q*5.); } vW = w;
        gl_Position = d < -30. ? vec4(0.,0.,2.,1.) : projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: GLSL_COMMON + /* glsl */`uniform float uTime, uGain; uniform vec2 uBeat; in vec2 vP; in vec3 vC, vW; flat in float vR, vT; out vec4 o;
      void main(){ float k; if (vR > 1.5) { float r = length(vP), q = fract(uBeat.x*vT)/vT*.62, f = 1.-saturate(q); k = r > 1. ? 0. : (exp(-sq((r-q)*13.))+.5*exp(-sq((r-q*.72)*17.)))*f*f*(1.-r)*smoothstep(.30,.72,vnoise(vW.xz*vec2(2.1,3.3)+uTime*.7)*.6+vnoise(vW.xz*vec2(6.,9.)-uTime)*.4); }
        else if (vR > .5) { float r = length(vP); k = sq(saturate(1.-r)); k *= k*.75+.25; } else { float e = 1.-vP.x*vP.x, y = vP.y*.5+.5; k = e*e*smoothstep(0.,.16,y)*(1.-smoothstep(.45,.98,y));      // b, the foot of the beam, melts away. A shaft that points at the eye is only a smear with an end: it fades (ax)
          float du = vnoise(vec2(vP.x*2.7+uTime*.05, vW.y*.35-uTime*.09+vW.z*.2)); k *= .72+.56*du*vnoise(vec2(vP.x*9., vW.y*.13+uTime*.03+3.)); }
        vec3 c = vC*k*uGain; if (c.r+c.g+c.b < .0006) discard; o = vec4(c, k*.06); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'hall-' + name; me.renderOrder = 3; ctx.fxScene.add(me); return me;
}
// sparks at the anvils: every blow throws a handful, worked out in the vertex shader. list [[x, y, S, rate, phase, dir], ...] as in the hammers
export function sparks(ctx, list, per = 14) {
  const n = list.length * per, g = QUAD(), A = new Float32Array(n * 4), E = new Float32Array(n * 4); g.instanceCount = n; list.forEach((q, i) => { for (let j = 0; j < per; j++) { const o = (i * per + j) * 4; A.set([q[0], q[1], q[2], q[3]], o); E.set([q[4], q[5], (i * 13.7 + j * 7.31) % 97, j / per], o); } });
  for (const [k, v] of [['iA', A], ['iB', E]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(v, 4)); echo(g);
  const m = new THREE.ShaderMaterial({ name: 'hall-sparks', glslVersion: THREE.GLSL3, ...BLEND, uniforms: { uLoop: ctx.G.uLoop, uLeg: ctx.G.uLeg, uFold: ctx.G.uFold, ...U },
    vertexShader: GLSL_COMMON + /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iA, iB; uniform vec2 uBeat; out vec2 vP; out float vK;
      void main(){ float d = ringTo(iA.z,40.,gl_InstanceID%${ECHO}), b = uBeat.x*iA.w+iB.x, t = fract(b)/iA.w*.375, life = .35+.45*hash11(iB.z+3.); vec3 h = hash32(vec2(iB.z*3.1,floor(b)*.37+iB.z)); vP = position.xy; vK = 0.; gl_Position = vec4(0.,0.,2.,1.);
        if (t > life || d > 130. || d < -4.) return; float a = h.x*6.2832; vec3 v = vec3(cos(a)*(1.5+3.5*h.y)+iB.y*2.4, 1.2+5.*h.z*h.z, sin(a)*(1.5+3.5*h.y)), c = vec3(iA.xy,cameraPosition.z-d)+v*t+vec3(0.,-4.9*t*t,0.), u = v+vec3(0.,-9.8*t,0.); c.y = max(c.y,1.75); vK = 1.-t/life;
        vec3 q = (viewMatrix*vec4(c,1.)).xyz; vec2 s = normalize((mat3(viewMatrix)*u).xy+1e-4); float w = .010+.0011*d; q.xy += s*position.y*(.05+.035*length(u)*vK)+vec2(-s.y,s.x)*position.x*w; gl_Position = projectionMatrix*vec4(q,1.); }`,
    fragmentShader: /* glsl */`in vec2 vP; in float vK; out vec4 o; void main(){ float k = (1.-vP.x*vP.x)*(1.-vP.y*vP.y); if (k < .01) discard; vec3 c = mix(vec3(9.,1.6,.15), vec3(26.,15.,6.), vK*vK)*k*min(vK*3.,1.); o = vec4(c, k*.5); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'hall-sparks'; me.renderOrder = 4; ctx.fxScene.add(me); return me;
}
// which part of the ring needs these draw calls at all
export const showBetween = (mesh, a, b) => { mesh.visible = course.within(a, b); };
export { TAU };
