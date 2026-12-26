// Obstacles that come with the steps of the difficulty (tuning.js STEPS), part one: what stands on the roof. stack (a wall of barrels), row (one line over all lanes), kasa (an umbrella that springs open).
// Interface, the same as in props_move.js; props.js and props_ev.js call it:
//   MOVE   { name: [max, casts shadow, g => geometry] }   moving parts, drawn by Events.put(name, ..) in instance batches: no draw call while nobody needs them (names start with b-)
//   GEO    { name: () => geometry }                       standing parts, one pooled mesh each. All of them are built while the world is built, never during play
//   class  make(o, S) -> { geo, lamps } | null            what stands still for obstacle o at ring position S (lamps as in props_geo.js), null: nothing stands still
//          step(o, e, P, dt, t, tau, x, z)                once per frame while it is less than 230 m ahead. e: scratch object of this obstacle (e.v speed there), tau: seconds until he arrives, x z: where the rules see it, in the boat frame
//          smash(o, v) -> true                            he ran into it
import { runSpeed, KASA_T } from './tuning.js';
export const KINDS = ['stack', 'row', 'kasa'], MOVE = {}, GEO = {};
export class Block {
  constructor(ev, ctx) { this.ev = ev; this.ctx = ctx; }
  make(o, S) { return null; }
  step(o, e, P, dt, t, tau, x, z) {}
  smash(o, v) { return true; }
}
