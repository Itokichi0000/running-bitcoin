// ---------------------------------------------------------------------------
// All transparent effects of the module in ONE instanced draw call: lamp glows, coin glints, sparks, dust.
// Positions live in the train frame (roofs roll with it). Premultiplied blending: a = 0 -> additive, a > 0 -> smoke.
// types: 0 soft glow | 1 spark streak | 2 dust puff | 3 star glint | 4 ring
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { G } from '../gfx/uniforms.js';
import { GLSL_COMMON, GLSL_ENV } from '../gfx/glsl.js';
import { makeRng } from '../util.js';
import { TRAIN } from '../config.js';

export class Fx {
  constructor(ctx, max = 640) {
    this.ctx = ctx; this.max = max; this.n = 0; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = (n, name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.a0 = A(4, 'iPos'); this.a1 = A(4, 'iVel'); this.a2 = A(4, 'iCol'); this.geo = g; g.instanceCount = 0; // iPos xyz size | iVel xyz rot | iCol rgb*intensity, type + alpha/2
    const m = this.mat = new THREE.ShaderMaterial({
      name: 'train-fx', glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uEnvTex: G.uEnvTex, uEnvInt: G.uEnvInt, uZoneLUT: G.uZoneLUT, uLoop: G.uLoop, uSunDir: G.uSunDir, uSunColor: G.uSunColor },
      vertexShader: /* glsl */`in vec4 iPos, iVel, iCol; out vec2 vP; flat out vec4 vC; flat out float vT; out vec3 vW;
        void main(){ vec3 c = (modelMatrix*vec4(iPos.xyz,1.)).xyz; vec3 v = (viewMatrix*vec4(c,1.)).xyz; float sz = iPos.w; vT = floor(iCol.w+.001); float al = fract(iCol.w+.001)*2.; vec2 p = position.xy; vP = p; vC = vec4(iCol.rgb, al); vW = c;
          if (vT == 1.) { vec3 vv = mat3(viewMatrix)*iVel.xyz; vec2 d = vv.xy-v.xy*(vv.z/min(v.z,-.1)); float l = length(d); d = l > 1e-4 ? d/l : vec2(1.,0.); v.xy += d*p.x*(sz+l*.011)+vec2(-d.y,d.x)*p.y*sz; }
          else { float s = sin(iVel.w), k = cos(iVel.w); v.xy += mat2(k,s,-s,k)*p*sz; if (vT < 1.) { float z = -v.z; float f = max(z-min(sz*.35,z*.3), .3)/max(z,.3); v *= f; } }
          gl_Position = projectionMatrix*vec4(v,1.); }`,
      fragmentShader: GLSL_COMMON + GLSL_ENV + /* glsl */`uniform vec3 uSunDir, uSunColor; in vec2 vP; flat in vec4 vC; flat in float vT; in vec3 vW; out vec4 o;
        void main(){ float r = length(vP); vec3 c = vec3(0.); float a = 0.;
          if (vT < 1.) { float g = saturate(1.-r); c = vC.rgb*(pow(g,3.5)*.55+pow(g,14.)*1.6); }
          else if (vT < 2.) { float g = saturate(1.-abs(vP.y))*smoothstep(1.,.2,abs(vP.x)); c = vC.rgb*g*g; }
          else if (vT < 3.) { float n = fbm(vP*1.7+vC.xy*91.); float g = smoothstep(1.,0.,r+(n-.5)*.8); g *= g*saturate(1.6-1.6*r); a = g*vC.a*.62; if (a < .002) discard; ZoneInfo z = zoneAt(vW.z); vec3 L = envDiff(normalize(vec3(vP.x*.6,1.,vP.y*.4)),z)*1.0+(z.indoorW>0.&&abs(vW.x)<z.indoorW?vec3(0.):uSunColor*.045*(.6+.6*saturate(vP.x*.5+.5))); c = vec3(.50,.47,.43)*L*a; }
          else if (vT < 4.) { vec2 q = abs(vP); float s = max(pow(saturate(1.-q.x),6.)*exp(-q.y*q.y*900.*(.02+q.x)), pow(saturate(1.-q.y),6.)*exp(-q.x*q.x*900.*(.02+q.y))); c = vC.rgb*(s+pow(saturate(1.-r*1.6),4.)*.6); }
          else { float g = exp(-sq((r-.86)*30.)); c = vC.rgb*g; }
          o = vec4(min(c, vec3(60.)), a); }`,
    });
    const me = this.mesh = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'trainFx'; ctx.fxScene.add(me);
    // particles
    const P = this.P = { max: 420, n: 0 }; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 't', 'life', 's0', 's1', 'r', 'g', 'b', 'a', 'grav', 'drag', 'rot', 'spin']) P[k] = new Float32Array(P.max); P.type = new Uint8Array(P.max); this.keys = Object.keys(P).filter(k => P[k].length); this.rng = makeRng(4242); this.next = 0;
  }
  spawn(type, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 0, grav = 0, drag = 0, spin = 0) {
    const P = this.P; let i; if (P.n < P.max) i = P.n++; else i = this.next = (this.next + 1) % P.max; P.type[i] = type; P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.t[i] = 0; P.life[i] = life; P.s0[i] = s0; P.s1[i] = s1; P.r[i] = r; P.g[i] = g; P.b[i] = b; P.a[i] = a; P.grav[i] = grav; P.drag[i] = drag; P.rot[i] = this.rng() * 6.28; P.spin[i] = spin;
  }
  begin() { this.n = 0; }
  put(type, x, y, z, s, vx, vy, vz, rot, r, g, b, a) { const i = this.n; if (i >= this.max) return; this.n++; const o = i * 4, A = this.a0.array, B = this.a1.array, C = this.a2.array; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = s; B[o] = vx; B[o + 1] = vy; B[o + 2] = vz; B[o + 3] = rot; C[o] = r; C[o + 1] = g; C[o + 2] = b; C[o + 3] = type + Math.min(.98, a) * .5; }
  step(dt) {
    const P = this.P; let i = 0; while (i < P.n) { P.t[i] += dt; if (P.t[i] >= P.life[i]) { const l = --P.n; if (i !== l) for (const k of this.keys) P[k][i] = P[k][l]; continue; }
      const d = Math.exp(-P.drag[i] * dt); P.vx[i] *= d; P.vy[i] = P.vy[i] * d + P.grav[i] * dt; P.vz[i] *= d; P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt; P.rot[i] += P.spin[i] * dt; if (P.type[i] === 1 && P.y[i] < TRAIN.ROOF_Y + .02 && P.vy[i] < 0) { P.y[i] = TRAIN.ROOF_Y + .02; P.vy[i] *= -.35; }
      const u = P.t[i] / P.life[i], s = P.s0[i] + (P.s1[i] - P.s0[i]) * (1 - (1 - u) * (1 - u)); const f = P.type[i] === 2 ? Math.min(1, u * 9) * (1 - u) * (1 - u) : (1 - u) * (1 - u * .5); if (P.type[i] === 2) this.put(2, P.x[i], P.y[i], P.z[i], s, 0, 0, 0, P.rot[i], P.r[i], P.g[i], P.b[i], P.a[i] * f); else this.put(P.type[i], P.x[i], P.y[i], P.z[i], s, P.vx[i], P.vy[i], P.vz[i], P.type[i] === 3 ? u * .5 : P.rot[i], P.r[i] * f, P.g[i] * f, P.b[i] * f, 0); i++; }
  }
  end() { const me = this.mesh, tf = this.ctx.trainFrame; this.geo.instanceCount = this.n; me.visible = this.n > 0; if (this.n) this.a0.needsUpdate = this.a1.needsUpdate = this.a2.needsUpdate = true; me.matrix.copy(tf.matrix); me.matrixWorldNeedsUpdate = true; }
}
