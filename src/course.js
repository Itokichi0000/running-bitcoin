// ---------------------------------------------------------------------------
// THE COURSE: how long he runs through every place.
//
// The places stand on a ring of LOOP metres (config.js ZONES), 120 to 440 m each: at full speed that is gone in four to twelve seconds, and nobody has seen a town in that time. So he passes a piece [a, b) of
// every place n times, laid end to end; what stands before a and behind b (gates, the first look, the way out) comes once. Nothing is built twice: the pieces of the world are drawn at every spot of the way where
// they are in sight (world/index.js), and the shaders fold the way back onto the ring (GLSL_RING in gfx/glsl.js).
//
//   S   metres on the ring, as in config.js: where things were built, where the lights stand. Always 0 .. LOOP
//   V   metres of the way as he runs it, from the first morning on: 0 .. course.total. World z = -V; at the end of the year everything is put back by course.total (main.js)
//
//   course.v, .s                the camera now (at(z), once per frame)
//   course.S(V), sAt(z)         what stands there, z = world z
//   course.bare                 for the moment world z is -S: a light probe is being captured (world.focus). place(z) = the S of a place as a whole at world z (flow), also then
//   course.first(S), last(S)    V of the first / last time that S is passed; every(S): all of them
//   course.ahead(V, back)       metres from the camera to V, never less than -back
//   course.to(S, back)          the same to the nearest copy of S
//   course.rel(S)               where the camera is, measured backwards from the last copy of S: what stands once and opens or grows as he comes near asks with this
//   course.within(a, b)         between the first a and the last time that he reaches b (the border of two places is the end of the one before)?
//   course.flow(V)              for everything that belongs to a place as a whole (light, weather, sound, wetness): runs from s0 to s1 without a jump, within EDGE m of both ends metre by metre, slower in between
//   course.fold(on)             false: the bare ring, V = S (tools and tests that look at a place by its S). Returns what it was
// Pure arithmetic: also runs in node (tests/course.test.mjs, tests/level.test.mjs)
// ---------------------------------------------------------------------------
import { ZONES, LOOP } from './config.js';
import { mod, clamp } from './util.js';

// [a, b, how often], so that no place is over in less than 18 seconds, however fast he is by then (tests/course.test.mjs). Together four times LOOP: at the end of the year the world is put back by course.total, and patterns that repeat with LOOP must meet themselves
export const PLAN = {
  spring: [0, 360, 2], matsuri: [360, 680, 3], torii: [680, 800, 6], mill: [800, 920, 7], vault: [940, 1040, 10], gorge: [1060, 1460, 3], castle: [1500, 1800, 4], neon: [1800, 2000, 7],
  sea: [2040, 2310, 4], abyss: [2310, 2560, 4], crystal: [2560, 2800, 4], moon: [2800, 3060, 4], lotus: [3060, 3310, 4], forge: [3310, 3570, 4], cloud: [3570, 3830, 4], stars: [3830, 4080, 4],
};
// Pieces of a place that do not come every time: 'first', 'last' or a list of passes (0 = the first). By the name of the chunk (world.add). The shadow of the mill's front begins a hand's width before the mill, so it belongs to the wood
export const ONCE = {
  titleLanterns: 'first', 'matsuri-gate': 'first', 'mill-front': 'first', 'mill-front-shadow': 'last', 'mill-front-wheel': 'first', 'vault-gate': 'last', 'vault-gate-leaves': 'last', 'castle-gate': 'last',
  'sea-gate': 'last', 'abyss-wall': 'last', 'crystal-end': 'last', 'moon-gate': 'last', 'lotus-volcano': 'last', 'forge-end': 'last', 'stars-gate': 'last', 'stars-bank': 'last',
};
export const EDGE = 60;

const lay = list => { let v = 0; return list.map(([z, a, b, n]) => { const L = b - a, len = z.s1 - z.s0 + (n - 1) * L, g = { id: z.id, s0: z.s0, s1: z.s1, a, b, n, L, v0: v, len, m: Math.min(EDGE, (z.s1 - z.s0) * .44) }; v += len; return g; }); };
const LONG = lay(ZONES.map(z => [z, ...PLAN[z.id]])), RING = lay([[{ id: 'ring', s0: 0, s1: LOOP }, 0, LOOP, 1]]), sum = L => L[L.length - 1].v0 + L[L.length - 1].len;

class Course {
  constructor() { this.s = this.v = 0; this.on = null; this.bare = false; this.ver = 0; this.fold(true); }
  fold(on) { const was = this.on; if (on !== was) { this.on = on; this.ver++; this.legs = on ? LONG : RING; this.total = sum(this.legs); this.at(-this.first(this.s)); } return was; }
  // --- arithmetic
  leg(V) { V = mod(V, this.total); const G = this.legs; let i = G.length - 1; while (i > 0 && V < G[i].v0) i--; return G[i]; }
  legS(S) { S = mod(S, LOOP); const G = this.legs; let i = 0; while (i < G.length - 1 && S >= G[i].s1) i++; return G[i]; }
  S(V) { V = mod(V, this.total); const g = this.leg(V); return g.s0 + V - g.v0 - clamp(Math.floor((V - g.v0 - g.a + g.s0) / g.L), 0, g.n - 1) * g.L; }
  first(S) { S = mod(S, LOOP); const g = this.legS(S); return g.v0 + S - g.s0 + (S >= g.b ? (g.n - 1) * g.L : 0); }
  last(S) { S = mod(S, LOOP); const g = this.legS(S); return g.v0 + S - g.s0 + (S >= g.a ? (g.n - 1) * g.L : 0); }
  // the end of whatever lies before S (a gate at the border of two places)
  end(S) { return this.last(S - .01) + .01; }
  // where a piece s0 .. s1 of the world stands on the way
  copies(s0, s1, once) { const g = this.legS(s0), v = g.v0 + s0 - g.s0, n = g.n, V = n < 2 || s1 <= g.a + .01 ? [v] : s0 >= g.b - .01 ? [v + (n - 1) * g.L] : Array.from({ length: n }, (_, k) => v + k * g.L); return !once || V.length < 2 ? V : once === 'first' ? [V[0]] : once === 'last' ? [V[n - 1]] : V.filter((_, k) => once.includes(k)); }
  every(S) { return this.copies(mod(S, LOOP), mod(S, LOOP) + .02); }
  flow(V = this.v) { V = mod(V, this.total); const g = this.leg(V), x = V - g.v0, w = g.s1 - g.s0, m = g.m; return x < m ? g.s0 + x : x > g.len - m ? g.s1 - g.len + x : g.s0 + m + (x - m) * (w - 2 * m) / (g.len - 2 * m); }
  // --- seen from the camera
  ahead(V, back = 0) { return mod(V - this.v + back, this.total) - back; }
  to(S, back = 60) { const g = this.legS(S), v0 = this.first(S), n = S >= g.a && S < g.b ? g.n : 1; let d = 1e9; for (let k = 0; k < n; k++) d = Math.min(d, this.ahead(v0 + k * g.L, back)); return d; }
  rel(S) { const h = this.total / 2; return S - (mod(this.last(S) - this.v + h, this.total) - h); }
  within(a, b) { const v0 = this.first(a), w = mod(this.end(b) - v0, this.total) || this.total; return mod(this.v - v0, this.total) < w; }
  // --- the camera
  at(z) { this.v = mod(-z, this.total); this.s = this.S(this.v); this.bare = false; }
  sAt(z) { return this.S(-z); }
  place(z) { return this.bare ? mod(-z, LOOP) : this.flow(-z); }
  // --- for the shaders (gfx/uniforms.js): the place he has left, the one he is in, and the two that follow. z = world z of the camera
  uniforms(z, leg, fold) {
    const G = this.legs, n = G.length; if (n === 1) { ringUniforms(z + this.v, leg, fold); return; }
    const i = G.indexOf(this.leg(this.v)); let V = G[i].v0 - G[(i + n - 1) % n].len; for (let j = 0; j < 4; j++) { const g = G[(i + n - 1 + j) % n], x = z + this.v - V; leg[j].set(x, g.len, g.s0, g.s1 - g.s0); fold[j].set(x - (g.a - g.s0), g.L, g.n, g.a); V += g.len; }
  }
}
// the bare ring, S = 0 at world z = z0 (light probes: they stand at z = -S)
export function ringUniforms(z0, leg, fold) { for (let j = 0; j < 4; j++) { const x = j < 2 ? z0 - j * LOOP : -1e8 - j; leg[j].set(x, LOOP, 0, LOOP); fold[j].set(x, LOOP, 1, 0); } }
export const course = new Course();
