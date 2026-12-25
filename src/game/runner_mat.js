// Shading of ICHI. One skinned surface shader; per region (REG in runner_body.js) cypress, lacquer, brass, gilt, sedge, straw, indigo and vermilion cotton.
// All detail is painted in coordinates that stick to the part (vL: frame of its bone, of the box, of the hat; vOPos: rest pose); relief is a height h in metres that bends the normal at the end.
// Light he makes himself: the golden seams of the box (texture seamTexture(), uniform uGlow) and the eyes. Both are added as real light on everything near them: hat, shoulders, sleeves, key.
import * as THREE from 'three';
import { makeRng } from '../util.js';
import { HEM } from './runner_body.js';
import { BOX } from './runner_rig.js';

// The box unfolded (metres): left side | back | right side in a row, the lid above the back. R = gold, G = soft glow round it, B/R = way from the mark (0) to the end of a seam (1): the pulse runs along it.
const [BXW, BXH, BXD] = BOX.h, UW = (BXW + BXD * 2) * 2, UH = (BXH + BXD) * 2, PX = 1600;
export function seamTexture() {
  const W = Math.round(UW * PX), H = Math.round(UH * PX), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), rng = makeRng(17); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round';
  const X = x => (BXD * 2 + BXW + x) * PX, Y = y => H - (BXH + y) * PX, col = p => `rgb(255,0,${Math.round(Math.min(1, p) * 255)})`;      // origin: centre of the back
  // a crack filled with gold: jittered line whose width breathes, a drop here and there
  const seam = (pts, w, p0, p1, jit = .0055) => { let P = pts; for (let k = 0; k < 4; k++) { const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = rng.range(-1, 1) * Math.min(jit, l * .16); Q.push([(a[0] + b[0]) / 2 + (b[1] - a[1]) / l * e, (a[1] + b[1]) / 2 - (b[0] - a[0]) / l * e], b); } P = Q; jit *= .55; }
    const n = P.length - 1; let ww = w; for (let i = 0; i < n; i++) { const t = i / n; ww += (w * (1 - .35 * t) * rng.range(.62, 1.4) - ww) * .35; c.strokeStyle = col(p0 + (p1 - p0) * t); c.lineWidth = ww * PX; c.beginPath(); c.moveTo(X(P[i][0]), Y(P[i][1])); c.lineTo(X(P[i + 1][0]), Y(P[i + 1][1])); c.stroke(); if (rng() < .045) dot(P[i], ww * .85, p0 + (p1 - p0) * t); } };
  const dot = (p, r, ph) => { c.fillStyle = col(ph); c.beginPath(); c.arc(X(p[0]), Y(p[1]), r * PX, 0, 7); c.fill(); };
  // main seams run from the mark over all edges, thinner ones branch off and end in a drop, like the tracks of a circuit
  const M = [[[-.012, .100], [-.020, .135], [.012, .172], [-.014, .215], [.030, .270], [-.004, .345], [.030, .430]], [[.040, .035], [.088, .068], [.120, .122], [.172, .146], [.222, .205], [.300, .176], [.42, .20]], [[.058, -.085], [.104, -.066], [.146, -.104], [.205, -.108], [.262, -.150], [.340, -.128], [.42, -.165]], [[.012, -.160], [.026, -.178], [-.004, -.215]], [[-.062, .062], [-.092, .094], [-.112, .150], [-.166, .168], [-.236, .150], [-.316, .185], [-.42, .160]], [[-.060, -.132], [-.108, -.120], [-.134, -.158], [-.192, -.146], [-.258, -.112], [-.330, -.142], [-.42, -.120]], [[-.054, -.036], [-.098, -.028], [-.138, .020], [-.184, .008], [-.206, .030], [-.232, .090]]];
  const Bn = [[[-.112, .150], [-.080, .186], [-.092, .235], [-.140, .290], [-.120, .36]], [[.120, .122], [.092, .160], [.118, .215], [.100, .285]], [[.146, -.104], [.130, -.150], [.150, -.186]], [[.088, .068], [.140, .060], [.160, .020]], [[-.134, -.158], [-.096, -.184], [-.104, -.215]], [[-.138, .020], [-.118, .066]], [[.222, .205], [.236, .120], [.208, .060]], [[-.236, .150], [-.222, .186]], [[.262, -.150], [.250, -.186]], [[-.258, -.112], [-.232, -.176]], [[-.098, -.028], [-.112, -.070]], [[.104, -.066], [.112, -.022], [.090, .004]]];
  M.forEach(p => seam(p, .0056, .10, 1)); Bn.forEach((p, i) => { seam(p, .0034, .45, 1); dot(p[p.length - 1], .0044, 1); });
  // the mark: a ₿ laid with the same gold, stroke by stroke
  const bow = (x0, y0, y1, r) => { const P = [[-.040, y0], [x0, y0]]; for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 - Math.PI * i / 12; P.push([x0 + Math.cos(a) * r, (y0 + y1) / 2 + Math.sin(a) * (y0 - y1) / 2]); } P.push([-.040, y1]); return P; };
  const thick = (P, w) => { c.strokeStyle = col(0); for (let k = 0; k < 3; k++) { c.lineWidth = w * PX * (1 - k * .04); c.beginPath(); P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](X(p[0] + rng.range(-.0007, .0007)), Y(p[1] + rng.range(-.0007, .0007)))); c.stroke(); } };
  const y0 = .068, ym = -.030, y1 = -.128; thick([[-.030, y0 + .004], [-.030, y1 - .004]], .0230); thick(bow(.012, y0, ym, .034), .0185); thick(bow(.018, ym, y1, .040), .0195); thick([[-.062, y0], [-.028, y0]], .0165); thick([[-.062, y1], [-.028, y1]], .0165); for (const x of [-.018, .014]) { thick([[x, y0 + .004], [x, y0 + .031]], .0130); thick([[x, y1 - .004], [x, y1 - .031]], .0130); }
  // glow: the same picture, made soft by scaling it down and up (no canvas filter: Safari has none)
  const sm = (n, src) => { const q = document.createElement('canvas'); q.width = Math.round(W / n); q.height = Math.round(H / n); const g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, q.width, q.height); return q; }, a = sm(4, cv), b = sm(4, a), d = sm(2, b), g = document.createElement('canvas'); g.width = W / 4; g.height = H / 4; const x = g.getContext('2d'); x.imageSmoothingQuality = 'high'; x.globalAlpha = 1; x.drawImage(b, 0, 0, g.width, g.height); x.globalAlpha = .6; x.drawImage(d, 0, 0, g.width, g.height); x.globalAlpha = 1;
  const im = x.getImageData(0, 0, g.width, g.height), D = im.data; for (let i = 0; i < D.length; i += 4) { D[i + 1] = D[i]; D[i] = D[i + 2] = 0; } x.putImageData(im, 0, 0); c.globalCompositeOperation = 'lighter'; c.imageSmoothingQuality = 'high'; c.drawImage(g, 0, 0, W, H);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}

const VPARS = /* glsl */`
in vec4 aLimb; uniform highp sampler2D uPrevBones; uniform float uWind; uniform vec4 uSway;   // uSway: lag of the loose cloth (rest-space metres) xyz, w = flutter clock
out vec4 vL;
mat4 prevBone(float i){ int s = textureSize(uPrevBones,0).x, j = int(i)*4; ivec2 c = ivec2(j%s, j/s);
  return mat4(texelFetch(uPrevBones,c,0), texelFetch(uPrevBones,c+ivec2(1,0),0), texelFetch(uPrevBones,c+ivec2(2,0),0), texelFetch(uPrevBones,c+ivec2(3,0),0)); }
`;
const VDEF = /* glsl */`
  mat3 M3 = mat3(M);
  mat4 pm = prevBone(skinIndex.x)*skinWeight.x + prevBone(skinIndex.y)*skinWeight.y + prevBone(skinIndex.z)*skinWeight.z + prevBone(skinIndex.w)*skinWeight.w;
  vVel += M3*(p - (pm*vec4(position,1.)).xyz);
  mat3 R = mat3(skinMatrix); vL = aLimb; n = normalize(n); float w = uSway.w;
  if (aMat.x < .5 && aMat.w != 90.) {                          // jacket: hem and sleeve ends lag behind and flutter
    float loose = aMat.w > 100. ? smoothstep(.15,.0,aLimb.x) : smoothstep(.10,.0,aLimb.x);
    p += n*(sin(position.y*31. - w*17. + position.x*19.)*.6 + sin(position.y*17. + position.z*23. + w*23.)*.4)*uWind*.0050*loose + R*uSway.xyz*loose*1.2;
  } else if (aMat.x > 11.5 && aMat.x < 12.5 && aMat.w > 50.) { // tails of the scarf: ripples finer than the bones of the cloth
    float s = -aLimb.y, t = aLimb.w, a = .012*smoothstep(.05,.5,t)*min(uWind,1.4), k1 = s*21.-w*19.+aLimb.x*9., k2 = s*37.-w*31.-aLimb.x*17.; vec3 N0 = normalize(R*vec3(0.,0.,1.)), Y0 = R*vec3(0.,-1.,0.);
    p += N0*(sin(k1)*a + sin(k2)*a*.35); n = normalize(n - sign(dot(n,N0))*Y0*(cos(k1)*21.*a + cos(k2)*13.*a)*.7);
  }
`;
const FPARS = /* glsl */`
in vec4 vL; uniform sampler2D uSeam; uniform float uWind; uniform vec4 uSway; uniform vec2 uAura;      // uAura: x charm (golden lattice), y charge (thunder drum)
uniform vec4 uGlow;            // the box: x level 0..1.5, y strength of the running pulse, z phase of the pulse 0..1, w flash
uniform float uEyes;           // 1 = awake, 0 = the spring has run down
uniform vec3 uBox[4];          // world: centre, right, up, back of the box
uniform vec4 uCapA[10], uCapB[10]; uniform float uGround, uFill;
const vec3 BOXH = vec3(${BOX.h.map(v => v.toFixed(3))}), WARM = vec3(1.,.47,.12), GOLD = vec3(.96,.58,.14);
// capsules 0 head 1 trunk | 2 3 right arm 4 5 left arm | 6 7 right leg 8 9 left leg; the limbs move, so this cannot be baked. g: body group of the vertex, it is never shaded by itself
float capOcc(vec3 p, vec3 n, int i){ vec4 a = uCapA[i], b = uCapB[i]; vec3 ba = b.xyz-a.xyz, d = p-a.xyz; float t = saturate(dot(d,ba)/max(dot(ba,ba),1e-6)); d -= ba*t; float l2 = max(dot(d,d),1e-6), l = sqrt(l2), r = mix(a.w,b.w,t); return saturate(.35-.65*dot(n,d)/l)*min(sq(r)/l2,1.); }
float bodyAO(vec3 p, vec3 n, int g){
  float o = 1.; if (g == 7) return 1.; if (g < 5) for (int i=0;i<10;i++) {
    int own = i == 0 ? 5 : i == 1 ? 0 : i < 4 ? 1 : i < 6 ? 2 : i < 8 ? 3 : 4; if (own == g) continue; float k = .75;
    if (g > 0 && (i == 1 || (i > 5 && g > 2))) k *= smoothstep(.10,.30,distance(p,uCapA[g*2].xyz)); else if (g == 0 && i > 1) k *= smoothstep(.06,.22,distance(p,uCapA[(i/2)*2].xyz));
    o *= 1.-k*capOcc(p,n,i); }
  float h = max(p.y-uGround, 0.); return o*(1.-.55*(.5-.5*n.y)*exp(-h*4.5)); }
// nearest point of the box: direction to it and distance
float toBox(vec3 p, out vec3 dir){ vec3 d = p-uBox[0], q = vec3(dot(d,uBox[1]), dot(d,uBox[2]), dot(d,uBox[3])), e = clamp(q,-BOXH,BOXH)-q; float l = length(e); dir = (uBox[1]*e.x+uBox[2]*e.y+uBox[3]*e.z)/max(l,1e-4); return l; }
// light bounced inside a crevice takes the colour of the material
vec3 bounce(float ao, vec3 c){ vec3 a = 2.0404*c-.3324, b = -4.7951*c+.6417, d = 2.7552*c+.6903; return max(vec3(ao), ((ao*a+b)*ao+d)*ao)/max(ao,.02); }
vec3 bumpH(vec3 N, float h){ vec3 dx = dFdx(vRel), dy = dFdy(vRel), r1 = cross(dy,N), r2 = cross(N,dx); float det = dot(dx,r1); return normalize(max(abs(det),1e-12)*N - sign(det)*(dFdx(h)*r1+dFdy(h)*r2)); }
float bar(float d, float w, float f){ return 1.-smoothstep(w-f, w+f, abs(d)); }
float tri(float x){ return abs(fract(x)-.5)*2.; }
// planed cypress: pale honey, fine straight growth lines that open to flames where the turning cuts them, silky fibres. l: metres, grain along y
vec3 cypress(vec3 l, float px, out float h){
  float wv = vnoise3(l*vec3(14.,2.6,14.)), r = length(l.xz*vec2(1.,.6)+vec2(.055,.020))+(wv-.5)*.016, f1 = 1.-smoothstep(.0011,.0034,px), ring = sq(.5+.5*sin(r*1150.)), f2 = 1.-smoothstep(.0004,.0014,px), fib = vnoise3(vec3(l.x*520.,l.y*17.,l.z*520.));
  vec3 c = mix(vec3(.600,.350,.145), vec3(.420,.195,.066), mix(.33,ring,f1)*.62); c *= .90+.20*vnoise3(l*vec3(30.,5.,30.)+4.); c *= 1.+(fib-.5)*.22*f2;
  float check = smoothstep(.80,.90,vnoise3(vec3(l.x*130.,l.y*5.,l.z*130.)+9.))*f1; c *= 1.-.45*check; h = -(ring*.00010*f1+check*.0004) + fib*.00006*f2; return c; }
// plain weave: two sets of threads
float weave(vec2 u, float n, float px, out float f){ f = 1.-smoothstep(.25,.8,px*n); vec2 a = u*n*6.28318; return (sin(a.x)*sin(a.y)*.5+.25*sin(a.x*2.)+.5)*f; }
`;
const SURF = /* glsl */`
  int reg = int(vMat.x+.5), grp = int(vMat.y+.5); vec3 q = vOPos, l = vL.xyz; float px = max(length(fwidth(q)),1e-6), h = 0., sd = vMat.w, glowSelf = 0., eyeLit = 0.;
  vec3 lx = dFdx(l), ly = dFdy(l); vec2 uvx = dFdx(vUv), uvy = dFdy(vUv);
  float g1 = vnoise3(q*9.), g2 = vnoise3(q*47.+3.);
  if (reg == 0) {                                              // jacket: indigo cotton, washed pale on the folds, hem pattern of blocks in a chain, reserved in white
    bool sl = sd > 150., band = sd > 80. && sd < 100.; float wf, fold = band ? 0. : vL.w*.01; vec2 u = sl ? vec2(l.y*.078, l.x) : vec2(atan(q.x,q.z)*.165, l.x);
    float wv = weave(sl ? u : vec2(q.x+q.z, q.y), 620., px, wf), slub = vnoise3(q*vec3(210.,22.,210.))*.6+vnoise3(q*vec3(30.,260.,30.))*.4;
    vec3 dk = vec3(.0100,.0210,.0480), lt = vec3(.040,.078,.142); float wear = saturate(.16+(g1-.5)*.30+(slub-.5)*.35+smoothstep(.0005,.0070,fold)*.55-smoothstep(.0,-.004,fold)*.20); vec3 c = mix(dk, lt, wear); c *= .86+.28*wv+.14*(1.-wf);
    if (band) { c = mix(vec3(.012,.018,.040), c, .35); float e = abs(vUv.x); c = mix(c, vec3(.52,.50,.44), bar(e-.80,.055,abs(uvx.x)+abs(uvy.x)+.001)*.8); }
    else { float n = sl ? 16. : 34., per = sl ? 6.28318*.078/n : 6.28318*.165/n, fx = (fract(u.x/per)-.5)*per, y1 = sl ? .024 : .030, aa = max(px*.8,.0006), blot = .0005*(g2-.5);
      float a = bar(max(abs(fx),abs(u.y-y1))+blot, sl ? .0064 : .0086, aa); a = max(a*(1.-bar(max(abs(fx),abs(u.y-y1)), sl ? .0022 : .0032, aa)), bar(u.y-y1,.0011,aa)*step(sl ? .0066 : .0088, abs(fx)));      // hollow squares, joined by a thread: the chain
      a = max(a, max(bar(u.y-(sl ? .0085 : .0100),.0016,aa), sl ? 0. : bar(u.y-.0500,.0011,aa))); c = mix(c, vec3(.560,.545,.490)*(.86+.2*wv)*(.86+.24*slub), a*.90*(1.-vUv.x)); }
    c *= mix(1., .45, vUv.x); h = wv*.00012+slub*.00022; s.rough = .93; s.sheen = .5; s.f0 = .03; s.specOcc = .4; s.albedo = c; s.ao *= 1.+clamp(fold*60.,-.5,.05);
  } else if (reg == 1) {                                       // cypress
    vec3 g = l+vec3(sd*.013,sd*.031,sd*.007); if (vL.w > 1.5) g = g.xzy; vec3 c = cypress(g, px, h); float use = vnoise3(q*21.)*.6+g2*.4;
    c *= mix(1., .80, smoothstep(.55,.85,use)); c = mix(c, c*vec3(.62,.50,.40), saturate(1.-s.ao)*1.1);                     // hand-dark, oil and dust near the joints
    s.albedo = c; s.rough = .46+.14*use; s.coat = .22; s.f0 = .040;
    if (vL.w > 1.5) { float wf, wv = weave(vec2(q.x+q.z*.7,q.y+q.z*.7), 760., px, wf), seam = bar(l.x+.0005,.0006,.0005)*step(l.y,-.03)*step(-.10,l.z); c = mix(vec3(.0085,.0120,.0250), vec3(.030,.042,.074), saturate(.20+(g2-.5)*.4)); c = mix(c, vec3(.16,.115,.075), smoothstep(-.070,-.100,l.y)*(.15+.30*g2)); s.albedo = c*(.86+.28*wv); s.rough = .94; s.coat = 0.; s.sheen = .5; s.specOcc = .4; h = wv*.0001-seam*.0005; }      // split-toe socks of dark cotton: the straw of the sandal stands out on them
  } else if (reg == 2) {                                       // dark lacquer; where it is rubbed the red ground shows
    float rub = smoothstep(.70,.90,vnoise3(q*60.)*.55+vnoise3(q*17.)*.45); vec3 c = mix(vec3(.0125,.0080,.0068), vec3(.150,.020,.010), rub*.75); s.albedo = c; s.rough = .30+.2*rub; s.coat = 1.-.6*rub; s.ao = max(s.ao,.25);
    float dust = saturate(s.N.y)*vnoise3(q*33.); s.albedo += vec3(.020,.017,.013)*dust;
  } else if (reg == 3 || reg == 4) {                           // brass (3) and gilt copper (4)
    vec3 c = reg == 3 ? vec3(.830,.560,.235) : vec3(.960,.660,.270); float tar = smoothstep(.45,.80,g2*.5+vnoise3(q*110.)*.5), cav = 1.-s.ao; c = mix(c, c*vec3(.50,.38,.27), saturate(tar*.42+cav*.9)); s.rough = (reg == 3 ? .30 : .26)+.24*tar; s.metal = 1.; float ff = 1.-smoothstep(.0010,.0030,px);
    if (reg == 3 && vL.w < .5) { h += .00010*sin(l.y*5200.)*(1.-smoothstep(.0003,.0009,px)); }                             // traces of the lathe
    if (reg == 4 && vL.w < .5) { vec3 e = BOXH+vec3(.002,.0,.002)-abs(l); float k = min(max(e.x,e.y),min(max(e.y,e.z),max(e.x,e.z))); vec2 f = e.x < min(e.y,e.z) ? e.yz : e.y < e.z ? e.xz : e.xy; float r = length(f), a = atan(f.y,f.x); h += .0006*ff*(bar(r-.026,.0012,.0008)+bar(r-.0345-.006*abs(cos(2.*a)),.0009,.0008)); float nail = smoothstep(.0042,.0032,length(f-.0165)); h += nail*.0012*ff; c *= 1.-.45*ff*(bar(r-.026,.0014,.0008)+smoothstep(.0056,.0044,length(f-.0165))*(1.-nail)); s.rough += .10*tri(r*420.)*ff*0.; }
    if (reg == 4 && vL.w > 1.5) { float r = length(l.xy-vec2(0.,.132)); float a = atan(l.x,l.y-.132); h += .0007*ff*(bar(r-.0175,.0010,.0007)+smoothstep(.2,.8,.5+.5*cos(a*8.))*smoothstep(.0165,.0155,r)*smoothstep(.0085,.0095,r)); }
    s.albedo = c; s.specOcc = mix(.55,1.,s.ao); if (vL.w > .5 && vL.w < 1.5 && grp == 6) glowSelf = .8;                    // the gears inside the box stand in its light
  } else if (reg == 5 || reg == 6) {                           // hat: strips of sedge laid from the top to the rim, sewn round and round, a worn vermilion band
    float r = vUv.y, n = 150., a = vUv.x*n, wob = (vnoise(vec2(vUv.x*37.,r*3.))-.5)*1.5, id = floor(a+wob), f = fract(a+wob), rm = r*.262; float hs = hash11(id*1.7+3.), hs2 = hash11(id*3.1+11.); float w = 6.28318*rm/n, fs = 1.-smoothstep(.35,1.1,px/max(w,1e-4));       // f: across a strip
    float fib = vnoise(vec2((a+wob)*9.,rm*46.)), fine = vnoise(vec2((a+wob)*31.,rm*70.)); vec3 c = mix(vec3(.560,.420,.215), vec3(.400,.265,.115), hs*.75); c = mix(c, vec3(.600,.500,.300), smoothstep(.70,.95,hs2)*.8); c = mix(c, vec3(.205,.120,.052), smoothstep(.93,.98,hs)*.75);
    c *= .80+.28*fib+.14*fine; c *= mix(1.,1.12-.50*smoothstep(.72,1.,f),fs); h = (.0009*(1.-f)+.0003*sin(f*3.14159))*fs + fib*.00012;
    float sr = rm/.0125, sf = fract(sr)-.5, fr = 1.-smoothstep(.0016,.0050,px); float st1 = exp(-sq(sf/.10)); h -= st1*.0011*fr; float dash = smoothstep(.30,.50,abs(fract(a*.5+floor(sr)*.37)-.5)*2.); c *= 1.-.34*st1*mix(.5,1.,fr); c = mix(c, vec3(.52,.46,.34), exp(-sq(sf/.050))*dash*fr*.65);                // the thread
    float bleach = smoothstep(.15,.0,r)*.4+smoothstep(.2,.8,vnoise(vec2(vUv.x*7.,r*2.)))*.35; c = mix(c, c*1.18+vec3(.030,.028,.020), bleach); float rain = smoothstep(.55,.85,vnoise(vec2(vUv.x*60.,r*2.5)))*smoothstep(.55,1.,r); c *= 1.-.28*rain; c *= 1.-.30*smoothstep(.90,1.,r)*(.5+.5*g2); 
    if (reg == 5) { float e = (vnoise(vec2(vUv.x*300.,r*60.))-.5)*.014, b = smoothstep(.470,.478,r+e)*smoothstep(.640,.632,r+e), b2 = smoothstep(.668,.674,r+e)*smoothstep(.692,.686,r+e); float worn = smoothstep(.46,.72,fib*.55+hs*.25+vnoise(vec2(vUv.x*23.,r*9.))*.35-.05*s.N.y); vec3 v = vec3(.520,.060,.024)*(.75+.35*fib)*(1.-.25*hs); c = mix(c, v, max(b,b2)*(1.-worn*.80)); }
    else { c *= vec3(.80,.70,.55); eyeLit = 1.; }
    s.albedo = c; s.rough = .72-.14*fib; s.f0 = .035; s.sheen = .15; s.trans = reg == 5 ? .05 : .12; s.transCol = vec3(.55,.33,.12); s.specOcc = .6;
  } else if (reg == 7) {                                       // box: black panels, vermilion frame, seams of gold
    bool fr = sd > 200.; vec3 e = BOXH-abs(l); float mn = min(e.x,min(e.y,e.z)), mx = max(e.x,max(e.y,e.z)), md = e.x+e.y+e.z-mn-mx, n1 = vnoise3(l*vec3(90.)), n3 = vnoise3(l*vec3(26.,30.,26.)+7.);
    float ed = saturate((.0042-md)/.0042+(n1-.62)*1.8)*step(md,.012); vec3 c = fr ? mix(vec3(.600,.062,.018), vec3(.700,.100,.032), n3) : vec3(.0070,.0056,.0060); if (fr) { c = mix(c, vec3(.035,.012,.008), ed*.85); c *= .84+.24*n1; } else { float mt = smoothstep(.62,.90,vnoise3(l*vec3(210.,190.,210.))); c += vec3(.030,.018,.007)*mt*mt*n3; }      // rubbed edges show the dark ground; a breath of gold dust in the black
    s.rough = fr ? .30 : .20; s.coat = fr ? .50 : .55; s.f0 = fr ? .020 : .008; float scr = smoothstep(.93,.98,vnoise(vec2(l.x*30.+l.z*30.+l.y*9.,l.y*700.+l.x*160.)))*(1.-smoothstep(.0008,.0025,px)); s.rough += .20*scr+.10*n3; s.coat -= .3*scr; float dust = saturate(s.N.y)*(.5+.5*n1); c += vec3(.030,.026,.020)*dust*.6;
    vec3 k = abs(l)/BOXH; vec2 u, ux, uy; bool on = true; if (k.z >= max(k.x,k.y)) { u = vec2(BOXH.x+2.*BOXH.z+l.x, BOXH.y+l.y); ux = lx.xy; uy = ly.xy; on = l.z > 0.; } else if (k.y > k.x) { u = vec2(BOXH.x+2.*BOXH.z+l.x, 2.*BOXH.y+BOXH.z-l.z); ux = vec2(lx.x,-lx.z); uy = vec2(ly.x,-ly.z); on = l.y > 0.; } else { u = vec2(l.x > 0. ? 2.*BOXH.x+3.*BOXH.z-l.z : BOXH.z+l.z, BOXH.y+l.y); ux = vec2(lx.z,lx.y); uy = vec2(ly.z,ly.y); }
    vec3 g = on ? textureGrad(uSeam, u/USIZE, ux/USIZE*.8, uy/USIZE*.8).rgb : vec3(0.); float a = g.r, way = g.b/max(g.r,.02), sharp = smoothstep(.30,.62,a); a = mix(sharp, a, smoothstep(.0012,.0040,px)); 
    c = mix(c, GOLD*(.80+.35*n1), a); s.metal = a; s.rough = mix(s.rough, .30+.18*n1, a); s.coat *= 1.-a; h += a*.0009; s.albedo = c;
    float pulse = exp(-sq((fract(uGlow.z-way*.75+.5)-.5)*5.5)), E = uGlow.x*(.55+.45*vnoise(vec2(way*9.,uSway.w*3.)))+uGlow.y*pulse*(1.-.55*way)+uGlow.w*2.5; vec3 hot = mix(vec3(1.,.27,.028), vec3(1.,.43,.090), saturate(E*.45)); float dayK = mix(1.6,1.7,uNight);
    s.emissive += hot*E*dayK*(a+g.g*mix(.06,.13,uNight)*(1.-a));
  } else if (reg == 8) {                                       // white lacquer face, eyes that glow, hair of black lacquer
    vec3 c = vec3(.850,.780,.675); s.rough = .32; s.coat = .50; float cr = 0.; c *= .97+.05*g2;
    if (vL.w < .5) {
      float hl = l.z < -.02 ? .146+.010*cos(l.x*52.)-smoothstep(.030,.075,abs(l.x))*.022 : mix(.112,.020,smoothstep(-.02,.055,l.z)); float hair = smoothstep(-.0007,.0007,l.y-hl); c = mix(c, vec3(.0100,.0080,.0080), hair); s.rough = mix(s.rough,.24,hair); h += hair*.0010+hair*.00025*sin(atan(l.x,l.z)*90.+l.y*20.);
      float f = smoothstep(-.03,-.055,l.z), ax = abs(l.x); vec2 ep = (vec2(ax,l.y)-vec2(.0300,.0820))*vec2(1.,1.-.12*sign(l.y-.082)); ep.y += (ax-.030)*.16; float el = length(ep/vec2(.0122,.0074)), lid = ep.y-.0008+ep.x*ep.x*22., eye = f*(1.-smoothstep(.93,1.03,el))*smoothstep(.0005,-.0005,lid), rimE = f*max(bar(lid,.0011,.0005)*(1.-smoothstep(1.05,1.22,el)), .55*(1.-smoothstep(1.02,1.22,el))*step(lid,0.));      // half-closed lids: calm
      c = mix(c, vec3(.030,.018,.015), rimE*(1.-eye)*.92); float brow = f*(1.-smoothstep(.5,1.,length((vec2(ax,l.y)-vec2(.0330,.1150))/vec2(.0100,.0040)))); c = mix(c, vec3(.10,.075,.065), brow*.55); float lip = f*(1.-smoothstep(.75,1.,length((vec2(l.x,l.y-.0305-ax*.05))/vec2(.0105,.0026)))); c = mix(c, vec3(.42,.055,.035), lip*.85);
      c = mix(c, vec3(.82,.50,.40), f*.22*exp(-dot((vec2(ax,l.y)-vec2(.046,.052))*48.,(vec2(ax,l.y)-vec2(.046,.052))*48.))); float gx = l.x-(.040+.010*sin(l.y*95.)+.003*sin(l.y*260.)), kin = f*bar(gx,.0009,max(px*.7,.0004))*smoothstep(.028,.034,l.y)*smoothstep(.074,.068,l.y); c = mix(c, GOLD, kin); s.metal = kin;      // an old crack in his cheek, mended with gold
      float iris = length(ep-vec2(0.,-.0020))/.0062; s.emissive += mix(vec3(1.,.34,.04), vec3(1.,.60,.16), smoothstep(1.,.2,iris))*eye*uEyes*mix(1.9,1.5,uNight)*(.35+.65*smoothstep(1.25,.85,iris))*(1.-.75*smoothstep(.40,.28,iris)); c = mix(c, vec3(.16,.07,.02), eye); s.coat = mix(s.coat,1.,eye); eyeLit = 1.-hair;
      s.ao = mix(s.ao, 1., .35*(1.-hair)); s.emissive += c*(1.-hair)*(1.-eye)*envDiff(vec3(0.,.8,-.6), zoneAt(vWPos.z))*vec3(.46,.33,.19)*s.ao;      // light thrown back by the straw over his face
    }
    s.albedo = c;
  } else if (reg == 9) {                                       // straw rope, bamboo ribs, bound hoop, cap of the hat
    vec3 c; float n1 = vnoise3(q*vec3(300.)); if (vL.w < .5) { float t = vUv.x+vUv.y*62., tw = tri(t*2.), ff = 1.-smoothstep(.0014,.0040,px); c = mix(vec3(.215,.140,.060), vec3(.590,.440,.215), mix(.55,sqrt(tw),ff))*(.78+.40*vnoise(vec2(t*22.,vUv.y*160.))); h = sqrt(tw)*.0013*ff; }
    else if (vL.w < 1.5) { c = mix(vec3(.46,.31,.13), vec3(.32,.19,.075), n1); s.coat = .2; }
    else if (vL.w < 2.5) { float t = tri(vUv.y*58.+vUv.x), ff = 1.-smoothstep(.0020,.0060,px); c = mix(vec3(.500,.350,.160), vec3(.230,.130,.055), mix(.35,smoothstep(.72,.84,t),ff)); c *= .82+.3*n1; h = smoothstep(.72,.84,t)*.0008*ff; }
    else { float r = length(l.xz); c = mix(vec3(.36,.225,.095), vec3(.52,.36,.17), tri(r*230.))*(.8+.35*n1); h = tri(r*230.)*.0005; }
    s.albedo = c; s.rough = .78; s.sheen = .12; s.specOcc = .5; if (grp == 5 && vL.w < 1.5) eyeLit = 1.;
  } else if (reg == 10) {                                      // leggings: tight, nearly black blue
    float wf, wv = weave(vec2(q.x+q.z,q.y),700.,px,wf), fold = vL.w*.01; vec3 c = mix(vec3(.0085,.0125,.0270), vec3(.030,.042,.074), saturate(.22+(g1-.5)*.5+smoothstep(.0,.0045,fold)*.55+(g2-.5)*.3)); s.albedo = c*(.88+.24*wv); s.rough = .95; s.sheen = .55; s.specOcc = .35; h = wv*.0001; s.ao *= 1.+clamp(fold*90.,-.5,.0);
  } else if (reg == 11) {                                      // sash: straw-coloured hemp, ribbed
    float rb = tri(vUv.y*(sd > .5 ? 120. : 260.)), ff = 1.-smoothstep(.0014,.0040,px), n1 = vnoise(vec2(vUv.x*60.,vUv.y*420.)); s.albedo = mix(vec3(.330,.215,.090), vec3(.540,.395,.190), mix(.55,rb,ff))*(.82+.32*n1); h = rb*.0005*ff; s.rough = .88; s.sheen = .35; s.specOcc = .5;
  } else if (reg == 12) {                                      // scarf: vermilion cotton, light shines through the tails
    bool tail = sd > 50.; float wf, wv = weave(vUv, 540., px, wf), sl = vnoise(vUv*vec2(260.,24.))*.5+vnoise(vUv*vec2(26.,230.))*.5; vec3 c = mix(vec3(.330,.020,.010), vec3(.500,.052,.022), saturate(.25+(sl-.5)*.7+(g1-.5)*.4)); c *= .86+.26*wv;
    if (tail) { float e = .5*(SCW)*(.42+.58*smoothstep(0.,.30,vL.w))-abs(vUv.x); c *= 1.-.22*bar(e-.006,.0010,max(px,.0006)); float en = 1.-vL.w; c = mix(c, vec3(.75,.66,.52), max(bar(en-.060,.0042,.002),bar(en-.078,.0022,.002))*.75); }      // two cream stripes near the end
    s.albedo = c; s.rough = .90; s.sheen = .45; s.f0 = .03; s.trans = tail ? .26 : .03; s.transCol = vec3(.80,.060,.018); s.specOcc = .4; h = wv*.00012+sl*.0002;
  } else if (reg == 13) { float t = tri(vUv.x*2.+vUv.y*150.); vec3 c = sd > 150. ? vec3(.250,.026,.012) : vec3(.020,.026,.050); s.albedo = c*(.6+.6*t); h = t*.0004; s.rough = .75; s.sheen = .3; if (grp == 5) eyeLit = 1.; }
  else if (reg == 14) { s.albedo = vec3(.020,.012,.008); s.rough = .6; if (vL.w > .5) { glowSelf = 1.; } }
  else if (reg == 15) {                                        // woven cord: stripes of ivory, persimmon and dark blue
    float x = abs(vUv.x), ff = 1.-smoothstep(.0012,.0036,px), rib = tri(vUv.y*330.); vec3 c = x < .16 ? vec3(.50,.46,.36) : x < .30 ? vec3(.022,.030,.065) : x < .62 ? vec3(.360,.105,.030) : x < .76 ? vec3(.50,.46,.36) : vec3(.022,.030,.065); s.albedo = c*(1.-.30*rib*ff)*(.88+.22*g2); h = -rib*.0004*ff; s.rough = .85; s.sheen = .3; s.specOcc = .5;
  } else {                                                     // sole: plaited straw
    float x = l.x*52., z = l.z*88., b = step(.5,fract(x*.5)); float t = tri(z+b*.5+abs(fract(x)-.5)), ff = 1.-smoothstep(.0018,.0050,px), n1 = vnoise3(l*vec3(420.,300.,160.)); s.albedo = mix(vec3(.270,.150,.066), vec3(.600,.385,.185), mix(.5,t,ff))*(.75+.45*n1); s.albedo *= 1.-.35*vnoise3(l*40.); h = t*.0016*ff; s.rough = .92; s.sheen = .15; s.specOcc = .4;
  }
  s.albedo *= vCol.rgb; s.N = bumpH(s.N, h);
  float ao2 = bodyAO(vWPos, Ng, grp); vec3 bd; float bl = toBox(vWPos, bd); if (grp != 6) ao2 *= 1.-.55*exp(-bl*16.)*saturate(dot(Ng,bd)*.7+.4);
  s.ao *= ao2; s.albedo *= mix(bounce(s.ao, s.albedo), vec3(1.), s.metal);
  // light of the seams on everything around the box, light of the eyes under the hat, light inside the clockwork
  float gl = uGlow.x*.8+uGlow.y*.35+uGlow.w*3.; if (grp != 6) s.emissive += s.albedo*WARM*gl*(saturate(dot(s.N,bd)*.75+.25)/(1.+sq(bl*11.)))*mix(.60,1.7,uNight);
  if (glowSelf > 0.) s.emissive += (s.albedo*.9+vec3(.010,.005,.0015))*WARM*glowSelf*(.10+gl)*3.2*s.ao;
  if (eyeLit > 0.) { vec3 ed = vec3(abs(l.x)-.030, l.y-(reg == 6 || (reg == 9 && vL.w > .5) ? -.030 : .082), l.z+(reg == 6 || (reg == 9 && vL.w > .5) ? .086 : .090)); s.emissive += s.albedo*WARM*uEyes*eyeLit*.16*step(l.z,.02)/(1.+dot(ed,ed)*900.); }
  // character fill: he is always seen from his shaded side, so a soft light from above the camera (taken from the zone's own irradiance) lifts him off the roof
  { ZoneInfo zi = zoneAt(vWPos.z); vec3 K = normalize(V*.55 + vec3(-.30,1.,0.)); float k = saturate(dot(s.N,K)*.8+.2); bool ind = zi.indoorW > 0.; if (ind) s.albedo *= .70; s.emissive += s.albedo*envDiff(K, zi)*s.ao*s.ao*k*k*k*uFill*(ind ? .15 : 1.)*(1.-.6*s.metal); }   // indoors the lamps hang above him and the exposure opens up
  // powers: the charm lays a golden hemp-leaf lattice over his outline, the drum lets blue-white charge crawl up his legs
  if (uAura.x+uAura.y > .002) { float nv = saturate(dot(Ng, V)), e = sq(1.-nv); vec2 hx = vec2(atan(q.x,q.z)*.17, q.y)*15.; vec2 c1 = vec2(hx.x*1.1547, hx.y+hx.x*.57735); vec3 ax3 = vec3(tri(c1.x), tri(c1.y), tri(c1.y-c1.x)); float lat = max(max(smoothstep(.86,.97,ax3.x),smoothstep(.86,.97,ax3.y)),smoothstep(.86,.97,ax3.z)), fl = .55+.45*sin(uSway.w*47.+q.y*31.), band2 = .55+.45*sin(q.y*9.-uSway.w*5.2);
    s.emissive += vec3(2.6,1.55,.42)*uAura.x*(e*e*.8+lat*(.10+.9*e)*band2) + vec3(1.0,1.45,2.8)*uAura.y*e*e*(.35+.65*(1.-nv))*fl*smoothstep(1.1,.0,q.y); }
`.replace(/USIZE/g, `vec2(${UW.toFixed(4)},${UH.toFixed(4)})`).replace(/SCW/g, '.118');

export function runnerMaterial(ctx, skeleton) {
  const V4 = () => new THREE.Vector4(), V3 = (...a) => new THREE.Vector3(...a), caps = () => ({ value: Array.from({ length: 10 }, V4) });
  const u = { uSeam: { value: seamTexture() }, uPrevBones: { value: skeleton.prev }, uWind: { value: 0 }, uSway: { value: V4() }, uGround: { value: 0 }, uFill: { value: .95 }, uAura: { value: new THREE.Vector2() }, uGlow: { value: V4() }, uEyes: { value: 1 }, uBox: { value: [V3(), V3(1, 0, 0), V3(0, 1, 0), V3(0, 0, 1)] }, uCapA: caps(), uCapB: caps() };
  return ctx.mats.make({ name: 'runner', uniforms: u, vertexPars: VPARS, vertexDeform: VDEF, fragmentPars: FPARS, surf: SURF });
}
