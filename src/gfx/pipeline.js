// ---------------------------------------------------------------------------
// Frame pipeline
//   shadows -> opaque MRT (HDR colour+ambient ratio | normal/rough/refl | motion) + depth
//   -> combine (AO, SSR, fog/volumetrics) -> transparent FX -> TAA -> motion blur -> bloom -> grade
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { G } from './uniforms.js';
import { fsMaterial, fsPass } from './fs.js';
import { GLSL_COMMON, GLSL_ENV, GLSL_SHADOW, GLSL_SKY } from './glsl.js';

const HALF = THREE.HalfFloatType;
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: HALF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export class Pipeline {
  constructor(renderer, quality) {
    this.renderer = renderer; this.q = quality; this.w = this.h = 0; this.frame = 0; this.reset = true;
    this.pp = { exposure: 1, focus: 0, blur: 1, flash: 0, tint: new THREE.Color(1, 1, 1) };   // gameplay-driven post params
    this.jitter = new THREE.Vector2(); this.invVP = { value: new THREE.Matrix4() }; this.camPos = { value: new THREE.Vector3() };
    const pars = GLSL_COMMON + GLSL_ENV + GLSL_SHADOW + GLSL_SKY + `uniform vec3 uSunDir,uSunColor; uniform vec3 uCam; uniform mat4 uInvVP; uniform vec2 uRes;
      vec3 worldPos(vec2 uv, float d){ vec4 p = uInvVP*vec4(uv*2.-1., d*2.-1., 1.); return p.xyz/p.w; }`;
    const T = () => ({ value: null });
    const shared = { uCam: this.camPos, uInvVP: this.invVP, uRes: G.uRes, uSunDir: G.uSunDir, uSunColor: G.uSunColor, uShadowMap: G.uShadowMap, uShadowM: G.uShadowM, uShadowTexel: G.uShadowTexel, uShadowOn: G.uShadowOn, uFrame: G.uFrame, uEnvTex: G.uEnvTex, uEnvInt: G.uEnvInt, uZoneLUT: G.uZoneLUT, uLoop: G.uLoop, uSkyTex: G.uSkyTex };
    this.mCombine = fsMaterial(pars + /* glsl */`uniform sampler2D tC,tN,tD; out vec4 o;
      void main(){ vec4 c=texture(tC,vUv); float d=texture(tD,vUv).r; vec3 col=c.rgb;
        if (d<1.){ vec3 wp=worldPos(vUv,d); vec3 v=wp-uCam; float dist=length(v); vec3 dir=v/dist; ZoneInfo z=zoneAt(uCam.z-min(dist,80.)*.5);
          float f=1.-exp(-pow(dist*.0021,1.25)*z.fog); float mu=dot(dir,uSunDir); vec3 fc=skyColor(normalize(vec3(dir.x,max(dir.y,.0)+.05,dir.z)))*.75; if(z.indoorW>0.) { fc=envDiff(vec3(0,1,0),z); }
          col=mix(col,fc,f); }
        o=vec4(col,1.); }`, { ...shared, tC: T(), tN: T(), tD: T() });
    this.mTAA = fsMaterial(pars + /* glsl */`uniform sampler2D tC,tH,tD,tV; uniform mat4 uPrevVP; uniform float uReset; out vec4 o;
      vec3 y(vec3 c){ c/=1.+luma(c); return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0,-.5)),dot(c,vec3(-.25,.5,-.25))); } vec3 iy(vec3 c){ vec3 r=vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); return r/max(1.-luma(r),1e-3); }
      vec3 hist(vec2 uv){ vec2 s=uRes, p=uv*s-.5, f=fract(p), i=floor(p)+.5; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,o12=w2/w12; vec2 a=(i-1.)/s,b=(i+o12)/s,c=(i+2.)/s;
        vec4 r=vec4(0); r+=vec4(texture(tH,vec2(b.x,a.y)).rgb,1.)*w12.x*w0.y; r+=vec4(texture(tH,vec2(a.x,b.y)).rgb,1.)*w0.x*w12.y; r+=vec4(texture(tH,b).rgb,1.)*w12.x*w12.y; r+=vec4(texture(tH,vec2(c.x,b.y)).rgb,1.)*w3.x*w12.y; r+=vec4(texture(tH,vec2(b.x,c.y)).rgb,1.)*w12.x*w3.y; return max(r.rgb/r.a,0.); }
      void main(){ vec2 px=1./uRes; float dm=1.; vec2 bo=vec2(0); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 q=vec2(i,j)*px; float d=texture(tD,vUv+q).r; if(d<dm){dm=d;bo=q;} }
        vec3 wp=worldPos(vUv+bo,dm); vec3 mv=dm<1.?texture(tV,vUv+bo).xyz:vec3(0); vec4 pc=uPrevVP*vec4(wp-mv,1.); vec2 vel=(vUv+bo)-(pc.xy/pc.w*.5+.5); vec2 hu=vUv-vel;
        vec3 c=y(texture(tC,vUv).rgb), m1=vec3(0), m2=vec3(0); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec3 s=y(texture(tC,vUv+vec2(i,j)*px).rgb); m1+=s; m2+=s*s; } m1/=9.; vec3 sg=sqrt(max(m2/9.-m1*m1,0.));
        float bl=.08; if(uReset>.5||any(lessThan(hu,vec2(0)))||any(greaterThan(hu,vec2(1)))){ o=vec4(iy(c),1.); return; }
        vec3 h=y(hist(hu)); vec3 lo=m1-sg*1.25, hi=m1+sg*1.25; h=clamp(h,lo,hi); bl=mix(bl,.2,saturate(length(vel*uRes)*.02)); o=vec4(max(iy(mix(h,c,bl)),0.),1.); }`, { ...shared, tC: T(), tH: T(), tD: T(), tV: T(), uPrevVP: G.uPrevVP, uReset: { value: 1 } });
    this.mFinal = fsMaterial(GLSL_COMMON + /* glsl */`uniform sampler2D tC,tB; uniform vec2 uRes; uniform float uExp,uTime,uFlash; out vec4 o;
      vec3 agx(vec3 v){ const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
        v=m*max(v,1e-10); v=clamp((log2(v)+12.47393)/16.5,0.,1.); vec3 x2=v*v,x4=x2*x2; return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; }
      vec3 agxO(vec3 v){ const mat3 m=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return m*v; }
      void main(){ vec3 c=texture(tC,vUv).rgb; vec2 p=1./uRes; vec3 n=texture(tC,vUv+vec2(0,p.y)).rgb+texture(tC,vUv-vec2(0,p.y)).rgb+texture(tC,vUv+vec2(p.x,0)).rgb+texture(tC,vUv-vec2(p.x,0)).rgb; c=max(c+(c-n*.25)*.35,0.);
        c*=uExp; c=agx(c); float l=luma(c); c=pow(max(c,0.),vec3(1.12)); c=l+(c-l)*1.28; c=agxO(c); vec2 q=vUv-.5; c*=1.-dot(q,q)*.45; c+=(hash12(gl_FragCoord.xy+fract(uTime)*61.)-.5)/160.; o=vec4(clamp(c+uFlash,0.,1.),1.); }`, { tC: T(), tB: T(), uRes: G.uRes, uExp: { value: 1 }, uTime: G.uTime, uFlash: { value: 0 } });
  }
  setSize(w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (w === this.w && h === this.h) return; this.w = w; this.h = h; G.uRes.value.set(w, h);
    for (const k of ['gb', 'hdrFx', 'hdr', 'h0', 'h1']) this[k]?.dispose();
    const depth = new THREE.DepthTexture(w, h, THREE.FloatType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.gb = new THREE.WebGLRenderTarget(w, h, { count: 3, type: HALF, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: depth });
    this.gb.textures[0].minFilter = this.gb.textures[0].magFilter = THREE.LinearFilter;
    this.hdr = rt(w, h);
    // second framebuffer over the SAME colour texture, plus the scene depth: used to blend transparents after the combine pass
    this.hdrFx = rt(w, h, { depthTexture: depth, depthBuffer: true }); this.hdrFx.texture = this.hdr.texture;
    this.renderer.initRenderTarget(this.gb); this.renderer.initRenderTarget(this.hdr); this.renderer.initRenderTarget(this.hdrFx);
    this.h0 = rt(w, h); this.h1 = rt(w, h); this.reset = true;
  }
  // scene: opaque; fxScene: transparent/additive (no MRT outputs, plain HDR colour)
  render(scene, fxScene, camera, shadows) {
    const r = this.renderer, f = this.frame++; G.uFrame.value = f % 1024;
    camera.updateMatrixWorld(); camera.updateProjectionMatrix(); this.camPos.value.copy(camera.position);
    G.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const jx = halton(f % 16 + 1, 2) - .5, jy = halton(f % 16 + 1, 3) - .5; const P = camera.projectionMatrix.elements; P[8] += jx * 2 / this.w; P[9] += jy * 2 / this.h; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    this.invVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    if (shadows) shadows.render(scene, camera);
    r.setRenderTarget(this.gb); r.autoClear = false; r.clear(true, true, false); r.render(scene, camera);
    const c = this.mCombine.uniforms; c.tC.value = this.gb.textures[0]; c.tN.value = this.gb.textures[1]; c.tD.value = this.gb.depthTexture; fsPass(r, this.mCombine, this.hdr);
    if (fxScene.children.length) { r.setRenderTarget(this.hdrFx); r.render(fxScene, camera); }
    const t = this.mTAA.uniforms; t.tC.value = this.hdr.texture; t.tH.value = this.h0.texture; t.tD.value = this.gb.depthTexture; t.tV.value = this.gb.textures[2]; t.uReset.value = this.reset ? 1 : 0; fsPass(r, this.mTAA, this.h1); this.reset = false;
    [this.h0, this.h1] = [this.h1, this.h0];
    const u = this.mFinal.uniforms; u.tC.value = this.h0.texture; u.uExp.value = this.pp.exposure; u.uFlash.value = this.pp.flash; fsPass(r, this.mFinal, null);
    G.uPrevVP.value.copy(G.uVP.value);
  }
  shift(dz) { G.uPrevVP.value.multiply(new THREE.Matrix4().makeTranslation(0, 0, -dz)); }
}
