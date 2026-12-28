// ---------------------------------------------------------------------------
// THE HORIZON of the whole ring: what stands behind the zones, far away and cheap.
//   band   one mesh round the camera, drawn after the sky at the far plane (horizon_glsl.js): ranges, terraces, towers and the volcano. One draw call, no depth, no fog of its own
//   peaks  the relief of the volcano and the snow mountains, worked out once by running water (horizon_peaks.js)
//   land   real ground beyond the banks (horizon_land.js): fields, snow, dark forest floor, so that no gap between two houses and no jump ever shows a void
//   ctx.mods.horizon.scene(S)   what the band shows at S, for tests
// One lap is one day and one year, and also one journey: the mountain is small and blue behind the town at dawn, fills the end of the gorge at sunset, sinks into the blue of the snow night and
// shows its white head once more far behind the towers of the city.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { G } from '../gfx/uniforms.js';
import { LOOP } from '../config.js';
import { DEG, mod, smooth, lerp } from '../util.js';
import { HORIZON_VERT, HORIZON_FRAG, LAYERS } from './horizon_glsl.js';
import { land } from './horizon_land.js';
import { volcano, alps } from './horizon_peaks.js';
import { course } from '../course.js';

const lin = h => new THREE.Color(h).toArray();
// layers from far to near: [foot of the crest deg, swing deg, crests per radian, seed, albedo, haze, kind, rise at the sides deg, half gap on the axis deg, lights]     kinds: 0 woods 1 alps 2 terraces 3 towers
const SCENES = {
  spring: [[1.2, 3.0, 3.2, 1, '#6c7c96', .62, 0, 2.5, 12, 0], [.6, 2.6, 5, 2, '#5c6e7c', .42, 0, 3.0, 10, 0], [.1, 1.7, 9, 3, '#5d6a52', .26, 0, 2.2, 8, .5]],
  matsuri: [[2.6, 5.2, 2.6, 11, '#68756c', .46, 0, 3, 9, 0], [1.6, 4.2, 4.2, 12, '#414d31', .30, 0, 4, 10, 0], [.6, 2.8, 5.2, 13, '#39472a', .18, 2, 3.4, 10, 0], [-.2, 1.5, 12, 14, '#2c3c1f', .12, 0, 1.6, 8, 0]],
  gorge: [[1.0, 2.2, 3.4, 21, '#7a6a80', .74, 0, 3.4, 16, 0], [.3, 2.0, 5.2, 22, '#6a4d52', .56, 0, 6.0, 17, .7], [-.3, 1.4, 9, 23, '#7a4330', .40, 0, 7.0, 20, 1]],
  castle: [[1.6, 12.5, 3.1, 31, '#fff', .46, 1, 2.0, 6, 0], [.4, 8.0, 5.2, 32, '#fff', .28, 1, 2.5, 9, 0], [.3, 2.4, 7.0, 33, '#7d8aa8', .20, 0, 3.0, 10, 1.2]],
  none: [],
  // the far coast of the morning that has just begun
  sea: [[.1, 1.1, 5, 61, '#7c8aa6', .74, 0, .9, 20, 0], [-.1, .7, 11, 62, '#5a6880', .52, 0, .8, 26, .4]],
  neon: [[.6, 5.4, 44, 41, '#0c1220', .46, 3, 0, 4, .9], [.3, 8.6, 29, 42, '#0a0f1c', .26, 3, 0, 7, 1.5], [0, 12, 18, 43, '#080b14', .12, 3, 0, 13, 2.2]],
};
// from which S on which scene. The change hides behind roofs (or happens while nobody can see it: inside the mill)
const ORDER = [[0, 'spring'], [362, 'matsuri'], [860, 'gorge'], [1506, 'castle'], [1806, 'neon'], [2034, 'sea'], [2306, 'none'], [LOOP - 6, 'spring']], FADE = 34;
// the volcano along the ring: S, azimuth deg, height deg, haze at the foot, haze at the summit, visible, snow line, glow of the snow, belt of cloud
const PEAK = [
  [0, -9, 5.6, .86, .40, 1, .60, .05, .5], [300, -8, 6.2, .84, .38, 1, .62, .03, .5], [372, -8, 6.4, .9, .7, 0, .72, 0, .3], [862, 0, 14.4, .80, .10, 0, .50, .1, 1], [872, 0, 14.4, .80, .10, 1, .50, .1, 1],
  [1060, 0, 14.4, .80, .10, 1, .50, .10, 1], [1440, 0, 15, .78, .12, 1, .50, .10, 1], [1540, 0, 15, .90, .42, .9, .44, .0, .8], [1580, 0, 15, .94, .8, 0, .42, 0, .8], [1812, -13, 6, .95, .9, 0, .5, 0, .3], [1860, -13, 6, .9, .55, .7, .52, .02, .3], [1980, -11, 5.8, .9, .55, .7, .55, .02, .3],
  [2040, -17, 7.6, .90, .42, 1, .52, .10, .6], [2290, -19, 8.0, .90, .42, 1, .52, .10, .6], [2306, -19, 8, .9, .5, 0, .5, .1, .6],      // across the sea
  [LOOP - 8, -9, 5.6, .86, .40, 0, .60, .05, .5], [LOOP, -9, 5.6, .86, .40, 1, .60, .05, .5]];

export default function build(ctx) {
  const { scene, camera } = ctx, v4 = n => Array.from({ length: n }, () => new THREE.Vector4());
  const u = { uSkyTex: G.uSkyTex, uSunDir: G.uSunDir, uSunColor: G.uSunColor, uTime: G.uTime, uNight: G.uNight, uAll: { value: 1 }, uLa: { value: v4(LAYERS) }, uLb: { value: v4(LAYERS) }, uLc: { value: v4(LAYERS) }, uVo: { value: new THREE.Vector4() }, uVp: { value: new THREE.Vector4() }, uVolT: { value: volcano() }, uAlpT: { value: alps() } };
  const T = {}; for (const id in SCENES) T[id] = SCENES[id].map(([y, a, f, s, c, h, kind, rise, gap, lights]) => { const q = lin(c); return { a: [y * DEG, a * DEG, f, s], b: [...q, h], c: [kind, rise * DEG, gap * DEG, lights] }; });
  // everything up to 26 degrees above the horizon and all that lies below it
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, (90 - 26) * DEG, (90 + 26) * DEG), new THREE.ShaderMaterial({ name: 'horizon', glslVersion: THREE.GLSL3, side: THREE.BackSide, uniforms: u, vertexShader: HORIZON_VERT, fragmentShader: HORIZON_FRAG,
    depthWrite: false, depthFunc: THREE.LessEqualDepth, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor }));
  m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 1001; m.name = 'horizon'; scene.add(m);
  let now = null, last = NaN; const P = new Float64Array(8);
  function set(S) {
    S = mod(S, LOOP); if (Math.abs(S - last) < .05) return; last = S; let i = ORDER.length - 1; while (ORDER[i][0] > S) i--; const id = ORDER[i][1];
    let d = 1e9; for (const [s] of ORDER) if (s > 0 && s !== 860) d = Math.min(d, Math.abs(S - s)); u.uAll.value = smooth(0, FADE, d);
    if (id !== now) { now = id; const L = T[id]; for (let k = 0; k < LAYERS; k++) { const q = L[k]; if (!q) { u.uLa.value[k].set(-9, 0, 1, 0); continue; } u.uLa.value[k].fromArray(q.a); u.uLb.value[k].fromArray(q.b); u.uLc.value[k].fromArray(q.c); } }
    let j = PEAK.length - 2; while (j > 0 && PEAK[j][0] > S) j--; const a = PEAK[j], b = PEAK[j + 1], t = smooth(a[0], b[0], S); for (let k = 0; k < 8; k++) P[k] = lerp(a[k + 1], b[k + 1], t); u.uVo.value.set(P[0] * DEG, P[1] * DEG, P[2], P[3]); u.uVp.value.set(P[4], P[5], P[6], P[7]);
  }
  // the camera of the moment decides, also while the probes are captured
  m.onBeforeRender = (r, s, c) => { set(course.place(c.matrixWorld.elements[14])); m.material.uniformsNeedUpdate = true; };
  const L = land(ctx);
  return { material: m.material, mesh: m, uniforms: u, scene: S => { set(S); return now; }, land: L };
}
