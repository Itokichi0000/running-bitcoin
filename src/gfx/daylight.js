// ---------------------------------------------------------------------------
// LIGHT OF THE DAY. One lap of the canal is one day: the light is a continuous function of the place S.
//
//   dawn (spring) -> day (matsuri, torii, mill) -> sunset (vault, gorge) -> dusk (castle) -> night (neon) -> dawn
//
// Which light a zone has stands in config.js (ZONES[].sky), how it looks in sky.js (PRESETS). Around the border of two lights everything glides over 90 to 110 m (about four seconds):
// direction and colour of the key light, both skies, uNight, uLamp, uEnvInt, the air, exposure, grade and the reference of the probes. Between day and sunset this happens inside the mill.
//
//   ctx.daylight.update(S)       once per frame, main.js does it after the camera has moved. Costs nothing between two borders
//   ctx.daylight.force(name)     one light everywhere (null = by place again). ?preset=dawn|day|sunset|dusk|night does the same from the address
//   ctx.daylight.turn            how often he has passed the last gate since the title: every round has its own lights (config.js TURNS). main.js counts it
//   ctx.daylight.a, .b, .t       the two lights and the mix (0 = all a); .name = the stronger one
//   lightAt(S, out, turn)        the same for any place, without touching anything
//
// What shaders read (all of it arrives by itself in materials made with ctx.mats):
//   uSunDir, uSunColor   key light, sun or moon. Its shadows, its diffuse light                          uGlint   where the disc is seen, w = strength of its highlights
//   uNight 0..1          how dark it is                                                                   uEnvInt  strength of the probes
//   uLamp 0..1           how strongly lanterns and windows burn. Surface shaders read the value of the PLACE: inside the closed halls (INDOOR) it is always 1
//   skyColor(dir)        the sky of the moment, always the current mix (GLSL_SKY in glsl.js, uSkyTex: G.uSkyTex)
//
//             key  az / el   colour            uNight  uLamp   air
//   dawn        26 / 11.5    rose gold          .30     .55    mist on the water, 4.5 m high; the disc of the sun is seen lower than its light comes from (26 / 7.6, `disc` in PRESETS)
//   day         34 / 48      white              0       .12    clear
//   sunset      24 /  9      red gold           .18     .60    warm haze towards the sun
//   dusk        22 / 26      weak blue (moon)   .80     1      blue haze; afterglow low on the right, the moon hangs at 26 / 13.5
//   night       22 / 30      weak blue (moon)   1       1      clear and black; the moon at 25 / 14
//   (az: degrees to the right of the running direction. The numbers that count are in PRESETS)
// The sun always stands ahead on the right: facades on the left are lit at a glancing angle, facades on the right are in the shade, shadows fall towards the runner and to the left.
//
// Closed halls (INDOOR in config.js: S 800..1060, |x| < 22, y < 24). There is no switch that turns the sun off in there: walls and roof have to be closed and have to CAST shadows (layer 1, the default of
// finishMesh). Every hole lets a real beam in: a patch of sun on the floor and a shaft in the dust (look.shaftIn). From the mill's side the day is on until S 882 (sun from above, el 48), the change is
// over at S 942, after that the low sunset comes in through the gate at the end. What the lamps give in there: world/indoor_light.js and the probes of the two halls.
//
// Change a light: PRESETS in sky.js, look at it with ?preset=NAME and RB.seek(S) (shot.mjs: --query preset=NAME --S ...). Air, exposure and grade live: RB.ctx.daylight.looks.day.fog = .003 (then RB.ctx.daylight.t = -1).
// Cost: nothing between two borders; during a change one full-screen mix into 1024 x 512 pixels, 64 KB of table and a new sky for the fog per frame.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { G } from './uniforms.js';
import { PRESETS } from './sky.js';
import { ZONES, LOOP, lightOf } from '../config.js';
import { DEG, mod, smooth, lerp } from '../util.js';

// Where one light turns into the next: [S0, S1]. The gate at the end of the lap: the night of the fireworks lasts until he stands right before the last gate (the great bursts are over by then, world/weather.js),
// the gate itself is the frame in which the day breaks, and the title picture (S 20) is pure dawn
const SPAN = { spring: [LOOP - 39, LOOP + 17], matsuri: [305, 415], vault: [882, 942], castle: [1442, 1550], neon: [1745, 1848], sea: [2001, 2057], abyss: [2284, 2313], crystal: [2541, 2566], moon: [2734, 2780], lotus: [3004, 3116], forge: [3290, 3334], cloud: [3530, 3580], stars: [3776, 3890] };
const EDGES = ZONES.map((z, i) => { const c = z.s0 || LOOP, s = SPAN[z.id] || [c - 55, c + 55]; return { z, p: ZONES[(i + ZONES.length - 1) % ZONES.length], s0: s[0], s1: s[1], gate: !i }; });

// a, b: names of the two lights, t: 0..1. Allocation-free. S may lie outside of 0 .. LOOP, `turn` belongs to that ring
export function lightAt(S, out = { a: '', b: '', t: 0 }, turn = 0) {
  turn += Math.floor(S / LOOP); S = mod(S, LOOP); let e = null, best = 1e9;
  for (let i = 0; i < EDGES.length; i++) {
    const b = EDGES[i], s = S > b.s0 ? S : S + LOOP; if (s > b.s0 && s < b.s1) { const T = b.gate && S > LOOP / 2 ? turn + 1 : turn, from = lightOf(b.p, b.gate ? T - 1 : T), to = lightOf(b.z, T); out.a = from; out.b = to; out.t = from === to ? 0 : smooth(b.s0, b.s1, s); return out; }      // behind the last gate the next round begins
    const d = mod(S - b.s1, LOOP); if (d < best) { best = d; e = b; }
  }
  out.a = out.b = lightOf(e.z, turn); out.t = 0; return out;        // the last border behind this place decides
}

const dir = (az, el, v = new THREE.Vector3()) => v.set(Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG));
const disc = new THREE.Vector3();

export class Daylight {
  constructor(ctx) {
    this.ctx = ctx; this.a = this.b = this.name = ''; this.t = -1; this.forced = null; this.turn = 0; this.ref = [1, 1, 1]; this._o = { a: '', b: '', t: 0 };
    // every number of a preset's `look` that differs from the pipeline's defaults glides as well
    const L = ctx.pipeline.look, keys = this.keys = Object.keys(L); this.looks = {}; for (const n in PRESETS) { const K = PRESETS[n].look, s = K.shTint, h = K.hiTint, v = { ...L, ...K, ...(s && { sR: s[0], sG: s[1], sB: s[2] }), ...(h && { hR: h[0], hG: h[1], hB: h[2] }) }; this.looks[n] = Float32Array.from(keys, k => v[k]); }
    this.force(ctx.params.get('preset'));
  }
  force(name) { this.forced = PRESETS[name] ? name : null; this.t = -1; }
  // light of the place S. Returns true if anything changed
  update(S, turn = this.turn) {
    const o = this._o; if (this.forced) { o.a = o.b = this.forced; o.t = 0; } else lightAt(S, o, turn);
    if (o.a === this.a && o.b === this.b && o.t === this.t) return false; this.a = o.a; this.b = o.b; this.t = o.t; this.name = o.t < .5 ? o.a : o.b; this._apply(PRESETS[o.a], PRESETS[o.b], o.t); return true;
  }
  _apply(A, B, t) {
    const { sky, pipeline, probes } = this.ctx, L = G.uSunDir.value, C = G.uSunColor.value, mix = k => lerp(A[k], B[k], t);
    // key light. Sun to sun: it climbs. Sun to moon and back: the one goes down into the haze and out, and only then the other comes up; while nothing shines the direction may jump
    let el, az, k = 1, P = null, moon, cloud = 1, q = t; const low = X => X.disc && !X.moon ? X.disc.el - X.el : 0;      // low: a sun may be drawn lower than its light comes from (dawn: the disc stands in the trees, the light still reaches the roofs)
    if (A === B || t === 0) { P = A; az = A.az; el = A.el; moon = A.moon; }
    else if (!A.moon === !B.moon) { moon = A.moon; if (!moon) { q = smooth(.36, .64, t); cloud = 1 - .8 * Math.exp(-(((t - .5) / .17) ** 2)); } az = lerp(A.az, B.az, q); el = lerp(A.el, B.el, q); }      // sun to sun: a cloud passes, and behind it the shadows turn. Nobody sees them sweep over the quay
    else if (t < .5) { P = A; az = A.az; el = A.moon ? A.el : lerp(A.el, 1.2, smooth(0, .5, t)); k = 1 - smooth(A.moon ? 0 : .12, .48, t); moon = A.moon; }
    else { P = B; az = B.az; el = B.moon ? B.el : lerp(1.2, B.el, smooth(.5, 1, t)); k = smooth(.52, B.moon ? 1 : .9, t); moon = B.moon; }
    dir(az, el, L); if (P) C.setRGB(P.sun[0] * k, P.sun[1] * k, P.sun[2] * k); else C.setRGB(lerp(A.sun[0], B.sun[0], t), lerp(A.sun[1], B.sun[1], t), lerp(A.sun[2], B.sun[2], t));
    C.multiplyScalar(cloud); if (P && k < 1 && !moon) { const r = 1 - k; C.g *= 1 - .35 * r; C.b *= 1 - .6 * r; }                          // the last light is red
    G.uNight.value = mix('night'); G.uLamp.value = mix('lamp'); G.uEnvInt.value = mix('env'); for (let i = 0; i < 3; i++) this.ref[i] = lerp(A.amb[i], B.amb[i], t);
    const D = P || (t < .5 ? A : B), d = D.disc || D; sky.light(this.a, this.b, t, dir(P ? d.az ?? az : az, moon ? d.el : Math.max(el + lerp(low(A), low(B), q), .8), disc), moon ? (D.full ? 2 : 1) : 0, D.disk, D.diskR, k, mix('stars'));
    const a = this.looks[this.a], b = this.looks[this.b], K = pipeline.look, n = this.keys; for (let i = 0; i < n.length; i++) K[n[i]] = lerp(a[i], b[i], t);
    probes?.relight(this.ref); pipeline.disc.copy(disc); G.uGlint.value.set(disc.x, disc.y, disc.z, moon ? .26 * (A.moon && B.moon ? 1 : smooth(.84, 1, A.moon ? 1 - t : t)) : lerp(A.glint ?? 1, B.glint ?? 1, q));      // the path of the moon: only on dark water
    pipeline.freshSky = true;
  }
}
