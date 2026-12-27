// ---------------------------------------------------------------------------
// The five skies of a lap: dawn, day, sunset, dusk, night (PRESETS). Each one is baked once on the GPU at boot into
//   * a full panorama (mapping = GLSL_SKY)       -> fog, probes, water, everything that asks skyColor()
//   * a sharp inset of the part the game camera sees (az +-FRONT.az, el FRONT.el0..el1) -> dome only
// Two kinds of clouds, both real volumes, lit with a march towards the sun and a multiple-scattering approximation:
//   clouds   cumulus: clusters of spheres (art directed), smooth-unioned, displaced by a tiling Worley/value noise volume, sphere-traced
//   layers   flat decks of broken cloud (veils, altocumulus, snow clouds), thresholded noise in a slab that bends down to the horizon; `gap` opens a hole in them
// Disc of the sun, moon and stars are drawn by the dome itself, sharp in every resolution.
//
//   ctx.sky.bakeAll(report)                 boot. On a software renderer nothing is baked before it is needed, and smaller (tests stay fast); ?skies=full does there what a real card does
//   ctx.sky.light(a, b, t, ...)             daylight.js: show the mix of two skies. While t is between 0 and 1 the two panoramas are mixed into one small target per frame, so that everybody else keeps
//                                           reading ONE uSkyTex. The dome mixes the sharp insets itself
// Memory: R11F_G11F_B10F (4 bytes, the bake dithers over its coarse steps), soft skies (dusk, night, and dawn on small tiers) at two thirds of the size. all five together: low 32 MB, medium 58 MB, high 74 MB, ultra 91 MB
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { fsMaterial, fsPass } from './fs.js';
import { G } from './uniforms.js';
import { GLSL_COMMON, GLSL_SKY } from './glsl.js';
import { FAR_SKIES } from './sky_far.js';
import { DEG, makeRng } from '../util.js';

const FRONT = { az: 58, el0: -2, el1: 33 };           // degrees covered by the inset
const NC = 13, NB = 11, NL = 2;                       // cumulus clusters x blobs, layers

// --- presets -----------------------------------------------------------------
// All colours are linear HDR radiance.
//   az, el, sun     key light: direction (degrees to the right of the axis, above the horizon) and irradiance. moon: it is the moon   disc: where disc and glow stand in the picture, if not there
//   disk, diskR     brightness and radius (rad) of the disc    lit: direction of the light that the clouds get, default = disc
//   night, lamp, env   uNight, uLamp, uEnvInt    amb: typical ambient light = mean of the sky + what sunlit walls throw back (at night: what the neon gives). Only the quotient of two lights is used, see Probes.relight()
//   zen, mid, horS/horA (horizon on the sun side / away from it), glow + glowK (tight, wide, very wide), veil, skyK (see SKY), haze / hazeS: colour of the far air, city: light of the towns below
//   look            exposure, air and grade of this light. Everything it does not name keeps the default of pipeline.look
export const PRESETS = {
  dawn: {
    az: 26, el: 11.5, sun: [8.9, 6.35, 4.45], disc: { az: 26, el: 7.6 }, night: .30, lamp: .55, env: 1.0, disk: 7, diskR: .0092, stars: 0, amb: [.38, .33, .39],
    zen: [.036, .100, .245], mid: [.120, .200, .365], horS: [1.12, .72, .47], horA: [.42, .375, .470], glow: [1, .62, .36], glowK: [5, .46, .10], veil: [.52, .44, .46, .30], skyK: [9, .06, 9, .80], nd: .95,
    cloudSun: [2.15, 1.32, .96], ambT: [.17, .185, .27], ambB: [.27, .205, .225], cirrusS: [1.75, 1.10, .86], cirrusA: [.52, .43, .52], cirrus: .48, haze: [.44, .435, .53], hazeS: [1.06, .80, .635], city: [0, 0, 0],
    layers: [{ base: 5.2, thick: .42, cover: .47, scale: 3.6, stretch: 1.35, ero: .9, den: 1.7, wind: 58, el: -1, low: 1.9 }, { base: 2.0, thick: .42, cover: .37, scale: 7, stretch: 1.9, ero: 1.0, den: 1.8, wind: 78, el: 1, low: 1.5 }],
    look: { fog: .0016, fogH: 1 / 60, key: .215, toe: .0110, mist: .0050, mistH: 1 / 4.5, fogSun: 1.35, phase: .030, shTint: [.88, .97, 1.15], hiTint: [1.02, .998, .98], satur: 1.18, shSat: .66 },
  },
  day: {
    az: 34, el: 48, sun: [16.5, 15.2, 13.2], night: 0, lamp: .12, env: 1.06, disk: 9, diskR: .0085, stars: 0, amb: [.64, .74, .95],
    zen: [.040, .125, .350], mid: [.105, .275, .610], horS: [.80, .98, 1.16], horA: [.62, .83, 1.08], glow: [1, .97, .92], glowK: [5, .30, .06], veil: [0, 0, 0, 0], skyK: [13, .10, 15, .62], nd: 1,
    cloudSun: [7.0, 6.7, 6.2], ambT: [.34, .49, .76], ambB: [.27, .345, .48], cirrusS: [2.2, 2.2, 2.25], cirrusA: [1.5, 1.6, 1.8], cirrus: .28, haze: [.72, .92, 1.16], hazeS: [.92, 1.08, 1.24], city: [0, 0, 0],
    clouds: [
      { az: -13, D: 10, base: .55, top: 4.4, w: 1.75, t: .55, seed: 12 }, { az: -22, D: 12.5, base: .6, top: 4.0, w: 2.1, t: .5, seed: 4 }, { az: -5.5, D: 12, base: .5, top: 2.1, w: 1.2, t: .3, seed: 19 },   // hero: a thunderhead left of the axis
      { az: 8, D: 24, base: .5, top: 2.0, w: 2.6, t: .1, seed: 23 }, { az: 19, D: 15, base: .6, top: 3.6, w: 1.9, t: .5, seed: 31 }, { az: 30, D: 13, base: .55, top: 2.5, w: 2.0, t: .3, seed: 47 },
      { az: 44, D: 12, base: .6, top: 3.6, w: 2.2, t: .55, seed: 58 }, { az: -37, D: 14, base: .6, top: 3.0, w: 2.6, t: .3, seed: 63 }, { az: -52, D: 11, base: .6, top: 4.2, w: 2.2, t: .6, seed: 71 },
      { az: 74, D: 12, base: .9, top: 3.0, w: 2.8, t: .4, seed: 85 }, { az: -95, D: 10, base: .9, top: 4.0, w: 3.0, t: .5, seed: 92 }, { az: 140, D: 11, base: .9, top: 3.4, w: 3.2, t: .5, seed: 104 }, { az: -150, D: 12, base: .9, top: 4.2, w: 3.2, t: .5, seed: 117 },
    ],
    look: { fog: .0019, fogH: 1 / 110, key: .24, local: .42, fogSun: 1.1, phase: .012, shTint: [.93, .98, 1.09], hiTint: [1.01, 1, .985], satur: 1.15, toe: .0100, shSat: .80 },
  },
  sunset: {
    az: 24, el: 9, sun: [10.8, 5.5, 2.45], night: .18, lamp: .60, env: 1.05, disk: 7, diskR: .0095, stars: 0, amb: [.36, .235, .26],
    zen: [.022, .058, .170], mid: [.105, .118, .240], horS: [1.00, .43, .155], horA: [.30, .200, .285], glow: [1, .46, .145], glowK: [5, .33, .045], veil: [.46, .27, .20, .20], skyK: [7.5, .10, 9, .70], nd: .92,
    cloudSun: [3.7, 1.55, .60], ambT: [.085, .105, .22], ambB: [.150, .105, .170], cirrusS: [1.8, .78, .34], cirrusA: [.34, .20, .28], cirrus: .35, haze: [.315, .228, .315], hazeS: [.92, .485, .275], city: [0, 0, 0],
    layers: [{ base: 3.4, thick: .65, cover: .60, scale: 10, stretch: 1.5, ero: 1.1, den: 1.5, wind: 58, el: -2, low: 1.9 }, { base: 1.7, thick: .55, cover: .34, scale: 6, stretch: 1.8, ero: .9, den: 2.4, wind: 70, el: 0, low: 1.6 }],
    look: { fog: .0013, fogH: 1 / 90, fogSun: 1.25, phase: .026, shaftIn: 1.6, wb: .30, shTint: [.90, .97, 1.13], hiTint: [1.02, 1, .98], satur: 1.05, shSat: .50, toe: .0065 },
  },
  dusk: {
    az: 22, el: 26, moon: 1, sun: [.34, .46, .80], disc: { az: 26, el: 13.5 }, lit: { az: 30, el: 1.5 }, night: .80, lamp: 1, env: 1.1, disk: 3.2, diskR: .0125, stars: .35, amb: [.048, .064, .139],
    zen: [.010, .026, .078], mid: [.024, .054, .142], horS: [.36, .175, .155], horA: [.052, .092, .205], glow: [1, .44, .28], glowK: [.0, .12, .035], veil: [0, 0, 0, 0], skyK: [17, .12, 15, .70], nd: 1,
    cloudSun: [.26, .112, .105], ambT: [.028, .058, .142], ambB: [.026, .046, .105], cirrusS: [.26, .115, .11], cirrusA: [.05, .065, .13], cirrus: .35, haze: [.050, .082, .180], hazeS: [.27, .145, .155], city: [.012, .010, .012],
    layers: [{ base: 1.7, thick: .8, cover: .76, scale: 8, stretch: 1.6, ero: 1.2, den: 1.9, wind: 75, el: 2, low: 1.6 }], gap: [24, 9, 26, 8, .75],
    look: { fog: .0022, fogH: 1 / 70, fogSun: 1, phase: .02, key: .15, local: .38, aeMax: 2.8, bloom: .055, shTint: [.86, .96, 1.17], hiTint: [1.03, 1, .95], satur: 1.06, shSat: .60 },
  },
  night: {
    az: 22, el: 30, moon: 1, sun: [.30, .40, .68], disc: { az: 25, el: 14 }, night: 1, lamp: 1, env: 1.15, disk: 3.2, diskR: .0125, stars: 1, amb: [.042, .055, .110],
    zen: [.0016, .0042, .0150], mid: [.0036, .0095, .0300], horS: [.030, .034, .062], horA: [.028, .028, .050], glow: [.5, .7, 1], glowK: [.07, .040, .010], veil: [0, 0, 0, 0], skyK: [10, .16, 12, .66], nd: 1,
    cloudSun: [.13, .165, .25], ambT: [.0045, .0075, .019], ambB: [.030, .020, .024], cirrusS: [.05, .06, .09], cirrusA: [.016, .022, .040], cirrus: .5, haze: [.034, .027, .036], hazeS: [.046, .042, .058], city: [.060, .032, .030],
    layers: [{ base: 3.2, thick: .5, cover: .47, scale: 15, stretch: 2.6, ero: 1.0, den: .75, wind: 66, low: 1.7 }],
    look: { fog: .0017, fogH: 1 / 60, fogSun: 1, phase: .02, key: .138, local: .38, aeMax: 2.6, bloom: .065, wb: .75, shTint: [.84, .98, 1.24], hiTint: [1.01, 1, .985], satur: 1.05, toe: .0058, shSat: .42 },
  },
  ...FAR_SKIES,
};
export const SKIES = Object.keys(PRESETS).filter(k => !PRESETS[k].far), SHARP = { day: 0, sunset: 0, dawn: 3000, firstsun: 0, high: 0 };        // full size from this width of the inset on. The soft skies need fewer pixels: stars and moon are not in the texture

// --- cloud layout ------------------------------------------------------------
// az (deg, + = right), D distance km, base/top km, w half width km, t = tower 0..1 (narrow top), seed
function layoutClouds(list = []) {
  const blobs = [], bound = [], par = [];
  for (const c of list) {
    const r = makeRng(c.seed), H = c.top - c.base, az = c.az * DEG, cx = Math.sin(az) * c.D, cz = -Math.cos(az) * c.D, rx = Math.cos(az), rz = Math.sin(az), L = [];
    const nT = Math.round(4 + c.t * 3);                                   // blobs in the tower(s), the rest spread the skirt
    for (let i = 0; i < NB; i++) {
      let u, y, R, d;
      if (i < nT) { const k = i / (nT - 1); R = c.w * (.62 - .30 * k * (.4 + c.t)) * r.range(.85, 1.12); R = Math.min(R, H * .5); y = c.base + R * .55 + (H - R * 1.45) * Math.pow(k, .9); u = r.range(-.32, .32) * c.w * (1 - .35 * k) + .12 * c.w * Math.sin(k * 5 + c.seed); d = r.range(-.25, .25) * c.w; }
      else { const k = (i - nT + .5) / (NB - nT), s = k * 2 - 1; R = c.w * r.range(.26, .46) * (1 - .35 * Math.abs(s)); R = Math.min(R, H * .42); u = s * c.w * 1.18; y = c.base + R * r.range(.35, .8) + H * r.range(0, .30) * (1 - Math.abs(s)); d = r.range(-.5, .4) * c.w; }
      L.push([cx + rx * u + rz * d, y, cz + rz * u - rx * d, R]);
    }
    // the billows stand out of the spheres by up to .6 of their width: a tighter bound cuts the cloud off along a straight wall
    let x0 = 0, y0 = 0, z0 = 0; for (const b of L) { x0 += b[0] / NB; y0 += b[1] / NB; z0 += b[2] / NB; } let R0 = 0; for (const b of L) R0 = Math.max(R0, Math.hypot(b[0] - x0, b[1] - y0, b[2] - z0) + b[3]);
    bound.push(new THREE.Vector4(x0, y0, z0, R0 + .60 * c.w / 1.6)); par.push(new THREE.Vector4(c.base, c.w / 1.6, r.range(0, 9), r.range(0, 9))); for (const b of L) blobs.push(new THREE.Vector4(...b));
  }
  while (par.length < NC) { bound.push(new THREE.Vector4()); par.push(new THREE.Vector4()); } while (blobs.length < NC * NB) blobs.push(new THREE.Vector4());
  return { blobs, bound, par, n: list.length };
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
uniform float uCirrus, uNd; uniform vec4 uMilky;      // uMilky: pole of the river of stars, strength
 uniform vec4 uSkyK;               // x: how fast the horizon glow gives way to blue on the sun side, y: cirrus threshold, z: haze height on the sun side, w: haze strength
uniform int uMode, uNC, uNL; uniform vec4 uFront;             // 0 panorama, 1 inset (az half, el0, el1 rad)
uniform sampler3D uN3; uniform vec4 uBlob[${NC * NB}]; uniform vec4 uBound[${NC}]; uniform vec4 uPar[${NC}];
uniform vec4 uLayA[${NL}], uLayB[${NL}], uGap; uniform vec3 uLayL[${NL}]; uniform float uGapK, uLow[${NL}];      // layers: base km, thickness km, cover, km per noise tile | stretch along the wind, erosion, density, wind azimuth | direction of their light | uLow: how much the cover varies from place to place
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
    // the light finds its way round the billows: a direction that wanders with the place frays the border of the shadow a tower throws on its own foot, which would otherwise be ruled with a straight edge
    vec4 wn=textureLod(uN3,(p+uPar[c].w)*(1.15/w),0.); vec3 Ls=normalize(uSunDir+vec3(wn.r-.42,0.,wn.b-.42)*1.1);
    float tau=0., s=.028*w, ps=0.; for(int k=0;k<6;k++){ float m=ps+s*.5; float q=cloudSD(p+Ls*m,c,k<2?2:1); tau+=smoothstep(0.,.055*w,-q)*SIG/w*s; ps+=s; s*=1.95; if(tau>16.) break; } tau*=wet;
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
// a flat deck of broken cloud. p.y = height above the ground in km (the slab bends down to the horizon)
float gGap;
float layDen(int i, vec3 p, bool fine){
  vec4 A=uLayA[i], B=uLayB[i]; float h=(p.y-A.x)/A.y; if(h<=0.||h>=1.) return 0.; float cs=cos(B.w), sn=sin(B.w); vec2 q=vec2(cs*p.x+sn*p.z, -sn*p.x+cs*p.z); q=vec2(q.x, q.y/B.x)/A.w;
  float low=textureLod(uN3, vec3(q*.23+float(i)*.37, .37), 0.).b, n=textureLod(uN3, vec3(q.x, p.y/A.w+.13, q.y), 0.).r;
  float c=A.z+(low-.5)*uLow[i]-gGap, sh=smoothstep(0.,.30,h)*(1.-h*h*h); float d=n*1.15-.10-(1.-c)-(1.-sh)*.34;
  if(fine){ if(d<-.06) return 0.; d-=(1.-textureLod(uN3, vec3(q.x*3.3+low, p.y/A.w*3.3, q.y*3.3), 0.).g)*.26*B.y; d-=(1.-textureLod(uN3, vec3(q.x*9.1, p.y/A.w*9.1, q.y*9.1), 0.).b)*.11*B.y; d-=(1.-textureLod(uN3, vec3(q.x*23.7+n, p.y/A.w*23.7, q.y*23.7), 0.).g)*.055*B.y; }
  return saturate(d*4.5)*B.z;
}
vec3 layer(int i, vec3 d, vec3 c, float mu, float jit){
  const float R=1800.; float y=max(d.y,.002), Ry=R*y; vec2 T0=vec2(sqrt(Ry*Ry+2.*R*uLayA[i].x), sqrt(Ry*Ry+2.*R*(uLayA[i].x+uLayA[i].y)))-Ry; const int N=64; float dt=(T0.y-T0.x)/float(N), T=1., wd=0., ws=0.; vec3 acc=vec3(0.), L=uLayL[i]; float th=uLayA[i].y;
  float pf=mix(hg(mu,.72),hg(mu,-.15),.45), pf2=mix(hg(mu,.35),1.,.5);
  for(int k=0;k<N;k++){ float t=T0.x+(float(k)+jit)*dt; vec3 p=d*t; p.y+=dot(p.xz,p.xz)/(2.*R); float den=layDen(i,p,true); if(den<.004) continue;
    float tau=0., s=th*.13, ps=0.; for(int m=0;m<5;m++){ tau+=layDen(i,p+L*(ps+s*.5),m<2)*s; ps+=s; s*=1.8; } tau*=6./max(th,.3)*.75; float h=saturate((p.y-uLayA[i].x)/th);
    vec3 sun=uCloudSun*(.85*pf*exp(-tau)+.42*pf2*exp(-tau*.30)+.10*exp(-tau*.09)), amb=mix(uAmbB,uAmbT,.25+.5*h)*(.72+.5*exp(-den*1.2));
    float dT=exp(-den*min(dt,th*3.)*2.6/max(th,.25)); acc+=(sun+amb)*T*(1.-dT); wd+=t*T*(1.-dT); ws+=T*(1.-dT); T*=dT; if(T<.02) break; }
  if(ws<=0.) return c; float dist=wd/ws, sn=pow(saturate(dot(normalize(d.xz),normalize(uSunDir.xz))*.5+.5),7.), f=1.-exp(-dist*.0075*(1.+3.*exp(-d.y*22.))); acc=mix(acc, mix(mix(uHaze,uHazeS,sn),c,.45)*ws, f); return c*T+acc;
}
// high ice clouds, thin as breath: fibres of several widths in soft patches, all combed along one wind that meets the horizon just left of the axis, and between them fields of small ripples (mackerel sky).
// Fibres differ little from the gaps between them and every edge is soft: with more contrast than that they are strokes of a brush
vec3 highClouds(vec3 d, vec3 c, float mu){
  float y=max(d.y,0.); if(y<.004) return c; vec2 h=normalize(d.xz+1e-5); float sa=saturate(dot(h,normalize(uSunDir.xz))*.5+.5), a0=acos(clamp(mu,-1.,1.)); vec3 lit=mix(uCirA,uCirS,pow(saturate(mu*.5+.5),4.))*(1.+1.3*exp(-a0*4.));
  vec2 p=d.xz/(y+.085), q=vec2(dot(p,vec2(-.139,-.990)), dot(p,vec2(.990,-.139)));
  q+=(vec2(vnoise(q*vec2(.21,.30)+3.),vnoise(q*vec2(.21,.30)+17.))-.5)*vec2(1.3,1.15); q.y+=(vnoise(q*vec2(1.1,.9)+31.)-.5)*.11;      // wide bends only: small whirls make marble of it
  float ks=uSkyK.y-.06, env=smoothstep(.44+ks,.84+ks,fbm(q*vec2(.42,.80)+vec2(5.,2.3))+.22*(fbm(q*vec2(1.3,2.2)+41.)-.5));
  float f1=fbm(q*vec2(.55,3.1)+11.), f2=fbm(q*vec2(1.1,12.)+vec2(f1*.7,3.)), f3=fbm(q*vec2(2.7,44.)+vec2(f2*.6,9.)), fib=f1*.38+f2*.36+f3*.26;
  float ci=env*smoothstep(.30,.74,fib+.16*env)*(.62+.38*smoothstep(.35,.65,f2));
  // ripples: small tufts in rows across the wind, brighter towards the sun, dissolving at the rim of their field
  vec2 r=q*vec2(1.,.92)*10.; float field=smoothstep(.57,.80,fbm(q*vec2(.55,.75)+vec2(61.,8.))+.05*sa)*smoothstep(.05,.16,y); vec2 w=(vec2(vnoise(r*.37+7.),vnoise(r*.37+19.))-.5)*.9; float cell=textureLod(uN3,vec3((r+w)*vec2(.115,.082),.21),0.).g, cl2=textureLod(uN3,vec3((r+w)*vec2(.31,.24),.63),0.).g, cc=field*smoothstep(.36,.80,cell*.74+cl2*.26+.10*field)*(.70+.30*fbm(r*3.1));
  float veil=smoothstep(.30,.85,fbm(q*vec2(.35,.7)+77.))*.10*sa, fade=smoothstep(.015,.13,y);
  float al=1.-exp(-(max(ci*1.05,veil)+cc*.60)*uCirrus*fade*1.55); vec3 col=lit*(.80+.34*smoothstep(.30,.72,fib)+.10*cc); return mix(c, col, saturate(al)*.86);
}
// the river of stars: a bright bank of unresolved suns, warm in the middle, torn open by dust, with a few clouds of glowing gas. Single stars come from the dome
vec3 milky(vec3 d){ vec3 P=uMilky.xyz, X=normalize(cross(P,vec3(0.,1.,0.))), Y=cross(X,P); float h=dot(d,P), a=atan(dot(d,Y),dot(d,X)); vec2 q=vec2(a*2.6,h*5.2);
  vec2 w=vec2(fbm(q*1.1+3.),fbm(q*1.1+17.))-.5; q+=w*.9; float f1=fbm(q*1.3+7.), f2=fbm(q*3.1+21.), f3=fbm(q*8.7+5.), core=exp(-sq((a+.95)/.75)), hw=.155+.06*core, band=exp(-sq((h+(f1-.5)*.10)/hw)), in_=exp(-sq((h+(f1-.5)*.07)/(hw*.46)));
  float dust=smoothstep(.44,.68,f2*.62+f1*.42+.10*in_)*exp(-sq((h+(f1-.5)*.16+.012)/(hw*.60)));
  vec3 c=band*(.35+.95*f1)*vec3(.020,.026,.062)+in_*(.45+.85*f2)*(.6+.6*f3)*mix(vec3(.060,.058,.105),vec3(.170,.118,.105),core); c*=1.-.86*dust; c+=dust*vec3(.0050,.0026,.0030);
  float g1=smoothstep(.60,.86,fbm(q*2.0+vec2(41.,9.))), g2=smoothstep(.62,.88,fbm(q*1.7+vec2(11.,63.))); c+=(g1*vec3(.150,.024,.070)+g2*vec3(.018,.070,.120))*band*(.5+.8*f3); return c*uMilky.w; }
vec3 skyFn(vec3 d){
  float mu=dot(d,uSunDir), jit=ign(gl_FragCoord.xy); vec3 c=clearSky(d,mu); if(uMilky.w>0.) c+=milky(d)*smoothstep(-.02,.16,d.y);
  if(uCirrus>0.) c=highClouds(d,c,mu);
  { vec2 g=(vec2(atan(d.x,-d.z),asin(d.y))-uGap.xy)/uGap.zw; gGap=uGapK*exp(-dot(g,g)); } for(int i=0;i<uNL;i++) c=layer(i,d,c,mu,jit);
  if(uNC>0&&d.y<.62){ vec3 L=vec3(0); float T=1.; vec3 air=clearSky(normalize(vec3(d.x,max(d.y,.03),d.z)),mu*.9);
    for(int i=0;i<uNC;i++){ cloud(i,d,mu,air,L,T,jit); if(T<.02) break; } c=c*T+L; }
  // ground haze swallows the horizon
  float sn=pow(saturate(dot(normalize(d.xz+1e-5),normalize(uSunDir.xz))*.5+.5),8.), hz=exp(-max(d.y,0.)*mix(16.,uSkyK.z,sn)); c=mix(c, mix(clearSky(normalize(vec3(d.x,.02,d.z)),mu),mix(uHaze,uHazeS,sn),.7), hz*uSkyK.w);
  return c;
}
void main(){ float u,el;
  if(uMode==0){ u=(vUv.x-.5)*6.2831853; el = vUv.y<.06 ? (vUv.y/.06-1.)*1.5707963 : pow((vUv.y-.06)/.94,1./.62)*1.5707963; }
  else { u=(vUv.x*2.-1.)*uFront.x; el=mix(uFront.y,uFront.z,vUv.y); }
  vec3 d=vec3(sin(u)*cos(el), sin(el), -cos(u)*cos(el)); vec3 c;
  if(d.y<0.){ vec3 h=normalize(vec3(d.x,0.,d.z)), e=normalize(vec3(d.x,.02,d.z)); float mu=dot(h,uSunDir), sn=pow(saturate(dot(h,normalize(vec3(uSunDir.x,0.,uSunDir.z)))*.5+.5),8.);
    c=mix(skyFn(h), mix(clearSky(e,mu), mix(uHaze,uHazeS,sn), .7), (1.-smoothstep(-.025,0.,d.y)));      // under the horizon (seen from the gorge) there is only haze: the clouds of the last row would be drawn out into vertical bars
    c=mix(c, uAmbB*.42+uCity*.5, (1.-smoothstep(-.35,0.,d.y))); } else c=skyFn(d);
  { float sa=saturate(dot(normalize(d.xz+1e-5),normalize(uSunDir.xz))*.5+.5); c*=mix(1.,mix(uNd,1.,.8*pow(sa,9.)),smoothstep(.015,.21,d.y)); }                 // graduated ND filter, like the photographer would use
  c*=1.+(vec3(hash12(gl_FragCoord.xy+3.),hash12(gl_FragCoord.xy+71.),hash12(gl_FragCoord.xy+139.))-.5)*vec3(.016,.016,.032);      // one step of the 11 and 10 bit floats
  o=vec4(clamp(c,vec3(0.),vec3(60.)),1.); }
`;

const NAMES = { uZen: 'zen', uMid: 'mid', uHorS: 'horS', uHorA: 'horA', uGlow: 'glow', uGlowK: 'glowK', uCloudSun: 'cloudSun', uAmbT: 'ambT', uAmbB: 'ambB', uCirS: 'cirrusS', uCirA: 'cirrusA', uHaze: 'haze', uCity: 'city' };
const toDir = (v, az, el) => v.set(Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG));
const DOME = /* glsl */`
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; in vec3 vD; uniform vec3 uDiscDir,uSunColor; uniform float uDisk, uMix, uStars, uTime; uniform vec4 uDiskP, uFront; uniform vec2 uHalo; uniform sampler2D uFrontA, uFrontB;      // uDiskP: brightness, radius, moon 0/1, strength
// stars in two grids: a dust of faint ones and few bright ones, each in the colour of its heat (blue-white to amber). Round, about a pixel wide (e.g. px radians) and never smaller, or they blink when the camera shakes; wider ones read as snow. A few clear ones, the rest hardly visible
vec3 star1(vec2 e, float n, float dens, float px, float gain, float o){ float iy=floor(e.y*n), w=max(cos((iy+.5)/n),.2); vec2 g=vec2(e.x*n*w,e.y*n), i=vec2(floor(g.x),iy), f=g-i; vec3 h=hash32(i+o); float b=hash12(i+o+3.), k=hash12(i+o+19.); if(b<dens) return vec3(0.); float m=pow(h.z,26.), z=.00024+.00070*m, R=max(z,px*.44)*n, r=length(f-(.22+.56*h.xy)), q=sq(z*n/R);
  vec3 col=mix(mix(vec3(1.,.70,.45),vec3(1.,.95,.88),smoothstep(0.,.35,k)),vec3(.70,.82,1.),smoothstep(.45,1.,k)); float tw=1.-.28*m*(.5+.5*sin(uTime*(2.+4.*h.x)+b*90.)); return col*gain*(q*(.012+.10*pow(h.z,9.)+8.*m)*tw*exp(-r*r/(R*R)*1.6)+.018*m*m*exp(-r*r/(R*R)*.10)); }
vec3 stars(vec2 e, float px){ return star1(e,150.,.80,px,.9,7.)+star1(e,62.,.90,px,2.2,71.); }
void main(){ vec3 d=normalize(vD); vec3 c=skyColor(d); float clear=luma(c);
  vec2 e=vec2(atan(d.x,-d.z), asin(clamp(d.y,-1.,1.))); float spx=length(vec2(dFdx(e.y),dFdy(e.y))); vec2 uv=vec2(e.x/uFront.x*.5+.5, (e.y-uFront.y)/(uFront.z-uFront.y));
  vec2 ed=min(uv,1.-uv); float k=smoothstep(0.,.03,min(ed.x,ed.y)); if(k>0.){ vec3 f=textureLod(uFrontA,uv,0.).rgb; if(uMix>0.) f=mix(f,textureLod(uFrontB,uv,0.).rgb,smoothstep(0.,1.,uMix*1.9-.9*saturate(e.y*1.9))); c=mix(c,f,k); }      // two skies: the new clouds rise from the horizon while the old ones are still there above, two half visible pictures would only be grey
  if(uStars*uDisk>0.) { float l=luma(c), dark=saturate(1.-l*14.)*(1.-smoothstep(.10,.42,abs(l-clear)/max(clear,1e-4))); if(dark>0.) c+=stars(e,clamp(spx,.0002,.004))*uStars*.30*dark*smoothstep(.07,.42,d.y); }      // clouds, also dark ones (what differs from the clear sky is a cloud), and the glow of the towns outshine them
  float ca=dot(d,uDiscDir), a=acos(clamp(ca,-1.,1.)), r=uDiskP.y;
  if(uDiskP.z<.5) c+=uSunColor*uDisk*step(-.02,d.y)*(uDiskP.x*(1.-smoothstep(r*.6,r*1.15,a))+uHalo.x*exp(-a*46.)+uHalo.y*exp(-a*11.));      // core, and the air that glows round it: 1.2 and 5 degrees
  else if(uDiskP.z>1.5){ // the full moon, so close that its seas can be read
    if(a<r*1.02){ vec3 X=normalize(cross(vec3(0,1,0),uDiscDir)), Y=cross(uDiscDir,X); vec2 p=vec2(dot(d,X),dot(d,Y))/r; float q=dot(p,p), z=sqrt(max(1.-q,0.)); vec3 n=vec3(p,z); vec2 s=p/(.55+.45*z);
      float f=fbm(s*1.55+vec2(9.,4.)), g=fbm(s*4.3+31.), h=fbm(s*13.+7.), sea=smoothstep(.46,.66,f+.10*(g-.5)); float alb=mix(1.02,.55,sea)*(.80+.42*g)*(.90+.20*h);
      for(int i=0;i<3;i++){ float k=float(i)==0.?2.3:float(i)==1.?4.7:9.; vec2 c0=floor(s*k)+.5, e=vec2(hash12(c0+k),hash12(c0+k+9.))-.5; float R=.12+.22*hash12(c0+k+21.), l=length(s*k-c0-e*.5)/R; alb*=1.+(.16*exp(-sq((l-1.)*5.))-.13*(1.-smoothstep(.75,1.,l)))*step(.45,hash12(c0+k+33.)); }      // craters: a bright rim round a darker floor
      vec2 t1=s-vec2(-.18,-.62); float ray=pow(fbm(vec2(atan(t1.y,t1.x)*5.,2.)),3.)*exp(-length(t1)*1.9)*1.6; alb+=ray*.5+.35*exp(-dot(t1,t1)*160.);
      c=mix(c,vec3(1.,.965,.88)*uDisk*uDiskP.x*alb*(.80+.20*z)*uDiskP.w*.62+c*.35,(1.-smoothstep(.985,1.012,sqrt(q)))*uDiskP.w); }
    c+=vec3(.62,.86,1.)*uDisk*uDiskP.w*.055*exp(-max(a-r,0.)*9.); }
  else if(a<r*1.6){ // a moon a few days old: the lit side points to where the sun went down (low right), the rest shimmers in the light of the earth
    vec3 X=normalize(cross(vec3(0,1,0),uDiscDir)), Y=cross(uDiscDir,X); vec2 p=vec2(dot(d,X),dot(d,Y))/r; float q=dot(p,p), z=sqrt(max(1.-q,0.)); vec3 n=vec3(p,z); float lit=saturate(dot(n,normalize(vec3(-.80,-.42,-.10)))*1.5+.08), mar=.72+.36*smoothstep(.35,.7,fbm(p*2.1+5.));
    c+=vec3(1.,.95,.86)*uDisk*uDiskP.x*uDiskP.w*(lit*mar+.030)*(1.-smoothstep(.93,1.04,sqrt(q))); }
  o0=vec4(c,0.); o1=vec4(0.,0.,1.,0.); o2=vec4(0.); }`;

export class Sky {
  // size: width of the inset of the sharp skies in pixels (quality.sky)
  constructor(renderer, size = 3072) {
    this.renderer = renderer; this.presets = PRESETS; this.sets = {}; this.a = this.b = ''; const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), soft = this.soft = !/[?&]skies=full/.test(globalThis.location?.search) && /SwiftShader|llvmpipe|Software/i.test(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '');
    const pq = new URLSearchParams(location.search), force = +pq.get('sky') || 0; this.only = PRESETS[pq.get('preset')] ? pq.get('preset') : null;                      // ?sky=4096 forces the size, ?preset=night bakes (and shows) only that one
    this.lean = !!gl.getExtension('EXT_color_buffer_float');                                          // packed floats can be rendered to
    // the panorama only feeds blurry consumers, the dome reads the inset
    this.pw = soft ? 768 : 1024; this.fw = force || (soft ? 1280 : size); this._noise(soft ? 64 : 96);
    const v4 = n => Array.from({ length: n }, () => new THREE.Vector4()), u = { uSunDir: { value: new THREE.Vector3() }, uMode: { value: 0 }, uNC: { value: 0 }, uNL: { value: 0 }, uFront: { value: new THREE.Vector4(FRONT.az * DEG, FRONT.el0 * DEG, FRONT.el1 * DEG, 0) }, uN3: { value: this.n3.texture }, uBlob: { value: v4(NC * NB) }, uBound: { value: v4(NC) }, uPar: { value: v4(NC) },
      uLayA: { value: v4(NL) }, uLayB: { value: v4(NL) }, uLayL: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uGap: { value: new THREE.Vector4(0, 0, 1, 1) }, uGapK: { value: 0 }, uLow: { value: [1.3, 1.3] }, uCirrus: { value: 1 }, uNd: { value: 1 }, uSkyK: { value: new THREE.Vector4() }, uMilky: { value: new THREE.Vector4() }, uVeil: { value: new THREE.Vector4() }, uHazeS: { value: new THREE.Vector3() } };
    for (const k in NAMES) u[k] = { value: new THREE.Vector3() };
    this.mat = fsMaterial(GLSL_COMMON + SKY, u); this.mMix = fsMaterial('uniform sampler2D tA, tB; uniform float uT; out vec4 o; void main(){ o = mix(textureLod(tA,vUv,0.), textureLod(tB,vUv,0.), uT); }', { tA: { value: null }, tB: { value: null }, uT: { value: 0 } });
    this.mBox = fsMaterial('uniform sampler2D tA; out vec4 o; void main(){ ivec2 p = ivec2(gl_FragCoord.xy), m = textureSize(tA,0)-1; vec3 s = vec3(0.); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++) s += texelFetch(tA,clamp(p+ivec2(i,j),ivec2(0),m),0).rgb; o = vec4(s/9.,1.); }', { tA: { value: null } });      // the dither of the cloud march (ign) is a fixed pattern in which every 3 x 3 cells hold all values once: this box takes it out, and the picture has 1.5 times the pixels of the screen, so nobody sees the loss
    this.mixed = this._rt(this.pw, this.pw / 2, true);
    this.uDisk = { value: 1 };                                                                        // 0/1 switch: the probes hide disc and stars (the key light is an analytic light)
    const U = this.uDome = { uSkyTex: G.uSkyTex, uFrontA: { value: null }, uFrontB: { value: null }, uMix: { value: 0 }, uStars: { value: 0 }, uTime: G.uTime, uDiscDir: { value: new THREE.Vector3(0, .3, -1).normalize() }, uSunColor: G.uSunColor, uDisk: this.uDisk, uDiskP: { value: new THREE.Vector4(3, .006, 0, 1) }, uHalo: { value: new THREE.Vector2(.16, .03) }, uFront: u.uFront };
    // dome: follows the camera, drawn last at the far plane
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      name: 'sky', glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth, uniforms: U,
      vertexShader: `out vec3 vD; void main(){ vD = position; vec4 c = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position = c.xyww; }`, fragmentShader: GLSL_COMMON + GLSL_SKY + DOME,
    }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 1000; this.dome.name = 'sky';
  }
  _rt(w, h, wrap) {
    const o = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...(this.lean ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: THREE.HalfFloatType }) }, t = new THREE.WebGLRenderTarget(w, h, o); if (wrap) t.texture.wrapS = THREE.RepeatWrapping; return t;
  }
  _noise(n) {
    const rt = this.n3 = new THREE.WebGL3DRenderTarget(n, n, n, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    rt.texture.wrapS = rt.texture.wrapT = rt.texture.wrapR = THREE.RepeatWrapping; const u = { uZ: { value: 0 } }, m = fsMaterial(GLSL_COMMON + NOISE, u);
    for (let i = 0; i < n; i++) { u.uZ.value = (i + .5) / n; fsPass(this.renderer, m, rt, i); } m.dispose(); this.renderer.setRenderTarget(null);
  }
  // write a preset into the bake uniforms
  _load(name) {
    const P = PRESETS[name], u = this.mat.uniforms, D = P.lit || P.disc || P; toDir(u.uSunDir.value, D.az, D.el); for (const k in NAMES) u[k].value.fromArray(P[NAMES[k]]); u.uCirrus.value = P.cirrus; u.uNd.value = P.nd ?? 1; u.uSkyK.value.fromArray(P.skyK); u.uHazeS.value.fromArray(P.hazeS || P.haze); u.uVeil.value.fromArray(P.veil || [0, 0, 0, 0]); { const b = P.band || [0, 0], v = toDir(new THREE.Vector3(), b[0], b[1]); u.uMilky.value.set(v.x, v.y, v.z, P.milky || 0); }
    const L = layoutClouds(P.clouds); u.uBlob.value = L.blobs; u.uBound.value = L.bound; u.uPar.value = L.par; u.uNC.value = L.n;
    const Y = P.layers || []; u.uNL.value = Y.length; Y.forEach((l, i) => { u.uLayA.value[i].set(l.base, l.thick, l.cover, l.scale); u.uLayB.value[i].set(l.stretch, l.ero, l.den, l.wind * DEG); u.uLow.value[i] = l.low ?? 1.3; toDir(u.uLayL.value[i], D.az, l.el ?? D.el); });
    const g = P.gap; u.uGapK.value = g ? g[4] : 0; if (g) u.uGap.value.set(g[0] * DEG, g[1] * DEG, g[2] * DEG, g[3] * DEG);
  }
  _strip(rt, mode, y0, y1) { rt.scissorTest = true; rt.scissor.set(0, y0, rt.width, y1 - y0); rt.viewport.set(0, 0, rt.width, rt.height); this.mat.uniforms.uMode.value = mode; fsPass(this.renderer, this.mat, rt); rt.scissorTest = false; }
  // Skies that are needed soon (names, the nearest first): one strip of the next missing one is baked, one per frame. What nobody asks for is given back while there are more than `keep` sets
  want(names, keep, home) {
    if (this.soft || this.only) return; const S = this.sets; if (this.job) { if (this.job.g.next().done) this.job = null; return; }
    const n = names.find(n => !S[n]), full = Object.keys(S).length; if (n ? full >= keep : full > keep + 1) { const k = Object.keys(S).filter(k => !names.includes(k) && k !== this.a && k !== this.b && k !== home).sort((a, b) => (S[a].used || 0) - (S[b].used || 0))[0]; if (k) { S[k].pano.dispose(); S[k].front.dispose(); delete S[k]; } }
    if (n) this.job = { n, g: this._bake(n, PRESETS[n].plain ? 4 : 40) };
  }
  // bake one sky now
  bake(name) { if (this.job?.n === name) { while (!this.job.g.next().done); this.job = null; return this.sets[name]; } const g = this._bake(name, this.soft ? 1 : 8); let r; do r = g.next(); while (!r.done); return this.sets[name]; }
  *_bake(name, N) {
    const plain = PRESETS[name].plain, fw = plain ? 512 : this.fw >= (SHARP[name] ?? 1e9) || this.soft ? this.fw : Math.round(this.fw * 2 / 3 / 8) * 8, fh = Math.round(fw * (FRONT.el1 - FRONT.el0) / (FRONT.az * 2) / 8) * 8, s = { pano: this._rt(this.pw, this.pw / 2, true), front: this._rt(fw, fh), used: 0 };
    for (const [rt, m] of [[s.pano, 0], [s.front, 1]]) { const K = m ? N : Math.max(1, N >> 1); for (let i = 0; i < K; i++) { this._load(name); this._strip(rt, m, Math.floor(rt.height * i / K), Math.floor(rt.height * (i + 1) / K)); this.renderer.setRenderTarget(null); if (!this.soft) this.renderer.getContext().flush(); yield; } }   // strips keep single draws short (no GPU watchdog, no hitch while he runs)
    { const t = this._rt(fw, fh); this.mBox.uniforms.tA.value = s.front.texture; fsPass(this.renderer, this.mBox, t); s.front.dispose(); s.front = t; }
    this.renderer.setRenderTarget(null); this.sets[name] = s;
  }
  // boot. wait: resolves when the card has worked through what it got (warm.fence)
  async bakeAll(report, wait) { if (this.soft) return; const L = this.only ? [this.only] : SKIES; for (let i = 0; i < L.length; i++) { this.bake(L[i]); await wait?.(); report?.(i + 1, L.length); } }
  // show the mix of two skies (daylight.js). disc: direction of sun or moon
  light(a, b, t, disc, moon, disk, radius, strength, stars) {
    const A = this.sets[a] || this.bake(a), B = t > 0 ? this.sets[b] || this.bake(b) : A, U = this.uDome; this.a = a; this.b = b; this.t = t; A.used = B.used = G.uTime.value; U.uFrontA.value = A.front.texture; U.uFrontB.value = B.front.texture; U.uMix.value = t; U.uStars.value = stars; U.uDiscDir.value.copy(disc); U.uDiskP.value.set(disk, radius, moon, strength);
    if (t > 0) { const m = this.mMix.uniforms; m.tA.value = A.pano.texture; m.tB.value = B.pano.texture; m.uT.value = t; fsPass(this.renderer, this.mMix, this.mixed); this.renderer.setRenderTarget(null); G.uSkyTex.value = this.mixed.texture; } else G.uSkyTex.value = A.pano.texture;
  }
}
export default ctx => ({});
