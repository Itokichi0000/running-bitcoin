// ---------------------------------------------------------------------------
// Chase camera — pure logic (no three.js, also runs in node for tests/feel.test.mjs).
//
// Six framings, blended by critically damped springs so that nothing ever snaps:
//   RUN   above and behind him: horizon at 30 % of the frame height, runner from 48 % to 90 %
//   DUCK  while he slides (and until the camera itself is past the board): 1 m above the roof, looking level.
//         He sits in the middle of the frame, the planks run away below him
//   HERO  low and further back on long clear roofs at the show places (the leap into the gorge, the city of tomorrow)
//   DEAD  after the last hit it falls back and turns away a little (he is in the water, or something stands beside him)
//   SIDE  the same moment where there is room: it sinks to the height of his shoulders and goes round to his side, near enough to see his face and the key in his back run down. He sits in the left half of the picture, the sheet with the result is on the right; upright below it
//   air   the camera follows little more than half of a jump, so he climbs against the sky
// Whatever the lens and the window, he never leaves the middle of the picture sideways (hold()).
// Portrait windows see a narrow slice of the world and get their own numbers; everything between 4:3 and 3:4 is a mix of both.
// ---------------------------------------------------------------------------
import { CAM, BOAT } from '../config.js';
import { clamp, damp, lerp, sat, smooth } from '../util.js';

const ROOF = BOAT.ROOF_Y;
//                 back      up      pitch      fov       landscape, then portrait
const RUN  = [[CAM.BACK, CAM.UP, CAM.PITCH, CAM.FOV], [4.55, 2.85, -10.4, 73]];
const DUCK = [[3.95,     1.0,    -2.2,      CAM.FOV], [4.8, 1.0,  1.5,  73]];
const HERO = [[4.55,     .96,    -2.4,      CAM.FOV], [5.0, 1.35, 2.6,  73]];
const ASIDE = 9;      // degrees
const DEAD = [[4.7,      1.95,   -7.0,      CAM.FOV], [5.3, 2.3, -7.0,  70]];
//             distance  up    pitch   round him (degrees)   fov
const SIDE = [[2.95,     1.12, -7.5,   76,                   46], [3.4, 1.25, 1, 70, 62]];
// smooth-damp: critically damped spring, stable for every frame rate; s = [value, velocity]
const spring = (s, goal, w, dt) => { const x = s[0] - goal, v = s[1], e = Math.exp(-w * dt), j = (v + w * x) * dt; s[0] = goal + (x + j) * e; s[1] = (v - w * j) * e; return s[0]; };

// the same with a little less brake (z < 1): it goes a hair too far and comes back. That is what weight looks like
const loose = (s, goal, w, z, dt) => { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { s[1] += (w * w * (goal - s[0]) - 2 * z * w * s[1]) * h; s[0] += s[1] * h; } return s[0]; };

export class ChaseCam {
  constructor() { this.out = { x: 0, y: 0, dz: 0, pitch: 0, yaw: 0, roll: 0, fov: CAM.FOV }; this.reset(); }
  reset(x = 0) {
    this.sx = [x, 0]; this.sy = [0, 0]; this.duck = [0, 0]; this.hero = [0, 0]; this.end = [0, 0]; this.yaw = [0, 0]; this.roll = [0, 0]; this.pit = [0, 0]; this.fov = 0; this.kick = 0; this.dip = 0; this.dipV = 0;
    this.shake = 0; this.jolt = 0; this.side = 0; this.t = 0; this.held = 0; this.blend = 0; this.laneT = 1;
  }
  // impulses: landing with v m/s, near miss
  land(v) { this.dipV -= Math.min(16, v) * .185; }
  hit() { this.jolt = 1; }      // he runs into something: the camera runs up a hand's breadth on him and falls back
  punch(k) { this.kick = Math.max(this.kick, k); }
  // P: player. o = { dt, aspect, calm: reduced motion, vx: lateral speed, low: 0..1 how much the place wants the hero framing, clear: s of free roof, under: a board is over him or over the camera, over: a cargo is between him and the camera, phase: 0..1 of two footsteps, 0 and .5 = touch-down }
  update(P, o) {
    const dt = o.dt, port = smooth(1.3, .72, o.aspect), q = this.out, k = sat((P.speed - 15) / 10), h = P.y - ROOF, run = !P.dead; this.t += dt; const t = this.t, calm = o.calm ? .35 : 1;
    // which framing
    spring(this.duck, run && (o.under || (P.slideT > 0 && !o.over)) ? 1 : 0, this.duck[0] < .5 && P.slideT > 0 ? 17 : 9, dt);
    const lowOk = run && o.low > 0 && !o.over && o.clear > 1.5 && h > -.5; spring(this.hero, lowOk ? o.low : 0, lowOk ? 2.6 : 5.5, dt); const d = sat(this.duck[0]), r = sat(this.hero[0]) * (1 - d); spring(this.end, run ? 0 : 1, 4.2, dt); const z = sat(this.end[0]);
    const mix = i => { const a = lerp(RUN[0][i], RUN[1][i], port), b = lerp(DUCK[0][i], DUCK[1][i], port), c = lerp(HERO[0][i], HERO[1][i], port), m = a + (b - a) * d + (c - a) * r; return m + (lerp(DEAD[0][i], DEAD[1][i], port) - m) * z; };
    // follow: a good half of a jump; most of a fall into the water. On the way down it hurries, or his feet would leave the picture on landing. When he goes up the front of a boat it is over the edge before he is
    const goalY = h > 0 ? Math.max(0, h * lerp(.62, .45, d) + P.vy * (P.vy < 0 ? .05 : .03)) : h * .86; spring(this.sy, goalY, h > 0 || P.y > ROOF - .1 ? (P.vy > 0 ? 13 : 19) : P.vy > 2 ? 15 : 7, dt);
    spring(this.sx, P.x * lerp(.96, .9, port) + clamp(o.vx * .018, -.4, .4), lerp(11, 16, port), dt);
    // leaning into a lane change: look where he is going, roll with him
    spring(this.yaw, clamp(-o.vx * .16, -2.6, 2.6) * calm, 10, dt); loose(this.roll, clamp(-o.vx * .17, -2.7, 2.7) * calm, 11, .52, dt); if (this.laneT < .8 && P.laneT >= .8 && P.grounded) this.dipV -= .62; this.laneT = P.laneT ?? 1;      // he catches himself on the outer foot: the picture leans in, swings back past level and gives a little under the step
    spring(this.pit, -sat(h / 2) * .9 + (h < -1 ? -3 : 0), 8, dt);
    // landing: the camera sinks a hand's width, nods and comes back
    const n = Math.max(1, Math.ceil(dt / .008)), s = dt / n; for (let i = 0; i < n; i++) { this.dipV += (-this.dip * 330 - this.dipV * 21) * s; this.dip += this.dipV * s; }
    this.kick = Math.max(0, this.kick - dt * 2.8); this.shake = Math.max(0, this.shake - dt * 3.2); this.fov = damp(this.fov, k * 5 + sat((P.speed - 22) / 14) * 6 * calm + (P.bolt > 0 ? 7 * calm : 0), 4, dt);      // the lens opens with the speed, 60 to 71 degrees: things at the edge fly apart
    const e = this.shake * this.shake * (o.calm ? .25 : 1), sx = (Math.sin(t * 61) + Math.sin(t * 97.3)) * .5 * e, sy = (Math.sin(t * 73.7 + 1) + Math.sin(t * 111.1)) * .5 * e;
    // hand-held life: slow drift, and the footsteps while he runs
    const a = o.phase * Math.PI * 2, foot = P.grounded && P.slideT <= 0 && run ? sat(P.speed / 12) * calm : 0;
    q.x = this.sx[0] + sx * .16 + Math.sin(t * .83) * .03 * calm; q.y = ROOF + this.sy[0] + mix(1) + Math.max(-.22, this.dip) * calm + sy * .13 + (Math.sin(t * 1.13 + 1) * .026 + Math.sin(t * 2.03) * .010) * calm - Math.cos(a * 2) * .021 * foot;
    q.dz = mix(0) - k * .12 + (P.bolt > 0 ? .25 * calm : 0); q.fov = mix(3) + this.fov + this.kick * 2.4 * calm;
    q.pitch = mix(2) + this.pit[0] + this.dip * 11 * calm + sy * .7 + (Math.sin(t * .67) * .17 + Math.sin(t * 1.49 + .8) * .08) * calm + Math.cos(a * 2 - .9) * .045 * foot; q.yaw = this.yaw[0] - ASIDE * z * (1 - port) + Math.sin(t * .51 + 2) * .12 * calm; q.roll = this.roll[0] + sx * .8 + (Math.sin(t * .39) * .22 + Math.sin(t * .91 + 1) * .08) * calm + Math.sin(a) * .17 * foot;
    // very wide windows: keep the horizontal angle below 112 degrees and step back by what the lens got longer
    this.jolt *= Math.exp(-dt * 13); q.dz -= this.jolt * .30 * calm; q.pitch += this.jolt * 1.1 * calm;
    // round to his side. side: -1 left, 1 right (game.js), 0 not decided, 2 stay behind him. 1.3 s, slow at both ends
    this.turn = Math.abs(this.side) === 1 ? Math.min(1, (this.turn || 0) + dt / 1.35) : 0; if (this.turn > 0) { const e = smooth(0, 1, this.turn), E = SIDE[0].map((v, i) => lerp(v, SIDE[1][i], port)), a = (E[3] * e) * Math.PI / 180, l = lerp(q.dz, E[0], e), drift = Math.sin(t * .31) * .05 * calm; q.x = lerp(q.x, P.x, e) + this.side * Math.sin(a) * l; q.dz = Math.cos(a) * l; q.y = lerp(q.y, P.y + E[1] + drift, e); q.pitch = lerp(q.pitch, E[2], e); q.yaw = lerp(q.yaw, this.side * E[3] - (ASIDE + 6) * (1 - port), e); q.fov = lerp(q.fov, E[4], e); q.roll *= 1 - e; }
    if (o.aspect > 2) { const w = Math.tan(q.fov * Math.PI / 360), m = 1.4826 / o.aspect; if (w > m) { q.dz *= 1 + (w / m - 1) * .8; q.fov = Math.atan(m) * 360 / Math.PI; } }
    q.y = Math.max(q.y, P.y > ROOF - 1 ? ROOF + .72 : ROOF - 2.4); this.hold(P, q, o.aspect, lerp(.62, .56, port)); return q;
  }
  // his centre stays within `lim` of the half width of the picture: free in the middle, then softer and softer. A lane change takes .2 s, the follow spring .3: a narrow window would lose him
  hold(P, q, aspect, lim) {
    const w = Math.tan(q.fov * Math.PI / 360) * aspect, yaw = q.yaw * Math.PI / 180, n = Math.tan(Math.atan2(P.x - q.x, q.dz) + yaw) / w, a = lim * .6, m = Math.abs(n); if (m <= a) return;
    q.x = P.x - q.dz * Math.tan(Math.atan(Math.sign(n) * (a + (lim - a) * Math.tanh((m - a) / (lim - a))) * w) - yaw);
  }
  // title: he waits a little left of the middle, the canal and the town open up before him, the paper slip with the name hangs at the right; slowly drifting. `blend` 0..1 eases into the chase camera
  // The first seconds after loading are one slow crane shot: from above the roofs down to his shoulders. since = seconds on the title
  title(P, aspect, time, calm, since = 99) {
    if (this.blend >= 1) return; const up = calm ? 0 : 1 - smooth(.4, CRANE, since), q = this.out, port = smooth(1.3, .72, aspect), b = smooth(0, 1, this.blend), a = time * .13 * (calm ? 0 : 1), T = TITLE[0].map((v, i) => lerp(v, TITLE[1][i], port));
    q.x = lerp(P.x + T[0] + Math.sin(a) * .16, q.x, b); q.y = lerp(ROOF + T[1] + 6 * up + Math.sin(a * .7) * .08, q.y, b); q.dz = lerp(T[2] + 7 * up + Math.cos(a) * .2, q.dz, b); q.pitch = lerp(T[3] - 8 * up, q.pitch, b); q.yaw = lerp(T[4] + Math.sin(a) * 1.2, q.yaw, b); q.roll = lerp(0, q.roll, b); q.fov = lerp(T[5], q.fov, b);
  }
}
const CRANE = 9;      // seconds
//               x     y     dz    pitch yaw  fov
const TITLE = [[.40, 1.9, 5.0, -3.4, -3.2, 45], [.25, 2.2, 6.4, -9.5, -4.5, 58]];
