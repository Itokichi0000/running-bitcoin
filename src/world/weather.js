// ---------------------------------------------------------------------------
// WEATHER of the ring: everything small that flies. All of it is worked out in the vertex shader; the processor only moves the wind.
//
//   place (S)     what                                                           instances at density 1 (medium .75, low .45)
//   0-360         cherry petals near and far, a gust every 9 to 16 s             6400 + 4200
//   360-680       midges and pollen that light up against the sun                 420
//   680-800       fireflies between the gates                                     170
//   800-1060      dust, bright where a shaft of sun goes through it; frost        900
//   1060-1500     maple leaves, red to gold                                      2300
//   1500-1800     snow: near (big soft flakes, out of focus), middle, far        260 + 5200 + 4200
//   1800-2040     paper confetti and embers of the lanterns                     1700 + 260
//   1880-2030     fireworks over the axis                                        10 shells x 300 stars
// One to three of these draw calls are alive at one place, up to six where two kinds meet; one more (fireworks) once again in the water. Two triangles per instance, a few pixels each: the price is the vertex shader, not the filling.
//
// How a layer works: every particle has a home in a box of BOX metres; the box repeats and the copy nearest to the camera is shown. A particle never jumps: when it leaves the box at the back it is
// already behind the camera or faded. BOX.z divides 2040, so the jump of the ring at the lap line is invisible as well. How many are shown depends on the place of the PARTICLE, so a border between two
// kinds of weather stands in the world and one runs through it. At speed each quad is drawn out along its way relative to the camera while the shutter is open, and thinned by the same factor.
//
// API  ctx.mods.weather:  salute(n)  n shells one after the other, wherever he is · gust(k = 1)  a gust now · wind  THREE.Vector3, m/s, smoothed, for cloth and trees (do not write)
//      flash  0..1, light of the last shell (decays), flashColor  THREE.Color: for whoever wants to light something with it
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { LOOP } from '../config.js';
import { GLSL_COMMON, GLSL_ENV, GLSL_SHADOW } from '../gfx/glsl.js';
import { makeRng, mod, clamp, damp, smooth } from '../util.js';
import { QUAD, BLEND } from './canal_spray.js';
import { course } from '../course.js';

const PETAL = 0, LEAF = 1, SNOW = 2, FLY = 3, MIDGE = 4, DUST = 5, PAPER = 6, EMBER = 7;
//  box x, height range, box z (divides 2040), how far the box centre lies ahead, count, size in m (half), fall speed, share of the wind, window [S0, S1, fade at the start, fade at the end]
const LAYERS = [
  { name: 'petals', kind: PETAL, box: [44, 40], y: [-.1, 15], ahead: 17, n: 6400, size: [.013, .024], fall: .80, wind: 1, win: [0, 362, 26, 34], calm: .55 },
  { name: 'petalsFar', kind: PETAL, box: [120, 102], y: [-.1, 30], ahead: 58, n: 4200, size: [.028, .050], fall: .85, wind: 1, win: [0, 362, 26, 34], calm: .5 },
  { name: 'midges', kind: MIDGE, box: [30, 51], y: [.5, 5.5], ahead: 23, n: 420, size: [.011, .020], fall: 0, wind: .12, win: [360, 700, 20, 26], calm: 1 },
  { name: 'fireflies', kind: FLY, box: [30, 60], y: [.3, 6.5], ahead: 27, n: 170, size: [.05, .09], fall: 0, wind: 0, win: [688, 800, 22, 8], calm: 1 },
  { name: 'dust', kind: DUST, box: [30, 40], y: [.2, 15], ahead: 17, n: 900, size: [.006, .015], fall: .03, wind: .08, win: [800, 1062, 6, 8], calm: 1 },
  { name: 'leaves', kind: LEAF, box: [46, 60], y: [-3, 19], ahead: 25, n: 2300, size: [.030, .056], fall: 1.05, wind: 1.1, win: [1066, 1506, 14, 26], calm: .75 },
  { name: 'snowNear', kind: SNOW, box: [13, 20.4], y: [2, 11.5], ahead: 9, n: 260, size: [.014, .028], fall: 1.25, wind: .8, win: [1500, 1806, 34, 26], calm: 1 },
  { name: 'snowMid', kind: SNOW, box: [44, 51], y: [-.1, 17], ahead: 25, n: 5200, size: [.014, .030], fall: 1.15, wind: .8, win: [1494, 1806, 44, 26], calm: 1 },
  { name: 'snowFar', kind: SNOW, box: [150, 120], y: [-.1, 46], ahead: 62, n: 4200, size: [.040, .080], fall: 1.1, wind: .8, win: [1500, 1806, 50, 26], calm: 1 },
  { name: 'paper', kind: PAPER, box: [32, 60], y: [-.1, 17], ahead: 25, n: 1700, size: [.018, .034], fall: .95, wind: .7, win: [1812, 2040, 30, 10], calm: .8 },
  { name: 'embers', kind: EMBER, box: [30, 60], y: [0, 15], ahead: 25, n: 260, size: [.012, .024], fall: -1.1, wind: .5, win: [1800, 2036, 20, 10], calm: 1 },
];
const VERT = kind => `#define KIND ${kind}
` + GLSL_COMMON + GLSL_ENV + GLSL_SHADOW + /* glsl */`
in vec4 iS; uniform vec4 uBox, uY, uWin; uniform vec3 uDrift, uVel, uSunDir, uSunColor; uniform float uTime, uShown, uPx; uniform vec2 uSize;      // uBox: x, z, ahead   uY: bottom, top   uDrift: way of the air so far   uVel: speed of the air minus speed of the camera
out vec2 vP; out vec3 vL, vBk; flat out vec4 vK; out float vA;      // vK: two random numbers, blur of the lens 0..1, side of the blade that catches the light    vBk: light that comes through it
void main(){
  vec4 h = vec4(hash32(iS.xy*917.3+iS.z*31.7), fract(iS.x*91.7+iS.w*37.1)); vec2 c = cameraPosition.xz-vec2(0.,uBox.z), b = uBox.xy; float t = uTime, H = uY.y-uY.x; vec3 P;
  P.xz = c+mod(iS.xz*b+uDrift.xz-c+.5*b, b)-.5*b; P.y = uY.x+mod(iS.y*H+uDrift.y*(.75+.5*h.x), H);
  float S = ringFlow(P.z), a = mod(S-uWin.x+uWin.z*.5,uLoop), len = mod(uWin.y-uWin.x,uLoop)+(uWin.z+uWin.w)*.5, w = smoothstep(0.,uWin.z,a)*(1.-smoothstep(len-uWin.w,len,a))*step(a,len);
  float tr = 6.2832*h.y; vec3 sway = vec3(0.);
#if KIND == 0 || KIND == 1 || KIND == 6
  sway = vec3(sin(t*(1.1+h.x)+tr), .35*sin(t*(2.1+h.x)+tr*2.), cos(t*(.9+h.z)+tr*3.))*(KIND == 1 ? .30 : .20);
#elif KIND == 2
  sway = vec3(sin(t*(.6+.5*h.x)+tr),0.,cos(t*(.5+.4*h.z)+tr*2.))*.28;
#elif KIND == 3
  sway = vec3(sin(t*.41*(.6+h.x)+tr)*1.3+sin(t*1.3+tr*2.)*.2, sin(t*.33+tr*3.)*.6+sin(t*1.7*h.z+tr)*.12, cos(t*.37*(.6+h.z)+tr*2.)*1.3);
#elif KIND == 4
  vec2 g = floor(P.xz/3.7); vec3 q = hash32(g+7.); P.xz = mix(P.xz, (g+.5+(q.xy-.5)*.6)*3.7, .72); sway = vec3(sin(t*(3.+3.*h.x)+tr),sin(t*(2.3+4.*h.y)+tr*2.),cos(t*(2.7+3.*h.z)+tr*3.))*(.10+.32*h.w);
#elif KIND == 5
  sway = vec3(sin(t*.23+tr),sin(t*.17+tr*2.),cos(t*.21+tr*3.))*.5;
#else
  sway = vec3(sin(t*1.7+tr),0.,cos(t*1.9+tr*2.))*.25;
#endif
  P += sway; vec3 v = (viewMatrix*vec4(P,1.)).xyz; float d = -v.z, dist = length(P-cameraPosition), sz = mix(uSize.x,uSize.y,h.z*h.z);
  vec2 fe = vec2(abs(P.x-cameraPosition.x)/(b.x*.5), 1.-(P.z-c.y+.5*b.y)/b.y); vA = (1.-smoothstep(.80,1.,fe.x))*(1.-smoothstep(.74,1.,fe.y))*smoothstep(KIND == 2 ? .7 : 1.1,KIND == 2 ? 2.4 : 3.4,d)*smoothstep(uY.x,uY.x+.35,P.y)*(1.-smoothstep(uY.y-2.5,uY.y,P.y)); vK = vec4(h.w,h.x,1.-smoothstep(1.6,4.2,d),0.); vP = position.xy; vec3 vN = vec3(0.,1.,0.); vL = vBk = vec3(0.);
  if (h.w > w*uShown || vA <= .004 || d < .3) { gl_Position = vec4(0.,0.,2.,1.); return; }
  float mn = uPx*d*(KIND == 3 ? .8 : .62); if (sz < mn) { vA *= sz/mn; sz = mn; }                       // smaller than a pixel: thinner instead of flickering
  vec3 o;
#if KIND == 0 || KIND == 1 || KIND == 6
  { float sp = KIND == 6 ? 5.5 : KIND == 1 ? 2.2 : 2.8, x = t*sp*(.5+h.x)+tr, y = t*sp*.6*(.4+h.z)+tr*2.; vec3 A = normalize(vec3(cos(y),sin(x)*.8,sin(y))), B = normalize(cross(A,vec3(sin(x*.7),cos(x),.3))), N = cross(A,B); vN = N; o = mat3(viewMatrix)*((A*vP.x+B*vP.y*(KIND == 6 ? .62 : 1.))*sz); }
#else
  o = vec3(vP*sz*(KIND == 3 ? 4. : 1.),0.);
#endif
  // way of the particle over the picture while the shutter is open
  { vec3 q = mat3(viewMatrix)*uVel*.0055; vec2 m = q.xy+v.xy*(q.z/max(d,.3)); float l = length(m); if (l > sz*.25) { m *= min(l,.25)/l; l = min(l,.25); float s = dot(o.xy,m) < 0. ? -.5 : .5; o.xy += m*s; vA *= pow(sz/(sz+l*.5),.5); } }
  v += o; gl_Position = projectionMatrix*vec4(v,1.);
  ZoneInfo z = zoneAt(P.z); float sh = uShadowOn > .5 ? shadow1(P) : 1.; vec3 V = normalize(cameraPosition-P); if (z.indoorW > 0. && abs(P.x) < z.indoorW && KIND != 5) sh = 0.; float mu = saturate(dot(-V,uSunDir));
#if KIND == 0
  if (dot(vN,V) < 0.) vN = -vN; float nl = dot(vN,uSunDir); vec3 k = mix(vec3(.97,.70,.78),vec3(1.,.93,.94),h.y), hv = normalize(uSunDir+V);      // the lit side is white, against the sun the petal glows, and when it tips over it flashes
  vL = (envDiff(vN,z)*.95+uSunColor*sh*(.26*max(nl,0.)+.05))*k+uSunColor*sh*.10*pow(max(dot(vN,hv),0.),40.); vBk = (envDiff(-vN,z)*.40+uSunColor*sh*(.20*max(-nl,0.)+.05+.26*pow(mu,4.)))*k*vec3(1.,.86,.88);
#elif KIND == 1
  vec3 k = h.y < .55 ? mix(vec3(.46,.020,.010),vec3(.62,.10,.014),h.y*1.8) : mix(vec3(.62,.10,.014),vec3(.74,.40,.05),(h.y-.55)*2.2); if (dot(vN,V) < 0.) vN = -vN; float nl = dot(vN,uSunDir); vec3 hv = normalize(uSunDir+V); vL = (envDiff(vN,z)*.9+uSunColor*sh*(.24*max(nl,0.)+.03))*k+uSunColor*sh*.07*pow(max(dot(vN,hv),0.),30.); vBk = (envDiff(-vN,z)*.35+uSunColor*sh*(.22*max(-nl,0.)+.05+.42*pow(mu,3.)))*k*vec3(1.1,.95,.6);
#elif KIND == 2
  vL = (envDiff(vec3(0.,1.,0.),z)*.75+envDiff(V,z)*.55+uSunColor*sh*.18)*vec3(.93,.96,1.); vA *= mix(.92,.55,vK.z);
#elif KIND == 3
  float bl = sin(t*(.9+.5*h.x)+tr*4.); vA *= smoothstep(.05,.8,bl); vL = vec3(.62,1.,.12)*2.6;
#elif KIND == 4
  vL = envDiff(vec3(0.,1.,0.),z)*.5+uSunColor*sh*(.10+2.2*pow(mu,10.)+.25*pow(mu,3.)); vA *= .75;
#elif KIND == 5
  vL = envDiff(vec3(0.,1.,0.),z)*.35+uSunColor*sh*(.16+.5*pow(mu,4.)); vA *= .8;
#elif KIND == 6
  vec3 k = h.y < .3 ? vec3(.85,.10,.06) : h.y < .5 ? vec3(.92,.72,.28) : h.y < .7 ? vec3(.90,.88,.84) : h.y < .85 ? vec3(.10,.42,.75) : vec3(.90,.35,.55); vL = (envDiff(vN,z)*.8+envDiff(-vN,z)*.5+vec3(.16,.105,.06))*k;       // the lanterns of the street light them from all sides
   vL += k*.5*pow(saturate(sin(t*5.+tr*7.)),24.);
#else
  vL = vec3(1.,.36,.07)*(4.+5.*h.y)*(.6+.4*sin(t*7.+tr*5.)); vA *= 1.-smoothstep(.35,1.,(P.y-uY.x)/H);
#endif
}`;
const FRAG = kind => `#define KIND ${kind}
` + GLSL_COMMON + /* glsl */`
in vec2 vP; in vec3 vL, vBk; flat in vec4 vK; in float vA; out vec4 o;
void main(){ float r = length(vP), a = 0.; vec3 c = vL; vec2 p = vP; float fw = max(fwidth(r),.02)+vK.z*.45;
#if KIND == 0
  // a petal: narrow at the stalk, broad before the tip, a notch in it; bent like a spoon, so that one half is lighter than the other, fine veins
  p.x += .16*(vK.y-.5)*(1.-p.y*p.y); float x = abs(p.x), w = .80*sqrt(max(1.-p.y*p.y,0.))*(.50+.50*smoothstep(-1.,.45,p.y)); fw = min(fw,.7); a = (1.-smoothstep(w-fw*.5,w+fw*.5,x))*(1.-smoothstep(.74+x*.9-fw*.5,.74+x*.9+fw*.5,p.y));
  float cup = .5+.5*clamp(p.x*1.3*(vK.x > .5 ? 1. : -1.)*sign(vK.y-.31)+p.y*.35,-1.,1.); c = vL*mix(.72,1.18,cup)+vBk*mix(1.15,.75,cup); c *= mix(vec3(.98,.70,.78),vec3(1.),smoothstep(-1.,.15,p.y))*(1.-.10*smoothstep(.6,1.,abs(sin(p.x*13./(.6+w))))*(1.-min(fw*3.,1.)));
#elif KIND == 1
  float th = atan(p.x,p.y+.15+1e-4), l = length(p+vec2(0.,.15)), k = pow(abs(cos(th*1.72)),.65)*(1.-.18*abs(th)); a = (1.-smoothstep(.30+.72*k-fw,.30+.72*k+fw,l))*step(abs(th),2.75); a = max(a, (1.-smoothstep(.05,.05+fw,abs(p.x)))*step(p.y,-.1)*step(-.98,p.y)); { float cup = step(0.,p.x*(vK.x > .5 ? 1. : -1.)), v = 1.-smoothstep(.02,.06+fw,abs(sin(th*1.72))*l); c = (vL*mix(.75,1.15,cup)+vBk)*(.78+.4*l)*(1.-.30*v*(1.-min(fw*3.,1.))); }
#elif KIND == 2
  a = (1.-smoothstep(.25,1.,r+.07*sin(atan(p.y,p.x+1e-4)*(2.+floor(vK.y*3.))+vK.x*20.)*r));
#elif KIND == 3
  float g = saturate(1.-r); a = 0.; c *= pow(g,3.)*.16+(1.-smoothstep(.05,.20,r))*1.5;
#elif KIND == 6
  a = (1.-smoothstep(1.-fw*1.4,1.,max(abs(p.x),abs(p.y))));
#else
  a = (1.-smoothstep(.2,1.,r));
#endif
#if KIND == 3 || KIND == 7
  if (vA*r > 9.) discard; o = vec4(c*vA*(KIND == 7 ? a : 1.), 0.);
#else
  a *= vA; if (a < .004) discard; o = vec4(c*a, a);
#endif
}`;

export default function build(ctx) {
  const { G, camera, fxScene, quality: q } = ctx, rng = makeRng(2024), layers = [], uVel = { value: new THREE.Vector3() }, uPx = { value: .002 }, wind = new THREE.Vector3(.8, 0, -1), vel = new THREE.Vector3(), last = new THREE.Vector3(NaN, 0, 0);
  for (const L of LAYERS) {
    const n = Math.max(40, Math.round(L.n * q.density * (q.lean ? .62 : 1))), g = QUAD(), s = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) s[i] = rng(); g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; const u = { uBox: { value: new THREE.Vector4(L.box[0], L.box[1], L.ahead, 0) }, uY: { value: new THREE.Vector4(L.y[0], L.y[1], 0, 0) }, uWin: { value: new THREE.Vector4(...L.win) }, uDrift: { value: new THREE.Vector3() }, uShown: { value: L.calm }, uSize: { value: new THREE.Vector2(...L.size) }, uVel: { value: new THREE.Vector3() }, uPx, uTime: G.uTime, uEnvTex: G.uEnvTex, uEnvInt: G.uEnvInt, uZoneLUT: G.uZoneLUT, uLoop: G.uLoop, uLeg: G.uLeg, uFold: G.uFold, uSunDir: G.uSunDir, uSunColor: G.uSunColor, uShadowMap: G.uShadowMap, uShadowM: G.uShadowM, uShadowTexel: G.uShadowTexel, uShadowOn: G.uShadowOn, uFrame: G.uFrame };
    const m = new THREE.ShaderMaterial({ name: 'weather-' + L.name, glslVersion: THREE.GLSL3, ...BLEND, side: THREE.DoubleSide, vertexShader: VERT(L.kind), fragmentShader: FRAG(L.kind), uniforms: u }), me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = L.name; me.renderOrder = 5; me.visible = false; fxScene.add(me); layers.push({ L, u, me });
  }
  const fire = fireworks(ctx, rng), api = { wind, flash: 0, flashColor: new THREE.Color(), salute: fire.salute, gust(k = 1) { gustT = 0; gustK = k; }, layers };
  let gustT = 99, gustK = 0, next = 6, soft = 0; fog(ctx, rng);
  // the window reaches into the picture or lies around the camera?
  const near = (L, S) => { const a = mod(S + L.ahead + L.box[1] * .5 + 4 - L.win[0] + L.win[2] * .5, LOOP), len = mod(L.win[1] - L.win[0], LOOP) + (L.win[2] + L.win[3]) * .5; return a < len + L.box[1] + 8; };
  function postUpdate(dt, t) {
    const S = course.flow(); if (Math.abs(camera.position.z - last.z) < 6 && dt > 0) vel.copy(camera.position).sub(last).multiplyScalar(1 / dt); last.copy(camera.position); uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(G.uRes.value.y, 1);
    gustT += dt; if ((next -= dt) < 0) { next = 9 + rng() * 7; gustT = 0; gustK = .6 + .5 * rng(); } const e = gustK * smooth(0, 1.1, gustT) * (1 - smooth(1.6, 4.8, gustT)); soft = damp(soft, e, 5, dt); const a = t * .13;
    wind.set(.9 * Math.sin(a * 1.7) + .5 + soft * 4.6 * Math.sin(a + 1.2 + gustK * 9), soft * .9, -1.1 - .8 * Math.sin(a * 1.1 + 2) - soft * 5.5);
    for (const { L, u, me } of layers) { me.visible = near(L, S); const d = u.uDrift.value, w = L.wind; d.x = mod(d.x + wind.x * w * dt, L.box[0]); d.z = mod(d.z + wind.z * w * dt, L.box[1]); d.y = mod(d.y + (wind.y * w - L.fall) * dt, (L.y[1] - L.y[0]) * 4); u.uVel.value.set(wind.x * w - vel.x, wind.y * w - L.fall - vel.y, wind.z * w - vel.z); u.uShown.value = Math.min(1, L.calm + (1 - L.calm) * soft * 1.4); }
    fire.update(dt, t, api);
  }
  return Object.assign(api, { postUpdate, fire, shift(dz) { last.z += dz; fire.shift(dz); }, seek() { last.z = NaN; vel.set(0, 0, 0); fire.seek(); } });
}

// Low banks of fog: on the water at dawn (they burn off towards the summer), the cold breath of the storehouse (not where the low sun falls in through its last gate: it draws every card as a wedge), a trace over the moat. The banks are upright cards and the camera looks down on them:
// anything flatter than 1 : 5 or stronger than about a tenth reads as a pale bar lying on the water. The even layer of the morning is look.mist (gfx/sky.js), these only make it uneven
function fog(ctx, rng) {
  const M = ctx.canal?.mist; if (!M) return; const L = [], put = (S0, S1, step, f) => { for (let S = S0; S < S1; S += step * rng.range(.6, 1.4)) L.push({ S: mod(S, LOOP), x: rng.sign() * rng.range(5, 12.5), kind: 0, ...f(S) }); };
  put(-6, 330, 13, S => ({ y: rng.range(1.2, 1.9), w: rng.range(7, 11), h: rng.range(1.9, 2.9), a: rng.range(.04, .09) * (1 - Math.max(0, S) / 380) }));
  put(946, 994, 7, () => ({ y: rng.range(.7, 1.2), w: rng.range(5, 8), h: rng.range(1.2, 1.9), a: rng.range(.05, .11) })); put(1500, 1796, 20, () => ({ y: rng.range(.7, 1.2), w: rng.range(7, 11), h: rng.range(1.4, 2.2), a: rng.range(.03, .06) })); M(L);
}

// ---------------------------------------------------------------------------
// Fireworks. SH shells of ST stars in one draw call, once more in the water (pipeline.mirFx). A star is a streak from where it is to where it was a moment ago.
//   kinds: 0 peony (菊, a ball that changes colour) | 1 golden willow (柳, long falling trails) | 2 ring with a heart | 3 crackling gold (千輪: small bursts one after the other)
// ---------------------------------------------------------------------------
const SH = 10, ST = 300;
function fireworks(ctx, rng) {
  const { G, camera, fxScene } = ctx, g = QUAD(), s = new Float32Array(SH * ST * 4); for (let i = 0; i < SH * ST; i++) { const y = 1 - 2 * ((i % ST) + .5) / ST, a = (i % ST) * 2.39996; s[i * 4] = Math.floor(i / ST); s[i * 4 + 1] = Math.acos(y); s[i * 4 + 2] = a % 6.28318; s[i * 4 + 3] = rng(); } g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = SH * ST;
  const V = () => ({ value: Array.from({ length: SH }, () => new THREE.Vector4(0, 0, 0, -1e3)) }), u = { uPos: V(), uCol: V(), uCol2: V(), uTime: G.uTime, uPx: { value: .002 } };
  const m = new THREE.ShaderMaterial({ name: 'fireworks', glslVersion: THREE.GLSL3, ...BLEND, blendDst: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, uniforms: u,
    vertexShader: /* glsl */`in vec4 iS; uniform vec4 uPos[${SH}], uCol[${SH}], uCol2[${SH}]; uniform float uTime, uPx; out vec2 vP; out vec3 vC; flat out float vG;      // uPos: centre, birth  uCol: first colour, kind  uCol2: second colour, radius
      float h1(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
      vec3 star(vec3 d, float R, float t, float k, float r){ float dr = k > .5 && k < 1.5 ? 1.25 : 2.1, g = k > .5 && k < 1.5 ? 3.4 : 2.3; return d*R*(1.-exp(-dr*t))*1.08-vec3(0.,g*t*t*.5+(k > .5 && k < 1.5 ? 1.1*t*t*t*.18 : 0.),0.); }
      void main(){ int i = int(iS.x+.5); vec4 P = uPos[i], C = uCol[i], D = uCol2[i]; float t = uTime-P.w, k = C.w, r = iS.w, id = float(gl_InstanceID%${ST}); vP = position.xy; vC = vec3(0.); vG = 0.; gl_Position = vec4(0.,0.,2.,1.); float life = k > .5 && k < 1.5 ? 3.4 : k > 2.5 ? 2.6 : 2.1; if (t < -1.3 || t > life) return;
        vec3 a, b; float w = .16, br = 1.;
        if (t < 0.) { if (id > 13.5) return; float q = t-id*.035; if (q < -1.3) return; float e = 1.+q/1.3; vec3 O = P.xyz-vec3(6.*sin(r*0.+P.x),P.y*.9,0.); a = mix(O,P.xyz,e*(2.-e)); e = max(e-.05,0.); b = mix(O,P.xyz,e*(2.-e)); a.x += .25*sin(q*40.+id); vC = vec3(1.,.62,.28)*3.2*(1.-id/14.)*(1.-e*.6); w = .13; }
        else if (id > ${ST - 1}.5-1.) { a = b = P.xyz; w = D.w*(1.3+.4*t); vG = 1.; vC = mix(C.rgb,vec3(1.,.8,.6),.3)*(1.6*exp(-t*9.)+.075*exp(-t*1.3)*(1.-smoothstep(life*.6,life,t))); }                       // the flash
        else { vec3 d = vec3(sin(iS.y)*cos(iS.z),cos(iS.y),sin(iS.y)*sin(iS.z)); float sp = mix(.90,1.04,r); bool in_ = false;
          if (k > 1.5 && k < 2.5) { if (id < 150.) { in_ = true; sp *= .45; } else { float q = (id-150.)*6.2832/148.; vec3 X = normalize(vec3(1.,.25*sin(P.x),.3)), Y = normalize(vec3(-.2,1.,.35*cos(P.x))); d = X*cos(q)+Y*sin(q); sp = 1.; } } else if (k < .5 && id < 90.) { in_ = true; sp *= .48; }
          float tt = t, tail = k > .5 && k < 1.5 ? .85 : k < .5 ? .10+.42*t : .16; vec3 o = P.xyz; float R = D.w*sp, ff = 1.;
          if (k > 2.5) { float n = floor(id/11.); vec3 e = vec3(h1(n+P.x),h1(n+P.x+7.),h1(n+P.x+13.))*2.-1.; float t0 = .25+1.1*h1(n+3.+P.x); if (t < t0) return; tt = t-t0; o += e*R*.9-vec3(0.,1.3*t0*t0,0.); R *= .26; ff = exp(-tt*2.2)*1.5; d = normalize(vec3(h1(id*3.1),h1(id*5.7),h1(id*7.9))*2.-1.+1e-3); tail = .12; }
          a = o+star(d,R,tt,k,r); b = o+star(d,R,max(tt-tail*(.7+.6*r),0.),k,r); float e = t/life, tw = e > .55 ? .45+.55*step(.5,h1(floor(uTime*14.)+id*1.7)) : 1.; vec3 c = in_ ? D.rgb : mix(C.rgb,D.rgb,smoothstep(.35,.6,e)*(k < .5 ? 1. : 0.));
          vC = c*(3.+9.*exp(-t*6.))*(1.-smoothstep(.55,1.,e))*tw*ff; w = .11; }
        vec3 va = (viewMatrix*vec4(a,1.)).xyz, vb = (viewMatrix*vec4(b,1.)).xyz; if (va.z > -2. || vb.z > -2.) return; float px = uPx*-va.z, ww = max(w,px*.7); vC *= vG > .5 ? 1. : min(1.,w/ww+.15); vec2 sa = va.xy/-va.z, sb = vb.xy/-vb.z, dd = sa-sb; float l = length(dd); dd = l > 1e-6 ? dd/l : vec2(0.,1.); vec3 v = vP.y > 0. ? va : vb;
        v.xy += (dd*vP.y+vec2(-dd.y,dd.x)*vP.x)*ww; gl_Position = projectionMatrix*vec4(v,1.); }`,
    fragmentShader: `layout(location=0) out vec4 o; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; in vec2 vP; in vec3 vC; flat in float vG; void main(){ float r = length(vP), a = vG > .5 ? pow(max(1.-r,0.),2.5)*.5 : (1.-smoothstep(.1,1.,abs(vP.x))); a *= vG > .5 ? 1. : pow(clamp(vP.y*.5+.5,0.,1.),1.5)+.05; o = vec4(vC*mix(vec3(1.,.50,.30),vec3(1.),vG > .5 ? 1. : a)*a,0.); o1 = vec4(0.); o2 = vec4(0.); }` });
  const mk = () => { const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'fireworks'; me.renderOrder = 3; me.visible = false; return me; }, me = mk(), wm = mk(); fxScene.add(me); const p = ctx.pipeline; if (p.q.mirror) (p.mirFx ||= new THREE.Scene()).add(wm);
  const GOLD = [1, .47, .11], C = [[1, .16, .08], [.25, .55, 1], [.30, 1, .42], [1, .30, .62], [1, .82, .42], [.62, .36, 1], [1, .92, .80]]; let n = 0, until = -1, wait = .4, queue = 0, qT = 0; const lit = [];
  // one shell: `late` seconds ago it burst (negative: it still has to climb)
  function launch(late = -1.25, big = 1) {
    const i = n++ % SH, t = G.uTime.value, k = rng.pick([0, 0, 0, 1, 1, 2, 3]), d = rng.range(210, 330), e = Math.tan(rng.range(8.5, 15) * Math.PI / 180), side = n % 2 ? 1 : -1, x = side * rng.range(4, 62) * (d / 270), R = (k === 1 ? rng.range(36, 50) : rng.range(26, 44)) * big * (d / 270); u.uPos.value[i].set(x, 6 + d * e, camera.position.z - d - 24, t - late);
    const a = k === 1 || k === 3 ? GOLD : rng.pick(C); let b = rng.pick(C); if (k === 1) b = GOLD; u.uCol.value[i].set(...a, k); u.uCol2.value[i].set(...b, R); until = Math.max(until, t - late + 3.5); lit[i] = false;
  }
  const inside = () => course.ahead(course.last(1978)) < 420;      // the last 420 m of the night. The last shells climb at S 1978, burst at 2010 and are embers when the day breaks behind the gate
  return { salute(k = 3) { queue += k; qT = Math.min(qT, 0); }, shift(dz) { for (const v of u.uPos.value) v.z += dz; }, uniforms: u,
    seek() { for (const v of u.uPos.value) v.w = -1e3; until = -1; queue = 0; if (inside()) for (let i = 0; i < 5; i++) launch(.25 + i * .33); },      // a cut into the last street finds the sky already full
    update(dt, t, api) {
      if (inside() && (wait -= dt) < 0) { const lap = ctx.mods.game?.lap | 0, half = lap % 4 === 3 ? .5 : 1, fin = smooth(1915, 1960, course.rel(1978)); wait = rng.range(.45, 1.15) * half * (1 - .62 * fin); launch(-1.25, 1 + .28 * fin); }
      if (queue > 0 && (qT -= dt) < 0) { queue--; qT = rng.range(.12, .4); launch(); } me.visible = wm.visible = t < until; u.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(G.uRes.value.y, 1);
      api.flash *= Math.exp(-dt * 5); if (me.visible) for (let i = 0; i < SH; i++) { const a = t - u.uPos.value[i].w; if (a >= 0 && a < .2 && !lit[i]) { lit[i] = true; const c = u.uCol.value[i]; api.flash = 1; api.flashColor.setRGB(c.x, c.y, c.z); } }
    } };
}
