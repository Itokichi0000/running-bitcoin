// Shading of the hero. One skinned surface shader; per region look-up of cloth / denim / skin / hair / shoe detail.
// All detail lives in REST space (vOPos, vL) so it sticks to the cloth; its gradient is carried to world space with the skinned rest axes.
import * as THREE from 'three';
import { bitcoinB } from '../world/signs.js';
import { HOODIE_HEM, PRINT } from './runner_body.js';

export function printTexture() {
  const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, n, n); c.fillStyle = '#fff'; bitcoinB(c, n / 2, n / 2, n * .70);
  c.translate(n / 2, n / 2); c.rotate(.24); c.scale(n * .007, n * .007); for (const x of [-18, 2]) { c.fillRect(x, -52, 11, 6); c.fillRect(x, 46, 11, 6); }   // close the even-odd slits under the ticks
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}

const VPARS = /* glsl */`
in vec4 aLimb, aF1, aF2, aF3, aF4; uniform vec4 uFoldT, uFoldA[2], uFoldL[2];   // aF: cloth modes (rest-space gradient/2, height/5cm), uFold: how much the pose excites them; [0] right, [1] left
uniform highp sampler2D uPrevBones; uniform float uWind; uniform vec4 uSway;   // uSway: cloth lag (rest-space metres) xyz, w = flutter clock
out vec4 vL; out vec3 vAx, vAy, vAz;
mat4 prevBone(float i){ int s = textureSize(uPrevBones,0).x, j = int(i)*4; ivec2 c = ivec2(j%s, j/s);
  return mat4(texelFetch(uPrevBones,c,0), texelFetch(uPrevBones,c+ivec2(1,0),0), texelFetch(uPrevBones,c+ivec2(2,0),0), texelFetch(uPrevBones,c+ivec2(3,0),0)); }
`;
const VDEF = /* glsl */`
  mat3 M3 = mat3(M);
  mat4 pm = prevBone(skinIndex.x)*skinWeight.x + prevBone(skinIndex.y)*skinWeight.y + prevBone(skinIndex.z)*skinWeight.z + prevBone(skinIndex.w)*skinWeight.w;
  vVel += M3*(p - (pm*vec4(position,1.)).xyz);
  mat3 R = mat3(skinMatrix); vAx = M3*R[0]; vAy = M3*R[1]; vAz = M3*R[2]; vL = aLimb; n = normalize(n);
  if (aMat.x < 1.5) {                                          // folds that come and go with the pose
    int sd = position.x > 0. ? 0 : 1; vec4 w = aMat.x > .5 ? uFoldL[sd] : aMat.w > 100. && aMat.w < 150. ? vec4(uFoldA[sd].xyz, 0.) : vec4(uFoldT.xy, uFoldA[sd].z, uFoldT.w);
    vec4 f = aF1*w.x + aF2*w.y + aF3*w.z + aF4*w.w; f.w *= .05; p += n*f.w; n = normalize(n - R*f.xyz*2.); vL.w += f.w*100.;
  }
  if (aMat.x < .5) {                                           // hoodie: travelling flutter + inertia of the loose body
    float loose = smoothstep(.05, .16, aLimb.x)*(aMat.w < 64. ? smoothstep(1.42, 1.15, position.y) : aMat.w > 200. ? .7 : .55);
    float w = uSway.w; float f = sin(position.y*31. - w*17. + position.x*19.)*.6 + sin(position.y*17. + position.z*23. + w*23.)*.4;
    p += n*f*uWind*.0045*loose; p += R*uSway.xyz*loose*(aMat.w < 64. ? 1. : .3);
  } else if (aMat.x > 4.5 && aMat.x < 5.5) {                   // hair locks
    float t = uv.y*uv.y; p += R*(uSway.xyz*.9 + vec3(sin(uSway.w*21. + position.x*60.), sin(uSway.w*17. + position.z*50.)*.6, sin(uSway.w*19. + aMat.w))*uWind*.0045)*t;
  }
`;
const FPARS = /* glsl */`
in vec4 vL; in vec3 vAx, vAy, vAz; uniform sampler2D uPrint; uniform vec3 uPrintAt[3]; uniform float uWind; uniform vec4 uSway; uniform vec2 uAura;      // uAura: x shell of cold light (wallet), y charge (lightning)
float ridge(float n){ n = 1.-abs(n*2.-1.); return n*n; }
// cloth relief (metres): the crumple between the big folds, creases that run out of the armpit, gathers above the ribbed hem; heavy fleece has no fine wrinkles
float hoodieH(vec3 q){ float ax = abs(q.x)-.200, ay = q.y-1.335, r2 = ax*ax+ay*ay, w = vnoise3(q*13.+1.)*2.6; float pit = (.5+.5*sin(atan(ay,ax)*8.5+w*1.7))*exp(-sq((sqrt(r2)-.075)/.050))*smoothstep(1.43,1.36,q.y);
  float hem = (.5+.5*sin(atan(q.z,q.x)*21.+w*3.))*exp(-sq((q.y-1.005)/.026))*step(abs(q.x),.23);
  return vnoise3(q*vec3(10.,6.5,10.)+3.)*.0070 + ridge(vnoise3(q*vec3(15.,10.,15.)+8.))*.0014 + vnoise3(q*vec3(37.,29.,37.) + vec3(0., uSway.w*6., 0.))*(.0004 + .0008*uWind) + pit*.0040 + hem*.0020; }
float jeansH(vec3 q){ vec3 c = q*vec3(30.,22.,30.) + vec3(vnoise3(q*11.)*2.); return ridge(vnoise3(c))*.0016 + vnoise3(q*vec3(75.,50.,75.)+5.)*.0006; }
// analytic ambient occlusion between the limbs (they move, so it cannot be baked): capsules 0 head 1 trunk | 2 3 right arm 4 5 left arm | 6 7 right leg 8 9 left leg
uniform vec4 uCapA[10], uCapB[10]; uniform float uGround, uFill;
float capOcc(vec3 p, vec3 n, int i){ vec4 a = uCapA[i], b = uCapB[i]; vec3 ba = b.xyz-a.xyz, d = p-a.xyz; float t = saturate(dot(d,ba)/dot(ba,ba)); d -= ba*t; float l2 = dot(d,d), l = sqrt(l2), r = mix(a.w,b.w,t); return saturate(.35-.65*dot(n,d)/l)*min(sq(r)/l2,1.); }
float bodyAO(vec3 p, vec3 n, int reg, float kind, float side){
  float o = 1.; int s = side > 0. ? 0 : 2; bool sleeve = reg == 3 || (reg == 0 && kind > .4 && kind < .6);
  if (sleeve) { float k = smoothstep(.10, .30, distance(p, uCapA[2+s].xyz)); o *= 1.-.85*k*capOcc(p,n,1); o *= 1.-.7*capOcc(p,n,6+s); o *= 1.-.6*k*capOcc(p,n,0); }
  else if (reg == 0) { for (int i=0;i<2;i++) { int j = i*2; float k = smoothstep(.05, .20, distance(p, uCapA[2+j].xyz)); o *= (1.-.75*k*capOcc(p,n,2+j))*(1.-.8*capOcc(p,n,3+j))*(1.-.6*capOcc(p,n,6+j)); } if (kind > .7) o *= 1.-.6*capOcc(p,n,0); }
  else if (reg == 1 || reg == 6 || reg == 7 || reg == 9) { int t = 2-s; vec3 K = uCapB[6+s].xyz; float kk = smoothstep(.07, .24, distance(p,K)); bool th = reg == 1 && distance(p,uCapA[6+s].xyz)*.97 < distance(p,uCapB[7+s].xyz);
    o *= (1.-.8*smoothstep(.10,.30,distance(p,uCapA[6+s].xyz)*step(0.,p.y))*capOcc(p,n,6+t))*(1.-.8*capOcc(p,n,7+t)); o *= 1.-.8*kk*capOcc(p,n, th ? 7+s : 6+s); if (th) o *= 1.-.5*capOcc(p,n,1); }
  float h = max(p.y-uGround, 0.); return o*(1.-.55*(.5-.5*n.y)*exp(-h*4.5)); }
// light bounced inside a crevice takes the colour of the cloth: occlusion darkens saturated colours less, and towards their own hue
vec3 bounce(float ao, vec3 c){ vec3 a = 2.0404*c-.3324, b = -4.7951*c+.6417, d = 2.7552*c+.6903; return max(vec3(ao), ((ao*a+b)*ao+d)*ao)/max(ao,.02); }
vec3 bumpN(vec3 N, vec3 g){ vec3 w = vAx*g.x + vAy*g.y + vAz*g.z; return normalize(N - (w - N*dot(N,w))); }
float line(float d, float w){ float f = fwidth(d)*.75; return 1.-smoothstep(w-f, w+f, abs(d)); }
#define GRAD(F, q, e) (vec3(F(q+vec3(e,0,0)), F(q+vec3(0,e,0)), F(q+vec3(0,0,e))) - F(q))/e
`;
const SURF = /* glsl */`
  int reg = int(vMat.x+.5); vec3 q = vOPos; float px = length(fwidth(q));            // px: metres per pixel
  if (reg == 0) {
    vec3 base = vec3(.645,.186,.047);
    float kind = vSeed; float fold = vL.w*.01;
    float ang = atan(vL.z, vL.y); bool sleeve = kind > .4 && kind < .6;
    float rib = 1.-smoothstep(.049, .052, vL.x);
    float h0 = hoodieH(q); vec3 g = (vec3(hoodieH(q+vec3(.004,0,0)), hoodieH(q+vec3(0,.004,0)), hoodieH(q+vec3(0,0,.004)))-h0)/.004*(1.-rib);
    s.N = bumpN(s.N, g*1.15);
    float per = sleeve ? 44. : 172., rp = ang*per/6.28318*2.;                      // ribbing
    float rfade = 1.-smoothstep(.25, .9, fwidth(rp)); float rv = cos(rp*3.14159);
    vec3 tang = normalize(cross(s.N, vAy)); s.N = normalize(s.N + tang*sin(rp*3.14159)*.45*rib*rfade);
    // brushed pile: tufts of a few millimetres that lie in all directions, bleached a little on the high spots
    float tf = 1.-smoothstep(.0016, .0060, px); vec3 tq = q*vec3(190.,150.,190.); float heather = vnoise3(q*vec3(420.,300.,420.)), blot = vnoise3(q*7.), tuft = vnoise3(tq)*.55+vnoise3(q*vec3(84.,66.,84.)+31.)*.45;
    s.N = normalize(s.N + (vec3(tuft, vnoise3(tq+19.), vnoise3(tq+41.))-.5)*(.16+.44*tf)*(1.-.6*rib));
    vec3 c = base*(.93+.12*blot)*(.94+.12*heather)*(1.+(tuft-.5)*(.16+.30*tf));
    c *= mix(1., .80+.20*rv, rib*rfade); c *= mix(1., .86, rib);
    float relief = clamp((h0-.0046)*150., -.42, .35)*(1.-rib); c = mix(c, c*1.10+.010, smoothstep(.001,.007,fold)*.6); c *= 1.+.10*relief;
    s.ao *= 1.+clamp(fold*84., -.62, .08); s.ao *= 1.+min(relief*.60, .05);          // brushed ridges, dark valleys
    // seams: a soft valley where the cloth is pulled in, a line of thread on both sides of it, puckered cloth beside it
    float sm = line(vL.x-.0525, .0018), us = vUv.x, near = step(fwidth(us), .03); bool body = kind < .3 || sleeve;
    float armV = body ? exp(-sq(us/.0060))*near : 0., armS = body ? line(abs(us)-.0085, .0008)*near : 0.;
    float side = kind < .3 ? exp(-sq((q.z-.004)/.0045))*smoothstep(.10,.13,abs(q.x))*step(q.y, 1.28) : 0.;
    float hs = kind > .8 ? exp(-sq(q.x/.0050))*.8 : 0.; float pk = 0.;
    if (kind < .3 && q.z < -.04 && q.y > .985 && q.y < 1.165) { float pe = abs(q.x)-(.153-smoothstep(1.03,1.14,q.y)*.035); pk = max(exp(-sq(pe/.0050))*smoothstep(1.155,1.140,q.y), exp(-sq((q.y-1.153)/.0045))*step(pe,.0)); }     // edge of the kangaroo pocket
    float sew = max(max(sm, armV), max(max(side, hs), pk)); c *= 1.-.20*sew; c *= 1.-.14*armS; s.ao *= 1.-.34*sew;
    if (q.z < -.05 && q.y > 1.25 && q.y < 1.49) { float t = (1.482-q.y)/.21, d = abs(abs(q.x)-(.033+.012*sin(t*3.))); s.ao *= 1.-.5*smoothstep(.0105,.0030,d); }      // contact shadow of the draw cords
    s.rough = .97; s.sheen = .85;
    // back print: screen ink that has been washed often: cracked across the folds, rubbed thin on their crests, the pile shows through
    // the mark is laid on in one stiff frame that rides on his spine (uPrintAt: centre, right, up; world): the counter-turn of the running trunk would shear it like rubber
    if (kind < .3 && q.z > .03 && abs(q.y-PRINT_Y) < .22) { vec3 dp = vWPos-uPrintAt[0]; vec2 u = vec2(dot(dp, uPrintAt[1]), dot(dp, uPrintAt[2]))/PRINT_S+.5; if (all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))) {
      u += (vec2(vnoise3(q*150.), vnoise3(q*150.+7.))-.5)*.006; float a = texture(uPrint, u, -.4).r; float aw = max(fwidth(a), .08); a = mix(smoothstep(.5-aw*.6, .5+aw*.6, a), a, smoothstep(.7, 1.6, px*512./PRINT_S)); /* re-sharpen only when magnified: far away the mip is the coverage */
      float crack = smoothstep(.86,.97, ridge(vnoise3(q*vec3(38.,66.,38.)+11.)))*(.08+.92*tf)*.62, thin = smoothstep(.50,.80,vnoise3(q*vec3(24.,19.,24.)+5.))*.20, wear = clamp(crack + thin*(.6+.8*tuft) + smoothstep(.0015,.0075,fold)*.18 + .05, 0., .75);
      vec3 ink = vec3(.745,.695,.62)*(.93+.09*heather)*(1.+clamp(fold*34.,-.30,.03))*(1.+.10*relief); c = mix(c, ink, a*(1.-wear)); s.rough = mix(s.rough, .84, a); s.sheen *= 1.-.6*a; } }
    // fibres stand off the outline: seen edge-on the pile catches the light in tufts, and the very last pixel of cloth is ragged
    { float nv = dot(Ng, V), fz = vnoise3(q*vec3(520.,380.,520.)); if (nv < .17 && rib < .5 && fz > .30+nv*3.4) discard; s.sheen *= .55+.9*fz;
      s.emissive += vec3(.62,.44,.34)*pow(1.-saturate(nv), 3.5)*(.5+fz)*envDiff(s.N, zoneAt(vWPos.z))*s.ao*.16; }      // stray fibres scatter without taking on the dye: a pale halo
    if (kind < .7) s.ao *= mix(.74, 1., smoothstep(-.25,.45,normalize(vN).y)); s.albedo = c*vCol.rgb; s.f0 = .028; s.trans = .06; s.transCol = base; s.specOcc = .22; s.N = normalize(s.N + uSunDir*.16);
  } else if (reg == 1) {
    float along = vL.x, th = atan(vL.z, vL.y);                                       // 0 = front of the leg
    vec3 g = GRAD(jeansH, q, .0035); s.N = bumpN(s.N, g);
    float front = smoothstep(.1, 1., cos(th)), seat = smoothstep(.80,.88,q.y)*smoothstep(.04,.09,q.z);
    float knee = exp(-sq((along-.40)/.10))*front, thigh = smoothstep(.45,.60,along)*smoothstep(.88,.72,along)*front;
    float slub = vnoise(vec2(th*46., along*7.))*.6 + vnoise(vec2(th*110., along*16.))*.4;
    float tw = sin((along*1.+th*.06)*2600.); float twf = 1.-smoothstep(.0006,.0022,px);
    float wear = clamp(.10 + .55*thigh + .50*knee + .34*seat + clamp(vL.w*1.5,-.35,.55) + (slub-.5)*.34 + (vnoise3(q*13.)-.5)*.35, 0., 1.);
    vec3 dark = vec3(.020,.041,.066), light = vec3(.120,.200,.275);
    vec3 c = mix(dark, light, wear*wear*.75+wear*.18); c *= 1.+tw*.18*twf; c *= .90+.2*vnoise3(q*vec3(500.,340.,500.));
    float seam = max(line(abs(th)-1.5708, .010*1.), 0.)*step(along, .80); float pk = line(abs(abs(th)-1.5708)-.06, .03)*.5*(.5+.5*sin(along*230.));
    c = mix(c, light*.8, pk*.25); c *= 1.-.45*seam;
    float hemL = line(along-.021, .0008) + line(along-.0245, .0006); vec3 thr = vec3(.42,.20,.06);
    c = mix(c, thr, clamp(hemL,0.,1.)*.75);
    if (vUv.x < .09) { float d = vUv.x; c *= 1.-.40*line(d, .0014); c = mix(c, thr, .8*line(d+.004, .0006)); c = mix(c, light, .12*smoothstep(0.,-.01,d)); }
    s.ao *= 1.+clamp(vL.w*.60, -.45, .05); s.albedo = c*vCol.rgb; s.rough = .86; s.sheen = .30; s.f0 = .035; s.specOcc = .6;
  } else if (reg == 2 || reg == 3) {
    vec3 c = vec3(.68,.385,.255); float n1 = vnoise3(q*85.), n2 = vnoise3(q*330.);
    c *= .93+.10*n1+.06*n2; float red = 0., eyeM = 0.;
    if (reg == 2) { vec3 h = vec3(vL.x, vL.y, vL.z); float f = smoothstep(-.03,-.06,h.z);
      red = .6*exp(-dot((h-vec3(0.,.056,-.105))*42.,(h-vec3(0.,.056,-.105))*42.)) + .10*exp(-dot((vec3(abs(h.x),h.yz)-vec3(.048,.048,-.066))*30.,(vec3(abs(h.x),h.yz)-vec3(.048,.048,-.066))*30.)) + vUv.x*.30;
      float beard = f*smoothstep(.05,.02,h.y)*smoothstep(-.09,-.03,h.y); c = mix(c, vec3(.27,.17,.125), beard*.16*(.6+.8*n2));
      float lip = f*smoothstep(.0115,.0075,abs(h.y-.0220))*smoothstep(.026,.019,abs(h.x)); c = mix(c, vec3(.50,.215,.165), lip*.6); s.rough = .5;
      float bx = abs(h.x)-.0305; float brow = f*smoothstep(.0044,.0018,abs(h.y-.1085+bx*bx*11.-bx*.06))*smoothstep(.022,.013,abs(bx)); c = mix(c, vec3(.075,.040,.024), brow*(.55+.35*n2));
      float ey = h.y-.0858-bx*.06, al = 1.-sq(bx/.0138); float up = .0050*al, dn = -.0036*al;            // painted eyes: almond, iris, lid shadow
      float eye = f*step(0.,al)*smoothstep(-.0004,.0004,up-ey)*smoothstep(-.0004,.0004,ey-dn); float ir = length(vec2(h.x-sign(h.x)*.0300, ey-.0010));
      vec3 ec = mix(vec3(.50,.47,.44), vec3(.085,.048,.024), smoothstep(.0050,.0044,ir)); ec = mix(ec, vec3(.006), smoothstep(.0023,.0018,ir)); ec *= mix(.35, 1., smoothstep(.0,.0032,up-ey)); 
      float lid = f*step(0.,al+.12)*(smoothstep(.0013,.0004,abs(ey-up-.0003))*.85 + smoothstep(.0009,.0003,abs(ey-dn))*.25 + smoothstep(.0010,.0003,abs(ey-up*1.1-.0034))*.35); c = mix(c, vec3(.075,.038,.026), clamp(lid,0.,1.)); c = mix(c, ec, eye); eyeM = eye;
      float nape = smoothstep(.045,.0,h.y)*smoothstep(.01,.05,h.z)*smoothstep(-.035,.012,h.y); c = mix(c, vec3(.10,.055,.032), nape*.42*(.4+vnoise3(q*vec3(600.,120.,600.))));
    } else { red = vL.x*.40; c = mix(c, vec3(.68,.43,.33), vL.y*.6); }
    c = mix(c, c*vec3(1.06,.76,.68), clamp(red,0.,1.));
    s.N = normalize(s.N + (vec3(n2, vnoise3(q*330.+7.), vnoise3(q*330.+19.))-.5)*.10);
    s.albedo = c*vCol.rgb; s.rough = .52; s.f0 = .032; s.N = normalize(s.N + uSunDir*.12); s.trans = reg == 3 ? .02 : .05; s.transCol = vec3(.62,.20,.10); s.sheen = .10; s.specOcc = .8; if (eyeM > 0.) { s.rough = mix(s.rough, .12, eyeM); s.trans *= 1.-eyeM; }
  } else if (reg == 4 || reg == 5) {
    vec3 T; float str, tip = 0.;
    if (reg == 4) { T = normalize(vL.xyz); vec3 a = normalize(cross(T, vec3(.31,.2,.93))), b = cross(T, a); vec3 k = vec3(dot(q,a)*300., dot(q,b)*300., dot(q,T)*22.) + vnoise3(q*60.)*2.; str = vnoise3(k)*.40+vnoise3(k*vec3(.34,.34,.7)+9.)*.60; str = clamp((str-.5)*1.6+.5, 0., 1.); tip = .30; }
    else { T = normalize(vL.xyz); str = fract(vSeed*7.13); tip = vUv.y; str = mix(str, .5+.5*vUv.x, .35); }
    vec3 Tw = normalize(vAx*T.x + vAy*T.y + vAz*T.z);
    vec3 side = normalize(cross(Tw, s.N)); s.N = normalize(s.N + side*(str-.5)*1.5 + Tw*(str-.5)*.5);
    vec3 dk = vec3(.105,.047,.021), lt = vec3(.50,.280,.140);
    s.albedo = mix(dk*.8, lt, clamp(tip*.60+(str-.38)*.95, 0., 1.))*vCol.rgb*1.05;
    s.rough = .62; s.f0 = .035; s.trans = .12*tip; s.transCol = vec3(.5,.26,.10); s.sheen = .35; s.specOcc = .22; if (reg == 4) s.albedo = mix(s.albedo, vec3(.30,.17,.11), (1.-vUv.y)*.35);
  } else if (reg == 6) {
    vec3 h = vL.xyz; float v = vUv.y; float zf = h.z;                                 // foot space: x lateral+, y up from the ankle, z back+
    vec3 white = vec3(.86,.855,.84), grey = vec3(.24,.245,.255), or = vec3(.90,.25,.02), blk = vec3(.035,.036,.04);
    vec3 c = white; s.rough = .58; float side = abs(h.x);
    if (v < 1.5) {
      float heel = smoothstep(.042,.046, zf+(h.y+.06)*.45); c = mix(c, vec3(.66,.66,.67), heel);
      float tab = smoothstep(.0105,.0090, side)*smoothstep(.055,.061,zf)*smoothstep(-.030,-.026,h.y); c = mix(c, or, tab);
      float toeCap = smoothstep(-.150,-.154, zf-(h.y+.08)*.6); float mesh = 1.-toeCap;
      float dots = .5+.5*sin(h.z*1300.)*sin(h.y*1300.+h.x*900.); c *= 1.-.18*dots*mesh*(1.-heel)*(1.-smoothstep(.0008,.0025,px));
      float sw = h.y+.052 - (zf+.075)*.55; float band = smoothstep(.0085,.0070,abs(sw))*smoothstep(-.112,-.100,zf)*smoothstep(.034,.026,zf)*smoothstep(.018,.024,side); c = mix(c, or, band);
      float b2 = smoothstep(.0045,.0035,abs(sw+.017))*smoothstep(-.112,-.100,zf)*smoothstep(.034,.026,zf)*smoothstep(.018,.024,side); c = mix(c, grey, b2);
      c = mix(c, grey*.9, smoothstep(.93,.97,v)*step(-.05,zf));
      float st1 = line(zf+(h.y+.06)*.45-.044, .0009) + line(zf-(h.y+.08)*.6+.152, .0009); c *= 1.-.45*clamp(st1,0.,1.);
      float dirt = smoothstep(-.070,-.095,h.y)*(.25+.5*vnoise3(q*60.)); c *= 1.-.28*dirt; }
    else c = mix(grey, white, .25);
    s.albedo = c*vCol.rgb; s.f0 = .04; s.sheen = .1;
  } else if (reg == 7) {
    vec3 h = vL.xyz; float t = vL.w; vec3 c; float bottom = 1.-smoothstep(.9, 1.4, t);
    vec3 mid = vec3(.84,.835,.815); mid *= 1.-.12*smoothstep(.4,.6,vnoise3(q*90.)); mid = mix(mid, vec3(.90,.25,.02), smoothstep(.034,.036,h.z)*smoothstep(1.6,1.75,t)*smoothstep(-.083,-.086,h.y)*.9);
    // outsole: herringbone lugs, flex grooves, orange heel strike pad
    vec3 oc = vec3(.030,.031,.034); float zig = abs(fract(h.x*42.)-.5)*.018; float lug = smoothstep(.15,.45,abs(fract((h.z+zig)*78.)-.5)*2.); float flex = max(line(h.z+.150,.0025), max(line(h.z+.118,.0025), line(h.z+.086,.0025)));
    float arch = smoothstep(.030,.012,h.z)*smoothstep(-.062,-.044,h.z)*smoothstep(.030,.018,abs(h.x-.004)); float down = smoothstep(-.35,-.8, dot(normalize(vN), normalize(vAy)));
    oc = mix(oc*(.45+.85*lug), vec3(.60,.17,.02)*(.55+.5*lug), smoothstep(.046,.050,h.z)); oc = mix(oc, vec3(.20,.20,.205), arch); oc *= 1.-.6*flex; oc = mix(oc, vec3(.17,.155,.14), .28*vnoise3(q*55.));
    c = mix(mid, oc, bottom); s.N = normalize(s.N + vAz*(lug-.5)*.35*down);
    s.albedo = c*vCol.rgb; s.rough = mix(.55, .78, bottom); s.f0 = .04;
  } else if (reg == 8) { s.albedo = vec3(.80,.79,.77)*vCol.rgb; s.rough = .8; s.sheen = .2; }
  else if (reg == 9) { float r = .5+.5*sin(atan(vL.x, vL.z+.0)*90.); s.albedo = mix(vec3(.62,.61,.59), vec3(.80,.24,.03), line(vL.y-.050,.004)+line(vL.y-.036,.002))*(.85+.15*r); s.rough = .9; s.sheen = .3; }
  else if (reg == 10) { s.albedo = vec3(.80,.78,.74); s.rough = .8; }
  else { float r = length(vL.xy); vec3 c = vec3(.70,.67,.64); c = mix(c, vec3(.075,.040,.020), smoothstep(.0060,.0054,r)); c = mix(c, vec3(.004), smoothstep(.0028,.0023,r)); s.albedo = c*.8; s.rough = .12; s.coat = .6; }
  s.ao *= bodyAO(vWPos, Ng, reg, vSeed, q.x); s.albedo *= bounce(s.ao, s.albedo);
  // character fill: he is always seen from his shaded side, so a soft light from above the camera (taken from the zone's own irradiance) lifts him off the roof
  { ZoneInfo zi = zoneAt(vWPos.z); vec3 K = normalize(V*.55 + vec3(-.30,1.,0.)); float k = saturate(dot(s.N,K)*.8+.2); bool ind = zi.indoorW > 0.; if (ind) s.albedo *= .64; s.emissive += s.albedo*envDiff(K, zi)*s.ao*s.ao*k*k*k*uFill*(ind ? .15 : 1.); }   // indoors the lamps hang above him and the exposure opens up
  // powers: a thin rim that wanders over him, strong enough to be seen in daylight, never over the face of the cloth
  if (uAura.x+uAura.y > .002) { float nv = saturate(dot(Ng, V)), e = sq(1.-nv); e *= e*(.35+.65*(1.-nv)); float band = .62+.38*sin(q.y*9.-uSway.w*5.2+vnoise3(q*5.)*4.), fl = .55+.45*sin(uSway.w*47.+q.y*31.); s.emissive += e*(vec3(.16,.95,2.6)*uAura.x*band + vec3(1.5,1.25,2.6)*uAura.y*fl*smoothstep(1.1,.0,q.y)); }
`.replace(/PRINT_Y/g, PRINT.y.toFixed(4)).replace(/PRINT_S/g, (PRINT.h / .70 / 1.0).toFixed(4));

export function runnerMaterial(ctx, skeleton) {
  const u = { uPrint: { value: printTexture() }, uPrevBones: { value: skeleton.prev }, uWind: { value: 0 }, uSway: { value: new THREE.Vector4() }, uGround: { value: 0 }, uFill: { value: .95 }, uAura: { value: new THREE.Vector2() }, uPrintAt: { value: [new THREE.Vector3(), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)] }, uCapA: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, uCapB: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) },
    uFoldT: { value: new THREE.Vector4() }, uFoldA: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uFoldL: { value: [new THREE.Vector4(), new THREE.Vector4()] } };
  return ctx.mats.make({ name: 'runner', uniforms: u, vertexPars: VPARS, vertexDeform: VDEF, fragmentPars: FPARS, surf: SURF });
}
