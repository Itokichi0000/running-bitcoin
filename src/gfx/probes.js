// Environment probes: one per zone, captured from the real scene, GGX-prefiltered into an octahedral texture array.
import * as THREE from 'three';
import { fsMaterial, fsPass } from './fs.js';
import { G } from './uniforms.js';
import { GLSL_COMMON, ENV_LEVELS } from './glsl.js';
import { PRESETS } from './sky.js';
import { ZONES, LOOP, INDOOR, lightOf } from '../config.js';
import { lamps } from './lamps.js';

// Probe positions (S): the middle of the zone unless AT says otherwise (nothing big may hang right in front of a probe: every window of the zone would mirror that close-up).
// OCC: typical height of what stands at |x| = 15 (parallax correction of reflections + sun shadow beyond the last cascade), 0 = open. Indoors: height of the ceiling
const AT = { torii: 715 };      // the clearing: from the dark row the whole forest would be lit by its darkest place
const OCC = { sea: 0, abyss: 0, crystal: 0, moon: 14, lotus: 0, forge: 0, cloud: 0, stars: 0, spring: 10, matsuri: 8, torii: 22, mill: 20, vault: 12, gorge: 0, castle: 15, neon: 30 };
export const PROBES = ZONES.map(z => ({ id: z.id, sky: z.sky, far: !!z.far, S: AT[z.id] ?? (z.s0 + z.s1) / 2, y: 7.5, occH: OCC[z.id] ?? 10, indoor: z.s0 >= INDOOR.S0 && z.s1 <= INDOOR.S1 }));
// length in metres of the blend from probe to probe at the START border of a zone. Where the light changes as well it takes as long as the light
const BLEND = { default: 50, sea: 40, abyss: 16, crystal: 16, moon: 20, lotus: 90, forge: 16, cloud: 16, stars: 90, spring: 90, matsuri: 100, torii: 24, mill: 10, vault: 10, gorge: 24, castle: 100, neon: 100 };

// set the intensity of the sky dome's sun disc, returns the previous one
export function sunDisk(scene, v) {
  const sky = scene.userData.sky ||= scene.getObjectByName('sky'), u = sky?.material.uniforms.uDisk; if (!u) return 0;      // called several times per frame: no search through the whole scene
  const vec = typeof u.value === 'object', old = vec ? u.value.x : u.value; if (vec) u.value.x = v; else u.value = v; return old;
}

export class Probes {
  constructor(renderer, { size = 128, cube = 128, samples = 40 } = {}) {
    this.renderer = renderer; this.size = size; const n = PROBES.length;
    this.rt = new THREE.WebGLArrayRenderTarget(size, size, n * (ENV_LEVELS + 1), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    G.uEnvTex.value = this.rt.texture;
    this.cubeRT = new THREE.WebGLCubeRenderTarget(cube, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cubeCam = new THREE.CubeCamera(.3, 1500, this.cubeRT); this.cubeCam.layers.enable(2);
    this.cubeCam.children.forEach(c => { c.layers.enable(2); });
    this.mat = fsMaterial(GLSL_COMMON + /* glsl */`
      uniform samplerCube uCube; uniform float uRough, uSize, uCubeSize; uniform int uIrr; out vec4 o; const int N = ${samples};
      vec3 smp(vec3 d, float l){ vec3 c = textureLod(uCube, d, l).rgb; float s = c.r+c.g+c.b; return s < 200. && s >= 0. ? clamp(c, 0., 24.) : vec3(0.); }
      void main(){ vec2 px = gl_FragCoord.xy; vec2 uv = (px-1.)/(uSize-2.);
        if (uv.x<0.){ uv.x=-uv.x; uv.y=1.-uv.y; } if (uv.x>1.){ uv.x=2.-uv.x; uv.y=1.-uv.y; } if (uv.y<0.){ uv.y=-uv.y; uv.x=1.-uv.x; } if (uv.y>1.){ uv.y=2.-uv.y; uv.x=1.-uv.x; }
        vec3 n = octDec(uv*2.-1.); if (uIrr==0 && uRough<.02){ o=vec4(smp(n,0.),1.); return; }
        vec3 t = normalize(abs(n.y)<.9?cross(vec3(0,1,0),n):cross(vec3(1,0,0),n)), b = cross(n,t); vec3 s=vec3(0); float w=0.; float a=max(uRough*uRough,.002);
        for (int i=0;i<N;i++){ vec2 xi = vec2((float(i)+.5)/float(N), fract(float(i)*.61803399)); float ph=6.2831853*xi.y; vec3 l; float lod;
          if (uIrr==1){ float ct=sqrt(1.-xi.x), st=sqrt(xi.x); l=t*(cos(ph)*st)+b*(sin(ph)*st)+n*ct; lod=log2(uCubeSize)-1.7; s+=min(smp(l,lod),vec3(9.)); w+=1.; }
          else { float ct=sqrt((1.-xi.x)/(1.+(a*a-1.)*xi.x)), st=sqrt(1.-ct*ct); vec3 h=t*(cos(ph)*st)+b*(sin(ph)*st)+n*ct; l=reflect(-n,h); float nl=dot(n,l); if(nl>0.){ float d=ct*ct*(a*a-1.)+1.; float pdf=a*a/(PI*d*d)*.25; float sa=1./(float(N)*pdf+1e-5); float st0=4.*PI/(6.*uCubeSize*uCubeSize); lod=max(0.,.5*log2(sa/st0)+.7); s+=smp(l,lod)*nl; w+=nl; } } }
        o=vec4(s/max(w,1e-4),1.); }`, { uCube: { value: this.cubeRT.texture }, uRough: { value: 0 }, uSize: { value: size }, uCubeSize: { value: cube }, uIrr: { value: 0 } });
    this.got = new Set(); this.buildLUT();
  }
  // four rows of one texel per 2 m or less: [probe a, probe b, blend from S, to S] [indoor half width, height, occH, -] [tint a] [tint b]
  buildLUT() {
    const W = this.W = LOOP / 2 > 1024 ? 2048 : 1024, d = new Float32Array(W * 4 * 4);
    for (let i = 0; i < W; i++) {
      const S = (i + .5) / W * LOOP; const k = ZONES.findIndex(z => S >= z.s0 && S < z.s1), n = ZONES.length; let a = k, b = k, s0 = 0, s1 = 1;
      const half = j => (BLEND[ZONES[j].id] ?? BLEND.default) / 2, nx = (k + 1) % n;
      if (S < ZONES[k].s0 + half(k)) { a = (k + n - 1) % n; b = k; s0 = ZONES[k].s0 - half(k); s1 = ZONES[k].s0 + half(k); }
      else if (S > ZONES[k].s1 - half(nx)) { b = nx; s0 = ZONES[k].s1 - half(nx); s1 = ZONES[k].s1 + half(nx); }
      d.set([a, b, s0, s1], i * 4); const ind = S > INDOOR.S0 + 26 && S < INDOOR.S1 - 26; // the usual height of the houses glides from zone to zone: a step here is a hard line across the water (it bounds what the reflections of the probe and the drawn rows of houses reach up to). 0 = open country does not blend
      const at = j => PROBES[(j + n) % n].occH, near = (q, S0) => { const h = at(k), o = at(q), u = Math.min(.5, Math.abs(S - S0) / 60); return h && o ? h + (o - h) * (.5 - u) * (1 + 2 * u * (1 - 2 * u)) : h; };
      const occ = S - ZONES[k].s0 < ZONES[k].s1 - S ? near(k - 1, ZONES[k].s0) : near(k + 1, ZONES[k].s1);
      d.set([ind ? INDOOR.HALF_W : 0, INDOOR.HEIGHT, occ, 0], (W + i) * 4); d.fill(1, (2 * W + i) * 4, (2 * W + i) * 4 + 4); d.fill(1, (3 * W + i) * 4, (3 * W + i) * 4 + 4);
    }
    this.lut = new THREE.DataTexture(d, W, 4, THREE.RGBAFormat, THREE.FloatType); this.lut.needsUpdate = true; G.uZoneLUT.value = this.lut; this.tint = new Float32Array(PROBES.length * 3).fill(1);
  }
  // The light of the moment has another strength than the one in which a zone was captured (daylight.js, ref = PRESETS[..].amb of the moment): every probe is scaled by the quotient. Indoors the lamps rule, and as long as a hall has not been captured (tests with ?noprobe) its probe is a faint copy of the sky
  relight(ref) {
    const o = this.lit ||= [0, 0, 0, -1]; let same = o[3] === this.got.size; for (let c = 0; c < 3; c++) if (Math.abs(ref[c] - o[c]) > .006 * o[c]) same = false; if (same) return; for (let c = 0; c < 3; c++) o[c] = ref[c]; o[3] = this.got.size;      // 64 KB for the card: not for less than half a percent of light
    const T = this.tint, W = this.W, d = this.lut.image.data, got = this.got; for (let k = 0; k < PROBES.length; k++) { const A = PRESETS[PROBES[k].now || PROBES[k].sky].amb; for (let c = 0; c < 3; c++) T[k * 3 + c] = PROBES[k].indoor ? (got.has(k) ? 1 : .06) : Math.min(4, ref[c] / A[c]); }
    for (let i = 0; i < W; i++) { const a = d[i * 4] * 3, b = d[i * 4 + 1] * 3, p = (2 * W + i) * 4, q = (3 * W + i) * 4; for (let c = 0; c < 3; c++) { d[p + c] = T[a + c]; d[q + c] = T[b + c]; } } this.lut.needsUpdate = true;
  }
  filter(k, l0 = 0, l1 = ENV_LEVELS) { const u = this.mat.uniforms; for (let l = l0; l <= l1; l++) { u.uIrr.value = l === ENV_LEVELS ? 1 : 0; u.uRough.value = Math.pow(l / 5, 1.5); fsPass(this.renderer, this.mat, this.rt, k * (ENV_LEVELS + 1) + l); } this.renderer.setRenderTarget(null); }
  // Bounce 0: every probe holds the open sky of its own light. A fair (slightly too bright) first bounce outdoors
  seed(ctx) {
    lamps.scan(ctx);      // the world is finished and its vertices are still in main memory
    const { scene, world, daylight } = ctx, r = this.renderer, f = r.autoClear, vis = world.root.visible, disk = sunDisk(scene, 0); world.root.visible = false; ctx.hideForProbes?.(true); r.autoClear = true;
    const done = new Set(); for (const P of PROBES) { if (P.far || done.has(P.sky)) continue; done.add(P.sky); daylight.update(this._place(P)); this.cubeCam.position.set(0, P.y, 0); this.cubeCam.updateMatrixWorld(true); this.cubeCam.update(r, scene); PROBES.forEach((q, i) => { if (q.sky === P.sky) this.filter(i); }); }
    r.autoClear = f; world.root.visible = vis; ctx.hideForProbes?.(false); sunDisk(scene, disk);
  }
  // Where the light of a probe is pure: inside the mill the evening begins before the hall ends
  _place(P) { return P.id === 'mill' ? P.S - 20 : P.S; }
  // Capture probe k from the scene, in the light of its place. `world.focus(S)` makes the chunks around S visible.
  // Indoors the open sky is a wrong first bounce: there the first capture sees emissive surfaces only and a second one adds the bounced light.
  capture(k, ctx, turn = 0) {
    const { scene, world, shadows, daylight } = ctx, P = PROBES[k]; this.got.add(k); P.now = lightOf(ZONES[k], turn); daylight.t = -1; daylight.update(this._place(P), turn); this.cubeCam.position.set(0, P.y, world.focus(P.S)); this.cubeCam.updateMatrixWorld(true); shadows.render(scene, this.cubeCam, true, true);
    const r = this.renderer, f = r.autoClear, e = G.uEnvInt.value, disk = sunDisk(scene, 0);
    r.autoClear = true;                                             // the sun itself is an analytic light: keep its disc out of the probes
    for (const amb of P.indoor ? [0, 1] : [.75]) { G.uEnvInt.value = e * amb; this.cubeCam.update(r, scene); this.filter(k); }
    G.uEnvInt.value = e; r.autoClear = f; sunDisk(scene, disk);
  }
  // The same for a place that was built while he runs (world/far.js): one side of the cube or one level of the filter per step, first the open sky, then the place in it. Between the steps the light and the chunks of the camera
  // have to be set again (main.js does it in every frame, right after this). The sun throws no shadows here: the shadow maps belong to the camera, so it only counts for a part
  *steps(k, ctx, turn = 0) {
    const { scene, world, daylight } = ctx, r = this.renderer, P = PROBES[k], c = this.cubeCam; if (c.coordinateSystem !== r.coordinateSystem) { c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); }
    for (const open of [true, false]) {
      for (let f = 0; f < 6; f++) {
        const ac = r.autoClear, e = G.uEnvInt.value, sh = G.uShadowOn.value, vis = world.root.visible, disk = sunDisk(scene, 0), t = this.cubeRT.texture, gm = t.generateMipmaps, sun = G.uSunColor.value; ctx.hideForProbes?.(true); daylight.t = -1; daylight.update(P.S, turn); world.bare(); c.position.set(0, P.y, open ? 0 : world.focus(P.S)); c.updateMatrixWorld(true);
        const s = [sun.r, sun.g, sun.b]; sun.multiplyScalar(.6); G.uShadowOn.value = 0; world.root.visible = !open; r.autoClear = true; if (!open) G.uEnvInt.value *= .75; t.generateMipmaps = f === 5; r.setRenderTarget(this.cubeRT, f); r.render(scene, c.children[f]); t.generateMipmaps = gm; r.setRenderTarget(null);
        sun.setRGB(...s); G.uShadowOn.value = sh; G.uEnvInt.value = e; world.root.visible = vis; r.autoClear = ac; sunDisk(scene, disk); ctx.hideForProbes?.(false); daylight.t = -1; world.shift(); yield;
      }
      P.now = open ? '' : lightOf(ZONES[k], turn); for (let l = 0; l <= ENV_LEVELS; l++) { this.filter(k, l, l); yield; }
    }
    this.got.add(k);
  }
}
