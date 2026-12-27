// Open water with real waves, and the great waves that stand up out of it (sea). One shader: flat sheets that swell in the vertex shader, and skins of a breaking wave that are only washed by it.
//   uv in metres: flat (x, S) | wave (along the crest, way up the face)      vertices (forms.js mat): x foam that is always there | y height of the swell 0..1 | z 1 = skin of a wave
import * as THREE from 'three';

const W = [[.22, .975, 47, 1.05, .8], [-.36, .933, 29, .62, 1.3], [.68, .733, 17.5, .34, 2.4], [-.80, .60, 11.3, .19, 4.1]];      // direction (x, along the canal), length, height, phase
// height of the swell at x, S (S grows along the canal), 0 = mean level. The same sum as in the shader, for boats that ride on it
export const swell = (x, S, t) => { let h = 0; for (const [a, b, l, k, p] of W) { const w = 6.2832 / l; h += k * (Math.exp(Math.sin((x * a + S * b) * w - t * Math.sqrt(9.8 * w) * .8 + p) - 1) * 1.6 - .75); } return h; };
const SUM = W.map(([a, b, l, k, p]) => { const w = 6.2832 / l; return `{ float f = dot(q,vec2(${a.toFixed(3)},${b.toFixed(3)}))*${w.toFixed(5)}-uTime*${(Math.sqrt(9.8 * w) * .8).toFixed(4)}+${p.toFixed(2)}, e = exp(sin(f)-1.)*${(1.6 * k).toFixed(3)}; h += e-${(.75 * k).toFixed(3)}; e *= cos(f)*${w.toFixed(5)}; g += vec2(${a.toFixed(3)},${b.toFixed(3)})*e; }`; }).join('\n');
const PARS = /* glsl */`in vec3 vK; in float vH; uniform sampler2D uWave, uFoam; uniform vec3 uDeep, uThin; uniform vec4 uSea;      // uSea: ripples, foam, glow through the crest, streaks
void rip(vec2 p, vec2 gx, vec2 gy, float a, float inv, vec2 off, float k, inout vec2 s, inout float v){ float c = cos(a), d = sin(a); mat2 R = mat2(c,-d,d,c); vec4 w = textureGrad(uWave, R*p*inv+off, R*gx*inv, R*gy*inv); s += (w.xy*R)*k; v += max(w.w-dot(w.xy,w.xy),0.)*k*k; }`;
const SURFACE = /* glsl */`
  float t = uTime, w = vK.z, dist = length(vRel), fp = max(length(gPx),length(gPy)); vec2 q = vUv, gx = dFdx(vUv), gy = dFdy(vUv); vec2 up = vec2(0., t*4.6)*w; mat3 F = tbn(s.N, vRel, vUv);
  vec2 sl = vec2(0.); float va = 0.; float ch = uSea.x;
  rip(q-up*.6,gx,gy, .35, 1./21., vec2(.013,-.021)*t, .060*ch, sl, va); rip(q-up,gx,gy, 1.52, 1./8.3, vec2(-.052,.043)*t, .080*ch, sl, va); rip(q-up,gx,gy, -.93, 1./3.7, vec2(.094,.061)*t, .085*ch, sl, va); if (fp < .12) rip(q-up*1.1,gx,gy, 2.31, 1./1.3, vec2(-.13,-.15)*t, .075*ch*(1.-smoothstep(.05,.12,fp)), sl, va);
  vec3 N = normalize(F*vec3(-sl*(1.+.6*w),1.)); if (dot(N,V) < .02) N = normalize(N+V*(.02-dot(N,V))*1.2); s.N = N;
  // foam: what the vertices ask for, what breaks on the crests, threads that are drawn out by the wind and, on a great wave, up the face
  vec2 fq = w > .5 ? vec2(q.x*.12+.35*sin(q.y*.23+q.x*.11), (q.y-up.y*1.25)*.036) : mat2(.94,.34,-.34,.94)*q*.055+vec2(.010,-.026)*t; vec2 fx = w > .5 ? vec2(gx.x*.12,gx.y*.036) : gx*.055, fy = w > .5 ? vec2(gy.x*.12,gy.y*.036) : gy*.055;
  vec4 a = textureGrad(uFoam, fq, fx, fy), b = textureGrad(uFoam, fq*3.1+.37, fx*3.1, fy*3.1), c = textureGrad(uFoam, (q-up)*.31+vec2(.05,-.03)*t, gx*.31, gy*.31); float f = a.b*.44+b.a*.34+c.g*.34;
  float claw = step(.97,vK.x), ask = mix(min(vK.x*1.15,.64),1.15,claw)+smoothstep(.55,1.25,vH)*.42*uSea.y+(w > .5 ? uSea.w*(.16+.20*smoothstep(.2,1.,vK.x+.25)) : .06*uSea.y), foam = smoothstep(1.02-ask,1.34-ask*.9,f+.30*ask), lace = smoothstep(.80-ask*.8,1.15-ask*.6,f)*.35; foam = saturate(max(foam, lace*step(.12,ask))); float body = smoothstep(.22,.78,f); foam *= mix(1.,.62+.38*body,smoothstep(.7,1.1,ask));
  float NoV = saturate(dot(N,V)), tall = saturate((vUv.y-6.)/14.)*w, thin = mix(saturate(vH*.45+.30), .10+.90*tall*tall, w)*(.72+.56*vnoise(q*vec2(.10,.055)+3.)), L = pow(saturate(dot(-V,uSunDir)*.62+.38),3.);
  s.albedo = mix(uDeep, uThin*.30, thin*.55*pow(1.-NoV,1.5)); s.emissive = uThin*uSunColor*(L*thin*thin*uSea.z*(.25+.75*pow(1.-NoV,2.))+.010*thin)*(1.-foam)*gSun;      // the light of the low sun comes through the back of the crest
  s.emissive += uThin*envDiff(N, zoneAt(vWPos.z))*.055*(.4+thin)*(1.-foam);
  vec3 fc = mix(vec3(.30,.42,.47), vec3(.88,.91,.92), saturate(body*.75+c.b*.5-.10+claw*.4))*(.70+.42*vnoise(q*vec2(.42,.30)+9.)); s.albedo = mix(s.albedo, fc, foam); s.rough = mix(clamp(sqrt(.0045+va*2.2+smoothstep(.02,.9,fp)*.035),.055,.42), .82, foam); s.f0 = mix(.022,.035,foam); s.trans = foam*.35; s.transCol = vec3(.80,.88,.92); s.ao = mix(1., vCol.a, .8);
  if (foam > .05 && fp < .2) { vec2 e = vec2(.09,0.); float h0 = b.a+c.g; s.N = normalize(mix(s.N, normalize(F*vec3((vec2(c.r,b.r)-.5)*.9,1.)), foam*.55)); }`;
export function water(ctx, name, { deep = [.0032, .0230, .0330], thin = [.024, .215, .215], sea = [1, 1, 1, 1], side = THREE.FrontSide } = {}) {
  const W0 = ctx.canal.uniforms; return ctx.mats.make({ name, side, defines: { SURF_LITE: 1 }, uniforms: { uWave: W0.uWave, uFoam: W0.uFoam, uDeep: { value: new THREE.Vector3(...deep) }, uThin: { value: new THREE.Vector3(...thin) }, uSea: { value: new THREE.Vector4(...sea) } },
    vertexPars: 'out vec3 vK; out float vH;', vertexDeform: `vK = aMat.yzw/255.; vec2 q = uv, g = vec2(0.); float h = 0.; if (vK.z < .5) { ${SUM} float k = vK.y; p.y += h*k; vH = h*k; n = normalize(vec3(-g.x*k, 1., g.y*k)); } else { vH = 0.; p.y += (sin(uTime*.62+uv.x*.045)*.5-.1)*vK.y; }`, fragmentPars: PARS, surf: SURFACE });
}
