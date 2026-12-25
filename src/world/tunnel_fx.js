// Volumetric light shafts under the skylights of MEMPOOL CENTRAL + dust motes. Additive, lives in ctx.fxScene. (owner: tunnel)
import * as THREE from 'three';
import { G } from '../gfx/uniforms.js';
import { GLSL_COMMON } from '../gfx/glsl.js';
import { makeRng } from '../util.js';
import { HALL } from './tunnel_light.js';

const TOP = 16.72, BOT = 3.86, R = 3.1, SHEAR = .16;                          // shaft leans to the left on its way down (sun from the right)
export function hallFx(ctx, chunks, zOff) {
  const list = [], len = TOP - BOT;
  const geo = new THREE.CylinderGeometry(R, R, len, 28, 1, false); geo.translate(0, len / 2, 0); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * 1.02 - SHEAR * (len - p.getY(i))), p.setZ(i, p.getZ(i) * 1.02); }
  const mk = inside => new THREE.ShaderMaterial({ name: 'shaft', glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: !inside, side: inside ? THREE.BackSide : THREE.FrontSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uTime: G.uTime, uGain: { value: inside ? .55 : 1 } },
    vertexShader: 'out vec3 vW; flat out vec3 vC; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vC = modelMatrix[3].xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: GLSL_COMMON + /* glsl */`in vec3 vW; flat in vec3 vC; out vec4 o; uniform float uTime, uGain;
      void main(){ vec3 ro = cameraPosition-vC, rd = normalize(vW-cameraPosition); const float L = ${len.toFixed(3)}, K = ${SHEAR.toFixed(3)}, R = ${R.toFixed(3)};
        ro.x += K*(L-ro.y); rd.x -= K*rd.y;                                      // un-shear: the shaft becomes a vertical cylinder
        float a = dot(rd.xz,rd.xz), b = dot(ro.xz,rd.xz), c = dot(ro.xz,ro.xz)-R*R, h = b*b-a*c; if (h <= 0.) discard; h = sqrt(h);
        float t0 = (-b-h)/a, t1 = (-b+h)/a; float ya = (0.-ro.y)/rd.y, yb = (L-ro.y)/rd.y; t0 = max(max(t0,0.),min(ya,yb)); t1 = min(t1,max(ya,yb)); if (t1 <= t0) discard;
        float s = 0.; for (int i=0;i<5;i++){ float t = mix(t0,t1,(float(i)+.5)/5.); vec3 p = ro+rd*t; float r = length(p.xz)/R; float y = p.y/L; float edge = 1.-smoothstep(0.,1.,r); edge *= edge*1.35;
          float ray = .72+.5*vnoise(p.xz*2.1+7.)*(.6+.4*vnoise(vec2(p.y*.35-uTime*.12, p.x*.7+uTime*.05))); s += edge*ray*(.3+.7*y*y)*smoothstep(0.,.1,y); }
        float I = s/5.*(t1-t0)*.23; float nd = length(ro.xz); I *= .10+.90*smoothstep(6.,19.,nd);   // the shaft we are about to pass must not veil half the picture
        o = vec4(vec3(1.,.86,.66)*min(I,1.6)*uGain, 0.); }` });
  const out = mk(false), inn = mk(true);
  // motes: drifting specks, bright inside the beams
  const n = Math.round(260 * ctx.quality.density), rng = makeRng(33), P = new Float32Array(n * 3), D = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const beam = i % 3 < 2, a = rng() * 6.283, r = Math.sqrt(rng()) * (beam ? R * .95 : 9), y = rng.range(.6, len); P[i * 3] = Math.cos(a) * r - (beam ? SHEAR * (len - y) : 0); P[i * 3 + 1] = y; P[i * 3 + 2] = Math.sin(a) * r * (beam ? 1 : 1.6); D[i * 2] = beam ? 1 : .22; D[i * 2 + 1] = rng(); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); pg.setAttribute('aD', new THREE.BufferAttribute(D, 2)); pg.computeBoundingSphere(); pg.boundingSphere.radius += 3;
  const pm = new THREE.ShaderMaterial({ name: 'motes', glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: G.uTime, uRes: G.uRes },
    vertexShader: 'in vec2 aD; uniform float uTime; uniform vec2 uRes; out float vA; void main(){ float t = uTime*.35+aD.y*40.; vec3 p = position+vec3(sin(t*.7+aD.y*9.),sin(t*.45+aD.y*5.)*.8,cos(t*.6+aD.y*7.))*.5; vec4 v = viewMatrix*modelMatrix*vec4(p,1.); float d = -v.z; gl_Position = projectionMatrix*v; float s = (.014+.016*aD.y)*uRes.y/max(d,.5); gl_PointSize = clamp(s,1.,uRes.y*.012); vA = aD.x*min(s*s,1.)*smoothstep(1.2,3.,d)*(.6+.4*sin(t*3.)); }',
    fragmentShader: 'in float vA; out vec4 o; void main(){ float r = length(gl_PointCoord-.5)*2.; o = vec4(vec3(1.,.9,.72)*vA*.9*max(1.-r*r,0.), 0.); }' });
  // glow of the dust around every chandelier and skylight: soft camera-facing discs, one draw call for the whole hall
  const Q = []; for (let i = 0; i < 8; i++) { const z = -(i + .5) * HALL.BAY; for (const s of [-1, 1]) Q.push([s * HALL.CH_X, HALL.CH_Y, z, 6.0, .10], [s * HALL.CH_X, HALL.CH_Y, z, 2.6, .16]); } for (let i = 0; i < 4; i++) Q.push([0, HALL.CROWN - 1.2, -(i + .5) * 35, 5, .16]); Q.push([0, 7.5, -139, 12, .07]);   // last one: daylight and tube light in the mouth of COLD STORAGE
  const gg = new THREE.InstancedBufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); gg.setIndex([0, 1, 2, 0, 2, 3]); gg.instanceCount = Q.length; gg.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(Q.flatMap(q => q.slice(0, 4))), 4)); gg.setAttribute('aG', new THREE.InstancedBufferAttribute(new Float32Array(Q.map(q => q[4])), 1));
  const gm = new THREE.ShaderMaterial({ name: 'hall-glow', glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'in vec4 aP; in float aG; out vec2 vP; out float vG; void main(){ vec4 v = viewMatrix*modelMatrix*vec4(aP.xyz,1.); float d = -v.z; v.xyz *= 1.-min(1.4/max(d,2.),.5); vP = position.xy; vG = aG*smoothstep(1.5,9.,d); v.xy += position.xy*aP.w*(1.-min(1.4/max(d,2.),.5)); gl_Position = projectionMatrix*v; }',
    fragmentShader: 'in vec2 vP; in float vG; out vec4 o; void main(){ float r = dot(vP,vP); if (r >= 1.) discard; float k = 1.-r; o = vec4(vec3(1.,.78,.56)*vG*k*k*(.35+.65*exp(-r*5.)), 0.); }' });
  const glow = new THREE.Mesh(gg, gm); glow.frustumCulled = false; glow.renderOrder = 6; glow.visible = false; ctx.fxScene.add(glow);
  for (const c of chunks) { const m = new THREE.Mesh(geo, out), p = new THREE.Points(pg, pm); for (const o of [m, p]) { o.position.set(0, BOT, 0); o.visible = false; o.renderOrder = 5; ctx.fxScene.add(o); } list.push({ c, m, p }); }
  return () => { const cam = ctx.camera.position; const h = chunks.find(c => c.on); glow.visible = !!h; if (h) glow.position.z = h.z + h.s0 - HALL.S0; for (const { c, m, p } of list) { const on = c.on; m.visible = on; p.visible = on; if (!on) continue; const z = c.z + zOff; m.position.z = p.position.z = z; const dx = cam.x + SHEAR * (TOP - cam.y), dz = cam.z - z; m.material = dx * dx + dz * dz < (R + .6) ** 2 ? inn : out; if (Math.abs(dz) > 70) p.visible = false; } };
}
