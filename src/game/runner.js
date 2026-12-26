// ---------------------------------------------------------------------------
// The hero: 壱 (ICHI), a clockwork courier. Hat of sedge, lacquer box with golden seams on his back, vermilion scarf (docs/WORLD.md).
//   runner_rig.js  joints, sizes of box / hat / scarf, FK        runner_body.js  the model (built in a worker, runner_load.js)      runner_mat.js   shading, golden seams, own light
//   runner_anim.js all movement                                  runner_scarf.js cloth of the two tails                             runner_shadow.js contact shadow and warm light on the roof
//
// ctx.mods.runner
//   group                 origin = feet, faces -z. The game moves it, then calls update(dt, st)
//   update(dt, st)        st = { state: 'idle'|'run'|'jump'|'fall'|'land'|'slide'|'hit'|'dead', phaseT, speed, vy, vel, lean, side, time, onBed (on the water), glow (charm 0..1), bolt (drum 0..1) }
//   glow(k)               how bright the seams are: 0 = calm (they always breathe a little), 1 = full streak. up to 1.5 is allowed, glow(null) hands it back. Never called: he takes it himself from the coins in a row (game.player.combo, 24 = full)
//   flash(k = 1)          the seams flare up and fade within about a second (a lap; also done by itself when the ring closes)
//   seek(S)               camera cut: no blending from the old pose, scarf settles, the place decides which jump comes next
//   feet [2]              Vector4, right and left sole, world space. touch { hand, heel, side }: while he slides, the dragging toes, the heel of the front foot, and on which side the toes are (+1 right)
//   height, cadence(speed) footsteps per second; anim.phase (0 = right foot comes down, .5 = left), anim.life (1..0 while the spring runs down), anim.jump (0 crane 1 stride 2 tuck 3 top)
//   uniforms              mesh.material.uniforms.uGlow = (level, strength of the running pulse, its phase, flare), uBox[4] = centre and axes of the box in the world: whoever wants his light on something near him reads these
//   debug(state, phaseT, o)   inspect: debug('run', .25) freezes that state at phaseT (for 'run' phaseT = cycle phase 0..1, for 'jump' 0 take-off .. 1 landing, o.lead -1 mirrors, o.jump 0..3 picks the variant),
//                         debug('run', null) plays it, debug(null) returns control to the game. o: speed, vy, lean, side, wet, glow, at [x,y,z]
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { finishMesh } from '../gfx/geo.js';
import { prepareBody } from './runner_load.js';
import { runnerMaterial } from './runner_mat.js';
import { Frames, B, BOXO, qrot } from './runner_rig.js';
import { RunnerSkeleton } from './runner_skeleton.js';
import { ContactShadow } from './runner_shadow.js';
import { Scarf } from './runner_scarf.js';
import { BOAT, CANAL } from '../config.js';
import { Animator, cadence } from './runner_anim.js';

const SIDES = [['R', 0], ['L', 2]], sat = x => (x < 0 ? 0 : x > 1 ? 1 : x);
function toGeometry(b) { const g = new THREE.BufferGeometry(); for (const [n, a, s, norm] of b.attr) g.setAttribute(n, new THREE.BufferAttribute(a, s, norm)); g.setIndex(new THREE.BufferAttribute(b.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, .3), 2.2); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1.4, -.3, -1.3), new THREE.Vector3(1.4, 2.5, 1.9)); return g; }
export default async function build(ctx) {
  const body = await prepareBody(ctx.quality.name); body.geometry ||= toGeometry(body); const skeleton = new RunnerSkeleton(), mat = runnerMaterial(ctx, skeleton);
  const mesh = new THREE.SkinnedMesh(body.geometry, mat); mesh.bindMode = 'detached'; mesh.bind(skeleton, new THREE.Matrix4()); mesh.frustumCulled = false;
  mesh.boundingSphere = body.geometry.boundingSphere; mesh.boundingBox = body.geometry.boundingBox; finishMesh(mesh, { dynamic: true, name: 'runner' });
  const group = new THREE.Group(); group.name = 'runner'; group.add(mesh); ctx.scene.add(group);
  const anim = new Animator(), scarf = new Scarf(), fr = new Frames(), u = mat.uniforms; const last = new THREE.Vector3(1e6, 0, 0); let dbg = null;
  // only the first shadow cascade ever contains him: the others (and the small parts in every shadow / mirror view) are skipped
  const near = body.near * 3, far = body.far * 3; mesh.onBeforeRender = (r, s, cam) => { const S = ctx.shadows, o = cam.isOrthographicCamera; if (cam === ctx.camera || !(o || cam.isPerspectiveCamera)) body.geometry.setDrawRange(0, near); else body.geometry.setDrawRange(near, o && S && cam !== S.cams[0] ? 0 : far); };
  const contact = new ContactShadow(ctx, { a: u.uCapA, b: u.uCapB, box: u.uBox }), v3 = [0, 0, 0], A = u.uCapA.value, C = u.uCapB.value;
  const put = (v, b, x, y, z, r) => { fr.toWorld(b, x, y, z, v3); const p = group.position; v.set(v3[0] + p.x, v3[1] + p.y, v3[2] + p.z, r); };
  // body capsules for the analytic occlusion, world space
  const capsules = () => { put(A[0], B.head, 0, .06, 0, .10); put(C[0], B.head, 0, .16, 0, .13); put(A[1], B.hips, 0, .0, 0, .135); put(C[1], B.chest, 0, .08, .02, .145);
    for (const [k, i] of SIDES) { put(A[2 + i], B['arm' + k], 0, 0, 0, .062); put(C[2 + i], B['fore' + k], 0, 0, 0, .052); A[3 + i].copy(C[2 + i]); put(C[3 + i], B['hand' + k], 0, -.10, 0, .034); put(A[6 + i], B['thigh' + k], 0, 0, 0, .078); put(C[6 + i], B['shin' + k], 0, 0, 0, .050); A[7 + i].copy(C[6 + i]); put(C[7 + i], B['foot' + k], 0, 0, 0, .036);
      put(contact.feet[i], B['foot' + k], 0, -.075, .045, .040); put(contact.feet[i + 1], B['toe' + k], 0, .008, -.035, .038); } };
  // where the box is (world): its light falls on everything around
  const boxAt = () => { const V = u.uBox.value, q = fr.q, c = B.box * 4, g = group.position; fr.toWorld(B.box, BOXO[0], BOXO[1], BOXO[2], v3); V[0].set(v3[0] + g.x, v3[1] + g.y, v3[2] + g.z); for (let i = 0; i < 3; i++) { qrot(v3, 0, q, c, i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0); V[i + 1].set(v3[0], v3[1], v3[2]); } };
  // where the dragging toes and the front heel meet the roof while he slides (world), and on which side the toes are
  const touch = { hand: new THREE.Vector3(), heel: new THREE.Vector3(), side: 1 }, drag = (v, b, y, z) => { fr.toWorld(b, 0, y, z, v3); v.set(v3[0] + group.position.x, Math.max(v3[1] + group.position.y, u.uGround.value + .015), v3[2] + group.position.z); }, touchAt = () => { const right = anim.sside > 0; touch.side = anim.sside; drag(touch.hand, right ? B.footR : B.footL, -.04, -.18); drag(touch.heel, right ? B.footL : B.footR, -.10, .055); };
  // the light of the seams: a calm ember, brighter with every coin of a streak, a pulse with every footstep, a flare when a lap is done
  let want = null, level = .3, flare = 0; const light = contact.mat.uniforms.uLight.value;
  const shine = (dt, st) => {
    const life = anim.life, idle = st.state === 'idle' || st.state === 'dead', combo = ctx.mods.game?.player?.combo || 0, k = want ?? sat(combo / 24), goal = (st.k ?? (idle ? anim.spring * .45 : .20 + 1.10 * k)) ; level += (goal - level) * (st.frozen ? 1 : Math.min(1, dt * (goal > level ? 6 : 1.6))); flare *= Math.exp(-dt * 2.6);
    const ph = idle ? (anim.clock * .45) % 1 : (anim.phase * 2 + .04) % 1; u.uGlow.value.set(level * life, (idle ? .22 : .30 + .75 * k) * life, ph, flare + anim.click * .10); u.uEyes.value = Math.pow(life, .7); u.uFill.value = .95 + 2.4 * (1 - life);      // out: the picture goes dark around him, a last soft light stays on him
   
    const n = ctx.G.uNight.value, e = (u.uGlow.value.x * .8 + u.uGlow.value.y * (.25 + .35 * Math.exp(-ph * 5)) + flare * 3) * (.03 + .115 * n) + .035 * n * life; light.set(e, e * .46, e * .12);
  };
  // the boat gives way under him: a damped swing of half a second when he comes down (3 cm), a smaller one when he is thrown back. He sinks with the roof, his feet stay on it; the game itself knows nothing of it
  let sink = 0, sinkV = 0, was = ''; const float_ = (dt, st) => {
    const p = group.position, up = p.y > BOAT.ROOF_Y - .3; if (st.state !== was) { if (up && st.state === 'land') sinkV = -.52; else if (up && st.state === 'hit') sinkV = -.30; else if (up && st.state === 'slide' && was !== 'slide') sinkV -= .16; was = st.state; }
    for (let i = 0, n = Math.max(1, Math.ceil(dt * 120)), h = Math.min(dt, .05) / n; i < n; i++) { sinkV += (-158 * sink - 6.6 * sinkV) * h; sink += sinkV * h; } if (Math.abs(sink) + Math.abs(sinkV) < 2e-4) sink = sinkV = 0; const on = p.y < BOAT.ROOF_Y + .02 && up; if (on) p.y += sink; ctx.mods.boats?.press?.(p.x, p.z, sink); return up ? sink : 0; };
  const step = (dt, st) => {
    const sk = dbg ? 0 : float_(dt, st);
    group.updateMatrix(); group.updateMatrixWorld(true);
    // motion vector = what the group really moved (floating-origin jumps and seeks fall back to the nominal velocity)
    const v = u.uVel.value.subVectors(group.position, last); if (v.lengthSq() > 9) v.copy(st.vel).multiplyScalar(dt); last.copy(group.position); anim.update(dt, st, fr);
    const g = u.uGround.value = group.position.y > BOAT.ROOF_Y - 1.1 ? BOAT.ROOF_Y + sk : CANAL.BED_Y; if (anim.snapped) { anim.snapped = false; scarf.cold = true; } scarf.update(dt, st, fr, g - group.position.y); skeleton.write(fr);
    u.uSway.value.set(anim.sway[0], anim.sway[1], anim.sway[2], anim.clock); u.uWind.value = anim.wind; u.uAura.value.set(st.glow || 0, st.bolt || 0); shine(dt, st);
    capsules(); boxAt(); contact.update(group.position, g, group.visible); if (st.state === 'slide') touchAt();
  };
  const api = {
    group, height: 1.8, touch, feet: [contact.feet[0], contact.feet[2]], mesh, anim, skeleton, scarf, body, cadence,   // cadence(speed) = footsteps/s; anim.phase: 0 = right foot touches down, .5 = left
    update(dt, st) { if (!dbg) step(dt, st); },
    glow(k) { want = k === null || k === undefined ? null : Math.max(0, Math.min(1.5, k)); }, flash(k = 1) { flare = Math.max(flare, k); },
    seek(S = 0) { anim.snap = true; anim.jumps = Math.round(S / 150); },     // camera cut: no blending from the old pose; the place decides which jump comes next
    shift() { if (ctx.mods.game?.state === 'play' && ctx.mods.game.player.s > 200) flare = 1; },      // the ring closes: a lap is done
    debug(state, phaseT = null, o = {}) { if (!state) { dbg = null; return; } dbg = { state, t: phaseT ?? 0, frozen: phaseT !== null, vel: new THREE.Vector3(o.vx ?? 0, 0, 0), st: { state, phaseT: 0, speed: o.speed ?? (state === 'idle' || state === 'dead' ? 0 : 15), vy: o.vy ?? 0, vel: null, lean: o.lean ?? 0, side: o.side ?? 0, time: 0, frozen: phaseT !== null, w: state === 'jump' && phaseT !== null ? phaseT : undefined, jump: o.jump, onBed: !!o.wet, k: o.glow, glow: o.charm, bolt: o.drum } }; dbg.st.vel = dbg.vel; if (state === 'jump') { anim.state = ''; anim.phase = o.lead < 0 ? .3 : .7; } if (o.at) group.position.set(...o.at); if (o.snap !== false) anim.snap = true; return `runner ${state} ${phaseT}`; },
    postUpdate(dt, t) { if (!dbg) return; if (!dbg.frozen) dbg.t += dt; dbg.st.phaseT = dbg.t; dbg.st.time = t; step(dt, dbg.st); },
  };
  step(1 / 60, { state: 'idle', phaseT: 0, speed: 0, vy: 0, vel: new THREE.Vector3(), lean: 0, side: 0, time: 0 });
  return api;
}
