// Skeleton of the hero. Own tiny FK/IK (no scene graph): every joint has a local quaternion expressed in ANATOMICAL axes
// (neutral = standing, arms hanging, all frames parallel to the model axes; he faces -z, his right is +x):
//   +rx = flexion of hip / shoulder / elbow, extension of the spine; -rx = knee flexion;  y = axial twist;  z = abduction (sign * side).
// The mesh is modelled in the BIND pose (half-flexed limbs = the middle of the range used while running, which halves skinning errors).
import * as THREE from 'three';

const R = [], IDX = {};
const bone = (name, parent, x, y, z) => { IDX[name] = R.length; R.push({ name, parent: parent === null ? -1 : IDX[parent], o: [x, y, z] }); };
export const LEG = { THIGH: .432, SHIN: .418, HIP_X: .092, ANKLE_Y: .110 };
export const ARM = { UPPER: .292, FORE: .258, SHO_X: .186 };
export const HIP_Y = LEG.THIGH + LEG.SHIN + LEG.ANKLE_Y;           // .960
export const FINGERS = [ // MCP in hand space (right hand; fingers point to -y, palm faces -x, thumb side is -z), length, base radius, splay (rad about x)
  { n: 'ix', p: [-.002, -.090, -.029], l: .078, r: .0096, s: -.10 },
  { n: 'mi', p: [.000, -.094, -.0085], l: .087, r: .0098, s: -.02 },
  { n: 'ri', p: [-.001, -.090, .0120], l: .080, r: .0092, s: .05 },
  { n: 'pi', p: [-.004, -.081, .0310], l: .062, r: .0082, s: .14 },
];
export const THUMB = { p: [-.008, -.030, -.026], l: .092, r: .0125 };

bone('hips', null, 0, HIP_Y, 0);
bone('spine1', 'hips', 0, .095, .014); bone('spine2', 'spine1', 0, .120, .004); bone('chest', 'spine2', 0, .125, .002);
bone('neck', 'chest', 0, .208, .026); bone('head', 'neck', 0, .098, -.030);
for (const [s, k] of [['R', 1], ['L', -1]]) {
  bone('clav' + s, 'chest', k * .03, .158, -.012); bone('arm' + s, 'clav' + s, k * (ARM.SHO_X - .03), -.004, .008);
  bone('fore' + s, 'arm' + s, 0, -ARM.UPPER, 0); bone('hand' + s, 'fore' + s, 0, -ARM.FORE, 0);
  for (const f of FINGERS) { bone(f.n + s, 'hand' + s, k * f.p[0], f.p[1], f.p[2]); bone(f.n + '2' + s, f.n + s, 0, -f.l * .47, 0); }
  bone('th' + s, 'hand' + s, k * THUMB.p[0], THUMB.p[1], THUMB.p[2]); bone('th2' + s, 'th' + s, 0, -THUMB.l * .55, 0);
  bone('thigh' + s, 'hips', k * LEG.HIP_X, 0, 0); bone('shin' + s, 'thigh' + s, 0, -LEG.THIGH, 0); bone('foot' + s, 'shin' + s, 0, -LEG.SHIN, 0); bone('toe' + s, 'foot' + s, 0, -.082, -.125);
}
bone('hood', 'chest', 0, .205, .070);
export const NJ = R.length;                                        // animated joints
// helpers: half-rotation joints that keep volume at bends, and a forearm twist
const H = [];
const helper = (name, a, b, t = .5) => { IDX[name] = R.length; R.push({ name, parent: -2, o: [0, 0, 0] }); H.push([IDX[name], IDX[a], IDX[b], t]); };
for (const s of ['R', 'L']) { helper('sho' + s, 'clav' + s, 'arm' + s, .5); helper('elb' + s, 'arm' + s, 'fore' + s, .5); helper('wri' + s, 'fore' + s, 'hand' + s, .5); helper('hip' + s, 'hips', 'thigh' + s, .5); helper('knee' + s, 'thigh' + s, 'shin' + s, .5); helper('ank' + s, 'shin' + s, 'foot' + s, .5); }
export const B = IDX, NB = R.length, BONES = R;
const PARENT = new Int16Array(R.map(b => b.parent)), OFF = new Float64Array(R.flatMap(b => b.o));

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
  constructor() { this.q = new Float64Array(NB * 4); this.p = new Float64Array(NB * 3); }
  fkRange(pose, from, to) {
    const { q, p } = this;
    for (let i = from; i < to; i++) { const a = PARENT[i]; if (a < 0) { q.set(pose.q.subarray(0, 4), 0); p[0] = pose.p[0]; p[1] = pose.p[1]; p[2] = pose.p[2]; continue; }
      qmul(q, i * 4, q, a * 4, pose.q, i * 4); qrot(p, i * 3, q, a * 4, OFF[i * 3], OFF[i * 3 + 1], OFF[i * 3 + 2]); p[i * 3] += p[a * 3]; p[i * 3 + 1] += p[a * 3 + 1]; p[i * 3 + 2] += p[a * 3 + 2]; }
  }
  helpers() { const { q, p } = this; for (const [i, a, b, t] of H) { qslerp(q, i * 4, q, a * 4, q, b * 4, t); p[i * 3] = p[b * 3]; p[i * 3 + 1] = p[b * 3 + 1]; p[i * 3 + 2] = p[b * 3 + 2]; } }
  compute(pose) { this.fkRange(pose, 0, NJ); this.helpers(); return this; }
  // point given in the bone's own frame -> model space
  toWorld(b, x, y, z, out) { qrot(out, 0, this.q, b * 4, x, y, z); out[0] += this.p[b * 3]; out[1] += this.p[b * 3 + 1]; out[2] += this.p[b * 3 + 2]; return out; }
  pos(b) { return [this.p[b * 3], this.p[b * 3 + 1], this.p[b * 3 + 2]]; }
}

export const BIND = { armFlex: .17, armAbd: .60, elbow: 1.05, thigh: .31, thighAbd: .06, knee: .70 };
export function bindPose() {
  const p = new Pose();
  for (const s of [1, -1]) { p.arm(s, BIND.armFlex, BIND.armAbd, 0, BIND.elbow); p.fingers(s, .42, .55, 0, .4); p.leg(s, BIND.thigh, BIND.thighAbd, 0, BIND.knee, 0, 0); }
  return p;
}

// THREE.Skeleton whose matrices are written directly from Frames (model space, detached binding => no precision loss far from the origin)
export class RunnerSkeleton extends THREE.Skeleton {
  constructor() { const bones = R.map(b => { const o = new THREE.Bone(); o.name = b.name; o.matrixAutoUpdate = false; return o; }); super(bones, bones.map(() => new THREE.Matrix4())); this.computeBoneTexture(); this.bind0 = new Frames().compute(bindPose()); this.prev = this.boneTexture.clone(); this.prev.image = { ...this.boneTexture.image, data: new Float32Array(this.boneMatrices.length) }; this.prev.needsUpdate = true; this._t = new Float64Array(4); this._v = new Float64Array(3); this.first = true; }
  update() {}                                                       // matrices come from write()
  write(fr) {
    const m = this.boneMatrices, { q: bq, p: bp } = this.bind0, t = this._t, v = this._v, prev = this.prev.image.data; if (!this.first) prev.set(m);
    for (let i = 0; i < NB; i++) {
      const j = i * 4; t[0] = -bq[j]; t[1] = -bq[j + 1]; t[2] = -bq[j + 2]; t[3] = bq[j + 3]; qmul(t, 0, fr.q, j, t, 0); const x = t[0], y = t[1], z = t[2], w = t[3], o = i * 16;
      m[o] = 1 - 2 * (y * y + z * z); m[o + 1] = 2 * (x * y + z * w); m[o + 2] = 2 * (x * z - y * w); m[o + 3] = 0;
      m[o + 4] = 2 * (x * y - z * w); m[o + 5] = 1 - 2 * (x * x + z * z); m[o + 6] = 2 * (y * z + x * w); m[o + 7] = 0;
      m[o + 8] = 2 * (x * z + y * w); m[o + 9] = 2 * (y * z - x * w); m[o + 10] = 1 - 2 * (x * x + y * y); m[o + 11] = 0;
      qrot(v, 0, t, 0, bp[i * 3], bp[i * 3 + 1], bp[i * 3 + 2]); m[o + 12] = fr.p[i * 3] - v[0]; m[o + 13] = fr.p[i * 3 + 1] - v[1]; m[o + 14] = fr.p[i * 3 + 2] - v[2]; m[o + 15] = 1;
    }
    if (this.first) { prev.set(m); this.first = false; } this.boneTexture.needsUpdate = this.prev.needsUpdate = true;
  }
}
