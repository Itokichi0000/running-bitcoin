// ---------------------------------------------------------------------------
// Procedural surface library, baked on the GPU into two texture arrays at load.
//   uSurfA : albedo.rgb (gamma, see toLin) + a = height 0..1  (paint coverage for the painted layers, see SURF_PAINT in surf_ids.js)
//   uSurfN : normal.xy (derived from the height field in real metres), roughness, ambient occlusion
// Bake = noise atlas (2 passes) -> per layer: material (albedo, height in metres, roughness, ao) -> normals -> every mip level.
// Mips are filtered from half-float sources: albedo in linear light, and the normal variance that a mip loses is
// turned into roughness (Toksvig/LEAN style), so a tile roof or brushed steel keeps its look at 60 m instead of sparkling.
// Every layer TILES seamlessly (uv 0..1); a tile may be longer one way than the other (SURF_SCALE = metres along u, v; uSc in the bake). Owner: "surfaces" module.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { fsMaterial, fsPass } from './fs.js';
import { G } from './uniforms.js';
import { GLSL_COMMON } from './glsl.js';
import { NUM_SURF_LAYERS, SURF_SCALE, SURF_RELIEF } from './surf_ids.js';
import { SURF_LIB, SURF_GROUPS, SURF_GROUP_OF } from './surfaces_lib.js';

const NOISE = /* glsl */`
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; uniform float uSize;
vec2 gr(vec2 i, vec2 per, float s){ float a = 6.2831853*hash12(mod(i,per)+s); return vec2(cos(a),sin(a)); }
float gn(vec2 p, vec2 per, float s){ vec2 i=floor(p), f=p-i; vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(dot(gr(i,per,s),f), dot(gr(i+vec2(1,0),per,s),f-vec2(1,0)),u.x), mix(dot(gr(i+vec2(0,1),per,s),f-vec2(0,1)), dot(gr(i+vec2(1,1),per,s),f-vec2(1,1)),u.x), u.y)*1.5; }
float fb(vec2 uv, vec2 per, int oct, float s){ float a=.5, r=0.; for(int k=0;k<8;k++){ if(k>=oct || per.x*2.>uSize) break; r+=a*gn(uv*per,per,s+float(k)*17.3); per*=2.; a*=.5; } return r; }
// F2-F1 distance to the nearest cell border (0 on the border)
float edge(vec2 uv, float per, float s){ vec2 p=uv*per, i=floor(p), f=p-i; vec2 mr,mg; float md=8.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 r=g+hash22(mod(i+g,per)+s)-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;} }
  md=8.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 g=mg+vec2(x,y); vec2 r=g+hash22(mod(i+g,per)+s)-f; vec2 e=r-mr; if(dot(e,e)>1e-5) md=min(md,dot(.5*(mr+r),normalize(e))); } return md; }
void main(){ vec2 uv=vUv;
  float c1=fb(uv,vec2(3),8,3.), c2=fb(uv,vec2(5),7,41.), m=fb(uv,vec2(22),5,87.), g=gn(uv*96.,vec2(96),5.)*.5+gn(uv*192.,vec2(192),9.)*.6+(hash12(floor(uv*uSize))-.5)*.35;
  oA=vec4(c1*.95+.5, c2*.95+.5, m*1.05+.5, g*.75+.5);
  vec2 w=vec2(c2,m)*.05+vec2(m,c1)*.02;
  float s=gn(uv*vec2(48,3),vec2(48,3),11.)*.5+gn(uv*vec2(110,5),vec2(110,5),12.)*.35+gn(uv*vec2(21,2),vec2(21,2),13.)*.5;
  float b=gn(uv*vec2(250,2),vec2(250,2),21.)*.45+gn(uv*vec2(140,3),vec2(140,3),22.)*.4+gn(uv*vec2(64,2),vec2(64,2),23.)*.35+gn(uv*vec2(190,9),vec2(190,9),24.)*.3;
  oB=vec4(edge(uv+w,5.,3.), edge(uv+w*.6,13.,9.), s*.8+.5, b*.9+.5); }
`;

const MATERIAL = /* glsl */`
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ Mat m; m.c=m.u=vec3(.8); m.h=0.; m.r=.6; m.ao=1.; m.t=1.; material(uId, vUv, m);
  vec3 c = uId==32 ? clamp(m.c,0.,1.) : toLin(clamp(m.c,0.,1.));
  if (m.t<1. && uId!=32) c = (c*m.t*.22+toLin(clamp(m.u,0.,1.))*(1.-m.t))/(m.t*.22+1.-m.t);   // the shader returns c*(tint*t+1-t): exact for a mid-dark tint, close for the others
  o0 = vec4(c, m.h); o1 = vec4(clamp(m.r,.05,1.), clamp(m.ao,0.,1.), m.t, 0.); }
`;

// normal from height (metres), cavity AO from the height mips
const NORMAL = /* glsl */`
uniform sampler2D tS0, tS1; uniform float uSize, uCav; uniform vec2 uSc; out vec4 o;
float H(ivec2 p){ int n=int(uSize); return texelFetch(tS0, ivec2((p.x+n)%n,(p.y+n)%n), 0).a; }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec2 px=uSc/uSize;
  float hx=(H(p+ivec2(1,0))-H(p-ivec2(1,0)))*.5+(H(p+ivec2(1,1))-H(p+ivec2(-1,1))+H(p+ivec2(1,-1))-H(p+ivec2(-1,-1)))*.25;
  float hy=(H(p+ivec2(0,1))-H(p-ivec2(0,1)))*.5+(H(p+ivec2(1,1))-H(p+ivec2(1,-1))+H(p+ivec2(-1,1))-H(p+ivec2(-1,-1)))*.25;
  vec2 g=-vec2(hx,hy)/(2.*px); vec2 n=g/sqrt(1.+dot(g,g)); float h=H(p);
  float cav=max(0.,textureLod(tS0,vUv,2.).a-h)+max(0.,textureLod(tS0,vUv,3.5).a-h)*.8;
  vec4 s=texelFetch(tS1,p,0); o=vec4(n, dot(n,n), s.g*exp(-cav*uCav)); }
`;
const OUT_A = /* glsl */`uniform sampler2D tS0, tS1; uniform float uLod, uHmin, uHmax; uniform int uId, uPaint; out vec4 o;
vec3 toG(vec3 c){ return clamp(1.055*pow(max(c,0.),vec3(.41666))-.055,0.,1.); }
void main(){ vec4 a=textureLod(tS0,vUv,uLod); float t=textureLod(tS1,vUv,uLod).b;
  o=vec4(uId==32?a.rgb:toG(a.rgb), uPaint==1||uId==32 ? t : clamp((a.a-uHmin)/max(uHmax-uHmin,1e-5),0.,1.)); }`;
const OUT_N = /* glsl */`uniform sampler2D tS1, tN; uniform float uLod; out vec4 o;
void main(){ vec4 n=textureLod(tN,vUv,uLod); float r=textureLod(tS1,vUv,uLod).r;
  float var=max(n.z-dot(n.xy,n.xy),0.); float a=r*r; r=sqrt(sqrt(clamp(a*a+min(var*1.4,.2),0.,1.))); o=vec4(n.xy*.5+.5, r, n.w); }`;

// two steps: the constructor-like part makes the shaders (main.js hands them to the driver at once), bake() draws
export function bakeSurfaces(renderer, size = 512) {
  const T = THREE, half = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping };
  const opt = { type: T.UnsignedByteType, format: T.RGBAFormat, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false };
  const mk = () => { const t = new T.WebGLArrayRenderTarget(size, size, NUM_SURF_LAYERS, opt); t.texture.wrapS = t.texture.wrapT = T.RepeatWrapping; t.texture.anisotropy = Math.min(size >= 768 ? 16 : 8, renderer.capabilities.getMaxAnisotropy()); return t; };       // the tiers with large layers have the card for it: paving and decks are always seen at a flat angle
  const A = mk(), N = mk(), noise = new T.WebGLRenderTarget(size, size, { ...half, count: 2 }), src = new T.WebGLRenderTarget(size, size, { ...half, count: 2 }), nrm = new T.WebGLRenderTarget(size, size, half);
  const v = value => ({ value }), uId = v(0), uSize = v(size), uSc = v(new T.Vector2(1, 1)), uLod = v(0), [n0, n1] = noise.textures, [s0, s1] = src.textures;
  const mNoise = fsMaterial(GLSL_COMMON + NOISE, { uSize });
  const mMat = Array.from({ length: SURF_GROUPS }, (_, g) => fsMaterial(`#define GROUP ${g}\n` + GLSL_COMMON + SURF_LIB + MATERIAL, { uId, uSize, uSc, tNA: v(n0), tNB: v(n1) }));
  const mNrm = fsMaterial(NORMAL, { uSize, uSc, uCav: v(90), tS0: v(s0), tS1: v(s1) });
  const mA = fsMaterial(OUT_A, { uId, uLod, uHmin: v(0), uHmax: v(1), uPaint: v(0), tS0: v(s0), tS1: v(s1) });
  const mN = fsMaterial(OUT_N, { uLod, tS1: v(s1), tN: v(nrm.texture) });
  const all = [mNoise, ...mMat, mNrm, mA, mN];
  const bake = () => { fsPass(renderer, mNoise, noise);
  // allocate every mip level of both arrays once (contents are overwritten below)
  A.texture.generateMipmaps = N.texture.generateMipmaps = true; fsPass(renderer, mA, A, 0); fsPass(renderer, mN, N, 0); A.texture.generateMipmaps = N.texture.generateMipmaps = false;
  if (size >= 768 && G.uSignTex.value?.image) G.uSignTex.value.anisotropy = A.texture.anisotropy;       // signs beside the canal are seen from the side as well
  const levels = Math.floor(Math.log2(size)) + 1;
  for (let i = 0; i < NUM_SURF_LAYERS; i++) {
    uId.value = i; uSc.value.fromArray(SURF_SCALE[i]); const [lo, hi, cav, paint] = SURF_RELIEF[i] ?? [0, 1, 0, 0];
    mA.uniforms.uHmin.value = lo; mA.uniforms.uHmax.value = hi; mA.uniforms.uPaint.value = paint; mNrm.uniforms.uCav.value = cav;
    fsPass(renderer, mMat[SURF_GROUP_OF(i)], src); fsPass(renderer, mNrm, nrm);
    for (let l = 0; l < levels; l++) { const s = size >> l; uLod.value = l; A.viewport.set(0, 0, s, s); N.viewport.set(0, 0, s, s); fsPass(renderer, mA, A, i, l); fsPass(renderer, mN, N, i, l); }
  }
  renderer.setRenderTarget(null); for (const m of all) m.dispose(); for (const t of [noise, src, nrm]) t.dispose();
  A.viewport.set(0, 0, size, size); N.viewport.set(0, 0, size, size);
  G.uSurfA.value = A.texture; G.uSurfN.value = N.texture; };
  return { materials: all, bake };
}
