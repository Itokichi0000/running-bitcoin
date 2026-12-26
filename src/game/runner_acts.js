// ---------------------------------------------------------------------------
// What ICHI does on the title when somebody pokes him: twelve small acts, each ONE clear figure that reads from behind (the camera of the title) and from the front (he can be turned).
// Only data and the curve through it, no pose maths, no THREE: runner_anim.js (Animator.perform) puts the numbers on him.
//   ACTS[name] = { len, keys, cues, tick, look, air, swap, .. }      see below; sampled by take(act, t, out). side -1 plays the mirror image (mirror())
// How to write one
//   * keys: { t, .. } like the tracks in runner_anim.js: degrees and metres, what is not named keeps the value of the key before. The first and the last key are N0, the way he stands on the title.
//   * the curve goes through every key and never beyond it (monotone): two equal keys are a held pose. What shoots over the end is either a key of its own or belongs to the springs (hat, box, tassels, scarf)
//   * feet: r. / l. are measured from the spot where that foot rests (the left one a hand nearer to the middle; pivot = the lX at which he stands on it: mirrored, the other foot goes to the same place), always solved by IK. Moved sideways while they stand they lift by themselves (Animator.stand), so an act cannot slide
//   * hands: weights of a hold (RI crown of the hat, RJ side of the box, RK scarf at the throat, RL hip), or RQ = free point given in the frame of the chest. The arm angles below them say which way the hand gets there: always round the outside
// ---------------------------------------------------------------------------
export const NAMES = ['y', 'x', 'z', 'pit', 'yaw', 'rol', 'sx', 'sy', 'sz', 'hp', 'hy', 'hr',                          // as in runner_anim.js. + is: forward, to his left (yaw sy hy), to his right (rol sz hr)
  'RF', 'RA', 'RT', 'RE', 'RH', 'RP', 'RW', 'RC', 'RS', 'LF', 'LA', 'LT', 'LE', 'LH', 'LP', 'LW', 'LC', 'LS',
  'rX', 'rY', 'rZ', 'rU', 'rV', 'rO', 'lX', 'lY', 'lZ', 'lU', 'lV', 'lO',                                              // foot: outwards, up, back (metres), heel up (-: toes up; rolls over ball or heel), toes outwards, knee outwards
  'RI', 'RJ', 'RK', 'RL', 'RQ', 'Rx', 'Ry', 'Rz', 'Ra', 'Rb', 'Rc', 'LI', 'LJ', 'LK', 'LL', 'LQ', 'Lx', 'Ly', 'Lz', 'La', 'Lb', 'Lc',      // hands: holds 0..1; Q: wrist outwards, up, back from the chest (m); a: fingers from straight up outwards, b: forward, c: palm forward 0 .. in 90 .. back 180
  'SP', 'YW',                                                                                                           // SP: spin like a top, everything, feet too. YW: turn on the spot, the feet follow in steps
  'J', 'CU', 'BX', 'BR', 'HL', 'HN', 'HT', 'NO', 'QV', 'LV', 'KY', 'GL', 'EY', 'PL', 'AI'];                                    // J in the air (m); CU shoulders up; BX box tips forward over his neck, BR rolls; HL hat lifts off (cm), HN HT it nods, tilts; NO the box rattles; QV he quivers; LV he looks at the viewer 0..1; KY turns of the key; GL seams, EY eyes brighter; PL pull at the scarf; AI wind of his own running (m/s)
export const NA = NAMES.length, A = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const NEG = new Set(['x', 'yaw', 'rol', 'sy', 'sz', 'hy', 'hr', 'SP', 'YW', 'BR', 'HT'].map(n => A[n])), OTHER = { R: 'L', L: 'R', r: 'l', l: 'r' };
const SWAP = NAMES.map(n => A[n.length === 2 && OTHER[n[0]] + n[1]] ?? A[n]), TMP = new Float64Array(NA);
export function mirror(v) { TMP.set(v); for (let i = 0; i < NA; i++) v[i] = NEG.has(i) ? -TMP[i] : TMP[SWAP[i]]; return v; }

// how he stands when nobody touches him (runner_anim.js idle, without the breath)
const N0 = { y: .950, x: -.022, z: 0, pit: 0, yaw: -4, rol: -2.6, sx: 1, sy: 1, sz: 2.6, hp: 3, hy: -2, hr: 0, RF: 4, RA: 11, RT: 14, RE: 20, RH: 0, RP: 10, RW: 4, RC: 34, RS: 0, LF: 2, LA: 10, LT: 14, LE: 16, LH: 0, LP: 10, LW: 4, LC: 38, LS: 0 };
const both = o => { const q = { ...o }; for (const k in o) if (k[0] === 'R' && k.length === 2) q['L' + k[1]] = o[k]; else if (k[0] === 'r' && k.length === 2) q['l' + k[1]] = o[k]; return q; };      // arms or legs alike on both sides
const zero = Object.fromEntries(NAMES.map(n => [n, 0])), HOME = { ...zero, ...N0 };
const STIFF = both({ RF: 0, RA: 7, RT: 0, RE: 3, RP: 0, RW: 0, RC: 78, RS: 0 }), WIDE = both({ RF: 8, RA: 72, RT: 6, RE: 22, RP: -10, RW: -14, RC: 8, RS: 1 });
const HAT_R = { RF: 72, RA: 44, RT: -10, RE: 108, RC: 22, RS: .4 }, BOX_ = both({ RF: -14, RA: 42, RT: 20, RE: 62, RC: 40, RS: .3 });

export const ACTS = {
  // ---- hand to the hat, a deep bow; the box tips over his neck, he throws a hand back and catches it
  bow: { len: 2.45, look: 0, keys: [{ t: 0 },
    { t: .22, y: .955, sx: -5, sz: 0, rol: 0, yaw: 0, sy: 0, hp: -5, hy: 0, ...HAT_R, RI: .8, LF: 0, LA: 8, LT: 0, LE: 6, LC: 20, x: -.004, rX: -.035, lX: -.018, rZ: .035 }, { t: .34, sx: -5, hp: -5, RI: 1 },
    { t: .78, y: .925, z: .085, pit: 32, sx: 38, hp: 62, LF: 58, LA: 9, LE: 8 }, { t: 1.06, y: .922, z: .088, pit: 34, sx: 40, hp: 66, LF: 62 },
    { t: 1.20, y: .880, z: .070, pit: 36, sx: 44, hp: 62, BX: 24, HN: 9, LF: 34, LA: 46, LE: 46, LC: 10, LS: 1, EY: 1.2 }, { t: 1.36, y: .872, pit: 33, sx: 38, hp: 52, BX: 28, HN: 12, LF: -14, LA: 46, LT: 20, LE: 70, LJ: 1 },
    { t: 1.60, y: .935, z: .01, pit: 5, sx: 4, hp: 2, BX: 8, HN: 2 }, { t: 1.72, y: .962, z: 0, pit: -3, sx: -6, hp: -7, BX: -2, HN: 0, EY: .5 }, { t: 1.88, y: .950, pit: 1, sx: 3, hp: 6, BX: 0 },
    { t: 2.08, LJ: 1, RI: 1, sx: 1, hp: 3, EY: 0 }, { t: 2.45, ...HOME }],
    cues: [[.16, 'cloth', .5, 'arm'], [.34, 'tick', .5, 'hat'], [.62, 'creak', .5, 'box'], [1.20, 'thump', .7, 'box'], [1.36, 'clack', .4, 'arm'], [1.70, 'thump', .9, 'box'], [1.74, 'clack', .5, 'box'], [2.12, 'tick', .4, 'hat']] },
  // ---- turns his head to whoever pokes him, tilts it, blinks, and his eyes flare
  peek: { len: 2.0, look: 0, viewer: true, keys: [{ t: 0 },
    { t: .26, LV: .82, y: .946, sz: 4, rol: 1, hp: -2, hr: -4, RA: 16, LA: 16, RC: 20, LC: 20 }, { t: .36, LV: .82 }, { t: .46, LV: 1, sz: 5, x: .012, hp: -5, hr: -6, EY: .3 }, { t: .62 }, { t: .74, hr: -20, sz: 8, HT: -3 }, { t: .82, EY: .3 }, { t: .86, EY: -.95 }, { t: .93, EY: -.95 },
    { t: 1.01, EY: 2.2, hp: -9, HL: 1.4, CU: 7 }, { t: 1.16, EY: 1.5, HL: 0 }, { t: 1.48, hr: -20, hp: -9, EY: 1.2 }, { t: 1.58, hr: -6, hp: -2, LV: .8, CU: 0 }, { t: 1.66, LV: .8 }, { t: 2.0, ...HOME }],
    cues: [[.24, 'tick', .5, 'head'], [.45, 'tick', .6, 'head'], [.73, 'creak', .3, 'head'], [.86, 'tick', .3, 'head'], [1.0, 'tick', .8, 'head'], [1.57, 'tick', .4, 'head'], [1.80, 'tick', .4, 'head']] },
  // ---- the box knocks from inside: he freezes, looks back at it, it knocks again and jumps, he grabs it with both hands and presses until it is quiet
  rattle: { len: 2.7, look: 0, keys: [{ t: 0 },
    { t: .07, NO: 1, y: .940, sx: -4, hp: -9, CU: 14, ...both({ RF: 10, RA: 30, RT: 10, RE: 26, RP: -6, RW: -24, RC: 6, RS: 1 }), QV: .7, EY: .9, HL: 1 }, { t: .34, NO: .8, QV: .5, HL: 0 }, { t: .50, NO: 0, QV: 0, sx: -3 },
    { t: .64, hy: -70, sy: -14, yaw: -8, hp: 2 }, { t: .72, hy: -70, sy: -14 }, { t: .84, hy: -98, sy: -24, yaw: -10, hp: 14, hr: 6, rol: 2, CU: 8 }, { t: 1.12, hy: -98, hp: 14, sy: -24, y: .940, NO: 0, EY: .9 },
    { t: 1.19, NO: 1.5, QV: 1, y: .960, sy: 0, yaw: 0, hy: 0, hp: -8, hr: 0, rol: 0, sx: -5, sz: 0, CU: 16, rX: .02, lX: .02, EY: 1.6 }, { t: 1.36, NO: 1.4, y: .880, z: .03, pit: 10, sx: 14, hp: 10, hr: -5, ...BOX_, RJ: 1, LJ: 1, rX: .06, lX: .07, rO: 14, lO: 14, CU: 6 },
    { t: 1.60, NO: .9, QV: .6, y: .862, pit: 12, sx: 18, hp: 16, hr: 5 }, { t: 1.76, NO: 0, QV: 0 }, { t: 1.98, y: .858, BX: 0, hr: 5 }, { t: 2.03, BX: 7, HN: 4, y: .874 }, { t: 2.10, BX: -2, HN: 0, y: .855, hr: 0 },
    { t: 2.28, y: .915, pit: 5, sx: 10, hp: 14, CU: -6, RJ: 1, LJ: 1, EY: 0 }, { t: 2.7, ...HOME }],
    cues: [[.05, 'creak', .8, 'box'], [.12, 'coin', .6, 'box'], [.20, 'clack', .4, 'box'], [.32, 'coin', .5, 'box'], [.63, 'tick', .5, 'head'], [.83, 'tick', .5, 'head'], [1.17, 'thump', .7, 'box'], [1.24, 'coin', .8, 'box'], [1.36, 'clack', .8, 'arm'], [1.50, 'creak', .7, 'box'], [2.03, 'thump', .4, 'box'], [2.30, 'cloth', .4, 'arm']] },
  // ---- somebody winds the key in his back: every turn twists him round and lets him snap back, and he gets stiffer, taller and brighter, trembles, and goes off
  wind: { len: 3.25, look: .2, keys: [{ t: 0 }, { t: .14, ...STIFF, yaw: 0, rol: 0, sx: -1, sy: 0, sz: 0, hp: 2, hy: 0, x: 0, y: .912, rX: -.045, lX: -.030, rZ: .035, rV: -10, lV: -4, EY: .4 },
    ...[0, 1, 2, 3].flatMap(i => { const t = .20 + .34 * i - .02 * i * i, n = i + 1; return [{ t, KY: i, GL: .22 * i }, { t: t + .16, KY: n * .97, CU: 7 * n, sy: 7 + 3.5 * n, y: [.930, .952, .980, 1.004][i], rU: i > 1 ? 13 * (i - 1) : 0, lU: i > 1 ? 13 * (i - 1) : 0, sx: -1 - 1.6 * n, hp: -2 - 1.5 * n, RA: 7 + 2 * n, LA: 7 + 2 * n, GL: .28 * n, EY: .4 + .25 * n, QV: .10 * n * n, NO: .07 * n * n, sz: (i & 1 ? -1 : 1) * (1.5 + 1.3 * n), hr: (i & 1 ? 1 : -1) * 1.5 * n }, { t: t + .23, KY: n, sy: 0, NO: .03 * n * n, sz: (i & 1 ? -1 : 1) * n }]; }),
    { t: 1.56, QV: 2.2, GL: 1.35, EY: 1.7, NO: 1.1, sz: 0, hr: 0 }, { t: 1.74, QV: 2.8, NO: 1.6, CU: 30, y: 1.000, rU: 28, lU: 28 }, { t: 1.86, QV: 0, NO: 0, KY: 3.7, y: .835, pit: 12, sx: 16, hp: 4, CU: 4, rU: 0, lU: 0, ...both({ RF: -38, RA: 20, RE: 14, RC: 50 }) },
    { t: 2.00, KY: 2.2, y: .960, pit: 0, sx: -6, hp: -10, rU: 44, lU: 44, ...both({ RF: 20, RA: 112, RT: 0, RE: 22, RP: 0, RC: 6, RS: 1 }) }, { t: 2.20, KY: .6, HL: 5.5, ...both({ RA: 126, RE: 14 }), rX: .11, lX: .12, rY: .05, lY: .05, rU: 34, lU: 34, sx: -9, GL: 1.5, EY: 2.2 },
    { t: 2.40, KY: -.4, y: .930, HL: 3, ...both({ RA: 84, RE: 26 }), rU: 8, lU: 8, rY: 0, lY: 0, rX: .05, lX: .06, sx: 4, hp: 4 }, { t: 2.50, KY: -.6, y: .850, HL: 0, HN: 6, pit: 8, sx: 14, hp: 12, ...both({ RF: 14, RA: 56, RE: 40, RC: 24, RS: .5 }), rU: 0, lU: 0, GL: .9, EY: .8 },
    { t: 2.70, KY: -.75, y: .962, pit: 0, sx: -2, hp: 0, HN: 0, ...both({ RA: 20, RE: 16 }) }, { t: 2.86, y: .948, KY: -.8 }, { t: 3.25, ...HOME, KY: -.8 }], air: [[1.99, 2.42, .27]],
    cues: [[.20, 'key', .5, 'key'], [.52, 'key', .65, 'key'], [.80, 'key', .8, 'key'], [1.04, 'key', 1, 'key'], [1.05, 'creak', .4, 'body'], [1.50, 'creak', .8, 'body'], [1.98, 'clack', .5, 'leg'], [2.02, 'cloth', .8, 'scarf'], [2.42, 'clack', 1, 'leg'], [2.44, 'thump', .7, 'leg'], [2.86, 'tick', .4, 'key']] },
  // ---- an arm goes up beside the hat and waves tooth by tooth, like a sign on a toy
  wave: { len: 2.35, look: .7, keys: [{ t: 0 }, { t: .18, y: .944, RF: 12, RA: 62, RT: 0, RE: 40, RC: 20, RQ: .5, Rx: .46, Ry: .20, Rz: -.10, Ra: 40, Rb: 10, sz: -2 }, { t: .36, y: .954, RQ: 1, Rx: .415, Ry: .50, Rz: -.07, Ra: -4, Rb: 6, RC: 6, RS: .8, sz: -7, rol: -4, hy: -26, hp: -3, hr: 7, LA: 17, LE: 22, CU: 3, EY: .7 },
    ...[0, 1, 2, 3, 4].flatMap(i => { const t = .50 + i * .235, k = i & 1; return [{ t, Ra: k ? -24 : 46, Rx: k ? .372 : .478, Ry: k ? .520 : .455, hr: k ? 4 : 10, sz: k ? -5 : -9 }, { t: t + .125 }]; }),
    { t: 1.76, Ra: 6, Rx: .42, Ry: .50, EY: .4 }, { t: 1.86 }, { t: 2.06, RQ: .4, Ry: .22, Rx: .45, Ra: 40, RA: 44, RE: 30, hy: -8, hr: 2, sz: 0, EY: 0 }, { t: 2.35, ...HOME }],
    cues: [[.10, 'cloth', .5, 'arm'], [.36, 'tick', .5, 'arm'], ...[0, 1, 2, 3, 4].map(i => [.49 + i * .235, 'tick', .8, 'arm']), [1.92, 'cloth', .4, 'arm'], [2.25, 'clack', .2, 'arm']] },
  // ---- a jump on the spot, straight up like something that a spring throws; the hat arrives a little later
  hop: { len: 1.15, look: .4, keys: [{ t: 0 }, { t: .17, y: .820, pit: 9, sx: 15, hp: 5, yaw: 0, rol: 0, sy: 0, sz: 0, x: -.004, ...both({ RF: -34, RA: 22, RE: 16, RC: 40 }), hy: 0 }, { t: .23, y: .818 },
    { t: .32, y: .955, pit: 0, sx: -5, hp: -6, rU: 46, lU: 46, ...both({ RF: 10, RA: 66, RT: 0, RE: 24, RC: 14, RS: .8 }) }, { t: .50, HL: 4.5, sx: 3, hp: 5, rY: .15, lY: .13, rZ: .06, lZ: .02, rU: 52, lU: 48, rO: 16, lO: 16, ...both({ RF: 12, RA: 82, RE: 14, RW: -16 }), EY: .8 },
    { t: .67, y: .935, HL: 4, rY: 0, lY: 0, rZ: 0, lZ: 0, rU: 14, lU: 14, ...both({ RA: 66, RE: 22 }) }, { t: .75, y: .845, HL: 0, HN: 6, pit: 7, sx: 13, hp: 10, rU: 0, lU: 0, ...both({ RF: 16, RA: 38, RE: 44, RW: 0, RS: .3 }) },
    { t: .90, y: .958, pit: 0, sx: -1, hp: 1, HN: 0, ...both({ RA: 16, RE: 18, RF: 2 }), rO: 0, lO: 0, EY: 0 }, { t: 1.15, ...HOME }], air: [[.31, .69, .22]],
    cues: [[.10, 'creak', .3, 'leg'], [.31, 'clack', .4, 'leg'], [.34, 'cloth', .5, 'scarf'], [.69, 'clack', .9, 'leg'], [.72, 'thump', .5, 'leg'], [.76, 'tick', .4, 'hat']] },
  // ---- a dance of the summer festival: both hands over the hat, a knee high, stamp, the other, stamp, and a wide one that he holds while the head snaps round
  step: { len: 2.75, look: 0, keys: [{ t: 0 }, { t: .20, y: .905, sx: 6, hp: 6, yaw: 0, sy: 0, ...both({ RF: 40, RA: 66, RE: 60, RQ: .7, Rx: .42, Ry: .34, Rz: -.18, Ra: -6, Rb: 14, RC: 10, RS: .5, Rc: 40 }), EY: .5 },
    { t: .36, y: .952, x: -.070, rol: -6, sz: -5, sx: 0, hp: 0, hr: -7, ...both({ RQ: 1, Rx: .385, Rz: -.12 }), Ry: .53, Ly: .40, Ra: -26, La: 22, rY: .27, rZ: -.16, rU: 34, rO: 22, HT: -2 }, { t: .46 },
    { t: .56, y: .895, x: -.010, rol: 3, sz: 4, sx: 7, hp: 7, hr: 3, rY: 0, rZ: 0, rU: 0, rO: 8, Ry: .42, Ly: .46, HT: 0 }, { t: .63, y: .900 },
    { t: .80, y: .952, x: .072, rol: 6, sz: 5, sx: 0, hp: 0, hr: 7, Ry: .40, Ly: .53, Ra: 22, La: -26, lY: .27, lZ: -.18, lU: 34, lO: 22, HT: 2 }, { t: .90 },
    { t: 1.00, y: .895, x: 0, rol: -3, sz: -4, sx: 7, hp: 7, hr: -3, lY: 0, lZ: 0, lU: 0, lO: 8, Ry: .46, Ly: .42, HT: 0 }, { t: 1.07, y: .900 },
    { t: 1.26, y: .955, x: -.085, rol: -9, sz: -6, sx: -3, hp: -4, hr: -8, rY: .34, rX: .13, rZ: -.12, rU: 26, rO: 40, Rx: .44, Ry: .50, Rz: -.10, Ra: 8, Lx: .40, Ly: .54, La: -20 }, { t: 1.35 },
    { t: 1.46, y: .815, x: .035, rol: 4, yaw: -6, sz: -4, sx: 6, hp: 4, hr: 0, rY: 0, rX: .215, rZ: -.04, rU: 0, rO: 34, lO: 20, rV: 14, lX: 0, Rx: .53, Ry: .02, Rz: -.10, Ra: 96, Rb: 14, Rc: 0, Lx: .40, Ly: .53, Lz: -.10, La: -6, Lc: 10, EY: .5, HN: 5 },
    { t: 1.55, y: .826, HN: 0, hy: 14, hr: 10 }, { t: 1.62 }, { t: 1.70, hy: 0, hr: -8, hp: 10 }, { t: 1.76 }, { t: 1.85, hy: -34, hr: 6, hp: -4, EY: 2.0 }, { t: 2.22, hy: -34, y: .824, EY: 1.5 },
    { t: 2.40, y: .925, x: -.03, rol: -3, sz: 0, hy: -6, hr: 0, hp: 3, ...both({ RQ: .3 }), Ry: 0, Ly: .30, RA: 30, LA: 40, rX: .02, rZ: 0, rO: 10, lO: 6, rV: 0, lX: 0, EY: .3 }, { t: 2.75, ...HOME }],
    cues: [[.12, 'cloth', .6, 'arm'], [.55, 'clack', .7, 'leg'], [.99, 'clack', .75, 'leg'], [1.30, 'cloth', .6, 'arm'], [1.45, 'clack', 1, 'leg'], [1.46, 'thump', .9, 'leg'], [1.54, 'tick', .5, 'head'], [1.69, 'tick', .6, 'head'], [1.84, 'tick', 1, 'head'], [2.42, 'clack', .3, 'leg']] },
  // ---- one full turn on the ball of one foot; hat, scarf and tassels need longer to stop than he does
  spin: { len: 1.95, look: 0, pivot: -.115, keys: [{ t: 0 }, { t: .24, y: .872, yaw: -16, sy: -30, sz: 0, rol: 0, sx: 6, hp: 6, hy: -20, RF: -20, RA: 52, RT: 0, RE: 34, LF: 44, LA: 26, LT: 40, LE: 76, RC: 16, LC: 20, RS: .5, x: .035, lX: -.115, lZ: .111, rO: 14, lO: 14 }, { t: .31, y: .868, sy: -33 },
    { t: .42, SP: 24, y: .950, x: 0, z: .02, yaw: 0, sy: 4, sx: 0, hp: 0, hy: 22, RF: -4, RA: 66, RE: 26, LF: 26, LA: 50, LT: 18, LE: 44, lU: 0, rY: .10, rX: -.03, rZ: .02, rO: 30 },
    { t: .56, SP: 118, y: 1.000, lU: 38, rY: .30, rX: -.075, rZ: .05, rU: 58, rO: 74, sy: 12, hy: 26, hp: -4, HL: 1.5, ...both({ RF: 22, RA: 80, RT: 0, RE: 20, RC: 12, RP: 0, RS: .7 }) }, { t: .78, SP: 262, HL: 2.5, hy: 12, ...both({ RF: 34, RA: 72, RE: 46 }) },
    { t: .92, SP: 336, y: .970, lU: 20, rY: .10, rX: .00, rZ: .01, rU: 20, rO: 24, sy: 10, hy: 0, hp: 2, HL: 1, ...both({ RF: 14, RA: 80, RE: 14 }) }, { t: 1.02, SP: 360, y: .895, lU: 6, rX: .05, rY: 0, rZ: 0, rU: 0, rO: 12, lO: 12, sy: 26, sx: 6, hp: 6, hy: 14, HL: 0, x: .01, rol: 4 },
    { t: 1.18, y: .912, lU: 0, sy: -16, hy: -8, rol: -5, sz: -4, ...both({ RA: 66, RE: 20 }) }, { t: 1.36, y: .935, lX: 0, lZ: 0, lO: 4, sy: 8, hy: 3, rol: 2, sz: 3, hr: -5, ...both({ RA: 48 }) }, { t: 1.50, y: .950, sy: -2, rol: -3, hr: 3, ...both({ RA: 24, RF: 4 }), rX: 0, rO: 0 }, { t: 1.95, ...HOME, SP: 360 }],
    cues: [[.14, 'creak', .5, 'body'], [.34, 'cloth', 1, 'scarf'], [.36, 'clack', .4, 'leg'], ...[.5, .6, .7, .8, .9].map(t => [t, 'tick', .5, 'body']), [1.01, 'clack', .9, 'leg'], [1.16, 'cloth', .5, 'scarf'], [1.36, 'tick', .4, 'hat']] },
  // ---- he has had enough: everything turns, he plumps down, the legs fly up, he sorts out his head and gets up again
  dizzy: { len: 4.5, look: 0, keys: [{ t: 0 }, { t: .28, x: .060, z: -.02, rol: 9, pit: 3, sz: 3, sx: 6, hp: 14, hr: -14, hy: 10, HT: 5, ...both({ RF: 12, RA: 34, RE: 24, RC: 18, RS: .6 }), y: .935, EY: -.3, rO: 10, lO: 10 }, { t: .52, x: .01, z: -.065, rol: 0, pit: 9, sx: 8, hp: 22, hr: 0, HT: 0, HN: 5, rX: .05, EY: .3 },
    { t: .76, x: -.085, z: 0, rol: -11, pit: 2, sz: -4, hp: 6, hr: 16, hy: -14, HT: -6, HN: 0, RA: 46, LA: 58, lX: .06, EY: -.4 }, { t: 1.02, x: -.01, z: .085, rol: 0, pit: -7, sz: 0, sx: -2, hp: -9, hr: 0, hy: 0, HT: 0, HN: -4, y: .915, ...both({ RF: 48, RA: 52, RE: 20, RC: 8, RS: 1 }), rU: -10, lU: -10, EY: .8 },
    { t: 1.20, y: .640, z: .20, pit: -10, sx: 14, hp: 4, ...both({ RF: 74, RA: 40, RE: 16 }), rZ: -.10, lZ: -.14, rU: -8, lU: -8, HL: 3 },
    { t: 1.33, y: .168, z: .24, pit: -6, sx: 26, hp: 20, HL: 6, ...both({ RF: 46, RA: 58, RE: 24 }), rX: .30, lX: .33, rZ: -.26, lZ: -.30, rY: .22, lY: .26, rU: -30, lU: -30, rV: 30, lV: 32, rO: 30, lO: 30 }, { t: 1.40, y: .160, HL: 0, HN: 9, HT: 5 },
    { t: 1.48, y: .182, rY: .34, lY: .38, rX: .34, lX: .37, sx: 20, hp: 12, HN: 4 }, { t: 1.64, y: .160, rY: 0, lY: 0, rX: .37, lX: .40, rZ: -.31, lZ: -.36, rU: -52, lU: -48, rV: 42, lV: 44, sx: 28, hp: 26, ...both({ RF: 26, RA: 34, RT: 6, RE: 34, RW: -34, RC: 12 }), EY: -.5 },
    { t: 1.96, hp: 18, hr: 15, hy: 12, rol: 3, sz: 4, HT: 9, HN: 4 }, { t: 2.26, hp: 34, hr: -4, hy: 0, HT: 3, HN: 8, rol: 0 }, { t: 2.50, hp: 16, hr: -14, hy: -10, sz: -4, HT: -5, HN: 2, EY: -.6 }, { t: 2.66, hp: 24, hr: 0, hy: 0, sz: 0, HT: 0, sx: 26, EY: .2 },
    ...[1, -1, 1, -1, 1].map((d, i) => ({ t: 2.78 + i * .125, hy: d * (i > 3 ? 14 : 40), hr: d * 5, hp: 16, EY: .6 })), { t: 3.40, hy: 0, hr: 0, hp: 6, sx: 20, EY: 1.2 }, { t: 3.50, sx: 20 },
    { t: 3.72, y: .230, z: .08, pit: 26, sx: 36, hp: 40, ...both({ RF: 34, RA: 46, RE: 74, RW: -20 }), rX: .07, lX: .09, rZ: .02, lZ: -.04, rU: 34, lU: 20, rV: 6, lV: 6, rO: 40, lO: 40 }, { t: 3.95, y: .620, z: .05, pit: 24, sx: 28, hp: 26, rU: 6, lU: 0, ...both({ RF: 40, RA: 30, RE: 40 }), rO: 24, lO: 24 },
    { t: 4.14, y: .958, z: 0, pit: -2, sx: -5, hp: -3, HL: 1.2, rU: 0, x: -.01, rO: 8, lO: 8, ...both({ RF: 0, RA: 24, RE: 10 }) }, { t: 4.24, HL: 0 }, { t: 4.5, ...HOME }],
    cues: [[.10, 'creak', .4, 'body'], [.46, 'clack', .3, 'leg'], [.72, 'clack', .35, 'leg'], [1.02, 'cloth', .6, 'arm'], [1.34, 'thump', 1, 'body'], [1.36, 'creak', .7, 'box'], [1.63, 'clack', .8, 'leg'], ...[0, 1, 2, 3, 4].map(i => [2.78 + i * .125, 'tick', .6, 'head']), [3.60, 'creak', .5, 'leg'], [4.10, 'clack', .5, 'leg'], [4.24, 'tick', .4, 'hat']] },
  // ---- runs on the spot, faster and faster, stops with a stamp and shows the way. The legs and arms are turned by a wheel (JOG), the track carries the trunk and the last pose
  jog: { len: 3.2, look: .5, jog: { t0: .16, t1: 2.02, f0: 1.15, f1: 3.9 }, keys: [{ t: 0 }, { t: .20, y: .925, yaw: 0, rol: 0, sy: 0, sz: 0, x: 0, sx: 5, hp: 4, hy: 0, ...both({ RF: 0, RA: 27, RT: 26, RE: 92, RC: 62, RP: 8 }), GL: .1, AI: .5 }, { t: 1.0, sx: 8, pit: 4, GL: .4, EY: .3, AI: 6 }, { t: 1.95, y: .915, sx: 13, pit: 9, hp: 7, GL: 1.2, EY: 1.1, HN: -3, CU: 6, AI: 15, ...both({ RA: 34 }) },
    { t: 2.10, y: .868, z: .03, AI: 0, pit: -4, sx: -4, hp: -2, HN: 7, ...both({ RF: 24, RA: 50, RE: 40, RC: 14, RS: .6 }), RQ: .3, Rx: .42, Ry: .10, Rz: -.24, Ra: 60, Rb: 60, rX: .04, lX: .05, rZ: -.06, rO: 14, lO: 14 },
    { t: 2.28, y: .955, z: 0, pit: -1, sx: -4, sz: -4, rol: -3, hp: -10, hy: -10, hr: 4, HN: 0, CU: 0, RQ: 1, Rx: .43, Ry: .49, Rz: -.24, Ra: 34, Rb: 30, Rc: 50, RC: 4, RS: 0, LF: -10, LA: 44, LT: 10, LE: 84, LC: 60, LL: 1, EY: 1.8, GL: 1.0 }, { t: 2.36, y: .948 }, { t: 2.78, Ry: .50, EY: .8, GL: .5 },
    { t: 2.90, RQ: .4, Ry: .2, Rx: .44, Ra: 60, RA: 36, RE: 30, LL: .3 }, { t: 3.2, ...HOME }],
    cues: [[.08, 'cloth', .4, 'arm'], [2.06, 'clack', 1, 'leg'], [2.07, 'thump', .6, 'leg'], [2.26, 'tick', .8, 'arm'], [2.90, 'cloth', .4, 'arm']] },
  // ---- a new coat: arms out, turns to one side, to the other, a click of the heels
  present: { len: 3.5, look: .3, face: true, keys: [{ t: 0 }, { t: .22, y: .930, sx: 5, hp: 8, yaw: 0, rol: 0, sy: 0, sz: 0, x: 0, ...both({ RF: 24, RA: 30, RE: 40, RC: 20 }), LV: .4 }, { t: .42, y: .956, sx: -4, hp: -4, ...WIDE, EY: 1, CU: 2, LV: .8, HL: .8 }, { t: .52, y: .951, HL: 0, RA: 68, LA: 68 }, { t: .62, YW: 0, SP: 0 },
    { t: .95, YW: 38, sz: 5, rol: 2, RA: 78, LA: 58, hr: 6 }, { t: 1.30, YW: 38 }, { t: 2.02, YW: -38, sz: -5, rol: -2, RA: 58, LA: 78, hr: -6 }, { t: 2.36, YW: -38 }, { t: 2.72, YW: 0, sz: 0, rol: 0, RA: 62, LA: 62, hr: 0, EY: .6 },
    { t: 2.82, y: .930, ...both({ RA: 30, RE: 20, RW: 0 }), rX: -.03, lX: -.02 }, { t: 2.92, y: .957, sx: 12, pit: 5, hp: 16, ...both({ RF: 4, RA: 9, RE: 5, RC: 30, RS: 0 }), rX: -.045, lX: -.030, LV: .4 }, { t: 3.08, sx: 12, hp: 16 }, { t: 3.5, ...HOME }],
    cues: [[.24, 'cloth', .8, 'arm'], [.42, 'tick', .6, 'arm'], [.95, 'tick', .5, 'body'], [1.45, 'cloth', .5, 'body'], [2.02, 'tick', .5, 'body'], [2.45, 'cloth', .4, 'body'], [2.90, 'clack', .7, 'leg']] },
  // ---- somebody has him by the scarf: the head jerks back, arms and one foot go out, he hangs in it, gets loose, stumbles and pulls it straight
  tug: { len: 2.35, look: 0, keys: [{ t: 0 }, { t: .10, PL: 1, hp: -12, sx: -7, z: .02, HN: -5, EY: 1 }, { t: .28, y: .915, z: .115, pit: -13, sx: -13, sz: 4, rol: 3, hp: -20, hr: 6, HN: 4, ...both({ RF: 78, RA: 38, RT: 0, RE: 24, RC: 10, RS: 1 }), LF: 94, RF: 62, rZ: .27, rX: .03, rU: 20, lU: -16, EY: 1.6 },
    { t: .40, y: .905, z: .135, pit: -15, RF: 80, LF: 74, rU: 16 }, { t: .50, RF: 60, LF: 92, z: .12 }, { t: .60, RF: 84, LF: 70, z: .138 }, { t: .72, RF: 70, LF: 84, z: .125, pit: -14, PL: 1, hp: -18, lU: -18 },
    { t: .82, PL: 0, z: .06, pit: -2, sx: 4, hp: 0, lU: 0 }, { t: 1.00, y: .885, z: -.085, pit: 17, sx: 18, sz: 0, rol: 0, hp: 20, hr: 0, HN: 9, ...both({ RF: -34, RA: 44, RE: 20 }), rZ: .27, rU: 40, lU: 0, EY: .5 },
    { t: 1.18, y: .900, z: -.05, pit: 9, sx: 10, hp: 10, HN: 0, ...both({ RF: 10, RA: 34, RE: 40 }), rZ: .04, rX: 0, rU: 0 }, { t: 1.40, y: .950, z: 0, pit: -1, sx: -3, hp: -4, ...both({ RF: 40, RA: 30, RT: 30, RE: 110, RC: 60, RS: 0, RK: 1 }) }, { t: 1.56, sx: -1, hp: -8, hr: 7, CU: 5 }, { t: 1.70, hr: -7 }, { t: 1.86, hr: 0, hp: 2, CU: 0, EY: 0, RK: 1, LK: 1 }, { t: 2.35, ...HOME }],
    cues: [[.04, 'cloth', 1, 'scarf'], [.27, 'clack', .7, 'leg'], [.42, 'creak', .7, 'body'], [.78, 'cloth', .8, 'scarf'], [1.00, 'creak', .4, 'body'], [1.16, 'clack', .6, 'leg'], [1.54, 'cloth', .5, 'scarf'], [1.70, 'tick', .4, 'head']] },
};

// keys -> flat arrays. Only what moves in an act is computed (move), the rest stays as in the first key
for (const n in ACTS) {
  const a = ACTS[n]; a.name = n; let v = Float64Array.from(NAMES, k => HOME[k]); a.t = a.keys.map(k => k.t);
  a.v = a.keys.map(k => { v = v.slice(); for (const p in k) if (p !== 't') { if (A[p] === undefined) throw new Error(`act ${n}: ${p}`); v[A[p]] = k[p]; } return v; }); a.move = Uint8Array.from(NAMES.map((_, i) => i).filter(i => a.v.some(q => q[i] !== a.v[0][i])));
  for (let i = 1; i < a.t.length; i++) if (!(a.t[i] > a.t[i - 1])) throw new Error(`act ${n}: key ${i} at ${a.t[i]}`); a.keys = null; a.cues.sort((p, q) => p[0] - q[0]);
}
const inv = (d0, d1) => (d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1));                  // slope at a key: harmonic mean of both sides, none at a turning point
// all numbers of the act at time t. from, to: only this stretch of the parameters (the feet a moment earlier and later)
export function take(a, t, out, from = 0, to = NA) {
  const T = a.t, n = T.length; let i = 0; if (t < 0) t = 0; else if (t > T[n - 1]) t = T[n - 1]; while (i < n - 2 && t > T[i + 1]) i++;
  const p = a.v[i], q = a.v[i + 1], o = a.v[i > 0 ? i - 1 : 0], r = a.v[i + 2 < n ? i + 2 : n - 1], h = T[i + 1] - T[i], h0 = i > 0 ? T[i] - T[i - 1] : 1, h1 = i + 2 < n ? T[i + 2] - T[i + 1] : 1, s = (t - T[i]) / h, M = a.move;
  if (to === NA && from === 0) out.set(p); else for (let k = from; k < to; k++) out[k] = p[k];
  for (let j = 0; j < M.length; j++) { const k = M[j]; if (k < from || k >= to || p[k] === q[k]) continue; const d = (q[k] - p[k]) / h, m0 = inv((p[k] - o[k]) / h0, d) * h, m1 = inv(d, (r[k] - q[k]) / h1) * h, D = q[k] - p[k]; out[k] = p[k] + s * (m0 + s * (3 * D - 2 * m0 - m1 + s * (m0 + m1 - 2 * D))); }
  if (from === 0 && a.air) for (const [t0, t1, H] of a.air) if (t > t0 && t < t1) { const u = (t - t0) / (t1 - t0); out[A.J] = 4 * H * u * (1 - u); }
  return out;
}
