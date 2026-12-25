// Quality tiers. Chosen automatically (GPU string / mobile), overridable with ?q=low|medium|high|ultra
export const TIERS = {
  low:    { name: 'low',    scale: 0.62, maxPixels: 0.75e6, shadow: 1024, surf: 256, sign: 2048, sky: 2048, env: 64,  cube: 64,  ao: false, ssr: 0,  vol: 0,  blur: 6,  bloom: true, view: 520, density: 0.45 },
  medium: { name: 'medium', scale: 0.8,  maxPixels: 1.5e6,  shadow: 1536, surf: 512, sign: 4096, sky: 4096, env: 128, cube: 128, ao: true,  ssr: 20, vol: 10, blur: 8,  bloom: true, view: 660, density: 0.75 },
  high:   { name: 'high',   scale: 1.0,  maxPixels: 2.3e6,  shadow: 2048, surf: 512, sign: 4096, sky: 4096, env: 128, cube: 128, ao: true,  ssr: 32, vol: 16, blur: 12, bloom: true, view: 760, density: 1 },
  ultra:  { name: 'ultra',  scale: 1.0,  maxPixels: 4.2e6,  shadow: 3072, surf: 1024,sign: 4096, sky: 4096, env: 128, cube: 256, ao: true,  ssr: 48, vol: 24, blur: 16, bloom: true, view: 760, density: 1 },
};
export function pickQuality(params, gl) {
  if (TIERS[params.get('q')]) return { ...TIERS[params.get('q')] };
  const ext = gl.getExtension('WEBGL_debug_renderer_info'); const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
  if (mobile) return { ...TIERS.low }; if (/Intel|UHD|Iris|SwiftShader|llvmpipe/i.test(name) && !/Arc/i.test(name)) return { ...TIERS.medium }; return { ...TIERS.high };
}
