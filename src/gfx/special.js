// GLSL for the "special" surface ids (>= 40): windows, curtain walls, signs, glass, car paint, leaves...

export const SPECIAL_PARS = /* glsl */`
// Interior mapping. uv: position in the opening (metres), sz: opening size (m), rd: view ray in tangent space (x right, y up, z INTO the wall)
vec3 interiorRoom(vec2 uv, vec2 sz, vec3 rd, float seed, float depth, out float lit){
  vec3 ro = vec3(uv, 0.); vec3 ird = 1./max(abs(rd), vec3(1e-4))*sign(rd+1e-6);
  vec2 lo = vec2(-.6,-.9), hi = sz+vec2(.6,.5);
  float tx = ((rd.x>0.?hi.x:lo.x)-ro.x)*ird.x, ty = ((rd.y>0.?hi.y:lo.y)-ro.y)*ird.y, tz = depth/max(rd.z,1e-3);
  float t = min(min(tx,ty),tz); vec3 h = ro+rd*t;
  vec3 wall = mix(vec3(.62,.5,.36), vec3(.42,.5,.55), hash11(seed*91.7)); wall = mix(wall, vec3(.7,.66,.58), hash11(seed*17.3)*.7);
  vec3 c = wall;
  if (t==ty) c = rd.y>0. ? vec3(.75) : vec3(.28,.2,.14);
  else if (t==tz) { vec2 q = h.xy; float pic = step(.35,q.x)*step(q.x,.95)*step(.9,q.y)*step(q.y,1.5); c = mix(c, vec3(.25,.3,.4)*hash11(seed*7.), pic*.8); c *= 1.-.45*step(q.y, .55)*step(hash11(seed*3.1), .7); }
  lit = 1.; float fall = 1.6/(1.+sq(h.z-depth*.5)+sq(h.y-hi.y)*.6);
  return c*fall;
}
void specialSurf(inout Surf s, int id, vec3 V, vec3 Ng, float em){
  if (id == 40) {                       // WINDOW ----------------------------------------------------
    vec2 uv = vUv; float seed = vSeed;
    vec2 fw = fwidth(uv);
    float fr = 1.-smoothstep(.05,.05+fw.x,uv.x)*(1.-smoothstep(.95-fw.x,.95,uv.x))*smoothstep(.035,.035+fw.y,uv.y)*(1.-smoothstep(.965-fw.y,.965,uv.y));
    fr = max(fr, 1.-smoothstep(.018,.018+fw.y,abs(uv.y-.5)));
    mat3 T = tbn(Ng, vWPos, vUv);
    vec3 rd = -V; rd = vec3(dot(rd,T[0]), dot(rd,T[1]), -dot(rd,Ng));
    float litR = hash11(seed*53.1+.17); float on = step(1.-mix(.34,.72,uNight), litR);
    float l; vec3 room = interiorRoom(uv*vec2(1.1,1.8), vec2(1.1,1.8), rd, seed, 3.2, l);
    vec3 warm = mix(vec3(1.,.62,.3), vec3(1.,.82,.6), hash11(seed*5.7));
    float cur = step(.5, hash11(seed*29.)); float curtain = cur*max(step(uv.x,.2+.12*hash11(seed*11.)), step(1.-(.2+.12*hash11(seed*13.)),uv.x));
    float blind = step(1.-hash11(seed*41.)*.75, uv.y)*step(.45,hash11(seed*43.));
    room = mix(room, vec3(.8,.72,.6)*(.7+.3*sin(uv.x*90.)), curtain*.85); room = mix(room, vec3(.78,.74,.66), blind);
    vec3 e = room*warm*mix(.03, mix(1.5,2.6,uNight), on);
    s.albedo = vec3(.015); s.rough = .06; s.f0=.06; s.emissive = e*(1.-fr);
    s.albedo = mix(s.albedo, vCol.rgb, fr); s.rough = mix(s.rough,.55,fr);
    s.N = normalize(mix(normalize(Ng+(hash32(vec2(seed*77.,floor(uv.y*2.)))-.5)*.035), Ng, fr));
  } else if (id == 41) {                // CURTAIN_WALL ----------------------------------------------
    vec2 cell = vec2(1.6, 3.8); vec2 g = vUv/cell; vec2 ci = floor(g), f = fract(g); vec2 fw = fwidth(g);
    float mull = 1.-smoothstep(.03,.03+fw.x,f.x)*(1.-smoothstep(.97-fw.x,.97,f.x));
    float span = 1.-smoothstep(.16,.16+fw.y,f.y);
    float seed = hash12(ci+vSeed*91.);
    mat3 T = tbn(Ng, vWPos, vUv); vec3 rd = -V; rd = vec3(dot(rd,T[0]),dot(rd,T[1]),-dot(rd,Ng));
    float on = step(1.-mix(.16,.6,uNight), hash12(floor(ci/vec2(4.,1.))+vSeed*37.));
    float l; vec3 room = interiorRoom(f*cell, cell, rd, seed, 6., l)*vec3(1.,.9,.74);
    s.albedo = vCol.rgb*.06; s.rough=.045; s.f0=.09; s.metal=0.;
    s.emissive = room*mix(.02,1.5,on)*(1.-mull)*(1.-span);
    s.N = normalize(Ng+(vec3(hash12(ci+3.1),hash12(ci+7.7),hash12(ci+1.3))-.5)*.018);
    float k = max(mull, span*.8); s.albedo = mix(s.albedo, vCol.rgb*.25, k); s.rough = mix(s.rough,.35,k);
  } else if (id == 42) {                // SHOPFRONT -------------------------------------------------
    vec2 uv = vUv; float seed = vSeed; mat3 T = tbn(Ng, vWPos, vUv); vec3 rd=-V; rd=vec3(dot(rd,T[0]),dot(rd,T[1]),-dot(rd,Ng));
    float l; vec3 room = interiorRoom(uv*vec2(3.5,2.6), vec2(3.5,2.6), rd, seed, 4., l);
    float shelf = step(.5,fract(uv.y*5.))*step(.4,vnoise(uv*vec2(38.,9.)+seed*50.));
    room = mix(room, hash32(floor(uv*vec2(26.,5.))+seed*40.)*1.1, shelf*.55);
    float fr = max(step(uv.x,.02)+step(.98,uv.x), step(uv.y,.03)+step(.97,uv.y));
    s.albedo=vec3(.02); s.rough=.06; s.f0=.05; s.emissive=room*vCol.rgb*3.2*(1.-fr);
  } else if (id == 43) {                // SIGN ------------------------------------------------------
    vec4 t = texture(uSignTex, vUv); if (t.a < .35) discard;
    s.albedo = t.rgb*vCol.rgb; s.rough = clamp(.55+(vMat.z-128.)/128.,.04,1.); s.emissive = t.rgb*vCol.rgb*em;
  } else if (id == 44) {                // LEAF ------------------------------------------------------
    vec4 t = texture(uLeafTex, vUv); if (t.a < .4) discard;
    s.albedo = t.rgb*vCol.rgb; s.rough=.62; s.trans=.75; s.transCol = s.albedo*vec3(1.15,1.,.55); s.f0=.03;
  } else if (id == 45) {                // LIGHT -----------------------------------------------------
    s.albedo = vCol.rgb*.4; s.emissive = vCol.rgb*em; s.rough=.4;
  } else if (id == 46) {                // DARK_GLASS ------------------------------------------------
    s.albedo = vCol.rgb*.03; s.rough=.05; s.f0=.08; s.emissive = vCol.rgb*em;
  } else if (id == 47) {                // CARPAINT --------------------------------------------------
    s.albedo = vCol.rgb; s.rough=.42; s.metal=.0; s.coat=1.; s.emissive = vCol.rgb*em;
  } else if (id == 48) {                // TRAIN_WINDOW ----------------------------------------------
    vec2 uv = vUv; float u = uv.x+vSeed*61.;
    float ppl = 0.; vec3 pc = vec3(0.);
    mat3 T = tbn(Ng, vWPos, vUv); vec3 rd=-V; rd=vec3(dot(rd,T[0]),dot(rd,T[1]),-dot(rd,Ng)); 
    for (int i=0;i<2;i++){ float dz = .5+float(i)*1.1; vec2 q = vec2(u+rd.x/max(rd.z,.25)*dz, uv.y+rd.y/max(rd.z,.25)*dz*.9+.02);
      float c = floor(q.x/.62); float h = hash11(c+float(i)*17.); if (h>.42) { vec2 r=vec2((fract(q.x/.62)-.5)*.62, q.y-.28-.2*h); 
        float head = smoothstep(.115,.09,length(r-vec2(0.,.33))); float body = smoothstep(.2,.17,abs(r.x))*step(r.y,.2);
        float k = max(head,body)*(1.-ppl); pc = mix(pc, head>.5?vec3(.5,.33,.24):hash32(vec2(c,float(i)))*.6+.05, k); ppl = max(ppl,k); } }
    vec3 back = mix(vec3(.55,.56,.55), vec3(.95,.6,.25), step(uv.y,.22)*.5)*(.8+.2*step(.06,abs(fract(u*.45)-.5)));
    vec3 e = mix(back, pc, ppl)*(.55+.6*uv.y);
    s.albedo=vec3(.02); s.rough=.05; s.f0=.06; s.emissive=e*vCol.rgb*em;
  } else {                              // SKIN / PEOPLE ---------------------------------------------
    s.albedo = vCol.rgb; s.rough=.8; s.emissive = vCol.rgb*em;
  }
}
`;
