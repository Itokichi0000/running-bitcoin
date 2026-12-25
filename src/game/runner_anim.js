// Procedural motion of the hero. Every state writes a target pose; state changes are "inertialised": the jump between the old and the new pose is
// stored as an offset that decays, so any state can interrupt any other one smoothly.
//   run  : foot path (stance locked to the roof at st.speed, swing from joint-angle keys of a sprint) -> leg IK; counter-rotating trunk, bent arms
//   rest : keyframed joint parameters (degrees), mirrored at will
import { Pose, B, LEG, HIP_Y, qmul, qrot, qslerp, qaxis, NJ } from './runner_rig.js';
import { curve } from './runner_mesh.js';
const D = Math.PI / 180, TAU = Math.PI * 2, sat = x => (x < 0 ? 0 : x > 1 ? 1 : x), ss = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); }, { cos, sin } = Math;

// ---------------------------------------------------------------- parameter vector
const NAMES = ['y', 'x', 'z', 'pit', 'yaw', 'rol', 'sx', 'sy', 'sz', 'hp', 'hy', 'hr',
  'RF', 'RA', 'RT', 'RE', 'RH', 'RP', 'RW', 'RC', 'RS', 'LF', 'LA', 'LT', 'LE', 'LH', 'LP', 'LW', 'LC', 'LS',      // arms: Flex Abd Twist Elbow Horizontal Pronation Wristflex Curl Spread
  'rF', 'rA', 'rT', 'rK', 'rP', 'rB', 'lF', 'lA', 'lT', 'lK', 'lP', 'lB'];                                                // legs: Flex (from world vertical) Abd Twist Knee Plantarflex toeBend
const NP = NAMES.length, PI_ = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const BASE = { y: HIP_Y, RC: 40, LC: 40, RA: 10, LA: 10, RE: 15, LE: 15 };
const vec = (o, from) => { const v = new Float64Array(NP); if (from) v.set(from); else for (const k in BASE) v[PI_[k]] = BASE[k]; for (const k in o) if (k !== 't') { if (PI_[k] === undefined) throw new Error('pose key ' + k); v[PI_[k]] = o[k]; } return v; };
class Track {                                                          // keys: [{t, ...params}]; unspecified parameters keep the previous key's value
  constructor(keys, loop = false) { let last = null; this.t = keys.map(k => k.t); this.v = keys.map(k => (last = vec(k, last))); this.loop = loop; }
  sample(t, out) { const T = this.t, n = T.length; if (this.loop) t = ((t % T[n - 1]) + T[n - 1]) % T[n - 1]; if (t <= T[0]) { out.set(this.v[0]); return out; } if (t >= T[n - 1]) { out.set(this.v[n - 1]); return out; }
    let i = 0; while (t > T[i + 1]) i++; const h = T[i + 1] - T[i], s = (t - T[i]) / h, s2 = s * s, s3 = s2 * s, a = this.v[Math.max(0, i - 1)], b = this.v[i], c = this.v[i + 1], d = this.v[Math.min(n - 1, i + 2)], ta = T[Math.max(0, i - 1)], td = T[Math.min(n - 1, i + 2)];
    for (let k = 0; k < NP; k++) { const m0 = i === 0 ? 0 : (c[k] - a[k]) / (T[i + 1] - ta) * h, m1 = i + 2 >= n ? 0 : (d[k] - b[k]) / (td - T[i]) * h; out[k] = (2 * s3 - 3 * s2 + 1) * b[k] + (s3 - 2 * s2 + s) * m0 + (3 * s2 - 2 * s3) * c[k] + (s3 - s2) * m1; } return out; }
}
const SWAP = NAMES.map(n => { const c = n[0]; if (n.length === 2) { if (c === 'R') return PI_['L' + n[1]]; if (c === 'L') return PI_['R' + n[1]]; if (c === 'r') return PI_['l' + n[1]]; if (c === 'l') return PI_['r' + n[1]]; } return PI_[n]; });
const NEG = new Set(['x', 'yaw', 'rol', 'sy', 'sz', 'hy', 'hr'].map(n => PI_[n])), TMP = new Float64Array(NP);
function mirrorParams(v) { TMP.set(v); for (let i = 0; i < NP; i++) v[i] = NEG.has(i) ? -TMP[i] : TMP[SWAP[i]]; return v; }

// ---------------------------------------------------------------- rig helpers
const Q = new Float64Array(24), V = new Float64Array(9);
const basisQuat = (o, i, ax, ay, az, bx, by, bz, cx, cy, cz) => { const t = ax + by + cz; let x, y, z, w, s; if (t > 0) { s = Math.sqrt(t + 1) * 2; w = s / 4; x = (bz - cy) / s; y = (cx - az) / s; z = (ay - bx) / s; } else if (ax > by && ax > cz) { s = Math.sqrt(1 + ax - by - cz) * 2; w = (bz - cy) / s; x = s / 4; y = (bx + ay) / s; z = (cx + az) / s; } else if (by > cz) { s = Math.sqrt(1 + by - ax - cz) * 2; w = (cx - az) / s; x = (bx + ay) / s; y = s / 4; z = (cy + bz) / s; } else { s = Math.sqrt(1 + cz - ax - by) * 2; w = (ay - bx) / s; x = (cx + az) / s; y = (cy + bz) / s; z = s / 4; } o[i] = x; o[i + 1] = y; o[i + 2] = z; o[i + 3] = w; };
const conj = (o, i, a, j) => { o[i] = -a[j]; o[i + 1] = -a[j + 1]; o[i + 2] = -a[j + 2]; o[i + 3] = a[j + 3]; };
// leg IK in model space. tx,ty,tz = ankle joint; pitch = toe-down angle of the foot (world), yaw = toe-in(+)/out; out = knee pole outward
function legIK(p, s, tx, ty, tz, pitch, yaw, toe, out) { Q[8] = Q[9] = Q[10] = 0; Q[11] = 1; qaxis(Q, 8, 1, s * yaw); qaxis(Q, 8, 0, -pitch); legSolve(p, s, tx, ty, tz, s * out, .35, -1); p.set(B['toe' + (s > 0 ? 'R' : 'L')], toe); }
// ankle target + knee pole vector + world orientation of the foot in Q[8..11]
function legSolve(p, s, tx, ty, tz, px, py, pz) {
  const k = s > 0 ? 'R' : 'L', q = p.q; qrot(V, 0, q, 0, s * LEG.HIP_X, 0, 0); let dx = tx - V[0] - p.p[0], dy = ty - V[1] - p.p[1], dz = tz - V[2] - p.p[2]; const l1 = LEG.THIGH, l2 = LEG.SHIN; let L = Math.hypot(dx, dy, dz); const Lc = Math.min(L, (l1 + l2) * .9985); dx /= L; dy /= L; dz /= L;
  const kn = Math.PI - Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + l2 * l2 - Lc * Lc) / (2 * l1 * l2)))), al = Math.atan2(l2 * sin(kn), l1 + l2 * cos(kn));
  let X = dy * pz - dz * py, Y = dz * px - dx * pz, Z = dx * py - dy * px; const n = 1 / Math.hypot(X, Y, Z); X *= n; Y *= n; Z *= n; const yx = -dx, yy = -dy, yz = -dz;
  basisQuat(Q, 0, X, Y, Z, yx, yy, yz, Y * yz - Z * yy, Z * yx - X * yz, X * yy - Y * yx); qaxis(Q, 0, 0, al);                     // thigh, world
  const th = B['thigh' + k] * 4, sh = B['shin' + k], ft = B['foot' + k] * 4; conj(Q, 4, q, 0); qmul(q, th, Q, 4, Q, 0); p.set(sh, -kn); qaxis(Q, 0, 0, -kn);          // Q0 = shin, world
  conj(Q, 4, Q, 0); qmul(q, ft, Q, 4, Q, 8);
}
// keyframed legs: if a sole ends up under the roof, lift the ankle until it rests on it (knee plane and foot orientation are kept)
const SOLE = [[0, -LEG.ANKLE_Y, .072], [0, -LEG.ANKLE_Y, -.125], [0, -LEG.ANKLE_Y + .022, -.195]], W3 = new Float64Array(12);
function groundLeg(p, s) {
  const k = s > 0 ? 'R' : 'L', q = p.q, w = W3; qmul(Q, 0, q, 0, q, B['thigh' + k] * 4); qmul(Q, 4, Q, 0, q, B['shin' + k] * 4); qmul(Q, 8, Q, 4, q, B['foot' + k] * 4);
  qrot(w, 0, q, 0, s * LEG.HIP_X, 0, 0); for (let i = 0; i < 3; i++) w[i] += p.p[i]; qrot(w, 3, Q, 0, 0, -LEG.THIGH, 0); for (let i = 0; i < 3; i++) w[3 + i] += w[i]; qrot(w, 6, Q, 4, 0, -LEG.SHIN, 0); for (let i = 0; i < 3; i++) w[6 + i] += w[3 + i];
  let lo = 0; for (const o of SOLE) { qrot(w, 9, Q, 8, o[0], o[1], o[2]); lo = Math.min(lo, w[7] + w[10]); } if (lo > -.001) return;
  legSolve(p, s, w[6], w[7] - lo, w[8], w[3] - (w[0] + w[6]) / 2, w[4] - (w[1] + w[7]) / 2 + .02, w[5] - (w[2] + w[8]) / 2);
}

// legs given as angles from the world vertical
function legFK(p, s, f, a, t, kn, pl, tb) { const k = s > 0 ? 'R' : 'L', th = B['thigh' + k] * 4; Q[0] = Q[1] = Q[2] = 0; Q[3] = 1; qaxis(Q, 0, 0, f * D); qaxis(Q, 0, 2, s * a * D); qaxis(Q, 0, 1, s * t * D); conj(Q, 4, p.q, 0); qmul(p.q, th, Q, 4, Q, 0); p.set(B['shin' + k], -kn * D); p.set(B['foot' + k], -pl * D); p.set(B['toe' + k], tb * D); }
// head orientation is given in model space: neck and head share what is needed to get there from the current chest
function aimHead(p, pit, yaw, rol) { const q = p.q; qmul(Q, 0, q, 0, q, B.spine1 * 4); qmul(Q, 0, Q, 0, q, B.spine2 * 4); qmul(Q, 0, Q, 0, q, B.chest * 4); Q[8] = Q[9] = Q[10] = 0; Q[11] = 1; qaxis(Q, 8, 1, yaw); qaxis(Q, 8, 0, -pit); qaxis(Q, 8, 2, -rol); conj(Q, 4, Q, 0); qmul(Q, 8, Q, 4, Q, 8);   // chest -> head
  Q[12] = Q[13] = Q[14] = 0; Q[15] = 1; const n = B.neck * 4, h = B.head * 4; qslerp(q, n, Q, 12, Q, 8, .45); conj(Q, 4, q, n); qmul(q, h, Q, 4, Q, 8); }
const AO = { hz: 0, pron: 0, wf: 0, wd: 0, clavUp: 0, clavFw: 0 };
function armP(p, s, v, o) { const fl = v[o] * D, ab = v[o + 1] * D; AO.hz = v[o + 4] * D; AO.pron = v[o + 5] * D; AO.wf = v[o + 6] * D; const up = Math.max(0, ab - .5) * .34 + Math.max(0, fl - 1.0) * .22; AO.clavUp = up; AO.clavFw = fl * .16; p.arm(s, fl, ab - up * .8, v[o + 2] * D, v[o + 3] * D, AO); const c = v[o + 7] * D; p.fingers(s, c, c * 1.15, v[o + 8], sat(c * .75)); }
function apply(v, p, legs = true) {
  p.p[0] = v[1]; p.p[1] = v[0]; p.p[2] = v[2]; p.set(0, -v[3] * D, v[4] * D, -v[5] * D); p.spine(-v[6] * D, v[7] * D, -v[8] * D); armP(p, 1, v, 12); armP(p, -1, v, 21); aimHead(p, v[9] * D, v[10] * D, v[11] * D);
  if (legs) { legFK(p, 1, v[30], v[31], v[32], v[33], v[34], v[35]); legFK(p, -1, v[36], v[37], v[38], v[39], v[40], v[41]); if (v[0] < .95) { groundLeg(p, 1); groundLeg(p, -1); } } p.id(B.hood); return p;
}

// ---------------------------------------------------------------- sprint: one leg, phase 0 = touch-down
const F0 = .088;                                                       // canonical stance fraction
const KEY = [ // phase, thigh, knee, foot pitch (toe down +), toe bend. The camera looks down on him from behind: a heel kicked up to the seat would point the lower leg straight at it and make it vanish, so the knee stops at 102 degrees
  [.088, -23, 20, 52, 46], [.15, -29, 34, 80, 18], [.22, -21, 62, 96, 0], [.30, -4, 88, 94, 0], [.39, 22, 102, 78, 0], [.49, 48, 102, 54, 0], [.59, 67, 92, 29, 0], [.68, 74, 75, 12, 0], [.77, 71, 55, 3, 4], [.86, 57, 32, -2, 8], [.94, 41, 19, 2, 6], [1.0, 30, 22, 5, 0]];
const cyc = c => { const a = KEY.map(k => [k[0], k[c]]); return curve([[KEY[KEY.length - 2][0] - 1, KEY[KEY.length - 2][c]], [0, KEY[KEY.length - 1][c]], ...a, [1 + F0, KEY[0][c]]]); };
const kT = cyc(1), kK = cyc(2), kP = cyc(3), kB = cyc(4);
const NT = 128, TAB = new Float64Array((NT + 1) * 4);                  // swing table over [F0,1]: ankle dy, dz relative to the hip joint, pitch, toe
for (let i = 0; i <= NT; i++) { const f = F0 + (1 - F0) * i / NT, t = kT(f) * D, k = kK(f) * D; TAB[i * 4] = -(LEG.THIGH * cos(t) + LEG.SHIN * cos(t - k)); TAB[i * 4 + 1] = -(LEG.THIGH * sin(t) + LEG.SHIN * sin(t - k)); TAB[i * 4 + 2] = kP(f) * D; TAB[i * 4 + 3] = kB(f) * D; }
const BALL_Y = .082, BALL_Z = -.125, RUN_Y = .925, BOB = .043;
const hipAt = u => RUN_Y - BOB * cos(TAU * (2 * u - F0));                 // pelvis height, u = cycle phase of either leg
const ballFromAnkle = (y, z, pitch) => [y - (BALL_Y * cos(pitch) + -BALL_Z * sin(pitch)), z + (BALL_Z * cos(pitch) + BALL_Y * sin(pitch))];
const TD = ballFromAnkle(hipAt(0) + TAB[NT * 4], TAB[NT * 4 + 1], TAB[NT * 4 + 2]), TO = ballFromAnkle(hipAt(F0) + TAB[0], TAB[1], TAB[2]);
export const cadence = v => 1.72 + .092 * Math.max(v || 0, .5);   // footsteps per second
export const STANCE = TO[1] - TD[1];                                     // metres travelled by the foot while on the ground
const FT = new Float64Array(4);                                        // y, z (from the hip column), pitch, toe
function footPath(ph, f, amp) {
  ph -= Math.floor(ph); const o = FT;
  if (ph < f) { const u = ph / f, pt = (5 * (1 - u) * (1 - u) - 2 * 2 * u * (1 - u) + 52 * u * u * u) * D, bz = TD[1] + (TO[1] - TD[1]) * u, by = (LEG.ANKLE_Y - BALL_Y) + 0; const c = cos(pt), s = sin(pt); o[0] = by + BALL_Y * c - BALL_Z * s; o[1] = bz - BALL_Z * c - BALL_Y * s; o[2] = pt; o[3] = 46 * D * ss(.45, 1, u); }
  else { const u = (ph - f) / (1 - f) * NT, i = Math.min(NT - 1, u | 0), w = u - i, a = i * 4; for (let k = 0; k < 4; k++) o[k] = TAB[a + k] * (1 - w) + TAB[a + 4 + k] * w; const cp = F0 + (1 - F0) * u / NT;
    o[0] += hipAt(cp); const e0 = 1 - ss(0, .07, cp - F0), e1 = ss(.90, 1, cp), g = LEG.ANKLE_Y - BALL_Y; o[0] += (g - TO[0]) * e0 + (g - TD[0]) * e1;                                   // meet the ground exactly at both ends
    if (amp < 1) { const st = LEG.ANKLE_Y + .03 + .16 * sin(Math.PI * u / NT); o[0] += (st - o[0]) * (1 - amp); o[2] *= .4 + .6 * amp; } }
  if (amp < 1) o[1] *= .25 + .75 * amp; return o;
}

// ---------------------------------------------------------------- keyframed states (right leg leads; mirrored when needed)
// Four different jumps, one is drawn per take-off (never the same twice in a row) and mirrored by the leg that is free. t = 0 take-off .5 apex 1 landing, derived from vy.
// Common to all: the lead knee drives up, the push-off leg stays behind and shows its sole, the arms do two different things, elbows bent, shoulders tilted.
const OFF_ = { t: 0, y: .955, pit: 13, yaw: 7, rol: -3, sx: 6, sy: -16, sz: 0, hp: 2, RF: -48, RA: 24, RT: 8, RE: 80, RP: 0, RC: 62, LF: 56, LA: 26, LT: 6, LE: 100, LC: 62, rF: 74, rA: 3, rK: 92, rP: 12, lF: -25, lA: 3, lK: 13, lP: 46, lB: 24 };
const JUMPS = [
  // reach: one fist up beside the head, the other arm out low, long trailing leg
  new Track([OFF_,
    { t: .17, pit: 13, yaw: 7, rol: 3, sy: -8, RF: -26, RA: 52, RT: 34, RE: 58, RC: 38, RS: .3, LF: 38, LA: 58, LT: -44, LE: 102, LC: 56, rF: 80, rA: 14, rK: 84, rP: 18, lF: -30, lA: 4, lK: 26, lP: 50, lB: 6 },
    { t: .45, pit: 12, yaw: 5, rol: 10, sx: 9, sy: -3, sz: -4, hp: 4, hr: -5, RF: -16, RA: 58, RT: 58, RE: 42, RP: 14, RC: 24, RS: .7, LF: 10, LA: 74, LT: -66, LE: 98, LC: 46, LS: .2, rF: 66, rA: 20, rK: 74, rP: 20, lF: -22, lA: 5, lK: 46, lP: 48, lB: 0 },
    { t: .72, pit: 13, yaw: 1, rol: 6, sx: 12, sy: 2, sz: -2, hp: 8, hr: -2, RF: -12, RA: 66, RT: 44, RE: 36, RC: 20, LF: 4, LA: 76, LT: -40, LE: 78, LC: 36, rF: 50, rA: 16, rK: 50, rP: 12, lF: -4, lA: 6, lK: 66, lP: 32 },
    { t: 1, pit: 15, yaw: 0, rol: 1, sx: 15, sy: 4, sz: 0, hp: 10, hr: 0, RF: -14, RA: 52, RT: 18, RE: 54, RC: 30, RS: .5, LF: 12, LA: 60, LT: -16, LE: 66, LC: 30, LS: .5, rF: 34, rA: 7, rK: 24, rP: 4, rB: 0, lF: 13, lA: 7, lK: 76, lP: 20 }]),
  // hurdle: the arm opposite the knee reaches over the obstacle, the other elbow is high with a hanging hand, heel kicked up
  new Track([OFF_,
    { t: .17, pit: 17, yaw: 3, rol: -4, sy: -12, RF: -34, RA: 50, RT: 40, RE: 74, RC: 40, LF: 74, LA: 42, LT: -14, LE: 70, LC: 36, LS: .4, rF: 88, rA: 15, rK: 94, rP: 8, lF: -28, lA: 5, lK: 40, lP: 48, lB: 4 },
    { t: .45, pit: 18, yaw: -5, rol: -10, sx: 14, sy: -10, sz: 5, hp: 2, hr: 5, RF: -18, RA: 80, RT: 74, RE: 66, RP: 6, RW: 26, RC: 26, RS: .6, LF: 46, LA: 80, LT: -8, LE: 44, LC: 22, LS: .9, rF: 82, rA: 22, rK: 92, rP: 6, lF: -14, lA: 8, lK: 72, lP: 42, lB: 0 },
    { t: .72, pit: 14, yaw: -3, rol: -5, sx: 14, sy: 0, sz: 2, hp: 7, hr: 2, RF: -10, RA: 70, RT: 52, RE: 50, RW: 10, LF: 22, LA: 78, LT: 6, LE: 40, LC: 20, rF: 58, rA: 16, rK: 52, rP: 4, lF: 2, lA: 7, lK: 82, lP: 30 },
    { t: 1, pit: 15, yaw: 0, rol: -1, sx: 15, sy: 5, sz: 0, hp: 10, hr: 0, RF: -16, RA: 54, RT: 20, RE: 56, RW: 0, RC: 30, RS: .5, LF: 16, LA: 56, LT: 4, LE: 58, LC: 30, LS: .5, rF: 35, rA: 7, rK: 24, rP: 2, rB: 0, lF: 14, lA: 7, lK: 80, lP: 20 }]),
  // tuck: both knees bent and apart, both elbows high, forearms hanging, one hand well above the other
  new Track([OFF_,
    { t: .17, pit: 10, yaw: 6, rol: 4, sy: -6, RF: -24, RA: 56, RT: 34, RE: 68, RC: 40, RS: .3, LF: 26, LA: 58, LT: 8, LE: 82, LC: 44, rF: 78, rA: 15, rK: 88, rP: 22, lF: -18, lA: 7, lK: 44, lP: 46, lB: 4 },
    { t: .45, pit: 9, yaw: 4, rol: 7, sx: 12, sy: 4, sz: -3, hp: 6, hr: -4, RF: -14, RA: 60, RT: 62, RE: 52, RP: 10, RC: 24, RS: .8, LF: 2, LA: 82, LT: 34, LE: 62, LP: 10, LC: 26, LS: .7, rF: 54, rA: 21, rK: 78, rP: 26, lF: 10, lA: 12, lK: 74, lP: 38, lB: 0 },
    { t: .72, pit: 12, yaw: 1, rol: 4, sx: 14, sy: 5, sz: -1, hp: 9, hr: -2, RF: -10, RA: 70, RT: 44, RE: 44, LF: 0, LA: 80, LT: 24, LE: 48, LC: 22, rF: 45, rA: 16, rK: 54, rP: 16, lF: 12, lA: 9, lK: 70, lP: 28 },
    { t: 1, pit: 15, yaw: 0, rol: 1, sx: 15, sy: 4, sz: 0, hp: 10, hr: 0, RF: -14, RA: 56, RT: 14, RE: 54, RC: 30, RS: .5, LF: 8, LA: 60, LT: 8, LE: 58, LC: 30, LS: .5, rF: 34, rA: 8, rK: 26, rP: 4, rB: 0, lF: 14, lA: 8, lK: 74, lP: 20 }]),
  // leap: long split, one arm thrown up and forward, the other swept back
  new Track([OFF_,
    { t: .17, pit: 15, yaw: 10, rol: -5, sy: -18, RF: -52, RA: 40, RT: 14, RE: 46, RC: 34, RS: .4, LF: 92, LA: 34, LT: -10, LE: 76, LC: 40, rF: 82, rA: 11, rK: 76, rP: 10, lF: -36, lA: 4, lK: 18, lP: 52, lB: 6 },
    { t: .45, pit: 15, yaw: 9, rol: -9, sx: 8, sy: -14, sz: 5, hp: 0, hr: 6, RF: -44, RA: 56, RT: 30, RE: 38, RP: 16, RC: 22, RS: .8, LF: 60, LA: 88, LT: -46, LE: 66, LC: 28, LS: .7, rF: 72, rA: 17, rK: 62, rP: 14, lF: -32, lA: 6, lK: 40, lP: 52, lB: 0 },
    { t: .72, pit: 14, yaw: 4, rol: -5, sx: 12, sy: -4, sz: 2, hp: 6, hr: 2, RF: -26, RA: 64, RT: 30, RE: 36, LF: 26, LA: 80, LT: -30, LE: 58, LC: 24, rF: 54, rA: 13, rK: 44, rP: 8, lF: -10, lA: 6, lK: 64, lP: 36 },
    { t: 1, pit: 15, yaw: 0, rol: -1, sx: 15, sy: 3, sz: 0, hp: 10, hr: 0, RF: -18, RA: 52, RT: 16, RE: 52, RC: 30, RS: .5, LF: 14, LA: 58, LT: -10, LE: 62, LC: 30, LS: .5, rF: 35, rA: 6, rK: 24, rP: 4, rB: 0, lF: 12, lA: 7, lK: 76, lP: 20 }])];
const ORDER = [0, 3, 1, 2, 0, 1, 3, 2, 1, 0, 2, 3];                      // which jump comes next: every one appears, none twice in a row
const SLIDE = new Track([ // sitting slide: right leg folded flat, left leg ahead with the knee up, back upright, right hand trailing on the roof, left arm thrown up
  { t: 0, y: .62, x: .02, z: .06, pit: 2, yaw: 2, rol: 1, sx: 18, sy: -4, sz: 2, hp: 0, RF: -18, RA: 50, RT: -8, RE: 40, RC: 24, RS: .5, LF: 30, LA: 64, LT: -40, LE: 70, LC: 24, LS: .5, rF: 62, rA: 24, rT: -30, rK: 104, rP: 24, lF: 78, lA: 10, lK: 66, lP: 4 },
  { t: .13, y: .225, x: .02, z: .10, pit: -10, yaw: 5, rol: 5, sx: 17, sy: -6, sz: 4, hp: -2, hr: -3, RF: -14, RA: 46, RT: -14, RE: 18, RP: 10, RW: -30, RC: 16, RS: .9, LF: 20, LA: 84, LT: -80, LE: 84, LC: 18, LS: .8, rF: 80, rA: 48, rT: -70, rK: 112, rP: 30, lF: 96, lA: 30, lT: -14, lK: 78, lP: 2 },
  { t: .24, y: .145, z: .10, pit: -13, yaw: 7, rol: 6, sx: 18, sy: -8, sz: 6, hp: -3, RF: -16, RA: 38, RT: -10, RE: 10, RW: -38, LF: 16, LA: 88, LT: -88, LE: 78, rF: 86, rA: 52, rT: -82, rK: 118, rP: 34, lF: 99, lA: 32, lT: -20, lK: 74, lP: 6 },
  { t: .60, y: .142, pit: -15, rol: 7, sx: 19, RF: -18, RA: 39, RE: 9, LF: 12, LA: 84, LT: -86, LE: 86, lF: 98, lK: 78 },
  { t: 1.0, y: .146, pit: -12, rol: 5, sx: 19, RF: -15, RA: 37, RE: 12, LF: 20, LA: 80, LT: -80, LE: 88, lF: 99, lK: 72 }]);
const HIT = new Track([ // stumbling over something: trunk thrown forward, arms windmilling, catching step
  { t: 0, y: .92, pit: 20, sx: 18, sy: -8, hp: 6, RF: -40, RA: 40, RT: 0, RE: 60, RC: 25, RS: .8, LF: 60, LA: 44, LT: 0, LE: 60, LC: 25, LS: .8, rF: 40, rA: 5, rK: 70, rP: 20, lF: -26, lA: 5, lK: 40, lP: 40 },
  { t: .10, y: .84, z: .04, pit: 44, rol: 6, sx: 30, sy: 12, sz: 6, hp: 18, RF: -70, RA: 62, RT: -10, RE: 40, RC: 14, RS: 1, LF: 104, LA: 46, LT: -10, LE: 34, LC: 14, LS: 1, rF: 66, rA: 8, rK: 74, rP: 6, lF: -36, lA: 9, lK: 62, lP: 44 },
  { t: .24, y: .78, z: .02, pit: 48, rol: -4, sx: 26, sy: -14, sz: -6, hp: 20, hr: 6, RF: 98, RA: 50, RT: -14, RE: 30, LF: 20, LA: 92, LT: -20, LE: 42, rF: 26, rA: 8, rK: 34, rP: 0, lF: 10, lA: 10, lK: 104, lP: 30 },
  { t: .40, y: .83, z: 0, pit: 34, rol: 3, sx: 20, sy: 12, sz: 3, hp: 12, hr: -3, RF: 26, RA: 86, RT: -12, RE: 48, LF: -46, LA: 66, LT: 0, LE: 44, rF: -26, rA: 5, rK: 38, rP: 40, lF: 66, lA: 8, lK: 70, lP: 6 },
  { t: .58, y: .90, pit: 19, rol: 0, sx: 11, sy: -6, sz: 0, hp: 5, hr: 0, RF: -34, RA: 40, RT: 6, RE: 78, RC: 40, RS: .2, LF: 30, LA: 36, LT: 10, LE: 84, LC: 40, LS: .2, rF: 40, rA: 4, rK: 100, rP: 30, lF: 6, lA: 4, lK: 30, lP: 5 }]);
const DEAD = new Track([ // knocked back, lands on the seat, props himself on his hands, head sinks
  { t: 0, y: .92, z: 0, pit: 4, sx: 24, hp: 20, RF: 62, RA: 40, RE: 50, RC: 16, RS: 1, LF: 58, LA: 44, LE: 40, LC: 16, LS: 1, rF: 34, rA: 8, rK: 30, rP: 6, lF: 14, lA: 8, lK: 30, lP: 14 },
  { t: .16, y: .74, z: .20, pit: -18, rol: 4, sx: 30, hp: 26, RF: 70, RA: 62, RE: 36, LF: 48, LA: 70, LE: 30, rF: 66, rA: 10, rK: 46, rP: 0, lF: 44, lA: 10, lK: 60, lP: 8 },
  { t: .38, y: .20, z: .46, pit: -34, rol: 3, sx: 20, sz: -3, hp: 16, RF: -18, RA: 26, RT: -26, RE: 10, RP: 40, RW: -60, RC: 10, RS: .8, LF: -24, LA: 22, LT: -26, LE: 8, LP: 40, LW: -50, LC: 10, LS: .8, rF: 84, rA: 10, rT: -6, rK: 52, rP: -4, lF: 100, lA: 8, lT: -6, lK: 98, lP: 0 },
  { t: .52, y: .150, z: .50, pit: -40, sx: 26, hp: 8, RF: -10, LF: -16, rF: 78, rK: 30, lF: 104, lK: 92, lP: -6 },
  { t: .75, y: .165, z: .50, pit: -31, sx: 24, hp: 26, RF: -14, LF: -18, rF: 82, rK: 40, lF: 106, lK: 102, lP: 0 },
  { t: 1.15, y: .162, z: .50, pit: -20, rol: 3, sx: 34, hp: 40, hy: 4, RF: 20, RA: 24, RT: 4, RE: 30, RP: 10, RW: 0, RC: 30, RS: .2, LF: 28, LA: 22, LT: 4, LE: 30, LP: 10, LW: 0, LC: 30, LS: .2, rF: 96, rK: 66, lF: 106, lK: 100 },
  { t: 1.8, y: .160, z: .50, pit: -14, rol: 2, sx: 44, hp: 58, hy: 8, RF: 48, RA: 14, RT: 12, RE: 34, RW: 22, LF: 52, LA: 12, LT: 14, LE: 30, LW: 24, rF: 104, rA: 12, rK: 92, lF: 108, lA: 9, lK: 102 }]);
const BL = { run: .13, jump: .13, fall: .22, land: .15, slide: .17, hit: .09, dead: .10, idle: .35 };

// How strongly each cloth mode of the mesh (runner_body.js) is excited by the pose. T: twist +, twist -, -, trunk bent; A: elbow bent, elbow straight, arm raised; L: knee bent, straight, hip flexed, extended
export class Modes {
  constructor() { this.T = new Float32Array(4); this.AR = new Float32Array(4); this.AL = new Float32Array(4); this.LR = new Float32Array(4); this.LL = new Float32Array(4); }
  update(p, fr) {
    const q = p.q, ax = (i, c) => 2 * Math.atan2(q[i * 4 + c], q[i * 4 + 3]), wrap = a => (a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a); conj(Q, 0, fr.q, 0); qmul(Q, 4, Q, 0, fr.q, B.chest * 4); const tw = wrap(2 * Math.atan2(Q[5], Q[7])), bend = -wrap(2 * Math.atan2(Q[4], Q[7])), T = this.T; T[0] = sat(tw / .42); T[1] = sat(-tw / .42);
    conj(Q, 0, fr.q, B.chest * 4); let hf = 0;
    for (const s of [1, -1]) { const k = s > 0 ? 'R' : 'L', A = s > 0 ? this.AR : this.AL, L = s > 0 ? this.LR : this.LL; const el = wrap(ax(B['fore' + k], 0)); A[0] = ss(.75, 1.85, el); A[1] = ss(.95, .15, el);
      qmul(Q, 4, Q, 0, fr.q, B['arm' + k] * 4); qrot(V, 0, Q, 4, 0, -1, 0); const up = Math.acos(Math.max(-1, Math.min(1, -V[1]))); A[2] = ss(.60, 1.65, up);
      const kn = -wrap(ax(B['shin' + k], 0)), hp = wrap(ax(B['thigh' + k], 0)); L[0] = ss(.60, 2.0, kn); L[1] = ss(.65, .05, kn); L[2] = ss(.35, 1.4, hp); L[3] = ss(.25, -.35, hp); hf += L[2] * .22; }
    T[3] = sat(ss(.20, .95, bend) + hf); return this;
  }
}
export function modeWeights(m, reg, seed, x) {                       // same selection as in the vertex shader (runner_mat.js); used by offline previews
  if (reg > 1) return [0, 0, 0, 0]; if (reg === 1) return x > 0 ? m.LR : m.LL; const A = x > 0 ? m.AR : m.AL; return seed === 128 ? [A[0], A[1], A[2], 0] : [m.T[0], m.T[1], A[2], m.T[3]];
}

//                flex abd twist elbow hz pron wrist curl spread
const LANDHI = [4, 66, -38, 96, 0, 6, 0, 38, .3], LANDLO = [-14, 44, 26, 42, 0, 12, -6, 24, .7];
export class Animator {
  constructor() {
    this.modes = new Modes(); this.tgt = new Pose(); this.out = new Pose(); this.off = new Float64Array(NJ * 4); this.offP = new Float64Array(3); this.v = new Float64Array(NP); this.sway = [0, 0, 0]; this.sv = [0, 0, 0]; this.pv = [0, 0, 0]; this.pp = [0, 0, 0]; this.clock = 0; this.wind = 0; this.twist = 0;
    this.state = ''; this.phase = .3; this.bt = 1; this.bd = .1; this.lead = 1; this.vy0 = 0; this.squash = 0; this.sqT = 0; this.fallV = 11; this.sside = 1; this.lean = 0; this.side = 0; this.snap = true; this.hood = 0; this.hoodV = 0; this.amp = 1; this.jump = 0; this.jumps = 0; this.deep = 0; this.sqA = 0; this.pw = new Float64Array(3);
  }
  // cycle phase of the right leg; contact events could be read from here (footfalls at phase 0 and .5)
  update(dt, st, fr) {
    let s = st.state; if (s === 'run' && st.speed < .6 && !st.frozen) s = 'idle';
    if (s !== this.state) { const from = this.state, air = from === 'jump' || from === 'fall';
      if (s === 'jump') { const p = this.phase % 1; this.lead = p > .5 || p < .02 ? 1 : -1; this.vy0 = st.vy || 0; this.jump = st.jump ?? ORDER[this.jumps++ % ORDER.length]; }          // the leg that is swinging forward leads
      if (s === 'slide') { const p = this.phase % 1; this.sside = air ? this.lead : p > .5 || p < .02 ? 1 : -1; if (this.snap) this.sside = 1; }      // either side, whichever leg is free; +1 = right hand down
      if ((s === 'run' || s === 'land') && (air || from === 'slide' || from === 'hit')) { if (air) { this.phase = this.lead > 0 ? 0 : .5; this.squash = .45 + .55 * sat((this.fallV - 4) / 7); this.deep = sat((this.fallV - 5) / 5); this.sqT = 0; this.sqA = .10; } else if (from === 'slide') { this.phase = this.sside < 0 ? 0 : .5; this.squash = .7; this.deep = 0; this.sqT = this.sqA = 0; } else this.phase = .62; }
      this.bt = 0; this.bd = BL[s] ?? .15; if (from === 'slide') this.bd = .24; if (from === 'land' && s === 'run') this.bd = .0001; if (from === 'idle') this.bd = .3; this.state = s; this.fresh = true; }
    this.clock += dt; if (s === 'jump' || s === 'fall') this.fallV = -(st.vy || 0); const f = Math.min(1, dt * 14), lag = st.frozen ? 1 : f; this.lean += ((st.lean || 0) - this.lean) * lag; this.side += ((st.side || 0) - this.side) * Math.min(1, dt * 10);
    const v = this.v, p = this.tgt, T = st.phaseT || 0; const windT = s === 'idle' ? .30 : s === 'dead' ? .25 : s === 'fall' ? 1.5 : Math.min(1.5, .3 + (st.speed || 0) / 20); this.wind += (windT - this.wind) * Math.min(1, dt * 6);
    if (s === 'run' || s === 'land') this.run(dt, st, v, p);
    else if (s === 'jump') { const w = st.w !== undefined ? st.w : this.vy0 > .5 ? Math.min(1.15, (1 - st.vy / this.vy0) * .5) : T / .8; JUMPS[this.jump].sample(w, v); if (this.lead < 0) mirrorParams(v); v[5] += this.lean * 10; v[13] += 3 * sin(T * 21); v[22] += 3 * sin(T * 19 + 1); apply(v, p); this.phase = this.lead > 0 ? .93 : .43; }
    else if (s === 'fall') { JUMPS[this.jump].sample(.72 + .1 * sin(T * 5), v); if (this.lead < 0) mirrorParams(v); const a = T * 11, g = ss(0, .25, T); v[12] += g * (28 * sin(a)); v[13] += g * (14 + 20 * cos(a)); v[15] += g * 10 * sin(a); v[21] += g * (28 * sin(a + 2)); v[22] += g * (14 + 20 * cos(a + 2)); v[30] += g * 22 * sin(a * .7); v[33] += g * 16 * cos(a * .7); v[36] -= g * 22 * sin(a * .7); v[39] -= g * 14 * cos(a * .7); v[9] += g * 10; v[5] += this.lean * 10; apply(v, p); }
    else if (s === 'slide') { SLIDE.sample(Math.min(T, 1), v); if (this.sside < 0) mirrorParams(v); const j = ss(.1, .3, T); v[0] += .0035 * j * sin(this.clock * 57); v[5] += this.lean * 9 + j * .8 * sin(this.clock * 31); v[12] += j * 2 * sin(this.clock * 41); v[22] += j * 5 * sin(this.clock * 8.3); v[21] += j * 6 * sin(this.clock * 6.1 + 1); apply(v, p); }
    else if (s === 'hit') { HIT.sample(T, v); v[5] += this.lean * 8; apply(v, p); }
    else if (s === 'dead') { DEAD.sample(T, v); const br = sin(this.clock * 3.1); v[6] += br * 1.5 * ss(.8, 1.5, T); apply(v, p); }
    else this.idle(st, v, p);
    // cross-fade
    const o = this.out; if (this.snap) { this.snap = this.fresh = false; o.copy(p); this.bt = 9; this.squash = 0; }
    if (this.fresh) { this.fresh = false; for (let i = 0; i < NJ * 4; i += 4) { conj(Q, 0, p.q, i); qmul(this.off, i, o.q, i, Q, 0); } for (let i = 0; i < 3; i++) this.offP[i] = o.p[i] - p.p[i]; }
    this.bt += dt; const x = sat(this.bt / this.bd), k = 1 - x * x * x * (x * (x * 6 - 15) + 10);
    if (k > 1e-4) { Q[12] = Q[13] = Q[14] = 0; Q[15] = 1; for (let i = 0; i < NJ * 4; i += 4) { qslerp(Q, 16, Q, 12, this.off, i, k); qmul(o.q, i, Q, 16, p.q, i); } for (let i = 0; i < 3; i++) o.p[i] = p.p[i] + this.offP[i] * k; } else o.copy(p);
    this.secondary(dt, st, o); fr.compute(o); this.modes.update(o, fr);
  }
  run(dt, st, v, p) {
    const sp = Math.max(st.speed || 0, .5), rate = .5 * cadence(sp) * (1 - .35 * this.squash), amp = sat((sp - 1) / 9); this.amp = amp; if (st.frozen) this.phase = st.phaseT % 1; else this.phase = (this.phase + rate * dt) % 1;      // cycles per second = steps / 2
    const f = Math.min(.36, STANCE * (.25 + .75 * amp) * rate / sp), ph = this.phase; this.sqT += dt; if (this.sqT > (this.sqA ? .11 : .09)) this.squash *= Math.exp(-dt * 7); if (this.squash < .004) this.squash = 0; const sq = this.squash * (this.sqA ? ss(0, this.sqA, this.sqT) : 1), dp = sq * this.deep, lean = this.lean;      // dp: the deep crouch after a jump (a slide ends higher). He sinks into it: were the first target the full crouch, the cross-fade would throw the standing foot out sideways
    const g = f => { f -= Math.floor(f); return f; }, can = q => (q < f ? q / f * F0 : F0 + (q - f) / (1 - f) * (1 - F0)), c0 = can(g(ph * 2) * .5);                                     // canonical phase within a step
    const sw = cos(TAU * (ph - .69)), sw2 = sin(TAU * (ph - .69)), drop = cos(TAU * (ph - .05)), A = .35 + .65 * amp;                  // sw = +1: right knee fully forward
    v.fill(0); v[0] = RUN_Y + (1 - amp) * .025 - BOB * (.4 + .6 * amp) * cos(TAU * (2 * c0 - F0)) - sq * .215 - dp * .235; v[1] = lean * .05 - .012 * drop; v[2] = .015 + sq * .07; v[3] = 7 + 5 * amp + sq * 15; v[4] = 10 * sw * A - lean * 16; v[5] = -4.5 * drop * A + lean * 18 + dp * this.lead * 6;
    v[6] = 5 + 4 * amp + 2.5 * cos(TAU * 2 * (ph - .12)) + sq * 14; v[7] = -23 * sw * A + lean * 6; v[8] = 4.5 * drop * A - lean * 5; v[9] = 3 + sq * 8 + 1.5 * cos(TAU * 2 * (ph - .2)); v[10] = 2.5 * sw - lean * 7; v[11] = lean * 4;
    for (const s of [1, -1]) { const o = s > 0 ? 12 : 21, c = -s * sw, d = -s * sw2, bk = sat(-c * .5 + .5);                             // c = +1: this arm fully forward
      v[o] = (-13 + 41 * c * A) - sq * 20; v[o + 1] = 19 + 14 * bk + 3 * s * lean * 4 + sq * 34 + 2 * d; v[o + 2] = 12 + 13 * c; v[o + 3] = (90 + 17 * c - 13 * d - 8 * Math.abs(c)) * (.55 + .45 * amp) * (1 - .38 * sq); v[o + 4] = 0; v[o + 5] = 8 + 8 * c; v[o + 6] = 5 + 9 * d; v[o + 7] = 82 - 6 * c; v[o + 8] = .05;
      if (dp > .01) { const hi = s === -this.lead, k = dp * dp * (3 - 2 * dp), to = hi ? LANDHI : LANDLO; for (let i = 0; i < 9; i++) v[o + i] += (to[i] - v[o + i]) * k; } }      // one arm up for balance, the other low and wide
    apply(v, p, false);
    for (const s of [1, -1]) { const q = g(s > 0 ? ph : ph + .5); const t = footPath(q, f, amp), st = q < f; const x = s * (.096 + .004 * amp + dp * .035) + v[1] * .4 - lean * .10 + s * lean * .02; legIK(p, s, x + (st ? 0 : s * .030 * sin(Math.PI * (q - f) / (1 - f))), Math.max(t[0] - sq * .05 * (st ? 0 : 1), LEG.ANKLE_Y - .004), t[1] + v[2] * 0, t[2], -.05 + lean * s * .12, t[3], .10 + Math.max(0, s * lean) * .1 + dp * dp * .72); }
  }
  idle(st, v, p) {
    const t = this.clock, br = sin(t * 1.75), sl = sin(t * .43), look = ss(1.2, 2.0, t % 9) * (1 - ss(4.4, 5.4, t % 9)); v.set(IDLE); v[1] = -.030 + .008 * sl; v[0] = HIP_Y - .012 + .002 * br; v[4] = -5 - look * 7; v[5] = -3.2 + .6 * sl; v[6] = 2 + 1.1 * br; v[7] = 2 - look * 17; v[8] = 3.4 - .7 * sl; v[9] = 3 - 2 * look; v[10] = -3 - 58 * look + 4 * sin(t * .31); v[11] = -3 * look;
    v[12] = 3 + 1.2 * br - look * 8; v[21] = 1 + 1.2 * br + look * 5; v[13] += br * .7; v[22] += br * .7; apply(v, p, false); legIK(p, -1, -.105, LEG.ANKLE_Y, .01, 0, -.16, 0, .10); legIK(p, 1, .150, LEG.ANKLE_Y, -.075, 0, -.30, 0, .30);
  }
  // cheap springs: cloth lag, hood flop
  secondary(dt, st, o) {
    if (dt <= 0) return; const h = Math.min(dt, 1 / 30); const w = this.pw; w[0] = o.p[0]; w[1] = o.p[1]; w[2] = o.p[2]; let ay = 0;
    for (let i = 0; i < 3; i++) { const vel = (w[i] - this.pp[i]) / h + (i === 1 ? (st.vy || 0) : i === 0 ? (st.vel ? st.vel.x : 0) : 0); let a = (vel - this.pv[i]) / h; if (this.cold !== false || st.frozen) a = 0; a = Math.max(-60, Math.min(60, a)); this.pv[i] = vel; this.pp[i] = w[i]; if (i === 1) ay = a; this.sv[i] += (-a * .16 - 260 * this.sway[i] - 17 * this.sv[i]) * h; this.sway[i] = Math.max(-.022, Math.min(.022, this.sway[i] + this.sv[i] * h)); }
    this.cold = false; this.hoodV += (ay * 1.5 - 240 * this.hood - 13 * this.hoodV) * h; this.hood = Math.max(-.30, Math.min(.42, this.hood + this.hoodV * h)); o.set(B.hood, -this.hood - .05 * this.wind * (1 + .6 * sin(this.clock * 13)), 0, .04 * sin(this.clock * 9.7) * this.wind);
    this.twist = this.v[7] * D;
  }
}
const IDLE = vec({ RA: 9, LA: 8, RT: 14, LT: 14, RE: 17, LE: 13, RC: 34, LC: 38, RP: 10, LP: 10, RW: 4, LW: 4 });
