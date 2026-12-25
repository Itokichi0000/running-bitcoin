// Thin ropes of the bridge as camera-facing ribbons in the FX pass: analytic coverage (never thinner than one pixel, they fade instead),
// so suspenders and stays neither break up into dots nor crawl. Width also grows a little with the motion of the frame (short shutter, so that ropes stay ropes).
import * as THREE from 'three';
import { GLSL_COMMON, GLSL_ENV } from '../gfx/glsl.js';
import { GLSL_AIR } from '../gfx/pipeline_glsl.js';
import { LOOP } from '../config.js';
import { mod } from '../util.js';

// list: [ [ax,ay,S0], [bx,by,S1], radius, brightness, segments ]; S = ring position. s0/s1: range of the whole set
export function buildWires(ctx, list, s0, s1, { ahead = 560, behind = 24 } = {}) {
  let n = 0; for (const w of list) n += w[4]; const P = new Float32Array(n * 12), D = new Float32Array(n * 12), A = new Float32Array(n * 12), I = new Uint32Array(n * 6); let v = 0, k = 0;
  for (const [a, b, r, br, seg] of list) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = -(b[2] - a[2]), L = Math.hypot(dx, dy, dz);
    for (let i = 0; i < seg; i++) { const at = t => [a[0] + dx * t, a[1] + dy * t, -(a[2] - s0) + dz * t]; const p = at(i / seg), q = at((i + 1) / seg);
      for (const [e, sd] of [[p, -1], [p, 1], [q, 1], [q, -1]]) { P.set(e, v * 3); D.set([dx / L, dy / L, dz / L], v * 3); A.set([sd, r, br], v * 3); v++; } I.set([v - 4, v - 3, v - 2, v - 4, v - 2, v - 1], k); k += 6; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(D, 3)); g.setAttribute('aW', new THREE.BufferAttribute(A, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
  const m = new THREE.ShaderMaterial({ name: 'bridge-wires', glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...ctx.pipeline.airUniforms, uVP: ctx.G.uVP, uPrevVP: ctx.G.uPrevVP, uDt: ctx.G.uDt, uRes: ctx.G.uRes },
    vertexShader: /* glsl */`in vec3 aDir, aW; uniform mat4 uVP, uPrevVP; uniform vec2 uRes; uniform float uDt; out vec3 vP; out vec3 vK; flat out vec3 vD; out float vB;
      void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; float w=dot(p-cameraPosition, vec3(-viewMatrix[0].z,-viewMatrix[1].z,-viewMatrix[2].z)), z=max(w,.35), px=z/(projectionMatrix[1][1]*uRes.y*.5);   // px = metres per pixel
        float mb=0.; if(w>.5){ vec4 c=uVP*vec4(p,1.), q=uPrevVP*vec4(p,1.), e=uVP*vec4(p+aDir*.4,1.); if(q.w>.3&&e.w>.3){ vec2 s=c.xy/c.w, d=normalize((e.xy/e.w-s)*uRes+1e-6), mv=(s-q.xy/q.w)*uRes*.5; mb=min(abs(dot(mv,vec2(-d.y,d.x)))*min(.0030/max(uDt,.004),.36),uRes.y*.0032); } }
        float r=aW.y/px, H=max(r,.70)+mb*.5; vec3 sd=normalize(cross(aDir,p-cameraPosition)); p+=sd*(aW.x*(H+.75)*px);
        vK=vec3(aW.x*(H+.75), H, r); vB=aW.z; vD=aDir; vP=p; gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.)); }`,
    fragmentShader: GLSL_COMMON + GLSL_ENV + 'uniform vec3 uCam, uSunDir, uSunColor;' + GLSL_AIR + /* glsl */`in vec3 vP; in vec3 vK; flat in vec3 vD; in float vB; out vec4 o;
      void main(){ float d=abs(vK.x), a=saturate(vK.y+.5-d)*pow(min(1.,vK.z/vK.y),.80); if(a<.004) discard; vec3 I=vP-uCam; float L=length(I); I/=L;
        vec3 sd=normalize(cross(vD,I)), f=normalize(cross(sd,vD)); if(dot(f,I)>0.) f=-f; float t=clamp(vK.x/vK.y,-.96,.96); ZoneInfo z=zoneAt(vP.z); vec3 c=vec3(0.);
        for(int i=0;i<2;i++){ float q=vK.z>1.5&&vK.y<vK.z*1.3?t:(i==0?-.55:.55); vec3 N=normalize(sd*q+f*sqrt(1.-q*q)), H=normalize(uSunDir-I); c+=.5*(vec3(.24,.245,.25)*vB*(uSunColor*max(dot(N,uSunDir),0.)/PI+envDiff(N,z))+uSunColor*pow(max(dot(N,H),0.),40.)*.05*vB); }
        float T; vec3 h=air(uCam,I,L,false,T); o=vec4(c*T+h,a); }` });
  const me = new THREE.Mesh(g, m); me.name = 'bridge-wires'; me.frustumCulled = false; me.matrixAutoUpdate = false; me.visible = false; me.renderOrder = -5; ctx.fxScene.add(me);
  return { mesh: me, update() { const cam = ctx.camera, S = mod(-cam.position.z, LOOP), d = mod(s0 - S + (s1 - s0) + behind, LOOP) - (s1 - s0) - behind; me.visible = d < ahead; if (!me.visible) return;
    const z = cam.position.z - d; if (me.position.z !== z) { me.position.z = z; me.updateMatrix(); me.matrixWorld.copy(me.matrix); } } };
}
