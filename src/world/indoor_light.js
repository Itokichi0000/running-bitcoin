// The lamps inside the closed buildings (INDOOR in config.js), evaluated per pixel by every surface shader in there (LAMPS in gfx/materials.js).
//   vec3 indoorLight(vec3 p, vec3 n, vec3 r, float rough, out vec3 spec)   irradiance / PI at p, and the light the lamps mirror towards r
// No loop over lamps: they hang in rows, so only the nearest one of each row counts, and it fades out half way to its neighbour.
//   mill  (mill.js)   big paper lanterns at |x| 8.8, y 11.3, left at S 806 + 20 n, right at S 816 + 20 n; the glow of the crafts at |x| 14.75, y 2.5, left at 810 + 40 n, right at 830 + 40 n, each bay as hot as its work (HEAT);
//                     the great windows behind the wheels at |x| 20.6, right at 810 + 40 n, left at 830 + 40 n: cool day against the fire, that is what models everything in here; sky through the openings of the roof (ROOF, per bay);
//                     fire light from below on the beams; the lamps of the galleries as a line; cold light out of the round door at S 940
//   vault (vault.js)  the row of high slit windows on both sides as two lines of cold light, white paper lamps on the quay (|x| 14.2, y 3.3, every 10 m from S 945), the evening through the gate at S 1060 as far as it is open
//   blow(rate, ph)  1 at the moment a hammer falls, fades within a beat: the light of forge and press flashes with every blow (uBlow: the clock of mill_kit.js)
//   sunHere(p, albedo)   called for every surface before it is lit: sets gSun (share of the sun) and gPen (least width of the edge of its shadows, m).
//     wood S 684 .. 798    the sun comes through boughs 15 m up: round flecks with soft rims that stir in the wind, instead of hard paper shapes
//     mill S 800 .. 940    dusty panes 15 m up: penumbra grows with the height of the opening, streaks of dirt, and the teeth and spokes of a turning gear wander over the roofs. Dark wood stays dark
export const GLSL_INDOOR = /* glsl */`
uniform vec2 uBlow;
float blow(float rate, float ph){ return exp(-fract(uBlow.x*rate+ph)/rate*4.6); }
// a gear in the plane S = c.x round (x, y) = c.yz, radius c.w: what it leaves of the sun at p
float gearShade(vec3 p, float S, vec4 c, float w, float n){
  float t = (c.x-S)/max(-uSunDir.z,.05); vec2 q = p.xy+uSunDir.xy*t-c.yz+1e-4; float r = length(q), R = c.w, so = .03+.012*max(t,0.); if (t < 0. || r > R+.7) return 1.;
  float a = atan(q.y,q.x)-w*uTime, sp = (.5-abs(fract(a*n*.15915494)-.5))*6.2831853/n*r, Ro = R+.09*sin(a*floor(R*8.));
  float rim = smoothstep(R*.80-so,R*.80+so,r)*(1.-smoothstep(Ro-so,Ro+so,r)), hub = 1.-smoothstep(R*.17-so,R*.17+so,r), arm = (1.-smoothstep(R*.05-so*.6,R*.05+so,sp))*step(r,R*.85); return 1.-.92*max(max(rim,hub),arm); }
void sunHere(vec3 p, vec3 alb){
  float F = ringFlow(p.z); if (F < 680. || F > 1060.) return; float S = ringS(p.z), wood = smoothstep(682.,692.,F)*(1.-smoothstep(794.,802.,F))*(1.-smoothstep(9.,15.,p.y)), hall = smoothstep(799.,804.,F)*(1.-smoothstep(1036.,1056.,F)), dk = mix(.50,1.,smoothstep(.015,.13,luma(alb)));
  if (wood > 0.) { vec2 q = p.xz+uSunDir.xz*((15.-p.y)/max(uSunDir.y,.3)); q += .10*vec2(sin(uTime*.9+q.y*.35), cos(uTime*.7+q.x*.4)); float a = vnoise(q*1.25)*.60+vnoise(q*3.0+7.)*.40; gSun = mix(gSun, (.07+.80*smoothstep(.36,.68,a))*mix(1.,dk,.6), wood); gPen = max(gPen, .16*wood); }
  if (hall > 0.) { vec2 q = p.xz+uSunDir.xz*((19.-p.y)/max(uSunDir.y,.3)); float d = .62+.55*vnoise(vec2(q.x*1.1,q.y*.35))*(.6+.8*vnoise(q*vec2(5.,1.3)+3.)), k = .52*dk*d; gPen = max(gPen, .0115*max(19.-p.y,0.)*hall);
    if (F > 804. && F < 940. && abs(p.x) < 13.) { vec4 g = S < 807. ? vec4(809.,2.7,13.2,1.6) : S < 832. ? vec4(821.5,8.2,14.5,1.7) : S < 880. ? vec4(866.,4.9,16.2,2.5) : vec4(907.,3.2,13.2,1.5); k *= gearShade(p, S, g, .5, 6.); if (S > 832. && S < 880.) k *= gearShade(p, S, vec4(866.,9.4,14.4,2.15), -.58, 6.); }
    gSun = mix(gSun, k, hall); } }
float gateOpen(){ return (.035+.965*smoothstep(962.,1024.,ringRel(cameraPosition.z,1050.)))*step(.0005,abs(cameraPosition.y-7.5)); }      // the same curve as in vault.js. The probe (it stands at y 7.5 exactly) is taken with the gate shut
void hallLamp(vec3 L, vec3 n, vec3 r, float a, float size, vec3 col, inout vec3 E, inout vec3 sp){ float d2 = dot(L,L), d = sqrt(d2); L /= max(d,.01); float k = 1./(d2+size); E += col*k*saturate(dot(n,L)*.82+.18); float w = a+size*.02/(1.+d*.2), c = saturate(dot(r,L)); sp += col*k*exp2(-(1.-c)*4./(w*w+.0025))/(w*2.+.12); }
const float HEAT[8] = float[8](1.55,1.6,.35,.15, 2.1,.95,1.25,.15);      // left 810 850 890 930, right 830 870 910 950
const float ROOF[9] = float[9](.0,.80,1.,1.,1.2,1.1,.75,.12,.0);         // S 790 (outside) .. 950
vec3 indoorLight(vec3 p, vec3 n, vec3 r, float rough, out vec3 spec){
  spec = vec3(0.); vec3 E = vec3(0.); float S = ringS(p.z), a = max(rough*rough,.03), cold = smoothstep(934.,943.,ringFlow(p.z));
  if (cold < 1.) { vec3 Em = vec3(.050,.049,.050)*(1.+.4*n.y), sm = vec3(0.), DAY = vec3(.56,.80,1.)*30.;
    float qb = clamp((S-790.)*.05,0.,7.99), rf = mix(ROOF[int(qb)],ROOF[min(int(qb)+1,8)],smoothstep(.2,.8,fract(qb))); Em += vec3(.50,.72,1.)*.17*rf*saturate(.45+.6*n.y)*smoothstep(-2.,14.,p.y+4.); vec3 PAPER = vec3(1.,.79,.56)*31., FIRE = vec3(1.,.40,.11)*17.;
    for (int i = 0; i < 2; i++) { float s = i == 0 ? -1. : 1., z = S-806.-(i == 0 ? 0. : 10.), dz = z-20.*floor(z/20.+.5), f = sq(1.-sq(dz*.1)); hallLamp(vec3(s*8.8-p.x, 11.3-p.y, dz), n, r, a, 2.2, PAPER*f, Em, sm);
      z = S-810.-(i == 0 ? 0. : 20.); dz = z-40.*floor(z/40.+.5); f = sq(saturate(1.-sq(dz/17.))); int hi = clamp(int(floor(z/40.+.5)),0,3)+4*i; float heat = HEAT[hi]*(hi == 0 || hi == 6 ? .55+1.5*blow(.5,0.)+.5*blow(2.,0.) : hi == 1 ? .60+2.4*blow(.25,0.) : hi == 4 ? .86+.28*vnoise(vec2(uTime*7.,3.)) : 1.); hallLamp(vec3(s*13.7-p.x, 2.8-p.y, sign(dz)*max(abs(dz)-3.4,0.)), n, r, a, 1.6, FIRE*f*heat, Em, sm);
      Em += vec3(1.,.40,.11)*.42*heat*f*saturate(.30-.70*n.y)*smoothstep(3.,9.,p.y)*exp(-abs(s*13.-p.x)*.10-max(p.y-9.,0.)*.09);
      z = S-830.+(i == 0 ? 0. : 20.); dz = z-40.*floor(z/40.+.5); f = sq(saturate(1.-sq(dz/18.)))*step(S,925.); hallLamp(vec3(s*20.9-p.x, 8.2-p.y, sign(dz)*max(abs(dz)-6.,0.)), n, r, a, 16., DAY*f, Em, sm);
      Em += vec3(1.,.90,.72)*.62*sq(saturate(1.-sq(dz/11.)))*step(S,925.)*smoothstep(8.6,10.6,s*p.x)*(1.-smoothstep(16.,18.,s*p.x))*saturate(dot(n,vec3(-s*.55,.60,.58))*.85+.15);      // what the roof opening over the canal throws on the wheel: it must never be a black disc
     
      vec3 L = vec3(s*16.6-p.x, 9.2-p.y, 0.); float d = length(L.xy)+.6; Em += vec3(1.,.55,.24)*.42/d*saturate(dot(n,L)/d*.75+.25); }
    Em += vec3(1.,.70,.42)*.075*smoothstep(11.5,19.,p.y)*(.7+.3*n.z);      // the roof gets back what the paper lanterns throw up: without it the gears and trusses drown
    Em += vec3(.36,.60,1.)*.55*exp(-max(940.-ringRel(p.z,939.),0.)*.11)*saturate(.35-.75*n.z); E += Em*(1.-cold); spec += sm*(1.-cold); }
  if (cold > 0.) { float gloom = max(1.-smoothstep(967.,981.,S), smoothstep(1016.,1038.,S)*(1.-ringOnce(p.z))), pool = .5+.5*cos((S-1005.)*.6283), win = mix(mix(.42,.34+1.35*pool*pool,smoothstep(994.,1003.,S)),.17,gloom); vec3 Ev = vec3(.062,.082,.114)*(1.+.35*n.y)*mix(vec3(1.),vec3(.42,.66,1.05),gloom), sv = vec3(0.);      // three beats: closed shutters and light only on the ground, the gold, then the day in pools between the piers
    for (int i = 0; i < 2; i++) { float s = i == 0 ? -1. : 1.; vec3 L = vec3(s*20.4-p.x, 14.2-p.y, 0.); float d = length(L.xy)+.8, z = S-945., dz = z-10.*floor(z*.1+.5); Ev += vec3(.50,.74,1.12)*3.4*win/d*saturate(dot(n,L)/d*.8+.2); vec3 Q = vec3(r.xy,0.); float c = saturate(dot(r.xy,L.xy)/d); sv += vec3(.50,.74,1.12)*1.6*win/d*exp2(-(1.-c)*4./(a*a+.02))/(a*2.+.2);
      hallLamp(vec3(s*14.2-p.x, 3.3-p.y, dz), n, r, a, .7, vec3(1.,.64,.30)*mix(6.5,12.5,gloom)*sq(1.-sq(dz*.2)), Ev, sv); }
    float ax = abs(p.x); Ev += vec3(1.,.66,.26)*mix(1.45,.85,gloom)*smoothstep(16.,17.5,ax)*(1.-smoothstep(11.,12.2,p.y))*(.55+.45*sin(S*.9+p.y*1.7+step(0.,p.x)*2.));      // lamps in the cells, gold gives it back
    Ev += vec3(.30,.72,1.)*2.6*exp(-length(vec3(p.x-13.6,p.y-3.2,max(abs(S-964.6)-2.4,0.)))*.42)*step(0.,p.x) + vec3(1.,.58,.17)*saturate(.62-.55*n.x+.18*n.y)*(2.3*exp(-length(vec3(p.x+16.2,(p.y-5.)*.5,max(abs(S-990.)-8.,0.)))*.28)+.62*exp(-length(vec2(max(p.x+15.,0.)*.55,max(abs(S-990.)-7.,0.)))*.13));      // the ice with the light inside, the wall of gold
    float zb = S-(S < 985. ? 975. : 995.); hallLamp(vec3((S < 985. ? clamp(p.x,-5.,5.) : 0.)-p.x, 13.2-p.y, zb), n, r, a, 3., vec3(1.,.60,.23)*(S < 985. ? 20. : 40.)*sq(saturate(1.-abs(zb)*(S < 985. ? .1 : .045))), Ev, sv);      // the lamps of the bridge; the block on its chains
    float g = gateOpen()*exp(-max(1060.-ringRel(p.z,1050.),0.)*.030); Ev += vec3(1.,.36,.10)*1.1*g*saturate(.25-.8*n.z)+vec3(1.,.52,.25)*1.5*g*g*saturate(.12+.75*n.z-.35*n.y)*exp(-max(p.y-3.,0.)*.055);      // ... and what the lit roofs and the water throw back on everything that faces him: the leaves of the gate would be black boards without it
    E += Ev*cold; spec += sv*cold; }
  return E; }
`;
