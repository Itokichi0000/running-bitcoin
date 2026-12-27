// Clouds one flies over: light goes in on the sun's side and comes out soft on the other, the edges against the sun burn, the valleys fill with the blue of the sky.   vK: height 0..1 | hollow .. dome 0..1
import * as THREE from 'three';
export const cloudMat = (ctx, name = 'cloud-sea', { night = 0, soft = night ? .30 : 1 } = {}) => ctx.mats.make({ name, side: THREE.DoubleSide, defines: { SURF_LITE: 1 }, uniforms: { uNightC: { value: night }, uSoft: { value: soft } }, vertexPars: 'out vec3 vK;', vertexDeform: 'vK = aMat.yzw/255.;', fragmentPars: 'in vec3 vK; uniform float uNightC, uSoft;', surf: /* glsl */`
  float fp = max(length(gPx),length(gPy)), dist = length(vRel); vec3 P = vWPos+vec3(uTime*.10,0.,-uTime*.22); vec2 q = P.xz+P.y*vec2(.7,-.5);
  vec2 w = vec2(vnoise(q*.11),vnoise(q*.11+41.))-.5; q += w*5.; float e = .35, k1 = 1.-smoothstep(1.,4.,fp), k2 = 1.-smoothstep(.35,1.4,fp), k3 = 1.-smoothstep(.10,.5,fp);
  // round heads with sharp creases between them: |2n-1|, three sizes, the slope by hand
  #define HEAD(f,o,A,G) float A; vec2 G; { vec2 u = q*f+o; float n0 = 2.*vnoise(u)-1., nx = 2.*vnoise(u+vec2(.22,0.))-1., ny = 2.*vnoise(u+vec2(0.,.22))-1.; A = abs(n0); G = vec2(abs(nx)-A,abs(ny)-A)*4.5; }
  HEAD(.20,3.,a,g1) HEAD(.52,17.,b,g2) HEAD(1.35,29.,c,g3) float d = vnoise(q*3.6+P.y);
  s.N = normalize(Ng-(vec3(g1.x,0.,g1.y)*.20*k1+vec3(g2.x,0.,g2.y)*.20*k2+vec3(g3.x,0.,g3.y)*.13*k3)*uSoft);
  float fold = saturate(.30*pow(1.-a,3.)*k1+.34*pow(1.-b,3.)*k2+.26*pow(1.-c,3.)*k3+.10*(d-.5)*k3), hollow = smoothstep(.55,.1,vK.y); float nl = dot(s.N,uSunDir), wrap = pow(saturate(nl*.55+.45),1.6), nv = saturate(dot(s.N,V)), fw = saturate(dot(-V,uSunDir));
  s.albedo = vec3(.80,.82,.86)*(1.-.40*fold); s.rough = 1.; s.f0 = 0.; s.specOcc = 0.; s.ao *= (1.-.50*fold)*(1.-.50*hollow);
  float thin = pow(1.-nv,2.2)*(.35+.65*a); s.emissive = uSunColor*(vec3(.060,.062,.066)*wrap*(1.-.5*fold)+vec3(.030,.030,.032)*saturate(-nl*.6+.3)+vec3(.20,.185,.165)*thin*pow(fw,3.)+vec3(.05)*pow(fw,8.));
  s.albedo = mix(s.albedo, vec3(.70,.76,.88), hollow*.35*(1.-uNightC));
  if (uNightC > .5) { float bill = smoothstep(-.6,.9,s.N.y), rim = pow(1.-nv,3.); s.N = normalize(mix(s.N,vec3(0.,1.,0.),.55)); s.albedo = vec3(.50,.56,.74)*(1.-.25*fold); s.emissive = mix(vec3(.010,.011,.034),vec3(.040,.052,.125),bill)*(1.-.35*fold)+uSunColor*(.16*rim*(.4+pow(fw,2.))+.05*wrap)+vec3(.62,.34,.16)*vK.z*vK.z*(.35+.65*rim+.3*bill); }` });
