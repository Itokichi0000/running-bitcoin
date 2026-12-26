// Obstacles that come with the steps of the difficulty (tuning.js STEPS), part two: what comes towards him. roll (a barrel that rolls down the roof), top (a spinning top that glides over from the next boat).
// Interface: see props_block.js (names of the batches start with m-)
import { runSpeed, ROLL_K, TOP_T } from './tuning.js';
export const KINDS = ['roll', 'top'], MOVE = {}, GEO = {};
export class Mover {
  constructor(ev, ctx) { this.ev = ev; this.ctx = ctx; }
  make(o, S) { return null; }
  step(o, e, P, dt, t, tau, x, z) {}
  smash(o, v) { return true; }
}
