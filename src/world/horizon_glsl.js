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
// 0 at the bottom of a ravine .. 1 on a back. ph angle round the cone, k way down 0..1
float hog(float v){ v = 1.-abs(v*2.-1.); return v*v; }
float relief(vec2 p, float fine){ float w = (vnoise(vec2(p.x*2.1+4.,p.y*2.7))-.5)*.46+(vnoise(vec2(p.x*5.7,p.y*7.3+9.))-.5)*.15, x = p.x+w*(.25+p.y); float m = vnoise(vec2(p.x*3.3+8.,p.y*1.6));
  return 1.-(hog(vnoise(vec2(x*3.7+1.3,p.y*.85+2.)))*.50+hog(vnoise(vec2(x*9.1+5.,p.y*2.1+7.)))*.30*(.35+1.1*m)+(hog(vnoise(vec2(x*22.+3.,p.y*5.3)))*.17+vnoise(vec2(x*53.,p.y*21.))*.07)*(1.3-.8*m)*fine); }
float cone(float h){ float q = 1.-h; return .085+1.02*q+1.75*q*q*q; }
void main(){
  vec3 d = normalize(vD); float az = atan(d.x,-d.z), el = asin(clamp(d.y,-1.,1.)), px = max(length(vec2(dFdx(el),dFdy(el))), 1e-5);
  vec3 fl = normalize(vec3(d.x,0.,d.z)); vec3 hz = (skyColor(normalize(fl+vec3(0.,.045,0.)))+skyColor(normalize(fl+vec3(.09,.07,.0)))+skyColor(normalize(fl+vec3(-.09,.07,0.))))/3.*.93, up = skyColor(vec3(0.,1.,0.))*.45+skyColor(normalize(vec3(-.5,.35,-.6)))*.55;
  float mu = saturate(dot(fl,normalize(vec3(uSunDir.x,0.,uSunDir.z)))); vec3 key = uSunColor/PI; vec3 col = hz; float al = 0.;
  // --- the mountain ---------------------------------------------------------------------------------
  if (uVp.x > .001) {
    float H = uVo.y, x = (az-uVo.x)/H, y = el/H; float w = cone(clamp(y,0.,1.)), rim = 1.+.020*(n1(x*24.,3.)-.5)-.030*(1.-smoothstep(.0,.075,abs(x+.012)))+.012*(1.-smoothstep(.0,.03,abs(x-.062)));
    x += .018*sin(y*7.+1.)*(1.-y)-.05*(1.-smoothstep(.0,.10,abs(y-.60)))*step(x,0.)*.5;                    // a shoulder on the left slope: this mountain has a face of its own
    float u = x/w, e = 1.-abs(u); if (y < rim && e > 0. && y > -.05) {
      float ph = asin(clamp(u,-.999,.999)), k = 1.-y, fine = (1.-smoothstep(.0004,.0016,px/max(H,.02)*.25));
      // the slope as a real relief, lit by its own slopes: ravines start as hairlines under the rim, wander, meet and widen towards the foot; between them broad backs that catch the light or lie in the shade
      vec2 e2 = vec2(.016,.011); float r0 = relief(vec2(ph,k),fine), rx = relief(vec2(ph+e2.x,k),fine)-r0, ry = relief(vec2(ph,k+e2.y),fine)-r0; float am = smoothstep(.0,.22,k)*(1.-.35*k);
      vec3 rad = vec3(sin(ph),0.,cos(ph)), tan_ = vec3(cos(ph),0.,-sin(ph)); vec3 n = normalize(rad+vec3(0.,mix(.66,1.25,smoothstep(0.,.9,k)),0.)-tan_*clamp(rx/e2.x*.40*am,-1.5,1.5)+(vec3(0.,1.,0.)-rad*.5)*clamp(ry/e2.y*.16*am,-.9,.9)), L = normalize(vec3(.86,.30,.36));      // the light comes round the right flank: painted, not calculated
      float nl = saturate(dot(n,L)), sh = smoothstep(.02,.55,nl)*(.35+.65*nl)*mix(.55,1.,smoothstep(.10,.42,r0));
      // the snow lies far down in the ravines, thin on windy backs, and ends in patches, on one side lower than on the other
      float p1 = vnoise(vec2(ph*1.7+5.,k*2.)), p2 = vnoise(vec2(ph*7.+3.,k*9.)), p3 = vnoise(vec2(ph*31.,k*38.+4.)); float edge = y-uVp.y-.30*(p1-.5)+(.36-r0)*.55*(.35+.9*k)+.16*(p2-.5)+.10*(p3-.5)*fine, snow = smoothstep(-.035,.045,edge);
      snow *= 1.-.85*smoothstep(.56,.74,r0*.75+p3*.30+.12*(p2-.5))*(1.-smoothstep(.72,.97,y))*(.4+.6*fine);                                                                        // bare ribs of lava
      vec3 rock = mix(vec3(.105,.070,.066), vec3(.050,.048,.058), p2), wood = vec3(.040,.046,.044); rock = mix(wood, rock, smoothstep(.10,.36,y+.16*(p2-.5)))*(.7+.6*p3); vec3 alb = mix(rock, vec3(.84,.85,.90)*(.88+.16*p1), snow);
      vec3 c = alb*(key*sh*1.45+up*(.42+.40*n.y+.25*smoothstep(.1,.5,r0))*1.05)+vec3(.95,.36,.42)*snow*uVp.z*(.18+.95*nl)*(.75+.25*p1);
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
        // ravines and spurs run down fan-wise from the point (the relief of the volcano, cut deeper); the main ridge wanders down from the point: light on one side of it, blue shade on the other
        float k = max(0.,t.z-(el-A.x-C.y*side)/A.y), dx = a*A.z+A.w*3.7-t.y, fan = dx/(k*.8+.10), fi = (1.-smoothstep(.0012,.004,px*A.z)); float w1 = vnoise(vec2(dx*9.+A.w,k*8.))-.5, w2 = vnoise(vec2(dx*23.+7.,k*21.+A.w))-.5; vec2 q0 = vec2(fan*.52+t.y*3.7+w1*.42+w2*.16, k*2.1+w2*.45-w1*.3), e2 = vec2(.022,.016); float r0 = relief(q0,fi), rx = (relief(q0+vec2(e2.x,0.),fi)-r0)/e2.x, ry = (relief(q0+vec2(0.,e2.y),fi)-r0)/e2.y;
        float rid = ((vnoise(vec2(k*4.+t.y*3.1,A.w))-.5)*.62+(vnoise(vec2(k*13.+t.y,A.w+3.))-.5)*.16)*k, lit = smoothstep(-.03-.10*k,.04+.10*k,dx-rid), g2 = vnoise(vec2(dx*17.,k*15.)), g3 = vnoise(vec2(dx*46.,k*39.)), rib = r0; float am = smoothstep(0.,.10,k);
        float sh = saturate(mix(.12,.78,lit)-rx*.17*am+ry*.05*am); sh = sh*sh*(3.-2.*sh);
        float rock = smoothstep(.57,.72,r0*.38+g3*.29+g2*.24+.14*smoothstep(.10,.8,k)+.03*abs(rx))*smoothstep(.0,.07,k); vec3 alb = mix(vec3(.80,.84,.92)*(.86+.2*g3), vec3(.085,.092,.12)*(.7+.7*g2), rock*.88); alb = mix(alb, mix(vec3(.045,.060,.070),vec3(.42,.47,.55),smoothstep(.45,.75,g3)), smoothstep(.62,.92,k+.30*(g2-.5)+.22*(.5-r0)));      // rock through the snow, forest at the foot
        c = alb*(key*sh*.75+up*(.30+.75*sh+.2*rib)); c = mix(c, hz, saturate(B.a+(1.-B.a)*.9*exp(-max(el,0.)*30.))); } }
    else { h = crest(a, A, kind)+C.y*side*(.6+.4*n1(a*3.1,A.w+8.)); m = smoothstep(0.,1.,(h-el)/px*.8); if (m > 0.) {
        float k = (h-el), q = 1./max(A.z,1.), s0 = crest(a+.012*q*3., A, kind)-crest(a-.012*q*3., A, kind), tx = vnoise(vec2(a*A.z*9.+k*40.,el*A.z*22.+A.w)), t2 = vnoise(vec2(a*A.z*3.-k*22.,el*A.z*7.+A.w*2.)); float rl = relief(vec2(a*A.z*.55+A.w, min(k*A.z*.9,1.5)), 0.), r2 = relief(vec2(a*A.z*.55+A.w+.03, min(k*A.z*.9,1.5)), 0.); float bk = (r2-rl)/.03*smoothstep(0.,.25,k*A.z), rdg = (t2-.5)*1.1+(tx-.5)*.7-bk*.75;
        vec3 n = normalize(vec3(-s0*A.z*1.4+rdg, .75, .8)); vec3 L = normalize(vec3(uSunDir.x+.25, max(uSunDir.y,.2)+.1, -uSunDir.z*.2+.35)); float nl = saturate(dot(n,L)); vec3 alb = B.rgb*(.72+.5*tx)*mix(.62,1.12,smoothstep(.12,.6,rl))*mix(vec3(1.),vec3(1.25,1.12,.7),smoothstep(.5,.8,t2)*.6);
        float grain = vnoise(vec2(a*430.,el*560.)), cloud = smoothstep(.35,.62,fbm(vec2(a*2.3+uTime*.004+A.w,el*7.))); alb *= mix(1.,.45+1.1*grain,(1.-smoothstep(.0012,.0045,px))); nl *= mix(1.,.35+.65*cloud,step(kind == 0 ? 9.5 : 9.,A.w)*step(A.w,19.));      // crowns, and in summer the shadows of clouds
        if (kind == 2) { float st = (el+.004*t2)*A.z*13., ln = abs(fract(st)-.5)*2.; float ter = (1.-smoothstep(.40,.62,(el/max(h,.01))))*(1.-smoothstep(.0015,.006,px*A.z*.3)); alb = mix(alb, mix(vec3(.10,.24,.035), vec3(.30,.42,.09), hash11(floor(st)+floor(a*A.z*4.+t2*3.)*7.)), ter*.75); alb *= mix(1., mix(.55,1.1,smoothstep(.05,.45,ln)), ter); }
        c = alb*(key*nl+up*(.6+.4*n.y)); c += vec3(1.,.55,.22)*C.w*step(.985,hash12(floor(vec2(az*420.,el*520.))+A.w))*(1.-smoothstep(.1,.45,el/max(h,.01)))*step(0.,el);                // a few houses at the foot
        c = mix(c, hz, saturate(B.a+(1.-B.a)*.85*exp(-max(el,0.)*38.))); } }
    if (m > 0.) { m *= uAll; col = mix(col, c, al > 0. ? m : 1.); al = al+(1.-al)*m; }
  }
  // below the horizon there is always haze over the land, never the empty bottom of the sky
  float lo = (1.-smoothstep(-.006,.004,el)); if (lo > 0.) { col = mix(al > .01 ? col : hz, hz*mix(vec3(1.),vec3(.62,.64,.72),(1.-smoothstep(-.5,0.,el))), lo); al = max(al,lo); }
  if (al < .003 || !(col.r+col.g+col.b < 1e4)) discard;
  o0 = vec4(col*al, al); o1 = vec4(0.,0.,al,al); o2 = vec4(0.,0.,0.,al); }`;
