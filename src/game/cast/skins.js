// How the couriers of this folder are shaded where they differ from ICHI: changes to the finished texts of runner_mat.js (shader(), there), which itself knows nothing of them. Each is a shader program of its own, so nobody pays for what another one wears.
//   [words, put]            the words stand there exactly once and are replaced; '' = at the end
//   [first, last, put]      everything from the first words to the last ones is replaced;  [first, last, put, 1]: put comes in behind the last ones
// The words never contain a remark or the end of a line: the release build takes both out. tests/cast.test.mjs applies all of them in both forms.
import * as THREE from 'three';
import { INK, paintInk } from './ink.js';

function dialTexture(S = 1024) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), R = S / 2; c.fillStyle = '#000'; c.fillRect(0, 0, S, S); c.globalCompositeOperation = 'lighter'; c.translate(R, R); c.textAlign = 'center'; c.textBaseline = 'middle';
  const ring = (r, w) => { c.strokeStyle = '#00f'; c.lineWidth = w * R; c.beginPath(); c.arc(0, 0, r * R, 0, 7); c.stroke(); }; ring(.985, .012); ring(.698, .016);
  for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * Math.PI / 6); const w = .130 * R, h = .112 * R, k = .022 * R, y = -.842 * R; c.fillStyle = '#0f0'; c.beginPath(); for (const [x, q] of [[w, h - k], [w - k, h - k], [w - k, h], [-w + k, h], [-w + k, h - k], [-w, h - k], [-w, -h + k], [-w + k, -h + k], [-w + k, -h], [w - k, -h], [w - k, -h + k], [w, -h + k]]) c.lineTo(x, y + q); c.fill();
    c.fillStyle = '#f00'; c.font = `800 ${(.212 * R).toFixed(1)}px Mincho, serif`; c.strokeStyle = '#f00'; c.lineWidth = .016 * R; c.lineJoin = 'round'; c.strokeText('九八七六五四'[i % 6], 0, y + .010 * R); c.fillText('九八七六五四'[i % 6], 0, y + .010 * R); c.restore();
    for (const q of [.5]) { c.save(); c.rotate((i + q) * Math.PI / 6); c.fillStyle = '#00f'; c.beginPath(); c.arc(0, -.842 * R, .018 * R, 0, 7); c.fill(); c.restore(); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t; }
// half: every four pixels become one (phones: 8 MB less, and he is never larger there than the smaller picture)
const halve = (a, W, H) => { const o = new Uint8Array(W * H), w = W / 2; for (let y = 0; y < H / 2; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) { const i = (y * 2 * W + x * 2) * 4 + c; o[(y * w + x) * 4 + c] = (a[i] + a[i + 4] + a[i + W * 4] + a[i + W * 4 + 4] + 2) >> 2; } return o; };
function inkTexture(lean) { const k = lean ? 2 : 1, a = paintInk(), t = new THREE.DataTexture(lean ? halve(a, INK.W, INK.H) : a, INK.W / k, INK.H / k, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; }

export const SKINS = {
// the mended one: rags sewn on rags (boro), a face of bare cypress with one painted eye, his scarf of rags and of half a coat, iron, copper, driftwood
tsugi: {
  vdef: [
    ['0.112', '(aMat.w > 150. ? 0.250 : 0.090)'],
    ['vec2', 'float wr_ = hw/(.5*.112*(.42+.58*smoothstep(0.,.30,t))); vec2'],
    ['= foldH(u, s,', '= foldH(u*wr_, s,'],
    [', w);', ', w)*vec2(1.,wr_);'],
    ['- foldH(u, s,', '- foldH(u*wr_, s,']],
  fpars: [
    ['float vines', /* glsl */`// boro: rags sewn on rags. u: metres on the cloth. Two layers of patches in indigo from many vats, some striped, some checked, some quilted, a few of undyed hemp and of persimmon; every edge is held by white running stitches
float dash_(float along, float d, float px){ float w = max(px*.55,.0004); return bar(d,.0012,w)*smoothstep(.20,.27,abs(fract(along/.0125)-.5))*min(1.,.0030/max(px,.0030)+.25); }
vec3 boro(vec2 u, float px, inout float h, inout float ao){
  vec2 S_ = vec2(.128,.112), g = u/S_; g.y += .09*sin(g.x*2.3+1.); float row = floor(g.y); g.x += hash11(row*1.7+5.)*.9+.07*sin(g.y*3.+row); vec2 id = vec2(floor(g.x),row), f = fract(g), e2 = min(f,1.-f)*S_; float e = min(e2.x,e2.y), k = hash12(id+3.7), al = e2.x < e2.y ? u.y : u.x, top_ = 0.; vec2 loc = u;
  vec2 g3 = u/.190+vec2(.37,.61), i3 = floor(g3), r3 = hash22(i3+11.3), q3 = (fract(g3)-.5-(r3-.5)*.30)*.190; float an = (r3.x-.5)*.55, c3 = cos(an), s3 = sin(an); q3 = vec2(q3.x*c3-q3.y*s3, q3.x*s3+q3.y*c3); vec2 hs = vec2(.036+.022*r3.y,.030+.020*r3.x), d3 = hs-abs(q3); float d = min(d3.x,d3.y);
  float sh_ = smoothstep(-.0045,0.,d)*step(d,0.); if (r3.y > .30) { if (d > 0.) { e = d; k = hash12(i3+8.1); al = d3.x < d3.y ? q3.y : q3.x; loc = q3; top_ = 1.; } else ao *= 1.-.45*sh_; }
  float k2 = fract(k*13.7), fib = vnoise3(vec3(u*vec2(420.,60.),1.))*.5+vnoise3(vec3(u*vec2(60.,420.),2.))*.5, old = vnoise(u*23.+k*9.);
  vec3 c = k < .40 ? vec3(.0110,.0180,.0420) : k < .70 ? vec3(.0230,.0400,.0880) : k < .85 ? vec3(.040,.066,.115) : k < .93 ? vec3(.30,.265,.195) : vec3(.200,.058,.022); bool pale = k >= .85 && k < .93;
  float aa = px*1.2, st_ = 0.; vec3 ln = pale ? vec3(.030,.050,.10) : vec3(.20,.225,.235);
  if (k2 < .17) c = mix(c, mix(c,ln,.55), (1.-smoothstep(.12,.12+aa*60.,abs(fract(loc.x*62.)-.5)-.06))*.75);                                                                  // stripes
  else if (k2 < .27) { vec2 w = smoothstep(vec2(.25-aa*30.),vec2(.25+aa*30.),abs(fract(loc*42.)-.5)); c = mix(c, mix(c,ln,.42), (w.x+w.y)*.42); }                                // check
  else if (k2 < .50) { float d_ = hemp(loc/.030)*.030; st_ = (1.-smoothstep(.0006,.0008+max(px*.8,.0006),d_))*min(1.,.0018/max(px,.0018)+.10)*.66; }                          // quilted in the hemp leaf
  else { float r_ = (fract(loc.y/.0135)-.5)*.0135; st_ = dash_(loc.x+floor(loc.y/.0135)*.0062, r_, px)*.62; }                                                                  // rows of running stitches
  c *= (.62+.76*fib)*(.72+.56*old); c = mix(c, c*1.5+vec3(.020,.024,.030), .35*smoothstep(.55,.9,old));
  st_ = max(st_, dash_(al, e-.0060, px)); vec3 thr = pale ? vec3(.05,.08,.17) : vec3(.62,.58,.47); c = mix(c, thr*(.8+.3*fib), st_);
  float hem_ = 1.-smoothstep(.0006,.0022+px*.6,e); c *= 1.-.50*hem_; ao *= 1.-.35*hem_; h += top_*.0009+.0007*smoothstep(0.,.0035,e)+st_*.0005-.0007*bar(e-.0060,.0040,.003); return c; }

float vines`],
    ['g_; c *', 'g_; bool ft_ = vMat.w > 62.5&&vMat.w < 63.5; vec3 lw = ft_ ? l.xzy : l; c *'],
    ['cypress(l', 'cypress(vMat.w > 60.&&vMat.w < 63.5 ? lw : l'],
    ['coat = .2; }', /* glsl */`coat = .2; if (vMat.w > 60.&&vMat.w < 63.5) { float lu = luma(c)/max(luma(vCol.rgb*vCol.rgb),1e-4), pat = vnoise3(q*vec3(11.,3.5,11.)+vCol.r*40.); c *= mix(.80,1.16,smoothstep(.55,1.25,lu))*(.74+.50*pat); c = mix(c, c*vec3(.46,.40,.36), .55*smoothstep(.62,.30,vCol.a)); float dent = smoothstep(.74,.84,vnoise3(q*vec3(46.,18.,46.)+3.)); c *= 1.-.30*dent; h -= dent*.0005; s.rough = .56+.12*pat; s.coat = .10; float rr = length(lw.xz*vec2(1.,.55)+vec2(.031+vCol.r*.05,.012))+(vnoise3(lw*vec3(13.,2.2,13.)+vCol.g*9.)-.5)*.030, fg = sq(.5+.5*sin(rr*560.))*(1.-smoothstep(.0020,.0060,px)); c *= 1.08-(ft_ ? .56 : .40)*fg; if (ft_) { float bd = vnoise3(vec3(l.x*62.+sin(l.z*21.)*.8, l.y*48., l.z*5.))*.65+vnoise3(vec3(l.x*130., l.y*110., l.z*9.))*.35; c *= mix(vec3(.42,.36,.40), vec3(1.16,1.12,1.02), smoothstep(.30,.62,bd)); s.rough = .66; s.coat = .04; } else if (vMat.w > 61.5) { float w_ = vnoise3(l*vec3(11.,3.,11.)+7.)*1.5, st_ = vnoise3(vec3(l.x*46.+w_*3.,l.y*7.+w_,l.z*46.)); c = mix(vec3(.020,.0155,.0145)*(.8+.5*fib), vec3(.150,.088,.046)*(.8+.4*fib), smoothstep(.60,.74,st_)*.85); s.rough = .40; s.coat = .22; } } }`]],
  surf: [
    ['if (reg == 0', /* glsl */`if (reg == 0 && sd > 119. && sd < 131.) {                    // rags: uv in metres; aLimb: x way to the hem, w height of the fold (cm); seed 128 = the inner side
    float fold = vL.w*.01; vec3 c = boro(vUv, px, h, s.ao); c *= .80+.42*smoothstep(-.004,.010,fold); { float lb = luma(c); c *= mix(vec3(1.), vec3(.60,.68,.84), smoothstep(.030,.085,lb)*(1.-smoothstep(.17,.25,lb))*step(c.r, c.b*1.4)); } if (sd > 127.) c = mix(c, vec3(.060,.068,.085), .5); c = mix(c, vec3(.075,.062,.046), .22*smoothstep(.45,.8,g1)); s.albedo = c; s.emissive += c*envDiff(vec3(0.,1.,.3), zoneAt(vWPos.z))*(.06+.40*uNight); s.rough = .94; s.sheen = .16; s.f0 = .03; s.specOcc = .35; s.trans = .03; s.transCol = c; s.ao *= 1.+clamp(fold*60.,-.45,.05);
  } else if (reg == 0`],
    ['W_MB.rgb; float', /* glsl */`W_MB.rgb; bool iron = reg == 3 && sd > 49. && sd < 51., kin = reg == 4 && sd > 76. && sd < 78.; if (iron) c = mix(vec3(.120,.112,.108), vec3(.125,.052,.022), .75*smoothstep(.56,.80,g2*.55+vnoise3(q*31.)*.45)); if (kin) c = W_GB.rgb; bool cop = reg == 3 && sd > 59. && sd < 61.; if (cop) c = mix(vec3(.60,.235,.105), vec3(.115,.215,.175), .80*smoothstep(.54,.74,vnoise3(q*19.)*.6+vnoise3(q*85.)*.4)); float`],
    ['0030,px);', /* glsl */`0030,px); if (iron) { s.rough = .60+.2*tar; h += .0011*vnoise3(q*95.)*(1.-smoothstep(.002,.006,px)); } if (cop) { s.rough = .44+.2*tar; h += .0016*vnoise3(q*62.)*(1.-smoothstep(.003,.008,px)); } if (kin) s.emissive += mix(W_HA.rgb,W_HB.rgb,.7)*(uGlow.x*.75+uGlow.y*.45*exp(-sq((fract(uGlow.z-q.y*.6+.5)-.5)*5.))+uGlow.w*2.)*mix(.85,1.15,uNight)+W_GB.rgb*.05;`],
    ['*.86*', '*(iron ? .34 : cop ? .50 : .86)*'],
    ['w; }', 'w; if (vL.w > 6.) lac *= .15; }'],
    ['s.ao = mix', '}', /* glsl */`
if (vL.w > 1.5) {                                          // the mended one: a face of bare cypress, brushed lids, one eye painted, one of brass, a crack filled with gold
      float hw = 0.; vec3 cy = cypress(l+vec3(.31,.07,.02), px, hw); c = mix(vec3(.640,.400,.190), cy*1.15, .40)*(.93+.14*g2); h = hw*.4; s.rough = .46; s.coat = .28; s.f0 = .04;
      float f = 1.-smoothstep(-.055,-.030,l.z), ax = abs(l.x), sx = l.x > 0. ? 1. : -1., aa = max(px*.8,.0004); vec2 d = vec2(ax-.0310, l.y-.0735);
      float lid = d.y-.0040+d.x*d.x*26.+d.x*.14, el = length(d/vec2(.0168,.0128)), in_ = f*(1.-smoothstep(.97-aa*40.,.97+aa*40.,el))*(1.-smoothstep(-aa,aa,lid)); vec2 gz = d-vec2(sx*.0010,-.0010); float ir = length(gz), an_ = atan(gz.y,gz.x); vec2 hl_ = vec2(l.x-sx*.0310+.0040, d.y-.0032);
      float bl = f*exp(-dot((vec2(ax,l.y)-vec2(.0475,.0500))*62.,(vec2(ax,l.y)-vec2(.0475,.0500))*62.)); c = mix(c, vec3(.72,.200,.100), .50*bl);
      if (l.x > 0.) { vec3 e_ = mix(vec3(.78,.70,.56), vec3(.34,.26,.18), smoothstep(-.0060,.0005,lid)); e_ = mix(e_, mix(vec3(.040,.014,.007), vec3(.230,.080,.022), smoothstep(-.1,1.,-gz.y/.0105)), 1.-smoothstep(.0110-aa,.0110+aa,ir)); e_ = mix(e_, vec3(.012,.007,.006), 1.-smoothstep(.0056-aa,.0056+aa,ir)); e_ = mix(e_, vec3(.012,.007,.006), bar(ir-.0108,.0007,aa)); c = mix(c, e_, in_); s.coat = mix(s.coat, .9, in_); s.rough = mix(s.rough,.25,in_);
        float ls = f*bar(lid-.0006,.0021*(1.-.35*smoothstep(.6,1.2,el)),aa)*(1.-smoothstep(1.10,1.24,el)); c = mix(c, vec3(.030,.014,.010), ls); c = mix(c, vec3(.12,.045,.022), .7*f*bar(el-1.,.035,aa*40.)*step(lid,0.)*step(d.y,-.002)); }
      else { vec3 e_ = vec3(.050,.022,.008); float ring_ = bar(ir-.0088,.0018,aa), tick = smoothstep(.30,.42,abs(fract(an_*1.9099)-.5)); e_ = mix(e_, vec3(.030,.012,.005), 1.-smoothstep(.0052-aa,.0052+aa,ir)); float on = f*(1.-smoothstep(.0152,.0158,length(d))); c = mix(c, e_, on); s.coat = mix(s.coat,1.,on); s.rough = mix(s.rough,.12,on); s.emissive += on*step(lid,.002)*(mix(W_EA.rgb,W_EB.rgb,ring_)*(ring_*(.55+.45*tick)*1.25+.16*(1.-smoothstep(.0052,.0120,ir)))*uEyes); in_ = on; }
      float glint = in_*(1.-smoothstep(.0024-aa,.0024+aa,length(hl_))); c = mix(c, vec3(.95), glint); s.emissive += glint*.35*envDiff(vec3(0.,1.,0.), zoneAt(vWPos.z));
      { vec2 b_ = vec2(ax-.0325, l.y-.1015+(ax-.0325)*(ax-.0325)*14.+(ax-.0325)*.16); c = mix(c, vec3(.050,.026,.016), f*bar(b_.y,.0021*(1.-.5*smoothstep(-.004,.013,b_.x)),aa)*(1.-smoothstep(.0115,.0135,abs(b_.x)))*.88); }
      { float m_ = l.y-.0318-l.x*l.x*13., tp = 1.-smoothstep(.0150,.0178,ax); c = mix(c, vec3(.60,.17,.085), .55*f*exp(-sq((l.y-.0288-l.x*l.x*9.)/.0030))*(1.-smoothstep(.0050,.0120,ax))); c = mix(c, vec3(.075,.020,.012), f*bar(m_,.0011,aa)*tp); c = mix(c, vec3(.16,.060,.030), .7*f*bar(length(vec2(ax-.0178,l.y-.0362))-.0022,.0006,aa)*step(.0170,ax)); }
      if (l.x < 0. && l.z < .02) { vec2 p_ = vec2(-l.x,l.y); p_.x += .0011*sin(p_.y*410.)+.0006*sin(p_.y*930.+1.); float g_ = min(min(seg_(p_,vec2(.0225,.1340),vec2(.0290,.1130)),seg_(p_,vec2(.0290,.1130),vec2(.0270,.0920))), min(min(seg_(p_,vec2(.0370,.0590),vec2(.0410,.0440)),seg_(p_,vec2(.0410,.0440),vec2(.0375,.0290))),min(seg_(p_,vec2(.0375,.0290),vec2(.0440,.0120)),seg_(p_,vec2(.0440,.0120),vec2(.0430,-.0060))))); g_ = min(g_, seg_(p_,vec2(.0410,.0440),vec2(.0510,.0370)));
        float k_ = bar(g_,.0010+.0004*sin(l.y*700.),aa)*(1.-in_); c = mix(c, vec3(.045,.020,.012), f*(1.-in_)*(1.-smoothstep(.0016,.0036,g_))*.90); float gv_ = vnoise3(l*vec3(420.,420.,420.)); c = mix(c, vec3(.80,.40,.070)*(.65+.7*gv_), k_); s.metal = k_; s.rough = mix(s.rough,.24,k_); h += .0006*(1.-smoothstep(.0,.0022,g_)); s.emissive += k_*(vec3(1.,.52,.09)*(.10+.42*smoothstep(.50,.80,gv_)+.55*(1.-smoothstep(.0001,.0006,g_)))*(1.-.6*uNight)+mix(W_HA.rgb,W_HB.rgb,.45)*(uGlow.x*.50+uGlow.y*.25+uGlow.w*2.+.10*uNight)); }
      eyeLit = 1.; s.ao = mix(s.ao, 1., .30); s.emissive += c*(1.-in_*(l.x > 0. ? -.9 : 1.))*W_EL.rgb*(.04+.24*uNight)*smoothstep(-.02,-.07,l.z); s.emissive += c*(1.-in_)*(1.-s.metal)*envDiff(vec3(0.,.8,-.6), zoneAt(vWPos.z))*vec3(.56,.35,.19)*s.ao; }`, 1],
    ['l.x, vUv', 'l.x*((sd > 150. ? 0.250 : 0.090))/.112, vUv'],
    ['0.112', '(sd > 150. ? 0.250 : 0.090)'],
    ['s.albedo = c; s.rough = mix(.95', /* glsl */`if (tail) { float ao_ = 1.; vec3 rg = boro(vUv+(sd > 150. ? vec2(4.385,2.490) : vec2(4.944,3.320)), px, h, ao_); if (sd < 150.) { float lr_ = luma(rg); rg = mix(vec3(.300,.034,.017)*(.60+min(lr_*3.2,.8)), rg*1.15, max(smoothstep(.13,.24,lr_), .0)); } else { float lr_ = luma(rg); vec3 k_ = mix(vec3(.78,.88,1.08), vec3(.40,.50,.72), smoothstep(.030,.090,lr_)); k_ = mix(k_, vec3(.86,.84,.78), smoothstep(.15,.24,lr_)); k_ = mix(k_, vec3(1.10,.95,.85), smoothstep(1.6,2.6,rg.r/max(rg.b,1e-4))); rg = mix(vec3(lr_), rg, 1.30)*k_; } c = (t > 1. ? sd < 150. ? vec3(.34,.040,.020)*(.6+.5*fract(l.x*13.7)) : vec3(.30,.29,.25)*(.6+.5*fract(l.x*13.7)) : rg)*mix(.62,1.08,cav); s.ao *= ao_; s.emissive += c*envDiff(vec3(0.,1.,.3), zoneAt(vWPos.z))*(.03+.45*uNight); pt = 0.; }
    s.albedo = c; s.rough = mix(.95`],
    ['= .42', '= tail ? .14 : .42'],
    ['? .095*', '? (sd > 150. ? .014 : .030)*'],
    [')*(.75+.5*sl', ''],
    ['transCol = mix', 'transCol = tail ? c*3. : mix']]
},
// the tea-bearer: a painted doll's face, brocade, the sleeves that flap. OWN_SHADE: his brow has its shade from the brush (gfx/materials.js)
chahakobi: {
  defines: { OWN_SHADE: 1 },
  vdef: [
    ['} else', /* glsl */`} else if (aMat.x > 16.5 && aMat.z > 175. && aMat.z < 185. && aMat.w < 1.5) {      // his kimono (chahakobi.js). aLimb.x: way to the hem in metres
    float loose = 1.-smoothstep(.0,.16,aLimb.x); p += R*(vec3(sin(position.y*23.-w*17.+position.z*9.), .3*sin(position.x*21.+w*13.), sin(position.y*19.+position.x*11.-w*21.))*uWind*.0045*loose+uSway.xyz*loose*.55);
} else`]],
  fpars: [
    ['', /* glsl */`
// ---- design 'chahakobi' ----
// seigaiha : scales of concentric arcs that lie over each other, three rows from the hem, so the topmost row is the edge of the sea. p: x in scales, y in radii above the hem -> x distance to the centre 0..1 (2: above the sea), y row, z which scale
float rowsAt(float x, float bell){ float d = min(x,1.69646-x); return bell < .5 ? 2. : 2.-step(d,.62)-step(d,.40); }      // the sea lies lower behind: there the key turns before plain red
vec3 sea(vec2 p, float bell){ float k = max(ceil((p.y-1.)*2.),-2.); for (int i=0;i<4;i++) { if (k > 2.) break; float o = mod(abs(k),2.)*.5, x = p.x+o, id = floor(x), d = length(vec2((x-id-.5)*2., p.y-k*.5)), r = rowsAt((id+.5-o)*.154224, bell); if (k <= r && p.y >= k*.5-1e-3 && d < 1.) return vec3(d,k-r+2.,mod(id,11.)+k*13.); k += 1.; } return vec3(2.,0.,0.); }
// cut gold leaf : in every cell a small square, thick over the sea, thinner above. The spray of his wave is made of blocks. -> x cover, y hash, z hollow
vec3 leaf(vec2 u, float n, float y0, float y1, float aa){ vec2 g = u*n, c = floor(g); vec2 f = fract(g)-.5; float cx = mod(c.x,n*1.69646), h = hash12(vec2(cx,c.y)+3.1), h2 = hash12(vec2(cx,c.y)+17.7), h3 = hash12(vec2(cx,c.y)+31.3); float t = smoothstep(y0,y1,(c.y+.5)/n), on = step(h, mix(.80,.07,sqrt(t)));
  f -= (vec2(h2,h3)-.5)*.22; float an = (h3-.5)*.55, r = mix(.38,.17,h2*.5+t*.5); f = mat2(cos(an),-sin(an),sin(an),cos(an))*f; float d = max(abs(f.x),abs(f.y)); aa *= n; float a = (1.-smoothstep(r-aa*.5,r+aa*.5,d)); float hol = step(.72,h3)*step(.25,r); a *= 1.-hol*(1.-smoothstep(r*.52-aa*.5,r*.52+aa*.5,d)); return vec3(a*on, h2, h3); }
void brocade(inout Surf s, vec3 V, vec3 Ng, vec3 l, vec3 q, vec2 fw, float px, inout float h, float sd){
  int id = int(sd+.5); vec3 c = vCol.rgb*vCol.rgb; vec2 u = vUv; float ff = 1.-smoothstep(.0009,.0032,px), g1 = vnoise3(q*9.), au = 0., warp = vnoise(u*vec2(900.,40.))*ff+.5*(1.-ff);
  if (id == 3) {                                               // hair: thousands of black threads, oiled and combed; a ring of light where the head turns away
    float st1 = mix(vnoise(vec2(u.x*520.,u.y*7.)), .5, smoothstep(.00025,.00085,px)), st2 = vnoise(vec2(u.x*170.+7.,u.y*3.)), st3 = vnoise(vec2(u.x*46.+3.,u.y*2.)); vec3 T = normalize(vec3(0.,-1.,0.)-Ng*dot(vec3(0.,-1.,0.),Ng)+vec3(1e-4)); ZoneInfo zi = zoneAt(vWPos.z); vec3 up = envDiff(vec3(0.,1.,0.), zi);
    float sh = (st1-.5)*.16*ff+(st2-.5)*.20+(st3-.5)*.10; vec3 H1 = normalize(normalize(vec3(V.x*.3,.95,V.z*.3))+V), H2 = normalize(uSunDir+V); float a = dot(T,H1)+sh*.5+.02, b = dot(T,H2)+sh*.7; float r1 = pow(max(1.-a*a,0.),70.), r2 = pow(max(1.-b*b,0.),46.), inn = step(.5,vL.w);
    c *= .75+.55*st2; s.rough = .42; s.coat = .16; s.f0 = .045; s.specOcc = .6*(1.-inn); s.sheen = .10; h += ((st1-.5)*.00030+(st2-.5)*.00050)*ff; s.emissive += (up*vec3(.42,.46,.52)*r1*(.35+.65*st2)+uSunColor*.018*r2*(.4+.6*st1)+vec3(1.,.55,.24)*uNight*.16*r1*st3)*s.ao*(1.-inn); s.albedo = c/max(vCol.rgb,vec3(.01)); return; }
  float wf, wv = weave(u, 760., px, wf); s.rough = .72; s.sheen = .32; s.f0 = .035; s.specOcc = .4; float gold = 0., tilt = 0.;
  if (id == 0 || id == 5) {                                    // the kimono: red silk, damask tone on tone, the sea at the hem, blocks of gold over it
    vec2 p = u/.0171; float dm = shippo(p, max(px/.0171,.03))*(1.-smoothstep(.25,.9,px/.0171)); c *= mix(.92,1.13,dm)*(.88+.24*warp); s.rough = mix(.80,.56,dm); h += dm*.00016;
    if (id == 0) {
      float P = .154224; vec3 w = sea(u/vec2(P,P*.5), vL.w); float calm = vL.w < .5 ? 1. : smoothstep(.26,.50,min(u.x,1.69646-u.x)); float aa = max(px/(P*.5),.012), up = u.y;
      if (w.x < 1.5) { float d = w.x, hh = hash11(w.z*1.37+2.), top = step(1.5,w.y), e0 = 1.-smoothstep(.070,.070+aa*1.6,1.-d), ln_ = max(max(bar(d-.72,.022,aa*.7),bar(d-.50,.022,aa*.7)),bar(d-.28,.022,aa*.7))*min(1.,.05/aa), core = 1.-smoothstep(.10,.10+aa,d);
        vec3 pale = vec3(.21,.37,.33), deep = mix(vec3(.0060,.046,.052), vec3(.014,.088,.088), step(.45,hh)*.6+.4*warp), a = deep*(1.10-.35*d); if (hh > .80) a = mix(vec3(.30,.44,.39), vec3(.20,.34,.31), d);      // now and then one of pale green
        c = a*(.86+.28*warp); gold = core*.9; c = mix(c, hh > .80 ? vec3(.022,.10,.098) : pale, ln_*.80); vec3 foam = vec3(.80,.74,.62); c = mix(c, foam*(.86+.2*warp), e0*top); gold = max(gold*(1.-e0*top), e0*(1.-top)); s.rough = .66; h += (ln_+e0)*.00022*ff; tilt = hh; }
      else { vec3 b = leaf(u, 38.9, .10, .34, px); gold = b.x*step(1.-calm,b.y+.02); tilt = b.y; if (b.z > .60 && b.z < .72) { c = mix(c, vec3(.78,.72,.60), gold); gold = 0.; } vec3 b2 = leaf(u+vec2(.0,.007), 77.8, .09, .27, px); gold = max(gold, b2.x*calm*step(.35,b2.z)*(1.-smoothstep(.0014,.0050,px))); }
      float dust = (1.-smoothstep(.0,.05,up))*smoothstep(.35,.75,vnoise3(q*47.)); c = mix(c, vec3(.10,.080,.058), dust*.35); gold *= 1.-dust*.3; }
    else { vec3 b = leaf(u, 38.9, -.6, .30, px); gold = b.x*step(b.y,.8); tilt = b.y; } }
  else if (id == 1 || id == 6) { c *= .84+.30*warp; s.sheen = .4; }      // lining and inner collars: plain silk
  else if (id == 7) { float x = u.x, e = max(bar(x-.74,.055,fw.x),bar(x+.74,.055,fw.x)); vec2 g = vec2(x*1.4, u.y/.0230); vec2 f = abs(fract(g)-.5); float sq_ = 1.-smoothstep(.20,.20+fw.y/.023+.03,max(f.x,f.y)); c *= .85+.3*warp; gold = max(e, sq_*step(abs(x),.36)*.9); tilt = hash11(floor(g.y)); }      // the collar: a chain of squares between two lines of gold
  else if (id == 2) {                                          // obi: heavy, woven with gold: squares on their points, linked like a chain
    vec2 g = vec2(u.x/.03770, (u.y-.5)*2.28); vec2 f = fract(vec2(g.x+.0,0.)).xx; float x = fract(g.x)-.5, d = abs(x)+abs(g.y)*.5, aa = max(fw.x/.0377,.03), a = bar(d-.40,.045,aa*.7), b = 1.-smoothstep(.17,.17+aa,d), edge = smoothstep(.40,.42,abs(u.y-.5))*(1.-smoothstep(.475,.49,abs(u.y-.5))); c *= .85+.3*warp; c = mix(c, vec3(.76,.70,.58), max(edge, 0.)*.95); gold = max(a, b)*(1.-edge); float o = bar(abs(g.y)-1.*.62,.05,.05)*(1.-step(.44,d))*0.; gold = max(gold,o); tilt = hash11(floor(g.x)); h += gold*.0004; }
  else if (id == 8) {                                          // the wings of the key: gold leaf laid in small squares over black lacquer, worn thin where the squares meet and where hands have turned it
    vec2 g = mat2(.94,-.34,.34,.94)*u/.0235, f = abs(fract(g)-.5); float jn = smoothstep(.455,.49,max(f.x,f.y)), wn = smoothstep(.72,.88,vnoise3(q*64.)*.6+vnoise3(q*190.)*.4+jn*.10); tilt = .10+.55*hash12(floor(g)+5.3); gold = 1.-.80*wn; c = mix(vec3(.030,.014,.010), c, gold); s.rough = .5; s.N = normalize(s.N+vec3(tilt*.3-.12,.80,0.)); s.emissive += vec3(1.,.56,.15)*gold*uNight*(.10+.10*tilt)*s.ao; h += -jn*.00010*ff; }
  if (gold > .003) { vec3 cg = mix(vec3(.80,.50,.165), vec3(.64,.36,.10), tilt); vec3 sk = envDiff(vec3(0.,1.,.15), zoneAt(vWPos.z)); sk = sunny(mix(sk, luma(sk)*vec3(1.06,.98,.88), .7)); vec3 wr = vec3(nF(q*70.),nF(q*70.+9.),nF(q*70.+17.))-.5;
    vec3 N = normalize(s.N+(vec3(tilt,fract(tilt*7.3),fract(tilt*3.7))-.5)*.34+wr*.22); s.emissive += gilt(cg, banks(reflect(-V,N), .16, sk, .3+3.*uNight))*gold*(id == 8 ? 1.15 : .62)*s.ao; c = mix(c, cg*(id == 8 ? 1. : .80), gold); s.metal = gold*(id == 8 ? .45 : .72); s.rough = mix(s.rough,.36,gold); s.sheen *= 1.-gold; h += gold*.00018*ff; }
  c *= mix(.90+.20*wv, 1., .5*(1.-wf)); s.trans = id < 2 ? .10*(1.-gold) : .0; s.transCol = c; s.albedo = c/max(vCol.rgb, vec3(.01)); }
// his face, white lacquer over ground shell. l: metres from the joint of the head, x to his right
void dollFace(inout Surf s, vec3 V, vec3 l, vec3 q, float px, inout float h){
  vec3 c = vec3(.735,.672,.580); float g2 = vnoise3(q*47.+3.), aa = max(px*2.,.0004), f = 1.-smoothstep(-.085,-.055,l.z), ax = abs(l.x); s.rough = .40; s.coat = .22; s.f0 = .04; s.specOcc = .55; c *= .97+.05*g2;
  { vec2 k = (vec2(ax,l.y)-vec2(.094,.074))/vec2(.036,.027); c = mix(c, vec3(.80,.32,.25), f*.60*exp(-dot(k,k))); }                                     // cheeks
  // eyes: long and narrow, the lid lies calm over them, he looks a little down at his way
  vec2 e = vec2(ax-.0580, l.y-.1125); e = mat2(.9945,.1045,-.1045,.9945)*e; float x = e.x/.0305, up = .0152*(1.-x*x*.96)*(1.+.12*x), dn = -.0102*(1.-x*x)*(1.-.10*x), w = max(aa*.7,.0004); float in_ = f*(1.-step(1.,abs(x)))*(1.-smoothstep(-w,w,e.y-up))*smoothstep(-w,w,e.y-dn);
  vec2 ir = vec2(l.x-sign(l.x)*.0572-.0006, e.y-.0006); float r = length(ir*vec2(1.,.94)), iris = 1.-smoothstep(.0150-w,.0150+w,r), pup = 1.-smoothstep(.0092-w,.0092+w,r); vec3 ew = mix(vec3(.74,.67,.58), vec3(.40,.33,.28), smoothstep(-.004,.0125,e.y)), ic = mix(vec3(.070,.026,.010), vec3(.012,.007,.006), smoothstep(-.010,.004,ir.y)); ic = mix(ic, vec3(.006,.004,.004), max(pup, smoothstep(.0118,.0144,r))); c = mix(c, mix(ew, ic, iris), in_);
  float glow = in_*iris*(1.-pup)*(1.-smoothstep(.0118,.0146,r))*(1.-smoothstep(-.0100,.0010,ir.y)); s.emissive += mix(W_EA.rgb,W_EB.rgb,.5)*glow*uEyes*mix(.50,.55,uNight);                                                         // the light of the spring stands low in the iris, like amber
  float cl = in_*(1.-smoothstep(.0028-w*.5,.0028+w*.5,length(l.xy-vec2(sign(l.x)*.0572-.0050,.1192)))); s.emissive += vec3(1.,.97,.90)*cl*(.55+.5*luma(envDiff(vec3(0.,1.,-.4), zoneAt(vWPos.z)))); c = mix(c, vec3(.9), cl);
  float lx = e.x/.0305, lid = f*(1.-smoothstep(1.06,1.17,abs(lx-.05)))*bar(e.y-up-.0010*smoothstep(-1.,1.,lx), mix(.0011,.0027,smoothstep(-1.,.75,lx)), w), low = f*(1.-step(1.,abs(x)))*bar(e.y-dn+.0004,.0005,w)*.38, fold = f*(1.-smoothstep(.70,.98,abs(lx)))*bar(e.y-up-.0068,.0005,w)*.26; c = mix(c, vec3(.42,.20,.15), max(low,fold)); c = mix(c, vec3(.012,.008,.008), lid);
  { float bx = (ax-.063)/.030, by = l.y-.1610+.0050*bx*bx+.0022*bx, wd = .0036*(1.-bx*bx*.60); c = mix(c, vec3(.060,.042,.038), f*(1.-smoothstep(.70,1.,abs(bx)))*(1.-smoothstep(wd*.3,wd+.0012,abs(by)))*.72); }                         // brows: two strokes of thin ink
  { vec2 k = (l.xy-vec2(0.,.1125))/vec2(.0125,.0050); c *= 1.-vec3(.03,.07,.08)*f*exp(-dot(k,k)); k = (l.xy-vec2(0.,.128))/vec2(.026,.030); s.coat *= 1.-.85*f*exp(-dot(k,k)); s.specOcc *= 1.-.6*f*exp(-dot(k,k)); }      // a breath of shade under the nose
  { float mx = l.x/.0175, my = l.y-.0735-.0034*mx*mx, a = max(1.-mx*mx,0.), cup = .0046*sqrt(a)*(1.-.34*exp(-mx*mx*34.)), lo_ = -.0066*pow(a,.75), li = f*step(abs(mx),1.)*(1.-smoothstep(-w,w,my-cup))*smoothstep(-w,w,my-lo_), ln_ = f*(1.-smoothstep(.80,1.05,abs(mx)))*bar(my-.0005+.0010*mx*mx*-1.,.0006,w); c = mix(c, vec3(.46,.030,.022)*(1.-.25*step(0.,my)), li); c = mix(c, vec3(.10,.008,.008), ln_*.85); s.rough = mix(s.rough,.22,li); }
  { float gx = l.x-(.1105+.0100*tri(l.y*13.+.15)-.0060*tri(l.y*31.+.4)+.0016*tri(l.y*83.)), k = f*bar(gx,.0011,max(px*.7,.0004))*smoothstep(.020,.026,l.y)*(1.-smoothstep(.150,.156,l.y)), gb = l.y-(.0920-.55*(l.x-.113)+.0022*tri(l.x*62.)); k = max(k, f*bar(gb,.0009,max(px*.7,.0004))*step(.1145,l.x)*step(l.x,.142)); c = mix(c, W_GK.rgb, k); s.metal = k; s.coat *= 1.-in_*0.; h += k*.0003; }      // an old crack, mended with gold by nobody knows whom
  { float sh = f*max(smoothstep(.150,.208,l.y-.012*ax/.15)*.44, smoothstep(.098,.150,ax)*.34); c *= 1.-vec3(.80,.95,1.)*sh; s.ao *= 1.-.5*sh; gOwnShade = f*max(smoothstep(.125,.150,l.y), smoothstep(.095,.115,ax)); }      // the hair throws a soft shade on brow and temples
  c *= mix(vec3(1.), vec3(1.10,.88,.60), smoothstep(.45,-.45,s.N.y)*mix(.30,1.,uNight)); s.emissive += c*vec3(.26,.135,.060)*uNight*smoothstep(.35,-.40,s.N.y)*s.ao;      // lanterns on the deck light him from below, else the night sky makes a blue chin
  s.coat = mix(s.coat*(1.-.7*uNight),1.,in_); s.emissive += c*(1.-in_)*envDiff(vec3(0.,.8,-.6), zoneAt(vWPos.z))*vec3(.16,.13,.10)*s.ao; s.albedo = c; }
`]],
  surf: [
    ['vec3 c = fr', 'bool lid_ = l.y > .1285; vec3 c = fr != lid_'],
    ['W_BP.rgb; if', 'W_BP.rgb; if (lid_ && !fr) c *= .92; if'],
    ['} else if (reg == 8', /* glsl */`} else if (reg == 8 && vL.w > 1.5) { dollFace(s, V, l, q, px, h);
} else if (reg == 8`],
    [') { paint', /* glsl */`) { if (vMat.z > 175. && vMat.z < 185.) brocade(s, V, Ng, l, q, abs(uvx)+abs(uvy), px, h, sd); else paint`]]
},
// the clock: dial, polished zelkova, engraved brass, the ember behind the wheel. uDial: numerals of the old hours. R: ink, G: the twelve plates, B: rings
tokei: {
  uniforms: q => ({ uDial: { value: dialTexture(q.lean ? 512 : 1024) } }),
  fpars: [
    ['uSeam;', 'uSeam, uDial;'],
    ['float bar', /* glsl */`float fw_(vec2 u){ vec2 f = fwidth(u); return max(f.x,f.y); }
float bar`]],
  surf: [
    ['if (vL.w > 1.5) {', /* glsl */`if (abs(vL.w-.5) < .2) { float ff = 1.-smoothstep(.0008,.0030,px), gr = smoothstep(.25,.75,mix(.5,vnoise3(q*vec3(7.,420.,420.)),ff)*.45+vnoise3(q*vec3(2.5,95.,95.))*.40+g2*.15); s.albedo = mix(vec3(.128,.050,.023), vec3(.066,.025,.013), gr); s.rough = .37; s.coat = .55; }      // zelkova, rubbed with lacquer: the boards of clock and box
if (vL.w > 1.5) {`],
    ['if (reg == 3 &', /* glsl */`if (reg == 3 && vL.w > 2.5) { float d_ = vines(vUv), aa = max(fw_(vUv),.012), ln_ = (1.-smoothstep(.050-aa*.5,.050+aa,d_))*min(1.,.11/(.07+aa)), gr = .5+.5*nF(q*900.); h -= .0006*ln_*ff; c = mix(c, c*vec3(.20,.15,.10), .80*ln_); c *= mix(1., .84+.16*gr, ff*(1.-ln_)*.8); s.rough += .14*(1.-ln_)*.6+.10*ln_; }      // karakusa cut with the burin, its ground left matt, black in the cuts
    if (reg == 3 && sd > 60. && sd < 62.) c *= mix(1.,.16,uNight);      // the wheel in the back of the head stands dark before its ember
if (reg == 3 &`],
    ['gilt(c, banks', 'gilt(c*mix(vec3(1.), vec3(.86,1.12,1.30), uNight), banks'],
    ['s.ao = mix', '}', /* glsl */`
if (vL.w > 2.5) {                                          // dial of a clock: a pale lacquered face, round it a black ring with twelve plates of gilt copper. Two calendar windows are his eyes, a warm light stands in them, the lids are half down
      vec2 d = l.xy-vec2(0.,.118); float R_ = length(d)/.0915, ax = abs(d.x), aa = max(px*.8,.0003); vec4 t = texture(uDial, vec2(.5-d.x/.183, .5+d.y/.183)); float rg = smoothstep(-aa,aa,length(d)-.0640), au = max(t.g,t.b)*smoothstep(.67,.69,R_), nu = t.r;
      c = vec3(.800,.715,.590)*(.95+.07*g2)*(1.-.16*smoothstep(.40,.74,R_)); float hair_ = smoothstep(.80,.97,vnoise(d*vec2(420.,60.)+sin(d.yx*90.)*1.5))*(1.-smoothstep(.0008,.0022,px)); c *= 1.-.06*hair_;
      c = mix(c, vec3(.80,.36,.25), .50*exp(-dot((vec2(ax,d.y)-vec2(.0430,-.0290))*78.,(vec2(ax,d.y)-vec2(.0430,-.0290))*78.)));
      // the window: paper with a light behind it, a dark round pupil that looks a little down and ahead, a lid with a soft arch
      vec2 ep = vec2(ax-.0318, d.y+.0015)/1.30; float el = pow(pow(abs(ep.x)/.0186,2.2)+pow(abs(ep.y)/.0160,2.2),.4545), lidY = mix(-.0118, .0118-.0066*sq(ep.x/.0186)-.010*ep.x, uEyes), win = 1.-smoothstep(1.-aa/.015,1.+aa/.015,el), open_ = win*(1.-smoothstep(-aa,aa,ep.y-lidY)), rim = 0.;
      vec3 lidC = c*vec3(1.02,.93,.88); c = mix(c, lidC*(.975+.03*smoothstep(0.,.010,ep.y-lidY)), win); c = mix(c, vec3(.045,.024,.012), open_);
      c = mix(c, vec3(.030,.017,.013), max(bar(ep.y-lidY-.0004,.0008+.0005*smoothstep(-.006,.014,ep.x),aa)*(1.-smoothstep(1.,1.09,el)), .65*bar(el-1.015,.030,aa/.015)*step(ep.y,lidY))); float brow = 1.-smoothstep(.55,1.,length(vec2(ax-.0330, d.y-.0345+.05*(ax-.0330)+16.*sq(ax-.0330))/vec2(.0120,.0024))); c = mix(c, vec3(.13,.090,.075), brow*.62);
      vec2 ip = ep-vec2(-.0008,-.0018); float ir = length(ip), ired = 1.-smoothstep(.0106-aa,.0106+aa,ir), pu = 1.-smoothstep(.0066-aa,.0066+aa,ir), hi_ = 1.-smoothstep(.0024-aa,.0024+aa,length(ip-vec2(d.x > 0. ? -.0034 : .0034,.0036))), sh = .45+.55*smoothstep(.0005,.0085,lidY-ep.y);
      c = mix(c, lidC*(.62+.38*sh)*1.03, open_*(1.-ired));      // the paper of the window is the paper of the dial, only the shade of the lid lies on it
      s.emissive += open_*uEyes*(vec3(1.,.90,.73)*.10*sh*(1.-ired)+mix(1.5,.70,uNight)*(vec3(.42,.17,.055)*ired*(1.-pu)*(.12+.62*smoothstep(.002,-.010,ip.y))+vec3(1.,.90,.74)*hi_*1.1));
      s.emissive += c*(1.-rg)*(1.-open_*ired)*vec3(1.,.64,.34)*.66*(1.-.45*smoothstep(.10,.72,R_))*uNight;      // by night the dial is lit from behind like a paper lantern: face and eyes keep one warm tone
      float gx = d.x+(.0400+.0060*sin(d.y*110.)+.0024*sin(d.y*290.)), kin = bar(gx,.0011,max(px*.7,.0004))*smoothstep(-.047,-.043,d.y)*(1.-smoothstep(-.015,-.012,d.y)); kin = max(kin, bar(d.x+.0400+.0060*sin(-3.3)+(d.y+.030)*.9,.0009,max(px*.6,.0003))*step(-.030,d.y)*step(d.y,-.0185)); kin *= 1.-win;
      c = mix(c, vec3(.011,.008,.008), rg); s.rough = mix(.34,.20,rg); s.coat = mix(.45,.9,rg); float go = max(max(au*rg,rim),kin); vec3 gc = mix(W_MB.rgb,vec3(.95,.88,.70),.45*t.g*rg); c = mix(c, gc, go); c = mix(c, vec3(.018,.012,.008), nu*rg); go *= 1.-nu*rg; s.metal = go; s.rough = mix(s.rough,.32,go); s.coat *= 1.-go;
      h = (rg*t.g*.0009-nu*.0005+rim*.0006)*(1.-smoothstep(.0010,.0030,px)); s.ao = mix(s.ao*(1.-.35*smoothstep(.93,1.,R_)), 1., .3);
      vec3 sk = envDiff(vec3(0.,1.,-.15), zoneAt(vWPos.z)); s.emissive += gilt(gc, banks(reflect(-V, normalize(s.N+(vec3(nF(q*70.),nF(q*70.+9.),nF(q*70.+17.))-.5)*.3)), .09, sunny(sk), .25+3.4*uNight))*.7*go*s.ao; s.emissive += c*(1.-rg)*(1.-win)*(1.-go)*envDiff(vec3(0.,.6,-.8), zoneAt(vWPos.z))*vec3(.16,.13,.09); s.f0 = .04; }`, 1],
    ['.50)', '.24)'],
    ['78+.36', '84+.24'],
    ['.; } }', /* glsl */`.; if (sd > 60. && sd < 62.) { float r_ = length(l.xy-vec2(0.,.118))/.079; s.emissive += vec3(1.,.19,.018)*(1.-.75*r_*r_)*mix(.030,.62,uNight); } } }      // an ember behind the wheel, by night the spokes stand dark before it`]]
},
// the lantern: washi with the light behind it, what the brush has written. uInk: ink.js, uLant: the flame in his head, place in the world and strength
tomoshibi: {
  uniforms: q => ({ uInk: { value: inkTexture(q.lean) }, uLant: { value: new THREE.Vector4() } }),
  vdef: [
    ['250.)', '250. || (aMat.z == 180. && aMat.w == 2.))'],
    ['} else', /* glsl */`} else if (aMat.z == 180. && aMat.w == 1.) {                 // slips of paper: stiff across, they flap along. aLimb: x number of the slip, y metres along, z side, w way to the free end
    float s = aLimb.y, t = aLimb.w, a = .012*t*min(uWind,1.4)+.0015*t, k1 = s*17.-w*21.+aLimb.x*2.4, k2 = s*31.-w*33.+aLimb.x*4.1; vec3 N0 = normalize(R*vec3(0.,0.,1.)), Y0 = R*vec3(0.,-1.,0.); p += N0*(sin(k1)+.4*sin(k2))*a; vVel += M3*(N0*(sin(k1)-sin(k1+uDt*21.)+.4*(sin(k2)-sin(k2+uDt*33.)))*a); n = normalize(n-Y0*(cos(k1)*17.+cos(k2)*12.4)*a*aLimb.z);
} else`]],
  fpars: [
    ['float vines', /* glsl */`uniform sampler2D uInk; uniform vec4 uLant;      // design tomoshibi: what the brush has painted (ink.js); the flame in his head: place in the world, strength
vec2 boro(vec2 p, vec2 r, float t, float aa, float px){ p = mat2(cos(t),sin(t),-sin(t),cos(t))*p; vec2 e = abs(p)-r+.0012*sin(p.yx*260.); float d = max(e.x,e.y), al = e.x > e.y ? p.y : p.x; return vec2(1.-smoothstep(-aa,aa,d), bar(d+.0045,.0010,aa)*smoothstep(.14,.24,abs(fract(al/.0095)-.5))*min(1.,.0016/max(px,.0016)+.15)); }
void inked(inout Surf s, vec3 V, vec3 Ng, vec3 q, vec2 fw, float px, float fib, inout vec3 c, inout float h){
  vec4 k = texture(uInk, vUv); float ink = 1.-pow(1.-k.r,1.8), red = k.g*(1.-ink), md = vMat.w;
  if (md > 1.5) { float wf, wv = weave(vec2(q.x+q.z,q.y), 560., px, wf), up = vL.x, slub = vnoise3(q*vec3(170.,20.,170.))*.6+vnoise3(q*vec3(26.,210.,26.))*.4, aa = max(px*.8,.0005), old = smoothstep(.35,.95,vnoise3(q*vec3(15.,6.,15.))*.45+slub*.3+vL.w*.42);
    old = max(old*.8, exp(-up*70.)); c = mix(c*.78, c*1.5+vec3(.004,.006,.009), old*old);
    { vec2 a = boro(vec2(vL.y-.665,up-.170), vec2(.036,.044), .10, aa, px), b = boro(vec2(vL.y+.53,up-.235), vec2(.046,.034), -.08, aa, px), d = boro(vec2(vL.y+.34,up-.105), vec2(.038,.036), .14, aa, px); c = mix(c, vec3(.026,.036,.062)*(.8+.5*slub), max(a.x,d.x)*.9); c = mix(c, vec3(.085,.022,.015)*(.7+.6*slub), b.x*.9); float z = max(a.y,max(b.y,d.y)); c = mix(c, vec3(.50,.42,.30), z*.8); h += (a.x+b.x+d.x)*.0008+z*.0003; }
    { float ro = (up-.078)/.0190, dz = bar((fract(ro)-.5)*.0190,.0008,aa)*smoothstep(.20,.28,abs(fract(vL.y/.0145+.5*mod(floor(ro),2.))-.5))*step(0.,ro); c = mix(c, vec3(.23,.25,.27)*(.7+.6*slub), dz*.50*min(1.,.0014/max(px,.0014)+.02)*(1.-smoothstep(.42,.72,vnoise3(q*7.+4.)))*(.55+.45*vnoise3(q*31.))); h += dz*.0004; }      // running stitches that hold the two layers together, gone in places
    float row = (up-.036)/.0085, n3 = step(0.,row)*step(row,3.), st_ = n3*bar((fract(row)-.5)*.0085,.0009,aa)*smoothstep(.16,.24,abs(fract(vL.y/.0100+.5*mod(floor(row),2.))-.5)); float w = max(bar(up-.0170,.0042,aa),bar(up-.0270,.0010,aa)); w = max(w, ink)*(.95-.30*smoothstep(.45,.9,slub));
    c = mix(c, vec3(.36,.31,.23), st_*.75*min(1.,.0014/max(px,.0014)+.12)); c = mix(c, vec3(.74,.61,.41)*(.80+.25*wv), w); c *= .82+.32*wv+.14*(1.-wf); h += wv*.00012+slub*.0003+st_*.0003; s.sheen = .10; s.rough = .94; s.specOcc = .30; return; }
  vec3 pap = c*(.90+.20*k.b)*(.94+.12*fib); s.rough = .80; s.coat = .05*(1.-ink); s.sheen = .15*(1.-ink); s.f0 = mix(.04,.010,ink);      // ink is a hole in the light: no veil of sky on it
  if (md > .5) { c = mix(pap*mix(1.,.15,uNight), vec3(.50,.045,.022), red*.9); c = mix(c, vec3(.016,.013,.012), ink*.95); s.trans = .30*(1.-ink)*mix(1.,.12,uNight); s.transCol = c; return; }
  s.coat = 0.; s.specOcc = 0.;      // no mirror in it: then the contact shadows of the picture (pipeline_glsl.js) leave it alone, they would eat the light of the flame along every rib
  if (vL.w < 0.) { float f = -vL.w; c = pap*.6; s.trans = 0.; s.emissive += mix(vec3(1.,.27,.040), vec3(1.,.55,.18), f)*(.10+.50*f+1.9*f*f*f*f)*uLant.w; return; }      // looking in from above: -vL.w = how deep
  float t = vL.w*13., w = max(fwidth(t),.03), e = abs(fract(t+.5)-.5), rib = (1.-smoothstep(.050,.050+w,e))*min(1.,.13/w);
  c = mix(pap, pap*vec3(.62,.46,.30), rib*.75)*mix(vec3(1.),vec3(.62,.50,.36),uNight); c = mix(c, vec3(.50,.050,.024), red*.85); c = mix(c, vec3(.013,.011,.011), ink*.96); h += rib*.0006; s.trans = .10*(1.-ink); s.transCol = c;
  vec3 d = uLant.xyz-vWPos; float g = max(dot(d,-V),0.), r1 = length(d+V*g), l2 = dot(d,d), nl = saturate(-dot(normalize(d),Ng)), hot = exp(-sq(r1/.062)), wide = exp(-sq(r1/.150)), near_ = nl*.032/max(l2,.004);
  float e0 = (.12+.28*near_+.42*wide+1.9*exp(-sq(r1/.052)))*(1.14-.72*smoothstep(.40,.95,k.b))*(1.-.52*rib); vec3 lc = mix(vec3(1.,.235,.030), vec3(1.,.47,.125), saturate(hot*.9+wide*.40)); lc = mix(lc, lc*vec3(1.,.16,.07), red*.85);
  s.emissive += lc*e0*uLant.w*(1.-.985*ink); }

float vines`],
    ['else if (kd == 7', /* glsl */`else if (kd == 9) inked(s, V, Ng, q, fw, px, fib, c, h);     // 180 washi, slips and cotton that the brush has been on
else if (kd == 7`]],
  surf: [
    ['c *= mix(1., .80', /* glsl */`{ float sm = 1.-smoothstep(.55,.85,vCol.r); if (sm > 0.) { float wv = vnoise3(g*vec3(10.,1.7,10.)), r = length(g.xz*vec2(1.,.6)+vec2(.055,.020))+(wv-.5)*.034, f = 1.-smoothstep(.0022,.0075,px), ln = sq(.5+.5*sin(r*560.)), crack = smoothstep(.80,.88,vnoise3(vec3(g.x*70.,g.y*3.2,g.z*70.)+5.)); c *= 1.+sm*(.02-.62*mix(.4,ln,f)); c = mix(c, luma(c)*vec3(1.28,.94,.62), sm*.45); c = mix(c, c*vec3(1.25,1.02,.70), sm*smoothstep(.35,.8,vnoise3(q*13.+3.))*.5); c *= 1.-.7*sm*crack*f; h -= sm*(ln*.00022+crack*.0006)*f; } }      // stained wood (tomoshibi): bold growth lines, dry cracks
c *= mix(1., .80`]]
},
// the box: a stream in gold and mother of pearl, negoro lacquer, the round doll under the lid, a letter. His box is larger (BOXS as his morph.s.box)
hako: {
  fpars: [
    ['12);', '12), BOXS = vec3(1.420,1.340,1.500);'],
    [',BOXH', '*BOXS,BOXH*BOXS'],
    ['float tri', /* glsl */`// running water in five strokes of a brush, sprinkled in gold, with petals of mother of pearl that drift on it. x: gold line, y: how near the stream is, z: petal, w: which petal
vec4 water(vec2 p, float aa, float len){ vec2 w = p; for (int i = 0; i < 2; i++) { vec2 o = i == 0 ? vec2(-.40*len,.012) : vec2(.36*len,-.020), d = w-o; float a = (i == 0 ? 3.6 : -3.2)*exp(-dot(d,d)/.0011); w = o+vec2(d.x*cos(a)-d.y*sin(a), d.x*sin(a)+d.y*cos(a)); }
  float md = .030*sin(w.x*8.6+.6)+.007*sin(w.x*21.), sp = .0135+.0062*sin(w.x*9.+1.), y = w.y-md, id = clamp(floor(y/sp+.5),-2.,2.), dl = abs(y-id*sp), wd = .0008+.0017*(.5+.5*sin(w.x*17.+id*2.1)), on_ = smoothstep(-1.,-.6,sin(w.x*10.+id*2.4))*(1.-smoothstep(len*.90,len,abs(p.x)));
  vec4 r = vec4(bar(dl,wd,aa)*on_, exp(-sq(y/.040))*(1.-smoothstep(len*.8,len,abs(p.x))), 0., 0.);
  for (int i = 0; i < 6; i++) { float f = float(i), x = len*(-.80+f*.31+.10*sin(f*5.1)), yy = .030*sin(x*8.6+.6)+.040*sin(f*2.7+1.3), a = f*1.9+.4, s = (.0105+.0035*sin(f*3.3))*(len > .2 ? 1.5 : 1.); vec2 q = p-vec2(x,yy); q = vec2(q.x*cos(a)-q.y*sin(a), q.x*sin(a)+q.y*cos(a))/s; float t = saturate(q.y*.5+.5), d = abs(q.x)-.62*sqrt(t)*(1.-.18*t)*sqrt(max(1.-pow(t,7.),0.)); d = max(d, abs(q.y)-1.); d = max(d, .16-abs(q.x)*.9-(1.-q.y)); float m = 1.-smoothstep(-aa/s, aa/s, d); if (m > r.z) { r.z = m; r.w = f+.5*t; } }
  return r; }
// a hare at full stretch, as the lacquerers like to set it on a door: distance to its outline, eye and the seam of the haunch left open. p in units of a tenth of its length, it runs to the left
float cap_(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 d = b-a; float t = saturate(dot(p-a,d)/dot(d,d)); return length(p-a-d*t)-mix(r0,r1,t); }
float hare(vec2 p){ float d = (length((p-vec2(0.,.10+.05*p.x))/vec2(3.0,1.18))-1.)*1.18; d = min(d, length(p-vec2(1.75,.20))-1.38); d = min(d, cap_(p,vec2(-1.9,.35),vec2(-3.1,1.15),.95,.72)); d = min(d, cap_(p,vec2(-3.2,1.15),vec2(-3.95,.95),.66,.36));
  d = min(d, min(cap_(p,vec2(-2.8,1.7),vec2(-.35,3.05),.24,.36), cap_(p,vec2(-2.7,1.6),vec2(-.10,2.30),.22,.32))); d = min(d, min(cap_(p,vec2(-2.0,-.3),vec2(-4.7,-.95),.48,.20), cap_(p,vec2(-1.6,-.5),vec2(-3.9,-1.75),.46,.19))); d = min(d, min(cap_(p,vec2(2.3,-.3),vec2(4.9,-1.15),.66,.22), cap_(p,vec2(1.9,-.6),vec2(4.1,-2.0),.60,.21))); d = min(d, length(p-vec2(3.15,1.15))-.42);
  d = max(d, .17-length(p-vec2(-3.35,1.38))); d = max(d, .075-abs(length(p-vec2(1.65,.15))-1.18)-step(p.x,1.0)*9.); return max(d, .06-abs(p.y-1.75-(p.x+2.75)*.42)-step(p.x,-2.2)*9.-step(0.,p.x)*9.); }
float tri`],
    ['else if (kd == 8', /* glsl */`else if (kd == 9) {                                          // 180 two lacquers over each other: vermilion on black (negoro), or black on vermilion if the tint is dark. Where hands have been for a hundred years the lower one comes through. uv.x: how close to an edge. aLimb.w > .5: the lid, with running water sprinkled in gold (maki-e), drawn in the frame of the hat
    float n1 = vnoise3(q*24.), n2 = vnoise3(q*83.), n3 = vnoise3(q*vec3(9.,9.,9.)+5.), dk = step(luma(c),.03), rub = smoothstep(.66,.82, vUv.x*.62+n1*.26+n2*.10+(n3-.5)*.36); c *= .86+.26*n3; vec3 un = mix(vec3(.0105,.0070,.0062), vec3(.40,.030,.012), dk); c = mix(c, un, rub); s.rough = .13+.10*n3+.16*rub; s.coat = 1.-.35*rub; s.f0 = .042; s.specOcc = .75; s.ao = max(s.ao,.3);
    if (vL.w > .2) { bool top = vL.w > .5; float aa = max(px,.0006), g = 0.; vec2 p = top ? vec2(l.x*.93+l.z*.36, l.z*.93-l.x*.36) : l.xy*BOXS.xy*vec2(-1.,1.)+vec2(0.,.172); vec4 wa; if (vL.w > .36 && !top) { p.y -= .172; vec2 hp = (p-vec2(.128,.026))/.0098; wa = vec4(1.-smoothstep(-aa/.0098,aa/.0098,hare(hp)), .55*exp(-sq((hp.y+2.7)/.55))*(1.-smoothstep(3.5,5.5,abs(hp.x))), 0., 0.); wa.x = max(wa.x, bar(hp.y+2.75-.12*sin(hp.x*1.1),.05+.05*sin(hp.x*.6+1.),aa/.0098)*(1.-smoothstep(4.4,4.9,abs(hp.x)))); wa.x = max(wa.x, bar(hp.y+3.25+.12*sin(hp.x*.9),.045,aa/.0098)*(1.-smoothstep(2.0,2.4,abs(hp.x-1.2)))); } else wa = water(p, aa, top ? .27 : .185);
      if (top) { vec2 e = abs(l.xz)-vec2(0.322,0.258)+.150; float ds = length(max(e,0.))+min(max(e.x,e.y),0.)-.150; g = bar(ds+.0560,.0022,aa); c = mix(c, vec3(.0060,.0045,.0045), bar(ds+.0560,.0085,aa)*(1.-g)*.94); wa *= 1.-smoothstep(-.074,-.068,ds); }
      g = max(g, wa.x); g = max(g, .8*step(1.-.16*wa.y, hash11(floor(q.x*620.)+floor(q.z*620.)*71.+floor(q.y*620.)*13.))*(1.-smoothstep(.0008,.0022,px))); g *= 1.-.7*smoothstep(.62,.85,n2*.5+n1*.5);
      vec3 au = vec3(.96,.60,.20)*(.80+.30*nF(q*260.)); c = mix(c, au, g); s.metal = g; s.rough = mix(s.rough,.30,g); s.coat *= 1.-g; h += g*.0005; vec3 sk = envDiff(vec3(0.,1.,.15), zoneAt(vWPos.z)); sk = sunny(mix(sk, luma(sk)*vec3(1.06,.98,.88), .7)); vec3 R3 = reflect(-V, normalize(s.N+(vec3(nF(q*70.),nF(q*70.+9.),nF(q*70.+17.))-.5)*.3)), b3 = banks(R3, .20, sk, .25+3.4*uNight); s.emissive += gilt(au, b3)*.7*s.ao*g;
      float fi = dot(R3,vec3(.7,.9,.5))*1.1+wa.w*.37+n1*.5; vec3 pe = vec3(.62,.60,.58)+.30*cos(6.283*(fi+vec3(.0,.36,.62))); float pz = wa.z*(1.-.3*smoothstep(.6,.8,n2)); c = mix(c, pe, pz); s.metal *= 1.-pz; s.rough = mix(s.rough,.18,pz); s.emissive = s.emissive*(1.-pz)+pe*sk*(.22+.5*luma(b3)/max(luma(sk),1e-3))*.55*pz; } }
else if (kd == 8`]],
  surf: [
    ['s.albedo = c; s.rough = .30', /* glsl */`if (sd > 8.5 && sd < 11.) { float a = sd > 9.5 ? vUv.x*75.4 : atan(l.x,l.z-.006)*31.+sin(l.y*60.)*.5, f = 1.-smoothstep(.0014,.0042,px), k = sin(a)*.6+sin(a*2.3+1.7)*.4; c = mix(vec3(.0065,.0055,.0060), vec3(.0300,.0235,.0215), saturate(.35+.65*k*f)); h += k*.00055*f; rub = .55; }      // hair of the box doll: combed, less polished than the lacquer
s.albedo = c; s.rough = .30`],
    ['1.7)); s.emissive +=', '1.7)); b2 += gs*0.4*sign_*(1.-uNight)*g.a; s.emissive +='],
    ['g2;', /* glsl */`g2;
if (vL.w > .5) {                                           // the round doll under the lid: a brush has drawn him in ten strokes. Lids half down, he looks out of the corner of his eyes; one brow a little higher, one corner of the mouth too
      float f = 1.-smoothstep(-.052,-.030,l.z); c *= vec3(1.,.94,.84); float ax = abs(l.x), sg = sign(l.x), aa = max(px*.8,.00035); vec2 e = vec2(ax-.0365, l.y-.0800); e.y -= e.x*.13; float u = e.x/.0185, up = .0056-.0058*u*u+.0006*u, lo_ = -.0088+.0086*u*u, in_ = f*smoothstep(-aa,aa,up-e.y)*smoothstep(-aa,aa,e.y-lo_)*step(abs(u),1.);
      vec2 ic = e-vec2(-sg*.0020,-.0012); float ir = length(ic), iris = 1.-smoothstep(.0094-aa,.0094+aa,ir), pup = 1.-smoothstep(.0050-aa,.0050+aa,ir), ring_ = bar(ir-.0092,.0009,aa), spk_ = max(1.-smoothstep(.0019,.0019+aa,length(ic-vec2(sg*.0030,.0036))), .5*(1.-smoothstep(.0010,.0010+aa,length(ic-vec2(-sg*.0032,-.0040)))));
      float lash = f*bar(e.y-up-.0012-.0010*u,.0015+.0009*smoothstep(-1.,1.,u),aa)*(1.-smoothstep(1.10,1.24,u))*smoothstep(-1.10,-1.,u), low_ = f*bar(e.y-lo_+.0004,.0005,aa)*(1.-smoothstep(.85,1.05,abs(u))), fold = f*bar(e.y-up-.0066+.0012*u*u,.0006,aa)*(1.-smoothstep(.65,1.0,abs(u)));
      vec2 bq = vec2(ax-.0375, l.y-.1065-sg*.0022); bq.y -= bq.x*.02-bq.x*bq.x*17.; float bt = .0036*(1.-smoothstep(-.4,1.05,bq.x/.0165)*.72), brow = f*bar(bq.y+.0006*(g2-.5),bt,aa*1.4)*(1.-smoothstep(.0150,.0168,abs(bq.x)));
      float mx_ = l.x+.0010, my = l.y-.0445+mx_*.10-mx_*mx_*22., mouth = f*bar(my,.0011*(1.-.55*abs(mx_)/.0150),aa)*(1.-smoothstep(.0138,.0150,abs(mx_))), lip = f*(1.-smoothstep(.85,1.05,length(vec2(mx_/.0078,(my+.0021)/.0030)))), blush = f*exp(-dot((vec2(ax,l.y)-vec2(.0590,.0560))*vec2(42.,52.),(vec2(ax,l.y)-vec2(.0590,.0560))*vec2(42.,52.)));
      c = mix(c, vec3(.80,.26,.16), .58*blush); { vec2 nq = vec2(l.x,l.y-.0630)*vec2(78.,86.); c = mix(c, vec3(.84,.34,.22), .30*f*exp(-dot(nq,nq))); } c = mix(c, vec3(.62,.40,.30), .35*fold+.45*low_); c = mix(c, vec3(.70,.66,.58), in_); c = mix(c, mix(vec3(.300,.105,.024), vec3(.095,.030,.010), smoothstep(-.0060,.0050,ic.y)), in_*iris); c = mix(c, vec3(.030,.014,.010), in_*max(ring_,pup)); c = mix(c, vec3(.014,.010,.010), max(lash,brow*.96)); c = mix(c, vec3(.56,.050,.026), lip*.85); c = mix(c, vec3(.17,.020,.014), mouth*.95);
      float net = abs(vnoise(l.xy*vec2(210.,170.)+vnoise(l.xy*90.)*2.)-.5), crk = (1.-smoothstep(.0,.022,net))*(1.-smoothstep(.0005,.0016,px))*smoothstep(.45,.75,vnoise3(l*23.)); c *= 1.-.16*crk*(1.-in_);      // hairlines in the old white
      s.emissive += mix(W_EA.rgb,W_EB.rgb,1.-smoothstep(.2,1.,ir/.0082))*in_*iris*(1.-pup)*(1.-.7*ring_)*uEyes*mix(.10,.16,uNight)*smoothstep(.004,-.008,ic.y)+vec3(.9,.85,.75)*in_*spk_*(.35+.4*uNight); s.coat = mix(s.coat,1.,in_); s.rough = mix(s.rough,.12,in_); h += (brow+lash)*.00016;
      s.rough = mix(.50,s.rough,in_); s.coat = mix(.16,s.coat,in_); s.specOcc = mix(.45,1.,in_); s.ao = mix(s.ao, 1., .35); s.emissive += c*(1.-in_*iris)*envDiff(vec3(0.,.8,-.6), zoneAt(vWPos.z))*vec3(.44,.35,.25)*s.ao; eyeLit = 0.; }`],
    ['} else if (reg == 12', /* glsl */`} else if (reg == 12 && sd > 220.) {                         // a letter of tough paper: folded once, written all over by a quick brush, a red seal at its end. uv: metres across, along; the columns run across the strip
    float t = vL.w, fib = vnoise(vUv*vec2(330.,60.))*.5+vnoise(vUv*vec2(70.,420.))*.5, fz = foldH(l.x, vUv.y, min(t,1.), 0., uSway.w).x*l.z/.0088, cav = smoothstep(-1.15,.75,fz), cr = abs(fract(vUv.y/.092)-.5)*.092, cre = 1.-smoothstep(.0006,.0018+px,cr); vec3 c = vec3(.78,.665,.470)*(.90+.14*fib)*(1.-.22*cre); c = mix(c, vec3(.60,.035,.015), (1.-smoothstep(.055,.055+fwidth(l.x)+.01,abs(abs(l.x)-.86)))*(.80+.20*fib)); c = mix(c, vec3(.56,.44,.28), .35*smoothstep(.6,.95,vnoise(vUv*vec2(21.,9.)))+.25*smoothstep(.86,1.,abs(l.x)));
    float id = floor(vUv.y/.0265), a = (fract(vUv.y/.0265)-.5)*.0265, b = vUv.x, hh = hash11(id*1.7+2.), aa = max(px,.0006), wy = .0046*sin(b*170.+id*5.1)+.0024*sin(b*423.+id*3.3), sw = .0007+.0011*vnoise(vec2(b*90.,id*4.7)), on_ = smoothstep(.30,.42,vnoise(vec2(b*64.+id*9.,id*7.3))), ink = bar(a-wy,sw*1.35,aa)*on_; ink = max(ink, bar(a+.0030*sin(b*133.+id*2.),.0085,.002)*bar(fract(b*46.+hh)-.5,.050,aa*46.)*step(.45,hash11(floor(b*46.+hh)+id*13.)));
    ink *= smoothstep(-.058,-.054,b)*(1.-smoothstep(.024+.030*hh,.028+.030*hh,b))*smoothstep(.10,.12,vUv.y)*(1.-smoothstep(1.235,1.240,vUv.y))*min(1.,.0020/aa+.35); c = mix(c, vec3(.020,.017,.018), ink*(l.z > 0. ? .92 : .45)); vec2 se = abs(vec2(b+.026, vUv.y-1.305)); float sl = max(se.x,se.y), seal = (1.-smoothstep(.0165,.0165+aa,sl))*(1.-.85*bar(sl-.0128,.0012,aa))*(1.-.8*bar(se.x-.004,.0014,aa)*step(sl,.0110))*(.75+.25*fib); c = mix(c, vec3(.52,.035,.018), seal*.92);
    s.albedo = c; s.rough = .80; s.sheen = .10; s.f0 = .030; s.trans = .20*(.4+.6*cav); s.transCol = c*vec3(1.,.86,.62); s.specOcc = .3; s.ao *= .55+.45*cav; h += cre*.0005+fib*.00012;
} else if (reg == 12`],
    ['s.emissive += (s.albedo*(', /* glsl */`if (reg == 8) { F = mix(F, luma(F)*vec3(1.16,.97,.80), .80*uNight); B = mix(B, luma(B)*vec3(1.10,.98,.86), .85); vec3 ir_ = envDiff(s.N, zi)+groundBounce(vWPos, s.N, zi), it_ = envDiff(normalize(vec3(s.N.x, max(s.N.y,.20), s.N.z)), zi); s.emissive += s.albedo*(max(luma(ir_),luma(it_)*mix(.80,1.,uNight))*mix(vec3(1.12,.99,.86),vec3(1.32,.94,.69),uNight)*(1.+.9*uNight*saturate(.4-s.N.y))-ir_)*s.ao*mix(.60,1.,uNight); }      // the white of the face takes no blue from below: that looks like a ghost
s.emissive += (s.albedo*(`]]
},
// the cut strings: a mask of burnished shell white, his long hair, a silk robe with one bold cut
ito: {
  vdef: [
    ['250.)', '250. || (aMat.x > 16.5 && aMat.z > 175. && aMat.z < 185. && aMat.w > 100.))']],
  fpars: [
    ['else if (kd == 10', /* glsl */`else if (kd == 9) {                                          // 180 what the puppet of the theatre is made of (ito.js). Seed under 10: hair, uv.x across the strands, uv.y along them. Over 150: the vermilion silk of the lining. Else the silk of the robe with its one bold cut: uv.x metres from it
    if (vMat.w < 10.) { float a1 = vnoise(vec2(vUv.x*38.,vUv.y*1.3)), a2 = nF(vec3(vUv.x*130.,vUv.y*1.6,3.)), k = a1*.6+a2*.4; c = mix(vec3(.0050,.0046,.0060), vec3(.0300,.0215,.0190), k*k); h += k*.0011*ff; s.rough = .40+.24*(1.-k); s.f0 = .040; s.coat = .0; s.sheen = .30; s.specOcc = .65; s.ao *= .72+.40*a1; }
    else { float wf, wv = weave(vec2(q.x+q.z,q.y), 700., px, wf), x = vUv.x, aa = max(fw.x*.6,.0005), slub = vnoise3(q*vec3(190.,20.,190.)), g3 = vnoise3(q*7.), iv = smoothstep(.020-aa,.020+aa,x), rd = smoothstep(-aa,aa,x)*(1.-iv), au = bar(x+.0075,.0013,aa)*min(1.,.0026/max(aa,.0013));
      if (vMat.w > 150.) { c = vec3(.400,.026,.012)*(.75+.4*slub); s.rough = .62; }
      else if (vMat.w > 130.) { float v_ = abs(vUv.y), ay = max(fw.y*.6,.0003), cx = fract(vUv.x/.0150)-.5; c = vec3(.420,.026,.011)*(.78+.34*slub); vec3 iy = vec3(.70,.63,.51); c = mix(c, iy, bar(v_-.0290,.0017,ay)); c = mix(c, vec3(.60,.35,.10), max(bar(v_-.0245,.0006,ay), bar(v_-.0335,.0006,ay))*min(1.,.0012/ay)); c = mix(c, iy, bar(v_-.0165,.0042*(1.-2.*abs(cx)),ay)*(1.-smoothstep(.004,.012,px))*.92); s.rough = .58; }      // the sash: woven stripes, little lozenges between them
      else { float ps = shippo(vec2(x+vUv.y*.6,vUv.y)/.030, max(px/.030,.03)), fp = 1.-smoothstep(.0020,.0060,px); vec3 ink = mix(vec3(.0070,.0066,.0085), vec3(.0185,.0170,.0205), .15*slub+.42*ps*fp), ivo = mix(vec3(.690,.630,.530), vec3(.790,.745,.660), .4*slub+.6*g3); ivo *= 1.-.10*ps*fp; c = mix(ink, vec3(.500,.034,.014)*(.8+.3*slub), rd); c = mix(c, ivo, iv); c = mix(c, vec3(.62,.36,.11), au*.85); s.rough = mix(.74,.78,iv)-.08*ps*fp-.25*au; s.f0 = mix(.020,.04,iv); }
      c *= .84+.24*wv+.10*(1.-wf); s.sheen = vMat.w > 130. ? .45 : mix(.12,.45,smoothstep(-.002,.002,vUv.x)); s.specOcc = .45; h += wv*.0001; } }
else if (kd == 10`]],
  surf: [
    ['vec3 c = vec3', 's.albedo = c;', /* glsl */`vec3 c = vec3(.850,.780,.675); s.rough = .32; s.coat = .50; float cr = 0.; c *= .97+.05*g2;
    c = vec3(.715,.660,.575)*(.955+.06*g2+.02*nF(q*140.)); s.rough = .46; s.coat = .22;       // gofun: powdered shell in glue, burnished
    if (vL.w < .5) {                                           // the mask of the puppet, painted with a brush: heavy lids, vermilion at the outer corner of the eye, a small firm mouth. Fine cuts at lid and jaw show what could move
      s.coat = 0.; s.specOcc = 0.;      // dull like fresh plaster: only lips and eyes shine (and the contact shadows of the picture, pipeline_glsl.js, leave no dots on it)
      float f = 1.-smoothstep(-.050,-.030,l.z), ax = abs(l.x), aa = max(px*.7,.00025); vec2 e = vec2(ax-.0304, l.y-.0836); e.y -= e.x*.15; float u = e.x/.0166, t = 1.-u*u, up = .0064*t*(1.+.22*u), lo_ = -.0046*t*(1.-.25*u), in_ = step(abs(u),1.)*f;
      float eye = in_*(1.-smoothstep(-aa,aa,e.y-up))*smoothstep(-aa,aa,e.y-lo_), ir = length((e-vec2(-.0006,.0011))/vec2(.0079,.0082)), iris = 1.-smoothstep(.94,1.04,ir), pup = 1.-smoothstep(.42,.54,ir), sp = iris*(1.-smoothstep(.0012,.0020,length(e-vec2(l.x > 0. ? .0022 : -.0032,.0036))));
      float lash = f*bar(e.y-up-.0004,.0011+.0007*saturate(u),aa)*step(-1.02,u)*(1.-smoothstep(1.,1.30,u)), lw = f*bar(e.y-lo_,.00035,aa)*smoothstep(-.6,.5,u)*step(u,1.), fold = f*bar(e.y-up*1.05-.0052,.00035,aa)*smoothstep(-1.05,-.7,u)*(1.-smoothstep(1.0,1.35,u));
      float mb = f*exp(-sq((u-1.02)/.52))*exp(-sq((e.y-.0012-.0022*u)/.0048)); c = mix(c, vec3(.560,.040,.018), .82*mb);
      c = mix(c, vec3(.80,.52,.42), f*.42*exp(-dot((vec2(ax,l.y)-vec2(.043,.058))*42.,(vec2(ax,l.y)-vec2(.043,.058))*42.)));
      float bt = saturate((ax-.0130)/.0350), by = .1096+.0118*bt-.0086*bt*bt, br = f*bar(l.y-by,.0031*(1.-.70*bt)*smoothstep(-.02,.30,bt)+.0002,aa*1.5)*step(.0130,ax)*step(ax,.0480); c = mix(c, vec3(.012,.009,.010), br*.96);
      float mx = ax/.0138, mt = max(1.-mx*mx,0.), mc = .0325+.0024*mx*mx, mu = mc+.0027*mt*(1.-.35*exp(-sq(ax/.0024))), ml = mc-.0045*mt, lip = f*step(mx,1.)*(1.-smoothstep(-aa,aa,l.y-mu))*smoothstep(-aa,aa,l.y-ml); c = mix(c, vec3(.500,.036,.018), lip*.92); s.coat = lip*.6; s.specOcc = max(s.specOcc, lip*.6); c = mix(c, vec3(.060,.010,.008), f*bar(l.y-mc,.00042,aa)*(1.-smoothstep(1.0,1.12,mx))*.9);
      float jl = f*bar(ax-.0172-.10*(.036-l.y),.00030,aa)*smoothstep(.0385,.0350,l.y)*min(1.,.0006/aa); c = mix(c, vec3(.36,.29,.23), jl*.55+fold*.60);
      vec3 ew = mix(vec3(.60,.53,.45), mix(vec3(.150,.055,.016), vec3(.030,.012,.006), smoothstep(.55,.98,ir)), iris); ew = mix(ew, vec3(.010,.007,.006), pup); c = mix(c, ew, eye); c = mix(c, vec3(.012,.009,.009), max(lash, lw*.45)); s.rough = mix(s.rough,.10,eye); s.coat = mix(s.coat,1.,eye); s.specOcc = max(s.specOcc, eye*.7); s.ao *= 1.-.55*eye*smoothstep(-.0030,.0,e.y-up);
      s.emissive += mix(W_EA.rgb, W_EB.rgb, 1.-smoothstep(.3,.95,ir))*eye*iris*(1.-pup)*(1.-lash)*uEyes*mix(.26,.34,uNight)*(.45+.55*smoothstep(.0045,-.0030,e.y))+vec3(.75,.72,.66)*sp*eye*(1.-lash)*mix(.9,.45,uNight); s.ao = mix(s.ao, 1., .20); }      // a warm glow at the lower edge of the iris, one point of light
    s.albedo = c;`],
    ['s.emissive += (s.albedo*(', /* glsl */`if (reg == 8) { F = mix(F, luma(F)*vec3(1.16,.97,.80), .80*uNight); B = mix(B, luma(B)*vec3(1.10,.98,.86), .85); vec3 ir_ = envDiff(s.N, zi)+groundBounce(vWPos, s.N, zi), it_ = envDiff(normalize(vec3(s.N.x, max(s.N.y,.20), s.N.z)), zi); s.emissive += s.albedo*(max(luma(ir_),luma(it_)*mix(.80,1.,uNight))*mix(vec3(1.12,.99,.86),vec3(1.24,.96,.77),uNight)*(1.+.9*uNight*saturate(.4-s.N.y))-ir_)*s.ao*mix(.60,1.,uNight); s.emissive += s.albedo/3.1416*(luma(uSunColor)*vec3(1.22,.97,.79)-uSunColor)*saturate(dot(s.N,uSunDir)*.9+.1)*sun*uNight; s.emissive += s.albedo*luma(it_)*vec3(1.26,.90,.62)*.95*uNight*saturate(.45-s.N.y)*s.ao; }      // the moon alone would leave cheeks and chin grey below the light of the lanterns      // the white of the face takes no blue from below: that looks like a ghost
s.emissive += (s.albedo*(`]]
},
};
