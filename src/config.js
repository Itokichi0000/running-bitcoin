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

// The canal is a closed ring: the zones below repeat every LOOP metres. It is two years long (YEAR metres each). The first year is the old canal: one day from dawn to midnight, one place after the other. Behind
// the gate of New Year's Eve begins the canal that is on no map (地図にない運河): eight places further and further from home, until the river of stars runs out into the town of the first morning.
//   sky: name of the light in this zone (gfx/sky.js PRESETS); season: stamp in the HUD; like: the old place whose music, boats and habits it borrows wherever it has none of its own (kin());
//   far: its shapes are worked out in a worker while he runs towards it and thrown away when he has passed (world/far.js)
export const ZONES = [
  { id: 'spring',  ja: '花の宿場',     en: 'Blossom Town',    s0: 0,    s1: 360,  season: '春', sky: 'dawn' },    // canal town, cherry trees, lanterns still lit, haze
  { id: 'matsuri', ja: '夏祭りの大川', en: 'Festival River',  s0: 360,  s1: 680,  season: '夏', sky: 'day' },     // stalls, banners, carp streamers, thunderheads, pagoda
  { id: 'torii',   ja: '千の鳥居',     en: 'Thousand Gates',  s0: 680,  s1: 800,  season: '夏', sky: 'day' },     // vermilion gates through a dark cedar forest
  { id: 'mill',    ja: '採掘堂',       en: 'The Great Mill',  s0: 800,  s1: 940,  season: '夏', sky: 'day' },     // indoor: giant water wheels and clockwork that dig for blocks
  { id: 'vault',   ja: '大蔵',         en: 'Cold Storage',    s0: 940,  s1: 1060, season: '秋', sky: 'sunset' },  // indoor: storehouse corridor with a giant stepped plaster door
  { id: 'gorge',   ja: '紅葉の水路橋', en: 'Maple Aqueduct',  s0: 1060, s1: 1500, season: '秋', sky: 'sunset' },  // the canal crosses a deep gorge, waterfalls, great snow mountain ahead
  { id: 'castle',  ja: '雪の城下',     en: 'Snow Castle',     s0: 1500, s1: 1800, season: '冬', sky: 'dusk' },    // stone walls left and right, white towers, falling snow, lit windows
  { id: 'neon',    ja: '電光横丁',     en: 'Lightning Alley', s0: 1800, s1: 2040, season: '年越し', sky: 'night' }, // New Year's Eve in the city of tomorrow: neon, screens, fireworks
  { id: 'sea',     ja: '初日の大海原', en: 'First Sunrise Sea', s0: 2040, s1: 2310, season: '元旦', sky: 'firstsun', like: 'matsuri', far: true },  // the open sea: great waves, fishing boats, a lighthouse, the first sun of the year ahead
  { id: 'abyss',   ja: '龍宮の回廊',   en: 'Dragon Palace Passage', s0: 2310, s1: 2560, season: '海', sky: 'deep', like: 'vault', far: true },       // a passage of brass and glass on the floor of the sea: corals, shoals, a whale, the vermilion palace
  { id: 'crystal', ja: '水晶の坑道',   en: 'Crystal Mine',      s0: 2560, s1: 2800, season: '地', sky: 'cave', like: 'mill', far: true },        // under the earth: walls of glowing crystal, an underground fall, old mine works
  { id: 'moon',    ja: '月の竹林',     en: 'Moon Bamboo',       s0: 2800, s1: 3060, season: '月', sky: 'moonlit', like: 'torii', far: true },    // a bamboo forest in the mist under a giant moon
  { id: 'lotus',   ja: '霞の蓮池',     en: 'Lotus Mist',        s0: 3060, s1: 3310, season: '霞', sky: 'pearl', like: 'spring', far: true },     // a still lake, lotus as big as houses, mountains like ink on silk
  { id: 'forge',   ja: '火の山の鋳場', en: 'Volcano Forge',     s0: 3310, s1: 3570, season: '火', sky: 'ember', like: 'mill', far: true },       // the great foundry in the fire mountain: falls of molten gold, basalt, sparks
  { id: 'cloud',   ja: '雲海の空橋',   en: 'Sky Bridge',        s0: 3570, s1: 3830, season: '空', sky: 'high', like: 'gorge', far: true },       // an aqueduct above a sea of clouds, floating rocks with pines, kites, airships of paper
  { id: 'stars',   ja: '天の川',       en: 'River of Stars',    s0: 3830, s1: 4080, season: '星', sky: 'galaxy', like: 'neon', far: true },      // the canal runs through the night sky itself, giant rings of brass turn round it
];
export const LOOP = 4080, YEAR = 2040;
// The next time round nothing is as it was: after the last gate (S 4080) every place comes back at another hour, under another sky and with another name; the rounds repeat after the last list. Whatever a list does not name stays as it is above.
// Ask with lightOf(zone, turn) and named(zone, turn). turn = gates he has passed since the title (gfx/daylight.js turn)
export const TURNS = [{}, {
  spring:  { sky: 'moonlit',  ja: '夜桜の宿場',       en: 'Blossom Town by Moonlight' },
  matsuri: { sky: 'dusk',     ja: '宵宮の大川',       en: 'Festival Eve River' },
  torii:   { sky: 'pearl',    ja: '朝霧の鳥居',       en: 'Gates in the Mist' },
  mill:    { sky: 'pearl' },
  vault:   { sky: 'high' },
  gorge:   { sky: 'high',     ja: '青空の水路橋',     en: 'Aqueduct in the Blue' },
  castle:  { sky: 'high',     ja: '晴れた雪の城',     en: 'Snow Castle in the Sun' },
  neon:    { sky: 'sunset',   ja: '夕焼けの電光横丁', en: 'Lightning Alley at Sunset' },
  sea:     { sky: 'moonlit',  ja: '月夜の大海原',     en: 'Moonlit Sea' },
  moon:    { sky: 'dawn',     ja: '夜明けの竹林',     en: 'Bamboo at Daybreak' },
  lotus:   { sky: 'sunset',   ja: '夕映えの蓮池',     en: 'Lotus in the Evening Glow' },
  cloud:   { sky: 'sunset',   ja: '夕焼けの空橋',     en: 'Sky Bridge at Sunset' },
}, {
  spring:  { sky: 'firstsun', ja: '朝焼けの宿場',     en: 'Blossom Town at Sunrise' },
  matsuri: { sky: 'night',    ja: '夜祭りの大川',     en: 'Night Festival River' },
  torii:   { sky: 'moonlit',  ja: '月の鳥居',         en: 'Gates under the Moon' },
  mill:    { sky: 'moonlit' },
  vault:   { sky: 'dawn' },
  gorge:   { sky: 'dawn',     ja: '夜明けの水路橋',   en: 'Aqueduct at Daybreak' },
  castle:  { sky: 'moonlit',  ja: '月の雪城',         en: 'Snow Castle under the Moon' },
  neon:    { sky: 'galaxy',   ja: '星空の電光横丁',   en: 'Lightning Alley under the Stars' },
  sea:     { sky: 'sunset',   ja: '夕陽の大海原',     en: 'Sunset Sea' },
  moon:    { sky: 'galaxy',   ja: '星降る竹林',       en: 'Bamboo under Falling Stars' },
  lotus:   { sky: 'moonlit',  ja: '月の蓮池',         en: 'Lotus under the Moon' },
  cloud:   { sky: 'firstsun', ja: '朝焼けの空橋',     en: 'Sky Bridge at Sunrise' },
}];
const round = turn => TURNS[((turn % TURNS.length) + TURNS.length) % TURNS.length];
export const lightOf = (z, turn = 0) => round(turn)[z.id]?.sky || z.sky, named = (z, turn = 0) => { const n = round(turn)[z.id]; return n?.ja ? { ...z, ...n } : z; };
export const zone = id => ZONES.find(z => z.id === id), kin = id => zone(id)?.like || id;
// where the light is so low that a lantern is worth something (goods.js ARTS). Not the crystals and not the forge: they shine by themselves
export const DARK = ['torii', 'mill', 'vault', 'castle', 'neon', 'abyss', 'moon', 'stars'], dark = S => { S = ((S % LOOP) + LOOP) % LOOP; return ZONES.some(z => S >= z.s0 && S < z.s1 && DARK.includes(z.id)); };
export const zoneAt = S => ZONES.find(z => S < z.s1) || ZONES[0];
// closed building: no sky, no sun, no weather. Box used by fog, probes and lamps
export const INDOOR = { S0: 800, S1: 1060, HALF_W: 22, HEIGHT: 24 };
// how far the open water reaches from the axis: [from S, half width]. Default is the channel between two quays
export const WATER = [[0, 13.4], [360, 13.4], [680, 13.4], [800, 13.4], [1060, 7.3], [1500, 13.4], [1800, 13.4], [3060, 170], [3310, 13.4], [3570, 7.3], [3830, 13.4]];
export const waterHalf = S => { let w = WATER[0][1]; for (const [s, h] of WATER) if (S >= s) w = h; return w; };

// Sun of the first light (dawn), front-right and low. Every preset in gfx/sky.js brings its own.
export const SUN_AZIMUTH = 26;    // degrees to the right of the direction of travel
export const SUN_ELEVATION = 13;  // degrees above horizon

// Camera rig relative to the runner's feet while he runs. Slides, jumps, show places and portrait: game/camera.js
export const CAM = { BACK: 3.4, UP: 2.45, PITCH: -11.8, FOV: 60, NEAR: 0.25, FAR: 2600 };

export const VIEW_DIST = 760;     // chunks further ahead than this are culled
