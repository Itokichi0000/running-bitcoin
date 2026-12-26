// Fullscreen-pass helper
import * as THREE from 'three';
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const scene = new THREE.Scene(); scene.matrixAutoUpdate = false;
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
  const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(scene, cam); renderer.autoClear = ac;
}
// The same for a pass over a whole plain 2D target of the frame, on phones: cleared first. A tile-based card then starts with empty tiles, otherwise it reads the old picture back only to paint over it (some 60 MB a frame).
// Never invalidateFramebuffer instead: in Safari it threw away layers that had been baked long before (no clouds, no light from the probes), and Chromium shows nothing of it
export function fsFresh(renderer, material, target) { renderer.setRenderTarget(target); renderer.clear(true, false, false); fsPass(renderer, material, target); }
