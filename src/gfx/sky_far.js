// ---------------------------------------------------------------------------
// The lights of the canal that is on no map (config.js, S 2040 .. 4080), same keys as PRESETS in sky.js. They are baked while he runs, a strip per frame, and their pictures are given back when the light has passed (Sky.want).
//   far    not at the start of the game      plain   nothing but a gradient: places where hardly any sky is seen get a small picture
//   full   a full moon with seas and craters instead of the crescent      milky   strength of the river of stars, band: [azimuth of its pole, elevation of its pole] deg
// ---------------------------------------------------------------------------
export const FAR_SKIES = {
  // the first sun of the year, straight out of the sea: molten gold below, turquoise above, rows of clouds with burning rims
  firstsun: {
    far: 1, az: 15, el: 10, sun: [12.6, 7.7, 4.0], disc: { az: 13, el: 4.6 }, night: .16, lamp: .45, env: 1.0, disk: 8, diskR: .0135, stars: 0, amb: [.46, .40, .42],
    zen: [.012, .074, .205], mid: [.075, .215, .330], horS: [1.75, .86, .34], horA: [.40, .42, .52], glow: [1, .58, .20], glowK: [6, .62, .10], veil: [.80, .46, .26, .26], skyK: [8, .08, 9, .66], nd: .92,
    cloudSun: [4.6, 2.15, .92], ambT: [.13, .19, .31], ambB: [.27, .175, .185], cirrusS: [2.6, 1.25, .60], cirrusA: [.46, .38, .48], cirrus: .52, haze: [.44, .40, .47], hazeS: [1.35, .76, .40], city: [0, 0, 0],
    clouds: [{ az: -14, D: 26, base: .45, top: 2.3, w: 2.6, t: .3, seed: 211 }, { az: -30, D: 19, base: .5, top: 3.1, w: 2.4, t: .5, seed: 223 }, { az: 34, D: 22, base: .5, top: 2.7, w: 2.6, t: .4, seed: 236 }, { az: 50, D: 16, base: .55, top: 3.4, w: 2.3, t: .55, seed: 241 }, { az: -50, D: 15, base: .5, top: 2.9, w: 2.2, t: .4, seed: 255 }, { az: 3, D: 34, base: .4, top: 1.7, w: 3.2, t: .1, seed: 262 }, { az: -84, D: 12, base: .8, top: 3.4, w: 2.8, t: .5, seed: 271 }, { az: 92, D: 12, base: .8, top: 3.4, w: 2.8, t: .5, seed: 279 }, { az: 165, D: 12, base: .8, top: 3.8, w: 3.2, t: .5, seed: 288 }],
    layers: [{ base: 4.6, thick: .5, cover: .50, scale: 7, stretch: 1.7, ero: 1.0, den: 1.6, wind: 62, el: -1, low: 1.9 }],
    look: { fog: .0013, fogH: 1 / 70, key: .225, toe: .0085, mist: .0022, mistH: 1 / 3.5, fogSun: 1.45, phase: .034, shTint: [.86, .99, 1.13], hiTint: [1.03, 1, .96], satur: 1.18, shSat: .66 },
  },
  // the floor of the sea: light comes from above in long shafts, everything further than a stone's throw is blue
  deep: {
    far: 1, plain: 1, az: 14, el: 58, sun: [1.15, 3.6, 4.7], disc: { az: 14, el: 58 }, night: .62, lamp: 1, env: 1.0, disk: 0, diskR: .01, stars: 0, amb: [.028, .100, .155],
    zen: [.060, .36, .52], mid: [.012, .105, .185], horS: [.0060, .056, .104], horA: [.0040, .040, .080], glow: [.3, .9, 1], glowK: [0, .10, .05], veil: [0, 0, 0, 0], skyK: [3.2, .5, 6, .5], nd: 1,
    cloudSun: [0, 0, 0], ambT: [0, 0, 0], ambB: [.004, .030, .055], cirrusS: [0, 0, 0], cirrusA: [0, 0, 0], cirrus: 0, haze: [.0050, .050, .094], hazeS: [.0070, .062, .112], city: [0, 0, 0],
    look: { fog: .0068, fogH: 1 / 400, fogSun: 1, phase: .02, key: .165, local: .40, aeMax: 2.4, bloom: .062, wb: .9, shTint: [.86, 1.0, 1.10], hiTint: [1.02, 1, .97], satur: 1.12, toe: .0060, shSat: .70 },
  },
  // under the earth: the crystals are the light
  cave: {
    far: 1, plain: 1, az: 10, el: 66, sun: [.42, .52, 1.05], disc: { az: 10, el: 66 }, night: .95, lamp: 1, env: 1.1, disk: 0, diskR: .01, stars: 0, amb: [.034, .040, .098],
    zen: [.010, .012, .040], mid: [.012, .013, .046], horS: [.022, .020, .070], horA: [.014, .018, .056], glow: [.5, .5, 1], glowK: [0, .02, .01], veil: [0, 0, 0, 0], skyK: [6, .5, 9, .5], nd: 1,
    cloudSun: [0, 0, 0], ambT: [0, 0, 0], ambB: [.012, .012, .030], cirrusS: [0, 0, 0], cirrusA: [0, 0, 0], cirrus: 0, haze: [.013, .016, .050], hazeS: [.022, .020, .066], city: [0, 0, 0],
    look: { fog: .0052, fogH: 1 / 200, fogSun: 1, phase: .02, key: .140, local: .40, aeMax: 2.5, bloom: .075, wb: .95, shTint: [.90, .96, 1.18], hiTint: [1, 1, 1], satur: 1.14, toe: .0055, shSat: .62 },
  },
  // a moon as big as a house stands at the end of the canal
  moonlit: {
    far: 1, az: 14, el: 27, moon: 1, full: 1, sun: [.62, .82, 1.02], disc: { az: 5, el: 13.5 }, night: .92, lamp: 1, env: 1.15, disk: 1.55, diskR: .098, stars: .55, amb: [.044, .070, .098],
    zen: [.0028, .0105, .0240], mid: [.0085, .0290, .0510], horS: [.080, .135, .165], horA: [.026, .052, .072], glow: [.62, .86, 1], glowK: [.0, .22, .060], veil: [.05, .085, .10, .3], skyK: [6, .12, 6, .74], nd: 1,
    cloudSun: [.42, .52, .60], ambT: [.012, .022, .034], ambB: [.014, .024, .032], cirrusS: [.18, .23, .27], cirrusA: [.026, .040, .054], cirrus: .55, haze: [.036, .066, .086], hazeS: [.092, .145, .170], city: [0, 0, 0],
    layers: [{ base: 2.4, thick: .45, cover: .47, scale: 9, stretch: 2.4, ero: 1.0, den: 1.0, wind: 72, low: 1.7 }],
    look: { fog: .0042, fogH: 1 / 26, mist: .0120, mistH: 1 / 3.4, fogSun: 1.2, phase: .030, key: .150, local: .40, aeMax: 2.6, bloom: .060, wb: .85, shTint: [.86, 1.0, 1.15], hiTint: [1, 1, .99], satur: 1.02, toe: .0055, shSat: .52 },
  },
  // mist like mother-of-pearl: no shadow is hard, every distance is a paler ink
  pearl: {
    far: 1, az: 22, el: 24, glint: .10, sun: [7.4, 6.5, 5.3], disc: { az: 22, el: 24 }, night: .05, lamp: .30, env: 1.05, disk: 1.6, diskR: .0105, stars: 0, amb: [.70, .69, .68],
    zen: [.40, .50, .58], mid: [.62, .69, .70], horS: [1.16, 1.04, .87], horA: [.80, .83, .81], glow: [1, .90, .72], glowK: [1.0, .46, .13], veil: [1.05, .98, .84, .40], skyK: [6, .10, 5, .80], nd: 1,
    cloudSun: [2.6, 2.35, 2.0], ambT: [.62, .68, .70], ambB: [.56, .57, .55], cirrusS: [1.4, 1.3, 1.15], cirrusA: [.85, .88, .88], cirrus: .5, haze: [.84, .85, .82], hazeS: [1.18, 1.07, .90], city: [0, 0, 0],
    layers: [{ base: 1.5, thick: .6, cover: .52, scale: 11, stretch: 2.2, ero: 1.0, den: .9, wind: 74, low: 1.7 }],
    look: { fog: .0058, fogH: 1 / 60, mist: .0150, mistH: 1 / 3.2, key: .235, fogSun: 1.15, phase: .022, shTint: [.95, 1.0, 1.04], hiTint: [1.01, 1, .97], satur: 1.10, toe: .0085, shSat: .84 },
  },
  // inside the fire mountain: smoke above, embers below. What light there is comes out of the crucibles
  ember: {
    far: 1, plain: 1, az: 18, el: 47, glint: .22, sun: [1.35, 1.55, 2.15], disc: { az: 18, el: 40 }, night: .80, lamp: 1, env: 1.1, disk: 0, diskR: .01, stars: 0, amb: [.052, .050, .074],
    zen: [.0100, .0125, .0230], mid: [.0200, .0220, .0360], horS: [.260, .098, .046], horA: [.046, .038, .050], glow: [1, .35, .10], glowK: [0, .06, .03], veil: [0, 0, 0, 0], skyK: [4, .5, 6, .6], nd: 1,
    cloudSun: [0, 0, 0], ambT: [0, 0, 0], ambB: [.085, .030, .016], cirrusS: [0, 0, 0], cirrusA: [0, 0, 0], cirrus: 0, haze: [.046, .040, .056], hazeS: [.150, .066, .046], city: [0, 0, 0],
    look: { fog: .0044, fogH: 1 / 140, fogSun: 1, phase: .02, key: .150, local: .38, aeMax: 2.3, bloom: .075, wb: .80, shTint: [.98, .98, 1.10], hiTint: [1.02, 1, .96], satur: 1.06, toe: .0055, shSat: .55 },
  },
  // above the clouds: the air is thin, the blue is deep, the light is white
  high: {
    far: 1, az: 30, el: 33, sun: [17.0, 15.0, 12.2], night: 0, lamp: .12, env: 1.06, disk: 10, diskR: .0088, stars: 0, amb: [.68, .80, 1.06],
    zen: [.014, .058, .245], mid: [.048, .190, .560], horS: [.86, 1.02, 1.20], horA: [.56, .82, 1.14], glow: [1, .96, .88], glowK: [6, .32, .06], veil: [0, 0, 0, 0], skyK: [15, .04, 17, .60], nd: 1,
    cloudSun: [7.4, 6.9, 6.1], ambT: [.32, .48, .80], ambB: [.46, .54, .68], cirrusS: [2.5, 2.4, 2.3], cirrusA: [1.5, 1.65, 1.95], cirrus: .60, haze: [.80, .98, 1.22], hazeS: [1.05, 1.14, 1.24], city: [0, 0, 0],
    clouds: [{ az: -24, D: 9, base: -.6, top: 4.2, w: 1.9, t: .7, seed: 312 }, { az: -38, D: 11, base: -.6, top: 3.0, w: 2.2, t: .4, seed: 324 }, { az: 41, D: 10, base: -.6, top: 3.7, w: 2.1, t: .6, seed: 337 }, { az: 22, D: 21, base: -.7, top: 1.9, w: 2.8, t: .2, seed: 341 }, { az: -8, D: 27, base: -.7, top: 1.5, w: 3.4, t: .1, seed: 356 }, { az: 58, D: 9, base: -.5, top: 2.6, w: 2.2, t: .3, seed: 362 }, { az: -58, D: 9, base: -.5, top: 3.4, w: 2.2, t: .5, seed: 375 }, { az: 100, D: 10, base: -.4, top: 3.4, w: 2.8, t: .5, seed: 381 }, { az: -110, D: 10, base: -.4, top: 3.4, w: 3.0, t: .5, seed: 392 }, { az: 172, D: 11, base: -.4, top: 3.6, w: 3.2, t: .5, seed: 399 }],
    look: { fog: .0011, fogH: 1 / 200, key: .235, local: .42, fogSun: 1.15, phase: .012, shTint: [.92, .98, 1.10], hiTint: [1.01, 1, .985], satur: 1.16, toe: .0095, shSat: .82 },
  },
  // the river of stars itself
  galaxy: {
    far: 1, az: 20, el: 34, moon: 1, sun: [.30, .38, .66], disc: { az: 36, el: 24 }, night: 1, lamp: 1, env: 1.2, disk: 3.0, diskR: .0135, stars: 3.4, milky: 4.6, band: [101, 27], amb: [.040, .046, .110],
    zen: [.0030, .0050, .0210], mid: [.0060, .0092, .0360], horS: [.034, .026, .078], horA: [.020, .024, .066], glow: [.5, .6, 1], glowK: [.05, .030, .012], veil: [0, 0, 0, 0], skyK: [7, .5, 7, .55], nd: 1,
    cloudSun: [.12, .15, .25], ambT: [.005, .007, .020], ambB: [.020, .016, .030], cirrusS: [0, 0, 0], cirrusA: [0, 0, 0], cirrus: 0, haze: [.022, .021, .056], hazeS: [.034, .027, .070], city: [0, 0, 0],
    look: { fog: .0012, fogH: 1 / 60, fogSun: 1, phase: .02, key: .138, local: .38, aeMax: 2.6, bloom: .072, wb: .85, shTint: [.88, .97, 1.22], hiTint: [1, 1, 1], satur: 1.10, toe: .0055, shSat: .55 },
  },
};
