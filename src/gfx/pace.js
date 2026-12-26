// The pace of the picture: how fast the display is, even steps for the clock of the game, how long the graphics card takes for a frame, and how much of the picture it can draw in one beat.

// Refresh period of the display in seconds, measured while the page is idle (0 = could not tell). 30 Hz displays and battery savers exist, and they look exactly like a slow graphics card later on.
export function refreshPeriod(ms = 260, raf = f => requestAnimationFrame(f)) {
  return new Promise(res => { const d = []; let last = 0, t0 = 0, end = false; const fin = () => { if (end) return; end = true; res(periodOf(d)); }; const f = t => { if (end) return; if (last) d.push((t - last) / 1000); else t0 = t; last = t; if (d.length >= 24 || (t - t0 > ms && d.length >= 6)) fin(); else raf(f); }; raf(f); setTimeout(fin, ms * 3); });
}
// Safari gives times in whole milliseconds (16, 17, 17, 16 ..): a beat close to a rate that displays really have is that rate
const RATES = [24, 30, 40, 48, 50, 60, 72, 75, 80, 90, 100, 120, 144, 165, 240, 360];
export const snap = p => { let r = 0; for (const x of RATES) if (Math.abs(p * x - 1) < Math.abs(p * r - 1)) r = x; return Math.abs(p * r - 1) < .025 ? 1 / r : p; };
// the shortest beat that shows up regularly; a slow one is only believed if nearly all frames agree on it
export function periodOf(d) {
  if (d.length < 5) return 0; const s = [...d].sort((a, b) => a - b), q = s[s.length >> 2], near = s.filter(x => Math.abs(x - q) < q * .12 + .0005), p = near.reduce((a, x) => a + x, 0) / near.length; if (p > 1 / 24 || p < 1 / 400) return 0; return p > 1 / 55 && near.length / s.length < .75 ? 0 : snap(p);
}

// Even steps for the game. The time between two callbacks is a poor clock: Safari cuts it to whole milliseconds and calls a few milliseconds late when the page was busy, but the pictures change with the display, beat by beat.
// So the game goes on by whole beats: how many have passed follows from the sum of all times (a call that comes 8 ms late is followed by one that comes 8 ms early: one beat each), and what is left over is paid back slowly, so
// the game never drifts away from the real time. A beat that fits no longer (30 -> 60 at the first touch) is dropped at once: until six frames agree on a new one the plain time counts, never a wrong speed
const PAY = .03;
export class Clock {
  constructor(period = 0) { this.beat = period; this.debt = 0; this.last = new Float32Array(6); this.srt = new Float32Array(6); this.n = 0; this.off = 0; this.was = 1; }
  step(dt) {
    this.last[this.n++ % 6] = dt; if (this.n >= 6) this._listen(); const b = this.beat; if (!b) return dt;
    const a = this.debt + dt, n = Math.max(1, Math.floor(a / b + .3)), w = this.was; this.was = n; if (a < b * (b > .02 ? .75 : .5)) return dt;      // too early for a beat
    if (n > 3 && n > w * 2) { this.debt = 0; return 2 * b; }      // one long stop (a notification, 130 ms): he stands still that long and goes on where he was, he does not leap two metres. Slow frames in a row do count
    const e = Math.max(-b, Math.min(b, a - n * b)), p = e * PAY; this.debt = e - p; return n * b + p;
  }
  _listen() {
    const s = this.srt; s.set(this.last); s.sort(); const m = (s[1] + s[2] + s[3] + s[4]) / 4, r = this.beat ? m / this.beat : 0, k = Math.max(1, Math.round(r)); if (r && Math.abs(m - k * this.beat) < Math.max(.07 * k * this.beat, .0012)) { this.off = 0; return; }
    if (s[4] - s[1] < m * .12 + .0011) { this.beat = snap(m); this.debt = 0; this.off = 0; } else if (++this.off > 12) { this.beat = 0; this.debt = 0; }      // no beat at all (a display that waits for the picture): plain time
  }
}

// How long does the card take for a real frame? A fence behind its last command, looked at from extra tasks until it is done. Safari shows a change only from one task to the next, with a clock of whole milliseconds, and each look is a
// question to another process: so only a few frames per second are watched (AutoScale.look), and AutoScale takes the middle of several. No timers in here: a battery saver makes them 30 ms coarse.
// Always two frames one after the other: a card that is behind has the first one still in its hands when the second arrives. The end of the first tells when it was free, only the second one counts.
// from: middle of the time in which the page gave its commands; the card starts somewhere in there. fn(seconds, tag)
export class Fences {
  constructor(gl, fn) { this.gl = gl; this.fn = fn; this.q = [{ sync: null }, { sync: null }]; this.n = 0; this.done = 0; this.last = -9; const ch = new MessageChannel(); this.port = ch.port2; ch.port1.onmessage = () => this._see(); }
  watch(frame, from, tag) {
    const gl = this.gl, e = this.q[this.n]; if (this.n > 1) return false; const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return false; gl.flush(); e.sync = s; e.frame = frame; e.from = from; e.at = performance.now(); e.tag = tag; if (++this.n === 1) this.port.postMessage(0); return true;
  }
  // the same for one frame that nobody has to be in time for: resolves when it is done
  wait(frame, from, tag) { return new Promise(r => { if (!this.watch(frame, from, tag)) return r(); this.empty = r; }); }
  _see() {
    const gl = this.gl, q = this.q; while (this.n) {
      const e = q[0], done = gl.getSyncParameter(e.sync, gl.SYNC_STATUS) === gl.SIGNALED, now = performance.now(); if (!done && now - e.at < 1500 && !gl.isContextLost()) { this.port.postMessage(0); return; }
      gl.deleteSync(e.sync); e.sync = null; q[0] = q[1]; q[1] = e; this.n--; const second = this.last === e.frame - 1, start = second ? Math.max(e.from, this.done) : e.from; this.last = e.frame; this.done = now; if (second) this.fn((now - start) / 1000, e.tag); }
    const f = this.empty; this.empty = null; f?.();
  }
}

// Finds the picture that the card can draw in one beat of the display. main.js calls tick(dt, js) once per drawn frame (js: seconds of the processor) and took() with what a fence has measured; `run` says that he is running.
//   beat    three of them (mode): 0 the full beat of a fast display (90 Hz and up; up to 165 Hz: every one, 240 Hz: every second), worth it as long as the picture keeps SOFT of its size; 1 the longest that is still 58 fps or better;
//           2 half of that: an even 30 looks better than an uneven 45. `div` = beats of the display per frame, main.js lets the callbacks in between go
//   cost    seconds the card needs for the full picture without savings, worked out from the measured frames: at size s it takes FIX + (1 - FIX) s2 of it (shadows, vertices and the canvas do not get cheaper), with savings `save[lite]`,
//           which is corrected as soon as both sides of such a step have been measured. `high`: what is not exceeded nine tenths of the time while he runs (places differ by a third); a busy moment of the phone does not count, only what is measured while the frames are on time
//   _plan   cost, processor -> mode, lite, size: the first in the order of what looks best that needs no more than GO of its beat. ONE step to where it fits, up and down, instead of many small ones
//   down    only when frames are really late, twice in a row, and only if card or processor are the reason: a hiccup (notification, garbage, new targets) is long, but the measured frames around it are not.
//           Behind the title and the end sheet also before it gets late, if the last run had late frames (a phone gets warm)
//   up      behind the title, during the count-in and the end sheet after a second, in a run after RUN_UP seconds without a late frame and only if it is worth it. A step up that proves too much is a ceiling for a while, longer each time
//   30 fps  a frame of another site is held at 30 fps until the first touch, a battery saver holds every page there. Neither says anything about the card: its own time does. Until the first touch the picture is kept at what would do for 60;
//           if nothing gets faster after it, 30 is the beat, and the picture gets the time of two
//   ragged  one frame in fifteen misses its beat although the middle is fine (one in fifty, if the card is nearly full) -> 6 % less, three times at most, and only if the card has something to do with it. No help: picture back, a minute of peace
//   blind   no fence ever comes back: the time between frames has to do, with careful tries of 8 % upwards, as before
const SOFT = .8, FIX = .2, GO = .8, BUSY = .9, RUN_UP = 8, SAVE = [1, .8, .55], LESS = .8;      // LESS: what is left of the processor's work without the second scene renders
export class AutoScale {
  constructor(ctx, { min = .5, max = 1, period = 0, cost = 0, hand = false, low = false } = {}) {
    this.ctx = ctx; this.min = min; this.max = max; this.hand = hand; this.best = period || 1 / 60; ctx.dynScale ??= 1; this.buf = new Float32Array(12); this.five = this.buf.subarray(0, 5); this.six = this.buf.subarray(0, 6); this.n = 0; this.sum = 0; this.fps = 0;
    this.got = new Float32Array(5); this.srt = new Float32Array(5); this.gen = 0; this.save = [...SAVE]; this.high = 0; this.next = 0; this.trouble = false; this.runs = this.lost = 0; this.known = false; this.age = 0; this.told = false; this.bad = 0; this.small = 0; this.running = false; this.touched = false;
    this.cpu = 0; this.wish = 4; this.ceil = 9; this.ceilT = 0; this.hold = hand ? 120 : 15; this.peace = 0; this.rag = 0; this.ragAt = 1; this._newBeat(); this._fresh();
    this.sure = low; this._start(cost);
  }
  _start(cost) { this.high = cost; if (!cost) return; const c = this.ctx; this._plan(cost, GO); this.mode = this.pm; c.pipeline.lite = this.pl; c.dynScale = Math.min(this.max, Math.max(this.min, this.ps)); }      // the cost is known from another time or window: start there
  _div(m) { const f = Math.max(1, Math.floor(1 / 115 / this.best + .02)), s = Math.max(1, Math.floor(1 / 58 / this.best + .02)); return m === 0 ? f : m === 1 || s * this.best > 1 / 45 ? s : s * 2; }
  get div() { return this._div(this.mode); } get goal() { return this.best * this.div; }
  // seconds of the card for the full picture of this tier, as far as measured (0: not yet)
  get cost() { return this.gn < 3 ? this.high : this._load() / this._part(this.ctx.dynScale, this.ctx.pipeline.lite); }
  _part(s, l) { return this.save[l] * (FIX + (1 - FIX) * s * s); }
  _newBeat() { this.mode = this._div(0) < this._div(1) ? 0 : 1; this.sure = false; this.woke = 0; this.same = 0; }
  _fresh() { this.gen++; this.gn = 0; this.seen = 0; this.n = 0; this.sum = 0; this.late = 0; this.calm = 0; this.miss = 0; this.few = 0; this.long = 0; this.wait = 6; }
  // --- what is measured
  get blind() { return !this.known && this.age > 1.2; }
  look() { return this.ctx.pipeline.growing ? false : this.gn < 5 || this.late ? this.long > 0 || this.sum > .3 || this.seen % 4 < 2 : this.seen % 20 < 2; }      // watch this frame? In pairs (Fences), often after a change and when something is wrong, else three times a second
  took(sec, gen = this.gen) { if (gen !== this.gen) return; this.known = true; this.got[this.gn++ % 5] = sec; if (this.gn < 3) return; const c = this.cost; if (this.gn === 5) this._learn(c);
    if (this.running && !this.late && this.age > this.next) { this.next = this.age + .22; this.high = this.high ? this.high * (c > this.high ? 1.03 : .9967) : c * 1.1; } }
  _load() { const k = Math.min(this.gn, 5), s = this.srt; s.fill(9); for (let i = 0; i < k; i++) s[i] = this.got[i]; s.sort(); return k < 5 ? s[k >> 1] : (s[1] + s[2] + s[3]) / 3; }
  // what does a step of lite really save on this card? Known once both sides have been measured
  _learn(c) { const w = this.was; this.was = null; const l = this.ctx.pipeline.lite; if (!w || w.lite === l) return; const a = Math.max(l, w.lite), b = Math.min(l, w.lite), k = l > w.lite ? c / w.cost : w.cost / c; this.save[a] = Math.min(this.save[b] * .97, Math.max(this.save[b] * .4, this.save[a] * k)); }
  // --- what the page says
  wake() { this.touched = true; this.woke = 0; this.clear(); }                                       // the first touch or key: an embedded page is held back no longer
  clear() { this.n = 0; this.sum = 0; this.long = 0; this.wait = Math.max(this.wait, 2); }              // the clock stood still for a reason
  moved(min = this.min, cost = 0) { this.min = min; this.ceil = 9; this.was = null; this._start(cost); this._fresh(); }      // another window: every target is new anyway
  set run(v) { if (v === this.running) return; this.running = v; if (v) this.runs = this.lost = 0; else if (this.runs > 300) { this.trouble = this.lost > this.runs * .01; if (this.high && this.runs * this.goal > 12) this.onProved?.(this.high); } this.calm = Math.min(this.calm, v ? 0 : .5); if (!v && this.best > 1 / 45 && this.age - (this.askAt || 0) > 60) { this.askAt = this.age; this.sure = false; this.woke = 0; } }      // behind the end sheet: is a slow display still slow?
  get run() { return this.running; }
  // behind the loading screen: measured by the first frames, before anybody sees one. What an earlier visit has proved in whole runs counts more
  begin() { if (this.gn > 2) { if (!this.high) this.high = this.cost; this._plan(this.high, GO); this._go(this.pm, this.pl, this.ps); } this.n = 0; }
  // the picture stands still (pause): now a change costs nothing
  settle() { if (this.known) this._up(true); }

  // the time the card may have in mode m
  _aim(m) { const g = this.best * this._div(m); return g > 1 / 45 && !this.sure ? 1.15 / 60 : g; }
  _plan(c, room, from = 0) {
    const l0 = this.ctx.pipeline.lite, cpu = this.cpu / (l0 ? LESS : 1), top = Math.min(this.max, this.ceilT > 0 ? this.ceil : 9), half = this._div(2) > this._div(1) ? 2 : 1;
    for (let m = Math.max(from, this._div(0) < this._div(1) ? 0 : 1); m <= half; m++) for (let l = 0; l < (m ? 3 : 1); l++) {
      const g = this._aim(m), a = (g * (m ? room : room + .12) / (c * this.save[l]) - FIX) / (1 - FIX), s = a > 0 ? Math.sqrt(a) : 0, low = m ? this.min : SOFT; if (cpu * (l ? LESS : 1) > this.best * this._div(m) * .92 || (s < low * .95 && !(m && (c * this._part(low, l) < g * BUSY || (this.ctx.dynScale > low * 1.08 && c * this.save[l] * low * low < g * room))))) continue;      // (the smallest size is tried before an effect goes, if it could do in the best case)
      this.pm = m; this.pl = l; this.ps = Math.max(low, Math.min(top, s)); return true; }
    this.pm = half; this.pl = 2; this.ps = this.min; return false;
  }
  // everything goes through here. Returns false if nothing changes
  _go(m, l, s) {
    const c = this.ctx, P = c.pipeline; s = Math.min(this.max, Math.max(this.min, s)); if (Math.abs(s - c.dynScale) < .012 && l === P.lite && m === this.mode) return false;
    this.was = this.gn > 2 ? { cost: this.cost, lite: P.lite } : null; this.from = { m: this.mode, l: P.lite, s: c.dynScale, at: this.age }; this.mode = m; const same = P.lite === l && c.dynScale === s; P.lite = l; c.dynScale = s; if (!same) c.resize(); this._fresh(); return true;
  }

  tick(dt, js = 0) {
    this.age += Math.min(dt, .5); this.seen++; this.cpu += this.cpu ? (Math.min(js, this.cpu * 1.5 + .001) - this.cpu) * .06 : js; if (this.ceilT > 0) this.ceilT -= dt; if (this.peace > 0) this.peace -= dt;
    // frames over .2 s: one or two are a tab switch or a hiccup. If the card itself says that it takes that long there is no time for statistics
    if (dt > .2) { this.fps = Math.round(1 / dt); if (++this.long < 3 && !(this.gn > 2 && this._load() > .15)) return; if ((this.known && this.gn < 3 && this.long < 7)) return; const slow = this.gn > 2 ? this._load() > .1 : this.long > (this.known ? 7 : 2); this.long = 0; if (!slow) return; if (this.gn > 2) this._down(); else if (!this._go(this._div(2) > this._div(1) ? 2 : 1, 2, this.min)) this._worse(.6); return; } this.long = 0;
    if (this.ctx.pipeline.growing) this.wait = Math.max(this.wait, 3); if (this.wait > 0) { this.wait--; return; }      // the new picture is still being made, one target per frame
    this.buf[this.n++] = dt; this.sum += dt; const miss = dt > this.goal * 1.5 + .001 ? 1 : 0; this.miss += (miss - this.miss) / 90; this.few += (miss - this.few) / 240; this.runs++; this.lost += miss; if (this.n < 12 && !(this.n >= 5 && this.sum > .55)) return; const n = this.n, sum = this.sum; this.n = 0; this.sum = 0; this._judge(n < 6 ? this.five : n < 12 ? this.six : this.buf, sum, n);
  }
  _judge(b, span, n) {
    b.sort(); const m = b.length, med = b[m >> 1], first = b[m >> 2]; let mean = 0, q = 0, k = 0, i = 0; for (; i < m; i++) { mean += Math.min(b[i], med * 2.2) / m; if (Math.abs(b[i] - first) < first * .14 + .0005) { q += b[i]; k++; } } q /= k; this.fps = Math.round(n / span);      // cut: one frame of 185 ms among eleven good ones is no slow card
    // frames come faster than this display should be able to: it was held back when it was measured. Clearly faster (30 -> 60, 60 -> 90) shows at once, 60 -> 75 only over a while: whole milliseconds and late calls make 7 and 9 out of 8.3
    this.fast = span / n < this.goal * .92 ? (this.fast || 0) + 1 : 0; if (q < this.goal * .7 || this.fast > 3) { if (this.fast > 3) q = span / n; this.best = snap(Math.max(1 / 360, q / this.div)); this._newBeat(); this._fresh(); return; }
    const goal = this.goal, t = Math.max(med, mean * .92), G = this.gn > 2 ? this._load() : 0, even = b[m * 3 >> 2] - b[m * 5 >> 5] < med * .12, P = this.ctx.pipeline, s = this.ctx.dynScale;
    if (goal > 1 / 45 && !this.sure && this.touched) { this.woke += span; if (this.woke > .7 && (G ? G < 1.2 / 60 || (s <= this.min && P.lite > 1) : this.blind)) this.sure = true; }
    this.small = !this.hand && s < .64 && !P.lite && this.mode ? this.small + span : 0; if (this.small > 25) this._worse(11);      // half a minute at two thirds of the size: the tier below looks better at its full size. A phone has a floor of its own and stays
    if (this.mode === 2 && this.age < 150) { this.half = (this.half || 0) + span; if (this.half > 45) this._worse(11); }                    // and an even 30 from the start is no phone that got warm

    if (t > goal * 1.22) {
      this.calm = 0; this.late++; const f = this.from;
      if (even && med > goal * 1.4 && G && G < goal * BUSY && this.cpu < goal * BUSY) { if (++this.same > 2) { this.best = snap(med / this.div); this._newBeat(); this.sure = true; this._fresh(); } return; } this.same = 0;      // card and processor are done long before: the display has become slower (battery saver)
      if (!G && !this.blind) { if (this.late < 7) return; } else if (this.late < 2 && !(G > goal * 3 && n < 12)) return;
      if (this.blind) { this._grope(t, med, even); return; } if (G > goal * BUSY || this.cpu > goal * BUSY || !G) { if (!G) this.got.fill(t), this.gn = 3; if (f && this.age - f.at < 10 && (f.m > this.mode || f.l > P.lite || f.s < s - .01)) this._cap(f); this._down(span); return; }
      // late, but neither of the two is over its time. One after the other they may be; otherwise it is none of our business
      if (this.late > 9 && this.peace <= 0) { this.peace = 60; if (G + this.cpu > goal * .92 && s > this.min + .02) this._go(this.mode, P.lite, s * .88); }
      return;
    }
    if (t > goal * 1.1) return; this.late = 0; this.same = 0; this.calm += span; this.bad = 0;
    // ragged
    if ((this.miss > .066 || (this.few > .02 && G > goal * .76)) && this.calm > 2.5 && this.peace <= 0) { const low = this.mode ? this.min * 1.02 : SOFT; if (G && G < goal * .62) { this.peace = 20; return; } if (!this.rag) this.ragAt = s; if (this.rag < 3 && s * .94 > low) { this.rag++; this.ceil = s * .94; this.ceilT = 60; this._go(this.mode, P.lite, s * .94); } else if (G > goal * .76 && (P.lite < 2 || this.mode < 2)) this._down(span); else { this.peace = 60; this.rag = 0; this.ceilT = 0; this.miss = 0; this._go(this.mode, P.lite, this.ragAt); } return; }
    if (this.rag && this.calm > 8) this.rag = 0;
    if (this.known) this._up(false, G); if (!this.running && this.calm > this.wish && s < this.max) this._try(G);
  }
  _cap(f) { this.ceil = f.m > this.mode ? 9 : Math.max(f.s, this.min); this.ceilT = this.hold; this.hold = Math.min(600, this.hold * 2); if (f.m > this.mode) this.wish = Math.min(64, this.wish * 2); }      // the last step up was too much
  _down(span = .5) {
    const P = this.ctx.pipeline, s = this.ctx.dynScale, c = this.cost; const fits = this._plan(c, GO);
    if (this.pm < this.mode || (this.pm === this.mode && (this.pl < P.lite || (this.pl === P.lite && this.ps > s * .97)))) {      // it should fit already, and does not: a little less than now
      if (s * .94 >= (this.mode ? this.min : SOFT)) { this.pm = this.mode; this.pl = P.lite; this.ps = s * .94; } else if (!this.mode || P.lite > 1) this._plan(c, GO, this.mode + 1); else { this.pm = this.mode; this.pl = P.lite + 1; this.ps = s; } }
    if (!this._go(this.pm, this.pl, this.ps) && !fits) this._worse(span);
  }
  // is there something better that fits, by what has been measured? now: at once (nobody is looking)
  _up(now, G = this.gn > 2 ? this._load() : 0) {
    if (this.gn < 3 || (this.goal > 1 / 45 && this.touched && !this.sure)) return; const P = this.ctx.pipeline, s = this.ctx.dynScale, run = this.running && !now, c = Math.max(this.cost, this.high); this._plan(c, GO * .97); const m = this.pm, l = this.pl, up = m < this.mode || (m === this.mode && (l < P.lite || (l === P.lite && this.ps > s * (run ? 1.12 : 1.06))));
    if (up) { if (now || this.calm > (m < this.mode ? this.wish : run ? RUN_UP : .9)) this._go(m, l, this.ps); return; }
    // before it gets late: only where it does not show, and only with a reason: the last run had late frames, or the page is held at 30 and nobody can see yet what will be late at 60
    if (!run && this.mode && (now || this.calm > .9) && (this.trouble || (this.goal > 1 / 45 && !this.sure)) && Math.max(G, c * this._part(s, P.lite)) > this._aim(this.mode) * .95 && (m > this.mode || l > P.lite || this.ps < s * .97)) this._go(m, l, this.ps);
  }
  // on time, nothing measured that promises more: 8 % more as a try. The fence tells at most, not exactly: a card with little to do runs at a lower clock, above all in a phone (there only back to the normal size this way, above it only what is measured counts)
  _try(G) {
    const P = this.ctx.pipeline, s = this.ctx.dynScale; if ((G && (this.hand ? s > .99 || G > this.goal * .95 : G > this.goal * .86)) || (!G && !this.blind) || (this.goal > 1 / 45 && !this.sure && G > 1 / 60)) return; if (this.blind && (P.lite || this.mode > 1)) { this._go(Math.min(this.mode, 1), Math.max(0, P.lite - 1), s); this.wish = Math.min(64, this.wish * 2); return; } if (this.ceilT > 0 && s * 1.08 > this.ceil + .02) return; if (this._go(this.mode, P.lite, s * 1.08)) this.wish = Math.min(64, this.wish * 1.5);
  }
  // blind: the size that should fit by the time between frames. No faster with it? Then it is not the card
  _grope(t, med, even) {
    const P = this.ctx.pipeline, s = this.ctx.dynScale, g = this.goal, f = this.from; if (this.peace > 0) return; if (f && f.s < s && this.age - f.at < 6) { this._cap(f); this._go(this.mode, P.lite, f.s); return; }
    if (this.full && t > this.full * .93) { this.full = 0; if (even) { this.best = snap(med / this.div); this._newBeat(); this.sure = true; } else this.peace = 30; this._go(this.mode, 0, 1); return; } if (s > .99) this.full = t; else this.full = 0;
    if (!this.mode && s < 1) { this._go(1, 0, 1); return; } if (s > this.min + .01) this._go(this.mode, P.lite, s * Math.min(.94, Math.max(.6, Math.sqrt(g / t) * .98))); else if (P.lite < 2) this._go(this.mode, P.lite + 1, s); else this._worse(1);
  }
  _worse(sec) { this.bad += sec; if (this.bad > 10 && !this.told) { this.told = true; this.ctx.onTooHeavy?.(); } }      // nothing left to switch off
}

// What a card has proved for a tier and a window (seconds for the full picture, as it was nine tenths of the time while he ran), kept for the next visit: proved(key) reads, proved(key, seconds) writes. Eight windows, two months. Where storage is blocked the game finds it again by itself
export function proved(key, sec = 0) {
  try { const L = (JSON.parse(localStorage.getItem('rb-size')) || []).filter(e => Array.isArray(e) && e[1] > 1e-4 && e[1] < 1 && Date.now() - e[2] < 6e9), i = L.findIndex(e => e[0] === key), was = i < 0 ? 0 : L[i][1]; if (!sec) return was;
    if (i >= 0) L.splice(i, 1); L.unshift([key, +(was ? (was + sec) / 2 : sec).toFixed(5), Date.now()]); localStorage.setItem('rb-size', JSON.stringify(L.slice(0, 8))); return sec; } catch { return 0; }
}
