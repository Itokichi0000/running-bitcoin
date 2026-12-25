// ---------------------------------------------------------------------------
// The two small tiles every kind of water is made of (canal, waterfalls, mist). Baked on the processor at boot, about 40 ms, no canvas.
//   waveTile()  256 x 256 RGBA16F   slope x, slope z, height, slope^2 of a sum of 56 periodic waves with sharpened crests; rms slope = 1, height about -2..2
//               The mip chain averages slopes AND squared slopes (LEAN mapping): E[s^2] - E[s]^2 is the roughness of all ripples that are smaller than a pixel.
//               That is why the water never glitters or crawls in the distance: ripples that can not be drawn any more turn into longer reflections.
//   foamTile()  256 x 256 RGBA8     r lace (thin walls between bubbles of foam), g fine froth, b broad soft noise, a broad soft noise with another phase
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { makeRng } from '../util.js';

const N = 256, TAU = Math.PI * 2;
let wave = null, foam = null;
export function waveTile(renderer) {
  if (wave) return wave; const r = makeRng(77), h = new Float32Array(N * N), T = new Float32Array(N); for (let i = 0; i < N; i++) T[i] = Math.cos(i / N * TAU);
  // cos((kx x + ky y) 2pi/N + ph) is one table look-up per texel because kx, ky and the phase are whole numbers
  for (let w = 0; w < 56; w++) { const k = 2.2 * Math.pow(17, (w + r()) / 56), a = (r() - .5) * 2.5 + (r.chance(.22) ? Math.PI / 2 : 0), kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), l = Math.hypot(kx, ky); if (l < 1.5) continue;
    const A = Math.pow(l, -1.22), ph = r.int(0, N - 1); for (let y = 0, o = 0; y < N; y++) { let i = (ky * y + ph) & (N - 1); const s = kx & (N - 1); for (let x = 0; x < N; x++, o++) { h[o] += A * T[i]; i = (i + s) & (N - 1); } } }
  let v = 0; for (let i = 0; i < N * N; i++) v += h[i] * h[i]; v = 1 / Math.sqrt(v / (N * N)); for (let i = 0; i < N * N; i++) { const q = h[i] * v; h[i] = Math.exp(q * .42) * 1.9 - 2.05; }      // sharper crests, wide flat troughs
  const S = new Float32Array(N * N * 2); v = 0; for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) { const a = h[y * N + ((x + 1) & 255)] - h[y * N + ((x + 255) & 255)], b = h[((y + 1) & 255) * N + x] - h[((y + 255) & 255) * N + x]; S[o * 2] = a; S[o * 2 + 1] = b; v += a * a + b * b; }
  v = 1 / Math.sqrt(v / (N * N)); const d = new Uint16Array(N * N * 4), H = THREE.DataUtils.toHalfFloat; for (let i = 0; i < N * N; i++) { const a = S[i * 2] * v, b = S[i * 2 + 1] * v; d[i * 4] = H(a); d[i * 4 + 1] = H(b); d[i * 4 + 2] = H(h[i]); d[i * 4 + 3] = H(a * a + b * b); }
  return wave = tile(d, THREE.HalfFloatType, renderer);
}
export function foamTile(renderer) {
  if (foam) return foam; const r = makeRng(5), d = new Uint8Array(N * N * 4), ch = new Float32Array(N * N * 4);
  // F2 - F1 of a jittered grid: zero on the walls between the cells
  const cells = (G, out, w) => { const P = new Float32Array(G * G * 2); for (let i = 0; i < P.length; i++) P[i] = r(); const q = N / G; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const cx = Math.floor(x / q), cy = Math.floor(y / q); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const o = (((cy + j + G) % G) * G + (cx + i + G) % G) * 2, dx = cx + i + P[o] - x / q, dy = cy + j + P[o + 1] - y / q, l = Math.sqrt(dx * dx + dy * dy); if (l < a) { b = a; a = l; } else if (l < b) b = l; } ch[(y * N + x) * 4 + out] += (1 - Math.min(1, (b - a) * 1.7)) * w; } };
  cells(9, 0, .5); cells(19, 0, .32); cells(37, 0, .18); cells(44, 1, .6);
  const soft = (G, out, w) => { const P = new Float32Array(G * G); for (let i = 0; i < P.length; i++) P[i] = r(); const q = N / G, s = t => t * t * (3 - 2 * t); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / q, Y = y / q, i = Math.floor(X), j = Math.floor(Y), u = s(X - i), t = s(Y - j), A = P[(j % G) * G + i % G], B = P[(j % G) * G + (i + 1) % G], C = P[((j + 1) % G) * G + i % G], D = P[((j + 1) % G) * G + (i + 1) % G]; ch[(y * N + x) * 4 + out] += (A + (B - A) * u + (C - A) * t + (A - B - C + D) * u * t) * w; } };
  soft(64, 1, .4); for (const o of [2, 3]) { soft(5, o, .52); soft(11, o, .28); soft(23, o, .14); soft(47, o, .06); }
  for (let i = 0; i < ch.length; i++) d[i] = Math.max(0, Math.min(255, ch[i] * 255)); return foam = tile(d, THREE.UnsignedByteType, renderer);
}
function tile(d, type, renderer) { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, type); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer?.capabilities.getMaxAnisotropy() ?? 1); t.needsUpdate = true; return t; }
