// ---------------------------------------------------------------------------
// からくり飛脚 (KARAKURI COURIER) — shared constants. World units are metres.
//   +x right, +y up, -z forward (direction of travel).
//   y = 0 is the WATER of the great canal.
//   "S" is the distance along the canal ring: S = -worldZ (mod LOOP).
// ---------------------------------------------------------------------------
export const LANE_W = 3.7;
export const LANES = [-LANE_W, 0, LANE_W];

export const BOAT = {
  WIDTH: 3.05,        // width of the hull and of the roof
  ROOF_Y: 3.8,        // running surface of a boat roof (flat)
  HULL_LEN: 17.2,      // length of one hull of a boat chain
  HULL_GAP: 0.8,       // iron chain + gangplank between two hulls (runnable, no hole)
};
export const HULL_PITCH = BOAT.HULL_LEN + BOAT.HULL_GAP; // 18 m

export const CANAL = {
  Y: 0,               // water level
  BED_Y: -0.16,       // the runner's feet when he falls between two boats: he runs on the water, ankle deep in spray
  HALF_W: 13.2,       // nothing solid of the canal itself further out than this; zones build at |x| > 13.5
  OUTER_X: 9.4,       // centre line of the two outer lanes with other people's boats (not where the channel is narrower, see WATER)
  QUAY_Y: 1.6,        // default level of the quays and streets beside the water
};

// The canal is a closed ring: the zones below repeat every LOOP metres. One lap = one day = one year.
//   sky: name of the light in this zone (gfx/sky.js PRESETS); season: stamp in the HUD
export const ZONES = [
  { id: 'spring',  ja: '花の宿場',     en: 'Blossom Town',    s0: 0,    s1: 360,  season: '春', sky: 'dawn' },    // canal town, cherry trees, lanterns still lit, haze
  { id: 'matsuri', ja: '夏祭りの大川', en: 'Festival River',  s0: 360,  s1: 680,  season: '夏', sky: 'day' },     // stalls, banners, carp streamers, thunderheads, pagoda
  { id: 'torii',   ja: '千の鳥居',     en: 'Thousand Gates',  s0: 680,  s1: 800,  season: '夏', sky: 'day' },     // vermilion gates through a dark cedar forest
  { id: 'mill',    ja: '採掘堂',       en: 'The Great Mill',  s0: 800,  s1: 940,  season: '夏', sky: 'day' },     // indoor: giant water wheels and clockwork that dig for blocks
  { id: 'vault',   ja: '大蔵',         en: 'Cold Storage',    s0: 940,  s1: 1060, season: '秋', sky: 'sunset' },  // indoor: storehouse corridor with a giant stepped plaster door
  { id: 'gorge',   ja: '紅葉の水路橋', en: 'Maple Aqueduct',  s0: 1060, s1: 1500, season: '秋', sky: 'sunset' },  // the canal crosses a deep gorge, waterfalls, great snow mountain ahead
  { id: 'castle',  ja: '雪の城下',     en: 'Snow Castle',     s0: 1500, s1: 1800, season: '冬', sky: 'dusk' },    // stone walls left and right, white towers, falling snow, lit windows
  { id: 'neon',    ja: '電光横丁',     en: 'Lightning Alley', s0: 1800, s1: 2040, season: '年越し', sky: 'night' }, // New Year's Eve in the city of tomorrow: neon, screens, fireworks
];
export const LOOP = 2040;
export const zone = id => ZONES.find(z => z.id === id);
// where the light is so low that a lantern is worth something (goods.js ARTS)
export const DARK = ['torii', 'mill', 'vault', 'castle', 'neon'], dark = S => { S = ((S % LOOP) + LOOP) % LOOP; return ZONES.some(z => S >= z.s0 && S < z.s1 && DARK.includes(z.id)); };
export const zoneAt = S => ZONES.find(z => S < z.s1) || ZONES[0];
// closed building: no sky, no sun, no weather. Box used by fog, probes and lamps
export const INDOOR = { S0: 800, S1: 1060, HALF_W: 22, HEIGHT: 24 };
// how far the open water reaches from the axis: [from S, half width]. Default is the channel between two quays
export const WATER = [[0, 13.4], [360, 13.4], [680, 13.4], [800, 13.4], [1060, 7.3], [1500, 13.4], [1800, 13.4]];
export const waterHalf = S => { let w = WATER[0][1]; for (const [s, h] of WATER) if (S >= s) w = h; return w; };

// Sun of the first light (dawn), front-right and low. Every preset in gfx/sky.js brings its own.
export const SUN_AZIMUTH = 26;    // degrees to the right of the direction of travel
export const SUN_ELEVATION = 13;  // degrees above horizon

// Camera rig relative to the runner's feet while he runs. Slides, jumps, show places and portrait: game/camera.js
export const CAM = { BACK: 3.4, UP: 2.45, PITCH: -11.8, FOV: 60, NEAR: 0.25, FAR: 2600 };

export const VIEW_DIST = 760;     // chunks further ahead than this are culled
