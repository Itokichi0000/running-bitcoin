// The lamps inside the closed buildings (INDOOR in config.js), evaluated per pixel by every surface shader in there (LAMPS in gfx/materials.js).
//   vec3 indoorLight(vec3 p, vec3 n, vec3 r, float rough, out vec3 spec)   irradiance / PI at p, and the light the lamps mirror towards r
export const GLSL_INDOOR = /* glsl */`vec3 indoorLight(vec3 p, vec3 n, vec3 r, float rough, out vec3 spec){ spec = vec3(0.); return vec3(.5,.38,.24); }
`;
