// Surface library ids. < 40 : texture-array surfaces (uv in metres). >= 40 : special shaders (see special.js).
export const SURF = {
  PLAIN: 0,
  // --- wood
  WOOD_DARK: 1,        // charred / tar-black cedar boards with battens: walls of town houses and storehouses
  WOOD_CEDAR: 2,       // sun-silvered brown cedar boards: walls, fences, jetties
  WOOD_BEAM: 3,        // hewn posts and beams, long grain, checks (cracks) — grain along u
  WOOD_DECK: 4,        // oiled, foot-worn planks: boat roofs and floors, bamboo nails
  SHINGLE: 5,          // cypress-bark shingles, thick, layered, mossy in places
  // --- roofs
  THATCH: 6,           // reed thatch, top and cut edge
  KAWARA: 7,           // whole field of grey roof tiles (far roofs): courses across v, rolls along v
  TILE: 8,             // skin of a single smoked roof tile (near roofs are modelled): silver grey, slightly metallic sheen
  // --- walls and stone
  PLASTER: 9,          // white lime plaster, hairline cracks, rain streaks (neutral: tint it)
  NAMAKO: 10,          // black flat tiles with raised white plaster lattice, diagonal
  EARTH: 11,           // ochre mud wall with chopped straw (neutral-warm: tint gently)
  RAMPART: 12,         // castle wall: huge fitted boulders with small wedges between them, .1 m relief
  STONE_CUT: 13,       // cut granite blocks: quays, steps, bases
  PAVING: 14,          // worn stone paving of streets
  GROUND: 15,          // trodden earth with grit
  MOSS: 16,            // moss and short grass
  ROCK: 17,            // cliff
  SNOW: 18,
  // --- finishes
  LACQUER: 19,         // urushi: deep clear gloss with dust and hair scratches (neutral: tint it)
  VERMILION: 20,       // painted timber, chips and sun-faded edges show the wood (neutral paint: tint it, e.g. #c8371f)
  GOLD: 21,            // gold leaf in squares, metal
  BRONZE: 22,          // brown bronze with green patina, metal
  IRON: 23,            // hammered black iron, metal
  BRASS: 24,           // polished and rubbed brass of gears and fittings, metal
  ROPE: 25,            // twisted straw rope, strands along u
  STRAW: 26,           // woven straw: rice bales, mats
  FABRIC: 27,          // plain woven cloth (neutral: tint it)
  PAPER: 28,           // handmade paper, fibres (neutral)
  BAMBOO: 29,          // bamboo skin, poles side by side along u, nodes
  BARK: 30,            // cedar / cherry bark, along v
  REED: 31,            // split-reed blinds, thin rods along u
  // 32 = large-scale variation maps used by surfLib (never use it as a surface)
  CONCRETE: 33,        // city of tomorrow: fair-faced concrete
  PANEL: 34,           // painted metal panels with seams (neutral: tint it)
  STEEL: 35,           // brushed steel, metal
  // --- specials
  SHOJI: 40,           // paper sliding window. uv 0..1 over the opening. vCol = colour of the wood. Glows from inside when lit (seed), shadows of people and things on the paper
  LATTICE: 41,         // town-house front of vertical wooden bars with a real room behind (parallax). uv 0..1, vCol = colour of the wood
  SHOP: 42,            // open, lit shop or tavern: shelves, counter, people (parallax). uv 0..1 over the opening. vCol = colour of the light
  SIGN: 43,            // uv = signage-atlas uv (signUV(name)). emissive code > 0 : self-lit
  LEAF: 44,            // foliage card. uv = leaf atlas uv, alpha-tested. vCol = leaf tint
  LIGHT: 45,           // pure emitter. vCol = colour, emissive code = strength
  GLASS: 46,           // dark glass, mostly reflection
  PAINT: 47,           // clear-coated paint. vCol = paint colour
  CABIN: 48,           // boat cabin: a row of paper windows with guests behind. uv: u metres along the hull, v 0..1
  SKIN: 49,            // people far away
  OFFICE_WINDOW: 50,   // window of a modern building, interior-mapped. uv 0..1, vCol = frame colour
  LANTERN: 51,         // paper lantern lit from inside: ribs, warm core, uv u 0..1 round, v 0..1 up. vCol = colour of the paper, emissive code = strength
  CURTAIN_WALL: 52,    // glass tower skin of the city of tomorrow. uv in metres
};
// Give every window its own .seed(0..255): it picks lit / dark, room, people, curtains.
// uv conventions of the library (metres; GeoBuilder boxes do the right thing): walls, stone, plaster streaks, KAWARA courses: v is UP (or up the slope).
//   WOOD_BEAM, ROPE, BAMBOO, REED: grain / strands / poles run along u. WOOD_DARK, WOOD_CEDAR, WOOD_DECK, SHINGLE, BARK: boards run along v.
// Tinting: vertex colour multiplies the albedo. "neutral" surfaces want a tint, the others have their natural colour with a white tint; tint gently (#ddd..#fff) for variety.
//   Wood, mortar and bare metal that show through chipped paint keep their own colour whatever the tint.
export const NUM_SURF_LAYERS = 36;      // 0..31 and 33..35 materials, 32: variation maps
const P = {                             // metres per tile, metal, macro [albedo blotches, dirt streaks along v, roughness], relief [height lo, hi (m), cavity AO per metre, 1 = painted: uSurfA.a holds paint coverage instead of height]
  0: [2, 0, [.05, 0, .05], [-.001, .001, 0, 0]], 1: [2, 0, [.22, .3, .08], [-.006, .014, 60, 0]], 2: [2, 0, [.24, .3, .08], [-.006, .014, 60, 0]], 3: [1.6, 0, [.2, .1, .08], [-.01, .006, 70, 0]], 4: [2, 0, [.2, .05, .12], [-.006, .006, 60, 0]], 5: [2, 0, [.28, .2, .06], [-.01, .03, 30, 0]],
  6: [2, 0, [.26, .3, .05], [-.02, .05, 22, 0]], 7: [2.4, 0, [.2, .3, .12], [-.03, .05, 18, 0]], 8: [1, .15, [.16, .2, .12], [-.003, .004, 60, 0]], 9: [3, 0, [.12, .4, .06], [-.004, .004, 60, 1]], 10: [1.8, 0, [.12, .3, .1], [-.004, .03, 30, 0]], 11: [2.4, 0, [.22, .3, .06], [-.006, .008, 60, 0]],
  12: [6, 0, [.24, .4, .08], [-.12, .1, 8, 0]], 13: [3.2, 0, [.24, .4, .06], [-.02, .03, 24, 0]], 14: [3.2, 0, [.24, 0, .1], [-.02, .014, 40, 0]], 15: [3, 0, [.26, 0, .06], [-.014, .02, 40, 0]], 16: [2, 0, [.3, 0, .05], [-.02, .04, 24, 0]], 17: [8, 0, [.3, .3, .08], [-.3, .3, 4, 0]], 18: [4, 0, [.05, 0, .08], [-.03, .03, 14, 0]],
  19: [1.5, 0, [.05, .05, .08], [-.0008, .0008, 0, 0]], 20: [2, 0, [.14, .3, .12], [-.004, .003, 60, 1]], 21: [.8, 1, [.06, 0, .08], [-.0008, .0008, 0, 0]], 22: [1.2, .8, [.2, .3, .1], [-.003, .003, 60, 0]], 23: [1.2, .9, [.16, .2, .12], [-.004, .003, 60, 0]], 24: [1, 1, [.1, .05, .12], [-.0008, .0008, 0, 0]], 25: [.6, 0, [.12, 0, .05], [-.02, .02, 40, 0]],
  26: [.8, 0, [.16, .1, .05], [-.01, .012, 60, 0]], 27: [.6, 0, [.05, .05, 0], [-.004, .004, 200, 0]], 28: [1, 0, [.06, .05, .04], [-.001, .001, 60, 0]], 29: [1.2, 0, [.16, .2, .1], [-.05, .03, 20, 0]], 30: [1.6, 0, [.26, .2, .05], [-.03, .03, 24, 0]], 31: [1, 0, [.12, .2, .05], [-.004, .004, 120, 0]], 32: [21, 0, [0, 0, 0], [0, 1, 0, 0]],
  33: [4, 0, [.2, .34, .1], [-.008, .008, 60, 0]], 34: [2.4, 0, [.12, .24, .14], [-.008, .008, 50, 1]], 35: [1.5, 1, [.1, .04, .1], [-.001, .001, 0, 0]],
};
export const SURF_SCALE = Array.from({ length: NUM_SURF_LAYERS }, (_, i) => P[i][0]);
export const SURF_METAL = SURF_SCALE.map((_, i) => P[i][1]);
export const SURF_BUMP = SURF_SCALE.map(() => 1);
const MACRO = SURF_SCALE.map((_, i) => P[i][2]);
export const SURF_RELIEF = SURF_SCALE.map((_, i) => P[i][3]);
const arr = a => `float[${NUM_SURF_LAYERS}](${a.map(x => Number(x).toFixed(4)).join(',')})`;
const v4 = f => `vec4[${NUM_SURF_LAYERS}](${SURF_SCALE.map((_, i) => `vec4(${f(i).map(x => Number(x).toFixed(4)).join(',')})`).join(',')})`;
export const SURF_GLSL = `
const float SURF_SCALE[${NUM_SURF_LAYERS}] = ${arr(SURF_SCALE)};
const float SURF_METAL[${NUM_SURF_LAYERS}] = ${arr(SURF_METAL)};
const float SURF_BUMP[${NUM_SURF_LAYERS}] = ${arr(SURF_BUMP)};
const vec4 SURF_P[${NUM_SURF_LAYERS}] = ${v4(i => [1 / SURF_SCALE[i], SURF_METAL[i], SURF_BUMP[i], SURF_RELIEF[i][3]])};   // 1/scale, metal, bump, painted
const vec4 SURF_Q[${NUM_SURF_LAYERS}] = ${v4(i => [...MACRO[i], 0])};                                                    // macro: albedo, streaks, roughness
`;
