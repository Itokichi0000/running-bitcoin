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
  if (uMist.x > 0.) { k = rd.y*uMist.y; m = uMist.x*exp(-max(y0,0.)*uMist.y)*(abs(k*L) < 1e-3 ? L : (1.-exp(-clamp(k*L,-6.,40.)))/k); m = max(m,0.)*smoothstep(14.,90.,L); m /= 1.+m*.45; }
  float t = pow(uFog.x*mix(.7,uFog.w,smoothstep(.2,.97,dot(rd,uSunDir)))*max(h,0.), 2.2);      // Mie haze: thicker towards the sun. Steep on purpose: 2 % at 100 m, 8 % at 200 m, 60 % at 700 m, so that near shade stays dark and the distance stays misty
  return exp(-t/(1.+t*.32)-m);                                                                     // never fully opaque: the far shore stays a silhouette against the brighter sky
}
// returns in-scattered light, T = transmittance. inside only (sky pixels): the outside part is already in the sky
vec3 air(vec3 ro, vec3 rd, float dist, bool sky, out float T){
  vec2 s = tunSpan(ro, rd, dist); vec3 c = vec3(0.); T = 1.;
  vec3 hz = skyBlur(normalize(vec3(rd.x, max(rd.y,0.)*.7+.035, rd.z)))*mix(.80,.92,smoothstep(-.1,.85,dot(rd,uSunDir)))+uSunColor*phase(dot(rd,uSunDir))*uPhase;
  if (!sky) { float t = airOut(ro, rd, 0., s.x); c = hz*(1.-t); T = t; }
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
// ---------------------------------------------------------------------------------------------------------------------
export const AO = GLSL_COMMON + CAM + /* glsl */`
uniform sampler2D tD, tN; uniform mat3 uV3; uniform float uFrame, uProjPx; out vec4 o;
vec3 vp(vec2 uv, float z){ return vec3((uv.x*2.-1.+uPj.z)*z*uPj.x, (uv.y*2.-1.+uPj.w)*z*uPj.y, -z); }
float fa(float x){ return acos(clamp(x,-1.,1.)); }
void main(){
  ivec2 sz = textureSize(tD,0), p = min(ivec2(gl_FragCoord.xy)*2, sz-1); float d = texelFetch(tD,p,0).r; if (d >= 1.) { o = vec4(1.,4000.,0.,1.); return; }
  vec2 px = 1./vec2(sz), uv = (vec2(p)+.5)*px; float z = linZ(d); vec3 P = vp(uv,z), V = normalize(-P), N = normalize(uV3*octDec(texelFetch(tN,p,0).xy));
  if (dot(N,V) < 0.) N = normalize(N-V*dot(N,V)*1.02);
  float R = clamp(z*.11, .9, 6.), rp = min(R*uProjPx/z, 110.); if (rp < 2.) { o = vec4(1.,z,0.,1.); return; }
  float n1 = ign(gl_FragCoord.xy+mod(uFrame,8.)*5.588238), n2 = fract(n1*7.13+mod(uFrame,8.)*.618), vis = 0.;
  for (int s=0;s<AO_SLICES;s++){
    float ph = (float(s)+n1)*PI/float(AO_SLICES); vec2 om = vec2(cos(ph),sin(ph)); vec3 D = vec3(om,0.), OD = D-dot(D,V)*V, ax = normalize(cross(D,V)), pn = N-ax*dot(N,ax);
    float pl = length(pn)+1e-5, n = (dot(OD,pn)<0.?-1.:1.)*fa(dot(pn,V)/pl), cn = dot(pn,V)/pl; vec2 hc = vec2(cos(n+1.5708), cos(n-1.5708)); vec2 lo = hc;
    for (int j=0;j<4;j++){ float t = (float(j)+n2)*.25; t = t*t*rp+1.5; vec2 q = om*t*px;
      vec2 ua = uv+q, ub = uv-q; vec3 a = vp(ua,linZ(textureLod(tD,ua,0.).r))-P, b = vp(ub,linZ(textureLod(tD,ub,0.).r))-P; float la = length(a), lb = length(b);
      float fa_ = saturate(1.6-1.6*la/R), fb = saturate(1.6-1.6*lb/R);
      hc.x = max(hc.x, mix(lo.x, dot(a,V)/max(la,1e-4), fa_)); hc.y = max(hc.y, mix(lo.y, dot(b,V)/max(lb,1e-4), fb)); }
    float h0 = n+max(-fa(hc.y)-n,-1.5708), h1 = n+min(fa(hc.x)-n,1.5708);
    vis += pl*(cn+2.*h0*sin(n)-cos(2.*h0-n)+cn+2.*h1*sin(n)-cos(2.*h1-n))*.25;
  }
  o = vec4(clamp(vis/float(AO_SLICES),.02,1.), z, 0., 1.);
}`;
export const AOBLUR = GLSL_COMMON + /* glsl */`uniform sampler2D tA; uniform vec2 uDir; out vec4 o;
void main(){ vec2 c=textureLod(tA,vUv,0.).xy, px=uDir/vec2(textureSize(tA,0)); float s=c.x, w=1., k=14./c.y;
  for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 t=textureLod(tA,vUv+px*float(i),0.).xy; float g=exp(-float(i*i)*.12)*max(1.-abs(t.y-c.y)*k,0.); s+=t.x*g; w+=g; } o=vec4(s/w,c.y,0.,1.); }`;

// ---------------------------------------------------------------------------------------------------------------------
// Screen-space reflections, half res: wet floors, lacquer, roofs, metal. (The canal reads the planar mirror by itself, at full resolution, and stores no reflectance here: gfx/water_glsl.js.)
// One GGX-distributed ray per pixel marches the depth buffer, denoised by REFLECT_T. o0 = radiance*conf, conf  o1 = hit distance, hit motion
// ---------------------------------------------------------------------------------------------------------------------
export const REFLECT = GLSL_COMMON + CAM + /* glsl */`
uniform sampler2D tC, tN, tD, tV; uniform mat4 uVPj; uniform float uFrame;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  ivec2 sz = textureSize(tD,0), p = min(ivec2(gl_FragCoord.xy)*2, sz-1); float d = texelFetch(tD,p,0).r; o0 = o1 = vec4(0.); if (d >= 1.) return;
  vec4 n4 = texelFetch(tN,p,0); float rough = n4.z, k = (1.-smoothstep(.44,.62,rough))*smoothstep(.015,.05,n4.w); if (k <= 0.) return;
#if SSR_STEPS > 0
  vec2 px = 1./vec2(sz), uv = (vec2(p)+.5)*px; vec3 wp = worldPos(uv,d), I = wp-uCam; float dist = length(I); I /= dist; vec3 N = octDec(n4.xy);
  float f = mod(uFrame,64.), n1 = ign(gl_FragCoord.xy+f*5.588238), n2 = ign(gl_FragCoord.yx*1.37+f*3.1415+17.);
  float a = rough*rough; n1 *= .74; float tt = a*sqrt(n1/(1.-n1)); vec3 T = -I-N*dot(-I,N); T = dot(T,T) > 1e-5 ? normalize(T) : vec3(1,0,0); vec3 B = cross(N,T);
  float ph = 6.2831853*n2; vec3 H = normalize(N+T*(cos(ph)*tt*1.25)+B*(sin(ph)*tt*.36)), R = reflect(I,H); if (dot(R,N) < .02) R = reflect(I,normalize(N-T*(cos(ph)*tt*1.25)+B*(sin(ph)*tt*.36)));   // the lobe is stretched along the view, rays that would dive into the sheet are folded back up
  vec3 c = vec3(0.), mv = vec3(0.); float conf = 0., D = 0.;
  vec3 ro = wp+N*(.015+.0025*dist); float deck = step(.9,N.y)*step(abs(wp.y-3.8),.4), FAR = mix(70.,210.,deck), L = FAR; /* a wet deck mirrors the gate and the lanterns two hundred metres ahead: at that angle the ray hardly grows longer on the screen */
  vec4 A = uVPj*vec4(ro,1.), E = uVPj*vec4(ro+R*L,1.);
  if (E.w < .4) { L *= (A.w-.4)/max(A.w-E.w,1e-3); E = uVPj*vec4(ro+R*L,1.); }
  vec3 sa = vec3(A.xy/A.w*.5+.5, 1./A.w), sb = vec3(E.xy/E.w*.5+.5, 1./E.w); vec2 dl = sb.xy-sa.xy, lim = (step(vec2(0.),dl)-sa.xy)/(abs(dl)+1e-6)*vec2(dl.x<0.?-1.:1., dl.y<0.?-1.:1.);
  sb = mix(sa, sb, saturate(min(lim.x,lim.y))); float len = length((sb.xy-sa.xy)*vec2(sz));
  if (L > .1 && len > 2.) {
    float t0 = 0., t1 = 0., zp = A.w; bool hit = false; float j = fract(n2*3.7+n1);
    for (int i=0;i<SSR_STEPS;i++){ float t = (float(i)+j)/float(SSR_STEPS); t = t*(.25+.75*t); vec3 s = mix(sa,sb,t); float rz = 1./s.z, g = rz-linZ(textureLod(tD,s.xy,0.).r);
      if (g > .02 && g < .12+.03*rz+abs(rz-zp)*1.2) { t1 = t; hit = true; break; } t0 = t; zp = rz; }
    if (hit) { for (int i=0;i<4;i++){ float t = .5*(t0+t1); vec3 s = mix(sa,sb,t); if (1./s.z-linZ(textureLod(tD,s.xy,0.).r) > 0.) t1 = t; else t0 = t; }
      vec2 h = mix(sa,sb,t1).xy; float dh = textureLod(tD,h,0.).r; vec3 hw = worldPos(h,dh), hn = octDec(textureLod(tN,h,0.).xy); vec2 e = smoothstep(vec2(0.),vec2(.09),min(h,1.-h));
      conf = e.x*e.y*step(dh,.999999)*(1.-smoothstep(-.1,.1,dot(hn,R)))*(1.-smoothstep(FAR*.64,FAR,length(hw-wp))); c = textureLod(tC,h,0.).rgb; mv = textureLod(tV,h,0.).xyz; D = length(hw-wp); }
  }
  c = min(c, vec3(14.)); conf *= k; if (c.r+c.g+c.b+conf+D < 1e5) { o0 = vec4(c*conf, conf); o1 = vec4(D, mv); }
#endif
}`;
export const REFLECT_T = GLSL_COMMON + CAM + /* glsl */`
uniform sampler2D tR, tR1, tH, tD; uniform mat4 uPrevVP; uniform float uReset; out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), hs = textureSize(tR,0)-1, sz = textureSize(tD,0); float d = texelFetch(tD,min(p*2,sz-1),0).r; if (d >= 1.) { o = vec4(0.); return; }
  float z = linZ(d); vec4 m1 = vec4(0.), m2 = vec4(0.), cu = vec4(0.); float w = 0., wc = 0.; vec4 h1 = vec4(0.); float wd = 0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ ivec2 q = clamp(p+ivec2(i,j),ivec2(0),hs); vec4 s = texelFetch(tR,q,0); float zq = linZ(texelFetch(tD,min(q*2,sz-1),0).r), k = max(1.-abs(zq-z)/(z*.06),.0);
    s.rgb /= 1.+luma(s.rgb); float g = k*(i==0?1.:.6)*(j==0?1.:.6); m1 += s*k; m2 += s*s*k; w += k; cu += s*g; wc += g; h1 += texelFetch(tR1,q,0)*(k*s.a); wd += k*s.a; }
  if (w < .5) { o = texelFetch(tR,p,0); return; } m1 /= w; cu /= wc; vec4 sg = sqrt(max(m2/w-m1*m1,0.)); h1 = wd > 1e-3 ? h1/wd : vec4(0.);
  vec3 wp = worldPos((vec2(min(p*2,sz-1))+.5)/vec2(sz), d), I = wp-uCam; float L = length(I); vec3 vv = uCam+I/L*(L+min(h1.x,300.))-vec3(h1.y,-h1.z,h1.w);
  vec4 pc = uPrevVP*vec4(vv,1.); vec2 hu = pc.xy/pc.w*.5+.5; float bl = .1; vec4 h = textureLod(tH,hu,0.); h.rgb /= 1.+luma(h.rgb);
  if (uReset > .5 || any(lessThan(hu,vec2(0.))) || any(greaterThan(hu,vec2(1.)))) { h = cu; }
  if (uReset > .5) { vec4 b = vec4(0.); float bw = 0.; for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){ ivec2 q = clamp(p+ivec2(i,j)*2,ivec2(0),hs); vec4 s = texelFetch(tR,q,0); s.rgb /= 1.+luma(s.rgb); float k = max(1.-abs(linZ(texelFetch(tD,min(q*2,sz-1),0).r)-z)/(z*.06),0.); b += s*k; bw += k; } if (bw > .5) h = cu = b/bw; m1 = h; sg = vec4(0.); }   // first frame after a cut: wide blur instead of raw noise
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
uniform sampler2D tC, tN, tD, tV, tAO, tRf, tVol; uniform mat4 uPrevVP, uVPn; uniform float uShaft;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
// packHue rounds to 1/43.4: the exact hue is somewhere in that cell. e = what the shaded pixel itself says about it, taken as far as the cell allows
vec3 hueOf(float p, vec3 e){ if (p < 0.) p = -1.-p; float r = floor(p/32.); vec2 q = vec2(r, p-r*32.)/43.4; e /= max(e.r+e.g+e.b,1e-5); q = clamp(e.rb, q-.5/43.4, q+.5/43.4); vec3 c = vec3(q.x, max(1.-q.x-q.y,0.), q.y); return c/max(luma(c),.05); }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), sz = textureSize(tD,0); vec4 c = texelFetch(tC,p,0); float d = texelFetch(tD,p,0).r; bool sky = d >= 1.;
  vec3 wp = worldPos(vUv,d), I = wp-uCam; float dist = length(I); I /= dist; vec3 col = c.rgb; float z = sky ? 4000. : linZ(d);
#if defined(USE_AO) || defined(USE_RF)
  if (!sky) {
    vec4 n4 = texelFetch(tN,p,0); ivec2 hs = (sz+1)/2-1, b = p/2; vec2 f = vec2(p-b*2)*.5; float ao = 0., w = 0.; vec4 rf = vec4(0.);
    for (int i=0;i<4;i++){ ivec2 o = ivec2(i&1,i>>1), q = min(b+o,hs); float g = (o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y); if (g <= 0.) continue;
      float zq = linZ(texelFetch(tD,min(q*2,sz-1),0).r); g *= max(1.-abs(zq-z)/(z*.05+.05),.0)+.001; w += g;
  #ifdef USE_AO
      ao += texelFetch(tAO,q,0).x*g;
  #endif
  #ifdef USE_RF
      rf += texelFetch(tRf,q,0)*g;
  #endif
    }
    vec3 A = c.rgb*c.a, dA = vec3(0.);
  #ifdef USE_RF
    rf /= w; if (rf.a > .002 && n4.w > .01) {
      ZoneInfo zi = zoneAt(wp.z); vec3 N = octDec(n4.xy), R = reflect(I,N); R = normalize(mix(R,N,sq(n4.z)*.6)); vec3 sp = roofEnv(wp, N, R, n4.z, zi, envSpec(envParallax(wp,R,zi), probeRough(wp,N,n4.z), zi));
      // Where the probe share is most of the ambient light (metal) it comes out by luminance, not by colour: the stored hue has 5 bits, and (dark mirror) - (bright probe) of two slightly different hues leaves a green or magenta rest
      vec3 hq = hueOf(texelFetch(tV,p,0).w, A/max(sp,vec3(1e-4))), S = sp*hq*(rf.a*n4.w); float k = min(luma(S)/max(luma(A),1e-5), .98); dA = rf.rgb*n4.w*hq-mix(min(S,A*.98), A*k, smoothstep(.4,.8,k)); }
  #endif
  #ifdef USE_AO
    ao = ao/w; ao = mix(pow(max(ao,1e-3),1.35), 1., smoothstep(90.,220.,z)); col = c.rgb*(1.-(1.-ao)*.22); col += (A+dA)*ao-A;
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
  o0 = vec4(col.r+col.g+col.b < 1e6 ? col : ${BAD}, 1.);
  vec3 mv = sky ? vec3(0.) : texelFetch(tV,p,0).xyz; vec4 pc = uPrevVP*vec4(wp-mv,1.), nc = uVPn*vec4(wp,1.);
  o1 = vec4(nc.xy/nc.w*.5-pc.xy/pc.w*.5, z, sky ? 4000. : texelFetch(tV,p,0).w < 0. ? -pc.w : pc.w);      // w: linear depth of the same point one frame ago, negative on the hero
}`;

// ---------------------------------------------------------------------------------------------------------------------
export const TAA = GLSL_COMMON + /* glsl */`uniform sampler2D tC, tH, tH2, tVel; uniform vec2 uRes, uJit; uniform float uReset, uAge, uDtR; layout(location=0) out vec4 o; layout(location=1) out vec4 o2;   // o2: motion of the nearest surface in 3x3 (dilated, for the motion blur), its depth, +-(1 + geometric flicker + 2 x youth), negative on the hero. Youth: 7 on a pixel that something has just uncovered, one less per frame, so that it converges like a plain average instead of carrying its first noisy sample along for a quarter of a second. uAge: 1/(frames since the last cut), so a new view converges like a plain average
vec3 Y(vec3 c){ c /= 1.+luma(c); return vec3(dot(c,vec3(.25,.5,.25)), dot(c,vec3(.5,0.,-.5)), dot(c,vec3(-.25,.5,-.25))); }
vec3 iY(vec3 c){ vec3 r = max(vec3(c.x+c.y-c.z, c.x+c.z, c.x-c.y-c.z),0.); return r/max(1.-luma(r),1e-3); }
vec3 hist(vec2 uv){ vec2 s = uRes, p = uv*s-.5, f = fract(p), i = floor(p)+.5; vec2 w0 = f*(-.5+f*(1.-.5*f)), w1 = 1.+f*f*(-2.5+1.5*f), w2 = f*(.5+f*(2.-1.5*f)), w3 = f*f*(-.5+.5*f), w12 = w1+w2, a = (i-1.)/s, b = (i+w2/w12)/s, c = (i+2.)/s;
  vec4 r = vec4(textureLod(tH,vec2(b.x,a.y),0.).rgb,1.)*w12.x*w0.y; r += vec4(textureLod(tH,vec2(a.x,b.y),0.).rgb,1.)*w0.x*w12.y; r += vec4(textureLod(tH,b,0.).rgb,1.)*w12.x*w12.y;
  r += vec4(textureLod(tH,vec2(c.x,b.y),0.).rgb,1.)*w3.x*w12.y; r += vec4(textureLod(tH,vec2(b.x,c.y),0.).rgb,1.)*w12.x*w3.y; return max(r.rgb/r.a,0.); }
// history alpha holds linear depth: a surface that was hidden by something nearer last frame gets no history (no trails behind runner / coins)
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), mx = ivec2(uRes)-1; vec3 cc = vec3(0.), sf = vec3(0.), m1 = vec3(0.), m2 = vec3(0.), lo = vec3(1e9), hi = vec3(-1e9); float zm = 1e9, zx = 0., wc = 0., wf = 0.; ivec2 bq = p, fq = p; float z0 = texelFetch(tVel,p,0).z;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ ivec2 q = clamp(p+ivec2(i,j),ivec2(0),mx); vec3 s = Y(texelFetch(tC,q,0).rgb); m1 += s; m2 += s*s; lo = min(lo,s); hi = max(hi,s); float z = texelFetch(tVel,q,0).z; if (z < zm) { zm = z; bq = q; } if (z > zx) { zx = z; fq = q; }
    vec2 dj = vec2(i,j)+uJit; float g = dot(dj,dj), a = exp(-2.4*g), b = exp(-.85*g); cc += s*a; wc += a; sf += s*b; wf += b; }                // the jittered samples lie off the pixel centre: weigh them by their true distance (cc: sharp, sf: wide, for pixels without a past)
  cc /= wc; sf /= wf;
  vec4 v4 = texelFetch(tVel,bq,0); vec2 v = v4.xy, hu = vUv-v; if (uReset > .5 || any(lessThan(hu,vec2(0.))) || any(greaterThan(hu,vec2(1.)))) { o = vec4(iY(sf),z0); o2 = vec4(v,zm,v4.w<0.?-1.:1.); return; }
  m1 /= 9.; vec3 sg = sqrt(max(m2/9.-m1*m1,0.)); float sp = length(v*uRes);
  // fire escapes, rails and tubes thinner than a pixel are missed by the jitter in some frames and would be clamped away: where a depth edge kept flickering (in_), the history gets more room.
  // Only against a wall within ~200 m: over sky and haze a passing cable feeds the same memory and leaves dark contours behind. The memory also ends when something nearer has just left the pixel (h2.x)
  vec4 h4 = textureLod(tH2,hu,0.); vec2 h2 = h4.zw; float pw = max(abs(h2.y)-1.,0.), yg = floor(pw*.5+.001), in_ = (pw-2.*yg)*smoothstep(.6,.85,h2.x/zm), ext = min(in_*1.6,.22)*(1.-smoothstep(3.,14.,sp))*(1.-smoothstep(160.,260.,zx))*(v4.w<0.?0.:1.);
  vec3 e = sg*mix(1.6,1.,saturate(sp*.2))+vec3(.0015); lo = max(lo-.0015, m1-e)-ext*vec3(1.,.4,.4); hi = min(hi+.0015, m1+e)+ext*vec3(1.,.4,.4); vec3 mid = (lo+hi)*.5, ex = max((hi-lo)*.5,vec3(1e-4));
  float thin = v4.w<0. ? 0. : smoothstep(.02,.08,(zx-zm)/zm)*smoothstep(1.,5.,sp);
  if (uReset > .15 && thin > .01) { vec3 l2 = lo, h2_ = hi; for(int i=0;i<4;i++){ vec3 s = Y(texelFetch(tC,clamp(p+ivec2(i<2?-2:2,(i&1)==0?-2:2),ivec2(0),mx),0).rgb), r = Y(texelFetch(tC,clamp(p+(i<2?ivec2(i==0?-2:2,0):ivec2(0,i==2?-2:2)),ivec2(0),mx),0).rgb); l2 = min(l2,min(s,r)); h2_ = max(h2_,max(s,r)); } lo = mix(lo,l2,.7*thin); hi = mix(hi,h2_,.7*thin); mid = (lo+hi)*.5; ex = max((hi-lo)*.5,vec3(1e-4)); }
  vec3 h = Y(hist(hu)), q = (h-mid)/ex; float k = max(max(abs(q.x),abs(q.y)),abs(q.z)); if (k > 1.) h = mid+(h-mid)/k;                      // clip towards the mean
  vec2 px = 1.5/uRes; float zh = max(max(textureLod(tH,hu+px*vec2(-1,-1),0.).a,textureLod(tH,hu+px*vec2(1,-1),0.).a), max(textureLod(tH,hu+px*vec2(-1,1),0.).a,textureLod(tH,hu+px*vec2(1,1),0.).a));
  // luminance feedback: a sample that disagrees with the history on a slow pixel is most likely a wire or a mullion the jitter hit or missed, so it counts less, not more
  float df = abs(cc.x-h.x)/max(max(cc.x,h.x),.1), bl = mix(mix(.085, .045, df*df), .17, saturate(sp*.03)); bl = mix(bl, .30, saturate((k-1.)*.12)*saturate(sp*.15)); bl = max(bl, max(uAge, yg > .5 ? 1./(9.-yg) : 0.)); float de = smoothstep(.02,.08,(zx-zm)/zm), par = 1.-smoothstep(.12,.5,length((v-texelFetch(tVel,fq,0).xy)*uRes));   // par: edge and background move together
  if (uReset > .05) { cc = mix(cc, sf, .8*thin); bl = mix(bl, min(bl,.11), thin); }
  bl = max(bl, .85*saturate(1.-texelFetch(tC,p,0).a));      // petals, snow, spray (world/weather.js, canal_*): their blending leaves 1 - coverage in alpha. They have no motion vectors, so what they cover is taken from the present
  if (v4.w < 0.) bl = max(bl, mix(.2,.11,de));          // the hero's cloth moves in ways the motion vectors do not know: short history and a crisp print inside, longer history on the outline
  float rj = smoothstep(.12,.25,1.-zh/max(abs(v4.w),.1));
  // what was here a frame ago moved quite differently: a coin that flies over the deck close above it leaves no copies of itself there, although the depth hardly differs. uDtR: this frame's time over the last one's, 0 if they cannot be compared
  if (uDtR > 0. && v4.w >= 0.) rj = max(rj, smoothstep(5.,14.,length((h4.xy*uDtR-v)*uRes)-.35*sp));
  // the hero is tagged, with him there is no guessing by depth: one of the 16 texels under the bicubic filter was him and this pixel is not, so its past is his sleeve (the overshoot of the filter made black and white grains of it)
  if (v4.w >= 0. && min(min(h2.y, min(textureLod(tH2,hu+px*vec2(-1,-1),0.).w,textureLod(tH2,hu+px*vec2(1,-1),0.).w)), min(textureLod(tH2,hu+px*vec2(-1,1),0.).w,textureLod(tH2,hu+px*vec2(1,1),0.).w)) < 0.) rj = 1.;
  bl = mix(bl, 1., rj);
  if (rj > .01) { vec3 s5 = vec3(0.); float w5 = 0.;      // no past at all: the first estimate is a 5x5 average of the same surface. One raw sample would be a grain of salt on every facade behind his outline
    for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ ivec2 q = clamp(p+ivec2(i,j),ivec2(0),mx); vec2 vz = texelFetch(tVel,q,0).zw; float g = exp(-.30*float(i*i+j*j))*(vz.y < 0. && v4.w >= 0. ? 0. : 1.)*(vz.x < z0*.8 ? .02 : 1.); s5 += Y(texelFetch(tC,q,0).rgb)*g; w5 += g; } if (w5 > .3) cc = mix(cc, s5/w5, rj); }
  cc = mix(cc, sf, max(.12*yg*(1.-rj), .85*smoothstep(.06,.3,uAge)));
  o = vec4(iY(mix(h,cc,bl)),z0); o2 = vec4(v, zm, (v4.w<0.?-1.:1.)*(1.+min(mix(in_, abs(cc.x-h.x)*de*par, .12)*(1.-rj),.95)+2.*(rj > .4 ? 7. : max(yg-1.,0.)))); }`;
export const COPY = /* glsl */`uniform sampler2D tC, tH2; layout(location=0) out vec4 o; layout(location=1) out vec4 o2; void main(){ o = textureLod(tC,vUv,0.); o2 = textureLod(tH2,vUv,0.); }`;

// ---------------------------------------------------------------------------------------------------------------------
// Motion blur (McGuire / Guertin): tile max -> neighbour max -> gather along the dominant and the own velocity
// velocities below are half streak lengths in pixels
// ---------------------------------------------------------------------------------------------------------------------
// foc: the shutter is open far longer at the edge of the picture than in its middle, as if the eye were fixed on the vanishing point (it lies at 35 % from the top): nothing at all within a sixth of the height around it, the roof under
// his feet gets a third so that it stays readable, the outer edges, the near water and what whips past beside him get everything. That is where the feeling of speed comes from, and the middle stays as crisp as it was
const HB = '#define HEROBLUR .10      // the hero is panned with: his legs keep their shape\nfloat foc(vec2 u){ vec2 d = vec2((u.x-.5)*1.6,u.y-.65); return smoothstep(.20,.72,length(d))*mix(.34,1.,smoothstep(.17,.42,abs(u.x-.5))); }\n';
export const MBTILE = HB + /* glsl */`uniform sampler2D tVel; uniform vec2 uK; uniform float uMax; out vec4 o;       // uK: uv -> px half streak
void main(){ vec2 ts=1./vec2(textureSize(tVel,0)), o0=(floor(gl_FragCoord.xy))*float(TILE); vec2 b=vec2(0.); float m=0.;
  for(int j=0;j<7;j++)for(int i=0;i<7;i++){ vec2 u=(o0+(vec2(i,j)+.5)*float(TILE)/7.)*ts; vec4 q=textureLod(tVel,u,0.); vec2 v=q.xy*uK*foc(u)*(q.w<0.?HEROBLUR:1.); float l=dot(v,v); if(l>m){m=l;b=v;} } float l=sqrt(m); b*=clamp(l-1.,0.,uMax)/max(l,1e-3); o=vec4(b,0.,1.); }`;
export const MBNEIGH = /* glsl */`uniform sampler2D tA; out vec4 o;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), mx=textureSize(tA,0)-1; vec2 b=vec2(0.); float m=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 v=texelFetch(tA,clamp(p+ivec2(i,j),ivec2(0),mx),0).xy; float l=dot(v,v); if(l>m){m=l;b=v;} } o=vec4(b,0.,1.); }`;
export const MB = HB + GLSL_COMMON + /* glsl */`uniform sampler2D tC, tVel, tN; uniform vec2 uRes, uK; uniform float uMax, uFrame; out vec4 o;
float cone(float d, float l){ return saturate(1.-d/max(l,1e-3)); } float cyl(float d, float l){ return 1.-smoothstep(.95*l,1.05*l+.1,d); }
float len1(float l){ return clamp(l-1.,0.,uMax); }      // one pixel of every streak is left out: the anti-aliasing has mixed that much already, and what moves slowly (everything beyond some ten metres) stays crisp
vec2 lim(vec2 v){ float l = length(v); return v*(len1(l)/max(l,1e-3)); }
void main(){
  float n = ign(gl_FragCoord.xy+mod(uFrame,16.)*3.7), n2 = ign(gl_FragCoord.yx+19.); vec2 px = 1./uRes; vec3 c0 = textureLod(tC,vUv,0.).rgb; vec4 v4 = textureLod(tVel,vUv,0.); vec2 K = uK*foc(vUv), vc = lim(v4.xy*K*(v4.w<0.?HEROBLUR:1.)); float lc = length(vc);
#ifdef TILES
  vec2 ts = vec2(textureSize(tN,0)), vn = texelFetch(tN, clamp(ivec2(floor(gl_FragCoord.xy/float(TILE)+(vec2(n,n2)-.5)*.5)),ivec2(0),ivec2(ts)-1), 0).xy; float ln = length(vn);
#else
  vec2 vn = vc; float ln = lc;
#endif
  float yg = floor((abs(v4.w)-1.)*.5+.001)/7.;      // just uncovered (see TAA): not to be sharpened
  if (ln < .6) { o = vec4(c0,yg*.6); return; }
  vec2 wc = lc > .6 ? vc : vn; float w = 1./(1.+lc*(float(MB_TAPS)/60.+.35)), lo = 1./(1.+luma(c0)*.25); vec3 s = c0*w*lo; float W = w*lo;
  for (int i=0;i<MB_TAPS;i++){ float t = mix(-1.,1.,(float(i)+.5+(n-.5)*.95)/float(MB_TAPS)); bool own = (i&1)==1; vec2 dv = (own?wc:vn)*t, uv = clamp(vUv+dv*px,px*.5,1.-px*.5); float D = length(dv);
    vec4 q = textureLod(tVel,uv,0.); float lq = len1(length(q.xy*K)*(q.w<0.?HEROBLUR:1.)), sc = .04*min(v4.z,q.z)+.05; float fr = saturate(1.-(q.z-v4.z)/sc), ba = saturate(1.-(v4.z-q.z)/sc);   // q in front / behind
    float g = fr*cone(D,lq)+ba*cone(D,lc)+cyl(D,min(lq,lc))*2.; vec3 cq = textureLod(tC,uv,0.).rgb; g *= 1./(1.+luma(cq)*.25); s += cq*g; W += g; }
  o = vec4(s/W, max(yg*.6, (1.-smoothstep(.15,.55,w*lo/W))*smoothstep(3.,9.,max(lc,ln)))); }`;                      // alpha: how much of the pixel is streak; the grade softens the dither there instead of sharpening it

// --- bloom pyramid -----------------------------------------------------------------------------------------------------
export const DOWN = GLSL_COMMON + /* glsl */`uniform sampler2D tC; uniform float uFirst; out vec4 o;
vec3 S(vec2 u){ return textureLod(tC,u,0.).rgb; }
void main(){ vec2 p=1./vec2(textureSize(tC,0)); vec3 a=S(vUv+p*vec2(-2,2)),b=S(vUv+p*vec2(0,2)),c=S(vUv+p*vec2(2,2)),d=S(vUv+p*vec2(-2,0)),e=S(vUv),f=S(vUv+p*vec2(2,0)),g=S(vUv+p*vec2(-2,-2)),h=S(vUv+p*vec2(0,-2)),i=S(vUv+p*vec2(2,-2)),
  j=S(vUv+p*vec2(-1,1)),k=S(vUv+p*vec2(1,1)),l=S(vUv+p*vec2(-1,-1)),m=S(vUv+p*vec2(1,-1));
  vec3 g0=(j+k+l+m)*.25,g1=(a+b+d+e)*.25,g2=(b+c+e+f)*.25,g3=(d+e+g+h)*.25,g4=(e+f+h+i)*.25;
  if(uFirst>.5){ float w0=.5/(1.+luma(g0)*.35),w1=.125/(1.+luma(g1)*.35),w2=.125/(1.+luma(g2)*.35),w3=.125/(1.+luma(g3)*.35),w4=.125/(1.+luma(g4)*.35); o=vec4(min((g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4),vec3(120.)),1.); }   // partial Karis average: no fireflies
  else o=vec4(g0*.5+(g1+g2+g3+g4)*.125,1.); }`;
export const UP = /* glsl */`uniform sampler2D tC; uniform float uA; out vec4 o; vec3 S(vec2 u){ return textureLod(tC,u,0.).rgb; }
void main(){ vec2 p=1./vec2(textureSize(tC,0)); vec3 c=S(vUv)*4.; c+=(S(vUv+vec2(p.x,0.))+S(vUv-vec2(p.x,0.))+S(vUv+vec2(0.,p.y))+S(vUv-vec2(0.,p.y)))*2.; c+=S(vUv+p)+S(vUv-p)+S(vUv+vec2(p.x,-p.y))+S(vUv+vec2(-p.x,p.y)); o=vec4(c/16.,uA); }`;

// 1x1: x exposure (smoothed), y sun visibility for the glare, zw log2 of the average r/g and b/g (partial auto white balance)
export const METER = GLSL_COMMON + GLSL_SHADOW + CAM + /* glsl */`uniform sampler2D tC, tP, tD; uniform mat4 uVPn; uniform float uDt, uReset; uniform vec4 uAE; uniform vec3 uDiscDir; out vec4 o;   // uAE: key, min, max, strength
void main(){ float s=0.,w=0.; vec2 wb=vec2(0.); for(int j=0;j<6;j++)for(int i=0;i<8;i++){ vec2 u=(vec2(i,j)+.5)/vec2(8.,6.); float g=1.-.55*smoothstep(.55,1.,u.y)-.3*smoothstep(.3,.5,abs(u.x-.5)); vec3 c=textureLod(tC,u,0.).rgb+1e-4; s+=clamp(log2(luma(c)),-7.,2.5)*g; wb+=clamp(log2(c.rb/c.g),-1.5,1.5)*g; w+=g; } wb/=w;
  float L=exp2(s/w), e=clamp(pow(uAE.x/L,uAE.w),uAE.y,uAE.z); vec4 p=texelFetch(tP,ivec2(0),0);
  vec4 q=uVPn*vec4(uCam+uDiscDir*1000.,1.); vec2 u=q.xy/q.w*.5+.5; float v=0.; if(q.w>0.&&all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){ for(int i=0;i<8;i++){ float a=float(i)*2.4; v+=step(1.,textureLod(tD,u+vec2(cos(a),sin(a)*1.78)*.004*sqrt(float(i)+.5),0.).r); } v/=8.; }
  else v=shadow1(uCam-vec3(0.,.4,0.))*.6;      // sun out of frame: does it hit the lens?
  if(uReset>.5||!(p.x>0.)) { o=vec4(e,v,wb); return; } o=vec4(p.x*pow(e/p.x,1.-exp(-uDt*(e<p.x?3.2:1.9))), mix(p.y,v,1.-exp(-uDt*14.)), mix(p.zw,wb,1.-exp(-uDt*1.5))); }`;

// ---------------------------------------------------------------------------------------------------------------------
// Final: upscale + CAS sharpening, chromatic aberration, bloom, lens veil, exposure, filmic grade, grain. Runs at output resolution
// ---------------------------------------------------------------------------------------------------------------------
export const FINAL = GLSL_COMMON + /* glsl */`uniform sampler2D tC, tB, tE; uniform vec2 uRes, uOut; uniform vec4 uSunS; uniform vec3 uTint, uSunColor; uniform float uExp, uTime, uFlash, uSat, uDead, uSharp, uClar, uStreak, uBloom, uVeil, uUp, uLocal, uWB, uToe; uniform vec3 uShT, uHiT; uniform float uShS; out vec4 o;      // uShS: how much of its own colour the shade keeps
vec3 tm(vec3 c){ return c/(1.+luma(c)); } vec3 S(vec2 u){ return tm(textureLod(tC,u,0.).rgb); }
void main(){
  vec2 p = 1./uRes, q = vUv-.5; float r2 = dot(q,q);
  // sharp upscale: bicubic (5 bilinear taps) when the internal resolution is lower than the canvas
  vec3 c;
  if (uUp > .5) { vec2 t = vUv*uRes-.5, f = fract(t), i = floor(t)+.5; vec2 w0 = f*(-.5+f*(1.-.5*f)), w1 = 1.+f*f*(-2.5+1.5*f), w2 = f*(.5+f*(2.-1.5*f)), w3 = f*f*(-.5+.5*f), w12 = w1+w2, a = (i-1.)*p, b = (i+w2/w12)*p, d = (i+2.)*p;
    vec4 s = vec4(S(vec2(b.x,a.y)),1.)*w12.x*w0.y+vec4(S(vec2(a.x,b.y)),1.)*w0.x*w12.y+vec4(S(b),1.)*w12.x*w12.y+vec4(S(vec2(d.x,b.y)),1.)*w3.x*w12.y+vec4(S(vec2(b.x,d.y)),1.)*w12.x*w3.y; c = max(s.rgb/s.a,0.); } else c = S(vUv);
  vec3 n = S(vUv+vec2(0.,p.y)), s = S(vUv-vec2(0.,p.y)), e = S(vUv+vec2(p.x,0.)), w = S(vUv-vec2(p.x,0.));
  { vec3 mn = min(c,min(min(n,s),min(e,w))), mx = max(c,max(max(n,s),max(e,w))); vec3 a = sqrt(saturate(min(mn,1.-mx)/max(mx,1e-3))); float st = uStreak*saturate(textureLod(tC,vUv,0.).a), k = mix(-uSharp*.2*a.g, .16, st); vec3 c0 = c; c = max((c+(n+s+e+w)*k)/(1.+4.*k),0.);      // long streaks (alpha of the motion blur) are smoothed instead: their dither would crawl
    // clarity: structures of 2 to 5 pixels (planks, tiles, leaves, faces) against their surroundings, in luminance only and held back where the contrast is large already (no halos on roofs against the sky)
    vec2 r = p*2.6; float lo = luma(S(vUv+r)+S(vUv-r)+S(vUv+vec2(r.x,-r.y))+S(vUv+vec2(-r.x,r.y)))*.25, l0 = luma(c0), dl = (l0-lo)*uClar*(1.-st)/(1.+6.*abs(l0-lo)/(l0+lo+.02)); c = max(c+c*dl/(l0+.02), 0.); c = min(c, vec3(.995)); }
  { vec2 ca = q*r2*.0035; float g = saturate(r2*4.-.12); if (g > 0.) { float cr = S(vUv-ca).r, cb = S(vUv+ca).b; c = vec3(mix(c.r,cr,g), c.g, mix(c.b,cb,g)); } }
  c = c/max(1.-luma(c),1e-3);
  vec4 ae = texelFetch(tE,ivec2(0),0); vec3 b = textureLod(tB,vUv,0.).rgb; c = mix(c, b, uBloom);
  // lens: a tight warm halo around the disk plus a trace of veil. Kept low on purpose: the sky around the sun must keep its colour
  { vec2 d = (vUv-uSunS.xy)*vec2(uOut.x/uOut.y,1.); float r = length(d); vec3 g = uSunColor*uSunS.z*ae.y; c += g*uVeil*(.0003/(1.+r*r*5.)+.012*exp(-r*r*60.)+.03*exp(-r*r*700.)); }
  // local exposure: the wide blur of the bloom pyramid is the base layer; pulls the sky down and opens the canyon shadows
  float ev = uExp*ae.x; c *= ev*clamp(pow((luma(b)*ev+.02)/.2, -uLocal), .6, 1.8); c = mix(c, vec3(luma(c)), uDead*.8)*(1.-uDead*.45);
  c *= uTint*vec3(exp2(-max(ae.z-.40,0.)*uWB),1.,exp2(-min(ae.w+.52,0.)*uWB));
  // grade: shade and highlights get the colours of this light (look.s*, look.h*) in scene-linear, then a photographic sigmoid x^n/(x^n+K) per channel (mid grey .18 stays put, log slope 1.33, long shoulder: highlights go cream before they clip)
  // light and lamps are coloured, shade is where nothing of them arrives: below mid grey a colour gives way to its own grey, so that black wood is black and not dark red, and materials can be told apart in warm light. What has a strong colour of its own (his scarf, lacquer, the night sky) keeps it
  float l = luma(c); { float st = 1.-min(c.r,min(c.g,c.b))/max(max(c.r,max(c.g,c.b)),1e-5); c = mix(vec3(l), c, mix(mix(uShS, 1., smoothstep(.82,.97,st)), 1., smoothstep(.015,.17,l))); } c *= mix(uShT, uHiT, smoothstep(-.85,1.15,log2(l*5.5556+1e-4)*.3125));
  // What is brighter than any paper (the disc of the sun, a flame) burns out to pure white. A curve per channel alone turns bright orange into yellow and bright blue into cyan: a good part of the curve is applied to the strongest channel and keeps the hue
  { c = max(c,0.); float m = max(max(c.r,c.g),max(c.b,1e-5)), t = pow(m,1.62); vec3 h = c*(t/(t+.2832)/m), k = pow(c, vec3(1.62)); c = mix(k/(k+.2832), h, .30); c = mix(c, vec3(1.), smoothstep(3.,16.,m)*.9); } c = c*c/(c+uToe); l = luma(c); c = mix(vec3(l), c, uSat); c = pow(saturate(c*.9996+.0004), vec3(1./2.2));
  c *= 1.-smoothstep(.1,.62,r2)*.3;
  float gr = hash12(gl_FragCoord.xy+fract(uTime*7.31)*vec2(311.,173.))+hash12(gl_FragCoord.xy*1.7+fract(uTime*3.17)*vec2(97.,411.))-1.; c += gr*(.010*(1.-luma(c)*.7)+.003);
  o = vec4(saturate(c+uFlash),1.); }`;
