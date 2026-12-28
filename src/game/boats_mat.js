// ---------------------------------------------------------------------------
// Boat material: the uber-material plus boat-only surfaces (ids >= 60), driven by a per-instance payload
//   vInst = (kind 0..5 + 8 * name 0..9, flags 1: turned round (bow towards the runner) | 2: first hull of a chain | 4: last one | 8: rides on the water (hulls; coins must not carry it), fraction x 2: how much it heaves, seed 0..1, block number)
// Kinds: 0 屋形船 guest boat | 1 俵船 rice-bale freighter | 2 蔵船 floating storehouse | 3 御座船 state barge | 4 炭船 charcoal boat | 5 花火船 fireworks boat
// One program for every hull / coin instance, one (non-instanced) for the obstacles and pickups.
//   * looks: 0 oiled cedar or (seed > .6) cypress bark in torn courses under bamboo poles | 1 woven mats under bamboo | 2 old copper in standing folds or (seed > .52) diagonal clay tiles with white joints | 3 black lacquer, a mirror, wiped so thin on the running path that the grain shows brown through it | 4 tarred boards and 5 silver-grey cypress under battens
//     All of them carry the same long marks along the ship (tone and gloss), a worn track in the middle, damp and puddles; how wet: table mwt in roofSurf
//   * TS.ROOF + kind : the whole running surface, drawn in boat space (planks, woven bamboo, copper sheet, lacquer), box filtered, so that every distance shows the same roof
//   * every boat surface: wet band at the waterline, warm light of the lantern row under the eaves, and the season that lies on top of it:
//     cherry petals in spring, maple leaves in the gorge, snow in the castle town, rain-wet boards at night. The place on the ring decides (season()).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { registerSign, signUV, bitcoinB } from '../world/signs.js';
import { G } from '../gfx/uniforms.js';
import { makeRng } from '../util.js';
import { GLSL_RING } from '../gfx/glsl.js';

export const TS = { ROOF: 60, NAME: 66, PLATE: 67, INK: 68, LANT: 69, EMBER: 70, COIN: 71, COIN_FACE: 72, CLOTH: 73, ARC: 74, LID: 75, CAT: 76 };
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
  { const [x, y] = at(5), P = [[0, 6], [0, 0], [6, 0], [6, 6], [2, 6], [2, 2], [4, 2], [4, 4]]; let [u, v] = P[0]; const q = () => c.fillRect(x - 54 + u * 15.6, y - 54 + v * 15.6, 13, 13); q(); for (const [a, b] of P.slice(1)) while (u !== a || v !== b) { u += Math.sign(a - u); v += Math.sign(b - v); q(); } }      // lightning: 稲妻文, the angular spiral laid from the squares of the chain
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
// noise of the finest kind: the weakest cards do without it
#if DETAIL > 0
#define FINE(p) vnoise(p)
#else
#define FINE(p) .5
#endif
// what only a large picture shows, and only a strong card pays for
#if DETAIL > 2
#define FINE2(p) vnoise(p)
#else
#define FINE2(p) .5
#endif
vec4 atl(vec4 r, vec2 p, vec2 dx, vec2 dy){ vec2 s = r.zw-r.xy; return textureGrad(uSignTex, r.xy+s*clamp(p,0.,1.), dx*s, dy*s); }
// what lies on the boats at this place of the ring: x cherry petals, y maple leaves, z snow, w rain
vec4 season(){ float S = ringFlow(vWPos.z); return vec4(1.-smoothstep(345.,400.,S)+smoothstep(uLoop-10.,uLoop,S), smoothstep(1058.,1080.,S)*(1.-smoothstep(1490.,1512.,S)), smoothstep(1488.,1535.,S)*(1.-smoothstep(1792.,1836.,S)), smoothstep(1800.,1850.,S)*(1.-smoothstep(2022.,2040.,S))); }
// what one cell of a scatter holds: coverage, shadow it throws on the deck beside it, its colour and the tilt of its skin (x, z)
struct Bit { float a, sh; vec3 c; vec2 n; };
// one cherry petal per cell of c metres, r its half length, k the share of cells that hold one: narrow at the foot, a notch at the tip, cupped, three sizes; some stand on edge, some are wet, dark and stuck flat.
// sd: way of the shadow on the deck (m)
Bit petal(vec2 p, float c, float k, float r, float pw, vec2 sd){
  vec2 i = floor(p/c); vec3 h = hash32(i+.37); vec2 f = p-(i+.5+(h.xy-.5)*.5)*c; float g = h.x*47., m = fract(h.z*71.), q = r*(m < .3 ? .70 : m < .75 ? 1. : 1.28), e = fract(h.y*13.7) < .25 ? .36 : .76, wet = step(fract(h.x*9.3),.22), on = step(h.z,k), cg = cos(g), sg = sin(g); mat2 R = mat2(cg,sg,-sg,cg);
  vec2 l = R*f/q, u = l; float w = e*(.80+.32*l.y); u.x /= max(w,.12); float d = (max(length(u), u.y*1.02+.42-abs(u.x)*1.1)-1.)*q*mix(e,1.,.4), near = saturate(1.7-pw/(1.6*r)), av = k*1.75*r*r/(c*c);
  Bit b; b.a = near < .01 ? av : mix(av, (1.-smoothstep(-pw*.55,pw*.55,d))*on, near); float foot = (1.-smoothstep(-1.,-.15,l.y)), up = smoothstep(.35,1.,length(u)); b.sh = 0.;
#if DETAIL > 1
  { vec2 v = R*(f-sd*(1.-.8*wet))/q; v.x /= max(e*(.80+.32*v.y),.12); b.sh = (1.-smoothstep(.62,1.35,length(v)))*on*near; }
#endif
  b.c = mix(vec3(.80,.55,.57), vec3(.93,.77,.775), h.y); b.c = mix(b.c, vec3(.72,.33,.38), foot*.55*near); b.c *= mix(1., mix(.80,1.10,up)*(1.-.10*step(.5,fract(u.x*3.5+.25))*(1.-up)), near); b.c = mix(b.c, vec3(.42,.25,.22), wet*.72);      // the foot is deeper pink, the rim thin and bright, fine veins between them
  b.n = (vec2(u.x*.55, l.y*.42+.16)*R)*near*(1.-.85*wet)*mix(1.,-.8,step(.72,fract(h.y*37.)))+(h.xz-.5)*.30*near; return b; }
// one maple leaf per cell: seven pointed lobes, saw teeth, light veins, edges that curl up while it dries
Bit leaf(vec2 p, float c, float k, float r, float pw, vec2 sd){
  vec2 i = floor(p/c); vec3 h = hash32(i+.37); vec2 f = p-(i+.5+(h.xy-.5)*.5)*c; float g = h.x*47., q = r*(.72+.5*h.y), on = step(h.z,k), cg = cos(g), sg = sin(g), wet = step(fract(h.x*9.3),.25), near = saturate(1.7-pw/(1.3*r)), av = k*1.05*r*r*.85/(c*c); mat2 R = mat2(cg,sg,-sg,cg); vec2 l = R*f/q;
  Bit b; b.sh = 0.; b.n = vec2(0.); float x = abs(l.x), an = atan(x,l.y), j = min(floor(an/.70+.5),3.), L = j < .5 ? 1. : j < 1.5 ? .92 : j < 2.5 ? .68 : .40, a = j*.70, ca = cos(a), sa = sin(a), t = l.y*ca+x*sa, s = abs(x*ca-l.y*sa), z = saturate(t/L);      // t along the lobe, s beside its rib
  float tooth = .028*abs(fract(t*11.)-.5)*(1.-z), wd = .205*L*pow(max(z,1e-3),.55)*pow(1.-z,.62)*1.75+tooth, d = min(s-wd, length(l)-.20); d = t > L ? max(d,t-L) : d; float stem = max(abs(l.x+.10*l.y*l.y)-.020, max(l.y,-1.02-l.y)); d = min(d,stem);
  b.a = near < .01 ? av : mix(av, (1.-smoothstep(-pw*.55/q,pw*.55/q,d))*on, near);
#if DETAIL > 1
  { vec2 v = R*(f-sd*1.6*(1.-.7*wet))/q; b.sh = (1.-smoothstep(.30,.95,length(v*vec2(1.,.9))))*on*near; }
#endif
  float m = fract(h.z*71.), vein = max(1.-smoothstep(.010,.030+pw/q,s), .55*(1.-smoothstep(.04,.13,abs(fract(t*6.5-s*4.)-.5)))*step(.02,s))*step(t,L*.96); vec3 deep = m < .5 ? vec3(.36,.020,.010) : m < .78 ? vec3(.52,.075,.012) : vec3(.58,.24,.030), pale = m < .5 ? vec3(.66,.10,.018) : m < .78 ? vec3(.74,.27,.035) : vec3(.80,.50,.085);
  b.c = mix(pale, deep, smoothstep(.15,.95,t+.35*(h.y-.5))); b.c = mix(b.c, vec3(.16,.050,.022), .7*smoothstep(-.09,.0,d)*smoothstep(.3,1.,z)); b.c = mix(b.c, vec3(.78,.42,.12), vein*.45*near); b.c = mix(b.c, b.c*.42, wet);
  b.n = (vec2(l.x < 0. ? -sa : sa, ca)*R)*(z*.65-.18)*near*(1.-.8*wet)*(h.y > .4 ? -1. : 1.)+(h.xz-.5)*.35*near*(1.-wet); return b; }
void lay(inout Surf s, Bit b, float up, float rgh){ s.albedo = mix(s.albedo, b.c, b.a*up); s.rough = mix(s.rough,rgh,b.a); s.metal *= 1.-b.a; s.coat *= 1.-b.a; s.f0 = mix(s.f0,.038,b.a); s.N = normalize(mix(s.N, normalize(s.Ng+vec3(b.n.x,0.,-b.n.y)), b.a)); s.ao = mix(s.ao, max(s.ao,.8), b.a); }
// the season on a surface that looks up. p: metres in boat space, open 0..1: how much lies here (edges gather it, feet wear it away), wy: way of the pattern in the world (-1: the boat lies turned round)
void litter(inout Surf s, vec4 se, vec2 p, float up, float open, float pw, float dist, vec2 wy){
  if (up < .35) return; vec2 sd = uSunDir.xz/max(uSunDir.y,.25)*wy*-.0045;
  if (se.x > .01 && dist < 160.) {      // petals: single ones where people walk; the wind has swept the others into drifts along rims, ropes and joints: a soft closed mass with single petals on top, a ragged edge, a shadow at its foot
    float dn = open*1.10+(vnoise(p*vec2(2.7,.55)+5.)-.5)*1.35+(vnoise(p*vec2(8.,3.3)+2.)-.5)*.42, dr = smoothstep(.74,1.06,dn), hg = smoothstep(.95,1.45,dn); s.ao *= 1.-.45*smoothstep(.60,.80,dn)*(1.-hg)*se.x*up;
    float av = se.x*smoothstep(.10,.9,hg)*.92; Bit m; m.a = av; m.sh = 0.; m.n = vec2(0.); m.c = mix(vec3(.60,.42,.42), vec3(.87,.69,.685), FINE(p*31.)*.4+FINE(p*9.)*.6); lay(s, m, up, .7);
    Bit c = petal(p, .094, se.x*(.10+.40*dr)*smoothstep(.0,.35,open), .0125, pw, sd); s.albedo *= 1.-.55*c.sh*(1.-c.a)*up;
    if (dr > .02) { Bit b = petal(p*mat2(.8,.6,-.6,.8)+3.1, .027, se.x*dr*.80, .0112, pw, sd), d = petal(p*mat2(.6,-.8,.8,.6)+7.7, .036, se.x*dr*.74, .0135, pw, sd); s.albedo *= 1.-.50*max(b.sh,d.sh)*up; s.coat *= 1.-.5*max(b.sh,d.sh); lay(s,b,up,.55); s.albedo *= 1.-.38*d.sh*(1.-d.a)*up; lay(s,d,up,.52); }
    lay(s, c, up, .50); }
  if (se.y > .01 && dist < 200.) { float cl = vnoise(p*1.7)*.6+vnoise(p*4.3+9.)*.4, k = se.y*saturate(open*(1.75*cl-.40)); Bit a = leaf(p, .165, k, .043, pw, sd), b = leaf(p*mat2(.6,.8,-.8,.6)+7.7, .215, k*.9, .050, pw, sd);      // maple leaves lie one over the other where the wind drops them
    s.albedo *= 1.-.55*max(a.sh,b.sh)*up; lay(s,b,up,.50); s.albedo *= 1.-.45*a.sh*(1.-a.a)*up; lay(s,a,up,.46);
#if DETAIL > 2
    { Bit c = leaf(p*mat2(.28,-.96,.96,.28)+3.3, .118, k*k*1.1, .036, pw, sd); s.albedo *= 1.-.45*c.sh*(1.-c.a)*up; lay(s,c,up,.48); }
#endif
  }
  if (se.z > .01) {      // snow: soft drifts along the rims, grain and glitter near by, thin and grey where it melts, the prints of straw sandals beside the trodden path
    float n = vnoise(p*2.1)*.5+vnoise(p*6.7+4.)*.3+vnoise(p*23.)*.2, dn = n*.55+open*.75*se.z, fk = saturate(1.6-pw/.012), rim = 0.;
#if DETAIL > 1
    { float sx = p.x < 0. ? -1. : 1., y = p.y+sx*3.1, st = floor(y/.72), sd2 = mod(st,2.)*2.-1.; vec2 j = hash22(vec2(st,sx*3.+7.)), q = (vec2(p.x-sx*.98-sd2*.105-(j.x-.5)*.06, y-(st+.5)*.72-(j.y-.5)*.10)); q.x += q.y*.22*sd2; q /= vec2(.050,.130); float d = min(length((q-vec2(0.,.28))/vec2(1.,.72)), length((q+vec2(0.,.62))/vec2(.8,.42)));
      float pr = (1.-smoothstep(.78,1.02,d))*step(.25,fract(st*.23+.1)); rim = smoothstep(.80,1.05,d)*(1.-smoothstep(1.05,1.55,d))*step(.25,fract(st*.23+.1))*fk; dn -= pr*.20*fk; s.ao *= 1.-.25*pr*fk; }
#endif
    // a drift has a body: a narrow crumbly edge, a dark wet line at its foot where it melts, a slope that turns away from the light or into it, a crest. The snow itself is white, all its blue comes from the sky
    float cr = (FINE(p*61.)-.5)*.085*fk+(FINE2(p*19.)-.5)*.055, ed = max(.030,pw*1.6), lo = .590, h_ = dn+cr, k = smoothstep(lo,lo+ed,h_)*se.z*smoothstep(.35,.75,up), th = smoothstep(lo,lo+.26,h_), foot = smoothstep(lo-.085,lo-.012,h_)*(1.-k)*se.z*up, sl = k*(1.-smoothstep(lo+.03,lo+.17,h_));
    s.albedo *= 1.-.62*foot*(1.-s.metal); s.rough = mix(s.rough,.14,foot*.8); s.f0 = mix(s.f0,.06,foot); s.ao *= 1.-.25*foot;
    vec3 snow = mix(vec3(.60,.61,.63), vec3(.83,.84,.855), smoothstep(.15,.8,th))*(.84+.16*n)*(1.+.10*rim); float gr = FINE(p*290.); snow *= mix(1., .90+.18*gr, saturate(1.6-pw/.004)); s.albedo = mix(s.albedo, snow, k); s.rough = mix(s.rough, mix(.46,.80,th), k); s.metal *= 1.-k; s.coat *= 1.-k; s.f0 = mix(s.f0,.03,k); s.specOcc = mix(s.specOcc,.7,k); s.ao = mix(s.ao, mix(.80,1.,th), k); s.emissive *= 1.-k*.6;
    vec2 g;
#if DETAIL > 2
    { const float e = .030; vec2 px = p+vec2(e,0.), py = p+vec2(0.,e); float n0 = vnoise(p*2.1)*.5+vnoise(p*6.7+4.)*.3+vnoise(p*19.)*.055; g = vec2(vnoise(px*2.1)*.5+vnoise(px*6.7+4.)*.3+vnoise(px*19.)*.055, vnoise(py*2.1)*.5+vnoise(py*6.7+4.)*.3+vnoise(py*19.)*.055)-n0; g *= mix(1.8,7.5,sl); g.x += .20*sl*(p.x < 0. ? -1. : 1.); }
#else
    { float e = .035; g = vec2(vnoise((p+vec2(e,0.))*5.)-vnoise(p*5.), vnoise((p+vec2(0.,e))*5.)-vnoise(p*5.))*1.4; }
#endif
    g += (vec2(FINE(p*47.+3.), FINE(p*47.+19.))-.5)*.30*fk+(vec2(gr, FINE(p*290.+7.))-.5)*.34*saturate(1.6-pw/.005); s.N = normalize(mix(s.N, normalize(vec3(-g.x*wy.x,1.,g.y*-wy.y)), k*.9));
#if DETAIL > 1
    { float f = k*th*saturate(1.7-pw/.0055); if (f > .02) { vec3 h = hash32(floor(p*170.)); if (h.x > .972) { s.N = normalize(s.N+vec3(h.y-.5,.1,h.z-.5)*1.5*f); s.rough = mix(s.rough,.14,f); } } }
#endif
  }
  if (se.w > .01) { float cl = vnoise(p*1.7)*.6+vnoise(p*4.3+9.)*.4, w = se.w*(.55+.45*smoothstep(.35,.62,cl)); s.albedo *= 1.-.45*w*(1.-s.metal); s.rough = mix(s.rough, .10+.10*cl, w*.86); s.f0 = mix(s.f0,.045,w); s.N = normalize(mix(s.N, s.Ng, w*.65)); s.coat = max(s.coat, .6*w); }
}
// row of paper lanterns under the eaves of each kind: distance between two of them, height, strength, |x|; and the colour of their light. boats_hull.js hangs the lanterns at the same places
const vec4 LROW[6] = vec4[6](${'%ROW%'}); const vec3 LCOL[6] = vec3[6](${'%COL%'});
vec3 lanternLight(int k, vec3 N, float rs){
  vec4 L = LROW[k]; if (L.z <= 0.) return vec3(0.); vec3 o = vOPos; float sx = o.x < 0. ? -1. : 1., u = -o.z, f = (fract(u/L.x)-.5)*L.x; vec3 n = N*vec3(rs*sx,1.,rs), d = vec3(L.w-abs(o.x), L.y-o.y, f), e = vec3(d.xy, f-(f > 0. ? 1. : -1.)*L.x);
  float a = dot(d,d), b = dot(e,e); float E = saturate(dot(n,d)/sqrt(a+.001)*.8+.2)/(a+.05)+saturate(dot(n,e)/sqrt(b+.001)*.8+.2)/(b+.05);   // the pair at bow and stern, beside the name boards
#if !LAMPM
  vec3 q = vec3(1.14-abs(o.x), 3.22-o.y, 0.); float z0 = u-.16, z1 = u-17.04; q.z = abs(z0) < abs(z1) ? z0 : z1; float c = dot(q,q); if (c < 9.) E += saturate(dot(n,q)/sqrt(c+.001)*.75+.25)/(c+.10)*1.5*(1.-c/9.);
#endif
#if DETAIL > 0
  // the lit paper of the doorways at both ends falls on the open decks, that of the window rows on sill, side deck, oars and gunwale
  float W = 0.; { float zd = abs(u-2.3) < abs(u-14.7) ? u-2.2 : u-14.8, si = u < 8.6 ? 1. : -1.; if (zd*si < .15) { vec3 w = vec3(-abs(o.x)*.55,2.05-o.y,zd); float dd = dot(w,w); W += saturate(dot(n,w)/sqrt(dd+.001)*.7+.3)/(dd+.35)*.75*saturate(1.2+zd*si*-2.); } }
  if ((k == 0 || k == 3) && u > 2.3 && u < 14.7) { vec2 w = vec2(1.22-abs(o.x), 2.45-o.y); float dd = dot(w,w); W += saturate((n.x*w.x+n.y*w.y)/sqrt(dd+.001)*.6+.4)/(dd+.25)*.34*step(1.2,abs(o.x))*(.75+.25*cos((u-2.35-.879)*3.574)); }
  return (LCOL[k]*L.z*E+vec3(1.,.60,.27)*W*.62)*uLampB; }
#else
  return LCOL[k]*L.z*E*uLampB; }
#endif
`;
// ---- the running surface, in boat space: x across, u along the hull (0 = stern) -----------------------------------------------------------------------------------
const ROOF = /* glsl */`
struct Plank { vec3 h; vec2 f, sz; float seam, near; };          // random numbers, place inside (m; x along the grain), size, coverage of the dark joint
Plank planks(vec2 p, float w, float l, float sd, vec2 pw){ Plank k; float r = floor(p.y/w), o = hash11(r*3.17+sd*61.)*l; float j = floor((p.x+o)/l); k.sz = vec2(l,w); k.f = vec2(p.x+o-j*l, p.y-r*w); k.h = hash32(vec2(r+sd*97.,j*7.3+3.1));
  k.seam = saturate(covP(p.y,w,-.0046,.0046,pw.y)+cov(k.f.x,-.004,.005,pw.x)+cov(k.f.x-l,-.005,.004,pw.x)); k.near = saturate(1.5-pw.y/.03); return k; }
float dots(vec2 d, float r, float w){ return 1.-smoothstep(r-w*.5, r+w*.5, length(d)); }
// what a mirror standing upright beside a roof sees overhead: clouds in one flat layer, drawn out along the canal, small and pale towards the horizon. e: colour of the light from above
vec3 skyMir(vec3 R, vec3 e){ float y = max(R.y,.02)+.10; vec2 p = R.xz/y+vec2(uTime*.010,0.); float c = vnoise(p*vec2(.95,.60)+3.)*.52+vnoise(p*vec2(2.3,1.45)+11.)*.30+vnoise(p*vec2(5.9,3.7)+5.)*.18, cl = smoothstep(.40,.64,c)*(.65+.7*vnoise(p*vec2(1.7,1.1)+31.)); return mix(mix(e,vec3(luma(e)),.45)*(.16+1.1*exp(-R.y*4.5)), mix(e,vec3(luma(e)),.7)*3.3, cl*smoothstep(.0,.12,R.y)); }
// batten, bamboo pole or strap that runs along the ship: d = distance to its middle, w half width, h height (m), sx = slope of the sunlight across the ship, rd 1 round, 0 flat with a bevel. x coverage, y shadow beside it, z tilt of its skin.
// Whatever lies across is wiped out by the speed of the run. These long lines are what remains sharp, and what draws the eye to the front
vec3 ribAt(float d, float w, float h, float sx, float rd, float pw){ float l = clamp(-sx*h,-.07,.07), q = clamp(d/w,-1.,1.); return vec3(cov(d,-w,w,pw), max(l < 0. ? cov(d,-w+l,-w,pw) : cov(d,w,w+l,pw), .6*(cov(d,-w-.007,-w,pw)+cov(d,w,w+.007,pw))), mix(sign(q)*smoothstep(.55,.95,abs(q))*.75, q*.85, rd)*saturate(1.7-pw/(w*1.2))); }
// lights of the two banks in a wet deck, where the mirrored ray leaves the screen and the screen-space reflections know nothing: signs and lit windows. A wet board draws a lamp out towards the eye, six times as long as wide:
// so the column (R.x) says which lamp it is, and the height only how much of it is left. Near by one lamp every eight metres, further on whole house fronts, at last the glow at the end of the street. b: blur
vec3 bankRow(float z, float c, float sd, float w0, float bz, float t, float y){ z /= c; float i = floor(z), f = abs(z-i-.5)*c; vec3 r = hash32(vec2(i,sd*5.+c)); float w = c*(w0+.16*r.x), q = fract(r.x*7.7+r.z*3.1), el = (1.+6.*r.y*r.y)/t; vec3 k = q < .34 ? vec3(1.,.13,.055) : q < .70 ? vec3(1.,.50,.15) : q < .79 ? vec3(.16,.42,.80) : q < .86 ? vec3(.80,.16,.36) : vec3(1.,.80,.52);
  return k*(1.-smoothstep(max(w-bz,0.),w+bz,f))*(.55+.9*r.y)*step(.20,r.z)*exp(-max(y-el,0.)/.13)*(1.-smoothstep(0.,.12,el-y)); }
vec3 bankLights(vec3 R, float b, float night){ float sd = R.x < 0. ? -1. : 1., t = min((15.5-vWPos.x*sd)/max(abs(R.x),.02), 260.), z = ringS(vWPos.z)-R.z*t, m = smoothstep(24.,48.,t), far = smoothstep(80.,200.,t), y = max(R.y,0.);
  vec3 c = mix(bankRow(z+.9*sin(z*.37+vWPos.z*.8)*b, 7.75, sd, .09, .75+b*t*.10, t, y), bankRow(z, 24., sd, .16, 2.4+b*t*.10, t, y)*.8, m), end = mix(vec3(.9,.34,.12), vec3(.55,.22,.42), smoothstep(.3,.7,vnoise(vec2(R.x*17.,3.))))*(.30+.7*vnoise(vec2(R.x*31.+9.,1.)))*exp(-y/.26);
  return mix(vec3(1.,.50,.17)*luma(c)*.8, c*6., night)*(1.-far)+end*night*2.2*(.25+.75*far); }
void roofSurf(inout Surf s, int t, float seed, vec3 V, vec3 Ng, vec3 dpx, vec3 dpy, float dist, vec4 se, float rs){
  float x = vOPos.x, u = -vOPos.z, a = abs(x), sgx = x < 0. ? -1. : 1.; vec2 pw = max(vec2(abs(dpx.x)+abs(dpy.x), abs(dpx.z)+abs(dpy.z)), vec2(1e-4)); float pm = max(pw.x,pw.y*.6), sx = uSunDir.x/max(uSunDir.y,.18)*rs*sgx;
  float feet = exp(-sq(x/.52))*(.62+.38*vnoise(vec2(x*2.+seed*9.,u*.35))), cl = vnoise(vec2(x*.9+seed*31.,u*.45))*.6+vnoise(vec2(x*2.7,u*1.3+seed*17.))*.4, edge = smoothstep(1.05,1.46,a);
  // long marks along the ship: rain, dragged ropes, brooms, a hundred years of straw sandals. They carry both the tone and the gloss of every roof
  float L1 = vnoise(vec2(x*15.+seed*50.,u*.38)), L2 = vnoise(vec2(x*46.+seed*21.,u*1.1+3.)), lin = .5+((L1-.5)*.44*saturate(1.6-pw.x/.05)+(L2-.5)*.26*saturate(1.6-pw.x/.017))*(.55+.75*FINE(vec2(x*4.1+seed*3.,u*.9)));
  // how wet the place is, how much moss it allows: by S. In the festival the decks are sprinkled against the dust
  float Sm = ringFlow(vWPos.z); vec2 mwt = vec2(.50,1.); mwt = mix(mwt, vec2(.36,.25), smoothstep(350.,400.,Sm)); mwt = mix(mwt, vec2(.50,1.1), smoothstep(670.,700.,Sm)); mwt = mix(mwt, vec2(.46,.3), smoothstep(800.,830.,Sm)); mwt = mix(mwt, vec2(.52,.7), smoothstep(1058.,1080.,Sm)); mwt = mix(mwt, vec2(.46,.0), smoothstep(1488.,1535.,Sm)); mwt = mix(mwt, vec2(.72,.0), smoothstep(1800.,1840.,Sm)); 
  if (Sm > 2015.) { mwt = mix(mwt, vec2(.62,.10), smoothstep(2022.,2040.,Sm)); mwt = mix(mwt, vec2(.42,.05), smoothstep(2296.,2314.,Sm)); mwt = mix(mwt, vec2(.46,.0), smoothstep(2552.,2572.,Sm)); mwt = mix(mwt, vec2(.44,.7), smoothstep(2790.,2820.,Sm)); mwt = mix(mwt, vec2(.60,.9), smoothstep(3040.,3080.,Sm)); mwt = mix(mwt, vec2(.34,.0), smoothstep(3302.,3322.,Sm)); mwt = mix(mwt, vec2(.36,.15), smoothstep(3560.,3590.,Sm)); mwt = mix(mwt, vec2(.52,.0), smoothstep(3815.,3845.,Sm)); mwt = mix(mwt, vec2(.50,1.), smoothstep(uLoop-14.,uLoop,Sm)); }
  vec3 alb; float rough, metal = 0., ao = 1., ns = .62, lev = 0., pol = .30, por = 1., polW = 1., glow = 1.; vec3 N = Ng, rib = vec3(0.), ribC = vec3(0.); float ribR = .4, coat = 0., catc = 0.;      // catc: petals and leaves that get caught here. lev: how high this board lies (water runs off it), pol: roughness of the polished marks, por: how much the ground drinks
  if (t == 0 || t == 4 || t == 5) {                    // planks: 0 oiled red cedar lengthwise, 4 tarred boards and 5 weathered cypress across, held down by two pairs of battens
    bool lng = t == 0; Plank k; if (lng) k = planks(vec2(u,x+1.525), .1907, 4.3, seed, pw.yx); else k = planks(vec2(x+1.6+.9*hash11(floor(u/.2389)+seed*7.),u), .2389, 5.2, seed, pw.xy);
    vec2 g = vec2(k.f.x+k.h.x*13., k.f.y+k.h.y*5.); surfLib(s, 3, g, .8); N = normalize(mix(Ng, s.N, saturate(1.3-dist*.03))); float lum = saturate(luma(s.albedo)*3.2), r7 = fract(k.h.x*7.31+k.h.z*3.7);
    vec3 c0 = t == 0 ? mix(vec3(.105,.050,.026), vec3(.215,.112,.058), k.h.z) : t == 4 ? mix(vec3(.036,.029,.0235), vec3(.088,.069,.053), k.h.z*k.h.z) : mix(vec3(.150,.106,.070), vec3(.250,.186,.128), k.h.z);
    // place on the board: g1 along, c1 across (-.5 .. .5); el, eb: metres to its long edge and to its end
    float g1 = lng ? u : x, c1 = k.f.y/k.sz.y-.5, el = k.sz.y*.5-abs(c1)*k.sz.y, eb = min(k.f.x,k.sz.x-k.f.x), pa = lng ? pw.x : pw.y, fk = saturate(1.6-pm/.006), kn = saturate(1.6-pm/.012); vec3 ac_ = lng ? vec3(rs,0.,0.) : vec3(0.,0.,-rs);
    // the year rings, cut lengthwise: flames down the middle, close straight lines towards the edges. Late wood is dark and hard and stands proud once feet and rain have worn the soft wood between
    float yy = (c1-(k.h.x-.5)*.9)*k.sz.y, dp = .016+.055*k.h.y+.075*(FINE(vec2(g1*.42+k.h.z*31., k.h.x*17.))-.3), rg = sqrt(yy*yy+dp*dp), sp = .0085+.0070*r7, rq = rg/sp+(FINE(vec2(g1*2.3+k.h.x*9., c1*7.))-.5)*.55, rf = fract(rq), late = smoothstep(.35,.86,rf)*(1.-smoothstep(.90,1.,rf)), rk = saturate(1.9-pa*max(abs(yy)/max(rg,1e-3),.12)/(sp*.42)); rk *= saturate(1.9-(lng ? pw.y : pw.x)*5.); late = mix(.36,late,rk);
    // sun and rain turn wood to silver, first where nobody walks and nobody oils
    vec3 grey = t == 4 ? vec3(.150,.138,.124) : vec3(.235,.218,.196); alb = c0*mix(.58,1.36,lum); float silver = saturate((t == 4 ? .10 : .20)+.58*smoothstep(.42,.75,cl)*(1.-.6*feet)+(k.h.y-.5)*.34); alb = mix(alb, grey*mix(.60,1.28,lum), silver*.8); alb *= mix(.74,1.24,r7)*(t == 5 ? .50 : t == 0 ? .74 : 1.);
    alb = mix(alb*1.13, alb*(t == 4 ? vec3(.60,.56,.53) : vec3(.55,.46,.40)), late*(t == 4 ? .75 : .85)); if (r7 > .955) alb = mix(alb, (t == 4 ? vec3(.085,.062,.044) : vec3(.30,.205,.125))*mix(.75,1.15,lum)*(1.-.35*late), .6); alb *= 1.-.30*edge*(1.-.5*cl); lev = (k.h.y-.5)*.045+.03*(late-.36)+.05*abs(c1);
    rough = s.rough*.35+.38+.10*(cl-.5)-.09*late; pol = t == 4 ? .20 : .27; if (t != 4) { rough += .13; ns = .45; polW = .18+.60*step(.78,r7); }      // only a board here and there is polished as a whole, or the deck is a white sheet under a high sun
    vec3 cv = lng ? vec3(c1,0.,0.) : vec3(0.,0.,c1); N = normalize(N+cv*.18*k.near+vec3(k.h.x-.5,0.,k.h.y-.5)*.052*saturate(1.6-dist*.02)+ac_*(yy < 0. ? -1. : 1.)*(smoothstep(.25,.80,rf)*(1.-smoothstep(.80,.88,rf))*.10-smoothstep(.86,.93,rf)*(1.-smoothstep(.96,1.,rf))*.26)*rk*abs(yy)/max(rg,1e-3));
    // forged nails, sunk a little: a dark ring where the iron has eaten into the wood, a worn bright crown
    vec2 q = vec2(eb-.055, abs(k.f.y-k.sz.y*.5)-k.sz.y*.27); float qr = length(q), nl = (1.-smoothstep(.0062-pm*.5,.0062+pm*.5,qr))*saturate(1.6-pm/.010), nr_ = exp(-sq(max(qr-.006,0.)/.006))*saturate(1.6-pm/.012); alb = mix(alb, vec3(.020,.015,.012), nr_*.80); alb = mix(alb, vec3(.115,.098,.085)*(.6+.6*lum), nl*.85); ao *= 1.-.35*nr_*(1.-nl);
    // each board has its own age: checks that open along the grain, a knot here and there, rust that runs from the nails, butt ends that drink water and go dark
    { float ck = vnoise(vec2(g1*1.3+k.h.y*31., c1*k.sz.y*150.+k.h.x*57.)), chk = smoothstep(.76,.84,ck)*fk; alb *= 1.-.82*chk; ao *= 1.-.4*chk; float st = vnoise(vec2(g1*2.1+k.h.x*19., c1*k.sz.y*61.)); alb *= mix(1., .70+.60*st, .85*saturate(1.6-pm/.02));
      vec2 kc = vec2((fract(g1*.55+k.h.z*5.)-.5)/.55, (c1-(k.h.x-.5)*.55)*k.sz.y); float ko = step(.66,fract(k.h.y*9.+floor(g1*.55+k.h.z*5.)*.37)), kr = length(kc*vec2(.55,1.))/.017; alb *= mix(1., mix(.30,1.,smoothstep(.55,1.25,kr))*(1.-.22*(.5+.5*sin(kr*9.))*(1.-smoothstep(1.,3.2,kr))), ko*kn);
      float dr = eb-.055, rust = exp(-sq(q.y/.0075))*smoothstep(.0,.015,dr)*(1.-smoothstep(.03,.22,dr))*(.35+.65*st)*saturate(1.6-pm/.010); alb = mix(alb, vec3(.060,.028,.014), rust*(t == 4 ? .3 : .6));
      alb *= mix(.46,1.,smoothstep(.0,.24,eb+(st-.5)*.16))*(1.-.34*(1.-smoothstep(.0,.024,el+(st-.5)*.012))*kn); float rnd = (1.-smoothstep(.0035,.0145,el+(st-.5)*.005))*kn; alb = mix(alb, alb*1.75+vec3(.013), rnd*.6*(.3+.7*cl)); N = normalize(N+ac_*(c1 > 0. ? 1. : -1.)*rnd*.62);
      // the joint: a groove a hand's nail deep, tow and pitch at its bottom. One looks at its far wall, and that one still has the light
      vec3 Vb = V*vec3(1.,1.,1.); float vt = (lng ? Vb.x*rs : -Vb.z*rs)/max(Vb.y,.12), sd_ = c1 > 0. ? el : -el, wl_ = k.seam*smoothstep(-.0046,.0046,sd_*(vt < 0. ? -1. : 1.))*saturate(abs(vt)*1.4)*saturate(1.6-pa/.004); float pitch = t == 4 ? 1. : .35; alb = mix(alb*(1.-.95*k.seam), alb*.42, wl_); ao *= 1.-.8*k.seam*(1.-.5*wl_); rough = mix(rough,mix(.85,.30,pitch*fk),k.seam); lev -= .04*k.seam; }
    if (!lng) { rib = max(ribAt(a-.575,.0225,.022,sx,0.,pw.x), vec3(-1.)); vec3 r2 = ribAt(a-1.135,.0225,.022,sx,0.,pw.x); if (abs(a-1.135) < .2) rib = r2; ribC = (t == 4 ? vec3(.052,.043,.035) : vec3(.255,.182,.118))*(.65+.7*vnoise(vec2(x*160.,u*1.1+seed*9.)))*mix(.8,1.1,hash11(floor(u/2.87)+a*3.)); ribR = .30; }
  } else if (t == 1) {                                 // ajiro: mats woven from split bamboo in a two-over-two twill, 1.5 x .9 m, bound with dark cloth, held down by bamboo: across (geometry) and along
    vec2 m = vec2(x+1.525, u), c = vec2(1.525,.90), i = floor(m/c), f = m-i*c; vec3 h = hash32(i+seed*50.); const float W = .030; vec2 g = m/W+.10*(sin(m*41.+h.xy*40.)+sin(m*67.+h.yx*60.)), j = floor(g), fr = g-j; bool warp = mod(j.x+j.y,4.) < 1.5; float ac = warp ? fr.x : fr.y, al = warp ? fr.y : fr.x;      // split by hand: no strip is as wide as the next one
    // the weave goes by the footprint of the pixel in each direction, long before two strips share one: what fades too late crawls in saw-tooth bands under a running man. What is left then is tone, seams, wear and long streaks
    vec2 kf = 1.-smoothstep(vec2(.28,.22),vec2(.66,.52),pw/W); float nr = kf.x*kf.y, fk = saturate(1.6-pm/.0036), e2 = warp ? mod(j.x+j.y,4.) : mod(j.x+j.y-2.,4.), lng = ((e2 < .5 ? 0. : 1.)+al)*.5; vec3 q3 = hash32((warp ? vec2(j.x,j.y-e2) : vec2(j.x-e2,j.y+.5))+seed*31.); float id_ = warp ? j.x : j.y+371.;
    float gapS = smoothstep(.0,.08,ac)*(1.-smoothstep(.92,1.,ac)), dive = smoothstep(.0,.14,lng)*(1.-smoothstep(.86,1.,lng)); surfLib(s, 29, vec2(warp ? m.y : m.x, ac*.05+hash11(id_)*3.), .5); float lum = saturate(luma(s.albedo)*1.9), fib = FINE2(vec2((id_+ac)*6.5, (warp ? m.y : m.x)*11.+id_*3.1));
    // every mat has its own age: fresh straw yellow beside brown and grey ones, so that the row of mats beats time under his feet. Rain has left rings and dark places
    vec3 c0 = mix(vec3(.112,.080,.045), vec3(.300,.228,.130), h.z); c0 = mix(c0, vec3(.150,.132,.106)*(.75+.5*h.z), .75*step(.72,h.x)); { float sn = vnoise(vec2(x*2.3+h.x*9.,u*1.7+h.y*9.))*.6+vnoise(vec2(x*7.1,u*6.3))*.4; c0 *= mix(.56,1.14,smoothstep(.26,.66,sn)); }
    float lane = saturate(feet*1.15), flesh = step(.80,q3.y)*nr;
    alb = c0*(.72+.56*mix(.5,q3.x,max(nr,.25*kf.x)))*mix(.80,1.16,lum)*(1.+.42*(fib-.5)*fk); alb *= mix(vec3(1.), warp ? vec3(1.10,1.03,.92) : vec3(.93,.96,.99), nr); alb = mix(alb, alb*1.28+vec3(.012,.009,.005), flesh*.8); alb *= mix(.80,mix(.26,1.,gapS)*mix(.60,1.,dive),nr); alb *= 1.+.07*cos(1.5708*(g.x+g.y))*(1.-smoothstep(.9,2.1,(pw.x+pw.y)/W))*(1.-.6*nr);      // the diagonal rib of the twill, four strips long, is seen twice as far as the strips
    ao *= mix(.90,mix(.6,1.,gapS*dive),nr);
    rough = .54+.16*(cl-.5)+.10*(fib-.5)*fk+.09*flesh+.05*(1.-nr); pol = .42; polW = .55; lev = (h.y-.5)*.04;
    { vec3 ax = warp ? vec3(rs,0.,0.) : vec3(0.,0.,-rs), lx = warp ? vec3(0.,0.,-rs) : vec3(rs,0.,0.); float ed = ac-.5, up_ = step(.968,q3.z)*nr, le = up_*smoothstep(.35,1.,lng), hole = step(q3.z,.0045)*nr*.8; N = normalize(Ng+(ax*(sign(ed)*smoothstep(.26,.5,abs(ed))*.24+ed*.10+(q3.y-.5)*.05)+lx*((lng-.5)*.24+le*.42))*nr); alb *= (1.+.45*le)*(1.-.80*hole); ao *= 1.-.6*hole; }      // flat strips with a narrow round edge; here and there an end has sprung up, or a piece is missing
    alb *= mix(vec3(1.), vec3(.70,.63,.54), lane*.80); rough = mix(rough,.42,lane*.75); ns = .50; alb = mix(alb, vec3(.170,.145,.105)*(.7+.6*lum), .30*smoothstep(.4,.8,cl)*(1.-lane));      // straw sandals have polished a dark lane into the skin of the bamboo, beside it lies the dust
    float dL = min(min(f.y,c.y-f.y)-.020, min(f.x,c.x-f.x)-.028), wn = vnoise(vec2(x*13.+seed*5.,u*13.)), du = exp(-max(dL,0.)/.045)*smoothstep(.30,.70,wn*.6+cl*.4); alb = mix(alb, vec3(.215,.182,.132)*(.7+.5*fib), du*.55*(1.-.6*lane)); rough = mix(rough,.82,du*.6); catc = .42*exp(-max(dL,0.)/.05);
    float bd = max(1.-cov(f.x,.028,c.x-.028,pw.x), 1.-cov(f.y,.020,c.y-.020,pw.y)), gp = max(1.-cov(f.x,.005,c.x-.005,pw.x), 1.-cov(f.y,.005,c.y-.005,pw.y)); alb = mix(alb, mix(vec3(.017,.020,.028), vec3(.070,.062,.052), smoothstep(.45,.75,wn+.25*feet))*(.7+.6*h.y), bd*.9); rough = mix(rough,.9,bd); N = normalize(mix(N,Ng,bd)); alb *= 1.-.8*gp; ao *= 1.-.6*gp;
    rib = ribAt(a-.80,.019,.030,sx,1.,pw.x); { float nd = fract(u/.46+hash11(sgx+seed*7.)*5.)*.46-.23; ribC = mix(vec3(.225,.170,.082), vec3(.120,.092,.055), smoothstep(.35,.8,vnoise(vec2(u*1.7,sgx*4.+seed*9.))))*(1.-.6*exp(-sq(nd/.010)))*(1.+.5*exp(-sq((nd-.018)/.010))); } ribR = .24;
  } else if (t == 2) {                                 // old copper roof (dobanbuki): long narrow sheets folded together, brown gone green evenly over a hundred years. Rain has drawn fine streaks down it, feet keep a brown path
    vec2 c = vec2(.4357,2.866); float col_ = floor((x+1.525)/c.x); vec2 m = vec2(x+1.525, u+.955*mod(col_,3.)); vec2 i = floor(m/c), f = m-i*c; vec3 h = hash32(i+seed*50.);
    float st1 = vnoise(vec2(x*52.+seed*90.,u*.55)), st2 = vnoise(vec2(x*19.+seed*30.,u*.28+7.)), st3 = vnoise(vec2(x*130.,u*1.4)), nr = saturate(1.6-pm/.02), str = mix(.5,st1,nr)*.42+st2*.38+mix(.5,st3,saturate(1.6-pm/.008))*.20, grn = vnoise(m*24.)*.6+vnoise(m*61.)*.4;
    float run_ = vnoise(vec2(x*37.+seed*11.,u*.21)), gr = saturate(.54+(str-.5)*1.25+(h.z-.5)*.34+(cl-.5)*.45+.20*edge-.42*feet-.30*smoothstep(.62,.80,run_)*nr);      // rain runs in the same few lines for a hundred years: there the copper stays brown
    vec3 br = mix(vec3(.050,.031,.021), vec3(.150,.086,.048), str*.7+h.x*.3), vg = mix(vec3(.036,.080,.066), vec3(.120,.215,.172), saturate(.5+(st2-.5)*.9+(grn-.5)*.35*nr)); alb = mix(br, vg, gr*.86); alb = mix(alb, vec3(.20,.265,.22), .24*smoothstep(.72,.92,st1)*gr*nr); alb = mix(alb, vec3(.190,.112,.064), feet*.36);
    metal = mix(.80,.05,gr); rough = mix(.25,.60,gr)-.07*feet+.12*(grn-.5)*nr; ns = .8; pol = .20; por = .5; N = normalize(Ng+vec3((h.x-.5)*.030+(st2-.5)*.020,0.,(h.y-.5)*.022)*saturate(1.5-dist*.012));
#if DETAIL > 1
    { // beaten by hand and walked on: shallow dents, a crust of verdigris that has flaked off in spots and shows the bright metal, solder at the folds
      float e = .012, d0 = vnoise(m*13.+h.xy*5.); N = normalize(N+vec3(vnoise((m+vec2(e,0.))*13.+h.xy*5.)-d0, 0., -(vnoise((m+vec2(0.,e))*13.+h.xy*5.)-d0)*rs)*vec3(rs,1.,1.)*.55*saturate(1.6-pm/.020)); float fl = smoothstep(.70,.78,vnoise(m*41.+7.)*.6+vnoise(m*97.)*.25+(1.-gr)*.22)*saturate(1.7-pm/.008); alb = mix(alb, vec3(.42,.20,.105), fl*.75); metal = mix(metal,.95,fl); rough = mix(rough,.24,fl); alb = mix(alb, vg*.55, .5*smoothstep(.60,.70,vnoise(m*57.+3.))*gr*nr); }
#endif
    // the standing fold between two sheets: a rib 1.5 cm wide, light on its edge, dark beside it; the cross joint is only a thin lap
    float dx_ = mod(x+1.525+c.x*.5,c.x)-c.x*.5, lap = covP(m.y,c.y,-.005,.005,pw.y), lp2 = covP(m.y,c.y,.005,.030,pw.y); alb *= 1.-.60*lap; alb *= 1.+.22*lp2; ao *= 1.-.3*lap; rib = ribAt(dx_,.0095,.024,uSunDir.x/max(uSunDir.y,.18)*rs,1.,pw.x); rib.z *= sgx; ribC = mix(vec3(.30,.175,.100), vec3(.150,.235,.190), gr*.7); ribR = .26;
  } else if (t == 6) {                                 // cedar bark (sugikawabuki): strips of bark laid course over course, pressed down by long split bamboo. Every course is a flat step with a torn lip; fibres run with the ship
    const float C = .122; float fib = vnoise(vec2(x*120.,u*4.))*.6+vnoise(vec2(x*310.,u*11.))*.4, fk = saturate(1.6-pm/.007), y = u+(vnoise(vec2(x*1.7+seed*31.,u*.7))-.5)*.040, rw = floor(y/C), b0 = (rw+.46*(hash11(rw*3.7+seed*41.)-.5))*C, nr = saturate(1.8-pw.y/.030);      // gone before two courses share a pixel, or the sun draws rings of interference on the roof
    if (y < b0) { rw -= 1.; b0 = (rw+.46*(hash11(rw*3.7+seed*41.)-.5))*C; } else { float b1 = (rw+1.+.46*(hash11((rw+1.)*3.7+seed*41.)-.5))*C; if (y >= b1) { rw += 1.; b0 = b1; } }
    float h = hash11(rw*5.1+seed*23.), pcw = .11+.13*fract(h*7.7), pc = (x+1.6)/pcw+h*5., st = floor(pc), h2 = hash12(vec2(st,rw+seed*70.)), f = y-b0+(h2-.5)*.024*nr+(vnoise(vec2(x*42.,rw*3.))-.5)*.016*nr, wx = vnoise(vec2(x*1.6+seed*9.,u*.5));      // pieces a hand to two hands wide, each torn off at its own length
    alb = mix(vec3(.030,.021,.016), vec3(.105,.073,.050), saturate(mix(.45,h2,nr)*.9+(wx-.5)*.5)); alb = mix(alb, vec3(.150,.140,.126), .60*step(.76,h2)*nr+.12); alb *= .50+1.0*mix(.5,fib,fk); { float sg = fract(pc), sp = (1.-smoothstep(.0,.05,min(sg,1.-sg)))*nr*saturate(1.6-pm/.012); alb *= 1.-.6*sp; ao *= 1.-.3*sp; }
    float drk = (1.-smoothstep(.006,.020,f))*nr, lt_ = smoothstep(.012,.022,f)*(1.-smoothstep(.026,.060,f))*nr, ms = smoothstep(.50,.80,wx*.5+cl*.5+.20*edge)*(1.-feet)*mwt.y; alb = mix(alb, alb*1.7+vec3(.012), lt_*.7); alb = mix(alb, vec3(.040,.052,.022)*(.6+.8*fib), ms*(.35+.5*(1.-smoothstep(.0,.06,f))*nr)); alb *= 1.-.82*drk; ao *= 1.-.5*drk;
    alb = mix(alb, vec3(.098,.076,.058)*(.6+.8*mix(.5,fib,fk)), .35*feet); rough = .80; pol = .44; lev = (h2-.5)*.10-.06*drk; N = normalize(Ng+vec3((h2-.5)*.07*rs,0.,(.05+.20*lt_)*rs)*nr+vec3((fib-.5)*.26,0.,0.)*fk);
    rib = ribAt(a-.66,.017,.026,sx,1.,pw.x); if (abs(a-1.27) < .15) rib = ribAt(a-1.27,.017,.026,sx,1.,pw.x); { float nd = fract(u/.52+hash11(sgx+floor(a*1.02)*3.+seed*7.)*5.)*.52-.26; ribC = mix(vec3(.205,.158,.080), vec3(.105,.084,.054), smoothstep(.3,.8,vnoise(vec2(u*1.3,sgx*4.+a+seed*9.))))*(1.-.6*exp(-sq(nd/.010))); } ribR = .26;
  } else if (t == 7) {                                 // smoked clay tiles laid in overlapping courses, half a tile apart: every course ends in a rounded lip towards the stern. Silver grey, each from another corner of the kiln, moss in the joints
    const vec2 C = vec2(.2773,.2354); float rw = floor(u/C.y), f = u-rw*C.y; vec2 q = vec2(x+1.525+C.x*.5*mod(rw,2.), 0.); float cn = floor(q.x/C.x), g = q.x-(cn+.5)*C.x; vec3 h = hash32(vec2(cn+seed*50.,rw+seed*13.)); float nr = saturate(1.7-pm/.045), fk = saturate(1.6-pm/.010), n = vnoise(vec2(x,u)*23.+h.xy*9.)*.6+vnoise(vec2(x,u)*71.)*.4;
    float sk = (h.x-.5)*.010, fy = f+sk*(g/C.x)*2.-(h.y-.5)*.006, lip = cov(fy,-.004,.013,pw.y), shd = cov(fy,-.020,-.002,pw.y)+cov(fy,C.y-.020,C.y+.01,pw.y), jt = covP(q.x,C.x,-.0028,.0028,pw.x)*(1.-lip*.5);
    alb = mix(vec3(.022,.024,.028), vec3(.082,.087,.095), saturate(mix(.5,h.z,nr)*.80+(n-.5)*.35+.08)); if (h.y > .93) alb = mix(alb, vec3(.085,.055,.038), .7*nr); alb = mix(alb, vec3(.125,.125,.120), .22*smoothstep(.45,.8,cl)+.10*feet);
    float ms = smoothstep(.52,.78,vnoise(vec2(x*5.+seed*7.,u*4.3))*.55+edge*.35+cl*.2)*saturate(exp(-f*26.)+exp(-sq(g*2./C.x-sign(g))*40.)*.8+.12)*min(mwt.y,1.); alb = mix(alb, vec3(.034,.046,.017)*(.6+.8*n), ms*.8*(1.-feet));
    alb = mix(alb, alb*1.7+vec3(.018), lip*.60); alb *= (1.-.72*saturate(shd))*(1.-.70*jt); ao *= 1.-.55*saturate(shd)-.35*jt; alb *= 1.+.16*(f/C.y-.5)*nr; rough = mix(.36+.24*(n-.3)+.14*(h.x-.5), .85, max(ms*.8,jt*.6)); pol = .22; por = .55; ns = .85; lev = (h.y-.5)*.06-.08*saturate(shd);
    N = normalize(Ng+vec3(((h.x-.5)*.045+g/C.x*.16)*rs,0.,((h.y-.5)*.035+.030)*rs)*nr*(1.-jt)+vec3((n-.5)*.05,0.,lip*.75*rs)*fk);
  } else {                                             // 3: black lacquer over broad boards, vermilion border between two gold lines. Rubbed to a mirror, but never an empty black sheet: this fills a third of the screen, so grain, joints and edges have to be there at arm's length
    Plank k = planks(vec2(u,x+1.525), .3813, 8.6, seed, pw.yx); float s1 = vnoise(vec2(x*88.+seed*50.,u*.62)), s2 = vnoise(vec2(x*230.+7.,u*1.9+seed*9.)), fk = saturate(1.6-pw.x/.007), fk2 = saturate(1.6-pw.x/.0028), w = vnoise(vec2(x*7.+seed*9.,u*.8))*.5+vnoise(vec2(x*23.,u*2.7))*.5, dust = smoothstep(.45,.85,cl)*(1.-.5*feet), e1 = min(u,17.2-u), cb = k.f.y/k.sz.y-.5;
    // every board has its own slight tilt and crown: the sky breaks from board to board, and that is what shows how fast they rush past
    N = normalize(Ng+vec3((cb*.050+(k.h.x-.5)*.022)*k.near*rs+(vnoise(vec2(x*3.1+seed*7.,u*.9))-.5)*.016,0.,(k.h.y-.5)*.010+(vnoise(vec2(x*1.3,u*1.6+seed*5.))-.5)*.014));
    // wiped lacquer (fuki-urushi) in the field: the coats are thin and brown like tea, and the grain of the wood stands in them, clearest where feet have thinned them out (and at night and in the halls; under the sky the coat shows the sky: there the wood is a breath under the mirror); towards the border and in patches they lie thick and black
    float yy = (cb-(k.h.x-.5)*.8)*k.sz.y, dp = .030+.080*k.h.y+.10*(FINE2(vec2(u*.40+k.h.z*31.,k.h.x*17.))-.3), rg = sqrt(yy*yy+dp*dp), sp = .012+.008*k.h.z, rq = rg/sp+(FINE2(vec2(u*2.1+k.h.x*9.,cb*9.))-.5)*.7, rf = fract(rq), rk = saturate(1.9-pw.x*max(abs(yy)/max(rg,1e-3),.12)/(sp*.42))*saturate(1.9-pw.y*5.), late = mix(.36, smoothstep(.30,.84,rf)*(1.-smoothstep(.88,1.,rf)), rk), pore = FINE2(vec2(x*310.,u*7.+k.h.y*9.));
    float thin = saturate(.20+.70*smoothstep(.30,.72,cl*.6+w*.4)+(k.h.z-.5)*.60+.20*feet-.65*edge); float dim = max(uNight, smoothstep(796.,812.,Sm)*(1.-smoothstep(1050.,1066.,Sm))); vec3 tea = mix(.10,.38,dim)*mix(vec3(.036,.0165,.0088), vec3(.086,.0385,.0190), k.h.y)*mix(1.40,.50,late)*mix(1.,.62+.76*pore,saturate(1.6-pw.x/.0030));
    // feet have left hair scratches along the ship and a satin path; at the joints and at both ends the edges are rubbed down to the red ground and the bare wood
    float js = k.sz.y*.5-abs(k.f.y-k.sz.y*.5), rub = (1.-smoothstep(max(.0035-pw.x*.6,-.006),.012+.010*w+pw.x*.6,js-(w-.5)*.008))*(.35+.65*smoothstep(.30,.62,w))*.012/(.012+pw.x*.7), wear = saturate(rub*.75+(1.-smoothstep(.0,.06,e1-(w-.4)*.10))+smoothstep(.90,.95,s1)*smoothstep(.55,.75,w)*feet*fk), hair = smoothstep(.70,.90,s2)*fk2*.5+smoothstep(.72,.88,s1)*fk*.5, lane = saturate(feet*1.10);
    alb = mix(vec3(.0050,.0040,.0038), tea, thin); alb = mix(alb, mix(vec3(.082,.020,.010), vec3(.125,.076,.045), smoothstep(.45,.8,w)), wear*.75); alb += vec3(.016,.0135,.0110)*hair*(.35+.65*lane)*.6+vec3(.0100,.0085,.0070)*dim*lane*(.4+.6*lin)*mix(1.,.5+pore,fk2);
    rough = .040+.08*dust*smoothstep(.45,.70,lin)+lane*(.012+.040*lin+.05*hair)+.24*wear; pol = .05; por = .12; ns = 1.; s.f0 = .040; coat = (1.-wear)*(1.-.15*lane); N = normalize(N+vec3(sign(k.f.y-k.sz.y*.5)*rs*rub*.20*saturate(1.5-pw.x/.005),0.,0.));      // further away than some three metres the edge is thinner than a pixel: there its highlight would break into dots
   
#if DETAIL > 1
    { // what one sees only where a light lies in it: fine swirls of the polishing cloth, the bloom of hands and rain drops that have dried
      vec2 q1 = mat2(.83,.56,-.56,.83)*vec2(x,u), q2 = mat2(.47,-.88,.88,.47)*vec2(x,u); float sw = max(1.-abs(vnoise(vec2(q1.x*7.,q1.y*260.+3.*sin(q1.x*5.)))-.5)*9., 1.-abs(vnoise(vec2(q2.x*6.+9.,q2.y*230.+3.*sin(q2.x*4.)))-.5)*9.), sm = smoothstep(.56,.80,vnoise(vec2(x*3.7+seed*5.,u*3.1))*.6+vnoise(vec2(x*17.,u*15.))*.4); rough += (.050*max(sw,0.)*saturate(1.6-pm/.004)+.035)*sm; vec2 dc = floor(vec2(x,u)/.055); vec3 dh = hash32(dc+seed*31.); float dd = length(vec2(x,u)/.055-dc-.3-.4*dh.xy)/(.10+.22*dh.z*dh.z); rough += .026*exp(-sq((dd-1.)*5.))*step(.62,dh.x)*saturate(1.6-pm/.006); }
    { // gold dust sown into the last coat, denser towards the border
      vec2 gc = mat2(.80,.60,-.60,.80)*vec2(x,u)/.0068; gc += .9*vec2(vnoise(gc*.21),vnoise(gc*.21+7.)); vec2 gi = floor(gc); vec3 gh = hash32(gi+3.); float dens = smoothstep(.60,1.15,a+.35*(cl-.5))*.30*smoothstep(.25,.75,vnoise(vec2(x,u)*9.+seed*3.)), gd = step(gh.z,dens)*(1.-smoothstep(.08,.20,length(gc-gi-.2-.6*gh.xy)*(.6+1.3*fract(gh.z*37.)))), gk = saturate(1.7-pm/.0050); gd = mix(dens*.16, gd, gk)*(1.-smoothstep(1.150,1.160,a))*(1.-wear); alb = mix(alb, vec3(.80,.50,.15), gd); metal = gd; rough = mix(rough,.30,gd); N = normalize(N+vec3(gh.x-.5,0.,gh.y-.5)*.8*gd*gk); }
#endif
    float bd = cov(a,1.18,1.40,pw.x); { float ew = max(smoothstep(.62,.80,w+.25*smoothstep(1.34,1.40,a)), smoothstep(.80,.92,s1)*.8*fk); alb = mix(alb, mix(vec3(.285,.0165,.0050)*(.58+.62*w)*(1.+.30*(s1-.5)*fk), vec3(.040,.013,.008), ew*.75), bd); rough = mix(rough, .23+.10*w+.14*ew, bd); coat *= 1.-bd; ns = mix(ns, .42, bd); s.f0 = mix(s.f0, .036, bd); N = normalize(mix(N, Ng, bd*.6)); }      // vermilion has a soft sheen: as a mirror it would take the blue of the sky and turn to pink plastic
    float gl = cov(a,1.160,1.180,pw.x)+cov(a,1.400,1.420,pw.x); { float mz = mod(u,2.15)-1.075; gl += cov(length(vec2(a-1.29,mz)),.050,.066,pm)+cov(max(abs(a-1.29),abs(mz)),-1.,.020,pm); }              // gold: two lines and a coin with a square hole every 2.15 m
    gl = min(gl,1.)*(1.-.45*smoothstep(.55,.78,w)); alb = mix(alb, vec3(.88,.58,.20), gl); metal = max(metal,gl); rough = mix(rough,.20+.16*w,gl); alb *= 1.-.85*k.seam; ao *= 1.-.55*k.seam; ns *= 1.-.8*k.seam; coat *= 1.-k.seam; lev = -.05*k.seam;
  }
  // moss creeps in from the edges of the boards
  if ((t == 0 || t == 4 || t == 5) && mwt.y > .01) { float mk = smoothstep(.54,.80,vnoise(vec2(x*6.3+seed*23.,u*2.9))*.45+vnoise(vec2(x*31.,u*27.))*.20+edge*.42)*(t == 4 ? .5 : .8)*mwt.y; alb = mix(alb, vec3(.036,.048,.018)*(.6+.8*vnoise(vec2(x,u)*90.)), min(mk,1.)); rough = mix(rough,.9,mk); lev += .05*mk; }
  // the marks: darker and duller lines where dirt has settled, polished ones between them that take the light of the sky
  float gls = saturate(saturate((lin-.47)*3.4)*(.45+.55*smoothstep(.25,.7,cl+.35*feet))*polW+.30*feet); if (t != 3) { alb *= mix(.60,t == 0 || t == 5 ? 1.10 : 1.24,smoothstep(.12,.88,lin)); if (t != 1) alb = mix(alb, alb*1.18+vec3(.006), feet*(1.-metal)); rough = mix(rough, pol, gls*.80); s.f0 = mix(t == 0 || t == 5 || t == 6 ? .015 : .040,.060,saturate(gls));      // dry silvered wood has pores and no skin: with the sheen of varnish a low sun turns it to paper
    ns = mix(ns,1.,saturate(gls)); }
  if (rib.x+rib.y > .001) { alb *= 1.-.72*saturate(rib.y)*(1.-rib.x); ao *= 1.-.4*saturate(rib.y)*(1.-rib.x); alb = mix(alb, ribC, rib.x); rough = mix(rough, ribR, rib.x); metal *= 1.-.6*rib.x; ns = mix(ns,1.,rib.x); N = normalize(mix(N, normalize(Ng+vec3(rib.z*rs*sgx,0.,0.)), rib.x)); lev += .5*rib.x; }
  // water: dew at dawn, sprinkled decks at the festival, spray of the falls, melting snow, rain on the last night. It stands in shallow hollows as a mirror (not on mats and bark, they drink it), the wood round them is dark and damp, and the wind of the ride draws a thin film out along the ship. Feet break it up, joints drain it
  float rain = se.w, pn = vnoise(vec2(x*.95+seed*13.,u*.30+seed*5.))*.55+vnoise(vec2(x*2.7+3.,u*.80+seed*3.))*.27+vnoise(vec2(x*8.3,u*2.3))*.18-lev-.10*feet, th = mix(.88,.44,mwt.x), sf = .030+min(pm,.02)*.8, damp = smoothstep(th-.24,th-.02,pn), lies = (1.-rib.x)*(t == 1 || t == 6 ? 0. : 1.), pud = smoothstep(th-sf*.5,th+sf,pn)*lies, men = smoothstep(th-.040-sf*.5,th-.012,pn)*(1.-smoothstep(th+.004,th+.030+sf,pn))*lies, film = saturate(max(mwt.x*1.3*smoothstep(.44,.70,lin*.35+cl*.65), rain*(.55+.45*smoothstep(.2,.5,pn+lin*.2))));
  { float wt = max(damp*.9,film)*(t == 1 ? .50 : t == 5 ? .42 : t == 0 || t == 6 ? .55 : 1.); alb *= 1.-(.52*wt)*por*(1.-metal); rough = mix(rough, min(rough, mix(t == 6 ? .34 : .24, .15, max(rain,.5*damp))+.10*feet*rain), wt); s.f0 = mix(s.f0, .075, wt*(t == 3 ? .3 : 1.)); ns = mix(ns, 1., wt); N = normalize(mix(N, Ng, wt*(.35+.30*rain)));
    alb *= 1.-.30*pud*por; rough = mix(rough, .060, pud); s.f0 = mix(s.f0, t == 3 ? .050 : .092, pud); rough = mix(rough, .13, men*.8); s.f0 = mix(s.f0, .155, men*(t == 3 ? .3 : 1.)); float drp = rain*saturate(1.6-pm/.012); N = normalize(mix(N, normalize(Ng+vec3(vnoise(vec2(x*9.,u*9.+uTime*2.6))-.5,0.,vnoise(vec2(x*9.+5.,u*9.-uTime*2.2))-.5)*(.022+.03*drp)), pud*.94)); }
  float en = min(u, 17.2-u); ao *= mix(.6,1.,smoothstep(0.,.05,en))*mix(1.,.62,smoothstep(1.36,1.46,a)); alb *= mix(.60,1.,smoothstep(0.,.34,en+(lin-.5)*.3));                       // shade beside the rim, dirt at both ends
  s.albedo = alb*vCol.rgb; s.metal = metal; s.rough = clamp(rough,.045,1.); s.N = N; s.ao = ao*vCol.a; s.coat = coat*(1.-metal); s.specOcc = ns;
  // at night the lanterns of the boats beside this one and of the banks reach the roof from both sides: a warm light that is strongest along the edges, in soft pools one lantern apart. Without it a dark roof is a hole under his feet
  { float po = .70+.30*cos(u*4.39), wide = smoothstep(.35,1.7,a), gs = 1.-smoothstep(.10,.50,rough); s.emissive = (alb*vCol.rgb+.004)*vec3(1.,.56,.27)*uNight*(.12+.52*wide*po)*ao;
    // black lacquer and wet clay have hardly any colour that could take this light: their coat does, as a long soft sheen inside both edges that dies away towards the middle, broken by joints, scratches and dust
    s.emissive += vec3(1.,.53,.25)*uNight*(.30+.70*gs)*(.0028+.007*wide+.030*exp(-sq((a-1.18)/.27))*po)*(.50+lin)*glow*ao*ns; }
#if !DECK_MIR
  if (uNight > .05 && dist < 60. && s.rough < .42) { vec3 R = reflect(-V,normalize(mix(Ng,N,.30))); float o = smoothstep(.20,.36,R.y)*(1.-smoothstep(.24,.42,s.rough)); if (o > .01 && Sm > 1500.) s.emissive += bankLights(R, .35+s.rough*1.6, smoothstep(1780.,1830.,Sm))*mix(.35,1.45,lin)*mix(.45,1.15,smoothstep(.25,.65,vnoise(vec2(x*2.6+seed*11.,u*.9))))*(s.f0+(1.-s.f0)*pow(saturate(1.-dot(N,V)),5.))*o*uNight*ao; }
#endif
  litter(s, vec4(se.xyz,0.), vec2(x*rs,u*rs+seed*40.), 1., .30+.9*edge-.42*feet+.3*exp(-en*1.6)+catc, pm, dist, vec2(1.,-1.));
  if (se.z > .01) s.emissive += s.albedo*vec3(1.,.50,.21)*uNight*.34*smoothstep(.75,1.5,a)*(.45+.55*cos(u*4.39))*smoothstep(.25,.55,luma(s.albedo))*saturate(.4+.6*s.N.y);      // the snow at the rim lies in the light of the lantern rows
}
`;
const SURF = (inst) => /* glsl */`
  int id = int(vMat.x+.5); float em = vMat.y/255.; em = em*em*60.; vec4 I = ${inst ? 'vInst' : 'vec4(0.,0.,vSeed,981000.)'}; int name = int(I.x*.125+.01), kind = int(I.x+.5)-8*name; float rs = mod(I.y+.1,2.) > 1. ? -1. : 1.;
  vec3 dpx = dFdx(vOPos), dpy = dFdy(vOPos); vec2 ux = dFdx(vUv), uy = dFdy(vUv); float dist = length(cameraPosition-vWPos); vec4 se = season(); bool solid = false;
  if (id < 40) {
    surfLib(s, id, vUv, 1.); s.albedo *= vCol.rgb*(id == 3 ? (vMat.w > 239.5 ? 2.6 : 1.55) : id == 2 ? 1.25 : 1.);      // boats are oiled every spring: their timber is younger than that of the houses. seed 240: pale new paulownia (chests)
     s.rough = clamp(s.rough+(vMat.z-128.)/128., .04, 1.); s.emissive = s.albedo*em*1.3; solid = true;
  } else if (id < 60) { specialSurf(s, id, V, Ng, id == 40 || id == 48 ? em*${inst ? '(.7+.6*hash11(I.z*77.))' : '1.'} : em);
  } else if (id < ${TS.NAME}) { roofSurf(s, id == ${TS.ROOF} && I.z > .60 ? 6 : id == ${TS.ROOF + 2} && I.z > .52 ? 7 : id-${TS.ROOF}, I.z, V, Ng, dpx, dpy, dist, se, rs);${inst ? ` { // the chain between two hulls lies on the last metre of the roof: it presses a shadow into the deck
    float fl = floor(mod(I.y+.01,8.)), u = -vOPos.z, near_ = rs > 0. ? u : 17.2-u, e = near_ < 8.6 ? (mod(floor(fl*.5+.01),2.) > .5 ? 9. : near_) : (fl > 3.5 ? 9. : 17.2-near_), k = exp(-sq((abs(vOPos.x)-1.30)/.075))*(1.-smoothstep(.98,1.08,e)); s.albedo *= 1.-.55*k; s.ao *= 1.-.60*k; s.emissive *= 1.-.6*k; }` : ''}
  } else if (id == ${TS.NAME}) {                 // name board, uv 0..1. vCol.r: 1 = plain wood with black ink, 0 = black lacquer with gold letters
    vec2 q = vec2((float(name%2)+clamp(vUv.x,.004,.996))*.5, 1.-(float(name/2)+1.-clamp(vUv.y,.01,.99))/5.), k = vec2(.5,.2); float m = smoothstep(.25,.65,atl(uNames,q,ux*k,uy*k).r), pl = step(.5,vCol.r); surfLib(s, 3, vUv*vec2(2.,.4)+I.z*9., .7); float cut = 0.;
#if DETAIL > 1
    { mat3 tb = tbn(Ng, vRel, vUv*vec2(1.86,.44)); vec2 e = vec2(.0040,.0072); vec2 gr = vec2(smoothstep(.10,.80,atl(uNames,q+vec2(e.x,0.)*.5,ux*k,uy*k).r)-smoothstep(.10,.80,atl(uNames,q-vec2(e.x,0.)*.5,ux*k,uy*k).r), smoothstep(.10,.80,atl(uNames,q+vec2(0.,e.y)*.5,ux*k,uy*k).r)-smoothstep(.10,.80,atl(uNames,q-vec2(0.,e.y)*.5,ux*k,uy*k).r)); cut = saturate(length(gr)*1.3); s.N = normalize(s.N+(tb[0]*gr.x+tb[1]*gr.y)*.85*saturate(1.8-dist*.07)); s.ao *= 1.-.35*max(m,cut)*step(gr.y,.2); }      // the letters are cut into the board, a hand's nail deep, and filled with black or gold
#endif
    vec3 wd = mix(vec3(.0085), s.albedo*1.35+vec3(.10,.065,.03), pl), ink = mix(vec3(.86,.56,.19), vec3(.012,.011,.010), pl); s.albedo = mix(wd, ink, m); s.metal = m*(1.-pl); s.rough = mix(mix(.16,s.rough,pl), mix(.32,.5,pl), m); s.coat = mix((1.-m)*.9, .35+.5*m, pl); s.emissive = s.albedo*em*uLampB; solid = true;
  } else if (id == ${TS.PLATE}) {              // brass plate: 第 + six figures + 塊, uv 0..1
    float c = floor(vUv.x*8.), n = floor(I.w+.5), d = c < .5 ? 10. : c > 6.5 ? 11. : floor(mod(n/pow(10.,6.-c)+.0004,10.)); vec2 k = vec2(8./12.,1.); float m = smoothstep(.3,.7,atl(uDigT, vec2((d+clamp(fract(vUv.x*8.),.03,.97))/12., vUv.y), ux*k, uy*k).r);
    surfLib(s, 24, vUv*vec2(.6,.1), .6); s.albedo = mix(vec3(.72,.48,.19), vec3(.045,.028,.014), m)*vCol.rgb; s.metal = 1.-m*.7; s.rough = mix(.30,.75,m); s.ao *= 1.-.4*m; s.emissive = s.albedo*em*uLampB; solid = true;
  } else if (id == ${TS.LANT}) {               // paper lantern of the library with a character on it: uv.x 0..1 round, seed = field of bt-ink
    specialSurf(s, 51, V, Ng, em); float f = floor(vMat.w+.5); vec2 q = vec2((vUv.x-.25)*3.4, (vUv.y-.5)*1.5+.5); if (q.x < 0. || q.x > 1.) q.x = (vUv.x-.75)*3.4; vec2 k = vec2(3.4*.25,1.5*.5); float in_ = step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);
    float m = atl(uInk, vec2((mod(f,4.)+clamp(q.x,.02,.98))*.25, 1.-(floor(f*.25)+1.-clamp(q.y,.02,.98))*.5), ux*k, uy*k).r*in_*step(f,7.5); { float red = smoothstep(.45,.75,vCol.r-vCol.g), v_ = vUv.y-.42, cr = pow(saturate(dot(Ng,V)),1.5)*exp(-v_*v_*7.); s.emissive = mix(s.emissive, mix(s.emissive*vec3(.42,.42,.42), vec3(1.,.40,.12)*s.emissive.r*1.05, .85*cr*cr), red); s.emissive *= mix(1., mix(.46,1.55,cr), mix(.45,1.,red)); } s.albedo *= 1.-.9*m; s.emissive *= 1.-.86*m;
  } else if (id == ${TS.INK} || id == ${TS.CLOTH}) {      // dyed cloth: INK carries a white motif (seed = field of bt-ink; seed 8: uv is a place in the atlas itself), CLOTH stripes along u (vCol / white, .34 m). uv metres, INK 0..1
    bool st = id == ${TS.CLOTH}; vec2 q = st ? vUv : vMat.w > 7.5 ? vOPos.xy : vUv*vec2(.9,.5); surfLib(s, 27, q, 1.); float weave = saturate(luma(s.albedo)*1.4+.3); float m; if (st) m = covP(vUv.x,.68,.0,.34,max(abs(ux.x)+abs(uy.x),1e-4)); else if (vMat.w > 7.5) m = textureGrad(uSignTex, vUv, ux, uy).r; else { float f = floor(vMat.w+.5); m = atl(uInk, vec2((mod(f,4.)+clamp(vUv.x,.01,.99))*.25, 1.-(floor(f*.25)+1.-clamp(vUv.y,.01,.99))*.5), ux*vec2(.25,.5), uy*vec2(.25,.5)).r; }
    // dyed by hand: the colour lies uneven in the threads, the white was kept free with paste and has soft, slightly bled edges; the hem is sewn over
    float dy = vnoise(q*vec2(5.,3.)+vSeed*9.)*.6+vnoise(q*vec2(31.,27.))*.4, hm = st ? 0. : vMat.w > 7.5 ? 0. : 1.-smoothstep(.0,.035,min(min(vUv.x,1.-vUv.x),vUv.y)); s.albedo = mix(vCol.rgb*(.72+.50*dy), vec3(.76,.73,.665)*(.90+.14*dy), m)*(.50+.62*weave)*(1.-.22*hm);
    { float fp = length(dpx)+length(dpy), sl = FINE2(q*vec2(74.,1.7)+vSeed*31.)+FINE2(q*vec2(1.5,92.)+7.)-1., th = FINE2(q*vec2(560.,16.))+FINE2(q*vec2(16.,560.))-1.; s.albedo *= (1.+.26*sl*saturate(1.7-fp/.016)+.30*th*saturate(1.7-fp/.0028))*mix(.58,1.,vCol.a); }      // hand-spun hemp: thick and thin threads both ways. Where a fold turns away the cloth lies double, and no light comes through
    s.rough = .88; s.metal = 0.; s.sheen = .55; s.trans = .40*mix(.25,1.,vCol.a); s.transCol = s.albedo; s.emissive = s.albedo*em*uLampB; solid = true;
  } else if (id == ${TS.CAT}) {                // fur: patches with soft edges over back and head (0), tabby stripes across the back (1), black that shines brown in the light (2). The low sky draws a rim of light round it
    vec3 q = vOPos; float n = vnoise3(q*vec3(9.,7.,9.)+3.), n2 = vnoise3(q*vec3(8.,6.,8.)+17.), hr = vnoise3(q*vec3(210.,60.,210.)), up = smoothstep(3.84,3.92,q.y); vec3 rd = mix(vec3(.300,.130,.045), vec3(.46,.235,.100), hr);
    s.albedo = vMat.w > 1.5 ? mix(vec3(.013,.011,.010), vec3(.034,.027,.022), hr) : vMat.w > .5 ? mix(rd, vec3(.150,.055,.020), smoothstep(.55,.75,.5+.5*sin(q.z*58.+n*9.+q.x*14.))*.75*up)*mix(1.25,1.,up) : mix(mix(vec3(.55,.51,.45)*(.8+.3*hr), rd, smoothstep(.52,.60,n)*up), vec3(.030,.026,.024), smoothstep(.60,.67,n2)*up);
    s.rough = .92; s.sheen = .3; s.f0 = .03; s.N = normalize(s.N+(vec3(hr,vnoise3(q*vec3(190.,70.,190.)+9.),n)-.5)*.35); solid = false; s.emissive = s.albedo*envDiff(vec3(0.,1.,0.), zoneAt(vWPos.z))*.12+envDiff(Ng, zoneAt(vWPos.z))*pow(saturate(1.-dot(Ng,V)),3.)*.05;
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
    float hz = R.y-.10-.16*vnoise(vec2(R.x*3.1+uTime*.5+vWPos.z*.07,3.)); vec3 stu = vec3(.040,.034,.029)+up*vec3(1.05,1.08,1.16)*smoothstep(-.02,.30,R.y-.05*n)*.62*(.45+1.1*vnoise(R.xy*4.+uTime*.2))+vec3(2.5,1.80,1.00)*exp(-sq(hz*mix(5.2,10.,pol)));      // the line of the roofs along the canal, broken and moving
    vec3 K = normalize(vec3(-.40,.55,.73)), H = normalize(K+V); float nh = saturate(dot(s.N,H)); float key = pow(nh,mix(40.,190.,pol))*mix(1.8,5.5,pol);                                          // a soft key light from behind us, high on the left
    float lum = clamp(ln,.30,1.7); vec3 lit_ = stu*mix(.80,1.,pol)*mix(.55,1.55,smoothstep(-.62,.55,R.x+R.y*.55))+vec3(1.,.93,.80)*key; s.emissive = s.albedo*lit_*mix(s.albedo*vec3(1.,.84,.76), vec3(1.), smoothstep(.10,1.3,luma(lit_)))*lum*mix(1.,COIN_GAIN,.5)*mix(s.ao*s.ao,s.ao,far)+vec3(1.,.56,.12)*(mix(.008,.130,far)+.17*far*sq(saturate(dot(s.N,V))))*em*s.ao;      // what gold mirrors of itself in its hollows is brown
    { float gl = q.x*.8+q.y*.6-(fract(uTime*.42+vWPos.z*.021)*5.2-1.6), sw = exp(-sq(gl*3.1)); s.emissive += vec3(1.,.80,.42)*sw*lum*(.45+1.15*pol)*mix(.9,1.5,far)*s.ao; }      // a glint that wanders over the face, coin after coin down the row
    s.ao = mix(s.ao,1.,.15);
  }
  ${inst ? `if (solid) {                            // everything made of boards, cloth and metal: wet band at the waterline, lantern light, the season on top
    // side planking: rain and bilge water have drawn long stains down from the rim, the lower strakes are black with tar up to a line drawn by hand, a pale ring of dried water above the wet band
    if (id < 40 && abs(Ng.y) < .6 && vOPos.y < 3.6 && dist < 120.) { float al_ = (abs(Ng.x) > .5 ? vOPos.z : vOPos.x)+I.z*70., s1 = vnoise(vec2(al_*7.3,vOPos.y*.42)), s2 = vnoise(vec2(al_*23.,vOPos.y*.9+3.)), nr = saturate(1.6-dist*.02), top = smoothstep(.2,1.9,vOPos.y); s.albedo *= 1.-(.46*smoothstep(.50,.80,s1)+.22*smoothstep(.62,.88,s2)*nr)*(.35+.65*top); s.albedo += vec3(.050,.048,.044)*smoothstep(.70,.90,vnoise(vec2(al_*11.+9.,vOPos.y*.55)))*.6*(1.-s.metal);
      { float tl = .80+.07*vnoise(vec2(al_*1.7,2.))+.03*s2, tr = 1.-smoothstep(tl-.02,tl+.02,vOPos.y); s.albedo = mix(s.albedo, vec3(.017,.0145,.0125)*(.7+.8*s2), tr*.86*(1.-s.metal)); s.rough = mix(s.rough,.34+.2*s1,tr*.8); } }
    // forged iron of chains, cleats and hoops: hammer facets, brown rust where water stays, bright crests where link rubs on link, wet and black in rain and snow
    if (id == 23 && dist < 70.) { vec3 q = vOPos*vec3(1.,1.,1.)+I.z*7.; float r1 = vnoise3(q*17.), r2 = vnoise3(q*47.+5.), nr = saturate(1.6-dist*.05), cr = smoothstep(.35,.95,Ng.y)*smoothstep(.40,.72,r2*.55+r1*.45), ru = smoothstep(.42,.70,r1*.65+r2*.35)*(1.-cr)*(1.-.45*se.w), wt = max(se.z*.7,se.w); s.N = normalize(s.N+(vec3(r1,r2,fract(r1*7.3+r2*3.1))-.5)*vec3(.34,.20,.34)*nr);
      s.albedo = mix(vec3(.085,.080,.076)*(.60+.75*r2), vec3(.092,.044,.022)*(.55+.8*r2), ru*.85); s.albedo = mix(s.albedo, vec3(.25,.235,.215), cr*.45); s.metal = mix(.88,.12,ru); s.rough = mix(mix(.50,.80,ru), .34, cr*.8); s.rough = mix(s.rough, .16, wt*.6*(1.-.4*r1)); s.f0 = mix(s.f0,.05,wt); s.coat = .55*wt; }
    // lacquer of rails, frames and strakes stands in sun and rain: cloudy, deep and paler places, chips down to the black ground, dust on what lies flat, and the sky or the water mirrored in it
    if (id == 19 && dist < 110.) { float al_ = (abs(Ng.x) > .5 || abs(Ng.y) > .5 ? vOPos.z : vOPos.x)+I.z*70., ac_ = abs(Ng.y) > .5 ? vOPos.x : vOPos.y, r1 = vnoise(vec2(al_*2.3,ac_*5.1))*.6+vnoise(vec2(al_*9.7,ac_*17.))*.4, nr = saturate(1.6-dist*.045), ch = smoothstep(.70,.76,vnoise(vec2(al_*13.,ac_*37.))*.62+r1*.38)*nr;
      s.albedo *= mix(.42,.98,smoothstep(.22,.72,r1)); s.albedo = mix(s.albedo, vec3(.026,.013,.010), ch*.8); s.albedo += vec3(.022,.019,.015)*saturate(Ng.y)*smoothstep(.35,.75,r1); s.rough = mix(s.rough,.55,ch)+.10*saturate(Ng.y)*r1; vec3 Rl = reflect(-V,s.N), el = envDiff(vec3(0.,1.,0.), zoneAt(vWPos.z)); float fl = .055+.70*pow(saturate(1.-dot(s.N,V)),5.);
      s.emissive += mix(el*.22*smoothstep(.30,.80,vnoise(vec2(al_*1.9+Rl.x*3.,Rl.y*7.+uTime*.7))), skyMir(Rl,el), smoothstep(-.06,.06,Rl.y))*fl*(1.-ch)*s.ao; s.specOcc *= .5; }
    float wl = .30+.10*vnoise(vec2(vOPos.z*.8+I.z*30.,1.)); s.albedo = mix(s.albedo, vec3(.17,.165,.14), .38*(1.-smoothstep(.0,.05,abs(vOPos.y-wl-.10)-.015))*vnoise(vec2(vOPos.z*5.+I.z*9.,3.))); float w = 1.-smoothstep(wl-.07,wl+.05,vOPos.y); s.albedo *= mix(vec3(1.), vec3(.34,.38,.30), w); s.rough = mix(s.rough,.16,w); float al = (1.-smoothstep(.02,.16,abs(vOPos.y-.10)))*w; s.albedo = mix(s.albedo, vec3(.030,.045,.014), al*.6);
    s.emissive += s.albedo*(1.-s.metal*.6)*lanternLight(kind, s.N, rs)*(.35+.65*s.ao);
  }` : ''}
  if (solid && Ng.y > .35) litter(s, se, ${inst ? 'vOPos.xz*vec2(rs,-rs)+I.z*40.' : 'vWPos.xz+vec2(0.,0.)'}, Ng.y, ${inst ? 'id == 23 ? .10 : vOPos.y > 3.75 ? .74-.58*exp(-sq(vOPos.x/.72)) : .30' : '.46'}, length(dpx)+length(dpy), dist, ${inst ? 'vec2(1.,-1.)' : 'vec2(1.)'});
`;
// Lanterns of each kind (boats_hull.js builds them, the shader lets them light the boat): spacing, height, strength, |x|, colour of the light, colour of the paper, field of bt-ink, radius, height
export const ROWS = [
  { P: 17.2 / 12, y: 3.40, k: .30, x: 1.63, light: '#ff8a4a', paper: '#d2452a', ink: 1, r: .125, h: .30 },
  { P: 17.2 / 4, y: 3.38, k: .50, x: 1.63, light: '#ffb878', paper: '#fff0d2', ink: 0, r: .12, h: .36 },
  { P: 17.2 / 6, y: 3.40, k: .26, x: 1.63, light: '#ffd9a8', paper: '#fff6e6', ink: 3, r: .11, h: .34 },
  { P: 17.2 / 8, y: 3.38, k: .34, x: 1.63, light: '#ffb060', paper: '#ffe9bd', ink: 0, r: .13, h: .36 },
  { P: 17.2 / 3, y: 3.38, k: .50, x: 1.63, light: '#ff9a4c', paper: '#ffc878', ink: 4, r: .12, h: .34 },
  { P: 17.2 / 8, y: 3.40, k: .30, x: 1.63, light: '#ff9a5a', paper: '#fff0dc', ink: 6, r: .125, h: .30 },
];
const f = x => x.toFixed(4), lin = hex => { const c = new THREE.Color(hex); return `vec3(${f(c.r)},${f(c.g)},${f(c.b)})`; };
const PARS2 = PARS.replace('%ROW%', ROWS.map(r => `vec4(${f(r.P)},${f(r.y)},${f(r.k)},${f(r.x)})`).join(',')).replace('%COL%', ROWS.map(r => lin(r.light)).join(','));
const V4 = n => ({ value: new THREE.Vector4(...signUV(n)) });
function uniforms(ctx) { return { uVel: ctx.mats.boat.uniforms.uVel, uNames: V4('bt-names'), uDigT: V4('bt-dig'), uInk: V4('bt-ink'), uCoinT: V4('bt-koban'), uLampB: G.uLamp ||= { value: .55 } }; }
// The boats ride on the water. One long swell runs down the whole chain, so that hull after hull lifts and dips and the ends of two neighbours always meet: heave, pitch as the slope of the same wave, a slow roll about the waterline.
// The strength comes per hull (fraction of the flags x 2, boats.js): nothing on the chain under his feet, some 2 cm on the chains beside him, 4 cm on boats of other people. Snow makes the low rims thicker.
// (Coins carry seed .3 or .5 and kind 0 without the flag 8: they do not ride)
const DEFORM = /* glsl */`if (aInstData.y > 7.5) { float A = fract(aInstData.y)*2., sg = instanceMatrix[2].z < 0. ? -1. : 1., zc = instanceMatrix[3].z-sg*8.6, xc = instanceMatrix[3].x, q = uTime*1.05+zc*.115+xc*.7, q2 = uTime*1.71+zc*.19+xc;
    float hv = .034*sin(q)+.010*sin(q2), sl = .115*.034*cos(q)+.19*.010*cos(q2), rl = .0135*sin(uTime*.83+zc*.21+xc)+.0055*sin(uTime*1.57+zc*.37+xc*3.);
    float S = ringFlow((M*vec4(p,1.)).z), sn = smoothstep(1488.,1535.,S)*(1.-smoothstep(1792.,1836.,S)); if (p.y > 3.81 && n.y > .5) p.y += .035*sn; p.xy += vec2(-p.y,p.x)*rl*A; p.y += (hv+(p.z+8.6)*sg*sl)*A; }`;
// memoised on ctx so that boats.js and props.js share the programs
export function boatMaterials(ctx) {
  if (ctx._boatMats) return ctx._boatMats; const u = uniforms(ctx), q = ctx.quality, D = { DETAIL: q.level ?? 3, DECK_MIR: q.deck ? 1 : 0, LAMPM: q.lampsM ? 1 : 0 };      // how much of the fine drawing the card can carry; whether the picture of the deck mirror exists; whether the lamps at bow and stern light things by themselves (gfx/lamps.js)
  return ctx._boatMats = {
    inst: ctx.mats.make({ name: 'boat-inst', uniforms: u, defines: { INST_VEL: 1, INST_DATA: 1, ...D }, vertexPars: GLSL_RING, vertexDeform: DEFORM, fragmentPars: PARS2 + ROOF, surf: SURF(true) }),
    solo: ctx.mats.make({ name: 'boat-solo', uniforms: u, defines: D, fragmentPars: PARS2 + ROOF, surf: SURF(false) }),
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
