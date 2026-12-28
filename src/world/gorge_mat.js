// The three materials of the gorge: broken rock with wet streaks, lichen, moss, fallen leaves and (from afar) forest on it; the river in the depth; sheets of sunlit haze between the cliffs.
import * as THREE from 'three';
import { GLSL_COMMON, GLSL_ENV, GLSL_RING, GLSL_AHEAD } from '../gfx/glsl.js';
import { GLSL_AIR } from '../gfx/pipeline_glsl.js';
import { QUAD, BLEND, ECHO, echo } from './canal_spray.js';

// vK: soil and litter 0..1, wet 0..1, forest seen from afar 0..1 (aMat y z w, but interpolated)
const ROCK = /* glsl */`
  float S = ringS(vWPos.z), fp = max(length(gPx),length(gPy)); vec3 P = vec3(vWPos.x,vWPos.y,vWPos.z);
  float big = vnoise(P.xz*.045+P.y*.02), n1 = vnoise(vec2(P.x*.31+P.y*.4,P.z*.31)), n2 = vnoise(vec2(P.x*1.7+P.y*1.3,P.z*1.7)), cave = smoothstep(.40,.95,vCol.a);
  // the facets of the mesh stay edges, like broken rock
  vec3 Nf = cross(gPx,gPy); float nfl = length(Nf); if (nfl > 1e-12) { Nf /= nfl; if (dot(Nf,Ng) < 0.) Nf = -Nf; } else Nf = Ng; vec3 N0 = normalize(mix(Ng,Nf,.46*smoothstep(.10,.45,dot(Nf,Ng))));
  // every facet is mapped straight on, along the canal or across it: no stretching, and the seams fall on edges of the rock. q in metres, qx qy its step per pixel, T B its directions in the world
  bool sd = abs(Nf.x) > abs(Nf.z); vec2 q = vec2(sd ? P.z : P.x, P.y), qx = vec2(sd ? gPx.z : gPx.x, gPx.y), qy = vec2(sd ? gPy.z : gPy.x, gPy.y); vec3 T = sd ? vec3(0.,0.,1.) : vec3(1.,0.,0.), B = vec3(0.,1.,0.); q.x += sd ? 311. : 0.;
  // the cliff of the library in two sizes (8 m and 2.6 m, the small one turned by 18 degrees: turned by 90 the two weave a plaid), grit close by
  const mat2 R2 = mat2(.372,.118,-.118,.372); vec4 a1 = textureGrad(uSurfA, vec3(q*.125,17.), qx*.125, qy*.125), a2 = textureGrad(uSurfA, vec3(R2*q+.3,17.), R2*qx, R2*qy), a3 = textureGrad(uSurfA, vec3(q*.9,15.), qx*.9, qy*.9);
  vec2 t1 = textureGrad(uSurfN, vec3(q*.125,17.), qx*.125, qy*.125).xy-.5, t2 = (textureGrad(uSurfN, vec3(R2*q+.3,17.), R2*qx, R2*qy).xy-.5)*mat2(.953,.302,-.302,.953), t3 = textureGrad(uSurfN, vec3(q*.9,15.), qx*.9, qy*.9).xy-.5;
  // joints: blocks of 2 m and pieces of half a metre, each a plane of its own with a dark crack round it. The lines wander with the stone
  vec2 wp = vec2(vnoise(q*.42), vnoise(q*.42+17.))*1.5+(a2.ga-.5)*.34; float dip = q.y+q.x*.055, v1 = (1.-smoothstep(.3,1.5,fp)), v2 = (1.-smoothstep(.06,.34,fp));
  vec4 s1 = shards(mat2(.36,-.15,.13,.25)*vec2(q.x,dip)+wp*.42), s2 = v2 > 0. ? shards(mat2(1.02,.58,-.50,.70)*vec2(q.x,dip)+wp*1.0) : vec4(0.,0.,1.,.5); // most joints are closed: only here and there one gapes, the rest is a change of plane (a net of equal dark lines looks like a paved wall)
  float g1 = smoothstep(.42,.66,vnoise(q*vec2(.31,.23)+60.)), g2 = smoothstep(.50,.72,vnoise(q*.8+33.)), ck = mix(1., mix(1.,smoothstep(.0,.05+fp*.10,s1.z),.12+.78*g1), v1)*mix(1., mix(1.,smoothstep(.0,.08,s2.z),.45*g2), v2);
  // where the sun only grazes the wall a rough normal switches it on and off like torn paper: there the relief is calmer, and the edge of the light is as wide as that of a real sun with a bright sky round it
  float gz = dot(N0,uSunDir), calm = mix(.42,1.,smoothstep(.10,.55,abs(gz-.08)));
  vec2 tn = (t1*2.4+t2*1.9+t3*1.1*v2+s1.xy*1.15*v1+s2.xy*.70*v2)*calm; s.N = normalize(N0+T*tn.x+B*tn.y); s.N = normalize(s.N+uSunDir*.16*smoothstep(-.35,.15,gz)); gPen = .28;
  // beds: warm sandstone, grey tuff, thin dark bands, all dipping the same way; every block weathers in its own way
  float bed = dip*.30+1.5*vnoise(vec2(q.x*.05,dip*.10)), b1 = vnoise(vec2(bed,1.)), b2 = vnoise(vec2(bed*4.6+(a2.a-.5)*.5,7.)), band = smoothstep(.64,.74,b2)*(1.-smoothstep(.3,1.4,fp)); float lr = luma(toLin(a1.rgb)), hf = a1.a*.5+a2.a*.5;
  vec3 rk = mix(vec3(.235,.190,.145), vec3(.150,.150,.158), smoothstep(.35,.62,b1+.2*(big-.5))); rk *= (.40+4.2*lr)*(.42+1.1*hf)*mix(1.,.74,band*smoothstep(.45,.70,vnoise(q*vec2(.045,.11)+23.)))*mix(1.,.70+.60*s1.w,.8*v1)*mix(1.,.82+.36*s2.w,v2)*mix(1.,.50+1.0*a3.g,.45+.55*v2)*mix(.66,1.30,smoothstep(.30,.70,vnoise(q*vec2(.085,.050)+11.)*.7+vnoise(q*vec2(.24,.13)+51.)*.3));      // whole faces that fell later are paler, old ones dark
  rk = mix(rk, rk*vec3(1.35,.86,.58), .55*smoothstep(.60,.80,vnoise(q*vec2(.23,.31)+40.)));                                                               // rust where iron comes out
  // water runs down in dark tongues from ledges and cracks, and shines
  float run = vnoise(vec2(q.x*.95+.8*vnoise(q*vec2(.5,.16)),q.y*.045+3.)), wet = max(vK.y*(.55+.45*n1), smoothstep(.60,.74,run*.8+.26*vnoise(vec2(q.x*4.1,q.y*.12)))*smoothstep(.2,.6,vnoise(q*.055+70.))*(1.-smoothstep(.55,.8,N0.y)));
  rk *= mix(1.,.36,wet); s.rough = mix(.86-.12*a2.a, .24+.16*a2.g, wet); s.f0 = mix(.036,.045,wet);
  // lichen in pale coins and grey veils on dry stone, moss in the cracks and on every little step
  float li = smoothstep(.60,.70,vnoise(q*2.3+9.)*.5+vnoise(q*7.9)*.32+big*.22)*(1.-wet)*(1.-smoothstep(.1,.6,fp)); rk = mix(rk, vec3(.27,.275,.20)*(.55+.9*a3.g), li*.6);
  float ms = smoothstep(.52,.80,s.N.y*.55+(1.-ck)*.35+wet*.16+(n1-.5)*.75+(a2.a-.5)*.30+.10); rk = mix(rk, mix(vec3(.030,.040,.012),vec3(.105,.115,.030),a3.g)*(.6+.8*n2), ms*.85); s.rough = mix(s.rough,.95,ms*.8);
  rk *= mix(.84,1.20,smoothstep(-.10,.55,s.N.y))*mix(.42,1.,ck); s.ao *= mix(.62,1.18,smoothstep(-.45,.55,N0.y+.35*s.N.y));      // edges that look up are washed pale and see the sky, what hangs over is dark
  s.ao *= mix(.55,1.,ck)*mix(.62,1.12,smoothstep(.25,.75,hf));
  // what lies on the ledges: moss, dry grass, a carpet of fallen leaves. Towards the castle the first snow lies over it, a flake here, a patch there
  float snowy = smoothstep(1458.,1500.,S+(big-.5)*22.+(n1-.5)*14.);
  float up = Ng.y*.40+N0.y*.60, on = smoothstep(.50,.62,up+(vK.x-.5)*.34+(n1-.5)*.30+(n2-.5)*.18+(a2.a-.5)*.20);
  if (on > .001) { float l1 = hash12(floor(P.xz*9.)), l2 = vnoise(P.xz*7.1), l3 = vnoise(P.xz*23.), fine = (1.-smoothstep(.03,.22,fp)); vec3 red = mix(vec3(.33,.045,.016), vec3(.46,.15,.022), vnoise(P.xz*.16+3.)); red = mix(red, vec3(.46,.29,.045), smoothstep(.55,.85,vnoise(P.xz*.09+9.))); red *= mix(1., .45+1.1*l1, fine); red = mix(vec3(luma(red)), red, .80)*mix(.45,1.25,smoothstep(.25,.75,vnoise(P.xz*2.6+31.)*.6+l3*.4)); red = mix(red, vec3(.075,.047,.030), smoothstep(.42,.64,vnoise(P.xz*.9+5.)*.62+l2*.38)*.88);      // here and there one sees the earth below
    vec3 grass = mix(vec3(.060,.075,.018), vec3(.20,.155,.055), n1)*mix(.75,1.25,l3), gr = mix(grass, red, smoothstep(.30,.56,vnoise(P.xz*.12+20.)*.6+n1*.45-.10*(l2-.5)))*(.55+.7*l2);
    s.N = normalize(mix(s.N, normalize(N0+vec3(l2-.5,0.,n2-.5)*.9+vec3(l3-.5,0.,l1-.5)*.5*fine), on)); rk = mix(rk, gr, on); s.rough = mix(s.rough, .92, on); s.ao = mix(s.ao, vCol.a*(.55+.45*l2), on); }
  if (snowy > .001) { float k = (1.-smoothstep(.38,.62,1.-snowy+(n2-.5)*.5+(vnoise(P.xz*5.3)-.5)*.35-.55*smoothstep(.25,.80,s.N.y)+.30)); rk = mix(rk, vec3(.74,.78,.84), k*smoothstep(.1,.5,s.N.y+.25)); s.rough = mix(s.rough,.80,k); }
  // forest on the hills: crowns of 6 m as cells, each one a dome with a colour of its own
  float wd = smoothstep(.10,.45,vK.z+(n1-.5)*.35)*smoothstep(.25,.5,Ng.y);
  if (wd > .001) { vec2 g = P.xz/6.2, gi = floor(g); float best = 9.; vec2 bo = vec2(0.), bi = vec2(0.); for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 c = vec2(x,y), o = c+hash22(gi+c)*.86+.07-(g-gi); float dd = dot(o,o); if (dd < best) { best = dd; bo = o; bi = gi+c; } }
    float r = sqrt(best), hc = hash12(bi+3.), hue = hash12(bi+17.)*.55+vnoise(bi*.13)*.75; vec3 leaf = hue < .42 ? vec3(.030,.050,.020) : hue < .58 ? vec3(.36,.24,.035) : hue < .85 ? mix(vec3(.46,.15,.020),vec3(.40,.050,.014),(hue-.58)*3.7) : vec3(.27,.018,.014); leaf = mix(leaf, vec3(.62,.66,.72), snowy*.55);
    float cl = vnoise(P.xz*1.6+P.y*.7); vec3 dn = normalize(vec3(-bo.x*1.15,.62,-bo.y*1.15)+(vec3(n2,cl,n1)-.5)*.8); s.N = normalize(mix(s.N, normalize(dn+Ng*.35), wd)); rk = mix(rk, leaf*(.55+.7*hc)*mix(1.,.30,smoothstep(.30,.72,r))*(.55+.9*cl), wd); s.ao = mix(s.ao, vCol.a*mix(1.,.35,smoothstep(.25,.75,r)), wd); s.rough = mix(s.rough,.9,wd); s.trans = .35*wd; s.transCol = leaf*1.5; }
  // the sunlit walls on the other side and the bright canal throw a warm light back into the shade: it comes from the left and from below, and tells one face from the next
  if (S > 1058.) { float bo = saturate(dot(s.N, vec3(-.90,.05,.05))*.80+.10)*.110+saturate(dot(s.N, vec3(.88,.25,.10)))*.042+saturate(.35-s.N.y)*.040*(1.-smoothstep(14.,70.,abs(P.x))); s.emissive += rk*uSunColor*vec3(1.08,.76,.58)*bo*s.ao*cave; rk *= mix(vec3(1.),vec3(.84,.60,.41),smoothstep(.0,.35,gz)*(1.-wet)*(1.-snowy)); }      // (sandstone in the last light is orange and not cream)
  s.albedo = min(rk, vec3(.9)); s.specOcc = mix(.45,1.,wet)*cave; settle(s, on > .5 ? 15 : 17, N0, vec4(1.,0.,0.,0.), false);
`;
const RIVER = /* glsl */`
  float t = uTime, al = vUv.y, ac = vUv.x, S = ringS(vWPos.z); vec2 q = vec2(ac*.055+.3*sin(al*.021), al*.021); float rap = smoothstep(.42,.70,vnoise(vec2(ac*.05,al*.030)+3.)), sp = t*mix(.05,.11,rap);
  vec4 a = texture(uFoam, q+vec2(0.,-sp)), b = texture(uFoam, q*vec2(2.7,1.9)+vec2(.37,-sp*2.1)), c = texture(uFoam, q*vec2(6.3,3.7)+vec2(.1,-sp*3.9));
  float edge = smoothstep(9.,13.5,abs(ac)), f = a.b*.45+b.a*.35+c.g*.30, foam = smoothstep(mix(.62,.40,rap),mix(.84,.62,rap),f+edge*.18);
  s.N = normalize(vec3((a.r-.45)*.55+(b.g-.45)*.45+(c.r-.4)*.25*rap, 1.5, (a.g-.45)*.45+(b.b-.45)*.45)*vec3(1.+rap,1.,1.+rap)); s.albedo = mix(vec3(.030,.075,.080), vec3(.80,.86,.88), foam); s.rough = mix(.20,.75,foam); s.f0 = .09;      // brighter than real water: from up here it has to be a ribbon of silver s.trans = foam*.3; s.transCol = vec3(.8,.9,.95);
`;
export function gorgeMaterials(ctx) {
  const { mats } = ctx, k = { vertexPars: 'out vec3 vK;', vertexDeform: 'vK = aMat.yzw/255.;' };
  return { rock: mats.make({ name: 'gorge-rock', defines: { SURF_LITE: 1 }, ...k, fragmentPars: `in vec3 vK;
    // cells with straight edges, wider than high: xy the lean of the piece, z distance to the crack round it, w its own number. The metric is between a square and a diamond, so the pieces look split, not blown
    vec4 shards(vec2 p){ vec2 g = floor(p), f = p-g, id = vec2(0.); float a = 9., b = 9.; for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 c = vec2(x,y), d = abs(c+.14+.72*hash22(g+c)-f); float l = max(d.x,d.y)*.72+(d.x+d.y)*.28; if (l < a) { b = a; a = l; id = g+c; } else b = min(b,l); } vec3 h = hash32(id+7.); return vec4(h.xy-.5, b-a, h.z); }`, surf: ROCK }),
    river: mats.make({ name: 'gorge-river', defines: { SURF_LITE: 1 }, uniforms: { uFoam: ctx.canal?.uniforms.uFoam ?? { value: null } }, fragmentPars: 'uniform sampler2D uFoam;', surf: RIVER }) };
}

// Sheets of haze: [{ x, y, S, w, h, a, warm }]   half sizes in metres. They stand upright between the cliffs, drift, and glow towards the sun. One instanced draw call, seen up to 700 m, gone in front of the camera
export function haze(ctx, list) {
  const n = list.length, g = QUAD(), A = new Float32Array(n * 4), B = new Float32Array(n * 4); list.forEach((q, i) => { A.set([q.x, q.y, q.S, q.w], i * 4); B.set([q.h, q.a, q.warm ?? 1, (i * .618) % 1], i * 4); });
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; echo(g);
  const m = new THREE.ShaderMaterial({ name: 'gorge-haze', glslVersion: THREE.GLSL3, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: ctx.G.uTime, uFoam: ctx.canal?.uniforms.uFoam ?? { value: null } },
    vertexShader: /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iP, iK; uniform float uTime; out vec2 vP, vS; out vec3 vW; flat out vec3 vK;
      void main(){ float d = ringTo(iP.z,60.,gl_InstanceID%${ECHO}), r = iK.w*6.28; vec3 c = vec3(iP.x+sin(uTime*.021+r)*7., iP.y+sin(uTime*.033+r*2.)*1.5, cameraPosition.z-d+cos(uTime*.017+r)*6.), e = c-cameraPosition; float dist = length(e.xz), a = iK.y*smoothstep(18.,70.,dist)*(1.-smoothstep(430.,640.,dist)); vK = vec3(a,iK.z,iK.w); vP = position.xy; vS = vec2(iP.w,iK.x);
        if (a < .004 || d < 0.) { gl_Position = vec4(0.,0.,2.,1.); vW = c; return; } vec2 h = normalize(e.xz+vec2(1e-3,-1e-3)); vW = c+vec3(-h.y,0.,h.x)*position.x*iP.w+vec3(0.,1.,0.)*position.y*iK.x; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: GLSL_COMMON + GLSL_ENV + `uniform vec3 uSunDir, uSunColor;` + GLSL_AIR + /* glsl */`uniform sampler2D uFoam; uniform float uTime; in vec2 vP, vS; in vec3 vW; flat in vec3 vK; out vec4 o;
      void main(){ vec2 q = vP*vS*vec2(.0045,.011)+vK.z*13.7; vec4 a = textureLod(uFoam, q+vec2(uTime*.0011,0.), 0.), b = textureLod(uFoam, q*2.7-vec2(uTime*.0022,uTime*.0008)+.37, 0.); float n = a.b*.6+b.a*.4, r = length(vP), al = (1.-smoothstep(.05,1.,r+(n-.5)*.55))*smoothstep(.25,.85,n+.12)*vK.x*.75; if (al < .003) discard;
        vec3 I = normalize(vW-cameraPosition); float mu = dot(I,uSunDir), T; ZoneInfo z = zoneAt(vW.z); vec3 c = (envDiff(vec3(0.,1.,0.),z)*.55+envDiff(normalize(vec3(-I.x,.25,-I.z)),z)*.4)*vec3(.93,.98,1.12)+mix(uSunColor,vec3(luma(uSunColor))*vec3(1.05,.98,1.01),.48)*(min(phase(mu),.30)*.75+.045)*vK.y*(.7+.6*b.b)*.30;      // mist is made of drops: it is paler than the sun that lights it, or it looks like dust
        vec3 h = air(cameraPosition,I,length(vW-cameraPosition),false,T); o = vec4((c*T+h)*al, al); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'gorge-haze'; me.renderOrder = 1; ctx.fxScene.add(me); return me;
}
