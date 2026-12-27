// Living rock of the far places: one shader, kinds by define. Mapped straight on every facet in the world (no uv, no stretching), two sizes of the cliff of the library and grit close by, joints, beds, water at the foot.
//   vK from the vertices (forms.js mat): growth 0..1 | wet 0..1 | glow 0..1
//   STONE_SEA dark wet stone with weed and barnacles, pines' needles on top | STONE_KARST pale limestone with ink-dark clefts | STONE_ISLE warm stone under grass | STONE_BASALT black columns, embers in the cracks | STONE_DEEP slate with veins of ore | STONE_REEF the floor of the sea
import { GLSL_COMMON } from '../../gfx/glsl.js';
void GLSL_COMMON;
const ROCK = /* glsl */`
  float fp = max(length(gPx),length(gPy)), dist = length(vRel); vec3 P = vWPos, Nf = cross(gPx,gPy); float nfl = length(Nf); if (nfl > 1e-12) { Nf /= nfl; if (dot(Nf,Ng) < 0.) Nf = -Nf; } else Nf = Ng;
  vec3 N0 = normalize(mix(Ng,Nf,FACET*smoothstep(.10,.45,dot(Nf,Ng)))), an = abs(N0); int ax = an.y > .72 ? 1 : an.x > an.z ? 0 : 2; vec2 q = ax == 1 ? P.xz : ax == 0 ? P.zy : P.xy, qx = ax == 1 ? gPx.xz : ax == 0 ? gPx.zy : gPx.xy, qy = ax == 1 ? gPy.xz : ax == 0 ? gPy.zy : gPy.xy;
  vec3 T = ax == 0 ? vec3(0.,0.,1.) : vec3(1.,0.,0.), B = ax == 1 ? vec3(0.,0.,1.) : vec3(0.,1.,0.); q += float(ax)*vec2(31.7,57.1);
  float big = vnoise(P.xz*.045+P.y*.03), n1 = vnoise(vec2(P.x*.31+P.y*.4,P.z*.31+P.y*.11)), n2 = vnoise(vec2(P.x*1.7+P.y*1.3,P.z*1.7+P.y*.4));
  const mat2 R2 = mat2(.372,.118,-.118,.372); vec4 a1 = textureGrad(uSurfA, vec3(q*.125,17.), qx*.125, qy*.125), a2 = textureGrad(uSurfA, vec3(R2*q+.3,17.), R2*qx, R2*qy), a3 = textureGrad(uSurfA, vec3(q*.9,15.), qx*.9, qy*.9);
  vec2 t1 = textureGrad(uSurfN, vec3(q*.125,17.), qx*.125, qy*.125).xy-.5, t2 = (textureGrad(uSurfN, vec3(R2*q+.3,17.), R2*qx, R2*qy).xy-.5)*mat2(.953,.302,-.302,.953), t3 = textureGrad(uSurfN, vec3(q*.9,15.), qx*.9, qy*.9).xy-.5; float close = 1.-smoothstep(.02,.25,fp), hf = a1.a*.5+a2.a*.5, lr = luma(toLin(a1.rgb));
  vec2 tn = (t1*2.2+t2*1.7+t3*1.2*close)*BUMP; s.N = normalize(N0+T*tn.x+B*tn.y); float bed = vnoise(vec2(P.y*.62*step(CRACK,.6)+n1*1.1,1.)), crack = smoothstep(.30,.52,hf+.25*(n2-.5));
  vec3 A = uStoneA, C = uStoneB; vec3 rk = mix(A, C, smoothstep(.35,.65,bed*.6+big*.5)); rk *= (.42+4.*lr)*(.45+1.05*hf)*mix(.7,1.25,smoothstep(.3,.7,vnoise(q*vec2(.085,.05)+11.)*.65+n1*.35)); rk *= mix(CRACK,1.,crack);
  s.rough = .86-.12*a2.a; s.f0 = .036; s.ao *= mix(.50,1.1,smoothstep(.2,.75,hf))*mix(.7,1.1,smoothstep(-.5,.6,N0.y));
  float wet = vK.y, run = smoothstep(.58,.74,vnoise(vec2(q.x*.95+.8*n1,q.y*.05))*.8+.25*n2)*(1.-smoothstep(.5,.8,N0.y))*STREAK; wet = saturate(max(wet*(.7+.5*n1), run)); rk *= mix(1.,.40,wet); s.rough = mix(s.rough,.20+.14*a2.g,wet); s.f0 = mix(s.f0,.045,wet);
  float grow = smoothstep(.40,.60,vK.x*.75+(s.N.y-.55)*.55+(n1-.5)*.45+(n2-.5)*.25);
`, END = 's.albedo = min(rk, vec3(.9)); s.specOcc = mix(.5,1.,wet);';
const KIND = {
  SEA: /* glsl */`{ float ln = P.y-1.5*n1-.35; float weed = (1.-smoothstep(.0,.5,ln))*smoothstep(.25,.6,n2+.2); rk = mix(rk, vec3(.020,.032,.010)*(.6+n2), weed*.85); float bar = smoothstep(.55,.62,vnoise(q*9.)*.6+vnoise(q*23.)*.4)*(1.-smoothstep(.3,1.3,abs(ln-.6)))*close; rk = mix(rk, vec3(.42,.40,.34), bar*.8);
    float gu = smoothstep(.60,.75,vnoise(q*vec2(.7,.16)+5.)*.7+n2*.3)*smoothstep(4.,9.,P.y); rk = mix(rk, vec3(.62,.60,.56), gu*.35*(1.-wet));      // where the gulls sit
    vec3 gr = mix(vec3(.030,.048,.012), vec3(.13,.115,.030), n2*.6+a3.g*.4); rk = mix(rk, gr*(.6+.8*a3.g), grow*smoothstep(3.,6.,P.y)); s.rough = mix(s.rough,.92,grow); }`,
  KARST: /* glsl */`{ float st = smoothstep(.45,.75,vnoise(vec2(q.x*.55+.5*n1,q.y*.03))*.75+n2*.25)*(1.-smoothstep(.45,.75,N0.y)); rk *= mix(vec3(1.),vec3(.30,.32,.34),st*.8); vec3 gr = mix(vec3(.040,.062,.022), vec3(.10,.125,.045), n2)*(.5+.9*a3.g); rk = mix(rk, gr, grow*.92); s.rough = mix(s.rough,.94,grow); s.trans = grow*.2; s.transCol = gr*1.4; }`,
  ISLE: /* glsl */`{ vec3 gr = mix(vec3(.050,.085,.018), vec3(.155,.175,.045), n2*.5+a3.g*.5)*(.55+.8*a3.g); float hang = smoothstep(.35,.7,vK.x+(n2-.5)*.7); rk = mix(rk, gr, max(grow,hang*.7)); s.rough = mix(s.rough,.93,grow); s.trans = grow*.3; s.transCol = gr*1.6; }`,
  BASALT: /* glsl */`{ float g = vK.z, c1 = 1.-crack, pulse = .75+.25*sin(uTime*.9+big*30.+n1*8.); float hot = smoothstep(.35,.95,g*1.25-.75*hf+.45*(n2-.5)+.18*c1); rk = mix(rk, vec3(.012,.010,.010), g*.6); s.emissive += (vec3(1.,.20,.025)*hot*5.5+vec3(1.,.55,.14)*hot*hot*hot*16.)*pulse; s.rough = mix(s.rough,.55,g); rk = mix(rk, vec3(.10,.095,.09), smoothstep(.6,.9,s.N.y)*.5*(1.-g)); }`,
  DEEP: /* glsl */`{ float v1 = abs(vnoise(q*vec2(.42,.30)+vec2(n1*1.4,big*3.))-.5), vein = (1.-smoothstep(.012,.035+fp*.4,v1))*smoothstep(.42,.6,vnoise(q*.17+44.)); s.metal = vein*.9; rk = mix(rk, vec3(.95,.66,.26), vein*.85); s.rough = mix(s.rough,.32,vein); }`,
  REEF: /* glsl */`{ float sandy = smoothstep(.45,.75,N0.y+(n1-.5)*.35); float rp = sin(P.x*3.1+P.z*1.3+n1*6.)*.5+.5; vec3 sand = mix(vec3(.105,.098,.078),vec3(.225,.205,.155),vnoise(P.xz*.21)*.6+n2*.4)*(.60+.7*a3.g)*mix(.72,1.12,rp*close); rk = mix(rk, sand, sandy); s.N = normalize(mix(s.N, N0+vec3(rp-.5,0.,0.)*.25*close, sandy)); float al = smoothstep(.50,.66,vnoise(q*.9+9.)*.6+n2*.4)*(1.-sandy); rk = mix(rk, mix(vec3(.42,.05,.10),vec3(.10,.20,.09),smoothstep(.4,.6,vnoise(q*.23))), al*.7); }`,
};
// a: colour of the darker beds, b: of the paler ones (linear)
export function stone(ctx, name, kind, { a = [.12, .115, .11], b = [.21, .20, .185], bump = 1, facet = .4, streak = 1, crack = .35, more = '', uniforms = {}, pars = '' } = {}) {
  return ctx.mats.make({ name, uniforms: { uStoneA: { value: a }, uStoneB: { value: b }, ...uniforms }, vertexPars: 'out vec3 vK;', vertexDeform: 'vK = aMat.yzw/255.;', fragmentPars: `in vec3 vK; uniform vec3 uStoneA, uStoneB;\n#define BUMP ${bump.toFixed(2)}\n#define FACET ${facet.toFixed(2)}\n#define STREAK ${streak.toFixed(2)}\n#define CRACK ${crack.toFixed(2)}\n${pars}`, surf: ROCK + KIND[kind] + more + END });
}
