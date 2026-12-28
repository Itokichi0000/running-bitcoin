// Spray torn off the breakers: soft puffs that rise along the crests and blow away down the canal. One instanced draw call, seen up to 300 m
import * as THREE from 'three';
import { QUAD, BLEND, ECHO, echo } from '../canal_spray.js';
import { GLSL_COMMON, GLSL_ENV, GLSL_RING, GLSL_AHEAD } from '../../gfx/glsl.js';
import { GLSL_AIR } from '../../gfx/pipeline_glsl.js';
import { makeRng } from '../../util.js';

// where: [x, y, S, spread x, spread S, size, strength]
const SEA = [[-38, 9.5, 2082, 5, 26, 4.5, 1], [40, 13, 2174, 6, 30, 6, 1], [-40, 14, 2200, 6, 28, 6, 1], [39, 11.5, 2266, 6, 22, 5, 1], [0, 34, 2296, 60, 5, 9, 1.1], [-24, 3, 2300, 9, 6, 5, 1], [24, 3, 2300, 9, 6, 5, 1], [-17, 7, 2305, 2, 3, 4, .9], [17, 7, 2305, 2, 3, 4, .9], [0, 17.5, 2306, 9, 2, 3.5, .8], [36, 1.5, 2070, 9, 8, 4, .8], [-38, 1.5, 2146, 13, 13, 4, .8], [-31, 1.5, 2242, 7, 7, 4, .8]];
export function spume(ctx, S0, S1, where = SEA, { n = 190, life = 3.4 } = {}) {
  const q = ctx.quality, N = Math.round(n * (q.lean ? .6 : 1)), g = QUAD(), A = new Float32Array(N * 4), B = new Float32Array(N * 4), r = makeRng(17); let W = 0; for (const w of where) W += w[3] * w[4] * .02 + 1;
  for (let i = 0; i < N; i++) { let k = r() * W, w = where[0]; for (const v of where) { k -= v[3] * v[4] * .02 + 1; w = v; if (k <= 0) break; } A.set([w[0] + (r() - .5) * 2 * w[3], w[1] + (r() - .5) * 1.5, w[2] + (r() - .5) * 2 * w[4], w[5] * r.range(.6, 1.3)], i * 4); B.set([r(), r(), w[6], r()], i * 4); }
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = N; echo(g);
  const m = new THREE.ShaderMaterial({ name: 'spume', glslVersion: THREE.GLSL3, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: ctx.G.uTime, uFoam: ctx.canal.uniforms.uFoam },
    vertexShader: /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iP, iK; uniform float uTime; out vec2 vP; out vec3 vW; flat out vec3 vK;
      void main(){ float k = fract(uTime/${life.toFixed(1)}+iK.x), d = ringTo(iP.z,60.,gl_InstanceID%${ECHO}), s = iP.w*(.35+1.1*sqrt(k)); vec3 c = vec3(iP.x+k*3.2, iP.y+k*(1.-k)*7.+k*.8, cameraPosition.z-d-k*7.5), e = c-cameraPosition; float dist = length(e.xz), a = iK.z*smoothstep(0.,.12,k)*(1.-k)*(1.-k)*smoothstep(4.,16.,dist)*(1.-smoothstep(220.,300.,dist)); vP = position.xy; vK = vec3(a,iK.y,s); if (a < .004 || d < -10.) { gl_Position = vec4(0.,0.,2.,1.); vW = c; return; }
        vec3 v = (viewMatrix*vec4(c,1.)).xyz; float an = iK.y*6.28+uTime*.3*(iK.w-.5); mat2 R = mat2(cos(an),sin(an),-sin(an),cos(an)); v.xy += R*position.xy*s; vW = c+vec3(position.x*s,position.y*s,0.); gl_Position = projectionMatrix*vec4(v,1.); }`,
    fragmentShader: GLSL_COMMON + GLSL_ENV + 'uniform vec3 uSunDir, uSunColor;' + GLSL_AIR + /* glsl */`uniform sampler2D uFoam; in vec2 vP; in vec3 vW; flat in vec3 vK; layout(location=0) out vec4 o; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
      void main(){ o1 = o2 = vec4(0.); float r = length(vP); vec4 n = textureLod(uFoam, vP*.13+vK.y*7.3, 0.), b = textureLod(uFoam, vP*.37+vK.y*3.1, 0.); float a = (1.-smoothstep(.1,1.,r+(n.b-.5)*.6))*smoothstep(.25,.8,n.b*.55+b.a*.5)*vK.x*.62; if (a < .003) discard;
        vec3 I = normalize(vW-cameraPosition); float mu = dot(I,uSunDir), T; ZoneInfo z = zoneAt(vW.z); vec3 c = envDiff(vec3(0.,1.,0.),z)*.75+uSunColor*(.10+.55*pow(saturate(mu*.5+.5),6.))*.5; vec3 h = air(cameraPosition,I,length(vW-cameraPosition),false,T); o = vec4((c*vec3(.90,.95,.97)*T+h)*a, a); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'spume'; me.renderOrder = 4; return me;
}
