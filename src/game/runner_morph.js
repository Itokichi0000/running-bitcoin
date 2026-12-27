// Proportions. Every pose, the cloth and the everyday model are those of ICHI; another courier (who.js morph) has the same joints with bones of another length and thickness. After the pose is found, morph() sets the joints
// where they are with these bones, and shape() writes the matrix of a scaled bone. The feet stay on the ground, and no angle changes: whoever is shorter takes shorter steps and slides a little, which nobody sees at this speed
//   s     { bone or its name without R/L: [x, y, z] }: scale in the frame of the bone. Fingers follow the hand, everything on the box the box (KIN; kin: the same for bones of his own).  K: of the whole figure.  sho: width of the shoulders
//   box   [x, y, z]: his box sits that much further from where the scaled trunk would put it (metres)
//   at    { bone: [bone that holds it, [x, y, z]] }: it sits at a fixed place in the frame of another one (x mirrored for the left limb)
//   arm   arms turned outwards (rad).  yaw: forearms that swing in front point outwards (rad)
//   keep  { o, h, knee, head: [height over the neck, radius] }: the box is his body (middle in the frame of its bone, half size): hands and elbows are pushed out of its sides, and it rides up on its post when a knee needs the room
//   tails [bone, right, left]: root of the two tails.  free: his cloth has been worked out on these proportions already.  tie: function(name) -> [bone, x, y, z]: every cord moves with the place it is tied to
//   after (p, q, K): bones that are worked out from the finished joints
// Nothing in here makes garbage: it runs in every frame.
import { BONES, EX, NB, NJ, NF, B, LEG, qrot, qmul } from './runner_rig.js';
import { onUse } from './who.js';
const base = n => n.replace(/[RL]$/, ''), KIN = { ix: 'hand', ix2: 'hand', mi: 'hand', mi2: 'hand', ri: 'hand', ri2: 'hand', pi: 'hand', pi2: 'hand', th: 'hand', th2: 'hand', toe: 'foot', g0: 'box', g1: 'box', g2: 'box', tas: 'box', pin: 'box', sho: 'arm', elb: 'fore', wri: 'hand', hip: 'thigh', knee: 'shin', ank: 'foot', hipg: 'hips', key: 'hips', jaw: 'hat', clav: 'chest' }, HP = { sho: 'arm', elb: 'fore', wri: 'hand', hip: 'thigh', knee: 'shin', ank: 'foot' };
export let MORPH = null;
export function proportions(M) {
  const f = M.s, K = M.K, S = new Float64Array(NB * 3), on = new Int16Array(NB).fill(-1); for (const e of EX) on[e[0]] = e[1];
  BONES.forEach((b, i) => { const n = base(b.name), own = n.match(/^[a-z]+/)[0], v = f[b.name] || f[n] || f[n.startsWith('sc') ? 'scarf' : KIN[n] || M.kin?.[own] || (on[i] >= 0 ? base(BONES[on[i]].name) : '')] || [1, 1, 1]; for (let k = 0; k < 3; k++) S[i * 3 + k] = v[k] * K; });
  const kid = (i, a) => { for (; i > 0; i = BONES[i].parent) if (i === a) return true; return false; }, pick = t => Int16Array.from(BONES.map((b, i) => i).filter(t));
  const at = BONES.map(b => { const n = base(b.name), a = M.at?.[b.name] || M.at?.[n]; return a ? [B[a[0]], a[1][0] * (b.name.endsWith('L') && !M.at[b.name] ? -1 : 1) * K, a[1][1] * K, a[1][2] * K] : null; });
  const ord = M.at ? [1, 2, 3, B.box] : []; for (let i = 1; i < NJ; i++) if (!ord.includes(i)) ord.push(i);
  // cloth: anchors [bone of the everyday body, place in its frame, bone and place it moves to]. of: which one every bone hangs on
  const A = [], of = new Int16Array(NB).fill(-1), key = {}; for (let i = NF; i < NB; i++) { const n = BONES[i].name; if (on[i] >= 0 || (n.startsWith('sc') ? M.free : !M.tie)) continue; const id = M.tie ? n.replace(/_.*/, '') : n.slice(0, 3); if (!(id in key)) { key[id] = A.length; const s = b => [S[b * 3], S[b * 3 + 1], S[b * 3 + 2]]; if (M.tie) { const [bn, ...o] = M.tie(id), b = B[bn]; A.push([b, o, b, o.map((v, k) => v * s(b)[k])]); } else if (M.tails) A.push([i, [0, 0, 0], B[M.tails[0]], M.tails[1 + +n[2]]]); else A.push([B.neck, [0, 0, 0], B.neck, [0, 0, 0]]); } of[i] = key[id]; }
  return { M, K, S, on, at, ord: Int16Array.from(ord), par: Int16Array.from(BONES.map(b => b.parent)), A, of, a: new Float64Array(A.length * 6), sc: (f.scarf || [1])[0] * K, P: new Float64Array(NB * 3), help: Int16Array.from(BONES.map((b, i) => (i >= NJ && i < NF ? B[HP[base(b.name)] + b.name.slice(-1)] : -1))),
    limb: ['R', 'L'].map(k => pick((b, i) => (i < NJ ? kid(i, B['arm' + k]) : i < NF && /^(sho|elb|wri)/.test(BONES[i].name) && BONES[i].name.endsWith(k)))), up: pick((b, i) => i < NJ && (kid(i, B.chest) || kid(i, B.box))) };
}
onUse(d => { MORPH = d.morph ? proportions(d.morph) : null; });

const v3 = new Float64Array(3), w3 = new Float64Array(3), iq = new Float64Array(4), r4 = new Float64Array(4), s4 = new Float64Array(4), t4 = new Float64Array(4), hc = new Float64Array(3), ROT = new Float64Array(18);
const turned = (o, i, q, j) => { const x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3]; o[i] = 1 - 2 * (y * y + z * z); o[i + 1] = 2 * (x * y - z * w); o[i + 2] = 2 * (x * z + y * w); o[i + 3] = 2 * (x * y + z * w); o[i + 4] = 1 - 2 * (x * x + z * z); o[i + 5] = 2 * (y * z - x * w); o[i + 6] = 2 * (x * z - y * w); o[i + 7] = 2 * (y * z + x * w); o[i + 8] = 1 - 2 * (x * x + y * y); };
// the 3 x 3 of bone i: from its rest (bq) into the pose (q), scaled along its own axes; column by column into m[o..]
export function shape(m, o, q, bq, i, S) { turned(ROT, 0, q, i * 4); turned(ROT, 9, bq, i * 4); const x = S[i * 3], y = S[i * 3 + 1], z = S[i * 3 + 2]; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[o + c * 4 + r] = ROT[r * 3] * x * ROT[9 + c * 3] + ROT[r * 3 + 1] * y * ROT[10 + c * 3] + ROT[r * 3 + 2] * z * ROT[11 + c * 3]; }
const back = (q, j) => { iq[0] = -q[j]; iq[1] = -q[j + 1]; iq[2] = -q[j + 2]; iq[3] = q[j + 3]; }, FEET = [B.footR, B.footL];
function low(p, q, S) { let y = 1e9; for (let k = 0; k < 4; k++) { const i = FEET[k >> 1]; qrot(v3, 0, q, i * 4, 0, -LEG.ANKLE_Y * (S ? S[i * 3 + 1] : 1), (k & 1 ? -.19 : .05) * (S ? S[i * 3 + 2] : 1)); y = Math.min(y, p[i * 3 + 1] + v3[1]); } return y; }
// joint i, held by a, on the scaled bone
function place(T, p, q, i, a) { const P = T.P, S = T.S, j = a * 4, w = T.M.sho && (i === B.armR || i === B.armL) ? T.M.sho : 1; back(q, j); qrot(v3, 0, iq, 0, P[i * 3] - P[a * 3], P[i * 3 + 1] - P[a * 3 + 1], P[i * 3 + 2] - P[a * 3 + 2]); qrot(v3, 0, q, j, v3[0] * S[a * 3] * w, v3[1] * S[a * 3 + 1], v3[2] * S[a * 3 + 2]); for (let k = 0; k < 3; k++) p[i * 3 + k] = p[a * 3 + k] + v3[k]; }
export function morph(fr, T) {
  const { M, P, S, K } = T, { p, q } = fr; if (M.arm) spread(T, p, q); P.set(p); const l0 = low(P, q, null);
  for (let n = 0; n < T.ord.length; n++) { const i = T.ord[n], a = T.at[i]; if (a) { qrot(v3, 0, q, a[0] * 4, a[1], a[2], a[3]); for (let k = 0; k < 3; k++) p[i * 3 + k] = p[a[0] * 3 + k] + v3[k]; } else place(T, p, q, i, T.par[i]); if (M.box && i === B.box) { qrot(v3, 0, q, B.chest * 4, M.box[0] * K, M.box[1] * K, M.box[2] * K); for (let k = 0; k < 3; k++) p[i * 3 + k] += v3[k]; } }
  if (M.keep) keepOut(T, p, q); const lift = l0 - low(p, q, S); for (let i = 0; i < NJ; i++) p[i * 3 + 1] += lift; for (let i = NJ; i < NF; i++) { const b = T.help[i]; for (let k = 0; k < 3; k++) p[i * 3 + k] = p[b * 3 + k]; }
  if (M.after) M.after(p, q, K);
  const a = T.a, sc = T.sc; for (let n = 0; n < T.A.length; n++) { const [b, o, c, r] = T.A[n], j = n * 6; qrot(v3, 0, q, b * 4, o[0], o[1], o[2]); qrot(w3, 0, q, c * 4, r[0], r[1], r[2]); for (let k = 0; k < 3; k++) { a[j + k] = P[b * 3 + k] + v3[k]; a[j + 3 + k] = p[c * 3 + k] + w3[k]; } }
  for (let i = NF; i < NB; i++) if (T.on[i] >= 0) place(T, p, q, i, T.on[i]); else if (T.of[i] >= 0) { const j = T.of[i] * 6; for (let k = 0; k < 3; k++) p[i * 3 + k] = a[j + 3 + k] + (P[i * 3 + k] - a[j + k]) * sc; }
}
// the limb e turned by r (world) about its shoulder
function swing(T, p, q, e, a, r, all) { const L = T.limb[e], x = p[a], y = p[a + 1], z = p[a + 2]; for (let n = 0; n < L.length; n++) { const i = L[n]; qmul(s4, 0, r, 0, q, i * 4); q.set(s4, i * 4); if (!all && i >= NJ) continue; qrot(v3, 0, r, 0, p[i * 3] - x, p[i * 3 + 1] - y, p[i * 3 + 2] - z); p[i * 3] = x + v3[0]; p[i * 3 + 1] = y + v3[1]; p[i * 3 + 2] = z + v3[2]; } }
function spread(T, p, q) { const c = B.chest * 4, yaw = T.M.yaw || 0; for (let e = 0; e < 2; e++) { const a = (e ? B.armL : B.armR) * 3, h = (e ? -1 : 1) * T.M.arm / 2, hd = (e ? B.handL : B.handR) * 3; back(q, c); qrot(v3, 0, iq, 0, p[hd] - p[a], p[hd + 1] - p[a + 1], p[hd + 2] - p[a + 2]);
  const f = Math.min(1, Math.max(0, (-v3[2] - .02) / .16)), w = (e ? 1 : -1) * yaw * f * f * (3 - 2 * f) / 2; r4[0] = -Math.sin(h) * Math.sin(w); r4[1] = Math.cos(h) * Math.sin(w); r4[2] = Math.sin(h) * Math.cos(w); r4[3] = Math.cos(h) * Math.cos(w); qmul(t4, 0, r4, 0, iq, 0); qmul(r4, 0, q, c, t4, 0); swing(T, p, q, e, a, r4, true); } }
// four places of an arm that must stay out of the box: bone, how far along it, radius
const KP = [[[B.handR, B.handL], 0, .046], [[B.handR, B.handL], -.105, .050], [[B.handR, B.handL], -.18, .042], [[B.foreR, B.foreL], 0, .047]], C = new Float64Array(3), l3 = new Float64Array(3), Q = new Float64Array(4);
function local(p, q, i, y) { qrot(v3, 0, q, i * 4, 0, y, 0); qrot(l3, 0, Q, 0, p[i * 3] + v3[0] - C[0], p[i * 3 + 1] + v3[1] - C[1], p[i * 3 + 2] + v3[2] - C[2]); }
function keepOut(T, p, q) { const { o, h, knee, head: H } = T.M.keep, b = B.box, c = b * 4; back(q, c); Q.set(iq); qrot(C, 0, q, c, o[0], o[1], o[2]); for (let k = 0; k < 3; k++) C[k] += p[b * 3 + k]; if (H) { local(p, q, B.head, H[0]); hc.set(l3); }
  for (let e = 0; e < 2; e++) for (let n = 0; n < 5; n++) { const a = e ? B.armL : B.armR; local(p, q, a, 0); const sy = l3[1]; let t = 0;
    for (let m = 0; m < 4; m++) { const [bn, y0, r] = KP[m]; local(p, q, bn[e], y0); const x = l3[0], y = l3[1], z = l3[2], pen = Math.max(Math.min(h[0] + r - (e ? -x : x), h[2] + r - Math.abs(z), h[1] + r - Math.abs(y)), H ? H[1] + r - Math.hypot(x - hc[0], y - hc[1], z - hc[2]) : 0), d = y - sy; if (pen > 0) { const u = -pen * d / (d * d + .008); if (Math.abs(u) > Math.abs(t)) t = u; } }
    if (!t) break; t *= (e ? -1 : 1) / 2; r4[0] = r4[1] = 0; r4[2] = Math.sin(t); r4[3] = Math.cos(t); qmul(t4, 0, q, c, r4, 0); qmul(r4, 0, t4, 0, Q, 0); swing(T, p, q, e, a * 3, r4, false); }
  let up = 0; for (let e = 0; e < 2; e++) { local(p, q, e ? B.shinL : B.shinR, 0); const w = Math.min(1, Math.max(0, (h[2] + knee - Math.abs(l3[2])) / .05)); up = Math.max(up, (l3[1] + knee + h[1]) * w * w * (3 - 2 * w)); } if (up > 0) { qrot(v3, 0, q, c, 0, up, 0); for (let n = 0; n < T.up.length; n++) for (let k = 0; k < 3; k++) p[T.up[n] * 3 + k] += v3[k]; } }
