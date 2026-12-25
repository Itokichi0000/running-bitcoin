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
};
export const NUM_SURF_LAYERS = 32;
//                      metres per texture tile
export const SURF_SCALE = [2, 1.6, 1.6, 1.6, 1.6, 2.4, 3, 4, 3, 3.2, 1.6, 1.2, 4, 3, 2, 1, 1.6, 3, 3, .8, 2, 2, 2, 2, 1, .6, 1, .5, .6, 2, 1.2, 2];
export const SURF_METAL = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, .6, .8, 0, 1, 0, .3, 0];
export const SURF_BUMP = SURF_SCALE.map(() => 1);
const arr = a => `float[${NUM_SURF_LAYERS}](${a.map(x => Number(x).toFixed(4)).join(',')})`;
export const SURF_GLSL = `
const float SURF_SCALE[${NUM_SURF_LAYERS}] = ${arr(SURF_SCALE)};
const float SURF_METAL[${NUM_SURF_LAYERS}] = ${arr(SURF_METAL)};
const float SURF_BUMP[${NUM_SURF_LAYERS}] = ${arr(SURF_BUMP)};
`;
