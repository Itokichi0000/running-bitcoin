// The lamps inside the closed buildings (INDOOR in config.js), evaluated per pixel by every surface shader in there (LAMPS in gfx/materials.js).
//   vec3 indoorLight(vec3 p, vec3 n, vec3 r, float rough, out vec3 spec)   irradiance / PI at p, and the light the lamps mirror towards r
// No loop over lamps: they hang in rows, so only the nearest one of each row counts, and it fades out half way to its neighbour.
//   mill  (mill.js)   big paper lanterns at |x| 8.8, y 11.3, left at S 806 + 20 n, right at S 816 + 20 n; the glow of the crafts at |x| 14.75, y 2.5, left at 810 + 40 n, right at 830 + 40 n, each bay as hot as its work (HEAT);
//                     the great windows behind the wheels at |x| 20.6, right at 810 + 40 n, left at 830 + 40 n: cool day against the fire, that is what models everything in here; sky through the openings of the roof (ROOF, per bay);
//                     fire light from below on the beams; the lamps of the galleries as a line; cold light out of the round door at S 940
//   vault (vault.js)  the row of high slit windows on both sides as two lines of cold light, white paper lamps on the quay (|x| 14.2, y 3.3, every 10 m from S 945), the evening through the gate at S 1060 as far as it is open
export const GLSL_INDOOR = /* glsl */`
float gateOpen(){ return (.035+.965*smoothstep(962.,1024.,mod(-cameraPosition.z,uLoop)))*step(.0005,abs(cameraPosition.y-7.5)); }      // the same curve as in vault.js. The probe (it stands at y 7.5 exactly) is taken with the gate shut
void hallLamp(vec3 L, vec3 n, vec3 r, float a, float size, vec3 col, inout vec3 E, inout vec3 sp){ float d2 = dot(L,L), d = sqrt(d2); L /= max(d,.01); float k = 1./(d2+size); E += col*k*saturate(dot(n,L)*.82+.18); float w = a+size*.02/(1.+d*.2), c = saturate(dot(r,L)); sp += col*k*exp2(-(1.-c)*4./(w*w+.0025))/(w*2.+.12); }
const float HEAT[8] = float[8](1.55,1.6,.35,.15, 2.1,.95,1.25,.15);      // left 810 850 890 930, right 830 870 910 950
const float ROOF[9] = float[9](.0,.80,1.,1.,1.2,1.1,.75,.12,.0);         // S 790 (outside) .. 950
vec3 indoorLight(vec3 p, vec3 n, vec3 r, float rough, out vec3 spec){
  spec = vec3(0.); vec3 E = vec3(0.); float S = mod(-p.z,uLoop), a = max(rough*rough,.03), cold = smoothstep(934.,943.,S);
  if (cold < 1.) { vec3 Em = vec3(.034,.030,.026)*(1.+.5*n.y), sm = vec3(0.), DAY = vec3(.56,.80,1.)*30.;
    float qb = clamp((S-790.)*.05,0.,7.99), rf = mix(ROOF[int(qb)],ROOF[min(int(qb)+1,8)],smoothstep(.2,.8,fract(qb))); Em += vec3(.50,.72,1.)*.17*rf*saturate(.45+.6*n.y)*smoothstep(-2.,14.,p.y+4.); vec3 PAPER = vec3(1.,.72,.43)*32., FIRE = vec3(1.,.40,.11)*17.;
    for (int i = 0; i < 2; i++) { float s = i == 0 ? -1. : 1., z = S-806.-(i == 0 ? 0. : 10.), dz = z-20.*floor(z/20.+.5), f = sq(1.-sq(dz*.1)); hallLamp(vec3(s*8.8-p.x, 11.3-p.y, dz), n, r, a, 2.2, PAPER*f, Em, sm);
      z = S-810.-(i == 0 ? 0. : 20.); dz = z-40.*floor(z/40.+.5); f = sq(saturate(1.-sq(dz/17.))); float heat = HEAT[clamp(int(floor(z/40.+.5)),0,3)+4*i]; hallLamp(vec3(s*13.7-p.x, 2.8-p.y, sign(dz)*max(abs(dz)-3.4,0.)), n, r, a, 1.6, FIRE*f*heat, Em, sm);
      Em += vec3(1.,.40,.11)*.42*heat*f*saturate(.30-.70*n.y)*smoothstep(3.,9.,p.y)*exp(-abs(s*13.-p.x)*.10-max(p.y-9.,0.)*.09);
      z = S-830.+(i == 0 ? 0. : 20.); dz = z-40.*floor(z/40.+.5); f = sq(saturate(1.-sq(dz/18.)))*step(S,925.); hallLamp(vec3(s*20.9-p.x, 8.2-p.y, sign(dz)*max(abs(dz)-6.,0.)), n, r, a, 16., DAY*f, Em, sm);
      Em += vec3(1.,.90,.72)*.62*sq(saturate(1.-sq(dz/11.)))*step(S,925.)*smoothstep(8.6,10.6,s*p.x)*(1.-smoothstep(16.,18.,s*p.x))*saturate(dot(n,vec3(-s*.55,.60,.58))*.85+.15);      // what the roof opening over the canal throws on the wheel: it must never be a black disc
     
      vec3 L = vec3(s*16.6-p.x, 9.2-p.y, 0.); float d = length(L.xy)+.6; Em += vec3(1.,.55,.24)*.42/d*saturate(dot(n,L)/d*.75+.25); }
    Em += vec3(1.,.70,.42)*.075*smoothstep(11.5,19.,p.y)*(.7+.3*n.z);      // the roof gets back what the paper lanterns throw up: without it the gears and trusses drown
    Em += vec3(.36,.60,1.)*.55*exp(-max(940.-S,0.)*.11)*saturate(.35-.75*n.z); E += Em*(1.-cold); spec += sm*(1.-cold); }
  if (cold > 0.) { vec3 Ev = vec3(.034,.046,.066)*(1.+.35*n.y), sv = vec3(0.);
    for (int i = 0; i < 2; i++) { float s = i == 0 ? -1. : 1.; vec3 L = vec3(s*20.4-p.x, 14.2-p.y, 0.); float d = length(L.xy)+.8, z = S-945., dz = z-10.*floor(z*.1+.5); Ev += vec3(.50,.74,1.12)*3.1/d*saturate(dot(n,L)/d*.8+.2)*(.86+.14*cos(S*1.2566)); vec3 Q = vec3(r.xy,0.); float c = saturate(dot(r.xy,L.xy)/d); sv += vec3(.50,.74,1.12)*1.5/d*exp2(-(1.-c)*4./(a*a+.02))/(a*2.+.2);
      hallLamp(vec3(s*14.2-p.x, 3.3-p.y, dz), n, r, a, .7, vec3(.86,.94,1.)*5.*sq(1.-sq(dz*.2)), Ev, sv); }
    float ax = abs(p.x); Ev += vec3(1.,.70,.30)*1.35*smoothstep(16.,17.5,ax)*(1.-smoothstep(11.,12.2,p.y))*(.55+.45*sin(S*.9+p.y*1.7+step(0.,p.x)*2.));      // lamps in the cells, gold gives it back
    Ev += vec3(.30,.72,1.)*2.6*exp(-length(vec3(p.x-13.6,p.y-3.2,max(abs(S-964.6)-2.4,0.)))*.42)*step(0.,p.x) + vec3(1.,.62,.20)*1.5*exp(-length(vec3(p.x+16.2,(p.y-5.)*.5,max(abs(S-990.)-8.,0.)))*.30)*saturate(.5-.5*n.x+.4);      // the ice with the light inside, the wall of gold
    float zb = S-(S < 985. ? 975. : 995.); hallLamp(vec3((S < 985. ? clamp(p.x,-5.,5.) : 0.)-p.x, 13.2-p.y, zb), n, r, a, 3., vec3(1.,.60,.23)*(S < 985. ? 20. : 40.)*sq(saturate(1.-abs(zb)*(S < 985. ? .1 : .045))), Ev, sv);      // the lamps of the bridge; the block on its chains
    float g = gateOpen()*exp(-max(1060.-S,0.)*.030); Ev += vec3(1.,.36,.10)*1.1*g*saturate(.25-.8*n.z); E += Ev*cold; spec += sv*cold; }
  return E; }
`;
