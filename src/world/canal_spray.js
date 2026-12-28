// ---------------------------------------------------------------------------
// Drops and thin spray thrown up by his feet when he runs on the water. 288 sprites, one draw call, only while something is in the air.
// The processor writes a sprite once, when it is born (ring buffer); the flight is worked out in the vertex shader.
//   spray.emit(x, y, z, vx, vy, vz, size, life, kind)   world metres, kind 0 drop (streak), 1 puff
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GLSL_COMMON, GLSL_ENV } from '../gfx/glsl.js';
import { makeRng } from '../util.js';

export const QUAD = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1e9, -1e9, -1e9), new THREE.Vector3(1e9, 1e9, 1e9)); return g; };
// a list of cards that find their place by their S (ringTo in gfx/glsl.js) is drawn ECHO times: a piece of a place that is run through several times can be in the picture that often. What is not there costs four corners
export const ECHO = 4, echo = g => { for (const k in g.attributes) if (g.attributes[k].isInstancedBufferAttribute) g.attributes[k].meshPerAttribute = ECHO; g.instanceCount *= ECHO; return g; };
// premultiplied colour; the alpha channel of the picture keeps 1 - coverage: the anti-aliasing takes such pixels mostly from the present (TAA in gfx/pipeline_glsl.js), so that small fast things neither fade nor smear
export const BLEND = { side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
export function makeSpray(ctx, w) {
  const { G, fxScene } = ctx, N = 288, g = QUAD(), rng = makeRng(31), at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, a0 = at(4, 'iP'), a1 = at(4, 'iV'), a2 = at(4, 'iK'); g.instanceCount = N; a2.array.fill(-1);
  const m = new THREE.ShaderMaterial({ name: 'spray', glslVersion: THREE.GLSL3, ...BLEND, uniforms: { uTime: G.uTime, uZ: { value: 0 }, uV: { value: 0 }, uEnvTex: G.uEnvTex, uEnvInt: G.uEnvInt, uZoneLUT: G.uZoneLUT, uLoop: G.uLoop, uLeg: G.uLeg, uFold: G.uFold, uSunDir: G.uSunDir, uSunColor: G.uSunColor, uFoam: w.uFoam },
    vertexShader: /* glsl */`in vec4 iP, iV, iK; uniform float uTime, uZ, uV; out vec2 vP; out float vA; flat out vec2 vK; out vec3 vW;      // iP: xyz, birth  iV: velocity, size  iK: life, kind, random, brightness
      void main(){ float t = uTime-iP.w, k = t/max(iK.x,.01); vK = iK.yz; vP = position.xy; if (iK.x <= 0. || t < 0. || k >= 1.) { gl_Position = vec4(0.,0.,2.,1.); vA = 0.; vW = vec3(0.); return; }
        float dr = iK.y < .5 ? .6 : 2.4, e = (1.-exp(-dr*t))/dr; vec3 c = vec3(iP.xy, iP.z+uZ)+iV.xyz*e; c.y -= (iK.y < .5 ? 9. : 1.2)*t*t*.5; vec3 vel = iV.xyz*exp(-dr*t)-vec3(0.,(iK.y < .5 ? 9. : 1.2)*t,0.); vW = c; vec3 v = (viewMatrix*vec4(c,1.)).xyz; float s = iV.w;
        if (iK.y < .5) { vec3 q = mat3(viewMatrix)*(vel+vec3(0.,0.,uV));      // seen from the camera, which runs along with him
          vec2 d = q.xy-v.xy*(q.z/min(v.z,-.1)); float l = length(d); d = l > 1e-3 ? d/l : vec2(0.,1.); v.xy += d*vP.y*(s+l*.014)+vec2(-d.y,d.x)*vP.x*s; vA = (1.-k)*iK.w; } else { float a = iK.z*6.28+t; s *= .5+1.6*sqrt(k); v.xy += mat2(cos(a),sin(a),-sin(a),cos(a))*vP*s; vA = min(k*8.,1.)*(1.-k)*(1.-k)*iK.w; }
        vA *= smoothstep(.5,1.6,-v.z)*step(-.05,c.y); gl_Position = projectionMatrix*vec4(v,1.); }`,
    fragmentShader: GLSL_COMMON + GLSL_ENV + /* glsl */`uniform sampler2D uFoam; uniform vec3 uSunDir, uSunColor; in vec2 vP; in float vA; flat in vec2 vK; in vec3 vW; out vec4 o;
      void main(){ float r = length(vP), a; if (vK.x < .5) a = (1.-smoothstep(.35,1.,abs(vP.x)))*(1.-smoothstep(.3,1.,abs(vP.y))); else { vec4 n = textureLod(uFoam, vP*.16+vK.y*7.3, 0.); a = (1.-smoothstep(.1,1.,r))*smoothstep(.25,.75,n.g*.45+n.b*.6)*.55; } a *= vA; if (a < .003) discard;
        ZoneInfo z = zoneAt(vW.z); vec3 V = normalize(cameraPosition-vW); float ind = z.indoorW > 0. ? 0. : 1.; vec3 L = envDiff(vec3(0.,1.,0.),z)*.9+envDiff(V,z)*.35+uSunColor*ind*(.10+.55*pow(saturate(dot(-V,uSunDir)),6.)); o = vec4(vec3(.86,.92,.94)*L*a, a); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'spray'; me.renderOrder = 4; me.visible = false; fxScene.add(me);
  let n = 0, base = 0, until = -1, acc = 0, was = 0;
  function emit(x, y, z, vx, vy, vz, size, life, kind = 0, bright = 1) { const i = n++ % N, o = i * 4, t = G.uTime.value; a0.array[o] = x; a0.array[o + 1] = y; a0.array[o + 2] = z - base; a0.array[o + 3] = t; a1.array[o] = vx; a1.array[o + 1] = vy; a1.array[o + 2] = vz; a1.array[o + 3] = size; a2.array[o] = life; a2.array[o + 1] = kind; a2.array[o + 2] = rng(); a2.array[o + 3] = bright; a0.needsUpdate = a1.needsUpdate = a2.needsUpdate = true; until = Math.max(until, t + life); }
  function step(x, z, v, k) { for (let i = 0; i < 8 * k; i++) { const s = rng.sign(), a = rng.range(.5, 2.8); emit(x + s * .08, .03, z + rng.range(-.1, .1), s * a, rng.range(1.4, 4.8), -v * rng.range(.80, 1.06), rng.range(.006, .015), rng.range(.35, .7), 0, rng.range(.6, 1)); } emit(x + rng.range(-.15, .15), .12, z, rng.range(-1, 1), rng.range(.5, 1.4), -v * .84, rng.range(.20, .40), rng.range(.35, .6), 1, 1); }
  return { emit, step, shift(dz) { base += dz; m.uniforms.uZ.value = base; }, seek() { a2.array.fill(-1); a2.needsUpdate = true; until = -1; },
    update(dt, t, p, on) { if (on && dt > 0) { const z = ctx.boatFrame.position.z - p.s, v = p.speed + (p.roll || 8); m.uniforms.uV.value = v; if (!was) step(p.x, z, v, 6); acc += p.speed * dt; while (acc > .55) { acc -= .55; step(p.x + (n & 1 ? .13 : -.13), z, v, 1.4); } } was = on; me.visible = t < until; } };
}
