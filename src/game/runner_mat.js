// Shading of ICHI. One skinned surface shader; per region (REG in runner_body.js) cypress, lacquer, brass, gilt, sedge, straw, indigo cotton with white stitches, vermilion wool with a woven pattern, silk cord.
// All detail is painted in coordinates that stick to the part (vL: frame of its bone, of the box, of the hat; vOPos: rest pose); relief is a height h in metres that bends the normal at the end.
// Every colour that belongs to an outfit is a slot of uW (W_JA, W_SA ...: table and meaning in runner_wear.js); what stands here as a number is the same in all of them (wood, straw, dirt, his face).
// Light he makes himself: the golden seams of the box (texture seamTexture(), uniform uGlow) and the eyes. Both are added as real light on everything near them: hat, shoulders, sleeves, key.
import * as THREE from 'three';
import { makeRng } from '../util.js';
import { bitcoinB } from '../world/signs.js';
import { HEM, HATN } from './runner_body.js';
import { WEAR_GLSL, wearUniforms } from './runner_wear.js';
import { BOX, SCARF } from './runner_rig.js';
import { DES } from './who.js';
import { SKINS } from './cast/skins.js';

// The box unfolded (metres): left side | back | right side in a row, the lid above the back.
//   R = gold (the ₿ and the seams), G = soft glow close round the seams, B/R = way: 0 the ₿ itself, .15 where a seam leaves it .. 1 at its end: the pulse runs along it, A = height of the raised gold: rises over BEVEL from every edge
// The ₿ is maki-e: one large clean sign of raised gold lacquer. Six thin seams start at its ends and run to the corners and round the edges, half lightning, half the tracks of a circuit.
const [BXW, BXH, BXD] = BOX.h, UW = (BXW + BXD * 2) * 2, UH = (BXH + BXD) * 2, MARK = { y: -.034, h: .200 };
const BEVEL = .0058, RISE = .0030;
// distance from the edge of the gold (two sweeps, 5 : 7 steps), rounded like lacquer that was built up in layers
function raise(m, W, H, D) { const d = new Uint16Array(W * H), o = new Uint8Array(W * H), k = 1 / (5 * D); for (let i = 0; i < d.length; i++) d[i] = m[i * 4] > 250 ? 60000 : m[i * 4] / 51;
  for (let y = 1; y < H; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) { let v = d[i]; if (v < 2) continue; let q = d[i - 1] + 5; if (q < v) v = q; q = d[i - W] + 5; if (q < v) v = q; q = d[i - W - 1] + 7; if (q < v) v = q; q = d[i - W + 1] + 7; if (q < v) v = q; d[i] = v; }
  for (let y = H - 2; y >= 0; y--) for (let x = W - 2, i = y * W + x; x > 0; x--, i--) { let v = d[i]; if (v < 2) continue; let q = d[i + 1] + 5; if (q < v) v = q; q = d[i + W] + 5; if (q < v) v = q; q = d[i + W + 1] + 7; if (q < v) v = q; q = d[i + W - 1] + 7; if (q < v) v = q; d[i] = v; const u = 1 - v * k; o[i] = u > 0 ? 255 * (1 - u * u) : 255; }
  return o; }
export function seamTexture(PX = 1600) {
  const W = Math.round(UW * PX), H = Math.round(UH * PX), canvas = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round'; return [cv, c]; }, [cv, c] = canvas(), [cs, s] = canvas(), rng = makeRng(17);
  const X = x => (BXD * 2 + BXW + x) * PX, Y = y => H - (BXH + y) * PX, col = p => `rgb(255,0,${Math.round(Math.min(1, p) * 255)})`;      // origin: centre of the back
  // straight runs with sharp turns, a hair of jitter so that it stays a mended crack and never a printed line; thick at the sign, thin at the end
  const seam = (pts, w0, w1, p0 = .15, p1 = 1) => { const P = [], L = []; let len = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / .012)), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; for (let k = i > 1 ? 1 : 0; k <= n; k++) { const t = k / n, e = k && k < n ? rng.range(-.0011, .0011) : 0; P.push([a[0] + ux * l * t - uy * e, a[1] + uy * l * t + ux * e]); L.push(len + l * t); } len += l; }
    for (let i = 1; i < P.length; i++) { const t = L[i] / len, w = (w0 + (w1 - w0) * t) * rng.range(.82, 1.18); s.strokeStyle = col(p0 + (p1 - p0) * t); s.lineWidth = w * PX; s.beginPath(); s.moveTo(X(P[i - 1][0]), Y(P[i - 1][1])); s.lineTo(X(P[i][0]), Y(P[i][1])); s.stroke(); } }, dot = (x, y, r, p) => { s.fillStyle = col(p); s.beginPath(); s.arc(X(x), Y(y), r * PX, 0, 7); s.fill(); };
  const M = [
    [[-.020, .100], [-.020, .116], [-.052, .148], [-.112, .148], [-.150, .186], [-.150, .230], [-.126, .254], [-.126, .330], [-.150, .354], [-.150, .43]],                            // up from the left tick, over the lid
    [[.070, .030], [.098, .030], [.128, .060], [.128, .118], [.166, .156], [.200, .156], [.222, .178], [.300, .178], [.322, .156], [.42, .156]],                                       // from the upper bow to the right corner, round to the side
    [[.080, -.078], [.112, -.078], [.140, -.050], [.180, -.050], [.206, -.024], [.206, .040]],                                                                                          // from the lower bow
    [[.018, -.168], [.018, -.176], [.030, -.188], [.040, -.200]], [[.046, -.136], [.074, -.136], [.096, -.158], [.136, -.158], [.180, -.202], [.180, -.21]],                             // down to the right corner
    [[-.074, -.132], [-.098, -.132], [-.122, -.108], [-.150, -.108], [-.180, -.138], [-.222, -.138], [-.240, -.156], [-.320, -.156], [-.340, -.136], [-.42, -.136]],                       // from the left foot, round to the other side
    [[-.058, .010], [-.090, .010], [-.116, .036], [-.116, .070], [-.144, .098], [-.180, .098], [-.200, .118], [-.206, .150], [-.236, .180], [-.310, .180]]];                            // from the back of the sign
  M.forEach((p, i) => seam(p, i === 3 ? .0024 : .0029, .0013)); for (const [x, y, a, b] of [[.128, .060, .154, .034], [-.150, -.108, -.150, -.070], [-.112, .148, -.112, .176]]) { seam([[x, y], [a, b]], .0016, .0012, .5, .7); dot(a, b, .0027, .7); }
  dot(.206, .040, .0027, 1); dot(-.310, .180, .0027, 1);
  // the sign, over the ends of the seams, with a hair of black lacquer left round it
  const sign = (ctx, grow, fill) => { ctx.save(); ctx.fillStyle = ctx.strokeStyle = fill; ctx.lineWidth = 1; const q = MARK.h * PX; bitcoinB(ctx, X(0), Y(MARK.y), q, 0); if (grow) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; bitcoinB(ctx, X(0) + Math.cos(a) * grow * PX, Y(MARK.y) + Math.sin(a) * grow * PX, q, 0); } ctx.restore(); };
  // glow of the seams alone, made soft by scaling the picture down and up (no canvas filter: Safari has none)
  const sm = (n, src) => { const q = document.createElement('canvas'); q.width = Math.round(W / n); q.height = Math.round(H / n); const g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, q.width, q.height); return q; }, a = sm(2, cs), b = sm(4, a), d = sm(8, b), g = document.createElement('canvas'); g.width = W / 4; g.height = H / 4; const x = g.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, g.width, g.height); x.globalCompositeOperation = 'lighter'; x.drawImage(d, 0, 0, g.width, g.height); x.globalCompositeOperation = 'source-over';
  const im = x.getImageData(0, 0, g.width, g.height), D = im.data; for (let i = 0; i < D.length; i += 4) { D[i + 1] = D[i]; D[i] = D[i + 2] = 0; } x.putImageData(im, 0, 0);
  sign(s, .0032, '#000'); sign(s, 0, col(0)); c.drawImage(cs, 0, 0); c.globalCompositeOperation = 'lighter'; c.imageSmoothingQuality = 'high'; c.drawImage(g, 0, 0, W, H);
  const src = c.getImageData(0, 0, W, H).data, hg = raise(src, W, H, BEVEL * PX), out = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0, i = y * W * 4, o = (H - 1 - y) * W * 4; x < W; x++, i += 4, o += 4) { out[o] = src[i]; out[o + 1] = src[i + 1]; out[o + 2] = src[i + 2]; out[o + 3] = hg[i >> 2]; }
  cv.width = cs.width = cv.height = cs.height = 1;
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.UnsignedByteType); t.needsUpdate = true; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t;
}

const VPARS = /* glsl */`
in vec4 aLimb; uniform highp sampler2D uPrevBones; uniform float uWind; uniform vec4 uSway;   // uSway: lag of the loose cloth (rest-space metres) xyz, w = flutter clock
out vec4 vL;
FOLDH
mat4 prevBone(float i){ int s = textureSize(uPrevBones,0).x, j = int(i)*4; ivec2 c = ivec2(j%s, j/s);
  return mat4(texelFetch(uPrevBones,c,0), texelFetch(uPrevBones,c+ivec2(1,0),0), texelFetch(uPrevBones,c+ivec2(2,0),0), texelFetch(uPrevBones,c+ivec2(3,0),0)); }
`;
const VDEF = /* glsl */`
  mat3 M3 = mat3(M);
  mat4 pm = prevBone(skinIndex.x)*skinWeight.x + prevBone(skinIndex.y)*skinWeight.y + prevBone(skinIndex.z)*skinWeight.z + prevBone(skinIndex.w)*skinWeight.w;
  vVel += M3*(p - (pm*vec4(position,1.)).xyz);
  mat3 R = mat3(skinMatrix); vL = aLimb; n = normalize(n); float w = uSway.w;
  if ((aMat.x < .5 && aMat.w != 90.) || aMat.z > 250.) {       // jacket: hem and sleeve ends lag behind and flutter. aMat.z 255: other loose cloth that wants the same (costumes)
    float loose = aMat.w > 100. ? (1.-smoothstep(.0,.15,aLimb.x)) : (1.-smoothstep(.0,.10,aLimb.x));
    p += n*(sin(position.y*31. - w*17. + position.x*19.)*.6 + sin(position.y*17. + position.z*23. + w*23.)*.4)*uWind*.0050*loose + R*uSway.xyz*loose*1.2;
  } else if (aMat.x > 11.5 && aMat.x < 12.5 && aMat.w > 50.) { // tails of the scarf: folds and ripples finer than the bones of the cloth. aLimb: u across (-1..1), -along, side of the cloth, way to the free end
    float s = -aLimb.y, t = min(aLimb.w,1.), u = aLimb.x, a = .010*smoothstep(.05,.5,t)*min(uWind,1.4), k1 = s*21.-w*19.+u*.6, k2 = s*37.-w*31.-u*1.1, sd = aMat.w > 150. ? 2.1 : 0., hw = .5*(SCW)*(.42+.58*smoothstep(0.,.30,t)); vec3 N0 = normalize(R*vec3(0.,0.,1.)), Y0 = R*vec3(0.,-1.,0.), X0 = R*vec3(1.,0.,0.);
    vec2 fo = foldH(u, s, t, sd, w); float hd = fo.x + sin(k1)*a + sin(k2)*a*.35; p += N0*hd; vVel += M3*(N0*(hd - foldH(u, s, t, sd, w-uDt).x - sin(k1+uDt*19.)*a - sin(k2+uDt*31.)*a*.35));      // where the ripple was a frame ago: the temporal filter follows it and the cloth stays sharp
    n = normalize(N0 - X0*fo.y/hw - Y0*(cos(k1)*21. + cos(k2)*13.)*a)*aLimb.z;
    float e = aLimb.w-1.; if (e > 0.) { float r1 = fract(u*17.31)*6.283; p += (X0*sin(w*13.+r1+e*2.)*.7 + N0*sin(w*19.+r1*3.+e*2.5))*e*e*.016*(.4+uWind); }      // fringe
  }
`;
const FPARS = /* glsl */`
in vec4 vL; uniform sampler2D uSeam; uniform float uWind; uniform vec4 uSway; uniform vec2 uAura;      // uAura: x charm (golden lattice), y charge (thunder drum)
uniform vec4 uGlow;            // the box: x level 0..1.5, y strength of the running pulse, z phase of the pulse 0..1, w flash
FOLDH
WEAR_GLSL
uniform float uEyes;           // 1 = awake, 0 = the spring has run down
uniform vec3 uBox[4];          // world: centre, right, up, back of the box
uniform vec4 uCapA[10], uCapB[10]; uniform float uGround, uFill;
const vec3 BOXH = vec3(${BOX.h.map(v => v.toFixed(3))}), WARM = vec3(1.,.47,.12);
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
// The banks as polished gold and lacquer on his back mirror them: a bright horizon, a paler sky with clouds, the broken line of the roofs behind him, the dark deck below; lamps when it gets dark. Everything slides outwards while he runs, so light and dark wander
// over the metal. The probes are far too soft for that. w: blur, sky: colour of the light of the place
vec3 banks(vec3 R, float w, vec3 sky, float lk){      // lk: how strongly the lamps show (soft metal little by day, the mirror of the lacquer as they are)
  float t = mod(-vWPos.z, uLoop), sd_ = R.x < 0. ? 7. : 0., a = abs(R.x)*3.4-t*.085, n1 = vnoise(vec2(a+sd_,2.)), n2 = vnoise(vec2(a*3.1+sd_,8.)), y = R.y+.05-.30*n1*n1-.10*n2;
  float cl = vnoise(vec2(R.x*3.4+sd_, R.y*6.+t*.05)), v = mix(mix(.05,.24,smoothstep(-.75,-.02,y))*(.6+.8*n2), mix(2.15,.62,smoothstep(.0,.62,y))*(.70+.60*cl), smoothstep(-w,w,y));
  float lm = abs(fract(a*1.9)-.5), l = exp(-sq(lm/(.10+w*.6)))*exp(-sq((R.y+.02)/(.07+w*.5)))*.12/(.10+w*.6);
  float halo = mix(.42,1.,exp(-sq((R.y+.10)/.42)));
#ifdef LEAN
  halo *= .68;
#else
  halo *= .35+.65*smoothstep(.15,.8,vnoise(vec2(a*1.3+sd_,5.+R.y*3.)));
#endif
  return sky*v+vec3(1.,.50,.17)*uLamp*(l*lk+halo*.44*uNight*uNight); }      // halo: lit houses, ropes of lanterns and signs on all sides, without them metal is black at night
// polished gold: what is dark in it is brown, not grey (light that has been thrown to and fro between the wrinkles of the leaf)
// what is bright in it runs towards white: that is what separates gold from yellow paint
// Gold under a low sun: what it mirrors is lit by that sun, so its light is warm and never dim, whatever the open sky behind him does
vec3 sunny(vec3 sk){ float l = luma(uSunColor), k = smoothstep(1.,4.,l); return sk*mix(vec3(1.), uSunColor/max(l,1e-3), .75*k)+.045*min(l,8.)*k*vec3(1.16,.94,.58); }
vec3 gilt(vec3 c, vec3 e){ float l = luma(e); return mix(c, W_MH.rgb, .55*smoothstep(.7,2.4,l))*e*mix(c*W_MD.rgb, vec3(1.), smoothstep(.05,1.0,l)); }
// fine grain that nobody can see at the resolution of the lean tiers (low, mobile): they do without it
#ifdef LEAN
#define nF(p) .5
#else
#define nF(p) vnoise3(p)
#endif
float bar(float d, float w, float f){ return 1.-smoothstep(w-f, w+f, abs(d)); }
float tri(float x){ return abs(fract(x)-.5)*2.; }
// hemp leaf (麻の葉): distance to the nearest line of the pattern, side of its triangles = 1
float seg_(vec2 p, vec2 a, vec2 b){ vec2 d = b-a; return length(p-a-d*saturate(dot(p-a,d)/dot(d,d))); }
float hemp(vec2 q){ vec2 s = vec2(q.x-q.y*.57735, q.y*1.1547), u = fract(s); if (u.x+u.y > 1.) u = 1.-u; vec2 p = vec2(u.x+u.y*.5, u.y*.866), M = vec2(.5,.2887); float e = min(p.y, min(abs(.866*p.x-.5*p.y), abs(.866*(1.-p.x)-.5*p.y)));
  return min(e, min(min(seg_(p,vec2(0.),M),seg_(p,vec2(1.,0.),M)),seg_(p,vec2(.5,.866),M))); }
// seven treasures (七宝): 1 in the petals where two circles cross
float shippo(vec2 q, float w){ vec2 f = fract(q); vec4 d = vec4(length(f), length(f-vec2(1.,0.)), length(f-vec2(0.,1.)), length(f-1.)); float a = min(d.x,d.y), b = max(d.x,d.y), c = min(d.z,d.w), e = max(d.z,d.w), s2 = min(max(a,c), min(b,e)); return 1.-smoothstep(.707-w,.707+w,s2); }
// planed cypress: pale honey, fine straight growth lines that open to flames where the turning cuts them, silky fibres. l: metres, grain along y
vec3 cypress(vec3 l, float px, out float h){
  float wv = vnoise3(l*vec3(14.,2.6,14.)), r = length(l.xz*vec2(1.,.6)+vec2(.055,.020))+(wv-.5)*.016, f1 = 1.-smoothstep(.0011,.0034,px), ring = sq(.5+.5*sin(r*1150.)), f2 = 1.-smoothstep(.0004,.0014,px), fib = vnoise3(vec3(l.x*520.,l.y*17.,l.z*520.));
  vec3 c = mix(vec3(.600,.350,.145), vec3(.420,.195,.066), mix(.33,ring,f1)*.62); c *= .90+.20*vnoise3(l*vec3(30.,5.,30.)+4.); c *= 1.+(fib-.5)*.22*f2;
  float check = smoothstep(.80,.90,vnoise3(vec3(l.x*130.,l.y*5.,l.z*130.)+9.))*f1; c *= 1.-.45*check; h = -(ring*.00010*f1+check*.0004) + fib*.00006*f2; return c; }
// curls (cloth of the lion): every cell a spiral of one and a half turns with a tail, neighbours turn against each other. p in cells -> distance to the line, in cells
float curls(vec2 p){ float row = floor(p.y), x0 = p.x+.5*mod(row,2.), sg = mod(floor(x0)+row,2.) > .5 ? -1. : 1.; vec2 q = vec2((fract(x0)-.5)*sg, fract(p.y)-.5); float r = length(q), an = atan(q.y,q.x)*.159155+.5, n = r/.235-an, d = n > 1.12 || r > .43 ? 1. : abs(fract(n+.5)-.5)*.235*(1.25-.9*r);
  float bx = q.x*sg+.5; return min(d, length(vec2(min(abs(bx),abs(bx-1.)), min(q.y+.5,.5-q.y)))+.015); }
// waves (coat of the firemen): sharp crests, a second line under each, a drop over every valley, a small one over every crest
float waves(vec2 p){ float x = p.x+.5*mod(floor(p.y),2.), y = fract(p.y), s = abs(sin(3.14159*x)), q = 1.-s, f = .10+.34*q*q, sl = 1./sqrt(1.+4.41*q*q*(1.-s*s)), a = min(abs(y-f), abs(y-f-.13)+.02)*sl, fx = abs(fract(x)-.5), dy = y-.66;
  return min(a, min(length(vec2(fx*(1.+3.5*saturate(dy*7.)), dy*.85))-.03, length(vec2(.5-fx, y-.80))+.02)); }
// what is printed or stitched on the jacket (only the outfits that have it): one lattice for all of them. u: metres on the cloth. 1 lines both ways (slanted: lozenges), 2 stripes, 3 dots, 4 hemp leaf (lozenges on small machines), 5 waves, 6 curls
float motif(vec2 u, float px){ vec2 p = u*W_JQ.x; float w = W_JQ.z, aa = px*W_JQ.x*2.+.015, k = W_JQ.w, thin = w/(w+aa*.5);      // thin: from far away a line gets fainter, not broader
  if (k > 4.5) { float d = k > 5.5 ? curls(p) : waves(p); return (1.-smoothstep(w*.5-aa*.25, w*.5+aa*.5, d))*thin; }
#ifndef LEAN
  if (k > 3.5) return (1.-smoothstep(w, w+aa, hemp(p)*2.))*thin;
#endif
  p += p.yx*vec2(1.,-1.)*W_JQ.y; vec2 a = 1.-abs(fract(p)-.5)*2.; if (k > 2.5 && k < 3.5) return (1.-smoothstep(w-aa*.5, w+aa*.5, length(a)))*(1.-.6*smoothstep(.3,1.,aa));
  a = (1.-smoothstep(w, w+aa, a))*thin; return k > 1.5 && k < 2.5 ? a.x : max(a.x,a.y); }
// plain weave: two sets of threads
float weave(vec2 u, float n, float px, out float f){ f = 1.-smoothstep(.25,.8,px*n); vec2 a = u*n*6.28318; return (sin(a.x)*sin(a.y)*.5+.25*sin(a.x*2.)+.5)*f; }
PAINT_GLSL
`;
// distance to the scrolls of 唐草: vines that wander from cell to cell (every cell carries two quarter circles, turned at random) and round every corner of the lattice a tendril rolls up with a bud at its end; it leaves the vine in the middle of an edge, where one always passes, whichever way the cells lie. p in cells
// What the things of the shop are made of (REG.PAINT). The colour comes with the vertex, squared, so that 8 bits are enough in the dark; vMat.z says which material: 20 for each number below. Patterns lie in uv
const PAINT = /* glsl */`
float vines(vec2 p){ vec2 c = floor(p), q = p-c-.5, v = floor(p+.5), w = p-v; if (hash12(c+.5) > .5) q.x = -q.x; float d = min(abs(length(q+.5)-.5), abs(length(q-.5)-.5)), h = hash12(v+7.3), o = floor(h*8.)*.25; if (h > .5) w.x = -w.x; float r = length(w), f = fract(atan(w.y,w.x)*.159155+o), k = min(max(floor((.5-r)/.30-f+.5),0.),floor(1.3-f));
  d = min(d, abs(r-.5+.30*(k+f))); o = (1.3-o)*6.28319; return min(d, length(w-vec2(cos(o),sin(o))*.11)-.035); }
void paint(inout Surf s, vec3 V, vec3 Ng, vec3 l, vec3 q, vec2 fw, float px, inout float h){
  int kd = int(vMat.z*.05+.5); vec3 c = vCol.rgb*vCol.rgb; float fib = vnoise3(q*vec3(310.,40.,310.)), ff = 1.-smoothstep(.0010,.0036,px); s.f0 = .035; s.specOcc = .5; s.rough = .88;
  if (kd == 4 || kd > 11) {                                    // 80 oiled paper on ribs (at every whole uv.x; .5 everywhere: no ribs); 240 the same with a light in it; 255 a loose strip of it
    float w = max(fw.x,.03), rb = abs(fract(vUv.x+.5)-.5), ln_ = (1.-smoothstep(.07,.07+w,rb))*min(1.,.16/w); c *= (1.-.50*ln_)*(.90+.18*fib); h += ln_*.0007*ff; s.rough = .42; s.coat = .22; s.trans = .16; s.transCol = c;
    s.sheen = kd > 12 ? .2 : 0.; if (kd == 12) { float b = .42+.58*saturate(vUv.y); s.emissive += c*vec3(1.,.62,.30)*(.25+2.2*uNight)*b*b*(1.-.35*ln_)*1.6; s.coat = .06; s.rough = .7; } }
  else if (kd == 1) {                                          // 20 skin of a carp, painted on thin silk: uv.x 0 the ridge of the back .. 1 the middle of the belly, uv.y metres from the mouth. Scales that lie over each other with a pale edge, a gill, an eye with a ring; they need no triangles
    float x = abs(vUv.x), y = vUv.y, body = smoothstep(.232,.240,y)*(1.-smoothstep(.70,.80,x)); vec2 g = vec2(x*5.5+.25, (y-.236)/.050); float rw = floor(g.y), fx = fract(g.x+.5*mod(rw,2.))-.5, arc = sqrt(max(1.-4.*fx*fx,0.)), d = fract(g.y)-arc, w = max(fw.y/.050,.05), e = (1.-smoothstep(.06,.06+w*1.6,abs(d)))*min(1.,.22/w), sh = d < 0. ? .62+.55*fract(g.y) : .62; vec3 pale = vec3(.72,.62,.46), cb = c;
    c = mix(c, pale, smoothstep(.72,.90,x)); c *= mix(1.,sh,body); c = mix(c, pale, .34*e*body); c = mix(c, pale, .8*bar(y-.226-.03*sin(x*3.),.0045,.002+fw.y)*(1.-smoothstep(.75,.85,x)));
    vec2 ey = vec2((x-.44)*.155, y-.105); float r = length(ey), aa = .001+length(fw*vec2(.155,1.)); c = mix(c, vec3(.80,.76,.66), 1.-smoothstep(.034-aa,.034+aa,r)); c = mix(c, vec3(.45,.24,.03), (1.-smoothstep(.026-aa,.026+aa,r))); c = mix(c, vec3(.008,.007,.008), 1.-smoothstep(.0185-aa,.0185+aa,r)); c = mix(c, vec3(.9), 1.-smoothstep(.005-aa,.005+aa,length(ey-vec2(-.006,.006))));
    c *= .90+.18*fib; s.rough = .52; s.sheen = .12; s.trans = .16; s.transCol = c; }
  else if (kd == 2) {                                          // 40 karakusa: white scrolls on green cotton, uv in metres. The gold on the box under it still shines through the weave
    float wf, wv = weave(vUv, 560., px, wf), d = vines(vUv/.120+vec2(.13,.21)), aa = px/.120+.01, ln_ = (1.-smoothstep(.036-aa*.5,.036+aa*.8,d))*min(1.,.095/(.055+aa*.6)); c = mix(c*(.80+.30*wv+.12*(1.-wf)), vec3(.80,.74,.56)*(.80+.25*wv), ln_*(.86+.14*fib)); s.sheen = .12; s.specOcc = .3;
    vec3 k = abs(l)/BOXH; float z_ = 2.*BOXH.z; vec2 u = k.z >= max(k.x,k.y) ? vec2(BOXH.x+z_+l.x, BOXH.y+l.y) : k.y > k.x ? vec2(BOXH.x+z_+l.x, z_*.5+2.*BOXH.y-l.z) : vec2(l.x > 0. ? 2.*BOXH.x+1.5*z_-l.z : z_*.5+l.z, BOXH.y+l.y); vec4 g = textureLod(uSeam, u/USIZE, 3.4); float on = k.z >= max(k.x,k.y) ? smoothstep(0.,.02,l.z) : step(0.,max(l.y,k.x-k.y)); c = mix(c, vec3(.010,.050,.016), .8*saturate(g.g*.9+g.r*1.5)*on);      // the scrolls step back where the sign shines through: it has to be read by day too
    s.emissive += W_HB.rgb*(g.g*.7+g.r)*on*(uGlow.x*.9+uGlow.y*.5*exp(-sq((fract(uGlow.z-.3+.5)-.5)*4.))+uGlow.w*2.)*mix(.95,1.6,uNight)*(.55+.45*wv)*(1.-.35*ln_)*vec3(1.,.92,.50); }
  else if (kd == 3) { float wf, wv = weave(vec2(q.x+q.z,q.y), 620., px, wf); vec2 g = vUv; g.x += .5*mod(floor(g.y),2.); float r = length(fract(g)-.5), aa = fw.x+fw.y; c = mix(c, vec3(.030,.062,.17), (1.-smoothstep(.27-aa*.5,.27+aa*.5,r))*(1.-.4*smoothstep(.4,1.2,aa))); c *= .82+.24*wv+.10*(1.-wf); s.sheen = .4; s.specOcc = .4; }      // 60 cotton towel with dots, uv in dots
  else if (kd == 7) {                                          // 140 glass: what stands behind it, bent a little, and bright edges; the wall is thin, so it has hardly a colour of its own. pane: the bright window everybody paints on a round glass
    ZoneInfo zi = zoneAt(vWPos.z); float nv = saturate(dot(Ng,V)), e = sq(1.-nv), pane = smoothstep(.955,.985,dot(Ng,normalize(V+vec3(-.75,.80,0.)))); s.emissive += envDiff(vec3(0.,1.,0.), zi)*pane*1.4+vec3(1.,.62,.30)*uNight*pane*.5;  vec3 th = envSpec(envParallax(vWPos, normalize(-V-Ng*.35), zi), .30, zi); s.emissive += c*th*(.62-.30*e)+c*(uSunColor*.012+vec3(.9,.5,.22)*uNight*.10)*e*2.; c *= .06+.22*e; s.rough = .06; s.coat = 1.; s.f0 = .05; s.specOcc = 1.; s.ao = 1.; }
  else if (kd == 5) {                                          // 100 plaited straw: strands lie crosswise over each other, one plait per whole uv.x, uv.y along it
    float b = step(.5,fract(vUv.x*.5)), t = tri(vUv.y+b*.5+abs(fract(vUv.x)-.5)), e = tri(vUv.x+.5), k = 1.-smoothstep(.25,.8,max(fw.x,fw.y)); c *= mix(.62,.26+.80*t*(.55+.45*e),k)*(.74+.45*fib); h += t*sqrt(e+.05)*.0022*ff; s.ao *= mix(1.,.55+.45*e,k); s.sheen = .15; s.specOcc = .4; }
  else if (kd == 6) { float g_; c *= luma(cypress(l.xzy, px, g_))*2.9; h += g_; s.rough = .48; s.coat = .2; }                    // 120 wood, stained with the colour
  else if (kd == 8) { float rub = smoothstep(.72,.92,vnoise3(q*60.)*.55+vnoise3(q*17.)*.45); c *= 1.+.35*rub; s.rough = .20+.16*rub; s.coat = 1.-.5*rub; s.ao = max(s.ao,.25); }      // 160 lacquer
  else if (kd == 10) { float v_ = tri(vUv.x*4.+.5)*ff; c *= mix(.62,1.10,smoothstep(.0,.75,vUv.y))*(1.-.16*v_*(1.-vUv.y))*(.90+.18*fib); h += v_*.0003; s.rough = .72; s.trans = .30; s.transCol = c; s.sheen = .2; }      // 200 petal or leaf: uv.x -1..1 across, uv.y from the root to the tip
  else if (kd == 11) { float n = vnoise3(q*vec3(260.,150.,260.)), m = vnoise3(q*88.); c *= mix(vec3(.20,.24,.24), vec3(1.55,1.40,1.05), saturate(m*.55+(n-.5)*1.5*ff+.18)); s.ao *= .55+.45*m; h += (m+n*.8)*.0022; s.rough = .8; s.trans = .12; s.transCol = c; }      // 220 needles, moss
  else { float w1 = 1.-smoothstep(.25,.8,px*640.); vec2 a = vec2(q.x+q.z,q.y)*640.*6.28318; c *= .84+.22*(sin(a.x)*sin(a.y)*.5+.5)*w1+.11*(1.-w1)+.16*(fib-.5); s.sheen = .4; s.specOcc = .4; }      // 0 cloth
  s.albedo = c/max(vCol.rgb, vec3(.01)); }
`.replace(/USIZE/g, `vec2(${UW.toFixed(4)},${UH.toFixed(4)})`);
const SURF = /* glsl */`
  int reg = int(vMat.x+.5), grp = int(vMat.y+.5); vec3 q = vOPos, l = vL.xyz; float px = max(length(fwidth(q)),1e-6), h = 0., sd = vMat.w, glowSelf = 0., eyeLit = 0.;
  vec3 lx = dFdx(l), ly = dFdy(l); vec2 uvx = dFdx(vUv), uvy = dFdy(vUv);
  float g1 = vnoise3(q*9.), g2 = vnoise3(q*47.+3.), thread = (.35+uGlow.x+uGlow.w)*mix(.22,1.,uNight);      // thread: threads of light woven into hem, scarf and band (denko), they live with the seams
  if (reg == 0) {                                              // jacket: indigo cotton, washed pale on the folds, hem pattern of blocks in a chain, reserved in white
    bool sl = sd > 150., band = sd > 80. && sd < 100.; float wf, fold = band ? 0. : vL.w*.01; vec2 u = sl ? vec2(l.y*.088, l.x) : vec2(atan(q.x,q.z)*.185, l.x);
    float wv = weave(sl ? u : vec2(q.x+q.z, q.y), 620., px, wf), slub = vnoise3(q*vec3(210.,22.,210.))*.6+vnoise3(q*vec3(30.,260.,30.))*.4;
    float sun_ = vnoise3(q*vec3(17.,7.,17.)+2.), wear = saturate(.06+(g1-.5)*.34+(slub-.5)*.34+smoothstep(.0010,.0070,fold)*.62-(1.-smoothstep(-.004,.0,fold))*.20+(sun_-.5)*.40+.22*saturate(Ng.y)); vec3 c = mix(W_JA.rgb, W_JB.rgb, wear*wear*.55+wear*.45); c = mix(c, vec3(.075,.062,.046), .30*(1.-smoothstep(.0,.10,u.y))*smoothstep(.35,.7,g2));      // faded where the sun and the straps reach it, road dust along the hem
    if (!band) { float ro = u.y/.0205, rf = fract(ro)-.5, al_ = u.x/.0150+.5*mod(floor(ro),2.), sk_ = bar(rf*.0205,.0011+W_JE.w,max(px*.6,.0004))*smoothstep(.22,.30,abs(fract(al_)-.5)*1.0)*step(sl ? .070 : .082,u.y); if (W_JP.w > .002 && (W_JQ.w < 4.5 || sd > 205.)) c = mix(c, W_JP.rgb*(.8+.3*slub), motif(u, px)*step(sl ? .058 : .064, u.y)*W_JP.w); c = mix(c, W_JS.rgb*(.8+.3*slub), sk_*W_JS.w); h += sk_*.0004; }      // rows of white running stitches hold the two layers together
     c *= .86+.28*wv+.14*(1.-wf);
    if (band) { c = mix(W_JC.rgb, c, .35); float e = abs(vUv.x); c = mix(c, W_JE.rgb, bar(e-.80,.055,abs(uvx.x)+abs(uvy.x)+.001)*.8); }
    else { float n = sl ? 12. : 26., per = sl ? 6.28318*.088/n : 6.28318*.185/n, hb = sl ? .0135 : .0135, fx = (fract(u.x/per)-.5)*per, y1 = sl ? .030 : .034, aa = max(px*.8,.0006), blot = .0006*(g2-.5), d1 = max(abs(fx),abs(u.y-y1));
      float a = bar(d1+blot, hb, aa); a = max(a*(1.-bar(d1, .0042, aa)), bar(u.y-y1,.0022,aa)*step(hb, abs(fx)));      // hollow squares, joined by a thread: the chain of blocks, reserved in white
      a = max(a, bar(u.y-.0085,.0032,aa)); a = max(a, bar(u.y-(sl ? .0575 : .0640),.0018,aa)); a *= (.90-.35*smoothstep(.55,.8,g2))*(1.-vUv.x); c = mix(c, W_JW.rgb*(.82+.2*wv)*(.70+.50*slub)*(.80+.35*sun_), a); s.emissive += W_JW.rgb*W_JW.w*a*thread; }
    c *= mix(1., .45, vUv.x); h += wv*.00012+slub*.00030; s.rough = .90; s.sheen = .5; s.f0 = .03; s.specOcc = .4; s.albedo = c; s.ao *= 1.+clamp(fold*60.,-.5,.05);
  } else if (reg == 1) {                                       // cypress
    vec3 g = l+vec3(sd*.013,sd*.031,sd*.007); if (vL.w > 1.5) g = g.xzy; vec3 c = cypress(g, px, h); float use = vnoise3(q*21.)*.6+g2*.4;
    c *= mix(1., .80, smoothstep(.55,.85,use)); c = mix(c, c*vec3(.62,.50,.40), saturate(1.-s.ao)*1.1);                     // hand-dark, oil and dust near the joints
    s.albedo = c*1.15; s.rough = .44+.14*use; s.coat = .26; s.f0 = .040;
    if (vL.w > 1.5) { float wf, wv = weave(vec2(q.x+q.z*.7,q.y+q.z*.7), 760., px, wf), seam = bar(l.x+.0005,.0006,.0005)*step(l.y,-.03)*step(-.10,l.z); c = mix(vec3(.0200,.0220,.0300), vec3(.062,.065,.074), saturate(.20+(g2-.5)*.4)); c = mix(c, vec3(.16,.115,.075), (1.-smoothstep(-.100,-.070,l.y))*(.15+.30*g2)); s.albedo = c*(.86+.28*wv); s.rough = .94; s.coat = 0.; s.sheen = .5; s.specOcc = .4; h = wv*.0001-seam*.0005; }      // split-toe socks of dark cotton: the straw of the sandal stands out on them
  } else if (reg == 2) {                                       // dark lacquer; where it is rubbed the red ground shows
    float rub = smoothstep(.70,.90,vnoise3(q*60.)*.55+vnoise3(q*17.)*.45); vec3 c = mix(W_LA.rgb, W_LB.rgb, rub*.75); if (sd > 1.5 && sd < 3.) { float w2 = smoothstep(.52,.74,vnoise3(q*vec3(70.,22.,70.))*.6+g1*.4+.10*smoothstep(.0,.9,length(Ng.xz))); c = mix(W_LC.rgb, vec3(.030,.013,.009), w2); }
    s.albedo = c; s.rough = .30+.2*rub; s.coat = 1.-.6*rub; s.ao = max(s.ao,.25);
    float dust = saturate(s.N.y)*vnoise3(q*33.); s.albedo += vec3(.020,.017,.013)*dust;
  } else if (reg == 3 || reg == 4) {                           // brass (3) and gilt copper (4)
    vec3 c = reg == 3 ? W_MA.rgb : W_MB.rgb; float tar = smoothstep(.45,.80,g2*.5+vnoise3(q*110.)*.5), cav = 1.-s.ao; c = mix(c, c*vec3(.50,.38,.27), saturate(tar*.42+cav*.9)); s.rough = (reg == 3 ? .30 : .26)+.24*tar; s.metal = 1.; float ff = 1.-smoothstep(.0010,.0030,px);
    if (reg == 3 && vL.w < .5) { h += .00010*sin(l.y*5200.)*(1.-smoothstep(.0003,.0009,px)); }                             // traces of the lathe
    if (reg == 4 && vL.w < .5) {                                // corner fittings: scrolls of tendrils engraved round a nail, a raised rim, green-black patina in the cuts
      vec3 e = BOXH+vec3(.002,.0,.002)-abs(l); vec2 f = e.x < min(e.y,e.z) ? e.yz : e.y < e.z ? e.xz : e.xy; float r = length(f), a = atan(f.y,f.x), lr = log(max(r,.002)/.010); float ln_ = min(abs(fract(a*1.91+lr*1.35)-.5), abs(fract(a*1.91-lr*1.35+.25)-.5)*1.2), gv = (1.-smoothstep(.055,.115,ln_))*smoothstep(.0085,.0105,length(f-.0165))*smoothstep(.006,.010,r)*(1.-smoothstep(.050,.054,r)), rm_ = bar(r-.0545,.0016,.0008), nail = 1.-smoothstep(.0042,.0054,length(f-.0165)), nr_ = (1.-smoothstep(.0052,.0060,length(f-.0165)))*(1.-nail);
      h += ff*(-.0007*gv+.0006*rm_+.0016*nail); c = mix(c, vec3(.085,.070,.035), .85*max(gv,nr_)*mix(.55,1.,ff)); s.rough += .16*gv-.05*max(rm_,nail); }
    if (reg == 4 && vL.w > 1.5) { float r = length(l.xy-vec2(0.,.132)); float a = atan(l.x,l.y-.132); h += .0007*ff*(bar(r-.0175,.0010,.0007)+smoothstep(.2,.8,.5+.5*cos(a*8.))*(1.-smoothstep(.0155,.0165,r))*smoothstep(.0085,.0095,r)); }
    { vec3 sk = envDiff(vec3(0.,1.,.15), zoneAt(vWPos.z)); sk = sunny(mix(sk, luma(sk)*vec3(1.06,.98,.88), .7)); s.emissive += gilt(c, banks(reflect(-V, normalize(s.N+(vec3(nF(q*70.),nF(q*70.+9.),nF(q*70.+17.))-.5)*.26+(vec3(nF(q*27.+3.),nF(q*27.+13.),nF(q*27.+23.))-.5)*.62)), .045+.30*tar, sk, .25+3.4*uNight))*.86*s.ao; }
    s.albedo = c; s.specOcc = mix(.25,.50,s.ao); if (vL.w > .5 && vL.w < 1.5 && grp == 6 && abs(l.x) > .10 && abs(l.x) < BOXH.x-.002 && abs(l.z) < BOXH.z-.006) glowSelf = .8;                    // the gears inside the box stand in its light (not the nails and caps outside)
  } else if (reg == 5 || reg == 6) {                           // hat: strips of sedge laid from the top to the rim, sewn round and round, a worn vermilion band
    // The blades are as broad as in the mesh (HATN), f: across one of them, sf: across a sewn ring. Where the mesh has no blades of its own (medium and below) the relief comes from here
    float r = vUv.y, n = ${HATN[0]}., a = vUv.x*n, id = floor(a), f = fract(a), rm = r*.262, w = 6.28318*rm/n, own = sd > 200. ? .35 : 1., fs = 1.-smoothstep(.30,1.,px/max(w,1e-4)), hs = hash11(id*1.7+3.), hs2 = hash11(id*3.1+11.);
    float fib = vnoise(vec2(a*6.,rm*26.+hs*9.)), fine = vnoise(vec2(a*19.,rm*60.)), vein = exp(-sq((f-.46)/.07)); vec3 c = mix(vec3(.560,.375,.160), vec3(.370,.225,.088), hs*.8); c = mix(c, vec3(.620,.460,.230), smoothstep(.70,.95,hs2)*.8); c = mix(c, vec3(.225,.135,.062), smoothstep(.90,.97,hs)*.75);
    c *= .78+.30*fib+.18*fine*(1.-smoothstep(.001,.004,px)); c *= 1.-.16*vein*fs; float gap = smoothstep(.84,1.,f); c *= mix(1.,1.10-.62*gap,fs); s.ao *= mix(1.,1.-.45*gap,fs); h = own*(.0017*(1.-f)+.0004*sin(f*3.14159))*fs+fib*.00016;
    float sr = r*${HATN[1]}., sf = abs(fract(sr+.5)-.5)/${HATN[1]}.*.29, rowI = floor(sr+.5), gr_ = exp(-sq(sf/.0032)); h -= own*gr_*.0011; c *= 1.-.16*gr_; s.ao *= 1.-.16*gr_;                                                            // the ring where the thread pulls the blades down
    float dash = smoothstep(.10,.16,abs(fract(a*.5+rowI*.5)-.5)), th = (1.-smoothstep(.0009,.0009+max(px,.0007),sf))*dash*step(.5,rowI); c = mix(c, vec3(.120,.055,.030), th*.6*min(1.,.0022/max(px,.0022)+.35)); h += th*.0007;   // dark waxed thread, one stitch over every blade
    float bleach = (1.-smoothstep(.0,.15,r))*.3+smoothstep(.2,.8,vnoise(vec2(vUv.x*7.,r*2.)))*.35; c = mix(c, c*1.20+vec3(.030,.028,.020), bleach); float rain = smoothstep(.52,.85,vnoise(vec2(vUv.x*60.,r*2.5)))*smoothstep(.45,1.,r); c *= 1.-.30*rain; c *= 1.-.22*smoothstep(.90,1.,r)*(.5+.5*g2); c *= W_TS.rgb;
    float lac = 0.; if (reg == 5) { float e = (vnoise(vec2(vUv.x*300.,r*60.))-.5)*.012+(hs-.5)*.010, b = smoothstep(.448,.455,r+e)*(1.-smoothstep(.630,.637,r+e)), b2 = smoothstep(.668,.673,r+e)*(1.-smoothstep(.688,.693,r+e)); float worn = smoothstep(.50,.74,fib*.42+hs*.20+vnoise(vec2(vUv.x*23.,r*9.))*.38+.16*(1.-smoothstep(.0,.35,f))-.03*s.N.y); vec3 v = W_TB.rgb*(.82+.28*fib)*(1.-.20*hs); lac = max(b,b2)*(1.-worn*.85); c = mix(c, v*mix(1.,.55,gap*fs), max(b,b2)*(1.-worn*.80)); s.emissive += v*lac*W_TB.w*thread; float bk = smoothstep(.905,.913,r+e*.6); c = mix(c, W_TR.rgb+vec3(.06,.018,.010)*worn*.6, bk); lac = max(lac, bk*(1.-worn*.5)); s.metal = bk*W_TR.w; }
    else { c *= vec3(.80,.70,.55); eyeLit = 1.; }
    s.albedo = c; s.rough = mix(.60-.16*fib,.30,lac); s.coat = .55*lac; s.f0 = .040; s.sheen = .15*(1.-lac); s.trans = (reg == 5 ? .20 : .16)*(1.-lac)*(1.-.5*gap); s.transCol = vec3(.62,.38,.13)*W_TS.rgb; s.specOcc = .7;
  } else if (reg == 7) {                                       // box: deep black lacquer, polished like a mirror, a thin vermilion edge, the sign and the seams of gold
    bool fr = sd > 200.; vec3 e = max(BOXH-abs(l),0.); float mn = min(e.x,min(e.y,e.z)), mx = max(e.x,max(e.y,e.z)), md = e.x+e.y+e.z-mn-mx, n1 = vnoise3(l*vec3(90.)), n3 = vnoise3(l*vec3(26.,30.,26.)+7.);
    vec3 c = fr ? mix(W_BF.rgb, W_BG.rgb, n3) : W_BP.rgb; if (fr) { float ed = smoothstep(.66,.82,vnoise3(l*vec3(40.,34.,40.)+3.)*.86+.10*(1.-smoothstep(.0,.0020,md))); c = mix(c, W_BE.rgb, ed*.60); }
    // vermilion frame and black panels: layer upon layer of lacquer, ground and polished. Hairlines and a little dust where hands and straps have touched it, the red ground shows at the rubbed edges
    float hl_ = smoothstep(.90,1.,vnoise(vec2(l.x*46.+l.y*610.,l.x*7.-l.y*3.)))*(1.-smoothstep(.0012,.0036,px)), use = smoothstep(.45,.85,vnoise3(l*vec3(13.,9.,13.)+1.)), rubE = fr ? 0. : (1.-smoothstep(.013,.030,md+(n1-.5)*.012))*smoothstep(.35,.75,n3);
    c += (vec3(.016,.012,.010)*hl_+vec3(.0050,.0042,.0036)*use)*(fr ? 0. : 1.); c = mix(c, W_BR.rgb, rubE*.55); s.rough = (fr ? .22 : .07)+.07*use*n3+.05*hl_+.10*rubE; s.coat = fr ? .75 : .50; s.f0 = fr ? .040 : .016; s.specOcc = fr ? .7 : .40;
    vec3 k = abs(l)/BOXH; vec2 u, ux, uy; bool on = true, bk = k.z >= max(k.x,k.y); if (bk) { u = vec2(BOXH.x+2.*BOXH.z+l.x, BOXH.y+l.y); ux = lx.xy; uy = ly.xy; on = l.z > 0.; } else if (k.y > k.x) { u = vec2(BOXH.x+2.*BOXH.z+l.x, 2.*BOXH.y+BOXH.z-l.z); ux = vec2(lx.x,-lx.z); uy = vec2(ly.x,-ly.z); on = l.y > 0.; } else { u = vec2(l.x > 0. ? 2.*BOXH.x+3.*BOXH.z-l.z : BOXH.z+l.z, BOXH.y+l.y); ux = vec2(lx.z,lx.y); uy = vec2(ly.z,ly.y); }
    vec2 q0 = u/USIZE, gx_ = ux/USIZE*.8, gy_ = uy/USIZE*.8; vec4 g = on ? textureGrad(uSeam, q0, gx_, gy_) : vec4(0.); float a = g.r, way = saturate(g.b/max(g.r,.02)), sharp = smoothstep(.34,.60,a), sign_ = (1.-smoothstep(.05,.12,way))*step(.02,g.r); a = mix(sharp, a, smoothstep(.0012,.0040,px)); if (fr) a = 0.;
    if (!bk && k.y > k.x && l.y < 0. && !fr) { float hb_; vec3 w = cypress(vec3(l.y,l.x,l.z)+.3, px, hb_)*.62; float bt = bar(abs(l.x)-.105,.017,.0015), sh_ = bar(abs(l.x)-.105,.027,.010); c = mix(w*(1.-.55*sh_)*(.75+.35*use), w*1.25, bt); s.rough = .55; s.coat = .12; s.f0 = .035; s.specOcc = .5; }      // the bottom: bare wood with two battens. One sees it in every slide and somersault, and black lacquer up there is only a hole
    // relief: slope of the height map. The gold stands two millimetres proud of the panel with rounded flanks: one flank catches the sky, the other the dark deck, and it throws a soft shadow beside it
    vec2 sl = vec2(0.); float shd = 0.; if (on && !fr) { float E_ = max(.0008, px*.45); vec2 ex = vec2(E_,0.)/USIZE, ey = vec2(0.,E_)/USIZE; sl = vec2(textureGrad(uSeam,q0+ex,gx_,gy_).a-textureGrad(uSeam,q0-ex,gx_,gy_).a, textureGrad(uSeam,q0+ey,gx_,gy_).a-textureGrad(uSeam,q0-ey,gx_,gy_).a)*(RISE_/(2.*E_)); shd = textureLod(uSeam, q0+vec2(-.0024,.0052)/USIZE, 2.4).a*(1.-a); }
    vec3 tu = bk ? uBox[1] : k.y > k.x ? uBox[1] : -uBox[3]*sign(l.x), tv = !bk && k.y > k.x ? -uBox[3] : uBox[2];
    // a breath of gold dust (nashiji) thickens towards the foot of the box
    float dst = (1.-smoothstep(-.20,-.01,l.y))*(1.-a)*(fr ? 0. : 1.), spk = smoothstep(.78,.92,nF(l*vec3(330.)))*(1.-smoothstep(.0008,.0026,px)); c += W_BD.rgb*dst*(spk*4.+.10); s.metal = saturate(spk*dst);
    // gold leaf over a raised ground: squares of leaf that overlap by a hair, fine wrinkles, polished on top, worn thin along the edges where the red ground shows, soot of years at the foot of the flanks
    vec2 lfv = l.xy/.047+vec2(.31,.17); lfv.x += .5*step(.5,fract(lfv.y*.5)); vec2 li = floor(lfv), lf2 = fract(lfv); float lh = hash12(li+3.), lap_ = max(bar(lf2.x,.035,.02),bar(lf2.y,.035,.02))*sign_; vec3 wr = vec3(nF(l*vec3(62.,38.,62.))-.5, nF(l*vec3(44.,70.,44.)+5.)-.5, nF(l*vec3(170.))-.5);
    float flank = smoothstep(.12,.55,length(sl)), thin = smoothstep(.62,.84,vnoise3(l*vec3(52.))*.6+n1*.4+.14*flank)*smoothstep(.10,.45,length(sl)+.12*use); vec3 au = mix(W_GA.rgb, W_GB.rgb, lh); au = mix(au, W_GT.rgb, thin*.62); au *= 1.-.30*flank*(1.-g.a); c = mix(c, au, a); s.metal = max(s.metal,a);
    s.rough = mix(s.rough, .17+.13*n1+.12*use+.08*thin, a); s.coat *= 1.-a; s.albedo = c; s.specOcc = mix(s.specOcc,.36,a); s.ao *= 1.-.55*saturate(shd*1.5);
    float pulse = exp(-sq((fract(uGlow.z-way*.75+.5)-.5)*5.5)), E = uGlow.x*(.55+.45*vnoise(vec2(way*9.,uSway.w*3.)))+uGlow.y*pulse*(1.-.45*way)+uGlow.w*2.5; vec3 hot = mix(W_HA.rgb, W_HB.rgb, saturate(E*.45+way*W_HA.w));
    { vec3 sky = envDiff(vec3(0.,1.,.15), zoneAt(vWPos.z)); sky = mix(sky, luma(sky)*vec3(1.05,.99,.92), .70);
      // the panels are a little domed, as thick lacquer always is: one horizon runs across the whole back and bends towards the edges. The probe of the place gives the broad light, banks() the sharp line of roofs and lamps that slides over it with every step
      vec3 dome = tv*(bk ? l.y*1.15 : 0.)+tu*(bk ? l.x*.85 : 0.), roll = (tv*sign(l.y)*sq(saturate(1.-(BOXH.y-abs(l.y))/.030))+tu*sign(l.x)*sq(saturate(1.-(BOXH.x-abs(l.x))/.030)))*(bk && !fr ? .35 : 0.), N1 = normalize(s.N+dome*.80+roll-tv*.03+tu*(n3-.5)*.03+tv*(vnoise3(l*vec3(17.,21.,17.))-.5)*.05), R1 = reflect(-V,N1); float f1 = .058+.942*pow(saturate(1.-dot(N1,V)),5.);
      vec3 N2 = normalize(s.N+dome*(.45+.60*sign_)-tv*.10*sign_-(tu*sl.x+tv*sl.y)+(tu*wr.x+tv*wr.y)*.075*a+(tu*(lh-.5)+tv*(hash12(li+11.)-.5))*.035*sign_+tv*wr.z*.03), R2 = reflect(-V,N2);
      vec3 b1 = banks(R1, .012, sky, 4.+uNight); b1 *= mix(1.75,.16,smoothstep(.0,.22,R1.y))*(1.-.55*smoothstep(-.02,-.30,R1.y)); s.emissive += b1*f1*(1.-a)*(1.-.75*saturate(shd*1.6));
      vec3 gs = sunny(sky), b2 = banks(R2, .04+.10*n1, gs, .25+3.4*uNight); float q2 = luma(b2)/max(luma(gs),1e-4); float bv = clamp(sl.y*-.95-sl.x*.50*sign(uSunDir.x+.001), -1., 1.); b2 = b2*mix(.16,1.75,smoothstep(.25,1.60,q2))*mix(1.,.45,smoothstep(.12,.55,R2.y)*(1.-flank))*(1.-.88*saturate(-bv*1.9))+gs*3.6*sq(saturate(bv*1.7)); s.emissive += gilt(au, b2)*a*mix(.80,1.05,sign_)*(1.+.20*lap_)*(1.-.40*thin)*mix(1.,1.25,uNight);
      s.N = normalize(mix(N1, N2, a)); if (!fr) s.Ng = N1; }
    s.emissive += hot*E*mix(1.7,1.05,uNight)*a*(1.-sign_)+W_HS.rgb*(.003+.07*uGlow.x+.030*uNight+.6*uGlow.w)*a*sign_*(.55+.45*g.a)+hot*E*g.g*mix(.035,.10,uNight)*(1.-a);
  } else if (reg == 8) {                                       // white lacquer face, eyes that glow, hair of black lacquer
    vec3 c = vec3(.850,.780,.675); s.rough = .32; s.coat = .50; float cr = 0.; c *= .97+.05*g2;
    if (vL.w < .5) {
      float hl = l.z < -.02 ? .146+.010*cos(l.x*52.)-smoothstep(.030,.075,abs(l.x))*.022 : mix(.112,-.030,smoothstep(-.02,.040,l.z));      // behind the ears it falls to the nape: from the back his head is dark
      float hair = smoothstep(-.0007,.0007,l.y-hl); c = mix(c, vec3(.0100,.0080,.0080), hair); s.rough = mix(s.rough,.24,hair); h += hair*.0010+hair*.00025*sin(atan(l.x,l.z)*90.+l.y*20.);
      float f = (1.-smoothstep(-.055,-.03,l.z)), ax = abs(l.x); vec2 ep = (vec2(ax,l.y)-vec2(.0300,.0820))*vec2(1.,1.-.12*sign(l.y-.082)); ep.y += (ax-.030)*.16; float el = length(ep/vec2(.0122,.0074)), lid = ep.y-.0008+ep.x*ep.x*22., eye = f*(1.-smoothstep(.93,1.03,el))*(1.-smoothstep(-.0005,.0005,lid)), rimE = f*max(bar(lid,.0011,.0005)*(1.-smoothstep(1.05,1.22,el)), .55*(1.-smoothstep(1.02,1.22,el))*step(lid,0.));      // half-closed lids: calm
      c = mix(c, vec3(.030,.018,.015), rimE*(1.-eye)*.92); float brow = f*(1.-smoothstep(.5,1.,length((vec2(ax,l.y)-vec2(.0330,.1150))/vec2(.0100,.0040)))); c = mix(c, vec3(.10,.075,.065), brow*.55); float lip = f*(1.-smoothstep(.75,1.,length((vec2(l.x,l.y-.0305-ax*.05))/vec2(.0105,.0026)))); c = mix(c, vec3(.42,.055,.035), lip*.85);
      c = mix(c, vec3(.82,.50,.40), f*.22*exp(-dot((vec2(ax,l.y)-vec2(.046,.052))*48.,(vec2(ax,l.y)-vec2(.046,.052))*48.))); float gx = l.x-(.040+.010*sin(l.y*95.)+.003*sin(l.y*260.)), kin = f*bar(gx,.0009,max(px*.7,.0004))*smoothstep(.028,.034,l.y)*(1.-smoothstep(.068,.074,l.y)); c = mix(c, W_GK.rgb, kin); s.metal = kin;      // an old crack in his cheek, mended with gold
      float iris = length(ep-vec2(0.,-.0020))/.0062; s.emissive += mix(W_EA.rgb, W_EB.rgb, (1.-smoothstep(.2,1.,iris)))*eye*uEyes*mix(1.9,1.5,uNight)*(.35+.65*(1.-smoothstep(.85,1.25,iris)))*(1.-.75*(1.-smoothstep(.28,.40,iris))); c = mix(c, vec3(.16,.07,.02), eye); s.coat = mix(s.coat,1.,eye); eyeLit = 1.-hair;
      s.ao = mix(s.ao, 1., .35*(1.-hair)); s.emissive += c*(1.-hair)*(1.-eye)*envDiff(vec3(0.,.8,-.6), zoneAt(vWPos.z))*vec3(.46,.33,.19)*s.ao;      // light thrown back by the straw over his face
    }
    s.albedo = c;
  } else if (reg == 9) {                                       // straw rope, bamboo ribs, bound hoop, cap of the hat
    vec3 c; float n1 = vnoise3(q*vec3(300.)); if (vL.w < .5) { float t = vUv.x+vUv.y*62., tw = tri(t*2.), ff = 1.-smoothstep(.0014,.0040,px); c = mix(vec3(.215,.140,.060), vec3(.590,.440,.215), mix(.55,sqrt(tw),ff))*(.78+.40*vnoise(vec2(t*22.,vUv.y*160.))); h = sqrt(tw)*.0013*ff; }
    else if (vL.w < 1.5) { c = mix(vec3(.46,.31,.13), vec3(.32,.19,.075), n1); s.coat = .2; }
    else if (vL.w < 2.5) { float t = tri(vUv.y*58.+vUv.x), ff = 1.-smoothstep(.0020,.0060,px); c = mix(vec3(.500,.350,.160), vec3(.230,.130,.055), mix(.35,smoothstep(.72,.84,t),ff)); c *= .82+.3*n1; h = smoothstep(.72,.84,t)*.0008*ff; }
    else { float r = length(l.xz); c = mix(vec3(.36,.225,.095), vec3(.52,.36,.17), tri(r*230.))*(.8+.35*n1)*W_TS.rgb; h = tri(r*230.)*.0005; }
    s.albedo = c; s.rough = .78; s.sheen = .12; s.specOcc = .5; if (grp == 5 && vL.w < 1.5) eyeLit = 1.;
  } else if (reg == 10) {                                      // leggings: tight, nearly black blue
    float wf, wv = weave(vec2(q.x+q.z,q.y),700.,px,wf), fold = vL.w*.01; bool ga = sd > 50.; vec3 c = mix(W_GD.rgb, W_GL.rgb, saturate(.22+(g1-.5)*.5+smoothstep(.0,.0045,fold)*.55+(g2-.5)*.3+(ga ? .20*vnoise3(q*vec3(160.,18.,160.)) : 0.)));
    if (ga) {                                                  // gaiters: two layers of indigo, quilted with white thread in the hemp-leaf pattern, darker where the calf has stretched them, dusty at the ankle
      vec2 g2_ = vec2(vUv.x*10., vUv.y*.28/.0410); float hd = hemp(g2_)*.0410, st_ = (1.-smoothstep(.0006,.0006+max(px*.8,.0006),hd))*min(1.,.0016/max(px,.0016)+.20)*(.55+.45*smoothstep(.30,.55,vnoise(g2_*7.))), cr = vnoise3(vec3(l.x*22.,l.y*95.,l.z*22.)), puf = smoothstep(.0,.0055,hd);
      c = mix(W_QD.rgb, W_QL.rgb, saturate(.18+(g1-.5)*.6+puf*.34+(g2-.5)*.4+.18*smoothstep(.5,.9,cr))); c = mix(c, W_QS.rgb*(.75+.35*g2), st_*.50); c *= .78+.36*cr; float an = atan(l.x,l.z-.008), sm_ = bar(an,.030,.012); c *= 1.-.5*sm_; c = mix(c, vec3(.090,.070,.050), .50*smoothstep(.62,1.,vUv.y+(g2-.5)*.5)); h += cr*.0007+puf*.0007+st_*.0003; s.ao *= .70+.30*puf; }
    s.albedo = c*(.88+.24*wv); s.rough = .90; s.sheen = .55; s.specOcc = .4; h += wv*.0001; s.ao *= 1.+clamp(fold*90.,-.5,.0);
  } else if (reg == 11) {                                      // sash: straw-coloured hemp, ribbed
    float rb = tri(vUv.y*(sd > .5 ? 120. : 260.)), ff = 1.-smoothstep(.0014,.0040,px), n1 = vnoise(vec2(vUv.x*60.,vUv.y*420.)); s.albedo = (sd > 1.5 ? mix(vec3(.205,.150,.080), vec3(.430,.335,.205), mix(.55,rb,ff)) : mix(vec3(.330,.215,.090), vec3(.540,.395,.190), mix(.55,rb,ff)))*(.82+.32*n1)*W_TW.rgb; h = rb*.0005*ff; s.rough = .88; s.sheen = .35; s.specOcc = .5;
  } else if (reg == 12) {                                      // scarf: vermilion cotton, light shines through the tails
    // fine wool with a silk weft: a ground of twill, circles that cross (七宝) woven tone on tone, which gleam when the ground is dull and the other way round
    bool tail = sd > 50.; if (tail) s.N = normalize(s.N+V*.55*sq(1.-saturate(dot(s.N,V))));      // the nap of wool turns to the eye: no white glare along the edge
    float tw = tri((vUv.x+vUv.y)*230.), twf = 1.-smoothstep(.0011,.0034,px), sl = vnoise(vUv*vec2(260.,24.))*.5+vnoise(vUv*vec2(26.,230.))*.5, t = vL.w, wn = sq(1.-saturate(dot(s.N,V)));
    float pt = shippo(vUv/.0260+vec2(.5,.0), max(px/.026,.025))*(tail ? 1.-step(1.,t) : 1.), fz = tail ? foldH(l.x, vUv.y, min(t,1.), sd > 150. ? 2.1 : 0., uSway.w).x*l.z/.0088 : sin(l.x*90.+l.y*140.)*.8, cav = smoothstep(-1.15,.75,fz);
    float two = tail ? saturate(W_SB.w*pt+W_SG.z*smoothstep(W_SG.x,W_SG.y,t)) : W_SB.w*pt; vec3 c = W_SA.rgb*(.78+.38*sl)*(.93+.14*(g1-.5)); c = mix(c, W_SH.rgb, .30*smoothstep(.45,.9,fz*.5+.5)*sl); c = mix(c, W_SB.rgb*(.80+.36*sl), two); c *= 1.+(mix(.13,-.08,wn))*(pt-.45); c *= 1.-.16*tw*twf; s.ao *= .40+.60*cav; c *= mix(W_SV.rgb, vec3(1.), cav);
    if (tail) { float e = (1.-abs(l.x))*.5*(SCW)*(.42+.58*smoothstep(0.,.30,t)); c *= 1.-.35*bar(e-.0065,.0008,max(px*.7,.0006)); h += .0006*(1.-smoothstep(.0050,.0065,e)); float en = 1.-t, li = max(max(bar(en-.060,.0042+W_SH.w,.0012),bar(en-.078-W_SH.w*2.,.0022+W_SH.w*.4,.0012)), W_SG.w*(1.-smoothstep(.0058,.0070+px,e)))*.80; c = mix(c, W_SC.rgb*(.85+.2*sl), li); s.emissive += (W_SC.rgb*li+c*.10)*W_SC.w*thread; c *= 1.-.45*bar(en-.004,.0035,.002); if (t > 1.) { s.ao *= .8; c *= .80+.35*fract(l.x*13.7); } }      // hem, two cream stripes, knotted fringe
    s.albedo = c; s.rough = mix(.95,.78,pt); s.sheen = .42; s.f0 = .025; s.trans = tail ? .095*(.30+.70*cav)*(.75+.5*sl) : .02; s.transCol = mix(W_ST.rgb, W_SB.rgb, two);      // folds lie double: less light comes through them
    s.specOcc = .22; h += (1.-tw)*.00022*twf+sl*.00025+pt*.00016; if (tail) { float w1 = vnoise(vec2(l.x*3.1+sd,vUv.y*17.)+vnoise(vec2(l.x*2.,vUv.y*6.))*2.); h += .0034*w1*(1.-smoothstep(.004,.014,px)); s.ao *= .82+.30*w1; }      // small creases between the folds
  } else if (reg == 13) { bool silk = sd > 220.; float t = tri(vUv.x*2.+vUv.y*(silk ? 105. : 150.)); vec3 c = sd > 150. ? W_CA.rgb : W_CB.rgb; s.rough = .75; s.sheen = .3; if (grp == 5) eyeLit = 1.;
    if (silk) { float st2 = fract(vUv.x+vUv.y*52.5), thr = vnoise(vec2(vUv.x*60.,l.y*40.)); c = mix(W_CS.rgb, W_CT.rgb, vL.w < 1.5 ? bar(st2-.5,.10,.05) : 0.); c *= .8+.35*thr; s.rough = .46; s.sheen = .7; s.f0 = .05; s.specOcc = .7; }      // braided silk with a gold thread, the skirt of the tassels in plain vermilion
    s.albedo = c*(.55+.65*t); h = t*(silk ? .0009 : .0004); }
  else if (reg == 17) { paint(s, V, Ng, l, q, abs(uvx)+abs(uvy), px, h); }      // things and costumes of the shop: the colour stands in the vertices
  else if (reg == 14) { s.albedo = vec3(.020,.012,.008); s.rough = .6; if (vL.w > .5) { glowSelf = 1.; } }
  else if (reg == 15) {                                        // woven cord: stripes of ivory, persimmon and dark blue
    float x = abs(vUv.x), ff = 1.-smoothstep(.0012,.0036,px), rib = tri(vUv.y*330.); vec3 c = x < .16 ? vec3(.50,.46,.36) : x < .30 ? W_PB.rgb : x < .62 ? W_PA.rgb : x < .76 ? vec3(.50,.46,.36) : W_PB.rgb; s.albedo = c*(1.-.30*rib*ff)*(.88+.22*g2); h = -rib*.0004*ff; s.rough = .85; s.sheen = .3; s.specOcc = .5;
  } else {                                                     // sole: plaited straw
    float x = l.x*34., z = l.z*56., b = step(.5,fract(x*.5)); float t = tri(z+b*.5+abs(fract(x)-.5)), ff = 1.-smoothstep(.0018,.0050,px), n1 = vnoise3(l*vec3(420.,300.,160.)); s.albedo = mix(vec3(.105,.058,.026), vec3(.460,.305,.145), mix(.45,t,ff))*(.75+.38*n1); s.albedo *= 1.-.35*vnoise3(l*40.); h = t*.0016*ff; s.rough = .92; s.sheen = .15; s.specOcc = .4;
  }
  s.albedo *= vCol.rgb; s.N = bumpH(s.N, h);
  float ao2 = bodyAO(vWPos, Ng, grp); vec3 bd; float bl = toBox(vWPos, bd); if (grp != 6) ao2 *= 1.-.55*exp(-bl*16.)*saturate(dot(Ng,bd)*.7+.4);
  s.ao *= ao2; s.albedo *= mix(bounce(s.ao, s.albedo), vec3(1.), s.metal);
  // light of the seams on everything around the box, light of the eyes under the hat, light inside the clockwork
  float gl = uGlow.x*.8+uGlow.y*.35+uGlow.w*3.; if (grp != 6) s.emissive += s.albedo*W_HL.rgb*gl*(saturate(dot(s.N,bd)*.75+.25)/(1.+sq(bl*11.)))*mix(.60,1.7,uNight)*(1.-.80*s.metal);
  if (glowSelf > 0.) s.emissive += (s.albedo*.9+vec3(.010,.005,.0015))*W_HL.rgb*glowSelf*(.10+gl)*3.2*s.ao;
  if (eyeLit > 0.) { vec3 ed = vec3(abs(l.x)-.030, l.y-(reg == 6 || (reg == 9 && vL.w > .5) ? -.030 : .082), l.z+(reg == 6 || (reg == 9 && vL.w > .5) ? .086 : .090)); s.emissive += s.albedo*W_EL.rgb*uEyes*eyeLit*.16*step(l.z,.02)/(1.+dot(ed,ed)*900.); }
  // character light. He is seen from his shaded side all the time, three soft lights keep him apart from the deck. Fill: the open sky behind the camera and a little of the left bank. Bounce: what deck and water throw back at everything that looks
  // down (calves, seat, bottom of the box). Edge: the sun stands ahead of him, the fibres along every outline catch it from behind; at night the ropes of lanterns left and right do the same, strongest at the legs, and the moon draws a cool line on top
  { ZoneInfo zi = zoneAt(vWPos.z); bool ind = zi.indoorW > 0., lac = reg == 7 || reg == 3 || reg == 4 || reg == 2; if (ind) s.albedo *= .70; float e1 = saturate(1.-dot(normalize(s.N+Ng*1.5),V))*(reg == 5 || reg == 6 ? .75 : 1.), lp = step(.5,uLampN.x), k = saturate(dot(s.N,normalize(V*.90+vec3(-.46,.50,0.)))*.84+.16), sun = ind ? 0. : uShadowOn < .5 ? 1. : shadow1(vWPos+uSunDir*1.1), h1 = max(vWPos.y-uGround,0.);
    vec3 eK = envDiff(normalize(V*.60+vec3(-.46,.62,0.)), zi);
#ifdef LEAN
    vec3 eU = eK;
#else
    vec3 eU = envDiff(vec3(0.,1.,0.), zi);
#endif
    vec3 F = eK*k*k*uFill*(ind ? .13 : 1.+mix(1.4,.55,lp)*uNight), B = (uSunColor*sun*(.010+.016*uSunDir.y)+eU*.20)*(.5-.5*s.N.y)*(ind ? .3 : 1.);
    s.emissive += (s.albedo*(1.-.94*s.metal)+(reg == 7 ? vec3(.016,.012,.010) : vec3(0.)))*(F+B)*s.ao;
    if (!ind) { vec3 fz = lac ? vec3(.016,.013,.010) : (min(s.albedo,vec3(.16))*.8+vec3(.030,.026,.021))*(reg == 12 ? .6 : 1.); float e3 = e1*e1*e1;
      s.emissive += uSunColor*sun*fz*(.55+.9*uNight*uNight)*saturate(.35-.65*dot(V,uSunDir))*saturate(dot(s.N,uSunDir)*.65+.42)*e3*s.ao;
      float sd2 = sq(saturate(abs(s.N.x)*.9+s.N.y*.45-.15)), low = 1.-smoothstep(.35,1.50,h1); s.emissive += (s.albedo+.012)*vec3(1.,.52,.22)*uNight*mix(.62,.12,lp)*sd2*s.ao+fz*mix(vec3(1.,.47,.17), vec3(1.,.36,.24), step(0.,s.N.x))*uNight*smoothstep(.50,.98,abs(s.N.x))*(.35+1.5*low)*1.6*s.ao; } }
  // powers: the charm lays a golden hemp-leaf lattice over his outline, the drum lets blue-white charge crawl up his legs. Changing clothes: a band of the light of the new seams runs up over him, uShim = (height, strength)
  if (uAura.x+uAura.y+uShim.y > .002) { float nv = saturate(dot(Ng, V)), e = sq(1.-nv); vec2 hx = vec2(atan(q.x,q.z)*.17, q.y)*15.; vec2 c1 = vec2(hx.x*1.1547, hx.y+hx.x*.57735); vec3 ax3 = vec3(tri(c1.x), tri(c1.y), tri(c1.y-c1.x)); float lat = max(max(smoothstep(.86,.97,ax3.x),smoothstep(.86,.97,ax3.y)),smoothstep(.86,.97,ax3.z)), fl = .55+.45*sin(uSway.w*47.+q.y*31.), band2 = .55+.45*sin(q.y*9.-uSway.w*5.2);
    s.emissive += vec3(2.6,1.55,.42)*uAura.x*(e*e*.8+lat*(.10+.9*e)*band2) + vec3(1.0,1.45,2.8)*uAura.y*e*e*(.35+.65*(1.-nv))*fl*(1.-smoothstep(.0,1.1,q.y)) + W_HB.rgb*uShim.y*exp(-sq((q.y-uShim.x)*5.5))*(.07+1.1*lat+1.1*e); }
`.replace('RISE_', RISE.toFixed(5)).replace(/USIZE/g, `vec2(${UW.toFixed(4)},${UH.toFixed(4)})`).replace(/SCW/g, SCARF.W.toFixed(3));
// folds that run down the cloth from the knot, two sizes of them that wander and meet: thin cloth never flies flat. x height (m), y slope across. The same function bends the cloth and darkens the valleys
const FOLDH = /* glsl */`vec2 foldH(float u, float s, float t, float k, float w){ float A = .0088*(1.-.35*t), a = u*5.2+1.2*sin(s*4.3-w*2.3+k)+k, b = u*11.3-1.6*sin(s*7.1-w*3.1+k*2.)+2., m = .62+.38*sin(s*9.-w*5.+u*2.); return vec2(A*(sin(a)+.46*m*sin(b)), A*(cos(a)*5.2+.46*m*cos(b)*11.3)); }`, W_ = SCARF.W.toFixed(3);

// the finished texts for courier d (who.js): ICHI's, with the changes of cast/skins.js
export function patch(t, list) {
  const cuts = list.map(p => { if (!p[0]) return [t.length, t.length, p[1]]; const a = t.indexOf(p[0]); let e = a + p[0].length; if (a < 0 || t.indexOf(p[0], a + 1) >= 0) throw new Error(`shading: "${p[0]}" is not there once`); if (p.length === 2) return [a, e, p[1]]; const b = t.indexOf(p[1], e); if (b < 0) throw new Error(`shading: no "${p[1]}"`); e = b + p[1].length; return [p[3] ? e : a, e, p[2]]; }).sort((x, y) => x[0] - y[0]);
  let o = '', at = 0; for (const [a, e, s] of cuts) { if (a < at) throw new Error('shading: two changes overlap'); o += t.slice(at, a) + s; at = e; } return o + t.slice(at);
}
export function shader(d = DES) {
  const T = { vpars: VPARS.replace('FOLDH', FOLDH), vdef: VDEF.replace(/SCW/g, W_), fpars: FPARS.replace('FOLDH', FOLDH).replace('WEAR_GLSL', WEAR_GLSL).replace('PAINT_GLSL', PAINT), surf: SURF }, S = SKINS[d.id]; if (S) for (const k in T) if (S[k]) T[k] = patch(T[k], S[k]); return T;
}
// d: whose material (he need not be the one who runs now). keep: uniforms of the material before, the ones every courier has stay the same objects
const V4 = () => new THREE.Vector4(), V3 = (...a) => new THREE.Vector3(...a), caps = () => ({ value: Array.from({ length: 10 }, V4) }); let seam = null;
export function runnerMaterial(ctx, d = DES, keep = null) {
  const S = SKINS[d.id], T = shader(d); seam ||= seamTexture({ high: 2400, ultra: 2400 }[ctx.quality.name] ?? 1600);
  const u = { uSeam: { value: seam }, uWind: { value: 0 }, uSway: { value: V4() }, uGround: { value: 0 }, uFill: { value: .95 }, uAura: { value: new THREE.Vector2() }, uGlow: { value: V4() }, uEyes: { value: 1 }, uBox: { value: [V3(), V3(1, 0, 0), V3(0, 1, 0), V3(0, 0, 1)] }, uCapA: caps(), uCapB: caps() };
  if (keep) for (const k in u) u[k] = keep[k]; if (keep) u.uVel = keep.uVel; Object.assign(u, { uPrevBones: { value: null } }, wearUniforms(d), S?.uniforms?.(ctx.quality));
  return ctx.mats.make({ name: 'runner', uniforms: u, defines: { ...(ctx.quality.lean && { LEAN: 1 }), ...S?.defines }, vertexPars: T.vpars, vertexDeform: T.vdef, fragmentPars: T.fpars, surf: T.surf });
}
