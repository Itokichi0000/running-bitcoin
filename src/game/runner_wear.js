// ---------------------------------------------------------------------------
// The wardrobe of ICHI (着せ替え): thirteen outfits as tables of colours (the last five of them have a cut of their own as well, runner_cuts.js). One material, one program, one array of uniforms (uW, a vec4 per slot): changing clothes is arithmetic on numbers, nothing is compiled or loaded.
// No THREE, no DOM: the menu reads LOOKS from here for its swatches, node can read it too.
//   LOOKS[id]                ids of WEAR in book.js. dots: [jacket, scarf, lacquer] as '#rrggbb' for the menu, everything else overrides slots of SLOT ('shu' overrides nothing: that is him as he was built)
//   wearUniforms()           the uniforms, put into the material by runner_mat.js: uW, uShim
//   setWear(u, id, fast)     u = uniforms of the material. Cross-fades within FADE seconds, fast: at once. An unknown id is 'shu'. Changing again in the middle goes on from the colours of that moment
//   stepWear(u, dt)          once per frame, AFTER uGlow has been set (the seams flare up while he changes). Costs nothing while nothing changes
//   seamLight(u, e, out)     colour of the light that his box throws on other things (roof, neighbours) at strength e: out.set(r, g, b). shu: (1, .46, .12)
//   wearing(u)               the id he wears or is changing into
// ---------------------------------------------------------------------------
import { DES } from './who.js';
const FADE = .5;
// '#rrggbb' as one sees it -> linear light; k makes it brighter or darker
const L = (hex, k = 1) => [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return k * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); });

// Every slot: [r, g, b, w], linear. In the shader W_XX is the vec4. The values here ARE the outfit 'shu'; runner_mat.js has no colours of its own any more where one of these stands.
const SLOT = {
  // jacket: cloth in the folds and where it is washed out, white of the hem (w: how much it glows), running stitches (w: how strong), collar, its edge (w: how much thicker the stitches are)
  JA: [.0130, .0260, .0520, 0], JB: [.092, .128, .166, 0], JW: [.500, .480, .415, 0], JS: [.33, .32, .28, .62], JC: [.012, .018, .040, 0], JE: [.52, .50, .44, 0],
  // pattern printed or stitched on it: colour, w = strength (0: none, the code is skipped). JQ: cells per metre, slant (1: lozenges), width of the line 0..1, kind (1 lines both ways, 2 stripes, 3 dots, 4 hemp leaf)
  JP: [0, 0, 0, 0], JQ: [20, 0, .1, 1],
  // dark lacquer of joints and collars, the red ground that shows where it is rubbed, cap of the hat
  LA: [.0125, .0080, .0068, 0], LB: [.150, .020, .010, 0], LC: [.330, .020, .010, 0],
  // brass, gilt copper, what turns white in the highlight, what stays in the dark of the metal
  MA: [.860, .620, .300, 0], MB: [.980, .710, .325, 0], MH: [1, .86, .60, 0], MD: [1, .80, .68, 0],
  // box: panels, frame (two shades), its rubbed edge, the ground under the panels, dust of gold at the foot; the leaf of sign and seams (two shades, worn thin); the mended crack in his cheek
  BP: [.0040, .0033, .0036, 0], BF: [.560, .036, .010, 0], BG: [.680, .060, .017, 0], BE: [.070, .014, .009, 0], BR: [.060, .010, .006, 0], BD: [.045, .024, .006, 0],
  GA: [.96, .62, .240, 0], GB: [1, .70, .310, 0], GT: [.40, .120, .045, 0], GK: [.96, .58, .14, 0],
  // light of the seams: calm, hot (HA.w: share of the hot one that lies in the way along the seam), of the sign, on his own shoulders and in the clockwork, on the roof (not read by the shader); eyes: rim, middle, light under the hat
  HA: [1, .30, .032, 0], HB: [1, .47, .11, 0], HS: [1, .50, .13, 0], HL: [1, .47, .12, 0], HR: [1, .46, .12, 0], EA: [1, .34, .04, 0], EB: [1, .60, .16, 0], EL: [1, .47, .12, 0],
  // hat: tint of the straw, band (w: glow), rim (w: 1 = metal)
  TS: [1, 1, 1, 0], TB: [.440, .030, .014, 0], TR: [.016, .012, .011, 0],
  // scarf: wool, its ridges (w: metres that the stripes are wider), valleys, stripes at the end (w: glow), light through it, second colour (w: share of it in the woven circles)
  SA: [.385, .0300, .0150, 0], SH: [.44, .060, .034, 0], SV: [.72, .55, .50, 0], SC: [.52, .44, .32, 0], ST: [.60, .050, .016, 0], SB: [0, 0, 0, 0],
  // the second colour along the tail: from, to (0 knot .. 1 end), how much; w: edge woven in the colour of the stripes
  SG: [0, 1, 0, 0],
  // cords: under the chin, round the sleeves and thighs, silk of the box, its thread of gold; straps: persimmon, dark blue
  CA: [.250, .026, .012, 0], CB: [.020, .026, .050, 0], CS: [.700, .052, .020, 0], CT: [.80, .58, .24, 0], PA: [.360, .105, .030, 0], PB: [.022, .030, .065, 0],
  // leggings (dark, pale), gaiters (dark, pale, stitches), tint of the sash
  GD: [.0160, .0240, .0450, 0], GL: [.066, .084, .122, 0], QD: [.0150, .0250, .0540, 0], QL: [.046, .072, .126, 0], QS: [.44, .41, .34, 0], TW: [1, 1, 1, 0],
};
const NAMES = Object.keys(SLOT), N = NAMES.length, JQ = NAMES.indexOf('JQ') * 4, JP = NAMES.indexOf('JP') * 4, HR = NAMES.indexOf('HR') * 4;
export const WEAR_GLSL = `uniform vec4 uW[${N}]; uniform vec2 uShim;\n${NAMES.map((n, i) => `#define W_${n} uW[${i}]`).join('\n')}\n`;

// silver instead of brass and gold, and the cool light that goes with it
const SILVER = { MA: [.66, .68, .70], MB: [.80, .83, .87], MH: [.95, .98, 1], MD: [.80, .88, 1], GA: [.74, .79, .86], GB: [.86, .90, .95], GT: [.20, .23, .30], GK: [.72, .76, .82], BD: [.026, .030, .038], CT: [.66, .70, .76] };
const W = (c, w) => [...c, w];

export const LOOKS = {
  shu: { dots: ['#24344b', '#c23a24', '#171214'] },
  // deep indigo, quilted with white thread in the hemp leaf; the scarf dipped into the vat to its middle, the ends left white
  ai: { dots: ['#1b2f63', '#e6e7e4', '#1f4c9a'], ...SILVER,
    JA: L('#081230'), JB: L('#182f66'), JW: L('#e9e6da'), JS: W(L('#cfd6dc'), .30), JC: L('#0a1430'), JP: W(L('#ccd5e0'), .75), JQ: [9.03, 0, .030, 4],
    SA: L('#264a98'), SH: L('#3f68b4'), SV: [.55, .60, .74], SC: W(L('#264a98'), 0), ST: [.09, .20, .55], SB: W(L('#e9e7df'), .30), SG: [.42, .62, 1, 0],
    LA: L('#0b1526'), LB: L('#24406e'), LC: L('#1f4f9a'), BP: [.0040, .0095, .0330], BF: L('#1f4c9a'), BG: L('#2a5cae'), BE: L('#0c1c40'), BR: L('#16336b'),
    HA: [.30, .52, 1], HB: [.72, .87, 1], HS: [.62, .80, 1], HL: [.55, .75, 1], HR: [.48, .68, 1], TB: L('#264a98'), TR: L('#0a1022'),
    CA: L('#264a98'), CB: L('#d8d8d0'), CS: L('#e2e2dc'), PA: L('#3f6fb5'), PB: L('#0d1a3a'), GD: L('#0a1124'), GL: L('#26365e'), QD: L('#0b1738'), QL: L('#223d7a'), QS: L('#dfe2e2'), TW: [1.35, 1.75, 3.6] },
  // plum jacket with white-pink spots of tied dyeing, a scarf of pink and white petals, wine-red lacquer, rose gold
  sakura: { dots: ['#63284a', '#f0a6b2', '#6e1a2c'],
    JA: L('#34102b'), JB: L('#84405c'), JW: L('#f6dfe0'), JS: W(L('#f0c6cf'), .5), JC: L('#f0c6cf', .8), JE: L('#7a2f52'), JP: W(L('#f3c4ce'), .7), JQ: [24.1, 1, .42, 3],
    SA: L('#ea8494'), SH: L('#f5b0b6'), SV: [.76, .52, .60], SC: W(L('#c4486a'), 0), ST: [.80, .30, .36], SB: W(L('#fdeeea'), .55), SG: [.50, 1, .65, 0],
    LA: L('#1d060c'), LB: L('#8a2c42'), LC: L('#c4486a'), BP: [.0420, .0040, .0100], BF: L('#b23f5a'), BG: L('#c75670'), BE: L('#4d1220'), BR: L('#8a2c42'), GA: [.97, .60, .40], GB: [1, .72, .52], GT: [.42, .12, .09], GK: [.96, .56, .38], MH: [1, .88, .78],
    HA: [1, .26, .16], HB: [1, .54, .36], HS: [1, .55, .38], HL: [1, .50, .32], HR: [1, .46, .30], TS: [1.10, 1.08, 1.12], TB: L('#d8607e'), TR: L('#3a0d18'),
    CA: L('#c4486a'), CB: L('#f0c8d0'), CS: L('#e87a94'), PA: L('#c4486a'), PB: L('#4a1a34'), GD: L('#221020'), GL: L('#6b4560'), QD: L('#33102a'), QL: L('#7a4462'), QS: L('#f6dfe0'), TW: [1.5, 1.6, 2.6] },
  // pine green with fine stripes, a cream scarf with broad green bars, green-black lacquer
  matsu: { dots: ['#24493a', '#ece0bf', '#12382a'],
    JA: L('#0a211a'), JB: L('#386853'), JW: L('#ece4c8'), JS: W(L('#b9ccb4'), .35), JC: L('#0b1c14'), JP: W(L('#86a88c'), .36), JQ: [43.015, 0, .16, 2],
    SA: L('#efe2bf'), SH: W(L('#f8efd6'), .007), SV: [.76, .70, .60], SC: W(L('#1f5a40'), 0), ST: [.74, .62, .38], SB: W(L('#dfc88e'), .4),
    LA: L('#07120d'), LB: L('#235c43'), LC: L('#235c43'), BP: [.0040, .0165, .0105], BF: L('#1f5a40'), BG: L('#2b6d4d'), BE: L('#0a1f15'), BR: L('#164a33'),
    HA: [1, .40, .040], HB: [1, .60, .14], HS: [1, .60, .17], HL: [1, .56, .15], HR: [1, .56, .15], TB: L('#235c43'), TR: L('#0a1611'),
    CA: L('#235c43'), CB: L('#0d2318'), CS: L('#2c7a55'), PA: L('#3f7a58'), PB: L('#10291e'), GD: L('#0c1916'), GL: L('#32483e'), QD: L('#0a211a'), QL: L('#2a5244'), QS: L('#d8d8bc'), SG: [0, 1, 0, .7] },
  // white on white: flakes on the jacket, a chain of blue blocks at the hem. Silver on white lacquer cannot be read, so sign and seams are blued steel, their light is ice
  yuki: { dots: ['#e9ecee', '#9cc4e0', '#f4f5f4'], ...SILVER,
    JA: L('#bdb8a8'), JB: L('#fff7e4'), JW: L('#2b4d78'), JS: W(L('#8fa8be'), .6), JC: L('#2b4d78'), JE: L('#eef2f4'), JP: W(L('#86acd0'), .6), JQ: [22.37, 1, .30, 3],
    SA: L('#8fbfe0'), SH: L('#b4d8f0'), SV: [.52, .64, .80], SC: W(L('#f4f8fa'), 0), ST: [.32, .52, .74], SB: W(L('#fdf8ea'), .3), SG: [.6, 1, .8, 0],
    LA: L('#d6d6d2'), LB: L('#7f97ad'), LC: L('#6f9cc4'), BP: L('#f4eedd'), BF: L('#5f86a8'), BG: L('#6f97b8'), BE: L('#445a70'), BR: L('#aebcc8'), GA: [.030, .062, .130], GB: [.045, .085, .170],
    HA: [.22, .52, 1], HB: [.62, .87, 1], HS: [.22, .52, 1], HL: [.62, .80, 1], HR: [.44, .70, 1], TS: [1.22, 1.32, 1.62], TB: L('#7fb2dc'), TR: L('#d8e0e6'),
    CA: L('#5b8fc0'), CB: L('#2b4d78'), CS: L('#6fa4d4'), PA: L('#7fb2dc'), PB: L('#2b4d78'), GD: L('#36465a'), GL: L('#8fa1b2'), QD: L('#cbc8bc'), QL: L('#fdf5e4'), QS: L('#4f739a'), TW: [.95, 1.45, 3.1], GT: [.30, .36, .44], MH: [.07, .135, .25], MA: [.62, .67, .74], MB: [.42, .52, .68] },
  // rust with an ochre check; the scarf turns like a leaf, deep red at the neck, yellow at the ends
  momiji: { dots: ['#7c3a1c', '#a81f16', '#b9701c'],
    JA: L('#38100a'), JB: L('#70301a'), JW: L('#e6cc90'), JS: W(L('#e8b860'), .4), JC: L('#2a0f07'), JP: W(L('#c98a34'), .28), JQ: [17.2, 0, .26, 1],
    SA: L('#96150f'), SH: L('#ae2c1a'), SV: [.70, .52, .44], SC: W(L('#7a1410'), 0), ST: [.58, .06, .015], SB: W(L('#cf8a2a'), .08), SG: [.55, 1, .8, 0],
    LA: L('#160b07'), LB: L('#6a2c10'), LC: L('#b9701c'), BP: [.0420, .0120, .0046], BF: L('#b06a1c'), BG: L('#c27c26'), BE: L('#4a2208'), BR: L('#6a2c10'),
    HA: [1, .24, .022], HB: [1, .42, .08], TS: [.90, .78, .64], TB: L('#8e1a16'), TR: L('#24100a'),
    CA: L('#b9701c'), CB: L('#24100a'), CS: L('#d08420'), PA: L('#a8401c'), PB: L('#24100a'), GD: L('#1d120d'), GL: L('#5a4032'), QD: L('#2a150c'), QL: L('#5c3520'), QS: L('#d8b478'), TW: [1.1, .85, .55] },
  // ink from head to foot; gold where it counts: edge of the scarf, rim of the hat, the chain of blocks
  sumi: { dots: ['#1b1a1c', '#0f0e10', '#d9a441'],
    JA: L('#08080a'), JB: L('#29292d'), JW: L('#cfa050'), JS: W(L('#77684a'), .22), JC: L('#060607'), JE: L('#c8993f'), JP: W(L('#8f7038'), .14), JQ: [24.1, 1, .07, 1],
    SA: L('#17161a'), SH: W(L('#2c2a2e'), .002), SV: [.60, .58, .60], SC: W(L('#d8a856'), 0), ST: [.05, .035, .02], SB: W(L('#4a3f2a'), .3), SG: [0, 1, 0, 1],
    LA: L('#0a0a0b'), LB: L('#6a5024'), LC: L('#b8842e'), BP: [.0026, .0025, .0028], BF: L('#131214'), BG: L('#1c1a1c'), BE: L('#c08c34'), BR: L('#4a381a'),
    TS: [.07, .07, .08], TB: L('#c8923a'), TR: [.98, .70, .30, 1],
    CA: L('#b8842e'), CB: L('#0a0a0b'), CS: L('#19181b'), PA: L('#96763a'), PB: L('#0a0a0b'), GD: L('#0a0a0c'), GL: L('#29292d'), QD: L('#0a0a0c'), QL: L('#212125'), QS: L('#b08c4a'), TW: [.95, .80, .52] },
  // the last night of the year: blue-black, lines of light at the hems, seams that run from magenta to cyan
  denko: { dots: ['#141a35', '#35d7f2', '#e13fb4'],
    JA: L('#070b1c'), JB: L('#1c2850'), JW: W(L('#2fb8d0'), .45), JS: W(L('#d63fb0'), .3), JC: L('#070a18'), JE: L('#2f9cb4'), JP: W(L('#3557b8'), .3), JQ: [18.07, 1, .06, 1],
    SA: L('#2487c4'), SH: L('#49b4dc'), SV: [.50, .52, .80], SC: W(L('#5fdcf0'), .55), ST: [.10, .40, .75], SB: W(L('#c23a98'), .10), SG: [.25, .90, .95, .45],
    LA: L('#080a16'), LB: L('#3a2a86'), LC: L('#2a2270'), MA: [.48, .55, .72], MB: [.60, .70, .92], MH: [.85, .95, 1], MD: [.72, .78, 1], BP: [.0036, .0044, .0165], BF: L('#2b2080'), BG: L('#3b2c9c'), BE: L('#0c0a26'), BR: L('#1b1450'), BD: [.010, .026, .045], GA: [.52, .78, .92], GB: [.72, .70, .96], GT: [.14, .12, .34], GK: [.45, .85, .95],
    HA: [1, .10, .60, .55], HB: [.16, .84, 1], HS: [.24, .80, 1], HL: [.42, .56, 1], HR: [.48, .46, 1], EA: [.06, .55, 1], EB: [.38, .95, 1], EL: [.30, .75, 1], TS: [.13, .20, .46], TB: W(L('#2596b0'), .35), TR: L('#090c1c'),
    CA: L('#b8358e'), CB: L('#070a18'), CS: L('#b8358e'), CT: L('#39d8f0'), PA: L('#3a3f9a'), PB: L('#090d20'), GD: L('#090c1a'), GL: L('#232c50'), QD: L('#090d20'), QL: L('#1a2750'), QS: L('#3f90ac'), TW: [.30, .48, 1.7] },
  // ---- the five of the shop that change his shape too (runner_cuts.js)
  // straw cape: a moss-green work jacket, undyed wool, a box in brown lacquer: a man who has been walking in the rain
  mino: { dots: ['#46502e', '#ddd0b2', '#5a341c'],
    JA: L('#1c2413'), JB: L('#5c6a40'), JW: L('#d8cba4'), JS: W(L('#aeb08a'), .45), JC: L('#171c10'), JE: L('#cfc39c'),
    SA: L('#cdbd98'), SH: L('#e2d6b8'), SV: [.70, .62, .52], SC: W(L('#6a4a2c'), 0), ST: [.70, .55, .34], SB: W(L('#a88c62'), .22),
    LA: L('#170d07'), LB: L('#5a341c'), LC: L('#6b3a1e'), BP: [.0180, .0090, .0052], BF: L('#5c331b'), BG: L('#6e4022'), BE: L('#2a160a'), BR: L('#48260f'), HA: [1, .34, .040], HB: [1, .52, .13], TS: [.96, .82, .80], TB: L('#5c6438'), TR: L('#1c130b'),
    CA: L('#8a6a3c'), CB: L('#1c2413'), CS: L('#8c6432'), PA: L('#7a5a34'), PB: L('#20180e'), GD: L('#12140d'), GL: L('#3e4430'), QD: L('#191f12'), QL: L('#47532f'), QS: L('#cdc29c'), TW: [.86, .84, .72] },
  // student of the days of the first gas lamps: dark blue splash pattern, trousers of grey violet (leggings slots GD, GL: the hakama is sewn from them), white wool, a box like a bookcase
  shosei: { dots: ['#26304c', '#efece2', '#54586f'],
    JA: L('#0c1328'), JB: L('#33446c'), JW: L('#e4e2d8'), JS: W(L('#9fb0cc'), 0), JC: L('#f0ede2', .82), JE: L('#d8d4c6'), JP: W(L('#dfe6ee'), .74), JQ: [30.1, 1, .30, 3],
    SA: L('#e6e1d3'), SH: L('#f6f2e8'), SV: [.70, .68, .70], SC: W(L('#2b3a62'), 0), ST: [.72, .64, .52], SB: W(L('#c9c6bc'), .25),
    LA: L('#120b0a'), LB: L('#4a2820'), LC: L('#3a2430'), BP: [.0190, .0060, .0042], BF: L('#6a3322'), BG: L('#7c402b'), BE: L('#2c120b'), BR: L('#4e2216'), TS: [1.16, 1.18, 1.20], TB: L('#1c2747'), TR: L('#1c2747'),
    CA: L('#2c2742'), CB: L('#e4e2d8'), CS: L('#6a5a86'), PA: L('#54486a'), PB: L('#1c1a2c'), GD: L('#26232a'), GL: L('#6e686f'), QD: L('#1c1b28'), QL: L('#45435a'), QS: L('#d8d8e0'), TW: [.62, .66, .95] },
  // fire brigade: quilted cotton, black as a chimney, waves and drops in ash white, a scarf the colour of brick
  hikeshi: { dots: ['#1f2226', '#a83a22', '#d8d4c8'],
    JA: L('#0d0f12'), JB: L('#30353b'), JW: L('#dcd8cc'), JS: W(L('#8f8e86'), .26), JC: L('#8c2a18'), JE: L('#dcd8cc'), JP: W(L('#c9c5b8'), .70), JQ: [7.4, 0, .050, 5],
    SA: L('#9c3420'), SH: L('#b84a30'), SV: [.70, .54, .48], SC: W(L('#e4dfd0'), 0), ST: [.58, .09, .03], SB: W(L('#6e2214'), .4),
    LA: L('#0c0b0b'), LB: L('#5a2014'), LC: L('#8c2a18'), BP: [.0042, .0040, .0044], BF: L('#26282c'), BG: L('#33363b'), BE: L('#8c8a82'), BR: L('#4a1a10'), HA: [1, .25, .028], HB: [1, .43, .09], TB: L('#8c2a18'), TR: L('#0d0f12'),
    CA: L('#8c2a18'), CB: L('#dcd8cc'), CS: L('#a83a22'), PA: L('#8c2a18'), PB: L('#121417'), GD: L('#0c0d10'), GL: L('#2c3035'), QD: L('#0f1114'), QL: L('#2f3338'), QS: L('#c8c4b8'), TW: [.70, .70, .72] },
  // lion of the street dance: green cloth with white curls, vermilion lacquer, gold wherever there is room for it
  shishi: { dots: ['#1c5a3c', '#e0a83a', '#b8261a'],
    JA: L('#07281a'), JB: L('#1f6a45'), JW: L('#f0e8d2'), JS: W(L('#cfe0c8'), 0), JC: L('#a4231a'), JE: L('#e8b84a'), JP: W(L('#f2ecdc'), .92), JQ: [6.2, 0, .13, 6],
    SA: L('#cf8f22'), SH: L('#e8b048'), SV: [.78, .58, .40], SC: W(L('#a4231a'), 0), ST: [.80, .42, .08], SB: W(L('#b0241a'), .30),
    LA: L('#180605'), LB: L('#8c1c12'), LC: L('#b8261a'), BP: [.0300, .0028, .0020], BF: L('#c8932e'), BG: L('#dca844'), BE: L('#5a2a08'), BR: L('#6a1810'), GA: [1, .70, .28], GB: [1, .78, .36], TB: L('#1c5a3c'), TR: L('#a4231a'),
    CA: L('#a4231a'), CB: L('#e8b84a'), CS: L('#e0a83a'), CT: L('#f2ecdc'), PA: L('#b8261a'), PB: L('#0c2f20'), GD: L('#160c0c'), GL: L('#4a2420'), QD: L('#0a2c1d'), QL: L('#226a48'), QS: L('#f0e8d2'), TW: [1.05, .62, .34] },
  // without a stitch: what the master made before the tailor came. Pale cypress and brass, the old vermilion scarf
  karakuri: { dots: ['#d6a466', '#c23a24', '#8a5226'],
    LA: L('#241009'), LB: L('#8a2c14'), LC: L('#a83a1c'), MA: [.90, .64, .30], BP: L('#6e3d19'), BF: L('#c08e4a'), BG: L('#d2a35c'), BE: L('#4a260e'), BR: L('#c23a24'), HA: [1, .34, .040], HB: [1, .54, .14], TS: [1.10, 1.06, .98],
    CA: L('#c23a24'), CB: L('#8a4a20'), CS: L('#c23a24'), PA: L('#8a4a20'), PB: L('#3a1c0c') },
};

// a look as one flat array in the order of the slots; made when it is first worn. OWN: the colours of another courier (who.js look), he has only these
const OWN = 'own', TABLE = new WeakMap(), look = (id, d = DES) => { if (id !== OWN) return LOOKS[id]; let q = TABLE.get(d); if (!q) TABLE.set(d, q = d.look?.(L, W, SILVER) || {}); return q; };
const flat = (id, d) => { const q = look(id, d); if (q.flat) return q.flat; const a = new Float32Array(N * 4); NAMES.forEach((n, i) => { const v = q[n], s = SLOT[n]; for (let k = 0; k < 4; k++) a[i * 4 + k] = v?.[k] ?? s[k]; }); Object.defineProperty(q, 'flat', { value: a }); return a; };      // not enumerable: who walks over LOOKS sees only what stands in the tables

export function wearUniforms(d = DES) { const id = d.id === 'ichi' ? 'shu' : OWN, uW = { value: flat(id, d).slice() }; uW.id = id; uW.t = 1; uW.from = new Float32Array(N * 4); return { uW, uShim: { value: [0, 0] } }; }
export const wearing = u => u.uW.id;
export function setWear(u, id, fast = false) {
  const w = u.uW; if (w.id === OWN) return; if (!Object.hasOwn(LOOKS, id)) id = 'shu'; if (id === w.id && !(fast && w.t < 1)) return; w.id = id;
  if (fast) { w.t = 1; w.value.set(flat(id)); u.uShim.value[1] = 0; } else { w.from.set(w.value); w.t = 0; }
}
export function stepWear(u, dt) {
  const w = u.uW; if (w.t >= 1) return; w.t = Math.min(1, w.t + dt / FADE); const t = w.t, a = w.from, b = flat(w.id), v = w.value, k = t * t * (3 - 2 * t);
  for (let i = 0; i < v.length; i++) v[i] = a[i] + (b[i] - a[i]) * k;
  // patterns do not turn into each other: the old one fades out, the new one fades in
  const half = t < .5, c = half ? a : b, f = half ? 1 - 2 * t : 2 * t - 1; for (let i = 0; i < 4; i++) { v[JQ + i] = c[JQ + i]; v[JP + i] = c[JP + i]; } v[JP + 3] = c[JP + 3] * f;
  // a band of light runs up over him from the sandals to the hat, the seams flare with it
  const s = Math.sin(Math.PI * t); if (t >= 1) v.set(b); u.uShim.value[0] = -.15 + 2.2 * t; u.uShim.value[1] = t < 1 ? s : 0; u.uGlow.value.w += .30 * s * s;
}
export function seamLight(u, e, out) { const v = u.uW.value; return out.set(e * v[HR], e * v[HR + 1], e * v[HR + 2]); }
