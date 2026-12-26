// Surface library ids. < 40 : texture-array surfaces (uv in metres). >= 40 : special shaders (see special.js).
export const SURF = {
  PLAIN: 0,
  // --- wood
  WOOD_DARK: 1,        // charred / tar-black cedar boards with battens: walls of town houses and storehouses
  WOOD_CEDAR: 2,       // sun-silvered brown cedar boards: walls, fences, jetties
  WOOD_BEAM: 3,        // hewn posts and beams, long grain, checks (cracks) — grain along u
  WOOD_DECK: 4,        // oiled, foot-worn planks along v (4 across 1.6 m), bamboo nails: boat roofs and floors, engawa
  SHINGLE: 5,          // cypress-bark shingles, thick, layered, mossy in places
  // --- roofs
  THATCH: 6,           // reed thatch, top and cut edge
  KAWARA: 7,           // whole field of grey roof tiles (far roofs): courses across v, rolls along v
  TILE: 8,             // skin of a single smoked roof tile (near roofs are modelled): silver grey, slightly metallic sheen
  // --- walls and stone
  PLASTER: 9,          // white lime plaster, hairline cracks, rain streaks (neutral: tint it)
  NAMAKO: 10,          // black flat tiles with raised white plaster lattice, diagonal
  EARTH: 11,           // ochre mud wall with chopped straw (neutral-warm: tint gently)
  RAMPART: 12,         // castle wall: fitted boulders .5 to 1.7 m with small wedges between them, relief .2 m. Two cuts of the wall are mixed by place, so it never repeats visibly
  STONE_CUT: 13,       // cut granite blocks: quays, steps, bases
  PAVING: 14,          // worn stone paving of streets
  GROUND: 15,          // trodden earth with grit
  MOSS: 16,            // moss and short grass
  ROCK: 17,            // cliff: dipping beds, broken blocks, ledges (two cuts mixed as RAMPART). v is up
  SNOW: 18,            // wind-packed snow with ice crystals. For snow ON things use nothing: settle() does it by place (see special.js)
  // --- finishes
  LACQUER: 19,         // urushi: deep clear gloss with dust and hair scratches (neutral: tint it)
  VERMILION: 20,       // painted timber, chips and sun-faded edges show the wood (neutral paint: tint it, e.g. #c8371f)
  GOLD: 21,            // gold leaf in squares, metal
  BRONZE: 22,          // brown bronze with green patina, metal
  IRON: 23,            // hammered black iron, metal
  BRASS: 24,           // polished and rubbed brass of gears and fittings, metal
  ROPE: 25,            // twisted straw rope: strands of 45 degrees, right on a tube (u round, v along) and on a strip
  STRAW: 26,           // woven straw: rice bales, mats
  FABRIC: 27,          // plain woven cloth (neutral: tint it)
  PAPER: 28,           // handmade paper, fibres (neutral)
  BAMBOO: 29,          // bamboo poles of 6 cm side by side, running along u, nodes
  BARK: 30,            // cedar / cherry bark, along v
  REED: 31,            // split-reed blinds, thin rods along u
  // 32 = large-scale variation maps used by surfLib (never use it as a surface), 36..38 = what one only sees from a few metres: fibres and pores of wood, crystals and pits of stone, scratches and dust on polish (SURF_F)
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
export const NUM_SURF_LAYERS = 39;      // 0..31 and 33..35 materials, 32: variation maps, 36..38: fine layers
const P = {                             // [metres per tile along u, along v], metal, macro [albedo blotches, dirt streaks along v, roughness, how well snow and moss settle on it], relief [height lo, hi (m), cavity AO per metre, 1 = painted: uSurfA.a holds paint coverage instead of height]
  0: [[2, 2], 0, [.05, 0, .05, 1], [-.001, .001, 0, 0]],
  1: [[1.6, 3.2], 0, [.22, .25, .08, 1], [-.004, .018, 40, 0]], 2: [[1.6, 3.2], 0, [.22, .3, .08, 1], [-.006, .012, 60, 0]], 3: [[3.2, .8], 0, [.2, .06, .08, 1], [-.012, .005, 60, 0]], 4: [[1.6, 3.2], 0, [.18, .05, .12, .8], [-.004, .008, 60, 0]], 5: [[1.6, 1.6], 0, [.28, .2, .06, 1.1], [-.008, .032, 34, 0]], 6: [[1.2, 2.4], 0, [.26, .3, .05, 1.1], [-.03, .04, 24, 0]],
  7: [[2.4, 2.35], 0, [.2, .3, .12, 1], [-.005, .085, 10, 0]], 8: [[.9, .9], 0, [.16, .2, .12, 1], [-.003, .003, 60, 0]], 9: [[4, 4], 0, [.10, .24, .06, 1], [-.010, .010, 60, 1]], 10: [[1.8, 1.8], 0, [.12, .3, .1, 1], [-.004, .024, 34, 0]], 11: [[2.4, 2.4], 0, [.22, .3, .06, 1], [-.012, .012, 60, 0]],
  12: [[9, 7], 0, [.22, .4, .08, 1.25], [-.15, .10, 7, 0]], 13: [[3.2, 2.4], 0, [.20, .28, .09, 1], [-.02, .03, 30, 0]], 14: [[3.2, 3.2], 0, [.24, 0, .1, 1], [-.01, .024, 40, 0]], 15: [[3, 3], 0, [.26, 0, .06, 1.1], [-.014, .02, 40, 0]], 16: [[2, 2], 0, [.3, 0, .05, 1.1], [-.03, .04, 20, 0]], 17: [[9, 9], 0, [.3, .3, .08, 1.3], [-.35, .45, 3, 0]], 18: [[4, 4], 0, [.02, 0, .08, 0], [-.03, .03, 8, 0]],
  19: [[1.5, 1.5], 0, [.03, .03, .06, .8], [-.001, .001, 0, 0]], 20: [[1.6, 2.4], 0, [.14, .28, .12, 1], [-.003, .003, 60, 1]], 21: [[1, 1], 1, [.06, 0, .08, .6], [-.0008, .0008, 0, 0]], 22: [[1.2, 1.2], .9, [.2, .3, .1, .8], [-.003, .003, 60, 0]], 23: [[1.2, 1.2], .9, [.16, .2, .12, .8], [-.002, .004, 60, 0]], 24: [[1, 1], 1, [.1, .05, .12, .6], [-.0008, .0008, 0, 0]],
  25: [[.6, .6], 0, [.12, 0, .05, 1], [-.014, .01, 40, 0]], 26: [[.8, .4], 0, [.16, .1, .05, 1], [-.008, .012, 90, 0]], 27: [[.6, .6], 0, [.05, .05, 0, .9], [-.007, .007, 200, 0]], 28: [[1, 1], 0, [.06, .05, .04, .7], [-.001, .001, 60, 0]], 29: [[2.4, .48], 0, [.16, .15, .1, .9], [-.03, .006, 24, 0]], 30: [[1.2, 2.4], 0, [.26, .2, .05, 1], [-.008, .03, 24, 0]], 31: [[1.2, .6], 0, [.12, .2, .05, .9], [-.002, .006, 120, 0]],
  32: [[21, 21], 0, [0, 0, 0, 0], [0, 1, 0, 0]],
  33: [[3.6, 3.6], 0, [.18, .34, .1, 1], [-.016, .006, 60, 0]], 34: [[2.4, 2.4], 0, [.10, .24, .12, .9], [-.004, .014, 50, 1]], 35: [[1.5, 1.5], 1, [.1, .04, .1, .7], [-.001, .001, 0, 0]],
  36: [[.8, .8], 0, [0, 0, 0, 0], [-.002, .002, 0, 0]], 37: [[.8, .8], 0, [0, 0, 0, 0], [-.003, .003, 0, 0]], 38: [[.8, .8], 0, [0, 0, 0, 0], [-.001, .001, 0, 0]],
};
// The fine layer of every material: [layer, tiles per metre, strength of its relief, of its light and dark]. A stone wall of half a metre per stone gets it larger than a plank. Grain along u: 3, 29
const F = { 1: [36, 1.25, .8, .34], 2: [36, 1.25, .8, .30], 3: [36, 1.1, .8, .30], 4: [36, 1.25, .75, .26], 5: [36, 1, .6, .2], 7: [38, .8, .5, .12], 8: [38, 1.25, .5, .12], 9: [37, .5, .45, .09], 10: [38, 1, .5, .1], 11: [37, .6, .7, .2], 12: [37, .42, 1.1, .36], 13: [37, .75, .9, .30], 14: [37, .75, .8, .26],
  15: [37, .7, .9, .3], 17: [37, .4, 1.1, .36], 19: [38, 1.25, .35, .04], 20: [38, 1.25, .6, .10], 21: [38, 1.25, .3, .05], 22: [38, 1.25, .6, .15], 23: [38, 1.25, .8, .2], 24: [38, 1.25, .4, .08], 29: [36, .8, .4, .2], 30: [36, .9, .9, .35], 33: [37, .6, .5, .2], 34: [38, 1.25, .5, .1], 35: [38, 1.25, .4, .08] };
export const SURF_SCALE = Array.from({ length: NUM_SURF_LAYERS }, (_, i) => P[i][0]);      // [u, v] metres
export const SURF_METAL = SURF_SCALE.map((_, i) => P[i][1]);
export const SURF_RELIEF = SURF_SCALE.map((_, i) => P[i][3]);
const v4 = f => `vec4[${NUM_SURF_LAYERS}](${SURF_SCALE.map((_, i) => `vec4(${f(i).map(x => Number(x).toFixed(4)).join(',')})`).join(',')})`;
export const SURF_GLSL = `
const vec4 SURF_P[${NUM_SURF_LAYERS}] = ${v4(i => [1 / SURF_SCALE[i][0], 1 / SURF_SCALE[i][1], SURF_METAL[i], SURF_RELIEF[i][3]])};   // tiles per metre along u and v, metal, painted
const vec4 SURF_Q[${NUM_SURF_LAYERS}] = ${v4(i => P[i][2])};                                                                        // macro: albedo, streaks, roughness; hold of snow and moss
const vec4 SURF_F[${NUM_SURF_LAYERS}] = ${v4(i => F[i] ?? [0, 1, 0, 0])};
`;
