// ---------------------------------------------------------------------------
// All transparent effects of the boats, the coins and the runner in ONE instanced draw call: lamp glows, coin glints, sparks, chips, dust, water. The shell of the charm is a second one, only while he carries it.
// Positions live in the boat frame. Premultiplied blending: a = 0 -> additive, a > 0 -> covers what is behind it.
// types: 0 soft glow | 1 spark streak | 2 dust puff (r, g = noise offsets, b = tint 0 wood dust .. 1 snow or spray) | 3 star glint | 4 ring | 5 drop of water, streak along its way | 6 ring that lies flat on the water | 7 chip of wood or straw, tumbling (rgb albedo)
//   new Fx(ctx, max)   spawn(type, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav, drag, spin)   put(...) for one frame   arc(...) one jagged bolt   magnet(feet, k) lightning at the feet   ward(k) / shatter() shell of the charm
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { G } from '../gfx/uniforms.js';
import { GLSL_COMMON, GLSL_ENV } from '../gfx/glsl.js';
import { makeRng } from '../util.js';
import { BOAT } from '../config.js';

const BLEND = { transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export class Fx {
  constructor(ctx, max = 760) {
    this.ctx = ctx; this.max = max; this.n = 0; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = (n, name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.a0 = A(4, 'iPos'); this.a1 = A(4, 'iVel'); this.a2 = A(4, 'iCol'); this.geo = g; g.instanceCount = 0; // iPos xyz size | iVel xyz rot | iCol rgb*intensity, type + alpha/2
    const U = { uEnvTex: G.uEnvTex, uEnvInt: G.uEnvInt, uZoneLUT: G.uZoneLUT, uLoop: G.uLoop, uLeg: G.uLeg, uFold: G.uFold, uSunDir: G.uSunDir, uSunColor: G.uSunColor };
    const m = this.mat = new THREE.ShaderMaterial({ name: 'boat-fx', glslVersion: THREE.GLSL3, ...BLEND, uniforms: U,
      vertexShader: /* glsl */`in vec4 iPos, iVel, iCol; out vec2 vP; flat out vec4 vC; flat out float vT; out vec3 vW; flat out vec3 vN;
        void main(){ vec3 c = (modelMatrix*vec4(iPos.xyz,1.)).xyz; vec3 v = (viewMatrix*vec4(c,1.)).xyz; float sz = iPos.w; vT = floor(iCol.w+.001); float al = fract(iCol.w+.001)*2.; vec2 p = position.xy; vP = p; vC = vec4(iCol.rgb, al); vW = c; vN = vec3(0.,1.,0.);
          if (vT == 1. || vT == 5.) { vec3 vv = mat3(viewMatrix)*iVel.xyz; vec2 d = vv.xy-v.xy*(vv.z/min(v.z,-.1)); float l = length(d); d = l > 1e-4 ? d/l : vec2(1.,0.); v.xy += d*p.x*(sz+l*(vT == 1. ? .011 : .010))+vec2(-d.y,d.x)*p.y*sz; }
          else if (vT == 6.) { v = (viewMatrix*vec4(c+vec3(p.x,0.,p.y)*sz,1.)).xyz; }                                                       // lies on the water
          else if (vT == 7.) { float a = iVel.w; vec3 X = vec3(cos(a),sin(a*1.3)*.6,sin(a)), Y = normalize(cross(X,vec3(sin(a*.7),1.,.3))); X = normalize(X); vN = cross(X,Y); v = (viewMatrix*vec4(c+(X*p.x+Y*p.y*.26)*sz,1.)).xyz; }    // a splinter, four times as long as wide
          else { float s = sin(iVel.w), k = cos(iVel.w); v.xy += mat2(k,s,-s,k)*p*sz; if (vT < 1.) { float z = -v.z; float f = max(z-min(sz*.35,z*.3), .3)/max(z,.3); v *= f; } }
          gl_Position = projectionMatrix*vec4(v,1.); }`,
      fragmentShader: GLSL_COMMON + GLSL_ENV + /* glsl */`uniform vec3 uSunDir, uSunColor; in vec2 vP; flat in vec4 vC; flat in float vT; in vec3 vW; flat in vec3 vN; out vec4 o;
        void main(){ float r = length(vP); vec3 c = vec3(0.); float a = 0.;
          if (vT < 1.) { float g = saturate(1.-r); c = vC.rgb*(pow(g,3.5)*.55+pow(g,14.)*1.6); }
          else if (vT < 2.) { float g = saturate(1.-abs(vP.y))*(1.-smoothstep(.2,1.,abs(vP.x))), hd = smoothstep(-1.,.7,vP.x), g2 = g*g; c = vC.rgb*g2*(.35+1.05*hd)+vec3(1.,.92,.74)*dot(vC.rgb,vec3(.34))*g2*g2*g2*hd*hd; }      // white-hot in front, red where it has cooled
          else if (vT < 3.) { float n = fbm(vP*1.7+vC.xy*91.); float g = (1.-smoothstep(0.,1.,r+(n-.5)*.8)); g *= g*saturate(1.6-1.6*r); a = g*vC.a*.62; if (a < .002) discard; ZoneInfo z = zoneAt(vW.z); vec3 L = envDiff(normalize(vec3(vP.x*.6,1.,vP.y*.4)),z)*1.0+(z.indoorW>0.&&abs(vW.x)<z.indoorW?vec3(0.):uSunColor*.045*(.6+.6*saturate(vP.x*.5+.5))); c = mix(vec3(.50,.42,.32),vec3(.82,.88,.92),vC.b)*L*a; }
          else if (vT < 4.) { vec2 q = abs(vP); float s = max(pow(saturate(1.-q.x),6.)*exp(-q.y*q.y*900.*(.02+q.x)), pow(saturate(1.-q.y),6.)*exp(-q.x*q.x*900.*(.02+q.y))); vec2 e = abs(vec2(vP.x+vP.y,vP.x-vP.y))*.7071*2.1; s += .35*max(pow(saturate(1.-e.x),6.)*exp(-e.y*e.y*700.*(.02+e.x)), pow(saturate(1.-e.y),6.)*exp(-e.x*e.x*700.*(.02+e.y))); float co = pow(saturate(1.-r*2.2),6.); c = vC.rgb*(s+pow(saturate(1.-r*1.6),4.)*.34)+dot(vC.rgb,vec3(.33))*vec3(1.,.95,.84)*co*.9; }      // a hard white point, four long needles, four short ones
          else if (vT < 5.) { float g = exp(-sq((r-.86)*30.)); c = vC.rgb*g; }
          else { ZoneInfo z = zoneAt(vW.z); bool in_ = z.indoorW > 0. && abs(vW.x) < z.indoorW; vec3 V = normalize(cameraPosition-vW);
            if (vT < 6.) { float g = sqrt(saturate(1.-dot(vP,vP))); if (g < .02) discard; a = vC.a*smoothstep(0.,.5,g)*.62; vec3 N = normalize(vec3(vP.x*.3,vP.y,g+.2)); vec3 L = envDiff(N,z)*.9+envDiff(vec3(0.,1.,0.),z)*.35; c = L*a+(in_ ? vec3(0.) : uSunColor)*pow(saturate(1.-length(vP-vec2(.0,.35))*1.4),3.)*.30*vC.a; }      // a drop: a small lens with the sky in it and the sun on its shoulder
            else if (vT < 7.) { float w = max(fwidth(r)*1.5,.05), g = exp(-sq((r-.80)/w*.5))+.5*exp(-sq((r-.52)/w*.5)); a = g*vC.a*.5; if (a < .003) discard; c = envDiff(vec3(0.,1.,0.),z)*a*.9; }
            else { vec3 N = vN*sign(dot(vN,V)); if (abs(vP.x)+abs(vP.y)*.35 > 1.) discard; a = vC.a; vec3 L = envDiff(N,z)+(in_ ? vec3(0.) : uSunColor*saturate(dot(N,uSunDir))*.318); c = vC.rgb*L*a; } }
          o = vec4(min(c, vec3(60.)), a); }`,
    });
    const me = this.mesh = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'boatFx'; ctx.fxScene.add(me);
    // The shell of the charm: hemp-leaf lattice (麻の葉) of thin golden lines on an egg around him. uK: how much of it is there, uBreak 0 .. 1: it bursts into its triangles
    // It stands whole for a moment when he takes the charm and when it takes the blow (uFull 1); in between there is only a breath of light along its outline, or it would hide him for half a run
    this.shell = { uK: { value: 0 }, uBreak: { value: 0 }, uFull: { value: 0 }, uTime: G.uTime, uNight: G.uNight }; const sg = new THREE.SphereGeometry(1, 40, 26), sm = new THREE.ShaderMaterial({ name: 'charm-shell', glslVersion: THREE.GLSL3, ...BLEND, side: THREE.DoubleSide, uniforms: this.shell,
      vertexShader: /* glsl */`uniform float uBreak; out vec3 vL, vN, vV; void main(){ vL = position; vec3 p = position*(1.+uBreak*.55); vec4 w = modelMatrix*vec4(p,1.); vN = normalize(mat3(modelMatrix)*(position/vec3(.78,1.12,.78))); vV = cameraPosition-w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: /* glsl */`uniform float uK, uBreak, uFull, uTime, uNight; in vec3 vL, vN, vV; out vec4 o;
        float seg(vec2 p, vec2 a, vec2 b){ vec2 d = b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); } float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
        void main(){ vec3 n = normalize(vN), v = normalize(vV); float f = 1.-abs(dot(n,v)), lat = asin(clamp(vL.y,-1.,1.)); vec2 q = vec2(atan(vL.x,-vL.z)/6.28318*14., log(tan(.785398+lat*.5))/6.28318*14.);     // conformal (Mercator) map: the leaves keep their shape, they only get smaller towards the poles
          // triangles of a hexagonal grid, each divided from its centre: together they make the six-pointed leaves
          vec2 s = vec2(q.x-q.y*.57735, q.y*1.1547), i = floor(s), u = s-i; bool up = u.x+u.y < 1.; vec2 id = i*2.+(up ? 0. : 1.); if (!up) u = 1.-u; vec2 p = vec2(u.x+u.y*.5, u.y*.866); vec2 A = vec2(0.), B = vec2(1.,0.), C = vec2(.5,.866), M = vec2(.5,.2887);
          float w = max(fwidth(q.x),fwidth(q.y))*.75, d = min(min(seg(p,A,M),seg(p,B,M)),seg(p,C,M)), e = min(min(p.y, seg(p,A,C)), seg(p,B,C)); float ln = ((1.-smoothstep(.006-w*.3,.006+w,d))*.6+(1.-smoothstep(.010-w*.3,.010+w,e)))*min(1.,.045/(.012+w)); if (w > .3) ln = 0.;
          float r = h(id), wave = .5+.5*sin(vL.y*7.-uTime*5.), pole = (1.-smoothstep(.80,.99,abs(vL.y))); float k = uK*(uBreak > 0. ? step(uBreak*1.15,r+.12)*(1.-uBreak) : 1.); float back = dot(n,v) < 0. ? .22 : 1.;
          vec3 c = vec3(1.,.55,.15)*(ln*(.045+1.0*f*f*f+.60*pow(wave,8.))*(uBreak > 0. ? 3.5 : 1.25)*pole+pow(f,6.)*.30+(uBreak > 0. ? .30*(1.-uBreak) : .0)*step(.6,r)); c = mix(vec3(1.,.55,.15)*pow(f,7.)*(.10+.10*ln+.10*pow(wave,8.))*pole, c, uFull); o = vec4(c*k*back*mix(.85,.22,uNight), 0.); }      // where he is, in the middle, it is a breath of lines; the rim and the wave that climbs over it carry the light` });
    const sh = this.shellMesh = new THREE.Mesh(sg, sm); sh.frustumCulled = false; sh.matrixAutoUpdate = false; sh.name = 'charmShell'; sh.visible = false; ctx.fxScene.add(sh); this.wk = 0; this.wb = 0;
    // particles
    const P = this.P = { max: 480, n: 0 }; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 't', 'life', 's0', 's1', 'r', 'g', 'b', 'a', 'grav', 'drag', 'rot', 'spin']) P[k] = new Float32Array(P.max); P.type = new Uint8Array(P.max); this.keys = Object.keys(P).filter(k => P[k].length); this.rng = makeRng(4242); this.next = 0;
  }
  spawn(type, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 0, grav = 0, drag = 0, spin = 0) {
    const P = this.P; let i; if (P.n < P.max) i = P.n++; else i = this.next = (this.next + 1) % P.max; P.type[i] = type; P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.t[i] = 0; P.life[i] = life; P.s0[i] = s0; P.s1[i] = s1; P.r[i] = r; P.g[i] = g; P.b[i] = b; P.a[i] = a; P.grav[i] = grav; P.drag[i] = drag; P.rot[i] = this.rng() * 6.28; P.spin[i] = spin;
  }
  begin() { this.n = 0; this.shellMesh.visible = false; }
  put(type, x, y, z, s, vx, vy, vz, rot, r, g, b, a) { const i = this.n; if (i >= this.max) return; this.n++; const o = i * 4, A = this.a0.array, B = this.a1.array, C = this.a2.array; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = s; B[o] = vx; B[o + 1] = vy; B[o + 2] = vz; B[o + 3] = rot; C[o] = r; C[o + 1] = g; C[o + 2] = b; C[o + 3] = type + Math.min(.98, a) * .5; }
  step(dt) {
    const P = this.P; let i = 0; while (i < P.n) { P.t[i] += dt; if (P.t[i] >= P.life[i]) { const l = --P.n; if (i !== l) for (const k of this.keys) P[k][i] = P[k][l]; continue; }
      const T = P.type[i], d = Math.exp(-P.drag[i] * dt); P.vx[i] *= d; P.vy[i] = P.vy[i] * d + P.grav[i] * dt; P.vz[i] *= d; P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt; P.rot[i] += P.spin[i] * dt; const x = Math.abs(P.x[i]), lane = x < 1.5 || Math.abs(x - 3.7) < 1.5;
      if ((T === 1 || T === 7) && lane && P.y[i] < BOAT.ROOF_Y + .02 && P.y[i] > BOAT.ROOF_Y - .4 && P.vy[i] < 0) { P.y[i] = BOAT.ROOF_Y + .02; P.vy[i] *= -.35; if (T === 7) { P.vx[i] *= .6; P.spin[i] *= .5; } } if (T === 5 && P.y[i] < .02 && P.vy[i] < 0) { P.t[i] = P.life[i]; i++; continue; }
      const u = P.t[i] / P.life[i], s = P.s0[i] + (P.s1[i] - P.s0[i]) * (1 - (1 - u) * (1 - u)), f = T === 2 ? Math.min(1, u * 9) * (1 - u) * (1 - u) : (1 - u) * (1 - u * .5);
      if (T === 2 || T > 4) this.put(T, P.x[i], P.y[i], P.z[i], s, P.vx[i], P.vy[i], P.vz[i], P.rot[i], P.r[i], P.g[i], P.b[i], P.a[i] * (T === 2 ? f : T === 6 ? (1 - u) * Math.min(1, u * 8) : Math.min(1, (1 - u) * 4))); else this.put(T, P.x[i], P.y[i], P.z[i], s, P.vx[i], P.vy[i], P.vz[i], T === 3 ? u * .5 : P.rot[i], P.r[i] * f, P.g[i] * f, P.b[i] * f, 0); i++; }
  }
  // one jagged bolt of n pieces from a to b, thickness w, strength k, spread j. Drawn for one frame; it has to be called again every frame, and is another one every time
  arc(ax, ay, az, bx, by, bz, n, w, k, j = .055) { const R = this.rng; let px = ax, py = ay, pz = az; for (let i = 1; i <= n; i++) { const t = i / n, q = i < n ? j : 0, x = ax + (bx - ax) * t + (R() - .5) * 2 * q, y = ay + (by - ay) * t + (R() - .5) * 2 * q, z = az + (bz - az) * t + (R() - .5) * 2 * q; this.put(1, (px + x) / 2, (py + y) / 2, (pz + z) / 2, w, (x - px) * 48, (y - py) * 48, (z - pz) * 48, 0, 9 * k, 15 * k, 30 * k, 0); px = x; py = y; pz = z; } }
  // The thunder drum at work: every time a sole comes down, for four or five frames, a thin forked bolt runs from the heel into the roof, throws a short cold light on the boards and leaves a fading line behind.
  // feet: two world positions, y0: the roof under him, k 0 .. 1
  magnet(feet, k, y0, dt, speed) {
    if (!feet || k <= 0) return; const z0 = this.ctx.boatFrame.position.z, R = this.rng, S = this.step2 ||= [{ t: 0, d: 0, x: 0, z: 0 }, { t: 0, d: 0, x: 0, z: 0 }]; for (let i = 0; i < 2; i++) { const q = feet[i], f = S[i], z = q.z - z0, down = q.y < y0 + .055; if (down && !f.d && dt > 0) { f.t = .078; f.x = q.x + (R() - .5) * .5; f.z = z + .1 + R() * .35; this.spawn(1, q.x, y0 + .03, z + .15, 0, 0, speed * .55, .42, .006, .002, 1.6, 3.0, 6.5, 0, 0, 3); } f.d = down; if (f.t <= 0) continue; f.t -= dt;
      const a = k * (.35 + f.t * 9), hx = q.x, hy = Math.max(y0 + .16, q.y + .15), hz = z + .07, mx = (hx + f.x) / 2 + (R() - .5) * .08, my = y0 + .07, mz = (hz + f.z) / 2; this.arc(hx, hy, hz, mx, my, mz, 4, .0042, a, .028); this.arc(mx, my, mz, f.x, y0 + .012, f.z, 4, .0036, a, .030); this.arc(mx, my, mz, mx + (R() - .5) * .42, y0 + .012, mz - .12 - R() * .2, 3, .0028, a * .6, .025); this.put(0, (hx + f.x) / 2, y0 + .03, (hz + f.z) / 2, .55, 0, 0, 0, 0, .22 * a, .42 * a, 1.0 * a, 0); }
  }
  // Shell of the charm. x, y (his feet), z in the boat frame; on: he carries it; every frame, before end(). shatter(): it broke
  ward(x, y, z, on, dt) { this.wt = on ? (this.wt ?? 0) + dt : 0; this.shell.uFull.value = this.wb > 0 ? 1 : 1 - Math.min(1, Math.max(0, (this.wt - .55) / .45)); this.wk += ((on ? 1 : 0) - this.wk) * Math.min(1, dt * (on ? 6 : 20)); if (this.wb > 0) { this.wb += dt * 3.4; if (this.wb >= 1) this.wb = 0; } const k = this.wb > 0 ? 1 : this.wk, m = this.shellMesh; m.visible = k > .01; if (!m.visible) return; this.shell.uK.value = k; this.shell.uBreak.value = this.wb; const p = this.ctx.boatFrame.position, g = (.75 + .25 * k) * (1 + (1 - this.wk) * .15); m.matrix.makeScale(.80 * g, 1.13 * g, .80 * g).setPosition(p.x + x, p.y + y + .98, p.z + z); m.matrixWorldNeedsUpdate = true; }
  shatter(x, y, z, vz) {
    const R = this.rng; this.wb = .001; this.wk = 0; this.spawn(4, x, y + 1, z, 0, 0, vz, .34, .4, 1.9, 3, 1.7, .45); this.spawn(0, x, y + 1, z, 0, 0, vz, .22, 1.0, 1.8, 4.6, 2.6, .7);
    for (let i = 0; i < 26; i++) { const a = R() * 6.283, e = R() * 1.8 - .7, v = 3 + R() * 5; this.spawn(1, x + Math.cos(a) * .6, y + 1 + e * .5, z + Math.sin(a) * .6, Math.cos(a) * v, Math.sin(e) * v + 1.5, Math.sin(a) * v * .7 + vz * .8, .3 + R() * .35, .013, .004, 17, 9.5, 2.4, 0, -9, 1.2); }
  }
  end() { const me = this.mesh, tf = this.ctx.boatFrame; this.geo.instanceCount = this.n; me.visible = this.n > 0; if (this.n) this.a0.needsUpdate = this.a1.needsUpdate = this.a2.needsUpdate = true; me.matrix.copy(tf.matrix); me.matrixWorldNeedsUpdate = true; }
}
