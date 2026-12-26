// ---------------------------------------------------------------------------
// "Machi" (waiting): the music of the title, 40 long beats a minute. No stem: a score that is played note by note from eight single tones (five strings of a koto, three breaths of a bamboo flute: k50 .. f80 in music.js; no tone is moved by more than three steps of the piano), the wooden block and one tooth of his clockwork. No THREE, no Web Audio: works in node too.
//   The tune is the one that drops in the gorge (HOOK in music.js), at a quarter of its speed. It is written in steps of the scale, so every place plays it in its own key (SPACE[..].key in mixer.js): bright in spring, folk by the river, dark between the gates, wistful in the snow.
//   Nothing is a loop: PROG is the programme (17 verses, 200 bars, 5 minutes), every place opens it at another verse, and time, strength and the left hand are a little different every time.
// piece = new Waiting(rnd)     open(key, bar, first, glint)  a new programme from bar `bar` of the clock on, `first` = number of the verse     bar(b) -> notes of bar b (call it once for every bar, in order; a skipped bar is simply not played):
//   { n: name of the buffer, rate, at: seconds after the bar line, gain, pan, len: seconds until it is stopped (0: it rings out), from: rate to slide up or down from (0: none), skip: seconds of the attack that are left out (tied notes), sink: the breath runs out over the second half, bend: 0 | 'yuri' slow vibrato | 'oshi' the string is pressed one step up and let go }
// ---------------------------------------------------------------------------
import { BAR, BEAT, KEY } from './music.js';
const KO = [50, 57, 64, 71, 78], FU = [70, 75, 80], near = (l, m) => l.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a));
// step d of the scale -> midi. 0 = D5, five steps to the octave
export const midi = (key, d) => { const s = KEY[key].map(n => (n + 10) % 12).sort((a, b) => a - b), o = Math.floor(d / 5); return 74 + 12 * o + s[d - 5 * o]; };
// [beat, step]: the first four bars of the hook, one beat here is a sixteenth there
const TUNE = [[0, 0], [3, 1], [6, 3], [12, 2], [16, 2], [22, 1], [24, 0], [28, -1], [32, -1], [35, 0], [38, -2], [44, -1], [48, 0]], ROOT = [-10, -8, -7, -10], FIFTH = [-7, -5, -5, -7];
// what the flute answers: phrases of one breath [beat, length, step]
const BREATH = [[[[0, 5, -2], [5, 2, -1], [7, 8, 0]], [[18, 5, 1], [23, 2, 2], [25, 8, 3]], [[36, 4, 2], [40, 3, 1], [43, 9, 0]], [[56, 7, -2]]],
  [[[0, 7, 0], [7, 2, 1], [9, 6, 0]], [[18, 4, -1], [22, 3, -2], [25, 8, -1]], [[36, 6, 0], [42, 2, 2], [44, 8, 1]], [[56, 7, 0]]],
  [[[2, 8, 3]], [[13, 3, 2], [16, 3, 1], [19, 8, 0]], [[31, 4, -1], [35, 3, 0], [38, 8, -2]], [[52, 9, 0]]]];
const WAVES = [[-10, -7, -5, -3, -2, 0], [-8, -5, -3, -2, 0, 2], [-7, -5, -3, -2, 0, 1], [-10, -7, -5, -2, 0, 3]], WALK = [[-5, -3, -2, -5, -3, -1, -5, -2, -3, -5, -7, -10], [-5, -2, 0, -5, -2, -3, -5, -3, -2, 0, -2, -5], [-3, -2, 0, -3, -2, 1, -3, 0, -2, -3, -5, -7]];
const VERSE = {
  // the koto alone | the flute has the tune, the koto only carries it | an octave lower, and every long tone is answered from above
  tune(p, v) { TUNE.forEach(([b, d], i) => { const long = (TUNE[i + 1]?.[0] ?? 60) - b, bend = long > 5 ? 'yuri' : b === 22 ? 'oshi' : 0; if (v === 1) p.blow(b, long > 11 ? 9 : long - (i % 4 === 3 ? .4 : 0), d, .9, i % 4 && i < 12, i > 11 || i % 4 === 3); else { p.pluck(b, d - (v === 2 ? 5 : 0), long > 3 ? .95 : .8, { bend }); if (v === 2 && long > 3) p.pluck(b + 2, d, .3); } }); p.left(4, v === 1 ? 1.2 : 1); if (v === 1) for (const b of [13.5, 29.5, 45.5]) p.run(b, [-5, -3, -2], .42); p.clock(16); return 16; },
  // long breaths, and in the silence after each of them three strings
  answer(p, v) { BREATH[v].forEach((l, k) => { l.forEach(([b, n, d], i) => p.blow(b, n, d, n > 5 ? 1 : .85, i, i === l.length - 1)); const [b, n, d] = l[l.length - 1]; p.run(b + n + .6, k & 1 ? [d, d - 2, d - 3] : [d - 5, d - 3, d - 2], .5); }); p.left(4, .9); p.clock(16); return 16; },
  // waves over all the strings, one tone stays
  ripple(p, v) { WAVES.forEach((w, k) => { const down = v === 1 || v === 2 && k & 1, l = down ? [...w].reverse() : w; l.forEach((d, i) => p.pluck(k * 12 + i * .62 - i * i * .02, d, down ? .7 - .07 * i : .36 + .08 * i)); p.pluck(k * 12 + 6.5, w[5] - (v ? 2 : 1), .5); p.pluck(k * 12 + 8, w[4] - (down ? 0 : 2), .5, { bend: 'yuri' }); }); return 12; },
  // the clockwork comes forward: short dry strings, the wooden block, all his teeth. He dreams of running
  clock(p, v) { const T = [0, 3, 6, 8, 11, 14, 16, 19, 22, 24, 26, 28]; T.forEach((b, i) => p.pluck(b, WALK[v][i], i > 10 ? .8 : i % 3 ? .55 : .75, { len: i > 10 ? 0 : .42 })); for (let b = 0; b < 28; b++) { p.tooth(b, b % 4 ? b & 1 ? .4 : .6 : 1); if ([2, 5, 7].includes(b % 8)) p.wood(b, b % 8 === 7 ? 1 : .6, b % 16 === 7 ? 1 : 0); } for (let i = 0; i < 7; i++) p.tooth(28.5 + i * .25 + i * i * .03, .7 - .08 * i); return 8; },
  // two kotos, one behind the other, and the flute has the last word
  canon(p, v) { TUNE.forEach(([b, d], i) => { const long = (TUNE[i + 1]?.[0] ?? 60) - b; p.pluck(b, d, long > 3 ? .85 : .7, { bend: long > 5 ? 'yuri' : 0, pan: .4 }); p.pluck(b + (v ? 1.5 : 2), d - 5, .46, { pan: -.5 }); }); for (const [b, n, d, t] of v ? [[41, 3, -2], [44, 5, -1, 1], [49, 10, 0, 1]] : [[52, 3, 1], [55, 7, 0, 1]]) p.blow(b, n, d, .75, t, n > 5); p.left(4, .8); p.clock(16); return 16; },
  // nothing: one low string, and the clock that loses its breath and finds it again
  rest(p) { p.pluck(0, -10, .75); p.pluck(.12, -5, .4); [2, 4, 6.3, 9, 12.2].forEach((b, i) => p.tooth(b, .9 - .1 * i)); return 4; },
};
export const PROG = [['tune', 0], ['answer', 0], ['ripple', 0], ['clock', 0], ['canon', 0], ['rest'], ['answer', 1], ['tune', 1], ['clock', 1], ['ripple', 1], ['rest'], ['tune', 2], ['ripple', 2], ['answer', 2], ['clock', 2], ['canon', 1], ['rest']];
export class Waiting {
  constructor(rnd = Math.random) { this.rnd = rnd; this.open('yo', 0); }
  open(key, bar, first = 0, glint = 0) { this.key = key; this.at = bar; this.end = bar; this.next = first; this.glint = glint; this.l = []; }
  bar(b) {
    if (b < this.at) return []; while (b >= this.end) { const [n, v = 0] = PROG[this.next++ % PROG.length]; this.at = this.end; this.l = []; this.name = n; this.last = 0; this.end += VERSE[n](this, v); }
    const x = (b - this.at) * 4; return this.l.filter(q => q.b >= x && q.b < x + 4).map(q => ({ ...q, at: (q.b - x) * BEAT + q.late }));
  }
  _add(b, o) { this.l.push({ len: 0, from: 0, skip: 0, bend: 0, pan: 0, ...o, b, late: .012 * this.rnd(), gain: o.gain * (.92 + .16 * this.rnd()) }); }
  pluck(b, d, v, o) { const m = midi(this.key, d), k = near(KO, m); this._add(b, { n: 'k' + k, rate: 2 ** ((m - k) / 12), gain: .53 * v, pan: d * .045 + .12, ...o }); if (this.glint && d > 0) this._add(b, { n: 'touch', rate: 2 ** ((m - 86) / 12), gain: this.glint * v, pan: -.3 }); }
  // tied: the same breath goes on, the pitch slides over from the tone before. last: end of a phrase
  blow(b, beats, d, v, tied, last) { const m = midi(this.key, d), k = near(FU, m), r = 2 ** ((m - k) / 12), from = tied && this.last ? 2 ** ((this.last - k) / 12) : 0; this._add(b, { n: 'f' + k, rate: r, gain: .34 * v, pan: -.22, len: beats * BEAT - (tied ? 0 : .02), from: Math.max(.7, from) * +!!from, skip: from ? .16 : 0, sink: last && beats > 4 }); this.last = m; }
  left(n, v) { for (let k = 0; k < n; k++) { this.pluck(k * 16, ROOT[k], .62 * v); if (this.rnd() > .12) this.pluck(k * 16 + 8, FIFTH[k], .34 * v); if (this.rnd() > .3) this.pluck(k * 16 + 10, FIFTH[k] + 2, .26 * v); } }
  run(b, l, v) { l.forEach((d, i) => this.pluck(b + i * .8, d, v * (1 - .1 * i), { bend: i === l.length - 1 ? 'yuri' : 0 })); }
  clock(bars) { for (let b = 0; b < bars; b++) { this.tooth(b * 4 + 2, b & 1 ? .55 : .8, b & 1); if (b % 8 === 7) for (let i = 0; i < 4; i++) this.tooth(b * 4 + 3 + i * .22, .5 - .1 * i); } }
  tooth(b, v, low = 0) { this._add(b, { n: 'dTick', rate: low ? .82 : 1, gain: .14 * v, pan: .34 }); }
  wood(b, v, low) { this._add(b, { n: 'moku', rate: low ? .749 : 1, gain: .17 * v, pan: -.36 }); }
}
export const BARS_OF = PROG.map(([n, v = 0]) => { const p = new Waiting(() => .5); return VERSE[n](p, v); });
