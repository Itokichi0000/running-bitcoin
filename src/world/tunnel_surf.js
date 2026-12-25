// Procedural surfaces used only by the tunnel complex and the track deck (evaluated in the shader, not baked: they need one scale
// from 2 m to 150 m and no tiling). Dispatched by the material in tunnel_light.js. (owner: tunnel)
//   ASHLAR   dressed stone of the portal: calm courses, fine tooling, hardly visible joints. uv metres, v up
//   PLASTER  the station vault: smooth warm plaster in large faint panels, very faint tiling near the camera. uv metres (u along the hall, v around the arc)
//   LINING   brushed steel lining of COLD STORAGE: soft vertical gradients per sheet. u around the arc, v along the tunnel
//   PANE     frosted, back-lit window glass. uv metres, v = 0 at the sill
//   TIE      weathered creosote sleepers: warm brown, bleached ridges. grain along u
//   DECK     cast concrete walkway / service road: bays, trowel marks, stains, puddles. uv world metres (x, S)
export const TSURF = { ASHLAR: 64, PLASTER: 65, LINING: 66, PANE: 67, DECK: 68, TIE: 69 };

export const GLSL_TSURF = /* glsl */`
float tsN(vec2 p){ return vnoise(p)*.6+vnoise(p*2.17+5.3)*.4; }
// fades a detail of size w metres once it is smaller than ~1.6 pixels
float tsLod(float w, float px){ return saturate(w/(px*1.6)-.35); }
// one > 0: this quad is a single dressed stone (voussoir, quoin), no courses inside
void ashlarSurf(inout Surf s, vec2 uv, vec3 tint, float one, mat3 T, vec3 Ng){
  const float ch = 1.04; float px = max(fwidth(uv.x),fwidth(uv.y))+1e-4;
  float r = floor(uv.y/ch), L = mix(1.75,3.05,hash11(r+11.)), x = uv.x/L+hash11(r*3.7+2.)*5.; vec2 id = vec2(floor(x),r), f = (vec2(fract(x),fract(uv.y/ch))-.5)*vec2(L,ch);
  vec2 q = vec2(L,ch)*.5-abs(f); float d = min(q.x,q.y); vec3 h = hash32(id+3.); if (one > 0.) { d = 9.; h = hash32(vec2(one*255.,4.)); }
  float j = (1.-smoothstep(.007,.007+px,d))*tsLod(.020,px*.55), bev = 1.-smoothstep(.0,.075+px*.6,d);
  vec4 big = texture(uSurfA, vec3(uv/21.+.13,32.)); float mid = tsN(uv*vec2(.55,.9)), fine = tsN(uv*vec2(3.1,15.)), grain = tsN(uv*21.);
  float k = 1.+(h.x-.5)*mix(.10,.24,tsLod(.30,px))+(hash11(r+3.)-.5)*.10+(mid-.5)*.28+(big.r-.5)*.34+(fine-.5)*.20*tsLod(.07,px)+(grain-.5)*.16*tsLod(.05,px);
  vec3 c = tint*k*mix(vec3(1.), vec3(1.05,.985,.90), h.y*.45); c = mix(c, c*vec3(.60,.57,.55), smoothstep(.52,.86,big.g*.75+.25*tsN(uv*vec2(1.7,.12)))*.5);
  c *= 1.-.55*j-.13*bev*tsLod(.09,px);
  s.albedo = c; s.rough = .86-.08*grain; s.metal = 0.; s.f0 = .03; s.ao *= 1.-.35*j;
  vec2 g = vec2(q.x < q.y ? sign(f.x) : 0., q.x < q.y ? 0. : sign(f.y))*bev*.30*tsLod(.09,px)+(vec2(tsN(uv*vec2(3.1,15.)+.13)-fine, tsN(uv*vec2(3.1,15.)+vec2(0.,.35))-fine))*.5*tsLod(.07,px)+(h.yz-.5)*.055;
  s.N = normalize(Ng+T[0]*g.x+T[1]*g.y);
}
void plasterSurf(inout Surf s, vec2 uv, vec3 tint, mat3 T, vec3 Ng){
  float px = max(fwidth(uv.x),fwidth(uv.y))+1e-4; const vec2 P = vec2(2.1875,1.42); vec2 id = floor(uv/P), f = (fract(uv/P)-.5)*P, q = P*.5-abs(f); float d = min(q.x,q.y); vec3 h = hash32(id+9.);
  float seam = (1.-smoothstep(.008,.010+px,d))*tsLod(.022,px*.5); vec4 big = texture(uSurfA, vec3(uv/21.+.4,32.));
  float m1 = tsN(uv*.42+3.), m2 = tsN(uv*1.9), gr = tsN(uv*26.);
  vec2 t = uv/vec2(.30,.15); t.x += .5*mod(floor(t.y),2.); vec2 tf = abs(fract(t)-.5)*vec2(.30,.15); float tj = smoothstep(.0,.006+px*.8,min(.15-tf.x,.075-tf.y)), tl = tsLod(.05,px); float th = hash12(floor(t));
  float k = 1.+(h.x-.5)*.055+(m1-.5)*.16+(m2-.5)*.07+(big.r-.5)*.26+(gr-.5)*.07*tsLod(.04,px)+(th-.5)*.10*tl; k *= mix(1.,.90+.10*tj,tl);
  vec3 c = tint*k; c = mix(c, c*vec3(.70,.64,.57), smoothstep(.55,.85,big.g)*.34); c *= 1.-.20*seam;
  s.albedo = c; s.metal = 0.; s.rough = .60+.10*m2-.05*th*tl; s.f0 = .035; s.ao *= 1.-.2*seam;
  s.N = normalize(Ng+(T[0]*(m2-.5)+T[1]*(m1-.5))*.05+(hash32(floor(t))-.5)*.022*tl);
}
void liningSurf(inout Surf s, vec2 uv, vec3 tint, mat3 T, vec3 Ng){
  float px = max(fwidth(uv.x),fwidth(uv.y))+1e-4; vec2 P = vec2(2.6,2.5); vec2 id = floor(uv/P); float arc = fract(uv.x/P.x+.5*mod(id.y,2.)); vec2 e = vec2(abs(arc-.5)*P.x,0.); float h = hash12(id+7.);
  float br = tsN(vec2(uv.y*31.,uv.x*.35)), br2 = tsN(vec2(uv.y*5.3+id.x*3.,uv.x*.22)), sm = tsN(uv*.8+2.);
  float seam = (1.-smoothstep(.006,.008+px,P.x*.5-e.x))*tsLod(.02,px*.5);
  vec3 c = tint*(.86+.20*h+(br-.5)*.22*tsLod(.03,px)+(br2-.5)*.42+(sm-.5)*.42); c = mix(c, c*vec3(.80,.72,.62), smoothstep(.55,.8,sm*.6+br2*.4)*.35);   // smudges, faint heat tint
  s.albedo = c*(1.-.5*seam); s.metal = .74; s.rough = clamp(.38+(br2-.5)*.22+(sm-.5)*.14,.24,.7);
  float cv = fract(uv.y/P.y)-.5; s.albedo *= 1.06-.62*smoothstep(.16,.5,abs(cv)); s.N = normalize(Ng+T[1]*(cv*.36+(br-.5)*.10*tsLod(.03,px))+T[0]*(h-.5)*.05);                        // each sheet is slightly pillowed between its ribs
}
void paneSurf(inout Surf s, vec2 uv, vec3 col, float em){
  float cl = tsN(uv*vec2(1.3,.8)+4.); float g = mix(.20,1.,smoothstep(2.2,4.6,uv.y+cl*.8)); vec2 b = abs(fract(uv*vec2(1.25,.8))-.5); g *= .84+.16*smoothstep(.5,.44,max(b.x,b.y));
  s.albedo = vec3(.05); s.rough = .22; s.metal = 0.; s.f0 = .06; s.emissive = col*em*g*(.72+.56*cl);
}
void tieSurf(inout Surf s, vec2 uv, vec3 tint, float seed, mat3 T, vec3 Ng){
  float px = max(fwidth(uv.x),fwidth(uv.y))+1e-4; vec4 a = texture(uSurfA, vec3(uv/3.,15.)), n = texture(uSurfN, vec3(uv/3.,15.)); float gr = tsN(vec2(uv.x*1.3+seed*41.,uv.y*38.)), bl = tsN(vec2(uv.x*2.1+seed*17.,uv.y*5.));
  vec3 c = tint*(.62+.9*(gr-.5)*tsLod(.03,px)+.75*(bl-.5)+1.1*(a.r-.12)); c = mix(c, tint*vec3(1.35,1.32,1.28), smoothstep(.58,.80,bl)*.45);
  s.albedo = max(c,vec3(.004)); s.metal = 0.; s.rough = .78-.12*bl; s.ao *= mix(1.,n.w,.6); vec3 tn = vec3(n.xy*2.-1.,0.); s.N = normalize(Ng+T[0]*tn.x*.6+T[1]*(tn.y*.6+(gr-.5)*.35*tsLod(.03,px)));
}
// kind (seed 0..255): 0 dry .. 255 wet
void deckSurf(inout Surf s, vec2 uv, vec3 tint, float wet, mat3 T, vec3 Ng){
  float px = max(fwidth(uv.x),fwidth(uv.y))+1e-4; float bay = 3.; float by = floor(uv.y/bay), fy = abs(fract(uv.y/bay)-.5)*bay; float d = bay*.5-fy; vec3 h = hash32(vec2(by,floor(uv.x*.13+4.)));
  vec4 a = texture(uSurfA, vec3(uv/3.,6.)), n = texture(uSurfN, vec3(uv/3.,6.)); vec4 big = texture(uSurfA, vec3(uv.yx/21.,32.)); float st = tsN(uv*vec2(.9,.16)+7.), pd = tsN(uv*vec2(.62,.19)+31.), m = tsN(uv*1.7);
  float seam = (1.-smoothstep(.010,.012+px,d))*tsLod(.03,px*.5);
  vec3 c = tint*(.60+.62*a.r)*(1.+(h.x-.5)*.12+(big.r-.5)*.40); c = mix(c, c*vec3(.62,.60,.58), smoothstep(.50,.80,st*.7+big.g*.35)*.55); c = mix(c, c*1.22, smoothstep(.60,.78,m)*.30); c *= 1.-.62*seam;
  float w = smoothstep(.62-.16*wet,.74-.16*wet,pd+(m-.5)*.10)*step(.01,wet), damp = smoothstep(.46-.14*wet,.70-.14*wet,pd)*step(.01,wet);
  // patches of newer concrete with a tar rim, rust that ran out of the seams, oil under the coupling points
  vec2 pc = uv/vec2(2.9,5.3)+vec2(.37,.11), pi = floor(pc), pf = (fract(pc)-.5)*vec2(2.9,5.3); vec3 ph = hash32(pi+17.); vec2 pb = vec2(.45,.7)+ph.xy*vec2(.55,1.1); float pd2 = max(abs(pf.x+(ph.z-.5)*.6)-pb.x, abs(pf.y)-pb.y), on = step(.66, ph.z);
  c = mix(c, tint*(ph.x > .5 ? 1.18 : .62)*(.72+.4*a.r), on*smoothstep(.02+px,-.02-px,pd2)*.75); c *= 1.-.6*on*(1.-smoothstep(.0,.035+px,abs(pd2)))*tsLod(.05,px);
  float rs = smoothstep(.55,.85,tsN(vec2(uv.x*3.1,by*7.3)))*exp(-fract(uv.y/bay)*3.2)*.55; c = mix(c, vec3(.17,.075,.032)*(.6+.8*a.r), rs*smoothstep(.4,.7,big.g+.2)); c *= 1.-.55*smoothstep(.70,.88,tsN(uv*vec2(1.6,.55)+61.));
  c *= 1.-.34*damp-.22*w; s.albedo = c; s.metal = 0.; s.rough = mix(mix(.80-.16*m,.46,damp),.09,w); s.ao *= mix(1.,n.w,.7*(1.-w));
  vec3 tn = vec3(n.xy*2.-1.,0.)*.8*(1.-w); s.N = normalize(Ng+T[0]*tn.x+T[1]*tn.y);
}
`;
