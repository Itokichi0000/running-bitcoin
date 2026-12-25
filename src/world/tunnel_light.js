// Local lighting of the interiors (S 680-1060). The engine only knows one sun and one probe per zone; the lamps in the
// tunnels sit on strict grids, so their light is evaluated analytically per pixel by an "indoor" version of the uber-material.
//   interior(ctx) -> { mat, matSun }        (cached on ctx)
// GLSL_INDOOR is self-contained (only needs the uniform uLoop) so that other materials may adopt it:
//   vec3 indoorLight(vec3 worldPos, vec3 N, vec3 R, float rough, out vec3 spec)   -> irradiance/PI ; spec = specular radiance for F=1
import * as THREE from 'three';
import { TSURF, GLSL_TSURF } from './tunnel_surf.js';

export const HALL = { S0: 800, S1: 940, BAY: 17.5, W: 17, SPRING: 5.2, CROWN: 17.2, CH_X: 7.6, CH_Y: 12.3, PLAT: 1.05 };
export const TUBE = { W: 13.4, SPRING: 3.2, CROWN: 13 };
export const PORTAL = { S: 672, TUBE0: 674, W: 14.6, SPRING: 3.4, CROWN: 13.9 };   // stone face, start of the brick tube, clear opening of the arch

export const GLSL_INDOOR = /* glsl */`
// d: point -> light, soft = squared source radius
void tnPt(vec3 d, vec3 N, vec3 R, float rough, float soft, vec3 col, inout vec3 E, inout vec3 spec){
  float d2 = dot(d,d); vec3 l = d*inversesqrt(d2+1e-4); float f = 1./(d2+soft);
  E += col*(max(dot(N,l)*.92+.08,0.)*f); float a = max(rough*rough,.02); float pw = 2./(a*a)-2.; pw = min(pw, 1400.);
  spec += col*(pow(max(dot(R,l),0.), pw)*(pw+2.)*.16*min(f, .35));
}
vec3 indoorLight(vec3 wp, vec3 N0, vec3 R0, float rough, out vec3 spec){
  spec = vec3(0.); float S = mod(-wp.z, uLoop); vec3 E = vec3(0.);
  if (S < 645. || S > 1078.) return E;
  vec3 q = vec3(wp.xy, S), N = vec3(N0.xy, -N0.z), R = vec3(R0.xy, -R0.z); float sd = q.x < 0. ? -1. : 1.; float ax = abs(q.x);
  if (S < 674.) {                                                                 // shaded portal face: warm bounce from the sunlit street and the train roofs, lanterns, light spilling out of the arch
    float f = max(-N.z,0.)*.80+.20; float hy = saturate((q.y+1.)/22.); E += f*mix(vec3(.222,.195,.166), vec3(.138,.124,.111), hy);
    tnPt(vec3(sd*22.3,6.2,669.9)-q, N, R, rough, .9, vec3(1.,.82,.58)*1.7, E, spec);
    vec2 a = vec2(q.x/14.6, (q.y-3.4)/10.5); float e = length(vec2(a.x,max(a.y,0.))); E += vec3(1.,.86,.66)*.26*exp(-max(e-1.,0.)*4.)*step(S,673.5)*(.35+.65*f);
  }
  if (S > 673.5 && S < 800.) {                                                    // GENESIS TUNNEL: 6 m bays; cross beams with battens up to S 752, then a clear vault with the station in its mouth
    float u = S-680., k = clamp(floor(u/6.+.5), -1., 19.), up = smoothstep(7.,11.5,q.y);
    for (int i=-1;i<=1;i++){ float z = 680.+(k+float(i))*6.; if (z < 673. || z > 753.) continue; vec3 L = vec3(clamp(q.x,-4.6,4.6), 9.2, z)-q; 
      tnPt(L, N, R, rough, .5, vec3(1.,.93,.82)*(L.y > -.1 ? 8.5 : 2.4), E, spec); }
    if (ax > 5.) { float m = smoothstep(5.,8.5,ax); vec3 e2 = vec3(0.), s2 = vec3(0.); float w0 = floor(u/6.)*6.+3.; float w1 = w0+(u > w0 ? 6. : -6.); 
      tnPt(vec3(sd*12.8,3.97,680.+w0)-q, N, R, rough, .32, vec3(1.,.83,.62)*8.0, e2, s2); tnPt(vec3(sd*12.8,3.97,680.+w1)-q, N, R, rough, .32, vec3(1.,.83,.62)*8.0, e2, s2);
      vec3 b = vec3(sd*9.35, 10.55, 680.+w0); b.z = clamp(q.z, b.z-.9, b.z+.9); tnPt(b-q, N, R, rough, .30, vec3(1.,.95,.86)*2.4, e2, s2);
      vec2 d = vec2(sd*12.7, 5.5)-q.xy; float dl = length(d); e2 += vec3(1.,.86,.68)*1.25*max(dot(N.xy,d/dl)*.9+.1,0.)/(dl+.22);
      E += e2*m; spec += s2*m; }
    E += vec3(1.,.86,.74)*smoothstep(752.,800.,S)*(.05+.16*max(N.z,0.)+.10*smoothstep(784.,800.,S));      // the lit hall shines into the end of the tube
    E *= 1.-.45*up;
  }
  if (S > 795. && S < 945.) {                                                     // MEMPOOL CENTRAL: chandeliers, platform lamps, light shafts
    float edge = smoothstep(795.,804.,S)*(1.-smoothstep(936.,945.,S)); vec3 e2 = vec3(0.), s2 = vec3(0.);
    float u = S-800., k = clamp(floor(u/17.5), 0., 7.);
    for (int i=-1;i<=1;i++){ float kk = k+float(i); if (kk < -.5 || kk > 7.5) continue; float z = 800.+(kk+.5)*17.5;
      vec3 c = vec3(1.,.84,.70)*13.4; tnPt(vec3(7.6*sd,12.2,z)-q, N, R, rough, 7., c, e2, s2); tnPt(vec3(-7.6*sd,12.2,z)-q, N, R, rough, 7., c, e2, s2); }
    e2 += vec3(1.,.88,.80)*(.032+.050*saturate(.6-.4*N.y));                         // light that went round the room: the roofs and the platforms below push it back up
    if (ax > 13.) { float z = 800.+(k+.5)*17.5; float m = smoothstep(14.,17.5,ax); vec3 c = vec3(1.,.86,.68)*7.; 
      vec3 d0 = vec3(sd*20.,4.2,z-3.4)-q, d1 = vec3(sd*20.,4.2,z+3.4)-q; e2 += ((max(dot(N,normalize(d0)),0.)*.8+.2)/(dot(d0,d0)+.7)+(max(dot(N,normalize(d1)),0.)*.8+.2)/(dot(d1,d1)+.7))*c*m;
      e2 += vec3(1.,.89,.75)*.42*smoothstep(12.,16.,ax)*smoothstep(7.5,1.5,q.y); }  // poster cabinets and lamps under the arches
    float z = 800.+(floor(u/35.)+.5)*35.; vec2 h = q.xz-vec2(0.,z); e2 += vec3(1.,.96,.88)*(max(N.y,0.)*2.4*smoothstep(3.6,1.2,length(h))+.07*max(-N.y,0.)*exp(-dot(h,h)*.02));
    E += e2*edge; spec += s2*edge;
  }
  if (S > 930.) {                                                                 // COLD STORAGE: light rings every 20 m, tubes over the walls; vault ring at the entrance
    float m0 = smoothstep(938.,943.,S); float u = S-940., k = clamp(floor(u/20.), 0., 5.); vec2 c = q.xy-vec2(0.,3.2); float r = max(length(c),.01); vec2 dir = c/r; dir = r < 3. ? vec2(0.,1.) : normalize(vec2(dir.x, max(dir.y,.05)));
    vec2 on = vec2(0.,3.2)+dir*vec2(12.95,9.35); vec3 e2 = vec3(0.), s2 = vec3(0.);
    for (int i=-1;i<=1;i++){ float kk = k+float(i); if (kk < -.5 || kk > 5.5) continue; float z = 940.+(kk+.5)*20.; vec3 d = vec3(on, z)-q; float dl = length(d); vec3 l = d/max(dl,1e-3);
      vec3 col = vec3(1.,.985,.955)*2.5; e2 += col*(max(dot(N,l)*.8+.2,0.)/(dl+.6)); float a = max(rough*rough,.05); float pw = min(2./(a*a)-2., 400.); s2 += col*(pow(max(dot(R,l),0.),pw)*(pw+2.)*.034/(dl+1.2)+.85*pow(max(dot(R,l),0.),5.)/(dl+1.4)); }
    if (ax > 5.) { float m = smoothstep(5.,9.,ax); vec2 d = vec2(sd*12.75,5.32)-q.xy; float dl = length(d); e2 += vec3(1.,.95,.85)*1.6*m*max(dot(N.xy,d/dl)*.85+.15,0.)/(dl+.3); s2 += vec3(1.,.95,.88)*m*.85*pow(max(dot(normalize(R.xy+1e-4),d/dl),0.),5.)/(dl+.7);
      vec3 b = vec3(sd*9.3,10.4,940.+floor(u/10.)*10.+2.3); b.z = clamp(q.z,b.z-1.3,b.z+1.3); vec3 bd = b-q; float bl = length(bd); s2 += vec3(1.,.96,.9)*m*.7*pow(max(dot(R,bd/bl),0.),6.)/(bl+.6); e2 += vec3(1.,.96,.9)*m*.5*max(dot(N,bd/bl),0.)/(bl*bl+.5); }
    if (S < 944.) { vec2 k2 = q.xy-vec2(0.,1.15); float r2 = length(k2), w = 1.5*exp(-pow((r2-12.7)/1.5,2.)); vec3 l = normalize(vec3(-k2/max(r2,.1)*.55, -1.)); E += vec3(1.,.93,.82)*w*(max(dot(N,l),0.)*.8+.12); spec += vec3(1.,.93,.82)*w*.8*pow(max(dot(R,l),0.),3.); }
    m0 *= 1.-smoothstep(1060.,1070.,S); E += e2*m0; spec += s2*m0; E += vec3(1.,.90,.76)*.085*smoothstep(1058.,1062.,S)*smoothstep(12.5,13.5,ax);   // the exit buttresses catch the light of the bridge approach
  }
  return E;
}
`;

// extra surface ids understood only by the interior material
export const IN = { RACK: 60, DEPOSIT: 61, SKYLIGHT: 63, ...TSURF };

const PARS = GLSL_INDOOR + GLSL_TSURF + /* glsl */`
float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
// wall of mining machines: uv in metres. Every unit .42 x .25 m: two fans, status LEDs, cables
void rackSurf(inout Surf s, vec2 uv, float seed){
  float bay = floor(uv.x/1.3), bx = mod(uv.x,1.3); vec2 fw = fwidth(uv)+1e-4; float px = max(fw.x,fw.y);
  float post = 1.-smoothstep(.035,.035+px,min(bx,1.3-bx));
  vec2 cell = vec2(.6,.29); vec2 g = vec2((bx-.05)/cell.x, uv.y/cell.y); vec2 id = floor(g)+vec2(bay*2.,0.); vec2 f = (fract(g)-.5)*cell;
  float h = hash12(id+seed*31.), h2 = hash12(id*1.7+4.1);
  float body = 1.-smoothstep(-.01,.0+px,rr(f, vec2(.27,.118), .012)); float shelf = 1.-smoothstep(.0,.012+px,abs(f.y+.137)-.004);
  vec2 fc = vec2(abs(f.x+.045)-.105, f.y); float rad = length(fc); float fan = 1.-smoothstep(.092,.092+px,rad);
  float ang = atan(fc.y,fc.x); float spin = .5+.5*sin(ang*7.+uTime*(26.+h*9.)+rad*30.); float lod = saturate(1.-px*40.);
  vec3 c = mix(vec3(.008), vec3(.09,.095,.1)*(.7+.6*h2), body); c = mix(c, vec3(.012)+vec3(.03)*spin*lod, fan); c += vec3(.05)*(smoothstep(.012,.0,abs(rad-.092)))*body; c = mix(c, vec3(.16,.165,.17), max(post, shelf*.7));
  // LEDs: a column of three dots, blinking with block-like bursts
  vec3 e = vec3(0.); float t = uTime*(1.2+3.*h2)+h*40.; float fast = step(.35, hash12(vec2(floor(t*3.), id.x*7.+id.y)));
  vec2 lp = f-vec2(.225,.045); float l1 = smoothstep(.02+px,.006,length(lp)), l2 = smoothstep(.02+px,.006,length(lp-vec2(0.,-.045))), l3 = smoothstep(.02+px,.006,length(lp-vec2(0.,-.09)));
  vec3 gr = vec3(.12,1.,.28), om = vec3(1.,.42,.04); vec3 main = h > .72 ? om : gr; e += main*l1*13.*mix(.35,1.,fast); e += om*l2*12.*step(.45,hash12(vec2(floor(t),id.y*3.+id.x))); e += (h2 > .93 ? vec3(1.,.05,.03) : gr)*l3*9.;
  e += mix(gr,om,step(.72,h))*.05*body*(1.-fan);                                    // glow on the case
  float bar = step(.9,h2)*(1.-smoothstep(.0,px+.004,rr(f-vec2(.225,-.09),vec2(.03,.012),.004))); e += vec3(.2,.6,1.)*bar*3.;
  s.albedo = c; s.rough = .45; s.metal = 0.; s.emissive = e*(1.-post)*(.8+.4*lod);
}
// safe-deposit boxes: doors .62 x .4 m with bevel, lock and number plate
void depositSurf(inout Surf s, vec2 uv, vec3 tint, mat3 T, vec3 Ng){
  float big = step(.72, hash12(floor(uv/vec2(1.24,.8))+3.)); vec2 cell = mix(vec2(.62,.4), vec2(1.24,.8), big); vec2 id = floor(uv/cell); vec2 f = (fract(uv/cell)-.5)*cell; float px = max(fwidth(uv.x),fwidth(uv.y))+1e-4;
  float h = hash12(id+big*17.); vec2 b = cell*.5-.022; float d = rr(f,b,.02); float gap = smoothstep(-px*.5,px+.004,d); float bev = smoothstep(-.03,-.004,d)*(1.-gap); float lod = saturate(1.6-px*60.);
  vec2 gd = vec2(rr(f+vec2(.004,0.),b,.02)-d, rr(f+vec2(0.,.004),b,.02)-d)/.004;
  vec2 lk = f-vec2(cell.x*.5-.11,0.); float r = length(lk); float lock = 1.-smoothstep(.036,.036+px,r); float key = 1.-smoothstep(.0,px+.003,rr(lk,vec2(.004,.017),.003)); float plate = 1.-smoothstep(0.,px+.002,rr(f-vec2(-.02,cell.y*.5-.085),vec2(.055,.021),.004));
  vec4 a = texture(uSurfA, vec3(uv/2.,20.));
  vec3 c = tint*(.72+.5*h)*(.6+.55*a.r); c = mix(c, vec3(.78,.58,.24), max(lock,plate)*lod); c = mix(c, vec3(.02), max(gap, key*lod));
  s.albedo = c; s.metal = mix(.25,.95,max(lock,plate)*lod); s.rough = mix(.42+.2*a.g, .28, lock); s.ao *= mix(1.,.35,gap);
  s.N = normalize(Ng-(T[0]*gd.x+T[1]*gd.y)*(-.55*bev*lod)+(hash32(id)-.5)*.02);
}
`;
const SURF_CODE = /* glsl */`
  int id = int(vMat.x+.5); float em = vMat.y/255.; em = em*em*60.;
  if (id < 40) { surfLib(s, id, vUv, 1.); s.albedo *= vCol.rgb; s.rough = clamp(s.rough+(vMat.z-128.)/128., .04, 1.); s.emissive = vCol.rgb*em; if (id == 20) { s.metal *= .55; } }
  else if (id == 60) rackSurf(s, vUv, vSeed);
  else if (id == 61) depositSurf(s, vUv, vCol.rgb, tbn(Ng, vWPos, vUv), Ng);
  else if (id == 63) { vec2 p = vUv; float r = length(p), a = atan(p.y,p.x); float w = fwidth(r); float bar = 1.-smoothstep(.018,.018+w,abs(fract(a/6.2831853*12.)-.5)/12.*6.2831853*r*2.);
    bar = max(bar, 1.-smoothstep(.02,.02+w,abs(r-.36))); bar = max(bar, smoothstep(.95-w,.95,r)); s.albedo = vec3(.05); s.rough = .5; s.emissive = vCol.rgb*em*(1.-bar)*(.8+.2*vnoise(p*3.)); }
  else if (id == 64) ashlarSurf(s, vUv, vCol.rgb, vSeed, tbn(Ng, vWPos, vUv), Ng);
  else if (id == 65) plasterSurf(s, vUv, vCol.rgb, tbn(Ng, vWPos, vUv), Ng);
  else if (id == 66) liningSurf(s, vUv, vCol.rgb, tbn(Ng, vWPos, vUv), Ng);
  else if (id == 67) paneSurf(s, vUv, vCol.rgb, em);
  else if (id == 68) deckSurf(s, vUv, vCol.rgb, vSeed, tbn(Ng, vWPos, vUv), Ng);
  else if (id == 69) tieSurf(s, vUv, vCol.rgb, vSeed, tbn(Ng, vWPos, vUv), Ng);
  else specialSurf(s, id, V, Ng, em);
  float zS = mod(-vWPos.z, uLoop); s.ao *= zS < 673. || zS > 1064. ? 1. : zS < 800. ? .55 : zS < 940. ? .20 : .6;                // leave room for the local lamps
  if (id != 45) { vec3 sp; vec3 R = reflect(-V, s.N); vec3 E = indoorLight(vWPos, s.N, R, s.rough, sp); vec3 F0 = mix(vec3(s.f0), s.albedo, s.metal); float fr = pow(1.-max(dot(s.N,V),0.),5.);
    float ao = mix(s.ao, 1., .25); s.emissive += (s.albedo*(1.-s.metal)*E + sp*(F0+(1.-F0)*fr*(1.-s.rough)))*ao; }
`;

export function interior(ctx) {
  if (ctx._interior) return ctx._interior;
  const { mats } = ctx; const black = { value: new THREE.Color(0, 0, 0) };
  const mk = extra => mats.make({ name: 'surface-indoor', uniforms: { ...extra }, fragmentPars: PARS, surf: SURF_CODE });
  const mat = mk({ uSunColor: black }), matSun = mk({});           // same program, `mat` never sees the sun (platforms beyond |x| = 17)
  return ctx._interior = { mat, matSun, add: (o, mesh) => { o.add(mesh); return mesh; } };
}

// Shadow-only geometry: seen by the sun, not by the camera.
export function casterOnly(mesh) { mesh.layers.set(1); return mesh; }
