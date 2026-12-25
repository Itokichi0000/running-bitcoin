// Genesis Quarter — one material for a whole block: the uber surface plus the things old tenements need.
//   ids < 40      library surface; albedo is compressed (sunlit trim must not burn out), masonry gets repairs, soot and salt, old paint is matt
//   id 40         sash windows: seen at the grazing angles of this street they would all mirror the sky; every pane gets its own reflectance
//   IRON (44)     see-through iron work on plain quads, uv in metres, box filtered: kind 0 railing, 1 floor grating, 2 ladder, 3 wire mesh.
//                 44 is LEAF for everybody else: the depth pass alpha-tests that id, so railings throw a light broken shadow instead of a solid one
//   MURAL + id    paint on masonry `id`: uv = sign atlas, tint = the wall, relief from the object position
import { SURF } from '../gfx/surf_ids.js';

export const IRON = 44, MURAL = 100;
export const iron = (g, tint, kind, ao = 1) => { g.set(IRON, tint, { ao }); g._ro = kind * 64; return g; };

// Light of a narrow street, painted in: the blocks behind the right-hand row stand between the low sun and the lower storeys of the left row (their
// roofline, chimneys and tanks are drawn on the walls; the real casters would also black out the trains), and little sky reaches the pavement.
export const CANYON = /* glsl */`
  void canyon(inout Surf s, vec3 p, vec3 Ng){
    s.ao *= mix(.45, p.x > 12. ? .88 : 1., smoothstep(-7., 13., p.y));
    if (p.x > -13.5) return;
    s.albedo = mix(s.albedo, vec3(.085,.064,.049), .48*smoothstep(70., 230., cameraPosition.z-p.z));                // far down the row laundry, sills and glass are smaller than a pixel: calm them instead of letting them sparkle
    float z = -p.z + .16*(p.x+15.), i = floor(z/13.7), f = fract(z/13.7)*13.7; vec2 h = vec2(hash12(vec2(i,3.1)), hash12(vec2(i,8.7)));
    float top = h.x < .13 ? -1.+3.*h.y : 6.2+8.6*h.y; float a = 2.+7.*hash12(vec2(i,5.3));                       // roof of the block opposite, a tank or a stair head on it
    top += h.y > .35 ? 2.9*smoothstep(0.,.5,1.25-abs(f-a)) : 0.; top += 1.5*smoothstep(0.,.3,.45-abs(f-mod(a+6.5,13.)));
    float d = abs(f-6.85); top = mix(top, top-5., smoothstep(6.1,6.7,d)*step(.6,hash12(vec2(i,1.7))));
    float lit = smoothstep(top-.35, top+.75, p.y); s.albedo *= mix(vec3(.30,.335,.41), vec3(1.), lit); s.f0 *= .4+.6*lit; }`;

export function genesisMaterial(ctx) {
  return ctx.mats.genesis ||= ctx.mats.make({ name: 'genesis', uniforms: { tFogSky: ctx.pipeline.airUniforms.tFogSky }, fragmentPars: 'uniform sampler2D tFogSky;' + CANYON, surf: /* glsl */`
    int id = int(vMat.x+.5); float em = vMat.y/255.; em = em*em*60.;
    if (id >= ${MURAL}) {
      id -= ${MURAL}; vec2 m = abs(Ng.x) > abs(Ng.z) ? vec2(-vOPos.z*sign(Ng.x), vOPos.y) : vec2(vOPos.x*sign(Ng.z), vOPos.y);
      vec4 t = texture(uSignTex, vUv); surfLib(s, id, m, 1.); float avg = luma(toLin(textureLod(uSurfA, vec3(m/SURF_SCALE[id], float(id)), 7.).rgb));
      float l = clamp(luma(s.albedo)/max(avg,.01), .35, 1.5); float wear = vnoise(m*1.7)*.5+vnoise(m*6.3)*.3+vnoise(m*21.)*.2;
      float a = smoothstep(.12, .88, t.a - .22*smoothstep(.62, .9, wear)*(1.-smoothstep(.985, 1., t.a)*.4));
      vec3 paint = t.rgb*mix(1., l, .5)*(.80+.24*vnoise(m*.6+3.));
      s.albedo = mix(s.albedo*vCol.rgb, paint, a); s.rough = mix(s.rough, .72, a*.7); s.emissive = paint*a*em;
      s.albedo *= 1.12/(1.+1.7*luma(s.albedo));
    } else if (id == ${IRON}) {
      float kind = floor(vMat.z/64.+.5); vec2 p = vUv, w = abs(gUx)+abs(gUy); float c;
      if (kind < .5) c = max(covP(p.x,.125,.05,.075,w.x)*step(.09,p.y), cov(p.y,.09,.13,w.y));
      else if (kind < 1.5) { Pane q = pane(Ng, V); float t = min(.040*abs(q.sl.y),.05); c = max(covP(p.y,.092,.0,.036+t,w.y), covP(p.x,1.1,.0,.05,w.x)); }     // bars on edge: they close up at a flat angle
      else if (kind < 2.5) c = max(covP(p.y,.31,.14,.17,w.y), cov(abs(p.x),.19,.23,w.x));
      else { vec2 d = vec2(p.x+p.y,p.x-p.y); vec2 dw = vec2(w.x+w.y); c = max(covP(d.x,.11,.0,.010,dw.x), covP(d.y,.11,.0,.010,dw.y)); }
      if (c < ign(gl_FragCoord.xy+mod(uFrame,32.)*5.588238)*.96+.02) discard;
      s.albedo = vCol.rgb; s.rough = 1.; s.f0 = .02; s.specOcc = .25;
    } else if (id < 40) {
      surfLib(s, id, vUv, 1.); s.albedo *= vCol.rgb; s.rough = clamp(s.rough + (vMat.z-128.)/128., .04, 1.); s.emissive = vCol.rgb*em;
      if (id <= 5 && id > 0) {                                                                                                                   // masonry
        vec2 m = abs(Ng.x) > .5 ? vOPos.zy : vOPos.xy; vec2 k = floor(m/vec2(3.7,2.3)+vSeed*17.); vec2 f = fract(m/vec2(3.7,2.3)+vSeed*17.); vec3 h = hash32(k+3.3);
        float n = vnoise(m*vec2(2.3,3.1)), n2 = vnoise(m*vec2(.55,.21)+7.); vec2 q = abs(f-.35-.3*h.yz)/(.10+.22*h.zx); float patch_ = (1.-smoothstep(.86,1.06,max(q.x,q.y)+.35*(n-.5)))*step(.70,h.x);
        s.albedo = mix(s.albedo, h.y < .4 ? vec3(luma(s.albedo))*vec3(1.35,1.27,1.16)+.012 : s.albedo*(h.y < .7 ? vec3(1.32,1.10,.95) : vec3(.66,.62,.62)), patch_*.8);   // cement parging, newer or older bricks
        s.albedo *= .74+.52*n2; s.albedo = mix(s.albedo, vec3(luma(s.albedo))*1.5+.02, .35*smoothstep(.74,.95,n2*.6+n*.45));                       // soot clouds, a little salt
      } else if (id == ${SURF.PAINTED_METAL}) { float dk = 1.-smoothstep(.03,.12,luma(vCol.rgb)); s.rough = max(s.rough, mix(.62,1.,dk)); s.f0 = mix(s.f0,.02,dk); s.specOcc = mix(1.,.25,dk); }   // flaking matt paint: the low sun must not turn black iron into white lines
      s.albedo *= vWPos.x > 12. || Ng.z > .7 ? 1.45/(1.+1.4*luma(s.albedo)) : 1.4/(1.+4.6*luma(s.albedo));                                                // right row and walls that face the camera: always in shade, the stone may stand out more
    } else {
      specialSurf(s, id, V, Ng, em);
      if (id == 40 || id == 42) { float gl = 1.-smoothstep(.2,.45,s.rough); vec3 h = hash32(vec2(vSeed*255.+9.5, 21.7+floor(vUv.y*2.))); s.specOcc = mix(.6, .10+.55*h.x*h.x*h.x, gl); s.albedo *= mix(Ng.z > .7 || vWPos.x > 12. ? .75 : .46, .34, gl);
        s.N = normalize(s.N - vec3(0., gl*(h.y < .14 ? .0 : .22+.25*h.z), 0.)); }                                                              // left street wall: every pane would mirror the sun; most of them lean towards the dark street, one in seven flashes
      else if (id == 43) s.albedo *= .8;
    }
    if (abs(Ng.z) < .7) canyon(s, vWPos, Ng); else s.ao *= mix(.5, 1., smoothstep(-7., 13., vWPos.y));
    { float D = cameraPosition.z-vWPos.z, k = .56*smoothstep(55., 330., D); if (k > 0.) {                                                       // evening mist between the houses, thickest over the street: seen from the square the quarter comes out of the light instead of standing there as a dark block
      vec3 mist = textureLod(tFogSky, vec2(atan(-V.x,V.z)/6.2831853+.5, .16), 0.).rgb; k *= mix(1., .72, smoothstep(2., 30., vWPos.y)); if (id == 40 || id == 42 || id == 43 || id == 45) s.emissive *= 1.+1.3*k; s.albedo *= 1.-k; s.f0 *= 1.-k; s.emissive = s.emissive*(1.-.35*k)+mist*.62*k; } }` });
}

// --- which seed gives which window (same hash as the shader, special.js/windowSurf): lets a facade choose its mix of dark, dressed and lit rooms -----
const fr = x => x - Math.floor(x);
function hash32(x, y) { let a = fr(x * .1031), b = fr(y * .1030), c = fr(x * .0973); const d = a * (b + 33.33) + b * (a + 33.33) + c * (c + 33.33); a += d; b += d; c += d; return [fr((a + b) * c), fr((a + c) * b), fr((b + c) * a)]; }
const KIND = Array.from({ length: 256 }, (_, s) => { const A = hash32(s + .5, 3.7), B = hash32(s + .5, 41.3), C = hash32(s + .5, 77.1), k = B[0];
  const cover = k < .42 ? .4 : k < .58 ? .85 : k < .8 ? .1 + .92 * C[0] * C[0] : k < .9 ? .05 + .6 * C[0] : 0; return { lit: A[1] > .7, cover }; });
const LIT = [], DARK = []; KIND.forEach((k, s) => { const w = k.lit ? 1 : k.cover < .45 ? 3 : k.cover < .7 ? 1 : 0; for (let i = 0; i < w; i++) (k.lit ? LIT : DARK).push(s); });
// final seed for a random number pair; lit = share of lit rooms
export const windowSeed = (r, r2, lit = .25) => r < lit ? LIT[Math.floor(r2 * LIT.length)] : DARK[Math.floor(r2 * DARK.length)];
export const appendSeed = s => s * 173 & 255;    // GeoBuilder.append() adds seed * 37 (mod 256); 173 undoes it
