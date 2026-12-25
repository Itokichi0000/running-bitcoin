// Environment probes: one per zone, captured from the real scene, GGX-prefiltered into an octahedral texture array.
import * as THREE from 'three';
import { fsMaterial, fsPass } from './fs.js';
import { G } from './uniforms.js';
import { GLSL_COMMON, ENV_LEVELS } from './glsl.js';
import { Shadows } from './shadows.js';
import { ZONES, LOOP, TUNNEL } from '../config.js';

// probe positions (S) — blended linearly between neighbours over BLEND metres around zone borders
// occH: typical building height at |x| = 15 (parallax correction of reflections + sun shadow beyond the last cascade); 0 = open
// The probe stands in the middle of its zone, unless something big is hanging right in front of it there: every window of the zone would mirror that close-up (Hashrate Canyon: the white foot bridge at S 1659)
const AT = { midtown: 1560 };
const OCC = { genesis: 19, avenue: 26, tunnelA: 26, hall: 26, tunnelB: 26, bridge: 0, midtown: 70, square: 45 };
export const PROBES = ZONES.map(z => ({ id: z.id, S: AT[z.id] ?? (z.s0 + z.s1) / 2, y: 7.5, ambient: 1, fog: 1, occH: OCC[z.id] ?? 20, indoor: z.s0 >= TUNNEL.S0 && z.s1 <= TUNNEL.S1 }));
const BLEND = { default: 50, tunnelA: 24, hall: 10, tunnelB: 10, bridge: 24 }; // blend length at the START border of that zone

// set the intensity of the sky dome's sun disc, returns the previous one
export function sunDisk(scene, v) {
  const sky = scene.userData.sky ||= scene.getObjectByName('sky'), u = sky?.material.uniforms.uDisk; if (!u) return 0;      // called several times per frame: no search through the whole city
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
      vec3 smp(vec3 d, float l){ vec3 c = textureLod(uCube, d, l).rgb; return c.r+c.g+c.b < 1e6 ? min(c, vec3(24.)) : vec3(0.); }
      void main(){ vec2 px = gl_FragCoord.xy; vec2 uv = (px-1.)/(uSize-2.);
        if (uv.x<0.){ uv.x=-uv.x; uv.y=1.-uv.y; } if (uv.x>1.){ uv.x=2.-uv.x; uv.y=1.-uv.y; } if (uv.y<0.){ uv.y=-uv.y; uv.x=1.-uv.x; } if (uv.y>1.){ uv.y=2.-uv.y; uv.x=1.-uv.x; }
        vec3 n = octDec(uv*2.-1.); if (uIrr==0 && uRough<.02){ o=vec4(smp(n,0.),1.); return; }
        vec3 t = normalize(abs(n.y)<.9?cross(vec3(0,1,0),n):cross(vec3(1,0,0),n)), b = cross(n,t); vec3 s=vec3(0); float w=0.; float a=max(uRough*uRough,.002);
        for (int i=0;i<N;i++){ vec2 xi = vec2((float(i)+.5)/float(N), fract(float(i)*.61803399)); float ph=6.2831853*xi.y; vec3 l; float lod;
          if (uIrr==1){ float ct=sqrt(1.-xi.x), st=sqrt(xi.x); l=t*(cos(ph)*st)+b*(sin(ph)*st)+n*ct; lod=log2(uCubeSize)-1.7; s+=min(smp(l,lod),vec3(9.)); w+=1.; }
          else { float ct=sqrt((1.-xi.x)/(1.+(a*a-1.)*xi.x)), st=sqrt(1.-ct*ct); vec3 h=t*(cos(ph)*st)+b*(sin(ph)*st)+n*ct; l=reflect(-n,h); float nl=dot(n,l); if(nl>0.){ float d=ct*ct*(a*a-1.)+1.; float pdf=a*a/(PI*d*d)*.25; float sa=1./(float(N)*pdf+1e-5); float st0=4.*PI/(6.*uCubeSize*uCubeSize); lod=max(0.,.5*log2(sa/st0)+.7); s+=smp(l,lod)*nl; w+=nl; } } }
        o=vec4(s/max(w,1e-4),1.); }`, { uCube: { value: this.cubeRT.texture }, uRough: { value: 0 }, uSize: { value: size }, uCubeSize: { value: cube }, uIrr: { value: 0 } });
    this.buildLUT();
  }
  buildLUT() {
    const W = 1024, d = new Float32Array(W * 3 * 4);
    for (let i = 0; i < W; i++) {
      const S = (i + .5) / W * LOOP; const k = ZONES.findIndex(z => S >= z.s0 && S < z.s1), n = ZONES.length; let a = k, b = k, s0 = 0, s1 = 1;
      const half = j => (BLEND[ZONES[j].id] ?? BLEND.default) / 2, nx = (k + 1) % n;
      if (S < ZONES[k].s0 + half(k)) { a = (k + n - 1) % n; b = k; s0 = ZONES[k].s0 - half(k); s1 = ZONES[k].s0 + half(k); }
      else if (S > ZONES[k].s1 - half(nx)) { b = nx; s0 = ZONES[k].s1 - half(nx); s1 = ZONES[k].s1 + half(nx); }
      d.set([a, b, s0, s1], i * 4); const ind = S > TUNNEL.S0 + 26 && S < TUNNEL.S1 - 26; const P = PROBES[k];
      d.set([ind ? TUNNEL.HALF_W : 0, TUNNEL.HEIGHT, P.ambient, P.fog], (W + i) * 4); d.set([P.occH, 0, 0, 0], (2 * W + i) * 4);
    }
    this.lut = new THREE.DataTexture(d, W, 3, THREE.RGBAFormat, THREE.FloatType); this.lut.needsUpdate = true; G.uZoneLUT.value = this.lut;
  }
  filter(k, l0 = 0, l1 = ENV_LEVELS) { const u = this.mat.uniforms; for (let l = l0; l <= l1; l++) { u.uIrr.value = l === ENV_LEVELS ? 1 : 0; u.uRough.value = Math.pow(l / 5, 1.5); fsPass(this.renderer, this.mat, this.rt, k * (ENV_LEVELS + 1) + l); } this.renderer.setRenderTarget(null); }
  // Capture probe k from the scene. `world.focus(S)` makes the chunks around S visible.
  // Until its own capture exists a probe holds the open sky. That is a fair (slightly too bright) first bounce outdoors, but wrong
  // indoors: there the first capture sees emissive surfaces only and a second one adds the bounced light.
  capture(k, scene, world, shadows) {
    if (world.ctx) this._install(world.ctx); const P = PROBES[k]; const z = world.focus(P.S); this.cubeCam.position.set(0, P.y, z); this.cubeCam.updateMatrixWorld(true);
    if (shadows) shadows.render(scene, this.cubeCam, true, true);
    const r = this.renderer, f = r.autoClear, e = G.uEnvInt.value, disk = sunDisk(scene, 0);
    r.autoClear = true;                                             // the sun itself is an analytic light: keep its disc out of the probes
    for (const amb of shadows ? (P.indoor ? [0, 1] : [.75]) : [1]) { G.uEnvInt.value = e * amb; this.cubeCam.update(r, scene); this.filter(k); }
    G.uEnvInt.value = e; r.autoClear = f; sunDisk(scene, disk);
  }
  // --- time of day while the game runs ------------------------------------------------------------------------------------
  // ctx.setTimeOfDay('golden' | 'dusk' | 'night', cb) -> true if the preset exists. Installed at boot, needs no other call:
  //   40-200 frames  the new sky is baked in strips, nothing changes on screen
  //   1 frame     swap: sky, sun, shadows, lit windows (uNight), fog colour, exposure targets -> hide it, e.g. call it at the start of the tunnel
  //   ~120 frames probes: open sky everywhere first, then one real capture after the other, the ones ahead of the camera first
  // then cb(name). At most one shadow cascade, one 128 px cube face or a handful of filter quads per frame. Modules may expose onTimeOfDay(name, ctx).
  _install(ctx) {
    if (ctx.setTimeOfDay || !ctx.pipeline) return; ctx.timeOfDay = ctx.sky.preset;
    ctx.setTimeOfDay = (name, cb) => {
      if (!ctx.sky.presets[name]) return false; if (name === ctx.timeOfDay && !ctx.sky.job) { cb?.(name); return true; }
      this.queue = null; this.done = null;
      ctx.sky.transition(name, () => { ctx.timeOfDay = name; ctx.pipeline.setDay(ctx.sky.presets[name]); ctx.shadows.dirty = true; for (const k in ctx.mods) ctx.mods[k]?.onTimeOfDay?.(name, ctx); this.recapture(null, ctx); this.done = cb; });
      return true;
    };
    ctx.pipeline.setDay(ctx.sky.presets[ctx.timeOfDay]); ctx.pipeline.after = () => this.tick(ctx);
  }
  // allocate at boot what the first change of the day would otherwise allocate during play
  prepare(ctx) { const r = this.renderer; this.sh ||= new Shadows(r, 640, false); const s = ctx.sky; s.next ||= s._targets(); r.initRenderTarget(s.next.pano); r.initRenderTarget(s.next.front); }
  // probes.recapture(['bridge', 'midtown'], ctx): ids or indices, default = all of them, nearest ahead first. Runs through tick().
  recapture(list, ctx) {
    const S = ctx ? -ctx.camera.position.z : 0, ahead = i => (((PROBES[i].S - S) % LOOP) + LOOP) % LOOP;
    const ids = (list || PROBES.map((p, i) => i)).map(i => typeof i === 'string' ? PROBES.findIndex(p => p.id === i) : i).sort((a, b) => ahead(a) - ahead(b));
    this.queue = [{ sky: 1 }, ...ids.filter(i => !PROBES[i].indoor).map(k => ({ k, fill: 1 })), ...ids.map(k => ({ k }))]; this.phase = 0;
  }
  get busy() { return !!this.queue?.length; }
  // one small step of the queue; runs after a frame was drawn, so the chunks it moves are put back by the next world.update()
  tick(ctx) {
    const Q = this.queue; if (!Q?.length) return; const { scene, world } = ctx, j = Q[0], r = this.renderer, cam = this.cubeCam, ph = this.phase++, next = () => { Q.shift(); this.phase = 0; if (!Q.length) { const d = this.done; this.done = null; d?.(ctx.timeOfDay); } };
    if (j.fill) { this.filter(j.k); next(); return; }
    if (!j.sky && ph > 9) { const l = (ph - 10) * 2; this.filter(j.k, l, Math.min(ENV_LEVELS, l + 1)); if (l + 1 >= ENV_LEVELS) next(); return; }
    // the scene is rendered as at boot: chunks around the probe, no trains and no runner, private shadow atlas, no sun disk
    const P = j.sky ? PROBES[0] : PROBES[j.k], ac = r.autoClear, e = G.uEnvInt.value, disk = sunDisk(scene, 0), root = world.root.visible, tf = ctx.trainFrame.visible, rg = ctx.mods.runner?.group, rv = rg?.visible; if (j.sky) world.root.visible = false; ctx.hideForProbes?.(true);
    cam.position.set(0, P.y, world.focus(P.S)); if (cam.coordinateSystem !== r.coordinateSystem) { cam.coordinateSystem = r.coordinateSystem; cam.updateCoordinateSystem(); } cam.updateMatrixWorld(true);
    this.sh ||= new Shadows(r, 640, false); this.sh.bind(); G.uEnvInt.value = e * (P.indoor || j.sky ? 1 : .75);
    const face = i => { this.cubeRT.texture.generateMipmaps = i === 5; r.setRenderTarget(this.cubeRT, i); r.render(scene, cam.children[i]); }; r.autoClear = true;
    if (j.sky) for (let i = 0; i < 6; i++) face(i); else if (ph < 4) this.sh.render(scene, cam, true, true, ph); else face(ph - 4);
    this.cubeRT.texture.generateMipmaps = true; r.setRenderTarget(null); r.autoClear = ac; G.uEnvInt.value = e; ctx.shadows.bind(); sunDisk(scene, disk); ctx.hideForProbes?.(false); ctx.trainFrame.visible = tf; if (rg) rg.visible = rv; world.root.visible = root; world.shift(); if (j.sky) next();
  }
}
