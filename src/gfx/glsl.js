// GLSL building blocks shared by materials and post passes.
import { INDOOR } from '../config.js';
import { GLSL_LAMPS } from './lamps.js';
export const GLSL_COMMON = /* glsl */`
#define PI 3.14159265359
#define saturate(x) clamp(x, 0.0, 1.0)
float sq(float x){ return x*x; }
float hash11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3 = fract(p3*.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec3 hash32(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3, p3.yxz+33.33); return fract((p3.xxy+p3.yzz)*p3.zyx); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x), f.y); }
float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x), mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x), mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
float luma(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
// chroma of a colour in 2 x 5 bit, exact in a half float
float packHue(vec3 c){ c /= max(c.r+c.g+c.b,1e-4); vec2 q = floor(saturate(c.rb*1.4)*31.+.5); return q.x*32.+q.y; }
vec3 unpackHue(float p){ if (p < 0.) p = -1.-p; float r = floor(p/32.); vec2 q = vec2(r, p-r*32.)/43.4; vec3 c = vec3(q.x, max(1.-q.x-q.y,0.), q.y); return c/max(luma(c),.05); }
vec3 toLin(vec3 c){ return c*(c*(c*.305306011+.682171111)+.012522878); }
vec2 octEnc(vec3 n){ n /= (abs(n.x)+abs(n.y)+abs(n.z)); vec2 e = n.y>=0. ? n.xz : (1.-abs(n.zx))*vec2(n.x>=0.?1.:-1., n.z>=0.?1.:-1.); return e; }
vec3 octDec(vec2 e){ vec3 n = vec3(e.x, 1.-abs(e.x)-abs(e.y), e.y); if(n.y<0.) n.xz = (1.-abs(n.zx))*vec2(n.x>=0.?1.:-1., n.z>=0.?1.:-1.); return normalize(n); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
`;

// Where is this on the ring? He runs through a piece of every place several times (course.js), so a world z is folded back to the S at which things were built
//   ringS(z)          the S that stands there: for what has its exact place (lamps, paint, windows)
//   ringFlow(z)       the S for what belongs to a place as a whole (season, light probe, weather, the character of the water): no jump where the piece begins again
//   ringRel(z, S)     z measured back from the last copy of S: for the light of a gate that stands only once
export const GLSL_RING = /* glsl */`
uniform float uLoop; uniform highp vec4 uLeg[4], uFold[4];
int ringLeg(float z){ return z > uLeg[1].x ? 0 : z > uLeg[2].x ? 1 : z > uLeg[3].x ? 2 : 3; }
float ringS(float z){ vec4 f = uFold[ringLeg(z)]; float d = f.x-z; return mod(f.w+d-f.y*clamp(floor(d/f.y),0.,f.z-1.), uLoop); }
float ringFlow(float z){ vec4 g = uLeg[ringLeg(z)]; float x = g.x-z, m = min(60.,g.w*.44); return mod(g.z+(x < m ? x : x > g.y-m ? x-g.y+g.w : m+(x-m)*(g.w-2.*m)/(g.y-2.*m)), uLoop); }
// near a seam inside a place: S of this side, S as the other side counts it, metres to the seam (+ it lies ahead, - behind; 1e3: none near). For fields that reach across it (light of lamps)
vec3 ringSeam(float z){ vec4 f = uFold[ringLeg(z)]; float d = f.x-z, k = clamp(floor(d/f.y),0.,f.z-1.), u = d-k*f.y, S = f.w+u; vec3 r = u < f.y*.5 ? (k > .5 ? vec3(S,S+f.y,-max(u,1e-4)) : vec3(S,S,1e3)) : k < f.z-1.5 ? vec3(S,S-f.y,f.y-u) : vec3(S,S,1e3); r.xy = mod(r.xy,uLoop); return r; }
float ringBlend(vec3 s, float w){ return .5*(1.-smoothstep(0.,w,abs(s.z))); }      // how much of the other side to take
float ringOnce(float z){ vec4 f = uFold[ringLeg(z)]; return step((f.z-1.)*f.y,f.x-z); }      // 1 in the last pass
float ringRel(float z, float S){ for (int i=0;i<4;i++) { vec4 g = uLeg[i], f = uFold[i]; if (S <= g.z || S > g.z+g.w) continue; return S+(g.x-(S-g.z)-(S > f.w ? (f.z-1.)*f.y : 0.))-z; } return ringS(z); }
`;
// For lists of cards that find their place by themselves: metres from the camera to the copy number e (0: the nearest) of a thing that stands at S and is not further than `back` behind him. 1e5: there is no such copy
export const GLSL_AHEAD = /* glsl */`
float ringTo(float S, float back, int e){ S = mod(S,uLoop); for (int i=0;i<4;i++) { vec4 g = uLeg[i], f = uFold[i]; float u = S-g.z; if (u < 0. || u >= g.w) continue; bool many = S >= f.w && S < f.w+f.y; float d = cameraPosition.z-g.x+u+(S >= f.w+f.y ? (f.z-1.)*f.y : 0.), n = many ? f.z : 1.;
    float k = max(0.,ceil((-back-d)/f.y)); if (k >= n) continue; k += float(e); if (k < n) return d+k*f.y; e = int(k-n+.5); } return 1e5; }
`;

// Environment probes: octahedral maps in a texture array. See gfx/probes.js.
export const ENV_LEVELS = 6;            // roughness levels (+1 irradiance layer)
export const GLSL_ENV = GLSL_RING + /* glsl */`
uniform highp sampler2DArray uEnvTex;
uniform highp sampler2D uZoneLUT;
uniform float uEnvInt;
#define ENV_STRIDE 7.0
vec3 envLayer(vec3 d, float layer){
  float sz = float(textureSize(uEnvTex,0).x);
  vec2 uv = octEnc(d)*.5+.5; uv = (uv*(sz-2.)+1.)/sz;
  return textureLod(uEnvTex, vec3(uv, layer), 0.).rgb;
}
struct ZoneInfo { float a, b, t; float indoorW, indoorH, occH; vec3 ta, tb; };   // a, b: probes, t: mix   occH: typical height of the houses at |x| = 15 (indoors: of the ceiling)   ta, tb: light of the moment / light in which the probe was captured (a zone of the day seen from the dawn must not glow)
ZoneInfo zoneAt(float worldZ){
  float S = ringFlow(worldZ);
  int i = int(S/uLoop*float(textureSize(uZoneLUT,0).x));
  vec4 p = texelFetch(uZoneLUT, ivec2(i,0), 0), q = texelFetch(uZoneLUT, ivec2(i,1), 0);
  ZoneInfo z; z.a = p.x; z.b = p.y; z.t = smoothstep(p.z, p.w, S);
  z.indoorW = q.x; z.indoorH = q.y; z.occH = q.z; z.ta = texelFetch(uZoneLUT, ivec2(i,2), 0).rgb; z.tb = texelFetch(uZoneLUT, ivec2(i,3), 0).rgb; return z;
}
vec3 envSpec1(vec3 d, float rough, float probe){
  float l = 5.*pow(saturate(rough), .6667); float l0 = floor(l);
  vec3 a = envLayer(d, probe*ENV_STRIDE+l0);
  return l0 >= 5. ? a : mix(a, envLayer(d, probe*ENV_STRIDE+l0+1.), l-l0);
}
vec3 envSpec(vec3 d, float rough, ZoneInfo z){
  vec3 c = envSpec1(d, rough, z.a)*z.ta;
  if (z.t > .001 && z.b != z.a) c = mix(c, envSpec1(d, rough, z.b)*z.tb, z.t);
  return c*uEnvInt;
}
vec3 envDiff(vec3 n, ZoneInfo z){
  vec3 c = envLayer(n, z.a*ENV_STRIDE+6.)*z.ta;
  if (z.t > .001 && z.b != z.a) c = mix(c, envLayer(n, z.b*ENV_STRIDE+6.)*z.tb, z.t);
  return c*uEnvInt*(z.indoorW > 0. ? vec3(1.) : vec3(.97,1.04,1.13));            // = irradiance / PI. Outdoors the share of open sky is lifted: a small probe between houses sees too little blue
}
// Parallax-corrected lookup: treats a zone as a street of water between houses (or a hall) that is invariant along the canal, probe at (0, 7.5)
vec3 envParallax(vec3 wp, vec3 R, ZoneInfo z){
  float ind = step(.5, z.indoorW), W = ind > .5 ? 15. : 16.5, H = z.occH;
  if (H < 1.) return R;
  float t = max((sign(R.x)*W-wp.x)/(abs(R.x) < 1e-3 ? 1e-3*(R.x<0.?-1.:1.) : R.x), .5);
  if (ind > .5 && R.y > 1e-3) t = min(t, max((H-wp.y)/R.y, .5));
  vec3 h = vec3(wp.x, wp.y-7.5, 0.)+R*t; h.x = clamp(h.x, -W, W);
  float k = ind > .5 ? 1. : 1.-smoothstep(H, H*1.35, wp.y+R.y*t);
  return normalize(mix(R, normalize(h), k*step(abs(wp.x), W)));
}
// Boat roofs. A probe belongs to a whole zone, so what it shows sharply (houses, gates) stands still on the screen while the roof rushes past: a white scribble that follows the runner. Up here the
// probe only gives the soft glow, at the same roughness in the material and in the combine pass (which takes it out again). Sharp and long on a wet roof are: the sky with its clouds (roofEnv, full resolution),
// everything on the screen (REFLECT), the sun and the lamps.
float roofPlane(vec3 wp, vec3 N){ return smoothstep(.72,.9,N.y)*(1.-smoothstep(.12,.4,abs(wp.y-3.8))); }
float probeRough(vec3 wp, vec3 N, float r){ return max(r, .24*roofPlane(wp, N)); }
vec2 dfgApprox(float NoV, float rough){
  const vec4 c0 = vec4(-1.,-.0275,-.572,.022), c1 = vec4(1.,.0425,1.04,-.04);
  vec4 r = rough*c0+c1; float a004 = min(r.x*r.x, exp2(-9.28*NoV))*r.x+r.y;
  return vec2(-1.04,1.04)*a004+r.zw;
}
`;

// Cascaded sun shadows. 4 cascades in a 2x2 atlas.
export const GLSL_SHADOW = /* glsl */`
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShadowM[4];
uniform vec4 uShadowTexel;
uniform float uShadowOn, uFrame; uniform vec2 uShadowQ;      // uShadowQ: taps (0 = 8), 1 = the edge of a shadow widens with the distance to what throws it. In the two mirrors: 5 and 0 (pipeline.js)
float shadowTap(vec3 q, int c){
  vec2 o = vec2(float(c&1), float(c>>1))*.5;
  return textureLod(uShadowMap, vec3(q.xy*.5+o, q.z), 0.);
}
int shadowCascade(vec3 wp, out vec3 q){
  for (int c=0;c<4;c++){ q = (uShadowM[c]*vec4(wp,1.)).xyz; if (all(greaterThan(q, vec3(.012,.012,.0))) && all(lessThan(q, vec3(.988,.988,1.)))) return c; }
  return -1;
}
// cheap single tap — volumetrics, particles
float shadow1(vec3 wp){ vec3 q; int c = shadowCascade(wp, q); return c<0 ? 1. : shadowTap(q, c); }
float gSun = 1.;      // share of the sun that reaches this pixel besides the shadow map: leaves and panes of the wood and the halls (sunHere in world/indoor_light.js)
float gPen = 0.;      // a surface may ask for a softer shadow: least radius of the blur in metres (water: light spreads below the surface)
// 8 rotated Vogel taps (each a hardware 2x2 PCF); the noise is resolved by the TAA. Cascades cross-fade by dithering.
float sunShadow(vec3 wp, vec3 Ng, vec2 fragCoord){
  if (uShadowOn < .5) return 1.;
  float n = ign(fragCoord + mod(uFrame,32.)*5.588238);
  vec3 q; int c = -1; float m = .012+.05*n;
  for (int k=0;k<4;k++){ q = (uShadowM[k]*vec4(wp,1.)).xyz; vec3 a = abs(q-.5); if (max(a.x,a.y) < .5-(k==3 ? .012 : m) && a.z < .5) { c = k; break; } }
  if (c < 0) return 1.;
  float fade = 1.; if (c == 3) { vec2 a = abs(q.xy-.5); fade = saturate((.488-max(a.x,a.y))*9.); }       // the outermost map ends in a gradient: a dithered end would leave stipple on far facades
  float texel = uShadowTexel[c], half_ = float(textureSize(uShadowMap,0).x>>1);
  float rw = max(max(c==0 ? .03 : c==1 ? .055 : c==2 ? .11 : .25, texel*1.15), gPen);       // penumbra radius in metres
  // Quays and water: most edges there come from eaves, trees and ramparts 30 to 150 m away, and the disk of the low sun blurs those over a metre and more. Is something at least 30 m nearer to the sun
  // cutting through a wide kernel? Then use that kernel. Shadows of boats and people stay as they are
  // The flecks of sun in the wood and the halls have a soft edge of their own (gPen, sunHere). The search below found a crown at 12 m in one pixel and one at 95 m in the next: narrow and wide edges side by side, salt and pepper on every deck
  float wd = gPen < .25 && wp.y > 2.2 && dot(Ng,Ng) < 2. ? 1.-smoothstep(.08,.155,gPen) : 1.;
  if (uShadowQ.y > .5 && wd > 0.) {      // contact hardening. The map can only be asked "is something nearer to the sun than this?", so it is asked for things at least 1.2, 4, 12 .. m away, each time as far round the ray as the disc of a hazy sun is wide there
    const float DS[5] = float[5](1.2,4.,12.,36.,95.); float D = 0.; vec3 g = (uShadowM[c]*vec4(wp+Ng*(texel*1.5+.02),1.)).xyz;
    for (int i=0;i<5;i++) { float a = n*6.2831853+float(i)*2.4, r = DS[i]*.011*(.35+.65*fract(n*7.13+float(i)*.618))/max(texel,1e-4)/half_; if (shadowTap(vec3(g.xy+vec2(cos(a),sin(a))*r, g.z-DS[i]/1100.), c) < .5) D = DS[i]; }
    rw = max(max(c == 0 ? .014 : rw*.7, texel*1.1), max(min(D*.0125,.85)*wd, gPen)); }
  else if (c > 0 && wp.y < 2.2) { vec3 g = (uShadowM[c]*vec4(wp+Ng*.8, 1.)).xyz; g.z -= .0273; float R = .8/texel/half_, f = 0.; for (int i=0;i<4;i++){ float a = n*6.2831853+float(i)*1.5708; f += shadowTap(vec3(g.xy+vec2(cos(a),sin(a))*R*(i>1?.5:1.), g.z), c); } if (f > .05 && f < 3.95) rw = .8; }
  q = (uShadowM[c]*vec4(wp + Ng*(rw+texel*1.7), 1.)).xyz;                         // offset that clears a plane for any light angle: the radius of the kernel and the diagonal of the 2x2 filter. With less, rings of false shadow stand round the sun's glint on every flat roof
  float ang = n*6.2831853, rad = rw/max(texel,1e-4)/half_, s = 0.;
  int nt = uShadowQ.x > 0. ? int(uShadowQ.x) : 8; for (int i=0;i<16;i++){ if (i >= nt) break; float r = sqrt((float(i)+.5)/float(nt))*rad, a = ang + float(i)*2.39996; s += shadowTap(vec3(q.xy+vec2(cos(a),sin(a))*r, q.z), c); }
  return mix(1., s/float(nt), fade);
}
`;

// Baked panorama lookup (written by gfx/sky.js)
export const GLSL_SKY = /* glsl */`
uniform sampler2D uSkyTex;
vec3 skyColor(vec3 d){
  float el = asin(clamp(d.y,-1.,1.));
  float v = el >= 0. ? .06+.94*pow(el/1.5707963, .62) : .06*(1.+el/1.5707963*1.);
  float u = atan(d.x, -d.z)/6.2831853+.5;                // u=.5 looks down the track
  vec4 t = textureLod(uSkyTex, vec2(u, v), 0.);
  return t.rgb;
}
`;

// What a roof mirrors where the screen-space reflections find nothing: soft light of the probe, and the more polished or wet the deck is, the more the real sky of the moment, sharp, with its clouds and the glow
// around the sun. The sky is infinitely far away, so it may stand still on the screen. Above the houses only; the probe knows what else covers it (forest, halls): the sky never gets much brighter than its glow.
// es: envSpec at probeRough. Used by shade() and by the combine pass, which replaces it: both must call it with the same numbers.   needs GLSL_ENV
export const GLSL_ROOF = GLSL_SKY + /* glsl */`
vec3 roofEnv(vec3 wp, vec3 N, vec3 R, float rough, ZoneInfo zi, vec3 es){
  float k = roofPlane(wp,N)*(1.-smoothstep(.14,.44,rough)); if (k < .01 || (zi.indoorW > 0. && abs(wp.x) < zi.indoorW)) return es;
  R.y = max(R.y,.015); R = normalize(R); float h = wp.y+R.y*(16.5-wp.x*(R.x<0.?-1.:1.))/max(abs(R.x),.01), S = ringFlow(wp.z); k *= zi.occH < 1. ? 1. : smoothstep(zi.occH*.7,zi.occH*1.25,h);
  k *= 1.-.90*smoothstep(650.,676.,S)*(1.-smoothstep(1058.,1062.,S));       // crowns and roofs close over the canal in the wood and in the halls
  vec3 c = skyColor(R)*uEnvInt; c = mix(c, vec3(luma(c)), .30);           // old lacquer and damp wood take some of the blue away
  c *= min(1., 3.*luma(es)/max(luma(c),1e-4)); return mix(es, c, k);
}
`;

// PBR shading used by every surface.
export const GLSL_SHADE = /* glsl */`
uniform vec3 uSunDir, uSunColor; uniform vec4 uGlint;      // uGlint: direction of the disc one sees, strength of its highlight (the moon hangs lower than the light that serves as moonlight comes from)
struct Surf {
  vec3 albedo; float metal; float rough; vec3 N; vec3 Ng; vec3 emissive;
  float ao;        // baked occlusion (affects ambient only)
  float f0;        // dielectric reflectance (default .04)
  float trans;     // translucency (leaves, cloth): fraction of sun transmitted
  vec3  transCol;
  float sheen;     // fabric rim
  float coat;      // clear coat 0..1
  float specOcc;   // extra multiplier on env specular (1 = none)
};
Surf surfInit(){ Surf s; s.albedo=vec3(.5); s.metal=0.; s.rough=.7; s.N=vec3(0,1,0); s.Ng=s.N; s.emissive=vec3(0); s.ao=1.; s.f0=.04; s.trans=0.; s.transCol=vec3(1); s.sheen=0.; s.coat=0.; s.specOcc=1.; return s; }
float D_GGX(float NoH, float a){ float a2=a*a; float d=(NoH*a2-NoH)*NoH+1.; return a2/(PI*d*d+1e-7); }
float V_Smith(float NoV, float NoL, float a){ float k=a*.5; return .25/((NoV*(1.-k)+k)*(NoL*(1.-k)+k)); }
vec3 F_Sch(vec3 f0, float u){ return f0+(max(vec3(saturate(dot(f0,vec3(16.7)))),f0)-f0)*pow(1.-u,5.); }      // cloth and the like, below 2 %, have no white edge
${GLSL_LAMPS}
// Closed halls know no time of day: from the gate of the mill to the gate of the storehouse every lamp burns at full strength, although it is noon outside (uLamp of everything that comes after shade() is this, see below)
float lampsAt(vec3 p){ float S = ringFlow(p.z); return abs(p.x) < ${INDOOR.HALF_W + 1}. && p.y < ${INDOOR.HEIGHT + 1}. ? mix(uLamp, 1., smoothstep(${INDOOR.S0}.,${INDOOR.S0 + 16}.,S)*(1.-smoothstep(${INDOOR.S1 - 16}.,${INDOOR.S1}.,S))) : uLamp; }
// the point of the sun's disc that lies nearest to the mirrored ray: on gloss the highlight is a small round sun and not a pin prick
vec3 discDir(vec3 L, vec3 R){ const float r = .0105; float c = dot(L,R); if (c > .99994) return R; vec3 q = R-c*L; return normalize(L+q*(r/max(length(q),1e-4))); }
// What the sunlit quay throws back. The probe hangs in the middle of the canal, 7 m up, and mostly sees dark water; a wall that stands on pale paving gets nearly half of its light from below: the undersides of
// eaves, the ground floors, the shady row on the right. Albedo of the ground .42, some two thirds of it in the sun, falling off with the height. Nothing in the forest (occH) and next to nothing under a low sun
vec3 groundBounce(vec3 wp, vec3 N, ZoneInfo zi){
  if (zi.indoorW > 0. && abs(wp.x) < zi.indoorW) return vec3(0.); float h = max(wp.y-1.6,0.)*.16;
  return uSunColor*vec3(.095,.087,.074)*saturate(uSunDir.y)*(.5-.5*N.y)*mix(.3,1.,smoothstep(9.,13.,abs(wp.x)))*(1.-smoothstep(12.,20.,zi.occH))/(1.+h*h);
}
vec3 gFa;            // hue of the env-specular weight of the last shade() call (metal colour), stored for the reflection pass
// returns lit colour; ambRatio = share of ambient light (post AO is applied only to that share); refl = env-specular weight for SSR
vec3 shade(Surf s, vec3 wp, vec3 V, vec2 fragCoord, out float ambRatio, out float refl){
  ZoneInfo zi = zoneAt(wp.z);
  vec3 N = s.N; float NoV = clamp(dot(N,V), 1e-3, 1.);
  vec3 L = uSunDir; float NoLr = dot(N,L); float NoL = saturate(NoLr);
  float sun = 1.;
  bool in_ = zi.indoorW > 0. && abs(wp.x) < zi.indoorW && wp.y < zi.indoorH;            // closed buildings: only what the shadow map lets in (skylights, portals), nothing beyond its reach
  if ( (NoL > 0. || s.trans > 0.)) { sun *= gSun*sunShadow(wp, dot(s.Ng,L) < 0. ? -s.Ng : s.Ng, fragCoord);
    float far = smoothstep(300., 420., length(wp.xz-cameraPosition.xz));            // beyond the last cascade: the shadow of a row of houses of the usual height of the zone
    if (in_) sun *= 1.-far; else if (far > 0. && zi.occH > 1. && abs(wp.x) < 15.) sun *= mix(1., smoothstep(zi.occH*.7, zi.occH*1.25, wp.y+L.y*(15.-wp.x*sign(L.x))/max(abs(L.x),.05)), far); }
  // long way through the haze: a kilometre out the lit side of a house is only a shade lighter than the mist, and its glancing highlight is gone (no white outlines on the far town)
  float md = length(wp-cameraPosition); sun *= mix(1., .55, smoothstep(320., 900., md));
  vec3 F0 = mix(vec3(s.f0), s.albedo, s.metal);
  vec3 dif = s.albedo*(1.-s.metal);
  float a = max(s.rough*s.rough, .003);
  float va; { vec3 dx = dFdx(N), dy = dFdy(N); va = min(.35*(dot(dx,dx)+dot(dy,dy)), .16); a = sqrt(a*a+va); }      // va: the coat below gets it as well, or lacquer glitters. specular anti-aliasing: normals that vary inside the pixel widen the sun highlight (direct light only, reflections stay sharp)
  float dim = uGlint.w; if (dim < .5) { float rf = smoothstep(.72,.9,N.y)*step(2.,wp.y); a = mix(a, max(a,.10), rf); dim *= 1.-.6*rf; }      // the moon on roofs, snow and paving is a wide, weak sheen; its sharp path belongs to the water
  vec3 Lg = discDir(uGlint.xyz, reflect(-V,N)); float NoLg = saturate(dot(N,Lg)); vec3 H = normalize(Lg+V); float NoH = saturate(dot(N,H)), VoH = saturate(dot(V,H));
  vec3 F = F_Sch(F0, VoH);
  vec3 spec = D_GGX(NoH, max(a,.012))*V_Smith(NoV, NoLg, a)*F*NoLg*dim*(1.-.9*smoothstep(240., 700., md));
  vec2 dfg = dfgApprox(NoV, s.rough); vec3 ms = 1.+F0*(1./max(dfg.x+dfg.y,.08)-1.); spec *= ms;      // rough metal: light that bounces from grain to grain is not lost (one scatter only would make old gold and iron too dark)
  vec3 direct = (dif/PI*(1.-F)*NoL + spec*step(1e-4,NoL))*uSunColor*sun;
  if (s.trans > 0.) direct += s.transCol*s.trans*saturate(-NoLr*.8+.2)*uSunColor*sun/PI*(1.+3.*pow(saturate(dot(-V,L)),6.));
  vec3 cSun = vec3(0.); if (s.coat > 0.) cSun = D_GGX(NoH,sqrt(1.44e-4+va*.6))*V_Smith(NoV,NoLg,.01)*(.04+.96*pow(1.-VoH,5.))*s.coat*NoLg*dim*step(1e-4,NoL)*uSunColor*sun;      // the sun in the coat lies on top of everything: added after the coat has taken its share from what is below
  // ambient
  vec3 irr = envDiff(N, zi)+groundBounce(wp, N, zi);
  vec3 Fa = min((F0*dfg.x+dfg.y)*ms, vec3(1.));
  vec3 R = reflect(-V, N); R = normalize(mix(R, N, sq(s.rough)*.6));
  float so = s.specOcc*saturate(pow(NoV+s.ao, exp2(-16.*s.rough-1.))-1.+s.ao);
  float rp = roofPlane(wp, N), pr = probeRough(wp, N, s.rough); vec3 es = roofEnv(wp, N, R, s.rough, zi, envSpec(envParallax(wp, R, zi), pr, zi));
  vec3 amb = dif*irr*s.ao*(1.-Fa) + es*Fa*so;
  if (s.sheen > 0.) { float sh = pow(1.-NoV, 3.)*s.sheen; amb += irr*sh*s.albedo*1.5*s.ao; direct += s.albedo*sh*uSunColor*sun*saturate(NoLr*.5+.5)*.25; }
  // the lamps near by. Clear coat and a film of water give them back sharply, whatever lies below
#ifndef NO_LAMPS
  { float al = mix(max(a,.022), min(a,sqrt(.002+va*.6)), s.coat); vec3 lsp, lE = lampLight(wp, N, V, NoV, al, mix(F0, max(F0,vec3(.04)), s.coat), md, lampsAt(wp), lsp);
    if (lE.r+lE.g+lE.b > 0.) direct += (dif*lE*(1.-.5*F0)+lsp*ms*step(.01,s.specOcc)+s.transCol*s.trans*lE*.35+s.albedo*lE*s.sheen*(1.-NoV)*.4)*mix(1.,s.ao,.6); }
#endif
  float coatF = 0.;
  if (s.coat > 0.) { coatF = (.04+.96*pow(1.-NoV,5.))*s.coat; vec3 Rc = reflect(-V, s.Ng); vec3 ec = envSpec(envParallax(wp,Rc,zi), mix(.04,pr,rp), zi); amb = amb*(1.-coatF)+ec*coatF*s.ao; direct = direct*(1.-coatF)+cSun; }
  vec3 c = direct+amb+s.emissive;
  ambRatio = saturate(luma(amb)/(luma(c)+1e-4));
  refl = saturate(luma(Fa)*so + coatF); gFa = Fa*so + coatF;
  return c;
}
// All surface shaders come after this line, so for them uLamp is the value of the place
#define uLamp lampsAt(vWPos)
`;
