// The far band behind the whole ring: mountain ranges, terraces, towers and THE mountain, painted per pixel on the sky (depth = far plane). Lit by the light of the moment, dissolved in the colour of the sky at the horizon.
// Everything is a silhouette function over azimuth and elevation (radians), so there is nothing that can pop up, end or float. What stands where: SCENES in horizon.js.
import { GLSL_COMMON, GLSL_SKY } from '../gfx/glsl.js';

export const LAYERS = 4;
export const HORIZON_VERT = /* glsl */`out vec3 vD; void main(){ vD = position; vec4 c = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position = c.xyww; }`;
export const HORIZON_FRAG = GLSL_COMMON + GLSL_SKY + /* glsl */`
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; in vec3 vD;
uniform vec3 uSunDir, uSunColor; uniform float uTime, uNight, uAll;
uniform vec4 uLa[${LAYERS}], uLb[${LAYERS}];      // a: height of the foot of the crest, how high it swings, crests per radian, seed    b: albedo, share of haze
uniform vec4 uLc[${LAYERS}];                      // x: kind 0 wooded hills, 1 snow alps, 2 terraced hills, 3 towers   y: how much it rises away from the axis   z: half width (rad) of the gap on the axis   w: lights
uniform vec4 uVo, uVp;                            // the volcano: azimuth, height (rad), haze at the foot, haze at the summit    p: visible 0..1, snow line 0..1, glow of the snow, cloud belt
float n1(float x, float s){ return vnoise(vec2(x, s*7.31)); }
float crest(float a, vec4 L, int kind){
  float x = a*L.z+L.w*3.7, f = n1(x,L.w)*.55+n1(x*2.3+4.,L.w+1.)*.27+n1(x*5.1,L.w+2.)*.12;
  f += (n1(x*23.,L.w+3.)*.022+n1(x*61.,L.w+4.)*.012)*(kind == 0 ? 1. : .5);      // the tops of the trees
  return L.x+L.y*f; }
// snow mountains: overlapping tents with a sharp point each. xyz: height of the outline 0..1, where the point stands (cells), how high it is
vec3 alps(float a, vec4 L){ float x = a*L.z+L.w*3.7, i0 = floor(x); vec3 best = vec3(-1.,0.,0.); for (int i=-1;i<=2;i++) { float i1 = i0+float(i); vec2 r = hash22(vec2(i1,L.w)); float c = i1+.5+.75*(r.x-.5), H = .38+.62*r.y*r.y, d = x-c, w = d < 0. ? .62+.5*r.x : 1.12-.5*r.x, q = abs(d)*w, y = H-q*.78+q*q*.20-.05*(1.-abs(2.*n1(x*5.3+r.x*9.,L.w+2.)-1.))*smoothstep(0.,.25,q)-.018*n1(x*21.,L.w); if (y > best.x) best = vec3(y,c,H); } return best; }
// how the volcano widens downwards: 1 at the rim of the crater, 0 at the foot
float cone(float h){ float q = 1.-h; return .085+1.02*q+1.75*q*q*q; }
void main(){
  vec3 d = normalize(vD); float az = atan(d.x,-d.z), el = asin(clamp(d.y,-1.,1.)), px = max(length(vec2(dFdx(el),dFdy(el))), 1e-5);
  vec3 fl = normalize(vec3(d.x,0.,d.z)); vec3 hz = (skyColor(normalize(fl+vec3(0.,.045,0.)))+skyColor(normalize(fl+vec3(.09,.07,.0)))+skyColor(normalize(fl+vec3(-.09,.07,0.))))/3.*.93, up = skyColor(vec3(0.,1.,0.))*.45+skyColor(normalize(vec3(-.5,.35,-.6)))*.55;
  float mu = saturate(dot(fl,normalize(vec3(uSunDir.x,0.,uSunDir.z)))); vec3 key = uSunColor/PI; vec3 col = hz; float al = 0.;
  // --- the mountain ---------------------------------------------------------------------------------
  if (uVp.x > .001) {
    float H = uVo.y, x = (az-uVo.x)/H, y = el/H; float w = cone(clamp(y,0.,1.)), rim = 1.+.020*(n1(x*24.,3.)-.5)-.030*smoothstep(.075,.0,abs(x+.012))+.012*smoothstep(.03,.0,abs(x-.062));
    x += .018*sin(y*7.+1.)*(1.-y)-.05*smoothstep(.10,.0,abs(y-.60))*step(x,0.)*.5;                    // a shoulder on the left slope: this mountain has a face of its own
    float u = x/w, e = 1.-abs(u); if (y < rim && e > 0. && y > -.05) {
      float ph = asin(clamp(u,-.999,.999)), k = 1.-y; vec2 q = vec2(ph*3.2, k*1.1);
      // gullies run straight down and split on their way: ridges in the angle round the cone, finer and finer towards the foot
      float wob = (vnoise(vec2(ph*4.,y*9.))-.5)*.10+(vnoise(vec2(ph*13.+5.,y*17.))-.5)*.045, a = ph+wob, deep = vnoise(vec2(ph*5.3+11.,y*2.6)), deep2 = vnoise(vec2(ph*9.7+3.,y*5.1+2.)); float g1 = vnoise(vec2(a*9.,y*2.1+3.)), g2 = vnoise(vec2(a*23.+7.,y*3.7)), g3 = vnoise(vec2(a*58.,y*8.+1.)), fine = smoothstep(.0012,.0003,px/max(H,.02)*.25);
      float gu = g1*.55+g2*.30+g3*.15*fine; float da = .02, s1 = vnoise(vec2((a+da)*9.,y*2.1+3.))-g1, s2 = vnoise(vec2((a+da)*23.+7.,y*3.7))-g2, s3 = (vnoise(vec2((a+da)*58.,y*8.+1.))-g3)*fine;
      float t = ph-(s1*3.6+s2*2.3*smoothstep(.25,.8,deep)+s3*.7*smoothstep(.3,.8,deep2))*smoothstep(-.02,.10,k); float sl = mix(.62,1.15,smoothstep(0.,.9,k));
      vec3 n = normalize(vec3(sin(t)+(g3-.5)*.12, sl, cos(t))), L = normalize(vec3(.80,.36,.42)); float nl = saturate(dot(n,L)), sh = smoothstep(.0,.30,nl)*nl;      // the light comes round the right flank: painted, not calculated
      float line = uVp.y+.20*(vnoise(vec2(ph*3.1,1.))-.5)-(.34*(g1-.5)+.40*(g2-.5)*deep+.16*(g3-.5)*deep2)*(.55+.8*k), snow = smoothstep(line-.030,line+.030,y+.05*(g3-.5)); snow *= 1.-.75*smoothstep(.66,.80,g2*.6+deep2*.5)*smoothstep(1.,.62,y)*fine;
      vec3 rock = mix(vec3(.085,.062,.070), vec3(.050,.052,.060), g2), wood = vec3(.045,.050,.048); rock = mix(wood, rock, smoothstep(.10,.34,y+.1*g1)); vec3 alb = mix(rock, vec3(.86,.86,.90)*(.80+.20*g2), snow);
      vec3 c = alb*(key*sh*1.25+up*(.55+.45*n.y)*1.25)+vec3(.95,.36,.42)*snow*uVp.z*(.35+.65*nl)*(.7+.3*g1);
      // haze: thick and golden at the foot, thin at the summit; a belt of flat cloud hangs across the lower slope
      float h = mix(uVo.w, uVo.z, exp(-max(y,0.)*3.6)); h = mix(h, 1., exp(-max(y,0.)*13.)*.96); c = mix(c, hz, saturate(h));
      vec2 b = vec2(az*13.+uTime*.0022, y*9.); float bn = fbm(b*vec2(1.,1.6)+2.), belt = smoothstep(.40,.72,bn+.20-abs(y-.27-.03*sin(az*11.))*3.4)*uVp.w; c = mix(c, hz*1.04+key*(.030+.05*mu), belt*.75);
      col = c; al = uVp.x*smoothstep(0.,1.,e*w*H/px*.7)*smoothstep(0.,1.,(rim-y)*H/px*.7); }
  }
  // --- the ranges, from far to near -------------------------------------------------------------------
  for (int i = 0; i < ${LAYERS}; i++) { vec4 A = uLa[i], B = uLb[i], C = uLc[i]; if (A.x <= -.5) continue; int kind = int(C.x+.5); float a = az, side = smoothstep(C.z, C.z+.55, abs(a)), h, m = 0.; vec3 c;
    if (kind == 3) { // towers of the city: cells of azimuth, three rows deep in every layer
      float cw = 1./A.z, id = floor(a/cw), f = fract(a/cw); vec2 r = hash22(vec2(id,A.w)), r2 = hash22(vec2(id+31.,A.w+9.)); float tall = pow(r.x,2.6), wd = mix(.58,.98,r.y); h = (A.x+A.y*(tall*.85+.15*r2.x))*(.45+.55*side)*step(abs(f-.5),wd*.5); float top = (A.x+A.y*(tall*.85+.15*r2.x))*(.45+.55*side); if (r2.y > .55) h = max(h, (top+.10*A.y*r2.x)*step(abs(f-.5+.2*(r.y-.5)),.02+.05*r2.x));      // stairs and masts on the roof
      if (el < h && el > -.02) { vec2 g = vec2((f-.5)*cw, el)/vec2(.0021,.0030); vec2 gi = floor(g), gf = fract(g); float lit = step(.60+.25*r.x,hash12(gi+vec2(id*17.,A.w*5.)))*step(.22,gf.x)*step(.30,gf.y)*step(gf.x,.80), far = smoothstep(.0010,.0030,px); lit = mix(lit, .13, far)*step(el,h-.003); vec3 lc = mix(vec3(1.,.62,.30), vec3(.55,.75,1.), step(.72,hash12(gi*.37+id)));
        float strip = step(.86,r2.x)*step(abs(f-.5+.3*wd),.05)*step(.25,el/max(h,.01)); vec3 nc = r.y > .6 ? vec3(1.,.10,.22) : r.y > .3 ? vec3(.10,.65,1.) : vec3(1.,.38,.06);
        c = B.rgb*up*1.2+lc*lit*C.w*(.35+.65*r2.y)+nc*strip*C.w*1.6; c = mix(c, hz, saturate(B.a*(.55+.45*exp(-max(el,0.)*14.))+.25*exp(-max(el,0.)*26.))); m = 1.; } }
    else if (kind == 1) { vec3 t = alps(a, A); h = A.x+A.y*t.x+C.y*side; m = smoothstep(0.,1.,(h-el)/px*.8); if (m > 0.) {
        float k = max(0.,t.z-(el-A.x-C.y*side)/A.y), dx = a*A.z+A.w*3.7-t.y, r1 = vnoise(vec2(k*5.+t.y*3.1,A.w)), r2 = vnoise(vec2(k*17.+t.y,A.w+3.)), rid = (r1-.5)*.42*k+(r2-.5)*.10*k; float lit = smoothstep(-.02-.05*k,.03+.06*k,dx-rid);          // the ridge wanders down from the point: light on one side of it
        float fan = dx/(k+.05), g1 = vnoise(vec2(fan*3.1+t.y*7.,k*2.6)), g2 = vnoise(vec2(fan*8.3+t.y*3.,k*7.)), g3 = vnoise(vec2(dx*46.,k*39.)), rib = smoothstep(.30,.70,g1*.6+g2*.4); float sh = saturate(lit*(.55+.6*rib)+(1.-lit)*.28*rib);
        float rock = smoothstep(.50,.66,g2*.5+g3*.35+.30*smoothstep(.10,.75,k)-.10*lit); rock *= smoothstep(.0,.06,k); vec3 alb = mix(vec3(.80,.84,.92)*(.9+.2*g3), vec3(.10,.11,.14), rock*.85); alb = mix(alb, mix(vec3(.05,.065,.075),vec3(.45,.50,.58),smoothstep(.45,.75,g3)), smoothstep(.55,.85,k+.2*(g1-.5)));      // rock through the snow, forest at the foot
        c = alb*(key*sh*.75+up*(.30+.75*sh+.2*rib)); c = mix(c, hz, saturate(B.a+(1.-B.a)*.9*exp(-max(el,0.)*30.))); } }
    else { h = crest(a, A, kind)+C.y*side*(.6+.4*n1(a*3.1,A.w+8.)); m = smoothstep(0.,1.,(h-el)/px*.8); if (m > 0.) {
        float k = (h-el), q = 1./max(A.z,1.), s0 = crest(a+.012*q*3., A, kind)-crest(a-.012*q*3., A, kind), tx = vnoise(vec2(a*A.z*9.+k*40.,el*A.z*22.+A.w)), t2 = vnoise(vec2(a*A.z*3.-k*22.,el*A.z*7.+A.w*2.)); float rdg = (t2-.5)*1.5+(tx-.5)*.7;
        vec3 n = normalize(vec3(-s0*A.z*1.4+rdg, .75, .8)); vec3 L = normalize(vec3(uSunDir.x+.25, max(uSunDir.y,.2)+.1, -uSunDir.z*.2+.35)); float nl = saturate(dot(n,L)); vec3 alb = B.rgb*(.72+.5*tx);
        float grain = vnoise(vec2(a*430.,el*560.)), cloud = smoothstep(.35,.62,fbm(vec2(a*2.3+uTime*.004+A.w,el*7.))); alb *= mix(1.,.45+1.1*grain,smoothstep(.0045,.0012,px)); nl *= mix(1.,.35+.65*cloud,step(kind == 0 ? 9.5 : 9.,A.w)*step(A.w,19.));      // crowns, and in summer the shadows of clouds
        if (kind == 2) { float st = (el+.004*t2)*A.z*13., ln = abs(fract(st)-.5)*2.; float ter = smoothstep(.62,.40,(el/max(h,.01)))*(1.-smoothstep(.0015,.006,px*A.z*.3)); alb = mix(alb, mix(vec3(.10,.24,.035), vec3(.30,.42,.09), hash11(floor(st)+floor(a*A.z*4.+t2*3.)*7.)), ter*.75); alb *= mix(1., mix(.55,1.1,smoothstep(.05,.45,ln)), ter); }
        c = alb*(key*nl+up*(.6+.4*n.y)); c += vec3(1.,.55,.22)*C.w*step(.985,hash12(floor(vec2(az*420.,el*520.))+A.w))*smoothstep(.45,.1,el/max(h,.01))*step(0.,el);                // a few houses at the foot
        c = mix(c, hz, saturate(B.a+(1.-B.a)*.85*exp(-max(el,0.)*38.))); } }
    if (m > 0.) { m *= uAll; col = mix(col, c, al > 0. ? m : 1.); al = al+(1.-al)*m; }
  }
  // below the horizon there is always haze over the land, never the empty bottom of the sky
  float lo = smoothstep(.004,-.006,el); if (lo > 0.) { col = mix(al > .01 ? col : hz, hz*mix(vec3(1.),vec3(.62,.64,.72),smoothstep(0.,-.5,el)), lo); al = max(al,lo); }
  if (al < .003 || !(col.r+col.g+col.b < 1e4)) discard;
  o0 = vec4(col*al, al); o1 = vec4(0.,0.,al,al); o2 = vec4(0.,0.,0.,al); }`;
