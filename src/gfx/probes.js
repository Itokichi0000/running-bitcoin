// Environment probes: one per zone, captured from the real scene, GGX-prefiltered into an octahedral texture array.
import * as THREE from 'three';
import { fsMaterial, fsPass } from './fs.js';
import { G } from './uniforms.js';
import { GLSL_COMMON, ENV_LEVELS } from './glsl.js';
import { ZONES, LOOP, TUNNEL } from '../config.js';

// probe positions (S) — blended linearly between neighbours over BLEND metres around zone borders
export const PROBES = ZONES.map(z => ({ id: z.id, S: (z.s0 + z.s1) / 2, y: 7.5, ambient: 1, fog: 1 }));
const BLEND = { default: 50, tunnelA: 24, hall: 10, tunnelB: 10, bridge: 24 }; // blend length at the START border of that zone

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
      vec3 smp(vec3 d, float l){ return min(textureLod(uCube, d, l).rgb, vec3(28.)); }
      void main(){ vec2 px = gl_FragCoord.xy; vec2 uv = (px-1.)/(uSize-2.);
        if (uv.x<0.){ uv.x=-uv.x; uv.y=1.-uv.y; } if (uv.x>1.){ uv.x=2.-uv.x; uv.y=1.-uv.y; } if (uv.y<0.){ uv.y=-uv.y; uv.x=1.-uv.x; } if (uv.y>1.){ uv.y=2.-uv.y; uv.x=1.-uv.x; }
        vec3 n = octDec(uv*2.-1.); if (uIrr==0 && uRough<.02){ o=vec4(smp(n,0.),1.); return; }
        vec3 t = normalize(abs(n.y)<.9?cross(vec3(0,1,0),n):cross(vec3(1,0,0),n)), b = cross(n,t); vec3 s=vec3(0); float w=0.; float a=max(uRough*uRough,.002);
        for (int i=0;i<N;i++){ vec2 xi = vec2((float(i)+.5)/float(N), fract(float(i)*.61803399)); float ph=6.2831853*xi.y; vec3 l; float lod;
          if (uIrr==1){ float ct=sqrt(1.-xi.x), st=sqrt(xi.x); l=t*(cos(ph)*st)+b*(sin(ph)*st)+n*ct; lod=log2(uCubeSize)-2.6; s+=smp(l,lod); w+=1.; }
          else { float ct=sqrt((1.-xi.x)/(1.+(a*a-1.)*xi.x)), st=sqrt(1.-ct*ct); vec3 h=t*(cos(ph)*st)+b*(sin(ph)*st)+n*ct; l=reflect(-n,h); float nl=dot(n,l); if(nl>0.){ float d=ct*ct*(a*a-1.)+1.; float pdf=a*a/(PI*d*d)*.25; float sa=1./(float(N)*pdf+1e-5); float st0=4.*PI/(6.*uCubeSize*uCubeSize); lod=max(0.,.5*log2(sa/st0)+.7); s+=smp(l,lod)*nl; w+=nl; } } }
        o=vec4(s/max(w,1e-4),1.); }`, { uCube: { value: this.cubeRT.texture }, uRough: { value: 0 }, uSize: { value: size }, uCubeSize: { value: cube }, uIrr: { value: 0 } });
    this.buildLUT();
  }
  buildLUT() {
    const W = 1024, d = new Float32Array(W * 2 * 4);
    for (let i = 0; i < W; i++) {
      const S = (i + .5) / W * LOOP; const k = ZONES.findIndex(z => S >= z.s0 && S < z.s1), n = ZONES.length; let a = k, b = k, s0 = 0, s1 = 1;
      const half = j => (BLEND[ZONES[j].id] ?? BLEND.default) / 2, nx = (k + 1) % n;
      if (S < ZONES[k].s0 + half(k)) { a = (k + n - 1) % n; b = k; s0 = ZONES[k].s0 - half(k); s1 = ZONES[k].s0 + half(k); }
      else if (S > ZONES[k].s1 - half(nx)) { b = nx; s0 = ZONES[k].s1 - half(nx); s1 = ZONES[k].s1 + half(nx); }
      d.set([a, b, s0, s1], i * 4); const ind = S > TUNNEL.S0 + 26 && S < TUNNEL.S1 - 26; const P = PROBES[k];
      d.set([ind ? TUNNEL.HALF_W : 0, TUNNEL.HEIGHT, P.ambient, P.fog], (W + i) * 4);
    }
    this.lut = new THREE.DataTexture(d, W, 2, THREE.RGBAFormat, THREE.FloatType); this.lut.needsUpdate = true; G.uZoneLUT.value = this.lut;
  }
  filter(k) { const u = this.mat.uniforms; for (let l = 0; l <= ENV_LEVELS; l++) { u.uIrr.value = l === ENV_LEVELS ? 1 : 0; u.uRough.value = Math.pow(l / 5, 1.5); fsPass(this.renderer, this.mat, this.rt, k * (ENV_LEVELS + 1) + l); } this.renderer.setRenderTarget(null); }
  // Capture probe k from the scene. `world.focus(S)` makes the chunks around S visible.
  capture(k, scene, world, shadows) {
    const P = PROBES[k]; const z = world.focus(P.S); this.cubeCam.position.set(0, P.y, z); this.cubeCam.updateMatrixWorld(true);
    if (shadows) shadows.render(scene, { position: this.cubeCam.position }, true);
    const f = this.renderer.autoClear; this.renderer.autoClear = true; this.cubeCam.update(this.renderer, scene); this.renderer.autoClear = f; this.filter(k);
  }
}
