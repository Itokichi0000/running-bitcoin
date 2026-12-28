// Sheets of light and things that drift, for all far places. Every one is one instanced draw call in fxScene; positions are x, y, S
import * as THREE from 'three';
import { QUAD, BLEND, ECHO, echo } from '../canal_spray.js';
import { GLSL_COMMON, GLSL_ENV, GLSL_RING, GLSL_AHEAD } from '../../gfx/glsl.js';
import { GLSL_AIR } from '../../gfx/pipeline_glsl.js';
import { makeRng } from '../../util.js';

const OUT = 'layout(location=0) out vec4 o; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;';
const inst = (n, A, B, C) => { const g = QUAD(); g.setAttribute('iP', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(B, 4)); if (C) g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4)); g.instanceCount = n; return echo(g); };
const mesh = (g, m, order) => { const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = m.name; me.renderOrder = order; return me; };
// Shafts of light: [{ x, y (upper end), S, w half width, h length, a strength }]. They lean the way the sun throws them, waver, and are soft at every edge
export function shafts(ctx, list, { col = [1, 1, 1], lean, fade = [6, 24, 110, 190], speed = 1, name = 'shafts' } = {}) {
  const n = list.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4); list.forEach((q, i) => { A.set([q.x, q.y, q.S, q.w], i * 4); B.set([q.h, q.a, (i * .618) % 1, 0], i * 4); });
  const m = new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: ctx.G.uTime, uCol: { value: new THREE.Vector3(...col) }, uLean: { value: new THREE.Vector3(...(lean || [0, 0, 0])) } },
    vertexShader: /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iP, iK; uniform float uTime; uniform vec3 uSunDir, uLean; out vec2 vP; flat out vec3 vK;
      void main(){ float d = ringTo(iP.z,40.,gl_InstanceID%${ECHO}); vec3 top = vec3(iP.xy, cameraPosition.z-d), L = dot(uLean,uLean) > 0. ? uLean : uSunDir, c = top-L*(iK.x*(position.y*.5+.5)/max(L.y,.2)); vec3 e = c-cameraPosition; float dist = length(e.xz); vec3 s = normalize(cross(L, normalize(e))); vK = vec3(iK.y*smoothstep(${fade[0].toFixed(1)},${fade[1].toFixed(1)},dist)*(1.-smoothstep(${fade[2].toFixed(1)},${fade[3].toFixed(1)},dist)), iK.z, d); vP = position.xy;
        c += s*position.x*iP.w*(1.+.5*(position.y*.5+.5)); gl_Position = vK.x < .002 || d < -20. ? vec4(0.,0.,2.,1.) : projectionMatrix*viewMatrix*vec4(c,1.); }`,
    fragmentShader: GLSL_COMMON + /* glsl */`uniform float uTime; uniform vec3 uSunColor, uCol; in vec2 vP; flat in vec3 vK; ${OUT}
      void main(){ o1 = o2 = vec4(0.); float t = uTime*${speed.toFixed(2)}, r = vK.y*40., f = vnoise(vec2(vP.x*2.3+r+t*.11, t*.23+r))*.65+vnoise(vec2(vP.x*6.1-t*.17+r, t*.31))*.35, e = (1.-smoothstep(.35,1.,abs(vP.x)))*smoothstep(-1.,-.55,vP.y)*(1.-smoothstep(-.2,1.,vP.y)); vec3 c = uCol*uSunColor*smoothstep(.30,.80,f)*e*vK.x*(.8+.4*sin(t*.6+r)); o = vec4(c, 0.); }` });
  return mesh(inst(n, A, B), m, 2);
}
// Motes: kind 'bubble' (rise in strings, ring-shaped) | 'spark' (rise and die, hot) | 'glow' (wander, breathe: fireflies, plankton) | 'fall' (sink slowly, flat: ash, petals of light) | 'star' (stand still and twinkle)
// box: [x0, x1, y0, y1, S0, S1] list the crowd is spread over, weighted by size of the field w
export function motes(ctx, kind, boxes, { n = 300, size = [.03, .08], cols = ['#fff'], gain = 4, speed = 1, near = 1.2, far = 120, seed = 5, name = 'motes-' + kind } = {}) {
  const q = ctx.quality, N = Math.round(n * (q.lean ? .55 : 1)), A = new Float32Array(N * 4), B = new Float32Array(N * 4), C = new Float32Array(N * 4), r = makeRng(seed), W = boxes.reduce((a, b) => a + (b[6] ?? 1), 0), c = new THREE.Color();
  for (let i = 0; i < N; i++) { let k = r() * W, b = boxes[0]; for (const v of boxes) { k -= v[6] ?? 1; b = v; if (k <= 0) break; } A.set([r.range(b[0], b[1]), r.range(b[2], b[3]), r.range(b[4], b[5]), size[0] * Math.pow(size[1] / size[0], r())], i * 4); B.set([r(), r(), r(), b[3] - b[2]], i * 4); c.set(cols[(r() * cols.length) | 0]); C.set([c.r, c.g, c.b, b[2]], i * 4); }
  const K = ['bubble', 'spark', 'glow', 'fall', 'star'].indexOf(kind);
  const m = new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, ...BLEND, defines: { KIND: K }, uniforms: { ...ctx.pipeline.airUniforms, uTime: ctx.G.uTime, uGain: { value: gain }, uPxl: { value: 0 } },
    vertexShader: /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iP, iK, iC; uniform float uTime, uGain, uPxl; out vec2 vP; out vec3 vC; out float vA;
      void main(){ float d = ringTo(iP.z,30.,gl_InstanceID%${ECHO}), t = uTime*${speed.toFixed(2)}, a = 1.; vec3 c = vec3(iP.xy, cameraPosition.z-d), r = iK.xyz*6.2832; vec2 s = vec2(iP.w);
        #if KIND == 0
          float k = fract(t*(.045+.05*iK.x)+iK.y); c.y = iC.w+iK.w*k; c.x += sin(k*22.+r.x)*.22; c.z += cos(k*19.+r.y)*.22; s *= .5+.9*k; a = smoothstep(0.,.05,k)*(1.-smoothstep(.85,1.,k));
        #elif KIND == 1
          float k = fract(t*(.10+.14*iK.x)+iK.y); c.y = iC.w+iK.w*k*(.4+.6*iK.z); c.x += sin(k*9.+r.x)*(.4+1.6*k)+k*1.6; c.z -= k*4.+cos(k*7.+r.y)*1.2*k; a = smoothstep(0.,.04,k)*pow(1.-k,1.5)*(.6+.4*sin(t*31.+r.z*9.)); s *= 1.-.5*k;
        #elif KIND == 2
          c += vec3(sin(t*.43+r.x)*1.5+sin(t*1.1+r.y)*.4, sin(t*.61+r.y)*.7+sin(t*1.7+r.z)*.15, cos(t*.37+r.z)*1.5); a = pow(.5+.5*sin(t*(1.1+iK.x)+r.x),3.)*.94+.06;
        #elif KIND == 3
          float k = fract(t*(.02+.02*iK.x)+iK.y); c.y = iC.w+iK.w*(1.-k); c.x += sin(k*17.+r.x)*.8; c.z -= k*5.; a = smoothstep(0.,.08,k)*(1.-smoothstep(.9,1.,k));
        #else
          a = .55+.45*sin(t*(1.3+2.*iK.x)+r.y);
        #endif
        vec3 v = (viewMatrix*vec4(c,1.)).xyz; float z = max(-v.z,.1), px = z*uPxl*.75; a *= smoothstep(${(near * .4).toFixed(2)},${near.toFixed(2)},z)*(1.-smoothstep(${(far * .6).toFixed(1)},${far.toFixed(1)},z)); if (s.x < px) { a *= s.x*s.x/(px*px); s = vec2(px); }      // never thinner than a pixel, fainter instead
        vC = iC.rgb*uGain; vA = a; vP = position.xy; v.xy += position.xy*s*${K === 0 ? '1.' : '2.2'}; gl_Position = a < .002 || d < -20. ? vec4(0.,0.,2.,1.) : projectionMatrix*vec4(v,1.); }`,
    fragmentShader: GLSL_COMMON + /* glsl */`in vec2 vP; in vec3 vC; in float vA; ${OUT}
      void main(){ o1 = o2 = vec4(0.); float r = length(vP); if (r > 1.) discard;
        #if KIND == 0
          float e = smoothstep(.62,.93,r)*(1.-smoothstep(.93,1.,r))+.9*(1.-smoothstep(.05,.22,length(vP-vec2(-.35,.40))))+.05; o = vec4(vC*e*vA, e*vA*.25);
        #elif KIND == 3
          float e = 1.-smoothstep(.35,.5,length(vP*vec2(1.,2.2))); o = vec4(vC*e*vA, e*vA*.5);
        #else
          float e = exp(-r*r*22.)+exp(-r*r*4.)*.12*(1.-r); o = vec4(vC*e*vA, 0.);
        #endif
      }` });
  const me = mesh(inst(N, A, B, C), m, 4); me.onBeforeRender = (r, s, cam) => { const h = r.getRenderTarget()?.viewport.w || 900; m.uniforms.uPxl.value = 2 * Math.tan((cam.fov || 60) * Math.PI / 360) / h; m.uniformsNeedUpdate = true; }; return me;
}
// A shell of glass or a film of water: any geometry with normals; only what it reflects and a breath of its own colour
export function shell(ctx, geo, { name = 'glass', tint = [.02, .10, .13], base = .03, gain = 1, extra = '', pars = '', uniforms = {}, order = 1, ripple = 0 } = {}) {
  const m = new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: ctx.G.uTime, uTint: { value: new THREE.Vector3(...tint) }, ...uniforms },
    vertexShader: 'out vec3 vW, vN; out vec2 vUv; void main(){ vUv = uv; vN = normal; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: GLSL_COMMON + GLSL_ENV + 'uniform vec3 uSunDir, uSunColor, uTint;' + GLSL_AIR + /* glsl */`uniform float uTime; in vec3 vW, vN; in vec2 vUv; ${OUT} ${pars}
      void main(){ o1 = o2 = vec4(0.); vec3 V = normalize(cameraPosition-vW), N = normalize(vN); if (dot(N,V) < 0.) N = -N; float md = length(vW-cameraPosition); N = normalize(N+vec3(vnoise(vUv*1.7+3.)-.5,vnoise(vUv*1.7+9.)-.5,vnoise(vUv*1.7)-.5)*${(.05 + ripple).toFixed(3)}); float NoV = saturate(dot(N,V)), F = .035+.80*pow(1.-NoV,4.5); ZoneInfo z = zoneAt(vW.z); vec3 R = reflect(-V,N), c = envSpec(R,.10,z)*F*${gain.toFixed(2)}+uTint*${base.toFixed(3)}; float a = saturate(F*.75+${base.toFixed(3)});
        ${extra} float T; vec3 h = air(cameraPosition,-V,md,false,T); o = vec4(c*T+h*a*.6, a*mix(1.,.5,1.-T)); }` });
  return mesh(geo, m, order);
}
// Banks of mist: [{ x, y, S, w half width, h half height, a }]. Cards that turn towards the camera, drift down the wind and dissolve before he runs through them
export function mist(ctx, list, { col = [1, 1, 1], speed = 1, name = 'mist', far = 190, near = 9, sun = .5 } = {}) {
  const n = list.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4); list.forEach((q, i) => { A.set([q.x, q.y, q.S, q.w], i * 4); B.set([q.h, q.a, (i * .618) % 1, 0], i * 4); });
  const m = new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: ctx.G.uTime, uCol: { value: new THREE.Vector3(...col) } },
    vertexShader: /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iP, iK; uniform float uTime; out vec2 vP; out vec3 vK, vW;
      void main(){ float d = ringTo(iP.z,60.,gl_InstanceID%${ECHO}); vec3 c = vec3(iP.xy, cameraPosition.z-d); c.x += sin(uTime*${(.05 * speed).toFixed(3)}+iK.z*6.3)*iP.w*.35; vec2 e = c.xz-cameraPosition.xz; float l = max(length(e),.01); vec2 s = vec2(-e.y,e.x)/l; vP = position.xy; vK = vec3(iK.y*smoothstep(${near.toFixed(1)},${(near * 3.5).toFixed(1)},l)*(1.-smoothstep(${(far * .7).toFixed(1)},${far.toFixed(1)},l)), iK.z, iP.w/iK.x); c.xz += s*position.x*iP.w; c.y += position.y*iK.x; vW = c; gl_Position = vK.x < .002 || d < -10. ? vec4(0.,0.,2.,1.) : projectionMatrix*viewMatrix*vec4(c,1.); }`,
    fragmentShader: GLSL_COMMON + GLSL_ENV + /* glsl */`uniform float uTime; uniform vec3 uSunColor, uSunDir, uCol; in vec2 vP; in vec3 vK, vW; ${OUT}
      void main(){ o1 = o2 = vec4(0.); vec2 q = vec2(vP.x*vK.z*.55+vK.y*37., vP.y*.75+vK.y*11.); float t = uTime*${(.045 * speed).toFixed(4)}, n = vnoise(q*1.1+vec2(t,t*.3))*.5+vnoise(q*2.3-vec2(t*.8,0.)+5.)*.3+vnoise(q*4.9+vec2(t*1.7,t)+9.)*.2, e = (1.-smoothstep(.25,1.,abs(vP.x)))*(1.-smoothstep(.0,1.,abs(vP.y))), a = smoothstep(.34,.78,n)*e*vK.x; ZoneInfo z = zoneAt(vW.z); vec3 V = normalize(cameraPosition-vW), L = envDiff(vec3(0.,1.,0.),z)*.8+envDiff(-V,z)*.3+uSunColor*(${(.14 * sun).toFixed(3)}+${(.9 * sun).toFixed(3)}*pow(saturate(dot(-V,uSunDir)),5.)); o = vec4(uCol*L*a, a); }` });
  return mesh(inst(n, A, B), m, 1);
}
// Glow in the air round something that burns: [{ x, y, S, w half width, h half height, a }]. Soft cards that turn towards the camera and flicker a little
export function halos(ctx, list, { col = [1, .5, .15], near = 5, far = 220, flicker = .12, name = 'halos' } = {}) {
  const n = list.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4); list.forEach((q, i) => { A.set([q.x, q.y, q.S, q.w], i * 4); B.set([q.h, q.a, (i * .618) % 1, 0], i * 4); });
  const m = new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: ctx.G.uTime, uCol: { value: new THREE.Vector3(...col) } },
    vertexShader: /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iP, iK; uniform float uTime; out vec2 vP; out float vA;
      void main(){ float d = ringTo(iP.z,60.,gl_InstanceID%${ECHO}); vec3 v = (viewMatrix*vec4(iP.xy,cameraPosition.z-d,1.)).xyz; float z = max(-v.z,.1); vA = iK.y*smoothstep(${near.toFixed(1)},${(near * 3).toFixed(1)},z)*(1.-smoothstep(${(far * .6).toFixed(1)},${far.toFixed(1)},z))*(1.+${flicker.toFixed(3)}*sin(uTime*9.+iK.z*40.)*sin(uTime*5.3+iK.z*17.)); vP = position.xy; v.xy += position.xy*vec2(iP.w,iK.x); v.z += .8; gl_Position = vA < .002 || d < -20. ? vec4(0.,0.,2.,1.) : projectionMatrix*vec4(v,1.); }`,
    fragmentShader: /* glsl */`uniform vec3 uCol; in vec2 vP; in float vA; ${OUT} void main(){ o1 = o2 = vec4(0.); float r = dot(vP,vP); if (r > 1.) discard; float f = exp(-r*5.5)-.0041; o = vec4(uCol*f*vA, 0.); }` });
  return mesh(inst(n, A, B), m, 3);
}
// Threads of light between stars: segs [[x, y, S, x, y, S, a], ..], always at least a pixel wide; stars [[x, y, S, size, r, g, b], ..] with rays, they breathe
export function threads(ctx, segs, { col = [.7, .85, 1], w = .06, gain = 1.4, far = 420, name = 'threads' } = {}) {
  const n = segs.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4); segs.forEach((q, i) => { A.set([q[0], q[1], q[2], q[6] ?? 1], i * 4); B.set([q[3], q[4], q[5], (i * .618) % 1], i * 4); });
  const m = new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: ctx.G.uTime, uCol: { value: new THREE.Vector3(...col) }, uPxl: { value: 0 } },
    vertexShader: /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iP, iK; uniform float uTime, uPxl; out vec2 vP; out float vA; flat out float vK;
      void main(){ float d = ringTo(iP.z,60.,gl_InstanceID%${ECHO}), dS = iK.z-iP.z, k = position.x*.5+.5; vec3 a = vec3(iP.xy, cameraPosition.z-d), b = vec3(iK.xy, cameraPosition.z-d-dS), c = mix(a,b,k); vec3 A = (viewMatrix*vec4(a,1.)).xyz, B = (viewMatrix*vec4(b,1.)).xyz, v = mix(A,B,k); vec2 s = B.xy/max(-B.z,.5)-A.xy/max(-A.z,.5); s = normalize(vec2(-s.y,s.x)+1e-6);
        float z = max(-v.z,.1), px = z*uPxl, wd = ${w.toFixed(3)}; vA = iP.w*min(1.,wd/px)*smoothstep(8.,24.,z)*(1.-smoothstep(${(far * .7).toFixed(1)},${far.toFixed(1)},z)); v.xy += s*position.y*max(wd,px)*1.6; vP = vec2(k,position.y); vK = iK.w; gl_Position = min(-A.z,-B.z) < 1. || vA < .002 ? vec4(0.,0.,2.,1.) : projectionMatrix*vec4(v,1.); }`,
    fragmentShader: /* glsl */`uniform float uTime; uniform vec3 uCol; in vec2 vP; in float vA; flat in float vK; ${OUT} void main(){ o1 = o2 = vec4(0.); float e = exp(-vP.y*vP.y*4.5), r = fract(vP.x*.6-uTime*.12+vK), run = smoothstep(.92,1.,r)*2.5; o = vec4(uCol*${gain.toFixed(2)}*e*vA*(.55+.2*sin(uTime*.8+vK*6.3)+run)*smoothstep(0.,.05,vP.x)*(1.-smoothstep(.95,1.,vP.x)), 0.); }` });
  const me = mesh(inst(n, A, B), m, 3); me.onBeforeRender = (r, s, cam) => { m.uniforms.uPxl.value = 2 * Math.tan((cam.fov || 60) * Math.PI / 360) / (r.getRenderTarget()?.viewport.w || 900); m.uniformsNeedUpdate = true; }; return me;
}
export function stars(ctx, list, { gain = 6, far = 460, name = 'stars' } = {}) {
  const n = list.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4); list.forEach((q, i) => { A.set([q[0], q[1], q[2], q[3]], i * 4); B.set([q[4] ?? .8, q[5] ?? .9, q[6] ?? 1, (i * .618) % 1], i * 4); });
  const m = new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: ctx.G.uTime, uPxl: { value: 0 } },
    vertexShader: /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iP, iK; uniform float uTime, uPxl; out vec2 vP; out vec3 vC;
      void main(){ float d = ringTo(iP.z,60.,gl_InstanceID%${ECHO}); vec3 v = (viewMatrix*vec4(iP.xy,cameraPosition.z-d,1.)).xyz; float z = max(-v.z,.1), px = z*uPxl*2.5, s = iP.w, a = smoothstep(3.,10.,z)*(1.-smoothstep(${(far * .7).toFixed(1)},${far.toFixed(1)},z)); if (s < px) { a *= s/px; s = px; } a *= .72+.28*sin(uTime*(1.1+iK.w*1.7)+iK.w*40.); vC = iK.rgb*${gain.toFixed(2)}*a; vP = position.xy; v.xy += position.xy*s*3.2; gl_Position = a < .002 || d < -20. ? vec4(0.,0.,2.,1.) : projectionMatrix*vec4(v,1.); }`,
    fragmentShader: /* glsl */`in vec2 vP; in vec3 vC; ${OUT} void main(){ o1 = o2 = vec4(0.); float r = length(vP); if (r > 1.) discard; vec2 q = abs(vP); float ray = exp(-min(q.x,q.y)*38.)*exp(-max(q.x,q.y)*5.)*.8, f = exp(-r*r*90.)*2.2+exp(-r*9.)*.35+ray; o = vec4(mix(vC,vec3(dot(vC,vec3(.33))),exp(-r*r*120.)*.7)*f*(1.-r), 0.); }` });
  const me = mesh(inst(n, A, B), m, 4); me.onBeforeRender = (r, s, cam) => { m.uniforms.uPxl.value = 2 * Math.tan((cam.fov || 60) * Math.PI / 360) / (r.getRenderTarget()?.viewport.w || 900); m.uniformsNeedUpdate = true; }; return me;
}
// The light of the next place in a gate: far off it fills the opening, on the way there it thins out until the place itself shows. gate: { S, y, rx, ry (half width, height above y), near, far, low, high (colours at the foot, at the top), sun, halo }
export function daylightGate(ctx, { S, y = 0, rx = 16, ry = 14, near = [26, 120], far = [330, 420], low = [.95, .42, .26], high = [.30, .20, .42], sun = [1.9, 1.25, .62], cloud = [1.25, .66, .46], halo = [1.3, .70, .36], name = 'gate-light' } = {}) {
  const F = a => a.map(v => v.toFixed(3)).join(','), k = 2.4, m = new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: ctx.G.uTime },
    vertexShader: `${GLSL_RING + GLSL_AHEAD}out vec2 vP; out float vA; void main(){ float d = ringTo(${S.toFixed(1)},60.,0); vA = smoothstep(${near[0].toFixed(1)},${near[1].toFixed(1)},d)*(1.-smoothstep(${far[0].toFixed(1)},${far[1].toFixed(1)},d)); vP = position.xy*${k.toFixed(1)}; gl_Position = vA < .002 ? vec4(0.,0.,2.,1.) : projectionMatrix*viewMatrix*vec4(vP.x*${rx.toFixed(2)}, ${y.toFixed(2)}+vP.y*${ry.toFixed(2)}, cameraPosition.z-d, 1.); }`,
    fragmentShader: GLSL_COMMON + `uniform float uTime; in vec2 vP; in float vA; ${OUT} void main(){ o1 = o2 = vec4(0.); if (vP.y < -.12) discard; float r = length(vP), a = atan(vP.y,vP.x), h = max(vP.y,0.), n = vnoise(vP*2.6+vec2(uTime*.07,-uTime*.11)), disc = 1.-smoothstep(.96,1.0,r), glow = exp(-length(vec2(vP.x*1.1,h-.06))*2.6), beam = pow(.5+.5*sin(a*23.+vnoise(vec2(a*7.,uTime*.10))*5.),3.)*vnoise(vec2(a*11.,uTime*.16+4.));
      float cl = smoothstep(.42,.75,vnoise(vec2(vP.x*2.6+uTime*.02,h*8.))*.65+vnoise(vec2(vP.x*7.-uTime*.03,h*19.))*.35); vec3 c = mix(vec3(${F(high)}),vec3(${F(low)}),exp(-h*1.9)); c += vec3(${F(sun)})*(glow+beam*(.25+glow)*.4*(1.-.5*r)); c = mix(c, vec3(${F(cloud)})*(.45+1.3*glow), cl*.55*(1.-smoothstep(.75,1.,h))); c *= disc*(.9+.2*n);
      c += vec3(${F(halo)})*exp(-max(r-1.,0.)*3.2)*step(.98,r)*(.55+.45*vnoise(vec2(a*9.,uTime*.12)))*.26*(1.-smoothstep(1.6,2.3,r)); o = vec4(c*vA,0.); }` });
  const me = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); me.frustumCulled = false; me.renderOrder = 2; me.name = name; return me;
}
