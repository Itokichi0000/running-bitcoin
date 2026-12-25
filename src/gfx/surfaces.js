// Procedural surface library, baked on the GPU into two texture arrays at load time.
// Owner: "surfaces" module. Every layer must TILE seamlessly (uv 0..1).
import * as THREE from 'three';
import { fsMaterial, fsPass } from './fs.js';
import { G } from './uniforms.js';
import { GLSL_COMMON } from './glsl.js';
import { NUM_SURF_LAYERS } from './surf_ids.js';

const LIB = /* glsl */`
float ph(vec2 i, vec2 per){ return hash12(mod(i,per)+.5); }
float pn(vec2 p, vec2 per){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ph(i,per),ph(i+vec2(1,0),per),f.x),mix(ph(i+vec2(0,1),per),ph(i+vec2(1,1),per),f.x),f.y); }
float pfbm(vec2 uv, float per){ float a=.5,s=0.; for(int k=0;k<6;k++){ s+=a*pn(uv*per+float(k)*vec2(0.),vec2(per)); per*=2.; a*=.5; } return s; }
void brick(vec2 uv, vec2 n, float mortar, out vec2 id, out float m, out vec2 f){ vec2 p=uv*n; float row=floor(p.y); p.x+=.5*mod(row,2.); id=vec2(mod(floor(p.x),n.x),row); f=fract(p); vec2 d=min(f,1.-f)/n; m=smoothstep(mortar*.6,mortar,min(d.x,d.y)); }
// h height 0..1, alb sRGB, r roughness, ao
void surfaceFn(int id, vec2 uv, out vec3 alb, out float h, out float r, out float ao){
  float n = pfbm(uv, 4.), n2 = pfbm(uv+.37, 16.), n3 = pfbm(uv+.71, 64.);
  alb = vec3(.8); h=.5; r=.7; ao=1.;
  if (id==0) { alb=vec3(1.); r=.6; }
  else if (id<=4) { vec2 bi,f; float m; brick(uv, vec2(8.,24.), .0032, bi, m, f); float v=hash12(bi+3.7);
    vec3 c = id==1?vec3(.55,.25,.19):id==2?vec3(.4,.24,.18):id==3?vec3(.72,.58,.42):vec3(.8,.77,.72);
    c *= .75+.5*v; c = mix(c, c*vec3(.6,.55,.55), step(.86,v)); c*= .8+.4*n2; vec3 mo=vec3(.6,.56,.5)*(.7+.5*n);
    alb=mix(mo,c,m); h=m*.7+n3*.2; r=mix(.95,.82,m); ao=mix(.55,1.,m); alb*=.82+.36*n; }
  else if (id==5||id==9) { vec2 bi,f; float m; brick(uv, id==5?vec2(2.,4.):vec2(3.,6.), .004, bi, m, f); float v=hash12(bi);
    alb=(id==5?vec3(.78,.71,.6):vec3(.56,.53,.48))*(.85+.25*v)*(.75+.5*n); h=m*.6+n2*(id==5?.12:.5); r=.85; ao=mix(.5,1.,m); }
  else if (id==12) { alb=vec3(.2,.2,.21)*(.7+.5*n3)*(.8+.4*n); h=n3*.5; r=.82-.3*smoothstep(.45,.7,n); }
  else if (id==13) { vec2 f=fract(uv*2.); vec2 d=min(f,1.-f); float m=smoothstep(.006,.012,min(d.x,d.y)); alb=vec3(.62,.6,.57)*(.8+.35*n)*mix(.5,1.,m); h=m*.5+n3*.1; r=.85; ao=mix(.6,1.,m); }
  else if (id==14) { alb=vec3(.42,.39,.36)*(.4+1.*n3); h=n3; r=.95; ao=.4+.8*n3; }
  else if (id==15||id==16) { float g=pn(uv*vec2(60.,4.),vec2(60.,4.))*.6+n3*.4; alb=vec3(.33,.25,.19)*(.6+.7*g); h=g; r=.88; }
  else if (id==18||id==20) { float g=pn(uv*vec2(256.,2.),vec2(256.,2.)); alb=vec3(.72,.73,.75)*(.9+.14*g); h=.5; r=.24+.12*n+.08*g; }
  else if (id==19) { float s=.5+.5*sin(uv.y*6.2831853*10.); alb=vec3(.74,.75,.77); h=s; r=.26+.1*n; ao=.6+.4*s; }
  else if (id==25) { float s=smoothstep(.3,.5,abs(fract(uv.y*12.)-.5)); alb=mix(vec3(.03),vec3(.3),s); h=s; r=.5; ao=mix(.15,1.,s); }
  else if (id==28) { alb=vec3(1.,.76,.33); r=.22+.15*n; }
  else { alb=vec3(.78)*(.8+.4*n); h=n2; r=.6+.3*n; }
}
`;
export function bakeSurfaces(renderer, size = 512) {
  const opt = { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping };
  const mk = () => { const t = new THREE.WebGLArrayRenderTarget(size, size, NUM_SURF_LAYERS, opt); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; t.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
  const A = mk(), N = mk(); const u = { uId: { value: 0 }, uSize: { value: size } };
  const mA = fsMaterial(GLSL_COMMON + LIB + /* glsl */`uniform int uId; out vec4 o; void main(){ vec3 a; float h,r,ao; surfaceFn(uId, vUv, a, h, r, ao); o=vec4(clamp(a,0.,1.),h); }`, u);
  const mN = fsMaterial(GLSL_COMMON + LIB + /* glsl */`uniform int uId; uniform float uSize; out vec4 o; void main(){ vec3 a; float h,r,ao,hx,hy,t; float e=1./uSize;
    surfaceFn(uId, vUv, a, h, r, ao); vec3 b; surfaceFn(uId, fract(vUv+vec2(e,0.)), b, hx, t, t); surfaceFn(uId, fract(vUv+vec2(0.,e)), b, hy, t, t);
    vec3 n = normalize(vec3((h-hx)*2.2,(h-hy)*2.2,1.)); o=vec4(n.xy*.5+.5, clamp(r,0.,1.), clamp(ao,0.,1.)); }`, u);
  for (let i = 0; i < NUM_SURF_LAYERS; i++) {
    u.uId.value = i;
    // mipmaps are generated once, together with the last layer
    A.texture.generateMipmaps = N.texture.generateMipmaps = i === NUM_SURF_LAYERS - 1;
    fsPass(renderer, mA, A, i); fsPass(renderer, mN, N, i);
  }
  renderer.setRenderTarget(null); mA.dispose(); mN.dispose();
  G.uSurfA.value = A.texture; G.uSurfN.value = N.texture;
}
