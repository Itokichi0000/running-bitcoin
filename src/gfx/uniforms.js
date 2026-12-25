// Global uniforms shared (by reference) by every material and post pass.
import * as THREE from 'three';
import { LOOP } from '../config.js';

export const G = {
  uTime:       { value: 0 },
  uDt:         { value: 1 / 60 },
  uFrame:      { value: 0 },
  uRes:        { value: new THREE.Vector2(1, 1) },        // internal render resolution
  uLoop:       { value: LOOP },

  uSunDir:     { value: new THREE.Vector3(0.5, 0.45, -0.7).normalize() }, // towards the sun
  uSunColor:   { value: new THREE.Color(9.5, 6.9, 4.4) },  // irradiance (linear)
  uNight:      { value: 0 },                                // 0 = golden hour, 1 = night (drives lit windows / neon)

  uShadowMap:  { value: null },
  uShadowM:    { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
  uShadowTexel:{ value: new THREE.Vector4(1, 1, 1, 1) },    // world size of a shadow texel per cascade
  uShadowOn:   { value: 1 },
  uNoMirror:   { value: 0 },                                // 1: no planar mirror in this frame (low, lite), the roofs live from the probe alone

  uEnvTex:     { value: null },                             // prefiltered octahedral probes (2D array)
  uEnvInt:     { value: 1 },
  uZoneLUT:    { value: null },                             // per-S zone parameters, see probes.js

  uSurfA:      { value: null },                             // surface library: albedo.rgb (sRGB-ish) + height
  uSurfN:      { value: null },                             // surface library: normal.xy, roughness, ao
  uSignTex:    { value: null },                             // signage atlas
  uLeafTex:    { value: null },                             // foliage alpha atlas
  uSkyTex:     { value: null },                             // baked sky panorama

  uPrevVP:     { value: new THREE.Matrix4() },              // unjittered previous view-projection
  uVP:         { value: new THREE.Matrix4() },              // unjittered current view-projection
};
