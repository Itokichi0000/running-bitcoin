// Motion of ICHI, the clockwork courier. Every state writes a target pose; state changes are "inertialised": the jump between the old and the new pose is
// stored as an offset that decays, so any state can interrupt any other one smoothly.
//   run  : foot path (stance locked to the roof at st.speed, swing from joint-angle keys) -> leg IK. Short quick steps, forearms close, limbs that settle for a moment at the end of
//          every swing like the arms of a clockwork, head and hat as steady as a full cup. On the water (st.onBed): high quick steps, arms out
//   rest : keyframed joint parameters (degrees), mirrored at will. RI / LI bring a hand to the hat (arm IK), SP spins the whole figure
//   gears, key, glow of the box (glow: 0..1) and eyes run down with him when he is out
//   play : the title as a toy ("live"): acts from runner_acts.js, the head that follows a finger, the turntable under his feet. Nothing of it is computed before somebody has touched him, and .3 s after
//          the start of a run it is all gone: up to there and from there on every number is the same as if it did not exist
import { Pose, Frames, B, EX, LEG, ARM, HIP_Y, HAT, GEARS, qmul, qrot, qslerp, qaxis, NJ } from './runner_rig.js';
import { curve } from './runner_mesh.js';
import { ACTS, A, NA, take, mirror } from './runner_acts.js';
import { DES, onUse } from './who.js';
const D = Math.PI / 180, TAU = Math.PI * 2, sat = x => (x < 0 ? 0 : x > 1 ? 1 : x), ss = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); }, { cos, sin } = Math;

// ---------------------------------------------------------------- parameter vector
const NAMES = ['y', 'x', 'z', 'pit', 'yaw', 'rol', 'sx', 'sy', 'sz', 'hp', 'hy', 'hr',
  'RF', 'RA', 'RT', 'RE', 'RH', 'RP', 'RW', 'RC', 'RS', 'LF', 'LA', 'LT', 'LE', 'LH', 'LP', 'LW', 'LC', 'LS',      // arms: Flex Abd Twist Elbow Horizontal Pronation Wristflex Curl Spread
  'rF', 'rA', 'rT', 'rK', 'rP', 'rB', 'lF', 'lA', 'lT', 'lK', 'lP', 'lB',                                                 // legs: Flex (from world vertical) Abd Twist Knee Plantarflex toeBend
  'RI', 'LI', 'SP'];                                                                                                       // hand on the hat 0..1 (right, left), spin of everything about the vertical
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
const NEG = new Set(['x', 'yaw', 'rol', 'sy', 'sz', 'hy', 'hr', 'SP'].map(n => PI_[n])), TMP = new Float64Array(NP);
function mirrorParams(v) { TMP.set(v); for (let i = 0; i < NP; i++) v[i] = NEG.has(i) ? -TMP[i] : TMP[SWAP[i]]; return v; }

// ---------------------------------------------------------------- rig helpers
const Q = new Float64Array(24), V = new Float64Array(9), FK = new Frames();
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
function legFK(p, s, f, a, t, kn, pl, tb, sp) { const k = s > 0 ? 'R' : 'L', th = B['thigh' + k] * 4; Q[0] = Q[1] = Q[2] = 0; Q[3] = 1; if (sp) qaxis(Q, 0, 1, sp * D); qaxis(Q, 0, 0, f * D); qaxis(Q, 0, 2, s * a * D); qaxis(Q, 0, 1, s * t * D); conj(Q, 4, p.q, 0); qmul(p.q, th, Q, 4, Q, 0); p.set(B['shin' + k], -kn * D); p.set(B['foot' + k], -pl * D); p.set(B['toe' + k], tb * D); }
// head orientation is given in model space: neck and head share what is needed to get there from the current chest
function aimHead(p, pit, yaw, rol) { const q = p.q; qmul(Q, 0, q, 0, q, B.spine1 * 4); qmul(Q, 0, Q, 0, q, B.spine2 * 4); qmul(Q, 0, Q, 0, q, B.chest * 4); Q[8] = Q[9] = Q[10] = 0; Q[11] = 1; qaxis(Q, 8, 1, yaw); qaxis(Q, 8, 0, -pit); qaxis(Q, 8, 2, -rol); conj(Q, 4, Q, 0); qmul(Q, 8, Q, 4, Q, 8);   // chest -> head
  Q[12] = Q[13] = Q[14] = 0; Q[15] = 1; const n = B.neck * 4, h = B.head * 4; qslerp(q, n, Q, 12, Q, 8, .45); conj(Q, 4, q, n); qmul(q, h, Q, 4, Q, 8); }
const AO = { hz: 0, pron: 0, wf: 0, wd: 0, clavUp: 0, clavFw: 0 };
function armP(p, s, v, o) { const fl = v[o] * D, ab = v[o + 1] * D; AO.hz = v[o + 4] * D; AO.pron = v[o + 5] * D; AO.wf = v[o + 6] * D; const up = Math.max(0, ab - .5) * .34 + Math.max(0, fl - 1.0) * .22; AO.clavUp = up; AO.clavFw = fl * .16; p.arm(s, fl, ab - up * .8, v[o + 2] * D, v[o + 3] * D, AO); const c = v[o + 7] * D; p.fingers(s, c, c * 1.15, v[o + 8], sat(c * .75)); }
// two-bone IK of an arm: wrist to t (model space), elbow towards the pole, world orientation of the hand given by the direction of the fingers and of the palm; w blends from the pose that is there.
// FK must hold the frames of p (chest and collar bone)
function armSolve(p, s, tx, ty, tz, px, py, pz, fx, fy, fz, nx, ny, nz, w) {
  const k = s > 0 ? 'R' : 'L', q = p.q, cl = B['clav' + k] * 4, ar = B['arm' + k], fo = B['fore' + k], ha = B['hand' + k]; let dx = tx - FK.p[ar * 3], dy = ty - FK.p[ar * 3 + 1], dz = tz - FK.p[ar * 3 + 2]; const l1 = ARM.UPPER, l2 = ARM.FORE, L = Math.hypot(dx, dy, dz) || 1, Lc = Math.max(.12, Math.min(L, (l1 + l2) * .998)); dx /= L; dy /= L; dz /= L;
  const el = Math.PI - Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + l2 * l2 - Lc * Lc) / (2 * l1 * l2)))), al = Math.atan2(l2 * sin(el), l1 + l2 * cos(el)); let X = py * dz - pz * dy, Y = pz * dx - px * dz, Z = px * dy - py * dx; const n = 1 / (Math.hypot(X, Y, Z) || 1); X *= n; Y *= n; Z *= n; const yx = -dx, yy = -dy, yz = -dz;
  basisQuat(Q, 0, X, Y, Z, yx, yy, yz, Y * yz - Z * yy, Z * yx - X * yz, X * yy - Y * yx); qaxis(Q, 0, 0, -al); conj(Q, 4, FK.q, cl); qmul(Q, 8, Q, 4, Q, 0); qslerp(q, ar * 4, q, ar * 4, Q, 8, w);
  Q[8] = Math.sin(el / 2); Q[9] = Q[10] = 0; Q[11] = Math.cos(el / 2); qslerp(q, fo * 4, q, fo * 4, Q, 8, w); qaxis(Q, 0, 0, el);          // Q0 = forearm, world
  // hand: y = against the fingers, x = back of the hand (right) or palm (left)
  let hy = 1 / Math.hypot(fx, fy, fz); const Yx = -fx * hy, Yy = -fy * hy, Yz = -fz * hy; let ax = -s * nx, ay = -s * ny, az = -s * nz; hy = ax * Yx + ay * Yy + az * Yz; ax -= Yx * hy; ay -= Yy * hy; az -= Yz * hy; hy = 1 / (Math.hypot(ax, ay, az) || 1); ax *= hy; ay *= hy; az *= hy;
  basisQuat(Q, 8, ax, ay, az, Yx, Yy, Yz, ay * Yz - az * Yy, az * Yx - ax * Yz, ax * Yy - ay * Yx); conj(Q, 4, Q, 0); qmul(Q, 12, Q, 4, Q, 8); qslerp(q, ha * 4, q, ha * 4, Q, 12, w);
}
const P0 = [0, 0, 0], P1 = [0, 0, 0], P2 = [0, 0, 0], P3 = [0, 0, 0];
// a hand laid on the crown of the hat, fingers forward and in, palm down. Whoever has another head has another hold (who.js grip)
const GRIP = { p: [.165, HAT.y + .092, .058], pole: [1, .10, .45], f: [-.72, .16, -.62], n: [-.34, -1, .10], c: [.22, .30, .5, .25] };
function hatHand(p, s, w) { if (w < .01) return; const G = DES.grip || GRIP, c = G.c; FK.fkRange(p, 0, NJ); const h = B.head * 4, dir = (v, o) => qrot(o, 0, FK.q, h, s * v[0], v[1], v[2]); FK.toWorld(B.head, s * G.p[0], G.p[1], G.p[2], P0); dir(G.pole, P1); dir(G.f, P2); dir(G.n, P3); armSolve(p, s, P0[0], P0[1], P0[2], P1[0], P1[1], P1[2], P2[0], P2[1], P2[2], P3[0], P3[1], P3[2], w); p.fingers(s, c[0], c[1], c[2], c[3]); }
// kneeling: no knee may sink into the roof
function liftKnees(p) { FK.fkRange(p, 0, NJ); const lo = Math.min(FK.p[B.shinR * 3 + 1], FK.p[B.shinL * 3 + 1]) - .043; if (lo < 0) p.p[1] -= lo; }
// a hand at the key in his back; tw = how far the key is turned in this grip (rad)
const REACH = [-.020, .188];
function keyHand(p, s, w, tw) { if (w < .01) return; FK.fkRange(p, 0, NJ); const h = B.hips, c = cos(tw), n = sin(tw); const r = DES.reach || REACH; FK.toWorld(h, s * (.158 + .012 * c), r[0] - s * .035 * n, r[1], P0); qrot(P1, 0, FK.q, h * 4, s, .35, .35); qrot(P2, 0, FK.q, h * 4, -s, -.10 + .35 * n * s, .10); qrot(P3, 0, FK.q, h * 4, s * .10, -.55, -1); armSolve(p, s, P0[0], P0[1], P0[2], P1[0], P1[1], P1[2], P2[0], P2[1], P2[2], P3[0], P3[1], P3[2], w); p.fingers(s, .35 + .75 * w, .5 + .6 * w, 0, .75); }
// more holds for the acts (runner_acts.js): both sides of the box (it takes the hands along when it tips), the scarf at his throat, the hip, and a free point beside the chest
const HOLD = { // bone, wrist, elbow points to, fingers, palm; curl of the fingers. All for the right hand
  J: [B.box, [.218, -.268, .012], [1, -.05, -.20], [-.02, .22, 1], [-1, 0, 0], .06, .10, .6], K: [B.chest, [.098, .092, -.182], [1, -.70, .05], [-.42, .88, .24], [-.35, .10, 1], .95, .9, 0], L: [B.hips, [.222, .085, -.030], [1, .10, .55], [-.30, -.80, -.55], [-1, .10, .10], 1.1, 1.2, 0] };
function hold(p, s, w, h) { if (w < .01) return; const b = h[0] * 4, to = (v, o) => { qrot(o, 0, FK.q, b, s * v[0], v[1], v[2]); return o; }; FK.fkRange(p, 0, NJ); FK.toWorld(h[0], s * h[1][0], h[1][1], h[1][2], P0); to(h[2], P1); to(h[3], P2); to(h[4], P3); armSolve(p, s, P0[0], P0[1], P0[2], P1[0], P1[1], P1[2], P2[0], P2[1], P2[2], P3[0], P3[1], P3[2], w); if (w > .5 && h[5]) p.fingers(s, h[5], h[6], h[7], .5); }
const FREE = [B.chest, [0, 0, 0], [.90, -.72, .22], [0, 0, 0], [0, 0, 0]], point = (p, s, v, o) => { const w = v[o]; if (w < .01) return; const a = v[o + 4] * D, b = v[o + 5] * D, c = v[o + 6] * D, [, P, , F, N] = FREE; P[0] = v[o + 1]; P[1] = v[o + 2]; P[2] = v[o + 3]; F[0] = sin(a) * cos(b); F[1] = cos(a) * cos(b); F[2] = -sin(b); N[0] = -sin(c); N[2] = -cos(c); hold(p, s, w, FREE); };
function apply(v, p, legs = true) {
  const sp = v[44]; p.p[0] = v[1]; p.p[1] = v[0]; p.p[2] = v[2]; p.set(0, -v[3] * D, (v[4] + sp) * D, -v[5] * D); p.spine(-v[6] * D, v[7] * D, -v[8] * D); armP(p, 1, v, 12); armP(p, -1, v, 21); aimHead(p, v[9] * D, (v[10] + sp) * D, v[11] * D);
  if (legs) { legFK(p, 1, v[30], v[31], v[32], v[33], v[34], v[35], sp); legFK(p, -1, v[36], v[37], v[38], v[39], v[40], v[41], sp); if (v[0] < .95) { groundLeg(p, 1); groundLeg(p, -1); } } hatHand(p, 1, v[42]); hatHand(p, -1, v[43]); return p;
}

// ---------------------------------------------------------------- sprint: one leg, phase 0 = touch-down
const F0 = .088;                                                       // canonical stance fraction
const KEY = [ // phase, thigh, knee, foot pitch (toe down +), toe bend. Short steps: the knee never comes higher than the hip, the heel stays below the box, the swing slows down at both ends (a click of the clockwork)
  [.088, -23, 20, 52, 46], [.15, -27, 38, 80, 18], [.22, -22, 68, 94, 0], [.30, -6, 92, 90, 0], [.39, 18, 100, 72, 0], [.49, 41, 97, 46, 0], [.59, 57, 86, 22, 0], [.68, 62, 72, 8, 0], [.77, 61, 56, 1, 4], [.86, 53, 35, -4, 8], [.94, 40, 20, 1, 6], [1.0, 30, 22, 5, 0]];
const cyc = c => { const a = KEY.map(k => [k[0], k[c]]); return curve([[KEY[KEY.length - 2][0] - 1, KEY[KEY.length - 2][c]], [0, KEY[KEY.length - 1][c]], ...a, [1 + F0, KEY[0][c]]]); };
const kT = cyc(1), kK = cyc(2), kP = cyc(3), kB = cyc(4);
const NT = 128, TAB = new Float64Array((NT + 1) * 4);                  // swing table over [F0,1]: ankle dy, dz relative to the hip joint, pitch, toe
for (let i = 0; i <= NT; i++) { const f = F0 + (1 - F0) * i / NT, t = kT(f) * D, k = kK(f) * D; TAB[i * 4] = -(LEG.THIGH * cos(t) + LEG.SHIN * cos(t - k)); TAB[i * 4 + 1] = -(LEG.THIGH * sin(t) + LEG.SHIN * sin(t - k)); TAB[i * 4 + 2] = kP(f) * D; TAB[i * 4 + 3] = kB(f) * D; }
const BALL_Y = .082, BALL_Z = -.125, RUN_Y = .928, BOB = .030;
const hipAt = u => RUN_Y - BOB * cos(TAU * (2 * u - F0));                 // pelvis height, u = cycle phase of either leg
const ballFromAnkle = (y, z, pitch) => [y - (BALL_Y * cos(pitch) + -BALL_Z * sin(pitch)), z + (BALL_Z * cos(pitch) + BALL_Y * sin(pitch))];
const TD = ballFromAnkle(hipAt(0) + TAB[NT * 4], TAB[NT * 4 + 1], TAB[NT * 4 + 2]), TO = ballFromAnkle(hipAt(F0) + TAB[0], TAB[1], TAB[2]);
export const cadence = v => 2.30 + .118 * Math.max(v || 0, .5);   // footsteps per second: a courier takes many short steps; fewer than four in a second and he floats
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
// Each is one clear figure that a puppeteer would show: the hat stays level, the box upright, the ends of the movement are held for a moment.
const OFF_ = { t: 0, y: .955, pit: 8, yaw: 5, rol: -2, sx: 4, sy: -10, sz: 0, hp: 3, RF: -22, RA: 20, RT: 10, RE: 88, RP: 0, RC: 52, LF: 34, LA: 20, LT: 10, LE: 96, LC: 52, rF: 62, rA: 3, rK: 88, rP: 14, lF: -25, lA: 3, lK: 13, lP: 46, lB: 24 };
const DOWN = { t: 1, pit: 10, yaw: 0, rol: 0, sx: 9, sy: 2, sz: 0, hp: 5, hy: 0, hr: 0, RF: -10, RA: 38, RT: 14, RE: 66, RP: 0, RW: 0, RC: 36, RS: .3, LF: 14, LA: 38, LT: 10, LE: 70, LP: 0, LW: 0, LC: 36, LS: .3, rF: 34, rA: 6, rT: 0, rK: 24, rP: 4, rB: 0, lF: 13, lA: 6, lT: 0, lK: 74, lP: 20, lB: 0, RI: 0, LI: 0 };
const JUMPS = [
  // crane: one knee high and still, the other leg a long straight line, one hand on the hat, the other arm out like a wing
  new Track([OFF_,
    { t: .18, pit: 6, yaw: 3, rol: 2, sy: -5, RF: -20, RA: 46, RT: 16, RE: 48, RC: 30, RS: .4, LF: 60, LA: 40, LT: 0, LE: 100, LC: 34, LI: .75, rF: 82, rA: 8, rK: 104, rP: 34, lF: -26, lA: 3, lK: 8, lP: 56, lB: 4 },
    { t: .46, pit: 4, yaw: 2, rol: 4, sx: 5, sy: 0, sz: -2, hp: 4, RF: -26, RA: 64, RT: 10, RE: 26, RW: -14, RC: 18, RS: .8, LF: 60, LI: 1, rF: 86, rA: 12, rK: 112, rP: 42, lF: -17, lA: 4, lK: 6, lP: 58, lB: 0 },
    { t: .74, pit: 7, yaw: 1, rol: 2, sx: 7, sy: 2, RF: -20, RA: 58, RT: 12, RE: 36, RW: -6, LI: .55, rF: 62, rA: 10, rK: 72, rP: 18, lF: -2, lA: 5, lK: 34, lP: 36 }, DOWN]),
  // stride: a wide split in the air, arms opposite and nearly straight, like a paper figure
  new Track([OFF_,
    { t: .18, pit: 10, yaw: 7, rol: -3, sy: -14, RF: -42, RA: 24, RT: 10, RE: 46, RC: 30, RS: .3, LF: 66, LA: 26, LT: 4, LE: 58, LC: 30, LS: .3, rF: 80, rA: 6, rK: 58, rP: 14, lF: -36, lA: 4, lK: 14, lP: 54, lB: 4 },
    { t: .46, pit: 11, yaw: 6, rol: -5, sx: 7, sy: -12, sz: 2, hp: 2, RF: -52, RA: 34, RT: 14, RE: 26, RC: 20, RS: .6, LF: 74, LA: 34, LT: 2, LE: 30, LC: 20, LS: .6, rF: 78, rA: 9, rK: 26, rP: 22, lF: -42, lA: 6, lK: 22, lP: 58, lB: 0 },
    { t: .74, pit: 10, yaw: 3, rol: -2, sx: 8, sy: -4, RF: -30, RA: 40, RE: 44, LF: 40, LA: 40, LE: 48, rF: 56, rA: 8, rK: 28, rP: 10, lF: -12, lA: 6, lK: 58, lP: 40 }, DOWN]),
  // tuck: both knees drawn up under the box, one hand at the strap on his chest, the other arm trailing: a parcel that jumps
  new Track([OFF_,
    { t: .18, pit: 9, yaw: 3, rol: 2, sy: -4, RF: -24, RA: 40, RT: 20, RE: 50, RC: 34, RS: .3, LF: 40, LA: 24, LT: 40, LE: 118, LC: 60, rF: 82, rA: 10, rK: 112, rP: 30, lF: 10, lA: 8, lK: 82, lP: 46, lB: 0 },
    { t: .46, pit: 12, yaw: 2, rol: 4, sx: 14, sy: 2, sz: -2, hp: 5, RF: -36, RA: 58, RT: 24, RE: 30, RW: 10, RC: 22, RS: .7, LF: 36, LA: 20, LT: 52, LE: 126, LC: 66, rF: 92, rA: 14, rK: 126, rP: 30, lF: 74, lA: 14, lK: 122, lP: 36 },
    { t: .74, pit: 11, yaw: 1, rol: 2, sx: 11, sy: 2, RF: -20, RA: 54, RE: 42, LF: 26, LA: 34, LT: 24, LE: 92, LC: 44, rF: 60, rA: 10, rK: 74, rP: 14, lF: 34, lA: 9, lK: 96, lP: 26 }, DOWN]),
  // top: he turns once about himself like a spinning top, one arm rounded over the hat, the other in front of the sash
  new Track([OFF_,
    { t: .16, pit: 4, yaw: 0, rol: 0, sx: 2, sy: 10, RF: -8, RA: 58, RT: 0, RE: 40, RC: 28, RS: .4, LF: 42, LA: 34, LT: 24, LE: 84, LC: 34, rF: 60, rA: 26, rK: 104, rP: 44, lF: -8, lA: 2, lK: 8, lP: 54, lB: 6, SP: 30 },
    { t: .50, pit: 1, sx: 1, sy: 4, sz: 0, hp: 3, RF: 20, RA: 60, RE: 60, RC: 24, RS: .5, RI: .85, LF: 34, LA: 30, LT: 46, LE: 92, LC: 30, rF: 52, rA: 34, rK: 108, rP: 48, lF: -2, lA: 1, lK: 5, lP: 58, lB: 0, SP: 200 },
    { t: .82, pit: 6, sx: 5, sy: 0, RF: 0, RA: 52, RE: 58, RI: .35, LF: 20, LA: 44, LT: 20, LE: 70, rF: 46, rA: 14, rK: 54, rP: 16, lF: 6, lA: 5, lK: 40, lP: 34, SP: 345 }, { ...DOWN, SP: 360 }])];
const ORDER = [0, 1, 2, 3, 0, 2, 1, 3, 1, 0, 2, 3];                      // which jump comes next: every one appears, none twice in a row
const SLIDE = new Track([ // low on one knee: right shin flat on the roof, left foot ahead, box low, right hand presses the hat down. He throws himself into it turned to the side, the free hand skims the boards behind him, and he swings back to the front while the slide lasts
  { t: 0, y: .66, x: .01, z: .03, pit: 12, yaw: 8, rol: 3, sx: 14, sy: -4, sz: 0, hp: 5, RF: 30, RA: 50, RE: 80, RC: 24, RI: .5, LF: -20, LA: 40, LT: 0, LE: 40, LC: 28, LS: .4, rF: 44, rA: 14, rT: -10, rK: 116, rP: 40, lF: 70, lA: 6, lK: 70, lP: 4 },
  { t: .12, y: .365, z: .06, pit: 23, yaw: 21, rol: 9, sx: 20, sy: -4, sz: 5, hp: 5, hy: -12, RI: 1, LF: -34, LA: 40, LT: -10, LE: 12, LW: -30, LC: 18, LS: .8, rF: 46, rA: 17, rT: -14, rK: 134, rP: 58, rB: 22, lF: 92, lA: 9, lK: 66, lP: 0 },
  { t: .22, y: .310, z: .07, pit: 25, yaw: 23, rol: 12, sx: 23, sy: -4, sz: 7, hp: 4, hy: -14, LF: -32, LA: 36, LE: 8, LW: -38, rF: 51, rA: 19, rT: -16, rK: 140, rP: 60, rB: 26, lF: 98, lA: 10, lK: 62, lP: -4 },
  { t: .42, y: .312, pit: 23, yaw: 11, rol: 8, sy: -7, sz: 5, hy: -6, LF: -40, LA: 46, LE: 14, LW: -30, lF: 97, lK: 63 }, { t: .66, y: .316, pit: 21, yaw: 3, rol: 3, sy: -9, sz: 3, hy: 0, LF: -44, LA: 54, LE: 22 }, { t: 1.0, y: .318, pit: 21, yaw: 2, rol: 3, LF: -40, LA: 50, LE: 24, lF: 96, lK: 65 }]);
const HIT = new Track([ // runs into it with the chest: both arms fly forward over the load, the knees give, the hips drop by a hand's length; two short steps to catch himself, one hand behind him at the box, and he is back in time
  { t: 0, y: .88, pit: 20, sx: 6, sy: -4, hp: -8, RF: 40, RA: 40, RT: 0, RE: 50, RC: 20, RS: .8, LF: 58, LA: 44, LT: 0, LE: 60, LC: 25, LS: .6, rF: 40, rA: 5, rK: 70, rP: 20, lF: -26, lA: 5, lK: 40, lP: 40 },
  { t: .09, y: .74, z: .05, pit: 44, rol: 8, sx: 30, sy: 12, sz: 7, hp: 20, RF: 52, RA: 56, RT: -10, RE: 34, RC: 14, RS: 1, LF: 84, LA: 44, LT: -10, LE: 36, LC: 14, LS: 1, rF: 62, rA: 8, rK: 74, rP: 6, lF: -34, lA: 8, lK: 62, lP: 44 },
  { t: .23, y: .73, z: .03, pit: 42, rol: -7, sx: 21, sy: -12, sz: -5, hp: 14, hr: 4, RF: 74, RA: 48, RT: -14, RE: 34, LF: 10, LA: 76, LT: -14, LE: 44, rF: 26, rA: 8, rK: 34, rP: 0, lF: 10, lA: 9, lK: 100, lP: 30 },
  { t: .40, y: .82, z: 0, pit: 28, rol: 3, sx: 16, sy: 10, sz: 3, hp: 9, hr: -2, RF: 20, RA: 66, RT: -8, RE: 52, LF: -36, LA: 54, LT: 0, LE: 50, rF: -26, rA: 5, rK: 38, rP: 40, lF: 60, lA: 7, lK: 72, lP: 6 },
  { t: .58, y: .91, pit: 13, rol: 0, sx: 8, sy: -5, sz: 0, hp: 4, hr: 0, RF: -18, RA: 26, RT: 8, RE: 82, RC: 44, RS: .2, LF: 24, LA: 26, LT: 10, LE: 90, LC: 44, LS: .2, rF: 38, rA: 4, rK: 96, rP: 30, lF: 6, lA: 4, lK: 30, lP: 5 }]);
const DEAD = new Track([ // the spring has run down: a last half step, sinks to one knee, to both, sits on his heels, arms lie down, the head follows
  { t: 0, y: .93, z: 0, pit: 6, sx: 6, hp: 5, RF: -6, RA: 16, RT: 8, RE: 70, RC: 36, LF: 14, LA: 16, LT: 8, LE: 74, LC: 36, rF: 26, rA: 5, rK: 20, rP: 2, lF: -14, lA: 5, lK: 34, lP: 30 },
  { t: .34, y: .85, z: -.02, pit: 9, rol: 3, sx: 10, sy: 4, hp: 7, RF: 2, RA: 12, RE: 44, LF: 6, LA: 13, LE: 48, rF: 40, rA: 6, rK: 66, rP: 12, lF: 2, lA: 6, lK: 66, lP: 40, lB: 20 },
  { t: .72, y: .56, z: -.04, pit: 8, rol: 5, sx: 9, sy: 6, hp: 8, RF: 4, RA: 12, RE: 30, RC: 30, LF: 2, LA: 14, LE: 30, LC: 30, rF: 74, rA: 9, rK: 92, rP: 0, lF: 14, lA: 8, lK: 98, lP: 50, lB: 24 },
  { t: 1.05, y: .475, z: -.04, pit: 5, rol: 1, sx: 7, sy: 2, hp: 9, RF: 4, RE: 24, LF: 4, LE: 24, rF: 14, rA: 10, rK: 102, rP: 58, lF: 14, lA: 10, lK: 102, lP: 58, lB: 0 },
  { t: 1.50, y: .235, z: .09, pit: 7, rol: 0, sx: 10, sy: 0, hp: 11, RF: 8, RA: 12, RT: 10, RE: 26, RC: 34, LF: 8, LA: 12, LT: 10, LE: 26, LC: 34, rF: 66, rA: 14, rK: 156, rP: 62, lF: 66, lA: 14, lK: 156, lP: 62 },
  { t: 1.95, y: .222, z: .10, pit: 10, rol: 1, sx: 20, sy: 1, sz: 1, hp: 20, RF: 22, RA: 11, RE: 30, LF: 20, LA: 11, LE: 28, rF: 68, lF: 68 },
  { t: 2.30, y: .220, pit: 11, rol: 2, sx: 26, sz: 2, hp: 44, hy: 4, hr: 3, RF: 27, RE: 32, LF: 24, LE: 30 }, { t: 2.42, hp: 41 }, { t: 2.60, y: .219, sx: 28, hp: 52, hy: 5, hr: 4 }]);
const BL = { run: .13, jump: .12, fall: .22, land: .15, slide: .13, hit: .05, dead: .16, idle: .35 };

//                flex abd twist elbow hz pron wrist curl spread
const LANDHI = [20, 50, -10, 74, 0, 6, 0, 30, .4], LANDLO = [-28, 46, 14, 30, 0, 12, -10, 22, .7];
// the end of a swing: arrives, holds for a moment, tiny recoil
const mech = c => c * (1.30 - .30 * c * c) + .045 * sin(c * 9.4) * (1 - c * c);
const LEAVE = .3, HEEL = [-LEG.ANKLE_Y, .060], BALL = [-BALL_Y, BALL_Z], REST = [[.132, -.055, -.26, .26], [.098, .012, -.14, .10]], n5 = new Float64Array(5);      // where the feet rest on the title: outwards, back, toe-in (rad), knee outwards; right, left
const wrap = a => a - TAU * Math.round(a / TAU), lim = (x, m) => (x < -m ? -m : x > m ? m : x);
const R1 = GEARS[0].n / GEARS[1].n, R2 = GEARS[0].n / GEARS[2].n;        // the two small wheels both run on the big one
// how he takes a push (nudge), by the part that was touched: down (m/s), trunk (degrees/s, + away from the finger), twist (the touched side gives way), head, head aside, arms out, hip aside; kick at the box and at the hat (rad/s)
const PUSH = { hat: [1.0, 90, 0, 420, 60, 120, 0, 1.0, 3.2], face: [.4, 120, 60, 300, 330, 260, 0, 1.0, 2.2], box: [.8, 300, 170, -150, 0, 380, 0, 3.4, 1.2], key: [.5, 200, 280, -110, 0, 300, 0, 2.2, .8], arm: [.3, 80, 420, 60, 60, 240, 60, 1.4, .8],
  leg: [1.5, 60, 60, 60, 0, 300, 230, 1.6, 1.2], scarf: [.4, -270, 60, -360, 0, 380, 0, 1.4, 1.8], body: [.8, 320, 100, -170, 0, 420, 0, 2.6, 1.4] };
const WIND = 15;                                                        // the title: every 15 s he winds himself up (6 turns of the key) and looks back over his shoulder once
export class Animator {
  constructor() {
    this.tgt = new Pose(); this.out = new Pose(); this.off = new Float64Array(NJ * 4); this.offP = new Float64Array(3); this.v = new Float64Array(NP); this.sway = [0, 0, 0]; this.sv = [0, 0, 0]; this.pv = [0, 0, 0]; this.pp = [0, 0, 0]; this.pa = [0, 0, 0]; this.loose = [0, 0, 0, 0]; this.lv = [0, 0, 0, 0]; this.tas = new Float64Array(8); this.jw = [0, 0]; this.ex = new Float64Array(EX.length); this.rw = 1; this.clock = 0; this.wind = 0;
    this.state = ''; this.phase = .3; this.bt = 1; this.bd = .1; this.lead = 1; this.vy0 = 0; this.squash = 0; this.sqT = 0; this.fallV = 11; this.sside = 1; this.lean = 0; this.side = 0; this.snap = true; this.amp = 1; this.jump = 0; this.jumps = 0; this.deep = 0; this.sqA = 0; this.pw = new Float64Array(3);
    this.cue = null; this.w = new Float64Array(NA); this.w1 = new Float64Array(NA); this.w2 = new Float64Array(NA); this.w3 = new Float64Array(NA); this.X = new Float64Array(8); this.feet = [0, 1].map(() => ({ c: new Float64Array(6), n: new Float64Array(6), o: new Float64Array(6), yaw: 0, from: 0, u: 1, lift: 0 })); this.calm();
    this.wet = 0; this.gear = 0; this.key = 0; this.life = 1; this.spring = .6; this.click = 0;      // wet: on the water; gear, key: angles; life: 1 .. 0 when he is out; spring: how far he is wound up (0..1, title and first seconds); click: the last ticks
  }
  // cycle phase of the right leg; contact events could be read from here (footfalls at phase 0 and .5)
  update(dt, st, fr) {
    let s = st.state; if (s === 'run' && st.speed < .6 && !st.frozen) s = 'idle';
    if (s !== this.state) { const from = this.state, air = from === 'jump' || from === 'fall';
      if (s === 'jump') { const p = this.phase % 1; this.lead = p > .5 || p < .02 ? 1 : -1; this.vy0 = st.vy || 0; this.jump = st.jump ?? ORDER[this.jumps++ % ORDER.length]; }          // the leg that is swinging forward leads
      if (s === 'slide') { const p = this.phase % 1; this.sside = air ? this.lead : p > .5 || p < .02 ? 1 : -1; if (this.snap) this.sside = 1; }      // either side, whichever leg is free; +1 = right knee down, right hand at the hat
      if ((s === 'run' || s === 'land') && (air || from === 'slide' || from === 'hit')) { if (air) { this.phase = this.lead > 0 ? 0 : .5; this.squash = .45 + .55 * sat((this.fallV - 4) / 7); this.deep = sat((this.fallV - 5) / 5); this.sqT = 0; this.sqA = .10; } else if (from === 'slide') { this.phase = this.sside < 0 ? 0 : .5; this.squash = .7; this.deep = 0; this.sqT = this.sqA = 0; } else this.phase = .62; }
      if (this.live && s !== 'idle') this.leave();
      this.bt = 0; this.bd = BL[s] ?? .15; if (from === 'slide') this.bd = .24; if (from === 'land' && s === 'run') this.bd = .0001; if (from === 'idle') { this.bd = .3; this.jolt = 0; this.nu.fill(0); } this.state = s; this.fresh = true; }
    this.clock += dt; if (s === 'jump' || s === 'fall') this.fallV = -(st.vy || 0); const f = Math.min(1, dt * 14), lag = st.frozen ? 1 : f; this.lean += ((st.lean || 0) - this.lean) * lag; this.side += ((st.side || 0) - this.side) * Math.min(1, dt * 10); this.wet += ((st.onBed && s !== 'dead' ? 1 : 0) - this.wet) * (st.frozen ? 1 : Math.min(1, dt * 9));
    const v = this.v, p = this.tgt, T = this.T = st.phaseT || 0; const windT = s === 'idle' ? .22 : s === 'dead' ? .12 : s === 'fall' ? 1.5 : Math.min(1.5, .3 + (st.speed || 0) / 20); this.wind += (windT - this.wind) * Math.min(1, dt * 6);
    if (s !== 'dead') { this.life = 1; this.click = 0; } if (s !== 'idle' && s !== 'dead') this.spring += (1 - this.spring) * Math.min(1, dt * 2);
    this.turn(dt, st, s, T);
    if (s === 'run' || s === 'land') this.run(dt, st, v, p);
    else if (s === 'jump') { const w = st.w !== undefined ? st.w : this.vy0 > .5 ? Math.min(1.15, (1 - st.vy / this.vy0) * .5) : T / .8; JUMPS[this.jump].sample(w, v); if (this.lead < 0) mirrorParams(v); v[5] += this.lean * 9; v[4] -= this.lean * 8; apply(v, p); this.phase = this.lead > 0 ? .93 : .43; }
    else if (s === 'fall') { // legs pedal in the air, arms out, the hat held by one hand
      JUMPS[2].sample(.72 + .1 * sin(T * 5), v); if (this.lead < 0) mirrorParams(v); const a = T * 12, g = ss(0, .25, T); v[12] += g * 16 * sin(a); v[13] += g * (18 + 10 * cos(a)); v[21] += g * 10 * sin(a + 2); v[30] += g * 22 * sin(a * .7); v[33] += g * 16 * cos(a * .7); v[36] -= g * 22 * sin(a * .7); v[39] -= g * 14 * cos(a * .7); v[this.lead > 0 ? 43 : 42] = Math.max(v[this.lead > 0 ? 43 : 42], g); v[9] += g * 4; v[5] += this.lean * 9; apply(v, p); }
    else if (s === 'slide') { SLIDE.sample(Math.min(T, 1), v); if (this.sside < 0) mirrorParams(v); if (DES.nod) { const k = Math.min(1, T * 6); v[9] += DES.nod * k; v[6] -= DES.unbend * k; } const j = ss(.1, .3, T); const rt = j * (.35 + .65 * Math.exp(-T * 3)); v[0] += .0060 * rt * sin(this.clock * 57); v[5] += this.lean * 8 + rt * 1.3 * sin(this.clock * 31); v[6] += rt * 1.2 * sin(this.clock * 47); const o = this.sside > 0 ? 21 : 12; v[o] += j * 3 * sin(this.clock * 8.3); v[o + 1] += j * 4 * sin(this.clock * 6.1 + 1); apply(v, p); liftKnees(p); }
    else if (s === 'hit') { HIT.sample(T, v); v[5] += this.lean * 8; apply(v, p); }
    else if (s === 'dead') { // the movement comes in clicks that get slower; two last ticks when he already sits
      const r = 5.2 - Math.min(T, 2.6) * 1.1, q = T + .11 / r * sin(T * r * TAU); DEAD.sample(q, v); const k = (t, w) => Math.exp(-(((T - t) / w) ** 2)); this.click = k(3.05, .035) + .7 * k(3.75, .04); v[9] -= this.click * 5; v[11] += this.click * 3; v[21] += this.click * 5; v[24] += this.click * 5; apply(v, p); liftKnees(p); }
    else if (this.a) this.perform(dt, p, T); else this.idle(st, v, p, T, dt);
    // cross-fade
    const o = this.out; if (this.snap) { this.snap = this.fresh = false; o.copy(p); this.bt = 9; this.squash = 0; this.snapped = true; }
    if (this.fresh) { this.fresh = false; for (let i = 0; i < NJ * 4; i += 4) { conj(Q, 0, p.q, i); qmul(this.off, i, o.q, i, Q, 0); } for (let i = 0; i < 3; i++) this.offP[i] = o.p[i] - p.p[i]; }
    this.bt += dt; const x = sat(this.bt / this.bd), k = 1 - x * x * x * (x * (x * 6 - 15) + 10);
    if (k > 1e-4) { Q[12] = Q[13] = Q[14] = 0; Q[15] = 1; for (let i = 0; i < NJ * 4; i += 4) { qslerp(Q, 16, Q, 12, this.off, i, k); qmul(o.q, i, Q, 16, p.q, i); } for (let i = 0; i < 3; i++) o.p[i] = p.p[i] + this.offP[i] * k; if (s === 'hit' || s === 'slide' || s === 'dead' || (this.live && s !== 'idle')) { groundLeg(o, 1); groundLeg(o, -1); } } else o.copy(p);      // a pose between two poses may dip a foot into the roof
    if (this.live) this.table(dt, s, o);
    // clockwork: always exactly in step, never blended
    if (this.rw < 1 && dt > 0) { const a = 1 - this.rw; this.rw = Math.min(1, this.rw + dt / .75); this.key -= 3 * TAU * (a * a - (1 - this.rw) ** 2); }      // wound up in the middle of a run: the key spins three times round, the way he winds himself on the title, and runs out
    const G = this.gear; o.set(B.g0, G); o.set(B.g1, -G * R1 + .22); o.set(B.g2, -G * R2 + .44); o.set(B.key, 0, 0, this.key); o.set(B.hipg, -this.phase * TAU);
    this.secondary(dt, st, o); fr.ex.set(this.ex); fr.compute(o); if (DES.bail) { const y = DES.bail, h = B.hat * 3; qrot(V, 0, fr.q, B.head * 4, 0, y, 0); fr.p[h] += V[0]; fr.p[h + 1] += V[1]; fr.p[h + 2] += V[2]; qrot(V, 0, fr.q, B.hat * 4, 0, y, 0); fr.p[h] -= V[0]; fr.p[h + 1] -= V[1]; fr.p[h + 2] -= V[2]; fr.extras(); }      // a bail instead of a hat: it swings round its two pins and never leaves them
    else if (this.live && this.w[A.HL]) { qrot(V, 0, fr.q, B.hat * 4, 0, this.w[A.HL] * .01, 0); for (let i = 0; i < 3; i++) fr.p[B.hat * 3 + i] += V[i]; fr.extras(); }      // the hat leaves the head
  }
  // gears and key: they run with his speed, tick over on the title, and run down when he is out
  turn(dt, st, s, T) {
    if (s === 'dead') { this.life = T < 2.3 ? 1 - ss(.15, 2.3, T) * .94 : .06 * (1 - ss(2.3, 3.4, T)) + .30 * Math.exp(-(((T - 3.05) / .05) ** 2)) + .16 * Math.exp(-(((T - 3.75) / .05) ** 2)); this.gear += dt * 7 * this.life * (.5 + .5 * sin(T * 30)); this.key -= dt * 1.2 * this.life; return; }
    if (s === 'idle') { this.gear += dt * (.5 + 1.2 * this.spring) * (.6 + .4 * Math.sign(sin(this.clock * 9))); return; }
    this.gear += dt * (2.5 + (st.speed || 0) * .32); this.key -= dt * (.6 + (st.speed || 0) * .045);
  }
  run(dt, st, v, p) {
    const sp = Math.max(st.speed || 0, .5), wet = this.wet, rate = .5 * cadence(sp) * (1 - .35 * this.squash) * (1 + .16 * wet), amp = sat((sp - 1) / 9); this.amp = amp; if (st.frozen) this.phase = st.phaseT % 1; else this.phase = (this.phase + rate * dt) % 1;      // cycles per second = steps / 2
    const f = Math.min(.36, STANCE * (.25 + .75 * amp) * rate / sp), ph = this.phase; this.sqT += dt; if (this.sqT > (this.sqA ? .11 : .09)) this.squash *= Math.exp(-dt * 7.5); if (this.squash < .004) this.squash = 0; const sq = this.squash * (this.sqA ? ss(0, this.sqA, this.sqT) : 1), dp = sq * this.deep, lean = this.lean;      // dp: the deep crouch after a jump (a slide ends higher). He sinks into it: were the first target the full crouch, the cross-fade would throw the standing foot out sideways
    const g = f => { f -= Math.floor(f); return f; }, can = q => (q < f ? q / f * F0 : F0 + (q - f) / (1 - f) * (1 - F0)), c0 = can(g(ph * 2) * .5);                                     // canonical phase within a step
    const cs = cos(TAU * (ph - .69)), sw = mech(cs), sw2 = sin(TAU * (ph - .69)), drop = cos(TAU * (ph - .05)), A = .35 + .65 * amp;                  // sw = +1: right knee fully forward
    v.fill(0); v[0] = RUN_Y + (1 - amp) * .022 + wet * .022 - BOB * (.4 + .6 * amp) * cos(TAU * (2 * c0 - F0)) - sq * .200 - dp * .200; v[1] = lean * .05 - .009 * drop; v[2] = .012 + sq * .06; v[3] = 4.5 + 3.5 * amp + sq * 12 - wet * 2; v[4] = 7 * sw * A - lean * 15; v[5] = -3 * drop * A + lean * 16 + dp * this.lead * 5;
    v[6] = 3.5 + 3 * amp + 1.6 * cos(TAU * 2 * (ph - .12)) + sq * 12; v[7] = -15 * sw * A + lean * 6; v[8] = 3 * drop * A - lean * 5; v[9] = 4 + sq * 4; v[10] = -lean * 8; v[11] = lean * 5;                     // the trunk works against the hips; the head does not take part
    for (const s of [1, -1]) { const o = s > 0 ? 12 : 21, c = -s * sw, d = -s * sw2, hold = s > 0 ? 1 : .72;                             // c = +1: this arm fully forward. The left hand stays nearer to the strap
      v[o] = (4 + 25 * c * A * hold) - sq * 16; v[o + 1] = 15 + 5 * sat(-c * .5 + .5) + 2.5 * s * lean * 4 + sq * 28 + wet * 26; v[o + 2] = 16 + 7 * c; v[o + 3] = (97 + 9 * c - 7 * d) * (.62 + .38 * amp) * (1 - .34 * sq) * (1 - .30 * wet); v[o + 4] = 0; v[o + 5] = 8 + 6 * c; v[o + 6] = 6 + 5 * d; v[o + 7] = 56 - 6 * c - wet * 26; v[o + 8] = .08 + wet * .5; if (DES.run) { v[o + 1] += DES.run.abd * (1 - dp); v[o + 2] += DES.run.tw * (1 - dp); }
      if (dp > .01) { const hi = s === -this.lead, k = dp * dp * (3 - 2 * dp), to = hi ? LANDHI : LANDLO; for (let i = 0; i < 9; i++) v[o + i] += (to[i] - v[o + i]) * k; } }      // one arm forward for balance, the other low and wide
    apply(v, p, false);
    for (const s of [1, -1]) { const q = g(s > 0 ? ph : ph + .5); const t = footPath(q, f, amp), stn = q < f, u = stn ? 0 : sin(Math.PI * (q - f) / (1 - f)); const x = s * (.090 + .004 * amp + dp * .040 + wet * .022) + v[1] * .4 - lean * .10 + s * lean * .02; legIK(p, s, x + s * .024 * u, Math.max(t[0] - sq * .05 * (stn ? 0 : 1) + wet * .085 * u, LEG.ANKLE_Y - .004), t[1] - wet * .05 * u, t[2] - wet * .25 * u, -.05 + lean * s * .12, t[3], .10 + Math.max(0, s * lean) * .1 + wet * .28 + dp * dp * .72); }
  }
  // title: stands like a puppet at rest, breathes in small ticks. Left hand to the key, six turns, the seams brighten with every one; later he looks back over his left shoulder
  idle(st, v, p, T, dt) {
    T -= this.t0; const t = this.clock, c = T % WIND, br = sin(t * 1.75), sl = sin(t * .43), reach = ss(.9, 1.9, c) * (1 - ss(5.5, 6.4, c)), look = ss(7.6, 8.5, c) * (1 - ss(11.2, 12.2, c)) * this.free, n = (c - 2.0) / .56, on = n > 0 && n < 6, fr = on ? n - Math.floor(n) : 0, tw = on ? ss(0, .55, fr) * (1 - ss(.66, .98, fr)) : 0, push = on ? Math.exp(-(((fr - .52) / .10) ** 2)) : 0;
    const turns = n <= 0 ? 0 : n >= 6 ? 6 : Math.floor(n) + ss(0, .55, fr); this.key = this.key0 - Math.floor(T / WIND) * 6 * 1.396 - turns * 1.396; const up = T < WIND ? .30 + .70 * turns / 6 : .72 + .28 * turns / 6 - .28 * ss(12, 15, c) * 0; this.spring = up;
    v.set(IDLE); v[1] = -.022 + .006 * sl + .006 * reach; v[0] = HIP_Y - .010 + .0015 * br + .004 * push; v[4] = -4 + look * 14 + reach * 5; v[5] = -2.6 + .5 * sl + reach * 2; v[6] = 1 + .8 * br + 4 * reach - 1.6 * push; v[7] = 1 + look * 22 + reach * 20; v[8] = 2.6 - .5 * sl - reach * 10; v[9] = 3 - 1 * look + 2 * reach; v[10] = -2 + 92 * look + 3 * sin(t * .31) - 6 * reach; v[11] = 4 * look + reach * 3 + push * 1.2;
    v[12] = 4 + 1.0 * br; v[21] = 2 + 1.0 * br; v[13] += br * .5; v[22] += br * .5; if (this.live) { this.gaze(dt, v, 1); this.sit(null); } apply(v, p, false); keyHand(p, -1, reach, -.62 + 1.24 * tw); if (!this.live) { legIK(p, -1, -.098, LEG.ANKLE_Y, .012, 0, -.14, 0, .10); legIK(p, 1, .132, LEG.ANKLE_Y, -.055, 0, -.26, 0, .26); }
  }
  // ---------------------------------------------------------------- the title as a toy (live)
  // Everything here is measured in his own frame (he looks along -z). The turn of the whole figure (psi) is laid over the finished pose by runner.js: skin, scarf, light, shadow and motion vectors get it together
  calm() { this.live = this.seen = false; this.a = null; this.at = this.as = this.ak = this.ci = this.psi = this.psiV = this.yaw = this.yawV = this.goal = this.end = this.rest = this.et = this.lt = this.still = this.ft = this.gt = this.gl = this.ey = this.pull = this.air = this.va = this.vp = this.t0 = this.key0 = this.keyA = this.last = this.first = this.hv = this.jn = 0; this.eT = this.free = 1; this.grab = this.turned = false; this.X.fill(0); this.w.fill(0); this.gz = new Float64Array(8); this.pr = new Float64Array(5); this.jolt = 0; this.nu = new Float64Array(16); for (const f of this.feet) { f.c.fill(0); f.o.fill(0); f.yaw = 0; f.u = 1; } }
  // the first touch: from now on the feet have places of their own. They start where they are drawn at this moment
  wake() { if (this.live) return; this.live = true; FK.fkRange(this.out, 0, NJ); for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, b = B[i ? 'footL' : 'footR'] * 3, c = this.feet[i].c; c.fill(0); c[0] = s * FK.p[b] - REST[i][0]; c[1] = Math.max(0, FK.p[b + 1] - LEG.ANKLE_Y); c[2] = FK.p[b + 2] - REST[i][1]; if (Math.hypot(c[0], c[1], c[2]) < .004) c.fill(0); } this.grab = true; }
  // the pose of this moment becomes an offset that fades within bd seconds; half a spin that he has made already stays with him
  over(bd) { if (this.a) { const sp = this.w[A.SP] * D; this.yaw += sp; for (const f of this.feet) f.yaw += sp; if (sp) this.yawV = this.psiV; this.keyA = this.key; this.w[A.SP] = 0; } this.fresh = this.grab = this.turned = true; this.bt = 0; this.bd = bd; }
  act(name, side, k) { const a = ACTS[name]; if (!a || this.state !== 'idle') return false; const was = this.a; this.wake(); this.over(was ? .24 : .17); this.a = a; this.at = this.ci = this.jn = 0; this.keyA = this.key; this.ak = k; this.as = a.viewer && Math.abs(this.va) > .9 ? (this.va < 0 ? 1 : -1) : side < 0 ? -1 : 1; this.w[A.SP] = 0; return true; }
  // back to idle: he has a rest before he winds himself up again
  done(T, bd = .35) { this.over(bd); this.a = null; this.gl = this.ey = this.pull = this.air = 0; this.t0 = T - 12.3; this.key0 = this.key + 6 * 1.396; }
  stop() { if (this.a) this.done(this.T, .3); }
  // the run begins: turned to the front in LEAVE seconds, whatever he was doing
  leave() { if (this.a) this.over(1); this.a = null; this.yaw0 = wrap(this.yaw); this.lt = this.gl = this.ey = this.pull = this.air = this.psiV = 0; this.X.fill(0); }
  // a finger comes down on him: he gives way in the very same picture, like a doll on a spring, whatever he is doing, and is back after half a second. The acts begin later (they need a run-up) and lie on top of it.
  // The push comes from the camera: from behind it throws him forward, from in front back
  nudge(part, side = 0, k = 1) { if (this.state !== 'idle') return false; this.wake(); const f = -cos(this.va) * k, r = sin(this.va) * k, s = side * k, n = PUSH[part] || PUSH.body, V = this.nu, q = this.lv, to = [n[0] * k, n[1] * f, n[1] * r * .8 + n[6] * s, n[2] * side * f, n[3] * f, n[4] * s, n[3] * r * .6, n[5] * k]; this.jolt = .9;
    for (let i = 0; i < 8; i++) V[i + 8] = lim(V[i + 8] + to[i], i ? 540 : 1.8); const e = side || (this.clock * 3 % 2 > 1 ? 1 : -1); q[0] += n[7] * f; q[1] += n[7] * e * .9; q[2] -= n[8] * f; q[3] += n[8] * e * .8; return true; }
  recoil(dt, v) { const V = this.nu; this.jolt -= dt; if (this.jolt <= 0) { V.fill(0); return; } for (let i = 0; i < 8; i++) for (let n = Math.max(1, Math.ceil(dt * 239)), h = dt / n; n > 0; n--) { V[i + 8] += (-430 * V[i] - 13 * V[i + 8]) * h; V[i] += V[i + 8] * h; }
    v[0] -= V[0]; v[3] += V[1] * .25; v[6] += V[1] * .75; v[8] += V[2]; v[7] += V[3]; v[9] += V[4]; v[10] += V[5]; v[11] += V[6]; const a = Math.max(-4, V[7]); v[13] += a; v[22] += a; }
  look(yaw, pitch) { if (yaw === null || yaw === undefined) { if (this.seen) { this.seen = false; this.gz[0] = this.gz[1] = 0; } return; } if (this.state !== 'idle') return; this.wake(); this.seen = true; this.gz[0] = lim(yaw, 1.35); this.gz[1] = Math.max(-.50, Math.min(.40, pitch || 0)); }
  // angles count modulo a whole turn, he always takes the short way. A small change is followed at once (a finger drags him), a big one is a turn of its own
  face(a, secs) { if (this.state !== 'idle') return; const d = wrap(a - this.end); if (!this.live) { if (Math.abs(d) < 1e-4) return; this.wake(); } this.end += d; if (Math.abs(d) > .8 || secs) { this.rest = this.end - this.goal; this.et = 0; this.eT = secs || .30 + .16 * Math.abs(d); } }
  // the head follows in small teeth of the clockwork, the trunk goes a fifth of the way. v: any parameter vector (the first twelve are the same everywhere)
  gaze(dt, v, k) {
    const G = this.gz; this.gt -= dt; if (this.gt <= 0) { const a = G[0] - G[2], b = G[1] - G[3]; if (Math.abs(a) > .03 || Math.abs(b) > .03) { G[2] += lim(a, .17); G[3] += lim(b, .12); this.gt = .105; if (Math.abs(a) > .12) this.cue?.('tick', .15, 'head'); } }
    for (let i = 4; i < 6; i++) for (let n = Math.max(1, Math.ceil(dt * 239)), h = dt / n; n > 0; n--) { G[i + 2] += ((G[i - 2] - G[i]) * 1150 - G[i + 2] * 40) * h; G[i] += G[i + 2] * h; }
    this.free += ((this.seen || Math.abs(wrap(this.yaw)) > .6 ? 0 : 1) - this.free) * Math.min(1, dt * 4); const y = G[4] / D * k, l = lim(this.yawV * 7, 20); v[10] += y + l; v[9] -= G[5] / D * k; v[7] += y * .20 + l * .3; v[4] += y * .05; v[11] -= y * .05;
    const f = Math.min(38, Math.abs(this.psiV) * 4.2) * k; if (v !== this.w || !this.w[A.SP]) { v[13] += f; v[22] += f; v[15] *= 1 - f * .012; v[24] *= 1 - f * .012; }      // turned fast, the arms fly out
    if (this.jolt > 0) this.recoil(dt, v); this.lag(dt, v[3] + v[6], v[5] + v[8], v[9], v[10], v[11]);
  }
  // hat and box come a little later than the trunk and the head that carry them; the hat also turns on its ring
  lag(dt, pit, rol, hp, hy, hr) {
    const q = this.pr, X = this.X, w = this.w, on = !!this.a; if (dt <= 0) return; const r = i => (this.turned ? 0 : lim((n5[i] - q[i]) / dt, 700)); n5[0] = pit; n5[1] = rol; n5[2] = hp; n5[3] = hy * D + this.psi; n5[4] = hr;
    X[0] = (on ? w[A.BX] * D : 0) + r(0) * .00030; X[1] = (on ? -w[A.BR] * D : 0) + r(1) * .00035; X[2] = (on ? -w[A.HN] * D : 0) + r(2) * .00055; X[3] = (on ? -w[A.HT] * D : 0) + r(4) * .00055;
    const vy = r(3), dv = this.turned ? 0 : lim(vy - this.hv, 5); this.hv = vy; X[5] -= dv * .8; for (let n = Math.max(1, Math.ceil(dt * 239)), h = dt / n; n > 0; n--) { X[5] += (-150 * X[4] - 6.5 * X[5]) * h; X[4] = lim(X[4] + X[5] * h, .7); }
    const no = on ? w[A.NO] * this.ak : 0, t = this.clock; X[6] = no * (.045 + .055 * sin(t * 71)); X[7] = no * (.085 * sin(t * 53) + .04 * sin(t * 97 + 1)); q.set(n5); this.turned = false;
  }
  perform(dt, p, T) {
    const a = this.a, w = this.w, m = this.as < 0; this.at += dt; if (this.at >= a.len) { this.at = a.len; take(a, a.len, w); if (m) mirror(w); this.key = this.keyA - w[A.KY] * 2.4; this.done(T); return this.idle(null, this.v, p, T, dt); }
    const t = this.at, c = this.clock; take(a, t, w); if (m) mirror(w); w[A.J] *= this.ak; w[A.HL] *= Math.min(1.3, this.ak); for (; this.ci < a.cues.length && a.cues[this.ci][0] <= t; this.ci++) { const q = a.cues[this.ci]; this.cue?.(q[1], q[2] * this.ak, q[3]); }
    this.key = this.keyA - w[A.KY] * 2.4; this.gl = w[A.GL]; this.ey = w[A.EY]; this.pull = w[A.PL] * this.ak * this.as; this.air = w[A.AI]; w[0] += .0015 * sin(c * 1.75);
    this.sit(a, t, m); if (a.jog) this.jog(a.jog, t, w);
    if (w[A.LV] > .001) { const g = this.va / D, far = Math.abs(g), k = w[A.LV] * (a.viewer ? 1 : 1 - ss(70, 100, far)), y = a.viewer && far > 50 ? -this.as * Math.min(far, 108) : lim(g, 108), f = 1 - ss(50, 90, far); w[10] += (y - w[10]) * k; w[7] += y * .20 * k; w[4] += y * .09 * k; w[9] -= Math.max(-16, Math.min(24, this.vp / D)) * k; if (a.viewer) { w[6] += 15 * f * k; w[2] += .03 * f * k; w[9] += 9 * f * k; w[11] *= 1 - .3 * f; } }
    if (w[A.QV] > .001) { const q = w[A.QV]; w[5] += q * .55 * sin(c * 67); w[11] += q * .8 * sin(c * 53 + 1); w[0] += q * .0011 * sin(c * 83); w[12] += q * 1.5 * sin(c * 71); w[21] += q * 1.5 * sin(c * 61 + 2); w[13] += q * .8 * sin(c * 59); w[22] += q * .8 * sin(c * 73); }
    this.gaze(dt, w, a.look);
    p.p[0] = w[1]; p.p[1] = w[0] + w[A.J]; p.p[2] = w[2]; p.set(0, -w[3] * D, w[4] * D, -w[5] * D); p.spine(-w[6] * D, w[7] * D, -w[8] * D); armP(p, 1, w, 12); armP(p, -1, w, 21); const cu = w[A.CU] * D; if (cu) { p.add(B.clavR, 0, 0, cu); p.add(B.clavL, 0, 0, -cu); } aimHead(p, w[9] * D, w[10] * D, w[11] * D); p.set(B.box, -w[A.BX] * D - this.X[6], 0, -w[A.BR] * D + this.X[7]);
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, o = i ? A.LI : A.RI; point(p, s, w, o + 4); hold(p, s, w[o + 1], HOLD.J); hold(p, s, w[o + 2], HOLD.K); hold(p, s, w[o + 3], HOLD.L); hatHand(p, s, w[o]); }
  }
  // what the act wants from the feet. A foot that is moved while it stands is lifted on the way (seen from a moment before and after). On the way home (last stretch of the track) first one foot goes, then the other
  sit(a, t, m) {
    for (let i = 0; i < 2; i++) { const n = this.feet[i].n; if (!a) { n.fill(0); continue; } const q = (i > 0) !== m ? A.lX : A.rX, w = this.w3, t0 = a.t[a.t.length - 2], L = a.len - t0, at = x => (x <= t0 ? x : t0 + L * sat(((x - t0) / L - .46 * i) / .54)); take(a, at(t - .04), this.w1, q, q + 6); take(a, at(t), w, q, q + 6); take(a, at(t + .04), this.w2, q, q + 6); for (let k = 0; k < 6; k++) n[k] = w[q + k]; if (m && a.pivot && q === A.lX) { const f = n[0] / a.pivot, U = REST[1], R = REST[0]; n[0] += (U[0] - R[0]) * f; n[2] += (U[1] - R[1]) * f; n[4] += (R[2] - U[2]) / D * f; }
      const l = w[A.J] > 0 ? 0 : Math.min(.045, Math.hypot(this.w2[q] - this.w1[q], this.w2[q + 2] - this.w1[q + 2]) * 1.05) * (1 - ss(0, .05, n[1])); n[1] += l + w[A.J]; n[3] += l * 260; }
  }
  // running on the spot: a wheel that turns faster and faster drives knees, arms and trunk
  jog(j, t, w) {
    const u = t - j.t0, L = j.t1 - j.t0; if (u <= 0 || u >= L) return; const ph = j.f0 * u + (j.f1 - j.f0) * u * u / (2 * L), k = ss(0, .2, u) * (1 - ss(L - .07, L, u)), sn = sin(ph * TAU), st = Math.floor(ph * 2); if (st > this.jn) { this.jn = st; this.cue?.('clack', .30 + .5 * u / L, 'leg'); }
    for (let i = 0; i < 2; i++) { const h = Math.max(0, i ? -sn : sn) ** .8 * k, n = this.feet[i].n; n[1] += .20 * h; n[2] -= .11 * h; n[3] += 40 * h; } w[0] += (.022 * Math.abs(sn) - .008) * k; w[12] -= 36 * sn * k; w[21] += 36 * sn * k; w[7] += 8 * sn * k; w[4] -= 5 * sn * k; w[5] -= 2.5 * sn * k; w[15] += 6 * sn * k; w[24] -= 6 * sn * k;
  }
  // the turntable: where he faces, and the feet. A slow turn is followed in little steps, a fast one drags the soles round
  table(dt, s, o) {
    const w = this.w; if (s !== 'idle') { this.lt += dt; const x = sat(this.lt / LEAVE); this.psi = this.yaw = this.yaw0 * (1 - x * x * x * (x * (x * 6 - 15) + 10)); w[A.HL] *= Math.exp(-dt * 22); if (x >= 1) this.calm(); return; }
    this.et += dt; this.goal = this.end - this.rest * (1 - ss(0, this.eT, this.et)); const sp = this.a ? w[A.SP] * D : 0, b = lim(this.yawV * .25, 1.5), d = wrap(this.goal + (this.a ? w[A.YW] * D : 0) - this.yaw - b) + b, was = this.psi; this.yawV += (lim(d * 14, 25) - this.yawV) * (1 - Math.exp(-dt * 40)); if (Math.abs(d) < 2e-4 && Math.abs(this.yawV) < 4e-3) { this.yaw += d; this.yawV = 0; } else this.yaw += this.yawV * dt;
    this.psi = this.yaw + sp; if (dt > 0) this.psiV += (lim((this.psi - was) / dt, 25) - this.psiV) * Math.min(1, dt * 30); const V_ = Math.abs(this.yawV), J = this.a ? w[A.J] : 0; this.still = V_ < .3 ? this.still + dt : 0;
    if (this.grab) { this.grab = false; this.ft = 0; for (const f of this.feet) for (let k = 0; k < 6; k++) f.o[k] = f.c[k] - f.n[k]; this.last = Math.hypot(this.feet[0].o[0], this.feet[0].o[2]) > Math.hypot(this.feet[1].o[0], this.feet[1].o[2]) ? 1 : 0; }
    this.ft += dt; const F = this.feet, up = F[0].u < 1 || F[1].u < 1; for (let i = 0; i < 2; i++) { const f = F[i]; if (f.u < 1) { f.u = Math.min(1, f.u + dt / (.19 - Math.min(.07, V_ * .025))); const e = f.u * f.u * (3 - 2 * f.u); f.yaw = f.from + (this.yaw + lim(this.yawV * .10, .3) - f.from) * e; if (f.u === 1) this.cue?.('clack', .16, 'leg'); } if (J > .01) f.yaw += (this.yaw - f.yaw) * (1 - Math.exp(-dt * 18)); f.yaw = this.yaw - lim(this.yaw - f.yaw, .62); }
    if (!up && J <= 0 && !sp && V_ < 5) { const l0 = Math.abs(this.yaw - F[0].yaw) + (this.first ? .06 : 0), l1 = Math.abs(this.yaw - F[1].yaw) + (this.first ? 0 : .06), i = l1 > l0 ? 1 : 0, f = F[i]; if (Math.abs(this.yaw - f.yaw) > (this.still > .10 ? .03 : .34)) { f.u = 0; f.from = f.yaw; this.first = i ? 1 : 0; } }
    const kb = 1 - ss(0, this.bd, this.bt);
    for (let i = 0; i < 2; i++) { const s_ = i ? -1 : 1, f = F[i], { c, n, o: q } = f, R = REST[i], far = Math.hypot(q[0], q[2]), x = far > .015 ? sat((this.ft - (i === this.last ? .10 : 0)) / .17) : sat(this.ft / .14), e = 1 - x * x * (3 - 2 * x); for (let k = 0; k < 6; k++) c[k] = n[k] + q[k] * e; c[1] = Math.max(0, n[1] + q[1] * Math.min(e, kb)) + (far > .015 ? Math.min(.05, far * .5) * sin(Math.PI * x) : 0) + .042 * sin(Math.PI * f.u);
      const pit = c[3] * D, r = f.yaw - this.yaw, hd = s_ * R[2] - s_ * c[4] * D + r, P = pit > 0 ? BALL : HEEL, cp = cos(pit), sn = sin(pit), dy = P[0] - (P[0] * cp + P[1] * sn), dz = P[1] - (P[1] * cp - P[0] * sn), X = s_ * (R[0] + c[0]), Z = R[1] + c[2], cr = cos(r), sr = sin(r);
      const low = 1 - ss(.30, .75, o.p[1]);
      Q[8] = Q[9] = Q[10] = 0; Q[11] = 1; qaxis(Q, 8, 1, hd); qaxis(Q, 8, 0, -pit); legSolve(o, s_, X * cr + Z * sr + dz * sin(hd), LEG.ANKLE_Y + dy + c[1], Z * cr - X * sr + dz * cos(hd), s_ * (R[3] + c[5] * .02), .35 + 1.1 * low, -1 + .7 * low); o.set(B[i ? 'toeL' : 'toeR'], pit > 0 ? pit * .95 * (1 - ss(.01, .08, c[1])) : 0); }      // he sits: the knees point up
  }
  // cheap spring: lag of hem and sleeves
  secondary(dt, st, o) {
    if (dt <= 0) return; const h = Math.min(dt, 1 / 30), n = Math.max(1, Math.ceil(h * 239)), e = h / n, w = this.pw;      // all springs in steps of 1/240 s: they swing alike at 60, 120 and 144 pictures a second
    w[0] = o.p[0]; w[1] = o.p[1]; w[2] = o.p[2];
    for (let i = 0; i < 3; i++) { const vel = (w[i] - this.pp[i]) / h + (i === 1 ? (st.vy || 0) : i === 0 ? (st.vel ? st.vel.x : 0) : 0); let a = (vel - this.pv[i]) / h; if (this.cold !== false || st.frozen) a = 0; a = Math.max(-60, Math.min(60, a)); this.pv[i] = vel; this.pp[i] = w[i]; this.pa[i] += (a - this.pa[i]) * (1 - Math.exp(-h * 55)); for (let s = 0; s < n; s++) { this.sv[i] += (-a * .20 - 220 * this.sway[i] - 14 * this.sv[i]) * e; this.sway[i] = Math.max(-.028, Math.min(.028, this.sway[i] + this.sv[i] * e)); } }
    // the box hangs on two straps and the hat sits on a padded ring: both answer every step a moment later. Springs with little damping, so that he rattles; bx, bz: the box swings out at the bottom and rolls, hx, hz: the hat nods and tilts
    const X = this.X, k = st.frozen ? 0 : 1, ay = Math.max(-90, Math.min(90, this.pa[1])), ax = this.pa[0], q = this.loose, w2 = this.lv, run = st.speed || 0, tick = this.amp && !st.frozen && run > 1 ? sin(this.phase * TAU * 4) * .10 * Math.min(1, run / 20) : 0;
    for (let i = 0; i < 4; i++) { const goal = i === 0 ? ay * .0013 + tick * .02 : i === 1 ? -ax * .0016 : i === 2 ? -ay * .0010 : ax * .0012, l = L_LIM[i] + Math.abs(X[i]) * 1.5; for (let s = 0; s < n; s++) { w2[i] += ((goal * k + X[i] - q[i]) * L_K[i] - w2[i] * L_D[i]) * e; q[i] = Math.max(-l * (i & 1 ? 1 : .45), Math.min(l, q[i] + w2[i] * e)); } if (this.snapped) q[i] = w2[i] = 0; }
    // tassels: two pendulums of 12 cm (about 9 rad/s) on the box. The wake draws them out backwards, every step and every change of lanes sets them swinging; the left one is a little lazier, so they never swing in step
    const T = this.tas, beat = Math.min(1, run / 18) * k; for (let s = 0; s < 2; s++) { const j = s * 4, w = s ? 78 : 92, gx = (-.10 - .010 * run + .07 * sin(this.clock * 7.1 + s * 2) * this.wind - .12 * beat * sin(this.phase * TAU * 2 + s) + ay * .0016) * k - Math.min(.9, this.psiV * this.psiV * .02), gz = (.17 * beat * sin(this.phase * TAU + s * .8) - ax * .016 + .05 * sin(this.clock * 5.3 + s * 4) * this.wind) * k - Math.max(-.6, Math.min(.6, this.psiV * .045));
      for (let i = 0; i < n; i++) { T[j + 1] += ((gx - T[j]) * w - T[j + 1] * 4.2) * e; T[j] = Math.max(-1.1, Math.min(.04, T[j] + T[j + 1] * e)); T[j + 3] += ((gz - T[j + 2]) * w - T[j + 3] * 3.4) * e; T[j + 2] = Math.max(-.8, Math.min(.8, T[j + 2] + T[j + 3] * e)); } if (this.snapped || k === 0) { T[j] = gx; T[j + 2] = gz; T[j + 1] = T[j + 3] = 0; } o.set(s ? B.tasL : B.tasR, T[j], 0, T[j + 2]); }
    const f = DES.swing ?? 1; o.set(B.box, -(q[0] * f + X[6]), 0, q[1] * f + X[7]); if (DES.bail) o.set(B.hat, 2.2 * q[2], 0, 0); else o.set(B.hat, q[2], X[4], q[3]);
    // what only some outfits have (it costs nothing to let it turn all the time). Pinwheels at the box: faster with his speed, against each other. Jaw of the lion: thrown open by a push from below, falls shut and claps once more; in 'present' it claps for the audience
    const J = this.jw, X3 = this.ex, spin = (2 + .55 * run) * h * k; X3[0] = (X3[0] + spin) % TAU; X3[1] = (X3[1] - spin * .93) % TAU; const show = this.a === ACTS.present && this.at > .42 && this.at < .60 ? .46 : 0, jg = Math.max(0, ay - 6) * .012 * k + show; for (let s = 0; s < n; s++) { J[1] += ((jg - J[0]) * 460 - J[1] * 13) * e; J[0] += J[1] * e; if (J[0] < 0) { J[0] = 0; J[1] *= -.34; } else if (J[0] > .49) { J[0] = .49; J[1] = 0; } } if (this.snapped || (k === 0 && !show)) J[0] = J[1] = 0; X3[2] = J[0]; DES.turn?.(this, X3, run, dt);
    this.cold = false;
  }
}
const L_K = [620, 520, 900, 760], L_D = [15, 13, 20, 18], L_LIM = [.10, .075, .075, .06];      // box swing, box roll, hat nod, hat tilt: stiffness, damping, furthest angle (rad; the roll goes as far to one side as to the other)
const REST_ = { RA: 11, LA: 10, RT: 14, LT: 14, RE: 20, LE: 16, RC: 34, LC: 38, RP: 10, LP: 10, RW: 4, LW: 4 }; let IDLE = null; onUse(d => { IDLE = vec({ ...REST_, ...d.stand }); });
