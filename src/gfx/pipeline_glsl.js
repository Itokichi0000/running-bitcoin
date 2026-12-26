// Shaders of the post pipeline (see pipeline.js for the frame graph).
import { GLSL_COMMON, GLSL_ENV, GLSL_ROOF, GLSL_SHADOW, GLSL_SKY } from './glsl.js';

// camera helpers. uPj = (1/P0, 1/P5, P8, P9), uZp = (P10, P14)
const CAM = /* glsl */`
uniform vec3 uCam; uniform mat4 uInvVP; uniform vec2 uRes; uniform vec4 uPj; uniform vec2 uZp; uniform vec3 uSunDir, uSunColor;
vec3 worldPos(vec2 uv, float d){ vec4 p = uInvVP*vec4(uv*2.-1., d*2.-1., 1.); return p.xyz/p.w; }
float linZ(float d){ return uZp.y/(d*2.-1.+uZp.x); }
`;

// ---------------------------------------------------------------------------------------------------------------------
// Air. Outside: exponential height fog whose colour is the blurred sky behind it (things melt INTO the sky: warm towards
// the sun, cooler away) plus a second, low layer of mist over the water. Inside the box of the closed buildings (INDOOR): uniform dust lit by the local probe. Exact box split, no zone popping.
// ---------------------------------------------------------------------------------------------------------------------
const BAD = /[?&]nan\b/.test(globalThis.location?.search) ? 'vec3(0.,40.,40.)' : 'vec3(0.)';      // see materials.js
export const GLSL_AIR = /* glsl */`
uniform sampler2D tFogSky; uniform vec4 uTun, uFog; uniform vec3 uMist; uniform float uPhase, uGate;    // uTun: zNear, zFar, halfW, height   uFog: density, 1/scale height, indoor density, thicker towards the sun   uMist: density, 1/height of the low mist, gain of the shafts inside   uGate: how far the last gate of the storehouse stands open for this camera, 0..1
vec3 skyBlur(vec3 d){ return textureLod(tFogSky, vec2(atan(d.x,-d.z)/6.2831853+.5, saturate((asin(clamp(d.y,-1.,1.))+.1745)/1.2217)), 0.).rgb; }
float phase(float mu){ float g = .62; return .9*(1.-g*g)/(12.566*pow(1.+g*g-2.*g*mu, 1.5))+.012; }
bool inTun(vec3 p){ return p.z < uTun.x-4. && p.z > uTun.y+4.; }
vec2 tunSpan(vec3 ro, vec3 rd, float dist){
  vec3 iv = 1./(abs(rd)+1e-5)*vec3(rd.x<0.?-1.:1., rd.y<0.?-1.:1., rd.z<0.?-1.:1.);
  vec3 a = (vec3(-uTun.z,-9.,uTun.y)-ro)*iv, b = (vec3(uTun.z,uTun.w,uTun.x)-ro)*iv, lo = min(a,b), hi = max(a,b);
  float t0 = max(max(max(lo.x,lo.y),lo.z),0.), t1 = min(min(min(hi.x,hi.y),hi.z),dist); return t0 < t1 ? vec2(t0,t1) : vec2(dist);
}
float airOut(vec3 ro, vec3 rd, float a, float b){           // transmittance of outside air between a and b
  if (b <= a) return 1.; float k = rd.y*uFog.y, y0 = max(ro.y+rd.y*a, -2.), L = b-a;
  float h = exp(-max(y0,0.)*uFog.y)*(abs(k*L) < 1e-3 ? L : (1.-exp(-clamp(k*L,-6.,40.)))/k), m = 0.;
  if (uMist.x > 0.) { k = rd.y*uMist.y; m = uMist.x*exp(-max(y0,0.)*uMist.y)*(abs(k*L) < 1e-3 ? L : (1.-exp(-clamp(k*L,-6.,40.)))/k); m = max(m,0.)*smoothstep(24.,130.,L); m /= 1.+m*.45; }
  float t = pow(uFog.x*mix(.7,uFog.w,smoothstep(.2,.97,dot(rd,uSunDir)))*max(h,0.), 2.2);      // Mie haze: thicker towards the sun. Steep on purpose: 2 % at 100 m, 8 % at 200 m, 60 % at 700 m, so that near shade stays dark and the distance stays misty
  return exp(-t/(1.+t*.32)-m);                                                                     // never fully opaque: the far shore stays a silhouette against the brighter sky
}
// returns in-scattered light, T = transmittance. inside only (sky pixels): the outside part is already in the sky
vec3 air(vec3 ro, vec3 rd, float dist, bool sky, out float T){
  vec2 s = tunSpan(ro, rd, dist); vec3 c = vec3(0.); T = 1.;
  vec3 hz = skyBlur(normalize(vec3(rd.x, max(rd.y,0.)*.7+.035, rd.z)))*mix(.80,.92,smoothstep(-.1,.85,dot(rd,uSunDir)))+uSunColor*phase(dot(rd,uSunDir))*uPhase;
  // Thin air scatters blue first: the nearer layers of haze are cool and clear, only the far ones and those in front of the sun take on the colour of the horizon. One colour for all of them was brown milk over everything from 40 m on
  if (!sky) { float t = airOut(ro, rd, 0., s.x), k = max(smoothstep(.06,.55,1.-t), .85*smoothstep(.62,.985,dot(rd,uSunDir))); vec3 q = hz*vec3(.70,.95,1.34); c = mix(q*(luma(hz)/max(luma(q),1e-4)), hz, k)*(1.-t); T = t; }
  if (s.y > s.x) {
    ZoneInfo z = zoneAt(clamp(ro.z+rd.z*min(mix(s.x,s.y,.6), s.x+95.), uTun.y+28., uTun.x-28.)); float L = s.y-s.x;
    float t = exp(-pow(uFog.z*L,1.8)); vec3 ci = envDiff(vec3(0.,1.,0.), z)*.75+envDiff(normalize(vec3(rd.x*.3,.2,rd.z)), z)*.45;
    c += ci*T*(1.-t); T *= t;
    // daylight that falls in through the exit and hangs in the dust of the last 100 m: integral of exp(-distance to the portal/35 m) along the ray
    if (rd.z < -.05) { float e1 = ro.z+rd.z*s.y-uTun.y, e0 = ro.z+rd.z*s.x-uTun.y; t = exp(-uFog.z*.42*35.*uGate/-rd.z*smoothstep(4.,60.,L)*max(exp(-max(e1,0.)/35.)-exp(-max(e0,0.)/35.),0.)); c += hz*T*(1.-t); T *= t; }
    if (!sky && dist > s.y) { t = airOut(ro, rd, s.y, dist)*exp(-.55*smoothstep(8.,60.,L)*smoothstep(0.,190.,dist-s.y)); c += hz*T*(1.-t); T *= t; }      // seen out of the dark the air behind the portal is a bright mist
  }
  return c;
}
`;

// blurred, sun-less panorama used as fog colour. 64x32: azimuth x elevation -10..60 deg
export const FOGSKY = GLSL_COMMON + GLSL_SKY + /* glsl */`out vec4 o;
void main(){ float az=(vUv.x-.5)*6.2831853, el=vUv.y*1.2217-.1745; vec3 s=vec3(0.); float w=0.;
  for(int j=-2;j<=2;j++)for(int i=-7;i<=7;i++){ float a=az+float(i)*.085, e=clamp(el+float(j)*.06,.015,1.5); float k=exp(-float(i*i)*.045-float(j*j)*.3);
    vec3 c=skyColor(vec3(sin(a)*cos(e), sin(e), -cos(a)*cos(e))); c*=1./(1.+max(luma(c)-.9,0.)*.9); s+=c*k; w+=k; }
  o=vec4(s/w,1.); }`;

// ---------------------------------------------------------------------------------------------------------------------
// Ground-truth ambient occlusion, half res. o = (visibility, linear depth)
// GI (tiers high and ultra, `gi` in quality.js): what closes the horizon is not only dark, it is lit itself and sends its light over: red of a gate on wet planks, gold of the box on his back and scarf, a sunlit deck on the hull beside it.
// Every sample that rises above the horizon found so far gives its own colour, times the part of the sky that it covers (the same integral that the occlusion is made of, so light and shade add up). oG = irradiance / PI
// ---------------------------------------------------------------------------------------------------------------------
export const AO = GLSL_COMMON + CAM + /* glsl */`
uniform sampler2D tD, tN; uniform mat3 uV3; uniform float uFrame, uProjPx; layout(location=0) out vec4 o;
#ifdef GI
uniform sampler2D tC; layout(location=1) out vec4 oG;
#define STEPS 6
float arc(float h, float n, float cn, float sn){ return (cn+2.*h*sn-cos(2.*h-n))*.25; }
#else
#define STEPS 4
#endif
vec3 vp(vec2 uv, float z){ return vec3((uv.x*2.-1.+uPj.z)*z*uPj.x, (uv.y*2.-1.+uPj.w)*z*uPj.y, -z); }
float fa(float x){ return acos(clamp(x,-1.,1.)); }
void main(){
#ifdef GI
  oG = vec4(0.);
#endif
  ivec2 sz = textureSize(tD,0), p = min(ivec2(gl_FragCoord.xy)*2, sz-1); float d = texelFetch(tD,p,0).r; if (d >= 1.) { o = vec4(1.,4000.,0.,1.); return; }
  vec2 px = 1./vec2(sz), uv = (vec2(p)+.5)*px; float z = linZ(d); vec3 P = vp(uv,z), V = normalize(-P), N = normalize(uV3*octDec(texelFetch(tN,p,0).xy));
  if (dot(N,V) < 0.) N = normalize(N-V*dot(N,V)*1.02);
  float R = clamp(z*.11, .9, 6.), rp = min(R*uProjPx/z, 110.); if (rp < 2.) { o = vec4(1.,z,0.,1.); return; }
#ifdef GI
  float Rg = clamp(z*.22, 1.6, 12.); rp = min(Rg*uProjPx/z, float(sz.y)*.16); vec3 gi = vec3(0.);      // light comes from further away than the dark of a corner
#endif
  float n1 = ign(gl_FragCoord.xy+mod(uFrame,8.)*5.588238), n2 = fract(n1*7.13+mod(uFrame,8.)*.618), vis = 0.;
  for (int s=0;s<AO_SLICES;s++){
    float ph = (float(s)+n1)*PI/float(AO_SLICES); vec2 om = vec2(cos(ph),sin(ph)); vec3 D = vec3(om,0.), OD = D-dot(D,V)*V, ax = normalize(cross(D,V)), pn = N-ax*dot(N,ax);
    float pl = length(pn)+1e-5, n = (dot(OD,pn)<0.?-1.:1.)*fa(dot(pn,V)/pl), cn = dot(pn,V)/pl; vec2 hc = vec2(cos(n+1.5708), cos(n-1.5708)); vec2 lo = hc;
  #ifdef GI
    vec2 hg = hc; float sn = sin(n);
  #endif
    for (int j=0;j<STEPS;j++){ float t = (float(j)+n2)/float(STEPS); t = t*t*rp+1.5; vec2 q = om*t*px;
      vec2 ua = uv+q, ub = uv-q; vec3 a = vp(ua,linZ(textureLod(tD,ua,0.).r))-P, b = vp(ub,linZ(textureLod(tD,ub,0.).r))-P; float la = length(a), lb = length(b);
      float fa_ = saturate(1.6-1.6*la/R), fb = saturate(1.6-1.6*lb/R), ca = dot(a,V)/max(la,1e-4), cb = dot(b,V)/max(lb,1e-4);
      hc.x = max(hc.x, mix(lo.x, ca, fa_)); hc.y = max(hc.y, mix(lo.y, cb, fb));
  #ifdef GI
      if (ca > hg.x && la < Rg) { vec3 m = uV3*octDec(textureLod(tN,ua,0.).xy); float f = smoothstep(-.05,.30,-dot(m,a)/max(la,1e-4))*saturate(3.-3.*la/Rg), k = max(arc(min(fa(hg.x),n+1.5708),n,cn,sn)-arc(min(fa(ca),n+1.5708),n,cn,sn),0.); vec3 c = textureLod(tC,ua,0.).rgb; c *= 1./(1.+max(luma(c)-1.5,0.)*.45); gi += c*(k*f*pl); hg.x = ca; }
      if (cb > hg.y && lb < Rg) { vec3 m = uV3*octDec(textureLod(tN,ub,0.).xy); float f = smoothstep(-.05,.30,-dot(m,b)/max(lb,1e-4))*saturate(3.-3.*lb/Rg), k = max(arc(max(-fa(hg.y),n-1.5708),n,cn,sn)-arc(max(-fa(cb),n-1.5708),n,cn,sn),0.); vec3 c = textureLod(tC,ub,0.).rgb; c *= 1./(1.+max(luma(c)-1.5,0.)*.45); gi += c*(k*f*pl); hg.y = cb; }
  #endif
    }
    float h0 = n+max(-fa(hc.y)-n,-1.5708), h1 = n+min(fa(hc.x)-n,1.5708);
    vis += pl*(cn+2.*h0*sin(n)-cos(2.*h0-n)+cn+2.*h1*sin(n)-cos(2.*h1-n))*.25;
  }
  o = vec4(clamp(vis/float(AO_SLICES),.02,1.), z, 0., 1.);
#ifdef GI
  gi /= float(AO_SLICES); oG = vec4(gi.r+gi.g+gi.b < 1e4 ? max(gi,0.) : vec3(0.), 1.);
#endif
}`;
// LAST: the second direction of the blur also mixes in the last frame (moved to where the point was), which is what makes the bounced light quiet with two slices
export const AOBLUR = GLSL_COMMON + CAM + /* glsl */`uniform sampler2D tA; uniform vec2 uDir; layout(location=0) out vec4 o;
#ifdef GI
uniform sampler2D tG, tHA, tHG, tV, tD; uniform mat4 uPrevVP; uniform float uReset, uLast; layout(location=1) out vec4 oG;
#endif
void main(){ vec2 c=textureLod(tA,vUv,0.).xy, px=uDir/vec2(textureSize(tA,0)); float s=c.x, w=1., k=14./c.y;
#ifdef GI
  vec3 g3 = textureLod(tG,vUv,0.).rgb;
#endif
  for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 u=vUv+px*float(i), t=textureLod(tA,u,0.).xy; float g=exp(-float(i*i)*.12)*max(1.-abs(t.y-c.y)*k,0.); s+=t.x*g; w+=g;
#ifdef GI
    g3 += textureLod(tG,u,0.).rgb*g;
#endif
  } o=vec4(s/w,c.y,0.,1.);
#ifdef GI
  oG = vec4(g3/w,1.);
  if (uLast > .5 && uReset < .5 && c.y < 2000.) { ivec2 p = min(ivec2(gl_FragCoord.xy)*2, textureSize(tD,0)-1); vec3 wp = worldPos((vec2(p)+.5)/vec2(textureSize(tD,0)), texelFetch(tD,p,0).r)-texelFetch(tV,p,0).xyz; vec4 q = uPrevVP*vec4(wp,1.); vec2 h = q.xy/max(q.w,.01)*.5+.5;
    if (q.w > .1 && all(greaterThan(h,vec2(0.))) && all(lessThan(h,vec2(1.)))) { vec2 a = textureLod(tHA,h,0.).xy; float m = .86*saturate(2.-abs(a.y-q.w)/(q.w*.03+.02)); o.x = mix(o.x,a.x,m); oG.rgb = mix(oG.rgb,textureLod(tHG,h,0.).rgb,m); } }
#endif
}`;

// ---------------------------------------------------------------------------------------------------------------------
// Screen-space reflections, half res: wet floors, lacquer, roofs, metal. (The canal reads the planar mirror by itself, at full resolution, and stores no reflectance here: gfx/water_glsl.js.)
// One GGX-distributed ray per pixel marches the depth buffer, denoised by REFLECT_T. o0 = radiance*conf, conf  o1 = hit distance, hit motion
// ---------------------------------------------------------------------------------------------------------------------
//   Decks (y = 3.8, looking up): the picture of the deck mirror (pipeline._mirror), several reads per pixel, each one a possible tilt of the ground wood inside this pixel. The tilt lengthens an image towards the viewer and hardly ever sideways,
//   what stands on the deck stays sharp at its foot and grows softer with its height: that is what a wet board looks like. No ray through the screen there: it knows neither the sky nor what hides behind the runner, and left black streaks
//   Wet quays and steps read the picture of the water in the same way, everything else (lacquered boxes, metal, tiles) marches the depth buffer. Where nothing answers conf is 0 and the probe stays.
export const REFLECT = GLSL_COMMON + GLSL_ENV + CAM + GLSL_AIR + /* glsl */`
uniform sampler2D tC, tN, tD, tV; uniform mat4 uVPj; uniform float uFrame;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
#ifdef QUAY
uniform sampler2D tMir, tMirV, tMirD; uniform mat4 uMirVP, uMirIVP; uniform vec4 uMir;
#endif
#ifdef DECK_TAPS
#define USE_DECK
uniform sampler2D tDk, tDkV, tDkD; uniform mat4 uDkVP, uDkIVP; uniform vec4 uDk;
#endif
#if defined(DECK_TAPS) || defined(QUAY)
#ifndef DECK_TAPS
#define DECK_TAPS 4
#endif
const float BEND = 6.;
vec2 pUV(mat4 m, vec3 p){ vec4 c = m*vec4(p,1.); return c.xy/max(c.w,.01)*.5+.5; }
float pDist(sampler2D z, mat4 m, vec2 uv, vec3 q, vec3 R){ uv = clamp(uv,.001,.999); float d = textureLod(z,uv,0.).r; if (d >= 1.) return 400.; vec4 p = m*vec4(uv*2.-1.,d*2.-1.,1.); return clamp(dot(p.xyz/p.w-q,R),.02,400.); }
// P: (on, height of the plane, focal length in pixels of the picture). rgb radiance, a how much of it the picture knows. D: how far away the mirrored thing is, mv: how it moves
// The tilt of the boards moves the image of a thing by at most what it moves something BEND metres away, the rest of it only makes far things softer: a full bend put a lantern 30 m ahead a metre aside in every board, oil on water instead of polish.
// The distances are read with a little shake (js), or the outline of a lantern in the image follows the texels of the small picture in stairs
vec4 planar(sampler2D C, sampler2D Z, mat4 M, mat4 IM, vec4 P, vec3 q, vec3 I, float dist, vec3 N, float a, float n1, float n2, out float D, out vec2 uv){
  vec2 ts = 1./vec2(textureSize(C,0)), js = (vec2(n1,n2)-.5)*1.6*ts; vec3 R = vec3(I.x,-I.y,I.z); D = pDist(Z,IM,pUV(M,q)+js,q,R); vec2 nt = N.xz; float bk = min(1.,BEND/D); N = normalize(vec3(nt.x*bk,N.y,nt.y*bk)); R = reflect(I,N); R.y = max(R.y,.008); R = normalize(R); D = pDist(Z,IM,pUV(M,q+R*D)+js,q,R); uv = pUV(M,q+R*D); a = max(a, min(length(nt)*(1.-bk)*.55,.05));
  vec3 T = normalize(vec3(I.x,0.,I.z)+vec3(0.,0.,-1e-4)), B = vec3(-T.z,0.,T.x), c = vec3(0.); float w = 0., k = 0., sp = 2.*a*P.z*D/(D+dist), lod = clamp(log2(1.+max(sp*1.5*max(-I.y,.05), sp*2.6/float(DECK_TAPS))),0.,6.), jl = exp2(lod);      // jl: shakes each read by one texel of its mip level, the average is a smooth picture instead of a raster of blocks
  for (int i=0;i<DECK_TAPS;i++) { float t = (float(i)+n1)/float(DECK_TAPS), x = 2.*t-1., m = a*x*(.62+.95*x*x*x*x)*1.5, l = fract(n2+float(i)*.618)-.5; vec3 h = normalize(N+T*m+B*(l*a*1.6)); float g = dot(-I,h); if (g <= 0.) continue;
    vec3 r = reflect(I,h); r.y = max(abs(r.y),.008); vec2 u = pUV(M,q+r*D)+(vec2(fract(n2+float(i)*.7549),fract(n1+float(i)*.5698))-.5)*jl*ts, e = smoothstep(vec2(-.10),vec2(.0),min(u,1.-u)); float f = (1.-.55*x*x)*g; vec3 s = textureLod(C,clamp(u,.002,.998),lod).rgb; s /= 1.+max(luma(s)-6.,0.)*.12; c += s*f; w += f; k += f*e.x*e.y; }
  if (w <= 0.) return vec4(0.); c /= w; float tr; vec3 h = air(q,R,D,D > 390.,tr); if (D > 390.) c = mix(c,vec3(luma(c)),.38)*mix(1.,.70,smoothstep(.30,.75,R.y)); else c = c*tr+h; return vec4(c, k/w); }      // lacquer and wet wood take some of the blue away and stay deep black straight below; towards the front the mirror opens
#endif
void main(){
  ivec2 sz = textureSize(tD,0), p = min(ivec2(gl_FragCoord.xy)*RS, sz-1); float d = texelFetch(tD,p,0).r; o0 = o1 = vec4(0.); if (d >= 1.) return;
  vec4 n4 = texelFetch(tN,p,0); float rough = n4.z, k = (1.-smoothstep(.44,.62,rough))*smoothstep(.015,.05,n4.w); if (k <= 0.) return;
  vec2 px = 1./vec2(sz), uv = (vec2(p)+.5)*px; vec3 wp = worldPos(uv,d), I = wp-uCam; float dist = length(I); I /= dist; vec3 N = octDec(n4.xy);
  float f = mod(uFrame,64.), n1 = ign(gl_FragCoord.xy+f*5.588238), n2 = ign(gl_FragCoord.yx*1.37+f*3.1415+17.), a = rough*rough; vec3 c = vec3(0.), mv = vec3(0.); float conf = 0., D = 0.;
#if defined(DECK_TAPS) || defined(QUAY)
  float up = smoothstep(.70,.86,N.y); vec2 pu;
#ifdef USE_DECK
  if (uDk.x > .5 && up > 0. && abs(wp.y-uDk.y) < .42) { float ben = mix(.5,.85,smoothstep(.08,.25,rough)); /* what is polished flat bends an image only a little: the full tilt of its boards turned a lantern a hundred metres away into oil on water */ vec4 r = planar(tDk,tDkD,uDkVP,uDkIVP,uDk,wp,I,dist,normalize(vec3(N.x*ben,N.y,N.z*ben)),a,n1,n2,D,pu); c = r.rgb; conf = r.a*up*(1.-smoothstep(.24,.42,abs(wp.y-uDk.y))); mv = D > 390. ? vec3(0.) : textureLod(tDkV,clamp(pu,.002,.998),0.).xyz; }
#endif
#ifdef QUAY
  if (uMir.x > .5 && up > 0. && wp.y > .12 && wp.y < 3.3 && conf <= 0.) { vec4 r = planar(tMir,tMirD,uMirVP,uMirIVP,uMir,wp,I,dist,N,a,n1,n2,D,pu); c = r.rgb; conf = r.a*up*(1.-smoothstep(2.8,3.3,wp.y)); mv = D > 390. ? vec3(0.) : textureLod(tMirV,clamp(pu,.002,.998),0.).xyz; }
#endif
#endif
#if SSR_STEPS > 0
  if (conf <= 0.) {
  n1 *= .74; float tt = a*sqrt(n1/(1.-n1)); vec3 T = -I-N*dot(-I,N); T = dot(T,T) > 1e-5 ? normalize(T) : vec3(1,0,0); vec3 B = cross(N,T);
  float ph = 6.2831853*n2; vec3 H = normalize(N+T*(cos(ph)*tt*1.25)+B*(sin(ph)*tt*.36)), R = reflect(I,H); if (dot(R,N) < .02) R = reflect(I,normalize(N-T*(cos(ph)*tt*1.25)+B*(sin(ph)*tt*.36)));   // the lobe is stretched along the view, rays that would dive into the sheet are folded back up
  vec3 ro = wp+N*(.015+.0025*dist); float deck = step(.9,N.y)*step(abs(wp.y-3.8),.4), FAR = mix(70.,210.,deck), L = FAR; /* a wet deck mirrors the gate and the lanterns two hundred metres ahead: at that angle the ray hardly grows longer on the screen */
  vec4 A = uVPj*vec4(ro,1.), E = uVPj*vec4(ro+R*L,1.);
  if (E.w < .4) { L *= (A.w-.4)/max(A.w-E.w,1e-3); E = uVPj*vec4(ro+R*L,1.); }
  vec3 sa = vec3(A.xy/A.w*.5+.5, 1./A.w), sb = vec3(E.xy/E.w*.5+.5, 1./E.w); vec2 dl = sb.xy-sa.xy, lim = (step(vec2(0.),dl)-sa.xy)/(abs(dl)+1e-6)*vec2(dl.x<0.?-1.:1., dl.y<0.?-1.:1.);
  sb = mix(sa, sb, saturate(min(lim.x,lim.y))); float len = length((sb.xy-sa.xy)*vec2(sz));
  if (L > .1 && len > 2.) {
    float t0 = 0., t1 = 0., zp = A.w; bool hit = false; float j = fract(n2*3.7+n1);
    for (int i=0;i<SSR_STEPS;i++){ float t = (float(i)+j)/float(SSR_STEPS); t = t*(.25+.75*t); vec3 s = mix(sa,sb,t); float rz = 1./s.z, g = rz-linZ(textureLod(tD,s.xy,0.).r);
      if (g > .02 && g < .12+.03*rz+abs(rz-zp)*1.2) { t1 = t; hit = true; break; } t0 = t; zp = rz; }
    if (hit) { for (int i=0;i<5;i++){ float t = .5*(t0+t1); vec3 s = mix(sa,sb,t); if (1./s.z-linZ(textureLod(tD,s.xy,0.).r) > 0.) t1 = t; else t0 = t; }
      vec3 hs = mix(sa,sb,t1); vec2 h = hs.xy; float dh = textureLod(tD,h,0.).r; vec3 hw = worldPos(h,dh), hn = octDec(textureLod(tN,h,0.).xy); vec2 e = smoothstep(vec2(0.),vec2(.09),min(h,1.-h)); float gap = abs(1./hs.z-linZ(dh));      // gap: a ray that ends in the air behind an edge has hit nothing
      conf = e.x*e.y*step(dh,.999999)*(1.-smoothstep(-.1,.1,dot(hn,R)))*(1.-smoothstep(FAR*.64,FAR,length(hw-wp)))*(1.-smoothstep(.10,.35,gap/(1.+.02/hs.z))); c = textureLod(tC,h,0.).rgb; mv = textureLod(tV,h,0.).xyz; D = length(hw-wp); }
  } }
#endif
  c = min(c, vec3(14.)); conf *= k; if (c.r+c.g+c.b+conf+D < 1e5) { o0 = vec4(c*conf, conf); o1 = vec4(D, mv); }
}`;
export const REFLECT_T = GLSL_COMMON + CAM + /* glsl */`
uniform sampler2D tR, tR1, tH, tD, tN; uniform mat4 uPrevVP; uniform float uReset; layout(location=0) out vec4 o;
#ifdef RF_MV
layout(location=1) out vec4 oM;      // where the mirrored thing stood in the last picture, and whether this pixel is a clean mirror: an image in a deck does not rush past with the boards
#endif
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), hs = textureSize(tR,0)-1, sz = textureSize(tD,0); float d = texelFetch(tD,min(p*RS,sz-1),0).r; if (d >= 1.) { o = vec4(0.);
#ifdef RF_MV
    oM = vec4(0.);
#endif
    return; }
  float z = linZ(d); vec4 m1 = vec4(0.), m2 = vec4(0.), cu = vec4(0.); float w = 0., wc = 0.; vec4 h1 = vec4(0.); float wd = 0.; vec4 n4 = texelFetch(tN,min(p*RS,sz-1),0); float cl = step(.95,texelFetch(tR,p,0).a)*(1.-smoothstep(.12,.34,n4.z)), sd = mix(.6,.34,cl);      // cl: polished, and the picture of a mirror knew the answer: little noise, so little blur
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ ivec2 q = clamp(p+ivec2(i,j),ivec2(0),hs); vec4 s = texelFetch(tR,q,0); float zq = linZ(texelFetch(tD,min(q*RS,sz-1),0).r), k = max(1.-abs(zq-z)/(z*.06),.0);
    s.rgb /= 1.+luma(s.rgb); float g = k*(i==0?1.:sd)*(j==0?1.:sd); m1 += s*k; m2 += s*s*k; w += k; cu += s*g; wc += g; h1 += texelFetch(tR1,q,0)*(k*s.a); wd += k*s.a; }
  w = max(w,1e-3); wc = max(wc,1e-3); m1 /= w; cu /= wc; vec4 sg = sqrt(max(m2/w-m1*m1,0.)); h1 = wd > 1e-3 ? h1/wd : vec4(0.);
  vec3 wp = worldPos((vec2(min(p*RS,sz-1))+.5)/vec2(sz), d), I = wp-uCam; float L = length(I); vec3 vv = uCam+I/L*(L+min(h1.x,300.))-vec3(h1.y,-h1.z,h1.w);
  vec4 pc = uPrevVP*vec4(vv,1.); vec2 hu = pc.xy/pc.w*.5+.5;
#ifdef RF_MV
  oM = vec4(hu,cl,0.);
#endif
  float bl = mix(.1,.20,cl); vec4 h = textureLod(tH,hu,0.); h.rgb /= 1.+luma(h.rgb);
  if (uReset > .5 || any(lessThan(hu,vec2(0.))) || any(greaterThan(hu,vec2(1.)))) { h = cu; }
  if (uReset > .5) { vec4 b = vec4(0.); float bw = 0.; for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){ ivec2 q = clamp(p+ivec2(i,j)*2,ivec2(0),hs); vec4 s = texelFetch(tR,q,0); s.rgb /= 1.+luma(s.rgb); float k = max(1.-abs(linZ(texelFetch(tD,min(q*RS,sz-1),0).r)-z)/(z*.06),0.); b += s*k; bw += k; } if (bw > .5) h = cu = b/bw; m1 = h; sg = vec4(0.); }   // first frame after a cut: wide blur instead of raw noise
  h = clamp(h, m1-sg*1.1-.002, m1+sg*1.1+.002); vec4 r = mix(h, cu, bl); r.rgb = max(r.rgb,0.)/max(1.-luma(r.rgb),.02); o = r; }`;

// ---------------------------------------------------------------------------------------------------------------------
// Sun shafts, quarter res: marches the cascaded shadow map. o = (scattered sun fraction, linear depth)
// ---------------------------------------------------------------------------------------------------------------------
export const VOL = GLSL_COMMON + GLSL_ENV + GLSL_SHADOW + CAM + GLSL_AIR + /* glsl */`
uniform sampler2D tD; out vec4 o;
void main(){ float d = textureLod(tD,vUv,0.).r; vec3 wp = worldPos(vUv,d), rd = wp-uCam; float dist = length(rd), z = d < 1. ? linZ(d) : 4000.; rd /= dist;
  float L = min(dist, 170.), n = ign(gl_FragCoord.xy+mod(uFrame,32.)*5.588238), s = 0., pt = 0.;
  for (int i=0;i<VOL_STEPS;i++){ float t = (float(i)+n)/float(VOL_STEPS); t = t*(.3+.7*t)*L; vec3 q = uCam+rd*t; float dt = t-pt; pt = t;
    float den = exp(-max(q.y,0.)*uFog.y*.6), in_ = inTun(q) && abs(q.x) < uTun.z && q.y < uTun.w ? 1. : 0.; s += shadow1(in_ > .5 ? q+(vec3(n,fract(n*7.13),fract(n*3.71))-.5)*vec3(1.6,1.6,.2) : q)*mix(den*exp(-t*uFog.x*.7)*smoothstep(16.,130.,t)*smoothstep(.3,7.,q.y), uMist.z*smoothstep(3.,20.,t), in_)*dt; }      // outside they fade out above the water: a beam that ends hard on it looks like the light of a torch
           // the first metres stay clear: a shaft is something you see at a distance. Dusty halls show them best
  o = vec4(s, z, 0., 1.); }`;
export const VOLBLUR = GLSL_COMMON + /* glsl */`uniform sampler2D tA; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(tA,0)-1; vec2 c=texelFetch(tA,p,0).xy; float s=0.,w=0.;
  for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){ vec2 t=texelFetch(tA,clamp(p+ivec2(i,j),ivec2(0),m),0).xy; float g=1./(.05+abs(t.y-c.y)/(c.y*.1+.1)); s+=t.x*g; w+=g; } o=vec4(s/w,c.y,0.,1.); }`;

// ---------------------------------------------------------------------------------------------------------------------
// Combine: opaque colour + AO on the ambient share + reflections instead of the probe specular + air. o0 = HDR, o1 = motion (uv), linear depth, previous linear depth
// ---------------------------------------------------------------------------------------------------------------------
export const COMBINE = GLSL_COMMON + GLSL_ENV + GLSL_ROOF + CAM + GLSL_AIR + /* glsl */`
uniform sampler2D tC, tN, tD, tV, tAO, tRf, tRfM, tVol; uniform mat4 uPrevVP, uVPn, uVPj; uniform float uShaft, uFrame;
#ifdef USE_GI
uniform sampler2D tGI; uniform float uGI;
#define AO_POW 1.05
#else
#define AO_POW 1.18      // without the bounced light: a little less than the bare truth, or corners go black
#endif
#ifdef CONTACT
// The last hand's breadth before a thing touches the ground is lost in a shadow map (the offset that keeps it clean): sandals, coins, chains and barrels seem to float. A short ray through the depth buffer towards the sun finds it
float contact(vec3 wp, vec3 N, float z){ float nl = dot(N,uSunDir); if (nl <= .02 || z > 24.) return 1.; float len = .10+.022*z, n = ign(gl_FragCoord.xy+mod(uFrame,32.)*5.588238), oc = 0.; vec3 a = wp+N*(.003+.0014*z);
  vec4 A = uVPj*vec4(a,1.), B = uVPj*vec4(a+uSunDir*len,1.); for (int i=0;i<8;i++) { float t = (float(i)+n)*.125; vec4 q = mix(A,B,t); vec2 u = q.xy/max(q.w,.01)*.5+.5; float g = q.w-linZ(textureLod(tD,u,0.).r); if (g > .003+.0012*z && g < .10+.012*z) oc = max(oc,1.-t*t); }
  return 1.-oc*(1.-smoothstep(16.,24.,z)); }
#endif
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
// packHue rounds to 1/43.4: the exact hue is somewhere in that cell. e = what the shaded pixel itself says about it, taken as far as the cell allows
vec3 hueOf(float p, vec3 e){ if (p < 0.) p = -1.-p; float r = floor(p/32.); vec2 q = vec2(r, p-r*32.)/43.4; e /= max(e.r+e.g+e.b,1e-5); q = clamp(e.rb, q-.5/43.4, q+.5/43.4); vec3 c = vec3(q.x, max(1.-q.x-q.y,0.), q.y); return c/max(luma(c),.05); }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), sz = textureSize(tD,0); vec4 c = texelFetch(tC,p,0); float d = texelFetch(tD,p,0).r; bool sky = d >= 1.;
  vec3 wp = worldPos(vUv,d), I = wp-uCam; float dist = length(I); I /= dist; vec3 col = c.rgb; float z = sky ? 4000. : linZ(d), mir = 0.;
#if defined(USE_AO) || defined(USE_RF)
  if (!sky) {
    vec4 n4 = texelFetch(tN,p,0); ivec2 hs = (sz+1)/2-1, b = p/2; vec2 f = vec2(p-b*2)*.5; float ao = 0., w = 0.; vec4 rf = vec4(0.); vec3 gi = vec3(0.); float wr = 0.;
    for (int i=0;i<4;i++){ ivec2 o = ivec2(i&1,i>>1), q = min(b+o,hs); float g = (o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y); if (g <= 0.) continue;
      float zq = linZ(texelFetch(tD,min(q*2,sz-1),0).r); g *= max(1.-abs(zq-z)/(z*.05+.05),.0)+.001; w += g;
  #ifdef USE_AO
      ao += texelFetch(tAO,q,0).x*g;
  #endif
  #ifdef USE_GI
      gi += texelFetch(tGI,q,0).rgb*g;
  #endif
  #if defined(USE_RF) && !defined(RF_FULL)
      vec3 dn = abs(texelFetch(tN,min(q*2,sz-1),0).xyz-n4.xyz); g *= max(1.-dot(dn,vec3(5.,5.,4.)),.004); rf += texelFetch(tRf,q,0)*g; wr += g;      // the picture in lacquer must not run over a gold seam or a chain: only from pixels of the same slope and polish
  #endif
    }
    vec3 A = c.rgb*c.a, dA = vec3(0.), Ad = A;
  #ifdef CONTACT
    if (n4.w > .004 && c.a < .9) { float cs = contact(wp, octDec(n4.xy), z); c.rgb *= 1.-(1.-cs)*(1.-c.a)*.85; }      // (water stores no reflectance: its light is a mirror image and stays)
  #endif
  #ifndef RF_FULL
    rf *= w/max(wr,1e-7);
  #else
    rf = texelFetch(tRf,p,0)*w;      // ultra: one reflection for every pixel
  #endif
  #ifdef USE_RF
    rf /= w; if (rf.a > .002 && n4.w > .01) {
      ZoneInfo zi = zoneAt(wp.z); vec3 N = octDec(n4.xy), R = reflect(I,N); R = normalize(mix(R,N,sq(n4.z)*.6)); vec3 sp = roofEnv(wp, N, R, n4.z, zi, envSpec(envParallax(wp,R,zi), probeRough(wp,N,n4.z), zi));
      // Where the probe share is most of the ambient light (metal) it comes out by luminance, not by colour: the stored hue has 5 bits, and (dark mirror) - (bright probe) of two slightly different hues leaves a green or magenta rest
      vec3 hq = hueOf(texelFetch(tV,p,0).w, A/max(sp,vec3(1e-4))), S = sp*hq*(rf.a*n4.w); float k = min(luma(S)/max(luma(A),1e-5), .98); dA = rf.rgb*n4.w*hq-mix(min(S,A*.98), A*k, smoothstep(.4,.8,k)); Ad = max(A-sp*hq*n4.w,0.); mir = luma(rf.rgb)*n4.w; }
  #endif
  #ifdef USE_AO
    ao = ao/w; ao = mix(pow(max(ao,1e-3),AO_POW), 1., smoothstep(90.,220.,z)); col = c.rgb*(1.-(1.-ao)*.15); col += (A+dA)*ao-A;
   #ifdef USE_GI
    { ZoneInfo zg = zoneAt(wp.z); vec3 irr = envDiff(octDec(n4.xy),zg); col += clamp(Ad/max(irr,vec3(.004)),0.,.80)*max(gi/w,0.)*uGI; }      // the G-buffer keeps no albedo: ambient light over the irradiance that made it is the albedo (times the baked occlusion, which is right here as well)
   #endif
  #else
    col += dA;
  #endif
    col = max(col,0.);
  }
#endif
  float T; vec3 h = air(uCam, I, sky ? 2000. : dist, sky, T); col = col*T+h;
#ifdef USE_VOL
  { vec2 vs = vec2(textureSize(tVol,0)), q = vUv*vs-.5; ivec2 b = ivec2(floor(q)); vec2 f = q-vec2(b); float s = 0., w = 0.;
    for (int i=0;i<4;i++){ ivec2 o = ivec2(i&1,i>>1); vec2 t = texelFetch(tVol,clamp(b+o,ivec2(0),ivec2(vs)-1),0).xy; float g = (o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)*(max(1.-abs(t.y-z)/(min(t.y,z)*.15+.2),0.)+.002); s += t.x*g; w += g; }
    col += uSunColor*(s/w*uShaft*phase(dot(I,uSunDir))*(sky ? .35 : 1.)); }
#endif
  o0 = vec4((floatBitsToUint(col.r+col.g+col.b)&0x7f800000u) != 0x7f800000u ? col : ${BAD}, 1.);      // asks the bits: a compiler that calculates 'fast' (Metal) may take any comparison with NaN as it likes
  vec3 mv = sky ? vec3(0.) : texelFetch(tV,p,0).xyz; vec4 pc = uPrevVP*vec4(wp-mv,1.), nc = uVPn*vec4(wp,1.);
  o1 = vec4(nc.xy/nc.w*.5-pc.xy/pc.w*.5, z, sky ? 4000. : texelFetch(tV,p,0).w < 0. ? -pc.w : pc.w);      // w: linear depth of the same point one frame ago, negative on the hero
#ifdef RF_MV
  // (tRfM is drawn at 1/RS: its place belongs to the first pixel of the block. Without the difference every second row and column was wrong by a whole pixel, a raster in every soft light on a deck)
  // a polished roof shows a picture that does not rush past with its boards: where most of the light of a pixel is that picture, it reports the motion of the mirrored thing (tRfM: where that stood in the last frame)
  if (!sky && o1.w > 0. && mir > 0.) { vec4 m = texelFetch(tRfM,p/RS,0); float lm = luma(col); for (int i=0;i<4;i++) lm = max(lm, 1.4*T*luma(texelFetch(tC,clamp(p+ivec2(i<2?i*6-3:0,i<2?0:i*6-15),ivec2(0),sz-1),0).rgb));      // measured against the brightest of its surroundings: what lies ON the deck (a leaf, a gold seam) moves with the deck, and pixels must not hop from one motion to the other: each hop costs them their past, and a seam breaks up into dashes
    float k = m.z*smoothstep(.45,.75,mir/max(lm,1e-4)); if (all(greaterThan(m.xy,vec2(0.))) && all(lessThan(m.xy,vec2(1.)))) { o1.xy = mix(o1.xy, nc.xy/nc.w*.5+.5-vec2(p-min(p/RS*RS,sz-1))/vec2(sz)-m.xy, k); o1.w = mix(o1.w, z, k); } }
#endif
}`;

// ---------------------------------------------------------------------------------------------------------------------
// Anti-aliasing AND upscaling in one pass. The scene is drawn at uRes with the camera shifted by a part of a pixel (uJit) from frame to frame, the history lives at the size of the canvas (uHr = uRes * f, f = 1 to 2).
// Every output pixel looks for the drawn samples round its own centre and weighs them by their true distance, measured in OUTPUT pixels (cs). In a single frame only one pixel in f*f has a sample near its centre: `cf` says how good
// this frame's answer is, and the history gives way only as far as that. Where there is no history to rely on (just uncovered, petals without motion vectors, his cloth) `u` turns to the plain interpolated picture (cm) instead.
// With f = 1 cs = cm and cf = 1: the plain filter it was before.
export const TAA = GLSL_COMMON + /* glsl */`
uniform sampler2D tC, tH, tH2, tVel; uniform vec2 uRes, uHr, uJit; uniform float uReset, uAge, uDtR; layout(location=0) out vec4 o; layout(location=1) out vec4 o2;   // o2: motion of the nearest surface in 3x3 (dilated, for the motion blur), its depth, +-(1 + geometric flicker + 2 x youth), negative on the hero. Youth: 7 on a pixel that something has just uncovered, one less per frame, so that it converges like a plain average instead of carrying its first noisy sample along for a quarter of a second. uAge: 1/(frames since the last cut), so a new view converges like a plain average
vec3 Y(vec3 c){ c /= 1.+luma(c); return vec3(dot(c,vec3(.25,.5,.25)), dot(c,vec3(.5,0.,-.5)), dot(c,vec3(-.25,.5,-.25))); }
vec3 iY(vec3 c){ vec3 r = max(vec3(c.x+c.y-c.z, c.x+c.z, c.x-c.y-c.z),0.); return r/max(1.-luma(r),1e-3); }
vec3 hist(vec2 uv){ vec2 s = uHr, p = uv*s-.5, f = fract(p), i = floor(p)+.5; vec2 w0 = f*(-.5+f*(1.-.5*f)), w1 = 1.+f*f*(-2.5+1.5*f), w2 = f*(.5+f*(2.-1.5*f)), w3 = f*f*(-.5+.5*f), w12 = w1+w2, a = (i-1.)/s, b = (i+w2/w12)/s, c = (i+2.)/s;
  vec4 r = vec4(textureLod(tH,vec2(b.x,a.y),0.).rgb,1.)*w12.x*w0.y; r += vec4(textureLod(tH,vec2(a.x,b.y),0.).rgb,1.)*w0.x*w12.y; r += vec4(textureLod(tH,b,0.).rgb,1.)*w12.x*w12.y;
  r += vec4(textureLod(tH,vec2(c.x,b.y),0.).rgb,1.)*w3.x*w12.y; r += vec4(textureLod(tH,vec2(b.x,c.y),0.).rgb,1.)*w12.x*w3.y; return max(r.rgb/r.a,0.); }
// quadratic interpolation over the nearest three samples per axis: r = .9 nearly passes through them (sharp), r = .5 is the B-spline (soft). It needs exactly the 3x3 texels that are read anyway and keeps every even gradient even; a round Lanczos cut off at 3x3
// left the raster of the drawn picture in the glow of each lamp
float qk(vec2 d, float r){ d = abs(d); vec2 a = -2.*r*d*d+.5*(r+1.), b = r*d*d-(2.*r+.5)*d+.75*(r+1.), w = mix(a, b, step(.5,d))*step(d,vec2(1.5)); return w.x*w.y; }
// one row of it: the three weights belong to the samples at d = (-1, 0, 1) + (-.5 .. .5)
vec3 qw(vec3 d, float r){ vec3 q = r*d*d-(2.*r+.5)*abs(d)+.75*(r+1.); q.y = .5*(r+1.)-2.*r*d.y*d.y; return q; }
// history alpha holds linear depth: a surface that was hidden by something nearer last frame gets no history (no trails behind runner / coins)
void main(){
  ivec2 mx = ivec2(uRes)-1; vec2 P = vUv*uRes-uJit; ivec2 p = clamp(ivec2(floor(P)),ivec2(0),mx); vec2 d0 = vec2(p)+.5-P; float f2 = (uHr.x*uHr.y)/(uRes.x*uRes.y);
#ifdef UP
  float up = saturate(f2-1.);
#else
  const float up = 0.;
#endif
      // p: the drawn pixel whose sample lies nearest to this output pixel, d0: from here to that sample
  vec3 cs = vec3(0.), cm = vec3(0.), sf = vec3(0.), m1 = vec3(0.), m2 = vec3(0.), lo = vec3(1e9), hi = vec3(-1e9); float zm = 1e9, zx = 0., ws = 0., wm = 0., wf = 0.; ivec2 bq = p, fq = p; vec3 gx = vec3(0.), gy = vec3(0.); vec2 dm = vec2(0.); float z0 = 0., ca = 1.;
#ifdef HAND
  // the same weights, taken apart into rows and columns: this pass runs for every pixel of the screen, and the 27 exponentials in it were a tenth of the frame
  vec3 qx = vec3(-1,0,1)+d0.x, qy = vec3(-1,0,1)+d0.y, kx = exp(-2.4*f2*qx*qx), ky = exp(-2.4*f2*qy*qy), ax = qw(qx,1.2), ay = qw(qy,1.2), bx = qw(qx,.5), by = qw(qy,.5);
#endif
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ ivec2 q = clamp(p+ivec2(i,j),ivec2(0),mx); vec4 s_ = texelFetch(tC,q,0); vec3 s = Y(s_.rgb); m1 += s; m2 += s*s; lo = min(lo,s); hi = max(hi,s);
    // the nearest surface among ALL nine: whatever the sums and the limits below know must decide about the motion as well. A neighbour that is missed here leaves dots along every outline
    { float z = texelFetch(tVel,q,0).z; if (i == 0 && j == 0) { z0 = z; ca = s_.a; } if (z < zm) { zm = z; bq = q; } if (z > zx) { zx = z; fq = q; } }
    vec2 dj = vec2(i,j)+d0;
#ifdef HAND
    float c = kx[i+1]*ky[j+1]+1e-6, a = ax[i+1]*ay[j+1], b = bx[i+1]*by[j+1]; gx += s*float(i); gy += s*float(j); dm += dj*c;
#else
    float g = dot(dj,dj), c = exp(-2.4*g*f2)+1e-6, a = exp(-2.4*g), b = exp(-.85*g);
#endif
#if defined(UP) && !defined(HAND)
    a = mix(a, qk(dj,.9), up); b = mix(b, qk(dj,.5), up); gx += s*float(i); gy += s*float(j); dm += dj*c;
#endif
    cs += s*c; ws += c; cm += s*a; wm += a; sf += s*b; wf += b; }                // cs: sharp, output pixels; cm: sharp, drawn pixels; sf: wide, for pixels without a past
  cm = clamp(cm/max(wm,.2),lo,hi); cs = (cs+cm*.14*up)/(ws+.14*up); sf /= wf;
#ifdef UP
  // the samples of one frame lie to one side of the pixel, and on a slope their mean is the value of the place where THEY are: the raster of the drawn picture stood in the glow of every lamp and in stairs along bright edges. The slope of the 3x3 samples brings it to the middle
  cs = clamp(cs-(gx*dm.x+gy*dm.y)*up/(6.*(ws+.14*up)), lo, hi);
#endif
  float cf = mix(1., saturate(ws*.82), up);
  // (on one and the same surface every pixel follows its own motion: a gold seam moves with the deck, the image that shines beside it does not)
  vec4 v4 = texelFetch(tVel,bq,0); if (v4.w >= 0. && zm > z0*.97) v4 = texelFetch(tVel,p,0); vec2 v = v4.xy, hu = vUv-v; if (uReset > .5 || any(lessThan(hu,vec2(0.))) || any(greaterThan(hu,vec2(1.)))) { o = vec4(iY(sf),z0); o2 = vec4(v,zm,v4.w<0.?-1.:1.); return; }
  m1 /= 9.; vec3 sg = sqrt(max(m2/9.-m1*m1,0.)); float sp = length(v*uRes);
  // fire escapes, rails and tubes thinner than a pixel are missed by the jitter in some frames and would be clamped away: where a depth edge kept flickering (in_), the history gets more room.
  // Only against a wall within ~200 m: over sky and haze a passing cable feeds the same memory and leaves dark contours behind. The memory also ends when something nearer has just left the pixel (h2.x)
  vec2 px_; vec4 h4 = textureLod(tH2,hu,0.); vec2 h2 = h4.zw; float pw = max(abs(h2.y)-1.,0.), yg = floor(pw*.5+.001), in_ = (pw-2.*yg)*smoothstep(.6,.85,h2.x/zm), ext = min(in_*1.6,.22)*(1.-smoothstep(3.,14.,sp))*(1.-smoothstep(160.,260.,zx))*(v4.w<0.?0.:1.);
  vec3 e = sg*mix(1.6+.5*up,1.+.25*up,saturate(sp*.2))+vec3(.0015); lo = max(lo-.0015, m1-e)-ext*vec3(1.,.4,.4); hi = min(hi+.0015, m1+e)+ext*vec3(1.,.4,.4); vec3 mid = (lo+hi)*.5, ex = max((hi-lo)*.5,vec3(1e-4));
  float thin = v4.w<0. ? 0. : smoothstep(.02,.08,(zx-zm)/zm)*smoothstep(1.,5.,sp);
  if (uReset > .15 && thin > .01) { vec3 l2 = lo, h2_ = hi; for(int i=0;i<4;i++){ vec3 s = Y(texelFetch(tC,clamp(p+ivec2(i<2?-2:2,(i&1)==0?-2:2),ivec2(0),mx),0).rgb), r = Y(texelFetch(tC,clamp(p+(i<2?ivec2(i==0?-2:2,0):ivec2(0,i==2?-2:2)),ivec2(0),mx),0).rgb); l2 = min(l2,min(s,r)); h2_ = max(h2_,max(s,r)); } lo = mix(lo,l2,.7*thin); hi = mix(hi,h2_,.7*thin); mid = (lo+hi)*.5; ex = max((hi-lo)*.5,vec3(1e-4)); }
  // clip towards the mean. Details narrower than a drawn pixel are missed in most frames: while the picture hardly moves they are only drawn half of the way towards what this frame has seen
  // The hero is tagged, with him there is no guessing by depth. His texels under the wide filter would make black and white grains beside him, so there the past is put together from the four nearest texels without his;
  // only where all four were his has he really just uncovered something. (Throwing the past away all round him left a rim of raw single samples along his outline, for ever)
  bool past = true; vec3 hr; px_ = 1.5/uHr; if (v4.w >= 0. && min(min(h2.y, min(textureLod(tH2,hu+px_*vec2(-1,-1),0.).w,textureLod(tH2,hu+px_*vec2(1,-1),0.).w)), min(textureLod(tH2,hu+px_*vec2(-1,1),0.).w,textureLod(tH2,hu+px_*vec2(1,1),0.).w)) < 0.) {
    vec2 hp = hu*uHr-.5, hf = fract(hp); ivec2 hb = ivec2(floor(hp)), hm = ivec2(uHr)-1; vec4 s4 = vec4(0.);
    for (int i=0;i<4;i++){ ivec2 oo = ivec2(i&1,i>>1), qh = clamp(hb+oo,ivec2(0),hm); s4 += vec4(Y(texelFetch(tH,qh,0).rgb),1.)*(oo.x==1?hf.x:1.-hf.x)*(oo.y==1?hf.y:1.-hf.y)*step(0.,texelFetch(tH2,qh,0).w); }
    past = s4.a > .1; hr = past ? s4.rgb/s4.a : m1; } else hr = Y(hist(hu));
  vec3 h = hr, q = (h-mid)/ex; float k = max(max(abs(q.x),abs(q.y)),abs(q.z)); if (k > 1.) h = mid+(h-mid)*mix(1./k, 1., .55*up*(1.-smoothstep(.3,2.5,sp))*(v4.w<0.?0.:1.));
  vec2 px = .75/uRes+.75/uHr; float zh = max(max(textureLod(tH,hu+px*vec2(-1,-1),0.).a,textureLod(tH,hu+px*vec2(1,-1),0.).a), max(textureLod(tH,hu+px*vec2(-1,1),0.).a,textureLod(tH,hu+px*vec2(1,1),0.).a));
  // luminance feedback: a sample that disagrees with the history on a slow pixel is most likely a wire or a mullion the jitter hit or missed, so it counts less, not more
  float df = abs(cs.x-h.x)/max(max(cs.x,h.x),.1), bl = mix(mix(.085, .045, df*df), .17, saturate(sp*.03))*(1.+.7*up); float off = saturate((k-1.)*.12)*saturate(sp*.15); bl = mix(bl, .30, off);
#ifdef HAND
  float rj0 = !past || smoothstep(.12,.25,1.-zh/max(abs(v4.w),.1)) > .01 ? 1. : 0.;
  // what stands still takes twice the frames of the past (each of them has so few samples), and what moves takes half: every frame reads the past between its pixels and softens it, more than the samples of this frame are noisy
  bl = mix(mix(.055, .03, df*df), v4.w < 0. ? .5 : .42, saturate(sp*(v4.w < 0. ? .35 : .13))); bl = mix(bl, max(bl,.30), off);
#endif
  float yo = max(uAge, yg > .5 ? 1./(9.-yg) : 0.); bl = max(bl, yo); float de = smoothstep(.02,.08,(zx-zm)/zm), par = 1.-smoothstep(.12,.5,length((v-texelFetch(tVel,fq,0).xy)*uRes));   // par: edge and background move together
  float cv = saturate(1.-ca), u = max(max(smoothstep(.09,.3,yo), smoothstep(0.,.2,cv)), max(smoothstep(1.5,4.,k)*smoothstep(1.,4.,sp), v4.w<0. ? .15 : 0.));
#ifdef UP
  u = max(u, .4*smoothstep(4.,30.,sp)); u = max(u, up*(1.-smoothstep(.03,.12,sg.x/(m1.x+.03))));
#ifdef HAND
  // Phones, half of the pixels drawn or less. A past that had to be clipped is worth nothing on what moves, and then the samples of this one frame are all there is: taken one by one they stand round the runner as a rim of stairs and grains. So the plain
  // interpolation answers there, and along an edge it is drawn out in the direction of that edge
  { float hero = v4.w < 0. ? 1. : 0.; u = max(u, up*max(smoothstep(.8,1.6,k)*mix(smoothstep(.4,2.,sp), 1., hero), smoothstep(0.,.5,sp))); if (hero > .5) u = max(u, up);
    vec2 g = vec2(gx.x,gy.x); float gl = length(g), co = smoothstep(2.8,5.,gl/max(sg.x,1e-4))*smoothstep(.02,.06,sg.x)*step(.2,max(u,rj0));
    if (co > .01) { g /= gl; vec3 es = vec3(0.); float ew = 0.; for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++) { vec2 dj = vec2(i,j)+d0; float a = dot(dj,g), b = dot(dj,vec2(-g.y,g.x)), w = exp(-3.2*a*a-.5*b*b); es += Y(texelFetch(tC,clamp(p+ivec2(i,j),ivec2(0),mx),0).rgb)*w; ew += w; } cm = mix(cm, es/ew, co); } }
#endif
#endif
  vec3 cc = mix(cs, cm, u); cf = mix(cf, 1., u);      // where there is no detail (3x3 samples hardly differ, as in every even gradient; measured over all nine, one sample against the mean switched from pixel to pixel at random) the plain interpolation is exact, and every pixel follows at the same pace: the glow of a lamp in front of moving water showed the raster of the samples
  if (uReset > .05) { cc = mix(cc, sf, .8*thin); bl = mix(bl, min(bl,.11), thin); }
  bl = max(bl, .85*cv);      // petals, snow, spray (world/weather.js, canal_*): their blending leaves 1 - coverage in alpha. They have no motion vectors, so what they cover is taken from the present
  if (v4.w < 0.) bl = max(bl, mix(.13,.07,de));          // the shading of the hero's cloth changes while he runs (folds, light): a rather short history inside, a long one on the outline: that one needs all the samples it can get
  bl *= cf;
  float rj = smoothstep(.12,.25,1.-zh/max(abs(v4.w),.1));
  // what was here a frame ago moved quite differently: a coin that flies over the deck close above it leaves no copies of itself there, although the depth hardly differs. uDtR: this frame's time over the last one's, 0 if they cannot be compared
  if (uDtR > 0. && v4.w >= 0. && h2.y >= 0.) rj = max(rj, smoothstep(5.,14.,length((h4.xy*uDtR-v)*uRes)-.35*sp));
  if (!past) rj = 1.;
  bl = mix(bl, 1., rj);
  if (rj > .01) { cc = mix(cc, cm, rj); vec3 s5 = vec3(0.); float w5 = 0.;      // no past at all: the first estimate is a small soft average of the same surface, as wide as a drawn pixel. One raw sample would be a grain of salt on every facade behind his outline, a wide one drags a halo of smeared deck along
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ ivec2 q = clamp(p+ivec2(i,j),ivec2(0),mx); vec2 vz = texelFetch(tVel,q,0).zw, dj = vec2(i,j)+d0; float g = exp(-1.1*dot(dj,dj))*(vz.y < 0. && v4.w >= 0. ? 0. : 1.)*(vz.x < z0*.8 ? .02 : 1.); s5 += Y(texelFetch(tC,q,0).rgb)*g; w5 += g; } if (w5 > .3) cc = mix(cc, s5/w5, rj); }
  cc = mix(cc, sf, max(.05*yg*(1.-rj), .85*smoothstep(.06,.3,uAge)));
  o = vec4(iY(mix(h,cc,bl)),z0); o2 = vec4(v, zm, (v4.w<0.?-1.:1.)*(1.+min(mix(in_, abs(cm.x-h.x)*de*par, .12)*(1.-rj),.95)+2.*(rj > .4 ? 7. : max(yg-1.,0.)))); }`;
export const COPY = /* glsl */`uniform sampler2D tC, tH2; layout(location=0) out vec4 o; layout(location=1) out vec4 o2; void main(){ o = textureLod(tC,vUv,0.); o2 = textureLod(tH2,vUv,0.); }`;

// ---------------------------------------------------------------------------------------------------------------------
// Motion blur (McGuire / Guertin): tile max -> neighbour max -> gather along the dominant and the own velocity
// velocities below are half streak lengths in pixels
// ---------------------------------------------------------------------------------------------------------------------
// foc: the eye is fixed on the vanishing point (it lies at 35 % from the top) and on the runner. The middle 60 % of the picture have no streak at all, from there on it grows softly to the left and right edge, most of all in the near water:
// that is where the feeling of speed comes from, and everything one looks at stays as sharp as it was drawn
const HB = '#define HEROBLUR .10      // the hero is panned with: his legs keep their shape\nfloat foc(vec2 u){ float x = abs(u.x-.5), y = .65-u.y; return smoothstep(.29,.53,x)*smoothstep(.16,.52,length(vec2(x*1.2,y))); }\n';
const CONE = `float cone(float d, float l){ return saturate(1.-d/max(l,1e-3)); } float cyl(float d, float l){ return 1.-smoothstep(.95*l,1.05*l+.1,d); }
float len1(float l){ return clamp(l-1.,0.,uMax); }      // one pixel of every streak is left out: the anti-aliasing has mixed that much already, and what moves slowly (everything beyond some ten metres) stays crisp
vec2 lim(vec2 v){ float l = length(v); return v*(len1(l)/max(l,1e-3)); }
`;
export const MBTILE = HB + /* glsl */`uniform sampler2D tVel; uniform vec2 uK; uniform float uMax; out vec4 o;       // uK: uv -> px half streak
void main(){ vec2 ts=1./vec2(textureSize(tVel,0)), o0=(floor(gl_FragCoord.xy))*float(TILE); vec2 b=vec2(0.); float m=0.;
  for(int j=0;j<7;j++)for(int i=0;i<7;i++){ vec2 u=(o0+(vec2(i,j)+.5)*float(TILE)/7.)*ts; vec4 q=textureLod(tVel,u,0.); vec2 v=q.xy*uK*foc(u)*(q.w<0.?HEROBLUR:1.); float l=dot(v,v); if(l>m){m=l;b=v;} } float l=sqrt(m); b*=clamp(l-1.,0.,uMax)/max(l,1e-3); o=vec4(b,0.,1.); }`;
export const MBNEIGH = /* glsl */`uniform sampler2D tA; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), mx=textureSize(tA,0)-1; vec2 b=vec2(0.); float m=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 v=texelFetch(tA,clamp(p+ivec2(i,j),ivec2(0),mx),0).xy; float l=dot(v,v); if(l>m){m=l;b=v;} } o=vec4(b,0.,1.); }`;
export const MB = HB + GLSL_COMMON + /* glsl */`uniform sampler2D tC, tVel, tN; uniform vec2 uHr, uK; uniform float uMax, uFrame; out vec4 o;
${CONE}void main(){
  float n = ign(gl_FragCoord.xy+mod(uFrame,16.)*3.7), n2 = ign(gl_FragCoord.yx+19.); vec2 px = 1./uHr; vec3 c0 = textureLod(tC,vUv,0.).rgb; vec4 v4 = textureLod(tVel,vUv,0.); vec2 K = uK*foc(vUv), vc = lim(v4.xy*K*(v4.w<0.?HEROBLUR:1.)); float lc = length(vc);
#ifdef TILES
  vec2 ts = vec2(textureSize(tN,0)), vn = texelFetch(tN, clamp(ivec2(floor(gl_FragCoord.xy/float(TILE)+(vec2(n,n2)-.5)*.5)),ivec2(0),ivec2(ts)-1), 0).xy; float ln = length(vn);
#else
  vec2 vn = vc; float ln = lc;
#endif
  float yg = floor((abs(v4.w)-1.)*.5+.001)/7.;      // just uncovered (see TAA): not to be sharpened
  if (ln < .6) { o = vec4(c0,yg*.35); return; }
  vec2 wc = lc > .6 ? vc : vn; float w = 1./(1.+lc*(float(MB_TAPS)/60.+.35)), lo = 1./(1.+luma(c0)*.25); vec3 s = c0*w*lo; float W = w*lo;
  for (int i=0;i<MB_TAPS;i++){ float t = mix(-1.,1.,(float(i)+.5+(n-.5)*.95)/float(MB_TAPS)); bool own = (i&1)==1; vec2 dv = (own?wc:vn)*t, uv = clamp(vUv+dv*px,px*.5,1.-px*.5); float D = length(dv);
    vec4 q = textureLod(tVel,uv,0.); float lq = len1(length(q.xy*K)*(q.w<0.?HEROBLUR:1.)), sc = .04*min(v4.z,q.z)+.05; float fr = saturate(1.-(q.z-v4.z)/sc), ba = saturate(1.-(v4.z-q.z)/sc);   // q in front / behind
    float g = fr*cone(D,lq)+ba*cone(D,lc)+cyl(D,min(lq,lc))*2.; vec3 cq = textureLod(tC,uv,0.).rgb; g *= 1./(1.+luma(cq)*.25); s += cq*g; W += g; }
  o = vec4(s/W, max(yg*.35, (1.-smoothstep(.15,.55,w*lo/W))*smoothstep(3.,9.,max(lc,ln)))); }`;                      // alpha: how much of the pixel is streak; the grade softens the dither there instead of sharpening it

// --- bloom pyramid -----------------------------------------------------------------------------------------------------
export const DOWN = GLSL_COMMON + /* glsl */`uniform sampler2D tC; uniform float uFirst; out vec4 o;
vec3 S(vec2 u){ return textureLod(tC,u,0.).rgb; }      // p: half a pixel of the TARGET, so that the first step may also go from the big canvas to half the size that is drawn (a quarter per axis) and leaves nothing out
void main(){ vec2 p=.5*vec2(dFdx(vUv.x),dFdy(vUv.y)); vec3 a=S(vUv+p*vec2(-2,2)),b=S(vUv+p*vec2(0,2)),c=S(vUv+p*vec2(2,2)),d=S(vUv+p*vec2(-2,0)),e=S(vUv),f=S(vUv+p*vec2(2,0)),g=S(vUv+p*vec2(-2,-2)),h=S(vUv+p*vec2(0,-2)),i=S(vUv+p*vec2(2,-2)),
  j=S(vUv+p*vec2(-1,1)),k=S(vUv+p*vec2(1,1)),l=S(vUv+p*vec2(-1,-1)),m=S(vUv+p*vec2(1,-1));
  vec3 g0=(j+k+l+m)*.25,g1=(a+b+d+e)*.25,g2=(b+c+e+f)*.25,g3=(d+e+g+h)*.25,g4=(e+f+h+i)*.25;
  if(uFirst>.5){ float w0=.5/(1.+luma(g0)*.35),w1=.125/(1.+luma(g1)*.35),w2=.125/(1.+luma(g2)*.35),w3=.125/(1.+luma(g3)*.35),w4=.125/(1.+luma(g4)*.35); o=vec4(min((g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4),vec3(120.)),textureLod(tC,vUv,0.).a); }   // partial Karis average: no fireflies. alpha: depth (history of the anti-aliasing), for the lens (DOF)
  else o=vec4(g0*.5+(g1+g2+g3+g4)*.125,1.); }`;
export const UP = /* glsl */`uniform sampler2D tC; uniform float uA; out vec4 o; vec3 S(vec2 u){ return textureLod(tC,u,0.).rgb; }
void main(){ vec2 p=1./vec2(textureSize(tC,0)); vec3 c=S(vUv)*4.; c+=(S(vUv+vec2(p.x,0.))+S(vUv-vec2(p.x,0.))+S(vUv+vec2(0.,p.y))+S(vUv-vec2(0.,p.y)))*2.; c+=S(vUv+p)+S(vUv-p)+S(vUv+vec2(p.x,-p.y))+S(vUv+vec2(-p.x,p.y)); o=vec4(c/16.,uA); }`;

// 1x1: x exposure (smoothed), y sun visibility for the glare, zw log2 of the average r/g and b/g (partial auto white balance)
export const METER = GLSL_COMMON + GLSL_SHADOW + CAM + /* glsl */`uniform sampler2D tC, tP, tZ; uniform mat4 uVPn; uniform float uDt, uReset; uniform vec4 uAE; uniform vec3 uDiscDir; out vec4 o;   // uAE: key, min, max, strength
void main(){ float s=0.,w=0.; vec2 wb=vec2(0.); for(int j=0;j<6;j++)for(int i=0;i<8;i++){ vec2 u=(vec2(i,j)+.5)/vec2(8.,6.); float g=1.-.55*smoothstep(.55,1.,u.y)-.3*smoothstep(.3,.5,abs(u.x-.5)); vec3 c=textureLod(tC,u,0.).rgb+1e-4; s+=clamp(log2(luma(c)),-7.,2.5)*g; wb+=clamp(log2(c.rb/c.g),-1.5,1.5)*g; w+=g; } wb/=w;
  float L=exp2(s/w), e=clamp(pow(uAE.x/L,uAE.w),uAE.y,uAE.z); vec4 p=texelFetch(tP,ivec2(0),0);
  vec4 q=uVPn*vec4(uCam+uDiscDir*1000.,1.); vec2 u=q.xy/q.w*.5+.5; float v=0.; if(q.w>0.&&all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){ for(int i=0;i<8;i++){ float a=float(i)*2.4; v+=step(3999.,textureLod(tZ,u+vec2(cos(a),sin(a)*1.78)*.004*sqrt(float(i)+.5),0.).z); } v/=8.; }
  else v=shadow1(uCam-vec3(0.,.4,0.))*.6;      // sun out of frame: does it hit the lens?
  if(uReset>.5||p.x<=0.||(floatBitsToUint(p.x)&0x7f800000u)==0x7f800000u) { o=vec4(e,v,wb); return; } o=vec4(p.x*pow(e/p.x,1.-exp(-uDt*(e<p.x?3.2:1.9))), mix(p.y,v,1.-exp(-uDt*14.)), mix(p.zw,wb,1.-exp(-uDt*1.5))); }`;

// ---------------------------------------------------------------------------------------------------------------------
// Depth of field, only where the lens is long (title, end of a run: see pipeline.js): what lies well behind the plane of the hero melts, lamps open into round discs. Gather over three and a half rings in the half-size picture of the bloom
// pyramid (tB, its alpha is the depth), the discs stay round because every lamp is counted by the size of ITS disc. In focus the sharp picture itself is taken
// uLens: strength in pixels, distance in focus, 1/first pixel of blur
// ---------------------------------------------------------------------------------------------------------------------
export const DOF = GLSL_COMMON + /* glsl */`uniform sampler2D tC, tB; uniform vec2 uHr; uniform vec2 uLens; out vec4 o;
float coc(float z){ float d = (z-uLens.y)/max(z,.1); return uLens.x*(d > 0. ? smoothstep(.10,.85,d) : .7*smoothstep(.12,.6,-d)); }
void main(){ vec4 c0 = textureLod(tC,vUv,0.); float r0 = coc(c0.a); vec2 px = 1./uHr; float R = uLens.x; if (R < .3) { o = vec4(c0.rgb,0.); return; }
  float n = ign(gl_FragCoord.xy)*6.2831853; vec4 b0 = textureLod(tB,vUv,0.); vec3 s = b0.rgb*.6; float W = .6, far = 0.;
  for (int i=0;i<DOF_TAPS;i++){ float k = sqrt((float(i)+.7)/float(DOF_TAPS)), a = float(i)*2.3999632+n*.12; vec2 dv = vec2(cos(a),sin(a))*k*R; vec4 q = textureLod(tB,vUv+dv*px,0.); float rq = coc(q.a); rq = q.a > c0.a+.4 ? min(rq,r0) : rq;      // what is behind this pixel cannot spread over it
    float g = smoothstep(-1.,1.,rq-k*R+.5)*(1.+min(luma(q.rgb),24.)*.06); s += q.rgb*g; W += g; far += g; }
  s /= W; o = vec4(mix(c0.rgb, s, smoothstep(.6,2.4,max(r0, far > float(DOF_TAPS)*.35 ? R*.4*step(r0,R*.4) : 0.)*step(.6,r0))),0.); }`;

// The same lens for a phone (tier key level 1), where a pass at the size of the canvas is the dearest thing there is: the melted background is gathered at half the drawn size (it has no detail to lose), and the last pass lays it behind the sharp
// picture, pixel by pixel. So this layer holds nothing but what is out of focus, also under the outline of the hero: nothing of him runs out into the lamps behind him, and nothing sharp is needed twice
const COC = `float coc(float z){ float d = (z-uLens.y)/max(z,.1); return uLens.x*(d > 0. ? smoothstep(.10,.85,d) : .7*smoothstep(.12,.6,-d)); }
`;
export const LENS = GLSL_COMMON + /* glsl */`uniform sampler2D tB; uniform vec2 uHr; uniform vec2 uLens; out vec4 o;
${COC}void main(){ vec4 b0 = textureLod(tB,vUv,0.); float r0 = coc(b0.a), R = uLens.x, n = ign(gl_FragCoord.xy)*6.2831853, w0 = .6*smoothstep(.4,2.,r0)+1e-4; vec2 px = 1./uHr; vec3 s = b0.rgb*w0; float W = w0;
  for (int i=0;i<DOF_TAPS;i++){ float k = sqrt((float(i)+.7)/float(DOF_TAPS)), a = float(i)*2.3999632+n*.12; vec4 q = textureLod(tB,vUv+vec2(cos(a),sin(a))*k*R*px,0.); float rq = coc(q.a); if (r0 > .6 && q.a > b0.a+.4) rq = min(rq,r0);
    float g = smoothstep(-1.,1.,rq-k*R+.5)*smoothstep(.4,2.,rq)*(1.+min(luma(q.rgb),24.)*.06); s += q.rgb*g; W += g; }
  o = vec4(s/W, 1.); }`;

// ---------------------------------------------------------------------------------------------------------------------
// Final: (upscale,) sharpening, bloom, lens veil, exposure, filmic grade, dither. Runs at output resolution
// ---------------------------------------------------------------------------------------------------------------------
export const FINAL = GLSL_COMMON + `#ifdef ONE\n${HB}#endif\n` + /* glsl */`
#define CN 1.68      // the exponent is the contrast. The depth of the blacks comes from here and hardly from uToe, which swallowed the shade (a twentieth of mid grey came out as 8 of 255)
#define CK .2555     // .18^CN*(1/.18-1): mid grey stays where it is
uniform sampler2D tC, tB, tE; uniform vec2 uHr, uOut; uniform vec4 uSunS; uniform vec3 uTint, uSunColor; uniform float uExp, uTime, uFlash, uSat, uDead, uSharp, uClar, uStreak, uBloom, uVeil, uUp, uLocal, uWB, uToe; uniform vec3 uShT, uHiT; uniform float uShS; out vec4 o;      // uHr: size of tC. uShS: how much of its own colour the shade keeps
vec3 tm(vec3 c){ return c/(1.+luma(c)); } vec3 S(vec2 u){ return tm(textureLod(tC,u,0.).rgb); }
#ifdef ONE
// Phones: motion blur and lens happen here, in the only pass over all pixels of the screen besides the anti-aliasing. Two thirds of the picture have no streak at all (foc) and leave after one look at the tile
uniform sampler2D tVel, tN, tL; uniform vec2 uK, uLens, uRes; uniform float uMax, uFrame;
${CONE}${COC}
#endif
void main(){
  vec2 p = 1./uHr, q = vUv-.5; float r2 = dot(q,q);
  // bicubic (5 bilinear taps) where the picture is smaller than the canvas: tier low, whose history has the size that is drawn. Everybody else gets the full size from the temporal filter
  vec3 c; vec4 c4 = textureLod(tC,vUv,0.);
  if (uUp > .5) { vec2 t = vUv*uHr-.5, f = fract(t), i = floor(t)+.5; vec2 w0 = f*(-.5+f*(1.-.5*f)), w1 = 1.+f*f*(-2.5+1.5*f), w2 = f*(.5+f*(2.-1.5*f)), w3 = f*f*(-.5+.5*f), w12 = w1+w2, a = (i-1.)*p, b = (i+w2/w12)*p, d = (i+2.)*p;
    vec4 s = vec4(S(vec2(b.x,a.y)),1.)*w12.x*w0.y+vec4(S(vec2(a.x,b.y)),1.)*w0.x*w12.y+vec4(S(b),1.)*w12.x*w12.y+vec4(S(vec2(d.x,b.y)),1.)*w3.x*w12.y+vec4(S(vec2(b.x,d.y)),1.)*w12.x*w3.y; c = max(s.rgb/s.a,0.); } else c = tm(c4.rgb);
#ifdef ONE
  vec3 mb = c4.rgb; float ms = 0., sa_ = 0.;
  if (uStreak > .5) { vec4 v4 = textureLod(tVel,vUv,0.); sa_ = .35*floor((abs(v4.w)-1.)*.5+.001)/7.;      // just uncovered (see TAA): not to be sharpened
    float n = ign(gl_FragCoord.xy+mod(uFrame,16.)*3.7), n2 = ign(gl_FragCoord.yx+19.); vec2 ts = vec2(textureSize(tN,0)), vn = texelFetch(tN, clamp(ivec2(floor(gl_FragCoord.xy/float(TILE)+(vec2(n,n2)-.5)*.5)),ivec2(0),ivec2(ts)-1), 0).xy; float ln = length(vn);
    if (ln >= .6) { vec2 K = uK*foc(vUv), vc = lim(v4.xy*K*(v4.w<0.?HEROBLUR:1.)); float lc = length(vc); vec2 wc = lc > .6 ? vc : vn; float w = 1./(1.+lc*(float(MB_TAPS)/60.+.35)), lo = 1./(1.+luma(mb)*.25); vec3 s = mb*w*lo; float W = w*lo;
      for (int i=0;i<MB_TAPS;i++){ float t = mix(-1.,1.,(float(i)+.5+(n-.5)*.95)/float(MB_TAPS)); bool own = (i&1)==1; vec2 dv = (own?wc:vn)*t, uv = clamp(vUv+dv*p,p*.5,1.-p*.5); float D = length(dv);
        vec4 q4 = textureLod(tVel,uv,0.); float lq = len1(length(q4.xy*K)*(q4.w<0.?HEROBLUR:1.)), sc = .04*min(v4.z,q4.z)+.05, fr = saturate(1.-(q4.z-v4.z)/sc), ba = saturate(1.-(v4.z-q4.z)/sc);
        float g = fr*cone(D,lq)+ba*cone(D,lc)+cyl(D,min(lq,lc))*2.; vec3 cq = textureLod(tC,uv,0.).rgb; g *= 1./(1.+luma(cq)*.25); s += cq*g; W += g; }
      mb = s/W; ms = 1.; sa_ = max(sa_, (1.-smoothstep(.15,.55,w*lo/W))*smoothstep(3.,9.,max(lc,ln))); } }
#define STREAK sa_
#define WIDE clamp(uHr.x/uRes.x,1.,2.)
#else
#define WIDE 1.
#define STREAK uStreak*saturate(c4.a)
#endif
  // Contrast from pixel to pixel is lost on the glass of a phone: at arm's length two of them are one point for the eye. There the same sharpening reaches as far as a drawn pixel
  vec2 pw = p*WIDE; vec3 n = S(vUv+vec2(0.,pw.y)), s = S(vUv-vec2(0.,pw.y)), e = S(vUv+vec2(pw.x,0.)), w = S(vUv-vec2(pw.x,0.));
  // contrast-adaptive sharpening: per pixel the strongest negative lobe that cannot push any channel below black or above white, so soft texture gains most and hard edges next to nothing. What it gives is then held within a hair of what the
  // neighbours span: no bright or dark line ever runs along a roof edge or round a letter
  { vec3 mn = min(min(n,s),min(e,w)), mx = max(max(n,s),max(e,w)), hit = max(-mn/(4.*mx+1e-4), (1.-mx)/(4.*mn-4.-1e-4)); float st = STREAK, k = mix(clamp(max(hit.r,max(hit.g,hit.b)),-.1875,0.)*uSharp, .16, st); vec3 c0 = c;      // long streaks (alpha of the motion blur) are smoothed instead
    c = (c+(n+s+e+w)*k)/(1.+4.*k); vec3 a0 = min(mn,c0), a1 = max(mx,c0), g = (a1-a0)*.10; c = clamp(c, max(a0-g,0.), min(a1+g,vec3(.995)));
    // a breath of clarity: structures of 2 to 5 pixels against their surroundings, in luminance only and held back where the contrast is large already
    if (uClar > 0.) { vec2 r = pw*2.6; float lo = luma(S(vUv+r)+S(vUv-r)+S(vUv+vec2(r.x,-r.y))+S(vUv+vec2(-r.x,r.y)))*.25, l0 = luma(c0), dl = (l0-lo)*uClar*(1.-st)/(1.+8.*abs(l0-lo)/(l0+lo+.02)); c = clamp(c+c*dl/(l0+.02), 0., .995); }
#ifdef ONE
    c += (tm(mb)-c0)*step(.5,ms); if (uLens.x > .3) { float r0 = coc(c4.a); c = mix(c, tm(textureLod(tL,vUv,0.).rgb), smoothstep(.6,2.4,r0)); }
#endif
  }
  c = c/max(1.-luma(c),1e-3);
  vec4 ae = texelFetch(tE,ivec2(0),0); vec3 b = textureLod(tB,vUv,0.).rgb; float ev = uExp*ae.x;
  // glow: light is moved, not added. Where the wide blur itself is dark no lamp is near and nothing is mixed in, otherwise it would lie as a brown veil over everything black
  { float lb = luma(b)*ev; lb *= lb; c = mix(c, b, uBloom*1.5*lb/(lb+.12)); }
  // lens: a tight warm halo around the disk plus a trace of veil. Kept low on purpose: the sky around the sun must keep its colour
  { vec2 d = (vUv-uSunS.xy)*vec2(uOut.x/uOut.y,1.); float r = length(d); vec3 g = uSunColor*uSunS.z*ae.y; c += g*uVeil*(.0003/(1.+r*r*5.)+.012*exp(-r*r*60.)+.03*exp(-r*r*700.)); }
  // local exposure: the wide blur of the bloom pyramid is the base layer; pulls the sky down and opens the canyon shadows
  c *= ev*clamp(pow((luma(b)*ev+.02)/.2, -uLocal), .6, 1.8); c = mix(c, vec3(luma(c)), uDead*.8)*(1.-uDead*.45);
  c *= uTint*vec3(exp2(-max(ae.z-.40,0.)*uWB),1.,exp2(-min(ae.w+.52,0.)*uWB));
  // grade: shade and highlights get the colours of this light (look.s*, look.h*) in scene-linear, then a photographic sigmoid x^n/(x^n+K) per channel (mid grey .18 stays put, long shoulder: highlights go cream before they clip)
  // light and lamps are coloured, shade is where nothing of them arrives: below mid grey a colour gives way to its own grey, so that black wood is black and not dark red, and materials can be told apart in warm light. What has a strong colour of its own (his scarf, lacquer, the night sky) keeps it
  // The blue of the shade belongs to what is grey there. Lamp light that is only dim keeps its hue (wa): with the tint of the night on it, gold in black water turned to olive
  float l = luma(c), wa = .85*smoothstep(.2,.6,(c.r-c.b)/max(c.r,1e-5)); { float st = 1.-min(c.r,min(c.g,c.b))/max(max(c.r,max(c.g,c.b)),1e-5); c = mix(vec3(l), c, mix(mix(uShS, 1., smoothstep(.45,.85,st)), 1., smoothstep(.012,.10,l))); } c *= mix(mix(uShT, vec3(dot(uShT,vec3(.3,.6,.1))), wa), uHiT, smoothstep(-.85,1.15,log2(l*5.5556+1e-4)*.3125));
  // What is brighter than any paper (the disc of the sun, a flame) burns out to pure white. A curve per channel alone turns bright orange into yellow and bright blue into cyan: a good part of the curve is applied to the strongest channel and keeps the hue
  { c = max(c,0.); float m = max(max(c.r,c.g),max(c.b,1e-5)), t = pow(m,CN); vec3 h = c*(t/(t+CK)/m), k = pow(c, vec3(CN)); c = mix(k/(k+CK), h, .30); c = mix(c, vec3(1.), smoothstep(3.,16.,m)*.9); c *= 1.+.055*c*c; }      // the last bit: without it nothing but the sun ever arrived at white, and every glint on lacquer and water stayed a dull cream
  c = c*c/(c+uToe); l = luma(c); c = mix(vec3(l), c, uSat); c = pow(saturate(c), vec3(1./2.2));
  c *= 1.-smoothstep(.12,.62,r2)*.15;
  float gr = hash12(gl_FragCoord.xy+fract(uTime*7.31)*vec2(311.,173.))+hash12(gl_FragCoord.xy*1.7+fract(uTime*3.17)*vec2(97.,411.))-1.; c += gr/255.;      // no grain, only what keeps the sky from banding
  o = vec4(saturate(c+uFlash),1.); }`;
