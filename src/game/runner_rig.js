// Skeleton of ICHI, the clockwork courier. Own tiny FK/IK (no scene graph): every joint has a local quaternion expressed in ANATOMICAL axes
// (neutral = standing, arms hanging, all frames parallel to the model axes; he faces -z, his right is +x):
//   +rx = flexion of hip / shoulder / elbow, extension of the spine; -rx = knee flexion;  y = axial twist;  z = abduction (sign * side).
// The mesh is modelled in the BIND pose (half-flexed limbs = the middle of the range used while running, which halves skinning errors of his clothes; wood, lacquer and brass are rigid on their bone).
// Beside the joints there are turning parts (gears, key: set every frame by the animator) and the two tails of the scarf (written by the cloth, runner_scarf.js).

import { DES, onUse } from './who.js';
const R = [], IDX = {};
const bone = (name, parent, x, y, z) => { IDX[name] = R.length; R.push({ name, parent: parent === null ? -1 : IDX[parent], o: [x, y, z] }); };
export const LEG = { THIGH: .432, SHIN: .418, HIP_X: .088, ANKLE_Y: .110 };
export const ARM = { UPPER: .275, FORE: .250, SHO_X: .182 };
export const HIP_Y = LEG.THIGH + LEG.SHIN + LEG.ANKLE_Y;           // .960
export const FINGERS = [ // MCP in hand space (right hand; fingers point to -y, palm faces -x, thumb side is -z), length, base radius, splay (rad about x)
  { n: 'ix', p: [-.001, -.084, -.0285], l: .076, r: .0088, s: -.08 },
  { n: 'mi', p: [.001, -.088, -.0095], l: .086, r: .0090, s: -.02 },
  { n: 'ri', p: [.000, -.085, .0095], l: .079, r: .0087, s: .04 },
  { n: 'pi', p: [-.003, -.078, .0280], l: .062, r: .0078, s: .11 },
];
export const THUMB = { p: [-.010, -.026, -.030], l: .080, r: .0100 };
// the lacquer box in the frame of the chest: centre and half sizes. Everything that must keep clear of it (scarf, arms, light) reads it from here
export const BOX = { c: [0, -.035, .224], h: [.180, .200, .120], lid: .130, pivot: [0, .128, .100] };      // pivot: where the straps hold it (chest frame). It rattles and swings about this point: bone 'box'
export const BOXO = BOX.c.map((v, i) => v - BOX.pivot[i]);          // centre of the box in the frame of its own bone
export const HAT = { y: .112, z: -.004, R: .262, H: .128 };          // rim plane above the head joint, radius, height
export const SCARF = { N: 15, W: .112, SEG: [.104, .086], WT: [.112, .112], mantle: 0 }, SCARF0 = { ...SCARF };          // two tails (right long, left short): bones along, width (of the things of the shop, and of either tail), spacing; mantle 1: the left one is half a coat

bone('hips', null, 0, HIP_Y, 0);
bone('spine1', 'hips', 0, .085, .010); bone('spine2', 'spine1', 0, .105, .004); bone('chest', 'spine2', 0, .110, .002);
bone('neck', 'chest', 0, .190, .006); bone('head', 'neck', 0, .078, -.012);
for (const [s, k] of [['R', 1], ['L', -1]]) {
  bone('clav' + s, 'chest', k * .03, .146, -.008); bone('arm' + s, 'clav' + s, k * (ARM.SHO_X - .03), -.004, .008);
  bone('fore' + s, 'arm' + s, 0, -ARM.UPPER, 0); bone('hand' + s, 'fore' + s, 0, -ARM.FORE, 0);
  for (const f of FINGERS) { bone(f.n + s, 'hand' + s, k * f.p[0], f.p[1], f.p[2]); bone(f.n + '2' + s, f.n + s, 0, -f.l * .47, 0); }
  bone('th' + s, 'hand' + s, k * THUMB.p[0], THUMB.p[1], THUMB.p[2]); bone('th2' + s, 'th' + s, 0, -THUMB.l * .55, 0);
  bone('thigh' + s, 'hips', k * LEG.HIP_X, 0, 0); bone('shin' + s, 'thigh' + s, 0, -LEG.THIGH, 0); bone('foot' + s, 'shin' + s, 0, -LEG.SHIN, 0); bone('toe' + s, 'foot' + s, 0, -.082, -.125);
}
// turning parts: three meshing gears behind the windows of the box (one bone drives the pair left and right), the key at the lower back, the gear at the hip joints
export const GEARS = [{ y: -.022, z: .014, r: .055, n: 22 }, { y: .050, z: -.036, r: .035, n: 14 }, { y: .038, z: .062, r: .025, n: 10 }];      // in the box frame
bone('box', 'chest', ...BOX.pivot); bone('hat', 'head', 0, 0, 0);        // both hang loose: small rotations by springs, Animator.secondary()
GEARS.forEach((g, i) => bone('g' + i, 'box', 0, BOXO[1] + g.y, BOXO[2] + g.z));
export const KEY = [0, -.012, .128]; bone('key', 'hips', ...KEY); bone('hipg', 'hips', 0, -.004, .002);
export const TASSEL = [.160, .118, BOX.h[2] + .011];              // where the cord is knotted to the box, right side (box frame): a tassel swings below it
bone('tasR', 'box', BOXO[0] + TASSEL[0], BOXO[1] + TASSEL[1], BOXO[2] + TASSEL[2]); bone('tasL', 'box', BOXO[0] - TASSEL[0], BOXO[1] + TASSEL[1], BOXO[2] + TASSEL[2]);
export const NJ = R.length;                                        // animated joints
// helpers: half-rotation joints that keep volume at bends, and a forearm twist
const H = [];
const helper = (name, a, b, t = .5) => { IDX[name] = R.length; R.push({ name, parent: -2, o: [0, 0, 0] }); H.push([IDX[name], IDX[a], IDX[b], t]); };
for (const s of ['R', 'L']) { helper('sho' + s, 'clav' + s, 'arm' + s, .5); helper('elb' + s, 'arm' + s, 'fore' + s, .5); helper('wri' + s, 'fore' + s, 'hand' + s, .5); helper('hip' + s, 'hips', 'thigh' + s, .5); helper('knee' + s, 'thigh' + s, 'shin' + s, .5); helper('ank' + s, 'shin' + s, 'foot' + s, .5); }
export const NF = R.length;                                        // everything after this is written by the cloth
for (let t = 0; t < 2; t++) for (let i = 0; i < SCARF.N; i++) { IDX['sc' + t + '_' + i] = R.length; R.push({ name: 'sc' + t + '_' + i, parent: -3, o: [0, 0, 0] }); }
// turning parts of the things and costumes of the shop. They stand behind all others, so that no number moves: name, parent, place in its frame, axis they turn about (0 x, 1 y, 2 z), lean of that axis (about z, about x). Frames.ex holds their angles
export const PIN = [.188, .208, .150], JAW = [0, .118, .020], EX = [];      // pinwheels: right one, seen from the middle of the box; jaw of the lion: opens by + about x
const extra = (name, parent, x, y, z, ax, rz = 0, rx = 0) => { IDX[name] = R.length; EX.push([R.length, IDX[parent], ax, rz, rx]); R.push({ name, parent: -4, o: [x, y, z] }); };
extra('pinR', 'box', BOXO[0] + PIN[0], BOXO[1] + PIN[1], BOXO[2] + PIN[2], 2, -.10, .16); extra('pinL', 'box', BOXO[0] - PIN[0], BOXO[1] + PIN[1] - .014, BOXO[2] + PIN[2], 2, .10, .16); extra('jaw', 'hat', ...JAW, 0);
export const B = IDX, BONES = R; export let NB = 0; let PARENT = null, OFF = null;
// another courier: the joints stay, his own turning parts and the bones of his cloth stand behind them (parent -5)
const OWN = R.length, TURN = EX.length;
onUse(d => {
  for (const b of R.splice(OWN)) delete IDX[b.name]; EX.length = TURN; Object.assign(SCARF, SCARF0, d.scarf); R[IDX.key].o = d.key || KEY;
  for (const b of d.bones || []) extra(b.name, b.parent, ...b.at, b.ax, b.rz, b.rx); for (const name of d.loose || []) { IDX[name] = R.length; R.push({ name, parent: -5, o: [0, 0, 0] }); }
  NB = R.length; PARENT = new Int16Array(R.map(b => b.parent)); OFF = new Float64Array(R.flatMap(b => b.o)); });

// --- quaternion helpers on flat arrays (x,y,z,w) ------------------------------------------------
export function qmul(o, oi, a, ai, b, bi) {
  const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
  o[oi] = aw * bx + ax * bw + ay * bz - az * by; o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx; o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw; o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
export function qslerp(o, oi, a, ai, b, bi, t) {                    // nlerp with shortest path: enough for blends
  const d = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3], s = d < 0 ? -t : t, u = 1 - t;
  const x = a[ai] * u + b[bi] * s, y = a[ai + 1] * u + b[bi + 1] * s, z = a[ai + 2] * u + b[bi + 2] * s, w = a[ai + 3] * u + b[bi + 3] * s, l = 1 / Math.hypot(x, y, z, w);
  o[oi] = x * l; o[oi + 1] = y * l; o[oi + 2] = z * l; o[oi + 3] = w * l;
}
const T = new Float64Array(8);
export function qrot(o, oi, q, qi, x, y, z) {                       // rotate vector
  const qx = q[qi], qy = q[qi + 1], qz = q[qi + 2], qw = q[qi + 3]; const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[oi] = x + qw * tx + qy * tz - qz * ty; o[oi + 1] = y + qw * ty + qz * tx - qx * tz; o[oi + 2] = z + qw * tz + qx * ty - qy * tx;
}
// post-multiply q[qi] by a rotation about a principal axis (0 x, 1 y, 2 z)
export function qaxis(q, qi, ax, a) { T[4] = T[5] = T[6] = 0; T[4 + ax] = Math.sin(a * .5); T[7] = Math.cos(a * .5); T[0] = q[qi]; T[1] = q[qi + 1]; T[2] = q[qi + 2]; T[3] = q[qi + 3]; qmul(q, qi, T, 0, T, 4); }

// A pose: local quaternions of the NJ joints + root position
export class Pose {
  constructor() { this.q = new Float64Array(NJ * 4); this.p = new Float64Array([0, HIP_Y, 0]); this.reset(); }
  reset() { this.q.fill(0); for (let i = 0; i < NJ; i++) this.q[i * 4 + 3] = 1; this.p[0] = 0; this.p[1] = HIP_Y; this.p[2] = 0; return this; }
  copy(b) { this.q.set(b.q); this.p.set(b.p); return this; }
  id(b) { const i = b * 4; this.q[i] = this.q[i + 1] = this.q[i + 2] = 0; this.q[i + 3] = 1; return i; }
  // R = Ry * Rx * Rz * Ry2  (yaw, flexion, abduction, twist)
  set(b, x, y = 0, z = 0, tw = 0) { const i = this.id(b); if (y) qaxis(this.q, i, 1, y); if (x) qaxis(this.q, i, 0, x); if (z) qaxis(this.q, i, 2, z); if (tw) qaxis(this.q, i, 1, tw); return this; }
  add(b, x, y = 0, z = 0) { const i = b * 4; if (y) qaxis(this.q, i, 1, y); if (x) qaxis(this.q, i, 0, x); if (z) qaxis(this.q, i, 2, z); return this; }
  // s: +1 right / -1 left. Angles in radians, mirrored automatically.
  arm(s, flex, abd, tw, elbow, { hz = 0, pron = 0, wf = 0, wd = 0, clavUp = 0, clavFw = 0 } = NONE) {
    const k = s > 0 ? 'R' : 'L'; this.set(IDX['clav' + k], 0, s * clavFw, s * clavUp); this.set(IDX['arm' + k], flex, s * hz, s * abd, s * tw); this.set(IDX['fore' + k], elbow);
    const h = IDX['hand' + k]; const i = this.id(h); qaxis(this.q, i, 1, s * pron); qaxis(this.q, i, 2, -s * wf); qaxis(this.q, i, 0, wd); return this;
  }
  // c1/c2: curl of the proximal / distal phalanges; spread fans the fingers; th = thumb opposition 0..1
  fingers(s, c1, c2, spread = 0, th = .4, grad = .12) {
    const k = s > 0 ? 'R' : 'L'; FINGERS.forEach((f, j) => { const a = c1 * (1 + grad * (j - 1)), b = c2 * (1 + grad * (j - 1)); this.set(IDX[f.n + k], f.s * (1 + spread * 1.6), 0, -s * a); this.set(IDX[f.n + '2' + k], 0, 0, -s * b); });
    this.set(IDX['th' + k], .66 - .42 * th, 0, -s * (.10 + .80 * th)); this.set(IDX['th2' + k], -.10 - .85 * th, 0, -s * (.12 + .45 * th)); return this;
  }
  leg(s, flex, abd, tw, knee, ankle = 0, toe = 0) { const k = s > 0 ? 'R' : 'L'; this.set(IDX['thigh' + k], flex, 0, s * abd, s * tw); this.set(IDX['shin' + k], -knee); this.set(IDX['foot' + k], ankle); this.set(IDX['toe' + k], toe); return this; }
  spine(x, y = 0, z = 0) { this.set(IDX.spine1, x * .36, y * .3, z * .36); this.set(IDX.spine2, x * .34, y * .35, z * .34); this.set(IDX.chest, x * .30, y * .35, z * .30); return this; }
  look(x, y = 0, z = 0) { this.set(IDX.neck, x * .45, y * .42, z * .45); this.set(IDX.head, x * .55, y * .58, z * .55); return this; }
  // out = nlerp(a,b,t)
  mix(a, b, t) { for (let i = 0; i < NJ; i++) qslerp(this.q, i * 4, a.q, i * 4, b.q, i * 4, t); for (let i = 0; i < 3; i++) this.p[i] = a.p[i] + (b.p[i] - a.p[i]) * t; return this; }
}
const NONE = {};

// World transforms (model space) for all NB bones
export class Frames {
  constructor() { this.q = new Float64Array(NB * 4); this.p = new Float64Array(NB * 3); this.ex = new Float64Array(EX.length); for (let i = 0; i < NB; i++) this.q[i * 4 + 3] = 1; }
  fkRange(pose, from, to) {
    const { q, p } = this;
    for (let i = from; i < to; i++) { const a = PARENT[i]; if (a < 0) { q.set(pose.q.subarray(0, 4), 0); p[0] = pose.p[0]; p[1] = pose.p[1]; p[2] = pose.p[2]; continue; }
      qmul(q, i * 4, q, a * 4, pose.q, i * 4); qrot(p, i * 3, q, a * 4, OFF[i * 3], OFF[i * 3 + 1], OFF[i * 3 + 2]); p[i * 3] += p[a * 3]; p[i * 3 + 1] += p[a * 3 + 1]; p[i * 3 + 2] += p[a * 3 + 2]; }
  }
  helpers() { const { q, p } = this; for (const [i, a, b, t] of H) { qslerp(q, i * 4, q, a * 4, q, b * 4, t); p[i * 3] = p[b * 3]; p[i * 3 + 1] = p[b * 3 + 1]; p[i * 3 + 2] = p[b * 3 + 2]; } }
  compute(pose) { this.fkRange(pose, 0, NJ); this.helpers(); this.extras(); return this; }
  extras() { const { q, p } = this; for (let k = 0; k < EX.length; k++) { const [i, a, ax, rz, rx] = EX[k], j = i * 4; q[j] = q[a * 4]; q[j + 1] = q[a * 4 + 1]; q[j + 2] = q[a * 4 + 2]; q[j + 3] = q[a * 4 + 3]; if (rz) qaxis(q, j, 2, rz); if (rx) qaxis(q, j, 0, rx); if (this.ex[k]) qaxis(q, j, ax, this.ex[k]); qrot(p, i * 3, q, a * 4, OFF[i * 3], OFF[i * 3 + 1], OFF[i * 3 + 2]); p[i * 3] += p[a * 3]; p[i * 3 + 1] += p[a * 3 + 1]; p[i * 3 + 2] += p[a * 3 + 2]; } }
  // the whole figure, scarf too, turned by a about the vertical through his feet
  spin(a) { const { q, p } = this, s = Math.sin(a), c = Math.cos(a); T[4] = T[6] = 0; T[5] = Math.sin(a * .5); T[7] = Math.cos(a * .5); for (let i = 0; i < NB; i++) { qmul(q, i * 4, T, 4, q, i * 4); const x = p[i * 3], z = p[i * 3 + 2]; p[i * 3] = x * c + z * s; p[i * 3 + 2] = z * c - x * s; } return this; }
  // point given in the bone's own frame -> model space
  toWorld(b, x, y, z, out) { qrot(out, 0, this.q, b * 4, x, y, z); out[0] += this.p[b * 3]; out[1] += this.p[b * 3 + 1]; out[2] += this.p[b * 3 + 2]; return out; }
  pos(b) { return [this.p[b * 3], this.p[b * 3 + 1], this.p[b * 3 + 2]]; }
  // rest position of the scarf bones: two straight ribbons hanging beside the model, x across, -y along
  bindScarf() { for (let t = 0; t < 2; t++) for (let i = 0; i < SCARF.N; i++) { const b = B['sc' + t + '_' + i] * 3; this.p[b] = t ? -.9 : .9; this.p[b + 1] = 1.5 - i * SCARF.SEG[t]; this.p[b + 2] = 0; } return this; }
}

export const BIND = { armFlex: .17, armAbd: .60, elbow: 1.05, thigh: .31, thighAbd: .06, knee: .70 };
export function bindPose() {
  const p = new Pose();
  for (const s of [1, -1]) { p.arm(s, BIND.armFlex, BIND.armAbd, 0, BIND.elbow); p.fingers(s, .42, .55, 0, .4); p.leg(s, BIND.thigh, BIND.thighAbd, 0, BIND.knee, 0, 0); }
  return p;
}
export const bindFrames = () => { const f = new Frames().compute(bindPose()).bindScarf(); DES.bind?.(f); return f; };
