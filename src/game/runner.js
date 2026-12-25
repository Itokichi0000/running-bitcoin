// The hero: an original young man in a bitcoin-orange hoodie. Body in runner_body.js, shading in runner_mat.js, motion in runner_anim.js.
import * as THREE from 'three';
import { finishMesh } from '../gfx/geo.js';
import { buildBody } from './runner_body.js';
import { runnerMaterial } from './runner_mat.js';
import { RunnerSkeleton, Frames, NB } from './runner_rig.js';
import { Animator, cadence } from './runner_anim.js';

export default function build(ctx) {
  const body = buildBody(ctx.quality.name === 'low' ? .55 : 1), skeleton = new RunnerSkeleton(), mat = runnerMaterial(ctx, skeleton);
  const mesh = new THREE.SkinnedMesh(body.geometry, mat); mesh.bindMode = 'detached'; mesh.bind(skeleton, new THREE.Matrix4()); mesh.frustumCulled = false;
  mesh.boundingSphere = body.geometry.boundingSphere; mesh.boundingBox = body.geometry.boundingBox; finishMesh(mesh, { dynamic: true, name: 'runner' });
  const group = new THREE.Group(); group.name = 'runner'; group.add(mesh); ctx.scene.add(group);
  const anim = new Animator(), fr = new Frames(), u = mat.uniforms; const last = new THREE.Vector3(1e6, 0, 0); let dbg = null;
  const step = (dt, st) => {
    group.updateMatrix(); group.updateMatrixWorld(true);
    // motion vector = what the group really moved (floating-origin jumps and seeks fall back to the nominal velocity)
    const v = u.uVel.value.subVectors(group.position, last); if (v.lengthSq() > 9) v.copy(st.vel).multiplyScalar(dt); last.copy(group.position); anim.update(dt, st, fr); skeleton.write(fr);
    u.uSway.value.set(anim.sway[0], anim.sway[1], anim.sway[2], anim.clock); u.uWind.value = anim.wind; u.uTwist.value = anim.twist;
  };
  const api = {
    group, height: 1.8, mesh, anim, skeleton, body, cadence,   // cadence(speed) = footsteps/s; anim.phase: 0 = right foot touches down, .5 = left
    update(dt, st) { if (!dbg) step(dt, st); },
    // Inspect: debug('run', .25) freezes that state at phaseT (for 'run' phaseT = cycle phase 0..1), debug('run', null) plays it, debug(null) returns control to the game.
    debug(state, phaseT = null, o = {}) { if (!state) { dbg = null; return; } dbg = { state, t: phaseT ?? 0, frozen: phaseT !== null, speed: o.speed ?? 15, vy: o.vy ?? 0, lean: o.lean ?? 0, side: o.side ?? 0, vel: new THREE.Vector3(), time: 0, wind: o.wind ?? 1 }; if (o.at) group.position.set(...o.at); if (o.snap !== false) anim.snap = true; return `runner ${state} ${phaseT}`; },
    postUpdate(dt, t) { if (!dbg) return; if (!dbg.frozen) dbg.t += dt; dbg.time = t; step(dt, { state: dbg.state, phaseT: dbg.t, speed: dbg.speed, vy: dbg.vy, vel: dbg.vel, lean: dbg.lean, side: dbg.side, time: t, frozen: dbg.frozen }); },
  };
  step(1 / 60, { state: 'idle', phaseT: 0, speed: 0, vy: 0, vel: new THREE.Vector3(), lean: 0, side: 0, time: 0 });
  return api;
}
