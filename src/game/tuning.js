// Gameplay numbers (metres, seconds) shared by the level generator, the player and the headless test-bot.
export const T = {
  RUN0: 15, RUN1: 25, RUN_RAMP: 3800,          // running speed relative to the trains: start, limit, distance constant
  ROLL0: 8, ROLL1: 12,                          // speed of the trains through the city
  GRAV: 29.5, JUMP_V: 10.8,                     // ~0.73 s airtime, 2 m apex
  VAULT_V: 16.6,                                // jump from the track bed: reaches a roof
  FASTFALL: 26, SLIDE_T: 0.66, LANE_T: 0.2, COYOTE: 0.11, BUFFER: 0.16,
  INVULN: 1.5, LOSS_MIN: 10, LOSS_PCT: 0.1,
  ROOF: 3.8, BED: -0.16, SNAP: 1.05,            // SNAP: how far below a roof edge the runner still scrambles up
  H_STAND: 1.74, H_SLIDE: 0.95,
  BARRIER_H: 0.72, GANTRY_LO: 1.2, GANTRY_HI: 1.95, OBST_HALF_S: 0.42, OBST_HALF_X: 1.45,
};
export const runSpeed = d => T.RUN0 + (T.RUN1 - T.RUN0) * (1 - Math.exp(-d / T.RUN_RAMP));
export const rollSpeed = d => T.ROLL0 + (T.ROLL1 - T.ROLL0) * (1 - Math.exp(-d / 6000));
