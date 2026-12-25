// ---------------------------------------------------------------------------
// Sky. Baked on the GPU, once per preset, into
//   * a full panorama (mapping = GLSL_SKY)       -> fog, probes, water, everything that asks skyColor()
//   * a sharp inset of the part the game camera sees (az +-FRONT.az, el FRONT.el0..el1) -> dome only
// Clouds are real volumes: clusters of spheres (art directed below), smooth-unioned, displaced by a tiling Worley/value
// noise volume, sphere-traced and lit with a sun march + multiple-scattering approximation.
//
//   ctx.sky.preset                    current preset name ('golden' | 'dusk' | 'night')
//   ctx.sky.bake(name)                bake NOW (boot, loading screens)
//   ctx.sky.transition(name, cb)      bake `name` in small strips over the next 40 to 200 frames, then swap everything at once
//                                     (sun direction/colour, uNight, uEnvInt change at the swap: do it inside the tunnel)
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { fsMaterial, fsPass } from './fs.js';
import { G } from './uniforms.js';
import { GLSL_COMMON, GLSL_SKY } from './glsl.js';
import { SUN_AZIMUTH, SUN_ELEVATION } from '../config.js';
import { DEG, makeRng } from '../util.js';

const FRONT = { az: 58, el0: -2, el1: 33 };           // degrees covered by the inset
const NC = 13, NB = 11;                               // clusters x blobs

// --- presets -----------------------------------------------------------------
// All colours are linear HDR radiance. sun: irradiance on surfaces; cloudSun: radiance scale of lit cloud.
export const PRESETS = {
  golden: {
    az: SUN_AZIMUTH, el: SUN_ELEVATION, sun: [9.0, 6.75, 4.6], night: 0, env: 1.15, nd: 1, disk: 9, diskR: .0085, skyK: [17, .14, 13, .72],
    zen: [.023, .060, .124], mid: [.036, .104, .196], horS: [1.24, .79, .54], horA: [.37, .30, .285], glow: [1, .58, .33], glowK: [6, .40, .035], veil: [.42, .42, .50, .30],
    cloudSun: [2.0, 1.20, .62], ambT: [.090, .114, .162], ambB: [.092, .088, .100], cirrusS: [1.85, 1.10, .60], cirrusA: [.60, .52, .48], cirrus: 1, haze: [.53, .375, .29], hazeS: [1.30, .83, .56], stars: 0, city: [0, 0, 0],
  },
  dusk: {
    az: 27, el: 5.5, sun: [6.2, 2.25, .92], night: .72, env: 1.05, nd: .8, disk: 5, diskR: .0090, skyK: [6, .06, 6, .74],
    zen: [.022, .036, .125], mid: [.115, .10, .27], horS: [1.35, .47, .21], horA: [.26, .16, .29], glow: [1, .36, .13], glowK: [6, 1.5, .7],
    cloudSun: [2.6, .95, .42], ambT: [.10, .10, .22], ambB: [.20, .11, .14], cirrusS: [1.7, .62, .30], cirrusA: [.42, .20, .30], cirrus: 1.1, haze: [.62, .28, .26], stars: .25, city: [.10, .045, .02],
  },
  night: {
    az: -36, el: 31, sun: [.31, .40, .66], night: 1, env: 1.15, nd: 1, disk: 7, diskR: .0078, look: { local: .40, aeMax: 3.1, bloom: .06 },
    zen: [.0026, .0055, .0165], mid: [.0065, .0125, .034], horS: [.040, .034, .050], horA: [.046, .032, .036], glow: [.5, .7, 1], glowK: [.35, .10, .035],
    cloudSun: [.075, .095, .15], ambT: [.0075, .011, .024], ambB: [.105, .056, .026], cirrusS: [.05, .06, .09], cirrusA: [.022, .026, .042], cirrus: .7, haze: [.070, .043, .030], stars: 1, city: [.16, .078, .030],
  },
};

// --- cloud layout ------------------------------------------------------------
// az (deg, + = right), D distance km, base/top km, w half width km, tower 0..1 (narrow top), n noise scale
const CLOUDS = [
  { az: -12.5, D: 9.0, base: .16, top: 3.45, w: 1.7, t: .5, seed: 12 },  // hero: left of the vanishing point; its right edge ends at -4 deg, so that the axis itself looks into the blue
  { az: -23, D: 11.5, base: .35, top: 3.9, w: 1.7, t: .6, seed: 4 },  // the big one behind it
  { az: -3.6, D: 10.5, base: .15, top: 1.5, w: .95, t: .3, seed: 19 },  // its shoulder, comes down to the right
  { az: 6.5, D: 16, base: .12, top: 1.05, w: 1.8, t: .1, seed: 23 },    // low bank on the axis: the towers stand in front of blue, not in front of white
  { az: 15, D: 19, base: .1, top: 1.75, w: 2.4, t: .2, seed: 31 },
  { az: 28, D: 13, base: .1, top: 1.42, w: 2.2, t: .2, seed: 47 },     // bank under the sun, back-lit
  { az: 43, D: 12, base: .1, top: 2.15, w: 2.2, t: .45, seed: 58 },
  { az: -31, D: 15, base: 1.0, top: 3.7, w: 2.6, t: .45, seed: 63 },
  { az: -48, D: 11, base: .9, top: 3.4, w: 2.2, t: .6, seed: 71 },
  { az: 70, D: 12, base: .9, top: 3.0, w: 2.8, t: .4, seed: 85 },
  { az: -95, D: 10, base: .9, top: 4.0, w: 3.0, t: .5, seed: 92 },
  { az: 140, D: 11, base: .9, top: 3.4, w: 3.2, t: .5, seed: 104 },
  { az: -150, D: 12, base: .9, top: 4.2, w: 3.2, t: .5, seed: 117 },
];
function layoutClouds() {
  const blobs = [], bound = [], par = [];
  for (const c of CLOUDS) {
    const r = makeRng(c.seed), H = c.top - c.base, az = c.az * DEG, cx = Math.sin(az) * c.D, cz = -Math.cos(az) * c.D, rx = Math.cos(az), rz = Math.sin(az), L = [];
    const nT = Math.round(4 + c.t * 3);                                   // blobs in the tower(s), the rest spread the skirt
    for (let i = 0; i < NB; i++) {
      let u, y, R, d;
      if (i < nT) { const k = i / (nT - 1); R = c.w * (.62 - .30 * k * (.4 + c.t)) * r.range(.85, 1.12); R = Math.min(R, H * .5); y = c.base + R * .55 + (H - R * 1.45) * Math.pow(k, .9); u = r.range(-.32, .32) * c.w * (1 - .35 * k) + .12 * c.w * Math.sin(k * 5 + c.seed); d = r.range(-.25, .25) * c.w; }
      else { const k = (i - nT + .5) / (NB - nT), s = k * 2 - 1; R = c.w * r.range(.26, .46) * (1 - .35 * Math.abs(s)); R = Math.min(R, H * .42); u = s * c.w * 1.18; y = c.base + R * r.range(.35, .8) + H * r.range(0, .30) * (1 - Math.abs(s)); d = r.range(-.5, .4) * c.w; }
      L.push([cx + rx * u + rx * 0 - rz * -d, y, cz + rz * u - rx * d, R]);
    }
    let x0 = 0, y0 = 0, z0 = 0; for (const b of L) { x0 += b[0] / NB; y0 += b[1] / NB; z0 += b[2] / NB; } let R0 = 0; for (const b of L) R0 = Math.max(R0, Math.hypot(b[0] - x0, b[1] - y0, b[2] - z0) + b[3]);
    c._b = L; bound.push(new THREE.Vector4(x0, y0, z0, R0 * 1.06)); par.push(new THREE.Vector4(c.base, c.w / 1.6, r.range(0, 9), r.range(0, 9))); for (const b of L) blobs.push(new THREE.Vector4(...b));
  }
  return { blobs, bound, par };
}

const NOISE = /* glsl */`
uniform float uZ; out vec4 o;
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float wor(vec3 p, float F){ p*=F; vec3 i=floor(p), f=p-i; float m=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 r=g+h33(mod(i+g,F)+F*1.7)-f; m=min(m,dot(r,r)); } return 1.-min(sqrt(m),1.); }
float vn(vec3 p, float F){ p*=F; vec3 i=floor(p), f=p-i; f=f*f*(3.-2.*f); 
  #define H(a) hash13(mod(i+a,F)+F*3.1)
  return mix(mix(mix(H(vec3(0)),H(vec3(1,0,0)),f.x),mix(H(vec3(0,1,0)),H(vec3(1,1,0)),f.x),f.y),mix(mix(H(vec3(0,0,1)),H(vec3(1,0,1)),f.x),mix(H(vec3(0,1,1)),H(vec3(1,1,1)),f.x),f.y),f.z); }
void main(){ vec3 p=vec3(vUv,uZ);
  float a=wor(p,3.)*.62+wor(p,6.)*.26+wor(p,12.)*.12;       // big billows
  float b=wor(p,7.)*.62+wor(p,14.)*.38;                      // small cauliflower
  float c=vn(p,4.)*.5+vn(p,8.)*.27+vn(p,16.)*.15+vn(p,32.)*.08;
  o=vec4(a,b,c,1.); }`;

const SKY = /* glsl */`
precision highp sampler3D;
uniform vec3 uSunDir, uZen, uMid, uHorS, uHorA, uGlow, uGlowK, uCloudSun, uAmbT, uAmbB, uCirS, uCirA, uHaze, uHazeS, uCity; uniform vec4 uVeil;   // uVeil: thin high haze that greys the blue around the sun, w = strength
 uniform float uCirrus, uStars, uNd; uniform vec4 uSkyK;   // x: how fast the horizon glow gives way to blue on the sun side, y: cirrus threshold, z: haze height on the sun side, w: haze strength
uniform int uMode; uniform vec4 uFront;                       // 0 panorama, 1 inset (az half, el0, el1 rad)
uniform sampler3D uN3; uniform vec4 uBlob[${NC * NB}]; uniform vec4 uBound[${NC}]; uniform vec4 uPar[${NC}];
out vec4 o;
float hg(float c, float g){ float g2=g*g; return (1.-g2)/pow(1.+g2-2.*g*c,1.5); }
// clear air
vec3 clearSky(vec3 d, float mu){
  float y=max(d.y,0.); vec2 h=normalize(d.xz+1e-5); float sa=saturate(dot(h,normalize(uSunDir.xz))*.5+.5);
  vec3 hor=mix(uHorA,uHorS,pow(sa,2.6));
  float k=1.-exp(-y*mix(15.,uSkyK.x,pow(sa,7.))); vec3 c=mix(hor,uMid,k); c=mix(c,uZen,smoothstep(.12,1.05,y));
  float a=acos(clamp(mu,-1.,1.)); c=mix(c,uVeil.rgb,uVeil.w*exp(-a*a*13.)*smoothstep(-.02,.10,y)); c+=uGlow*(uGlowK.x*exp(-a*24.)+uGlowK.y*exp(-a*6.5)+uGlowK.z*exp(-a*2.1));
  c+=uCity*exp(-y*9.);
  return c;
}
float smin(float a, float b, float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
// signed distance to cloud c (km). lod 0: hull, 1: + billows, 2: + cauliflower
float cloudSD(vec3 p, int c, int lod){
  float d=1e3, w=uPar[c].y; for(int i=0;i<${NB};i++){ vec4 b=uBlob[c*${NB}+i]; d=smin(d, length(p-b.xyz)-b.w, .22*w); }
  vec3 q=p+uPar[c].z; float base=uPar[c].x;
  if (lod==0) return max(d-.17*w, base-p.y-.1);
  if (d>.55*w) return d-.17*w;
  vec4 n=textureLod(uN3, q*(.40/w), 0.); d-=(n.r-.30)*.92*w; 
  float hgt=saturate((p.y-base)/(.5*w));
  if (lod>1){ vec4 m=textureLod(uN3, q*(.95/w)+.31, 0.); d-=(m.g-.36)*.22*w*(.35+.65*hgt); float e=textureLod(uN3, q*(3.1/w)+.7, 0.).g; d-=(e-.4)*.035*w*(.3+.7*hgt); }
  return max(d, (base-p.y+(n.b-.5)*.25*w)*.9);
}
// one cumulus cluster, front to back
void cloud(int c, vec3 d, float mu, vec3 air, inout vec3 L, inout float T, float jit){
  vec4 B=uBound[c]; float b=dot(B.xyz,d), det=b*b-dot(B.xyz,B.xyz)+B.w*B.w; if(det<0.||b<0.) return; det=sqrt(det);
  float w=uPar[c].y, t=b-det, t1=b+det; const float SIG=15.; float st0=.034*w; t+=st0*jit; vec3 acc=vec3(0); float Tc=1., wd=0., ws=0.;
  float back=smoothstep(.80,.965,mu); float ph[4]; { float g=1.; for(int i=0;i<4;i++){ ph[i]=mix(hg(mu,.78*g), hg(mu,-.22*g), .42); g*=.62; } }
  for(int i=0;i<72;i++){
    if(t>t1||Tc<.015) break; vec3 p=d*t; float sd=cloudSD(p,c,2);
    if(sd>0.){ t+=max(sd*.62, st0*.55); continue; }
    // looking towards the sun: the water is not spread evenly. Where it is thin the light comes through in a wide band, where it is thick the edge is a hairline, and that breaks the even white outline of a paper cut-out
    float wet=mix(1., mix(.22,2.6,sq(smoothstep(.36,.64,textureLod(uN3,(p+uPar[c].w)*(.30/w),0.).b))), back);
    float den=smoothstep(0.,.055*w,-sd)*SIG/w; float st=st0*(1.+1.6*(1.-Tc)); 
    // sun march
    float tau=0., s=.028*w, ps=0.; for(int k=0;k<6;k++){ float m=ps+s*.5; float q=cloudSD(p+uSunDir*m,c,k<2?2:1); tau+=smoothstep(0.,.055*w,-q)*SIG/w*s; ps+=s; s*=1.95; if(tau>16.) break; } tau*=wet;
    float up=cloudSD(p+vec3(0,.16*w,0)-d*.05*w,c,1), up2=cloudSD(p+vec3(0,.05*w,0)-d*.012*w,c,2); float open=exp(-max(-up,0.)*4.2/w)*(.62+.55*smoothstep(-.9,.9,(up2-sd)/(.05*w)));
    vec3 sun=vec3(0); float a=1., ex=1.; for(int k=0;k<4;k++){ sun+=a*ph[k]*exp(-tau*ex); a*=mix(.34,.52,smoothstep(.80,.99,mu)); ex*=.36; }
    sun*=uCloudSun*.62*(1.-.55*exp(-den*w*.9*max(-sd,0.)/w*8.-tau*2.)*(1.-saturate(mu)));
    float h=saturate((p.y-uPar[c].x)/(1.9*w)); sun*=smoothstep(.02,.30,(p.y-uPar[c].x)/w)*mix(.58,1.,smoothstep(.84,.975,mu));   // away from the sun the lit edge is cream, only the bank under the sun burns out
     vec3 amb=(uAmbT*(.25+.75*h)*open+uAmbB*(.30+.35*(1.-h))*mix(.45,1.1,open));
    { float crest=smoothstep(-.35,1.1,(up2-sd)/(.05*w))*smoothstep(.10,.55,(p.y-uPar[c].x)/w); amb*=mix(1.,.62+.95*crest,back); amb+=uCloudSun*vec3(1.,.92,.80)*(.105*crest*back*exp(-max(-up,0.)*2.2/w)); }      // billows inside the shaded side: crests catch what comes round the edge, the folds between them stay warm grey
    float dT=exp(-den*st); acc+=(sun+amb)*Tc*(1.-dT); wd+=t*Tc*(1.-dT); ws+=Tc*(1.-dT); Tc*=dT; t+=st;
  }
  if(ws>0.){ float dist=wd/ws, sn=pow(saturate(dot(normalize(d.xz),normalize(uSunDir.xz))*.5+.5),7.), f=1.-exp(-dist*.013*(1.+7.*exp(-d.y*26.))*(1.+1.5*sn)); acc=mix(acc, mix(mix(uHaze,uHazeS,sn),air,.35)*ws, f); L+=T*acc; T*=Tc; }
}
float seg(vec2 p, vec2 a, vec2 b, out float h){ vec2 pa=p-a, ba=b-a; h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
vec3 highClouds(vec3 d, vec3 c, float mu){
  float y=max(d.y,0.); if(y<.004) return c; vec2 h=normalize(d.xz+1e-5); float sa=saturate(dot(h,normalize(uSunDir.xz))*.5+.5); vec3 lit=mix(uCirA,uCirS,pow(saturate(mu*.5+.5),5.))*(1.+1.1*exp(-acos(clamp(mu,-1.,1.))*4.5));
  // cirrus: feathered brush strokes on a high plane, combed along one wind direction that meets the horizon just left of the axis, so they fan out and rise towards the sun
  vec2 p=d.xz/(y+.085), q=vec2(dot(p,vec2(-.139,-.990)), dot(p,vec2(.990,-.139)));
  q+=(vec2(fbm(q*vec2(.45,.8)+3.),fbm(q*vec2(.45,.8)+17.))-.5)*vec2(.9,.55);
  float gate=smoothstep(.895,.985,sa), ks=uSkyK.y+mix(.12,-.155,gate);                                    // few streaks, all of them on the sun side: the blue left of it stays clean
  float band=smoothstep(.44+ks,.66+ks,fbm(q*vec2(.55,1.5)+vec2(5.,2.3))), st=fbm(q*vec2(1.1,5.2)+11.), fine=fbm(q*vec2(3.2,24.)+vec2(st*2.5,0.));
  float a=band*smoothstep(.34,.78,st*.68+fine*.42)*(.55+.75*fine);
  float pf=fbm(q*vec2(1.3,3.0)+31.)*.72+fbm(q*vec2(4.4,11.)+9.)*.32, puff=smoothstep(.55,.80,pf)*smoothstep(.46+ks,.66+ks,fbm(q*vec2(.5,.9)+41.));      // a few altocumulus flecks
  float veil=smoothstep(.35,.8,fbm(q*vec2(.5,1.3)+77.))*.05*sa;
  a=max(max(a,puff*.8),veil)*uCirrus*smoothstep(.02,.12,y);
  c=mix(c, lit*(.74+.42*smoothstep(.35,.8,fine*.5+pf*.5)), saturate(a*1.15)*.80);
  // contrails (azimuth / elevation in degrees)
  vec2 e=vec2(atan(d.x,-d.z),asin(d.y))*57.29578; float hh;
  for(int i=0;i<3;i++){ vec2 A=i==0?vec2(-1.,7.6):i==1?vec2(37.,25.):vec2(-40.,21.), B2=i==0?vec2(12.5,16.8):i==1?vec2(49.,17.):vec2(-27.,29.); 
    float r=seg(e,A,B2,hh); float age=1.-hh; float n=fbm(vec2(hh*26.+float(i)*9.,r*2.5)); float wdt=mix(.09,.50,age*age)*(.7+.7*n); float m=smoothstep(wdt,wdt*.25,r)*smoothstep(0.,.12,hh)*(1.-smoothstep(.985,1.,hh))*mix(1.,smoothstep(.28,.6,n),age*.8);
    c=mix(c, lit*1.12, m*(i==0?1.:.5)); }
  return c;
}
float starf(vec3 d){ // cube-ish grid of points
  vec2 g=vec2(atan(d.x,-d.z),asin(d.y))*vec2(110.*max(cos(asin(d.y)),.2),110.); vec2 i=floor(g), f=fract(g); vec3 h=hash32(i+7.); float m=smoothstep(.985,1.,hash12(i+91.)*.03+.975); return smoothstep(.085+.10*h.z*h.z,.0,length(f-(.2+.6*h.xy)))*step(.88,hash12(i+3.))*(.15+1.9*pow(h.z,7.))*(1.+m); }
vec3 skyFn(vec3 d){
  float mu=dot(d,uSunDir); vec3 c=clearSky(d,mu);
  if(uStars>0.) c+=vec3(.85,.92,1.)*starf(d)*uStars*smoothstep(.02,.35,d.y);
  c=highClouds(d,c,mu);
  if(d.y<.62){ vec3 L=vec3(0); float T=1.; vec3 air=clearSky(normalize(vec3(d.x,max(d.y,.03),d.z)),mu*.9); float jit=hash12(gl_FragCoord.xy);
    for(int i=0;i<${NC};i++){ cloud(i,d,mu,air,L,T,jit); if(T<.02) break; } c=c*T+L; }
  // ground haze swallows the horizon
  float sn=pow(saturate(dot(normalize(d.xz+1e-5),normalize(uSunDir.xz))*.5+.5),8.), hz=exp(-max(d.y,0.)*mix(16.,uSkyK.z,sn)); c=mix(c, mix(clearSky(normalize(vec3(d.x,.02,d.z)),mu),mix(uHaze,uHazeS,sn),.7), hz*uSkyK.w);
  return c;
}
void main(){ float u,el;
  if(uMode==0){ u=(vUv.x-.5)*6.2831853; el = vUv.y<.06 ? (vUv.y/.06-1.)*1.5707963 : pow((vUv.y-.06)/.94,1./.62)*1.5707963; }
  else { u=(vUv.x*2.-1.)*uFront.x; el=mix(uFront.y,uFront.z,vUv.y); }
  vec3 d=vec3(sin(u)*cos(el), sin(el), -cos(u)*cos(el)); vec3 c;
  if(d.y<0.){ c=skyFn(normalize(vec3(d.x,0.,d.z))); c=mix(c, uAmbB*.42+uCity*.5, smoothstep(0.,-.35,d.y)); } else c=skyFn(d);
  { float sa=saturate(dot(normalize(d.xz+1e-5),normalize(uSunDir.xz))*.5+.5); c*=mix(1.,mix(uNd,1.,.8*pow(sa,9.)),smoothstep(.015,.21,d.y)); }                 // graduated ND filter, like the photographer would use
  o=vec4(min(c,vec3(60.)),1.); }
`;

const V3 = a => new THREE.Vector3(...a);
const NAMES = { uZen: 'zen', uMid: 'mid', uHorS: 'horS', uHorA: 'horA', uGlow: 'glow', uGlowK: 'glowK', uCloudSun: 'cloudSun', uAmbT: 'ambT', uAmbB: 'ambB', uCirS: 'cirrusS', uCirA: 'cirrusA', uHaze: 'haze', uCity: 'city' };

export class Sky {
  constructor(renderer, size = 2048) {
    this.renderer = renderer; this.preset = ''; this.presets = PRESETS; this.clouds = CLOUDS;
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), soft = /SwiftShader|llvmpipe|Software/i.test(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '');
    const pq = new URLSearchParams(location.search), force = +pq.get('sky') || 0; this.boot = pq.get('preset');                      // ?sky=4096 forces the size, ?preset=night the boot preset
    // the panorama only feeds blurry consumers, so half the nominal size is plenty; the dome reads the inset
    this.pw = force ? force / 2 : soft ? 768 : size / 2; this.fw = force ? force : soft ? 1280 : size; this.fh = Math.round(this.fw * (FRONT.el1 - FRONT.el0) / (FRONT.az * 2) * 1.0 / 8) * 8;
    this.soft = soft; this.set = this._targets(); this.next = null; this.job = null;
    this._noise(soft ? 64 : 96);
    const L = layoutClouds(), u = { uSunDir: { value: new THREE.Vector3() }, uMode: { value: 0 }, uFront: { value: new THREE.Vector4(FRONT.az * DEG, FRONT.el0 * DEG, FRONT.el1 * DEG, 0) }, uN3: { value: this.n3.texture }, uBlob: { value: L.blobs }, uBound: { value: L.bound }, uPar: { value: L.par }, uCirrus: { value: 1 }, uStars: { value: 0 }, uNd: { value: 1 }, uSkyK: { value: new THREE.Vector4() }, uVeil: { value: new THREE.Vector4() }, uHazeS: { value: new THREE.Vector3() } };
    for (const k in NAMES) u[k] = { value: new THREE.Vector3() };
    this.mat = fsMaterial(GLSL_COMMON + SKY, u);
    this.uFrontTex = { value: this.set.front.texture }; G.uSkyTex.value = this.set.pano.texture; this.uDisk = { value: 1 }; this.uDiskP = { value: new THREE.Vector2(3, .006) };   // uDisk: 0/1 switch (probes hide the disk)
    this._sun('golden');
    // dome: follows the camera, drawn last at the far plane
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      name: 'sky', glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
      uniforms: { uSkyTex: G.uSkyTex, uFrontTex: this.uFrontTex, uSunDir: G.uSunDir, uSunColor: G.uSunColor, uDisk: this.uDisk, uDiskP: this.uDiskP, uFront: this.mat.uniforms.uFront },
      vertexShader: `out vec3 vD; void main(){ vD = position; vec4 c = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position = c.xyww; }`,
      fragmentShader: /* glsl */`layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; in vec3 vD; uniform vec3 uSunDir,uSunColor; uniform float uDisk; uniform vec2 uDiskP; uniform vec4 uFront; uniform sampler2D uFrontTex;
        ${GLSL_SKY}
        void main(){ vec3 d=normalize(vD); vec3 c=skyColor(d);
          vec2 e=vec2(atan(d.x,-d.z), asin(clamp(d.y,-1.,1.))); vec2 uv=vec2(e.x/uFront.x*.5+.5, (e.y-uFront.y)/(uFront.z-uFront.y));
          vec2 ed=min(uv,1.-uv); float k=smoothstep(0.,.03,min(ed.x,ed.y)); if(k>0.) c=mix(c, textureLod(uFrontTex,uv,0.).rgb, k);
          float a=acos(clamp(dot(d,uSunDir),-1.,1.)); c+=uSunColor*uDisk*uDiskP.x*(1.-smoothstep(uDiskP.y*.6,uDiskP.y*1.15,a))*step(0.,d.y); 
          o0=vec4(c,0.); o1=vec4(0.,0.,1.,0.); o2=vec4(0.); }`,
    }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 1000; this.dome.name = 'sky';
  }
  relayout() { const L = layoutClouds(), u = this.mat.uniforms; u.uBlob.value = L.blobs; u.uBound.value = L.bound; u.uPar.value = L.par; }   // dev: after editing sky.clouds
  _targets() {
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    const pano = new THREE.WebGLRenderTarget(this.pw, this.pw / 2, o), front = new THREE.WebGLRenderTarget(this.fw, this.fh, o); pano.texture.wrapS = THREE.RepeatWrapping;
    return { pano, front };
  }
  _noise(n) {
    const rt = this.n3 = new THREE.WebGL3DRenderTarget(n, n, n, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    rt.texture.wrapS = rt.texture.wrapT = rt.texture.wrapR = THREE.RepeatWrapping; const u = { uZ: { value: 0 } }, m = fsMaterial(GLSL_COMMON + NOISE, u);
    for (let i = 0; i < n; i++) { u.uZ.value = (i + .5) / n; fsPass(this.renderer, m, rt, i); } m.dispose(); this.renderer.setRenderTarget(null);
  }
  // write a preset into the bake uniforms
  _load(name) { const P = PRESETS[name], u = this.mat.uniforms, e = P.el * DEG, a = P.az * DEG; u.uSunDir.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); for (const k in NAMES) u[k].value.fromArray(P[NAMES[k]]); u.uCirrus.value = P.cirrus; u.uStars.value = P.stars; u.uNd.value = P.nd; u.uSkyK.value.fromArray(P.skyK || [6, 0, 6, .74]); u.uHazeS.value.fromArray(P.hazeS || P.haze); u.uVeil.value.fromArray(P.veil || [0, 0, 0, 0]); }
  // write a preset into the global lighting uniforms
  _sun(name) { const P = PRESETS[name], e = P.el * DEG, a = P.az * DEG; G.uSunDir.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); G.uSunColor.value.setRGB(...P.sun); G.uNight.value = P.night; G.uEnvInt.value = P.env; this.uDiskP.value.set(P.disk, P.diskR); this.preset = name; }
  _strip(rt, mode, y0, y1) { rt.scissorTest = true; rt.scissor.set(0, y0, rt.width, y1 - y0); rt.viewport.set(0, 0, rt.width, rt.height); this.mat.uniforms.uMode.value = mode; fsPass(this.renderer, this.mat, rt); rt.scissorTest = false; }
  bake(name) {
    name ||= PRESETS[this.boot] ? this.boot : 'golden';
    this.job = null; this._load(name); this._sun(name);
    for (const [rt, m] of [[this.set.pano, 0], [this.set.front, 1]]) { const N = this.soft ? 1 : 8; for (let i = 0; i < N; i++) { this._strip(rt, m, Math.floor(rt.height * i / N), Math.floor(rt.height * (i + 1) / N)); if (!this.soft) this.renderer.getContext().flush(); } }   // strips keep single draws short (no GPU watchdog)
    this.renderer.setRenderTarget(null);
  }
  // Strips by pixels, not by count: the front of `medium` has four times the pixels of `low`, and in 28 strips of it an integrated card would stand still for half a second. `flops`: speed
  // measured at the start (quality.js, 0 = unknown). At most 200 frames: at 30 fps and running speed that is 160 m, the way through the tunnels is 300 m
  transition(name, cb) { if (!PRESETS[name]) return; this.next ||= this._targets(); this._load(name); const px = Math.min(96e3, Math.max(20e3, (this.flops || 400) * 80)), a = this.pw * this.pw / 2, b = this.fw * this.fh, f = Math.min(1, 200 * px / (a + b)); this.job = { name, cb, k: 0, np: Math.max(12, Math.ceil(a / px * f)), nf: Math.max(28, Math.ceil(b / px * f)) }; }
  update() {
    const j = this.job; if (!j) return; const np = j.np, pano = j.k < np, rt = pano ? this.next.pano : this.next.front, i = pano ? j.k : j.k - np, n = pano ? np : j.nf;
    this._strip(rt, pano ? 0 : 1, Math.floor(rt.height * i / n), Math.floor(rt.height * (i + 1) / n)); this.renderer.setRenderTarget(null);
    if (++j.k >= np + j.nf) { [this.set, this.next] = [this.next, this.set]; G.uSkyTex.value = this.set.pano.texture; this.uFrontTex.value = this.set.front.texture; this._sun(j.name); this.job = null; j.cb?.(j.name); }
  }
}
export default ctx => ({});
