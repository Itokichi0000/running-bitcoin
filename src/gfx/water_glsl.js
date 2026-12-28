// ---------------------------------------------------------------------------
// Shader of the canal water, a surface shader for mats.make() (see gfx/materials.js). Used by world/canal.js; needs its uniforms (waterUniforms there).
//
// What a pixel costs at medium: 6 ripple reads, 2 hull rows, 3 place / paint reads, 2 broad noise, 2 mirror depth + 5 mirror colour reads, plus what every surface pays (shadow, irradiance).
// How it works
//   ripples   five layers of one tile (gfx/water_waves.js), rotated and moving differently. What is too small for the pixel, or passes too fast for the shutter, comes back as variance
//   mirror    pipeline._mirror has drawn the world upside down, clipped at y = 0. The water reads that picture itself, at full resolution. The long waves bend it, the ripples (seen or not) only spread it: every read is one
//             possible tilt of them in the plane of view. That is what draws a lantern out into a long trembling streak towards the viewer, and never sideways. One read follows the fine ripples: crisp glints on the soft image
//   Fresnel   per read, so the horizon is a mirror and the water below us dark and see-through
//   below     body colour of the place, and near the walls the bed itself (refracted, soaked up by the depth, with a net of light on it)
//   sun       the highlight of the material is switched off by day (rough 1), it was one clipped sheet. The path is drawn from sparks (cells of 2 to 3 pixels) over a weaker gold glow on the flanks of the ripples
//   on top    foam, petals, leaves, ice with its floes and snow: opaque, they move with the water
//   motion    a mirror image does not move with the water surface: the pixel reports the motion of what it reflects, foam and petals report their own. Otherwise motion blur and
//             anti-aliasing would drag the pagoda in the water towards the viewer at 23 m/s
// ---------------------------------------------------------------------------
import { GLSL_AIR } from './pipeline_glsl.js';
import { WATER as HALF } from '../config.js';

const W = HALF.reduceRight((s, [s0, h], i) => (i === 0 ? `${s}${h.toFixed(2)}` : `${s}S >= ${s0.toFixed(1)} ? ${h.toFixed(2)} : `), '');
export const GLSL_WATER_HALF = `float waterHalf(float S){ return ${W}; }\n`;      // same numbers as waterHalf() in config.js

export const WATER_PARS = /* glsl */`
${GLSL_AIR.replace(/uniform vec3 uCam;/, '')}
uniform sampler2D uWave, uFoam, uPlace, uPaint, tMir; uniform highp sampler2D tMirD, uHull; uniform mat4 uMirVP, uMirIVP;
uniform vec4 uMir, uHero; uniform vec3 uCam0; uniform vec2 uOff, uHullZ; uniform float uMirOn, uStreak;      // uHero: x, z of the feet, strength 0..1, speed   uCam0: camera one frame ago   uOff: keeps the pattern still when the ring jumps back
vec3 gVel = vec3(0.);
#define vVel gVel
${GLSL_WATER_HALF}
const float W_VEIL = 2.2, W_GLOW = .75;
const float LANE_X[5] = float[5](-9.4,-3.7,0.,3.7,9.4);
void ripple(vec2 p, vec2 gx, vec2 gy, float a, float inv, vec2 off, float k, inout vec2 s, inout float v){
  float c = cos(a), d = sin(a); mat2 R = mat2(c,-d,d,c); vec4 w = textureGrad(uWave, R*p*inv+off, R*gx*inv, R*gy*inv); s += (w.xy*R)*k; v += max(w.w-dot(w.xy,w.xy),0.)*k*k; }
// Water beside, before and behind the boats of one lane. Row of uHull: for every 2 m of the canal the nearest boat whose bow lies further on: z of its stern, z of its bow, speed
void hull(vec2 q, int lane, vec4 n, inout vec2 s, inout float v, inout float foam, inout float lee){
  int col = int((uHullZ.x-q.y)*.5); if (col < 0 || col > 255) return; vec4 h = texelFetch(uHull, ivec2(col,lane), 0); float dir = h.z < 0. ? -1. : 1.; h.z = abs(h.z); if (h.z <= .1) return;
  float a = (h.x-q.y)*dir, b = (q.y-h.y)*dir, dx = abs(q.x-LANE_X[lane]), sg = q.x < LANE_X[lane] ? -1. : 1., sp = saturate(h.z*.11)*(.86+.14*sin(uTime*2.3+h.x)); if (b < 0.) return; sp *= 1.-smoothstep(300.,470.,uHullZ.x-q.y);
  float w = .24+.05*b, r = (dx-1.52-b*.25+(n.b-.5)*.8)/w, A = exp(-b/24.)*sp*smoothstep(0.,1.5,b), e = exp(-r*r*.5);      // the two arms that run away from the bow
  float k = .13*A*r/w*e; s += vec2(-sg*k, k*.25*dir); s += vec2(-sg,.35*dir)*sin((dx-1.5-b*.25+(n.b-.5)*1.5+(n.a-.5)*.8)*4.2)*(.02+.07*n.a)*A*(1.-smoothstep(-.5,1.5,r))*exp(-max(-r,0.)*.25); foam += e*A*(.62+.75*n.b)*(1.-smoothstep(1.,12.,b));
  if (a > 0.) { float hx = mod(a+(n.a-.5)*1.2,18.), hb = 17.3-hx, hw = 1.42*sqrt(saturate(min(hb/2.6,(hx+.25)/1.1))), g = max(dx-hw,0.), d = exp(-g/(.13+.14*saturate(b*.05)))*smoothstep(0.,.7,b)*mix(smoothstep(hw-.55,hw-.05,dx), 1., smoothstep(3.,5.,b)*step(.6,hb)), f = .42+.6*exp(-max(hb,0.)*.28)*smoothstep(-.7,.5,hb)+.25*(n.a-.5);      // churned seam along the planks, strongest behind the shoulder of every hull, gone in the gap between two of them (hb: distance to the bow of this hull, hx: from its stern). Every hull is pointed (hw): who jumps over the gap looks down on the water beside it
    foam += d*sp*f; v += .006*d*sp; lee *= mix(1.,.66,exp(-g*.55)); }
  else { float t = -a, wd = 1.15+.11*t, m = (1.-smoothstep(wd*.4,wd,dx+(n.a-.5)*.7))*exp(-t*.085)*sp*smoothstep(0.,2.4,t+(n.b-.5)*1.6); foam += m*(.27+.70*exp(-t*.45)+.7*(n.b-.5)); v += m*.008; s += (n.ba-.5)*m*.30; lee *= 1.-.35*m; }      // the boiling, flattened trail. It fades in: the hull is drawn in under the roof there and hides nothing
}
float fres(float c){ return mix(.034,.052,uNight)+.948*pow(saturate(1.-c),mix(4.05,3.5,uNight)); }      // more mirror than nature gives water at 20 to 45 degrees: from up here the canal shall be sky and blossom, dark only straight below
vec2 mUV(vec3 p){ vec4 c = uMirVP*vec4(p,1.); return c.xy/max(c.w,.01)*.5+.5; }
float mDist(vec2 uv, vec3 q, vec3 R){ float d = textureLod(tMirD, clamp(uv,0.,1.), 0.).r; if (d >= 1.) return 400.; vec4 p = uMirIVP*vec4(uv*2.-1., d*2.-1., 1.); return clamp(dot(p.xyz/p.w-q,R), .05, 400.); }
vec3 tilt(vec2 m){ return normalize(vec3(-m.x,1.,-m.y)); }
vec3 probeRefl(vec3 q, vec3 R, float rough, ZoneInfo zi){ R.y = max(R.y,.02); return envSpec(envParallax(q, normalize(R), zi), rough, zi); }
// Without the mirror pass (low, lite, probes) the probe knows no single lamp: a row of dark houses with lit windows is worked out where the mirrored ray meets the bank (x = +-17), up to the usual height of the houses there
vec3 shore(vec3 q, vec3 r, vec3 sky, ZoneInfo zi){
  float sx = r.x < 0. ? -1. : 1., t = (sx*17.-q.x)/(abs(r.x) < 1e-3 ? sx*1e-3 : r.x), h = t*r.y, z = q.z+t*r.z, k = (1.-smoothstep(zi.occH-1.4,zi.occH+1.4,h))*(1.-smoothstep(120.,300.,t)); if (k <= 0. || zi.occH < 1. || zi.indoorW > 0.) return sky;
  float L = textureLod(uPlace, vec2(ringFlow(z)/uLoop,.5), 0.).z; vec2 c = vec2(z/1.9,h/2.7), i = floor(c), f = c-i-.5; float on = hash12(i+sx*17.), g = mix(exp(-dot(f*f,vec2(11.,16.)))*step(.55,on)*step(0.,i.y), .10, smoothstep(40.,130.,t));
  return mix(sky, envDiff(vec3(-sx,.2,0.),zi)*.11+mix(vec3(1.,.50,.17),vec3(1.,.13,.04),step(.93,on)*step(t,130.))*L*g*2.1, k); }
// light mirrored towards the viewer, already times Fresnel. m: slope of the waves that are longer than a forearm, va: variance of everything finer (seen or not), fi: slope of the fine ripples one can see, F: mean reflectance, D: how far away the mirrored thing is
// The waves bend the image, the fine ripples only spread it, along the plane of view: a lamp is a soft upright column. Bent by every ripple as well it was torn into scraps of one size. The first read alone follows the fine ripples: that is the crisp glint on top
vec3 waterMirror(vec3 q, vec3 I, float dist, vec2 m, float va, vec2 fi, vec2 frag, ZoneInfo zi, out float F, out float D){
  vec2 h = I.xz/max(length(I.xz),1e-3), sd = vec2(-h.y,h.x); m = h*dot(m,h)+sd*(dot(m,sd)*.55); float sa = sqrt(va*.5)+.003, rough = clamp(sqrt(sa*1.41),.05,.6), fr = mod(uFrame,32.), n1 = ign(frag+fr*5.588238), n2 = ign(frag.yx*1.37+fr*3.1415+17.)-.5;
  vec3 c = vec3(0.); float w = 0.; F = 0.; D = 60.;
  if (uMirOn > .5) {
    vec3 R = vec3(I.x,-I.y,I.z); D = mDist(mUV(q), q, R); R = reflect(I, tilt(m)); R.y = max(R.y,.004); D = mDist(mUV(q+R*D), q, R);
    float sp = D/(D+dist)*uMir.z*sa, lod = clamp(log2(1.+max(sp*1.9*max(-I.y,.03), sp*1.9/float(WATER_TAPS))), 0., 5.), px = exp2(lod)*.9; vec2 ts = 1./vec2(textureSize(tMir,0));
    for (int i=0;i<WATER_TAPS;i++) { bool fine = i == 0; float t = (float(i)-1.+n1)/float(WATER_TAPS-1)*2.-1.; t = fine ? 0. : t*(1.15+.85*t*t); vec3 n = tilt(fine ? m+fi : m+h*(t*sa)+sd*(n2*1.2*sa)); float cs = dot(-I,n), g = max(cs,0.)*(fine ? float(WATER_TAPS)*.30 : 1.-.35*t*t); if (g <= 0.) continue;
      vec3 r = reflect(I,n); r.y = max(abs(r.y),.004); vec2 u = mUV(q+r*D)+(fine ? vec2(0.) : vec2(fract(n1*7.3+float(i)*.618)-.5,n2)*px*ts), e = smoothstep(vec2(-.02),vec2(.05), min(u,1.-u)); float k = e.x*e.y, f = fres(cs); vec3 s = min(textureLod(tMir, clamp(u,.002,.998), fine ? lod*.5 : lod).rgb, vec3(30.));
      s /= 1.+max(luma(s)-W_VEIL,0.)*.33*smoothstep(.80,.96,dot(r,uSunDir))*step(.3,uGlint.w);      // the bright veil round the sun would fill the whole path with one white: it stays below that, the sparks draw the path
      if (k < .98) s = mix(probeRefl(q, r, rough, zi), s, k); c += s*(f*g); F += f*g; w += g; }
    c /= max(w,1e-3); F /= max(w,1e-3); vec3 R1 = reflect(I,tilt(m)); R1.y = max(abs(R1.y),.004); if (D > 390. && inTun(q)) { c = probeRefl(q,R1,rough,zi)*F; D = 30.; } else { float tr; vec3 a = air(q, normalize(R1), D, D > 390., tr); c = c*tr+a*F; }
  } else {        // no mirror pass (low, probes, lite): the picture of the place in the probe, broken by the same ripples, some more reads
    for (int i=0;i<3;i++) { vec3 n = tilt(m+fi+h*(sa*(float(i)+n1-1.5)*1.1)); float cs = max(dot(-I,n),.02), f = fres(cs); vec3 r = reflect(I,n); r.y = abs(r.y); c += shore(q, normalize(r), probeRefl(q, r, max(rough,.16), zi), zi)*f*cs; F += f*cs; w += cs; } c /= w; F /= w; }
  return c;
}
// Things that lie on the water, from two shifted grids of cells: x coverage, y random number. fp: metres per pixel. kind 0 petal, 1 leaf
vec2 litter(vec2 p, float fp, float cell, float dens, float kind){
  float far = smoothstep(.25,.9,fp/cell); vec2 o = vec2(dens*mix(.34,.26,kind),.6); if (far >= 1.) return o; vec2 r = vec2(0.,.5);
  for (int k=0;k<2;k++) { vec2 q = p/cell+float(k)*vec2(.5,.37), i = floor(q), f = q-i-.5; vec3 h = hash32(i+float(k)*91.7); if (h.z > dens) continue; vec3 g = hash32(i*1.7+31.4); f -= (g.xy-.5)*.42; float a = g.z*6.2832, c = cos(a), s = sin(a); f = mat2(c,-s,s,c)*f; float l = length(f), sz;
    if (kind < .5) sz = length(f*vec2(1.,1.55))+.06*(1.-smoothstep(0.,.10,abs(f.y)))*step(0.,f.x); else { float th = atan(f.y,f.x+1e-4); sz = l/(.58+.42*pow(abs(cos(th*2.5)),.7)); }      // maple: five points
    float w = clamp(fp/cell,.04,.5), cov = 1.-smoothstep(.33-w,.33+w,sz); if (cov > r.x) r = vec2(cov,h.z/max(dens,.01)); }
  return mix(r, o, far);
}
`;

export const WATER_SURF = /* glsl */`
  vec2 wp = vWPos.xz, p = wp+uOff, gx = dFdx(wp), gy = dFdy(wp); vec3 I = -V; float dist = length(cameraPosition-vWPos), fp = max(length(gx),length(gy)), S = ringS(wp.y), pl = ringFlow(wp.y)/uLoop, W = waterHalf(S), edge = W-abs(wp.x); vec2 ga = gx, gb = gy;
  gy.y += (gy.y < 0. ? -1. : 1.)*uStreak*.4;                                                                     // ripples that rush by faster than the shutter are a streak, too: only a little, the motion blur does the rest
  ZoneInfo zi = zoneAt(vWPos.z); vec4 L0 = textureLod(uPlace, vec2(pl,.1667), 0.), L1 = textureLod(uPlace, vec2(pl,.5), 0.), L2 = textureLod(uPlace, vec2(pl,.8333), 0.);
  vec4 pt = textureLod(uPaint, vec2(wp.x/28.+.5,S/uLoop), 0.), n0 = textureGrad(uFoam, p*vec2(.021,.014), gx*.02, gy*.014), n1 = textureGrad(uFoam, p*vec2(.083,.041)+vec2(.3,uTime*.004), gx*.083, gy*.041);
  vec2 sl = vec2(0.); float va = 0., foam = 0., lee = 1., ax = abs(wp.x);
  if (ax > 5.6) hull(wp, wp.x < 0. ? 0 : 4, n1, sl, va, foam, lee); hull(wp, wp.x < -1.85 ? 1 : wp.x < 1.85 ? 2 : 3, n1, sl, va, foam, lee); hull(wp, ax < 1.85 ? (wp.x < 0. ? 1 : 3) : ax < 5.6 ? 2 : wp.x < 0. ? 1 : 3, n1, sl, va, foam, lee);
  // ice along the walls. dI: how many metres inside its outline, crk: the seams between its plates, 1 = in the seam. The outline breaks where a seam meets it, and single floes lie in front of it
  float ice = 0., crk = 0., dI = -9.; if (L1.x > .01) { crk = textureGrad(uFoam, p*.115+(n1.ba-.5)*.04, gx*.115, gy*.115).r; float e = L1.x*(2.1+3.2*(n1.b-.42)+1.6*(n0.a-.5))-edge+(n1.a-.5)*.5; dI = max(e-.45*smoothstep(.50,.80,crk), min(e+2.4, (.40-crk)*1.5+(n1.g-.4)*.25)); ice = smoothstep(-.010,.010,dI/max(1.,fp*60.)); }
  float gust = .45+1.1*n0.b*n0.b*2., ch = L0.x*gust*lee*(1.-.8*pt.g)*(1.-.96*ice)+pt.b*1.4, paw = mix(.22,1.75,smoothstep(.36,.60,n0.b*.60+n1.a*.40));      // paw: a breath of wind roughens one patch and leaves the next one smooth. The big waves know nothing of it, the small ones live from it: crisp ripples here, a clean mirror there
  vec2 fi = vec2(0.); float vf = 0.; { float t = uTime; vec2 lx = gx*max(1.,.10/max(length(gx),1e-4)), ly = gy*max(1.,.10/max(length(gy),1e-4));      // the long waves are read without their own small ripples (nothing below two hands): those are drawn by the last layers, and only once
    ripple(p,lx,ly, .35, 1./37., vec2(.013,-.021)*t, .030*ch, sl, va); ripple(p,lx,ly, 1.52, 1./13.1, vec2(-.052,.043)*t, .046*ch, sl, va); ripple(p,lx,ly, -.93, 1./6.3, vec2(.094,.061)*t, .062*ch, sl, va);
    ripple(p,gx,gy, 2.31, 1./2.3, vec2(-.13,-.15)*t, .062*ch*paw, fi, vf);
  #if WATER_TAPS > 3
    ripple(p,lx,ly, -2.05, 1./9.2, vec2(.041,-.066)*t, .042*ch, sl, va); ripple(p,gx,gy, .81, 1./.95, vec2(-.31,.22)*t, .064*ch*paw, fi, vf);      // the last one: ripples of a hand's breadth
    if (fp < .03) ripple(p,gx,gy, -1.27, 1./.37, vec2(.62,-.47)*t, .052*ch*paw*(1.-smoothstep(.012,.03,fp)), fi, vf);      // the skin of the water right beside the boats: at the full size of a screen the last layer alone looks like a photograph that is enlarged too much
  #endif
  }
  if (uHero.z > .01) { vec2 d = wp-uHero.xy; float b = d.y, x = abs(d.x), sg = d.x < 0. ? -1. : 1., w = .07+.05*max(b,0.), r = (x-.10-max(b,0.)*.26)/w, A = uHero.z*exp(-max(b,0.)*.32)*smoothstep(-.5,.1,b), e = exp(-r*r*.5);      // where he runs: a narrow V and torn foam
    sl += vec2(-sg,.25)*(.05*r/w*e*A); foam += (e*1.1+.75*(1.-smoothstep(.0,.34+.12*max(b,0.),x)))*A; }
  foam += pt.r*(.55+.9*n1.a)+L1.y*(1.-smoothstep(.0,.40,edge+(n1.a-.45)*.6+(n0.a-.5)*.5))*smoothstep(.40,.62,n0.b*.5+n1.b*.5+.06)*1.1;      // at the wall it lies in torn pieces, nearly half of the wall is clean
  // foam: lace of bubbles, torn open where there is less of it
  vec2 fq = (p+vec2(0.,uTime*-1.1)+(n1.ba-.5)*1.7+(n0.ba-.5)*5.)*vec2(1.,.55); vec4 f1 = textureGrad(uFoam, fq*.58, ga*.58, gb*.32), f2 = textureGrad(uFoam, fq.yx*1.45+.2, ga.yx*1.45, gb.yx*.80);      // bent and drawn out by the stream
  foam = 1.-exp(-foam*1.15);      // many sources add up: however much there is, holes stay open and it never becomes a white sheet
  float lace = f1.r*.42+f2.r*.26+f2.g*.22+f1.b*.35, fo = mix(smoothstep(1.03-foam*.92,1.29-foam*.92,lace+foam*foam*.22), foam*.42, smoothstep(.22,1.3,fp))*smoothstep(.03,.30,foam); vec3 foC = vec3(.56,.61,.63)*(.08+.50*f2.g*f2.g*1.6+.42*f1.r+.16*f1.a)*(.42+.58*smoothstep(.0,.60,lace+foam-.80)); fo *= .86;
  vec3 q = vec3(vWPos.x,0.,vWPos.z); float F, D; vec3 refl = waterMirror(q, I, dist, sl, va+vf+max(.0084*sq(ch*paw)-vf,0.)+2.*sq(.016*ch), fi, gl_FragCoord.xy, zi, F, D); sl += fi; va += vf; vec3 N = tilt(sl); refl *= mix(.60,1.,smoothstep(.0,.32,edge+(n1.a-.5)*.2));      // the wall is wet above the water, its foot is the darkest line of the image
  if (L1.x > .01) { float o = 1.-ice; refl *= 1.-o*(.80*smoothstep(-.10,-.015,dI)+.35*smoothstep(-.55,-.0,dI)); }      // the broken side of the ice stands dark on the water, and its shadow lies in front of it
  // below the surface
  vec3 T = refract(I, N, .75); T.y = min(T.y,-.25); float hb = mix(.75,2.7,smoothstep(0.,7.5,edge+(n0.a-.5)*.7)), tb = hb/-T.y, side = T.x*(wp.x < 0. ? -1. : 1.), tw = side > .01 ? max(edge,0.)/side : 99., tt = max(min(tb,tw),0.); vec3 pb = q+T*tt, tr = exp(-vec3(1.25,.70,.92)*tt*1.7/max(L0.y,.05)), body = L2.rgb; bool wall = tw < tb;
  if (tr.g > .012) { vec2 bu = wall ? vec2(pb.z,pb.y) : pb.xz; vec3 bd = toLin(textureGrad(uSurfA, vec3(bu/3.,W < 10. ? (wall ? 2. : 4.) : wall ? 13. : 15.), ga/2.5, gb/2.5).rgb)*(wall ? vec3(.44,.48,.34) : vec3(.60,.60,.44)); float c1 = textureLod(uWave, bu*.21+uTime*vec2(.031,.022), 1.5).z, c2 = textureLod(uWave, bu.yx*.27-uTime*vec2(.027,.035), 1.5).z; bd *= .75+1.6*pow(saturate(1.-abs(c1+c2+1.2)*.45),4.); body = mix(body, bd, tr); }
  gPen = .9*saturate(uSunDir.y); body *= 1.-F; s.albedo = body*.5; s.emissive = refl+body*.5*(envDiff(vec3(0.,1.,0.),zi)+uSunColor*saturate(uSunDir.y)*.22*(1.-smoothstep(-14.,10.,uTun.x-q.z)*smoothstep(-14.,10.,q.z-uTun.y)));      // half of the light in the water comes in from the side: a shadow on it is soft and never black. It fades over some metres in front of the halls
   s.f0 = .011; s.specOcc = 0.; s.N = N; s.Ng = vec3(0.,1.,0.); s.ao = 1.; float cover = 0., al = sqrt(va+.0002); s.rough = mix(clamp(sqrt(al),.10,.6), 1., smoothstep(.3,.8,uGlint.w));      // rough 1 by day: the ready-made highlight of the sun has one lobe for every pixel and painted the path as a sheet of clipped cream. It is drawn below, from points
  // petals, leaves and ice of the season
  vec3 top = vec3(.5); float lit = 0.;
  if (L0.z > .01) { vec2 pw = p+(n0.ba-.5)*9.; float m = textureLod(uFoam, pw*vec2(.115,.032)+.13, 1.).b*.62+n1.a*.38, de = L0.z*(smoothstep(.555,.68,m)*.80+.05*smoothstep(.40,.6,m)+.008+.42*(1.-smoothstep(.1,1.3,edge+(n1.b-.5)*2.4))); de *= (.22+.78*smoothstep(.36,.60,textureLod(uFoam, pw*vec2(.47,.33), clamp(log2(fp*110.),0.,8.)).a))*(1.-smoothstep(.12,.45,foam)); vec2 l = litter(p+n1.ba*.05, fp, .062, min(de,.66), 0.); lit = l.x; top = mix(vec3(.80,.40,.40), vec3(1.,.80,.74), l.y)*(.80+.4*f2.g); }
  if (L0.w > .01) { float m = n1.b*.6+n0.a*.4, de = L0.w*(.02+.30*smoothstep(.50,.72,m)+.45*(1.-smoothstep(.1,1.2,edge+(n1.b-.5)*1.6))); de *= 1.-smoothstep(.2,.6,foam); vec2 l = litter(p, fp, .19, saturate(de), 1.); if (l.x > lit) { lit = l.x; top = l.y < .5 ? mix(vec3(.36,.022,.012),vec3(.55,.10,.015),l.y*2.) : mix(vec3(.55,.10,.015),vec3(.62,.34,.045),l.y*2.-1.); } }
  if (L1.x > .01) { vec4 fl = textureGrad(uFoam, (p+(n1.ba-.5)*1.2)*vec2(.31,.21), ga*.31, gb*.21); float cr = f2.g*.45+f1.g*.25+fl.a*.30, nearW = (1.-smoothstep(.2,2.6,edge+(n1.b-.5)*2.));
    float k = 0.; vec3 tc = vec3(.5);
    // two materials: dark glossy ice that keeps the mirror (only frost and air in it, thin), and dull white snow lying on it, thick enough to hide everything. A bright rim where it breaks off
    if (ice > .01) { float sn = smoothstep(.47,.53,cr*.55+fl.b*.30+.26*nearW)*smoothstep(.02,.16,dI)*(1.-smoothstep(.70,.84,crk)*.85), lip = smoothstep(.0,.012+fp*.8,dI)*(1.-smoothstep(.035+fp*.8,.075+fp*2.4,dI))*mix(1.,.6,smoothstep(.01,.05,fp)), seam = smoothstep(.72,.82,crk)*step(.1,dI), fr = .10+.22*smoothstep(.35,.62,fl.b*.6+cr*.4);
      float a = max(max(fr,sn),lip*.92); k = ice*max(a,seam*.75); tc = mix(mix(vec3(.30,.36,.41), vec3(.80,.84,.88)*(.86+.28*f2.g), max(sn,lip)), vec3(.02,.03,.035), seam*(1.-max(sn,lip))); }
    if (k > lit) { lit = k; top = tc; } }
  // the sun on the ripples: thousands of small mirrors. In the space of slopes: need is the tilt that throws the sun into the lens, every cell of 2 to 3 pixels has its own random tilt around the visible ripple. That gives a path
  // of single sparks, dense on the line to the sun and thin beside it. They are lit through the albedo, so the shadow map switches them off where the sun does not come
  // Below them a glow of half the brightness on the flanks of the ripples one can see: gold between dark troughs, never a white sheet
  float spk = 0., glow = 0.; if (uGlint.w > .02) { vec3 Hg = normalize(uGlint.xyz+V); vec2 need = -Hg.xz/max(Hg.y,.05); float sg = sqrt(va*.5+.0040); vec2 dn = (need-sl)/sg; if (dot(dn,dn) < 14.) {
    vec2 c = exp2(ceil(log2(max(vec2(abs(gx.x)+abs(gb.x),abs(gx.y)+abs(gb.y))*vec2(2.6,1.7),vec2(.035,.022))/.022)))*.022, g = p/c, i = floor(g), f = g-i-.5; vec4 h = vec4(hash32(i),hash12(i+17.3)); float tw = uTime*(1.3+1.7*h.w)+h.z*6.2832, rr = sqrt(-2.*log(max(h.x,1e-3))), an = h.y*6.2832+tw; vec2 fd = abs(dn-rr*vec2(cos(an),sin(an)));
    float dy = smoothstep(.3,.8,uGlint.w); spk = (1.-smoothstep(.05+.11*dy,.24+.28*dy,length(fd)*sg/.115))*(1.-smoothstep(.22,.52,length(f+(h.zw-.5)*.3)))*(1.-smoothstep(.1,.4,max(lit,fo)));
    vec2 d2 = need-sl; glow = exp(-.5*dot(d2,d2)/(va*.5+.0016))*sqrt(.0016/(va*.5+.0016))*dy*(1.-lit)*(1.-fo); } }
  cover = max(lit,fo); if (cover > 0.) { vec3 c = fo >= lit ? foC : top; s.albedo = mix(s.albedo,c,cover); s.emissive *= 1.-cover; s.rough = mix(s.rough,.85,cover); s.N = normalize(mix(N,vec3(0.,1.,0.),cover*.8)); s.f0 = mix(.011,.03,cover); }
  if (glow > .004) { float g = W_GLOW*glow*PI*fres(max(dot(V,N),0.))/max(uSunDir.y,.12), l = luma(s.albedo)+.004; s.albedo += g; s.ao *= l/(l+g); }      // lit by the sun alone, not by the sky
  if (spk > .01) { float vh = saturate(dot(V,normalize(uGlint.xyz+V))), k = PI*(1.1+9.*pow(1.-vh,4.))*sqrt(uGlint.w)/max(uSunDir.y,.12); s.albedo = mix(s.albedo, vec3(min(k,60.)), spk); s.ao *= 1.-spk; s.N = normalize(mix(s.N,vec3(0.,1.,0.),spk)); }
  // motion of the mirrored thing: where its image crossed the water plane one frame ago
  { vec3 P = cameraPosition+I*(dist+(D > 390. ? 6000. : D)), d = P-uCam0; float k = uCam0.y/max(uCam0.y-P.y,.05); gVel = (vWPos-(uCam0+d*k))*(1.-smoothstep(.15,.6,max(max(cover,ice),spk*2.)))*mix(.12,1.,smoothstep(10.,34.,dist)); }      // right beside the boats one sees the ripples, not what stands in them: there the pixel moves with the surface, or the anti-aliasing would smear them
`;
