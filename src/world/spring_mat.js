// ---------------------------------------------------------------------------------------------------------
// The age of the towns: what weather and use do to walls and streets, laid over the surface library by place (metres in the world, so nothing repeats and nothing has to be modelled).
// GLSL_AGE is a piece of shader for every material that stands on a quay (street level y 1.6); it needs surfLib()/settle() to have run before:
//     age(s, id, Ng, vec2(wear, wet))
//   wear   walls: rain that ran down from sills and eaves (dark threads on plaster, silver ones on tarred boards), a splashed, damp and mossy foot, lime plaster that has come off and shows the mud wall with its straw, every board another tone,
//          soot and dust under the eaves, wood that hands and shoulders have rubbed pale at one metre
//   wet    streets, steps, decks and roofs after the rain of the night: dark stone, puddles that lie in the low places and mirror the houses, tiles with a skin of water that takes the low sun
// townMaterial(ctx, inst)   mats.surface with all of that, the material of the spring town. inst: the twin for InstancedMesh (shares its uniforms; one material for both costs a program look-up at every change)
// ---------------------------------------------------------------------------------------------------------
import * as THREE from 'three';

export const GLSL_AGE = /* glsl */`
float chip_(vec2 q){ return vnoise(q*vec2(1.25,1.6))*.62+vnoise(q*vec2(4.7,5.3)+9.)*.27+vnoise(q*17.+3.)*.11; }
void age(inout Surf s, int id, vec3 Ng, vec2 gain){
  if (id == 19 && vWPos.y < .3 && Ng.y > .9) { vec2 p = vWPos.xz, q = p*vec2(.9,1.7)+vec2(uTime*.10,-uTime*.16), e = vec2(.09,0.); float a = vnoise(q)*.6+vnoise(q*2.7+uTime*.2)*.4, l = 1.-smoothstep(12.,60.,length(vRel))*.6; vec2 d = vec2(vnoise(q+e.xy)*.6+vnoise((q+e.xy)*2.7+uTime*.2)*.4-a, vnoise(q+e.yx)*.6+vnoise((q+e.yx)*2.7+uTime*.2)*.4-a)/.09; s.N = normalize(vec3(-d.x*.035*l,1.,-d.y*.05*l)); s.rough = .045; s.f0 = .03; s.albedo = vec3(.006,.011,.008); return; }      // still water of the side canals
  if (id >= 36 && id != 43 || id == 18) return; float px = length(gPx)+length(gPy), fine = saturate(1.5-px*11.), y = vWPos.y-1.6; if (y < -.05 && Ng.y < .5) return;
  if (abs(Ng.y) < .55 && gain.x > 0.) {
    float u = dot(vWPos.xz, vec2(-Ng.z,Ng.x)), n0 = vnoise(vec2(u*.55,y*.42)+vec2(3.,7.)), n1 = vnoise(vec2(u*2.3,y*1.9)+11.); bool lime = id == 9 || id == 11, board = id == 1 || id == 2;
    float dr = vnoise(vec2(u*5.3,y*.38+n0*2.))*.55+mix(.5,vnoise(vec2(u*17.,y*.75)+5.),fine)*.45, run = smoothstep(.50,.74,dr+(n0-.5)*.34)*smoothstep(-.1,.5,1.05-.35*n1);                  // threads of water, thicker where the wall is dirty anyway
    if (lime) {
      float k = run*.55*gain.x; s.albedo *= mix(vec3(1.),vec3(.50,.45,.38),k); s.albedo *= mix(1.,.80,smoothstep(.45,.75,n0)*gain.x);
      if (px < .12) { float th = mix(.545,.70,smoothstep(.1,1.9,y+(n0-.5)*.8)); vec2 q = vec2(u,y); float m = chip_(q), c = smoothstep(th,th+.018+px*.8,m)*gain.x;       // where the lime has come off: mud, straw, a pale broken edge
      if (c > .002) { float e = .03+px, gu = chip_(q+vec2(e,0.))-m, gv = chip_(q+vec2(0.,e))-m, rim = c*(1.-smoothstep(th+.018,th+.075,m)); vec3 U = vec3(-Ng.z,0.,Ng.x); float straw = vnoise(vec2(u*46.+y*21.,y*58.-u*17.)); vec3 mud = vec3(.235,.150,.082)*(.62+.5*n1)*(.75+.5*mix(.5,straw,fine));
        s.albedo = mix(s.albedo, mud, c); s.N = normalize(s.N+(U*gu+vec3(0.,1.,0.)*gv)/e*.10*rim); s.ao *= 1.-.45*rim; s.rough = mix(s.rough,.93,c); } }
    } else if (board) {
      float b = floor(vUv.x/.20), h = hash11(b*1.7+floor(vUv.y/3.2)*5.+31.); s.albedo *= mix(1., .62+.95*h*h, gain.x*saturate(1.6-px*4.));                       // every board another tree and another age
      float sil = saturate(run*.55+smoothstep(.50,.82,n1*.5+n0*.5)*.55)*gain.x; vec3 grey = (id == 1 ? vec3(.056,.050,.045) : vec3(.215,.195,.175))*(.7+.6*mix(.5,vnoise(vec2(vUv.x*38.,vUv.y*2.1)),fine)); s.albedo = mix(s.albedo, grey, sil*.62); s.rough = mix(s.rough, .80, sil*.5);
    } else if (id == 3 || id == 20) { float hand = exp(-sq((y-1.05)*2.1))*smoothstep(.45,.75,n1); s.albedo = mix(s.albedo, s.albedo*1.55+.012, hand*.5*gain.x); s.albedo *= mix(1., .74+.52*n1, gain.x*.7); s.rough = mix(s.rough,.42,hand*.6*gain.x); }
    else if (id != 43) s.albedo *= mix(vec3(1.),vec3(.60,.57,.50),run*.6*gain.x);
    float ft = (1.-smoothstep(.02,.30+.75*n1*n0*2.,y))*gain.x; if (id != 43) { s.albedo *= mix(vec3(1.),vec3(.44,.45,.38),ft*.85); s.albedo = mix(s.albedo, vec3(.030,.042,.014), ft*smoothstep(.56,.74,n1*.6+vnoise(vec2(u,y)*9.)*.4)*.8); s.rough = mix(s.rough,.50,ft*.6); }
  }
  if (gain.y > 0. && Ng.y > .18) { vec2 p = vWPos.xz; float open = smoothstep(.45,.80,vCol.a)*gain.y; bool tile = id == 7 || id == 8;
    if (tile) { float d = .55+.45*vnoise(p*.8); s.albedo *= mix(1.,.72,open*d); s.rough = mix(s.rough,.20+.16*vnoise(p*6.),open*d*.9); s.f0 = mix(s.f0,.055,open); }
    else if (id == 13 || id == 14 || id == 15 || id == 4 || id == 33 || id == 0) { float w = open*step(.8,Ng.y), a = vnoise(p*vec2(.62,.33)+4.)*.58+vnoise(p*vec2(1.7,1.1))*.30+mix(.5,vnoise(p*5.1),fine)*.12, pud = smoothstep(.49,.60,a)*(id == 4 ? .5 : 1.);
      float damp = smoothstep(.28,.50,a); s.albedo *= mix(1.,.50,w*(.35+.65*damp)); s.rough = mix(s.rough, mix(.40,.055,pud), w*(.45+.55*damp)); s.N = normalize(mix(s.N,Ng,pud*w*.94)); s.f0 = mix(s.f0,.035,w); s.ao = mix(s.ao,max(s.ao,vCol.a),pud*w); } }
}
`;
// Puts GLSL_AGE and one call of it into a copy of the uber material. `more` = more statements at the same place. Falls back to the material itself if materials.js has changed so much that the place is not found
export function withAge(ctx, { name, gain = '1.,0.', pars = '', more = '', uniforms = {} } = {}) {
  const m = ctx.mats.surface, at = '  float amb, refl;', fs = m.fragmentShader, head = /void main\(\)\{(?=\s*Surf s)/; if (!fs.includes(at) || !head.test(fs)) return m;
  return new THREE.ShaderMaterial({ name, glslVersion: THREE.GLSL3, side: m.side, defines: { ...m.defines }, uniforms: { ...m.uniforms, ...uniforms }, vertexShader: m.vertexShader, fragmentShader: fs.replace(head, GLSL_AGE + pars + 'void main(){').replace(at, `  age(s, int(vMat.x+.5), Ng, vec2(${gain}));\n${more}${at}`) });
}
let town = null, twin = null;
export function townMaterial(ctx, inst = false) {
  town ||= withAge(ctx, { name: 'surface-town', gain: '1.,.92' }); if (!inst) return town;
  if (!twin) { const u = town.uniforms, d = town.userData; town.uniforms = {}; town.userData = {}; twin = town.clone(); twin.uniforms = town.uniforms = u; town.userData = d; } return twin;
}
