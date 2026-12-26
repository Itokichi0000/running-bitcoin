// Gameplay numbers (metres, seconds) shared by the level generator, the player and the headless test-bot.
export const T = {
  RUN0: 15, RUN1: 33, RUN_RAMP: 3600,          // running speed relative to the boats: start, limit, distance constant (19.4 at 1000 m, 22.7 at 2000, 29.6 at 6000)
  ROLL0: 8, ROLL1: 12, MOOR: 0.8,               // speed of the boats down the canal; MOOR: on the title they lie nearly still at the quay
  LAUNCH: 1.8,                                  // seconds in which they gather way after the start
  GRAV: 29.5, JUMP_V: 10.8,                     // ~0.73 s airtime, 2 m apex
  VAULT_V: 16.6,                                // jump from the water: reaches a roof
  FASTFALL: 26, SLIDE_T: 0.66, LANE_T: 0.2, LANE_T1: .165, COYOTE: 0.11, BUFFER: 0.16,
  INVULN: 1.5, LOSS0: 2, LOSS_M: 0.058, LOSS_NEAR: 350, LOSS_FRONT: 1.6,        // price of a hit in coins: next to nothing in the first town (nobody is out in the first 20 seconds), then it grows with the distance; running into the front of a boat costs more
  ROOF: 3.8, BED: -0.16, SNAP: 1.05, TRIP: 0.28,  // how far below a roof edge the runner still scrambles up: SNAP after a jump or a lane change, TRIP when he just ran off the edge (a gap never carries him over by itself)
  CLIMB: 0.35,                                  // after running into the front of a boat he goes up along it and moves on when his feet are this close to the roof
  NEAR: 3,                                      // coins for a near miss
  TOUCH: 2, TOUCH_LO: .8,                       // coins for a lantern touched in the jump; his feet have to be this high above the roof
  H_STAND: 1.74, H_SLIDE: 0.95,
  CARGO_H: 0.72, LINTEL_LO: 1.2, LINTEL_HI: 3.2, OBST_HALF_S: 0.42, OBST_HALF_X: 1.45,
};
export const runSpeed = d => T.RUN0 + (T.RUN1 - T.RUN0) * (1 - Math.exp(-d / T.RUN_RAMP));
// a lane change is a little quicker at full speed, or the fastest passages would feel like running in honey: .2 s at the start, .165 at the limit
export const laneTime = v => T.LANE_T + (T.LANE_T1 - T.LANE_T) * Math.min(1, Math.max(0, (v - T.RUN0) / (T.RUN1 - T.RUN0)));
export const rollSpeed = d => T.ROLL0 + (T.ROLL1 - T.ROLL0) * (1 - Math.exp(-d / 6000));
// The coins are the life bar: whoever cannot pay for a hit is out. The counter warns when it gets that far.
export const hitCost = (d, front) => Math.round((T.LOSS0 + T.LOSS_M * d * d / (d + T.LOSS_NEAR)) * (front ? T.LOSS_FRONT : 1));

// --- the steps of the difficulty ------------------------------------------------------------------------------------------------------------------
// He starts on step 1. Each entry: [metres from which the step counts, the new obstacle that comes with it]. After the last one a new step follows every STEP_MORE metres, without end.
// The kinds (o.kind of an obstacle; o.type stays what the rules know: 'wall' only another lane helps, 'cargo' jump, 'lintel' slide):
//   stack  wall     barrels piled up high on the roof, they never move. From about 3000 m on a second one more and more often closes the other side of a wall in the middle (o.pair = id of that wall): then only one way is right
//   roll   cargo    a barrel that rolls towards him along his own roof. The rules see it where they meet (o.s); drawn it is (o.s - P.s) * ROLL_K further ahead, at most o.run metres (free roof behind o.s, laid by level.js)
//   row    lintel or cargo on every lane that has a roof there, all at the same o.s: no way round. o.row = number of the row, o.lanes = its lanes, o.lead = true on one of them
//   top    wall     a spinning top as high as he is: it stands on the roof of lane o.from, glides over and is in his lane TOP_T seconds before he arrives. The way is free where it came from
//   kasa   wall     a folded paper umbrella on the roof that springs open KASA_T seconds before he arrives
export const STEPS = [[0], [350, 'stack'], [700, 'roll'], [1100, 'row'], [1550, 'top'], [2050, 'kasa'], [2600], [3200], [3900], [4700]], STEP_MORE = 900;
export const ROLL_K = .55, TOP_T = .95, KASA_T = 1.05;
// 1, 2, 3 .. at distance d
export const stepAt = d => { let n = 1; for (let i = 1; i < STEPS.length; i++) if (d >= STEPS[i][0]) n = i + 1; const l = STEPS[STEPS.length - 1][0]; return d < l ? n : n + Math.floor((d - l) / STEP_MORE); };
export const stepFrom = n => n <= STEPS.length ? STEPS[Math.max(1, n) - 1][0] : STEPS[STEPS.length - 1][0] + (n - STEPS.length) * STEP_MORE;
// may this kind come at distance d?
export const known = (kind, d) => STEPS.some(q => q[1] === kind && d >= q[0]);
// What the way asks of somebody who makes no mistake, by distance: [metres, shortest pause between two actions in seconds, actions a minute, lane changes a minute, obstacles a minute over all lanes].
// level.js steers towards these numbers all the time: where a set piece or a quiet place has cost something, the next passage is a little denser. tests/ramp.test.mjs measures what comes out
// What comes out late in the run is about 93 actions a minute instead of 95 and 130 obstacles instead of 140: every machine of the lap keeps solo() seconds free on both sides. From 6500 m on the density stays the same (one action in .38 s is the limit of what is fair); only the speed still grows a little
export const PACE = [[0, 1, 33, 10, 16], [350, 1, 40, 11, 24], [700, 1, 44, 13, 34], [1000, .88, 48, 16, 45], [2000, .65, 62, 24, 75], [3000, .57, 74, 30, 102], [4000, .50, 82, 34, 122], [5000, .46, 88, 38, 135], [6000, .425, 91, 39, 135], [8000, .40, 95, 40, 140]];
// Seconds without any other obstacle, on no lane, before and after a machine of the ring (level.js GATES, SWERVE): always about 30 m. That is 1.5 s in the first lap, when he meets them for the first time, 1.2 s at 3000 m and 1 s from 6500 m on, when he has known them for a long time
export const solo = d => Math.min(1.5, Math.max(1, 30 / runSpeed(d)));
export const pace = (d, k) => { let i = 1; while (i < PACE.length - 1 && d > PACE[i][0]) i++; const a = PACE[i - 1], b = PACE[i], t = Math.min(1, Math.max(0, (d - a[0]) / (b[0] - a[0]))); return a[k] + (b[k] - a[k]) * t; };
