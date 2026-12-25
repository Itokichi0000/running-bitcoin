// GLSL of the 32 library materials (see surfaces.js for the bake). Colours are gamma-space, heights are METRES, uv 0..1 tiles.
// Compiled in GROUPS (four small programs instead of one giant one: much faster to compile on D3D).
export const SURF_GROUPS = 4;
export const SURF_LIB = /* glsl */`
uniform sampler2D tNA, tNB; uniform int uId; uniform float uSize, uScale;
struct Mat { vec3 c, u; float h, r, ao, t; };                  // colour, bare colour, height (m), roughness, ao, t = share of paint (tinted by the vertex colour); 1-t shows the untinted bare colour u
// noise atlas. NA: r cloud(3) g cloud(5) b mottle(22) a grain | NB: r,g cell borders (5,13) b streaks along v  a brushing along v
vec4 na(vec2 uv, float k, float o){ return textureLod(tNA, uv*k+o*vec2(.371,.617), log2(k)); }
vec4 nb(vec2 uv, float k, float o){ return textureLod(tNB, uv*k+o*vec2(.371,.617), log2(k)); }
float ss(float a, float b, float x){ return smoothstep(a,b,x); }
float mpp(){ return uScale/uSize; }                             // metres per texel
float ins(float d, float w){ float p=mpp()*.75; return smoothstep(w-p, w+p, d); }   // 0 below w, 1 above, one texel wide
float hs(vec2 p){ return hash12(p+17.31); }
vec3 h3(vec2 p){ return hash32(p+5.17); }
// masonry bond. n = units, off = shift of odd rows, headers = every 6th course made of headers. d = metres to the joint centre line, f = metres from the unit centre
void bond(vec2 uv, vec2 n, float off, bool headers, out vec2 id, out float d, out vec2 f, out vec2 sz){
  float y=uv.y*n.y, row=floor(y); float r6=mod(row,6.); float nx=n.x, o=off*mod(row,2.); if(headers && r6>4.5){ nx*=2.; o=.25; }
  float x=uv.x*nx+o, col=floor(x); id=vec2(mod(col,nx),row); sz=uScale/vec2(nx,n.y); f=(vec2(x-col,y-row)-.5)*sz; vec2 q=sz*.5-abs(f); d=min(q.x,q.y); d=min(d, max(q.x,q.y)); 
  float rr=min(sz.y*.18,.012); vec2 e=max(rr-q,0.); d=min(d, rr-length(e)); }

#if GROUP==0
// --- brick ------------------------------------------------------------------------------------------------------------------------------
void brick(int id, vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,0.), a3=na(uv,3.,1.), a6=na(uv,6.,2.); vec4 b1=nb(uv,1.,3.);
  vec2 bi,f,sz; float d; bond(uv+(vec2(a3.b,a3.g)-.5)*.0011, vec2(12,36), .5, id==1, bi, d, f, sz);
  vec3 v=h3(bi), w=h3(bi+31.7);
  d += (a6.b-.5)*.0040+(a3.a-.5)*.0022;                                                         // ragged arrises
  float chip = ss(.80,.93,a6.g+.35*w.z-.05)*ss(.02,.0,d); d -= chip*.006;
  float face=ins(d,.0052);
  vec3 c, mo;
  if(id==1){ c=mix(vec3(.47,.215,.165), vec3(.575,.285,.205), v.x); c=mix(c, vec3(.60,.355,.255), ss(.80,1.,v.y)*.8); c=mix(c, vec3(.345,.175,.155), ss(.74,.92,v.z)*.85); c=mix(c, vec3(.235,.165,.16), step(.965,w.x)*.8); mo=vec3(.555,.515,.455); }
  else if(id==2){ c=mix(vec3(.375,.245,.20), vec3(.49,.33,.255), v.x); c=mix(c, vec3(.53,.385,.29), ss(.82,1.,v.y)*.8); c=mix(c, vec3(.245,.17,.155), ss(.70,.95,v.z)*.85); mo=vec3(.40,.365,.325); }
  else if(id==3){ c=mix(vec3(.63,.515,.375), vec3(.735,.62,.465), v.x); c=mix(c, vec3(.77,.67,.53), ss(.8,1.,v.y)*.7); c=mix(c, vec3(.545,.42,.30), ss(.74,.95,v.z)*.8); mo=vec3(.60,.56,.49); }
  else { c=vec3(.80,.785,.75); mo=c; }
  if(id<4){
    c*=.86+.28*a3.b; c*=.93+.14*a6.a; c=mix(c, c*vec3(.50,.47,.48), ss(.66,.80,a6.b+.12*w.y)*.45);  // firing marks, iron spots
    mo*=.80+.32*a3.g; mo*=.92+.16*a6.a; mo=mix(mo, vec3(.27,.245,.22), ss(.47,.74,a1.g)*.55);          // stained, partly re-pointed joints
    c=mix(c, vec3(.74,.71,.67), ss(.56,.74,a1.r*.72+a3.r*.30)*ss(.40,.66,a6.b)*(id==3?.16:.30));       // efflorescence
    c=mix(c, c*vec3(.56,.53,.52), ss(.50,.80,b1.b*.55+a1.g*.45)*.42);                                 // soot streaks
    m.c=mix(mo, c, face); m.c*=mix(.74,1.,ss(-.001,.008,d));
    m.r=mix(.95, .84-.10*v.y+.08*(a3.a-.5), face);
    m.h=face*(.0055*ss(.0,.011,d)-.0008*w.y)+dot(f,(v.xy-.5))*.018*face+(a6.b-.5)*.0011+(a3.a-.5)*.0009+(1.-face)*(a3.a-.5)*.0016;
  } else {                                                                                         // many coats of paint, flaking off
    float fk=a1.g*.42+a6.r*.40+a3.b*.22+(1.-face)*.045; float flake=ss(.700,.715,fk), rim=ss(.67,.703,fk)*(1.-flake);
    vec3 br=mix(vec3(.47,.24,.18), vec3(.36,.19,.16), v.x)*(.8+.4*a3.b); br=mix(vec3(.50,.46,.41), br, face);
    c*=.93+.07*v.x; c*=.90+.18*a1.r; c=mix(c, vec3(.55,.51,.44), ss(.50,.82,b1.b*.6+a1.r*.4)*.38); c*=mix(.80,1.,ss(-.001,.007,d)); c*=1.+.12*rim;
    m.c=c; m.u=br; m.t=1.-flake; m.r=mix(.58+.16*a3.b, .92, flake);
    m.h=ss(-.002,.010,d)*.0042+(a6.b-.5)*.0007+dot(f,(v.xy-.5))*.012+(1.-flake)*.0007+rim*.0005; }
}
// --- cut stone ---------------------------------------------------------------------------------------------------------------------------
void limestone(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,4.), a4=na(uv,4.,5.), a8=na(uv,8.,6.), b1=nb(uv,1.,2.), b2=nb(uv.yx,2.,7.);
  vec2 bi,f,sz; float d; bond(uv+(a4.rg-.5)*.0006, vec2(2,4), .5, false, bi, d, f, sz); vec3 v=h3(bi+3.);
  d+=(a8.b-.5)*.003; float face=ins(d,.0045);
  vec3 c=mix(vec3(.715,.665,.575), vec3(.755,.715,.64), v.x); c=mix(c, c*vec3(1.02,.97,.90), v.y); c*=.955+.09*v.z;
  c*=.90+.20*a4.b; c*=.95+.10*a8.a; c*=.965+.07*b2.b;                                          // bedding
  float pit=ss(.70,.84,a8.b*.75+a4.a*.28);  c*=1.-.24*pit;
  float top=saturate(.5-f.y/sz.y);                                                              // 0 top of the block .. 1 bottom
  float run=ss(.48,.86,b1.b*.65+a1.r*.42)*(.35+.65*(1.-top)); c=mix(c, vec3(.40,.365,.315), run*.44);   // rain-washed soot
  c=mix(c, vec3(.47,.44,.38), ss(.55,.78,a1.g*.6+a4.r*.42)*.26);
  m.c=mix(vec3(.47,.44,.385)*(.75+.4*a4.g), c, face); m.c*=mix(.70,1.,ss(0.,.012,d));
  m.r=mix(.95,.80+.10*(a4.b-.5),face); m.h=face*.006*ss(.003,.013,d)-pit*.0016+(a8.b-.5)*.0016+(a4.a-.5)*.0011+(b2.a-.5)*.0006+dot(f,v.yz-.5)*.0022; }
#endif
#if GROUP==1
// chiselled rock: upper envelope of randomly tilted planes, n chunks per tile
float rock(vec2 uv, float n, float s){ vec2 p=uv*n, i=floor(p), f=p-i; float h=-9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 v=hash32(mod(i+g,n)+s); vec2 r=f-g-v.xy; vec2 t=(hash22(mod(i+g,n)+s+9.7)-.5)*1.1; h=max(h, v.z*.45+dot(r,t)-dot(r,r)*.55); } return h; }
void granite(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,8.), a2=na(uv,2.,9.), a5=na(uv,5.,10.), a9=na(uv,9.,11.);
  vec2 bi,f,sz; float d; bond(uv+(a2.rg-.5)*.0016, vec2(4,8), .5, false, bi, d, f, sz); vec3 v=h3(bi+11.);
  d+=(a5.b-.5)*.010; float face=ins(d,.007);
  float dome=1.-exp(-max(d-.006,0.)/.030);                        // rock-faced: bulging, split along big facets
  vec2 wq=(a5.rg-.5)*.010; float r1=rock(uv+wq,9.,2.+v.x), r2=rock(uv*1.+wq,24.,5.), rk=r1*.75+r2*.32;
  vec3 c=mix(vec3(.545,.51,.455), vec3(.665,.625,.555), v.x); c=mix(c, vec3(.61,.53,.45), v.y*.55); c*=.88+.26*a5.b;
  c=mix(c, vec3(.17,.165,.16), ss(.62,.76,a9.a)*.34); c=mix(c, vec3(.76,.72,.67), ss(.61,.74,1.-a5.a)*.40);             // mica, feldspar
  c=mix(c, vec3(.265,.245,.22), ss(.52,.82,a1.g*.6+a2.b*.4)*.36); c*=.84+.26*ss(-.05,.45,rk);
  m.c=mix(vec3(.40,.375,.335)*(.8+.35*a5.g), c, face); m.c*=mix(.52,1.,ss(0.,.034,d));
  m.r=mix(.96,.86-.10*a5.a,face); m.h=dome*(.014+.012*(v.z-.5)+.058*rk)+(a5.b-.5)*.0030*face+(a9.b-.5)*.0010+dot(f,v.xy-.5)*.05*face; }
// --- concrete, stucco ---------------------------------------------------------------------------------------------------------------------
// scattered round marks: returns 1 inside. n cells, prob, radius range in cells
float dots(vec2 uv, float n, float prob, float r0, float r1, float s, out float rnd){ vec2 p=uv*n, i=floor(p); vec3 h=h3(mod(i,n)+s); rnd=h.z; vec2 c=.5+(h.xy-.5)*.5; vec2 g=hash22(mod(i,n)+s*1.7+3.); float r=mix(r0,r1,g.x*g.x); float w=uScale/n; return step(1.-prob,g.y)*(1.-ins(length(p-i-c)*w, r*w)); }
void concrete(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,12.), a4=na(uv,4.,13.), a8=na(uv,8.,14.), b1=nb(uv,1.,5.);
  float n=20., y=uv.y*n+(a4.r-.5)*.05, bd=floor(y), fy=(fract(y)-.5)*uScale/n; bd=mod(bd,n); vec3 v=h3(vec2(bd,3.)); vec4 g=nb(vec2(uv.y*2.+v.x,uv.x+v.y),1.,0.), g2=nb(vec2(uv.y*5.+v.x,uv.x*2.+v.y),1.,3.);
  float dj=uScale/n*.5-abs(fy), fin=1.-ins(dj,.0022);
  vec3 c=vec3(.595,.58,.55)*(.95+.09*v.z); c*=.86+.26*a1.r; c*=.93+.14*a4.b; c*=.965+.07*a8.a; c*=.965+.07*g.b;
  float q; float bug=max(dots(uv+a4.gb*.02,46.,.30,.05,.16,2.,q), dots(uv+a4.br*.02,19.,.24,.05,.12,7.,q));
  c=mix(c, vec3(.33,.30,.265), ss(.50,.84,b1.b*.62+a1.g*.42)*.46); c=mix(c, vec3(.73,.72,.70), ss(.60,.76,a1.r*.45+b1.b*.55)*.25);     // wet streaks, lime
  float cr=(1.-ins(nb(uv,1.,1.).r*.6,.0022))*ss(.52,.60,a1.g); c*=1.-.55*cr; c*=1.-.45*bug; c*=1.-.24*fin;
  m.c=c; m.r=.84-.10*a4.b-.08*ss(.55,.7,a1.g); m.h=(v.y-.5)*.0026+fin*.0016-bug*.004-cr*.003+(g.a-.5)*.0011+(g2.a-.5)*.0009+(a8.b-.5)*.0012+(a1.r-.5)*.004; }
void panel(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,15.), a4=na(uv,4.,16.), a9=na(uv,9.,17.), b1=nb(uv,1.,8.); vec2 p=uv*2., i=floor(p), f=(p-i-.5)*uScale*.5; vec3 v=h3(i+2.); vec2 q=uScale*.25-abs(f); float d=min(q.x,q.y); float face=ins(d,.009);
  vec2 t=abs(f)-uScale*.25*.58; float th=length(t); float cone=1.-ss(.012,.021,th), hole=1.-ins(th,.012);
  vec3 c=vec3(.635,.625,.60)*(.955+.08*v.x); c*=.88+.23*a1.r; c*=.95+.10*a4.b; c*=.975+.05*a9.a; c=mix(c,c*vec3(1.03,.985,.92),v.y);
  float drip=ss(.50,.82,b1.b)*ss(.0,.25,a1.g-.25); c=mix(c, vec3(.36,.335,.30), drip*.34*ss(-1.,.9,f.y)); 
  float under=(1.-ss(.0,.016,abs(abs(f.x)-uScale*.25*.58)))*(f.y>0.?ss(-.30,.0,t.y)*step(t.y,.0):ss(.30,.0,t.y)*step(.0,t.y)); c=mix(c, c*vec3(.72,.66,.58), under*.55*a4.g*1.4);
  float q1; float bug=dots(uv+a4.gb*.02,52.,.22,.05,.14,4.,q1); c*=1.-.35*bug;
  m.c=mix(vec3(.17,.165,.16), c, face); m.c*=1.-.55*hole; m.c*=mix(.8,1.,ss(.0,.03,d)); m.r=mix(.9,.66+.20*a4.b,face); m.ao=mix(.45,1.,face)*(1.-.5*hole);
  m.h=face*.012*ss(.004,.020,d)-cone*.008-hole*.010-bug*.003+(a1.g-.5)*.006+(a4.b-.5)*.0014+(a9.a-.5)*.0005+dot(f,v.yz-.5)*.0016; }
void stucco(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,18.), a4=na(uv,4.,19.), a7=na(uv,7.,20.), b1=nb(uv,1.,9.), b3=nb(uv+(a4.rg-.5)*.03,1.,4.);
  float cr=(1.-ins(b3.r*.6,.0020))*ss(.46,.58,a1.g), cr2=(1.-ins(b3.g*.23,.0014))*ss(.56,.66,a1.r); cr=max(cr,cr2*.7);
  float sp=ss(.735,.75,a1.r*.55+a4.g*.36+a7.b*.12), rim=ss(.71,.735,a1.r*.55+a4.g*.36+a7.b*.12)*(1.-sp);
  vec3 c=vec3(.80,.78,.735); c*=.90+.18*a1.g; c*=.94+.12*a4.b; c=mix(c,c*1.05,ss(.5,.52,a4.r)*.35); c=mix(c, vec3(.50,.455,.385), ss(.50,.84,b1.b*.6+a1.r*.42)*.40); c*=1.-.5*cr;
  vec3 u=vec3(.50,.47,.42)*(.8+.4*a7.b); m.c=c; m.u=u; m.t=1.-sp; m.r=mix(.86,.95,sp); m.h=-sp*.007+rim*.001-cr*.003+(a7.b-.5)*.0030+(a4.a-.5)*.0016+(a4.r-.5)*.006+(a1.g-.5)*.010; }
// --- glazed tiles ------------------------------------------------------------------------------------------------------------------------------
void vaultTile(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,21.), a4=na(uv,4.,22.), a8=na(uv,8.,23.); float n=8.; vec2 p=vec2(uv.x+uv.y, uv.y-uv.x)*n+(a4.rg-.5)*.03; vec2 i=floor(p), f=p-i; float k=mod(i.x-i.y,4.);
  vec2 c0, sz; if(k<1.5){ c0=vec2(i.x-k+1., i.y+.5); sz=vec2(2.,1.); } else { float j=k-2.; c0=vec2(i.x+.5, i.y+j); sz=vec2(1.,2.); }   // 2:1 herringbone
  vec2 g=p-c0; vec2 q=sz*.5-abs(g); float w=uScale/(n*1.41421); float d=min(q.x,q.y)*w+(a4.b-.5)*.002;
  vec2 cu=vec2(c0.x-c0.y, c0.x+c0.y)/(2.*n); vec2 id=mod(floor(cu*n*2.+.25), n*2.); vec3 v=h3(id+7.); float face=ins(d,.0062);
  vec3 c=mix(vec3(.60,.50,.375), vec3(.735,.645,.50), v.x); c=mix(c, vec3(.54,.405,.29), ss(.78,1.,v.y)*.7); c=mix(c, vec3(.79,.73,.62), ss(.84,1.,v.z)*.5); c*=.91+.18*a4.b; c*=.965+.07*a8.a;
  c=mix(c, vec3(.33,.285,.23), ss(.52,.82,a1.g*.7+a4.r*.3)*.42);
  vec3 mo=vec3(.66,.61,.52)*(.72+.45*a4.g); m.c=mix(mo,c,face); m.c*=mix(.8,1.,ss(.0,.014,d)); m.r=mix(.9,.34+.22*a4.b+.12*v.y,face); m.ao=mix(.75,1.,face);
  m.h=face*.0042*ss(.004,.013,d)+dot(g,v.xy-.5)*w*.030*face+(a4.b-.5)*.0010+(a8.b-.5)*.0004; }
void subway(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,24.), a4=na(uv,4.,25.), a9=na(uv,9.,26.), b1=nb(uv,1.,6.); vec2 bi,f,sz; float d; bond(uv,vec2(8,16),.5,false,bi,d,f,sz); vec3 v=h3(bi+23.), w=h3(bi+61.); float face=ins(d,.0016);
  float chip=step(.955,w.x)*ss(.66,.74,a4.b+.5*ss(.012,.0,d)*a9.r); 
  vec3 c=vec3(.865,.86,.825)*(.965+.05*v.x); c=mix(c,c*vec3(1.,.965,.89),v.y*.7); c*=.975+.05*a4.r; float craze=(1.-ins(nb(uv,4.,2.).g*.022,.00035))*step(.80,w.y); c*=1.-.14*craze; c=mix(c, vec3(.62,.565,.47), ss(.52,.84,b1.b*.6+a1.g*.4)*.30); c=mix(c, vec3(.58,.50,.42), chip);
  m.c=mix(vec3(.42,.395,.355)*(.65+.6*a4.g), c, face); m.r=mix(.88, .11+.07*v.z+.10*ss(.5,.8,a1.g)+.7*chip, face); m.ao=mix(.7,1.,face);
  m.h=face*.0016*(1.-exp(-max(d-.0012,0.)/.0022))-chip*.0012+dot(f,v.xy-.5)*.022*face+(a4.b-.5)*.00018*face+(a1.g-.5)*.0012; }
#endif
#if GROUP==2
// --- ground --------------------------------------------------------------------------------------------------------------------------------
void asphalt(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,27.), a3=na(uv,3.,28.), a7=na(uv,7.,29.), a2=na(uv,2.,30.); vec4 b1=nb(uv+(a3.rg-.5)*.02,1.,5.);
  float gt=min(uSize,1024.); vec2 gi=floor(uv*gt); float g0=hs(gi), g1=hs(floor(uv*gt*.5)+91.); float gr=g0*.45+g1*.35+a1.a*.30-.05; float st=ss(.66,.90,gr), wear=ss(.38,.66,a1.r);
  vec3 c=vec3(.232,.229,.228)*(.92+.16*a3.r); c=mix(c, mix(vec3(.36,.35,.335),vec3(.46,.43,.39),a7.b), st*(.30+.38*wear)); c*=.90+.20*a7.b; c=mix(c, c*vec3(1.17,1.13,1.06), wear*.35);
  float cm=ss(.50,.60,a1.g); float cr=(1.-ins(b1.r*1.1,.005))*cm; float tar=(1.-ins(b1.r*1.1+(a3.b-.5)*.03,.024))*ss(.585,.61,a1.g);
  float fine=(1.-ins(b1.g*.42,.0035))*ss(.60,.70,a1.r); cr=max(cr,fine*.8);
  c=mix(c, vec3(.105,.10,.098), cr*.85); c=mix(c, vec3(.125,.122,.125), tar*.88);
  float oil=ss(.70,.84,a2.g*.62+a3.b*.38+.04); c=mix(c, vec3(.12,.115,.112), oil*.60);
  float slick=ss(.57,.74,a2.r*.65+a1.g*.35);
  m.c=c; m.r=clamp(.86-.06*wear-.13*slick*(1.-st*.4)-.20*oil,.3,1.); m.r=mix(m.r,.42,tar*.9); m.r=mix(m.r,.95,cr*(1.-tar));
  m.h=(gr-.5)*.0040*(1.-.65*tar)*(1.-.4*slick)+st*.0010-cr*(1.-tar)*.007+tar*.0022+(a1.r-.5)*.008+(a3.g-.5)*.002; }
float gum(vec2 uv, float n, float prob, float s, vec4 a){ vec2 p=(uv+(a.gb-.5)*.006)*n, i=floor(p); vec3 h=h3(mod(i,n)+s); float w=uScale/n; vec2 e=(p-i-.5-(h.xy-.5)*.5)*vec2(1.,.75+.5*h.z); return step(1.-prob,hs(mod(i,n)+s*3.1))*(1.-ss(.6,1.,length(e)*w/(.012+.017*h.z))); }
void sidewalk(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,31.), a4=na(uv,4.,32.), a9=na(uv,9.,33.), b2=nb(uv+(a4.rg-.5)*.012,1.,2.); vec2 p=uv*3., i=floor(p), f=(p-i-.5)*uScale/3.; vec3 v=h3(i+9.); vec2 q=uScale/6.-abs(f); float d=min(q.x,q.y)+(a9.b-.5)*.002; float face=ins(d,.0065), rim=ss(.075,.055,d);
  vec3 c=mix(vec3(.545,.53,.50), vec3(.625,.61,.58), v.x); c=mix(c,c*vec3(1.02,.985,.93),v.y); c*=.88+.24*a4.r; c*=.93+.14*a9.b; c=mix(c, c*1.05, rim*.5); c*=.95+.10*a4.a;
  float g=max(max(gum(uv,37.,.12,3.,a4), gum(uv+.37,23.,.10,8.,a4)), gum(uv+.13,61.,.06,5.,a4));
  c=mix(c, vec3(.31,.30,.285), g*(.30+.45*a1.r)); c=mix(c, vec3(.36,.335,.30), ss(.54,.80,a1.g*.62+a4.b*.38)*.42);
  float cr=(1.-ins(b2.r*.9,.0034))*step(.62,v.z)*ss(.40,.55,a1.r); c*=1.-.62*cr;
  m.c=mix(vec3(.20,.185,.165)*(.7+.5*a4.g), c, face); m.c*=mix(.82,1.,ss(.0,.028,d)); m.r=mix(.95,.84-.10*a4.r-.18*g,face); m.ao=mix(.6,1.,face);
  m.h=face*.008*ss(.004,.016,d)-cr*.004+g*.0012+(nb(uv.yx,3.,1.).a-.5)*.0014*(1.-rim)*face+(a9.a-.5)*.0012+(a4.b-.5)*.0018+dot(f,v.yz-.5)*.012; }
// loose stones: two sizes of irregular, individually tilted polyhedra
void stones(vec2 uv, float n, float s, out float d, out vec3 id, out vec2 loc){ vec2 p=uv*n, i=floor(p), f=p-i; float d1=9., d2=9.; id=vec3(0); loc=vec2(0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), c=mod(i+g,n); vec2 h=hash22(c+s); vec2 r=g+.5+(h-.5)*.86-f; float an=h.x*6.283, k=.72+.5*h.y; vec2 q=vec2(cos(an)*r.x+sin(an)*r.y,(cos(an)*r.y-sin(an)*r.x)*k);
    float e=max(max(abs(q.x)*1.02, abs(q.y)*1.06), (abs(q.x)+abs(q.y))*.76); e=mix(e,length(q),.38); if(e<d1){ d2=d1; d1=e; id=hash32(c+s*1.3+.7); loc=q; } else if(e<d2) d2=e; } d=d2-d1; }
void ballast(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,34.), a5=na(uv,5.,35.); vec2 w=(a5.rb-.5)*.012; float d,e; vec3 v,u; vec2 l,k; stones(uv+w,36.,2.,d,v,l); stones(uv+w.yx+.31,58.,9.,e,u,k); 
  float big=ss(.05,.16,d)*step(.16,v.z), hb=(.012+.022*v.z)*(1.-pow(saturate(1.-d*1.7),3.))+dot(l,v.xy-.5)*.030+abs(fract(dot(l,u.xy)*1.6+v.x)-.5)*.007, hs2=(.004+.010*u.z)*(1.-pow(saturate(1.-e*1.7),3.))+dot(k,u.xy-.5)*.014;
  float up=ss(-.002,.003,hb*big-hs2*.75); vec3 t=up>.5?v:u;
  vec3 c=mix(vec3(.35,.33,.31), vec3(.565,.54,.505), t.x*t.x); c=mix(c, vec3(.50,.415,.34), ss(.55,1.,t.y)*.6); c=mix(c, vec3(.60,.59,.58), step(.93,t.z)*.7); c*=.80+.4*a5.b; c*=.92+.16*na(uv,4.,1.).a; c=mix(c, vec3(.36,.245,.17), ss(.45,.72,a1.g)*.35);
  float h=mix(hs2*.75,hb,up); m.h=h+(a5.b-.5)*.004; float occ=mix(ss(.0,.35,e)*.65,ss(.0,.28,d),up); m.c=c*mix(.30,1.,occ); m.r=.93; m.ao=mix(.35,1.,occ)*ss(-.006,.018,h+.002); }
// --- timber ----------------------------------------------------------------------------------------------------------------------------------
void woodTie(vec2 uv, inout Mat m){                                 // grain runs along u
  vec2 r=uv.yx; vec4 a1=na(uv,1.,36.), a4=na(uv,4.,37.), b1=nb(r+vec2(a1.r*.05,0.),1.,3.), b2=nb(r+vec2(a1.g*.04,0.),2.,8.);
  float gr=b1.a*.5+b1.b*.25+b2.a*.35-.05; float sp=ss(.70,.77,nb(r+vec2(a1.b*.012+a1.r*.02,0.),1.,11.).b)*ss(.44,.58,a1.g), sp2=ss(.74,.82,b2.b)*.7;
  vec3 c=mix(vec3(.175,.135,.11), vec3(.395,.325,.265), ss(.25,.80,gr)); c=mix(c, vec3(.46,.425,.38), ss(.50,.72,a1.r*.5+gr*.5)*.45); c*=.84+.32*a4.b; c=mix(c, vec3(.10,.085,.08), ss(.56,.76,a1.g*.6+a4.r*.4)*.55);
  c=mix(c, vec3(.36,.225,.15), ss(.58,.72,a4.g*.5+a1.b*.5)*.4); c*=1.-.72*max(sp,sp2*.6); m.c=c; m.r=.90-.22*ss(.60,.75,a1.g); m.ao=1.-.5*sp; m.h=(gr-.5)*.0040-sp*.009-sp2*.0025+(a4.b-.5)*.0016; }
void woodPlank(vec2 uv, inout Mat m){                               // boards run along v
  vec4 a1=na(uv,1.,38.), a4=na(uv,4.,39.); float n=10., x=uv.x*n, i=floor(x), f=(x-i-.5)*uScale/n; vec3 v=h3(vec2(i,5.)); vec2 q=vec2(uv.x+v.x+(a1.r-.5)*.03, uv.y+v.y); vec4 b1=nb(q,1.,0.), b2=nb(q,2.,4.);
  float jy=abs(fract(uv.y+v.z)-.5)*uScale, je=uScale*.5-jy; float d=min(uScale/n*.5-abs(f), je*1.2+.0012); float face=ins(d,.0028);
  float ring=.5+.5*sin((f*70.+(na(vec2(uv.x*1.+v.x,uv.y*1.+v.y),1.,0.).r-.5)*22.+v.x*9.)); float gr=b1.a*.5+b2.a*.35+ring*.22-.05; float kn; { vec2 k=vec2(f+(v.x-.5)*.05, (fract(uv.y+v.y*.7)-.5)*uScale*.55); kn=ss(.022,.008,length(k))*step(.45,v.z); }
  vec3 c=mix(vec3(.335,.235,.165), vec3(.605,.475,.345), ss(.15,.9,gr)); c=mix(c,vec3(.53,.485,.42),(.20+.40*v.x)*ss(.3,.8,a1.g+.15)); c*=.82+.34*v.y; c*=.92+.16*a4.b; c=mix(c,vec3(.17,.11,.08),kn*.7);
  vec2 nl=vec2(abs(f)-.045, min(je-.03, 9.)); float nail=1.-ins(length(nl),.0042); c=mix(c,vec3(.16,.13,.115),nail); c=mix(c,c*vec3(.55,.5,.47),ss(.06,.0,je)*.25);
  m.c=mix(vec3(.055,.045,.04),c,face); m.r=.80+.12*a4.b; m.ao=mix(.4,1.,face); m.h=face*.006*ss(.0,.007,d)+(v.z-.5)*.003+(gr-.5)*.0017-nail*.001+f*(v.x-.5)*.05; }
void roofTar(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,40.), a3=na(uv,3.,41.), a7=na(uv,7.,42.); float n=4., x=uv.x*n+(a1.r-.5)*.05, i=floor(x), f=(x-i)*uScale/n; vec3 v=h3(vec2(mod(i,n),8.)); float seam=1.-ss(.012,.040,abs(f-.05)+(a3.r-.5)*.03), step1=ins(f,.045);
  float gr=na(uv,2.,3.).a*.6+a1.a*.4; vec3 c=vec3(.345,.335,.325)*(.90+.18*v.x); c*=.82+.34*a1.r; c*=.90+.20*a3.b; c*=.74+.52*gr;
  float pond=ss(.53,.58,a1.g), ring=ss(.50,.535,a1.g)*(1.-pond); c=mix(c, vec3(.45,.43,.395), pond*.42); c=mix(c, vec3(.53,.51,.47), ring*.34); float moss=ss(.63,.76,a3.g*.6+a1.r*.4); c=mix(c,vec3(.275,.285,.20),moss*.4);
  float stn=ss(.64,.76,na(uv,3.,9.).a)*ss(.47,.62,a3.r); c=mix(c, mix(vec3(.46,.44,.41),vec3(.62,.60,.57),a7.b), stn*.8);
  float cr=(1.-ins(nb(uv,1.,3.).g*.3,.004))*ss(.54,.64,a1.r); c*=1.-.5*cr; c=mix(c, vec3(.125,.12,.12), seam*.75); m.c=c; m.r=mix(.93-.10*pond,.48,seam); m.h=step1*.0045+(gr-.5)*.0044+stn*.0035-cr*.003+seam*.0016+(a1.g-.5)*-.014+(a3.r-.5)*.005; }
#endif
#if GROUP==3
// --- metal ---------------------------------------------------------------------------------------------------------------------------------
void steelRoof(vec2 uv, inout Mat m){                               // stainless sheet, brushed along v
  vec4 a1=na(uv,1.,43.), a3=na(uv,3.,44.), a8=na(uv,8.,45.), b1=nb(uv,1.,0.), b2=nb(uv,2.,3.);
  float br=b1.a*.55+b2.a*.45; float dirt=ss(.42,.86,a1.g*.55+a3.g*.18+b1.b*.27), spot=ss(.68,.80,a8.b)*ss(.50,.68,a1.r); float lv=a1.r*.75+a3.r*.25, rg=abs(fract(lv*7.)-.5)*2.; float tide=ss(.90,.985,rg)*ss(.50,.62,a3.g+.08);
  float sc=ss(.735,.80,nb(uv,2.,6.).a)*ss(.48,.62,a3.r), scuff=ss(.60,.70,a3.b)*ss(.55,.68,a1.g)*ss(.4,.65,nb(vec2(uv.x,uv.y*2.),1.,5.).a);
  vec3 c=vec3(.80,.80,.805)*(.965+.07*br); c=mix(c,vec3(.80,.785,.755),a1.r*.6); c=mix(c, vec3(.62,.60,.57), dirt*.30); c=mix(c, vec3(.70,.685,.66), tide*.32); c=mix(c, vec3(.66,.645,.62), spot*.22); c=mix(c,vec3(.87),sc*.35); c=mix(c,vec3(.58,.565,.55),scuff*.3);
  m.c=c; m.r=clamp(.225+.075*(a1.r-.5)*2.+.09*(br-.5)+.10*dirt+.05*tide+.06*spot+.08*scuff-.04*sc,.13,.75);
  m.h=(a1.g-.5)*.0036+(a3.r-.5)*.00045+(br-.5)*.00010-sc*.00004; }
void steelFluted(vec2 uv, inout Mat m){                             // ribs run along u, stacked in v
  vec4 a1=na(uv,1.,46.), a4=na(uv,4.,47.); vec4 b1=nb(uv.yx,1.,2.), bv=nb(uv,1.,4.); float n=20., y=fract(uv.y*n), s=abs(y-.5)*2.; float rib=sqrt(max(1.-sq(min(s/.74,1.)),0.)); float gv=ss(.70,.95,s);
  float dirt=saturate(gv*.7+ss(.42,.9,a1.g*.5+bv.b*.5)*.34); vec3 c=vec3(.81,.81,.815)*(.965+.07*b1.a); c=mix(c, vec3(.42,.385,.34), dirt*.62); c=mix(c, c*vec3(1.,.96,.9), a1.r*.4);
  m.c=c; m.r=clamp(.20+.10*(a1.r-.5)*2.+.08*(b1.a-.5)+.24*dirt,.12,.8); m.ao=mix(1.,.45,gv); m.h=rib*.0085+(a1.g-.5)*.0022+(b1.a-.5)*.00007; }
void steelBrushed(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,48.), a4=na(uv,4.,49.), b1=nb(uv,1.,1.), b2=nb(uv,3.,7.); float br=b1.a*.6+b2.a*.4, dirt=ss(.44,.88,a1.r*.7+a4.r*.3), sc=ss(.72,.80,nb(vec2(uv.x+uv.y,uv.y-uv.x),1.,3.).a)*ss(.46,.6,a1.g);
  vec3 c=vec3(.765,.765,.77)*(.95+.10*br); c=mix(c,vec3(.59,.57,.54),dirt*.26); c=mix(c,vec3(.86),sc*.3); m.c=c; m.r=clamp(.29+.07*(a1.g-.5)*2.+.08*(br-.5)+.13*dirt-.05*sc,.16,.8); m.h=(br-.5)*.00016+(a1.g-.5)*.0008-sc*.00006; }
vec3 rustCol(float k, float n){ vec3 c=mix(vec3(.215,.135,.10), vec3(.385,.225,.14), ss(.25,.58,k)); c=mix(c, vec3(.555,.34,.19), ss(.58,.84,k)); return c*(.78+.44*n); }
float chipF(vec2 uv){ return na(uv,2.,50.).r*.40+na(uv,7.,51.).g*.34+na(uv,5.,52.).b*.20+na(uv,1.,53.).g*.16; }
void painted(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,53.), a5=na(uv,5.,54.), b1=nb(uv,1.,6.); float k=chipF(uv), chip=ss(.765,.775,k), rim=ss(.74,.767,k)*(1.-chip); float bl=0.; for(int i=1;i<=3;i++) bl+=ss(.755,.795,chipF(uv+vec2((a5.b-.5)*.006,float(i)*(.013+.008*a5.r))))*(.62-.14*float(i)); bl*=ss(.30,.65,b1.b);
  vec3 c=vec3(.805,.80,.79)*(.945+.09*a1.g); c*=.975+.05*a5.b; c=mix(c, vec3(.52,.485,.43), ss(.52,.86,b1.b*.6+a1.g*.4)*.32); c*=1.-.30*rim;
  vec3 r=rustCol(a5.g*.6+a5.b*.4,a5.a); float stn=saturate(bl)*.62; m.t=(1.-chip)*(1.-stn); m.c=c; m.u=mix(vec3(.40,.22,.12), r, chip); m.r=mix(.40+.16*a1.r+.12*(a5.b-.5)+.18*stn,.88,chip);
  m.h=(1.-chip)*.0006+rim*.0003+(a5.b-.5)*.0005*(1.+chip*2.)+(a1.g-.5)*.0040+(a5.a-.5)*.00022; }
void riveted(vec2 uv, inout Mat m){                                  // painted plates: vertical seams every 0.5 m, horizontal every 1 m
  vec4 a1=na(uv,1.,55.), a5=na(uv,5.,56.), b1=nb(uv,1.,2.); vec2 cell=vec2(.5,1.), P=uv*uScale, i=floor(P/cell), f=P-(i+.5)*cell; vec3 v=h3(mod(i,uScale/cell)+4.); vec2 q=cell*.5-abs(f);
  float pit=.0833, lx=q.x-.038, ly=q.y-.038; vec2 rv=vec2(lx, abs(fract(P.y/pit)-.5)*pit), rh=vec2(ly, abs(fract(P.x/pit)-.5)*pit); float r=min(length(rv),length(rh)); float R=.0145; float dome=sqrt(max(1.-sq(r/R),0.)), sh=ss(.028,.013,r);
  float seam=1.-ins(min(q.x,q.y),.0022); float strap=1.-ins(q.y,.076);                          // cover strap on the horizontal joints
  float wear=a1.r*.45+a5.g*.30+a5.b*.18+sh*.05+ss(.03,.0,min(q.x,q.y))*.05; float chip=ss(.715,.735,wear); float st=ss(.30,.70,b1.b)*ss(.70,.0,fract(P.y))*ss(.44,.62,a1.g);
  vec3 c=vec3(.80,.795,.785)*(.955+.07*v.x); c*=.93+.12*a5.b; c=mix(c,vec3(.50,.455,.395),ss(.52,.84,b1.b*.55+a1.g*.45)*.35); c*=1.-.34*sh*(1.-ss(.0,.5,dome)); m.t=(1.-chip)*(1.-st*.34);
  m.c=c*(1.-.65*seam); m.u=mix(vec3(.36,.20,.12),rustCol(a5.r*.6+a5.b*.4,a5.a),chip)*(1.-.65*seam); m.ao=(1.-.35*sh*(1.-ss(.0,.4,dome)))*(1.-.5*seam); m.r=mix(.50+.16*a1.g,.9,chip);
  m.h=dome*.0085+strap*.004-seam*.005+(1.-chip)*.0005+(a5.b-.5)*.0010+(a1.g-.5)*.0040+(v.y-.5)*.002; }
void rust(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,57.), a3=na(uv,3.,58.), a7=na(uv,7.,59.), b1=nb(uv,1.,7.); float k=a1.r*.45+a3.b*.35+a7.g*.25-.02; vec3 c=rustCol(k,a7.b); c=mix(c, vec3(.155,.115,.105), ss(.56,.70,a3.r*.6+a7.b*.4)*.7); c=mix(c, vec3(.56,.34,.19), ss(.56,.82,b1.b)*.35); c*=.86+.28*a7.a;
  float fl=ss(.50,.53,a3.g*.6+a7.r*.4); m.c=c*(.92+.12*fl); m.r=.90-.10*fl; m.h=fl*.0009+(a7.b-.5)*.0026+(a3.b-.5)*.0026+(a7.a-.5)*.0010; }
void rubber(vec2 uv, inout Mat m){ vec4 a1=na(uv,1.,60.), a5=na(uv,5.,61.); vec3 c=vec3(.74)*(.90+.20*a1.r); c=mix(c,vec3(.96,.93,.87),ss(.40,.90,a1.g*.7+a5.r*.3)*.30); float sc=ss(.72,.80,nb(uv,1.,4.).a); m.c=mix(c,vec3(.95),sc*.2); m.r=.70+.18*a1.g-.10*sc; m.h=(a5.a-.5)*.0003+(a5.b-.5)*.0004+(a1.r-.5)*.002; }
void grille(vec2 uv, inout Mat m){                                   // bars along u, stacked in v; cross rods every quarter tile
  vec4 a1=na(uv,1.,62.), a5=na(uv,5.,63.); float n=15., y=(fract(uv.y*n)-.5)*uScale/n, bar=1.-ins(abs(y),.0085); float x=(fract(uv.x*4.)-.5)*uScale/4., rod=1.-ins(abs(x),.0075); float top=ss(.0085,.004,abs(y));
  vec3 c=vec3(.52,.515,.505)*(.82+.35*a1.r); c=mix(c,vec3(.33,.275,.225),ss(.5,.75,a5.r)*.5); vec3 dk=vec3(.045,.043,.042); m.c=mix(mix(dk,c*.35,rod*.8),c*(.72+.28*top),bar); m.r=mix(.9,.46+.2*a5.b,bar); m.ao=mix(.16+.25*rod,1.,bar); m.h=bar*.010*(.6+.4*top)+rod*(1.-bar)*.004; }
void diamond(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,64.), a4=na(uv,4.,65.); float n=20.; vec2 p=uv*n, i=floor(p), f=p-i-.5; float s=mod(i.x+i.y,2.)*2.-1.; vec2 q=vec2(f.x+s*f.y, f.y-s*f.x)*.7071; float e=1.-(sq(q.x/.50)+sq(q.y/.165)); float lz=ss(.0,.75,e); float dirt=ss(.36,.95,a1.g*.7+a4.r*.3)*.7*(1.-lz);
  vec3 c=vec3(.70,.70,.70)*(.93+.12*a4.r); c=mix(c,vec3(.36,.33,.295),saturate(dirt*.8+(1.-lz)*.18)); c=mix(c,vec3(.82),lz*.45); m.c=c; m.r=clamp(.44+.18*(a4.b-.5)+.25*dirt-.14*lz,.2,.9); m.ao=mix(.85,1.,lz); m.h=lz*.0021+(a4.b-.5)*.0004+(a1.r-.5)*.002; }
void fabric(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,66.), a4=na(uv,4.,67.); float n=96.; vec2 p=uv*n+(a4.rg-.5)*.5, i=floor(p), f=p-i-.5; float o=mod(i.x+i.y,2.); float wa=cos(f.x*3.1416)*(o>.5?1.:.45), we=cos(f.y*3.1416)*(o>.5?.45:1.); float w=max(wa,we); float th=hs(vec2(mod(i.x,n),1.))*.5+hs(vec2(2.,mod(i.y,n)))*.5;
  m.c=vec3(.80)*(.80+.20*w)*(.93+.13*th)*(.94+.12*a1.r)*(.95+.10*a4.b); m.r=.92; m.ao=.82+.18*w; m.h=w*.00055+(a4.b-.5)*.0009+(a1.g-.5)*.0080+(a1.r-.5)*.006; }
void gold(vec2 uv, inout Mat m){
  vec4 a1=na(uv,1.,68.), a4=na(uv,4.,69.); float s1=nb(vec2(uv.x+uv.y,uv.y-uv.x),1.,1.).a, s2=nb(vec2(uv.y*2.-uv.x,uv.x*2.+uv.y),1.,5.).a, s3=nb(uv.yx,1.,9.).a; float sc=ss(.70,.80,s1)*.8+ss(.72,.82,s2)+ss(.74,.84,s3)*.7; float tar=ss(.45,.85,a1.g*.7+a4.r*.3);
  vec3 c=mix(vec3(1.,.80,.43), vec3(.97,.74,.36), a1.r); c=mix(c,vec3(.88,.64,.31),tar*.22); m.c=c; m.r=clamp(.20+.05*(a1.r-.5)*2.+.05*tar+.07*saturate(sc),.1,.6); m.h=-saturate(sc)*.00004+(a1.g-.5)*.0003+(a4.b-.5)*.00005; }
void terracotta(vec2 uv, inout Mat m){                               // moulded ornament: 0.5 m coffers with a rosette, bead rows between them
  vec4 a1=na(uv,1.,70.), a5=na(uv,5.,71.), b1=nb(uv,1.,8.); vec2 p=uv*4., i=floor(p), f=(p-i-.5)*2.; vec3 v=h3(i+6.); float bx=max(abs(f.x),abs(f.y)); float r=length(f), th=atan(f.y,f.x);
  float fr=ss(.98,.94,bx)*ss(.74,.78,bx), fr2=ss(.70,.68,bx)*ss(.60,.63,bx); float pet=abs(cos(th*4.)), pet2=abs(sin(th*4.)); float R1=.20+.26*pow(pet,.7), R2=.24+.36*pow(pet2,1.3);
  float o2=ss(R2,R2-.10,r)*(.55+.45*ss(.0,.5,r)), o1=ss(R1,R1-.09,r), bs=sqrt(max(1.-sq(r/.115),0.)); vec2 cn=abs(f)-.52; float leaf=ss(.12,.03,abs(cn.x-cn.y)+max(0.,.0-min(cn.x,cn.y))*1.5)*ss(-.13,.0,min(cn.x,cn.y))*ss(.13,.05,max(cn.x,cn.y));
  float t2=bx==abs(f.x)?f.y:f.x; float bead=sqrt(max(1.-sq((bx-.86)/.07)-sq((fract(t2*5.)-.5)/.42),0.)); float gr=ins((1.-bx)*uScale/8.,.003);
  float h=fr*.008+bead*.007+fr2*.006+o2*.010*(1.-.35*pow(1.-pet2,2.))+o1*.009+bs*.010+leaf*.009; m.h=h*gr+(a5.b-.5)*.0012+(a1.r-.5)*.003;
  vec3 c=mix(vec3(.735,.625,.50), vec3(.80,.71,.59), v.x); c*=.90+.18*a5.b; c*=mix(.58,1.04,ss(.0,.014,h)); c=mix(c,vec3(.38,.335,.28),ss(.50,.84,b1.b*.6+a1.g*.4)*.42*(1.2-ss(.0,.02,h))); c*=mix(.5,1.,gr); m.c=c; m.r=.50+.22*a5.b+.15*(1.-ss(.0,.012,h)); m.ao=mix(.55,1.,ss(.0,.011,h)); }
void shutter(vec2 uv, inout Mat m){                                  // interlocking slats 7.5 cm, along u
  vec4 a1=na(uv,1.,72.), a5=na(uv,5.,73.), b1=nb(uv,1.,4.); float n=16., y=uv.y*n+(a1.r-.5)*.05, i=floor(y), f=fract(y); vec3 v=h3(vec2(mod(i,n),3.)); float prof=ss(.0,.12,f)*(1.-ss(.70,1.,f)*.85)*(.85+.15*sin(f*3.14)), gap=ss(.10,.02,f)+ss(.96,1.,f); float k=chipF(uv.yx+.3), chip=ss(.765,.775,k);
  vec3 c=vec3(.79,.785,.775)*(.96+.07*v.x); c*=.92+.14*a1.g; c=mix(c,vec3(.47,.44,.395),saturate(ss(.5,.85,b1.b*.6+a1.g*.4)*.42+gap*.4)); c*=1.-.45*gap; m.t=1.-chip; m.c=c; m.u=rustCol(a5.g,a5.a); m.ao=1.-.45*gap; m.r=mix(.46+.18*a1.r,.88,chip); m.h=prof*.012+(a1.g-.5)*.008+(a5.b-.5)*.0003+(1.-chip)*.0004; }
void copper(vec2 uv, inout Mat m){                                    // verdigris sheet, standing seams every 0.5 m along v
  vec4 a1=na(uv,1.,74.), a4=na(uv,4.,75.), a7=na(uv,7.,76.), b1=nb(uv,1.,1.), b2=nb(uv,2.,6.); float x=(fract(uv.x*4.)-.5)*uScale/4., q=uScale/8.-abs(x), i=floor(uv.x*4.); vec3 v=h3(vec2(i,2.)); float seam=ss(.016,.010,q), lap=1.-ins(abs(fract(uv.y*2.+v.x)-.5)*uScale/2.,.004);
  vec3 c=mix(vec3(.335,.545,.465), vec3(.50,.70,.605), a1.r*.55+a4.b*.45); c=mix(c, vec3(.62,.775,.69), ss(.55,.80,b1.b)*.45); c=mix(c, vec3(.235,.285,.235), ss(.50,.86,b2.b*.55+a1.g*.45)*.42); float bare=ss(.60,.84,b1.b*.62+a4.g*.38); c=mix(c, vec3(.30,.235,.17), bare*.42); c*=.93+.14*a7.b; c*=.95+.08*v.y; c*=1.-.4*lap; c*=mix(1.,.80,ss(.03,.016,q)*(1.-seam));
  m.c=c; m.r=.74+.16*a4.b-.14*bare; m.h=seam*.012+lap*.001+(a4.b-.5)*.0014+(a1.g-.5)*.010+(a7.a-.5)*.0003; }
#endif

void material(int id, vec2 uv, inout Mat m){
  #if GROUP==0
    if(id==0){ vec4 a=na(uv,1.,77.); m.c=vec3(.955)*(.985+.03*a.r); m.r=.60+.08*(a.g-.5); m.h=(a.b-.5)*.0003; }
    else if(id==5) limestone(uv,m); else brick(id,uv,m);
  #elif GROUP==1
    if(id==9) granite(uv,m); else if(id==6) concrete(uv,m); else if(id==7) panel(uv,m); else if(id==8) stucco(uv,m); else if(id==10) vaultTile(uv,m); else subway(uv,m);
  #elif GROUP==2
    if(id==12) asphalt(uv,m); else if(id==13) sidewalk(uv,m); else if(id==14) ballast(uv,m); else if(id==15) woodTie(uv,m); else if(id==16) woodPlank(uv,m); else if(id==17) roofTar(uv,m);
    else { vec4 a=na(uv,1.,80.), b=nb(uv,1.,4.), a2=na(uv,2.,83.); m.c=vec3(a.r, ss(.42,.95,b.b*.62+a.g*.42), a2.g); m.t=a.b; m.r=.5; }        // MACRO: large-scale variation maps (raw values)
  #else
    if(id==18) steelRoof(uv,m); else if(id==19) steelFluted(uv,m); else if(id==20) steelBrushed(uv,m); else if(id==21) painted(uv,m); else if(id==22) riveted(uv,m); else if(id==23) rust(uv,m); else if(id==24) rubber(uv,m);
    else if(id==25) grille(uv,m); else if(id==26) diamond(uv,m); else if(id==27) fabric(uv,m); else if(id==28) gold(uv,m); else if(id==29) terracotta(uv,m); else if(id==30) shutter(uv,m); else copper(uv,m);
  #endif
}
`;
// which program bakes which layer
export const SURF_GROUP_OF = id => id <= 5 ? 0 : id <= 11 ? 1 : id <= 17 || id === 32 ? 2 : 3;
