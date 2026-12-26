// ---------------------------------------------------------------------------
// GLSL for everything that is more than a baked tile: the special surface ids (>= 40: paper windows, lattices with rooms behind, open shops, boat cabins, lanterns,
// glass, clear coat, leaves, people) and what season and place do to every surface (snow, moss, wet stone: settle()).  Owner: "surfaces" module.
//
// This chunk is pasted into every surface shader right after surfLib()/tbn() (materials.js). It also swaps two of them by macro:
//   surfLib  -> surfLibX  : same signature; one extra fetch adds 21 m scale variation (blotches, rain streaks, roughness) so that tiles never
//                           read as tiles, and keeps wood / mud / bare metal under chipped paint out of the vertex-colour tint. Call it as before,
//                           with uvs in metres, then  s.albedo *= vCol.rgb.
//   surfInit -> surfInitX : takes the screen derivatives of vUv / vWPos once, in straight-line code at the top of main().
// Materials that never show windows / shops / cabins can set  defines: { SURF_LITE: 1 }  to compile much faster.
// Procedural lines are box filtered (cov / covP), random per-cell values fade to their mean before a cell gets smaller than ~2 pixels.
// All light behind paper and in rooms is multiplied by uLamp (0..1, the light of the day: G.uLamp).
//
// SEASON AND WET BY PLACE: settle(s, id, Ng, gain, own) runs in every "surface" material after the library read; nothing has to be modelled or switched on:
//   snow in the castle zone (S 1500..1800, soft borders of 28 m), moss at the gates (S 684..796), wet stone in the city (S 1807..2032), and everywhere a dark wet foot with algae
//   on what stands in the water (y < .6; not beside the aqueduct). It lies on what looks up (normal), so roofs, ledges, beams and branches get it and walls only a dusting.
//   Shelter: ao of the vertex colour. Below .50 nothing settles, above .86 all of it: give undersides, floors under eaves and rooms ao <= .5 and roofs ao 1.
//   Off or weaker: material defines PLACE 'snow,moss,wet,0.' as floats (mats.make({ defines: { PLACE: '0.,0.,1.,0.' } })), OWN_SPACE 'true' = pattern sticks to the object (things that move).
//   surface / surface2: all at full strength. boat / instVel / surfaceMoving: snow .34, no moss, wet. Skipped indoors (S 800..1060). mats.make shaders may call settle() themselves.
//
// How the special ids are used (uv 0..1 over the opening unless noted, .seed(n) picks everything that varies):
//   SHOJI, LATTICE : tint = colour of the wood. emit 0: the seed decides whether it is lit (about two of three); emit e > 0: always lit, 3 = normal strength; rough < -.4: always dark
//                    One uv 0..1 = one ROOM: a lamp every 2.3 m, at most one person, leaves of .9 m by itself. Leaves modelled one by one share the uv of their row (WA.shoji), or the same person stands behind each of them.
//                    About every second house has glass in front of the paper (coat): it mirrors the street and the lamps. Not in the tiers with small arrays (low, mobile)
//   SHOP           : tint = colour of the light (e.g. #ffd9a0). emit 0 = normal strength, else e / 3
//   CABIN          : u in metres along the hull, v 0..1. tint = colour of the light, emit = strength (3 normal). A tint darker than any lamp is the wood of the hull: then the light is that of a lamp (the boats hand in their wood, and their windows were brown panels)
//   LANTERN        : u 0..1 round, v 0..1 up. tint = paper, emit = strength (4..8)
//   OFFICE_WINDOW  : tint = frame. emit as SHOJI.   CURTAIN_WALL: uv in metres, tint = glass
// ---------------------------------------------------------------------------
export const SPECIAL_PARS = /* glsl */`
#ifndef SURF_BIAS
// Owner of this define: resolve (gfx/pipeline.js). The temporal filter puts 16 to 32 jittered frames together to one picture of the size of the canvas, so a texture is read as finely as the CANVAS can show it: log2(drawn width / canvas width) - .6.
// -.6 when both are the same, -1.6 when half the size is drawn. Read every tiled texture with texture(t, uv, SURF_BIAS); with textureGrad multiply both gradients by exp2(SURF_BIAS). Never add a second bias of your own on top
uniform float uMip;
#define SURF_BIAS uMip
#endif
vec2 gUx, gUy; vec3 gPx, gPy; vec4 gMacro = vec4(.5);
Surf surfInitX(){ gUx=dFdx(vUv); gUy=dFdy(vUv); gPx=dFdx(vRel); gPy=dFdy(vRel); return surfInit(); }

void surfLibX(inout Surf s, int id, vec2 uvm, float bump){
  vec4 P = SURF_P[id], Q = SURF_Q[id]; vec3 uv = vec3(uvm*P.xy, float(id)); vec2 ux = dFdx(uvm), uy = dFdy(uvm);
  vec4 a = texture(uSurfA, uv, SURF_BIAS), n = texture(uSurfN, uv, SURF_BIAS), m = texture(uSurfA, vec3(uvm*vec2(1./21.,1./16.), 32.)); gMacro = m;
  if (id == 12 || id == 17) {              // rampart, cliff: a wall of 300 m made of the same 8 m would show. A second cut of the same rock lies over the first, whichever stands out further wins: new stones with real joints between them
    vec2 gx = ux*P.xy, gy = uy*P.xy; vec3 u2 = vec3(uv.xy*vec2(-1.,1.)+vec2(.37,.53), uv.z); vec4 a2 = textureGrad(uSurfA, u2, gx*vec2(-1.,1.), gy*vec2(-1.,1.)), n2 = textureGrad(uSurfN, u2, gx*vec2(-1.,1.), gy*vec2(-1.,1.)); n2.x = 1.-n2.x;
    float w = smoothstep(.40,.60,vnoise(uvm*.17+3.7)), k = smoothstep(-.05,.05, a2.a-a.a+(w-.5)*1.5); a = mix(a,a2,k); n = mix(n,n2,k);
    vec2 g3 = vec2(.83,.79); vec4 d = textureGrad(uSurfA, vec3(uvm*g3,15.), ux*g3, uy*g3), dn = textureGrad(uSurfN, vec3(uvm*g3,15.), ux*g3, uy*g3); n.xy += (dn.xy-.5)*.9; a.rgb *= .72+.72*d.g;                          // grit for the near stones: the tile itself has 2 cm per texel
    a.rgb *= mix(vec3(.97,.99,1.01), vec3(1.03,1.,.955), smoothstep(.25,.75,vnoise(uvm*.33+11.)))*(.84+.32*vnoise(uvm*.71+5.)); }
  // the fine layer, as long as its texels are not much smaller than the pixels. Explicit gradients: the branch depends on the pixel. Not with the small arrays of the tiers low and mobile
  bool fine = textureSize(uSurfA,0).x > 400;
  vec4 F = id == 20 ? vec4(36.,1.1,.60,.22) : SURF_F[id]; float tpp = (length(ux)+length(uy))*F.y*256.;
  if (F.z > 0. && tpp < 4.5 && fine) { bool along = id == 3 || id == 29; vec2 uf = uvm*F.y, fx = ux*F.y, fy = uy*F.y; if (along) { uf = uf.yx; fx = fx.yx; fy = fy.yx; } vec4 d = textureGrad(uSurfN, vec3(uf,F.x), fx*.7, fy*.7); vec2 dn = d.xy*2.-1.; if (along) dn = dn.yx;
    float k = 1.-smoothstep(2.2,4.5,tpp); n.xy += dn*F.z*k*.5; n.z += (d.z-.5)*k*(F.x > 37.5 ? .55 : .8); a.rgb *= 1.+(d.w-.5)*2.*F.w*k; }
  if (id == 9) n.xy = (n.xy-.5)*1.9+.5;          // lime plaster is thrown and smoothed by hand: twice the relief of the tile, or a wall in the sun is a sheet of paper
  vec3 c = toLin(a.rgb); c *= 1.+Q.x*(m.r*1.3+m.b*.7-1.); c = mix(c, c*vec3(.50,.47,.43), Q.y*m.g*1.3);
  s.albedo = P.w > .5 ? mix(c/max(vCol.rgb, vec3(.012)), c, a.a) : c;
  vec3 tn = vec3((n.xy*2.-1.)*bump, 0.); tn.z = sqrt(max(1.-dot(tn.xy,tn.xy), .05));
  s.N = normalize(tbn(s.N, vRel, uvm)*tn);
  s.rough = clamp(n.z+Q.z*((m.b-.5)*1.6+(m.g-.2)*.5), .05, 1.); s.ao *= mix(1., n.w, .85); s.metal = P.z;
  // gloss of the things themselves: smoked clay carries a film of carbon that shines like graphite, paint on timber is matt pigment (the red stays red) under a varnish that shines where it is whole and is gone where the sun has eaten it
  if (id == 10) { s.f0 = .085; s.albedo *= .86; s.rough = max(s.rough-.07,.16); }
  else if (id == 7 || id == 8) { float cr = (id == 7 ? smoothstep(.06,.62,a.a) : smoothstep(.48,.96,vCol.a))*smoothstep(.40,.86,n.w), own_ = fract(vSeed*7.3+.13);      // only the crowns of the rolls shine; the pans between them hold the dust and the shade, or a roof across from the sun is a white sheet. Every tile came out of the kiln with its own gloss
    s.f0 = .037*mix(.22,1.,cr); s.albedo *= .46*mix(.42,1.06,cr)*(id == 8 ? .80+.42*fract(vSeed*3.7) : 1.); s.rough = clamp(mix(.88, s.rough+(id == 8 ? .22-.34*smoothstep(.80,.97,own_)+(own_-.5)*.16 : .22), cr), .30, .92); s.ao *= mix(.55,1.,cr); s.specOcc = mix(.35,.85,cr); }
  else if (id == 20) { float w_ = saturate((a.a-.55)*2.6)*(1.-smoothstep(.50,.66,n.z)*.85); s.f0 = .032; if (fine) { s.coat = .26*w_*(1.-.6*m.g);
      // a painted trunk in the open: the grain has come up through the paint in long streaks, the sun side has gone chalky, and the wood has split along the fibres. Without it a red post is a plastic pipe
      float fw = length(ux)+length(uy); vec2 o_ = vec2(vSeed*31.,vSeed*17.); float g1 = mix(.5,vnoise(vec2(uvm.x*19.,uvm.y*.50)+o_),saturate(1.7-fw*22.)), g2 = mix(.5,vnoise(vec2(uvm.x*67.,uvm.y*1.4)-o_),saturate(1.6-fw*70.)), g3 = vnoise(uvm*vec2(1.9,.36)+o_.yx), g0 = vnoise(uvm*vec2(6.5,.21)+o_.yx*1.7);
      float ck_ = smoothstep(.72,.80,g1*.62+g2*.38)*smoothstep(.40,.62,g3), ch_ = smoothstep(.35,.85,g3*.6+g1*.4); s.albedo *= mix(vec3(1.), vec3(.50,.34,.32), smoothstep(.40,.70,g0*.50+g1*.32+g2*.18)*.72)*(1.-.75*ck_); s.albedo = mix(s.albedo, s.albedo*vec3(1.06,1.9,2.2), ch_*.55);
      s.rough = clamp(s.rough+.10*ch_+.12*(g2-.5)+.3*ck_, .2, .95); s.coat *= (1.-ck_)*(1.-.65*ch_); s.ao *= 1.-.35*ck_; }
    else s.rough = mix(s.rough, max(n.z-.16,.2), w_); }
  else if (id == 19 && fine) s.coat = .8*(1.-smoothstep(.30,.60,s.rough))*saturate(1.-(vMat.z-128.)/90.);          // who asked for a duller lacquer gets less of it
  if (id == 22) { float vg = saturate((c.g-c.r)*9.); s.metal *= 1.-vg;
    if (vCol.g > vCol.r*1.15) {          // a roof of sheet copper that has gone green: no metal is left to look at, it is as matt as chalk, darker where the rain runs down, or it is a white sheet at noon
      float rn = vnoise(vec2(uvm.x*5.3,uvm.y*.45)+vSeed*9.)*.6+vnoise(uvm*vec2(17.,1.6))*.4; s.metal *= .15; s.rough = max(s.rough,.93); s.f0 = .035; s.albedo *= mix(.36,.80,smoothstep(.25,.75,rn))*mix(vec3(1.),vec3(1.12,.92,.80),smoothstep(.55,.85,rn)*(1.-vg)); } }
  else if (id == 23) s.metal *= 1.-saturate((c.r-c.b)*14.-.2);      // verdigris and rust are not metal
}

// ice crystals: rare facets that flash when the light, the crystal and the eye line up. Only near enough that a crystal covers a pixel
void sparkle(inout Surf s, vec2 p, float k){ float px = length(gPx)+length(gPy), f = k*saturate(1.6-px*70.); if (f <= 0.) return; vec2 c = floor(p*150.); vec3 h = hash32(c); if (h.x > .965) { s.N = normalize(s.N+(vec3(h.y,.5,h.z)-.5)*1.1*f); s.rough = mix(s.rough,.16,f); } }

// --- the season on things: snow (castle), moss (under the gates and cedars), rain-wet surfaces (neon), dark wet foot of everything that stands in the water ----------------
// Hoar frost on the quay of the cold storehouse (S 940 .. 1057). It creeps out of the joints and along the foot of the cells and the kerb, its edge is feathers and not a line; where it ends the stone is dark and wet
void hoar(inout Surf s, vec3 Ng){
  vec2 p = vWPos.xz; float x = abs(p.x), fps = length(gPx)+length(gPy), near = saturate(1.6-fps*22.), n1 = vnoise(p*vec2(.55,.30)+3.), n2 = vnoise(p*vec2(2.9,2.3)+11.), n3 = mix(.5,vnoise(p*vec2(15.,13.)),saturate(1.7-fps*12.)), n4 = mix(.5,vnoise(p*61.),near);
  float cav = 1.-saturate(s.ao/max(vCol.a,.05)), cells = smoothstep(14.95,16.0,x)*(1.-smoothstep(16.4,17.6,x)), kerb = exp(-sq((x-13.95)*4.5)), f = .82*cells+.42*kerb+(n1-.5)*1.5+(n2-.5)*.62+(n3-.5)*.42+cav*.9-.50;
  float k = smoothstep(-.02,.46,f+(n4-.5)*.22), wet = smoothstep(-.34,-.05,f)*(1.-k);
  s.albedo *= 1.-.45*wet; s.rough = mix(s.rough,.20,wet*.8); s.albedo = mix(s.albedo, vec3(.46,.52,.58)*(.74+.30*n3+.28*(n4-.5)), k*(.80+.20*n4)); s.rough = mix(s.rough,.80,k); s.f0 = mix(s.f0,.03,k);
  s.N = normalize(mix(s.N, normalize(Ng+vec3(vnoise(p*9.+7.)-.5,0.,vnoise(p*9.+19.)-.5)*.42*saturate(1.8-fps*9.)), k*.75)); s.ao = mix(s.ao, max(s.ao,.9*vCol.a), k*.8); if (k > .35) sparkle(s, p, k); }
// strength of the three at ring position S, soft and ragged borders. x snow, y moss, z wet
// wet: soaked at night in the city, dew and a few puddles left by the night on what looks up in the morning (spring), spray in the gorge beside the falls
vec3 placeAt(float S, float wob){ S += (wob-.5)*22.; return vec3(smoothstep(1486.,1514.,S)*(1.-smoothstep(1786.,1814.,S)), smoothstep(674.,694.,S)*(1.-smoothstep(790.,802.,S)), smoothstep(1794.,1820.,S)*(1.-.62*smoothstep(2024.,2040.,S))+(S < 1000. ? .38*(1.-smoothstep(318.,352.,S)) : 0.)); }
void settle(inout Surf s, int id, vec3 Ng, vec4 gain, bool own){
  float S = mod(-vWPos.z, uLoop), y = vWPos.y; vec3 pl = placeAt(S, gMacro.r)*gain.xyz;
  float foot = gain.z*(1.-smoothstep(.10,.62+.35*gMacro.b,y))*step(-3.,y); if (S > 1052. && S < 1508. && abs(vWPos.x) > 7.8) foot = 0.;           // beside the aqueduct there is a gorge, not water
  if (!own && id < 40 && abs(Ng.y) < .45 && y > 1.5 && y < 3. && abs(vWPos.x) > 13.4 && (S < 800. || S > 1508.)) {       // what the rain throws up from the paving stays on the foot of every wall, ragged, darker and duller towards the ground
    float n0 = vnoise(vec2(dot(vWPos.xz,vec2(-Ng.z,Ng.x))*2.3,y*1.7)), d0 = 1.-smoothstep(1.62,1.95+.75*n0,y); s.albedo *= mix(vec3(1.),vec3(.60,.545,.47),d0*(.55+.45*gMacro.b)*(1.-.5*s.metal)); s.rough = mix(s.rough,max(s.rough,.72),d0*.7); }
  if (S > 800. && S < 1060.) { if (!own && S > 941. && S < 1056. && (id == 14 || id == 13) && Ng.y > .7 && y < 1.8) hoar(s, Ng); return; }
  if (pl.x+pl.y+pl.z+foot < .004) return;
  vec4 Q = id < 40 ? SURF_Q[id] : vec4(0.,0.,0.,.9); if (id == 18) { pl.xy = vec2(0.); Q.w = 1.; }
  vec2 p = (own ? vOPos.xz : vWPos.xz); float open = smoothstep(.50,.86,vCol.a);                                                                      // ao tells what lies under an eave
  float up = id == 12 || id == 17 || id == 30 ? s.N.y*.85+.12*Ng.y : mix(Ng.y, s.N.y, .55), n1 = vnoise(p*1.7), n2 = vnoise(p*7.3), fps = length(gPx)+length(gPy);          // fps: metres per pixel
  if (pl.x+pl.y > 0.) { float cv = saturate(up*1.9-.62+(n1-.5)*.42+(n2-.5)*.20)*Q.w*open;
    if (pl.x > 0.) { float k = smoothstep(.10,.42,cv*pl.x+(pl.x-1.)*.6); float dust = pl.x*open*saturate(up*.9+.16+(n1-.5)*.7)*smoothstep(.45,.75,n2*.5+gMacro.b*.5)*.30; k = max(k,dust);        // cover; a light dusting on ledges and rough walls
      vec3 g = vec3(vnoise(p*3.1+7.)-.5, 0., vnoise(p*3.1+19.)-.5)*.20+vec3(vnoise(p*13.+3.)-.5, 0., vnoise(p*13.+29.)-.5)*.13*saturate(1.8-fps*9.); s.albedo = mix(s.albedo, vec3(.80,.82,.85)*(.90+.12*n2), k); s.metal *= 1.-k; s.rough = mix(s.rough, .74, k); s.f0 = mix(s.f0,.03,k); s.N = normalize(mix(s.N, normalize(Ng+g), k*.80)); s.ao = mix(s.ao, max(s.ao,.85*vCol.a), k); if (k > .7 && !own) sparkle(s, vWPos.xz+vWPos.y*.37, k); }
    if (pl.y > 0.) { float k = smoothstep(.30,.62,cv*pl.y+(gMacro.r-.60)*.8+(n1-.5)*.55+(n2-.5)*.25-.12)*.90;          // cushions, not a carpet
      float n3 = mix(.5, vnoise(p*41.), saturate(1.6-fps*30.)); vec3 mc = mix(vec3(.013,.018,.007), vec3(.052,.060,.022), saturate(n2*.45+n1*.25+n3*.30)); s.albedo = mix(s.albedo, mc, k*(.72+.28*n3)); s.metal *= 1.-k; s.rough = mix(s.rough,.95,k); s.coat *= 1.-k; } }
  float wet = max(foot, pl.z*open*(.35+.65*saturate(up*1.4-.2)));
  if (wet > 0.) { float por = 1.-s.metal, pn = vnoise(p*.55)*.6+vnoise(p*1.9)*.34+n2*.06, pc = .765-.275*pl.z, pw = .010+fps*.35, lie = saturate(pl.z*2.4)*smoothstep(.80,.96,Ng.y)*open, pud = lie*smoothstep(pc-pw,pc+pw,pn+(gMacro.r-.5)*.06);          // standing water ends in a line, not in a haze; the stone round it has drunk and is dark a hand wide
    wet = max(wet, max(pud, .85*lie*smoothstep(pc-.10,pc-.01,pn))); s.albedo *= mix(1.,.50,wet*por*step(.18,s.rough)); s.rough = mix(s.rough, .25, wet*saturate(1.6-1.2*float(id==27||id==16||id==6))*.92); s.rough = mix(s.rough,.045,pud); s.N = normalize(mix(s.N, Ng, pud*.97)); s.f0 = mix(s.f0,max(.03,s.f0*.8),wet*por);
    float alg = foot*(1.-smoothstep(.05,.34,y+(n2-.5)*.2)); if ((id == 13 || id == 12) && abs(Ng.y) < .6) {      // quay walls: black-green weed up to a ragged line, a pale edge of lime above it
      float u = dot(vWPos.xz, vec2(-Ng.z,Ng.x)), w1 = vnoise(vec2(u*.7,3.)), w2 = vnoise(vec2(u*4.3,y*2.)), w3 = mix(.5, vnoise(vec2(u,y)*31.), saturate(1.6-fps*25.)), ln = .08+.17*w1+.13*w2+.05*w3, li = foot*smoothstep(ln+.01,ln+.05,y)*(1.-smoothstep(ln+.07,ln+.15,y+w2*.06))*w1; alg = foot*(1.-smoothstep(ln-.03,ln+.03,y));
      s.albedo = mix(mix(s.albedo, vec3(.30,.285,.24)*(.7+.6*w3), li*.5), vec3(.012,.019,.007)*(.5+w3+.8*w2), alg*.9); s.rough = mix(s.rough,.30,alg*.8); }
    else s.albedo = mix(s.albedo, s.albedo*vec3(.45,.62,.30), alg*por); }
}

// --- helpers -----------------------------------------------------------------------------------------------------------------------------
// share of a pixel (width w, centred on x) covered by the interval [a,b]; covP: the same, repeated with period P
float cov(float x, float a, float b, float w){ w = max(w,1e-4); return saturate((min(b,x+w*.5)-max(a,x-w*.5))/w); }
float covP(float x, float P, float a, float b, float w){ w = min(w,P); x = mod(x,P); return saturate(cov(x,a,b,w)+cov(x-P,a,b,w)+cov(x+P,a,b,w)); }
float soft(float a, float b, float x, float w){ return smoothstep(a-w*.5, b+w*.5, x); }
struct Pane { vec3 T, B; vec2 sz, p, pw; vec3 rd; vec2 sl; float dist; };   // unit tangents, size in m of one uv unit, position (m), pixel size (m), view ray (right, up, into the wall), ray slope
Pane pane(vec3 Ng, vec3 V){
  // the size comes from derivatives and wobbles a little from pixel to pixel: in steps of 1.5 cm every pixel of a window agrees how many leaves and bars it has
  Pane w; vec3 a = cross(gPy,Ng), b = cross(Ng,gPx); float det = dot(gPx,a); float sg = det<0.?-1.:1.; vec3 U = (a*gUx.x+b*gUy.x)*sg, W = (a*gUx.y+b*gUy.y)*sg; det = max(abs(det),1e-12);
  float lu = max(length(U),1e-12), lw = max(length(W),1e-12); w.T = U/lu; w.B = W/lw; w.sz = max(floor(min(vec2(det/lu, det/lw), vec2(40.))*64.+.5),1.)/64.; w.p = vUv*w.sz; w.pw = (abs(gUx)+abs(gUy))*w.sz*.8;
  w.rd = vec3(-dot(V,w.T), -dot(V,w.B), max(dot(V,Ng),.02)); w.sl = clamp(w.rd.xy/w.rd.z, -6., 6.); w.dist = length(vRel); return w; }
#ifndef SURF_LITE
// ray / box interior (z from 0 to hi.z). face: 0 side wall, 1 floor/ceiling, 2 back wall
vec3 room(vec3 ro, vec3 rd, vec3 lo, vec3 hi, out int face, out float t){
  vec3 k = 1./mix(vec3(-1e-4), vec3(1e-4), step(0.,rd)); k = mix(1./(rd+1e-6), k, step(abs(rd),vec3(1e-4)));
  vec3 e = (mix(lo,hi,step(0.,rd))-ro)*k; t = min(min(e.x,e.y),e.z); face = t==e.z ? 2 : t==e.y ? 1 : 0; return ro+rd*t; }
float corner(vec3 h, vec3 lo, vec3 hi){ vec3 q = min(h-lo, hi-h); q = saturate(q*2.2); vec3 g = .55+.45*q; return g.x*g.y*g.z/max(min(g.x,min(g.y,g.z)),.01); }
// natural dyes: indigo, tea brown, grey, rust, moss, plum, undyed, deep blue
vec3 dye(float k){ k = fract(k)*8.; return k<1. ? vec3(.032,.050,.092) : k<2. ? vec3(.120,.072,.040) : k<3. ? vec3(.135,.130,.120) : k<4. ? vec3(.215,.070,.034) : k<5. ? vec3(.085,.095,.046) : k<6. ? vec3(.115,.046,.066) : k<7. ? vec3(.340,.300,.220) : vec3(.022,.028,.052); }
// somebody in a kimono, metres: q.x across, q.y above the floor; h = height, sit = 1: kneels on the floor. returns coverage; c = shaded colour
float person(vec2 q, vec3 r, float h, float sit, float w, out vec3 c){
  w = max(w,.014); float H = mix(h,h*.54,sit), sh = H-.27; q.x += .03*sin(q.y*2.4+r.y*6.)*(r.z-.3); float y = q.y, ax = abs(q.x);
  float slv = (1.-smoothstep(sh-.42,sh-.12,y))*(1.-soft(sh-.66,sh-.64,y,w*.5)*0.)*step(sh-.64,y); float bw = mix(.205+.085*slv, .062, smoothstep(sh-.09,sh+.05,y)); if (y < sh-.64) bw = mix(.150,.190,saturate(y/max(sh-.64,.1))); bw = mix(bw, max(bw,.33*(1.-smoothstep(.10,.34,y))+.16), sit*step(y,sh-.2));
  float bd = (1.-soft(bw-.010,bw+.010,ax,w))*cov(y,mix(.05,.0,sit),sh+.13,w); vec2 hq = (q-vec2(.05*(r.x-.5),H-.115))*vec2(1.14,.90); float hl = length(hq), hd = 1.-soft(.088,.102,hl,w), bun = 1.-soft(.040,.052,length(q-vec2(.05*(r.x-.5)+.06*(r.y-.5),H-.022)),w);
  vec3 a = dye(r.x*7.3+r.y), b = dye(r.y*5.1+.4); float ob = cov(y,sh-.50,sh-.33,w), u = q.x/max(bw,.03); float st = r.z<.45 ? covP(q.x,.07,.0,.022,w) : r.z<.7 ? covP(q.x+y,.10,.0,.03,w)*covP(q.x-y,.10,.0,.03,w) : 0.;
  c = mix(a, a*.4+b*.6, st*.6); c = mix(c, b, ob*step(ax,.17)); c = mix(c, vec3(.45,.41,.33), cov(ax-.36*(y-sh+.17),-.011,.013,w)*cov(y,sh-.17,sh+.07,w)*step(r.y,.55));                              // sash and collar
  c *= (.20+.88*sqrt(max(1.-u*u*.96,0.)))*(.55+.75*vnoise(vec2(q.x*(11.+16.*step(y,sh-.5))+r.x*40.,y*2.6)))*mix(.55,1.,saturate(y/1.05))*(1.-.35*slv*(1.-smoothstep(.0,.03,abs(ax-.175))));
  vec3 sk = vec3(.25,.145,.088); float ha = max(smoothstep(H-.125,H-.09,y+.35*abs(hq.x)), step(.55,r.y)); vec3 hc = mix(sk, r.z>.85 ? vec3(.30,.29,.28) : vec3(.014,.012,.012), ha)*(.5+.6*sqrt(max(1.-hl*hl*95.,0.)));
  c = mix(c, sk*.6, cov(ax,-1.,.05,w)*cov(y,sh+.09,H-.17,w)); c = mix(c, hc, hd); c = mix(c, vec3(.014,.012,.012), bun*(1.-hd)); return max(max(hd,bun),bd); }

// Everything the interior shaders share is evaluated ONCE per pixel (three seed hashes, one box trace, one person layer): keeps the compiled shader small.
struct Inside { vec3 A, B, C, lo, hi, h, pc; int face; float t, fp, pm, lit; };
vec3 lampColour(float k){ return mix(vec3(1.,.40,.115), vec3(1.,.60,.27), k*k); }

// room with straw mats, painted screens, a floor lamp. returns radiance
vec3 zashiki(Pane w, Inside n){
  vec3 h = n.h, c; float fp = n.fp; vec3 A = n.A, B = n.B;
  if (n.face == 1) { if (w.rd.y > 0.) c = vec3(.16,.10,.06)*(1.-.5*covP(h.x,.45,.0,.03,fp)); else { c = vec3(.40,.37,.20)*(.88+.18*vnoise(h.xz*vec2(6.,90.)*saturate(1.-fp*8.))); c = mix(c, vec3(.035,.045,.035), max(covP(h.x,.91,.0,.05,fp), covP(h.z,1.82,.0,.05,fp*2.))); } }
  else { float x = n.face == 2 ? h.x : h.z+5.; float P = .91, k = floor(x/P); c = B.y<.5 ? vec3(.62,.55,.42) : vec3(.52,.40,.24); c = mix(c, mix(vec3(.55,.42,.18), vec3(.20,.24,.20), step(.5,B.x)), .55*smoothstep(.25,.75,vnoise(vec2(x*1.3+B.z*30.,h.y*2.2)))*step(.45,B.z)*step(h.y,1.7)*(1.-smoothstep(.6,2.,h.y)));      // ink clouds on the screens
    c = mix(c, vec3(.05,.035,.03), max(covP(x,P,.0,.035,fp), cov(h.y,1.76,1.86,fp))); c = mix(c, vec3(.60,.53,.40), cov(h.y,1.86,9.,fp)*.9);
    float yf = h.y-n.lo.y, sx = floor(x/1.82), xs = x-(sx+.5)*1.82; c = mix(c, vec3(.105,.062,.036)*(.75+.5*vnoise(vec2(x*31.,yf*3.))), cov(yf,-1.,.46,fp)); c = mix(c, vec3(.05,.035,.03), cov(yf,.46,.50,fp));          // a dark wainscot, and on every second wall a scroll
    float sc = cov(xs,-.21,.21,fp)*cov(yf,.85,1.72,fp)*step(.45,hash11(sx+A.x*50.)); c = mix(c, mix(dye(A.y*8.)*1.6, mix(vec3(.62,.58,.47), vec3(.06,.05,.05), smoothstep(.56,.68,vnoise(vec2(xs*13.,yf*7.)+B.xy*40.))), cov(xs,-.155,.155,fp)*cov(yf,.98,1.60,fp)), sc); }
  vec3 wm = lampColour(A.z), L = vec3(n.lo.x+(n.hi.x-n.lo.x)*(.25+.5*n.C.x), .55+n.lo.y, n.hi.z*.55); float ll = dot(h-L,h-L); vec3 e = c*corner(h,n.lo,n.hi)*(vec3(.30,.36,.46)*exp(-max(h.z,0.)*.9)*.20*(1.-.8*uNight)+wm*n.lit*uLamp*(1.9/(1.+ll*1.7)+.08));
  vec2 q = (L-vec3(w.p,0.)).xy-w.sl*L.z; e = mix(e, wm*n.lit*uLamp*(3.6*(1.-.35*covP(q.y+3.,.16,.0,.012,fp))+.02), (1.-soft(.12,.13,abs(q.x),fp))*(1.-soft(.24,.25,abs(q.y),fp)));                                      // the paper lamp on the floor
  return mix(e, n.pc*(wm*1.5*n.lit*uLamp+vec3(.02)), n.pm); }

// --- SHOJI: sliding paper windows, seen from outside: wood of the grid as soft dark lines in the glowing paper, shadows of whoever is in the room --------------------------------
// light on the paper of a room at p (metres): the lamp stands a hand or two behind it, so there is a hot spot and a quick fall to the corners; clouds and fibres of the sheet (thicker = darker against the light), people, pots and
// cats as shadows. y0 = height of the sill above the floor of the room. Where little light comes through it has run a long way in the paper and is redder
vec3 paperGlow(vec2 p, vec2 sz, vec3 A, vec3 B, vec3 C, float y0, float pw){
  float Lz = .24+.36*B.z*B.z; vec2 L = vec2(sz.x*(.18+.64*B.x), mix(.50,1.35,step(.6,B.y))-y0); vec2 d = p-L; float Pl = sz.x/max(floor(sz.x/2.3),1.); d.x = mod(d.x+.5*Pl,Pl)-.5*Pl; float q0 = 1.+dot(d,d)/(Lz*Lz), g = .15+2.0/(q0*sqrt(q0));
  vec3 pf = textureGrad(uSurfA, vec3(p*.95+A.xy*7., 28.), gUx*sz*.95, gUy*sz*.95).rgb; g *= clamp(1.-2.6*(pf.g-.885), .62, 1.3)*(.88+.24*vnoise(p*2.3+A.xy*50.));
  float sh = 0.; vec3 pc; float who = C.y; if (who < .27) { float x = sz.x*(.25+.5*C.z)+.10*sin(uTime*.23+A.x*40.), sit = step(.13,who)*step(y0,.5); sh = person(vec2(p.x-x,p.y+y0), vec3(C.z,B.x,.2), 1.55+.18*A.y, sit, .05+.10*B.z+pw, pc)*.86; }
  else if (who < .38) { vec2 q = p-vec2(sz.x*(.2+.6*C.z), max(.0,.0)); float stem = soft(.42,.60,vnoise(q*vec2(9.,7.)+C.xz*50.)*.6+vnoise(q*vec2(23.,19.)+7.)*.4+.40*(1.-length((q-vec2(0.,.42))/vec2(.26,.30))),.25); sh = max(stem*step(length((q-vec2(0.,.42))/vec2(.30,.34)),1.)*.7, (1.-soft(.05,.09,length(q*vec2(1.,.55)-vec2(0.,.05)),.05))*.8); }      // a branch in a vase
  else if (who < .42) { vec2 q = p-vec2(sz.x*(.2+.6*C.z), .0); q.x *= A.z<.5 ? 1. : -1.; float hd = length((q-vec2(.07,.27))*vec2(1.,1.1)), ear = max(abs(abs(q.x-.07)-.040)*1.9+(q.y-.335)*.9, .30-q.y); float bd = length((q-vec2(-.02,.10))*vec2(1.,.66)); float tl = abs(length(q-vec2(-.17,.07))-.085)+step(q.y,.05)*step(-.17,q.x)*.2; sh = max(max(1.-soft(.055,.075,hd,.02), 1.-soft(.10,.125,bd,.02)), max(1.-soft(.015,.030,ear,.02), 1.-soft(.012,.028,tl,.02))); }       // the cat on the sill
  g *= 1.-.90*saturate(sh); return g*mix(lampColour(A.z)*vec3(1.,.74,.52), lampColour(A.z)*vec3(1.,1.27,1.42), smoothstep(.08,1.25,g)); }
// grid of the frame: share of wood at x, y (metres) of a paper field W x H. five patterns
float kumiko(vec2 q, vec2 f, float k, vec2 pw){ float b = .0045; vec2 n = k<.34 ? max(floor(f/vec2(.21,.27)+.5),1.) : k<.52 ? max(floor(f/vec2(.085,.42)+.5),1.) : k<.72 ? max(floor(f/vec2(.40,.105)+.5),1.) : max(floor(f/vec2(.155,.155)+.5),1.); vec2 P = f/n; float a = max(covP(q.x+b,P.x,.0,2.*b,pw.x), covP(q.y+b,P.y,.0,2.*b,pw.y)); if (k > .88) a = max(a, covP(q.y+b+.045,P.y*2.,.0,2.*b,pw.y)); return a; }
void shoji(inout Surf s, Pane w, Inside n, vec3 Ng){
  vec3 A = n.A, B = n.B, C = n.C; vec2 sz = w.sz, p0 = w.p, pw = w.pw; float fr = .034, nP = sz.x < 1.25 ? 1. : max(2.,floor(sz.x/.92+.517)), W = (sz.x-2.*fr)/nP; vec2 ex = clamp(w.sl,-2.4,2.4)*min(.060,sz.x*.07);       // the leaves run in a groove 6 cm behind the outer frame: from the side one sees its cheek, lit by the paper
  float hole = cov(p0.x,fr,sz.x-fr,pw.x)*cov(p0.y,fr,sz.y-fr,pw.y); vec2 p = p0+ex; float leaf = cov(p.x,fr,sz.x-fr,pw.x)*cov(p.y,fr,sz.y-fr,pw.y), jamb = hole*(1.-leaf), wood = 1.-hole; p = clamp(p,vec2(fr),sz-fr);
  float x = p.x-fr, i = clamp(floor(x/W),0.,nP-1.), H = sz.y-2.*fr, y = p.y-fr, y0 = sz.y > 1.55 ? .0 : .75; x -= i*W;
  float own = hash12(vec2(i,floor(vSeed*255.+.5)*3.1)), back = nP > 1.5 ? mod(i,2.) : 0., open = nP > 1.5 ? step(.72,A.x)*step(abs(i-floor(C.x*nP)),.5) : 0., gap = W*(.35+.5*C.z), lo = open*gap;           // one leaf pushed aside
  float st = .030, rb = .055, base = B.y < .30 && sz.y > 1.47 ? .32 : 0.; vec2 f = vec2(W-2.*st, H-rb-st-base), q = vec2(x-lo-st, y-rb-base);
  float inX = cov(x,lo+st,W-st+lo,pw.x), inY = cov(y,rb+base,H-st,pw.y), paper = inX*inY;
  float g = kumiko(q, f, fract(C.x*3.7+.13), pw)*paper; vec2 cell = floor(q/vec2(.21,.27)); float sheet = .93+.14*hash12(cell+A.xy*90.+i*7.);
  float on = n.lit*(1.-.45*step(.80,own)); vec3 e0 = paperGlow(p, sz, A, B, C, y0, pw.x)*on*uLamp*2.7, e = e0*sheet*(1.-.22*back); float sun = 1.-.10*back;
  float near_ = min(min(abs(q.x),abs(f.x-q.x)), min(abs(q.y),abs(f.y-q.y))); e *= .70+.30*smoothstep(.0,.045,near_);          // the wood keeps the light off the paper beside it
  vec3 pap = vec3(.62,.585,.505)*mix(.62,1.,min(n.lit,1.))*sheet*(.94+.10*vnoise(p*vec2(31.,37.))); s.albedo = pap*mix(1.,.62,g)*sun; s.emissive = e*mix(1.,.045,g); s.rough = .86; s.f0 = .03; s.trans = .15; s.transCol = pap; float pane_ = step(.42,fract(B.z*7.3))*paper;
  float lf = 1.-paper; vec3 wc = vCol.rgb*(.82+.30*vnoise(vec2(p.x*70.,p.y*5.)+A.xy*9.)); s.albedo = mix(s.albedo, wc*mix(1.,.86,back), lf); s.emissive *= paper; s.rough = mix(s.rough,.50,lf); s.trans *= paper;
  if (open > .5) { float gp = cov(x,-1.,lo,pw.x); vec3 z = zashiki(w,n); s.albedo = mix(s.albedo, vec3(.015), gp); s.emissive = mix(s.emissive, z, gp); s.rough = mix(s.rough,.8,gp); s.f0 *= 1.-gp; s.trans *= 1.-gp; }
  if (textureSize(uSurfA,0).x > 400) { s.coat = .9*pane_*(1.-jamb)*(1.-g)*(1.-wood); s.Ng = normalize(Ng+w.T*(hash11(own*91.)-.5)*.022+w.B*(hash11(own*37.)-.5)*.022); }          // old panes never stand quite in one plane
  s.albedo = mix(s.albedo, wc*.75, jamb); s.emissive = mix(s.emissive, wc*e0*1.5, jamb); s.trans *= 1.-jamb; s.rough = mix(s.rough,.5,jamb);
  s.albedo = mix(s.albedo, wc*1.06, wood); s.emissive *= 1.-wood; s.trans *= 1.-wood; s.ao *= mix(1.,.62,(1.-wood)*(max((1.-smoothstep(.0,.10,sz.y-fr-p.y)), max((1.-smoothstep(.0,.05,p.x-fr)), (1.-smoothstep(.0,.05,sz.x-fr-p.x))))))*(1.-.35*(1.-wood)*(nP > 1.5 ? (1.-smoothstep(.0,.030,back > .5 ? min(x,W-x) : 9.)) : 0.)); }

// --- LATTICE: bars, then paper or an open room behind ----------------------------------------------------------------------------------------------------------------------
void lattice(inout Surf s, Pane w, Inside n, vec3 Ng){
  vec3 A = n.A, B = n.B, C = n.C; vec2 sz = w.sz, p = w.p, pw = w.pw; float fr = .05, P0 = C.x<.5 ? .064 : C.x<.8 ? .082 : .125, N = max(floor((sz.x-2.*fr)/P0+.5),2.), P = (sz.x-2.*fr)/N, bw = P*(C.x<.5 ? .42 : .50), dp = min(.045,P*.6);
  float x = p.x-fr, wood = 1.-cov(p.x,fr,sz.x-fr,pw.x)*cov(p.y,fr,sz.y-fr,pw.y), ex = w.sl.x*dp, top = step(.6,C.y)*step(sz.y*.66,p.y), dv = top*covP(x+P,2.*P,.0,P,pw.x);                               // in some houses every second bar ends at two thirds of the height
  float front = covP(x+bw*.5,P,.0,bw,pw.x)*(1.-dv), all_ = max(front, covP(x+bw*.5,P,min(-ex,0.),bw+max(-ex,0.),pw.x)*(1.-dv)), side = max(all_-front,0.); vec2 g = p+w.sl*(dp+.01); float rl = 0.; float nr = max(2.,floor(sz.y/.62)); rl = covP(g.y+.018,sz.y/nr,.0,.036,pw.y);
  vec3 wm = lampColour(A.z), e; if (B.y < .55) { vec2 q = p+w.sl*.14; e = paperGlow(q,sz,A,B,C,.6,pw.x)*n.lit*uLamp*1.45*(1.-.85*kumiko(q,sz,.1,pw)); s.albedo = vec3(.34,.32,.28); } else { e = zashiki(w,n); s.albedo = vec3(.012); }
  s.emissive = e; s.rough = .8; s.f0 = .02; s.ao *= .45; vec3 wc = vCol.rgb*(.80+.36*vnoise(vec2(p.x*60.,p.y*4.)+B.xy*9.)); float m = max(rl*(1.-all_),0.);
  s.albedo = mix(s.albedo, wc*.55, m); s.emissive = mix(s.emissive, wm*wc*.10*n.lit*uLamp, m); s.albedo = mix(s.albedo, wc*.50, side); s.emissive = mix(s.emissive, wm*wc*.45*n.lit*uLamp, side); float k = max(front,wood); s.albedo = mix(s.albedo, wc, k); s.emissive *= 1.-k; s.rough = mix(s.rough,.62,max(k,m)); s.f0 = mix(s.f0,.04,k);
  s.ao = mix(s.ao, vCol.a*mix(1.,.75,smoothstep(sz.y-.3,sz.y,p.y)*(1.-wood)), k); s.N = normalize(Ng-w.T*sign(ex)*.8*side*(1.-k)); }

// --- SHOP: open to the street. Trades: crockery, tavern, cloth, lanterns and umbrellas, greens ------------------------------------------------------------------------------------
void shop(inout Surf s, Pane w, Inside n, vec3 Ng, float em){
  vec3 A = n.A, B = n.B, C = n.C, h = n.h; vec2 sz = w.sz, p = w.p, pw = w.pw; float fp = n.fp, ty = floor(C.x*5.), sd = B.z*40.; vec3 wall = B.x<.45 ? vec3(.120,.068,.038) : B.x<.75 ? vec3(.36,.26,.15) : vec3(.44,.40,.33), c = wall;
  if (n.face == 1) { if (w.rd.y > 0.) c = vec3(.070,.042,.026)*(1.-.5*covP(h.x,.60,.0,.09,fp)); else c = h.z < 1.5 ? vec3(.14,.11,.08)*(.8+.4*vnoise(h.xz*5.)) : vec3(.30,.27,.15); }
  else { vec2 q = vec2(n.face == 2 ? h.x : h.z+7., h.y); c *= B.x<.45 ? (.62+.6*vnoise(vec2(q.x*34.,q.y*2.5)+sd))*(1.-.6*covP(q.x,.24,.0,.012,fp)) : .80+.35*vnoise(q*3.1+sd); float low = step(q.y,.78), P = low > .5 ? .34 : ty==1. ? .15 : ty==2. ? .26 : .21, sh = low > .5 ? .26 : ty==2. ? .36 : .42, r = floor(q.y/sh), yy = q.y-r*sh, i = floor(q.x/P), xx = q.x-(i+.5)*P; vec3 k = hash32(vec2(i+sd,r*7.+3.)); float lod = saturate(1.7-fp/P*1.8), it;
    if (low > .5) { c = vec3(.105,.055,.028)*(.75+.5*k.x); c = mix(c, vec3(.03,.018,.012), max(covP(q.x,P,.0,.012,fp), cov(yy,.0,.014,fp))); c = mix(c, vec3(.20,.16,.10), (1.-soft(.014,.018,length(vec2(xx,yy-.13)),fp))*lod); }                                                              // chest of drawers with iron pulls along the foot of the wall
    else { vec3 gc = ty==0. ? (k.x<.35 ? vec3(.44,.45,.44) : k.x<.6 ? vec3(.07,.13,.27) : k.x<.8 ? vec3(.18,.09,.04) : vec3(.18,.22,.15)) : ty==1. ? (k.x<.4 ? vec3(.09,.04,.02) : k.x<.75 ? vec3(.42,.38,.30) : vec3(.04,.075,.05)) : ty==2. ? dye(k.x*3.1+r*.17)*1.5 : ty==3. ? (k.x<.5 ? vec3(.40,.07,.03) : vec3(.44,.34,.20)) : (k.x<.4 ? vec3(.15,.10,.055) : k.x<.6 ? vec3(.36,.26,.15) : vec3(.40,.38,.30));
      if (ty==2.) { float rr = floor(yy/.09), ry = fract(yy/.09); gc = dye(hash12(vec2(i+sd,r*9.+rr)))*1.6; it = cov(xx,-P*.46,P*.46,fp)*step(rr,2.5)*step(.15,hash12(vec2(i-sd,r*5.+rr)))*mix(.8,sqrt(max(1.-sq(ry*2.-1.),0.)),lod); gc *= 1.-.5*covP(xx+P*.5,P,P*.46,P*.54,fp); }                       // rolls of cloth with a paper band
      else { float ht = sh*(.34+.44*k.y), wd = P*(ty==1. ? .33-.17*smoothstep(ht*.55,ht*.8,yy) : k.z<.5 ? .42*sqrt(max(1.-sq((yy-ht*.45)/(ht*.62)),0.))+.02 : .24+.16*yy/max(ht,.1)); it = (1.-soft(wd-.004,wd+.004,abs(xx),fp))*cov(yy,.02,ht,fp)*step(.14,fract(k.z*3.7)); gc *= .38+1.02*sqrt(max(1.-sq((xx+.02)/max(wd,.01)),0.)); gc += vec3(.50,.46,.40)*sq(saturate(1.-abs(xx+.45*wd)/max(wd*.20,.002)))*lod*step(ty,1.5)*step(yy,ht*.8); gc = mix(gc, gc*.35+vec3(.18,.13,.07), cov(yy,ht*.35,ht*.52,fp)*step(.6,fract(k.x*9.))); }     // jars, bowls, bottles, some with a label
      vec3 back = wall*.30, sc = mix(back, gc, it); sc = mix(mix(back,gc*.6,.35), sc, lod); sc = mix(sc, vec3(.17,.095,.05), max(cov(yy,.0,.024,fp), covP(q.x,1.45,.0,.05,fp))); c = mix(c, sc*(.45+.7*(1.-smoothstep(.0,sh*1.1,yy))), step(q.y,1.95)*step(ty,3.5)*(ty==1. ? step(q.y,1.62) : 1.)); }
    if (ty==1.) { float sx = floor(q.x/.15), sl = cov(mod(q.x,.15),.02,.13,fp)*cov(q.y,2.10-.14*hash11(sx),2.50,fp); c = mix(c, vec3(.55,.46,.30)*(1.-.70*step(.42,vnoise(vec2(q.x*62.,q.y*40.)))*step(abs(mod(q.x,.15)-.075),.028)*saturate(1.-fp*45.)), sl); }                                              // menu strips under the ceiling
    else { float sx = floor(q.x/1.9+B.y), xq = mod(q.x+B.y*1.9,1.9); vec3 kq = hash32(vec2(sx,sd)); float cl = cov(xq,.5,.5+.42,fp)*cov(q.y,1.45,2.35,fp)*step(kq.x,.5); c = mix(c, mix(vec3(.50,.45,.35), dye(kq.y), cov(xq,.55,.87,fp)*cov(q.y,1.62,2.18,fp)), cl); } }                                     // a cloth or a picture on the wall
  // light: two lamps under the ceiling, dark corners
  vec3 lc = vCol.rgb; float lx = sz.x*(.30+.4*A.x); vec3 dl = h-vec3(lx,min(n.hi.y-.5,2.05),1.5); float lg = .10+2.15/(1.+dot(dl,dl)*1.5); vec3 e = c*corner(h,n.lo,n.hi)*lg*1.7; if (n.face == 1 && w.rd.y < 0.) e += vec3(.30,.23,.15)*exp(-sq((h.x-lx)*2.6))*smoothstep(1.4,1.7,h.z)*(1.-smoothstep(3.,3.8,h.z));          // the lamp in the polished boards
  e = mix(e, n.pc*(.6+1.5/(1.+.8*sq(p.x+w.sl.x*2.1-lx))), n.pm);
  { float zf = .75, zb = 1.7, top = ty==4. ? .52 : .60; vec2 q = p+w.sl*zf; float zt = w.sl.y < -.02 ? (top-p.y)/w.sl.y : 99., on = step(zf,zt)*step(zt,zb); vec2 g = p+w.sl*zt; float P = 2.9, xf = mod(q.x+A.z*P,P), xt = mod(g.x+A.z*P,P), x1 = ty==1. ? 2.91 : 2.15; vec2 cs = ty==4. ? vec2(.45,.34) : vec2(.23,.24); vec2 ci = floor(vec2(g.x,zt)/cs), cf = fract(vec2(g.x,zt)/cs)-.5; vec3 k = hash32(ci+sd), kf = hash32(vec2(floor(q.x/cs.x),sd)); float lod = saturate(1.6-fp*7.), pool = .40+1.1/(1.+1.1*sq(g.x-lx)), poolF = .35+.9/(1.+1.1*sq(q.x-lx));      // counter in front: goods lie on it, a tavern has a bar
    vec3 gd = ty==4. ? (k.x<.3 ? vec3(.10,.20,.03) : k.x<.5 ? vec3(.50,.17,.025) : k.x<.7 ? vec3(.46,.44,.36) : k.x<.85 ? vec3(.38,.035,.02) : vec3(.11,.035,.09))*(.35+1.05*vnoise(g*vec2(26.,1.)+vec2(zt*31.,zt*9.))) : ty==2. ? dye(k.x)*1.5 : ty==0. ? mix(vec3(.42,.42,.41),vec3(.06,.11,.22),step(.6,k.x)) : vec3(.30,.20,.11); float rd = ty==4.||ty==2. ? 1.-soft(.43,.48,max(abs(cf.x),abs(cf.y)),fp*3.) : 1.-soft(.32,.40,length(cf),fp*4.); float tt = cov(xt,.0,x1,fp)*on, tb = cov(xf,.0,x1,pw.x);
    vec3 slab = vec3(.17,.100,.052)*(.7+.5*vnoise(vec2(g.x*3.,zt*40.))); e = mix(e, mix(slab, gd, rd*lod*step(.2,k.z))*(1.15-.35*(zt-zf))*pool, tt); float hp = top+(ty==1. ? .03+.16*kf.y*step(.5,kf.z) : .05+.15*kf.y)*lod; e = mix(e, (ty==4. ? gd : mix(vec3(.30,.25,.175),dye(kf.x),.65)*(.35+.85*sqrt(max(1.-sq((fract(q.x/cs.x)-.5)/.42),0.)))*(.55+.6*saturate((q.y-top)/.16)))*poolF*1.2, tb*step(q.y,hp)*step(top,q.y)*step(.25,kf.z)*(1.-soft(.30,.42,abs(fract(q.x/cs.x)-.5),fp*4.)));
    vec3 ap = mix(vec3(.10,.056,.030)*(1.-.45*covP(q.x,.24,.0,.012,fp)), dye(B.x*9.)*1.25, step(.45,C.y)*cov(q.y,.16,top-.05,pw.y)); ap = mix(ap, vec3(.42,.38,.29), step(.45,C.y)*cov(q.y,.27,.31,pw.y)*.8); e = mix(e, ap*(.18+.95*smoothstep(-.05,top,q.y))*poolF, tb*step(q.y,top)); e = mix(e, slab*1.5*poolF, tb*cov(q.y,top-.045,top,pw.y));      // boards or a dyed cloth with a white band
    vec2 q2 = p+w.sl*.38; float bi = floor(q2.x/.62), bx = q2.x-(bi+.5)*.62; vec3 kb = hash32(vec2(bi,sd+9.)); float bw = .19+.06*kb.y, bh = .20+.14*kb.x, bk = (1.-soft(bw-.01,bw+.01,abs(bx)*(1.1-.35*q2.y),fp))*cov(q2.y,.0,bh,fp)*step(.62,kb.z); vec3 bc = vec3(.27,.17,.075)*(.55+.6*covP(q2.y+bx*.4,.045,.0,.030,fp))*(.4+.8*sqrt(max(1.-sq(bx/bw),0.)));
    e = mix(e, bc*.75, bk); float hp2 = bh+.10*sqrt(max(1.-sq(bx/(bw*.9)),0.)); e = mix(e, (ty==2. ? dye(kb.x*5.) : kb.y<.35 ? vec3(.13,.21,.04) : kb.y<.6 ? vec3(.46,.17,.03) : vec3(.42,.36,.24))*(.45+.8*vnoise(q2*30.))*.8, step(bh,q2.y)*step(q2.y,hp2)*step(abs(bx),bw*.88)*step(.62,kb.z)); }                                                              // baskets on the floor before it
  { bool lan = ty==1.||ty==3.||A.y>.6; float zz = ty==3. ? .9 : .45, P = ty==3. ? .46 : 1.15; vec2 q = p+w.sl*zz; float r = ty==3. ? step(q.y,sz.y-.52) : 0.; float i = floor(q.x/P+r*.5), xx = q.x-(i+.5-r*.5)*P, k = hash12(vec2(i+sd,r)); float cy = sz.y-(ty==3. ? .30+r*.42 : .40), rx = ty==3. ? .13+.05*k : .11, ry = ty==3. ? .17 : .15; vec2 d = vec2(xx/rx,(q.y-cy)/ry); float dd = pow(abs(d.x),2.2)+pow(abs(d.y),2.6), m = (1.-soft(.90,1.,dd,pw.x*8.))*step(ty==3. ? .2 : .1,k)*float(lan);      // lanterns hanging inside
    vec3 lp = k>.55 ? vec3(1.,.17,.045) : vec3(1.,.58,.24); float ed = saturate(1.-abs(xx)*2./P); e += lp*.13*exp(-dd*.42)*ed*ed*step(.1,k)*float(lan); e = mix(e, mix(lp,lp*vec3(1.,.62,.36),smoothstep(.25,1.,dd))*(.20+1.35*exp(-(dd+sq(d.y+.25)*.6)*1.7))*(1.-.40*covP(q.y+3.,.032,.0,.009,pw.y))*(1.-.95*step(.88,abs(d.y))), m); }
  if (A.y < .42) { vec2 q = p+w.sl*.10; float P = sz.x/max(floor(sz.x/.46+.5),2.), xx = mod(q.x,P), ln = min(.52,sz.y*.24)*(1.+.035*sin(q.x*3.+B.x*9.)), top = sz.y-.05, sl = 1.-cov(xx,.0,.010,pw.x)*step(q.y,top-.16), m = cov(q.y,top-ln,top,pw.y)*sl; vec3 dc = dye(B.y*7.); float ml = length((q-vec2(sz.x*.5,top-ln*.55))*vec2(1.,1.)); float mk = 1.-soft(ln*.24,ln*.25,abs(ml-ln*.10)*1.6+.0,pw.x);      // short split curtain, a white ring as mark, lit through from behind
    vec3 cc = mix(dc, vec3(.50,.46,.37), max(mk*.9, cov(q.y,top-ln+.03,top-ln+.055,pw.y)*.8))*(.65+.45*sin(q.x*23.+q.y*4.+B.z*9.)*sin(q.x*9.)); e = mix(e, cc*.62, m); }
  s.albedo = vec3(.002); s.rough = 1.; s.f0 = 0.;          // the opening itself must not catch the sun: it would hang in front of the room like a grey veil
  s.emissive = e*(lc*mix(vec3(1.),vec3(1.04,.94,.80),n.B.y)*(1.55+.95*n.A.z)*(em > 0. ? em/3. : 1.)*(uLamp*.96+.04)+vec3(.30,.34,.38)*(1.-uNight)*(.35+.65*(1.-smoothstep(.2,3.2,h.z)))); s.ao *= .5; s.emissive *= 1.-.45*smoothstep(sz.y-.25,sz.y,p.y); }          // lamps, and by day the light from the street

// --- CABIN: uv.x metres along the hull, uv.y 0..1. Paper windows in leaves of 0.9 m, some pushed open: guests at low tables under a row of lanterns -----------------------------------
void cabin(inout Surf s, Pane w, Inside n, vec3 Ng, float em){
  float H = w.sz.y; vec2 p = w.p, pw = w.pw; float P = .92, i = floor(p.x/P), x = p.x-i*P; vec3 r = hash32(vec2(i,floor(vSeed*255.+.5)*1.7+3.)); float open = step(.60,r.x), st = .028, fp = n.fp; vec3 h = n.h, lc = (max(vCol.r,vCol.g) < .30 ? vec3(1.02,.41,.165) : vCol.rgb)*(em > 0. ? em : 3.)*uLamp;
  float paper = cov(x,st,P-st,pw.x)*cov(p.y,.05,H-.035,pw.y), pil = covP(p.x+.03,P*2.,.0,.06,pw.x); vec2 f = vec2(P-2.*st,H-.085), q = vec2(x-st,p.y-.05); float g = kumiko(q,f,fract(vSeed*3.3)*.9,pw);
  vec2 gv = vec2(mod(p.x+P*.5,P*2.)-P, p.y-H*.78); float gq = 1.+dot(gv,gv)*6.4; vec3 pf = textureGrad(uSurfA, vec3(p*.95,28.), vec2(pw.x,0.), vec2(0.,pw.y)).rgb; float glow = (.10+1.22/(gq*sqrt(gq)))*clamp(1.-2.6*(pf.g-.885),.62,1.3); vec3 pc; float sh = person(vec2(x-P*(.3+.4*r.y),p.y+.42), r.yzx, 1.62, 1., .07, pc)*step(.35,r.z)*.85; vec3 e = mix(vec3(1.,.55,.26),vec3(1.,.82,.58),smoothstep(.1,.9,glow))*glow*(1.-sh)*mix(1.,.06,g)*.98;
  vec3 c = n.face==1 ? (w.rd.y > 0. ? vec3(.20,.12,.07) : vec3(.36,.27,.14)) : mix(vec3(.50,.40,.27), vec3(.10,.06,.04), max(covP(h.x,.92,.0,.05,fp), cov(h.y,H-.08,H+.02,fp))); c *= (.30+.95*smoothstep(-.6,H,h.y))*(.62+.55*exp(-2.6*sq(mod(h.x+.46,1.84)-.92)));          // bright under the lanterns, the corners and the mats fall off
  { vec2 q2 = p+w.sl*1.15; float tb = cov(q2.y,-.12,-.07,fp); c = mix(c, vec3(.30,.10,.04), tb); float k = floor(q2.x/.30), kx = q2.x-(k+.5)*.30; vec3 kh = hash32(vec2(k,9.)); c = mix(c, kh.x<.5 ? vec3(.55,.52,.45) : vec3(.12,.20,.34), (1.-soft(.05+.03*kh.y,.055+.03*kh.y,abs(kx),fp))*cov(q2.y,-.07,-.03+.11*kh.z*kh.z,fp)*step(.3,kh.y)); }          // low table with cups and bottles
  c = mix(c, n.pc*1.35, n.pm); { vec2 q3 = p+w.sl*1.1; float lx = mod(q3.x,.80)-.40; vec2 d = vec2(lx/.10,(q3.y-(H-.13))/.12); float dd = dot(d,d); c = mix(c, vec3(1.5,.95,.50)*(1.7-dd), 1.-soft(.9,1.,dd,pw.x*9.)); c += vec3(1.,.55,.22)*.10*exp(-dd*.4); }
  e = mix(e, c*.85, open); s.albedo = mix(vec3(.62,.585,.51)*mix(1.,.62,g), vec3(.014), open); s.rough = .85; s.f0 = .03; s.emissive = e*lc*paper; float wd = max(1.-paper,pil); s.albedo = mix(s.albedo, vec3(.075,.045,.030)*(.8+.4*vnoise(vec2(p.x*50.,p.y*5.))), wd); s.emissive *= 1.-wd; s.rough = mix(s.rough,.45,wd); s.ao *= mix(1.,.7,smoothstep(H-.2,H,p.y)); }

// --- OFFICE_WINDOW: window of a modern building -------------------------------------------------------------------------------------------------------------------------------------
void officeWindow(inout Surf s, Pane w, Inside n, vec3 Ng){
  vec3 A = n.A, B = n.B, C = n.C, h = n.h; vec2 sz = w.sz, p = w.p, pw = w.pw; float fp = n.fp, mu = floor(sz.x/1.1+.5), mP = sz.x/max(mu,1.), fr = 1.-cov(p.x,.045,sz.x-.045,pw.x)*cov(p.y,.05,sz.y-.045,pw.y); if (mu > 1.5) fr = max(fr, covP(p.x+.02,mP,.0,.04,pw.x)); fr = max(fr, step(1.9,sz.y)*cov(p.y,sz.y*.74,sz.y*.74+.035,pw.y));
  vec3 lt = A.z<.55 ? vec3(1.,.72,.42) : A.z<.85 ? vec3(.86,.94,1.) : vec3(1.,.42,.62), c = B.z<.4 ? vec3(.55,.50,.42) : B.z<.7 ? vec3(.35,.24,.15) : vec3(.38,.42,.45); float gl = 0.;
  if (n.face==1) { if (w.rd.y > 0.) { c = vec3(.6); gl = 3.*covP(h.z,1.4,.5,.62,fp*2.)*covP(h.x,1.6,.2,1.4,fp); } else c = vec3(.26,.17,.10); } else if (n.face==2) { float k = floor(h.x/.42), r = floor(h.y/.36); vec3 v = hash32(vec2(k+B.x*70.,r)); c = mix(c, mix(vec3(.12,.08,.05), dye(v.x)*1.4, cov(fract(h.x/.42),.08,.9,fp*2.4)*cov(fract(h.y/.36),.08,.4+.5*v.y,fp*3.))*1., step(.4,C.y)*step(h.y,1.9)*saturate(1.6-fp*6.)); }
  vec3 e = (c*corner(h,n.lo,n.hi)*(1.1-.12*h.z)+gl)*lt*n.lit*uLamp*1.5+c*vec3(.05,.06,.08)*(1.-uNight)*exp(-h.z*.6); e = mix(e, n.pc*lt*1.4*n.lit*uLamp, n.pm);
  float bl = C.x<.45 ? soft(1.-C.x*1.6,1.-C.x*1.6+.01,p.y/sz.y,pw.y) : 0.; bl *= mix(.75,1.,covP(p.y,.05,.0,.036,pw.y)); e = mix(e, vec3(.55,.50,.42)*lt*n.lit*uLamp*.7, bl);
  s.albedo = mix(vec3(.012), vec3(.45,.43,.39), bl*.8); s.rough = .05; s.f0 = .07; s.emissive = e*(1.-fr); s.N = normalize(Ng+w.T*(A.x-.5)*.012+w.B*(A.y-.5)*.012); s.albedo = mix(s.albedo, vCol.rgb, fr); s.rough = mix(s.rough,.42,fr); s.f0 = mix(s.f0,.04,fr); s.N = normalize(mix(s.N,Ng,fr)); s.ao *= mix(1.,.7,smoothstep(sz.y-.3,sz.y,p.y)*(1.-fr)); }

// --- CURTAIN_WALL: uv in metres. bays 1.6 m, storeys 3.8 m (floor line at v = 0) --------------------------------------------------------------
void curtainWall(inout Surf s, Pane w, Inside n, vec3 Ng){
  const vec2 cell = vec2(1.6,3.8); vec2 p = vUv, pw = w.pw, ci = floor(p/cell), f = p-ci*cell; float sd = floor(vSeed*255.+.5); vec3 ty = n.A;
  float fade = 1.-smoothstep(.28,.85,max(pw.x/cell.x,pw.y/cell.y)); float cap = ty.x<.3 ? .20 : .09, ex = w.sl.x*cap, ey = w.sl.y*.06; float ph = .92;
  float mw = .032, front = covP(p.x+.5*cell.x,cell.x,.5*cell.x-mw,.5*cell.x+mw,pw.x), whole = covP(p.x+.5*cell.x,cell.x,.5*cell.x-mw+min(-ex,0.),.5*cell.x+mw+max(-ex,0.),pw.x); float side = max(whole-front,0.);
  float sp = covP(p.y,cell.y,.0,ph,pw.y); float tr = max(covP(p.y+.4,cell.y,.4-.03+min(-ey,0.),.4+.03+max(-ey,0.),pw.y), covP(p.y+.4,cell.y,.4+ph-.02+min(-ey,0.),.4+ph+.02+max(-ey,0.),pw.y));
  vec3 r = hash32(ci+vec2(sd*3.1,sd)); float bay = floor(ci.x/5.); vec3 fl = hash32(vec2(bay+sd*7., ci.y+sd)); float pOn = .58; float on = mix(pOn, step(1.-pOn,fl.x), smoothstep(.0,.6,fade));
  // open-plan floor behind five bays
  vec3 h = n.h; int face = n.face; float fp = n.fp;
  vec3 wc = mix(vec3(.52,.50,.46), hash32(vec2(fl.y*99.,3.))*.5+.1, step(.8,fl.z)), c = wc; float em = 0.;
  if(face==1){ if(w.rd.y>0.){ c = vec3(.50); em = covP(h.x,2.4,.5,1.9,fp)*covP(h.z,1.7,.6,.95,fp*2.2); } else c = vec3(.10,.10,.11); } else if(face==2) c = mix(c, vec3(.06,.05,.05), covP(h.x+fl.y*4.,2.7,.0,.9,fp)*step(h.y,2.2));
  c = c*corner(h,n.lo,n.hi)*(1.25/(1.+.05*sq(h.z-3.)))+em*vec3(5.);
  { vec2 q = vec2(p.x-bay*5.*cell.x,f.y)+w.sl*2.4; float k = floor(q.x/1.7); vec2 dh = hash22(vec2(k,ci.y+sd)); float dk = step(q.y,1.02)+step(.35,dh.x)*covP(q.x,1.7,.35+.5*dh.y,.85+.5*dh.y,fp)*step(q.y,1.36)*step(1.10,q.y); c = mix(c, c*.30+vec3(.012), saturate(dk)*.85*fade); }
  c = mix(c, n.pc*1.1*uLamp, n.pm*fade*on);
  float bl = step(.62,r.x)*soft(cell.y-(.35+1.9*r.y)-.02, cell.y-(.35+1.9*r.y)+.02, f.y, pw.y)*fade; vec3 lc = fl.z<.6 ? vec3(1.,.84,.62) : vec3(.88,.96,1.);
  vec3 e = c*lc*mix(.035,1.5*uLamp,on); e = mix(e, vec3(.55,.54,.50)*lc*mix(.05,.42*uLamp+.05,on), bl*.85); e = mix(lc*mix(.05,.55*uLamp+.05,on), e, fade);
  // coated glass reflects like a dark tinted mirror (metal = 1 so that F0 is the tint and there is no diffuse)
  vec3 F0 = mix(vec3(.10), vCol.rgb, .42)*mix(.42,.60,ty.y); F0 *= 1.+.18*(r.z-.5)*fade; vec2 u = (f-vec2(.5*cell.x,ph+.5*(cell.y-ph)))/cell;
  vec2 wv = ((r.xy-.5)*vec2(.026,.020)+vec2(u.x,u.y*.6)*.010+.0016*vec2(sin(f.y*4.+r.x*20.),sin(f.x*5.+r.y*20.)))*mix(.35,1.,fade); s.N = normalize(Ng+w.T*wv.x+w.B*wv.y);
  s.metal = 1.; s.albedo = F0; s.rough = .045+.05*(1.-fade); s.emissive = e*(1.-sp)*(vCol.rgb*.5+.5);
  s.albedo = mix(s.albedo, F0*(ty.z<.5?.45:.9)+.02, sp); s.rough = mix(s.rough,.12,sp);
  float mt = saturate(max(whole,tr)); vec3 mc = ty.y<.5 ? vec3(.42,.42,.43) : ty.y<.8 ? vec3(.09,.09,.10) : vec3(.34,.25,.16); mc *= mix(1.,.45,side/max(whole,.02));
  s.albedo = mix(s.albedo, mc, mt); s.rough = mix(s.rough,.36,mt); s.emissive *= 1.-mt; s.N = normalize(mix(s.N, Ng-w.T*sign(ex)*.55*side/max(whole,.02), mt)); s.ao *= 1.-.35*mt*(1.-front);
}
#endif
// --- LANTERN: paper over bamboo rings, a flame or bulb inside. Brightest where one looks straight through the paper at it --------------------------------------------------------------
void lantern(inout Surf s, Pane w, vec3 V, vec3 Ng, float em){
  float H = max(w.sz.y,.05), y = vUv.y*H, n = clamp(floor(H/.030+.5),7.,34.), P = H/n, pwy = w.pw.y, sd = vSeed*37.; float nv = saturate(dot(Ng,V)), f = abs(fract(y/P)-.5)*2., vis = saturate(1.5-pwy/P*1.2);
  float cap = 1.-cov(vUv.y,.062,.938,pwy/H), rib = mix(.16, smoothstep(.74,.97,f), vis), pl = mix(1., .88+.24*vnoise(vec2(vUv.x*60.,vUv.y*24.)+sd), vis)*(.86+.28*vnoise(vec2(vUv.x*7.+sd,vUv.y*5.)));
  // a body with a flame in it: the paper right before the flame is nearly white, towards the rim one looks along the paper and sees only its own deep colour. Mean over the ball as before, but nine to one between the middle and the rim
  float v = (vUv.y-.40)*2., hot = pow(nv,3.2)*exp(-v*v*2.6), core = .13+.50*nv*exp(-v*v*.7)+1.55*hot, fl = 1.+.05*sin(uTime*(5.+3.*vSeed)+sd)*sin(uTime*2.3+sd*2.); vec3 c = vCol.rgb; float cm = max(c.r,max(c.g,c.b));
  vec3 e = c*mix(vec3(1.,.42,.14), vec3(1.,.78,.48), saturate(core-.15))+vec3(1.,.50,.17)*cm*.34*hot;
  s.emissive = e*em*uLamp*core*pl*(1.-.55*rib)*fl*(1.-cap)*.46; s.albedo = mix(c*.74*(1.-.30*rib)*pl, vec3(.012,.010,.009), cap); s.rough = mix(.52,.20,cap); s.f0 = .04; s.trans = .30*(1.-cap); s.transCol = c;
  s.N = normalize(Ng+w.B*(fract(y/P)-.5)*-.60*vis*(1.-cap)); }

// Signs come nearer than their pixels are fine. Magnified, the step between two texels is taken in the middle half of a texel instead of over its whole width: letters keep a clean edge without stairs. Otherwise a sharper mip
vec4 signTex(vec2 uv){ vec2 n = vec2(textureSize(uSignTex,0)), t = uv*n-.5, f = fract(t), fw = max((abs(gUx)+abs(gUy))*n, vec2(1e-4)); vec2 k = saturate(1.6-fw*1.6), g = smoothstep(.16,.84,f); return textureGrad(uSignTex, (floor(t)+mix(f,g,k)+.5)/n, gUx*.62, gUy*.62); }
void specialSurf(inout Surf s, int id, vec3 V, vec3 Ng, float em){
  if (id <= 42 || id == 48 || id == 50 || id == 52) {
  #ifndef SURF_LITE
    Pane w = pane(Ng, V); Inside n; vec2 k = vec2(vSeed*255.+.5, 3.7); n.A = hash32(k); n.B = hash32(k+vec2(0.,37.6)); n.C = hash32(k+vec2(0.,73.4));
    n.lit = vMat.z < 77. ? 0. : (em > 0. ? em/3. : step(n.A.y,.66))*(.38+1.25*n.B.x*n.B.x+.30*n.C.z);          // some houses save oil, some have company
    vec3 ro = vec3(w.p,0.), rn = n.A.zxy; vec2 pq = w.p; float ph = 1.62, pz = 1.3, on = 0., sit = 0.;                 // room box and one person per interior type
    if (id == 52) { w.p = vUv; vec2 ci = floor(vUv/vec2(8.,3.8)); ro.xy = vUv-ci*vec2(8.,3.8); n.lo = vec3(-.2,.0,0.); n.hi = vec3(8.2,3.35,7.5); rn = hash32(ci*3.7+k); pz = 1.9; pq = ro.xy+w.sl*pz-vec2(1.+6.*rn.x,0.); on = step(.55,rn.y); }
    else if (id == 42) { n.lo = vec3(-.4,-.10,0.); n.hi = vec3(w.sz.x+.4,max(w.sz.y+.2,2.6),3.9); pz = 2.1; pq = w.p+w.sl*pz+vec2(n.B.z*2.,.1); float c = floor(pq.x/1.25); rn = hash32(vec2(c,n.B.x*77.)); pq.x -= (c+.5+(rn.y-.5)*.4)*1.25; ph = 1.54+.16*rn.y; on = step(.36,rn.z); }
    else if (id == 48) { w.sz.y = clamp(w.sz.y,.3,2.4); w.p = vec2(vUv.x+floor(vSeed*255.+.5)*.37, vUv.y*w.sz.y); ro.xy = w.p; n.lo = vec3(-1e3,-.62,0.); n.hi = vec3(1e3,w.sz.y+.30,2.5); pz = 1.75; pq = w.p+w.sl*pz+vec2(0.,.55); float c = floor(pq.x/.78); rn = hash32(vec2(c,13.+k.x)); pq.x -= (c+.5+(rn.x-.5)*.25)*.78; ph = 1.58+.14*rn.y; sit = 1.; on = step(rn.y,.66); }
    else { float y0 = id == 50 || w.sz.y < 1.55 ? .75 : .0; n.lo = vec3(-.9-n.B.y,-y0-.02,0.); n.hi = vec3(w.sz.x+.9+n.C.y,2.45-y0,2.8+1.4*n.C.z); if (id == 50) n.hi.y = w.sz.y+.35; pq += w.sl*pz-vec2(w.sz.x*(.25+.5*n.C.y),-y0); on = step(n.C.z,.45); sit = id == 50 ? 0. : step(.22,n.C.z); }
    n.h = room(ro, w.rd, n.lo, n.hi, n.face, n.t); n.fp = w.pw.x*(1.+n.t/w.dist); n.pm = on > .5 ? person(pq, rn, ph, sit, w.pw.x*(1.+pz/w.dist), n.pc) : 0.; if (on < .5) n.pc = vec3(0.);
    if (id == 40) shoji(s, w, n, Ng);
    else if (id == 41) lattice(s, w, n, Ng);
    else if (id == 42) shop(s, w, n, Ng, em);
    else if (id == 48) cabin(s, w, n, Ng, em);
    else if (id == 52) curtainWall(s, w, n, Ng);
    else officeWindow(s, w, n, Ng);
  #endif
  } else if (id == 51) {                // LANTERN ---------------------------------------------------
    lantern(s, pane(Ng, V), V, Ng, em);
  } else if (id == 43) {                // SIGN ------------------------------------------------------
    vec4 t = signTex(vUv); if (t.a < .35) discard;
    s.albedo = t.rgb*vCol.rgb; s.rough = clamp(.55+(vMat.z-128.)/128.,.04,1.); s.emissive = t.rgb*vCol.rgb*em;
    if (textureSize(uSurfA,0).x > 400) { vec2 q = vec2(vWPos.x+vWPos.z,vWPos.y)*1.25, qx = vec2(gPx.x+gPx.z,gPx.y)*1.25, qy = vec2(gPy.x+gPy.z,gPy.y)*1.25; vec4 d = textureGrad(uSurfN, vec3(fract(q),38.), qx, qy); s.albedo *= 1.+(d.w-.5)*.22; s.rough = clamp(s.rough+(d.z-.5)*.5,.04,1.); }          // a painted board has been wiped, scratched and rained on
  } else if (id == 44) {                // LEAF: alpha is sharpened by the mip footprint so crowns keep their density far away
    vec4 t = texture(uLeafTex, vUv); vec2 fw = (abs(gUx)+abs(gUy))*float(textureSize(uLeafTex,0).x); float lod = max(0., log2(max(max(fw.x,fw.y),1e-6))); if (t.a*(1.+lod*.28) < .42) discard;
    vec3 c = t.rgb*vCol.rgb; c *= .86+.28*fract(vSeed*13.7); s.albedo = c; s.rough = .52; float gr_ = saturate((c.g-max(c.r,c.b))*7.); s.trans = .85-.42*gr_; s.transCol = pow(max(c,vec3(0.)), vec3(.82))*mix(vec3(1.12,1.,.42),vec3(1.25,.92,.55),gr_);      // green against the low sun glows, but never like a neon tube
    s.f0 = .032; s.specOcc = .55;
    float sn = placeAt(mod(-vWPos.z, uLoop), .5).x*step(1.5,vWPos.y); if (sn > 0.) { float k = sn*smoothstep(.05,.62,Ng.y+(fract(vSeed*7.7)-.5)*.35+(vnoise(vWPos.xz*2.3)-.5)*.5)*smoothstep(.35,.8,vCol.a); s.albedo = mix(s.albedo, vec3(.78,.80,.84), k); s.trans *= 1.-.7*k; s.transCol = mix(s.transCol, vec3(.7,.75,.85), k); s.rough = mix(s.rough,.75,k); }   // snow lies on the pads of the pines
  } else if (id == 45) {                // LIGHT -----------------------------------------------------
    s.albedo = vCol.rgb*.4; s.emissive = vCol.rgb*em; s.rough = .4;
  } else if (id == 46) {                // GLASS -----------------------------------------------------
    float e = 1.-saturate(dot(Ng,V)); s.albedo = vCol.rgb*.022; s.rough = .045; s.f0 = .085; s.emissive = vCol.rgb*em+vec3(.010,.012,.013)*(1.-e*e);
  } else if (id == 47) {                // PAINT: pigment under a clear coat -------------------------
    float nv = saturate(dot(Ng,V)); s.albedo = vCol.rgb*(.92+.08*nv); s.rough = clamp(.42+(vMat.z-128.)/128.,.05,1.); s.coat = 1.; s.emissive = vCol.rgb*em;
  } else {                              // SKIN / PEOPLE ---------------------------------------------
    s.albedo = vCol.rgb; s.rough = .72; s.sheen = .35; s.f0 = .035; s.emissive = vCol.rgb*em; s.trans = .12; s.transCol = vCol.rgb*vec3(1.,.6,.45);
  }
}
#define surfInit surfInitX
#define surfLib surfLibX
`;
