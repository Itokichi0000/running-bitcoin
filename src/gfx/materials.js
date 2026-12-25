// ---------------------------------------------------------------------------
// Material system. Everything solid in the world is drawn with the "surface"
// uber-material: geometry carries, per vertex, WHICH surface it is (aMat.x),
// so a whole city block is a single draw call.
//
// Vertex attributes (all produced by GeoBuilder, see geo.js):
//   position f32x3 | normal i16x3n | uv f32x2 (metres, unless noted) |
//   aCol u8x4n  : rgb tint (sRGB), a = baked ambient occlusion
//   aMat u8x4   : x surface id (SURF.*), y emissive code, z roughness bias (128 = neutral), w seed 0..255
//
// For special looks write a "surface shader":
//   makeMaterial(ctx?, { name, uniforms, defines, side, vertexPars, vertexDeform, fragmentPars, surf })
//     vertexDeform : GLSL statements that may edit  vec3 p, vec3 n  (object space)
//     surf         : GLSL statements that fill      Surf s   (see glsl.js/GLSL_SHADE)
//        available: vWPos, vUv, vCol (linear rgb tint, ao), vMat, vSeed, V (to camera), Ng (geometric normal), s.N preset
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { G } from './uniforms.js';
import { GLSL_COMMON, GLSL_ENV, GLSL_SHADOW, GLSL_SHADE } from './glsl.js';
import { SPECIAL_PARS } from './special.js';
import { SURF_GLSL } from './surf_ids.js';
import { GLSL_INDOOR } from '../world/tunnel_light.js';      // the lamps of the station and the tunnels, evaluated per pixel

const COMMON_KEYS = ['uTime', 'uDt', 'uFrame', 'uRes', 'uLoop', 'uSunDir', 'uSunColor', 'uNight', 'uShadowMap', 'uShadowM', 'uShadowTexel',
  'uShadowOn', 'uNoMirror', 'uEnvTex', 'uEnvInt', 'uZoneLUT', 'uSurfA', 'uSurfN', 'uSignTex', 'uLeafTex'];
export function sharedUniforms(extra = {}) {
  const u = {}; for (const k of COMMON_KEYS) u[k] = G[k]; return Object.assign(u, extra);
}

const VERT = (pars, deform) => /* glsl */`
in vec4 aCol; in vec4 aMat;
#ifdef INST_VEL
in vec3 aInstVel;            // per-instance velocity, metres/second (world)
#endif
#ifdef INST_DATA
in vec4 aInstData;           // free per-instance payload -> vInst
flat out vec4 vInst;
#endif
uniform vec3 uVel;           // object displacement since last frame (world metres)
uniform float uDt, uTime;
out vec3 vWPos; out vec3 vN; out vec2 vUv; out vec4 vCol; flat out vec4 vMat; flat out float vSeed; out vec3 vVel; out vec3 vOPos;
#include <skinning_pars_vertex>
${GLSL_COMMON}
${pars}
void main(){
  vec3 p = position, n = normal;
  mat4 M = modelMatrix;
  vec4 instCol = vec4(1.);
  vSeed = aMat.w/255.;
  #ifdef USE_INSTANCING
    M = M*instanceMatrix; vSeed = fract(vSeed + hash13(instanceMatrix[3].xyz*.37)*7.31);
  #endif
  #ifdef USE_INSTANCING_COLOR
    instCol.rgb = instanceColor;
  #endif
  #ifdef INST_DATA
    vInst = aInstData;
  #endif
  vVel = uVel;
  #ifdef INST_VEL
    vVel += aInstVel*uDt;
  #endif
  vec3 prevOff = vec3(0.);
  #ifdef USE_SKINNING
    vec3 objectNormal = n; vec3 transformed = p;
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    n = objectNormal; p = transformed;
  #endif
  { ${deform} }
  vOPos = position;
  vec4 wp = M*vec4(p,1.);
  vec3 sc = vec3(dot(M[0].xyz,M[0].xyz), dot(M[1].xyz,M[1].xyz), dot(M[2].xyz,M[2].xyz));
  vN = mat3(M)*(n/sc);
  vWPos = wp.xyz; vUv = uv; vMat = aMat;
  vCol = vec4(toLin(aCol.rgb)*instCol.rgb, aCol.a);
  gl_Position = projectionMatrix*(viewMatrix*wp);
}`;

const LAMPS = /* glsl */`
  // indoors the zone probe is only the light that went round the room; the lamps themselves come from indoorLight()
  if (abs(vWPos.x) < 26. && vWPos.y < 18.) { float zS = mod(-vWPos.z, uLoop); if (zS > 674. && zS < 1064. && vMat.x != 45.) {
    vec3 sp, E = indoorLight(vWPos, s.N, reflect(-V, s.N), s.rough, sp), F0 = mix(vec3(s.f0), s.albedo, s.metal); float w = smoothstep(674.,686.,zS)*smoothstep(1064.,1050.,zS);
    float mir = smoothstep(.75,.9,s.N.y)*(1.-smoothstep(.2,.5,abs(vWPos.y-3.8)))*smoothstep(.62,.44,s.rough);              // roofs already mirror the lamps
    s.emissive += (s.albedo*(1.-s.metal)*E + sp*(F0+(1.-F0)*pow(saturate(1.-dot(s.N,V)),5.)*(1.-s.rough))*(1.-.8*mir))*mix(s.ao,1.,.2)*w; s.ao *= mix(1., mix(zS < 800. ? .55 : zS < 940. ? .35 : .6, 1., s.metal), w); } }`;
const FRAG = (pars, surf, lamps) => /* glsl */`
layout(location=0) out vec4 oColor;    // rgb HDR, a = ambient ratio
layout(location=1) out vec4 oNormal;   // oct normal, roughness, reflectance
layout(location=2) out vec4 oVel;      // object motion (world metres since last frame), hue of the reflectance (packHue)
in vec3 vWPos; in vec3 vN; in vec2 vUv; in vec4 vCol; flat in vec4 vMat; flat in float vSeed; in vec3 vVel; in vec3 vOPos;
#ifdef INST_DATA
flat in vec4 vInst;
#endif
uniform float uTime, uDt, uNight; uniform vec2 uRes;
uniform mediump sampler2DArray uSurfA, uSurfN;
uniform sampler2D uSignTex, uLeafTex;
${GLSL_COMMON}
${GLSL_ENV}
${GLSL_SHADOW}
${GLSL_SHADE}
${SURF_GLSL}
// cotangent frame from derivatives: world directions of +u and +v on the surface
mat3 tbn(vec3 N, vec3 p, vec2 uv){
  vec3 dp1=dFdx(p), dp2=dFdy(p); vec2 du1=dFdx(uv), du2=dFdy(uv);
  vec3 dp2p=cross(dp2,N), dp1p=cross(N,dp1);
  vec3 T=dp2p*du1.x+dp1p*du2.x, B=dp2p*du1.y+dp1p*du2.y;
  float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); return mat3(T*im,B*im,N);
}
// sample a library surface: fills albedo / normal / rough / ao. scale = metres covered by one tile.
void surfLib(inout Surf s, int id, vec2 uvm, float bump){
  float sc = SURF_SCALE[id];
  vec2 uv = uvm/sc;
  vec4 a = texture(uSurfA, vec3(uv, float(id))), n = texture(uSurfN, vec3(uv, float(id)));
  s.albedo = toLin(a.rgb);
  vec3 tn = vec3(n.xy*2.-1., 0.); tn.xy *= bump*SURF_BUMP[id]; tn.z = sqrt(max(1.-dot(tn.xy,tn.xy), .05));
  s.N = normalize(tbn(s.N, vWPos, uvm)*tn);
  s.rough = n.z; s.ao *= mix(1., n.w, .85); s.metal = SURF_METAL[id];
}
${pars}
void main(){
  Surf s = surfInit();
  vec3 V = normalize(cameraPosition - vWPos);
  vec3 Ng = normalize(vN);
  #ifdef DOUBLE_SIDED
    if (!gl_FrontFacing) Ng = -Ng;
  #endif
  s.N = s.Ng = Ng; s.ao = vCol.a;
  { ${surf} }
  ${lamps ? LAMPS : ''}
  float amb, refl;
  vec3 c = shade(s, vWPos, V, gl_FragCoord.xy, amb, refl);
  bool fin = c.r+c.g+c.b < 1e6 && amb <= 1.; oColor = fin ? vec4(min(c, vec3(400.)), amb) : vec4(0.);
  oNormal = vec4(octEnc(normalize(s.N)), s.rough, refl);
  oVel = vec4(vVel, packHue(gFa));
#ifdef HERO
  oVel.w = -1.-oVel.w;      // tag for the motion blur: the hero stays readable
#endif
}`;

const ZERO = new THREE.Vector3(), OUTDOOR = /facade|backdrop|avenue|bridge|led|foliage|genesis|water|gulls|road/;   // never seen inside the station: spare them the lamp code
export function makeMaterial({ name = 'surf', uniforms = {}, defines = {}, side = THREE.FrontSide, vertexPars = '', vertexDeform = '', fragmentPars = '', surf = '' } = {}) {
  const lamps = !OUTDOOR.test(name) && !fragmentPars.includes('vec3 indoorLight(');       // interiors bring their own version
  const m = new THREE.ShaderMaterial({
    name, glslVersion: THREE.GLSL3, side, defines: /^runner/.test(name) ? { HERO: 1, ...defines } : { ...defines },
    uniforms: sharedUniforms({ uVel: { value: ZERO.clone() }, ...uniforms }),
    vertexShader: VERT(vertexPars, vertexDeform),
    fragmentShader: FRAG(SPECIAL_PARS + '\n' + (lamps ? GLSL_INDOOR : '') + fragmentPars, surf, lamps),
  });
  // clone that shares every global uniform but owns uVel (for moving objects)
  m.moving = () => {
    const c = makeMaterial({ name: name + '-moving', uniforms: { ...uniforms }, defines, side, vertexPars, vertexDeform, fragmentPars, surf });
    return c;
  };
  return m;
}

const UBER_SURF = /* glsl */`
  int id = int(vMat.x+.5);
  float em = vMat.y/255.; em = em*em*60.;                    // emissive radiance scale
  if (id < 40) {
    surfLib(s, id, vUv, 1.);
    s.albedo *= vCol.rgb;
    s.rough = clamp(s.rough + (vMat.z-128.)/128., .04, 1.);
    s.emissive = vCol.rgb*em;
  } else {
    specialSurf(s, id, V, Ng, em);
  }
`;

export function createMaterials() {
  const surface = makeMaterial({ name: 'surface', surf: UBER_SURF });
  const surface2 = makeMaterial({ name: 'surface2', surf: UBER_SURF, side: THREE.DoubleSide });
  const train = makeMaterial({ name: 'surface', surf: UBER_SURF });      // everything parented to ctx.trainFrame (uVel driven by main.js)
  const instVel = makeMaterial({ name: 'surface-iv', surf: UBER_SURF, defines: { INST_VEL: 1 } });
  return {
    surface,                       // static city geometry (city frame)
    surface2,                      // same, double sided (foliage, flags, laundry, thin sheets)
    train,                         // geometry inside ctx.trainFrame (lane trains, gantries, barriers)
    surfaceInstVel: instVel,       // InstancedMesh with an 'aInstVel' InstancedBufferAttribute(vec3 m/s) — traffic
    surfaceMoving: () => makeMaterial({ name: 'surface', surf: UBER_SURF }), // own uVel uniform: set .uniforms.uVel.value = world displacement this frame
    make: makeMaterial,
  };
}

// Depth-only material used for every shadow caster (scene.overrideMaterial)
export function createDepthMaterial() {
  return new THREE.ShaderMaterial({
    name: 'shadow-depth', glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
    uniforms: { uLeafTex: G.uLeafTex, uTime: G.uTime },
    vertexShader: /* glsl */`
      in vec4 aMat; out vec2 vUv; flat out float vId;
      #include <skinning_pars_vertex>
      void main(){
        vec3 transformed = position;
        #ifdef USE_SKINNING
          #include <skinbase_vertex>
          #include <skinning_vertex>
        #endif
        mat4 M = modelMatrix;
        #ifdef USE_INSTANCING
          M = M*instanceMatrix;
        #endif
        vUv = uv; vId = aMat.x;
        gl_Position = projectionMatrix*(viewMatrix*(M*vec4(transformed,1.)));
      }`,
    fragmentShader: /* glsl */`
      out vec4 o; in vec2 vUv; flat in float vId; uniform sampler2D uLeafTex;
      void main(){ if (vId > 43.5 && vId < 44.5 && texture(uLeafTex, vUv).a < .4) discard; o = vec4(1.); }`,
  });
}
