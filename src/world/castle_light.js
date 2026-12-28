// ---------------------------------------------------------------------------
// CASTLE, the light of the lamps. The engine has one key light and one probe per zone; a snow town at the blue hour lives from hundreds of small warm lights that lie on snow, stone and plaster.
// They are baked here: every vertex of the zone gets the light of the lamps around it (colour and strength) and the mean direction it comes from. The fragment shader puts it on the NORMAL MAP,
// so that a wall of boulders lit from a basket of fire shows every stone. It costs eight bytes a vertex and one dot product a pixel, no sampler, no uniform that changes.
//
//   set(ctx, { s0, s1, name, build(k, L) })     like WA.chunk, but with one near version (snow hides the tiles, nothing is gained by modelling them) and a far one, both baked
//   glow(k, x, y, z, I, R, col)                 a lamp without a body (light that falls out of a window, a fire). I = irradiance at 1 m, R = reach in m. Lanterns of the kit (k.lights) are taken by themselves
//   flame / halo (k, x, y, z, size, col)        drawn by the sprite pool: one draw call for the whole zone
// ---------------------------------------------------------------------------
import { GLSL_AGE } from './spring_mat.js';
import * as THREE from 'three';
import { Kit, clothMaterial, rgb } from './wa_core.js';
import { finishMesh } from '../gfx/geo.js';
import { dropUnseen } from './castle_unseen.js';
import { GLSL_COMMON, GLSL_ENV, GLSL_RING, GLSL_AHEAD } from '../gfx/glsl.js';
import { GLSL_AIR } from '../gfx/pipeline_glsl.js';
import { QUAD, BLEND, ECHO, echo } from './canal_spray.js';
import { zone } from '../config.js';

const MAXE = 6;                                                   // strongest baked irradiance (code 255)
const lin = c => { const v = rgb(c), f = x => Math.pow(x / 255, 2.2); return [f(v[0]), f(v[1]), f(v[2])]; };
const warm = c => { const v = lin(c), m = Math.max(v[0], v[1], v[2], 1e-3); return [v[0] / m, v[1] / m * .80, v[2] / m * .62]; };       // candle light is redder than the paper it shines through
const world = (k, x, y, z) => { const e = k.g.m.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };

export function glow(k, x, y, z, I = 2, R = 7, col = '#ffb45e') { k.glows?.push([...world(k, x, y, z), I, R, col]); }
export function halo(k, x, y, z, size = 1.4, col = '#ffb45e', kind = 0) { if (!k.lod) k.sprites?.push([...world(k, x, y, z), size, col, kind]); }
export const flame = (k, x, y, z, size = 1) => { halo(k, x, y, z, size, '#ffffff', 1); };

// Light of all lamps on every vertex. Lamps are sorted into cells of 6 x 6 m (x, z), a vertex asks only the lamps of its cell
function bake(geo, lamps) {
  const P = geo.attributes.position.array, n = P.length / 3, G = new Uint8Array(n * 4), D = new Int8Array(n * 4), S = 6, bb = geo.boundingBox, zMin = bb.min.z - 1, xMin = bb.min.x - 1, m = Math.ceil((bb.max.z + 1 - zMin) / S) + 1, w0 = Math.ceil((bb.max.x + 1 - xMin) / S) + 1, B = Array.from({ length: m * w0 }, () => []), cl = (v, hi) => Math.max(0, Math.min(hi, Math.floor(v / S)));
  for (const [x, y, z, I, R, c] of lamps) for (let i = cl(z - R - zMin, m - 1), e = cl(z + R - zMin, m - 1); i <= e; i++) for (let j = cl(x - R - xMin, w0 - 1), f = cl(x + R - xMin, w0 - 1); j <= f; j++) B[i * w0 + j].push(x, y, z, I, 1 / (R * R), c[0], c[1], c[2]);
  const F = B.map(a => new Float32Array(a));
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], L = F[Math.floor((z - zMin) / S) * w0 + Math.floor((x - xMin) / S)]; if (!L.length) { G[i * 4 + 3] = 255; continue; } let r = 0, g = 0, b = 0, dx = 0, dy = 0, dz = 0;
    for (let j = 0; j < L.length; j += 8) { const ax = L[j] - x, ay = L[j + 1] - y, az = L[j + 2] - z, q = ax * ax + ay * ay + az * az, w = 1 - q * L[j + 4]; if (w <= 0) continue; const e = L[j + 3] * w * w / (.12 + q), l = e / Math.sqrt(q + .01); r += e * L[j + 5]; g += e * L[j + 6]; b += e * L[j + 7]; dx += ax * l; dy += ay * l; dz += az * l; }
    const t = r + 1e-5, o = i * 4, f = v => Math.min(255, Math.sqrt(v / MAXE) * 255); G[o] = f(r); G[o + 1] = f(g); G[o + 2] = f(b); G[o + 3] = 255; D[o] = dx / t * 126; D[o + 1] = dy / t * 126; D[o + 2] = dz / t * 126; }
  const put = (name, A) => { const a = new THREE.BufferAttribute(A, 4, true); a.fixed = true; a.onUpload(function () { this.up = true; }); geo.setAttribute(name, a); }; put('aGlow', G); put('aGlowDir', D); return geo;
}
// Shovelled paths (snow with a roughness below its own): footprints of straw boots that come and go along the canal, the two lines of a sledge, grey ice where many have walked. Everything is a dent: it turns the normal,
// so the lanterns beside the path draw it with a bright and a dark side. Fades before it gets smaller than a pixel
const GLSL_TROD = /* glsl */`
float boot(vec2 p, vec2 c, float dir, float a){ vec2 q = p-c; float cs = cos(a), sn = sin(a); q = vec2(cs*q.x+sn*q.y, -sn*q.x+cs*q.y); q.y *= dir; float sole = length(q*vec2(1./.066,1./.105)-vec2(0.,.45)), heel = length(q*vec2(1./.052,1./.062)-vec2(0.,-1.75)); return 1.-smoothstep(.72,1.12,min(sole,heel)); }
float steps_(vec2 p){ float d = 0.; for (int k = 0; k < 2; k++) { float f = float(k); vec2 g = vec2(p.x*1.55+f*.5, p.y*1.42+f*.37), id = floor(g); vec3 h = hash32(id+f*17.); if (h.x > .72) continue; vec2 c = (vec2(id.x+.32+.36*h.y-f*.5, id.y+.35+.3*h.z-f*.37))/vec2(1.55,1.42); float dir = h.x < .36 ? 1. : -1.; d = max(d, max(boot(p, c, dir, (h.z-.5)*.5), boot(p, c+vec2(.17,.31*dir), dir, (h.y-.5)*.5))); } return d; }
void trodden(inout Surf s, vec2 p){ float far = smoothstep(9.,34.,length(vWPos-cameraPosition)); if (far >= 1.) return; float e = .016, w = vnoise(vec2(p.y*.35,3.))*.5, a = steps_(p), ax = steps_(p+vec2(e,0.))-a, ay = steps_(p+vec2(0.,e))-a, x = abs(p.x)-15.55-w, r1 = abs(abs(x)-.34)-.045, rut = 1.-smoothstep(0.,.035,r1), sx = (abs(x) > .34 ? 1. : -1.)*sign(x)*sign(p.x)*smoothstep(-.045,.0,r1)*rut; float k = 1.-far;
  s.N = normalize(s.N+vec3(ax*1.5+sx*.55,0.,ay*1.5)*k); float dent = max(a,rut*.8)*k; s.albedo *= 1.-.42*dent; s.ao *= 1.-.45*a*k; float ice = smoothstep(.52,.74,vnoise(p*.8+7.))*k; s.rough = mix(s.rough,.24,ice*.7); s.albedo *= mix(vec3(1.),vec3(.62,.68,.78),ice*.55); }
`;
export function lampMaterial(ctx) {
  return ctx.mats.castle ||= ctx.mats.make({ name: 'castle-facade', defines: { PLACE: '1.,1.,1.,0.', OWN_SPACE: 'false' },
    vertexPars: 'in vec4 aGlow, aGlowDir; out vec3 vGl, vGd;', vertexDeform: `vGl = aGlow.rgb*aGlow.rgb*${MAXE}.; vGd = aGlowDir.xyz;`, fragmentPars: 'in vec3 vGl, vGd;' + GLSL_AGE + GLSL_TROD,
    surf: /* glsl */`int id = int(vMat.x+.5); float em = vMat.y/255.; em = em*em*60.;
      if (id < 40) { surfLib(s, id, vUv, 1.); s.albedo *= vCol.rgb; s.rough = clamp(s.rough+(vMat.z-128.)/128.,.04,1.); s.emissive = vCol.rgb*em; settle(s, id, Ng, id == 18 ? vec4(1.,1.,0.,0.) : vec4(PLACE), OWN_SPACE); if (id == 18) { sparkle(s, vWPos.xz+vWPos.y*.37, 1.); if (vMat.z < 112. && Ng.y > .55) trodden(s, vWPos.xz); } else age(s, id, Ng, vec2(.75,0.));
        // the last metres before the city: trodden, salted, half melted snow. Wet stone comes through in patches and wins before 1800
        float Sg = ringRel(vWPos.z, 1790.); if (id == 18 && Sg > 1766. && Sg < 1806.) { float n = fbm(vWPos.xz*.9), t = smoothstep(.0,.30,smoothstep(1766.,1802.,Sg)*1.35-n*.95), sl = smoothstep(0.,.5,t)*(1.-smoothstep(.5,1.,t)); s.albedo = mix(s.albedo, vec3(.060,.062,.068), t); s.albedo = mix(s.albedo, vec3(.30,.33,.38), sl*.5); s.rough = mix(s.rough, .16+.3*n, t); s.f0 = mix(s.f0,.04,t); s.N = normalize(mix(s.N,Ng,t*.6)); } }
      else specialSurf(s, id, V, Ng, em);
      float nl = max(dot(s.N, vGd), 0.), ng = max(dot(Ng, vGd), 0.); vec3 e = vGl*(nl*.82+ng*.10+.08)*uLamp*mix(.45,1.,s.ao);
      vec3 h = normalize(vGd+V*1.0001+vec3(0.,1e-3,0.)); float g = pow(saturate(dot(s.N,h)), 24.)*step(.02, vGl.r);
      s.emissive += s.albedo*(1.-s.metal)*e + s.albedo*s.metal*vGl*uLamp*(.35+2.4*g);` });
}

export function set(ctx, { s0, s1, name = 'castle', seed = 1, lodDist = 150, far = 0, behind, snow = 1.8, build, farLod = true, cast = true, noMirror = false }) {
  const L = s1 - s0, mat = lampMaterial(ctx), res = {};
  for (const lod of farLod ? [false, true] : [false]) { const k = new Kit({ seed, snow, lamp: 1, density: ctx.quality.density }); k.lod = lod; k.mid = !lod; k.glows = []; k.sprites = []; k.S0 = s0; build(k, L);
    const lamps = [...k.lights.map(([x, y, z, r, c]) => [x, y, z, 1.9 * Math.min(3, r / .17), 5 + 6 * Math.min(1, r / .3), warm(c)]), ...k.glows.map(([x, y, z, I, R, c]) => [x, y, z, I, R, warm(c)])];
    const o = new THREE.Group(); if (k.g.verts) { if (!lod && (farLod || !cast)) dropUnseen(k.g); const g = k.g.geometry(); bake(g, lamps); const m = finishMesh(new THREE.Mesh(g, mat), { cast: cast && (lod || !farLod), name }); if (noMirror) m.userData.noMirror = true; o.add(m); } if (k.c.verts) o.add(finishMesh(new THREE.Mesh(k.c.geometry(), clothMaterial(ctx)), { cast: false, name })); res[lod ? 'lod' : 'object'] = o; res[lod ? 'triFar' : 'tris'] = k.tris; if (!lod) for (const s of k.sprites) sprites(ctx).add([s[0], s[1], s0 - s[2], s[3], s[4], s[5]]);
    if (!lod) for (const l of k.lights) sprites(ctx).add([l[0], l[1], s0 - l[2], .55 + 2.2 * Math.min(.4, l[3]), l[4], 0]); }
  // the far version throws the shadow of the near one (layer 1 = shadow maps only): single stones and icicles are not worth 700k triangles there
  if (res.lod && cast) { const m = res.lod.children[0].clone(); m.layers.set(1); m.name = name + '-shadow'; m.userData.noMirror = true; res.object.add(m); }
  const c = ctx.world.add({ s0, s1, object: res.object, lod: res.lod || null, lodDist: lodDist * (ctx.quality.lean ? .55 : 1), name, far, ...(behind ? { behind } : {}) }); c.tris = res.tris; c.triFar = res.triFar; return c;
}

// --- halos and flames ------------------------------------------------------------------------------------------------------
// Light scattered by the falling snow round every lamp, and living flames. One instanced quad for the whole zone; what is behind the camera or beyond 240 m costs four vertices
const MAX = 1400;
function sprites(ctx) {
  if (ctx.castleSprites) return ctx.castleSprites; const { G, fxScene } = ctx, g = QUAD(), at = (n, k, T = Float32Array, norm = false) => { const a = new THREE.InstancedBufferAttribute(new T(MAX * n), n, norm); g.setAttribute(k, a); return a; }, a0 = at(4, 'iP'), a1 = at(4, 'iK', Uint8Array, true); let n = 0; g.instanceCount = 0; echo(g); const Z = zone('castle');
  const m = new THREE.ShaderMaterial({ name: 'castle-lights', glslVersion: THREE.GLSL3, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: G.uTime, uLamp: G.uLamp, uFoam: ctx.canal.uniforms.uFoam },
    vertexShader: /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iP, iK; uniform float uTime; out vec2 vP; out vec3 vW; flat out vec4 vC; flat out float vR;
      void main(){ float d = ringTo(iP.z,30.,gl_InstanceID%${ECHO}); vec3 c = vec3(iP.xy, cameraPosition.z-d), e = c-cameraPosition; float dist = length(e), fl = step(.5,iK.w); vR = fract(iP.x*7.13+iP.z*3.77); vP = position.xy; vC = vec4(iK.rgb, fl); vW = c;
        if (d < 1. || dist > 240. || dist < 1.5) { gl_Position = vec4(0.,0.,2.,1.); return; }
        vec2 h = normalize(e.xz); vec3 R = vec3(-h.y,0.,h.x), U = normalize(cross(R,e/dist)); if (fl > .5) U = vec3(0.,1.,0.); else c -= e/dist*min(iP.w*.5,.6);
        float s = iP.w; vW = c+R*position.x*s*mix(1.,.42,fl)+U*(position.y+fl*.8)*s*mix(1.,.62,fl); gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: GLSL_COMMON + GLSL_ENV + `uniform vec3 uSunDir, uSunColor;` + GLSL_AIR + /* glsl */`uniform sampler2D uFoam; uniform float uTime, uLamp; in vec2 vP; in vec3 vW; flat in vec4 vC; flat in float vR; out vec4 o;
      void main(){ vec3 rel = vW-cameraPosition; float D = length(rel), T; vec3 h = air(cameraPosition, rel/D, D, false, T), c;
        if (vC.a < .5) { float r = dot(vP,vP); if (r > 1.) discard; float w = (1.-r); w = w*w*(.16+.9*exp(-r*14.)); c = vC.rgb*w*.30*uLamp*smoothstep(1.5,7.,D); }
        else { vec2 q = vec2(vP.x, vP.y*.5+.5); float t = uTime*1.7+vR*37.; float a = textureLod(uFoam, vec2(q.x*.16+vR, q.y*.16-t*.33), 0.).b, b = textureLod(uFoam, vec2(q.x*.33-vR, q.y*.24-t*.55), 0.).a;      // tongues rise faster than the body
          float x = q.x+(a-.5)*1.1*q.y+(b-.5)*.5*q.y, wd = .62*sqrt(max(q.y*1.6,0.))*pow(max(1.-q.y,0.),1.05)*1.35, f = (1.-smoothstep(wd*.15-.04, wd+.02, abs(x)))*smoothstep(0.,.10,q.y)*(1.-smoothstep(.45,1.,q.y+(b-.5)*1.2+(a-.5)*.5)); if (f < .01) discard;
          c = mix(vec3(1.,.16,.02), vec3(1.,.55,.16), f*f)*f*11.*(.6+.8*a)*mix(1.25,.35,q.y); }
        o = vec4(c*T, 0.); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'castle-lights'; me.renderOrder = 3; me.visible = false; fxScene.add(me);
  // outside the zone the pool sleeps
  const on = S => S > Z.s0 - 260 && S < Z.s1 + 20;
  return ctx.castleSprites = { mesh: me, add([x, y, S, s, col, kind]) { if (n >= MAX) return; const o = n * 4, v = kind ? [1, 1, 1] : warm(col); a0.array[o] = x; a0.array[o + 1] = y; a0.array[o + 2] = S; a0.array[o + 3] = s; a1.array[o] = v[0] * 255; a1.array[o + 1] = v[1] * 255; a1.array[o + 2] = v[2] * 255; a1.array[o + 3] = kind ? 255 : 0; g.instanceCount = ++n * ECHO; }, get n() { return n; }, see(S) { me.visible = on(S); } };
}
export const lights = sprites;
