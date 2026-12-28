// ---------------------------------------------------------------------------
// Soft banks of mist: fog on the water at dawn, cold breath in the storehouse, spray at the foot of waterfalls, smoke of kitchens.
//   canal.mist([{ x, y, S, w, h, a = .3, kind = 0 }])   x, y: middle (m), S: place on the ring, w, h: half size in m, a: opacity in the middle, kind: 0 fog that drifts | 1 falling spray, white | 2 smoke, rises, warm grey
// Call it while building. All banks of the ring are ONE instanced draw call; what is behind the camera, further than 260 m or too close costs four vertices.
// They have no hard cut at the surface of the water and dissolve in front of the camera, but they do cut through solid things: keep them beside hulls or thin (a < .2). Kind 0 ends by itself at |x| = 13.4.
// Price: every layer that covers the picture is one cheap blended pixel (2 texture reads). Keep the sum of screen-filling layers at one place below 4.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GLSL_COMMON, GLSL_ENV, GLSL_RING, GLSL_AHEAD } from '../gfx/glsl.js';
import { GLSL_AIR } from '../gfx/pipeline_glsl.js';
import { QUAD, BLEND, ECHO, echo } from './canal_spray.js';
import { makeRng } from '../util.js';

const MAX = 900;
export function makeMist(ctx, w) {
  const { G, fxScene, camera } = ctx, g = QUAD(), rng = makeRng(404), at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); g.setAttribute(k, a); return a; }, a0 = at(4, 'iP'), a1 = at(4, 'iK'); let n = 0, dirty = false; g.instanceCount = 0; echo(g);
  const m = new THREE.ShaderMaterial({ name: 'mist', glslVersion: THREE.GLSL3, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: G.uTime, uFoam: w.uFoam, uGain: { value: 1 } },
    vertexShader: /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iP, iK; uniform float uTime; out vec2 vP, vS; out vec3 vW; flat out vec3 vK;      // iP: x, y, S, half width   iK: half height, opacity, kind, random
      void main(){ float d = ringTo(iP.z,40.,gl_InstanceID%${ECHO}), r = iK.w*6.28; vec3 c = vec3(iP.xy, cameraPosition.z-d); float kind = floor(iK.z);
        if (kind < .5) { c.x += sin(uTime*.05+r)*1.6; c.z += sin(uTime*.04+r*2.)*3.; } vec3 e = c-cameraPosition; float dist = length(e), a = iK.y*smoothstep(3.,14.+iP.w*.5,dist)*(1.-smoothstep(170.,250.,dist)); vK = vec3(a,kind,iK.w); vP = position.xy; vS = vec2(iP.w,iK.x);
        if (a < .004 || d < -10.) { gl_Position = vec4(0.,0.,2.,1.); vW = c; return; }
        vec2 h = normalize(e.xz+vec2(1e-3,-1e-3)); vec3 R = vec3(-h.y,0.,h.x); vW = c+R*position.x*iP.w+vec3(0.,1.,0.)*position.y*iK.x; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: GLSL_COMMON + GLSL_ENV + `uniform vec3 uSunDir, uSunColor;` + GLSL_AIR + /* glsl */`uniform sampler2D uFoam; uniform float uTime, uGain; in vec2 vP, vS; in vec3 vW; flat in vec3 vK; out vec4 o;
      void main(){ vec2 q = vP*vS*.045+vK.z*13.7; float t = uTime, k = vK.y; vec2 mv = k < .5 ? vec2(t*.006,0.) : k < 1.5 ? vec2(0.,-t*.05) : vec2(t*.004,-t*.045); vec4 a = textureLod(uFoam, q+mv, 0.), b = textureLod(uFoam, q*2.3-mv.yx*1.4+.37, 0.);
        float r = length(vP*vec2(1.,mix(1.,1.15,step(vP.y,0.)))), n = a.b*.62+b.a*.38, al = (1.-smoothstep(.15,1.,r+(n-.5)*.7))*smoothstep(.22,.72,n+.18)*vK.x*uGain; if (k < .5) al *= smoothstep(-.02,.7,vW.y)*(1.-smoothstep(10.8,13.4,abs(vW.x)));      // never into the quays: they would cut it off with a straight edge
        al = max(al*(1.-smoothstep(.72,1.,length(vP)))-.002, 0.); if (al <= 0.) discard;      // it runs out to zero before the rim of the card: towards the sun mist is so bright that the last .3 % still drew a hard dome in front of a dark street
        vec3 I = normalize(vW-cameraPosition); float mu = dot(I,uSunDir), T; ZoneInfo z = zoneAt(vW.z); bool ind = z.indoorW > 0. && abs(vW.x) < z.indoorW; vec3 L = envDiff(vec3(0.,1.,0.),z)*.55+envDiff(normalize(vec3(-I.x,.25,-I.z)),z)*.4;
        vec3 c = k > 1.5 ? L*vec3(.62,.60,.60) : L*vec3(.92,.97,1.); if (!ind) c += uSunColor*(phase(mu)*.55+.03)*(k > 1.5 ? .5 : 1.)*(.7+.6*b.b); vec3 h = air(cameraPosition,I,length(vW-cameraPosition),false,T); o = vec4((c*T+h)*al, al); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'mist'; me.renderOrder = 2; fxScene.add(me);
  function add(list) { for (const q of list) { if (n >= MAX) { console.warn('mist: more than', MAX); return; } const o = n * 4; a0.array[o] = q.x; a0.array[o + 1] = q.y; a0.array[o + 2] = q.S; a0.array[o + 3] = q.w; a1.array[o] = q.h; a1.array[o + 1] = q.a ?? .3; a1.array[o + 2] = q.kind || 0; a1.array[o + 3] = rng(); n++; } dirty = true; }
  return { add, get count() { return n; }, update() { if (!dirty) return; dirty = false; g.instanceCount = n * ECHO; a0.needsUpdate = a1.needsUpdate = true; } };
}
