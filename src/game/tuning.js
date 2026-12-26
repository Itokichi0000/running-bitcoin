// Gameplay numbers (metres, seconds) shared by the level generator, the player and the headless test-bot.
export const T = {
  RUN0: 15, RUN1: 36, RUN_RAMP: 1300,          // running speed relative to the boats: start, distance constant (19.8 at 340 m, 26.3 at 1000, 31.7 at 2000, 35 at 4000), and what it comes to; RUN_MORE: beyond that it grows on slowly, by RUN_TOP at most
  RUN_MORE: .0007, RUN_TOP: 5,
  ROLL0: 8, ROLL1: 12, MOOR: 0.8,               // speed of the boats down the canal; MOOR: on the title they lie nearly still at the quay
  LAUNCH: 1.8,                                  // seconds in which they gather way after the start
  GRAV: 29.5, JUMP_V: 10.8,                     // ~0.73 s airtime, 2 m apex
  VAULT_V: 16.6,                                // jump from the water: reaches a roof
  FASTFALL: 26, SLIDE_T: 0.66, LANE_T: 0.2, LANE_T1: .165, COYOTE: 0.11, BUFFER: 0.16,
  INVULN: 1.5, LOSS0: 3, LOSS_M: 0.066, LOSS_NEAR: 350, LOSS_FRONT: 1.6,        // price of a hit in coins: next to nothing in the first town (nobody is out in the first 20 seconds), then it grows with the distance; running into the front of a boat costs more
  ROOF: 3.8, BED: -0.16, SNAP: 1.05, TRIP: 0.28,  // how far below a roof edge the runner still scrambles up: SNAP after a jump or a lane change, TRIP when he just ran off the edge (a gap never carries him over by itself)
  CLIMB: 0.35,                                  // after running into the front of a boat he goes up along it and moves on when his feet are this close to the roof
  NEAR: 3,                                      // coins for a near miss
  TOUCH: 2, TOUCH_LO: .8,                       // coins for a lantern touched in the jump; his feet have to be this high above the roof
  H_STAND: 1.74, H_SLIDE: 0.95,
  CARGO_H: 0.72, LINTEL_LO: 1.2, LINTEL_HI: 3.2, OBST_HALF_S: 0.42, OBST_HALF_X: 1.45,
};
export const runSpeed = d => T.RUN0 + (T.RUN1 - T.RUN0) * (1 - Math.exp(-d / T.RUN_RAMP)) + Math.min(T.RUN_TOP, Math.max(0, d - 2000) * T.RUN_MORE);
// a lane change is a little quicker at full speed, or the fastest passages would feel like running in honey: .2 s at the start, .165 at the limit
export const laneTime = v => T.LANE_T + (T.LANE_T1 - T.LANE_T) * Math.min(1, Math.max(0, (v - T.RUN0) / (T.RUN1 - T.RUN0)));
export const rollSpeed = d => T.ROLL0 + (T.ROLL1 - T.ROLL0) * (1 - Math.exp(-d / 6000));
// The coins are the life bar: whoever cannot pay for a hit is out. The counter warns when it gets that far.
export const hitCost = (d, front) => Math.round((T.LOSS0 + T.LOSS_M * d * d / (d + T.LOSS_NEAR)) * (front ? T.LOSS_FRONT : 1));

// --- the steps of the difficulty ------------------------------------------------------------------------------------------------------------------
// He starts on step 1. Each entry: [metres from which the step counts, the new obstacle that comes with it]. After the last one a new step follows every STEP_MORE metres, without end.
// The kinds (o.kind of an obstacle; o.type stays what the rules know: 'wall' only another lane helps, 'cargo' jump, 'lintel' slide):
//   stack  wall     barrels piled up high on the roof, they never move. From about 1200 m on a second one more and more often closes the other side of a wall in the middle (o.pair = id of that wall): then only one way is right
//   roll   cargo    a barrel that rolls towards him along his own roof. The rules see it where they meet (o.s); drawn it is (o.s - P.s) * ROLL_K further ahead, at most o.run metres (free roof behind o.s, laid by level.js)
//   row    lintel or cargo on every lane that has a roof there, all at the same o.s: no way round. o.row = number of the row, o.lanes = its lanes, o.lead = true on one of them
//   top    wall     a spinning top as high as he is: it stands on the roof of lane o.from, glides over and is in his lane TOP_T seconds before he arrives. The way is free where it came from
//   kasa   wall     a folded paper umbrella on the roof that springs open KASA_T seconds before he arrives
export const STEPS = [[0], [200, 'stack'], [330, 'roll'], [500, 'row'], [700, 'top'], [920, 'kasa'], [1200], [1500], [1850], [2250]], STEP_MORE = 400;
export const ROLL_K = .55, TOP_T = .95, KASA_T = 1.05;
// 1, 2, 3 .. at distance d
export const stepAt = d => { let n = 1; for (let i = 1; i < STEPS.length; i++) if (d >= STEPS[i][0]) n = i + 1; const l = STEPS[STEPS.length - 1][0]; return d < l ? n : n + Math.floor((d - l) / STEP_MORE); };
export const stepFrom = n => n <= STEPS.length ? STEPS[Math.max(1, n) - 1][0] : STEPS[STEPS.length - 1][0] + (n - STEPS.length) * STEP_MORE;
// may this kind come at distance d?
export const known = (kind, d) => STEPS.some(q => q[1] === kind && d >= q[0]);
// What the way asks of somebody who makes no mistake, by distance: [metres, shortest pause between two actions in seconds, actions a minute, lane changes a minute, obstacles a minute over all lanes].
// level.js steers towards these numbers all the time: where a set piece or a quiet place has cost something, the next passage is a little denser. tests/ramp.test.mjs measures what comes out
// It is steep on purpose: after one minute (about 1300 m) he is close to the full density, and from 2300 m on it hardly grows any more (two actions within .37 s are the limit of what is fair); from there on it is the speed that grows.
// Below 1200 m what comes out stays up to a fifth behind these numbers: every new kind gets a moment for itself (level.js _debut), and every machine of the lap keeps solo() seconds free on both sides
export const PACE = [[0, .95, 38, 12, 24], [170, .88, 46, 15, 38], [330, .76, 54, 19, 54], [500, .67, 61, 23, 70], [700, .58, 70, 29, 88], [920, .50, 80, 34, 108], [1200, .45, 90, 38, 128], [1500, .42, 95, 40, 136], [1850, .40, 98, 41, 141], [2250, .395, 101, 42, 145], [4000, .39, 103, 43, 148]];
// Seconds without any other obstacle, on no lane, before and after a machine of the ring (level.js GATES, SWERVE): always about 25 m, 1.2 s in the first town, .95 s from 1000 m on
export const solo = d => Math.min(1.2, Math.max(.95, 25 / runSpeed(d)));
export const pace = (d, k) => { let i = 1; while (i < PACE.length - 1 && d > PACE[i][0]) i++; const a = PACE[i - 1], b = PACE[i], t = Math.min(1, Math.max(0, (d - a[0]) / (b[0] - a[0]))); return a[k] + (b[k] - a[k]) * t; };
