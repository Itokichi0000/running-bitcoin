// ---------------------------------------------------------------------------
// Material system. Everything solid in the world is drawn with the "surface"
// uber-material: geometry carries, per vertex, WHICH surface it is (aMat.x),
// so a whole row of houses is a single draw call.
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
//        vRel = vWPos - cameraPosition: take dFdx / dFdy of this one. vWPos has steps of 1 mm at the end of the year, its derivatives turn into noise there
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { G } from './uniforms.js';
import { GLSL_COMMON, GLSL_ENV, GLSL_ROOF, GLSL_SHADOW, GLSL_SHADE } from './glsl.js';
import { SPECIAL_PARS } from './special.js';
import { SURF_GLSL } from './surf_ids.js';
import { INDOOR } from '../config.js';
import { GLSL_INDOOR } from '../world/indoor_light.js';      // the lamps of the mill and the vault, evaluated per pixel

const COMMON_KEYS = ['uTime', 'uDt', 'uFrame', 'uRes', 'uMip', 'uLoop', 'uLeg', 'uFold', 'uSunDir', 'uSunColor', 'uGlint', 'uNight', 'uLamp', 'uBlow', 'uShadowMap', 'uShadowM', 'uShadowTexel',
  'uShadowOn', 'uEnvTex', 'uEnvInt', 'uZoneLUT', 'uSurfA', 'uSurfN', 'uSignTex', 'uLeafTex', 'uSkyTex', 'uLampTex', 'uGlowTex', 'uLampN', 'uLampM', 'uShadowQ'];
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
out vec3 vWPos, vRel; out vec3 vN; out vec2 vUv; out vec4 vCol; flat out vec4 vMat; flat out float vSeed; out vec3 vVel; out vec3 vOPos;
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
  // seen from the camera without the detour over the origin: 12 km down the canal a float has steps of 1 mm, and those belong into the place of the whole thing, not into every vertex by itself
  vWPos = wp.xyz; vRel = mat3(M)*p+(M[3].xyz-cameraPosition); vUv = uv; vMat = aMat;
  vCol = vec4(toLin(aCol.rgb)*instCol.rgb, aCol.a);
  gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*vRel,1.);
}`;

const LAMPS = /* glsl */`
  sunHere(vWPos, s.albedo);      // wood and halls: what leaves, rafters and turning gears leave of the sun
  // indoors the zone probe is only the light that went round the room; the lamps themselves come from indoorLight()
  if (abs(vWPos.x) < 26. && vWPos.y < ${INDOOR.HEIGHT + 2}.) { float zS = ringFlow(vWPos.z); if (zS > ${INDOOR.S0}. && zS < ${INDOOR.S1}. && vMat.x != 45.) {
    vec3 sp, E = indoorLight(vWPos, s.N, reflect(-V, s.N), s.rough, sp), F0 = mix(vec3(s.f0), s.albedo, s.metal); float w = smoothstep(${INDOOR.S0}.,${INDOOR.S0 + 12}.,zS)*(1.-smoothstep(${INDOOR.S1 - 14}.,${INDOOR.S1}.,zS));
    float mir = smoothstep(.75,.9,s.N.y)*(1.-smoothstep(.2,.5,abs(vWPos.y-3.8)))*(1.-smoothstep(.44,.62,s.rough));              // polished boat roofs: the lamps on the picture come back in the screen-space reflections as well, so a little less here
    s.emissive += (s.albedo*(1.-s.metal)*E + sp*(F0+(1.-F0)*pow(saturate(1.-dot(s.N,V)),5.)*(1.-s.rough))*(1.-.4*mir))*mix(s.ao,1.,.2)*w; s.ao *= mix(1., mix(zS < 940. ? .4 : .6, 1., s.metal), w); } }`;
const BAD = /[?&]nan\b/.test(globalThis.location?.search) ? 'vec4(40.,0.,40.,0.)' : 'vec4(0.)';      // what a pixel gets whose shader produced no number: black, with ?nan bright magenta (cyan: the fault is in the combine pass)
const FRAG = (pars, surf, lamps) => /* glsl */`
layout(location=0) out vec4 oColor;    // rgb HDR, a = ambient ratio
layout(location=1) out vec4 oNormal;   // oct normal, roughness, reflectance
layout(location=2) out vec4 oVel;      // object motion (world metres since last frame), hue of the reflectance (packHue)
in vec3 vWPos, vRel; in vec3 vN; in vec2 vUv; in vec4 vCol; flat in vec4 vMat; flat in float vSeed; in vec3 vVel; in vec3 vOPos;      // vRel: position seen from the camera. 12 km down the canal a float has steps of 1 mm, differences from pixel to pixel (tbn, pane) must come from here
#ifdef INST_DATA
flat in vec4 vInst;
#endif
uniform float uTime, uDt, uNight, uLamp; uniform vec2 uRes;
uniform mediump sampler2DArray uSurfA, uSurfN;
uniform sampler2D uSignTex, uLeafTex;
${GLSL_COMMON}
${GLSL_ENV}
${GLSL_ROOF}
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
  vec4 P = SURF_P[id]; vec2 uv = uvm*P.xy;
  vec4 a = texture(uSurfA, vec3(uv, float(id))), n = texture(uSurfN, vec3(uv, float(id)));
  s.albedo = toLin(a.rgb);
  vec3 tn = vec3(n.xy*2.-1., 0.); tn.xy *= bump; tn.z = sqrt(max(1.-dot(tn.xy,tn.xy), .05));
  s.N = normalize(tbn(s.N, vRel, uvm)*tn);
  s.rough = n.z; s.ao *= mix(1., n.w, .85); s.metal = P.z;
}
#ifdef OWN_SHADE
float gOwnShade = 0.;      // 1: this spot carries its own painted shade (the brow of the doll under the hair, cast/skins.js), the contact shadow of the high tiers stays away
#endif
${pars}
void main(){
  Surf s = surfInit();
  vec3 V = -normalize(vRel);
  float nl = length(vN); vec3 Ng = nl > 1e-5 ? vN/nl : V;       // normals that point against each other cancel out somewhere between two vertices
  #ifdef DOUBLE_SIDED
    if (!gl_FrontFacing) Ng = -Ng;
  #endif
  s.N = s.Ng = Ng; s.ao = vCol.a;
  { ${surf} }
  ${lamps}
  float amb, refl;
  vec3 c = shade(s, vWPos, V, gl_FragCoord.xy, amb, refl);
  bool fin = c.r+c.g+c.b < 1e6 && amb < 9.; oColor = fin ? vec4(clamp(c, vec3(0.), vec3(400.)), min(amb, 1.)) : ${BAD};      // both comparisons are false for NaN
  oNormal = vec4(octEnc(normalize(s.N)), s.rough, refl);
  oVel = vec4(vVel, packHue(gFa));
#ifdef OWN_SHADE
  oColor.a = max(oColor.a, gOwnShade);
#endif
#ifdef HERO
  oVel.w = -1.-oVel.w;      // tag for the motion blur: the hero stays readable
#endif
}`;

const ZERO = new THREE.Vector3(), OUTDOOR = /facade|backdrop|led|foliage|water|river|rock|gulls|koi|folk/;   // names of materials that never stand in the mill or the storehouse: spare them the code of the lamps in there
// what the lamps near by (gfx/lamps.js) still have to give to materials that carry some of that light already: walls of the castle and the neon street in their vertices, hulls under their own rows of lanterns. 0 = the code is left out
const OWN = [[/^castle-facade/, '.35'], [/^surface-street/, '.55'], [/^boat-/, '.75'], [/horizon|backdrop|gulls/, 0]], own = n => { const o = OWN.find(([r]) => r.test(n)); return !o ? {} : o[1] ? { LAMPS_OWN: o[1] } : { NO_LAMPS: 1 }; };
export function makeMaterial({ name = 'surf', uniforms = {}, defines = {}, side = THREE.FrontSide, vertexPars = '', vertexDeform = '', fragmentPars = '', surf = '' } = {}) {
  const lamps = !OUTDOOR.test(name) && !fragmentPars.includes('vec3 indoorLight(') ? LAMPS : /^foliage/.test(name) ? 'sunHere(vWPos, s.albedo);' : '';       // interiors bring their own version; leaves only want the flecks of sun of the wood
  const m = new THREE.ShaderMaterial({
    name, glslVersion: THREE.GLSL3, side, defines: { ...(/^runner/.test(name) && { HERO: 1 }), ...own(name), ...defines },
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
    #ifdef PLACE
      settle(s, id, Ng, vec4(PLACE), OWN_SPACE);
    #endif
    if (id == 18) sparkle(s, vWPos.xz+vWPos.y*.37, 1.);
  } else {
    specialSurf(s, id, V, Ng, em);
  }
`;

// PLACE: how much snow, moss, wetness the place may put on things (settle() in special.js), OWN_SPACE: the pattern sticks to the object, not to the world (things that move).
// The decks of the boats are trodden free and swept: only a third of the snow of the roofs beside them
const STILL = { PLACE: '1.,1.,1.,0.', OWN_SPACE: 'false' }, MOVES = { PLACE: '.34,0.,1.,0.', OWN_SPACE: 'true' };
export function createMaterials() {
  const surface = makeMaterial({ name: 'surface', surf: UBER_SURF, defines: STILL });
  const surface2 = makeMaterial({ name: 'surface2', surf: UBER_SURF, defines: STILL, side: THREE.DoubleSide });
  const boat = makeMaterial({ name: 'surface', surf: UBER_SURF, defines: MOVES });      // everything parented to ctx.boatFrame (uVel driven by main.js)
  const instVel = makeMaterial({ name: 'surface-iv', surf: UBER_SURF, defines: { INST_VEL: 1, ...MOVES } });
  return {
    surface,                       // everything that stands still
    surface2,                      // same, double sided (foliage, cloth, thin sheets)
    boat,                          // geometry inside ctx.boatFrame (lane boats, lintels, cargos)
    surfaceInstVel: instVel,       // InstancedMesh with an 'aInstVel' InstancedBufferAttribute(vec3 m/s): boats that drift by
    surfaceMoving: () => makeMaterial({ name: 'surface', surf: UBER_SURF, defines: MOVES }), // own uVel uniform: set .uniforms.uVel.value = world displacement this frame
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
