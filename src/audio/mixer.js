// ---------------------------------------------------------------------------
// Arrangement: which stems of music.js sound in which place, how loud, and what the air there is like. Read by audio.js and by the tests.
//   MIX    gain of every stem (missing = silent, its loop does not even run). DRY = drums that the side chain does not touch
//   SPACE  lp: low-pass of the whole music   send: music into the hall   duck: depth of the side chain   hall: effects into the hall   key: scale of the coins (KEY in music.js)
//          fresh: the music starts at bar 0 when he comes in (on the next beat), otherwise it goes on   beds: loops of sfx.js (air grows with his speed)   now and then: [sound, first after s, then every a..b s, gain]
//   BOLT   what the thunder drum adds while it lasts      YEARS  every finished lap brings one more player: added from lap 1, 2, 3
// ---------------------------------------------------------------------------
export const DRY = new Set(['don', 'tetsuke', 'kumi', 'denko', 'yuki']);
export const MIX = {
  title:   { sabi: .95, shoA: .42, tokei: .12 },
  spring:  { don: .62, tetsuke: .62, tokei: .3, subA: .45, haru: 1.25, shaA: .85, shoA: .16 },
  matsuri: { don: .55, tetsuke: .6, hayashi: 1.25, subB: .46, shaB: .75, fueM: .9 },
  torii:   { yuki: .7, tokei: .2, shoA: .5 },
  mill:    { suisha: 1.15, tokei: .3, shoA: .22 },
  vault:   { kori: 1.0, tokei: .14 },
  gorge:   { don: .5, kumi: 1.15, tetsuke: .8, subH: .48, kasumi: .42, nagare: .7, shaH: 1.0, fueH: .88 },
  castle:  { yuki: .8, tokei: .3, orgel: 1.25, shoA: .5, tetsuke: .2 },
  neon:    { denko: .85, kumi: .5, tetsuke: .55, subH: .5, kasumi: .42, denshi: .95, shaH: .95, fueH: .84, hayashi: .3 },
  over:    { sabi: .9, shoA: .3 },
};
export const SPACE = {
  title:   { key: 'miyako', lp: 9000,  send: .06, duck: 0,   hall: .03, beds: { water: .5, tori: .3, air: .12 }, now: [['uguisu', 5, 13, 24, .22], ['groan0', 3, 7, 13, .2], ['chain', 6, 9, 16, .16]] },
  spring:  { key: 'yo',     lp: 20000, send: 0,   duck: .42, hall: .02, fresh: 1, beds: { water: .32, tori: .3, air: .5 }, now: [['uguisu', 2.5, 9, 16, .34]] },
  matsuri: { key: 'minyo',  lp: 20000, send: 0,   duck: .42, hall: .02, fresh: 1, beds: { water: .24, semi: .3, hito: .4, air: .5 }, now: [['furin0', 1.5, 4, 8, .22], ['furin1', 3.5, 5, 9, .2]] },
  torii:   { key: 'miyako', lp: 12000, send: .1,  duck: 0,   hall: .12, fresh: 1, beds: { water: .34, higurashi: .5, air: .3 }, now: [] },
  mill:    { key: 'miyako', lp: 14000, send: .12, duck: 0,   hall: .32, fresh: 1, beds: { wheel: .55, air: .15 }, now: [] },
  vault:   { key: 'miyako', lp: 14000, send: .16, duck: 0,   hall: .4,  fresh: 1, beds: { shizuku: .6, air: .12 }, now: [] },
  gorge:   { key: 'minyo',  lp: 20000, send: 0,   duck: .5,  hall: .02, fresh: 1, beds: { taki: .5, air: .85 }, now: [['karasu', 6, 7, 12, .26]] },
  castle:  { key: 'miyako', lp: 15000, send: .06, duck: 0,   hall: .08, fresh: 1, beds: { water: .14, air: .34 }, now: [['toll', 1.2, 9, 12, .5]] },
  neon:    { key: 'minyo',  lp: 20000, send: .02, duck: .5,  hall: .05, fresh: 1, beds: { water: .14, machi: .5, hito: .45, air: .4 }, now: [['hyu', 1, 2, 4.5, .09]] },
  over:    { key: 'miyako', lp: 5000,  send: .16, duck: 0,   hall: .06, beds: { water: .5, air: .1 }, now: [['groan1', 4, 8, 14, .2]] },
};
export const START = { neon: 8 };       // bar at which a fresh section begins, when it is not the first: the second half of the hook
export const BOLT = { tetsuke: 1.5, tokei: 1.6, hayashi: 1.15 }, BOLT_ADD = { tetsuke: .55 };
export const YEARS = { spring: [{ kumi: .34 }], matsuri: [{ kumi: .3 }], castle: [{ tetsuke: .34 }, { don: .3 }], gorge: [{ hayashi: .34 }] };
