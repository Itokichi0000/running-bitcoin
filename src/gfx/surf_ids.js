// Surface library ids. < 40 : texture-array surfaces (uv in metres). >= 40 : special shaders (see special.js).
export const SURF = {
  PLAIN: 0, BRICK_RED: 1, BRICK_BROWN: 2, BRICK_TAN: 3, BRICK_PAINTED: 4,
  LIMESTONE: 5, CONCRETE: 6, CONCRETE_PANEL: 7, STUCCO: 8, GRANITE_BLOCK: 9, TILE_VAULT: 10, SUBWAY_TILE: 11,
  ASPHALT: 12, SIDEWALK: 13, BALLAST: 14, WOOD_TIE: 15, WOOD_PLANK: 16, ROOF_TAR: 17,
  STEEL_ROOF: 18,      // brushed stainless train roof (u across, v along the train)
  STEEL_FLUTED: 19,    // horizontal fluting of train sides
  STEEL_BRUSHED: 20, PAINTED_METAL: 21, RIVETED_STEEL: 22, RUST_METAL: 23, RUBBER: 24,
  GRILLE: 25, DIAMOND_PLATE: 26, FABRIC: 27, GOLD: 28, TERRACOTTA: 29, SHUTTER: 30, COPPER_PATINA: 31,
  // --- specials
  WINDOW: 40,          // one window pane-set. uv 0..1 over the opening. vCol = frame colour. interior-mapped room, lit at random (seed)
  CURTAIN_WALL: 41,    // glass tower skin. uv in metres (u along facade, v height). vCol = glass tint
  SHOPFRONT: 42,       // lit shop interior. uv 0..1 over the pane. vCol = light colour
  SIGN: 43,            // uv = signage-atlas uv (signs.uv(name)). emissive code > 0 : self-lit
  LEAF: 44,            // foliage card. uv = leaf atlas uv, alpha-tested. vCol = leaf tint
  LIGHT: 45,           // pure emitter. vCol = colour, emissive code = strength
  DARK_GLASS: 46,      // car / train glass seen from outside, mostly reflection
  CARPAINT: 47,        // clear-coated paint. vCol = paint colour
  TRAIN_WINDOW: 48,    // lit train interior with passengers. uv: u metres along the car, v 0..1
  SKIN: 49,            // people far away
  OFFICE_WINDOW: 50,   // like WINDOW, for stone / modern office blocks: single light + transom, blinds, ceiling panels, cooler light. uv 0..1, vCol = frame colour
};
// WINDOW / OFFICE_WINDOW / SHOPFRONT measure their real size from the geometry (frame members, shelves, people stay at true scale for any opening).
// Give every window its own .seed(0..255): it picks lit/dark, room, curtains, blinds, plants. CURTAIN_WALL: bay 1.6 m, storey 3.8 m, floor line at v = 0 (mod 3.8).
// uv conventions of the library (metres; GeoBuilder boxes do the right thing):
//   bricks, stone, tiles, stucco, streaks: v is UP. WOOD_TIE grain, STEEL_FLUTED ribs, GRILLE bars, SHUTTER slats run along u.
//   STEEL_ROOF / STEEL_BRUSHED brushing, WOOD_PLANK boards, COPPER_PATINA standing seams run along v.
// Tinting: vertex colour multiplies the albedo. Neutral (tint them!): PLAIN BRICK_PAINTED STUCCO PAINTED_METAL RIVETED_STEEL RUBBER FABRIC SHUTTER.
//   Rust, primer and bare brick showing through chipped paint keep their own colour whatever the tint.
//   Everything else has its natural colour with a white tint; tint gently (#ddd..#fff) for variety between buildings.
export const NUM_SURF_LAYERS = 33;      // 32 materials + layer 32: large-scale variation maps used by surfLib (never use it as a surface)
//                      metres per texture tile
export const SURF_SCALE = [2, 2.4, 2.4, 2.4, 2.4, 2.4, 3, 4, 3, 3.2, 1.6, 1.2, 6, 4.5, 2, 1, 1.6, 4, 3, .9, 2, 2, 2, 2, 1, .6, 1, .4, .6, 2, 1.2, 2, 21];
export const SURF_METAL = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, .6, .8, 0, 1, 0, 0, 0, 0];
export const SURF_BUMP = SURF_SCALE.map(() => 1);
// how strongly the 21 m variation map acts:  [albedo blotches, dirt streaks (along v), roughness]
const MACRO = { 0: [.05, 0, .05], 1: [.30, .30, .05], 2: [.28, .26, .05], 3: [.24, .34, .05], 4: [.14, .32, .05], 5: [.22, .42, .05], 6: [.26, .36, .1], 7: [.2, .34, .12], 8: [.16, .34, .06], 9: [.26, .26, .05], 10: [.24, .2, .12], 11: [.1, .18, .12],
  12: [.18, 0, .10], 13: [.26, 0, .1], 14: [.26, 0, 0], 15: [.34, 0, .1], 16: [.24, .16, .1], 17: [.36, 0, .16], 18: [.12, .05, .15], 19: [.10, 0, .12], 20: [.10, .04, .10], 21: [.12, .2, .16], 22: [.14, .24, .14], 23: [.24, .2, .06], 24: [.2, 0, .1], 25: [.2, 0, .1], 26: [.2, 0, .16],
  27: [.05, 0, 0], 28: [.06, 0, .06], 29: [.2, .34, .1], 30: [.12, .2, .12], 31: [.2, .34, .1], 32: [0, 0, 0] };
// bake parameters: [height range lo, hi (metres), cavity AO strength (per metre), 1 = painted: uSurfA.a holds paint coverage instead of height]
export const SURF_RELIEF = { 0: [-.001, .001, 0, 0], 1: [-.004, .010, 60, 0], 2: [-.004, .010, 60, 0], 3: [-.004, .010, 60, 0], 4: [-.004, .010, 50, 1], 5: [-.004, .010, 60, 0], 6: [-.008, .008, 60, 0], 7: [-.016, .018, 50, 0], 8: [-.012, .012, 60, 1], 9: [-.01, .07, 14, 0], 10: [-.004, .010, 60, 0], 11: [-.003, .004, 120, 0],
  12: [-.014, .012, 40, 0], 13: [-.012, .014, 50, 0], 14: [-.01, .05, 22, 0], 15: [-.012, .006, 70, 0], 16: [-.004, .012, 60, 0], 17: [-.012, .014, 50, 0], 18: [-.004, .004, 0, 0], 19: [-.002, .012, 60, 0], 20: [-.002, .002, 0, 0], 21: [-.004, .004, 60, 1], 22: [-.008, .014, 50, 1], 23: [-.005, .005, 60, 0], 24: [-.003, .003, 40, 0], 25: [0, .012, 40, 0], 26: [-.002, .004, 40, 0],
  27: [-.008, .008, 200, 0], 28: [-.001, .001, 0, 0], 29: [-.004, .028, 30, 0], 30: [-.006, .018, 30, 1], 31: [-.008, .02, 30, 0], 32: [0, 1, 0, 0] };
const arr = a => `float[${NUM_SURF_LAYERS}](${a.map(x => Number(x).toFixed(4)).join(',')})`;
const v4 = f => `vec4[${NUM_SURF_LAYERS}](${SURF_SCALE.map((_, i) => `vec4(${f(i).map(x => Number(x).toFixed(4)).join(',')})`).join(',')})`;
export const SURF_GLSL = `
const float SURF_SCALE[${NUM_SURF_LAYERS}] = ${arr(SURF_SCALE)};
const float SURF_METAL[${NUM_SURF_LAYERS}] = ${arr(SURF_METAL)};
const float SURF_BUMP[${NUM_SURF_LAYERS}] = ${arr(SURF_BUMP)};
const vec4 SURF_P[${NUM_SURF_LAYERS}] = ${v4(i => [1 / SURF_SCALE[i], SURF_METAL[i], SURF_BUMP[i], SURF_RELIEF[i][3]])};   // 1/scale, metal, bump, painted
const vec4 SURF_Q[${NUM_SURF_LAYERS}] = ${v4(i => [...MACRO[i], 0])};                                                    // macro: albedo, streaks, roughness
`;
