// Fullscreen-pass helper
import * as THREE from 'three';
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const scene = new THREE.Scene(); scene.matrixAutoUpdate = false;
const ATT = [0, 1, 2, 3, 4].map(n => Array.from({ length: n }, (_, i) => 0x8CE0 + i));      // COLOR_ATTACHMENT0 ..
const mesh = new THREE.Mesh(geo, null); mesh.frustumCulled = false; scene.add(mesh);

// frag: GLSL3 fragment shader body; has `in vec2 vUv`, declare your own outs.
export function fsMaterial(frag, uniforms = {}, extra = {}) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms, ...extra,
    vertexShader: `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler2DShadow; precision highp samplerCube;\nin vec2 vUv;\n` + frag,
  });
}
export function fsPass(renderer, material, target, layer = 0, mip = 0) {
  mesh.material = material; renderer.setRenderTarget(target, layer, mip);
  // the pass covers the whole target: the card need not fetch the old picture into its tiles first (phones: some 60 MB a frame). Not where it is blended with it, and not for a strip
  if (target && !material.transparent && !target.scissorTest) { const gl = renderer.getContext(); gl.invalidateFramebuffer(gl.FRAMEBUFFER, ATT[target.textures.length]); }
  const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(scene, cam); renderer.autoClear = ac;
}
