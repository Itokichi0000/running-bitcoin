// The far band behind the whole ring: mountain ranges, terraces, towers and THE mountain, painted per pixel on the sky (depth = far plane). Lit by the light of the moment, dissolved in the colour of the sky at the horizon.
// Everything is a silhouette function over azimuth and elevation (radians), so there is nothing that can pop up, end or float. What stands where: SCENES in horizon.js.
import { GLSL_COMMON, GLSL_SKY } from '../gfx/glsl.js';
import { VOL, ALP } from './horizon_peaks.js';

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
// 0 at the bottom of a ravine .. 1 on a back. ph angle round the cone, k way down 0..1
float hog(float v){ v = 1.-abs(v*2.-1.); return v*v; }
float relief(vec2 p, float fine){ float w = (vnoise(vec2(p.x*2.1+4.,p.y*2.7))-.5)*.46+(vnoise(vec2(p.x*5.7,p.y*7.3+9.))-.5)*.15, x = p.x+w*(.25+p.y); float m = vnoise(vec2(p.x*3.3+8.,p.y*1.6));
  return 1.-(hog(vnoise(vec2(x*3.7+1.3,p.y*.85+2.)))*.50+hog(vnoise(vec2(x*9.1+5.,p.y*2.1+7.)))*.30*(.35+1.1*m)+(hog(vnoise(vec2(x*22.+3.,p.y*5.3)))*.17+vnoise(vec2(x*53.,p.y*21.))*.07)*(1.3-.8*m)*fine); }
// a wood from afar: domes of leaves, the lower ones in front, light on top and on the side of the sun. p: one crown per unit, sd: side of the light. Returns 0 (gap) .. 1, y: number of the tree
vec2 crowns(vec2 p, float sd){ vec2 g = floor(p), o1 = vec2(.16,.5); float best = 1e9; for (int y=-1;y<=0;y++) for (int x=-1;x<=1;x++) { vec2 c = g+vec2(x,y), r = hash22(c+7.), o = p-c-vec2(.5+.7*(r.x-.5), .25+.5*r.y); float R = .60+.28*r.x, d = length(o*vec2(1.,.92))/R, pr = c.y+r.y*.5; if (d < 1. && pr < best) { best = pr; float z = sqrt(1.-d*d); o1 = vec2(.22+.78*saturate(.12+.42*z+.62*o.y/R+.30*sd*o.x/R), r.y); } } return o1; }
uniform sampler2D uVolT, uAlpT;                   // relief of the volcano and of the snow mountains, seen from the front (horizon_peaks.js): normal xy, height above the gully beside it, coverage
void main(){
  vec3 d = normalize(vD); float az = atan(d.x,-d.z), el = asin(clamp(d.y,-1.,1.)), px = max(length(vec2(dFdx(el),dFdy(el))), 1e-5);
  vec3 fl = normalize(vec3(d.x,0.,d.z)); vec3 hz = (skyColor(normalize(fl+vec3(0.,.045,0.)))+skyColor(normalize(fl+vec3(.09,.07,.0)))+skyColor(normalize(fl+vec3(-.09,.07,0.))))/3.*.93, up = skyColor(vec3(0.,1.,0.))*.45+skyColor(normalize(vec3(-.5,.35,-.6)))*.55;
  float mu = saturate(dot(fl,normalize(vec3(uSunDir.x,0.,uSunDir.z)))); vec3 key = uSunColor/PI; vec3 col = hz; float al = 0.;
  // --- the mountain ---------------------------------------------------------------------------------
  vec2 gx = vec2(dFdx(az),dFdx(el)), gy = vec2(dFdy(az),dFdy(el)); if (abs(gx.x) > 1.) gx.x = 0.; if (abs(gy.x) > 1.) gy.x = 0.;      // (the seam of the azimuth behind the runner)
  if (uVp.x > .001) {
    float H = uVo.y, x = (az-uVo.x)/H, y = el/H, x0 = x; x += .018*sin(y*7.+1.)*(1.-y)-.05*(1.-smoothstep(.0,.10,abs(y-.60)))*step(x,0.)*.5;                    // a shoulder on the left slope: this mountain has a face of its own
    if (abs(x) < 2. && y > -.05 && y < 1.06) {
      vec2 sc = vec2(.5/${VOL.x.toFixed(2)}, 1./${VOL.y.toFixed(3)})/H; vec4 t = textureGrad(uVolT, vec2(x*.5/${VOL.x.toFixed(2)}+.5, max(y,.004)/${VOL.y.toFixed(3)}), gx*sc*.75, gy*sc*.75); float cov = t.a*(1.-smoothstep(1.55,1.98,abs(x0)));
      if (cov > .002) { vec3 n = vec3(t.xy*2.-1.,0.); n.z = sqrt(max(0.,1.-dot(n.xy,n.xy))); float q1 = 1.-saturate(y), us = clamp(x/(.085+1.02*q1+1.75*q1*q1*q1),-.98,.98); n = normalize(mix(n,normalize(vec3(us,.78,sqrt(1.-us*us))),mix(.12,.60,smoothstep(.32,.80,y)))+vec3(0.,0.,1e-3)); vec3 L = normalize(vec3(.86,.34,.38));      // the light comes round the right flank: painted, not calculated
        // rills in two sizes that run down the fall line between the gullies of the relief: without them the slope is a soft brush stroke on a big screen
        float cw = .085+1.02*q1+1.75*q1*q1*q1, ph = asin(us), f1 = (1.-smoothstep(.30,.75,px/H*38./max(cw,.2)))*(1.-smoothstep(.86,.97,y)), f2 = 1.-smoothstep(.30,.75,px/H*100./max(cw,.2)); vec2 k1 = vec2(ph*34.+(vnoise(vec2(ph*7.+3.,q1*5.))-.5)*2.6, q1*3.4), k2 = k1*vec2(2.7,2.3)+9.;
        float r1 = abs(vnoise(k1)*2.-1.), r2 = abs(vnoise(k2)*2.-1.), rs = (abs(vnoise(k1+vec2(.3,0.))*2.-1.)-r1)*f1*.80+(abs(vnoise(k2+vec2(.3,0.))*2.-1.)-r2)*f2*f1*.50; n = normalize(n+vec3(-rs,0.,0.)); float rill = (.38-r1)*f1*.17+(.38-r2)*f2*f1*.12;
        float nl = saturate(dot(n,L)), sh = smoothstep(.10,.80,nl)*mix(.62,1.,smoothstep(.0,.5,t.z)), fine = 1.-smoothstep(.0004,.0016,px/max(H,.02)*.25);
        // a closed cap above, below it the snow lies on in the gullies and thins out over the wind-swept ribs; it ends ragged, on one side lower than on the other
        float p1 = vnoise(vec2(x*2.3+5.,y*2.6)), p2 = vnoise(vec2(x*19.+3.,y*23.)), p3 = vnoise(vec2(x*83.,y*71.+4.)); float edge = y-uVp.y-.26*(p1-.5)+.34*(.58-t.z)*(1.1-.6*y)+.13*(p2-.5)+.10*(p3-.5)*fine+.05*x+rill, snow = smoothstep(-.035,.035,edge);
        snow *= 1.-.80*smoothstep(.60,.80,t.z*.62+p3*.22+.26*p2)*(1.-smoothstep(uVp.y+.10,uVp.y+.34,y));                                                                        // bare ribs of lava
        vec3 rock = mix(vec3(.105,.074,.068), vec3(.056,.052,.062), p2), wood = vec3(.040,.046,.044); rock = mix(wood, rock, smoothstep(.10,.36,y+.16*(p2-.5)))*(.72+.5*p3); vec3 alb = mix(rock, vec3(.84,.85,.90)*(.90+.13*p1), snow);
        vec3 c = alb*(key*sh*1.45+up*(.34+.34*n.y+.26*t.z)*1.05)+vec3(.95,.36,.42)*snow*uVp.z*(.10+.95*sh)*(.75+.25*p1);
        // haze: thick and golden at the foot, thin at the summit; a belt of flat cloud hangs across the lower slope
        float h = mix(uVo.w, uVo.z, exp(-max(y,0.)*3.6)); h = mix(h, 1., exp(-max(y,0.)*13.)*.96); c = mix(c, hz, saturate(h));
        vec2 b = vec2(az*13.+uTime*.0022, y*9.); float bn = fbm(b*vec2(1.,1.6)+2.), belt = smoothstep(.40,.72,bn+.20-abs(y-.27-.03*sin(az*11.))*3.4)*uVp.w; c = mix(c, hz*1.04+key*(.030+.05*mu), belt*.75);
        col = c; al = uVp.x*cov; } }
  }
  // --- the ranges, from far to near -------------------------------------------------------------------
  for (int i = 0; i < ${LAYERS}; i++) { vec4 A = uLa[i], B = uLb[i], C = uLc[i]; if (A.x <= -.5) continue; int kind = int(C.x+.5); float a = az, side = smoothstep(C.z, C.z+.55, abs(a)), h, m = 0.; vec3 c;
    if (kind == 3) { // towers of the city: cells of azimuth, three rows deep in every layer
      float cw = 1./A.z, id = floor(a/cw), f = fract(a/cw); vec2 r = hash22(vec2(id,A.w)), r2 = hash22(vec2(id+31.,A.w+9.)); float tall = pow(r.x,2.6), wd = mix(.58,.98,r.y); h = (A.x+A.y*(tall*.85+.15*r2.x))*(.45+.55*side)*step(abs(f-.5),wd*.5); float top = (A.x+A.y*(tall*.85+.15*r2.x))*(.45+.55*side); if (r2.y > .55) h = max(h, (top+.10*A.y*r2.x)*step(abs(f-.5+.2*(r.y-.5)),.02+.05*r2.x));      // stairs and masts on the roof
      if (el < h && el > -.02) { vec2 g = vec2((f-.5)*cw, el)/vec2(.0021,.0030); vec2 gi = floor(g), gf = fract(g); float lit = step(.60+.25*r.x,hash12(gi+vec2(id*17.,A.w*5.)))*step(.22,gf.x)*step(.30,gf.y)*step(gf.x,.80), far = smoothstep(.0010,.0030,px); lit = mix(lit, .13, far)*step(el,h-.003); vec3 lc = mix(vec3(1.,.62,.30), vec3(.55,.75,1.), step(.72,hash12(gi*.37+id)));
        float strip = step(.86,r2.x)*step(abs(f-.5+.3*wd),.05)*step(.25,el/max(h,.01)); vec3 nc = r.y > .6 ? vec3(1.,.10,.22) : r.y > .3 ? vec3(.10,.65,1.) : vec3(1.,.38,.06);
        c = B.rgb*up*1.2+lc*lit*C.w*(.35+.65*r2.y)+nc*strip*C.w*1.6; c = mix(c, hz, saturate(B.a*(.55+.45*exp(-max(el,0.)*14.))+.25*exp(-max(el,0.)*26.))); m = 1.; } }
    else if (kind == 1) { // snow mountains: the relief of horizon_peaks.js, every range another piece of it in another size
      float q = .2235/A.y, v = (el-A.x-C.y*side)*q; vec2 sc = vec2(q/${ALP.az.toFixed(2)}, q/${ALP.el.toFixed(3)}); h = A.x; vec4 t = textureGrad(uAlpT, vec2(a*sc.x+A.w*.37, max(v,.002)/${ALP.el.toFixed(3)}), gx*sc*.8, gy*sc*.8); m = v > ${ALP.el.toFixed(3)} ? 0. : t.a; if (m > .002) {
        vec3 n = vec3(t.xy*2.-1.,0.); n.z = sqrt(max(0.,1.-dot(n.xy,n.xy))); n = normalize(n+vec3(0.,0.,1e-3)); float nl = saturate(dot(n,normalize(vec3(.74,.46,.40)))), sh = smoothstep(.12,.85,nl)*mix(.6,1.,smoothstep(0.,.5,t.z)), y = v/.2235, g2 = vnoise(vec2(a*q*46.,v*170.)), g3 = vnoise(vec2(a*q*160.,v*420.)), g4 = vnoise(vec2(a*q*330.+n.x*3.,v*95.));
        // snow lies wherever the slope is not too steep, rock shows in streaks down the fall line, dark forest climbs the foot
        float snow = smoothstep(.40,.60,n.y+.30*(.55-t.z)+.16*(g2-.5)+.14*(g3-.5)+.26*(g4-.5)+.20*smoothstep(.55,1.,y)); vec3 alb = mix(vec3(.040,.046,.066)*(.5+.9*g2+.5*g4), vec3(.80,.84,.92)*(.90+.12*g3), snow); float wood = 1.-smoothstep(.05,.34,y+.20*(g2-.5)+.10*(t.z-.5)); alb = mix(alb, mix(vec3(.050,.062,.075),vec3(.36,.41,.50),smoothstep(.52,.80,g3)), wood);
        c = alb*(key*sh*.85+up*(.26+.52*n.y*(.55+.45*t.z)+.42*sh)); c = mix(c, mix(hz,up*1.05,.55*smoothstep(.02,.45,y)), saturate(B.a*(1.-.42*smoothstep(.15,.9,y))+(1.-B.a)*.9*exp(-max(el,0.)*30.))); } }      // the air before the peaks is blue, only at their feet it has the colour of the evening
    else { h = crest(a, A, kind)+C.y*side*(.6+.4*n1(a*3.1,A.w+8.)); m = smoothstep(0.,1.,(h-el)/px*.8); if (m > 0.) {
        float k = (h-el), q = 1./max(A.z,1.), s0 = crest(a+.012*q*3., A, kind)-crest(a-.012*q*3., A, kind), tx = vnoise(vec2(a*A.z*9.+k*40.,el*A.z*22.+A.w)), t2 = vnoise(vec2(a*A.z*3.-k*22.,el*A.z*7.+A.w*2.)); float rl = relief(vec2(a*A.z*.55+A.w, min(k*A.z*.9,1.5)), 0.), r2 = relief(vec2(a*A.z*.55+A.w+.03, min(k*A.z*.9,1.5)), 0.); float bk = (r2-rl)/.03*smoothstep(0.,.25,k*A.z), rdg = (t2-.5)*1.1+(tx-.5)*.7-bk*.75;
        vec3 n = normalize(vec3(-s0*A.z*1.4+rdg, .75, .8)); vec3 L = normalize(vec3(uSunDir.x+.25, max(uSunDir.y,.2)+.1, -uSunDir.z*.2+.35)); float nl = saturate(dot(n,L)); vec3 alb = B.rgb*(.72+.5*tx)*mix(.62,1.12,smoothstep(.12,.6,rl))*mix(vec3(1.),vec3(1.25,1.12,.7),smoothstep(.5,.8,t2)*.6);
        float cf = 215.+15.*mod(A.w*3.,7.)+90.*B.a, stand = smoothstep(.54,.60,vnoise(vec2(a*17.+A.w*3.,k*62.-A.w))+.16*(tx-.5)); vec2 wv = vec2(vnoise(vec2(a*cf*.41,el*cf*.7)),vnoise(vec2(a*cf*.33+7.,el*cf*.6)))-.5, cr = crowns(vec2(a*cf*(1.+.5*stand), (el+.1*k)*cf*mix(1.45,1.1,stand))+wv*1.3, sign(L.x)); alb *= mix(vec3(.80,.84,.76),vec3(.36,.50,.44),stand)*mix(.70,1.08,smoothstep(.15,.65,rl));      // dark stands of cedars among the round crowns
        // where the crowns are smaller than a pixel the wood keeps its grain in groups of trees, and the folds of the hill stay darker than its backs (a smooth green slope is an airbrush)
        float far1 = smoothstep(.16,.50,px*cf), g1 = vnoise(vec2(a,el*1.6)*cf*.30+wv), g2 = vnoise(vec2(a*.9+el*.4,el*1.5)*cf*.105+A.w); if (kind == 0 || kind == 2) alb *= mix(1., (.34+1.32*smoothstep(.15,.85,g1))*(.62+.76*smoothstep(.2,.8,g2)), far1*.9)*mix(.62,1.10,smoothstep(.20,.60,rl));
         float cloud = smoothstep(.35,.62,fbm(vec2(a*2.3+uTime*.004+A.w,el*7.))); alb *= mix(1., (.40+.95*cr.x)*(.62+.76*cr.y), (1.-smoothstep(.20,.62,px*cf))*(kind == 0 ? 1. : .8)); nl *= mix(1.,.35+.65*cloud,step(kind == 0 ? 9.5 : 9.,A.w)*step(A.w,19.));      // crowns, and in summer the shadows of clouds
        if (kind == 2) { float st = (el+.004*t2)*A.z*13., ln = abs(fract(st)-.5)*2.; float ter = (1.-smoothstep(.40,.62,(el/max(h,.01))))*(1.-smoothstep(.0015,.006,px*A.z*.3)); alb = mix(alb, mix(vec3(.050,.085,.026), vec3(.135,.17,.058), hash11(floor(st)+floor(a*A.z*4.+t2*3.)*7.)), ter*.75); alb *= mix(1., mix(.55,1.1,smoothstep(.05,.45,ln)), ter); }
        c = alb*(key*nl+mix(up,vec3(luma(up)),.45)*(.6+.4*n.y)); c += vec3(1.,.55,.22)*C.w*step(.985,hash12(floor(vec2(az*420.,el*520.))+A.w))*(1.-smoothstep(.1,.45,el/max(h,.01)))*step(0.,el);                // a few houses at the foot
        c = mix(c, hz, saturate(B.a+(1.-B.a)*.85*exp(-max(el,0.)*38.))); } }
    if (m > 0.) { m *= uAll; col = mix(col, c, al > 0. ? m : 1.); al = al+(1.-al)*m; }
  }
  // below the horizon there is always haze over the land, never the empty bottom of the sky
  float lo = (1.-smoothstep(-.006,.004,el)); if (lo > 0.) { col = mix(al > .01 ? col : hz, hz*mix(vec3(1.),vec3(.62,.64,.72),(1.-smoothstep(-.5,0.,el))), lo); al = max(al,lo); }
  if (al < .003 || !(col.r+col.g+col.b < 1e4)) discard;
  o0 = vec4(col*al, al); o1 = vec4(0.,0.,al,al); o2 = vec4(0.,0.,0.,al); }`;
