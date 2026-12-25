// ---------------------------------------------------------------------------
// GLSL for the "special" surface ids (>= 40): windows with parallax-correct rooms, curtain walls, shop fronts, train windows, glass,
// car paint, leaves, skin.  Owner: "surfaces" module.
//
// This chunk is pasted into every surface shader right after surfLib()/tbn() (materials.js). It also swaps two of them by macro:
//   surfLib  -> surfLibX  : same signature; one extra fetch adds 21 m scale variation (blotches, rain streaks, roughness) so that tiles never
//                           read as tiles, and keeps rust / primer / bare brick out of the vertex-colour tint. Call it as before, with uvs in
//                           metres, then  s.albedo *= vCol.rgb.
//   surfInit -> surfInitX : takes the screen derivatives of vUv / vWPos once, in straight-line code at the top of main().
// Materials that never show windows / curtain walls / shops / train interiors can set  defines: { SURF_LITE: 1 }  to compile much faster.
// Procedural lines are box filtered (cov / covP), random per-cell values fade to their mean before a cell gets smaller than ~2 pixels.
// ---------------------------------------------------------------------------
export const SPECIAL_PARS = /* glsl */`
vec2 gUx, gUy; vec3 gPx, gPy;
Surf surfInitX(){ gUx=dFdx(vUv); gUy=dFdy(vUv); gPx=dFdx(vWPos); gPy=dFdy(vWPos); return surfInit(); }

void surfLibX(inout Surf s, int id, vec2 uvm, float bump){
  vec4 P = SURF_P[id], Q = SURF_Q[id]; vec3 uv = vec3(uvm*P.x, float(id));
  vec4 a = texture(uSurfA, uv), n = texture(uSurfN, uv), m = texture(uSurfA, vec3(uvm*vec2(1./21.,1./16.), 32.));
  vec3 c = toLin(a.rgb); c *= 1.+Q.x*(m.r*1.3+m.b*.7-1.); c = mix(c, c*vec3(.50,.47,.43), Q.y*m.g*1.3);
  s.albedo = P.w > .5 ? mix(c/max(vCol.rgb, vec3(.012)), c, a.a) : c;
  vec3 tn = vec3((n.xy*2.-1.)*bump*P.z, 0.); tn.z = sqrt(max(1.-dot(tn.xy,tn.xy), .05));
  s.N = normalize(tbn(s.N, vWPos, uvm)*tn);
  s.rough = clamp(n.z+Q.z*((m.b-.5)*1.6+(m.g-.2)*.5), .06, 1.); s.ao *= mix(1., n.w, .85); s.metal = P.y;
}

// --- helpers -----------------------------------------------------------------------------------------------------------------------------
// share of a pixel (width w, centred on x) covered by the interval [a,b]; covP: the same, repeated with period P
float cov(float x, float a, float b, float w){ w = max(w,1e-4); return saturate((min(b,x+w*.5)-max(a,x-w*.5))/w); }
float covP(float x, float P, float a, float b, float w){ w = min(w,P); x = mod(x,P); return saturate(cov(x,a,b,w)+cov(x-P,a,b,w)+cov(x+P,a,b,w)); }
float soft(float a, float b, float x, float w){ return smoothstep(a-w*.5, b+w*.5, x); }
struct Pane { vec3 T, B; vec2 sz, p, pw; vec3 rd; vec2 sl; float dist; };   // unit tangents, size in m of one uv unit, position (m), pixel size (m), view ray (right, up, into the wall), ray slope
Pane pane(vec3 Ng, vec3 V){
  Pane w; vec3 a = cross(gPy,Ng), b = cross(Ng,gPx); float det = dot(gPx,a); float sg = det<0.?-1.:1.; vec3 U = (a*gUx.x+b*gUy.x)*sg, W = (a*gUx.y+b*gUy.y)*sg; det = max(abs(det),1e-12);
  float lu = max(length(U),1e-12), lw = max(length(W),1e-12); w.T = U/lu; w.B = W/lw; w.sz = min(vec2(det/lu, det/lw), vec2(40.)); w.p = vUv*w.sz; w.pw = (abs(gUx)+abs(gUy))*w.sz*.8;
  w.rd = vec3(-dot(V,w.T), -dot(V,w.B), max(dot(V,Ng),.02)); w.sl = clamp(w.rd.xy/w.rd.z, -6., 6.); w.dist = distance(cameraPosition, vWPos); return w; }
// ray / box interior (z from 0 to hi.z). face: 0 side wall, 1 floor/ceiling, 2 back wall
vec3 room(vec3 ro, vec3 rd, vec3 lo, vec3 hi, out int face, out float t){
  vec3 k = 1./mix(vec3(-1e-4), vec3(1e-4), step(0.,rd)); k = mix(1./(rd+1e-6), k, step(abs(rd),vec3(1e-4)));
  vec3 e = (mix(lo,hi,step(0.,rd))-ro)*k; t = min(min(e.x,e.y),e.z); face = t==e.z ? 2 : t==e.y ? 1 : 0; return ro+rd*t; }
float corner(vec3 h, vec3 lo, vec3 hi){ vec3 q = min(h-lo, hi-h); q = saturate(q*2.2+.0); vec3 g = .55+.45*q; return g.x*g.y*g.z/max(min(g.x,min(g.y,g.z)),.01); }
// muted clothing / packaging colours from three random numbers; k = share of saturated ones
vec3 cloth(vec3 r, float k){ vec3 hue = .5+.5*cos(6.2831853*(r.x+vec3(.0,.36,.64))); vec3 dull = mix(vec3(.030,.034,.050), vec3(.40,.37,.32), r.y*r.y); hue *= hue; hue = mix(vec3(dot(hue,vec3(.35,.5,.15))), hue, .72); return r.z < k ? hue*vec3(.46,.29,.22)*(.45+.8*r.y)+.012 : dull; }
// standing person in metres: q.x across, q.y above the floor of its layer; h = body height. returns coverage; c = shaded colour
float person(vec2 q, vec3 r, float h, float w, out vec3 c){
  w = max(w,.016); q.x += .035*sin(q.y*2.6+r.y*6.)*(r.z-.3);                                                   // soft edge (behind glass, out of focus) and a relaxed stance
  vec2 hq = (q-vec2(.05*(r.x-.5),h-.125))*vec2(1.15,.90); float hl = length(hq), hd = 1.-soft(.088,.104,hl,w); float sh = h-.29; float bw = .225-.045*smoothstep(sh-.18,sh-.7,q.y)-.165*smoothstep(sh-.11,sh+.02,q.y);
  float u = q.x/max(bw,.03), nk = cov(q.x,-.05,.05,w)*step(q.y,h-.12)*step(sh-.05,q.y); float bd = max((1.-soft(bw-.012,bw+.012,abs(q.x),w))*(1.-smoothstep(sh-.01,sh+.05,q.y)), nk);
  vec3 cl = cloth(hash32(r.xz*91.3), .26); cl = mix(vec3(dot(cl,vec3(.3,.5,.2))), cl, .72)*.85; float fd = vnoise(vec2(q.x*13.+r.x*40.,q.y*5.+q.x*6.)); vec3 leg = r.z<.5 ? vec3(.030,.040,.080) : vec3(.045,.040,.036); float up = smoothstep(h*.50-.01,h*.50+.01,q.y); c = mix(leg*(1.-.6*cov(q.x,-.012,.012,w)), cl, up);
  float arm = up*(1.-smoothstep(.0,.040,abs(abs(q.x)-(bw-.080)))); c *= (.35+.75*sqrt(max(1.-u*u*.92,0.)))*(.62+.38*smoothstep(h*.45,sh,q.y))*(1.-.34*arm)*(.68+.50*fd)*(1.+.30*clamp(u*(r.y-.5)*2.,-1.,1.));
  vec3 sk = mix(vec3(.40,.25,.17), vec3(.12,.065,.042), smoothstep(.45,.85,r.x)); float ha = max(smoothstep(h-.135,h-.10,q.y+.35*abs(hq.x)), step(.62,r.y)); vec3 hc = mix(sk, r.z>.75 ? vec3(.20,.13,.07) : vec3(.022,.016,.013), ha)*(.45+.65*sqrt(max(1.-hl*hl*95.,0.)));
  c = mix(c, sk*.6, nk*(1.-up*.0)*step(sh+.03,q.y)); c = mix(c, hc, hd); return max(hd,bd); }

// Everything the four interior shaders share is evaluated ONCE per pixel (three seed hashes, one box trace, one person layer): keeps the compiled shader small.
struct Inside { vec3 A, B, C, lo, hi, h, pc; int face; float t, fp, pm; };
#ifndef SURF_LITE
// --- WINDOW: double-hung sash window of an old building. uv 0..1 over the opening ------------------------------------------------------------
void windowSurf(inout Surf s, Pane w, Inside n, vec3 Ng, bool office){
  vec3 A = n.A, B = n.B, C = n.C; vec2 sz = w.sz, p = w.p;
  float fs = min(.055, sz.x*.09), ft = .06, fb = .085; float mid = office ? sz.y*.68 : sz.y*.5; float rh = office ? .018 : .026;
  vec2 g = p+w.sl*(p.y>mid ? .035 : .075), pw = w.pw;                                                     // glass sits behind the frame, lower sash deeper
  float mu = office ? (sz.x>1.7?1.:0.) : step(.42,A.x)+step(.78,A.x);                                      // muntins: 1/1, 2/2, 3/3
  float mP = sz.x/(mu+1.);
  float fF = 1.-cov(p.x,fs,sz.x-fs,pw.x)*cov(p.y,fb,sz.y-ft,pw.y); fF = max(fF, cov(p.y,mid-rh,mid+rh,pw.y)); if(mu>.5) fF = max(fF, covP(p.x+mP*.5,mP,mP*.5-.011,mP*.5+.011,pw.x));
  float fR = 1.-cov(g.x,fs,sz.x-fs,pw.x)*cov(g.y,fb,sz.y-ft,pw.y); if(p.y<mid) fR = max(fR, cov(g.y,mid-rh,mid+rh*2.,pw.y)); fR *= 1.-fF; float fr = max(fF,fR);
  // window dressing just behind the glass: drapes, venetian blind, roller shade, or nothing
  vec2 c = p+w.sl*.13, cu = c/sz; float kind = B.x; float lit = step(1.-mix(.30,.70,uNight), A.y); vec3 warm = mix(vec3(1.,.56,.24), vec3(1.,.80,.56), A.z*A.z); if(office) warm = mix(vec3(1.,.80,.55),vec3(.86,.95,1.),step(.6,A.z));
  float dr = 0.; vec3 dc = vec3(.62,.57,.48); float thru = .30;
  float fold = .5+.5*sin(cu.x*(38.+30.*C.y)+1.3*sin(cu.y*2.+C.x*9.)+C.z*6.); float ffade = saturate(1.6-pw.x*60./sz.x); fold = mix(.5,fold,ffade);
  if(!office && kind<.42){ float sw = .15+.20*C.x+.05*sin(cu.y*3.+C.y*5.); dr = max(1.-soft(sw,sw+.01,cu.x,pw.x/sz.x), soft(.99-sw*(.6+.8*C.z),1.-sw*(.6+.8*C.z),cu.x,pw.x/sz.x)); dc = C.y<.45 ? vec3(.66,.62,.53) : C.y<.62 ? vec3(.44,.17,.11) : C.y<.78 ? vec3(.52,.38,.16) : vec3(.20,.28,.30); dc *= .45+.55*fold; thru = .22; }
  else if(!office && kind<.58){ dr = .80; dc = vec3(.70,.68,.62)*(.72+.28*fold); thru = .55; }                             // sheer
  else if(kind<(office?.70:.80)){ float hb = 1.-(office?.75:.92)*C.x*C.x-.10; float sl2 = covP(c.y,.030,.0,.019,pw.y); dr = soft(hb-.004,hb+.004,cu.y,pw.y/sz.y)*mix(.86,1.,sl2); dc = mix(vec3(.72,.69,.62), vec3(.55,.50,.42), step(.6,C.y))*(.62+.38*sl2); thru = .16; }
  else if(kind<.90){ float hb = .95-.60*C.x; dr = soft(hb-.004,hb+.004,cu.y,pw.y/sz.y); dc = mix(vec3(.74,.68,.55), vec3(.33,.38,.31), step(.75,C.y))*(1.-.35*cov(cu.y,hb,hb+.02,pw.y/sz.y)); thru = .34; }
  // the room
  vec3 lo = n.lo, hi = n.hi, h = n.h; int face = n.face; float fp = n.fp;
  vec3 wall = B.z<.35 ? vec3(.60,.50,.36) : B.z<.55 ? vec3(.34,.40,.33) : B.z<.72 ? vec3(.50,.28,.19) : B.z<.85 ? vec3(.30,.38,.44) : vec3(.62,.59,.52); vec3 rc = wall;
  if(face==1) rc = w.rd.y>0. ? vec3(.68,.66,.61) : vec3(.24,.14,.08);
  else if(face==2){ vec2 q = vec2(h.x-sz.x*.5+(C.x-.5), h.y); float pic = cov(q.x,-.32,.30,fp)*cov(q.y,.75,1.35,fp), pin = cov(q.x,-.26,.24,fp)*cov(q.y,.81,1.29,fp); rc = mix(rc, vec3(.09,.06,.04), pic); rc = mix(rc, B*.5+.08, pin);
    float dx = q.x+(C.y-.5)*3.; float shelf = cov(dx,-.55,.55,fp); if(C.z>.45) rc = mix(rc, vec3(.16,.09,.05)+.32*hash12(floor(vec2(dx*22.,h.y*3.3))+B.x*50.)*step(.16,fract(h.y*3.3))*saturate(1.5-fp*22.), shelf*step(h.y,1.75)); else rc = mix(rc, vec3(.045,.03,.025), cov(dx,-.42,.42,fp)*step(h.y,1.35)); }
  if(office && face==1 && w.rd.y>0.) rc += 2.6*covP(h.x,1.8,.5,1.1,fp)*covP(h.z,1.6,.5,1.0,fp*2.)*lit;
  vec3 L = vec3(sz.x*(.25+.5*C.x), hi.y-.55, hi.z*.45); float ll = dot(h-L,h-L); float glow = 2.1/(1.+ll*.80)+.10; float sky = exp(-h.z*.55)*.75+.10;
  vec3 e = rc*corner(h,lo,hi)*mix(vec3(.62,.72,.90)*sky*mix(.24,.012,uNight), warm*glow*mix(1.55,2.3,uNight), lit);
  { vec3 q = L-vec3(g,0.); float tc = dot(q,w.rd)/dot(w.rd,w.rd); float dl = length(q-w.rd*max(tc,0.)); e += warm*lit*(office?0.:1.)*(5.*(1.-soft(.12,.15,dl,fp))+.10/(.05+dl*dl)*.35); }     // pendant lamp
  if(B.y+A.x*.3>.62){ vec2 q = p+w.sl*.30; float x = (q.x/sz.x-.2-.6*B.y)*sz.x; float lf = .24+.24*C.y, r = length(vec2(x*(1.5-C.x*.6),q.y-.20-lf*.4)); float m1 = vnoise(q*30.+C.xy*50.), m2 = vnoise(q*13.+C.yz*50.);          // pot plant on the sill
    float pl = soft(.42,.58, m1*.55+m2*.45+.55*(1.-r/lf), pw.x*6.)*step(r,lf*1.25); float pot = cov(x,-.075,.075,pw.x)*step(q.y,.17); e = mix(e, mix(vec3(.007,.014,.005),vec3(.045,.065,.018)*(.25+warm*lit),m1*m1), pl*(1.-dr)); e = mix(e, vec3(.10,.04,.02)*(.25+warm*lit), pot*(1.-dr)); }
  e = mix(e, n.pc*mix(vec3(.05),warm*.9,lit), n.pm*(1.-dr));
  e = mix(e, dc*warm*lit*thru*mix(1.4,2.,uNight), dr)*(1.-.35*smoothstep(sz.y-.30,sz.y,p.y));
  // old float glass: slightly wavy, every sash tilted a little
  float low = step(p.y,mid); vec3 tl = hash32(vec2(vSeed*255.+.5,low*9.+1.)); vec2 wv = (tl.xy-.5)*.020; if(!office) wv += .0045*vec2(sin(p.y*8.+p.x*3.+tl.z*20.), cos(p.x*7.-p.y*4.+tl.z*11.))+.0022*vec2(sin(p.y*23.+tl.x*9.),sin(p.x*19.+p.y*9.));
  vec3 gn = normalize(Ng+w.T*wv.x+w.B*wv.y); float grime = .10*smoothstep(.25,.0,min(min(p.x,sz.x-p.x),min(abs(p.y-mid),p.y))*2.);
  s.albedo = mix(vec3(.012+.10*grime), dc, dr*.92); s.rough = .055+grime; s.f0 = .075; s.emissive = e*(1.-fr); s.N = gn;
  vec3 fc = vCol.rgb*(.90+.16*sin(p.x*61.+p.y*3.+tl.x*9.)*.3); fc = mix(fc, fc*.42, fR); fc *= 1.-.30*cov(p.y,0.,.012,pw.y)-.25*cov(abs(p.y-mid),rh,rh+.012,pw.y);
  s.albedo = mix(s.albedo, fc, fr); s.rough = mix(s.rough,.50,fr); s.f0 = mix(s.f0,.04,fr); s.N = normalize(mix(s.N,Ng,fr)); s.ao *= mix(1.,.55,fR)*mix(1.,.72,smoothstep(sz.y-.35,sz.y,p.y)*(1.-fF));
}

// --- CURTAIN_WALL: uv in metres. bays 1.6 m, storeys 3.8 m (floor line at v = 0) --------------------------------------------------------------
void curtainWall(inout Surf s, Pane w, Inside n, vec3 Ng){
  const vec2 cell = vec2(1.6,3.8); vec2 p = vUv, pw = w.pw, ci = floor(p/cell), f = p-ci*cell; float sd = floor(vSeed*255.+.5); vec3 ty = n.A;
  float fade = 1.-smoothstep(.28,.85,max(pw.x/cell.x,pw.y/cell.y)); float cap = ty.x<.3 ? .20 : .09, ex = w.sl.x*cap, ey = w.sl.y*.06; float ph = .92;
  float mw = .032, front = covP(p.x+.5*cell.x,cell.x,.5*cell.x-mw,.5*cell.x+mw,pw.x), whole = covP(p.x+.5*cell.x,cell.x,.5*cell.x-mw+min(-ex,0.),.5*cell.x+mw+max(-ex,0.),pw.x); float side = max(whole-front,0.);
  float sp = covP(p.y,cell.y,.0,ph,pw.y); float tr = max(covP(p.y+.4,cell.y,.4-.03+min(-ey,0.),.4+.03+max(-ey,0.),pw.y), covP(p.y+.4,cell.y,.4+ph-.02+min(-ey,0.),.4+ph+.02+max(-ey,0.),pw.y));
  vec3 r = hash32(ci+vec2(sd*3.1,sd)); float bay = floor(ci.x/5.); vec3 fl = hash32(vec2(bay+sd*7., ci.y+sd)); float pOn = mix(.20,.62,uNight); float on = mix(pOn, step(1.-pOn,fl.x), smoothstep(.0,.6,fade));
  // open-plan floor behind five bays
  vec3 h = n.h; int face = n.face; float fp = n.fp;
  vec3 wc = mix(vec3(.52,.50,.46), hash32(vec2(fl.y*99.,3.))*.5+.1, step(.8,fl.z)), c = wc; float em = 0.;
  if(face==1){ if(w.rd.y>0.){ c = vec3(.50); em = covP(h.x,2.4,.5,1.9,fp)*covP(h.z,1.7,.6,.95,fp*2.2); } else c = vec3(.10,.10,.11); } else if(face==2) c = mix(c, vec3(.06,.05,.05), covP(h.x+fl.y*4.,2.7,.0,.9,fp)*step(h.y,2.2));
  c = c*corner(h,n.lo,n.hi)*(1.25/(1.+.05*sq(h.z-3.)))+em*vec3(5.);
  { vec2 q = vec2(p.x-bay*5.*cell.x,f.y)+w.sl*2.4; float k = floor(q.x/1.7); vec2 dh = hash22(vec2(k,ci.y+sd)); float dk = step(q.y,1.02)+step(.35,dh.x)*covP(q.x,1.7,.35+.5*dh.y,.85+.5*dh.y,fp)*step(q.y,1.36)*step(1.10,q.y); c = mix(c, c*.30+vec3(.012), saturate(dk)*.85*fade); }
  c = mix(c, n.pc*1.1, n.pm*fade*on);
  float bl = step(.62,r.x)*soft(cell.y-(.35+1.9*r.y)-.02, cell.y-(.35+1.9*r.y)+.02, f.y, pw.y)*fade; vec3 lc = fl.z<.6 ? vec3(1.,.84,.62) : vec3(.88,.96,1.);
  vec3 e = c*lc*mix(.035,mix(.85,1.5,uNight),on); e = mix(e, vec3(.55,.54,.50)*lc*mix(.05,.42,on), bl*.85); e = mix(lc*mix(.05,.55,on), e, fade);
  // coated glass reflects like a dark tinted mirror (metal = 1 so that F0 is the tint and there is no diffuse)
  vec3 F0 = mix(vec3(.10), vCol.rgb, .42)*mix(.42,.60,ty.y); F0 *= 1.+.18*(r.z-.5)*fade; vec2 u = (f-vec2(.5*cell.x,ph+.5*(cell.y-ph)))/cell;
  vec2 wv = ((r.xy-.5)*vec2(.026,.020)+vec2(u.x,u.y*.6)*.010+.0016*vec2(sin(f.y*4.+r.x*20.),sin(f.x*5.+r.y*20.)))*mix(.35,1.,fade); s.N = normalize(Ng+w.T*wv.x+w.B*wv.y);
  s.metal = 1.; s.albedo = F0; s.rough = .045+.05*(1.-fade); s.emissive = e*(1.-sp)*(vCol.rgb*.5+.5);
  s.albedo = mix(s.albedo, F0*(ty.z<.5?.45:.9)+.02, sp); s.rough = mix(s.rough,.12,sp);
  float mt = saturate(max(whole,tr)); vec3 mc = ty.y<.5 ? vec3(.42,.42,.43) : ty.y<.8 ? vec3(.09,.09,.10) : vec3(.34,.25,.16); mc *= mix(1.,.45,side/max(whole,.02));
  s.albedo = mix(s.albedo, mc, mt); s.rough = mix(s.rough,.36,mt); s.emissive *= 1.-mt; s.N = normalize(mix(s.N, Ng-w.T*sign(ex)*.55*side/max(whole,.02), mt)); s.ao *= 1.-.35*mt*(1.-front);
}

// --- SHOPFRONT: deep, lit shop. uv 0..1 over the pane. The seed decides the trade: shelves of goods, cafe, clothes, nearly empty showroom; one in 14 is closed. Every shop has two colours of its own -------
void shopFront(inout Surf s, Pane w, Inside n, vec3 Ng){
  vec3 A = n.A, B = n.B; vec2 sz = w.sz, p = w.p, pw = w.pw; float kd = n.C.x, lvl = kd > .93 ? .09 : mix(.50,1.12,n.C.y); int ty = kd < .30 ? 0 : kd < .56 ? 1 : kd < .79 ? 2 : 3;
  float fr = 1.-cov(p.x,.04,sz.x-.04,pw.x)*cov(p.y,.10,sz.y-.05,pw.y); float nB = max(1.,floor(sz.x/1.9+.5)), bP = sz.x/nB; fr = max(fr, nB>1.5 ? covP(p.x+bP*.5,bP,bP*.5-.025,bP*.5+.025,pw.x) : 0.); float tr = step(2.3,sz.y)*cov(p.y,sz.y-.62,sz.y-.575,pw.y); fr = max(fr,tr);
  vec3 h = n.h; int face = n.face; float fp = n.fp; vec3 h1 = cloth(vec3(A.z,.62,0.),1.), h2 = cloth(vec3(fract(A.z+.10+.25*B.y),.35,0.),1.), cream = vec3(.42,.36,.27);
  vec3 wc = ty==1 ? vec3(.17,.090,.052) : ty==2 ? vec3(.45,.43,.40) : ty==3 ? vec3(.40,.39,.38) : A.x<.5 ? vec3(.36,.25,.15) : vec3(.30,.29,.27), c = wc; float em = 0., fall = .40+.95*smoothstep(-.4,2.4,h.y);
  if(face==1){ if(w.rd.y>0.){ c = vec3(.40,.35,.28)*(ty==1 ? .35 : 1.); vec2 q = mod(vec2(h.x+.3,h.z)+.55,1.1)-.55; em = (ty==1 ? 3. : 9.)*(1.-soft(.10,.13,length(q),fp)); } else { float ck = step(.5,fract(h.x*1.1))==step(.5,fract(h.z*1.1)) ? 1. : 0.; c = mix(vec3(.17,.10,.055)*(.86+.28*hash11(floor(h.x*9.)))*(1.-.35*covP(h.x*9.,1.,0.,.06,fp*9.)), vec3(.20,.18,.15)*(.6+.8*mix(.5,ck,saturate(1.5-fp*3.))), step(.5,A.y)); c *= .62+.38*cos(h.x*5.71+1.7)*cos(h.z*5.71); } }
  else {
    vec2 q = vec2(face==2 ? h.x : h.z+7., h.y); float fc = float(face);
    if (ty==0) {                                                                                             // shelves: facings of four of the same thing, two colours and cream
      float sh = .40, r = floor(q.y/sh), y = q.y-r*sh; float iw = .10+.08*hash11(r*3.7+B.x*40.+fc), i = floor(q.x/iw), x = q.x-i*iw; vec3 k = hash32(vec2(floor(i*.25)+B.y*300., r+fc*17.)); float lod = saturate(1.7-fp/iw*1.6);
      vec3 pc = (k.x < .42 ? h1 : k.x < .70 ? h2 : cream)*(.75+.35*hash11(i+r*7.)); float it = cov(x,.010,iw-.010,fp)*cov(y,.035,sh*(.50+.36*k.y),fp); vec3 goods = mix(wc*.30, pc, it)*(.62+.5*smoothstep(sh,.0,sh-y)); goods = mix(goods, vec3(.30,.18,.09), cov(y,.0,.028,fp));
      goods = mix(mix(h1,cream,.5)*.42, goods, lod); c = mix(c, mix(goods,vec3(.10,.06,.035),covP(q.x,1.3,.0,.05,fp)), step(.35,q.y)*step(q.y,2.35)); em = .9*cov(q.y,2.38,2.44,fp);
    } else if (ty==1) {                                                                                      // cafe: panelling, a lit shelf of bottles behind the bar, the board with the prices
      c *= 1.-.45*covP(q.x,.62,.0,.03,fp); float i = floor(q.x/.085), k = hash11(i+fc*31.+B.y*90.); float bt = cov(q.x-i*.085,.014,.071,fp)*cov(q.y,1.30,1.44+.16*k,fp)+cov(q.x-i*.085,.018,.067,fp)*cov(q.y,1.72,1.84+.14*k,fp);
      c = mix(c, vec3(.62,.36,.15), cov(q.y,1.28,2.06,fp)*.8); c = mix(c, k<.5 ? vec3(.10,.045,.012) : k<.8 ? vec3(.03,.06,.025) : vec3(.35,.30,.22), saturate(bt)*saturate(1.8-fp*14.)); c = mix(c, vec3(.05,.028,.016), cov(q.y,1.25,1.29,fp)+cov(q.y,1.68,1.71,fp));
      float bx = mod(q.x,3.4); c = mix(c, vec3(.016)+.30*covP(q.y,.13,.02,.06,fp)*step(.35,hash12(vec2(floor(q.x/.11),floor(q.y/.13))))*step(bx,1.9), cov(bx,.3,2.1,fp)*cov(q.y,2.16,2.72,fp));
    } else if (ty==2) {                                                                                      // clothes: two rails of garments, folded stacks above
      float r = step(1.30,q.y), y = q.y-r*1.02, i = floor(q.x/.055), g = floor(i/9.); vec3 k = hash32(vec2(g+B.y*300., r+fc*17.)); vec3 pc = k.x<.34 ? h1 : k.x<.55 ? h2 : k.x<.78 ? vec3(.035,.040,.060) : cream; float len = 1.12-.42-.30*k.y;
      float gar = cov(y,len,1.10,fp)*step(k.z,.86); c = mix(c, pc*(.55+.75*mix(.5,hash11(i+g*3.),saturate(1.7-fp*22.))), gar*step(.35,q.y)*step(q.y,2.2)); c = mix(c, vec3(.05), cov(y,1.115,1.14,fp)*step(q.y,2.3)); em = .5*cov(q.y,2.40,2.45,fp);
    } else {                                                                                                 // showroom: bare walls, a picture under its own lamp every few metres
      float px = mod(q.x+B.y*3.,2.6); vec2 e = abs(vec2(px-1.3,q.y-1.55)); c *= .55+.75*exp(-3.*dot(vec2(px-1.3,q.y-1.9),vec2(px-1.3,q.y-1.9))); float in_ = cov(e.x,-1.,.55,fp)*cov(e.y,-1.,.40,fp); c = mix(c, vec3(.03), cov(e.x,-1.,.60,fp)*cov(e.y,-1.,.45,fp)); c = mix(c, mix(h1,cream,smoothstep(-.3,.4,sin(q.x*3.+q.y*5.)*.4+q.y-1.5)), in_); }
  }
  vec3 e = (c*fall*corner(h,n.lo,n.hi)*(1.15-.045*h.z)+em);
  e = mix(e, n.pc*1.5, n.pm*step(kd,.93));                                                                   // customers
  { float top = ty==1 ? 1.05 : .62+.18*B.z, zf = 1.15, zb = 1.95; vec2 q = p+w.sl*zf; float zt = w.sl.y < -.02 ? (top-p.y)/w.sl.y : 99.; float onTop = step(zf,zt)*step(zt,zb); vec2 g = p+w.sl*zt;               // display table (the bar of a cafe runs through, a showroom has one plinth): front face, then its top seen from above
    float P = ty==3 ? 5.2 : 2.6, x0 = ty==1 ? -.1 : .45, x1 = ty==1 ? 2.7 : ty==3 ? 1.25 : 1.75, xf = mod(q.x+A.z*P,P), xt = mod(g.x+A.z*P,P), gd = ty==0 ? 1. : ty==2 ? .6 : 0.; vec3 k = hash32(floor(vec2(g.x*3.,zt*4.))+B.z*50.), kf = hash32(vec2(floor(q.x*3.),B.z*50.)); float lodT = saturate(1.6-fp*6.);
    float tt = cov(xt,x0,x1,fp)*onTop, tb = cov(xf,x0,x1,pw.x*1.2), hp = top+(.08+.12*kf.y)*lodT*gd+.02; vec2 cg = fract(vec2(g.x*(ty==0 ? 9. : 3.),zt*(ty==0 ? 10. : 4.)))-.5; vec3 wood = ty==1 ? vec3(.055,.030,.018) : vec3(.12,.066,.035), slab = ty==1 ? vec3(.30,.27,.24) : ty==3 ? vec3(.5) : vec3(.36,.24,.13);
    e = mix(e, mix(slab, (k.x<.5?h1:k.x<.8?h2:cream)*1.5*(1.15-1.5*dot(cg,cg)), .85*lodT*gd)*(1.1-.35*(zt-zf)), tt); e = mix(e, (kf.x<.5?h1:kf.x<.8?h2:cream)*1.3*(.45+.55*smoothstep(top,hp,q.y)), tb*step(q.y,hp)*step(top,q.y)*gd);
    e = mix(e, wood*(.18+1.05*smoothstep(-.1,top,q.y))*(ty==1 ? 1.-.4*covP(q.x,.55,.0,.03,fp) : 1.), tb*step(q.y,top)); e = mix(e, slab*1.2, tb*cov(q.y,top-.035,top,pw.y)); }
  if(ty==2){ vec2 q = p+w.sl*.72; float i = floor(q.x/1.7), x = q.x-(i+.5+.2*(B.y-.5))*1.7, y = q.y; vec3 r = hash32(vec2(i,B.x*91.)); float bw = y<.98 ? .14+.10*(.98-y)*step(.4,r.y) : mix(.14,.215,smoothstep(.98,1.34,y))*(1.-.75*smoothstep(1.38,1.47,y)), bd = (1.-soft(bw-.01,bw+.01,abs(x),fp))*cov(y,mix(.18,.62,r.y),1.47,fp), hd = 1.-soft(.082,.096,length(vec2(x,(y-1.60)*.82)),fp);      // two or three dummies in the window
    vec3 mc = (r.x<.4?h1:r.x<.6?h2:r.x<.8?vec3(.04,.045,.07):cream)*1.25*(.45+.65*sqrt(max(1.-sq(x/max(bw,.02)),0.))); float m = step(r.z,.8); e = mix(e, vec3(.05), cov(x,-.014,.014,fp)*step(y,.7)*m); e = mix(e, mc, bd*m); e = mix(e, vec3(.52,.49,.45)*(.55+.45*smoothstep(1.5,1.7,y)), hd*m); }
  if(ty==1 || (ty==0 && B.x>.6)){ vec2 q = p+w.sl*1.9; float x = mod(q.x+.5,1.)-.5; float y = q.y-(sz.y-.62); float d = length(vec2(x,max(y,0.)*.9+min(y,0.)*1.1)); e = mix(e, vec3(9.,7.2,4.8), 1.-soft(.075,.095,d,pw.x)); e += vec3(1.,.72,.40)*.035/(.02+d*d)*.6; e = mix(e, vec3(.02), cov(x,-.006,.006,pw.x)*step(.08,y)); }     // pendants
  float dec = step(.72,A.z)*cov(p.y,sz.y*.46,sz.y*.46+.045,pw.y); e = mix(e, vec3(.9,.85,.7)*.8, dec*.7);
  e *= lvl*(ty==1 ? vec3(1.06,.90,.68) : ty>1 ? vec3(.90,.99,1.14) : vec3(1.));
  s.albedo = vec3(.012); s.rough = .05; s.f0 = .055; s.emissive = e*vCol.rgb*1.7*(1.-fr); s.N = normalize(Ng+w.T*(A.x-.5)*.008+w.B*(A.y-.5)*.008);
  vec3 fc = B.y<.5 ? vec3(.035,.034,.033) : B.y<.75 ? vec3(.20,.13,.07) : vec3(.32,.32,.32); s.albedo = mix(s.albedo, fc, fr); s.rough = mix(s.rough,.38,fr); s.N = normalize(mix(s.N,Ng,fr));
}

// --- TRAIN_WINDOW: uv.x metres along the car, uv.y 0..1 over the pane. vCol*em = light level ---------------------------------------------------
void trainWindow(inout Surf s, Pane w, Inside n, vec3 Ng, float em){
  float hgt = w.sz.y; vec2 p = w.p, pw = w.pw; vec3 h = n.h; int face = n.face; float fp = n.fp;
  vec3 c; if(face==1){ c = w.rd.y>0. ? vec3(.42,.43,.42)+4.5*(cov(h.z,.55,.75,fp)+cov(h.z,1.85,2.05,fp)) : vec3(.075,.072,.070)*(.85+.3*covP(h.x,.6,0.,.02,fp)); }
  else { float wx = mod(h.x,2.3); vec3 wl = vec3(.36,.355,.33)*(.55+.45*smoothstep(-.5,hgt,h.y)); float pn = cov(wx,.35,1.95,fp)*cov(h.y,.02,hgt-.04,fp); c = mix(wl, vec3(.045,.055,.075), pn); float ad = cov(mod(h.x,.92),.05,.87,fp)*cov(h.y,hgt+.03,hgt+.30,fp); vec3 ar = hash32(vec2(floor(h.x/.92),4.)); c = mix(c, (cloth(ar.zxy,.8)*1.4+.10)*(.7+.6*step(.5,fract(h.x*2.7+ar.x))), ad*.9); }
  { vec2 q = p+w.sl*2.1; float st = cov(mod(q.x,2.3),.30,2.0,fp)*step(q.y,-.02); vec3 sc = mix(vec3(.36,.125,.022), vec3(.035,.075,.17), step(.55,fract(vSeed*7.3)))*(.55+.6*covP(q.x,.45,.03,.42,fp))*(.45+.55*smoothstep(-.5,.0,q.y)); c = mix(c, sc, st); }                  // bench opposite
  for(int i=0;i<2;i++){                                                                                     // seated opposite, (standing, poles), seated with their backs to us
    vec2 q = p+w.sl*(i==0?1.95:.38); float k = floor(q.x/.56); vec3 r = hash32(vec2(k,float(i)*13.+floor(vSeed*255.+.5)*.77)); vec3 pc; float m = person(vec2(q.x-(k+.5+(r.x-.5)*.25)*.56, q.y+1.37), r.zxy, 1.72+.12*r.y, fp, pc)*step(r.y,i==0?.55:.36); c = mix(c, pc*(i==0?1.25:.80), m);
    if(i==0){ c = mix(c, n.pc*1.25, n.pm); float px = mod(p.x+w.sl.x*1.2+.2,1.55)-.775; c = mix(c, vec3(.62,.63,.62)*(.45+.9*smoothstep(-.02,.004,px)), cov(px,-.017,.017,fp)); } }
  float top = smoothstep(-.6,hgt,p.y+w.sl.y*.6); vec3 e = c*(.50+.75*top);
  float ga = 1.-cov(p.y,.022,hgt-.022,pw.y); s.albedo = vec3(.012); s.rough = .05; s.f0 = .065; s.emissive = e*vCol.rgb*em*(1.-ga); s.N = normalize(Ng+w.B*(vUv.y-.5)*.010); s.albedo = mix(s.albedo, vec3(.02), ga); s.rough = mix(s.rough,.7,ga);
}

#endif
void specialSurf(inout Surf s, int id, vec3 V, vec3 Ng, float em){
  if (id <= 42 || id == 48 || id == 50) {
  #ifndef SURF_LITE
    Pane w = pane(Ng, V); Inside n; vec2 k = vec2(vSeed*255.+.5, 3.7); n.A = hash32(k); n.B = hash32(k+vec2(0.,37.6)); n.C = hash32(k+vec2(0.,73.4));
    vec3 ro = vec3(w.p,0.), rn = n.A.zxy; vec2 pq = w.p; float ph = 1.68, pz = 1.1, on = 0.;                 // room box and one standing person per interior type
    if (id == 41) { w.p = vUv; vec2 ci = floor(vUv/vec2(8.,3.8)); ro.xy = vUv-ci*vec2(8.,3.8); n.lo = vec3(-.2,.0,0.); n.hi = vec3(8.2,3.35,7.5); rn = hash32(ci*3.7+k); pz = 1.9; pq = ro.xy+w.sl*pz-vec2(1.+6.*rn.x,0.); on = step(.55,rn.y); }
    else if (id == 42) { n.lo = vec3(-.5,-.12,0.); n.hi = vec3(w.sz.x+.5,max(w.sz.y+.25,2.9),5.5); pz = 3.; pq = w.p+w.sl*pz+vec2(n.B.z*2.,.1); float c = floor(pq.x/2.6); pq.x -= (c+.5)*2.6; rn = hash32(vec2(c,n.B.x*77.)); ph = 1.62+.16*rn.y; on = step(.35,rn.z); }
    else if (id == 48) { w.sz.y = clamp(w.sz.y,.3,2.); w.p = vec2(vUv.x+floor(vSeed*255.+.5)*.37, vUv.y*w.sz.y); ro.xy = w.p; n.lo = vec3(-1e3,-.95,0.); n.hi = vec3(1e3,w.sz.y+.42,2.62); pz = 1.25; pq = w.p+w.sl*pz+vec2(0.,.95); float c = floor(pq.x/1.02); rn = hash32(vec2(c,13.+k.x)); pq.x -= (c+.5+(rn.x-.5)*.25)*1.02; ph = 1.60+.2*rn.y; on = step(rn.y,.42); }
    else { n.lo = vec3(-.9-n.B.y,-.75,0.); n.hi = vec3(w.sz.x+.9+n.C.y,w.sz.y+.55,3.4+1.6*n.C.z); ro.xy += w.sl*.06; pq += w.sl*pz-vec2(w.sz.x*(.3+.4*n.C.y),-.78); on = step(n.C.z,.16); }
    n.h = room(ro, w.rd, n.lo, n.hi, n.face, n.t); n.fp = w.pw.x*(1.+n.t/w.dist); n.pm = on > .5 ? person(pq, rn, ph, w.pw.x*(1.+pz/w.dist), n.pc) : 0.; if (on < .5) n.pc = vec3(0.);
    if (id == 41) curtainWall(s, w, n, Ng);
    else if (id == 42) shopFront(s, w, n, Ng);
    else if (id == 48) trainWindow(s, w, n, Ng, em);
    else windowSurf(s, w, n, Ng, id == 50);
  #endif
  } else if (id == 43) {                // SIGN ------------------------------------------------------
    vec4 t = texture(uSignTex, vUv); if (t.a < .35) discard;
    s.albedo = t.rgb*vCol.rgb; s.rough = clamp(.55+(vMat.z-128.)/128.,.04,1.); s.emissive = t.rgb*vCol.rgb*em;
  } else if (id == 44) {                // LEAF: alpha is sharpened by the mip footprint so crowns keep their density far away
    vec4 t = texture(uLeafTex, vUv); vec2 fw = (abs(gUx)+abs(gUy))*float(textureSize(uLeafTex,0).x); float lod = max(0., log2(max(fw.x,fw.y))); if (t.a*(1.+lod*.28) < .42) discard;
    vec3 c = t.rgb*vCol.rgb; c *= .86+.28*fract(vSeed*13.7); s.albedo = c; s.rough = .52; s.trans = .85; s.transCol = pow(c, vec3(.82))*vec3(1.12,1.,.42); s.f0 = .032; s.specOcc = .55;
  } else if (id == 45) {                // LIGHT -----------------------------------------------------
    s.albedo = vCol.rgb*.4; s.emissive = vCol.rgb*em; s.rough = .4;
  } else if (id == 46) {                // DARK_GLASS ------------------------------------------------
    float e = 1.-saturate(dot(Ng,V)); s.albedo = vCol.rgb*.022; s.rough = .045; s.f0 = .085; s.emissive = vCol.rgb*em+vec3(.010,.012,.013)*(1.-e*e);
  } else if (id == 47) {                // CARPAINT: pigment + aluminium flakes under a clear coat -----
    float px = max(length(gPx),length(gPy)); float mt = step(.45,fract(vSeed*5.31))*.45; vec3 c = vCol.rgb; float k = saturate(1.5-px*260.);
    if (k > 0. && mt > 0.) { vec3 fl = hash32(floor(vOPos.xy*420.)+floor(vOPos.z*420.)*vec2(17.3,5.9))-.5; s.N = normalize(Ng+fl*.16*k); }
    float dust = smoothstep(.62,.12,vOPos.y)*step(-.3,vOPos.y)*.55; float nv = saturate(dot(Ng,V)); c *= mix(1.,.72+.42*nv,mt);
    s.albedo = mix(c, vec3(.17,.15,.125), dust); s.metal = mt*(1.-dust); s.rough = mix(.40,.80,dust); s.coat = 1.-dust*.85; s.emissive = vCol.rgb*em;
  } else {                              // SKIN / PEOPLE ---------------------------------------------
    s.albedo = vCol.rgb; s.rough = .72; s.sheen = .35; s.f0 = .035; s.emissive = vCol.rgb*em; s.trans = .12; s.transCol = vCol.rgb*vec3(1.,.6,.45);
  }
}
#define surfInit surfInitX
#define surfLib surfLibX
`;
