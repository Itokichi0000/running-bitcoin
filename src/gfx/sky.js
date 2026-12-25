// Sky: baked once into a panorama (see GLSL_SKY for the mapping), sampled by the dome, fog and probes.
import * as THREE from 'three';
import { fsMaterial, fsPass } from './fs.js';
import { G } from './uniforms.js';
import { GLSL_COMMON, GLSL_SKY } from './glsl.js';
import { SUN_AZIMUTH, SUN_ELEVATION } from '../config.js';
import { DEG } from '../util.js';

const SKY = /* glsl */`
uniform vec3 uSunDir; uniform float uNight; out vec4 o;
vec3 skyFn(vec3 d){
  float y=max(d.y,0.); float mu=dot(d,uSunDir);
  vec3 c=mix(vec3(.95,.72,.5)*1.05, vec3(.13,.3,.66), pow(saturate(y*1.5),.55));
  c+=vec3(1.,.6,.28)*(.55*pow(saturate(mu),8.)+1.6*pow(saturate(mu),90.));
  vec2 p=d.xz/(y+.18)*1.3; float n=fbm(p*1.1+2.); n=smoothstep(.46,.78,n+.1*fbm(p*5.));
  vec3 cl=mix(vec3(.55,.5,.55), vec3(1.7,1.35,1.), saturate(.4+.6*mu)+.2); c=mix(c,cl,n*smoothstep(.02,.2,y)*.85);
  return c;
}
void main(){ float u=(vUv.x-.5)*6.2831853; float el = vUv.y<.06 ? (vUv.y/.06-1.)*1.5707963 : pow((vUv.y-.06)/.94,1./.62)*1.5707963;
  vec3 d=vec3(sin(u)*cos(el), sin(el), -cos(u)*cos(el)); vec3 c = d.y<0. ? mix(skyFn(vec3(d.x,0.,d.z)), vec3(.16,.14,.13), smoothstep(0.,-.12,d.y)) : skyFn(d); o=vec4(c,1.); }
`;
export class Sky {
  constructor(renderer, size = 2048) {
    this.renderer = renderer;
    const el = SUN_ELEVATION * DEG, az = SUN_AZIMUTH * DEG;
    G.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    this.rt = new THREE.WebGLRenderTarget(size, size / 2, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.rt.texture.wrapS = THREE.RepeatWrapping; G.uSkyTex.value = this.rt.texture;
    this.mat = fsMaterial(GLSL_COMMON + SKY, { uSunDir: G.uSunDir, uNight: G.uNight });
    // dome: follows the camera, drawn last at the far plane
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      name: 'sky', glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
      uniforms: { uSkyTex: G.uSkyTex, uSunDir: G.uSunDir, uSunColor: G.uSunColor, uDisk: { value: 1 } },
      vertexShader: `out vec3 vD; void main(){ vD = position; vec4 c = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position = c.xyww; }`,
      fragmentShader: /* glsl */`layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; in vec3 vD; uniform vec3 uSunDir,uSunColor; uniform float uDisk;
        ${GLSL_SKY}
        void main(){ vec3 d=normalize(vD); vec3 c=skyColor(d); float m=dot(d,uSunDir); c+=uSunColor*uDisk*smoothstep(.99985,.99993,m)*16.; o0=vec4(c,0.); o1=vec4(0.,0.,1.,0.); o2=vec4(0.); }`,
    }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 1000; this.dome.name = 'sky';
  }
  bake() { fsPass(this.renderer, this.mat, this.rt); this.renderer.setRenderTarget(null); }
  update() {}
}
