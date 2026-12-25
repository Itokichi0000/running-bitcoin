// ---------------------------------------------------------------------------
// Light of the city of tomorrow: the three materials of zone 'neon'.
//
// litMaterial(ctx)   the uber material plus the light of the street. The probe of a zone gives one light for 240 m; here every shop, lantern and sign adds its colour to a small map (S along the canal x four heights x two
//                    banks, addLight() while building, bake() at the end) and every wall, stone and plank reads it. So paving glows warm before a shop and a facade turns vermilion beside a red sign, for one texture read.
// ledMaterial(ctx)   everything that emits a picture. The kind stands in aMat.x (KIND below), aMat.y = strength, aMat.w = seed (picture, flicker), vertex colour = colour of the light.
//   TUBE         glass tube: white core, coloured rim. uv free
//   TUBE_SIGN    writing of neon_signs.js as glass tubes on a dark board. uv = atlas      BOX_SIGN  the same writing on a lit box; roughness code < 128: light writing on coloured glass, else ink on paper
//   SCREEN       giant scroll. uv 0..1, roughness code / 128 = width / height, seed % 8 = picture: 0 carp climbs a fall | 1 cranes before the moon | 2 dragon of blocks | 3 waves
//   LANTERN      paper lantern of some metres with the same pictures in ink. uv 0..1 round and up
//   LATTICE      wooden bars whose edges are lit, behind them rooms. uv in metres, seed picks the pattern
//   ROOMS        glass front with warm rooms behind it (floor, ceiling, back wall, somebody at the window). uv in metres, seed decides who is at home
//   COUNTER      number of the newest block in brush numerals, six cells. uv 0..1      VENDING  front of a vending machine. uv 0..1      UMBRELLA  oiled paper lit from below. uv.y 0 rim .. 1 top
// Nothing here is allocated per frame. uBeat: 0..1, fades after every beat of the music (some signs breathe with it).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { signUV } from './signs.js';
import { QUAD, BLEND } from './canal_spray.js';

export const KIND = { TUBE: 0, TUBE_SIGN: 1, BOX_SIGN: 2, SCREEN: 3, LANTERN: 4, LATTICE: 5, COUNTER: 6, VENDING: 7, UMBRELLA: 8, ROOMS: 9 };
export const uBeat = { value: 0 }, uBlock = { value: 981000 };

// --- light map of the street -----------------------------------------------------------------------------------------------------------------
const S0 = 1796, W = 256, ROWS = 8, YS = [1.6, 7, 13, 22], ACC = new Float32Array(W * ROWS * 3), _c = new THREE.Color();
// S place on the ring, x and y as in the world, p strength, r reach in metres
export function addLight(S, x, y, col, p, r = 3.5) {
  _c.set(col); const o = x < 0 ? 0 : 4, a = Math.max(0, Math.floor(S - S0 - r * 2.4)), b = Math.min(W - 1, Math.ceil(S - S0 + r * 2.4));
  for (let j = 0; j < 4; j++) { const v = p * Math.exp(-(((YS[j] - y) / (r + 1.2 + j * .8)) ** 2)); if (v < .004) continue; for (let i = a; i <= b; i++) { const k = v * Math.exp(-(((i + S0 + .5 - S) / r) ** 2)), q = ((o + j) * W + i) * 3; ACC[q] += _c.r * k; ACC[q + 1] += _c.g * k; ACC[q + 2] += _c.b * k; } }
}
const tex = new THREE.DataTexture(new Uint16Array(W * ROWS * 4), W, ROWS, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
export function bake() { const d = tex.image.data, H = THREE.DataUtils.toHalfFloat, soft = v => 2.6 * (1 - Math.exp(-v / 2.6)); for (let i = 0; i < W * ROWS; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = H(soft(ACC[i * 3 + c])); d[i * 4 + 3] = H(1); } ACC.fill(0); tex.needsUpdate = true; }
export const GLSL_STREET = /* glsl */`uniform sampler2D uStreet;
vec3 street(vec3 p, vec3 N){ float u = (mod(-p.z,uLoop)-${S0}.)/${W}.; if (u <= 0. || u >= 1.) return vec3(0.); float y = p.y, t = y < 7. ? (y-1.6)/5.4 : y < 13. ? 1.+(y-7.)/6. : 2.+(y-13.)/9., ax = abs(p.x), sd = p.x < 0. ? -1. : 1.;
  vec3 E = textureLod(uStreet, vec2(u, ((sd < 0. ? 0. : 4.)+.5+clamp(t,0.,3.))/8.), 0.).rgb*exp(-max(y-24.,0.)*.12);
  float w = .26+.74*max(dot(N, normalize(vec3(-sd*.52,.42,.46))),0.);                       // the lamps hang in front of the houses, over the quay
  return E*w*mix(.30,1.,smoothstep(8.,13.,ax))*exp(-max(ax-19.,0.)*.16)*smoothstep(-.5,1.2,y); }
`;
let lit = null, led = null;
export function litMaterial(ctx) {
  if (lit) return lit; const m = ctx.mats.surface, at = '  float amb, refl;', fs = m.fragmentShader; if (!fs.includes(at) || !fs.includes('void main(){')) return lit = m;      // materials.js has changed: the zone still stands, only without its street light
  const n = new THREE.ShaderMaterial({ name: 'surface-street', glslVersion: THREE.GLSL3, side: m.side, defines: { ...m.defines }, uniforms: { ...m.uniforms, uStreet: { value: tex } }, vertexShader: m.vertexShader,
    fragmentShader: fs.replace(/void main\(\)\{(?=\s*Surf s)/, GLSL_STREET + 'void main(){').replace(at, '  if (vMat.x < 39.5 || vMat.x > 45.5) s.emissive += s.albedo*(1.-s.metal*.75)*street(vWPos, s.N)*mix(s.ao,1.,.25);\n' + at) });
  if (!n.fragmentShader.includes('vec3 street(')) return lit = m; return lit = n;
}

// --- everything that emits ---------------------------------------------------------------------------------------------------------------------
// The four pictures. P: x from -a/2 to a/2, y 0..1 (up). Returns ink, vermilion, gold, wash (pale middle tone), each 0..1
const PICTURES = /* glsl */`
float pw_(float a, float b){ return length(vec2(a,b)); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p-a, d = b-a; return length(q-d*clamp(dot(q,d)/max(dot(d,d),1e-6),0.,1.)); }
float band(float d, float w, float e){ return 1.-smoothstep(w-e,w+e,d); }
vec4 carp(vec2 P, float a, float t, float e){
  float fall = vnoise(vec2(P.x*26.,P.y*2.2+t*1.1))*vnoise(vec2(P.x*61.+7.,P.y*3.1+t*1.6)), ink = 0., red = 0., gold = 0., wash = smoothstep(.30,.62,fall)*.75;
  for (int i = 0; i < 2; i++) { float f = float(i), sc = i == 0 ? 1. : .62; vec2 c = i == 0 ? vec2(-.03+.03*sin(t*.31), .60+.035*sin(t*.23)) : vec2(.10-.04*sin(t*.27), .22+.03*sin(t*.4+2.));
    vec2 q = (P-c)/sc; float an = .20*sin(t*.37+f*2.)+(i == 0 ? .28 : -.32), cs = cos(an), sn = sin(an); q = vec2(cs*q.x+sn*q.y, -sn*q.x+cs*q.y);     // head up
    float s = .24-q.y, k = saturate(s/.52), sway = .055*k*k*2.*sin(s*9.-t*2.6+f)+.028*sin(s*6.-t*2.6+f); q.x -= sway; float w = .082*pow(max(sin(min(k*1.12+.10,1.)*3.1416),0.),.62)*(1.-.35*k), body = band(abs(q.x),w,e+.003)*step(0.,s)*step(s,.47);
    float tail = band(abs(abs(q.x)-(s-.44)*.42),.020+.10*(s-.44),e+.006)*smoothstep(.42,.46,s)*(1.-smoothstep(.56,.62,s+.05*vnoise(q*60.)));
    vec2 fq = vec2(abs(q.x)-w*.9, s-.135); float fin = band(length(fq*vec2(1.,1.5)-vec2(.045,.045)),.052,e+.004)*step(0.,fq.x)*(1.-body);
    float pat = smoothstep(.42,.52,vnoise(vec2(q.x*13.+f*9.,s*9.+3.+f*5.))+.10*(1.-k)), sca = abs(fract((s+abs(q.x)*.5)*30.)-.5)*2., edge = body*smoothstep(w-.012,w-.002,abs(q.x));
    float eye = band(length(vec2(abs(q.x)-.036,s-.060)),.0085,e+.002), all_ = max(body,max(tail,fin)); ink *= 1.-all_; red *= 1.-all_; wash *= 1.-all_; red += body*pat+tail*.75*step(.35,vnoise(vec2(q.x*70.,s*8.))); ink = max(ink, max(edge,max(eye, body*(1.-pat)*.0+body*smoothstep(.80,.98,sca)*.35*smoothstep(.06,.12,s)))); ink = max(ink, fin*smoothstep(.5,.8,abs(fract(atan(fq.x,fq.y)*5.)-.5)*2.)*.6);
    vec2 bq = vec2(abs(q.x), s); ink = max(ink, band(seg(bq,vec2(.020,.012),vec2(.052,-.012)),.0030,e+.001)); }
  float sp = vnoise(P*vec2(44.,40.)+vec2(0.,t*2.)); wash = max(wash, (1.-smoothstep(.0,.10,P.y))*smoothstep(.4,.7,sp)); return vec4(ink,red,gold,wash); }
float crane(vec2 q, float ph, float e, out float white){                                    // flies to the left; returns the ink
  float fl = sin(ph), n = 0.; vec2 b = q; white = band(length(b*vec2(.42,1.)),.030,e); vec2 p1 = vec2(-.055,.004), p2 = vec2(-.135,.018+.004*fl); white = max(white, band(seg(q,vec2(-.04,.0),p1),.011,e)); n = max(n, band(seg(q,p1,p2),.0070,e)); n = max(n, band(seg(q,p2,p2+vec2(-.030,-.004)),.0030,e)); n = max(n, band(seg(q,vec2(.05,-.004),vec2(.165,-.016-.01*fl)),.0032,e));
  for (int i = 0; i < 2; i++) { float s = i == 0 ? 1. : -1.; vec2 r = vec2(-.012,.012), m = r+vec2(.018+.02*s,(.085+.055*fl)*(s > 0. ? 1. : .72)), tip = m+vec2(.075+.03*s,(.045+.105*fl)*(s > 0. ? 1. : .8)); float d1 = seg(q,r,m), d2 = seg(q,m,tip), w = band(min(d1-.020,d2-.014*saturate(1.2-length(q-m)*4.)),.0045,e); white = max(white,w); float fe = band(min(seg(q,m+vec2(.012,.002),tip),seg(q,m+vec2(.02,-.012),tip+vec2(.022,-.030))),.0062,e); n = max(n, fe); }
  return n; }
vec4 cranes(vec2 P, float a, float t, float e){
  vec2 mc = vec2(a*.10,.70); float md = length(P-mc), moon = band(md,.155,e+.002); vec4 r = vec4(0.); r.z = moon*(.80+.2*vnoise(P*22.)); r.w = smoothstep(.46,.72,fbm(vec2(P.x*2.2+t*.012,P.y*7.)))*(1.-smoothstep(.35,1.,P.y))*.8;
  for (int i = 0; i < 4; i++) { float f = float(i), sc = 1.35-.24*f, x = a*.9-mod(t*(.032+.004*f)+f*.47*a, a*1.8), y = .80-.155*f+.02*sin(t*.4+f*2.); float wh, k = crane((P-vec2(x,y))/sc, t*2.1+f*1.9, e/sc+.0012, wh); r = mix(r, vec4(0.), wh); r.x = max(r.x*(1.-wh), k); vec2 hd = (P-vec2(x,y))/sc-vec2(-.138,.024); r.y = max(r.y, band(length(hd),.0075,e)*(1.-.0*k)); }
  for (int i = 0; i < 3; i++) { float f = float(i), h = .17-.05*f, y = h+.05*vnoise(vec2(P.x*4.+f*9.,f))+.02*vnoise(vec2(P.x*17.,f+3.)); float m = 1.-smoothstep(y-e,y+e+.004,P.y); r = mix(r, vec4(.25+.33*f,0.,0.,.6)*(.55+.45*smoothstep(0.,y,P.y)), m); }      // hills in layers of ink
  return r; }
vec2 way(float s, float t, float a){ return vec2(a*.33*sin(s*2.1+t*.30)+a*.06*sin(s*5.3-t*.2), .52+.40*sin(s*1.27+t*.21+.6)); }
vec4 dragon(vec2 P, float a, float t, float e){
  vec4 r = vec4(0.); vec2 q = P*vec2(3.,5.5)+vec2(t*.05,0.); float c1 = fbm(q), sw = abs(fract(c1*5.)-.5)*2.; r.w = smoothstep(.45,.70,c1)*.8; r.x = smoothstep(.80,.96,sw)*smoothstep(.40,.60,c1)*.45;
  for (int i = 27; i >= 0; i--) { float s = -float(i)*.105; vec2 c = way(s,t,a), d = way(s+.02,t,a)-c; float l = length(d); d = l > 1e-5 ? d/l : vec2(1.,0.); vec2 o = P-c; float k = 1.-float(i)/28.; if (dot(o,o) > .02) continue; o = vec2(dot(o,d), dot(o,vec2(-d.y,d.x))); float hw = mix(.014,.044,pow(k,.7)), b = max(abs(o.x)/.92,abs(o.y))-hw;
    float m = band(b,0.,e+.0015), rim = m*smoothstep(-.0105,-.0065,b), fin = band(max(abs(o.x+.006)-.012*(1.-saturate((o.y-hw)/.028)),abs(o.y-hw-.012)-.014),0.,e+.001); r = mix(r, vec4(0.), m); r.z = max(r.z*(1.-m), max(rim, m*(.22+.30*step(.5,fract(float(i)*.5))))); r.y = max(r.y*(1.-m), fin);
    if (i == 0) { vec2 h = o-vec2(.045,0.); float he = max(abs(h.x)*.62,abs(h.y))-.046, hm = band(he,0.,e+.0015); r = mix(r, vec4(0.), hm); r.z = max(r.z, hm*(.45+.55*smoothstep(-.013,-.008,he))); float up = band(seg(h,vec2(-.02,.045),vec2(-.10,.105)),.0065,e)+band(seg(h,vec2(-.07,.085),vec2(-.075,.125)),.005,e); r.z = max(r.z, saturate(up)); r.y = max(r.y, band(length(h-vec2(.028,.018)),.0105,e)); r.x = max(r.x, band(abs(h.y+.018)*1.,.0035,e)*step(.0,h.x)*hm); float wh = band(abs(h.y-.02-.035*sin(h.x*26.-t*3.)*smoothstep(.05,.2,h.x)),.0035,e)*step(.05,h.x)*step(h.x,.20); r.y = max(r.y, wh); } }
  return r; }
vec4 waves(vec2 P, float a, float t, float e){
  vec4 r = vec4(0.); float md = length(P-vec2(-a*.14,.80)); r.z = band(md,.105,e+.002)*(1.-.85*band(abs(md-.086),.004,e)); r.w = .30*smoothstep(.5,.75,fbm(vec2(P.x*3.-t*.02,P.y*9.)))*step(.5,P.y);
  for (int j = 0; j < 7; j++) { float f = float(j), sp = .055+.022*f, L = .30+.055*f, x = P.x+t*sp*(mod(f,2.) < .5 ? 1. : .72)+f*.37, base = .60-f*.093+.018*sin(t*.5+f*1.7), u = x/L, id = floor(u), k = fract(u), h = (.055+.017*f)*(.75+.5*hash11(id+f*7.)); 
    float pr = pow(max(1.-abs(k*2.-1.),0.),1.55), y = base+h*pr; float d = P.y-y-(vnoise(vec2(x*42.,f+t*.8))-.5)*.016*(.3+pr), m = band(d,0.,e+.002); r = mix(r, vec4(0.,0.,0.,.18+.05*f), m);       // body of the wave covers what is behind it
    float foam = band(abs(d+.006),.0065+.010*pr*vnoise(vec2(x*60.,t*1.3+f)),e+.001), dr = band(length(vec2(fract(x*26.)-.5,(P.y-y-.012-.03*hash11(floor(x*26.)+f))*26.)),.22,.1)*step(.55,hash11(floor(x*26.)*1.7+f))*pr; float li = band(abs(fract((P.y-base)/max(h,.01)*3.2-pr*2.6)-.5),.13,.10+e*20.)*m*step(d,-.012)*smoothstep(-.13,-.01,d); r.x = max(r.x, max(foam, max(dr*.9, li*.62))); }
  return r; }
vec4 picture(int k, vec2 P, float a, float t, float e){ return k == 0 ? carp(P,a,t,e) : k == 1 ? cranes(P,a,t,e) : k == 2 ? dragon(P,a,t,e) : waves(P,a,t,e); }
`;
const LED = /* glsl */`
  int id = int(vMat.x+.5); float em = vMat.y/255.; em = em*em*60.; vec3 c = vCol.rgb; float sd = floor(vSeed*255.+.5), nv = saturate(dot(Ng,V)), px = length(gPx)+length(gPy), t = uTime;
  // one sign in nine has a tired tube, one in five breathes with the drum
  float hs = hash11(sd*3.1+.7), fl = 1.; if (hs < .11) { float n = hash11(floor(t*11.)+sd*7.); fl = n < .10 ? .25 : n < .16 ? .7 : 1.; fl *= .93+.07*sin(t*73.); } else if (hs > .80) fl = .72+.42*uBeat;
  s.albedo = vec3(.012); s.rough = .35; s.f0 = .04;
  if (id == 0) { s.emissive = mix(c, vec3(1.,.80,.58)*max(max(c.r,c.g),c.b), .30*smoothstep(.6,1.,nv))*em*fl*(.55+.35*nv); s.albedo = c*.3; }
  else if (id == 1) { vec4 T = textureGrad(uSignTex, vUv, gUx, gUy); float line = T.g, fill = T.r, halo = T.b; vec3 hot = mix(c, vec3(1.,.86,.68)*max(max(c.r,c.g),c.b), .42*smoothstep(.6,1.,line)); s.emissive = (hot*line*1.35+c*fill*.20+c*c*halo*.15)*em*fl; s.albedo = mix(vec3(.030,.024,.022), c*.12, fill); s.rough = .42; }
  else if (id == 2) { vec4 T = textureGrad(uSignTex, vUv, gUx, gUy); bool dark = vMat.z > 127.; float ed = .82+.18*T.b; if (dark) { s.emissive = c*em*(1.-.965*T.r)*ed*fl; s.albedo = vec3(.5)*(1.-T.r); } else { s.emissive = mix(c, vec3(1.,.95,.86)*max(max(c.r,c.g),c.b)*1.5, T.r)*em*ed*fl; s.albedo = c*.4; } s.rough = .25; }
  else if (id == 3 || id == 4) {
    float a = id == 3 ? vMat.z/128. : .92, rows = id == 3 ? 150. : 90.; vec2 u = vUv; int k = int(mod(sd,8.)+.5); float pw = length(gUy)+length(gUx), cell = 1./rows, lod = smoothstep(.35,1.1,pw*rows);     // LEDs dissolve before they get smaller than a pixel
    float lt = id == 4 ? uTime*.8+sd : uTime; vec2 P; float side = 1.;
    if (id == 3) P = vec2((u.x-.5)*a, u.y); else { float r = u.x*2.+.25+uTime*.012; P = vec2((fract(r)-.5)*a, u.y*1.06-.03); side = 1.-smoothstep(.40,.5,abs(fract(r)-.5)); }
    if (id == 3) { vec2 g = (floor(P*rows)+.5)*cell; P = mix(g, P, lod); }
    float e = max(pw*.75, id == 3 ? cell*.45 : .003); vec4 I = picture(k, P, a, lt, e); I = clamp(I,0.,1.); vec3 E;
    if (id == 4) { float y = u.y, core = .42+.80*pow(nv,1.7)*exp(-sq((y-.42)*1.9)), rb = mix(covP(y,1./26.,.0,.009,length(gUy)), .23, smoothstep(.01,.03,length(gUy))); I *= side; vec3 paper = mix(vec3(1.,.20,.030), vec3(1.,.39,.095), saturate(core*.9-.1))*c; E = paper*(1.-.55*I.w*.5)*(1.-.93*I.x); E = mix(E, vec3(1.,.09,.025)*1.05, I.y*.9); E = mix(E, vec3(1.,.50,.08)*1.25, I.z*.8); E *= core*(1.-.30*rb)*em*(.95+.05*sin(t*3.+sd)); s.albedo = vec3(.42,.34,.24)*(1.-.8*I.x); s.rough = .7; float cap = 1.-cov(y,.045,.955,length(gUy)); E *= 1.-cap; s.albedo = mix(s.albedo, vec3(.02,.013,.01), cap); }
    else { bool pap = k < 2; float br = .86+.14*vnoise(P*3.+t*.1);
      if (pap) { vec2 lf = vec2((u.x-.5)*a,u.y)*13.; float seam = max(covP(lf.x,1.,.0,.035,pw*13.),covP(lf.y,1.,.0,.035,pw*13.)); vec3 bg = mix(vec3(1.,.40,.085), vec3(1.,.55,.17), smoothstep(.0,.9,u.y))*br*(.82+.30*hash12(floor(lf)))*(1.+.35*seam);      // squares of gold leaf, brighter where two of them overlap
        E = mix(bg, k == 0 ? vec3(.10,.17,.24) : vec3(.50,.17,.035), I.w*.60); E = mix(E, vec3(1.25,.72,.26), I.z); E = mix(E, vec3(1.,.055,.012), I.y); E = mix(E, vec3(.010,.010,.016), I.x); E *= .62; }
      else { vec3 bg = mix(vec3(.002,.005,.016), vec3(.006,.014,.040), u.y)*br; E = mix(bg, k == 3 ? vec3(.006,.045,.13) : vec3(.022,.016,.045), I.w); E += (k == 3 ? vec3(.50,.74,.95) : vec3(.34,.24,.42))*I.x; E = mix(E, vec3(1.,.42,.06)*.75, I.z); E = mix(E, vec3(1.,.07,.015), I.y); }
      vec2 f = abs(fract(vec2((u.x-.5)*a,u.y)*rows)-.5); float dot_ = mix(1.55*(1.-smoothstep(.26,.46,max(f.x,f.y))), .82, lod); float roll = .93+.07*smoothstep(.0,.05,abs(fract(u.y*.5-t*.07)-.5)-.02); vec2 b = vec2(min(u.x,1.-u.x)*a, min(u.y,1.-u.y)); float bd = smoothstep(.012,.020,min(b.x,b.y)); s.emissive = E*c*em*dot_*roll*bd; E = s.emissive; s.rough = .62; s.f0 = .02; }
    s.emissive = E; }
  else if (id == 5) { vec2 p = vUv, pw = vec2(length(vec2(gUx.x,gUy.x)), length(vec2(gUx.y,gUy.y))); float P = .24, bar = covP(p.x,P,.0,.095,pw.x), H = 3.05, fy = fract(p.y/H), rl = covP(p.y,H,.0,.34,pw.y), mid = covP(p.y+.4,H,1.9,1.98,pw.y); vec2 rm = vec2(floor(p.x/3.8),floor(p.y/H)); vec3 rh = hash32(rm+sd);
    vec3 room = mix(vec3(1.,.55,.22), vec3(1.,.72,.42), rh.y)*(rh.x < .42 ? .20+.30*rh.z : .02)*(.35+.9*exp(-sq((fy-.78)*2.2)))*(1.-.7*mid);
    vec2 g = p; int k = int(mod(sd,4.)); float F;                                           // the pattern that runs over the edges of the bars
    if (k == 0) { float X = p.x*.42, y = .5+.22*sin(X+t*.35)+.12*sin(X*2.3-t*.5); float hh = fract(p.y/18.3); F = 1.-smoothstep(.0,.10,abs(hh-y))+.35*(1.-smoothstep(y-.5,y,hh)); }      // a wave
    else if (k == 1) { vec2 q = vec2(floor(p.x/.96), floor(p.y/.96)); float h = hash12(q+sd), T = t*.22+h*6.; F = smoothstep(.55,.95,sin(T*2.)*.5+.5)*cov(fract(p.x/.96),.0,.88,pw.x)*cov(fract(p.y/.96),.0,.86,pw.y); }      // blocks that come and go
    else if (k == 2) { float cx = floor(p.x/P), h = hash11(cx+sd); float y = fract(p.y/16.+t*(.05+.06*h)+h); F = pow(y,7.)*1.6; }                                                             // light falls like rain
    else { vec2 q = p/vec2(3.,1.5); float m = 0.; for (int j = 0; j < 2; j++) { vec2 z = q+vec2(float(j)*.5,float(j)*.5); z = vec2(fract(z.x)-.5, fract(z.y)); m = max(m, covP(length(z*vec2(2.,1.))+t*.03,.33,.0,.10,.03+pw.y)*step(length(z*vec2(2.,1.)),1.)); } F = m*.8; }        // fish-scale waves
    float glass = 1.-saturate(bar+rl); s.emissive = room*glass*.9*uLamp+c*em*F*bar*(1.-rl)*fl+c*em*.05*rl; s.albedo = mix(vec3(.010), vec3(.16,.085,.045)*(.7+.5*vnoise(vec2(p.x*30.,p.y*2.))), saturate(bar+rl)); s.rough = mix(.08,.5,saturate(bar+rl)); s.f0 = mix(.08,.04,bar); }
  else if (id == 6) { float n = 6., i = floor(vUv.x*n), f = fract(vUv.x*n), dg = floor(mod(uBlock/pow(10.,n-1.-i)+.0005,10.)); vec2 q = vec2((dg+mix(.08,.92,f))/10., mix(.02,.98,vUv.y)); vec4 T = textureGrad(uSignTex, mix(uDigits.xy,uDigits.zw,q), gUx*vec2(n/10.*(uDigits.z-uDigits.x),0.)+vec2(0.,gUx.y*(uDigits.w-uDigits.y)), gUy*vec2(n/10.*(uDigits.z-uDigits.x),0.)+vec2(0.,gUy.y*(uDigits.w-uDigits.y)));
    float gap = cov(f,.05,.95,length(gUx)*n); s.emissive = (c*(T.r*.80+T.g*.5)+c*c*T.b*.05)*em*gap*(.85+.25*uBeat)+c*.012; s.rough = .2; }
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
    fragmentPars: 'uniform float uBeat, uBlock; uniform vec4 uDigits;\n' + PICTURES, surf: LED });
}

// --- glow in the damp air round lamps and signs ------------------------------------------------------------------------------------------------------
// [S, x, y, half width, half height, r, g, b (linear, already times its strength)]: one instanced draw call for the zone, once more in the water
const GLOW = [];
export function addGlow(S, x, y, w, h, col, p) { _c.set(col); GLOW.push([S, x, y, w, h, _c.r * p, _c.g * p, _c.b * p]); }
export function buildGlow(ctx) {
  const g = QUAD(), n = GLOW.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4); GLOW.sort((p, q) => p[0] - q[0]).forEach((q, i) => { a.set([q[1], q[2], q[0], q[3]], i * 4); b.set([q[5], q[6], q[7], q[4]], i * 4); });
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n; GLOW.length = 0;
  const m = new THREE.ShaderMaterial({ name: 'neon-glow', glslVersion: THREE.GLSL3, ...BLEND, uniforms: { uLoop: ctx.G.uLoop, uTime: ctx.G.uTime },
    vertexShader: /* glsl */`in vec4 iP, iC; uniform float uLoop, uTime; out vec2 vP; flat out vec3 vC;
      void main(){ float d = mod(iP.z+cameraPosition.z+30.,uLoop)-30.; vec3 c = vec3(iP.xy, cameraPosition.z-d); float k = smoothstep(2.,12.,d)*(1.-smoothstep(170.,250.,d)); vP = position.xy; vC = iC.rgb*k; if (k <= 0.) { gl_Position = vec4(0.,0.,2.,1.); return; }
        vec3 e = c-cameraPosition; vec2 h = normalize(e.xz+vec2(1e-3,-1e-3)); vec3 R = vec3(-h.y,0.,h.x); vec3 w = c+R*position.x*iP.w+vec3(0.,1.,0.)*position.y*iC.w-normalize(e)*.5; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: /* glsl */`in vec2 vP; flat in vec3 vC; layout(location=0) out vec4 o; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; void main(){ o1 = o2 = vec4(0.); float r = dot(vP,vP), k = max(1.-r,0.); k = k*k*(.35+.65*k*k); o = vec4(vC*k, 0.); }` });
  const mk = () => { const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'neon-glow'; me.renderOrder = 2; return me; }; return mk;
}
