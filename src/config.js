// ---------------------------------------------------------------------------
// RUNNING BITCOIN — shared constants. World units are metres.
//   +x right, +y up, -z forward (direction of travel).
//   y = 0 is the TOP OF THE RAILS on the elevated line.
//   "S" is the distance along the city ring: S = -worldZ (mod LOOP).
// ---------------------------------------------------------------------------
export const LANE_W = 3.7;
export const LANES = [-LANE_W, 0, LANE_W];

export const TRAIN = {
  WIDTH: 3.05,        // body width
  ROOF_Y: 3.8,        // running surface of a train roof (flat centre part)
  CAR_LEN: 17.2,      // body length of one car
  CAR_GAP: 0.8,       // rubber-bellows gap between two cars (runnable, no hole)
  FLOOR_Y: 1.05,
};
export const CAR_PITCH = TRAIN.CAR_LEN + TRAIN.CAR_GAP; // 18 m

export const DECK = {
  RAIL_Y: 0,
  TIE_Y: -0.16,       // top of the ties — the runner's feet when he falls between trains
  HALF_W: 13.2,       // half width of the elevated structure (incl. outer tracks + catwalks)
  OUTER_X: 9.4,       // centre line of the two outer (decorative) tracks: x = +-9.4
  STREET_Y: -7.0,     // street / river-road level
  WATER_Y: -24,
};

// The city is a closed ring: the zones below repeat every LOOP metres.
export const ZONES = [
  { id: 'genesis', name: 'GENESIS QUARTER', s0: 0,    s1: 360  }, // brick tenements, murals, laundry
  { id: 'avenue',  name: 'HODL AVENUE',     s0: 360,  s1: 680  }, // stone avenue, wide street + park on the right
  { id: 'tunnelA', name: 'GENESIS TUNNEL',  s0: 680,  s1: 800  }, // stone portal, brick vault, green columns
  { id: 'hall',    name: 'MEMPOOL CENTRAL', s0: 800,  s1: 940  }, // grand station hall, chandeliers, light shaft
  { id: 'tunnelB', name: 'COLD STORAGE',    s0: 940,  s1: 1060 }, // steel vault tunnel, white light
  { id: 'bridge',  name: 'LIGHTNING BRIDGE',s0: 1060, s1: 1500 }, // suspension bridge over the river
  { id: 'midtown', name: 'HASHRATE CANYON', s0: 1500, s1: 1800 }, // glass towers, neon
  { id: 'square',  name: 'SATOSHI SQUARE',  s0: 1800, s1: 2040 }, // LED billboards
];
export const LOOP = 2040;
export const zone = id => ZONES.find(z => z.id === id);
export const TUNNEL = { S0: 680, S1: 1060, HALF_W: 17, HEIGHT: 17 };

// Default golden-hour sun: front-right, low.
export const SUN_AZIMUTH = 26;    // degrees to the right of the direction of travel
export const SUN_ELEVATION = 13;  // degrees above horizon

// Camera rig relative to the runner's feet while he runs (matches the reference framing). Slides, jumps, show places and portrait: game/camera.js
export const CAM = { BACK: 3.4, UP: 2.45, PITCH: -11.8, FOV: 60, NEAR: 0.25, FAR: 2600 };

export const VIEW_DIST = 760;     // chunks further ahead than this are culled
