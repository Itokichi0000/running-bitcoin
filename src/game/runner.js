// The hero: an original young man in a bitcoin-orange hoodie. Body in runner_body.js, shading in runner_mat.js, motion in runner_anim.js.
import * as THREE from 'three';
import { finishMesh } from '../gfx/geo.js';
import { prepareBody } from './runner_load.js';
import { runnerMaterial } from './runner_mat.js';
import { Frames, B } from './runner_rig.js';
import { PRINT } from './runner_body.js';
import { RunnerSkeleton } from './runner_skeleton.js';
import { ContactShadow } from './runner_shadow.js';
import { TRAIN, DECK } from '../config.js';
import { Animator, cadence } from './runner_anim.js';

const SIDES = [['R', 0], ['L', 2]];
function toGeometry(b) { const g = new THREE.BufferGeometry(); for (const [n, a, s, norm] of b.attr) g.setAttribute(n, new THREE.BufferAttribute(a, s, norm)); g.setIndex(new THREE.BufferAttribute(b.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.6); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1.3, -.3, -1.3), new THREE.Vector3(1.3, 2.3, 1.3)); return g; }
export default async function build(ctx) {
  const body = await prepareBody(ctx.quality.name); body.geometry ||= toGeometry(body); const skeleton = new RunnerSkeleton(), mat = runnerMaterial(ctx, skeleton);
  const mesh = new THREE.SkinnedMesh(body.geometry, mat); mesh.bindMode = 'detached'; mesh.bind(skeleton, new THREE.Matrix4()); mesh.frustumCulled = false;
  mesh.boundingSphere = body.geometry.boundingSphere; mesh.boundingBox = body.geometry.boundingBox; finishMesh(mesh, { dynamic: true, name: 'runner' });
  const group = new THREE.Group(); group.name = 'runner'; group.add(mesh); ctx.scene.add(group);
  const anim = new Animator(), fr = new Frames(), u = mat.uniforms; const last = new THREE.Vector3(1e6, 0, 0); let dbg = null;
  // only the first shadow cascade ever contains him: the others (and the hair strands in every shadow / mirror view) are skipped
  const all = body.geometry.index.count, solid = body.solid * 3; mesh.onBeforeRender = (r, s, cam) => { const S = ctx.shadows, o = cam.isOrthographicCamera; body.geometry.setDrawRange(0, o && S && cam !== S.cams[0] ? 0 : cam === ctx.camera ? all : solid); };
  const contact = new ContactShadow(ctx, { a: u.uCapA, b: u.uCapB }), v3 = [0, 0, 0], A = u.uCapA.value, C = u.uCapB.value;
  const put = (v, b, x, y, z, r) => { fr.toWorld(b, x, y, z, v3); const p = group.position; v.set(v3[0] + p.x, v3[1] + p.y, v3[2] + p.z, r); };
  // body capsules for the analytic occlusion, world space
  const capsules = () => { put(A[0], B.head, 0, .06, 0, .10); put(C[0], B.head, 0, .16, 0, .10); put(A[1], B.hips, 0, .0, 0, .150); put(C[1], B.chest, 0, .10, .02, .150);
    for (const [k, i] of SIDES) { put(A[2 + i], B['arm' + k], 0, 0, 0, .062); put(C[2 + i], B['fore' + k], 0, 0, 0, .058); A[3 + i].copy(C[2 + i]); put(C[3 + i], B['hand' + k], 0, -.10, 0, .042); put(A[6 + i], B['thigh' + k], 0, 0, 0, .085); put(C[6 + i], B['shin' + k], 0, 0, 0, .062); A[7 + i].copy(C[6 + i]); put(C[7 + i], B['foot' + k], 0, 0, 0, .046);
      put(contact.feet[i], B['foot' + k], 0, -.075, .045, .045); put(contact.feet[i + 1], B['toe' + k], 0, .008, -.035, .040); } };
  // the frame of the mark on his back: between the two joints of the spine that carry it (rest positions 1.055 | .014 and 1.175 | .018, his back is at z = .13)
  const print = () => { const [O, X, Y] = u.uPrintAt.value, g = group.position, q = [0, 0, 0]; O.set(0, 0, 0); X.set(0, 0, 0); Y.set(0, 0, 0); for (const [b, y, z] of [[B.spine1, 1.055, .014], [B.spine2, 1.175, .018]]) { fr.toWorld(b, 0, PRINT.y - y, .13 - z, v3); O.x += v3[0] / 2; O.y += v3[1] / 2; O.z += v3[2] / 2; fr.toWorld(b, 1, PRINT.y - y, .13 - z, q); X.x += q[0] - v3[0]; X.y += q[1] - v3[1]; X.z += q[2] - v3[2]; fr.toWorld(b, 0, PRINT.y - y + 1, .13 - z, q); Y.x += q[0] - v3[0]; Y.y += q[1] - v3[1]; Y.z += q[2] - v3[2]; } O.add(g); X.normalize(); Y.normalize(); };
  // where the hand and the heel meet the roof while he slides (world), and on which side the hand is
  const touch = { hand: new THREE.Vector3(), heel: new THREE.Vector3(), side: 1 }, touchAt = () => { const k = touch.side = anim.sside; for (const [v, b, y, z] of [[touch.hand, B[k > 0 ? 'handR' : 'handL'], -.16, 0], [touch.heel, B[k > 0 ? 'footL' : 'footR'], -.10, .055]]) { fr.toWorld(b, 0, y, z, v3); v.set(v3[0] + group.position.x, Math.max(v3[1] + group.position.y, u.uGround.value + .015), v3[2] + group.position.z); } };
  const step = (dt, st) => {
    group.updateMatrix(); group.updateMatrixWorld(true);
    // motion vector = what the group really moved (floating-origin jumps and seeks fall back to the nominal velocity)
    const v = u.uVel.value.subVectors(group.position, last); if (v.lengthSq() > 9) v.copy(st.vel).multiplyScalar(dt); last.copy(group.position); anim.update(dt, st, fr); skeleton.write(fr);
    u.uSway.value.set(anim.sway[0], anim.sway[1], anim.sway[2], anim.clock); u.uWind.value = anim.wind; u.uAura.value.set(st.glow || 0, st.bolt || 0); const M = anim.modes; u.uFoldT.value.fromArray(M.T); u.uFoldA.value[0].fromArray(M.AR); u.uFoldA.value[1].fromArray(M.AL); u.uFoldL.value[0].fromArray(M.LR); u.uFoldL.value[1].fromArray(M.LL);
    const g = u.uGround.value = group.position.y > TRAIN.ROOF_Y - 1.1 ? TRAIN.ROOF_Y : DECK.TIE_Y; capsules(); print(); contact.update(group.position, g, group.visible); if (st.state === 'slide') touchAt();
  };
  const api = {
    group, height: 1.8, touch, feet: [contact.feet[0], contact.feet[2]], mesh, anim, skeleton, body, cadence,   // cadence(speed) = footsteps/s; anim.phase: 0 = right foot touches down, .5 = left
    update(dt, st) { if (!dbg) step(dt, st); },
    seek(S = 0) { anim.snap = true; anim.jumps = Math.round(S / 150); },     // camera cut: no blending from the old pose; the place decides which jump comes next
    // Inspect: debug('run', .25) freezes that state at phaseT (for 'run' phaseT = cycle phase 0..1, for 'jump' 0 take-off .. 1 landing, o.lead -1 mirrors, o.jump 0..3 picks the variant), debug('run', null) plays it, debug(null) returns control to the game.
    debug(state, phaseT = null, o = {}) { if (!state) { dbg = null; return; } dbg = { state, t: phaseT ?? 0, frozen: phaseT !== null, speed: o.speed ?? 15, vy: o.vy ?? 0, lean: o.lean ?? 0, side: o.side ?? 0, vel: new THREE.Vector3(), time: 0, jump: o.jump, w: state === 'jump' && phaseT !== null ? phaseT : undefined }; if (state === 'jump') { anim.state = ''; anim.phase = o.lead < 0 ? .3 : .7; } if (o.at) group.position.set(...o.at); if (o.snap !== false) anim.snap = true; return `runner ${state} ${phaseT}`; },
    postUpdate(dt, t) { if (!dbg) return; if (!dbg.frozen) dbg.t += dt; dbg.time = t; step(dt, { state: dbg.state, phaseT: dbg.t, speed: dbg.speed, vy: dbg.vy, vel: dbg.vel, lean: dbg.lean, side: dbg.side, time: t, frozen: dbg.frozen, w: dbg.w, jump: dbg.jump }); },
  };
  step(1 / 60, { state: 'idle', phaseT: 0, speed: 0, vy: 0, vel: new THREE.Vector3(), lean: 0, side: 0, time: 0 });
  return api;
}
