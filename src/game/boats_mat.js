// ---------------------------------------------------------------------------
// Boat material: the uber-material plus boat-only surfaces (ids >= 60), driven by a per-instance payload
//   vInst = (kind 0..5 + 8 * name 0..9, flags 1: turned round (bow towards the runner) | 2: first hull of a chain | 4: last one | 8: rides on the water (hulls; coins must not carry it), seed 0..1, block number)
// Kinds: 0 屋形船 guest boat | 1 俵船 rice-bale freighter | 2 蔵船 floating storehouse | 3 御座船 state barge | 4 炭船 charcoal boat | 5 花火船 fireworks boat
// One program for every hull / coin instance, one (non-instanced) for the obstacles and pickups.
//   * looks: 0 oiled cedar or (seed > .6) soft brown cypress bark | 1 woven mats | 2 old copper or (seed > .52) diagonal clay tiles with white joints | 3 lacquer | 4 tarred boards | 5 pale cypress
//   * TS.ROOF + kind : the whole running surface, drawn in boat space (planks, woven bamboo, copper sheet, lacquer), box filtered, so that every distance shows the same roof
//   * every boat surface: wet band at the waterline, warm light of the lantern row under the eaves, and the season that lies on top of it:
//     cherry petals in spring, maple leaves in the gorge, snow in the castle town, rain-wet boards at night. The place on the ring decides (season()).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { registerSign, signUV, bitcoinB } from '../world/signs.js';
import { G } from '../gfx/uniforms.js';
import { makeRng } from '../util.js';

export const TS = { ROOF: 60, NAME: 66, PLATE: 67, INK: 68, LANT: 69, EMBER: 70, COIN: 71, COIN_FACE: 72, CLOTH: 73, ARC: 74, LID: 75 };
export const KINDS = 6, NAMES = ['創世丸', '半減丸', '稲妻丸', '不眠丸', '正直丸', '鍵守丸', '採掘丸', '二十一万丸', '検証丸', '千里丸'];

// --- artwork. Everything here is a MASK (white = ink): the shader brings the colours of the boat -------------------------------------------------
const CW = 384, CH = 96;
// brush lettering, spread over the board like a signwriter does it: every character gets its own square
export function letters(c, text, x, y, w, h, font = 'Fude', k = 1) { const t = [...text], s = Math.min(h, w / t.length * 1.04) * k, p = (w - s * .1) / t.length; c.font = `${s}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; t.forEach((q, i) => c.fillText(q, x + (i + .5) * p + s * .05, y + h / 2 + s * .03)); }
registerSign('bt-names', CW * 2, CH * 5, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; NAMES.forEach((n, i) => { const x = (i & 1) * CW, y = (i >> 1) * CH; letters(c, n, x + (n.length > 4 ? 12 : 34), y + 3, CW - (n.length > 4 ? 24 : 68), CH - 6); }); });
registerSign('bt-dig', 720, 64, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; [...'〇一二三四五六七八九第塊'].forEach((q, i) => letters(c, q, i * 60, 4, 60, 56, 'Mincho', .92)); });
// lantern writing and cloth motifs, 8 fields: ₿ 祭 冷 key 炭 lightning 花 船
registerSign('bt-ink', 512, 256, (c, w, h) => {
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = '#fff'; const at = i => [(i & 3) * 128 + 64, (i >> 2) * 128 + 64], put = (i, t) => { const [x, y] = at(i); letters(c, t, x - 56, y - 56, 112, 112, 'Fude', .98); };
  bitcoinB(c, ...at(0), 76); put(1, '祭'); put(2, '冷'); put(4, '炭'); put(6, '花'); put(7, '船');
  { const [x, y] = at(3); c.lineWidth = 11; c.beginPath(); c.arc(x, y - 26, 20, 0, 7); c.stroke(); c.fillRect(x - 6, y - 6, 12, 56); c.fillRect(x + 4, y + 18, 20, 10); c.fillRect(x + 4, y + 36, 26, 10); }                       // a key: the crest of the key keepers
  { const [x, y] = at(5); c.beginPath(); for (const [a, b] of [[14, -54], [-34, 8], [-4, 8], [-16, 54], [34, -10], [4, -10]]) c.lineTo(x + a, y + b); c.fill(); }
});
// relief of the koban for the far model: r = height (white = raised)
registerSign('bt-koban', 192, 288, (c, w, h) => {
  const r = makeRng(3), cx = w / 2, cy = h / 2; c.fillStyle = '#7a7a7a'; c.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 6.5) for (let x = 0; x < w;) { const l = r.range(16, 44); c.fillStyle = r.chance(.5) ? '#a8a8a8' : '#5c5c5c'; c.fillRect(x, y + r.range(-1, 1), l, 2.6); x += l + r.range(2, 8); }
  c.strokeStyle = '#fff'; c.lineWidth = 13; c.beginPath(); c.ellipse(cx, cy, cx - 8, cy - 8, 0, 0, 7); c.stroke(); c.fillStyle = '#262626'; c.beginPath(); c.arc(cx, cy, 62, 0, 7); c.fill(); c.strokeStyle = '#d8d8d8'; c.lineWidth = 5; c.stroke(); c.fillStyle = '#fff'; bitcoinB(c, cx, cy, 82, .1);
  for (const s of [-1, 1]) { c.fillStyle = '#2a2a2a'; c.beginPath(); c.arc(cx, cy + s * 98, 17, 0, 7); c.fill(); c.strokeStyle = '#e0e0e0'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#eee'; c.fillRect(cx - 6, cy + s * 98 - 6, 12, 12); }
});

// ---------------------------------------------------------------------------
const PARS = /* glsl */`
uniform vec4 uNames, uDigT, uInk, uCoinT; uniform float uLampB;
#define COIN_GAIN .80
vec4 atl(vec4 r, vec2 p, vec2 dx, vec2 dy){ vec2 s = r.zw-r.xy; return textureGrad(uSignTex, r.xy+s*clamp(p,0.,1.), dx*s, dy*s); }
// what lies on the boats at this place of the ring: x cherry petals, y maple leaves, z snow, w rain
vec4 season(){ float S = mod(-vWPos.z, uLoop); return vec4(1.-smoothstep(345.,400.,S)+smoothstep(2030.,2040.,S), smoothstep(1058.,1080.,S)*(1.-smoothstep(1490.,1512.,S)), smoothstep(1488.,1535.,S)*(1.-smoothstep(1792.,1836.,S)), smoothstep(1800.,1850.,S)*(1.-smoothstep(2022.,2040.,S))); }
// one scatter of small flat things in cells of c metres; k = share of cells that hold one. rgb = random numbers of the hit, a = coverage. star: 0 petal, 1 maple leaf
vec4 scatter(vec2 p, float c, float k, float r, float pw, float star){
  vec2 i = floor(p/c); vec3 h = hash32(i+.37); vec2 f = p-(i+.5+(h.xy-.5)*.55)*c; float g = h.x*47., q = r*(.75+.5*h.y); f = mat2(cos(g),sin(g),-sin(g),cos(g))*f;
  float d; if (star > .5) { float l = length(f), an = atan(f.x,-f.y); d = l-q*(.34+.66*pow(abs(cos(an*2.5)),1.6)*(.62+.38*cos(an*.5)))-.002; } else { f.y *= 1.5; f.y += abs(f.x)*.55; d = length(f)-q; }
  float near = saturate(1.6-pw/(2.*r)), a = mix(.8*r*r*1.9/(c*c), 1.-smoothstep(-pw*.6,pw*.6,d), near)*step(h.z,k); if (near < .01) a = k*.8*r*r*1.9/(c*c); return vec4(h.yx, fract(h.z*71.), a); }
// the season on a surface that looks up. p: metres in boat space, open 0..1: how much lies here (edges gather it, feet wear it away)
void litter(inout Surf s, vec4 se, vec2 p, float up, float open, float pw, float dist){
  if (up < .35) return; float cl = vnoise(p*1.7)*.6+vnoise(p*4.3+9.)*.4;
  if (se.x > .01 && dist < 160.) { float k = se.x*saturate(open*(1.6*cl-.35)); vec4 a = scatter(p, .062, k, .0125, pw, 0.), b = scatter(p*mat2(.8,.6,-.6,.8)+3.1, .083, k*.8, .0135, pw, 0.); vec4 c = a.a > b.a ? a : b; s.albedo = mix(s.albedo, mix(vec3(.80,.52,.56),vec3(.90,.76,.76),c.x), c.a*up); s.rough = mix(s.rough,.55,c.a); s.metal *= 1.-c.a; s.coat *= 1.-c.a; s.N = normalize(mix(s.N, s.Ng, c.a*.8)); }
  if (se.y > .01 && dist < 200.) { float k = se.y*saturate(open*(1.5*cl-.42)); vec4 a = scatter(p, .19, k, .052, pw, 1.), b = scatter(p*mat2(.6,.8,-.8,.6)+7.7, .26, k*.9, .060, pw, 1.); vec4 c = a.a > b.a ? a : b; vec3 col = c.x < .55 ? vec3(.46,.035,.012) : c.x < .82 ? vec3(.62,.15,.014) : vec3(.66,.36,.035); s.albedo = mix(s.albedo, col*(.55+.7*c.y), c.a*up); s.rough = mix(s.rough,.5,c.a); s.metal *= 1.-c.a; s.coat *= 1.-c.a; }
  if (se.z > .01) { float n = vnoise(p*2.1)*.5+vnoise(p*6.7+4.)*.3+vnoise(p*23.)*.2, k = smoothstep(.62-.12, .62+.16, n*.55+open*.75*se.z)*se.z*smoothstep(.35,.75,up); s.albedo = mix(s.albedo, vec3(.80,.84,.90)*(.86+.14*n), k); s.rough = mix(s.rough,.82,k); s.metal *= 1.-k; s.coat *= 1.-k; s.ao = mix(s.ao, 1., k*.5); s.emissive *= 1.-k*.6; float e = .04; vec2 g = vec2(vnoise((p+vec2(e,0.))*5.)-vnoise(p*5.), vnoise((p+vec2(0.,e))*5.)-vnoise(p*5.)); s.N = normalize(mix(s.N, normalize(vec3(-g.x*1.3,1.,g.y*1.3)), k*.8)); }
  if (se.w > .01) { float w = se.w*(.55+.45*smoothstep(.35,.62,cl)); s.albedo *= 1.-.45*w*(1.-s.metal); s.rough = mix(s.rough, .10+.10*cl, w*.86); s.f0 = mix(s.f0,.045,w); s.N = normalize(mix(s.N, s.Ng, w*.65)); s.coat = max(s.coat, .6*w); }
}
// row of paper lanterns under the eaves of each kind: distance between two of them, height, strength, |x|; and the colour of their light. boats_hull.js hangs the lanterns at the same places
const vec4 LROW[6] = vec4[6](${'%ROW%'}); const vec3 LCOL[6] = vec3[6](${'%COL%'});
vec3 lanternLight(int k, vec3 N, float rs){
  vec4 L = LROW[k]; if (L.z <= 0.) return vec3(0.); vec3 o = vOPos; float sx = o.x < 0. ? -1. : 1., u = -o.z, f = (fract(u/L.x)-.5)*L.x; vec3 n = N*vec3(rs*sx,1.,rs), d = vec3(L.w-abs(o.x), L.y-o.y, f), e = vec3(d.xy, f-(f > 0. ? 1. : -1.)*L.x);
  float a = dot(d,d), b = dot(e,e); float E = saturate(dot(n,d)/sqrt(a+.001)*.8+.2)/(a+.05)+saturate(dot(n,e)/sqrt(b+.001)*.8+.2)/(b+.05);   // the pair at bow and stern, beside the name boards
  vec3 q = vec3(1.14-abs(o.x), 3.22-o.y, 0.); float z0 = u-.16, z1 = u-17.04; q.z = abs(z0) < abs(z1) ? z0 : z1; float c = dot(q,q); if (c < 9.) E += saturate(dot(n,q)/sqrt(c+.001)*.75+.25)/(c+.10)*1.5*(1.-c/9.);
  return LCOL[k]*L.z*E*uLampB; }
`;
// ---- the running surface, in boat space: x across, u along the hull (0 = stern) -----------------------------------------------------------------------------------
const ROOF = /* glsl */`
struct Plank { vec3 h; vec2 f, sz; float seam, near; };          // random numbers, place inside (m; x along the grain), size, coverage of the dark joint
Plank planks(vec2 p, float w, float l, float sd, vec2 pw){ Plank k; float r = floor(p.y/w), o = hash11(r*3.17+sd*61.)*l; float j = floor((p.x+o)/l); k.sz = vec2(l,w); k.f = vec2(p.x+o-j*l, p.y-r*w); k.h = hash32(vec2(r+sd*97.,j*7.3+3.1));
  k.seam = saturate(covP(p.y,w,-.0058,.0058,pw.y)+cov(k.f.x,-.004,.005,pw.x)+cov(k.f.x-l,-.005,.004,pw.x)); k.near = saturate(1.5-pw.y/.03); return k; }
float dots(vec2 d, float r, float w){ return 1.-smoothstep(r-w*.5, r+w*.5, length(d)); }
// what a mirror lying on a roof sees overhead. The probes are far too soft for it: clouds in one flat layer, drawn out along the canal, small and pale towards the horizon. e: colour of the light from above
vec3 skyMir(vec3 R, vec3 e){ float y = max(R.y,.02)+.10; vec2 p = R.xz/y+vec2(uTime*.010,0.); float c = vnoise(p*vec2(.95,.60)+3.)*.52+vnoise(p*vec2(2.3,1.45)+11.)*.30+vnoise(p*vec2(5.9,3.7)+5.)*.18, cl = smoothstep(.40,.64,c)*(.65+.7*vnoise(p*vec2(1.7,1.1)+31.)); return mix(mix(e,vec3(luma(e)),.45)*(.16+1.1*exp(-R.y*4.5)), mix(e,vec3(luma(e)),.7)*3.3, cl*smoothstep(.0,.12,R.y)); }
void roofSurf(inout Surf s, int t, float seed, vec3 V, vec3 Ng, vec3 dpx, vec3 dpy, float dist, vec4 se, float rs){
  float x = vOPos.x, u = -vOPos.z, a = abs(x); vec2 pw = max(vec2(abs(dpx.x)+abs(dpy.x), abs(dpx.z)+abs(dpy.z)), vec2(1e-4)); float pm = max(pw.x,pw.y*.6);
  float feet = exp(-sq(x/.62))*(.6+.4*vnoise(vec2(x*2.+seed*9.,u*.35))), cl = vnoise(vec2(x*.9+seed*31.,u*.45))*.6+vnoise(vec2(x*2.7,u*1.3+seed*17.))*.4, edge = smoothstep(1.05,1.46,a), wet = smoothstep(.60,.74,cl)*(1.-feet);
  // how wet the place is, how much moss it allows: by S
  float Sm = mod(-vWPos.z,uLoop); vec2 mwt = vec2(.42,1.); mwt = mix(mwt, vec2(.20,.5), smoothstep(350.,400.,Sm)); mwt = mix(mwt, vec2(.46,1.4), smoothstep(670.,700.,Sm)); mwt = mix(mwt, vec2(.40,.5), smoothstep(800.,830.,Sm)); mwt = mix(mwt, vec2(.50,1.), smoothstep(1058.,1080.,Sm)); mwt = mix(mwt, vec2(.44,.0), smoothstep(1488.,1535.,Sm)); mwt = mix(mwt, vec2(.55,.0), smoothstep(1800.,1840.,Sm));
  vec3 alb; float rough, metal = 0., coat = 0., ao = 1., ns = .55; vec3 N = Ng;
  if (t == 0 || t == 4 || t == 5) {                    // planks: 0 oiled red cedar lengthwise, 4 tarred boards and 5 pale cypress across
    bool lng = t == 0; Plank k; if (lng) k = planks(vec2(u,x+1.525), .1907, 4.3, seed, pw.yx); else k = planks(vec2(x+1.6+.9*hash11(floor(u/.2389)+seed*7.),u), .2389, 5.2, seed, pw.xy);
    vec2 g = vec2(k.f.x+k.h.x*13., k.f.y+k.h.y*5.); surfLib(s, 3, g, .8); N = normalize(mix(Ng, s.N, saturate(1.3-dist*.03))); float lum = saturate(luma(s.albedo)*3.2);
    vec3 c0 = t == 0 ? mix(vec3(.175,.070,.028), vec3(.33,.165,.075), k.h.z) : t == 4 ? mix(vec3(.018,.016,.015), vec3(.050,.043,.037), k.h.z*k.h.z) : mix(vec3(.38,.25,.14), vec3(.52,.38,.23), k.h.z);
    vec3 grey = t == 4 ? vec3(.12,.112,.105) : vec3(.36,.32,.275); alb = c0*mix(.62,1.32,lum)*(.86+.28*k.h.x); alb = mix(alb, grey*mix(.7,1.2,lum), (t == 0 ? .06 : .12)+.30*feet*(t == 4 ? .8 : t == 0 ? .35 : .6)+(t == 0 ? .12 : .20)*smoothstep(.4,.7,cl)); alb *= 1.-.30*edge*(1.-.5*cl);
    rough = s.rough*.45+(t == 4 ? .26 : .30)+.14*cl-.10*feet; float cup = (k.f.y/k.sz.y-.5); vec3 cv = lng ? vec3(cup,0.,0.) : vec3(0.,0.,cup); N = normalize(N+cv*.16*k.near+vec3(k.h.x-.5,0.,k.h.y-.5)*.022*saturate(1.6-dist*.02));
    vec2 q = vec2(min(k.f.x,k.sz.x-k.f.x)-.055, abs(k.f.y-k.sz.y*.5)-k.sz.y*.27); float nl = dots(q,.0062,pm)*saturate(1.6-pm/.010); alb = mix(alb, t == 4 ? vec3(.05,.03,.02) : vec3(.045,.028,.018), nl*.85);
    if (!lng) { vec2 q2 = vec2(abs(a-.62)-.02, abs(k.f.y-k.sz.y*.5)-.05); float n2 = dots(q2,.0062,pm)*saturate(1.6-pm/.010); alb *= 1.-.7*n2; }
    // what makes boards real: each one has its own age (now and then a new one), edges worn round and pale, checks that open along the grain, a knot here and there, rust that runs from the nails, butt ends that drink water and go dark
    { float g1 = lng ? u : x, c1 = k.f.y/k.sz.y-.5, el = k.sz.y*.5-abs(c1)*k.sz.y, eb = min(k.f.x,k.sz.x-k.f.x), r7 = fract(k.h.x*7.31+k.h.z*3.7), fk = saturate(1.6-pm/.006), kn = saturate(1.6-pm/.012);
      alb *= mix(.50,1.34,r7); if (r7 > .93) alb = mix(alb, (t == 4 ? vec3(.115,.085,.060) : vec3(.42,.285,.165))*mix(.75,1.15,lum), .72); else if (r7 < .10) alb *= vec3(.60,.62,.66);
      float ck = vnoise(vec2(g1*1.3+k.h.y*31., c1*k.sz.y*150.+k.h.x*57.)), chk = smoothstep(.80,.86,ck)*fk; alb *= 1.-.80*chk; ao *= 1.-.4*chk; float st = vnoise(vec2(g1*2.1+k.h.x*19., c1*k.sz.y*61.)); alb *= mix(1., .74+.52*st, .8);
      vec2 kc = vec2((fract(g1*.55+k.h.z*5.)-.5)/.55, (c1-(k.h.x-.5)*.55)*k.sz.y); float ko = step(.62,fract(k.h.y*9.+floor(g1*.55+k.h.z*5.)*.37)), kr = length(kc*vec2(.55,1.))/.017; alb *= mix(1., mix(.30,1.,smoothstep(.55,1.25,kr))*(1.-.22*(.5+.5*sin(kr*9.))*(1.-smoothstep(1.,3.2,kr))), ko*kn);
      float dr = min(k.f.x,k.sz.x-k.f.x)-.055, rust = exp(-sq(q.y/.0075))*smoothstep(.0,.015,dr)*(1.-smoothstep(.03,.22,dr))*(.35+.65*st)*saturate(1.6-pm/.010); alb = mix(alb, vec3(.085,.034,.014), rust*(t == 4 ? .35 : .55));
      alb *= mix(.55,1.,smoothstep(.0,.055,eb+(st-.5)*.03)); float rnd = (1.-smoothstep(.004,.016,el))*kn; alb = mix(alb, alb*1.45+vec3(.012), rnd*.55*(.4+.6*cl)); vec3 ea = (lng ? vec3(1.,0.,0.) : vec3(0.,0.,-1.))*(c1 > 0. ? 1. : -1.); N = normalize(N+ea*rnd*.42); rough = mix(rough, rough+.10*(st-.5), .8); }
    alb *= 1.-.92*k.seam; ao *= 1.-.75*k.seam; rough = mix(rough,.85,k.seam);
  } else if (t == 1) {                                 // ajiro: mats woven from split bamboo in a two-over-two twill, 1.5 x .9 m, bound with dark cloth, held down by bamboo battens (geometry)
    vec2 m = vec2(x+1.525, u), c = vec2(1.525,.90), i = floor(m/c), f = m-i*c; vec3 h = hash32(i+seed*50.); const float W = .047; vec2 g = m/W, j = floor(g), fr = g-j; bool warp = mod(j.x+j.y,4.) < 1.5; float ac = warp ? fr.x : fr.y, al = warp ? fr.y : fr.x, id_ = warp ? j.x : j.y+371.; float nr = saturate(1.7-pm/(W*.42));
    float e2 = warp ? mod(j.x+j.y,4.) : mod(j.x+j.y-2.,4.), lng = (warp ? (e2 < .5 ? al : al+1.) : (e2 < .5 ? al : al+1.))*.5; float gapS = smoothstep(.0,.10,ac)*(1.-smoothstep(.90,1.,ac)), dive = smoothstep(.0,.16,lng)*(1.-smoothstep(.84,1.,lng)); surfLib(s, 29, vec2(warp ? m.y : m.x, ac*.05+hash11(id_)*3.), .5); float lum = saturate(luma(s.albedo)*1.9);
    vec3 c0 = mix(vec3(.300,.215,.115), vec3(.500,.385,.215), h.z); c0 = mix(c0, vec3(.205,.180,.140), .75*step(.80,h.x)+.35*step(h.y,.22)); { float sn = vnoise(vec2(x*2.3+h.x*9.,u*1.7+h.y*9.))*.6+vnoise(vec2(x*7.1,u*6.3))*.4; c0 *= mix(.58,1.10,smoothstep(.28,.62,sn)); }      // every mat has its own age, rain has left rings and dark places
     alb = c0*(.72+.5*mix(.5,hash11(id_*1.7+seed*9.),max(nr,.35)))*mix(.75,1.15,lum); alb *= mix(vec3(1.), vec3(1.10,1.04,.92), warp ? nr : 0.); alb *= mix(1.,mix(.32,1.,gapS)*mix(.55,1.,dive),nr); ao *= mix(.92,mix(.6,1.,gapS*dive),nr);
    N = normalize(Ng+((warp ? vec3(1.,0.,0.) : vec3(0.,0.,-1.))*(ac-.5)*.55+(warp ? vec3(0.,0.,-1.) : vec3(1.,0.,0.))*(lng-.5)*.34)*nr); alb = mix(alb, vec3(.30,.25,.17)*(.8+.4*lum), .30*smoothstep(.4,.8,cl)+.12*feet); rough = .46+.14*cl-.08*feet;
    float bd = max(1.-cov(f.x,.028,c.x-.028,pw.x), 1.-cov(f.y,.020,c.y-.020,pw.y)), gp = max(1.-cov(f.x,.005,c.x-.005,pw.x), 1.-cov(f.y,.005,c.y-.005,pw.y)); { float wn = vnoise(vec2(x*13.+seed*5.,u*13.)); alb = mix(alb, mix(vec3(.030,.034,.044), vec3(.115,.100,.082), smoothstep(.45,.75,wn+.25*feet))*(.7+.6*h.y), bd*.88); } rough = mix(rough,.9,bd); N = normalize(mix(N,Ng,bd)); alb *= 1.-.8*gp; ao *= 1.-.6*gp;
  } else if (t == 2) {                                 // old copper roof (dobanbuki): long narrow sheets folded together, brown gone green evenly over a hundred years. Rain has drawn fine streaks down it, feet keep a brown path
    vec2 c = vec2(.4357,2.866); float col_ = floor((x+1.525)/c.x); vec2 m = vec2(x+1.525, u+.955*mod(col_,3.)); vec2 i = floor(m/c), f = m-i*c; vec3 h = hash32(i+seed*50.);
    float st1 = vnoise(vec2(x*52.+seed*90.,u*.55)), st2 = vnoise(vec2(x*19.+seed*30.,u*.28+7.)), st3 = vnoise(vec2(x*130.,u*1.4)), nr = saturate(1.6-pm/.02), str = mix(.5,st1,nr)*.42+st2*.38+mix(.5,st3,saturate(1.6-pm/.008))*.20, grn = vnoise(m*24.)*.6+vnoise(m*61.)*.4;
    float run_ = vnoise(vec2(x*37.+seed*11.,u*.21)), gr = saturate(.60+(str-.5)*1.15+(h.z-.5)*.34+(cl-.5)*.40+.20*edge-.38*feet-.30*smoothstep(.62,.80,run_)*nr);      // rain runs in the same few lines for a hundred years: there the copper stays brown
    vec3 br = mix(vec3(.052,.034,.023), vec3(.165,.098,.056), str*.7+h.x*.3), vg = mix(vec3(.052,.112,.090), vec3(.175,.300,.236), saturate(.5+(st2-.5)*.9+(grn-.5)*.35*nr)); alb = mix(br, vg, gr*.86); alb = mix(alb, vec3(.25,.33,.27), .26*smoothstep(.72,.92,st1)*gr*nr); alb = mix(alb, vec3(.190,.112,.064), feet*.36);
    metal = mix(.62,.05,gr); rough = mix(.33,.66,gr)-.08*feet+.12*(grn-.5)*nr; ns = .5; N = normalize(Ng+vec3((h.x-.5)*.030+(st2-.5)*.020,0.,(h.y-.5)*.022)*saturate(1.5-dist*.012));
    // the standing fold between two sheets: a rib 1.5 cm wide, light on its edge, dark beside it; the cross joint is only a thin lap
    float rb = covP(x+1.525,c.x,-.011,.011,pw.x), sh = covP(x+1.525,c.x,.011,.036,pw.x), lap = covP(m.y,c.y,-.005,.005,pw.y), lp2 = covP(m.y,c.y,.005,.030,pw.y); alb *= 1.-.68*sh; alb = mix(alb, alb*1.7+vec3(.040,.055,.045), rb*.85); alb *= 1.-.60*lap; alb *= 1.+.22*lp2; ao *= 1.-.45*sh-.3*lap;
    N = normalize(N+vec3((covP(x+1.525,c.x,.002,.010,pw.x)-covP(x+1.525,c.x,-.010,-.002,pw.x))*.8,0.,0.)*saturate(1.6-pm/.012));
  } else if (t == 6) {                                 // cypress bark (hiwadabuki): strips of bark laid course over course, trodden into one soft brown felt. Every course ends in a torn, wavy lip; fibres run with the ship
    const float C = .118; float wv = (vnoise(vec2(x*1.7+seed*31.,u*.7))-.5)*.040+(vnoise(vec2(x*11.+seed*17.,u*2.3))-.5)*.026, y = u+wv, rw = floor(y/C), f = y-rw*C, nr = saturate(1.7-pw.y/.050); float h = hash11(rw*3.7+seed*41.), st = floor((x+1.6)/.21+h*5.), h2 = hash12(vec2(st,rw+seed*70.));
    float fib = vnoise(vec2(x*120.,u*4.+h*30.))*.6+vnoise(vec2(x*310.,u*11.))*.4, fk = saturate(1.6-pm/.007), wx = vnoise(vec2(x*1.6+seed*9.,u*.5)); alb = mix(vec3(.058,.036,.025), vec3(.170,.112,.072), saturate(mix(.5,h*.35+h2*.65,nr)*.95+(wx-.5)*.5+.02)); alb = mix(alb, vec3(.165,.150,.130), .45*step(.80,h2)*nr); alb *= .56+.88*mix(.5,fib,fk); { float sg = fract((x+1.6)/.21+h*5.), sp = max((1.-smoothstep(.0,.035,sg)),smoothstep(.965,1.,sg))*nr*saturate(1.6-pm/.012); alb *= 1.-.55*sp; ao *= 1.-.3*sp; }
    alb = mix(alb, vec3(.150,.128,.104), .30*smoothstep(.45,.80,wx)*(1.-feet)); alb = mix(alb, vec3(.052,.066,.030), .50*smoothstep(.50,.80,wx*.5+cl*.5+.20*edge)*(1.-feet)); alb = mix(alb, vec3(.122,.080,.053), .34*feet);
    float lip = cov(f,0.,.011,pw.y); alb *= mix(1.,mix(.70,1.16,smoothstep(.0,.85,f/C)),nr); alb *= 1.-.62*lip; ao *= 1.-.45*lip; rough = .88; ns = .45; N = normalize(Ng+vec3((h2-.5)*.05,0.,.10)*nr+vec3((fib-.5)*.20,0.,0.)*fk);
  } else if (t == 7) {                                 // smoked clay tiles laid in overlapping courses, half a tile apart: every course ends in a rounded lip towards the stern. Silver grey, each from another corner of the kiln, moss in the joints
    const vec2 C = vec2(.2773,.2354); float rw = floor(u/C.y), f = u-rw*C.y; vec2 q = vec2(x+1.525+C.x*.5*mod(rw,2.), 0.); float cn = floor(q.x/C.x), g = q.x-(cn+.5)*C.x; vec3 h = hash32(vec2(cn+seed*50.,rw+seed*13.)); float nr = saturate(1.7-pm/.075), fk = saturate(1.6-pm/.010), n = vnoise(vec2(x,u)*23.+h.xy*9.)*.6+vnoise(vec2(x,u)*71.)*.4;
    float sk = (h.x-.5)*.010, fy = f+sk*(g/C.x)*2.-(h.y-.5)*.006, lip = cov(fy,-.004,.013,pw.y), shd = cov(fy,-.020,-.002,pw.y)+cov(fy,C.y-.020,C.y+.01,pw.y), jt = covP(q.x,C.x,-.0028,.0028,pw.x)*(1.-lip*.5);
    alb = mix(vec3(.030,.033,.038), vec3(.105,.112,.122), saturate(mix(.5,h.z,nr)*.80+(n-.5)*.35+.08)); if (h.y > .93) alb = mix(alb, vec3(.105,.066,.045), .7*nr); alb = mix(alb, vec3(.155,.155,.150), .22*smoothstep(.45,.8,cl)+.12*feet);
    float ms = smoothstep(.52,.78,vnoise(vec2(x*5.+seed*7.,u*4.3))*.55+edge*.35+cl*.2)*saturate(exp(-f*26.)+exp(-sq(g*2./C.x-sign(g))*40.)*.8+.12); alb = mix(alb, vec3(.040,.056,.018)*(.6+.8*n), ms*.8*(1.-feet));
    alb = mix(alb, alb*1.7+vec3(.018), lip*.60); alb *= (1.-.72*saturate(shd))*(1.-.70*jt); ao *= 1.-.55*saturate(shd)-.35*jt; alb *= 1.+.16*(f/C.y-.5)*nr; rough = mix(.34+.24*(n-.3)+.10*(h.x-.5), .85, max(ms*.8,jt*.6)); ns = .8;
    N = normalize(Ng+vec3((h.x-.5)*.045+g/C.x*.16,0.,(h.y-.5)*.035+.030)*nr*(1.-jt)+vec3((n-.5)*.05,0.,lip*.75)*fk);
  } else {                                             // 3: black lacquer over broad boards, vermilion border between two gold lines. Feet have worn it to the red ground coat
    Plank k = planks(vec2(u,x+1.525), .3813, 8.6, seed, pw.yx); surfLib(s, 19, vec2(x,u)+k.h.xy*3., .6); N = normalize(mix(Ng,s.N,.5*saturate(1.2-dist*.03))+vec3((k.f.y/k.sz.y-.5)*.045*k.near+(k.h.x-.5)*.010,0.,(k.h.y-.5)*.008));
    // many coats of black, rubbed to a mirror. A century of feet has left hair scratches along the ship and a satin path; the red ground coat shows only where wood works: thin lines at the joints, at the ends, under the rim
    float s1 = vnoise(vec2(x*88.+seed*50.,u*.62)), s2 = vnoise(vec2(x*230.+7.,u*1.9+seed*9.)), fk = saturate(1.6-pw.x/.007), fk2 = saturate(1.6-pw.x/.0028), w = vnoise(vec2(x*7.+seed*9.,u*.8))*.5+vnoise(vec2(x*23.,u*2.7))*.5, dust = smoothstep(.35,.8,cl), e1 = min(u,17.2-u);
    float js = k.sz.y*.5-abs(k.f.y-k.sz.y*.5), wear = saturate((1.-smoothstep(.0025,.011,js-(w-.45)*.014))*smoothstep(.42,.62,w)*fk+(1.-smoothstep(.0,.10,e1-(w-.4)*.16))+smoothstep(.86,.93,s1)*smoothstep(.45,.7,w)*(.25+.5*feet)*fk), hair = smoothstep(.70,.90,s2)*fk2*.5+smoothstep(.72,.88,s1)*fk*.5;
    alb = mix(vec3(.0040,.0034,.0036), vec3(.120,.017,.008), wear*.80); alb += vec3(.0085,.0078,.0070)*(hair*(.35+.9*feet)+.35*dust+.30*feet); rough = .105+.09*dust+.13*feet+.10*hair+.25*wear; coat = .85*(1.-.8*wear); N = normalize(N+vec3((s1-.5)*.030*fk+(s2-.5)*.022*fk2,0.,0.));
    float bd = cov(a,1.18,1.40,pw.x); { float ew = max(smoothstep(.62,.80,w+.25*smoothstep(1.34,1.40,a)), smoothstep(.80,.92,s1)*.8*fk); alb = mix(alb, mix(vec3(.300,.020,.008)*(.55+.75*w), vec3(.050,.016,.010), ew*.75)+vec3(.020,.017,.014)*dust, bd); rough += bd*(.10*dust+.22*ew); } float gl = cov(a,1.160,1.180,pw.x)+cov(a,1.400,1.420,pw.x); { float mz = mod(u,2.15)-1.075; gl += cov(length(vec2(a-1.29,mz)),.050,.066,pm)+cov(max(abs(a-1.29),abs(mz)),-1.,.020,pm); }              // gold: two lines and a coin with a square hole every 2.15 m
    gl = min(gl,1.)*(1.-.5*smoothstep(.5,.75,w)); alb = mix(alb, vec3(.86,.56,.19), gl); metal = gl; rough = mix(rough,.26+.2*w,gl); coat *= 1.-gl; rough += .10*bd*w; alb *= 1.-.6*k.seam; ao *= 1.-.4*k.seam; ns = .8;
  }
  // moss creeps in from the edges of everything that is not lacquer or copper
  if (t != 2 && t != 3 && t != 7) { float mk = smoothstep(.50,.80,vnoise(vec2(x*6.3+seed*23.,u*2.9))*.45+vnoise(vec2(x*31.,u*27.))*.20+edge*.42)*(t == 4 ? .5 : .8)*mwt.y; alb = mix(alb, vec3(.044,.060,.020)*(.6+.8*vnoise(vec2(x,u)*90.)), mk); rough = mix(rough,.9,mk); }
  // water: dew at dawn, spray of the falls, melting snow, the buckets of the festival. It stands in shallow hollows as a mirror, the wood round them is dark and damp, and the wind of the ride draws a thin film out along the ship. Feet break it up, joints drain it
  float pn = vnoise(vec2(x*.95+seed*13.,u*.34+seed*5.))*.58+vnoise(vec2(x*2.7+3.,u*.88+seed*3.))*.27+vnoise(vec2(x*8.3,u*2.3))*.15, th = mix(.86,.50,mwt.x), damp = smoothstep(th-.17,th+.01,pn)*step(.01,mwt.x), pud = smoothstep(th-.006-pm*.3,th+.012+pm*.3,pn)*step(.01,mwt.x), film = saturate(mwt.x*1.5)*smoothstep(.40,.68,vnoise(vec2(x*7.7+seed*3.,u*.19))*.6+vnoise(vec2(x*19.,u*.55))*.4);
  float por = t == 3 ? .15 : t == 7 ? .55 : 1.; alb *= 1.-(.46*damp+.16*film)*por*(1.-metal); rough = mix(rough, rough*.50, max(damp*.85,film*.8)); alb *= 1.-.30*pud*por; rough = mix(rough, .055, pud); N = normalize(mix(N, normalize(Ng+vec3(vnoise(vec2(x*9.,u*9.+uTime*2.6))-.5,0.,vnoise(vec2(x*9.+5.,u*9.-uTime*2.2))-.5)*.030), pud*.94)); ns = mix(ns, 1., max(pud,.6*damp)); coat *= 1.-pud; s.f0 = mix(s.f0, .085, max(pud, max(.55*damp,.8*film)*(t == 3 ? 0. : 1.)));      // water film: a little more than nature gives it, the picture lives from the light on the decks
  vec3 mirr = vec3(0.); if (t == 3 || pud > .01) { vec3 Rm = reflect(-V,N); float fm = pow(saturate(1.-dot(N,V)),5.), k_ = t == 3 ? max(1.-smoothstep(.10,.30,rough),pud) : pud; mirr = skyMir(Rm, envDiff(vec3(0.,1.,0.), zoneAt(vWPos.z)))*(.060+.62*fm)*k_*(1.-metal); if (t == 3) { ns *= mix(1.,.30,k_); coat *= mix(1.,.40,k_); } else { mirr *= .26*(1.-.55*saturate(cl)); ns *= mix(1.,.75,k_); } }      // a puddle on wood shows more of the wood than of the sky
 
  float en = min(u, 17.2-u); ao *= mix(.6,1.,smoothstep(0.,.05,en))*mix(1.,.62,smoothstep(1.36,1.46,a)); alb *= mix(.72,1.,smoothstep(0.,.30,en));                       // shade beside the rim, dirt at both ends
  s.albedo = alb*vCol.rgb; s.metal = metal; s.rough = clamp(rough,.07,1.); s.N = N; s.ao = ao*vCol.a; s.coat = coat; s.specOcc = ns+.45*(1.-ns);
  // at night the lanterns of the boats beside this one and of the banks reach the roof from both sides: a warm light that is strongest along the edges, in soft pools one lantern apart. Without it a dark roof is a hole under his feet
  s.emissive = (alb*vCol.rgb+.006)*vec3(1.,.56,.27)*uNight*(.10+.34*smoothstep(.35,1.7,abs(x))*(.70+.30*cos(u*4.39)))*ao+mirr*ao;
  litter(s, se, vec2(x*rs,u*rs+seed*40.), 1., .30+.9*edge-.42*feet+.3*exp(-en*1.6), pm, dist);
}
`;
const SURF = (inst) => /* glsl */`
  int id = int(vMat.x+.5); float em = vMat.y/255.; em = em*em*60.; vec4 I = ${inst ? 'vInst' : 'vec4(0.,0.,vSeed,981000.)'}; int name = int(I.x*.125+.01), kind = int(I.x+.5)-8*name; float rs = mod(I.y+.1,2.) > 1. ? -1. : 1.;
  vec3 dpx = dFdx(vOPos), dpy = dFdy(vOPos); vec2 ux = dFdx(vUv), uy = dFdy(vUv); float dist = length(cameraPosition-vWPos); vec4 se = season(); bool solid = false;
  if (id < 40) {
    surfLib(s, id, vUv, 1.); s.albedo *= vCol.rgb*(id == 3 ? (vMat.w > 239.5 ? 2.6 : 1.55) : id == 2 ? 1.25 : 1.);      // boats are oiled every spring: their timber is younger than that of the houses. seed 240: pale new paulownia (chests)
     s.rough = clamp(s.rough+(vMat.z-128.)/128., .04, 1.); s.emissive = vCol.rgb*em; solid = true;
  } else if (id < 60) { specialSurf(s, id, V, Ng, id == 40 || id == 48 ? em*${inst ? '(.7+.6*hash11(I.z*77.))' : '1.'} : em);
  } else if (id < ${TS.NAME}) roofSurf(s, id == ${TS.ROOF} && I.z > .60 ? 6 : id == ${TS.ROOF + 2} && I.z > .52 ? 7 : id-${TS.ROOF}, I.z, V, Ng, dpx, dpy, dist, se, rs);
  else if (id == ${TS.NAME}) {                 // name board, uv 0..1. vCol.r: 1 = plain wood with black ink, 0 = black lacquer with gold letters
    vec2 q = vec2((float(name%2)+clamp(vUv.x,.004,.996))*.5, 1.-(float(name/2)+1.-clamp(vUv.y,.01,.99))/5.), k = vec2(.5,.2); float m = smoothstep(.25,.65,atl(uNames,q,ux*k,uy*k).r), pl = step(.5,vCol.r); surfLib(s, 3, vUv*vec2(2.,.4)+I.z*9., .7);
    vec3 wd = mix(vec3(.0085), s.albedo*1.35+vec3(.10,.065,.03), pl), ink = mix(vec3(.86,.56,.19), vec3(.012,.011,.010), pl); s.albedo = mix(wd, ink, m); s.metal = m*(1.-pl); s.rough = mix(mix(.16,s.rough,pl), mix(.32,.5,pl), m); s.coat = (1.-pl)*(1.-m)*.8; s.emissive = s.albedo*em*uLampB; solid = true;
  } else if (id == ${TS.PLATE}) {              // brass plate: 第 + six figures + 塊, uv 0..1
    float c = floor(vUv.x*8.), n = floor(I.w+.5), d = c < .5 ? 10. : c > 6.5 ? 11. : floor(mod(n/pow(10.,6.-c)+.0004,10.)); vec2 k = vec2(8./12.,1.); float m = smoothstep(.3,.7,atl(uDigT, vec2((d+clamp(fract(vUv.x*8.),.03,.97))/12., vUv.y), ux*k, uy*k).r);
    surfLib(s, 24, vUv*vec2(.6,.1), .6); s.albedo = mix(vec3(.72,.48,.19), vec3(.045,.028,.014), m)*vCol.rgb; s.metal = 1.-m*.7; s.rough = mix(.30,.75,m); s.ao *= 1.-.4*m; s.emissive = s.albedo*em*uLampB; solid = true;
  } else if (id == ${TS.LANT}) {               // paper lantern of the library with a character on it: uv.x 0..1 round, seed = field of bt-ink
    specialSurf(s, 51, V, Ng, em); float f = floor(vMat.w+.5); vec2 q = vec2((vUv.x-.25)*3.4, (vUv.y-.5)*1.5+.5); if (q.x < 0. || q.x > 1.) q.x = (vUv.x-.75)*3.4; vec2 k = vec2(3.4*.25,1.5*.5); float in_ = step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);
    float m = atl(uInk, vec2((mod(f,4.)+clamp(q.x,.02,.98))*.25, 1.-(floor(f*.25)+1.-clamp(q.y,.02,.98))*.5), ux*k, uy*k).r*in_*step(f,7.5); s.albedo *= 1.-.9*m; s.emissive *= 1.-.86*m;
  } else if (id == ${TS.INK} || id == ${TS.CLOTH}) {      // dyed cloth: INK carries a white motif (seed = field of bt-ink; seed 8: uv is a place in the atlas itself), CLOTH stripes along u (vCol / white, .34 m). uv metres, INK 0..1
    bool st = id == ${TS.CLOTH}; vec2 q = st ? vUv : vMat.w > 7.5 ? vOPos.xy : vUv*vec2(.9,.5); surfLib(s, 27, q, 1.); float weave = saturate(luma(s.albedo)*1.4+.3); float m; if (st) m = covP(vUv.x,.68,.0,.34,max(abs(ux.x)+abs(uy.x),1e-4)); else if (vMat.w > 7.5) m = textureGrad(uSignTex, vUv, ux, uy).r; else { float f = floor(vMat.w+.5); m = atl(uInk, vec2((mod(f,4.)+clamp(vUv.x,.01,.99))*.25, 1.-(floor(f*.25)+1.-clamp(vUv.y,.01,.99))*.5), ux*vec2(.25,.5), uy*vec2(.25,.5)).r; }
    s.albedo = mix(vCol.rgb, vec3(.74,.71,.65), m)*weave; s.rough = .9; s.metal = 0.; s.sheen = .3; s.trans = .35; s.transCol = s.albedo; s.emissive = s.albedo*em*uLampB; solid = true;
  } else if (id == ${TS.EMBER}) {              // glowing charcoal
    vec2 q = vOPos.xz*vec2(17.,19.); float n = vnoise(q)*.55+vnoise(q*2.7+3.)*.45, b = .75+.25*sin(uTime*2.3+vSeed*40.+n*9.); s.albedo = vec3(.02); s.rough = .9; s.emissive = mix(vec3(.25,.02,.003), vec3(1.,.36,.06), smoothstep(.50,.80,n))*smoothstep(.40,.72,n)*em*b;
  } else if (id == ${TS.LID}) {                // end of a rice bale: a lid plaited from straw in rings, tied over with a cross of rope. uv -1..1 over the disc
    vec2 q = vUv; float r = length(q), an = atan(q.y,q.x)/6.2831853, pr = 1.155*dist/uRes.y/.2, nr = saturate(1.5-pr/.09); mat3 tb = tbn(Ng, vWPos, vUv); vec2 e = q/max(r,1e-3);
    float k = r/.165, j = floor(k), f = fract(k)-.5, m = 7.*j+5., t = an*m+f*.8*(mod(j,2.)*2.-1.), st = fract(t)-.5, h = hash12(vec2(floor(t)+m*step(t,0.),j+vMat.w)), fine = vnoise(vec2(an*m*9.,k*5.)+vMat.w*7.); // rings, in each the turns of the plait
    vec3 straw = mix(vec3(.40,.285,.125), vec3(.68,.545,.31), .25+.75*mix(.45,h*.6+fine*.4,nr))*vCol.rgb*vCol.rgb; float gr = mix(.78, (1.-smoothstep(.30,.5,abs(f)))*(.55+.45*(1.-smoothstep(.28,.5,abs(st)))), nr);
    vec2 gn = e*f*1.5+vec2(-e.y,e.x)*st*.9; vec2 rp = mat2(.94,.34,-.34,.94)*q; float w = .075, dx = abs(rp.x), dy = abs(rp.y); bool ov = dx < dy; float d = min(dx,dy), on = (1.-smoothstep(w-max(pr,.01),w+max(pr,.01),d))*step(r,.99), u = ov ? rp.y : rp.x, v = (ov ? rp.x : rp.y)/w;
    float tw = fract(u/.15+v*.35)-.5; vec2 ax = ov ? vec2(.94,.34) : vec2(-.34,.94); s.albedo = mix(straw*gr*mix(.35,1.,smoothstep(w*.8,w*2.2,d)), vec3(.60,.46,.24)*(.62+.55*(1.-smoothstep(.2,.5,abs(tw)))*nr+.2*(1.-nr)), on); vec2 g2 = mix(gn*nr*.8, ax*v*1.3+(ov ? vec2(-.34,.94) : vec2(.94,.34))*tw*.8*nr, on);
    s.N = normalize(Ng+(tb[0]*g2.x+tb[1]*g2.y)*.75); s.rough = .72; s.metal = 0.; s.ao *= mix(gr,1.,.4)*mix((1.-smoothstep(.86,1.02,r)),1.,.45);
  } else if (id == ${TS.ARC}) {                // skin of the thunder drum: hide with a painted bolt, lit from inside. uv -1..1
    float r = length(vUv); surfLib(s, 28, vUv*.4, 1.); vec2 q = abs(vUv); float b = atl(uInk, vec2((1.+clamp(vUv.x*.62+.5,.02,.98))*.25, 1.-(2.-clamp(vUv.y*.62+.5,.02,.98))*.5), ux*vec2(.155,.31), uy*vec2(.155,.31)).r; s.albedo = mix(vec3(.62,.50,.34), vec3(.03,.02,.02), b); s.rough = .6; s.emissive = (vec3(1.,.50,.13)*(1.05-.85*r*r)*(.55+.45*vnoise(vUv*5.))*(1.-b)+vec3(1.4,1.7,3.2)*b*(1.+.6*sin(uTime*31.)*sin(uTime*17.)))*em;
  } else if (id == ${TS.COIN} || id == ${TS.COIN_FACE}) {
    // The koban: hammered gold. Rim, sign and stamps are polished, the field carries the horizontal strokes of the hammer (ござ目)
    vec2 q = vOPos.xy/vec2(.20,.31); float r = length(q), n = fbm(vOPos.xy*46.+vOPos.z*16.), pol = smoothstep(.62,.95,vCol.a), far = smoothstep(7.,34.,dist); mat3 tb = tbn(Ng, vWPos, vOPos.xy); bool flat_ = id == ${TS.COIN_FACE}; float pr = 1.155*dist/uRes.y;
    if (flat_) { float e = .010, h0 = atl(uCoinT,vUv,ux,uy).r; vec2 gr = vec2(atl(uCoinT,vUv+vec2(e,0.),ux,uy).r-h0, atl(uCoinT,vUv+vec2(0.,e),ux,uy).r-h0); s.N = normalize(Ng-(tb[0]*gr.x+tb[1]*gr.y)*1.3); pol = smoothstep(.45,.85,h0); s.ao *= mix(.45,1.,h0); }
    float fld = 1.-pol, face = step(.5,abs(Ng.z*0.+vOPos.z)*60.);
    if (!flat_ && fld > .02) { float row = floor(vOPos.y/.0145), cell = floor(vOPos.x/.052+hash11(row+7.)*3.), h = hash12(vec2(cell,row)), y = fract(vOPos.y/.0145)-.5, k = saturate(1.8-pr/.006); s.N = normalize(s.N+tb[1]*y*(1.0+.8*h)*fld*k+tb[0]*(h-.5)*.22*fld*k); s.ao *= 1.-.30*smoothstep(.30,.5,abs(y))*fld*k; }
    s.N = normalize(s.N+(tb[0]*q.x*.42+tb[1]*q.y*.50)*mix(.35,1.,fld));      // beaten from behind: the face is a little domed, the light runs over it while it turns
    s.albedo = mix(vec3(.98,.575,.170), vec3(1.,.735,.330), pol)*vCol.rgb; s.ao = mix(1.,s.ao,.35+.65*pol); s.metal = 1.; s.rough = mix(.30,.15,pol)+.10*n+(vMat.z-128.)/128.;
    // what gold lives from: a bright horizon, blue above it, dark below. The probes average that away, so it is painted into the mirror here, as bright as the place is
    ZoneInfo zi = zoneAt(vWPos.z); vec3 up = envDiff(vec3(0.,1.,0.), zi), R = reflect(-V, s.N); float ln = luma(up); up = mix(vec3(1.06,.98,.86), up/max(ln,1e-3), .30);      // blue sky in yellow metal would make it green
    float hz = R.y-.10-.16*vnoise(vec2(R.x*3.1+uTime*.5+vWPos.z*.07,3.)); vec3 stu = vec3(.085,.075,.065)+up*vec3(1.05,1.08,1.16)*smoothstep(-.02,.55,R.y)*.62*(.65+.7*vnoise(R.xy*4.+uTime*.2))+vec3(2.7,2.15,1.5)*exp(-sq(hz*mix(4.2,8.5,pol)));      // the line of the roofs along the canal, broken and moving
    vec3 K = normalize(vec3(-.40,.55,.73)), H = normalize(K+V); float nh = saturate(dot(s.N,H)); float key = pow(nh,mix(40.,190.,pol))*mix(1.8,5.5,pol);                                          // a soft key light from behind us, high on the left
    float lum = clamp(ln,.30,1.7); vec3 lit_ = stu*mix(.80,1.,pol)*mix(.55,1.55,smoothstep(-.62,.55,R.x+R.y*.55))+vec3(1.,.93,.80)*key; s.emissive = s.albedo*lit_*mix(s.albedo*vec3(1.,.84,.76), vec3(1.), smoothstep(.10,1.3,luma(lit_)))*lum*mix(1.,COIN_GAIN,.5)*mix(s.ao*s.ao,s.ao,far)+vec3(1.,.56,.12)*(mix(.030,.150,far)+.17*far*sq(saturate(dot(s.N,V))))*em*s.ao;      // what gold mirrors of itself in its hollows is brown
    { float gl = q.x*.8+q.y*.6-(fract(uTime*.42+vWPos.z*.021)*5.2-1.6), sw = exp(-sq(gl*3.1)); s.emissive += vec3(1.,.80,.42)*sw*lum*(.45+1.15*pol)*mix(.9,1.5,far)*s.ao; }      // a glint that wanders over the face, coin after coin down the row
    s.ao = mix(s.ao,1.,.15);
  }
  ${inst ? `if (solid) {                            // everything made of boards, cloth and metal: wet band at the waterline, lantern light, the season on top
    // side planking: rain and bilge water have drawn long stains down from the rim, the lower strakes are black with tar up to a line drawn by hand, a pale ring of dried water above the wet band
    if (id < 40 && abs(Ng.y) < .6 && vOPos.y < 3.6 && dist < 120.) { float al_ = (abs(Ng.x) > .5 ? vOPos.z : vOPos.x)+I.z*70., s1 = vnoise(vec2(al_*7.3,vOPos.y*.42)), s2 = vnoise(vec2(al_*23.,vOPos.y*.9+3.)), nr = saturate(1.6-dist*.02), top = smoothstep(.2,1.9,vOPos.y); s.albedo *= 1.-(.46*smoothstep(.50,.80,s1)+.22*smoothstep(.62,.88,s2)*nr)*(.35+.65*top); s.albedo += vec3(.050,.048,.044)*smoothstep(.70,.90,vnoise(vec2(al_*11.+9.,vOPos.y*.55)))*.6*(1.-s.metal);
      { float tl = .80+.07*vnoise(vec2(al_*1.7,2.))+.03*s2, tr = 1.-smoothstep(tl-.02,tl+.02,vOPos.y); s.albedo = mix(s.albedo, vec3(.017,.0145,.0125)*(.7+.8*s2), tr*.86*(1.-s.metal)); s.rough = mix(s.rough,.34+.2*s1,tr*.8); } }
    // lacquer of rails, frames and strakes stands in sun and rain: cloudy, deep and paler places, chips down to the black ground, dust on what lies flat, and the sky or the water mirrored in it
    if (id == 19 && dist < 110.) { float al_ = (abs(Ng.x) > .5 || abs(Ng.y) > .5 ? vOPos.z : vOPos.x)+I.z*70., ac_ = abs(Ng.y) > .5 ? vOPos.x : vOPos.y, r1 = vnoise(vec2(al_*2.3,ac_*5.1))*.6+vnoise(vec2(al_*9.7,ac_*17.))*.4, nr = saturate(1.6-dist*.045), ch = smoothstep(.70,.76,vnoise(vec2(al_*13.,ac_*37.))*.62+r1*.38)*nr;
      s.albedo *= mix(.42,.98,smoothstep(.22,.72,r1)); s.albedo = mix(s.albedo, vec3(.026,.013,.010), ch*.8); s.albedo += vec3(.022,.019,.015)*saturate(Ng.y)*smoothstep(.35,.75,r1); s.rough = mix(s.rough,.55,ch)+.10*saturate(Ng.y)*r1; vec3 Rl = reflect(-V,s.N), el = envDiff(vec3(0.,1.,0.), zoneAt(vWPos.z)); float fl = .055+.70*pow(saturate(1.-dot(s.N,V)),5.);
      s.emissive += mix(el*.22*smoothstep(.30,.80,vnoise(vec2(al_*1.9+Rl.x*3.,Rl.y*7.+uTime*.7))), skyMir(Rl,el), smoothstep(-.06,.06,Rl.y))*fl*(1.-ch)*s.ao; s.specOcc *= .5; }
    float wl = .30+.10*vnoise(vec2(vOPos.z*.8+I.z*30.,1.)); s.albedo = mix(s.albedo, vec3(.17,.165,.14), .38*(1.-smoothstep(.0,.05,abs(vOPos.y-wl-.10)-.015))*vnoise(vec2(vOPos.z*5.+I.z*9.,3.))); float w = 1.-smoothstep(wl-.07,wl+.05,vOPos.y); s.albedo *= mix(vec3(1.), vec3(.34,.38,.30), w); s.rough = mix(s.rough,.16,w); float al = (1.-smoothstep(.02,.16,abs(vOPos.y-.10)))*w; s.albedo = mix(s.albedo, vec3(.030,.045,.014), al*.6);
    s.emissive += s.albedo*(1.-s.metal*.6)*lanternLight(kind, s.N, rs)*(.35+.65*s.ao);
  }` : ''}
  if (solid && Ng.y > .35) litter(s, se, ${inst ? 'vOPos.xz*vec2(rs,-rs)+I.z*40.' : 'vWPos.xz+vec2(0.,0.)'}, Ng.y, ${inst ? 'vOPos.y > 3.75 ? 1. : .35' : '.75'}, length(dpx)+length(dpy), dist);
`;
// Lanterns of each kind (boats_hull.js builds them, the shader lets them light the boat): spacing, height, strength, |x|, colour of the light, colour of the paper, field of bt-ink, radius, height
export const ROWS = [
  { P: 17.2 / 12, y: 3.40, k: .30, x: 1.63, light: '#ff8a4a', paper: '#e8331c', ink: 1, r: .125, h: .30 },
  { P: 17.2 / 4, y: 3.38, k: .34, x: 1.63, light: '#ffb878', paper: '#fff0d2', ink: 0, r: .12, h: .36 },
  { P: 17.2 / 6, y: 3.40, k: .26, x: 1.63, light: '#ffd9a8', paper: '#fff6e6', ink: 3, r: .11, h: .34 },
  { P: 17.2 / 8, y: 3.38, k: .34, x: 1.63, light: '#ffb060', paper: '#ffe9bd', ink: 0, r: .13, h: .36 },
  { P: 17.2 / 3, y: 3.38, k: .34, x: 1.63, light: '#ff9a4c', paper: '#ffc878', ink: 4, r: .12, h: .34 },
  { P: 17.2 / 8, y: 3.40, k: .30, x: 1.63, light: '#ff9a5a', paper: '#fff0dc', ink: 6, r: .125, h: .30 },
];
const f = x => x.toFixed(4), lin = hex => { const c = new THREE.Color(hex); return `vec3(${f(c.r)},${f(c.g)},${f(c.b)})`; };
const PARS2 = PARS.replace('%ROW%', ROWS.map(r => `vec4(${f(r.P)},${f(r.y)},${f(r.k)},${f(r.x)})`).join(',')).replace('%COL%', ROWS.map(r => lin(r.light)).join(','));
const V4 = n => ({ value: new THREE.Vector4(...signUV(n)) });
function uniforms(ctx) { return { uVel: ctx.mats.boat.uniforms.uVel, uNames: V4('bt-names'), uDigT: V4('bt-dig'), uInk: V4('bt-ink'), uCoinT: V4('bt-koban'), uLampB: G.uLamp ||= { value: .55 } }; }
// The boats ride on the water: less than 1.5 cm at the edge of the roof, turning about the waterline. Snow makes the low rims thicker. (Coins carry seed .3 or .5 and kind 0 without the flag 8: they do not ride)
const DEFORM = /* glsl */`if (aInstData.y > 7.5) { float ph = aInstData.z*40., rl = .0045*sin(uTime*.83+ph)+.0020*sin(uTime*1.57+ph*2.3), hv = .007*sin(uTime*.61+ph*1.7);
    float S = mod(-(M*vec4(p,1.)).z, 2040.), sn = smoothstep(1488.,1535.,S)*(1.-smoothstep(1792.,1836.,S)); if (p.y > 3.81 && n.y > .5) p.y += .035*sn; p.xy += vec2(-p.y,p.x)*rl; p.y += hv; }`;
// memoised on ctx so that boats.js and props.js share the programs
export function boatMaterials(ctx) {
  if (ctx._boatMats) return ctx._boatMats; const u = uniforms(ctx);
  return ctx._boatMats = {
    inst: ctx.mats.make({ name: 'boat-inst', uniforms: u, defines: { INST_VEL: 1, INST_DATA: 1 }, vertexDeform: DEFORM, fragmentPars: PARS2 + ROOF, surf: SURF(true) }),
    solo: ctx.mats.make({ name: 'boat-solo', uniforms: u, fragmentPars: PARS2 + ROOF, surf: SURF(false) }),
  };
}

const put = (to, from, at, n, w) => { for (let i = 0, o = at * w; i < n * w; i++) to[o + i] = from[i]; };      // n instances of w numbers each, to place `at`
// InstancedMesh with per-instance matrix (translation or full), velocity (m/s, relative to the boat frame) and payload; refilled every frame.
export class Batch {
  constructor(geo, mat, max, { visible = true, cast = false, noMirror = false, name = '' } = {}) {
    this.max = max; this.n = 0; const g = geo.clone(); this.vel = new Float32Array(max * 3); this.dat = new Float32Array(max * 4);
    this.aVel = new THREE.InstancedBufferAttribute(this.vel, 3).setUsage(THREE.DynamicDrawUsage); this.aDat = new THREE.InstancedBufferAttribute(this.dat, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aInstVel', this.aVel); g.setAttribute('aInstData', this.aDat);
    const m = this.mesh = new THREE.InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.matrixAutoUpdate = false; m.name = name; m.userData.mirLow = []; m.userData.noMirror = noMirror; this.mat = m.instanceMatrix.array;
    for (let i = 0; i < max; i++) this.mat[i * 16] = this.mat[i * 16 + 5] = this.mat[i * 16 + 10] = this.mat[i * 16 + 15] = 1;
    if (visible) { m.layers.set(0); if (cast) m.layers.enable(1); } else m.layers.set(1);
  }
  begin() { this.n = 0; }
  // stand in for `near` in the water: the mirror is small and rippled, nobody can tell a hull of 4k triangles from one of 11k there. Its instances are appended behind our own at end(); the passes only differ in how many they draw
  mirrorFor(near) { this.near = near; const m = this.mesh; near.mesh.userData.noMirror = true; m.onBeforeRender = (r, s, c) => { const e = c.projectionMatrix.elements; m.count = !c.isOrthographicCamera && Math.abs(e[2]) + Math.abs(e[6]) > 1e-6 ? this.all : this.n; }; m.onAfterRender = () => { m.count = this.all; }; return this; }
  add(x, y, z, vx, vy, vz, a, b, c, d) { const i = this.n; if (i >= this.max) return -1; this.n++; const m = this.mat, o = i * 16; m[o] = m[o + 10] = 1; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; const v = i * 3; this.vel[v] = vx; this.vel[v + 1] = vy; this.vel[v + 2] = vz; const p = i * 4; this.dat[p] = a; this.dat[p + 1] = b; this.dat[p + 2] = c; this.dat[p + 3] = d; return i; }
  addS(x, y, z, sz, vx, vy, vz, a, b, c, d) { const i = this.add(x, y, z, vx, vy, vz, a, b, c, d); if (i >= 0) this.mat[i * 16 + 10] = sz; }   // stretched along the car
  // turned round by half a circle about its middle (bow towards the runner)
  addTurned(x, y, z, len, vx, vy, vz, a, b, c, d) { const i = this.add(x, y, z - len, vx, vy, vz, a, b, c, d); if (i >= 0) { this.mat[i * 16] = -1; this.mat[i * 16 + 10] = -1; } return i; }
  // full transform: rotation y then local x, uniform scale k
  addRot(x, y, z, ry, rx, k, vx, vy, vz, a, b, c, d) { const i = this.add(x, y, z, vx, vy, vz, a, b, c, d); if (i < 0) return; const m = this.mat, o = i * 16, ca = Math.cos(ry) * k, sa = Math.sin(ry) * k, cb = Math.cos(rx), sb = Math.sin(rx); m[o] = ca; m[o + 1] = 0; m[o + 2] = -sa; m[o + 4] = sa * sb; m[o + 5] = cb * k; m[o + 6] = ca * sb; m[o + 8] = sa * cb; m[o + 9] = -sb * k; m[o + 10] = ca * cb; }
  end() {
    const m = this.mesh, q = this.near; let n = this.n; if (q && q.n) { const k = Math.min(q.n, this.max - n); put(this.mat, q.mat, n, k, 16); put(this.vel, q.vel, n, k, 3); put(this.dat, q.dat, n, k, 4); n += k; } this.all = n;
    m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; this.aVel.needsUpdate = true; this.aDat.needsUpdate = true; } }
}
