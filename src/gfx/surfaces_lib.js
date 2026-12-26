// GLSL of the 35 library materials (see surfaces.js for the bake). Colours are gamma-space, heights are METRES, uv 0..1 tiles, uSc = metres of one tile along u and v.
// Compiled in GROUPS (four small programs instead of one giant one: much faster to compile on D3D).
// What is what and which way the grain runs: gfx/surf_ids.js.
export const SURF_GROUPS = 4;
export const SURF_LIB = /* glsl */`
uniform sampler2D tNA, tNB; uniform int uId; uniform float uSize; uniform vec2 uSc;
struct Mat { vec3 c, u; float h, r, ao, t; };                  // colour, bare colour, height (m), roughness, ao, t = share of paint (tinted by the vertex colour); 1-t shows the untinted bare colour u
// noise atlas. NA: r cloud(3) g cloud(5) b mottle(22) a grain | NB: r,g cell borders (5,13) b streaks along v (48)  a brushing along v (250)
vec4 na(vec2 uv, float k, float o){ return textureLod(tNA, uv*k+o*vec2(.371,.617), log2(k)); }
vec4 nb(vec2 uv, float k, float o){ return textureLod(tNB, uv*k+o*vec2(.371,.617), log2(k)); }
float ss(float a, float b, float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }      // written out: many calls below run from a high edge to a low one, and for that smoothstep promises nothing
float insw(float d, float w, float p){ p*=.75; return smoothstep(w-p, w+p, d); }    // 0 below w, 1 above, one texel (p metres) wide
float ins(float d, float w){ return insw(d,w,max(uSc.x,uSc.y)/uSize); }
float insu(float d, float w){ return insw(d,w,uSc.x/uSize); }
float insv(float d, float w){ return insw(d,w,uSc.y/uSize); }
float hs(vec2 p){ return hash12(p+17.31); }
vec3 h3(vec2 p){ return hash32(p+5.17); }
// masonry bond. n = units, off = shift of odd rows. d = metres to the joint centre line, f = metres from the unit centre
void bond(vec2 uv, vec2 n, float off, float rad, out vec2 id, out float d, out vec2 f, out vec2 sz){
  float y=uv.y*n.y, row=floor(y), x=uv.x*n.x+off*mod(row,2.), col=floor(x); id=vec2(mod(col,n.x),mod(row,n.y)); sz=uSc/n; f=(vec2(x-col,y-row)-.5)*sz; vec2 q=sz*.5-abs(f); d=min(q.x,q.y); vec2 e=max(rad-q,0.); d=min(d, rad-length(e)); }
// 0..n divided into n UNEVEN cells: index, distance to the lower and to the upper border (in cells)
float jb(float i, float n, float s, float amt){ return i+amt*(hs(vec2(mod(i,n),s))-.5); }
vec3 jc(float x, float n, float s, float amt){ float i=floor(x), a=jb(i,n,s,amt), b=jb(i+1.,n,s,amt); if(x<a){ i-=1.; b=a; a=jb(i,n,s,amt); } else if(x>=b){ i+=1.; a=b; b=jb(i+1.,n,s,amt); } return vec3(mod(i,n), x-a, b-x); }
// scattered round marks: returns 1 inside. n cells, prob, radius range in cells
float dots(vec2 uv, float n, float prob, float r0, float r1, float s, out float rnd){ vec2 p=uv*n, i=floor(p); vec3 h=h3(mod(i,n)+s); rnd=h.z; vec2 c=.5+(h.xy-.5)*.5; vec2 g=hash22(mod(i,n)+s*1.7+3.); float r=mix(r0,r1,g.x*g.x); float w=uSc.x/n; return step(1.-prob,g.y)*(1.-ins(length(p-i-c)*w, r*w)); }

#if GROUP==1 || GROUP==2
// chiselled rock: upper envelope of randomly tilted planes, n chunks per tile
float rock(vec2 uv, vec2 n, float s){ vec2 p=uv*n, i=floor(p), f=p-i; float h=-9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 v=hash32(mod(i+g,n)+s); vec2 r=f-g-v.xy; vec2 t=(hash22(mod(i+g,n)+s+9.7)-.5)*1.3; h=max(h, v.z*.5+dot(r,t)-dot(r,r)*.55); } return h; }
#endif
#if GROUP==0
// ============================================================ TIMBER =======================================================================
// Plain-sawn board: the year rings of a trunk cut by a plane, which gives the long arches. x = metres across, y = 0..1 along the tile (periodic), r = three random numbers of the board,
// fq = rings per metre, k = knot (x across, y along 0..1, z size in m). Returns: latewood line, fibre, slow figure
vec3 grain(float x, float y, vec3 r, float fq, float mm, vec3 k, float len, out float kn){
  vec4 w=na(vec2(x*.35+r.x, y+r.y),1.,r.z*9.), w2=na(vec2(x*2.+r.z, y+r.x),1.,3.); float kd=length(vec2(x-k.x, (fract(y-k.y+.5)-.5)*len*.36)); kn=k.z>.001 ? ss(k.z,k.z*.55,kd) : 0.;
  float X=x+(r.x-.5)*.14+(w.r-.5)*.05, Z=.022+.080*r.y*r.y+.030*sin(6.2832*(y+r.z))+.013*sin(6.2832*(2.*y+r.x))+(w.g-.5)*.055+(w2.b-.5)*.006+(k.z>.001 ? .05*exp(-sq(kd/(k.z*2.4))) : 0.);
  float d=sqrt(X*X+Z*Z), f=fract(d*fq+w2.r*.5), bl=saturate(fq*abs(X)/max(d,.004)*mm*2.-.25); float lw=ss(.15,.82,f)*(1.-ss(.88,1.,f)); lw=mix(lw,.36,bl);
  vec2 q=vec2(x/(mm*uSize)+r.x, y+r.y); float fb=nb(q,1.,0.).a*.55+nb(q,2.,4.).a*.45; return vec3(lw, fb, w.r*.6+w.g*.4); }
// charred, then brushed and weathered cedar, wide boards with a narrow batten over every joint
void woodDark(vec2 uv, inout Mat m){
  float n=8., W=uSc.x/n, mm=uSc.x/uSize, x=uv.x*n, i=floor(x), f=(x-i-.5)*W; vec3 r=h3(vec2(i,5.)), q=h3(vec2(i,23.)); float kn,kb; vec3 g=grain(f,uv.y,r,100.,mm,vec3((q.x-.5)*.09,q.y,.012*step(.45,q.z)),uSc.y,kn);
  float bx=x+.5, bi=mod(floor(bx),n), bf=(fract(bx)-.5)*W; vec3 rb=h3(vec2(bi,61.)); float bw=.0165+.002*rb.x, bat=1.-insu(abs(bf),bw); vec3 gb=grain(bf,uv.y,rb,170.,mm,vec3(0.),uSc.y,kb); g=mix(g,gb,bat); kn*=1.-bat;
  vec4 a1=na(uv,1.,0.), a4=na(uv,4.,1.), b1=nb(uv,1.,3.), sc=nb(vec2(uv.x*5.,uv.y*2.)+(a4.rg-.5)*.03,1.,2.);
  float old=ss(.40,.74,a1.g*.62+mix(q.x,rb.y,bat)*.36), chr=ss(.60,.42,a1.r)*(1.-bat);                   // silvered by the weather | still thick with char
  vec3 c=mix(vec3(.118,.102,.096), vec3(.215,.182,.158), g.x*.62+(g.y-.35)*.75); c=mix(c, vec3(.36,.322,.288)*(.55+.55*g.x+.35*(g.y-.5)), old*.62); c*=.84+.32*mix(q.y,rb.z,bat); c=mix(c,vec3(.085,.075,.072),chr*.55);
  float ck=(1.-insu(sc.g*.022,.0012))*chr; c*=1.-.45*ck; c*=1.-.5*kn; c*=1.-.30*ss(.52,.82,b1.b*.6+a1.b*.4);                                  // alligator cracks in the char, water marks
  float ny=(fract(uv.y*7.+.3)-.5)*uSc.y/7., nail=1.-ins(length(vec2(bf,ny)),.0042), run=(1.-ss(.0,.010,abs(bf)))*ss(-.20,.0,ny)*step(ny,.0)*bat; c=mix(c,c*vec3(1.5,1.12,.82),run*.5); c=mix(c,vec3(.19,.145,.12),nail);
  float edge=ss(bw,bw-.005,abs(bf)); c=mix(c,vec3(.30,.27,.245),bat*(1.-edge)*.35); c*=mix(1.,.62,(1.-bat)*ss(.020,.0,abs(bf)-bw));
  m.c=c; m.r=.80-.12*g.x-.10*(1.-old); m.h=bat*(.0095+.0025*edge)+g.x*.0013*(.6+.8*old)+(g.y-.5)*.0011-ck*.0016-kn*.001+(1.-bat)*(f*(r.z-.5)*.03)+nail*.0012; }
// sun-silvered cedar boards, open joints
void woodCedar(vec2 uv, inout Mat m){
  float n=8., W=uSc.x/n, mm=uSc.x/uSize, x=uv.x*n, i=floor(x), f=(x-i-.5)*W; vec3 r=h3(vec2(i,105.)), q=h3(vec2(i,123.)); float kn; vec3 g=grain(f,uv.y,r,105.,mm,vec3((q.x-.5)*.10,q.y,.013*step(.35,q.z)),uSc.y,kn);
  vec4 a1=na(uv,1.,5.), a4=na(uv,4.,6.), b1=nb(uv,1.,7.); float d=W*.5-abs(f)+(a4.b-.5)*.0012, face=insu(d,.0030);
  float sun=ss(.22,.72,a1.r*.62+q.y*.22+.12); vec3 c=mix(vec3(.415,.330,.255), vec3(.505,.470,.425), sun); c*=.93+.13*q.z; c*=mix(1.06,mix(.60,.70,sun),g.x); c*=.80+.40*g.y; c=mix(c,vec3(.23,.170,.130),kn*.75);
  float ck=ss(.70,.78,nb(vec2(uv.x+r.x,uv.y*2.+r.y),1.,9.).a)*ss(.46,.62,a1.g+.10*q.x); c*=1.-.55*ck;                                                                                   // drying cracks
  c=mix(c, c*vec3(.50,.46,.42), ss(.50,.84,b1.b*.62+a1.g*.40)*.62); c=mix(c,vec3(.36,.37,.27),ss(.62,.80,a1.b*.4+a1.g*.6)*.28);                                                          // rain marks, a breath of algae
  float ny=(fract(uv.y*4.+.5)-.5)*uSc.y/4., nx=abs(f)-W*.29, nail=1.-ins(length(vec2(nx,ny)),.0036), run=(1.-ss(.0,.007,abs(nx)))*ss(-.24,.0,ny)*step(ny,.0); c=mix(c,vec3(.25,.20,.17),run*.42); c=mix(c,vec3(.17,.125,.105),nail);
  m.c=mix(vec3(.052,.043,.038),c*mix(.72,1.,ss(.002,.010,d)),face); m.r=.86-.08*g.x; m.ao=mix(.4,1.,face); m.h=face*.007*ss(.0,.006,d)+(q.x-.5)*.0035+f*(q.y-.5)*.035+g.x*.0011+(g.y-.5)*.0011-ck*.0022-kn*.0006-nail*.0008; }
// hewn post or beam, grain along u: adze marks, long drying cracks, darker with age
void woodBeam(vec2 uv, inout Mat m){
  vec2 v=uv.yx; float mm=uSc.y/uSize, x=.127*sin(6.2832*uv.y); vec4 a1=na(uv,1.,10.), a3=na(uv,3.,11.), a2=na(vec2(uv.x*2.,uv.y),1.,12.); float kn; vec3 r=vec3(.42,.35,.13); vec3 g=grain(x,uv.x,r,125.,mm,vec3(.05,.37,.013),uSc.x,kn);
  vec4 b1=nb(v+vec2(a1.r*.05,0.),1.,3.), b2=nb(v+vec2(a1.g*.04,0.),2.,8.); g.y=b1.a*.55+b2.a*.45;
  vec4 k1=nb(vec2(v.x*2.+a1.r*.07+a1.b*.006,v.y),1.,11.); float ck=ss(.775,.80,k1.b)*ss(.50,.66,a1.g), ck2=ss(.74,.82,nb(vec2(v.x*2.+a1.r*.05,v.y),1.,14.).a)*ss(.42,.60,a1.r);
  vec2 p=vec2(uv.x*22.+(a1.r-.5)*1.5,uv.y*5.+(a3.r-.5)*.8); vec2 ci=floor(p); float ad=1e9; for(int yy=-1;yy<=1;yy++)for(int xx=-1;xx<=1;xx++){ vec2 e=vec2(xx,yy), h=hash22(mod(ci+e,vec2(22.,5.))+3.); vec2 s=ci+e+.5+(h-.5)*.7-p; ad=min(ad,dot(s,s)); }                                              // adze: shallow scoops, ridges between them
  vec3 c=mix(vec3(.385,.305,.232), vec3(.325,.252,.190), a1.g); c*=mix(1.12,.64,g.x*.8); c*=.80+.42*g.y; c=mix(c, vec3(.415,.375,.325), ss(.50,.76,a1.r*.55+a3.g*.45)*.45); c*=.93+.15*a3.b; c=mix(c,vec3(.19,.145,.110),ss(.58,.82,a2.g*.6+a3.r*.4)*.35);
  c*=.92+.12*ss(.1,.6,ad); c=mix(c,vec3(.15,.10,.075),kn*.8); c*=1.-.78*max(ck,ck2*.55);
  m.c=c; m.r=.74-.10*g.x+.08*(a3.b-.5); m.ao=1.-.55*ck; m.h=min(ad,.7)*.0021+g.x*.0005+(g.y-.5)*.0011-ck*.0095-ck2*.0032+(a1.g-.5)*.003; }
// deck planks along v: oiled, worn by feet, held by bamboo nails, tarred joints
void woodDeck(vec2 uv, inout Mat m){
  float n=10., W=uSc.x/n, mm=uSc.x/uSize, x=uv.x*n, i=floor(x), f=(x-i-.5)*W; vec3 q=h3(vec2(i,223.)); float ye=fract(uv.y+q.z), je=min(ye,1.-ye)*uSc.y; float hf=step(.5,ye); vec3 r=h3(vec2(i,205.)); float kn; vec3 g=grain(f,uv.y,r,110.,mm,vec3((q.x-.5)*.08,fract(q.y+.3),.011*step(.50,q.y)),uSc.y,kn);
  vec4 a1=na(uv,1.,15.), a4=na(uv,4.,16.), b1=nb(uv,1.,17.); float d=min(W*.5-abs(f)+(a4.b-.5)*.0010, je+.0008), face=min(insu(W*.5-abs(f)+(a4.b-.5)*.0010,.0026), insv(je,.0020));
  float wear=ss(.36,.70,a1.r*.68+a4.r*.32); vec3 c=mix(vec3(.320,.258,.205), vec3(.415,.356,.292), wear); c*=.88+.22*q.y; c=mix(c,c*vec3(1.04,.97,.90),q.x); c*=mix(1.06,.70,g.x*(.7+.3*wear)); c*=.83+.34*g.y; c=mix(c,vec3(.165,.118,.085),kn*.8);
  c=mix(c, c*vec3(.55,.50,.47), ss(.52,.80,a1.g*.6+b1.b*.4)*.60); float sc=ss(.74,.82,nb(vec2(uv.y*2.+uv.x,uv.x*2.),1.,18.).a)*ss(.5,.65,a4.r); c=mix(c,c*1.18,sc*.5);                        // spilt oil and soot, scratches
  float ny=(fract(uv.y*4.+.125)-.5)*uSc.y/4.+(hs(vec2(i,mod(floor(uv.y*4.+.125),4.)))-.5)*.02, nx=abs(f)-W*.28; float nl=length(vec2(nx,ny)), nail=1.-ins(nl,.0046), rim=(1.-ins(nl,.0085))*(1.-nail); c=mix(c,c*.62,rim*.8); c=mix(c,vec3(.660,.545,.370)*(.85+.3*a4.a),nail);
  m.c=mix(vec3(.060,.048,.042),c*mix(.70,1.,ss(.001,.009,d)),face); m.r=mix(.72,mix(.62,.47,wear)+.10*(a4.b-.5)+.06*g.x,face); m.ao=mix(.5,1.,face); m.h=face*.0045*ss(.0,.006,d)-sq(f/W)*.0045*(q.z-.2)+(q.x-.5)*.0022+g.x*.00055+(g.y-.5)*.0007-kn*.0003+nail*.0006; }
// cypress bark, laid in thick overlapping courses (butts point down the slope = -v)
void shingle(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,19.), a4=na(uv,4.,20.), a9=na(uv,9.,21.), b1=nb(uv,1.,2.); float n=26., m0=18.; vec2 rr=vec2(uv.x*m0+hs(vec2(mod(floor(uv.y*n),n),3.))*m0,0.); float y=uv.y*n+(a4.r-.5)*.30+(a1.r-.5)*.7; float k0=hs(vec2(floor(uv.x*m0*2.),mod(floor(y),n)+9.)); y+=(k0-.5)*.42; float R=floor(y), fy=y-R, rw=mod(R,n); vec3 j=jc(uv.x*m0+hs(vec2(rw,3.))*m0,m0,rw*3.1+1.,.9); vec3 v=h3(vec2(j.x,rw)); float W=uSc.x/m0, H=uSc.y/n;
  float gx=min(j.y,j.z)*W, gap=1.-insu(gx,.0012); float lift=.5+1.*v.y; vec4 f=nb(vec2(uv.x+v.x,uv.y*2.+v.y),2.,1.); float fb=f.a*.6+f.b*.4;
  vec3 c=mix(vec3(.265,.222,.185), vec3(.365,.325,.285), v.x*.6+a1.g*.5-.05); c*=.70+.58*fb; c=mix(c,vec3(.450,.410,.365),ss(.35,.0,fy)*.45*v.z); c*=mix(.42,1.,ss(1.,.66,fy)); c*=1.-.35*gap; c=mix(c,vec3(.215,.190,.160),ss(.52,.82,b1.b*.6+a1.g*.4)*.40);
  float ms=ss(.555,.70,a1.r*.62+a4.b*.38+.05*ss(.6,1.,fy)); c=mix(c,mix(vec3(.190,.215,.115),vec3(.320,.340,.195),a9.b),ms*.60);
  m.c=c; m.r=.92; m.ao=mix(.55,1.,ss(1.,.80,fy))*(1.-.4*gap); m.h=(1.-fy)*.017*lift+(fb-.5)*.0034-gap*.006+ms*.004*(.5+a9.b)+(v.z-.5)*.004*ss(0.,.02,gx); }
// reed thatch: cut ends of reeds, straws down the slope, soft layers, grey with age
void thatch(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,22.), a4=na(uv,4.,23.), a8=na(uv,8.,24.); vec2 q=vec2(uv.x+(a4.r-.5)*.012+(a1.r-.5)*.03,uv.y); vec4 s1=nb(q,1.,0.), s2=nb(vec2(q.x*2.,q.y*3.),1.,5.), s3=nb(vec2(q.x+uv.y,q.y*2.),1.,9.);
  float st=s1.a*.38+s2.a*.42+s3.a*.20; float y=uv.y*5.+(a1.g-.5)*.30+(a4.g-.5)*.10+(st-.5)*.40, fy=fract(y); float cut=mix(.8,1.,ss(.0,.20,fy))*mix(.72,1.,ss(1.,.75,fy));
  vec3 c=mix(vec3(.225,.198,.168), vec3(.500,.445,.360), ss(.24,.80,st)); c=mix(c, c*vec3(.88,.92,.97)*.90, ss(.35,.65,a1.r)*.9); c*=.80+.38*a4.b; c*=mix(.72,1.,cut); c=mix(c,vec3(.200,.170,.140),ss(.66,.80,a8.b*.5+a4.b*.5)*.35); c=mix(c,vec3(.255,.275,.160),ss(.60,.78,a1.g*.6+a4.r*.4)*.5);
  m.c=c; m.r=.95; m.ao=.70+.30*ss(.25,.7,st); m.h=(st-.5)*.015+(1.-fy)*.007+(a4.b-.5)*.005+(a1.r-.5)*.03; }
// cedar bark: long fibrous strips
void bark(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,25.), a4=na(uv,4.,26.); vec2 q=vec2(uv.x+(a1.r-.5)*.07+(a4.r-.5)*.012,uv.y); vec4 s0=nb(q,1.,2.), s1=nb(vec2(q.x,q.y*2.),1.,5.), s2=nb(q,2.,7.); float rg=s0.b*.62+nb(vec2(q.x,q.y),1.,13.).b*.38, fb=s1.a*.5+s2.a*.5; float gr=ss(.30,.58,rg);
  vec3 c=mix(vec3(.170,.135,.115), vec3(.345,.280,.235), gr); c*=.72+.52*fb; c=mix(c,vec3(.400,.360,.320)*(.7+.5*fb),ss(.5,.75,a1.g)*gr*.55); c=mix(c,vec3(.230,.265,.150),ss(.56,.74,a1.r*.55+a4.b*.45)*.40);
  m.c=c; m.r=.93; m.ao=mix(.45,1.,gr); m.h=gr*.020+(fb-.5)*.008+(a4.b-.5)*.006; }
#endif

#if GROUP==1
// ==================================================== ROOF TILES, WALLS, MASONRY ================================================================
// smoked clay (ibushi): silver grey, darker where the smoke was thick, lichen and dust with age. k = random numbers of the tile
void smoked(vec2 uv, vec3 k, inout Mat m, float lod){
  vec4 a2=na(uv,2.,30.), a6=na(uv,6.,31.); vec3 c=mix(vec3(.300,.306,.316), vec3(.365,.369,.374), k.x); c=mix(c,vec3(.245,.250,.262),step(.90,k.y)*.6); c=mix(c,vec3(.430,.415,.390),step(.94,k.z)*.6); c*=.90+.20*a2.r; c*=.93+.14*a6.b;
  m.c=c; m.r=.34+.20*k.y+.26*(a2.g-.5)+.14*(a6.b-.5); m.h+=(a6.b-.5)*.0007*lod; }
// field of pan tiles (sangawara): flat S across u, courses up v
void kawara(vec2 uv, inout Mat m){
  vec2 n=vec2(9.,10.); vec4 a1=na(uv,1.,32.), a5=na(uv,5.,33.), b1=nb(uv,1.,3.); vec2 cl=uSc/n; float cx=floor(uv.x*n.x); vec3 cj=h3(vec2(mod(cx,n.x),88.)); float y=uv.y*n.y+(hs(vec2(mod(cx,n.x),floor(uv.y*n.y+.5)))-.5)*.05, R=floor(y), fy=y-R; float x=uv.x*n.x, t=x-cx; vec3 k=h3(vec2(cx,mod(R,n.y)));
  float pf=.050*(t<.36 ? .40*(.5+.5*cos(3.1416*t/.36)) : t<.80 ? .5-.5*cos(3.1416*(t-.36)/.44) : 1.-.44*(.5-.5*cos(3.1416*(t-.80)/.20)));                      // S: pan, then the roll that covers the edge of the neighbour
  float lip=ss(.030,.0,fy*cl.y); m.h=0.; smoked(uv,k,m,1.);
  vec3 c=m.c; c*=mix(1.,.55,ss(.94,1.,fy)); c*=mix(.70,1.,ss(.0,.05,t)); c*=mix(.86,1.06,ss(.0,.05,pf)); c=mix(c,c*1.18,lip*.35); c=mix(c,vec3(.36,.345,.31),ss(.50,.80,a1.g*.6+b1.b*.4)*ss(.75,.30,abs(t-.36)/.36)*.35); c=mix(c,vec3(.420,.430,.370),ss(.68,.78,a5.b*.6+a1.r*.4)*.45);
  m.c=c; m.r=min(m.r+.06*a1.g,1.); m.ao=mix(.65,1.,ss(1.,.92,fy))*mix(.85,1.,ss(.0,.08,t)); m.h+=pf+(1.-fy)*.018+(k.x-.5)*.004+(k.y-.5)*.02*(t-.5)-ss(.022,.0,fy*cl.y)*.003; }
void tileSkin(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,34.), a3=na(uv,3.,35.), a8=na(uv,8.,36.), b1=nb(uv,1.,5.); m.h=0.; smoked(uv,vec3(a1.g,.35,.3),m,.6); vec3 c=m.c*(.95+.10*a8.a); c=mix(c,vec3(.290,.295,.305),ss(.50,.80,a1.r*.6+a3.g*.4)*.45); c=mix(c,vec3(.470,.475,.440),ss(.72,.80,a3.b*.55+a1.g*.45)*.4);
  m.c=c; m.r=.40+.22*(a1.r-.2)+.10*(a3.b-.5); m.h+=(a3.r-.5)*.0010+(a8.a-.5)*.0002; }
// lime plaster: trowelled, hairline cracks, rain streaks, a few places where the mud below shows
void plaster(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,37.), a3=na(uv,3.,38.), a8=na(uv,8.,39.), b1=nb(uv+(a1.rg-.5)*.02,1.,9.), c1=nb(uv+(a3.rg-.5)*.03,1.,4.); vec4 tw=nb(vec2(uv.x*1.+uv.y*2.,uv.y*2.-uv.x)*1.,1.,2.);
  float cr=(1.-ins(c1.r*.8,.0016))*ss(.50,.62,a1.g), cr2=(1.-ins(c1.g*.3,.0011))*ss(.58,.68,a1.r); cr=max(cr,cr2*.6);
  float sk=a1.r*.50+a3.g*.36+a8.b*.14, sp=ss(.775,.785,sk), rim=ss(.755,.775,sk)*(1.-sp);
  vec3 c=vec3(.900,.885,.850); c*=.955+.09*a1.g; c*=.975+.05*a3.b; c*=.988+.024*tw.a; c=mix(c,vec3(.620,.600,.560),ss(.52,.86,b1.b*.62+a1.r*.42)*.40); c=mix(c,vec3(.75,.71,.63),ss(.55,.75,a1.b*.3+a3.r*.7)*.22); c*=1.-.34*cr;
  m.c=c; m.u=vec3(.560,.455,.330)*(.8+.4*a8.b); m.t=1.-sp; m.r=mix(.80+.10*a3.b,.95,sp); m.h=-sp*.007+rim*.0008-cr*.0016+(a1.g-.5)*.010+(a3.r-.5)*.0032+(tw.a-.5)*.00035+(a8.b-.5)*.0005; }
// namako wall: flat black tiles set on the point, half-round plaster over the joints
void namako(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,40.), a4=na(uv,4.,41.), a9=na(uv,9.,42.), b1=nb(uv,1.,1.); vec2 p=vec2(uv.x+uv.y,uv.y-uv.x)*4.+(a4.rg-.5)*.03, i=floor(p), f=p-i-.5; vec2 u0=vec2(i.x-i.y,i.x+i.y); vec3 k=h3(mod(u0,vec2(8.))+7.); float s=uSc.x/(4.*1.41421); vec2 q=(.5-abs(f))*s; float d=min(q.x,q.y);
  float w=.0235+.0015*(a9.b-.5), rnd=sqrt(max(1.-sq(d/w),0.)), pl=1.-ins(d,w); m.h=0.; smoked(uv,k,m,1.); vec3 t=m.c*vec3(.60,.60,.61); float tr=m.r;
  t=mix(t,vec3(.42,.41,.38),ss(.10,.0,d-w)*.18+ss(.55,.80,b1.b*.6+a1.g*.4)*.25);
  vec3 c=vec3(.885,.870,.835)*(.93+.12*a4.g); c=mix(c,vec3(.55,.53,.49),ss(.50,.82,b1.b*.55+a1.g*.45)*.45); c*=mix(.80,1.,rnd);
  m.c=mix(t*mix(.62,1.,ss(.0,.016,d-w)),c,pl); m.r=mix(tr,.84,pl); m.h=pl*rnd*.021+(1.-pl)*(m.h+dot(f,k.xy-.5)*.004)+(a9.b-.5)*.0007*pl; }
// mud wall: ochre clay with chopped straw
void earth(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,43.), a3=na(uv,3.,44.), a8=na(uv,8.,45.), c1=nb(uv+(a3.rg-.5)*.03,1.,6.), b1=nb(uv,1.,2.); float st=0., sh=0.;
  for(int l=0;l<3;l++){ float n=30.+13.*float(l); vec2 p=uv*n+float(l)*.37, i=floor(p), f=p-i-.5; vec3 h=h3(mod(i,n)+float(l)*19.); vec2 o=(h.xy-.5)*.5; float an=h.z*3.1416; vec2 q=f-o; q=vec2(cos(an)*q.x+sin(an)*q.y,cos(an)*q.y-sin(an)*q.x)*uSc.x/n; float s=step(.42,hs(mod(i,n)+float(l)*7.))*(1.-ins(abs(q.y),.0011+.001*h.x))*step(abs(q.x),.012+.018*h.y); st=max(st,s); sh+=s*h.x; }
  float cr=(1.-ins(c1.g*.18,.0012))*ss(.48,.64,a1.r); vec3 c=mix(vec3(.560,.462,.345), vec3(.625,.535,.415), a1.g); c*=.86+.26*a3.b; c*=.93+.14*a8.b; c=mix(c,vec3(.400,.330,.250),ss(.50,.84,b1.b*.6+a1.r*.4)*.42); c*=1.-.42*cr; c=mix(c,vec3(.700,.625,.480)*(.75+.3*sh),st*.72);
  m.c=c; m.r=.94; m.h=(a3.r-.5)*.006+(a1.g-.5)*.012+(a8.b-.5)*.0026+(a8.a-.5)*.0012+st*.0012-cr*.0022; }
// Fitted boulders: a power diagram over a staggered, jittered lattice. d = metres to the joint, corners rounded by a soft minimum (radius 1/k), id = stone, loc = metres from its centre
void boulders(vec2 uv, vec2 n, float jt, float sz, float k, float s, out float d, out vec2 id, out vec2 loc){
  vec2 cl=uSc/n, p=uv*n, i=floor(p), mr=vec2(0), mg=vec2(0); float mw=0., md=1e9;
  for(int y=-1;y<=1;y++)for(int x=-2;x<=2;x++){ vec2 g=vec2(x,y), c=mod(i+g,n); float o=.5*mod(c.y,2.)+.36*(hs(vec2(c.y,s))-.5); vec3 h=hash32(c+s); vec2 r=(g+vec2(o,0.)+.5+(h.xy-.5)*jt-(p-i))*cl; float w=sq(h.z*h.z*sz*min(cl.x,cl.y)), e=dot(r,r)-w; if(e<md){ md=e; mr=r; mg=g; mw=w; } }
  float a=0.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 g=mg+vec2(x,y), c=mod(i+g,n); float o=.5*mod(c.y,2.)+.36*(hs(vec2(c.y,s))-.5); vec3 h=hash32(c+s); vec2 r=(g+vec2(o,0.)+.5+(h.xy-.5)*jt-(p-i))*cl; float w=sq(h.z*h.z*sz*min(cl.x,cl.y)); vec2 e=r-mr; float l=length(e); if(l>1e-3) a+=exp(-k*(dot(r,r)-w-md)/(2.*l)); }
  d=-log(max(a,1e-9))/k; id=mod(i+mg,n); loc=-mr; }
// castle wall: split boulders, faces roughly dressed and bulging, wedges in the corners between them, deep dark joints
void rampart(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,46.), a3=na(uv,3.,47.), a6=na(uv,6.,48.), b1=nb(uv,1.,2.), a12=na(uv,12.,49.); vec2 w=(a3.rg-.5)*.018+(a6.rg-.5)*.007; float d,e; vec2 id,loc,jd,jl; boulders(uv+w,vec2(8.,8.),.50,1.10,34.,2.,d,id,loc); boulders(uv+w*1.6+.013,vec2(38.,30.),.8,.9,90.,31.,e,jd,jl);
  vec3 v=h3(id+3.), u=h3(id+61.), t=h3(jd+9.); d-=.012+.022*u.z*u.z; d+=(a6.b-.5)*.012; float face=ins(d,.0), blg=1.-exp(-max(d,0.)/(.045+.05*v.z));
  float h1=-.115+blg*(.100+.03*v.x)+dot(loc,(v.yz-.5))*.26*blg; float fc=(a3.r-.5)*.050+(a3.b-.5)*.014+(a6.b-.5)*.012+(rock(uv+w*.4,vec2(26.,22.),12.)-.45)*.085; h1+=fc*blg; h1+=blg*(.018*ss(.0,.5,length(loc))*-1.); 
  float wf=ins(e,.004), h2=-.110+(1.-exp(-max(e-.004,0.)/.022))*(.026+.045*t.x)*step(.22,t.y); float up=ss(-.004,.004,h1-h2);
  vec3 c=mix(vec3(.310,.304,.296), vec3(.475,.460,.436), v.x); c=mix(c,vec3(.440,.404,.360),ss(.55,1.,v.y)*.55); c=mix(c,vec3(.290,.293,.300),ss(.70,1.,v.z)*.6); vec3 c2=mix(vec3(.290,.280,.262),vec3(.400,.382,.352),t.z);
  c=mix(c2*.80,c,up); c*=.80+.42*a6.b; c*=.86+.28*a12.b; c=mix(c,c*vec3(.60,.585,.57),ss(.60,.74,a12.a*.5+a6.g*.5)*.5);                                                                                     // mica and iron spots
  c=mix(c,vec3(.520,.522,.475),ss(.655,.75,a6.b*.42+a3.g*.58)*.36*up); c=mix(c,vec3(.170,.165,.155),ss(.50,.84,b1.b*.64+a1.g*.40)*.52); c=mix(c,vec3(.200,.215,.125),ss(.56,.76,a1.r*.5+a6.b*.2+.30*(1.-ss(.0,.07,d)))*.45);     // lichen, rain, moss near the joints
  float occ=ss(-.118,-.030,max(h1,h2)); c*=mix(.20,1.,occ); m.c=c; m.r=.88+.08*(a12.b-.5); m.ao=mix(.22,1.,occ); m.h=max(h1,h2)+(a12.b-.5)*.0060+(a12.a-.5)*.0026; }
// cut granite: big blocks, pointed all over with a narrow smooth margin
void stoneCut(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,50.), a4=na(uv,4.,51.), a9=na(uv,9.,52.), g3=na(uv,3.,53.), b1=nb(uv,1.,4.); vec2 id,f,sz; float d; bond(uv+(a4.rg-.5)*.0014,vec2(4.,6.),.5,.014,id,d,f,sz); vec3 v=h3(id+11.); d+=(a9.b-.5)*.006; float face=ins(d,.0050), mar=ss(.020,.036,d);
  float sp=g3.a*.6+a1.a*.4; vec3 c=mix(vec3(.545,.530,.505),vec3(.655,.635,.600),v.x); c=mix(c,vec3(.620,.560,.485),v.y*.45); c*=.90+.20*a4.b; c=mix(c,vec3(.225,.220,.215),ss(.60,.72,sp)*.42); c=mix(c,vec3(.800,.780,.745),ss(.62,.74,1.-sp)*.40);                      // black mica, white feldspar
  c=mix(c,vec3(.300,.285,.255),ss(.50,.84,b1.b*.60+a1.g*.42)*.50); c=mix(c,vec3(.340,.350,.240),ss(.58,.76,a1.r*.62+a4.g*.38)*.34); float pt=a9.b*.55+g3.a*.45;
  m.c=mix(vec3(.200,.190,.165)*(.7+.6*a4.g),c,face); m.c*=mix(.62,1.,ss(.0,.022,d)); m.r=mix(.95,.84-.08*(1.-mar),face); m.ao=mix(.5,1.,face); m.h=face*.012*ss(.002,.020,d)+(pt-.5)*.0052*mar*face+(a9.b-.5)*.0010+(a4.r-.5)*.006*face+dot(f,v.yz-.5)*.020*face; }
// worn stone paving: uneven rows of slabs, hollows where people walk, earth and moss in the joints
void paving(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,54.), a4=na(uv,4.,55.), a9=na(uv,9.,56.), g3=na(uv,3.,57.); vec2 w=(a4.rg-.5)*.006; vec3 R=jc(uv.y*6.+w.y*6.,6.,4.,.55); float rx=R.x, H=uSc.y/6., W=uSc.x/4.; vec3 C=jc(uv.x*4.+w.x*4.+hs(vec2(rx,2.))*4.,4.,rx*5.3+2.,.75); vec2 lo=vec2(C.y*W,R.y*H), hi=vec2(C.z*W,R.z*H), q=min(lo,hi); vec3 v=h3(vec2(C.x,rx)+21.);
  float rad=.028, d=min(q.x,q.y); vec2 e=max(rad-q,0.); d=min(d,rad-length(e))+(a9.b-.5)*.006+(a4.b-.5)*.008; float face=ins(d,.0075); vec2 f=(lo-hi)*.5; float worn=ss(.32,.70,a1.r);
  float sp=g3.a*.6+a1.a*.4; vec3 c=mix(vec3(.455,.445,.430),vec3(.585,.565,.530),v.x); c=mix(c,vec3(.520,.460,.395),ss(.6,1.,v.y)*.6); c=mix(c,vec3(.375,.385,.395),ss(.72,1.,v.z)*.7); c*=.86+.28*a4.b; c*=.92+.16*sp; c=mix(c,c*1.10,worn*.6); c=mix(c,vec3(.300,.280,.245),ss(.52,.78,a1.g*.6+a4.r*.4)*.45);
  vec3 jo=mix(vec3(.270,.225,.170),vec3(.235,.275,.120),ss(.42,.60,a1.g))*(.65+.7*a9.b); m.c=mix(jo,c*mix(.72,1.,ss(.0,.030,d)),face); m.r=mix(.96,mix(.86,.66,worn)+.10*(a4.b-.5),face); m.ao=mix(.55,1.,face);
  m.h=face*.012*ss(.003,.026,d)+face*(dot(f,v.xy-.5)*.014-(1.-ss(.0,.35,length(f)))*.005*worn+(a9.b-.5)*.0030*(1.-.6*worn)+(a4.r-.5)*.006)+(1.-face)*(a9.b-.5)*.006; }
#endif

#if GROUP==2
// ==================================================== GROUND, NATURE, PAINT, CITY OF TOMORROW ====================================================
void ground(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,60.), a4=na(uv,4.,61.), a8=na(uv,8.,62.); float r1,r2; vec2 w=(a4.gb-.5)*.01; float p1=dots(uv+w,60.,.30,.05,.32,2.,r1), p2=dots(uv+w.yx,31.,.12,.06,.30,9.,r2); float tr=ss(.36,.66,a1.r*.7+a4.r*.3);
  vec3 c=mix(vec3(.350,.300,.245),vec3(.470,.415,.345),tr); c*=.82+.34*a4.b; c*=.88+.24*a8.b; c*=.94+.12*na(uv,2.,3.).a; c=mix(c,vec3(.310,.250,.190),ss(.54,.76,a1.g*.65+a4.g*.35)*.5); c=mix(c,mix(vec3(.40,.375,.34),vec3(.66,.63,.58),r1),p1*.75); c=mix(c,mix(vec3(.38,.36,.33),vec3(.62,.59,.54),r2),p2*.8);
  m.c=c; m.r=.95-.10*tr; m.h=(a1.r-.5)*.014+(a4.b-.5)*.006+(a8.b-.5)*.0045*(1.-.5*tr)+p1*.0035+p2*.006+(a4.a-.5)*.0014; }
void moss(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,63.); vec2 w=(a1.gb-.5)*.34+(na(uv,2.,61.).rg-.5)*.12; vec4 a4=na(uv+w,4.,64.), a9=na(uv-w.yx*.6,9.,65.), g2=na(uv,2.,66.);          // bent, or the four repeats inside the tile show as a grid
  float cl=a4.b*.55+a9.b*.45, tip=ss(.45,.75,a9.b*.5+g2.a*.5); vec3 c=mix(vec3(.105,.116,.066),vec3(.205,.220,.120),ss(.25,.75,cl)); c=mix(c,vec3(.290,.292,.172),tip*.55*ss(.35,.65,a1.r)); c*=.80+.4*a4.r; c=mix(c,vec3(.320,.270,.170),ss(.60,.76,a1.g*.6+a4.r*.4)*.55);
  m.c=c; m.r=.96; m.ao=.55+.45*ss(.3,.65,cl); m.h=(a4.r-.5)*.030+(a4.b-.5)*.009+(a9.b-.5)*.008+(g2.a-.5)*.006+(a1.r-.5)*.03; }
// cliff: beds of rock that dip a little and break off in blocks at different depths; ledges, water streaks, lichen, moss where earth can lie
void cliff(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,67.), a3=na(uv,3.,68.), a7=na(uv,7.,69.), a14=na(uv,14.,70.), b1=nb(uv,1.,5.); vec2 w=(a1.rg-.5)*.13+(a3.rg-.5)*.045+(a14.rg-.5)*.006; float y=(uv.y+w.y*.62)*10.+.28*sin(6.2832*uv.x); vec3 L=jc(y,10.,6.,.9); vec3 v=h3(vec2(L.x,44.));
  vec3 J=jc((uv.x+w.x)*6.+v.x*6.,6.,L.x+3.,.9), J2=jc((uv.x+w.y*.7)*15.+v.y*15.,15.,L.x*3.+floor(L.y*2.)*.5+7.,.9); vec3 k=h3(vec2(J.x,L.x)+5.), k2=h3(vec2(J2.x,L.x+31.*floor(L.y*2.)));
  float r1=rock(uv+w*.6,vec2(6.,9.),3.), r2=rock(uv+w.yx*.5,vec2(17.,26.),8.), r3=rock(uv+w*.4,vec2(46.,60.),5.); float led=ss(.45,.0,L.z)*step(.3,v.y);
  float h=(a1.g-.5)*.30+(v.y-.5)*.26+(k.x-.5)*.20+(k2.x-.5)*.07+r1*.24+r2*.075+r3*.024+(a7.b-.5)*.012+(L.y-.5)*.10*(v.z-.4)+dot(vec2(J.y-J.z,L.y-L.z),k.yz-.5)*.10;
  float fac=ss(-.05,.8,r1*.45+r2*.35+r3*.2); vec3 c=mix(vec3(.300,.290,.280),vec3(.430,.405,.375),v.x*.6+k.y*.4); c=mix(c,vec3(.410,.345,.280),ss(.55,1.,v.z)*.55); c*=.66+.56*fac; c*=.84+.30*a7.b; c*=.90+.20*a14.b;
  c=mix(c,vec3(.150,.145,.140),ss(.48,.82,b1.b*.60+a1.g*.44)*.60); c=mix(c,vec3(.500,.500,.460),ss(.64,.76,a7.b*.45+a3.g*.55)*.35*fac); c=mix(c,vec3(.175,.200,.105),ss(.52,.76,a1.r*.40+a3.b*.24+led*.42)*.55);
  m.c=c; m.r=.90; m.ao=1.; m.h=h; }
void snow(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,71.), a3=na(uv,3.,72.), a9=na(uv,9.,73.), g2=na(uv,2.,74.); vec3 c=vec3(.945,.952,.965)*(.985+.03*a3.b); c*=.985+.03*g2.a; m.c=c; m.r=.62+.14*a3.b; m.h=(a1.r-.5)*.040+(a3.g-.5)*.010+(a9.b-.5)*.0022+(g2.a-.5)*.0016; }
// urushi: many polished coats. Dust and hair scratches only show in the reflection
void lacquer(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,75.), a4=na(uv,4.,76.); float s1=nb(vec2(uv.x+uv.y,uv.y-uv.x),1.,1.).a, s2=nb(vec2(uv.y*2.-uv.x,uv.x*2.+uv.y),1.,5.).a, sc=ss(.77,.86,s1)*ss(.45,.6,a4.r)+ss(.80,.88,s2)*ss(.5,.65,a1.g), q; float du=dots(uv,60.,.10,.02,.07,3.,q);
  m.c=vec3(.880)*(.965+.05*a1.r)+.05*du; m.r=clamp(.075+.075*ss(.40,.80,a1.g*.7+a4.r*.3)+.06*saturate(sc)+.25*du,.05,.5); m.h=(a1.r-.5)*.0012+(a4.r-.5)*.00010-saturate(sc)*.00002; }
// painted timber (vermilion, black, white: the vertex colour): grain stands through the paint, chips show grey wood, sun side is chalky
void vermilion(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,77.), a4=na(uv,4.,78.), b1=nb(uv+vec2((a1.r-.5)*.02,0.),1.,6.), b2=nb(uv,2.,9.); float fb=b1.a*.55+b2.a*.45; float k=na(vec2(uv.x*2.,uv.y),4.,79.).r*.34+na(vec2(uv.x*2.,uv.y),12.,80.).g*.26+a4.b*.20+a1.g*.22+(fb-.5)*.08; float chip=ss(.826,.843,k), rim=ss(.800,.826,k)*(1.-chip), ck=ss(.70,.90,nb(vec2(uv.x*2.,uv.y),2.,12.).a)*ss(.56,.70,a1.r)*.45;          // cracks as fine as the grain, never slits
  vec3 c=vec3(.905,.885,.875)*(.93+.12*a1.g); c*=.955+.09*fb; c=mix(c,vec3(.95,.93,.91),ss(.45,.75,a1.r)*.18); c=mix(c,c*vec3(.70,.62,.62),ss(.52,.84,b1.b*.6+a4.g*.4)*.30); c*=1.-.25*rim; c*=1.-.5*ck; float dk=ss(.62,.76,a4.r*.5+a1.b*.5); c*=1.-.14*dk;
  vec3 u=mix(vec3(.225,.180,.145),vec3(.380,.335,.285),fb)*(.8+.4*a4.g); m.c=c; m.u=u; m.t=(1.-chip)*(1.-.75*ck); m.r=mix(.46+.18*ss(.35,.75,a1.r)+.08*(fb-.5),.90,chip); m.h=(1.-chip)*.0007+rim*.0004+(fb-.5)*(.0007+.0010*chip)-ck*.0009+(a1.g-.5)*.002; }
// Fine layers: relief and gloss of the last two metres. Their mean is neutral: ao = light and dark round .5, roughness round .5. surfLibX adds them to the material (SURF_F says to which)
void fineWood(vec2 uv, inout Mat m){                                 // fibres along v, open pores as short dashes, hair cracks, a few scratches across
  vec4 a1=na(uv,1.,20.), a4=na(uv,4.,21.); vec2 q=uv+vec2((a1.r-.5)*.012,0.); float fb=nb(q,1.,1.).a*.40+nb(q,2.,4.).a*.38+nb(q,4.,6.).a*.22, po=0.; for(int l=0;l<2;l++){ vec2 n=l==0?vec2(150.,14.):vec2(260.,26.), p=vec2(q.x,uv.y)*n; float c=floor(p.x); p.y+=hs(vec2(mod(c,n.x),float(l)+3.))*n.y; vec2 i=vec2(mod(c,n.x),mod(floor(p.y),n.y)), f=fract(p)-.5; vec3 h=h3(i+float(l)*31.); po=max(po, step(.52,h.x)*(1.-ss(.18,.42,abs(f.x+(h.y-.5)*.3)))*(1.-ss(.20+.25*h.z,.28+.25*h.z,abs(f.y)))); }
  float ck=ss(.76,.83,nb(q,1.,12.).b)*ss(.45,.62,a1.g), sc=ss(.80,.87,nb(vec2(uv.y+uv.x*.0,uv.x),1.,9.).a)*ss(.55,.70,a4.g);
  m.ao=clamp(.5+(fb-.5)*.95-.26*po-.30*ck+.12*sc,0.,1.); m.r=clamp(.5-(fb-.5)*.42+.16*po+.12*ck-.06*sc,.05,1.); m.h=(fb-.5)*.00095-po*.00042-ck*.0010-sc*.00022; }
void fineStone(vec2 uv, inout Mat m){                                // crystals of two sizes, pits, a few bright flakes that shine
  vec4 a2=na(uv,2.,22.), a5=na(uv,5.,23.); vec2 g=vec2(9.); float md=9.; vec2 p=uv*70.+(a5.rg-.5)*2., i=floor(p), f=p-i; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y), h=hash22(mod(i+o,70.)+8.), r=o+h-f; float d=dot(r,r); if(d<md){ md=d; g=mod(i+o,70.); } } vec3 v=h3(g+4.); float r1,r2, p1=dots(uv+(a5.gb-.5)*.02,34.,.40,.05,.22,3.,r1), p2=dots(uv+(a5.br-.5)*.02,70.,.30,.08,.26,6.,r2), fl=step(.93,v.z);
  m.ao=clamp(.5+(v.x-.5)*.42+(a2.a-.5)*.7+(a5.b-.5)*.35-.34*max(p1,p2*.7)+.18*fl,0.,1.); m.r=clamp(.52+(v.y-.5)*.16-.30*fl+.14*p1,.05,1.); m.h=(v.x-.5)*.0011+(a2.a-.5)*.0014+(a5.b-.5)*.0022-p1*.0022-p2*.0010; }
void fineSkin(vec2 uv, inout Mat m){                                 // a surface that somebody polished: the wavy skin of paint, wiping marks, hair scratches, dust
  vec4 a1=na(uv,1.,24.), a3=na(uv,3.,25.), a7=na(uv,7.,26.); float s1=nb(vec2(uv.x+uv.y,uv.y-uv.x)+(a1.rg-.5)*.05,1.,2.).a, s2=nb(vec2(uv.y*2.-uv.x,uv.x*2.+uv.y)+(a1.gb-.5)*.05,1.,7.).a, s3=nb(vec2(uv.x*2.-uv.y,uv.x+uv.y*2.),1.,11.).a, sc=ss(.76,.85,s1)*ss(.42,.62,a3.r)+ss(.78,.86,s2)*ss(.45,.65,a3.g)+ss(.80,.87,s3)*ss(.45,.62,a1.b), q, du=dots(uv,90.,.12,.03,.16,3.,q); sc=min(sc,1.);
  m.ao=clamp(.5+(a3.b-.5)*.30+.20*du+.10*sc-.12*ss(.6,.8,a7.b),0.,1.); m.r=clamp(.5+(a1.g-.5)*.34+(a3.r-.5)*.20+.16*sc+.30*du,.05,1.); m.h=(a7.b-.5)*.00016+(a3.r-.5)*.00030-sc*.00006+du*.00010; }
void concrete(vec2 uv, inout Mat m){                                 // fair-faced: panels 1.8 x .9 m, tie holes, cloudy skin
  vec4 a1=na(uv,1.,12.), a4=na(uv,4.,13.), a8=na(uv,8.,14.), b1=nb(uv,1.,5.); vec2 id,f,sz; float d; bond(uv,vec2(2.,4.),0.,.001,id,d,f,sz); vec3 v=h3(id+2.); float jn=1.-ins(d,.0030); vec2 t=abs(f)-sz*vec2(.25,.25); float th=length(t), hole=1.-ins(th,.0135), cone=1.-ss(.0135,.0165,th);
  vec3 c=vec3(.610,.608,.600)*(.95+.10*v.x); c*=.87+.25*a1.r; c*=.94+.13*a4.b; c*=.97+.06*a8.a; float q; float bug=max(dots(uv+a4.gb*.02,48.,.24,.05,.15,2.,q),dots(uv+a4.br*.02,21.,.16,.04,.10,7.,q)); c=mix(c,vec3(.360,.350,.335),ss(.52,.86,b1.b*.62+a1.g*.42)*.40); c=mix(c,vec3(.74,.735,.725),ss(.60,.78,a1.g*.5+a4.r*.5)*.22);
  c*=1.-.42*bug; c*=1.-.40*jn; c*=1.-.45*hole; m.c=c; m.r=.70+.16*(a4.b-.5)+.10*a1.g; m.ao=1.-.35*hole; m.h=-jn*.004-hole*.012-(cone-hole)*.004-bug*.0035+(a1.r-.5)*.005+(a4.b-.5)*.0009+dot(f,v.yz-.5)*.0018+(a8.a-.5)*.0004; }
void panel(vec2 uv, inout Mat m){                                    // painted sheet-metal cassettes 1.2 x .6 m, open joints, screw heads
  vec4 a1=na(uv,1.,15.), a4=na(uv,4.,16.), b1=nb(uv,1.,8.); vec2 id,f,sz; float d; bond(uv,vec2(2.,4.),0.,.012,id,d,f,sz); vec3 v=h3(id+2.); float face=ins(d,.005); vec2 s=abs(f)-sz*.5+vec2(.045); float sr=length(s), scw=1.-ins(sr,.0065); float k=na(uv,2.,50.).r*.40+na(uv,7.,51.).g*.34+a4.b*.20+a1.g*.16-.02*ss(.0,.05,d); float chip=ss(.775,.785,k)*face;
  vec3 c=vec3(.880)*(.955+.07*v.x); c*=.93+.13*a1.r; c=mix(c,vec3(.50,.48,.45),ss(.50,.84,b1.b*.62+a1.g*.40)*.34); c*=1.-.25*(1.-ss(.0,.012,d))*face; m.c=mix(vec3(.10),c,face); m.u=mix(vec3(.055),vec3(.40,.27,.19)*(.7+.5*a4.a),chip); m.t=face*(1.-chip); m.c*=1.-.35*scw;
  m.r=mix(.9,.36+.16*a1.g+.10*(a4.b-.5)+.35*chip,face); m.ao=mix(.4,1.,face); m.h=face*.0035*ss(.004,.012,d)+scw*.0012+(a1.g-.5)*.0028+dot(f,v.yz-.5)*.004-chip*.0004+(a4.b-.5)*.0002; }
#endif

#if GROUP==3
// ==================================================== METAL, STRAW, CLOTH, PAPER, BAMBOO =========================================================
void gold(vec2 uv, inout Mat m){                                     // leaf in squares of 11 cm: every sheet a little different, wrinkles, seams where two sheets overlap, tiny holes to the red lacquer below
  vec4 a1=na(uv,1.,81.), a4=na(uv,4.,82.), a9=na(uv,9.,83.); vec2 n=vec2(9.), p=uv*n+(a4.rg-.5)*.10+(a9.rg-.5)*.03, i=floor(p), f=p-i; vec3 v=h3(mod(i,n)+7.); float e=min(min(f.x,f.y),min(1.-f.x,1.-f.y)), seam=ss(.050,.030,e)*.6+ss(.012,.0,e)*.4; float wr=nb(vec2(uv.x*2.+uv.y,uv.y*2.-uv.x)+v.xy,1.,3.).g*.5+nb(uv+v.yz,2.,3.).g*.5, wk=ss(.05,.0,wr); float hl=ss(.735,.755,a9.b*.55+a4.b*.35+.12*ss(.04,.0,e));
  vec3 c=mix(vec3(1.,.755,.470),vec3(.990,.725,.425),v.x); c*=.965+.045*v.y; c=mix(c,vec3(1.,.845,.500),seam*.45); c=mix(c,vec3(.820,.560,.260),ss(.50,.80,a1.g*.7+a4.r*.3)*.30); c=mix(c,vec3(.42,.17,.09),hl*.8); m.c=c;
  m.r=clamp(.25+.045*v.z+.07*(a1.r-.5)*2.+.08*wk-.03*seam+.35*hl,.12,.8); m.h=seam*.00006+wk*.00010+(a4.b-.5)*.00022+(a1.g-.5)*.0009+dot(f-.5,v.xy-.5)*.00026-hl*.0001; }
void bronze(vec2 uv, inout Mat m){                                   // brown bronze, verdigris where the rain stands and runs (the shader makes the green parts non-metal)
  vec4 a1=na(uv,1.,84.), a4=na(uv,4.,85.), a9=na(uv,9.,86.), b1=nb(uv,1.,2.); float p=ss(.50,.76,b1.b*.20+a1.g*.42+a4.b*.38+(a9.b-.5)*.10), hi=ss(.58,.75,a1.r*.6+a4.r*.4);
  vec3 c=mix(vec3(.370,.285,.215),vec3(.520,.405,.290),hi); c*=.82+.34*a4.b; vec3 g=mix(vec3(.265,.355,.315),vec3(.400,.505,.455),a9.b*.7+a4.g*.3); c=mix(c,g,p*.85); c=mix(c,vec3(.165,.140,.120),ss(.56,.78,a4.g*.55+a1.b*.45)*.55*(1.-p)); m.c=c; m.r=clamp(.42+.12*(a4.b-.5)+.10*(1.-hi)+.34*p,.2,.95); m.h=(a4.b-.5)*.0016+(a9.b-.5)*.0010+p*.0005+(a1.g-.5)*.004; }
void iron(vec2 uv, inout Mat m){                                     // forged: overlapping hammer marks, black scale, a little rust in the hollows
  vec4 a1=na(uv,1.,87.), a4=na(uv,4.,88.), a9=na(uv,9.,89.); vec2 p=uv*30., i=floor(p), f=p-i; float md=9., m2=9.; vec2 id=vec2(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), h=hash22(mod(i+g,30.)+4.), r=g+.5+(h-.5)*.8-f; float d=dot(r,r)*(.8+.5*h.x); if(d<md){ m2=md; md=d; id=mod(i+g,30.); } else if(d<m2) m2=d; } float ham=min(sqrt(md),.75), rdg=ss(.10,.0,sqrt(m2)-sqrt(md)); vec3 v=h3(id);
  vec3 c=vec3(.235,.230,.230)*(.85+.3*v.x); c=mix(c,vec3(.345,.340,.340),rdg*.55); c*=.84+.32*a4.b; float ru=ss(.62,.80,a1.g*.55+a4.r*.35+a9.b*.10); c=mix(c,vec3(.300,.200,.140)*(.7+.6*a9.b),ru*.75); m.c=c; m.r=clamp(.40+.10*v.y+.12*(a4.b-.5)-.08*rdg+.38*ru,.2,.95); m.h=ham*ham*.0030+(v.z-.5)*.0006+(a9.b-.5)*.0004+ru*.0004; }
void brass(vec2 uv, inout Mat m){                                    // turned and hand-rubbed, tarnish in clouds
  vec4 a1=na(uv,1.,90.), a4=na(uv,4.,91.), a9=na(uv,9.,92.), b1=nb(uv,1.,1.), b2=nb(uv,3.,7.); float br=b1.a*.6+b2.a*.4, ta=ss(.42,.82,a1.g*.62+a4.r*.38), sc=ss(.73,.82,nb(vec2(uv.x+uv.y,uv.y-uv.x),1.,3.).a)*ss(.46,.6,a1.r), sp=ss(.72,.80,a9.b*.6+a4.b*.4);
  vec3 c=mix(vec3(.955,.735,.470),vec3(.905,.660,.385),a1.r); c*=.96+.08*br; c=mix(c,vec3(.700,.475,.275),ta*.30); c=mix(c,vec3(.350,.235,.125),sp*.35); c=mix(c,vec3(1.,.870,.580),sc*.35); m.c=c; m.r=clamp(.23+.08*(br-.5)+.17*ta-.05*sc+.22*sp,.10,.8); m.h=(br-.5)*.00016+(a1.g-.5)*.0009-sc*.00005+(a4.b-.5)*.00025; }
void steel(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,48.), a4=na(uv,4.,49.), b1=nb(uv,1.,1.), b2=nb(uv,3.,7.); float br=b1.a*.6+b2.a*.4, dirt=ss(.44,.88,a1.r*.7+a4.r*.3), sc=ss(.72,.80,nb(vec2(uv.x+uv.y,uv.y-uv.x),1.,3.).a)*ss(.46,.6,a1.g);
  vec3 c=vec3(.765,.768,.775)*(.95+.10*br); c=mix(c,vec3(.59,.575,.555),dirt*.26); c=mix(c,vec3(.86),sc*.3); m.c=c; m.r=clamp(.29+.07*(a1.g-.5)*2.+.08*(br-.5)+.13*dirt-.05*sc,.16,.8); m.h=(br-.5)*.00016+(a1.g-.5)*.0008-sc*.00006; }
// single straws: thin round stalks along +x of q (metres), w = thickness. returns x: roundness 0..1, y: random number of the stalk
vec2 stalk(float y, float along, float n, float s){ float i=floor(y), f=y-i-.5; float k=hs(vec2(mod(i,n),s)); f+=(k-.5)*.3; return vec2(sqrt(max(1.-sq(f*2.05),0.)), k); }
void rope(vec2 uv, inout Mat m){                                     // twisted at 45 degrees, so it is right on a tube (u round) as well as on a strip (u along)
  vec4 a1=na(uv,1.,93.), a4=na(uv,4.,94.); float n=8., x=(uv.x+uv.y)*n+(a4.r-.5)*.10, i=floor(x), f=x-i-.5; vec3 v=h3(vec2(mod(i,n),4.)); float s=sqrt(max(1.-sq(f*2.),0.)); float al=(uv.x-uv.y); vec2 st=stalk((uv.x+uv.y)*n*9.+sin(al*6.2832*4.+v.x*6.)*.9,al,n*9.,3.); vec2 s2=stalk((uv.x+uv.y)*n*6.+sin(al*6.2832*3.+v.y*6.+2.)*1.6,al,n*6.,8.); float r=max(st.x*.9,s2.x*s2.y);
  vec3 c=mix(vec3(.480,.400,.275),vec3(.690,.615,.455),st.y*.6+s2.y*.4); c*=.62+.45*r; c*=mix(.34,1.,ss(.0,.75,s)); c=mix(c,c*vec3(.76,.74,.72),ss(.45,.75,a1.g)*.6); c=mix(c,vec3(.38,.29,.18),ss(.66,.78,a4.b)*.4); m.c=c; m.r=.86; m.ao=mix(.35,1.,ss(.0,.8,s)); m.h=s*.018+r*.0016+(a4.b-.5)*.002-.012; }
void straw(vec2 uv, inout Mat m){                                    // woven mat of whole rice straw (stalks along u) over cords every 10 cm
  vec4 a1=na(uv,1.,95.), a4=na(uv,4.,96.), a9=na(uv,9.,97.); float n=8., cx=uv.x*n, ci=floor(cx), cf=(cx-ci-.5)*uSc.x/n; float N=96.; float y=uv.y*N+(a4.g-.5)*1.6+(a1.r-.5)*3.; vec2 st=stalk(y,uv.x,N,5.+0.*ci); float i=floor(y), odd=mod(i+ci,2.); float bul=cos(cf/(uSc.x/n)*3.1416); vec4 lg=nb(vec2(uv.y*1.,uv.x)+st.y,1.,3.);
  float cord=(1.-ss(.0022,.0040,abs(cf)))*step(.5,odd); vec3 c=mix(vec3(.480,.405,.280),vec3(.700,.630,.470),st.y); c=mix(c,vec3(.530,.515,.350),step(.86,fract(st.y*7.3))*.6); c*=.50+.55*st.x; c*=.86+.26*lg.a; c*=.85+.28*a4.b; c=mix(c,vec3(.415,.320,.190),ss(.56,.78,a1.g*.6+a4.r*.4)*.45); c=mix(c,vec3(.500,.390,.220),cord*.7); c*=mix(.72,1.,ss(.0,.010,abs(cf)));
  m.c=c; m.r=.86; m.ao=.6+.4*st.x; m.h=st.x*.0030+cord*.0022-(1.-bul)*.0+(1.-ss(.0,.012,abs(cf)))*-.002+(a1.r-.5)*.012+(a4.b-.5)*.003; }
void fabric(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,66.), a4=na(uv,4.,67.); float n=96.; vec2 p=uv*n+(a4.rg-.5)*.5, i=floor(p), f=p-i-.5; float o=mod(i.x+i.y,2.); float wa=cos(f.x*3.1416)*(o>.5?1.:.45), we=cos(f.y*3.1416)*(o>.5?.45:1.); float w=max(wa,we); float th=hs(vec2(mod(i.x,n),1.))*.5+hs(vec2(2.,mod(i.y,n)))*.5;
  m.c=vec3(.860)*(.80+.20*w)*(.92+.15*th)*(.94+.12*a1.r)*(.95+.10*a4.b); m.r=.92; m.ao=.82+.18*w; m.h=w*.00050+(a4.b-.5)*.0007+(a1.g-.5)*.0026+(a1.r-.5)*.0016; }
void paper(vec2 uv, inout Mat m){                                    // mulberry paper: long fibres, cloudy thickness
  vec4 a1=na(uv,1.,98.), a4=na(uv,4.,99.), a9=na(uv,9.,100.); float fb=0.; for(int l=0;l<3;l++){ float L=float(l); vec2 w=(na(uv,3.,40.+L).rg-.5)*.05; vec2 q=l==0 ? vec2(uv.x+uv.y,uv.y-uv.x) : l==1 ? vec2(uv.y*2.-uv.x,uv.x*2.+uv.y) : vec2(uv.x-uv.y*3.,uv.y+uv.x*3.); fb+=ss(.72,.86,nb(q+w,1.,L*3.+2.).a)*ss(.40,.62,na(uv,2.,L*5.+8.).g); }
  vec3 c=vec3(.900,.885,.845)*(.95+.09*a4.b); c*=.965+.07*a1.g; c=mix(c,vec3(.965,.955,.925),saturate(fb)*.55); c=mix(c,vec3(.70,.63,.50),ss(.70,.80,a9.b)*.25); m.c=c; m.r=.88; m.h=saturate(fb)*.00018+(a4.b-.5)*.0003+(a1.r-.5)*.002+(a9.b-.5)*.00012; }
void bamboo(vec2 uv, inout Mat m){                                   // poles along u, 6 cm thick, side by side
  float n=8., y=uv.y*n, i=floor(y), f=y-i-.5; vec3 v=h3(vec2(i,3.)), k=h3(vec2(i,17.)); vec4 a1=na(uv,1.,101.), a4=na(uv,4.,102.); float s=sqrt(max(1.-sq(f*2.02),0.)); float xn=uv.x*7.+v.x*7.; vec3 J=jc(xn,7.,i*3.+2.,.45); float nd=min(J.y,J.z)*uSc.x/7.; float sgn=J.y<J.z?1.:-1.; float ridge=ss(.007,.0,nd), scar=ss(.0035,.0010,abs(nd-.0060))*step(0.,sgn), pow_=ss(.05,.0,nd)*step(sgn,0.); vec4 g=nb(vec2(uv.y*3.+v.y,uv.x),1.,2.);
  vec3 c=mix(vec3(.520,.455,.310),vec3(.640,.580,.425),v.y); c=mix(c,vec3(.430,.440,.275),ss(.62,1.,v.z)*.7); c=mix(c,vec3(.400,.315,.215),ss(.78,1.,k.x)*.7); c*=.88+.22*g.a; c*=.86+.26*a1.g; c=mix(c,vec3(.300,.215,.130),ss(.60,.76,a4.b*.5+a1.r*.5)*.45); c=mix(c,vec3(.86,.83,.72),pow_*.45); c=mix(c,vec3(.270,.195,.120),scar*.8); c*=mix(.20,1.,ss(.0,.55,s));
  m.c=c; m.r=.42+.18*a1.r+.10*(a4.b-.5)+.25*(1.-ss(.1,.6,s)); m.ao=mix(.3,1.,ss(.0,.65,s)); m.h=s*.026-.026+ridge*.0030-scar*.002+(g.a-.5)*.0004+(k.y-.5)*.006; }
void reed(vec2 uv, inout Mat m){                                     // blind of split reeds along u, tied with dark thread
  float N=80.; vec4 a1=na(uv,1.,103.), a4=na(uv,4.,104.); vec2 st=stalk(uv.y*N+(a1.r-.5)*.8,uv.x,N,6.); float cx=(fract(uv.x*4.+.5)-.5)*uSc.x/4., th=1.-insu(abs(cx),.0024), hg=ss(.012,.004,abs(cx)); float nd=ss(.006,.0,abs(fract(uv.x*2.+st.y*7.)-.5)*uSc.x/2.); vec4 g=nb(vec2(uv.y+st.y,uv.x),1.,3.);
  vec3 c=mix(vec3(.420,.355,.258),vec3(.625,.565,.440),st.y); c*=mix(.22,1.,ss(.0,.6,st.x)); c*=.86+.24*g.a; c*=.86+.28*a1.g; c=mix(c,vec3(.36,.27,.16),nd*.4); c=mix(c,vec3(.150,.140,.130)*(.7+.5*st.x),th); c*=1.-.15*hg*(1.-th); m.c=c; m.r=.68+.12*a4.b; m.ao=mix(.4,1.,ss(.0,.7,st.x)); m.h=st.x*.0032+th*.0014+(a1.g-.5)*.004; }
#endif

void material(int id, vec2 uv, inout Mat m){
  #if GROUP==0
    if(id==1) woodDark(uv,m); else if(id==2) woodCedar(uv,m); else if(id==3) woodBeam(uv,m); else if(id==4) woodDeck(uv,m); else if(id==5) shingle(uv,m); else if(id==6) thatch(uv,m); else if(id==30) bark(uv,m);
    else { vec4 a=na(uv,1.,77.); m.c=vec3(.955)*(.985+.03*a.r); m.r=.60+.08*(a.g-.5); m.h=(a.b-.5)*.0003; }
  #elif GROUP==1
    if(id==7) kawara(uv,m); else if(id==8) tileSkin(uv,m); else if(id==9) plaster(uv,m); else if(id==10) namako(uv,m); else if(id==11) earth(uv,m); else if(id==12) rampart(uv,m); else if(id==13) stoneCut(uv,m); else paving(uv,m);
  #elif GROUP==2
    if(id==15) ground(uv,m); else if(id==16) moss(uv,m); else if(id==17) cliff(uv,m); else if(id==18) snow(uv,m); else if(id==19) lacquer(uv,m); else if(id==20) vermilion(uv,m); else if(id==33) concrete(uv,m); else if(id==34) panel(uv,m); else if(id==36) fineWood(uv,m); else if(id==37) fineStone(uv,m); else if(id==38) fineSkin(uv,m);
    else { vec4 a=na(uv,1.,80.), b=nb(uv,1.,4.), a2=na(uv,2.,83.); m.c=vec3(a.r, ss(.42,.95,b.b*.62+a.g*.42), a2.g); m.t=a.b; m.r=.5; }        // MACRO: large-scale variation maps (raw values)
  #else
    if(id==21) gold(uv,m); else if(id==22) bronze(uv,m); else if(id==23) iron(uv,m); else if(id==24) brass(uv,m); else if(id==25) rope(uv,m); else if(id==26) straw(uv,m); else if(id==27) fabric(uv,m); else if(id==28) paper(uv,m); else if(id==29) bamboo(uv,m); else if(id==31) reed(uv,m); else steel(uv,m);
  #endif
}
`;
// which program bakes which layer
export const SURF_GROUP_OF = id => id <= 6 || id === 30 ? 0 : id <= 14 ? 1 : id <= 20 || (id >= 32 && id <= 34) || id >= 36 ? 2 : 3;
