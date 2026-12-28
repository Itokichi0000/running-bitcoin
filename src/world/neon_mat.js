// ---------------------------------------------------------------------------
// Light of the city of tomorrow: the three materials of zone 'neon'.
//
// litMaterial(ctx)   the uber material plus the light of the street. The probe of a zone gives one light for 240 m; here every shop, lantern and sign adds its colour to a small map (S along the canal x four heights x two
//                    banks, addLight() while building, bake() at the end) and every wall, stone and plank reads it. So paving glows warm before a shop and a facade turns vermilion beside a red sign, for one texture read.
// ledMaterial(ctx)   everything that emits a picture. The kind stands in aMat.x (KIND below), aMat.y = strength, aMat.w = seed (picture, flicker), vertex colour = colour of the light.
//   TUBE         glass tube: white core, coloured rim. uv free          STRIP  flat profile with a frosted cover and lamps behind it. uv u in metres, v 0..1 across
//   TUBE_SIGN    writing of neon_signs.js as glass tubes on a dark board. uv = atlas      BOX_SIGN  the same writing on a lit box; roughness code < 128: light writing on coloured glass, else ink on paper. ao = 0 at the rim of the box, 1 in the middle: the light falls off to the edges (boxFace() makes it)
//   SCREEN       giant scroll. uv 0..1, roughness code / 128 = width / height, seed % 8 = picture: 0 carp climbs a fall | 1 cranes before the moon | 2 dragon of blocks | 3 waves
//   LANTERN      paper lantern of some metres with the same pictures in ink. uv 0..1 round and up
//   LATTICE      wooden bars whose edges are lit, behind them rooms. uv in metres, seed picks the pattern
//   ROOMS        glass front with warm rooms behind it (floor, ceiling, back wall, somebody at the window). uv in metres, seed decides who is at home
//   COUNTER      number of the newest block in brush numerals, six cells. uv 0..1      VENDING  front of a vending machine. uv 0..1      UMBRELLA  oiled paper lit from below. uv.y 0 rim .. 1 top
// Nothing here is allocated per frame. uBeat: 0..1, fades after every beat of the music (some signs breathe with it).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { signUV } from './signs.js';
import { QUAD, BLEND, ECHO, echo } from './canal_spray.js';
import { GLSL_RING, GLSL_AHEAD } from '../gfx/glsl.js';
import { GLSL_AGE } from './spring_mat.js';

export const KIND = { TUBE: 0, TUBE_SIGN: 1, BOX_SIGN: 2, SCREEN: 3, LANTERN: 4, LATTICE: 5, COUNTER: 6, VENDING: 7, UMBRELLA: 8, ROOMS: 9, STRIP: 10 };
export const uBeat = { value: 0 }, uBlock = { value: 981000 };

// --- light map of the street -----------------------------------------------------------------------------------------------------------------
const S0 = 1796, W = 256, ROWS = 8, YS = [1.6, 7, 13, 22], ACC = new Float32Array(W * ROWS * 3), _c = new THREE.Color();
// S place on the ring, x and y as in the world, p strength, r reach in metres
export function addLight(S, x, y, col, p, r = 3.5) {
  _c.set(col); const o = x < 0 ? 0 : 4, a = Math.max(0, Math.floor(S - S0 - r * 2.4)), b = Math.min(W - 1, Math.ceil(S - S0 + r * 2.4));
  for (let j = 0; j < 4; j++) { const v = p * Math.exp(-(((YS[j] - y) / (r + 1.2 + j * .8)) ** 2)); if (v < .004) continue; for (let i = a; i <= b; i++) { const k = v * Math.exp(-(((i + S0 + .5 - S) / r) ** 2)), q = ((o + j) * W + i) * 3; ACC[q] += _c.r * k; ACC[q + 1] += _c.g * k; ACC[q + 2] += _c.b * k; } }
}
export const tex = new THREE.DataTexture(new Uint16Array(W * ROWS * 4), W, ROWS, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
export function bake() { const d = tex.image.data, H = THREE.DataUtils.toHalfFloat, soft = v => 2.6 * (1 - Math.exp(-v / 2.6)); for (let i = 0; i < W * ROWS; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = H(soft(ACC[i * 3 + c])); d[i * 4 + 3] = H(1); } ACC.fill(0); tex.needsUpdate = true; }
// lampNear(): 1 where the lamps of gfx/lamps.js reach, 0 beyond them and in the tiers without them: there the map has to carry all the light alone
export const GLSL_STREET = /* glsl */`uniform sampler2D uStreet;
float lampNear(){ return uLampN.z > 0. ? 1.-smoothstep(uLampN.y*.6,uLampN.y,length(vRel)) : 0.; }
vec3 streetTex(vec3 q, float v){ vec4 r = vec4(0.); float w = ringBlend(q,9.); q.xy = (q.xy-${S0}.)/${W}.; if (q.x > 0. && q.x < 1.) r = textureLod(uStreet, vec2(q.x,v), 0.); if (w > 0. && q.y > 0. && q.y < 1.) r = mix(r, textureLod(uStreet, vec2(q.y,v), 0.), w); return r.rgb; }      // in the middle of the street, where a piece of it begins again, the light of both sides
vec3 street(vec3 p, vec3 N){ vec3 q = ringSeam(p.z); float u = (q.x-${S0}.)/${W}.; if (u <= 0. || u >= 1.) return vec3(0.); float y = p.y, t = y < 7. ? (y-1.6)/5.4 : y < 13. ? 1.+(y-7.)/6. : 2.+(y-13.)/9., ax = abs(p.x), sd = p.x < 0. ? -1. : 1.;
  vec3 E = streetTex(q, ((sd < 0. ? 0. : 4.)+.5+clamp(t,0.,3.))/8.)*exp(-max(y-24.,0.)*.12);
  float w = .26+.74*max(dot(N, normalize(vec3(-sd*.52,.42,.46))),0.);                       // the lamps hang in front of the houses, over the quay
  float dn = saturate(-N.y); if (dn > .05 && y > 3.) { float t2 = max(t-(y < 7. ? .42 : .30),0.); E += streetTex(q, ((sd < 0. ? 0. : 4.)+.5+clamp(t2,0.,3.))/8.)*dn*1.25; w += .45*dn; }      // the underside of an eave looks down into the shop light of the storey below
  return E*w*mix(.30,1.,smoothstep(8.,13.,ax))*exp(-max(ax-19.,0.)*.16)*smoothstep(-.5,1.2,y); }
`;
// The castle must have the evening for itself: before S 1626 the city is not there, then its lights come up in the opening of the gate house (S 1790), small and far away. What would stick out above or beside the gate house
// is not there as long as it would: no tower ever stands half transparent in front of the mountains. The line of sight over the ridge (y 16.4) and past the piers (x 21.5) decides, so the edge always lies behind the
// house, and when he runs through under it the whole city opens at once. veil(p, e): 0 = not there .. 1 = there, e = softness of the edge (0 for walls, .03 for glows). Works for the mirrored camera too. VEIL_FS is
// for fragment shaders; never in shadow maps: their camera stands somewhere else
export const VEIL = /* glsl */`
float veil(vec3 p, float e){ float cs = ringRel(cameraPosition.z, 1790.); if (cs < 1400. || cs > 1788.) return 1.; float dz = max(cameraPosition.z-p.z,1.), a = p.x-cameraPosition.x, up = (16.4-cameraPosition.y)/(1793.5-cs)-(p.y-cameraPosition.y)/dz, sd = (21.5-sign(a)*cameraPosition.x)/(1790.-cs)-abs(a)/dz;
  return smoothstep(1626.,1684.,cs)*smoothstep(-e-1e-4,0.,min(up,sd)); }
`;
const VEIL_FS = '  if (!isOrthographic) { float v_ = veil(vWPos,0.); if (v_ < .999 && fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(uFrame,32.), vec2(.06711056,.00583715)))) >= v_) discard; }\n';
// Wet stone in front of the houses: the ray that leaves it runs into the facades, 17.1 m from the axis. What shines there stands in the street map (one metre fine, four heights); lamps, windows and signs are narrow, so the light
// is broken into upright streaks that hang below them and tremble with the unevenness of the stones
export const GLSL_WET = /* glsl */`
void wetStreet(inout Surf s, vec3 V, vec3 Ng){ float ax = abs(vWPos.x); if (Ng.y < .8 || ax < 13.2 || ax > 17.6 || vWPos.y < 1.2 || vWPos.y > 2.4) return; float sd = vWPos.x < 0. ? -1. : 1.;
  // a film of water: black stone between the lamps, in the hollows a mirror. Below roughness .44 the engine looks for the real picture in it (signs, lanterns, people), the map below gives what is not on the screen
  // Puddles end in a line a few millimetres wide, round them the stone is black with water
  float fb_ = fbm(vWPos.xz*vec2(.55,.32)+3.)+(vnoise(vWPos.xz*5.3)-.5)*.035, pw = .006+(length(gPx)+length(gPy))*.16, hol = smoothstep(.505-pw,.505+pw,fb_), damp = smoothstep(.36,.50,fb_); s.albedo *= mix(.42,.20,damp); s.rough = mix(mix(max(s.rough*.62,.24),.15,damp),.035,hol); s.f0 = .040; s.N = normalize(mix(s.N,Ng,mix(.45,.985,hol)));
  vec3 R = reflect(-V, normalize(mix(Ng,s.N,.55))); float rx = R.x*sd; if (rx < .015 || R.y < .01) return;
  vec3 h = vWPos+R*min(max(17.1-ax,.05)/rx,30.); vec3 q = ringSeam(h.z); float u = (q.x-${S0}.)/${W}.; if (u <= 0. || u >= 1.) return; float y = h.y, t = y < 7. ? (y-1.6)/5.4 : y < 13. ? 1.+(y-7.)/6. : 2.+(y-13.)/9.;
  vec3 E = streetTex(q, ((sd < 0. ? 0. : 4.)+.5+clamp(t,0.,3.))/8.)*smoothstep(1.2,2.6,y)*exp(-max(y-10.,0.)*.10); E = max(mix(vec3(dot(E,vec3(.33))),E,1.22),vec3(0.))*vec3(1.,.74,.66); E /= 1.+.55*max(E.r,max(E.g,E.b)); float st = vnoise(vec2(h.z*1.9+sd*7.,y*.35)), s2 = vnoise(vec2(h.z*5.3,y*.6+3.)); float k = .22+2.1*sq(smoothstep(.40,.88,st*.6+s2*.4));
  float c = 1.-saturate(dot(V,normalize(mix(Ng,s.N,.3)))), fr = .035+.965*c*c*c*c*c, gl = 1.-smoothstep(.16,.62,s.rough); s.emissive += E*k*fr*gl*mix(.90,.42,lampNear())*uLamp; }          // weak: near by the lamps themselves shine in the water (gfx/lamps.js), what is on the screen is mirrored by REFLECT
`;
let lit = null, led = null;
// LAMPS_OWN: the map holds the light of the same lamps that gfx/lamps.js adds near the camera. Half of each: the map reaches everywhere, the lamps give form and highlights
export function litMaterial(ctx) {
  if (lit) return lit; const m = ctx.mats.surface, at = '  float amb, refl;', fs = m.fragmentShader; if (!fs.includes(at) || !fs.includes('void main(){')) return lit = m;      // materials.js has changed: the zone still stands, only without its street light
  const n = new THREE.ShaderMaterial({ name: 'surface-street', glslVersion: THREE.GLSL3, side: m.side, defines: { ...m.defines, LAMPS_OWN: '.45' }, uniforms: { ...m.uniforms, uStreet: { value: tex } }, vertexShader: m.vertexShader,
    fragmentShader: fs.replace(/void main\(\)\{(?=\s*Surf s)/, (fs.includes('float veil(') ? '' : VEIL) + GLSL_AGE + GLSL_STREET + GLSL_WET + 'void main(){').replace(at, VEIL_FS + '  age(s, int(vMat.x+.5), Ng, vec2(.9,0.));\n  wetStreet(s, V, Ng);\n  if (vMat.x > 39.5) { float l_ = max(max(s.emissive.r,s.emissive.g),s.emissive.b); if (l_ > 1e-4) { vec3 h_ = s.emissive/l_; s.emissive = h_*mix(vec3(1.),h_,.45)*l_/(1.+.10*l_); } }\n  if (vMat.x < 39.5 || vMat.x > 45.5) s.emissive += s.albedo*(1.-s.metal*.75)*street(vWPos, s.N)*mix(s.ao,1.,.25)*mix(1.25,.80,lampNear());\n' + at) });
  if (!n.fragmentShader.includes('vec3 street(')) return lit = m; return lit = n;
}

// front of a light box w x h in the plane z, foot at y, centred on x = 0: a ring of 14 cm round it carries ao from 0 to 1, the shader reads the distance to the rim from it. The state of g (kind, colour, strength) is the caller's
export function boxFace(g, w, h, uv, { y = 0, z = 0 } = {}) {
  const e = Math.min(.16, w * .22, h * .22), X = [-w / 2, -w / 2 + e, w / 2 - e, w / 2], Y = [0, e, h - e, h], ao = g._ao; g.ao(1); const id = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) id.push(g.v(X[i], y + Y[j], z, 0, 0, 1, uv[0] + (uv[2] - uv[0]) * (X[i] / w + .5), uv[1] + (uv[3] - uv[1]) * Y[j] / h, i % 3 && j % 3 ? 1 : 0));
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const a = id[j * 4 + i], b = id[j * 4 + i + 1], c = id[j * 4 + i + 5], d = id[j * 4 + i + 4]; (i === 2 && j === 0) || (i === 0 && j === 2) ? g.tri(a, b, d).tri(b, c, d) : g.tri(a, b, c).tri(a, c, d); } g._ao = ao; return g; }

// --- everything that emits ---------------------------------------------------------------------------------------------------------------------
// The four pictures. P: x from -a/2 to a/2, y 0..1 (up). Returns ink, vermilion, gold, wash (pale middle tone), each 0..1
const PICTURES = /* glsl */`
float pw_(float a, float b){ return length(vec2(a,b)); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p-a, d = b-a; return length(q-d*clamp(dot(q,d)/max(dot(d,d),1e-6),0.,1.)); }
float band(float d, float w, float e){ return 1.-smoothstep(w-e,w+e,d); }
// a brush that runs out of ink: 1 where its hairs still touch the paper. along: direction of the stroke is y
float hairs(vec2 q, float dry){ return smoothstep(dry-.20,dry+.12,vnoise(q*vec2(1.,.05))*.62+vnoise(q*vec2(2.3,.13)+5.)*.38); }
// wet ink that has dried on paper: pale inside, a dark rim where the water stopped. d < 0 inside, w width of the wash
float pool_(float d, float w, float e){ return (1.-smoothstep(-e,e+.002,d))*(.42+.58*exp(-max(-d,0.)/w)); }
vec4 carp(vec2 P, float a, float t, float e){
  // the fall: long strokes from top to bottom, the paper itself is the light in the water
  float xw = P.x+.030*sin(P.y*6.+1.)+.012*sin(P.y*19.-t*.35), s1 = vnoise(vec2(xw*30.,P.y*1.1+t*.50)), s2 = vnoise(vec2(xw*96.+9.,P.y*2.4+t*.85)), s3 = vnoise(vec2(xw*150.,P.y*4.+t*1.1)), ink = 0., red = 0., gold = 0.;
  float wash = smoothstep(.40,.78,s1*.7+s2*.3)*.62*(.45+.55*smoothstep(.02,.30,abs(P.x))); ink = smoothstep(.60,.78,s2)*smoothstep(.36,.70,s1)*(.16+.50*s3);
  // two walls of rock, put down with the side of a dry brush, moss dots on their rims
  for (int i = 0; i < 2; i++) { float sd = i == 0 ? -1. : 1., x = P.x*sd, w = a*.5-(i == 0 ? .070 : .052)-.05*vnoise(vec2(P.y*3.1+sd*4.,2.))-.028*vnoise(vec2(P.y*10.,sd*3.))-.06*smoothstep(.62,1.,P.y)*(i == 0 ? 1. : .3)-.07*(1.-smoothstep(.0,.24,P.y)), d = w-x, m = 1.-smoothstep(-e,e+.003,d); float n1 = fbm(vec2(P.y*5.-x*3.,x*11.+P.y*2.)+sd*5.), n2 = vnoise(vec2(P.y*88.-x*46.,x*17.+P.y*9.)+sd*3.), n3 = vnoise(vec2(P.y*150.-x*80.,x*30.+P.y*16.)), cut = smoothstep(.56,.80,n2*.65+n3*.35)*smoothstep(.34,.56,n1);
    float tone = .10+.50*smoothstep(.40,.66,n1)+.55*cut+.60*exp(-max(-d,0.)/.006)+.10*n3; ink = mix(ink, clamp(tone,.05,1.), m); wash = mix(wash, .62, m); float dot_ = vnoise(vec2(P.y*70.,x*70.+sd*9.)); ink = max(ink, smoothstep(.70,.78,dot_)*(1.-smoothstep(.012,.022,abs(d+.004)))); }
  // the big one climbs, the small one follows
  for (int i = 1; i >= 0; i--) { float f = float(i), sc = i == 0 ? 1.12 : .66; vec2 c = i == 0 ? vec2(-.02+.025*sin(t*.31), .60+.030*sin(t*.23)) : vec2(.085-.035*sin(t*.27), .235+.03*sin(t*.4+2.));
    vec2 q = (P-c)/sc; float er = e/sc, an = .20*sin(t*.37+f*2.)+(i == 0 ? .28 : -.32), cs = cos(an), sn = sin(an); q = vec2(cs*q.x+sn*q.y, -sn*q.x+cs*q.y);
    float s = .24-q.y, k = saturate(s/.52), sway = .055*k*k*2.*sin(s*9.-t*2.6+f)+.028*sin(s*6.-t*2.6+f); q.x -= sway; float w = .080*pow(max(sin(min(k*1.12+.10,1.)*3.1416),0.),.62)*(1.-.35*k)*sqrt(saturate(s/.045+.02)), u = q.x/max(w,.004), db = abs(q.x)-w, body = band(abs(q.x),w,er+.0015)*step(0.,s)*step(s,.47);
    // tail and fins: rays that start wet and end in single hairs
    float ts = s-.43, tw = .012+ts*(.62+.10*sin(s*20.-t*2.6)), ta = q.x/max(tw,.004), ray = smoothstep(.25,.75,abs(fract(ta*5.5+.25*vnoise(vec2(ta*3.,s*20.)))-.5)*2.), notch = .155-.075*(1.-abs(ta)), tail = step(0.,ts)*(1.-smoothstep(.96,1.02,abs(ta)))*(1.-smoothstep(notch-.035,notch,ts+.030*vnoise(vec2(ta*16.,3.+f))));
    vec2 fq = vec2(abs(q.x)-w*.86, s-.130); float fa = atan(fq.y+.010,max(fq.x,1e-4)), fl = length(fq), fo = .098*(.72+.28*sin(fa*1.6+.7)), fin = step(0.,fq.x)*step(-.35,fa)*(1.-smoothstep(1.25,1.35,fa))*(1.-smoothstep(fo-.018,fo,fl+.012*vnoise(vec2(fa*14.,f)))), fr = smoothstep(.30,.80,abs(fract(fa*4.2)-.5)*2.);
    vec2 gq = vec2(abs(q.x)-w*.8, s-.315); float ga = atan(gq.y+.006,max(gq.x,1e-4)), gl = length(gq), fin2 = step(0.,gq.x)*step(-.2,ga)*(1.-smoothstep(1.15,1.25,ga))*(1.-smoothstep(.040,.052,gl)), all_ = max(body,max(tail,max(fin,fin2)));
    ink *= 1.-all_; red *= 1.-all_; wash *= 1.-all_; float limb = max(tail*(1.-body),max(fin,fin2)*(1.-body)); float root = max(tail*exp(-ts*14.),max(fin*exp(-fl*22.),fin2*exp(-gl*30.)));
    ink = max(ink, limb*((max(tail*ray,max(fin*fr,fin2*fr)))*.50+.35*root)); red = max(red, limb*(.55*root+.28*(1.-ray)*tail)); wash = max(wash, limb*.22);
    // body: round by a wash of ink from the back to the sides, patches of cinnabar that bled into the wet paper, every scale one curved stroke
    float bl = vnoise(vec2(q.x*13.+f*9.,s*8.+3.+f*5.))+.16*(vnoise(vec2(q.x*52.,s*48.))-.5)+.10*(1.-k), pat = smoothstep(.40,.50,bl), rimr = exp(-sq((bl-.46)*22.)); red = mix(red, pat*(.72+.28*rimr)*(.80+.20*(1.-u*u)), body);
    vec2 g = vec2(u*5.2*(1.-.25*k), s*47.); float row = floor(g.y); g.x += .5*mod(row,2.); vec2 h = vec2(fract(g.x)-.5, fract(g.y)); float arc = exp(-sq((length(h*vec2(1.05,.9)-vec2(0.,-.10))-.62)*8.5)), sv = smoothstep(.105,.150,s)*(1.-smoothstep(.40,.46,s))*(1.-smoothstep(.35,1.1,er*47.)), shade_ = smoothstep(.35,1.,abs(u))*.30+.16*smoothstep(.0,.5,k)*(1.-abs(u));
    float bi = shade_+arc*sv*(.42+.30*vnoise(vec2(row*3.7,g.x)))*(1.-.35*pat)+.34*(1.-smoothstep(.0,.0045,h.y*.02))*0.; bi = max(bi, exp(-sq(q.x/.0050))*smoothstep(.13,.19,s)*(1.-smoothstep(.34,.42,s))*(.55+.45*hairs(vec2(q.x*900.,s*60.),.3)));      // dorsal fin, seen from above
    float line = exp(-sq((db+.0022)/.0026))*(.55+.45*vnoise(vec2(s*30.,sign(q.x)*3.+f))); bi = max(bi, line); float gill = exp(-sq((s-.108-.35*q.x*q.x/.006*.02)/.0022))*step(abs(u),.92); bi = max(bi, gill*.75); float eye = length(vec2(abs(q.x)-.036,s-.060)); bi = max(bi, 1.-smoothstep(.0055,.0055+er+.0012,eye)); gold = max(gold*(1.-body), body*(1.-smoothstep(.0095,.0095+er,eye))*smoothstep(.0050,.0062,eye)); ink = mix(ink, min(bi,1.), body); wash = mix(wash, .10+.25*smoothstep(.5,1.,abs(u)), body);
    vec2 bq = vec2(abs(q.x), s); float bb = max(band(seg(bq,vec2(.018,.010),vec2(.046,-.006)),.0020,er+.0006), band(seg(bq,vec2(.046,-.006),vec2(.060,-.026-.006*sin(t*2.+f))),.0012,er+.0006)); ink = max(ink, bb*.9);
    float wake = exp(-sq((length((q-vec2(0.,.235))*vec2(1.,.85))-.085-.012*sin(t*3.))/.0045))*step(.215,q.y)*hairs(vec2(q.x*200.,1.),.42); ink = max(ink*(1.-wake*.5), 0.); wash = max(wash*(1.-wake), 0.); }
  // spray at the foot, blown up from the pool; the seal of the painter: a square coin in cinnabar
  float sp = vnoise(P*vec2(40.,34.)+vec2(0.,t*1.6)), mist = (1.-smoothstep(.0,.17,P.y+.05*vnoise(vec2(P.x*9.,t*.4)))); ink *= 1.-.85*mist*smoothstep(.25,.6,sp); red *= 1.-.6*mist; wash = mix(wash, .10+.35*smoothstep(.55,.8,sp), mist*.8);
  vec2 z = P-vec2(a*.5-.052,.085); float bx = max(abs(z.x),abs(z.y)); if (bx < .030) { float m = band(bx,.0215,e+.001), hole = max(band(abs(length(z)-.0145),.0022,e*.7), band(max(abs(z.x),abs(z.y)),.0052,e*.7)); ink *= 1.-m; wash *= 1.-m; red = mix(red, .95*(1.-hole)*(.8+.2*vnoise(z*600.)), m); }
  return vec4(ink,red,gold,wash); }
float crane(vec2 q, float ph, float e, out float white){                                    // flies to the left; returns the ink. Far wing, body with neck and legs, near wing: each covers what was painted before
  float fl = sin(ph), n = 0.; white = 0.;
  for (int i = 0; i < 2; i++) { float nr = float(i);
    if (i == 1) { vec2 b = q-vec2(.006,0.); b.y += .10*b.x*b.x*8.; float d = length(vec2(b.x*.36,b.y))-.021*(1.-smoothstep(-.02,.075,b.x)*.45), m = band(d,0.,e+.001); white = max(white,m); n *= 1.-m; n = max(n, m*exp(-sq((d+.0016)/.0016))*.6);
      float u = saturate((-.040-q.x)/.105), ny = .001+.020*u*u+.004*sin(u*6.28), nd = abs(q.y-ny), nw = mix(.0095,.0042,sqrt(u)), nm = step(q.x,-.038)*step(-.147,q.x)*band(nd,nw,e+.0006); white = max(white, nm); n = max(n, nm*(smoothstep(.10,.26,u)*(1.-.75*smoothstep(.80,.90,u))));
      n = max(n, .85*band(seg(q,vec2(-.146,.0215),vec2(-.180,.0175)),.0017,e*.7)); for (int j = 0; j < 2; j++) n = max(n, .8*band(seg(q,vec2(.055,-.010),vec2(.150-.008*float(j),-.022-.006*float(j)-.008*fl)),.0015,e*.7)); }
    float al = 1.42+.42*fl+(1.-nr)*.34, L = .175-.02*(1.-nr); vec2 r = vec2(-.012+.020*(1.-nr),.010), A = vec2(cos(al),sin(al)), d = q-r; float x = dot(d,A)/L, y = dot(d,vec2(A.y,-A.x)); if (x < -.05 || x > 1.02) continue; y -= .055*x*x-.030*x*(1.-x);
    float X = max(x,0.), ch = .072*pow(max(1.-X,0.),.42)*(.72+.28*smoothstep(0.,.3,X)), ft = abs(sin(X*25.)), tr = ch*(.80+.20*sqrt(ft)), ld = .009*(1.-.7*X), sdw = max(-y-ld, y-tr), m = band(sdw,0.,e+.0008); white = max(white*(1.-m), m*(1.-.10*(1.-nr))); n *= 1.-m;
    float v = saturate(y/max(tr,.002)), quill = 1.-smoothstep(.0,.20,ft); n = max(n, m*max(smoothstep(.42,.60,v)*(1.-smoothstep(.46,.60,X))*(.80+.20*ft), max(quill*smoothstep(.15,.5,v)*.55, max(exp(-sq((sdw+.0012)/.0014))*.62, .20*smoothstep(.2,1.,v)*nr)))); }
  return n; }
vec4 cranes(vec2 P, float a, float t, float e){
  vec2 mc = vec2(a*.10,.70); float md = length(P-mc), moon = band(md,.155,e+.002); vec4 r = vec4(0.); r.z = moon*(.80+.2*vnoise(P*22.)); r.w = smoothstep(.46,.72,fbm(vec2(P.x*2.2+t*.012,P.y*7.)))*(1.-smoothstep(.35,1.,P.y))*.8;
  for (int i = 0; i < 4; i++) { float f = float(i), sc = 1.35-.24*f, x = a*.9-mod(t*(.032+.004*f)+f*.47*a, a*1.8), y = .80-.155*f+.02*sin(t*.4+f*2.); float wh, k = crane((P-vec2(x,y))/sc, t*2.1+f*1.9, e/sc+.0012, wh); r = mix(r, vec4(0.,0.,2.,0.), wh); r.x = max(r.x*(1.-wh), k); vec2 hd = (P-vec2(x,y))/sc-vec2(-.137,.0245); r.y = max(r.y*(1.-wh), band(length(hd*vec2(.7,1.)),.0042,e)); r.x *= 1.-r.y; }
  for (int i = 0; i < 3; i++) { float f = float(i), h = .17-.05*f, y = h+.05*vnoise(vec2(P.x*4.+f*9.,f))+.02*vnoise(vec2(P.x*17.,f+3.)); float m = 1.-smoothstep(y-e,y+e+.004,P.y); r = mix(r, vec4((.22+.30*f)*(.35+.65*pow(saturate(P.y/max(y,.01)),2.5))*(.70+.55*fbm(vec2(P.x*9.+f*4.,P.y*46.-P.x*12.))),0.,0.,.55), m); }      // hills in layers of ink
  return r; }
vec2 way(float s, float t, float a){ return vec2(a*.33*sin(s*2.1+t*.30)+a*.06*sin(s*5.3-t*.2), .52+.40*sin(s*1.27+t*.21+.6)); }
vec4 dragon(vec2 P, float a, float t, float e){
  vec4 r = vec4(0.); vec2 q = P*vec2(3.,5.5)+vec2(t*.05,0.); float c1 = fbm(q), sw = abs(fract(c1*5.)-.5)*2.; r.w = smoothstep(.45,.70,c1)*.8; r.x = smoothstep(.80,.96,sw)*smoothstep(.40,.60,c1)*.45;
  for (int i = 27; i >= 0; i--) { float s = -float(i)*.105; vec2 c = way(s,t,a), d = way(s+.02,t,a)-c; float l = length(d); d = l > 1e-5 ? d/l : vec2(1.,0.); vec2 o = P-c; float k = 1.-float(i)/28.; if (dot(o,o) > .02) continue; o = vec2(dot(o,d), dot(o,vec2(-d.y,d.x))); float hw = mix(.014,.044,pow(k,.7)), b = max(abs(o.x)/.92,abs(o.y))-hw;
    float m = band(b,0.,e+.0015), rim = m*smoothstep(-.0105,-.0065,b), fin = band(max(abs(o.x+.006)-.012*(1.-saturate((o.y-hw)/.028)),abs(o.y-hw-.012)-.014),0.,e+.001); r = mix(r, vec4(0.), m); r.z = max(r.z*(1.-m), max(rim, m*.62*step(.5,fract(float(i)*.5)))); r.y = max(r.y*(1.-m), max(fin, .85*m*(1.-rim)*(1.-step(.5,fract(float(i)*.5)))));
    if (i == 0) { vec2 h = o-vec2(.060,.004); float fx = saturate((h.x+.05)/.15), up = max(abs(h.x-.022)-.074, abs(h.y-.004-.010*exp(-sq((h.x-.085)/.016)))-mix(.040,.015,fx)), jw = seg(h,vec2(-.030,-.036),vec2(.078,-.064+.006*sin(t*1.7)))-mix(.012,.006,fx), hm = band(min(up,jw),0.,e+.0012);      // long flat skull, jaw open
      float mn = band(abs(h.y)-(.050+.030*abs(sin(h.x*92.)))*saturate((h.x+.125)/.05),0.,e+.001)*step(-.125,h.x)*step(h.x,-.045); r = mix(r, vec4(0.), max(hm,mn)); r.y = max(r.y, mn*.9);                        // the mane only behind it
      r.z = max(r.z, hm*(.30+.70*smoothstep(-.012,-.006,min(up,jw)))); float hn = min(seg(h,vec2(-.020,.044),vec2(-.080,.082)), min(seg(h,vec2(-.080,.082),vec2(-.135,.086)), seg(h,vec2(-.062,.071),vec2(-.085,.106)))); r.z = max(r.z, band(hn,.0052,e)); r.y = max(r.y, band(length((h-vec2(.018,.018))*vec2(.7,1.)),.0085,e));
      for (int j = 0; j < 2; j++) { float jj = float(j), u = (.092-h.x)/.20; r.y = max(r.y, band(abs(h.y-.012+.030*jj-(.050-.105*jj)*sin(u*4.6-t*1.3*(1.-.3*jj)-.2)*u-.012*sin(t*1.3)*0.),.0030,e)*step(0.,u)*step(u,1.)); } } }
  return r; }
vec4 waves(vec2 P, float a, float t, float e){
  vec4 r = vec4(0.); float md = length(P-vec2(-a*.14,.80)); r.z = band(md,.105,e+.002)*(1.-.85*band(abs(md-.086),.004,e)); r.w = .30*smoothstep(.5,.75,fbm(vec2(P.x*3.-t*.02,P.y*9.)))*step(.5,P.y);
  for (int j = 0; j < 7; j++) { float f = float(j), sp = .055+.022*f, L = .30+.055*f, x = P.x+t*sp*(mod(f,2.) < .5 ? 1. : .72)+f*.37, base = .60-f*.093+.018*sin(t*.5+f*1.7), u = x/L, id = floor(u), k = fract(u), h = (.055+.017*f)*(.75+.5*hash11(id+f*7.)); 
    float pr = pow(max(1.-abs(k*2.-1.),0.),1.55), y = base+h*pr; float d = P.y-y-(vnoise(vec2(x*42.,f+t*.8))-.5)*.016*(.3+pr), m = band(d,0.,e+.002); r = mix(r, vec4(0.,0.,0.,.18+.05*f), m);       // body of the wave covers what is behind it
    float foam = band(abs(d+.006),.0065+.010*pr*vnoise(vec2(x*60.,t*1.3+f)),e+.001), dr = band(length(vec2(fract(x*26.)-.5,(P.y-y-.012-.03*hash11(floor(x*26.)+f))*26.)),.22,.1)*step(.55,hash11(floor(x*26.)*1.7+f))*pr; float gap = .0125+.0022*f, li = band(abs(fract(-d/gap*(1.+d*2.))-.5),.15*(.55+.9*vnoise(vec2(x*9.,floor(-d/gap)+f*3.))),.08+e/gap)*m*step(d,-.010)*smoothstep(-.11,-.01,d)*hairs(vec2(-d*900.,x*70.),.20); r.x = max(r.x, max(foam, max(dr*.9, li*.62))); }
  return r; }
vec4 picture(int k, vec2 P, float a, float t, float e){ return k == 0 ? carp(P,a,t,e) : k == 1 ? cranes(P,a,t,e) : k == 2 ? dragon(P,a,t,e) : waves(P,a,t,e); }
`;
export const LED = VEIL_FS + /* glsl */`
  int id = int(vMat.x+.5); float em = vMat.y/255.; em = em*em*60.; vec3 c = vCol.rgb; float sd = floor(vSeed*255.+.5), nv = saturate(dot(Ng,V)), px = length(gPx)+length(gPy), t = uTime;
  // one sign in nine has a tired tube, one in five breathes with the drum
  float hs = hash11(sd*3.1+.7), fl = 1.; if (hs < .11) { float n = hash11(floor(t*11.)+sd*7.); fl = n < .10 ? .25 : n < .16 ? .7 : 1.; fl *= .93+.07*sin(t*73.); } else if (hs > .80) fl = .72+.42*uBeat;
  s.albedo = vec3(.012); s.rough = .35; s.f0 = .04;
  float mx = max(max(c.r,c.g),c.b); vec3 white = mix(c, vec3(1.,.80,.62)*mx, .55);          // never quite white: the picture itself burns out what is far too bright, and a neon sign lives by its colour
  // gas in a glass tube: where one looks through the thick of it, it is white hot, only the skin has the colour. The glass itself shines
  if (id == 0) { float hot = nv*nv*nv; s.emissive = (c*(.25+.55*nv)+white*hot*.95)*em*fl*.80; s.albedo = c*.10+.01; s.rough = .10; s.f0 = .05; }
  else if (id == 10) { float v = abs(vUv.y-.5)*2., d = abs(fract(vUv.x*8.)-.5)*2., n = saturate(1.4-length(gUx)*14.), hot = exp(-v*v*3.4)*mix(.62, .30+.75*exp(-d*d*4.), n); s.emissive = mix(c, white, .55*hot)*(.20+1.05*hot)*em*fl*.95*(1.-.7*smoothstep(.86,.98,v)); s.albedo = c*.3; s.rough = .30; }
  else if (id == 1) {        // the board hangs a hand behind the tubes: its own picture slides against them, and it carries the light they throw on it
    vec3 ga = cross(gPy,Ng), gb = cross(Ng,gPx); float det = dot(gPx,ga); det = (det < 0. ? -1. : 1.)*max(abs(det),1e-12); vec3 O = (Ng*dot(V,Ng)-V)/max(nv,.30)*.065; vec2 off = vec2(dot((ga*gUx.x+gb*gUy.x)/det,O), dot((ga*gUx.y+gb*gUy.y)/det,O));
    vec4 T = signTex(vUv), B = textureGrad(uSignTex, vUv+off, gUx, gUy); float line = T.g, soft_ = smoothstep(.42,.95,T.b), on = fl; vec3 board = c*B.r*.10+(c*.7+c*c*.3)*B.b*B.b*.30;
    s.emissive = mix(board*em*on, mix(c, white, .85*sq(soft_))*(.80+.85*soft_)*em*on, line); s.albedo = mix(mix(vec3(.022,.018,.017), c*.10, B.r)*(1.-.5*B.g), vec3(.10), line); s.rough = mix(.24,.08,line); s.f0 = .045; }
  else if (id == 2) { vec4 T = signTex(vUv); bool dark = vMat.z > 127.; float rim = smoothstep(.0,1.,vCol.a), ed = (.34+.80*rim)*(.93+.14*vnoise(vOPos.xy*vec2(1.7,2.3)+sd)); s.ao = 1.;
    if (dark) { s.emissive = mix(c*vec3(1.,.80,.60), c*vec3(1.08,1.,.92), rim)*em*(1.-.972*T.r)*ed*fl; s.albedo = vec3(.5)*(1.-T.r); } else { s.emissive = mix(c*(.75+.35*c), white*1.7, T.r)*em*ed*fl; s.albedo = c*.4; } s.rough = .13; s.f0 = .045; }
  else if (id == 3 || id == 4) {
    float a = id == 3 ? vMat.z/128. : .92, rows = id == 3 ? (mod(sd,8.) < 1.5 ? 330. : 170.) : 90.; vec2 u = vUv; int k = int(mod(sd,8.)+.5); float pw = length(gUy)+length(gUx), cell = 1./rows, lod = smoothstep(.35,1.1,pw*rows);     // LEDs dissolve before they get smaller than a pixel
    float lt = id == 4 ? uTime*.8+sd : uTime; vec2 P; float side = 1.;
    if (id == 3) P = vec2((u.x-.5)*a, u.y); else { float r = u.x*2.+.25+uTime*.012; P = vec2((fract(r)-.5)*a, u.y*1.06-.03); side = 1.-smoothstep(.40,.5,abs(fract(r)-.5)); }
    if (id == 3) { vec2 g = (floor(P*rows)+.5)*cell; P = mix(g, P, lod); }
    float e = max(pw*.75, id == 3 ? cell*.45 : .003); vec4 I = picture(k, P, a, lt, e); float chalk = saturate(I.z-1.); I = clamp(I,0.,1.); vec3 E;
    if (id == 4) { float y = u.y, core = .42+.80*pow(nv,1.7)*exp(-sq((y-.42)*1.9)), rb = mix(covP(y,1./26.,.0,.009,length(gUy)), .23, smoothstep(.01,.03,length(gUy))); I *= side; vec3 paper = mix(vec3(1.,.20,.030), vec3(1.,.39,.095), saturate(core*.9-.1))*c; E = paper*(1.-.55*I.w*.5)*(1.-.93*I.x); E = mix(E, vec3(1.,.09,.025)*1.05, I.y*.9); E = mix(E, vec3(1.,.50,.08)*1.25, I.z*.8); E *= core*(1.-.30*rb)*em*(.95+.05*sin(t*3.+sd)); s.albedo = vec3(.42,.34,.24)*(1.-.8*I.x); s.rough = .7; float cap = 1.-cov(y,.045,.955,length(gUy)); E *= 1.-cap; s.albedo = mix(s.albedo, vec3(.02,.013,.01), cap); }
    else { bool pap = k == 1; float br = .86+.14*vnoise(P*3.+t*.1);
      if (pap) { vec2 lf = vec2((u.x-.5)*a,u.y)*13.; float seam = max(covP(lf.x,1.,.0,.030,pw*13.),covP(lf.y,1.,.0,.030,pw*13.)), fl_ = hash12(floor(lf)), crk = 1.-smoothstep(.0,.05,abs(vnoise(lf*vec2(2.1,1.7)+fl_*40.)-.5)); vec3 bg = mix(vec3(1.,.36,.070), vec3(1.,.55,.17), smoothstep(.0,.9,u.y))*br*(.80+.32*fl_)*(1.+.32*seam)*(1.-.22*crk*saturate(1.-pw*60.)); float vg = min(min(u.x,1.-u.x)*a,min(u.y,1.-u.y)); bg *= .62+.38*smoothstep(.0,.16,vg);      // squares of gold leaf, brighter where two overlap, torn here and there, browner towards the mounting
        E = mix(bg, k == 0 ? mix(vec3(.20,.20,.17),vec3(.05,.12,.17),I.w) : vec3(.50,.17,.035), I.w*.72); E = mix(E, mix(vec3(1.25,.72,.26),vec3(1.55,1.22,.88),chalk), I.z); E = mix(E, vec3(1.,.050,.010)*(.75+.25*I.y), pow(I.y,.8)); vec3 dens = exp(-I.x*vec3(3.1,3.3,2.9)*(.55+1.15*I.x)); E *= dens; E += vec3(.006,.006,.010)*I.x; E *= .66; }      // ink is a filter over what shines through: thin it stays warm, thick it is black
      else { vec3 bg = mix(vec3(.002,.005,.016), vec3(.006,.014,.040), u.y)*br; E = mix(bg, k == 3 ? vec3(.006,.045,.13) : k == 0 ? vec3(.012,.060,.105) : vec3(.022,.016,.045), I.w); E += (k == 3 ? vec3(.50,.74,.95) : k == 0 ? mix(vec3(.16,.44,.62),vec3(.95,.80,.58),smoothstep(.55,.95,I.x))*(.35+.65*I.x) : vec3(.34,.24,.42))*I.x; E = mix(E, vec3(1.,.42,.06)*.75, I.z); E = mix(E, vec3(1.,.07,.015)*(k == 0 ? 1.25+.5*I.x : 1.), I.y); }
      vec2 f = abs(fract(vec2((u.x-.5)*a,u.y)*rows)-.5); float dot_ = mix(1.55*(1.-smoothstep(.26,.46,max(f.x,f.y))), .82, lod); if (pap) dot_ = mix(.90+.10*dot_, 1., lod); float roll = .93+.07*smoothstep(.0,.05,abs(fract(u.y*.5-t*.07)-.5)-.02); vec2 b = vec2(min(u.x,1.-u.x)*a, min(u.y,1.-u.y)); float bd = smoothstep(.012,.020,min(b.x,b.y)); s.emissive = E*c*em*dot_*roll*bd; E = s.emissive; s.rough = .62; s.f0 = .02; }
    s.emissive = E; }
  else if (id == 5) { vec2 p = vUv, pw = vec2(length(vec2(gUx.x,gUy.x)), length(vec2(gUx.y,gUy.y))); float P = .24, bar = covP(p.x,P,.0,.095,pw.x), H = 3.05, fy = fract(p.y/H), rl = covP(p.y,H,.0,.34,pw.y), mid = covP(p.y+.4,H,1.9,1.98,pw.y); vec2 rm = vec2(floor(p.x/3.8),floor(p.y/H)); vec3 rh = hash32(rm+sd);
    vec3 room = mix(vec3(1.,.55,.22), vec3(1.,.72,.42), rh.y)*(rh.x < .42 ? .20+.30*rh.z : .02)*(.35+.9*exp(-sq((fy-.78)*2.2)))*(1.-.7*mid);
    vec2 g = p; int k = int(mod(sd,4.)); float F;                                           // the pattern that runs over the edges of the bars
    if (k == 0) { float X = p.x*.42, y = .5+.22*sin(X+t*.35)+.12*sin(X*2.3-t*.5); float hh = fract(p.y/18.3); F = 1.-smoothstep(.0,.10,abs(hh-y))+.35*(1.-smoothstep(y-.5,y,hh)); }      // a wave
    else if (k == 1) { vec2 q = vec2(floor(p.x/.96), floor(p.y/.96)); float h = hash12(q+sd), T = t*.22+h*6.; F = smoothstep(.55,.95,sin(T*2.)*.5+.5)*cov(fract(p.x/.96),.0,.88,pw.x)*cov(fract(p.y/.96),.0,.86,pw.y)*(.50+.95*fract(p.y/.96)); }      // blocks that come and go
    else if (k == 2) { float cx = floor(p.x/P), h = hash11(cx+sd); float y = fract(p.y/16.+t*(.05+.06*h)+h); F = pow(y,7.)*1.6; }                                                             // light falls like rain
    else { vec2 q = p/vec2(3.,1.5); float m = 0.; for (int j = 0; j < 2; j++) { vec2 z = q+vec2(float(j)*.5,float(j)*.5); z = vec2(fract(z.x)-.5, fract(z.y)); m = max(m, covP(length(z*vec2(2.,1.))+t*.03,.33,.0,.10,.03+pw.y)*step(length(z*vec2(2.,1.)),1.)); } F = m*.8; }        // fish-scale waves
    float ex = fract(p.x/P)*P-.0475, nr = 1.-smoothstep(.008,.040,pw.x), co = exp(-sq(ex/.013)), pr = mix(.92, .20+2.2*co*(.80+.20*cos(p.y*62.83)*(1.-smoothstep(.012,.035,pw.y))), nr);          // one line of small lamps down the middle of each bar, its light runs out over the wood
    float glass = 1.-saturate(bar+rl), gl = exp(-min(abs(ex),abs(P-ex))*9.); vec3 hot = mix(c, c+vec3(.30,.22,.12), co*nr);
    s.emissive = room*glass*.9*uLamp+hot*em*F*pr*bar*(1.-rl)*fl+c*em*F*gl*glass*.10*fl+c*em*.05*rl; s.albedo = mix(vec3(.010), vec3(.16,.085,.045)*(.7+.5*vnoise(vec2(p.x*30.,p.y*2.))), saturate(bar+rl)); s.rough = mix(.08,.5,saturate(bar+rl)); s.f0 = mix(.08,.04,bar); }
  else if (id == 6) { float n = 6., i = floor(vUv.x*n), f = fract(vUv.x*n), dg = floor(mod(uBlock/pow(10.,n-1.-i)+.0005,10.)); vec2 g = (vec2(f,vUv.y)-.5)/vec2(.74,.80)+.5, q = vec2((dg+mix(.06,.94,clamp(g.x,0.,1.)))/10., mix(.02,.98,clamp(g.y,0.,1.))); vec4 T = textureGrad(uSignTex, mix(uDigits.xy,uDigits.zw,q), gUx*vec2(n/10.*(uDigits.z-uDigits.x),0.)+vec2(0.,gUx.y*(uDigits.w-uDigits.y)), gUy*vec2(n/10.*(uDigits.z-uDigits.x),0.)+vec2(0.,gUy.y*(uDigits.w-uDigits.y)));
    float gap = cov(g.x,.0,1.,length(gUx)*n)*step(0.,g.y)*step(g.y,1.); s.emissive = (c*(T.r*.80+T.g*.5)+c*c*T.b*.05)*em*gap*(.85+.25*uBeat)+c*.012; s.rough = .2; }
  else if (id == 7) { vec2 p = vUv, q = p*vec2(1.,1.75); float up = cov(p.y,.40,.95,length(gUy)), sh = floor((p.y-.40)/.55*3.), fy = fract((p.y-.40)/.55*3.), ix = floor(p.x*7.), fx = fract(p.x*7.); vec3 h = hash32(vec2(ix+sd,sh)); float bt = cov(fx,.18,.82,length(gUx)*7.)*cov(fy,.16,.86-.18*step(.5,h.z),length(gUy)*5.5); vec3 lab = h.x < .3 ? vec3(.75,.06,.03) : h.x < .5 ? vec3(.05,.22,.12) : h.x < .7 ? vec3(.85,.55,.08) : h.x < .85 ? vec3(.10,.16,.40) : vec3(.75,.70,.6);
    vec3 E = mix(vec3(.95,.93,.86), lab*(.55+.6*step(.42,fy)*step(fy,.62)), bt)*up; E += vec3(1.,.15,.05)*step(.5,h.y)*cov(fy,.02,.09,.03)*cov(fx,.35,.65,.05)*up; E += c*.5*cov(p.y,.24,.34,.01)*cov(p.x,.12,.62,.02); s.emissive = E*em; s.albedo = c*.25; s.rough = .2; }
  else if (id == 9) { vec2 p = vUv; float H = 3.05, B = 3.9, D = 3.4; vec2 rm = floor(p/vec2(B,H)); vec3 rh = hash32(rm+sd*1.7), r2 = hash32(rm*3.1+sd+7.); vec3 T = normalize(vec3(Ng.z,0.,-Ng.x)); vec2 sl = vec2(-dot(V,T),-V.y)/max(nv,.10); float fy = p.y-rm.y*H, cz = sl.y > 1e-3 ? (H-.42-fy)/sl.y : sl.y < -1e-3 ? (.12-fy)/sl.y : 99.; bool wall = cz > D; float z = clamp(cz,.0,D); vec2 q = p+sl*z; float fw = px+.02;
    vec3 wc = rh.y < .86 ? mix(vec3(1.,.42,.13), vec3(1.,.60,.28), rh.z) : rh.y < .95 ? vec3(.10,.34,.50) : vec3(.62,.16,.30); float on = rh.x < .55 ? .55+.6*r2.x : .04; float lx = (rm.x+.3+.4*r2.y)*B; vec3 L = vec3(q.x-lx, q.y-rm.y*H-2.1, z-1.9); float lum = .16+1.5/(1.+dot(L,L)*1.1);
    vec3 E = wc*lum*.55; if (wall) { float sh = covP(q.y-rm.y*H,.52,.0,.05,fw)*step(q.y-rm.y*H,2.2), bk = step(.35,hash12(floor(q/vec2(.23,.52))+sd))*step(q.y-rm.y*H,2.1)*step(.4,r2.z); E *= mix(1., .45+.5*hash12(floor(q/vec2(.23,.52))), bk*saturate(1.-fw*3.))*(1.-.6*sh); } else E *= sl.y > 0. ? .75 : .32;
    vec2 g = p+sl*.9; vec2 lp = vec2(g.x-lx, g.y-rm.y*H-2.25); E += wc*vec3(1.,.8,.6)*(1.-smoothstep(.20,.26,length(lp*vec2(1.,1.25))))*2.2;                                           // paper lamp under the ceiling
    vec2 w = p+sl*.45; float ph = (rm.x+.2+.6*r2.z)*B; vec2 b = vec2(w.x-ph, w.y-rm.y*H); float man = max(1.-smoothstep(.10,.125,length(b-vec2(0.,1.52))), (1.-smoothstep(.17,.21,abs(b.x)-.05*(1.4-b.y)))*step(b.y,1.40)); E *= 1.-.92*man*step(.55,r2.x);
    float mu = max(covP(p.x,1.3,.0,.07,pw_(gUx.x,gUy.x)), covP(p.y,H,.0,.40,pw_(gUx.y,gUy.y))); s.emissive = E*on*em*uLamp*(1.-mu); s.albedo = mix(vec3(.004), vec3(.055,.045,.040), mu); s.rough = mix(.05,.45,mu); s.f0 = .055; }
  else { float r = 1.-vUv.y, ribs = mix(covP(vUv.x*24.,1.,.0,.10,length(gUx)*24.), .1, smoothstep(.2,.7,length(gUx)*24.)), bd = cov(r,.58,.72,length(gUy)); vec3 pc = mix(c, vec3(1.,.50,.18), bd*.7); s.emissive = pc*em*(.35+.75*exp(-sq((r-.35)*2.4)))*(1.-.6*ribs); s.albedo = pc*.35; s.trans = .4; s.transCol = pc; s.rough = .5; }
`;
export function ledMaterial(ctx) {
  return led ||= ctx.mats.make({ name: 'neon-led', side: THREE.DoubleSide, defines: { SURF_LITE: 1 }, uniforms: { uBeat, uBlock, uDigits: { value: new THREE.Vector4(...signUV('neon-digits')) } },
    fragmentPars: 'uniform float uBeat, uBlock; uniform vec4 uDigits;\n' + VEIL + PICTURES, surf: LED });
}

// --- glow in the damp air round lamps and signs ------------------------------------------------------------------------------------------------------
// [S, x, y, half width, half height, r, g, b (linear, already times its strength)]: one instanced draw call for the zone, once more in the water
const GLOW = [];
export function addGlow(S, x, y, w, h, col, p) { _c.set(col); GLOW.push([S, x, y, w, h, _c.r * p, _c.g * p, _c.b * p]); }
export function buildGlow(ctx) {
  const g = QUAD(), n = GLOW.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4); GLOW.sort((p, q) => p[0] - q[0]).forEach((q, i) => { a.set([q[1], q[2], q[0], q[3]], i * 4); b.set([q[5], q[6], q[7], q[4]], i * 4); });
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n; echo(g); GLOW.length = 0;
  const m = new THREE.ShaderMaterial({ name: 'neon-glow', glslVersion: THREE.GLSL3, ...BLEND, uniforms: { uLoop: ctx.G.uLoop, uLeg: ctx.G.uLeg, uFold: ctx.G.uFold, uTime: ctx.G.uTime },
    vertexShader: /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iP, iC; uniform float uTime; out vec2 vP; flat out vec3 vC;${VEIL}
      void main(){ float d = ringTo(iP.z,30.,gl_InstanceID%${ECHO}); vec3 c = vec3(iP.xy, cameraPosition.z-d); float k = smoothstep(2.,12.,d)*(1.-smoothstep(170.,250.,d)); vP = position.xy; k *= veil(c,.03); vC = iC.rgb*k; if (k <= 0.) { gl_Position = vec4(0.,0.,2.,1.); return; }
        vec3 e = c-cameraPosition; vec2 h = normalize(e.xz+vec2(1e-3,-1e-3)); vec3 R = vec3(-h.y,0.,h.x); vec3 w = c+R*position.x*iP.w+vec3(0.,1.,0.)*position.y*iC.w-normalize(e)*.5; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: /* glsl */`in vec2 vP; flat in vec3 vC; layout(location=0) out vec4 o; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; void main(){ o1 = o2 = vec4(0.); float r = dot(vP,vP), k = max(1.-r,0.); k = k*k*(.35+.65*k*k); o = vec4(vC*k, 0.); }` });
  const mk = () => { const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'neon-glow'; me.renderOrder = 2; return me; }; return mk;
}
