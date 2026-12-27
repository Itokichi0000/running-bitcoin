// ---------------------------------------------------------------------------
// The hero: 壱 (ICHI), a clockwork courier. Hat of sedge, lacquer box with golden seams on his back, vermilion scarf (docs/WORLD.md).
//   runner_rig.js  joints, sizes of box / hat / scarf, FK        runner_body.js  the model (built in a worker, runner_load.js)      runner_mat.js   shading, golden seams, own light
//   runner_anim.js all movement                                  runner_scarf.js cloth of the two tails                             runner_shadow.js contact shadow and warm light on the roof
//   runner_acts.js what he does when somebody pokes him          runner_wear.js  his colours
//   runner_parts.js the things of the shop, runner_cuts.js its costumes (all modelled at the start, in the one mesh)              runner_compose.js which parts of the mesh an outfit draws
//
// ctx.mods.runner
//   group                 origin = feet, faces -z. The game moves it, then calls update(dt, st)
//   update(dt, st)        st = { state: 'idle'|'run'|'jump'|'fall'|'land'|'slide'|'hit'|'dead', phaseT, speed, vy, vel, lean, side, time, onBed (on the water), glow (charm 0..1), bolt (drum 0..1) }
//   glow(k)               how bright the seams are: 0 = calm (they always breathe a little), 1 = full streak. up to 1.5 is allowed, glow(null) hands it back. Never called: he takes it himself from the coins in a row (game.player.combo, 24 = full)
//   flash(k = 1)          the seams flare up and fade within about a second (a lap; also done by itself when the ring closes)
//   rewind()              he winds himself up in the middle of a run (もうひと巻き): the key spins three times in .75 s, the seams go out and come back with a flare
//   seek(S)               camera cut: no blending from the old pose, scarf settles, the place decides which jump comes next
//   feet [2]              Vector4, right and left sole, world space. touch { hand, heel, side }: while he slides, the dragging toes, the heel of the front foot, and on which side the toes are (+1 right)
//   height, cadence(speed) footsteps per second; anim.phase (0 = right foot comes down, .5 = left), anim.life (1..0 while the spring runs down), anim.jump (0 crane 1 stride 2 tuck 3 top)
//   uniforms              mesh.material.uniforms.uGlow = (level, strength of the running pulse, its phase, flare), uBox[4] = centre and axes of the box in the world: whoever wants his light on something near him reads these
// The title as a toy. All of it works in the state 'idle' only; the run takes over from anything within .3 s and does not notice that it exists
//   hitTest(origin, dir)  ray in the world against the pose of this moment -> { part: 'hat'|'face'|'box'|'key'|'arm'|'leg'|'scarf'|'body', side: +1 his right, -1 his left, 0 the middle, t, point } or null. The object is used again by the next call
//   act(name, { side, k })   bow peek rattle wind wave hop step spin dizzy jog present tug (runner_acts.js). Takes over from another act at any moment. false: not now, or no such act. side -1: mirrored; k: strength
//   nudge(part, side, k)  a finger comes down on that part: he gives way in the same picture, during any act too, and swings back within half a second
//   acting, stopAct()     name of the act that is playing or ''; back to standing
//   cue = (name, k, part) => {}   'cloth' 'clack' 'tick' 'coin' 'thump' 'creak' 'key', called in the moment it is seen. Little steps of a slow turn are 'clack' with k .16, teeth of the turning head 'tick' with k .15
//   look(yaw, pitch)      where the head wants to go, radians in his own frame, like rotation.y / .x of three.js (+ = his left, up). look(null) lets go. lookAt(x, y, z): the same for a point in the world
//   face(a, secs)         the whole figure turned by a (+ = counter-clockwise from above, PI: he looks at the camera behind him), modulo whole turns, always the short way. A change of more than .8 rad at once is a turn of its own (secs, or .3 s + .16 s per rad), smaller ones are followed at once. angle = where he stands now (-PI .. PI)
//   dress(outfit, fast)   what he has on: { coat, head, box, side, neck, feet } as book.on() gives it (ids of book.js WEAR and goods.js GOODS, '' = nothing in this place, unknown = nothing). The colours fade, the parts change in the middle of it, while the band of light
//                         passes over him; fast: at once. No buffer, texture or program is made: one list of triangles is written anew. outfit = what he wears or is changing into (a copy of what was given, complete)
//   wear(id, fast)        only another coat
//   debug(state, phaseT, o)   inspect: debug('run', .25) freezes that state at phaseT (for 'run' phaseT = cycle phase 0..1, for 'jump' 0 take-off .. 1 landing, o.lead -1 mirrors, o.jump 0..3 picks the variant),
//                         debug('run', null) plays it, debug(null) returns control to the game. o: speed, vy, lean, side, wet, glow, at [x,y,z]
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { finishMesh } from '../gfx/geo.js';
import { prepareBody } from './runner_load.js';
import { runnerMaterial } from './runner_mat.js';
import { Frames, B, BOX, BOXO, HAT, qrot } from './runner_rig.js';
import { RunnerSkeleton } from './runner_skeleton.js';
import { ContactShadow } from './runner_shadow.js';
import { Scarf } from './runner_scarf.js';
import { MORPH } from './runner_morph.js';
import { DES, use } from './who.js';
import { CAST, become } from './cast/index.js';
import { BOAT, CANAL } from '../config.js';
import { Animator, cadence } from './runner_anim.js';
import { setWear, stepWear, seamLight } from './runner_wear.js';
import { compose, longest, outfitOf } from './runner_compose.js';
import { GETA_LIFT } from './runner_parts.js';

const LID = { karakusa: .012 };      // so far the scarf keeps from the lid of the box when something lies on it (the pot stands in the middle, there it never comes)
const SIDES = [['R', 0], ['L', 2]], sat = x => (x < 0 ? 0 : x > 1 ? 1 : x), wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
// the index is as long as the longest outfit there can be, and stays: dress() writes into it (b.index is the list of everything that was modelled)
function toGeometry(b) { const g = new THREE.BufferGeometry(); for (const [n, a, s, norm] of b.attr) g.setAttribute(n, new THREE.BufferAttribute(a, s, norm)); g.setIndex(new THREE.BufferAttribute(new b.index.constructor(longest(b) * 3), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, .3), 2.2); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1.4, -.3, -1.3), new THREE.Vector3(1.4, 2.5, 1.9)); return g; }
// On the title somebody can turn him and pull at him: there the tails also stay out of his arms and legs. During the run this is the plain Scarf, number for number
const LIMBS = [['arm', 'fore', .064], ['fore', 'hand', .050], ['thigh', 'shin', .082], ['shin', 'foot', .058]].flatMap(([a, b, r]) => ['R', 'L'].map(k => [B[a + k] * 3, B[b + k] * 3, r])); LIMBS.push([B.hips * 3, B.spine2 * 3, .150]);
class Tails extends Scarf {
  constructor() { super(); this.live = false; this.pull = 0; }
  _step(fr, st) {
    super._step(fr, st); if (!this.live) return; const F = fr.p, k = this.pull;
    for (let t = 0; t < 2; t++) { const p = this.p[t], o = this.o[t], n = p.length / 3;
      // a hand at the end of one tail: backwards, out to its side and a little down, stretched like a rope
      const side = t ? -1 : 1, cx = F[B.chest * 3], cy = F[B.chest * 3 + 1], cz = F[B.chest * 3 + 2]; if (k && (k > 0) === (t === 0)) { const m = Math.abs(k); for (let j = 8; j < n; j++) { const i = j * 3, u = ((j >> 1) - 3) / 11, e = m * (j > n - 5 ? .16 : .05), tx = cx + side * (.13 + .62 * u) + (j & 1 ? .04 : -.04), ty = cy + .16 - .62 * u, tz = cz + .20 + .92 * u; for (let q = 0; q < 3; q++) { const d = ((q ? q === 1 ? ty : tz : tx) - p[i + q]) * e; p[i + q] += d; o[i + q] += d * .75; } } }
      // wound round him by a turn: it finds its way back to its own side, round the front the way it came
      for (let j = 6, a = .9; j < n; j++) { const i = j * 3, x = (p[i] - cx) * side, z = p[i + 2] - cz; a += wrap(Math.atan2(z, x) - a); if (a > -.6 && a < 2.1) continue; const l = Math.hypot(x, z) + .05, g = (a < 0 ? 1 : -1) * 11 / 14400; o[i] -= side * -z / l * g; o[i + 2] -= x / l * g; }
      for (let j = 6; j < n; j++) { const i = j * 3, x = p[i], y = p[i + 1], z = p[i + 2]; for (let l = 0; l < LIMBS.length; l++) { const L = LIMBS[l], a = L[0], b = L[1], ax = F[a], ay = F[a + 1], az = F[a + 2], bx = F[b] - ax, by = F[b + 1] - ay, bz = F[b + 2] - az, u = Math.max(0, Math.min(1.25, ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / (bx * bx + by * by + bz * bz))), dx = x - ax - bx * u, dy = y - ay - by * u, dz = z - az - bz * u, d2 = dx * dx + dy * dy + dz * dz, r = L[2]; if (d2 >= r * r) continue; const e = r / Math.sqrt(d2 + 1e-9) - 1; p[i] += dx * e; p[i + 1] += dy * e; p[i + 2] += dz * e; o[i] += (p[i] - o[i]) * .3; o[i + 1] += (p[i + 1] - o[i + 1]) * .3; o[i + 2] += (p[i + 2] - o[i + 2]) * .3; } } }
  }
}
// what a finger can touch: capsules [part, side, bone, its point, bone, its point, radius]; hat and box are an ellipsoid and a box
const TOUCH = [['face', 0, B.head, [0, .035, -.012], B.head, [0, .095, -.012], .105], ['scarf', 0, B.chest, [0, .185, -.01], B.head, [0, -.03, 0], .092], ['key', 0, B.key, [0, 0, .01], B.key, [0, 0, .070], .060], ['body', 0, B.hips, [0, -.03, 0], B.chest, [0, .09, 0], .150]];
for (const [k, s] of [['R', 1], ['L', -1]]) TOUCH.push(['arm', s, B['arm' + k], [0, 0, 0], B['fore' + k], [0, 0, 0], .068], ['arm', s, B['fore' + k], [0, 0, 0], B['hand' + k], [0, -.10, 0], .050], ['leg', s, B['thigh' + k], [0, 0, 0], B['shin' + k], [0, 0, 0], .088], ['leg', s, B['shin' + k], [0, 0, 0], B['foot' + k], [0, 0, 0], .064], ['leg', s, B['foot' + k], [0, -.06, .05], B['toe' + k], [0, 0, -.07], .050]);
for (const t of [0, 1]) for (let i = 1; i < 14; i += 2) TOUCH.push(['scarf', t ? -1 : 1, B[`sc${t}_${i}`], [0, 0, 0], B[`sc${t}_${Math.min(14, i + 2)}`], [0, 0, 0], .040]);

export default async function build(ctx) {
  // Everything that belongs to the one courier who is there (who.js); figure() makes it, become() exchanges it. The mesh, its place in the world and what the others hold of it stay
  let body, skeleton, mat, u, anim, scarf, fr, index, last_ = 0; const still_ = new THREE.Matrix4();
  become(ctx.who); body = await prepareBody(ctx.quality.name, DES.id); mat = runnerMaterial(ctx);
  const mesh = new THREE.SkinnedMesh(toGeometry(body), mat); mesh.bindMode = 'detached'; mesh.frustumCulled = false;
  finishMesh(mesh, { dynamic: true, name: 'runner' });
  const group = new THREE.Group(); group.name = 'runner'; group.add(mesh); ctx.scene.add(group);
  const figure = () => { u = mat.uniforms; skeleton = new RunnerSkeleton(); u.uPrevBones.value = skeleton.prev; mesh.bind(skeleton, still_); mesh.boundingSphere = mesh.geometry.boundingSphere; mesh.boundingBox = mesh.geometry.boundingBox; index = mesh.geometry.index; anim = new Animator(); scarf = DES.cloth ? DES.cloth() : new Tails(); fr = new Frames(); };
  figure(); const last = new THREE.Vector3(1e6, 0, 0); let dbg = null, psi = 0; const breeze = { state: 'idle', speed: 0, vy: 0 };
  // only the first shadow cascade ever contains him: the others (and the small parts in every shadow / mirror view) are skipped
  let near = 0, far = 0; mesh.onBeforeRender = (r, s, cam) => { const S = ctx.shadows, o = cam.isOrthographicCamera; if (cam === ctx.camera || !(o || cam.isPerspectiveCamera)) mesh.geometry.setDrawRange(0, near); else mesh.geometry.setDrawRange(near, o && S && cam !== S.cams[0] ? 0 : far); };
  // what he has on. sw.t: way through a change, at half of it the triangles are swapped; the fade of the colours (runner_wear.js) starts in the same moment and takes as long
  const CHANGE = .5, sw = { on: outfitOf(), t: 1, due: false }, put_ = () => { sw.due = false; const c = compose(body, sw.on, index.array); near = c.near * 3; far = c.far * 3; index.needsUpdate = true; const koi = sw.on.neck === 'koi'; scarf.fat = koi ? .026 : 0; scarf.lid = Math.max(scarf.fat, LID[sw.on.box] || 0); scarf.bar = sw.on.box === 'kasa' ? .058 : 0; }; put_();
  const same = (a, b) => { for (const k in a) if (a[k] !== b[k]) return false; return true; };
  // clothes and things are ICHI's (his). While somebody else stands there they wait for him
  let his = sw.on; const dress = (o, fast = false) => { o = his = outfitOf(o); if (DES.id !== 'ichi') return; const was = sw.on; setWear(u, o.coat, fast); sw.on = o; if (fast) { sw.t = 1; put_(); return; } if (same(o, was)) return; sw.t = 0; sw.due = true; };
  // only a thing has changed, not the coat: the band of light runs over him all the same
  const change = (dt, fades) => { if (sw.t >= 1) return; sw.t = Math.min(1, sw.t + dt / CHANGE); if (sw.due && sw.t >= .5) put_(); const s = Math.sin(Math.PI * sw.t), h = u.uShim.value; h[0] = -.15 + 2.2 * sw.t; h[1] = sw.t < 1 ? s : 0; if (!fades) u.uGlow.value.w += .30 * s * s; };
  const contact = new ContactShadow(ctx, { a: u.uCapA, b: u.uCapB, box: u.uBox }), v3 = [0, 0, 0], A = u.uCapA.value, C = u.uCapB.value;
  // (another courier: the capsules are as long and as thick as his bones)
  const put = (v, b, x, y, z, r) => { if (MORPH) { const S = MORPH.S, i = b * 3; x *= S[i]; y *= S[i + 1]; z *= S[i + 2]; r *= S[i]; } fr.toWorld(b, x, y, z, v3); const p = group.position; v.set(v3[0] + p.x, v3[1] + p.y, v3[2] + p.z, r); };
  // body capsules for the analytic occlusion, world space
  const capsules = () => { put(A[0], B.head, 0, .06, 0, .10); put(C[0], B.head, 0, .16, 0, .13); put(A[1], B.hips, 0, .0, 0, .135); put(C[1], B.chest, 0, .08, .02, .145);
    for (const [k, i] of SIDES) { put(A[2 + i], B['arm' + k], 0, 0, 0, .062); put(C[2 + i], B['fore' + k], 0, 0, 0, .052); A[3 + i].copy(C[2 + i]); put(C[3 + i], B['hand' + k], 0, -.10, 0, .034); put(A[6 + i], B['thigh' + k], 0, 0, 0, .078); put(C[6 + i], B['shin' + k], 0, 0, 0, .050); A[7 + i].copy(C[6 + i]); put(C[7 + i], B['foot' + k], 0, 0, 0, .036);
      put(contact.feet[i], B['foot' + k], 0, -.075, .045, .040); put(contact.feet[i + 1], B['toe' + k], 0, .008, -.035, .038); } };
  // where the box is (world): its light falls on everything around
  const boxAt = () => { const V = u.uBox.value, q = fr.q, c = B.box * 4, g = group.position, S = MORPH?.S, k = B.box * 3; if (S) fr.toWorld(B.box, BOXO[0] * S[k], BOXO[1] * S[k + 1], BOXO[2] * S[k + 2], v3); else fr.toWorld(B.box, BOXO[0], BOXO[1], BOXO[2], v3); V[0].set(v3[0] + g.x, v3[1] + g.y, v3[2] + g.z); for (let i = 0; i < 3; i++) { qrot(v3, 0, q, c, i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0); V[i + 1].set(v3[0], v3[1], v3[2]); } };
  // where the dragging toes and the front heel meet the roof while he slides (world), and on which side the toes are
  const touch = { hand: new THREE.Vector3(), heel: new THREE.Vector3(), side: 1 }, drag = (v, b, y, z) => { fr.toWorld(b, 0, y, z, v3); v.set(v3[0] + group.position.x, Math.max(v3[1] + group.position.y, u.uGround.value + .015), v3[2] + group.position.z); }, touchAt = () => { const right = anim.sside > 0; touch.side = anim.sside; drag(touch.hand, right ? B.footR : B.footL, -.04, -.18); drag(touch.heel, right ? B.footL : B.footR, -.10, .055); };
  // the light of the seams: a calm ember, brighter with every coin of a streak, a pulse with every footstep, a flare when a lap is done
  const FILL = .5; let want = null, level = .3, flare = 0, still = FILL, wound = 1; const light = contact.mat.uniforms.uLight.value;
  const shine = (dt, st) => {
    const life = anim.life, idle = st.state === 'idle' || st.state === 'dead', combo = ctx.mods.game?.player?.combo || 0, k = want ?? sat(combo / 24), goal = (st.k ?? (idle ? anim.spring * .45 + anim.gl : .20 + 1.10 * k)) ; level += (goal - level) * (st.frozen ? 1 : Math.min(1, dt * (goal > level ? 6 : 1.6))); flare *= Math.exp(-dt * 2.6);
    const ph = idle ? (anim.clock * .45) % 1 : (anim.phase * 2 + .04) % 1; if (anim.rw < 1) wound = anim.rw; else if (wound < 1) { wound = 1; flare = Math.max(flare, .8); } const dim = wound * wound; u.uGlow.value.set(level * life * dim, (idle ? .22 : .30 + .75 * k) * life * dim, ph, flare + anim.click * .10); u.uEyes.value = Math.pow(life, .7) * (1 + anim.ey); still += ((st.state === 'idle' ? FILL : 0) - still) * Math.min(1, dt * 2.2); u.uFill.value = .95 + 2.4 * (1 - life) + .45 * (1 - Math.cos(psi)) + still;      // out: the picture goes dark around him, a last soft light stays on him. Waiting on the title he is looked at for a long time, and when he turns round we see his side without sun: a little more
   
    const n = ctx.G.uNight.value, e = (u.uGlow.value.x * .8 + u.uGlow.value.y * (.25 + .35 * Math.exp(-ph * 5)) + flare * 3) * (.03 + .115 * n) + .035 * n * life; seamLight(u, e, light);
  };
  // the boat gives way under him: a damped swing of half a second when he comes down (3 cm), a smaller one when he is thrown back. He sinks with the roof, his feet stay on it; the game itself knows nothing of it
  let sink = 0, sinkV = 0, was = ''; const float_ = (dt, st) => {
    const p = group.position, up = p.y > BOAT.ROOF_Y - .3; if (st.state !== was) { if (up && st.state === 'land') sinkV = -.52; else if (up && st.state === 'hit') sinkV = -.30; else if (up && st.state === 'slide' && was !== 'slide') sinkV -= .16; was = st.state; }
    for (let i = 0, n = Math.max(1, Math.ceil(dt * 120)), h = Math.min(dt, .05) / n; i < n; i++) { sinkV += (-158 * sink - 6.6 * sinkV) * h; sink += sinkV * h; } if (Math.abs(sink) + Math.abs(sinkV) < 2e-4) sink = sinkV = 0; const on = p.y < BOAT.ROOF_Y + .02 && up; if (on) p.y += sink; ctx.mods.boats?.press?.(p.x, p.z, sink); return up ? sink : 0; };
  // on high clogs he stands 5.5 cm above the roof. Only the picture of him is lifted, in the frames, behind everything that moves him: jump, slide and hit stay what they are. When he lies there it goes down to nothing
  let lift = 0; const raise = (dt, st) => { const goal = sw.on.feet === 'geta' && !sw.due && st.state !== 'dead' ? GETA_LIFT : 0; lift = st.frozen || Math.abs(goal - lift) < 1e-4 ? goal : lift + (goal - lift) * Math.min(1, dt * 11); if (lift) for (let i = 1; i < fr.p.length; i += 3) fr.p[i] += lift; };
  // where the camera is, seen from him
  const viewer = () => { const c = ctx.camera.position, p = group.position, dx = c.x - p.x, dz = c.z - p.z; anim.va = wrap(Math.atan2(-dx, -dz) - psi); anim.vp = Math.atan2(c.y - p.y - 1.45, Math.hypot(dx, dz)); };
  const step = (dt, st) => {
    const sk = dbg ? 0 : float_(dt, st);
    group.updateMatrix(); group.updateMatrixWorld(true);
    // motion vector = what the group really moved (floating-origin jumps and seeks fall back to the nominal velocity)
    const v = u.uVel.value.subVectors(group.position, last); if (v.lengthSq() > 9) v.copy(st.vel).multiplyScalar(dt); last.copy(group.position);
    if (anim.live) viewer(); anim.update(dt, st, fr);
    // everything up to the scarf is computed in his own frame; then the whole figure is turned at once, and what reads the frames afterwards (skin, capsules, box, feet, finger) needs to know nothing of it
    const turned = wrap(anim.psi - psi); psi = anim.psi; scarf.live = anim.live; scarf.pull = anim.pull; if (turned) scarf.swing(turned); let cs = st; if (anim.air > 0) { cs = breeze; breeze.speed = anim.air; }
    const g = u.uGround.value = group.position.y > BOAT.ROOF_Y - 1.1 ? BOAT.ROOF_Y + sk : CANAL.BED_Y; if (anim.snapped) { anim.snapped = false; scarf.cold = true; } scarf.update(dt, cs, fr, g - group.position.y - lift); if (psi) fr.spin(psi); raise(dt, st); skeleton.write(fr);
    u.uSway.value.set(anim.sway[0], anim.sway[1], anim.sway[2], anim.clock); u.uWind.value = anim.wind; u.uAura.value.set(st.glow || 0, st.bolt || 0); shine(dt, st); const fades = u.uW.t < 1; stepWear(u, dt); change(dt, fades);
    capsules(); burn(); if (lift) for (const f of contact.feet) f.y -= lift; boxAt(); contact.update(group.position, g, group.visible); if (st.state === 'slide') touchAt();
  };
  // the flame in the head of the lantern: it goes with the spring, breathes and flickers. lamp: what gfx/lamps.js reads, [x, y, z, r, g, b, size]
  const lamp = [0, 0, 0, 0, 0, 0, .42], burn = () => {
    if (!DES.flame) return; const [x, y, z, k] = DES.flame, t = anim.clock, n = ctx.G.uNight.value, l = ctx.G.uLamp.value, f = Math.pow(anim.life, .7) * (1 + .035 * Math.sin(t * 9.1 + 2 * Math.sin(t * 2.3)) + .025 * Math.sin(t * 23) + .5 * flare), p = group.position;
    fr.toWorld(B.head, x, y, z, v3); lamp[0] = v3[0] + p.x; lamp[1] = v3[1] + p.y; lamp[2] = v3[2] + p.z; u.uLant.value.set(lamp[0], lamp[1], lamp[2], (.85 + 1.15 * n) * f); lamp[3] = k * l * f; lamp[4] = k * .52 * l * f; lamp[5] = k * .19 * l * f; };
  // where his stamps land, the boat gives way too
  const cue = (name, k, part) => { if (k >= .5 && (name === 'clack' || name === 'thump') && part !== 'arm' && part !== 'box') sinkV -= .30 * k; api.cue(name, k, part); }; anim.cue = cue;
  // ray against what he is made of. First as he is, then everything a finger's width thicker: what is really under the finger wins over what is only near it
  const found = { part: '', side: 0, t: 0, point: new THREE.Vector3() }, P = [0, 0, 0], Q = [0, 0, 0], O = [0, 0, 0], E = [0, 0, 0], inFrame = (b, x, y, z, dir, o) => { const q = fr.q, i = b * 4; if (!dir) { x -= fr.p[b * 3]; y -= fr.p[b * 3 + 1]; z -= fr.p[b * 3 + 2]; } back[0] = -q[i]; back[1] = -q[i + 1]; back[2] = -q[i + 2]; back[3] = q[i + 3]; qrot(o, 0, back, 0, x, y, z); }, back = [0, 0, 0, 1];
  const probe = (o, d, fat) => {
    const g = group.position, ox = o.x - g.x, oy = o.y - g.y, oz = o.z - g.z, dx = d.x, dy = d.y, dz = d.z; let best = 1e9, part = '', side = 0;
    // hat: a flat ellipsoid; box: slabs
    inFrame(B.hat, ox, oy, oz, false, O); inFrame(B.hat, dx, dy, dz, true, E); { const rx = HAT.R + .006 + fat, ry = .078 + fat * .6, x = O[0] / rx, y = (O[1] - HAT.y - .048) / ry, z = (O[2] - HAT.z) / rx, a = E[0] / rx, b = E[1] / ry, c = E[2] / rx, A2 = a * a + b * b + c * c, B2 = x * a + y * b + z * c, h = B2 * B2 - A2 * (x * x + y * y + z * z - 1), t = h > 0 ? (-B2 - Math.sqrt(h)) / A2 : -1; if (t > 0) { best = t; part = 'hat'; side = 0; } }
    inFrame(B.box, ox, oy, oz, false, O); inFrame(B.box, dx, dy, dz, true, E); { let t0 = 0, t1 = best; for (let i = 0; i < 3; i++) { const e = Math.abs(E[i]) < 1e-7 ? 1e-7 : E[i], h = BOX.h[i] + .008 + fat, a = (BOXO[i] - h - O[i]) / e, b = (BOXO[i] + h - O[i]) / e; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } if (t0 < t1) { best = t0; part = 'box'; } }
    for (let n = 0; n < TOUCH.length; n++) { const q = TOUCH[n], r = q[6] + (q[0] === 'key' ? fat * 1.3 : fat); fr.toWorld(q[2], q[3][0], q[3][1], q[3][2], P); fr.toWorld(q[4], q[5][0], q[5][1], q[5][2], Q); const bx = Q[0] - P[0], by = Q[1] - P[1], bz = Q[2] - P[2], ax = ox - P[0], ay = oy - P[1], az = oz - P[2], bb = bx * bx + by * by + bz * bz + 1e-9, bd = bx * dx + by * dy + bz * dz, ba = bx * ax + by * ay + bz * az, da = dx * ax + dy * ay + dz * az, aa = ax * ax + ay * ay + az * az;
      const a = bb - bd * bd, b = bb * da - ba * bd, c = bb * aa - ba * ba - r * r * bb, h = b * b - a * c; let t = -1; if (h >= 0 && a > 1e-9) { t = (-b - Math.sqrt(h)) / a; const y = ba + t * bd; if (y <= 0 || y >= bb) { const e = y <= 0 ? 0 : 1, cx = ax - bx * e, cy = ay - by * e, cz = az - bz * e, b2 = dx * cx + dy * cy + dz * cz, h2 = b2 * b2 - (cx * cx + cy * cy + cz * cz - r * r); t = h2 > 0 ? -b2 - Math.sqrt(h2) : -1; } } if (t > 0 && t < best) { best = t; part = q[0]; side = q[1]; } }
    if (!part) return null; found.part = part; found.t = best; const p = found.point.set(o.x + dx * best, o.y + dy * best, o.z + dz * best); if (!side) { const x = (p.x - g.x) * Math.cos(psi) - (p.z - g.z) * Math.sin(psi); side = Math.abs(x) < .03 ? 0 : Math.sign(x); } found.side = side; return found; };
  // Another courier takes over. He is modelled in the worker and his shaders are compiled while the one before still stands there; then, in one moment between two pictures, they change places. gate: a promise, the moment is not before that (the smoke has to be thick enough)
  //   -> true when id stands there, false if somebody else was asked for in the meantime
  const other = async (id, gate) => {
    const d = CAST[id] || CAST.ichi, n = ++last_; if (d === DES) return true; const b = await prepareBody(ctx.quality.name, d.id); if (!b || n !== last_) return false;
    const g = toGeometry(b), m = runnerMaterial(ctx, d, u), trial = new THREE.SkinnedMesh(g, m); trial.bindMode = 'detached'; trial.bind(skeleton, still_); trial.frustumCulled = false;
    for (const k in m.uniforms) { const t = m.uniforms[k]?.value; if (t?.isTexture && t !== u[k]?.value) ctx.renderer.initTexture(t); }
    // (a browser that cannot compile beside the pictures does it here in one go)
    if (ctx.renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([ctx.renderer.compileAsync(trial, ctx.camera, ctx.scene), new Promise(r => setTimeout(r, 9000))]); else ctx.renderer.compile(trial, ctx.camera, ctx.scene); await gate; if (n !== last_) { gone(g, m, u); return false; }
    const was = [mesh.geometry, mat, skeleton, u], turned = wrap(psi), phase = anim.phase; use(d); body = b; mat = mesh.material = m; mesh.geometry = g; figure(); anim.cue = cue; anim.phase = phase; psi = 0; lift = 0; sw.on = d.id === 'ichi' ? his : outfitOf(); sw.t = 1; put_(); lamp[3] = lamp[4] = lamp[5] = 0; if (d.id === 'ichi') setWear(u, his.coat, true);
    gone(was[0], was[1], u, was[3]); was[2].dispose(); was[2].prev.dispose();
    if (idle_ && !dbg) { step(0, idle_); anim.face(turned, .001); step(1 / 60, idle_); anim.jolt = 0; } return true;
  };
  // give back what only he had on the card
  const gone = (g, m, keep, own = m.uniforms) => { g.dispose(); m.dispose(); for (const k in own) { const t = own[k]?.value; if (t?.isTexture && t !== keep[k]?.value && /^u(Ink|Dial)$/.test(k)) t.dispose(); } }; let idle_ = null;
  const api = {
    group, height: 1.8, touch, lamp, feet: [contact.feet[0], contact.feet[2]], mesh, get anim() { return anim; }, get skeleton() { return skeleton; }, get scarf() { return scarf; }, get body() { return body; }, get who() { return DES.id; }, become: other, cadence,   // cadence(speed) = footsteps/s; anim.phase: 0 = right foot touches down, .5 = left
    update(dt, st) { idle_ = st.state === 'idle' ? st : null; if (!dbg) step(dt, st); },
    glow(k) { want = k === null || k === undefined ? null : Math.max(0, Math.min(1.5, k)); }, flash(k = 1) { flare = Math.max(flare, k); }, rewind() { anim.rw = 0; wound = 0; },
    hitTest(origin, dir) { return probe(origin, dir, 0) || probe(origin, dir, .038); },
    act(name, { side = 1, k = 1 } = {}) { viewer(); return anim.act(name, side, k); }, nudge(part, side, k) { viewer(); return anim.nudge(part, side, k); }, get acting() { return anim.a ? anim.a.name : ''; }, stopAct() { anim.stop(); }, cue() {},
    look(yaw, pitch) { anim.look(yaw, pitch); }, lookAt(x, y, z) { const h = B.head * 3, p = group.position, dx = x - p.x - fr.p[h], dy = y - p.y - fr.p[h + 1] - .08, dz = z - p.z - fr.p[h + 2]; anim.look(wrap(Math.atan2(-dx, -dz) - psi), Math.atan2(dy, Math.hypot(dx, dz))); },
    face(a, secs) { anim.face(a, secs); }, get angle() { return wrap(psi); }, dress, get outfit() { return sw.on; }, wear(id, fast) { dress({ ...sw.on, coat: id }, fast); },
    seek(S = 0) { if (anim.live) anim.calm(); psi = 0; anim.snap = true; anim.jumps = Math.round(S / 150); },     // camera cut: no blending from the old pose; the place decides which jump comes next
    shift() { if (ctx.mods.game?.state === 'play' && ctx.mods.game.player.s > 200) flare = 1; },      // the ring closes: a lap is done
    debug(state, phaseT = null, o = {}) { if (!state) { dbg = null; return; } dbg = { state, t: phaseT ?? 0, frozen: phaseT !== null, vel: new THREE.Vector3(o.vx ?? 0, 0, 0), st: { state, phaseT: 0, speed: o.speed ?? (state === 'idle' || state === 'dead' ? 0 : 15), vy: o.vy ?? 0, vel: null, lean: o.lean ?? 0, side: o.side ?? 0, time: 0, frozen: phaseT !== null, w: state === 'jump' && phaseT !== null ? phaseT : undefined, jump: o.jump, onBed: !!o.wet, k: o.glow, glow: o.charm, bolt: o.drum } }; dbg.st.vel = dbg.vel; if (state === 'jump') { anim.state = ''; anim.phase = o.lead < 0 ? .3 : .7; } if (o.at) group.position.set(...o.at); if (o.snap !== false) anim.snap = true; return `runner ${state} ${phaseT}`; },
    postUpdate(dt, t) { if (!dbg) return; if (!dbg.frozen) dbg.t += dt; dbg.st.phaseT = dbg.t; dbg.st.time = t; step(dt, dbg.st); },
  };
  step(1 / 60, { state: 'idle', phaseT: 0, speed: 0, vy: 0, vel: new THREE.Vector3(), lean: 0, side: 0, time: 0 });
  return api;
}
