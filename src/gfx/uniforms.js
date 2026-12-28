// Global uniforms shared (by reference) by every material and post pass.
import * as THREE from 'three';
import { LOOP } from '../config.js';

export const G = {
  uTime:       { value: 0 },
  uDt:         { value: 1 / 60 },
  uFrame:      { value: 0 },
  uRes:        { value: new THREE.Vector2(1, 1) },        // internal render resolution
  uMip:        { value: -.6 },                              // mip bias of the surface textures: the picture is put together from many jittered frames at the size of the canvas, so the textures are read as finely as the CANVAS needs (gfx/pipeline.js)
  uLoop:       { value: LOOP },
  uLeg:        { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },      // how the way he runs lies on the ring (course.js, GLSL_RING): the place behind him, the one he is in and the next two. World z where it begins, metres, S of its start, metres on the ring
  uFold:       { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },      // and the piece of each that is repeated: world z of its first beginning, metres, how often, S

  uSunDir:     { value: new THREE.Vector3(0.5, 0.45, -0.7).normalize() }, // towards the sun
  uSunColor:   { value: new THREE.Color(9.5, 6.9, 4.4) },  // irradiance (linear)
  uGlint:      { value: new THREE.Vector4(0.5, 0.45, -0.7, 1) },  // direction of the visible disc, strength of its highlights: sun 1, moon less (gfx/daylight.js)
  uNight:      { value: 0 },                                // how dark it is: 0 day .. 1 night (gfx/daylight.js)
  uLamp:       { value: .55 },                              // how strongly lanterns and lit windows burn: dawn .55, day .12, sunset .6, dusk and night 1, inside the closed halls always 1 (lampsAt in glsl.js). LANTERN, SHOJI, LATTICE, SHOP and CABIN multiply their light by it

  uBlow:       { value: new THREE.Vector2() },              // beats of the hammers in the mill, now and one frame ago (world/mill_kit.js)

  uShadowMap:  { value: null },
  uShadowM:    { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
  uShadowTexel:{ value: new THREE.Vector4(1, 1, 1, 1) },    // world size of a shadow texel per cascade
  uShadowOn:   { value: 1 },
  uShadowQ:    { value: new THREE.Vector2(0, 0) },           // taps, contact hardening (tier key `soft`)

  uLampTex:    { value: null },                             // the standing lamps of the ring in a grid, see lamps.js
  uGlowTex:    { value: null },                             // their light where they are not looked at one by one: a volume along the ring
  uLampN:      { value: new THREE.Vector4() },              // lamps per cell, reach (m), strength, moving lamps
  uLampM:      { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },      // the moving ones: place + 1 / reach^2, power + size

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
