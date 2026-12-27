// Who is running. There is one figure at a time, and everything that makes him (joints, cloth, model, shading, movement) is written for ICHI, the first of them. Another courier (cast/<id>.js) is a table of what is different about him.
// DES is that table, read at the moment of use; whoever keeps something worked out from it does so in onUse(). The worker that models a body has a copy of its own of all this: it can build one courier while another one runs.
//   use(d)       from now on the figure is d. Only while no figure of the one before is drawn any more (runner.js become)
//   onUse(f)     f(DES) now and after every change, in the order of the calls (the joints first)
// What a table may hold. All of it can be missing; an empty table is ICHI
//   id, morph { K, sho, s: { bone: [x, y, z] } ... }   proportions: runner_morph.js
//   bones [{ name, parent, at, ax, rz, rx }]   turning parts of his own (Frames.ex, set by turn), loose [names]: bones his own cloth writes, bind(frames): where these rest
//   key [x, y, z], reach [y, z]   his key in the frame of the hips, and where a hand takes hold of it
//   scarf { SEG, WT, mantle }, tie, cloth    runner_scarf.js: spacing and width of the two tails; what they are tied to; another class in place of the scarf
//   grip { p, pole, f, n, c }     how a hand holds his hat (head frame, right hand): wrist, where the elbow points, fingers, palm, curl
//   run { abd, tw }, stand { .. }, nod, unbend, swing, bail    small things about his movement: runner_anim.js. turn(anim, ex, run, dt): his own turning parts
//   build(acc, K, put, tailor)    his model: parts with a dot in their name, off: parts of the everyday body he does not have, on: his own, with: costumes of the shop he borrows parts of, stuff(bone, reg, o): another material for an everyday part
//   laced, gofun, tabi, rope      his feet and hands: runner_body.js
//   look(L, W, SILVER)            his colours: slots of runner_wear.js.  skin { vpars, vdef, fpars, paint, surf, uniforms }: his shading, changes to runner_mat.js
//   flame [x, y, z, power]        the light he carries in his head
//   gift                          what he can do (goods.js)
export const ICHI = Object.freeze({ id: 'ichi' });
export let DES = ICHI;
const F = [];
export function onUse(f) { F.push(f); f(DES); }
export function use(d) { if (d === DES) return; DES = d; for (const f of F) f(d); }
