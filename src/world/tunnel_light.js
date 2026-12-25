// Local lighting of the interiors (S 680-1060). The engine only knows one sun and one probe per zone; the lamps in the
// tunnels sit on strict grids, so their light is evaluated analytically per pixel by an "indoor" version of the uber-material.
//   interior(ctx) -> { mat, matSun }        (cached on ctx)
// GLSL_INDOOR is self-contained (only needs the uniform uLoop) so that other materials may adopt it:
//   vec3 indoorLight(vec3 worldPos, vec3 N, vec3 R, float rough, out vec3 spec)   -> irradiance/PI ; spec = specular radiance for F=1
import * as THREE from 'three';

export const HALL = { S0: 800, S1: 940, BAY: 17.5, W: 17, SPRING: 5.2, CROWN: 17.2, CH_X: 7.6, CH_Y: 12.3, PLAT: 1.05 };
export const TUBE = { W: 13.4, SPRING: 3.2, CROWN: 13 };

export const GLSL_INDOOR = /* glsl */`
// d: point -> light, soft = squared source radius
void tnPt(vec3 d, vec3 N, vec3 R, float rough, float soft, vec3 col, inout vec3 E, inout vec3 spec){
  float d2 = dot(d,d); vec3 l = d*inversesqrt(d2+1e-4); float f = 1./(d2+soft);
  E += col*(max(dot(N,l)*.92+.08,0.)*f); float a = max(rough*rough,.02); float pw = 2./(a*a)-2.; pw = min(pw, 1400.);
  spec += col*(pow(max(dot(R,l),0.), pw)*(pw+2.)*.16*min(f, .35));
}
vec3 indoorLight(vec3 wp, vec3 N0, vec3 R0, float rough, out vec3 spec){
  spec = vec3(0.); float S = mod(-wp.z, uLoop); vec3 E = vec3(0.);
  if (S < 660. || S > 1066.) return E;
  vec3 q = vec3(wp.xy, S), N = vec3(N0.xy, -N0.z), R = vec3(R0.xy, -R0.z); float sd = q.x < 0. ? -1. : 1.; float ax = abs(q.x);
  if (S < 682.) {                                                                 // shaded portal face: bounce from the street, warm wash from deck lamps, lanterns
    float f = max(-N.z,0.)*.85+.15; E += f*(vec3(.10,.105,.115)+vec3(1.,.8,.58)*.26*exp(-max(q.y-1.,0.)*.16)*smoothstep(-3.,1.5,q.y));
    tnPt(vec3(sd*17.82,6.1,677.7)-q, N, R, rough, .7, vec3(1.,.82,.58)*4.2, E, spec);
    E += vec3(1.,.86,.66)*f*.5*smoothstep(15.2,16.6,q.y)*smoothstep(19.4,17.6,q.y)*smoothstep(12.,8.,ax);
  }
  if (S > 679.5 && S < 800.) {                                                                 // GENESIS TUNNEL: 6 m bays
    float u = S-680., k = clamp(floor(u/6.+.5), 0., 19.);
    for (int i=-1;i<=1;i++){ float z = 680.+(k+float(i))*6.; if (z < 681. || z > 799.) continue; vec3 L = vec3(clamp(q.x,-4.4,4.4), 9.25, z)-q; 
      tnPt(L, N, R, rough, .5, vec3(1.,.93,.82)*(L.y > -.1 ? 9.5 : 3.2), E, spec); }
    if (ax > 5.) { float m = smoothstep(5.,8.5,ax); vec3 e2 = vec3(0.), s2 = vec3(0.); float w0 = floor(u/6.)*6.+3.; float w1 = w0+(u > w0 ? 6. : -6.); 
      tnPt(vec3(sd*12.95,3.95,680.+w0)-q, N, R, rough, .2, vec3(1.,.82,.6)*4.4, e2, s2); tnPt(vec3(sd*12.95,3.95,680.+w1)-q, N, R, rough, .2, vec3(1.,.82,.6)*4.4, e2, s2);
      vec2 d = vec2(sd*12.75, 5.5)-q.xy; float dl = length(d); e2 += vec3(1.,.87,.7)*1.3*max(dot(N.xy,d/dl)*.9+.1,0.)/(dl+.22);
      E += e2*m; spec += s2*m; }
  }
  if (S > 795. && S < 945.) {                                                     // MEMPOOL CENTRAL: chandeliers, platform lamps, light shafts
    float edge = smoothstep(795.,804.,S)*(1.-smoothstep(936.,945.,S)); vec3 e2 = vec3(0.), s2 = vec3(0.);
    float u = S-800., k = clamp(floor(u/17.5), 0., 7.);
    for (int i=-1;i<=1;i++){ float kk = k+float(i); if (kk < -.5 || kk > 7.5) continue; float z = 800.+(kk+.5)*17.5;
      vec3 c = vec3(1.,.85,.68)*21.; tnPt(vec3(7.6*sd,12.2,z)-q, N, R, rough, 2.2, c, e2, s2); tnPt(vec3(-7.6*sd,12.2,z)-q, N, R, rough, 3.2, c, e2, s2); }
    if (ax > 13.) { float z = 800.+(k+.5)*17.5; float m = smoothstep(14.,17.5,ax); vec3 c = vec3(1.,.88,.7)*3.6; 
      e2 += (max(dot(N,normalize(vec3(sd*20.,4.2,z-3.4)-q))*.9+.1,0.)/(dot(vec3(sd*20.,4.2,z-3.4)-q,vec3(sd*20.,4.2,z-3.4)-q)+.5)+max(dot(N,normalize(vec3(sd*20.,4.2,z+3.4)-q))*.9+.1,0.)/(dot(vec3(sd*20.,4.2,z+3.4)-q,vec3(sd*20.,4.2,z+3.4)-q)+.5))*c*m; }
    float z = 800.+(floor(u/35.)+.5)*35.; vec2 h = q.xz-vec2(0.,z); e2 += vec3(1.,.96,.88)*(max(N.y,0.)*2.4*smoothstep(3.4,1.2,length(h)));
    E += e2*edge; spec += s2*edge;
  }
  if (S > 936.) {                                                                 // COLD STORAGE: light rings every 10 m, wall strips
    float m0 = smoothstep(936.,943.,S); float u = S-940., k = clamp(floor(u/10.), 0., 9.); vec2 c = q.xy-vec2(0.,3.2); float r = max(length(c),.01); vec2 dir = c/r; dir = r < 3. ? vec2(0.,1.) : normalize(vec2(dir.x, max(dir.y,.05)));
    vec2 on = vec2(0.,3.2)+dir*vec2(12.95,9.35); vec3 e2 = vec3(0.), s2 = vec3(0.);
    for (int i=-1;i<=1;i++){ float kk = k+float(i); if (kk < -.5 || kk > 9.5) continue; float z = 940.+(kk+.5)*10.; vec3 d = vec3(on, z)-q; float dl = length(d); vec3 l = d/max(dl,1e-3);
      vec3 col = vec3(1.,.985,.95)*1.75; e2 += col*(max(dot(N,l)*.9+.1,0.)/(dl+.25)); float a = max(rough*rough,.03); float pw = min(2./(a*a)-2., 600.); s2 += col*(pow(max(dot(R,l),0.),pw)*(pw+2.)*.035/(dl+1.)+.34*pow(max(dot(R,l),0.),5.)/(dl+.5)); }
    if (ax > 6.) { vec2 d = vec2(sd*12.8,5.35)-q.xy; float dl = length(d); e2 += vec3(1.,.98,.94)*1.05*smoothstep(6.,9.,ax)*max(dot(N.xy,d/dl)*.9+.1,0.)/(dl+.2); s2 += vec3(1.,.98,.94)*smoothstep(6.,9.,ax)*.4*pow(max(dot(normalize(R.xy+1e-4),d/dl),0.),6.)/(dl+.5); }
    if (S > 1036.) { vec2 k2 = q.xy-vec2(0.,1.15); float r2 = length(k2); vec3 l = normalize(vec3(-k2/max(r2,.1)*.55, -1.)); e2 += vec3(1.,.95,.86)*(2.1*exp(-pow((r2-12.7)/1.3,2.))*smoothstep(1041.,1043.5,S)*(1.-smoothstep(1046.,1048.,S))*(max(dot(N,l),0.)+.12)); s2 += vec3(1.,.95,.86)*(1.6*exp(-pow((r2-12.7)/1.3,2.))*smoothstep(1041.,1043.5,S)*pow(max(dot(R,l),0.),4.)); }
    E += e2*m0; spec += s2*m0;
  }
  return E;
}
`;

// extra surface ids understood only by the interior material
export const IN = { RACK: 60, DEPOSIT: 61, GLASS: 62, SKYLIGHT: 63 };

const PARS = GLSL_INDOOR + /* glsl */`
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
  else specialSurf(s, id, V, Ng, em);
  float zS = mod(-vWPos.z, uLoop); s.ao *= zS < 682. ? 1. : zS < 800. ? .8 : zS < 940. ? .58 : .8;                // leave room for the local lamps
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
