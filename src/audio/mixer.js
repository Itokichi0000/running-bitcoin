// ---------------------------------------------------------------------------
// Arrangement: which stems of music.js sound in which place, how loud, bar by bar, and what the air there is like. Read by audio.js and by the tests.
//   MIX    gain of every stem (missing = silent, its loop does not even run). DRY = drums that the side chain does not touch. PAN = place on the stage of the stems with one channel
//          One lap takes 80 s at first, 55 s later: spring lasts 10 bars, festival 9, gates 3, mill 4, storehouse 3, gorge 12, castle 8, neon street 6; later about a third less
//   FORM   the score of the arrangement: one digit per bar since he came in, 0 silent .. 8 full .. 9 a little more. After the last digit it goes on from bar LOOP_FROM (8). Two or three versions, one after the other from lap to lap and from run to run: every time somebody else leads.
//          Stems without a line always sound. In the breaks of the later steps the smallest drum goes on alone (kizami), and semari keeps out of the way of the shamisen and of the E flat in bar 6 of the hook. Rule: somebody asks, somebody answers, and before every new section the drums stop for a breath
//   FILL   bars whose second half gets a run of drums (played live by audio.js, never twice the same) into the next section. CALL: bars on whose last beat the men shout
//   SPACE  vol: loudness of the music here. A lap is a landscape: gates, storehouse and snow are quiet, the gorge is the summit   lp: low-pass of the whole music   send: music into the hall   duck: depth of the side chain   hall: effects into the hall   echo: [seconds, comes back, how loud, low-pass] of the effects   muffle: low-pass of the effects
//          key: scale of the coins and lanterns (KEY in music.js)
//          fresh: the music starts at bar 0 when he comes in (on the next beat), otherwise it goes on   beds: loops of sfx.js (air grows with his speed)   now and then: [sound, first after s, then every a..b s, gain]
//   GROW   what the steps of the difficulty add (tuning.js STEPS): stem: [step at which it falls in, its gain at step FULL]. It comes in at half of that and grows from step to step; a stem that sounds anyway is only lifted to it. Two players wait for this: kizami (the smallest drum, never rests) and semari (the open string that drives).
//          CALMER: so much quieter the whole band has become at step FULL, so that a fuller band is not a louder one (tests/audio.mjs holds it below +1 LU). ON_TIME: drums that a place holds back at first come in up to four bars earlier. RESTLESS: from this step on a run of drums leads out of every fourth bar, not only of every eighth
//   BOLT   what the thunder drum adds while it lasts      YEARS  every finished lap brings one more player: added from lap 1, 2, 3
// ---------------------------------------------------------------------------
import { ZONES } from '../config.js';
export const DRY = new Set(['don', 'tetsuke', 'kizami', 'kumi', 'denko', 'yuki']);
export const PAN = { kizami: .34, semari: -.3, shaA: .28, shaB: .28, usu: .22, shaH: .26, hana: -.2, fueM: -.24, fueH: -.16 };
export const MIX = {
  title:   { shoA: .34 },
  spring:  { don: .62, tetsuke: .62, tokei: .34, subA: .40, haru: 1.25, shaA: 1.0, hana: .95, shoA: .16 },
  matsuri: { don: .55, tetsuke: .6, hayashi: 1.2, subB: .40, shaB: .92, fueM: .95, tokei: .2 },
  torii:   { yuki: .7, tokei: .24, shoA: .5 },
  mill:    { suisha: 1.05, usu: 1.1, tokei: .3, shoA: .22 },
  vault:   { kori: 1.3, tokei: .2, yuki: .22 },
  gorge:   { don: .5, kumi: 1.15, tetsuke: .8, subH: .42, kasumi: .42, nagare: .7, shaH: 1.0, fueH: .95, tokei: .2 },
  castle:  { yuki: .8, tokei: .34, orgel: 1.3, shoA: .3, tetsuke: .22 },
  neon:    { denko: .85, kumi: .5, tetsuke: .55, subH: .44, kasumi: .42, denshi: .95, shaH: .95, fueH: .9, hayashi: .3, tokei: .2 },
  over:    { sabi: .9, shoA: .3 },
};
export const FULL = 8, RESTLESS = 5, ON_TIME = new Set(['don', 'tetsuke', 'kumi', 'hayashi', 'subA', 'subB']);
export const GROW = {
  spring:  { tokei: [2, .6], tetsuke: [2, .8], kizami: [3, .72], semari: [4, .64], kumi: [5, .42] },
  matsuri: { tokei: [2, .45], tetsuke: [2, .8], kizami: [3, .8], kumi: [4, .5], semari: [5, .6] },
  torii:   { tokei: [2, .6], tetsuke: [3, .4], kizami: [4, .36] },
  mill:    { tokei: [2, .6], tetsuke: [3, .5], kizami: [4, .5], don: [6, .4] },
  vault:   { tokei: [2, .5], yuki: [2, .4], semari: [4, .3], kizami: [6, .24] },
  gorge:   { tokei: [2, .45], tetsuke: [2, .95], kizami: [3, .9], hayashi: [4, .5], semari: [5, .62] },
  castle:  { tokei: [2, .55], tetsuke: [2, .5], don: [3, .42], kizami: [4, .46], semari: [6, .4] },
  neon:    { tokei: [2, .45], tetsuke: [2, .8], kizami: [3, .8], hayashi: [3, .5], don: [4, .45], semari: [5, .56] },
};
export const CALMER = { spring: .1, matsuri: .06, torii: .02, mill: .08, vault: .08, gorge: .05, castle: .08, neon: .06 };
export const LOOP_FROM = 8;
export const FORM = {
  spring: [
    { don: '6688888088888880', tetsuke: '0066888088888880', subA: '0088888088888880', haru: '8888888844884488', shaA: '0000335088008866', hana: '0000000000006688', kumi: '0000888088888880', kizami: '4668888488888884', semari: '6688443033883330' },      // the koto tells the morning, the shamisen answers from bar 8 on, two bars each
    { don: '6688888088888880', tetsuke: '6688888088888880', subA: '0088888088888880', haru: '0033888888884488', shaA: '8888330033448866', hana: '0000000000000000', kumi: '0088888088888880', kizami: '4668888488888884', semari: '3333558055553340' },
    { don: '6688888088888880', tetsuke: '0088888088888880', subA: '0088888088888880', haru: '4444444488888844', shaA: '0000444400004444', hana: '8888888800008888', kumi: '0000888088888880', kizami: '4668888488888884', semari: '6688444088884440' } ],      // or the bamboo flute sings, and the koto only carries it
  matsuri: [
    { don: '8888888088888880', tetsuke: '0088888088888880', subB: '0088888088888880', fueM: '8888888800008888', shaB: '0000555099995550', kumi: '0088888088888880', kizami: '6888888488888884', semari: '6688444022224440' },      // drums and flute, then all, then the shamisen alone over the drums
    { don: '8888888088888880', tetsuke: '8888888088888880', subB: '0888888088888880', fueM: '0000888888880088', shaB: '9999555055559990', kumi: '8888888088888880', kizami: '6888888488888884', semari: '2222444044442220' } ],
  torii: [{ kizami: '4466888886668888' }],
  vault: [{ kizami: '0048888888888888', semari: '0468888888888888' }],
  mill: [{ usu: '0888888008888880', shoA: '8888888888888888', kizami: '4668888468888884' }, { usu: '8888888088888880', kizami: '4668888468888884' }],
  gorge: [
    { don: '8888880088888800', kumi: '8888880088888800', tetsuke: '8888880388888803', subH: '8888880088888800', kasumi: '5566883388886633', nagare: '0066889966668899', shaH: '8888880088888800', fueH: '8888889988888899', hayashi: '8888880088888800', kizami: '8888883388888833', semari: '4444440044444400' },      // the tune; in bars 6 and 7 every drum stops and the flute stands alone over the depth with the running koto; then all of them, and the tune an octave higher
    { don: '8888880088888800', kumi: '8888880088888800', tetsuke: '8888880388888803', subH: '8888880088888800', kasumi: '6666883388886633', nagare: '6688889988889988', shaH: '9999990088888800', fueH: '3333339999999999', hayashi: '8888880088888800', kizami: '8888883388888833', semari: '4444440044444400' } ],
  castle: [{ yuki: '0088888888888888', shoA: '4488888888888888', tetsuke: '0000888800008888', don: '0000888800008888', kizami: '0044666644446666', semari: '0044444444444444' }, { yuki: '8888888888888888', tetsuke: '0088888800888888', don: '0088888800888888', kizami: '0066664444666666', semari: '0044444444444444' }],
  neon: [
    { denko: '8880888088808880', subH: '8880888888808888', tetsuke: '0000888088888880', kumi: '0000888088888880', shaH: '0000888844448888', denshi: '8889888899998888', hayashi: '0000888088888880', kizami: '6664888488848884', semari: '6660330355503300' },      // machines first, the old players fall in at bar 4
    { denko: '8880888088808880', subH: '8880888888808888', tetsuke: '8880888088888880', kumi: '0000888088888880', shaH: '8888888844448888', fueH: '0004888888888888', denshi: '4469888899998888', hayashi: '8880888088888880', kizami: '6664888488848884', semari: '6660330355503300' } ],
};
export const FILL = { spring: [7, 15], matsuri: [7, 15], gorge: [7, 15], neon: [3, 7, 11, 15], mill: [7, 15] }, CALL = { gorge: [7], neon: [3] };
export const SPACE = {
  title:   { key: 'miyako', vol: 1, lp: 11000, send: .13, duck: 0,   hall: .03, beds: {}, now: [] },
  spring:  { key: 'yo',     vol: .84, lp: 20000, send: 0,   duck: .42, hall: .02, echo: [.17, .15, .10, 2600], fresh: 1, beds: { water: .4, tori: .4, air: .5 }, now: [['uguisu', 2.5, 9, 16, .34], ['amado', 5, 7, 13, .2]] },
  matsuri: { key: 'minyo',  vol: .92, lp: 20000, send: 0,   duck: .42, hall: .02, echo: [.23, .15, .08, 2600], fresh: 1, beds: { water: .26, semi: .28, hito: .55, air: .5 }, now: [['furin0', 1.5, 4, 8, .22], ['furin1', 3.5, 5, 9, .2], ['yobi', 2.2, 5, 9, .16], ['oi', 6, 8, 14, .13]] },
  torii:   { key: 'miyako', vol: .9, lp: 12000, send: .1,  duck: 0,   hall: .10, echo: [.21, .35, .16, 1500], fresh: 1, beds: { water: .3, higurashi: .5, air: .3 }, now: [['rin', 1.6, 2.6, 4.2, .3]] },
  mill:    { key: 'miyako', vol: .78, lp: 14000, send: .12, duck: 0,   hall: .32, fresh: 1, beds: { wheel: .5, air: .15 }, now: [] },
  vault:   { key: 'minyo',  vol: .8, lp: 14000, send: .16, duck: 0,   hall: .4,  echo: [.095, .4, .16, 4200], fresh: 1, beds: { shizuku: .6, air: .12 }, now: [['kagi', 1.2, 2.5, 5, .26]] },
  gorge:   { key: 'minyo',  vol: 1, lp: 20000, send: 0,   duck: .5,  hall: .02, echo: [.46, .42, .26, 1900], fresh: 1, beds: { taki: .55, air: .85 }, now: [['karasu', 6, 7, 12, .26]] },
  castle:  { key: 'yona',   vol: .74, lp: 15000, send: .06, duck: 0,   hall: .05, muffle: 5200, fresh: 1, beds: { water: .12, kagari: .42, air: .3 }, now: [['toll', 1.2, 9, 12, .5]] },
  neon:    { key: 'minyo',  vol: .96, lp: 20000, send: .02, duck: .5,  hall: .05, echo: [.11, .28, .20, 3400], fresh: 1, beds: { water: .14, machi: .5, hito: .45, air: .4 }, now: [['hyu', 1, 2, 4.5, .09], ['yobi', 3, 5, 9, .12], ['joya', 2.4, 5, 5.6, .42]] },
  over:    { key: 'miyako', vol: 1, lp: 5000,  send: .16, duck: 0,   hall: .06, beds: { water: .5, air: .1 }, now: [['groan1', 4, 8, 14, .2]] },
};
// the title. The band of `title` plays (MIX: only the mouth organ; the rest is the score in title.js), but the air, the hall and the scale are those of the place he waits in
//   air: how loud its beds are, 1 = as in a run (they lie 7 to 10 LU under the music here: the place is heard in every rest)     from: with which verse (PROG in title.js) the place greets     glint: a bronze bowl rings along with the high strings (ice, snow, wet light)
export const REST = { spring: { air: 1.1, from: 0 }, matsuri: { air: 1, from: 3 }, torii: { air: 1.1, from: 1 }, mill: { air: 1, from: 8 }, vault: { air: 1.3, from: 2, glint: .05 }, gorge: { air: .9, from: 6 }, castle: { air: 1, from: 11, glint: .035 }, neon: { air: .5, from: 9, glint: .03 } };
export const START = { neon: 8 };       // bar of the loops at which a fresh section begins, when it is not the first: the second half of the hook (the digits of FORM still count from 0)
export const BOLT = { tetsuke: 1.5, tokei: 1.6, hayashi: 1.15 }, BOLT_ADD = { tetsuke: .55 };
export const YEARS = { spring: [{ kumi: .34 }], matsuri: [{ kumi: .3 }], castle: [{ tetsuke: .34 }, { don: .3 }], gorge: [{ hayashi: .34 }] };
// the next place is heard before it is seen: its drums far away, dull and in the hall, louder from S a to b. In time with the music that still plays: [stem, a, b, gain]
export const FAR = { spring: ['hayashi', 225, 360, .75], torii: ['suisha', 730, 800, .7], castle: ['denko', 1700, 1800, .6] };
// The places that are on no map (config.js, `like`): the band of a cousin plays there, but the air, the hall, the birds and the balance are their own
const OWN = {
  sea:     { beds: { water: .62, air: .8 }, hall: .02, now: [['toll', 2.4, 11, 17, .16]] },
  abyss:   { lp: 5200, hall: .46, send: .24, echo: [.31, .44, .20, 1500], beds: { shizuku: .5, air: .1 }, now: [['rin', 1.2, 4, 7, .12]] },
  crystal: { hall: .5, send: .22, echo: [.17, .46, .24, 5200], beds: { shizuku: .75, air: .08 }, now: [['kagi', 1.4, 3, 6, .2], ['rin', 2.6, 5, 9, .14]] },
  moon:    { hall: .10, beds: { water: .22, higurashi: .3, air: .34 }, now: [['rin', 1.6, 3.4, 6, .22]] },
  lotus:   { lp: 13000, hall: .08, beds: { water: .3, tori: .34, air: .22 }, now: [['uguisu', 3, 11, 19, .22], ['rin', 5, 9, 14, .12]] },
  forge:   { hall: .36, beds: { wheel: .3, kagari: .8, air: .2 }, now: [] },
  cloud:   { hall: .02, beds: { taki: .16, air: 1.1 }, now: [['furin0', 1.4, 4, 8, .2], ['furin1', 3, 5, 9, .18]] },
  stars:   { hall: .12, send: .08, beds: { water: .2, air: .3 }, now: [['furin1', 1.2, 3, 6, .16], ['joya', 3, 9, 12, .22]] },
};
for (const { id, like } of ZONES) if (like) { for (const T of [MIX, GROW, CALMER, FORM, FILL, CALL, REST, START, YEARS]) if (T[like] !== undefined) T[id] = T[like]; SPACE[id] = { ...SPACE[like], fresh: 1, ...OWN[id] }; }
// gain of stem k in place z at step n of the difficulty, before the score
export const gainOf = (z, k, n = 1) => { const v = MIX[z]?.[k] ?? 0, G = GROW[z]?.[k], c = 1 - (CALMER[z] ?? 0) * Math.min(1, (n - 1) / (FULL - 1)); if (!G || n < G[0]) return v * c; const x = Math.min(1, (n - G[0]) / (FULL - G[0])); return (v ? v + Math.max(0, G[1] - v) * (.2 + .8 * x) : G[1] * (.5 + .5 * x)) * c; };
// level of stem k in bar b (since he came in) of lap y, at step n of the difficulty
export const formOf = (z, k, b, y = 0, n = 1) => { const F = FORM[z]; if (!F || b < 0) return 1; const s = F[Math.max(0, y) % F.length][k]; if (!s) return 1; if (n > 2 && ON_TIME.has(k)) { const i = s.search(/[1-9]/); if (b < i && b + Math.min(4, n - 2) >= i) b = i; } const j = b < s.length ? b : LOOP_FROM + (b - LOOP_FROM) % (s.length - LOOP_FROM); return s.charCodeAt(j) - 48 === 9 ? 1.18 : (s.charCodeAt(j) - 48) / 8; };
