// Quality tiers. Chosen automatically (GPU string / mobile), overridable with ?q=low|medium|high|ultra
//   scale / maxPixels : internal resolution     shadow : size of ONE cascade      surf/sign/sky/env/cube : texture sizes
//   ao     : ambient-occlusion slices per pixel (0 = off; 8 taps each, half res)
//   ssr    : screen-space reflection steps (0 = off, half res)
//   mirror : planar reflection of the train-roof plane, resolution relative to the internal one (0 = off): a second, clipped, low-res scene render
//   vol    : steps of the quarter-res sun-shaft march (0 = analytic haze only)
//   blur   : motion blur taps          bloom : pyramid levels          density : multiplier for people / cars / leaves
export const TIERS = {
  low:    { name: 'low',    scale: 0.62, maxPixels: 0.75e6, shadow: 1024, surf: 256, sign: 4096, sky: 2048, env: 64,  cube: 64,  ao: 0, ssr: 0,  mirror: 0,   vol: 0,  blur: 6,  bloom: 4, view: 520, density: 0.45 },
  medium: { name: 'medium', scale: 0.8,  maxPixels: 1.5e6,  shadow: 1536, surf: 512, sign: 4096, sky: 4096, env: 128, cube: 128, ao: 1, ssr: 16, mirror: .33, vol: 10, blur: 8,  bloom: 5, view: 660, density: 0.75 },
  high:   { name: 'high',   scale: 1.0,  maxPixels: 2.3e6,  shadow: 2048, surf: 512, sign: 4096, sky: 4096, env: 128, cube: 128, ao: 2, ssr: 24, mirror: .4,  vol: 16, blur: 12, bloom: 6, view: 760, density: 1 },
  ultra:  { name: 'ultra',  scale: 1.0,  maxPixels: 4.2e6,  shadow: 3072, surf: 1024,sign: 4096, sky: 4096, env: 128, cube: 256, ao: 3, ssr: 32, mirror: .5,  vol: 24, blur: 16, bloom: 6, view: 760, density: 1 },
};
export function pickQuality(params, gl) {
  // every post effect can be switched from the url for profiling: ?ao=0&ssr=0&mirror=0&vol=0&blur=0&bloom=0
  const pick = t => { const q = { ...TIERS[t] }; for (const k of ['ao', 'ssr', 'mirror', 'vol', 'blur', 'bloom', 'scale']) if (params.has(k) && isFinite(+params.get(k))) q[k] = +params.get(k); return q; };
  if (TIERS[params.get('q')]) return pick(params.get('q'));
  const ext = gl.getExtension('WEBGL_debug_renderer_info'); const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
  if (mobile) return pick('low'); if (/Intel|UHD|Iris|SwiftShader|llvmpipe/i.test(name) && !/Arc/i.test(name)) return pick('medium'); return pick('high');
}
