// ---------------------------------------------------------------------------
// Sound of the game: Web Audio at run time. The sounds themselves are worked out in one or two workers while the world is built (worker.js: music.js + sfx.js, 151 sounds, about 6 s of one core, 74 MB of buffers).
// Nobody has to wait for them: his steps, the coins, the clockwork and the big drum come first, the music starts with these, and every other part falls in on the beat as soon as it is ready.
//
// ctx.mods.audio
//   unlock()  from a touch or key (the first touch or key anywhere on the page does it by itself)     state('title'|'play'|'over')     pause(on)     toggleMute() -> muted     context, ready, debug()
//   update(dt, { S, zone, speed, playing, dead, bolt, step, beside })  every frame: arrangement by place, bar and step of the difficulty (GROW in mixer.js), beds, the riser before the gorge, boats, birds, bells, fireworks. On the title: zone = the place he stands in; when it changes, the air of the place and the key of the music change with it
//   coin(combo)       koban: climbs the scale of the place, two octaves in eleven coins
//   sfx(name, a, b)   nothing is ever missing: unknown names are silent
//       jump(high)  land(0..1)  slide()  lane(-1|1)  step(onWater, -1 left | 1 right)  bump()  near(type)  pass(type)  hit(n)  shield()  dead()  pickup('bolt'|'shield')      him. A step sounds after the roof he is on: boards, straw mats, copper, lacquer, snow; and after what he wears (runner.outfit): clogs knock high and low in turn, straw boots rustle, the wind bell on his box rings when he lands, the jaw of the lion claps
//       lap(n)      bell of the water gate, a tower of bells every fourth year; without n: a mark on the way (record, kilometre)
//       clap()  wooden clappers, for buttons (every button of #ui does it by itself)     stamp(delay s)  season seal (comes by itself when the season changes)     wind()  the spring is wound up (comes by itself at the start)
//       struck(gain)  a new block is struck in the mill     shell(pan, big, delay)  a firework bursts (comes by itself with every flash of mods.weather)     hyu(pan)  a shell climbs
//       buy()   something is bought: five koban on the counter, each softer than the one before, then the seal .3 s after the first     rewind()  he winds himself up once more in the middle of a run: his key three times, quickly and rising
//       groan() chain() furin(k) crow() warbler() toll() joya()  things of the world          danger(on)  the next hit cannot be paid: only his clockwork and a low drum keep their level
//     machines that bring an obstacle (props_ev.js), pan -1 left .. 1 right:
//       warn(pan)      look out: two clappers and a whistle that climbs from A to D; the music steps back for .7 s
//       swing(pan)     bales on a crane begin their way: rope, the weight in the air (loudest after 1.1 s), rope         hammer(pan)    the stamp of the mill strikes: call it on the blow
//       grille(pan)    an iron grille runs down on its ratchet and is shut .62 s later                                  chain(pan)     the chain between two hulls snaps, the gangway is in the water .56 s later (without pan: a chain that only takes the strain)
//       snowfall(pan)  a slab slides off the beams and lies .8 s later                                                  dragon(pan)    the paper dragon dives, its head goes by after 1.05 s, always towards the middle
//       burst(kind)    a load bursts: 0 straw | 1 barrels | 2 chests | 3 paper and bamboo (umbrella) | 4 the top falls over | 5 a whole wall of barrels      touch(step)    a lantern is touched: bronze bowl, step 0, 1, 2 .. climbs the scale of the place
//     and beyond the year (props_far.js): ami yu (pan)  the net of fish, the ladle of gold: with swing()     ikari(pan)  the anchor lies down     glass(pan)  the crystal cracks and is in pieces .8 s later     kakon(pan)  the bamboo strikes the stone
//       hane(pan)  paper wings, before him after 1.05 s     unari(pan)  the train of kites, loudest after 1.2 s     star(pan)  a star falls and strikes 1.65 s later
//     what comes with the steps of the difficulty (tuning.js STEPS; props_move.js, props_block.js):
//       'step up'(n)   the difficulty rises to n: three strokes up the scale of the place, plectrum and small drums, the fourth with the fire bell and the big drum, 1.1 s. It starts on the next eighth of the music, ends higher from step to step (up to 5), and from 6 on a roll leads into it. A warning pushes it back
//       roll(pan, s)   the wedge is knocked out and a barrel rolls towards him: call it when it begins to move. s = seconds until they meet; without it audio looks for the barrel in the level (o.kind 'roll', the one that is just at the start of its run) and follows its true distance, and if there is none it takes 2.2 s. Ends by itself after the meeting, or with burst(1)
//       koma(pan)      a man-high top hums, leans over and glides across: call it when it leaves its place, loudest .5 s later                  kasa(pan)      a paper umbrella springs open: call it when the catch lets go, the blow comes after .13 s      'kasa hit'(pan)  he runs into it (the same sound as burst(3), with its place)
//     the title and its menu. k = how hard, 0..1 (1 when it is left out), pan -1..1. All of them are dry, soft and never twice quite the same; k also changes the colour. None is louder than a step of the run
//       'doll cloth' 'doll clack' 'doll tick' 'doll thump' 'doll creak' 'doll coin' 'doll dizzy' 'doll hello' (k, pan)     his noises: runner.cue(name, k) -> sfx('doll ' + name, k). Ticks may come as often as they like
//       'doll key'(k, pan)   one turn of his key: every further turn within 1.6 s sounds a step tighter
//       'tag'(k, pan)  a wooden tag of the menu: k .4 when it gets the focus, 1 when it is pressed     'open' 'close'  a board     'page'(k, pan)  a leaf of the book     'shut'  not open yet: dull wood     'seal'  the stamp     'news'  something has opened, three bowls and strings, D A D
//       'ripple'(k, pan)  a drop in the canal     'gust'(k, pan)  wind in leaves, petals, snow
//     A button of #ui whose handler plays one of the sounds of the menu does not get the clappers on top of it
//   gates             { s0, s1, step } the row of gates in the forest: he hears each of them go by over his head (set it to where they stand)
//   The three sliders of settings.js (music, sfx, amb) are read here at the start and at every change, nobody has to call anything: set('sfx', v) also plays a coin as an example, in a pause as well.
//   beat              beats since the first bar of the music that sounds now (160 a minute, 4 to the bar), or -1: lets hammers, lanterns, neon signs and dancers move in time
//
// How the music works: every stem is a loop; one clock (t0 = time of bar 0) for all. A place starts the stems it needs in step with that clock, or, if it is marked `fresh`, sets the clock back to bar 0 on the next beat.
// The drums of the next place come up from far away before he is there (FAR in mixer.js). At every bar line score() sets the levels that FORM (mixer.js) writes for this bar: solos, answers, breaks and builds; before a new section fill() plays a run on single drums, never twice the same.
// The title has no stems but the mouth organ: Waiting (title.js) writes its bars, and wait() plays them note by note about a second ahead, into a bus of their own (N.wait), so that a start in the middle of a phrase takes all of it away in a tenth of a second and the ratchet of the key leads into bar 0 of the run.
// The leap into the gorge: 3 s of riser timed by speed and distance, .42 s of silence, and bar 0 of the hook in the very frame in which he comes out into the light.
// ---------------------------------------------------------------------------
import { BAR, BEAT, BARS, KEY, RISE, ladder } from './music.js';
import { WIND, BEDS } from './sfx.js';
import { SPACE, REST, DRY, PAN, START, BOLT, BOLT_ADD, YEARS, FILL, CALL, FAR, RESTLESS, formOf, gainOf } from './mixer.js';
import { Waiting } from './title.js';
import { INDOOR, ZONES, HULL_PITCH } from '../config.js';
import { runSpeed, ROLL_K } from '../game/tuning.js';
import { gain as volume, on as changed } from '../game/settings.js';
import WORKER from 'worker:./worker.js';

const HUSH = .42, MUSIC = .8, OUT = .53;                                      // MUSIC: the music stays under the effects, OUT: about -16 LUFS for a run (both checked by tests/mix.mjs)
const SEASON = Object.fromEntries(ZONES.map(o => [o.id, o.season]));
const LADDER = Object.fromEntries(Object.keys(KEY).map(k => [k, ladder(k)])), NEED = ['duck', 'tokei', 'don'], WAIT = 'duck k71 k64 k57 k78 k50 f75 f70 f80'.split(' '), ROOF = ['wood', 'mat', 'copper', 'urushi', 'wood', 'wood'], PITCHK = [1, 1, 1, 1, .9, 1.08];
export default function build(ctx) {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC || (ctx.manual && !ctx.params?.has('sound'))) return {};      // frame by frame there is no sound, unless tools/promo.mjs brings a context that is stopped at every picture
  let ac = null, muted = false, paused = false, state = 'title', zone = 'spring', N = null, t0 = 0, musicOn = false, tension = 0, riser = null, now = 0, ready = false, years = 0, bolt = false, low = false, place = '', season = '', cutoff = 20000, entry = 0, bar0 = -1, runs = -1, first = false, hard = 1;      // hard: step of the difficulty
  const raw = new Map(), B = {}, on = new Map(), due = new Map();        // B: finished sounds   on: stem -> { s, g } that sounds now   due: single sounds of the place -> time
  try { muted = localStorage.getItem('hikyaku-mute') === '1'; } catch {} setTimeout(() => ctx.mods.ui?.mute?.(muted), 0);

  // --- synthesis off the main thread ------------------------------------------------------------------------------------------
  const got = (n, L, R, rate) => { raw.set(n, [L, R, rate]); if (ac) toBuffer(n); };
  function toBuffer(n) {
    let [L, R, rate] = raw.get(n), b; raw.delete(n);
    if (n === 'ir') { const q = rate / ac.sampleRate, M = Math.floor((L.length - 1) / q), at = x => { const o = new Float32Array(M); for (let i = 0; i < M; i++) { const p = i * q, k = p | 0, f = p - k; o[i] = (x[k] * (1 - f) + x[k + 1] * f) * q; } return o; }; L = at(L); R = at(R); rate = ac.sampleRate; }      // the only sound that has to have the rate of the device: the room
    try { b = ac.createBuffer(R ? 2 : 1, L.length, rate); } catch { const up = x => { const o = new Float32Array(x.length * 2); for (let i = 0; i < x.length; i++) { o[i * 2] = x[i]; o[i * 2 + 1] = (x[i] + x[(i + 1) % x.length]) / 2; } return o; }; L = up(L); R = R && up(R); b = ac.createBuffer(R ? 2 : 1, L.length, rate * 2); }      // old Safari knows no buffers below 22 kHz
    b.copyToChannel(L, 0); if (R) b.copyToChannel(R, 1); B[n] = b; if (n === 'ir') N.conv.buffer = b; if (!musicOn) begin(); else { if (BEDS.includes(n)) beds(place); if (levelOf(band(), n) && !on.has(n)) arrange(band(), nextBeat(), .05); }
  }
  const finished = () => { ready = true; };
  // No worker allowed: the main thread does it. What the start needs at once, the rest one by one while the title or the end panel is standing still, so that they never freeze a run
  let since = 0, fell = false; const rest = ms => new Promise(r => setTimeout(r, ms));
  async function fallback() { if (fell) return; fell = true; const { JOBS, SOON, renderJob, forget } = await import('./worker.js'); for (let i = 0; i < JOBS.length; i++) { while (i >= SOON && (state === 'play' || !window.RB?.bootMs || performance.now() - since < 2500)) await rest(300); renderJob(i, got); await rest(30); } forget(); finished(); }
  // Two workers where there are cores for it. Each one takes the next number from the list when it has done its last; what a worker cannot do is tried once more by the other
  try {
    const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })), crew = (navigator.hardwareConcurrency || 2) > 3 ? 2 : 1, again = []; let next = 0, total = 1e9, alive = 0;
    for (let c = 0; c < crew; c++) { const w = new Worker(url); let job = -1; alive++; const quit = () => { w.terminate(); if (--alive === 0) { URL.revokeObjectURL(url); if (next < total) fallback(); else finished(); } };
      w.onmessage = e => { if (typeof e.data === 'number') total = e.data; else got(...e.data); job = again.length ? again.pop() : next < total ? next++ : -1; if (job < 0) quit(); else w.postMessage(job); }; w.onerror = e => { e.preventDefault?.(); if (job >= 0 && alive > 1) again.push(job); quit(); }; }
  } catch { fallback(); }

  // --- graph ----------------------------------------------------------------------------------------------------------------------
  const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  function graph() {
    // last stage: nothing below 22 Hz (it only moves the cone), a limiter, and a soft ceiling, because the limiter of the browser adds gain of its own and lets the first 3 ms of a drum through
    const top = ac.createWaveShaper(), ceil = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 1.6, a = Math.abs(x); ceil[i] = Math.sign(x) * (a < .7 ? a : .7 + .18 * Math.tanh((a - .7) / .18)); } top.curve = ceil; top.connect(ac.destination);
    const lim = ac.createDynamicsCompressor(), hp = ac.createBiquadFilter(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = .003; lim.release.value = .16; lim.connect(G(1 / 1.6, top)); hp.type = 'highpass'; hp.frequency.value = 22; const air = ac.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 6500; air.gain.value = 3.5; hp.connect(air); air.connect(lim);      // the browser draws straight lines between the samples of our 32 kHz: that costs 2 dB at 8 kHz, 4 dB at 12 kHz
    const out = G(muted ? 0 : OUT, hp), master = G(1, out), conv = ac.createConvolver(); conv.normalize = false; const wet = G(.85, master); conv.connect(wet);
    // what the player sets (settings.js), 1 = the mix as it was made: every sound passes exactly one of the three before it gets into the hall or the echo. sparks: they belong to his bolt, not to the place
    const vol = k => volume(k), mus = G(vol('music'), master), musR = G(vol('music'), conv), dry = G(vol('sfx'), master), world = G(vol('amb'), master);
    const side = G(1, mus), music = G(MUSIC, side), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .6; lp.frequency.value = 20000; lp.connect(music); const send = G(0, musR); lp.connect(send); const duck = G(1, lp), depth = G(0, duck.gain);
    // effects: a low-pass (snow swallows everything), the hall, and the echo of the place: rock walls far away in the gorge, plaster or neon walls close by
    const muf = ac.createBiquadFilter(); muf.type = 'lowpass'; muf.Q.value = .5; muf.frequency.value = 20000; muf.connect(master); const far = G(0), wall = ac.createBiquadFilter(); wall.type = 'lowpass'; wall.Q.value = .5; wall.frequency.value = 500; far.connect(wall); wall.connect(music); wall.connect(G(.25, musR)); const sfx = G(vol('sfx'), muf), env = G(vol('amb'), muf), fan = G(1, G(.8, sfx)), hall = G(.03, conv); muf.connect(hall);
    const echo = G(0), late = ac.createDelay(1), dark = ac.createBiquadFilter(), back = G(0, late), away = G(1, master); dark.type = 'lowpass'; dark.frequency.value = 2000; muf.connect(echo); echo.connect(late); late.connect(dark); dark.connect(back); if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = .45; dark.connect(p); p.connect(away); } else dark.connect(away); const amb = {}; for (const a of BEDS) amb[a] = G(0, a === 'sparks' ? dry : world);
    N = { wait: G(1, lp), top, lim, out, master, conv, wet, side, music, lp, send, duck, depth, sfx, fan, muf, far, wall, hall, echo, late, dark, back, amb, env, dial: { music: [mus, musR], sfx: [sfx, dry], amb: [world, env] } };
  }
  const to = (p, v, tc = .08, at = ac.currentTime) => { p.cancelScheduledValues(at); p.setTargetAtTime(v, at, tc); };
  // the music steps back behind something he must hear
  const under = (v, hold, tc = .015, p = N.side.gain) => { const t = ac.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tc); p.setTargetAtTime(1, t + hold, .16); };
  const loopSrc = (b, out, when, off = 0) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(out); s.start(Math.max(0, when), ((off % b.duration) + b.duration) % b.duration); return s; };

  // --- music transport ----------------------------------------------------------------------------------------------------------
  const band = () => (state === 'title' ? 'title' : place);      // on the title he stands in a place (its air, its hall, its scale), but the band of the title plays
  const levelOf = (z, k) => { let v = gainOf(z, k, state === 'play' ? hard : 1); const y = YEARS[z]; if (y && state === 'play') for (let i = 0; i < Math.min(years, y.length); i++) v = Math.max(v, y[i][k] ?? 0); v *= SPACE[z]?.vol ?? 1; if (bolt && z !== 'vault') v = Math.max(v * (BOLT[k] ?? 1), BOLT_ADD[k] ?? 0); if (low && !DRY.has(k) && k !== 'tokei') v *= .62; return v; };
  const nextBeat = () => { const t = ac.currentTime + .02; return Math.max(t0, t0 + Math.ceil((t - t0) / BEAT) * BEAT); };
  const drop1 = (v, when, tc) => { v.g.gain.cancelScheduledValues(when); v.g.gain.setTargetAtTime(0, when, tc); try { v.s.stop(when + tc * 7); } catch {} v.s.onended = () => v.g.disconnect(); };
  const level = (z, k, b) => levelOf(z, k) * formOf(z, k, b - entry, years + runs, state === 'play' ? hard : 1);
  // brings the stems to the levels of place z at time `when`. bar: start again from there
  function arrange(z, when, tc = .05, bar = -1) {
    const p = SPACE[z]; if (bar >= 0) { t0 = when - bar * BAR; entry = bar0 = bar; for (const [k, v] of on) drop1(v, when, .012); on.clear(); if (N.pump) try { N.pump.stop(when); } catch {} N.pump = loopSrc(B.duck, N.depth, when); } const b = Math.floor((when - t0) / BAR + .01);
    for (const k in BARS) { const any = levelOf(z, k), v = any && level(z, k, b), o = on.get(k); if (o) { if (any) to(o.g.gain, v * o.w, tc, when); else { drop1(o, when, tc); on.delete(k); } } else if (any && B[k]) { let out = DRY.has(k) ? N.lp : N.duck, w = 1; if (PAN[k] && ac.createStereoPanner) { const q = ac.createStereoPanner(); q.pan.value = PAN[k]; q.connect(out); out = q; w = 1.3; } const g = G(bar >= 0 ? v * w : 0, out), s = loopSrc(B[k], g, when, when - t0); if (bar < 0) g.gain.setTargetAtTime(v * w, when, tc); on.set(k, { s, g, w }); } }
    to(N.lp.frequency, cutoff = low ? Math.min(p.lp, 5200) : p.lp, tc * 1.3, when); to(N.send.gain, p.send, tc, when); to(N.depth.gain, p.duck, tc, when);
  }
  // the next bar of the arrangement, set a moment before its first beat. b: bar on the clock
  function score(b) {
    const t = Math.max(ac.currentTime, t0 + b * BAR - .006), z = band(), n = b - entry; bar0 = b; for (const [k, o] of on) { const v = level(z, k, b) * o.w, was = level(z, k, b - 1) * o.w; if (v !== was) to(o.g.gain, v, v > was ? .003 : .018, t); }
    if (state !== 'play' || low) return; const f = n < 8 ? n : 8 + (n - 8) % 8; if (FILL[z]?.includes(f) || hard >= RESTLESS && FILL[z]?.includes(f + 4)) fill(t0 + b * BAR); if (CALL[z]?.includes(f)) play('iyo', { gain: .3, when: t0 + b * BAR + BEAT * 2.4, pan: .2, out: N.lp });
  }
  // what comes towards him: the drums of the next place
  let dist = null, near = 0; function horizon(S) { const F = FAR[place], x = F ? Math.max(0, Math.min(1, (S - F[1]) / (F[2] - F[1]))) : 0; if (dist && (!x || dist.k !== F[0])) { try { dist.s.stop(ac.currentTime + .05); } catch {} dist = null; near = 0; to(N.far.gain, 0, .01); }
    if (x && !dist && B[F[0]] && t0 < ac.currentTime) { const w = nextBeat(); dist = { k: F[0], s: loopSrc(B[F[0]], N.far, w, w - t0) }; } if (dist && Math.abs(x - near) > .02) { near = x; to(N.far.gain, F[3] * x * x, .1); to(N.wall.frequency, 320 + 1500 * x * x, .1); } }
  // eight sixteenths on the big, the middle and the high drum into the next section
  const RUNS = ['l.lmm.hh', 'ssl.m.hh', 'l..lm.mh', 'hhmmll.l', 'o.l.mhmh', 's.s.mmhh', '..llmmhh', 'l.m.hsss'], STROKE = { o: ['od', 0, .8], l: ['nl', -.4, .8], m: ['nm', 0, .8], h: ['nh', .4, .85], s: ['si', -.2, .7] }; let lastRun = 0;
  function fill(t) { let r = Math.floor(Math.random() * RUNS.length); if (r === lastRun) r = (r + 1) % RUNS.length; lastRun = r; for (let i = 0; i < 8; i++) { const q = STROKE[RUNS[r][i]]; if (q) play(q[0], { gain: q[2] * (.5 + .5 * i / 7) * (.85 + Math.random() * .3), pan: q[1], when: t + (8 + i) * BAR / 16 + (Math.random() - .5) * .008, out: N.lp }); } }
  function beds(z, tc = .35) { const p = SPACE[z]; for (const k of BEDS) { const v = (p.beds[k] ?? 0) * (state === 'title' ? REST[z]?.air ?? 1 : 1), a = N.amb[k]; if (k === 'sparks') continue; if (v && B[k] && !a.src) a.src = loopSrc(B[k], a, ac.currentTime, Math.random() * 5); if (k !== 'air') { to(a.gain, v * .5, tc); if (!v && a.src) { a.src.stop(ac.currentTime + tc * 8); a.src = null; } } } to(N.hall.gain, p.hall, .12); to(N.muf.frequency, p.muffle ?? 20000, .12); const e = p.echo; to(N.echo.gain, e ? e[2] : 0, .1); if (e) { to(N.late.delayTime, e[0], .001); to(N.back.gain, e[1], .1); to(N.dark.frequency, e[3], .1); } }
  function enter(z, how) { if (dist) { try { dist.s.stop(ac.currentTime + .4); } catch {} dist = null; near = 0; to(N.far.gain, 0, .08); } place = z; entry = Math.max(0, Math.floor((ac.currentTime - t0) / BAR)); due.clear(); for (const [n, first] of SPACE[z].now) due.set(n, now + first * (.8 + Math.random() * .4)); beds(z); how?.(); }
  const begin = () => { if (!ac || !N || musicOn || (state === 'title' ? WAIT : NEED).some(k => !B[k])) return; musicOn = true; if (state === 'title') { settle(zone, .15); return; } const z = state === 'play' ? zone : state; enter(z, () => arrange(z, ac.currentTime + .05, .05, 0)); };        // unlocked, and what the start needs is there: the other stems join on the beat
  // --- the title ---
  const piece = new Waiting(); let played = 0, notes = [];
  // takes back everything that is planned or still rings, within about five times tc
  function silence(tc) { const t = ac.currentTime, old = N.wait; old.gain.cancelScheduledValues(t); old.gain.setTargetAtTime(0, t, tc); const l = notes.filter(s => !s.over), end = l.pop(); for (const s of l) try { s.stop(t + tc * 7); } catch {} notes = []; N.wait = G(1, N.lp); if (!end) { old.disconnect(); return; } try { end.stop(t + tc * 7 + .02); } catch {} end.onended = () => old.disconnect(); }
  // he stands in place z now: its air, and the music of the title from a verse that suits it, in its key
  function settle(z, gap) { const t = ac.currentTime, Q = REST[z] || REST.spring; for (const [, v] of on) drop1(v, t, .15); on.clear(); silence(.12); enter(z, () => arrange('title', t + gap, .3, 0)); for (const [, o] of on) { o.g.gain.cancelScheduledValues(0); o.g.gain.setValueAtTime(0, t); o.g.gain.setTargetAtTime(gainOf('title', 'shoA') * o.w, t + gap, 1.2); } piece.open(SPACE[z].key, 0, Q.from, Q.glint); played = 0; wait(t); }
  // the bars of the next second: far enough ahead for a slow machine that shows two pictures a second
  function wait(t) { for (; t0 + played * BAR < t + 1.1; played++) for (const q of piece.bar(played)) { const w = t0 + played * BAR + q.at; if (w > t - .04) sing(q, Math.max(w, t)); } if (notes.length > 60) notes = notes.filter(s => !s.over); }
  function sing(q, w) {
    if (!B[q.n]) return; const pans = !!ac.createStereoPanner, v = q.gain * (pans ? 1.3 : 1), s = ac.createBufferSource(), g = G(v), r = s.playbackRate; s.buffer = B[q.n]; r.value = q.from || q.rate; s.connect(g);
    if (pans) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, q.pan)); g.connect(p); p.connect(N.wait); } else g.connect(N.wait);
    if (q.from) { r.setValueAtTime(q.from, w); r.linearRampToValueAtTime(q.rate, w + .1); } if (q.skip) { g.gain.setValueAtTime(0, w); g.gain.linearRampToValueAtTime(v, w + .05); }
    if (q.bend === 'yuri') { r.setValueAtTime(q.rate, w + .32); for (let i = 0; i < 11; i++) r.linearRampToValueAtTime(q.rate * (1 + (i & 1 ? -.009 : .012) * Math.min(1, (i + 1) / 4) * (i < 10)), w + .42 + i * .1); } else if (q.bend) { r.setValueAtTime(q.rate, w + .2); r.linearRampToValueAtTime(q.rate * 1.1225, w + .3); r.setValueAtTime(q.rate * 1.1225, w + .62); r.linearRampToValueAtTime(q.rate, w + .74); }
    s.start(w, q.skip); if (q.sink) g.gain.setTargetAtTime(v * .3, w + q.len * .55, q.len * .2); if (q.len) { g.gain.setTargetAtTime(0, w + q.len, q.sink ? .09 : .045); s.stop(w + q.len + .6); } s.onended = () => { s.over = true; g.disconnect(); }; notes.push(s);
  }
  const free = () => { if (riser) { try { riser.stop(ac.currentTime + .03); } catch {} riser = null; } };
  function drop() { free(); tension = 0; const t = ac.currentTime + .015; for (const p of [[N.master.gain, 1], [N.music.gain, MUSIC]]) { p[0].cancelScheduledValues(t); p[0].setValueAtTime(p[1], t); } enter('gorge', () => arrange('gorge', t, .004, 0)); play('impact', { gain: .62 }); }
  function hush() { const t = ac.currentTime; N.music.gain.cancelScheduledValues(t); N.music.gain.setTargetAtTime(0, t, .012); to(N.master.gain, .16, .02); free(); }
  function calm() { free(); if (tension > 1) { to(N.music.gain, MUSIC, .05); to(N.master.gain, 1, .05); } tension = 0; }
  function climb(eta) { tension = 1; const off = Math.max(0, RISE + HUSH - eta); if (!B.riser) return; const r = ac.createBufferSource(); r.buffer = B.riser; r.connect(G(.6, N.music)); r.start(0, off); riser = r; }

  // --- one-shots ------------------------------------------------------------------------------------------------------------------
  // what the place does by itself (birds, bells, fireworks, timber, other boats, the hammer of the mill) goes by the slider of the surroundings, everything else by the one of the effects
  let bus = 'sfx'; const world = f => { bus = 'env'; try { f(); } finally { bus = 'sfx'; } };
  function play(n, { gain = 1, rate = 1, pan = 0, when = 0, out = N?.[bus], panTo } = {}) { if (!ac || !B[n] || ac.state !== 'running') return null; const s = ac.createBufferSource(); s.buffer = B[n]; s.playbackRate.value = rate; const wide = pan || panTo !== undefined, g = G(wide && !ac.createStereoPanner ? gain * .72 : gain, out);      /* a panner takes 3 dB off in the middle: without one the gain does it */ const t = when || ac.currentTime; if (wide && ac.createStereoPanner) { const p = ac.createStereoPanner(), C = x => Math.max(-1, Math.min(1, x)); p.pan.value = C(pan); if (panTo !== undefined) p.pan.linearRampToValueAtTime(C(panTo), t + B[n].duration); s.connect(p); p.connect(g); } else s.connect(g); s.start(t); s.onended = () => g.disconnect(); return s; }
  const rv = (a = .06) => 1 + (Math.random() * 2 - 1) * a, side = (a = .5) => (Math.random() * 2 - 1) * a, last = {}, aside = (v, hold, tc) => { if (now - (last.warn ?? -9) > .6) under(v, hold, tc); }, soon = (k, s) => { if (now - (last[k] ?? -9) < s) return true; last[k] = now; return false; };
  const gates = { s0: 684, s1: 796, step: 4 }; let gate = 0, other = 0, lastCoin = 0, sliding = null, fast = .5, plank = '', squeak = 0, shine = 0, stampAt = 0, breeze = -1, joya = 0; try { joya = +localStorage.getItem('hikyaku-joya') || 0; } catch {}
  // the hull under his feet: kind of its roof (0..5, see boats.js), its number in the chain; null in the air over open water or while the game is not there
  const foot = { kind: 0, id: '' }; function hull() { const g = ctx.mods.game, P = g?.player, t = P && g.level?.roofAt?.(P.laneAt(P.x), P.s), b = t?.obj?.userData?.boat; if (!b) return null; const i = Math.max(0, Math.floor((P.s - t.s0) / HULL_PITCH)); foot.kind = b.kinds[i] || 0; foot.id = t.id * 64 + i; return foot; }
  function dip(f, back) { if (!musicOn || tension > 1) return; const p = N.lp.frequency, t = ac.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(700, t, .015); p.setTargetAtTime(cutoff, t + f, back * .4); }
  const timber = (g, k) => { if (!soon('groan', .5)) play('groan' + (Math.random() < .5 ? 0 : 1), { gain: g, rate: rv(.14) * k, pan: side(.3) }); };
  // a machine stands to the side of him or in his own lane: there it is a little louder. Always through the panner, which takes 3 dB off a sound of one channel in the middle
  const machine = (n, gain, x, wide, panTo, rate = 1) => play(n, { gain: gain * (1.2 - .2 * Math.min(1, Math.abs(x))), rate, pan: x * wide || .001, panTo });
  // nextBarrel: the one that has just come to the start of its run.
  // A barrel on its way: a loop that he hears from the first turn on, louder and brighter the closer it is (once per frame from update()), lower in pitch as soon as it is behind him. Several may be on their way at once
  const barrels = new Set(), heard = new WeakSet(), nextBarrel = () => { const g = ctx.mods.game, P = g?.player; let q = null, best = 1e9; if (P && g.level?.obstacles) for (const o of g.level.obstacles) if (o.kind === 'roll' && o.s > P.s && !heard.has(o)) { const d = Math.abs((o.s - P.s) * ROLL_K - (o.run ?? 0)); if (d < best) { best = d; q = o; } } if (q) heard.add(q); return q; };
  const lost = (r, tc = .03) => { barrels.delete(r); const t = ac.currentTime; r.g.gain.cancelScheduledValues(t); r.g.gain.setTargetAtTime(0, t, tc); try { r.s.stop(t + tc * 7); } catch {} r.s.onended = () => r.out.disconnect(); };
  function follow(r, tc = .05) { const t = ac.currentTime, P = ctx.mods.game?.player, tau = r.o && P ? (r.o.s - P.s) / runSpeed(r.o.s) : r.end - t; if (tau < -.6 || t > r.end + 3) { lost(r); return; }
    const near = tau > 0 ? 1 / (1 + 1.6 * tau) : Math.exp(tau * 8), x = r.o && P ? (r.o.x - P.x) / 6 : r.x * Math.min(1, Math.abs(tau) + .2); r.g.gain.setTargetAtTime(1.25 * near, t, tc); r.f.frequency.setTargetAtTime(1000 + 7000 * near * near, t, tc); r.s.playbackRate.setTargetAtTime(tau > 0 ? 1.04 : .86, t, .04); r.p?.pan.setTargetAtTime(Math.max(-.8, Math.min(.8, x)), t, tc); }
  // two strokes for every note of the scale: the string, and the same an octave lower
  const string2 = (semi, gain, when) => { play('bachi', { gain, rate: 2 ** (semi / 12), when, pan: .12, out: N.fan }); play('bachi', { gain: gain * .6, rate: 2 ** (semi / 12 - 1), when, pan: -.12, out: N.fan }); };
  // --- the title: he is touched, and the menu. Always through the panner (which takes 3 dB off in the middle), so that a small step to the side is no step in loudness
  const early = [], MENU = new Set(['tag', 'page', 'open', 'close', 'shut', 'seal', 'news', 'buy']); let own = -1e9, turns = 0, turnAt = -9, tock = 0;
  const soft = (n, gap, gain, lo = 1, hi = 1, wob = .04) => (k = 1, x = 0) => { k = Math.max(0, Math.min(1.3, +k || 0)); if (!soon('.' + n + (gap < .05 ? '' : k > .5), gap)) play(n, { gain: gain * 1.35 * (.3 + .7 * k), rate: (lo + (hi - lo) * k) * rv(wob), pan: Math.max(-.7, Math.min(.7, x * .6)) || .001 }); };
  // what he has on (runner.js outfit), as far as one can hear it. A clog is a block of wood on two teeth: the boards answer a sixth higher, kara on one foot, koro on the other
  const has = place => ctx.mods.runner?.outfit?.[place], clog = (g, x = 0, r = other) => play('wood' + (r ? 1 : 0), { gain: g, rate: (r ? 1.52 : 1.78) * rv(.025), pan: x * .5 || .001 }), clack = soft('dClack', .04, .62, 1.16, .96, .05);
  const DOLL = {
    'doll cloth': soft('dCloth', .06, .5, 1.12, .94, .09), 'doll clack': (k = 1, x = 0) => { if (has('feet') === 'geta') clog(.5 * k, x, Math.random() < .5); clack(k, x); }, 'doll thump': soft('dThump', .08, .68, 1.14, .92), 'doll creak': soft('dCreak', .12, .72, 1.15, .95, .1), 'doll dizzy': soft('dDizzy', .6, .34), 'doll hello': soft('dHello', .4, .34, 1, 1, 0),
    'doll tick': (k = 1, x = 0) => { if (!soon('tick', .028)) play('dTick', { gain: .92 * (.35 + .65 * k), rate: (tock ^= 1 ? 1 : .84) * rv(.03), pan: x * .5 || .001 }); },
    'doll key': (k = 1, x = 0) => { if (soon('key', .07)) return; turns = now - turnAt < 1.6 ? Math.min(7, turns + 1) : 0; turnAt = now; play('dKey', { gain: .62 * (.5 + .5 * k), rate: 2 ** (turns / 12) * rv(.012), pan: x * .5 || .001 }); },
    'doll coin': (k = 1, x = 0) => { if (!soon('dcoin', .035)) play('dCoin', { gain: .38 * (.25 + .75 * k), rate: (Math.random() < .5 ? 1 : 1.3348) * rv(.004), pan: Math.max(-.7, Math.min(.7, x * .6 + side(.12))) }); },
    tag: soft('dTag', .05, .62, 1.22, .96, .03), page: soft('page', .07, .34, 1.1, .97, .07), open: soft('open', .1, .72, 1, 1, .03), close: soft('close', .1, .62, 1, 1, .03), shut: soft('shut', .12, .6, 1, 1, .03), ripple: soft('drip', .07, .44, 1.35, .88, .1), gust: soft('gust', .3, .42, 1.15, .94, .08),
    buy: () => { if (soon('buy', .3) || !ac) return; const t = ac.currentTime; for (let i = 0; i < 5; i++) play('dCoin', { gain: .40 * .80 ** i, rate: (i & 1 ? 1.3348 : 1) * rv(.004), when: t + i * .06, pan: .22 - .09 * i || .001 }); play('stamp', { gain: .42, rate: 1.14, when: t + .3 }); },
    seal: () => { if (!soon('seal', .12)) play('stamp', { gain: .42, rate: 1.14 * rv(.02) }); },
    // something has opened: the latch gives way, then three bowls and three strings, D A D, which belong to every scale here
    news: () => { if (soon('news', .8) || !ac) return; const t = ac.currentTime; play('dKey', { gain: .26, rate: 1.2 }); [0, 7, 12].forEach((m, i) => { const w = t + .2 + i * .13; play('touch', { gain: .2 + .04 * i, rate: 2 ** ((m - 12) / 12), when: w, pan: .25 - .25 * i || .001 }); play(i > 1 ? 'k78' : 'k71', { gain: .3, rate: 2 ** ((74 + m - (i > 1 ? 78 : 71)) / 12), when: w, pan: -.3 + .25 * i || .001 }); }); },
  };
  let wet = false;
  const ring = () => { if (has('side') === 'furin' && !soon('bell', 1.2)) play('furin' + (Math.random() < .5 ? 0 : 1), { gain: .08, rate: rv(.02), pan: -.18 }); };      // the little bell on his box: a third of the ones that hang on the boats, and never a peal
  const FX = {
    jump: a => { if (sliding) { const { s, t } = sliding; try { s.stop(Math.max(ac.currentTime + .03, t)); } catch {} sliding = null; } play('jump', { gain: a ? .95 : .8, rate: a ? .84 : rv() }); if (a) play('splash0', { gain: .5, rate: .8 }); },
    land: k => { k = k || 0; if (wet) { play('splash1', { gain: .5 + .4 * k, rate: .78 }); ring(); return; } play('land', { gain: .42 + .48 * k, rate: rv() }); if (k > .55) timber(.16 + .3 * k, .92); if (place === 'castle') play('snow0', { gain: .5, rate: .8 }); if (has('feet') === 'geta') clog(.30 + .2 * k); if (has('coat') === 'shishi' && k > .3) play('dClack', { gain: .3, rate: 1.1 * rv(.04), when: ac.currentTime + .11 }); ring(); },
    slide: () => { const s = play('slide', { gain: .40, rate: rv() }); sliding = s && { s, t: ac.currentTime + .12 }; },
    near: t => { play(t === 'lintel' ? 'passHi' : 'passLo', { gain: .8, rate: 1.12 }); play('lane', { gain: .4, rate: 1.4 }); play('coin2', { gain: .16 }); }, lane: d => play('lane', { gain: .5, rate: rv(.08), pan: -.5 * d, panTo: .6 * d }), pass: t => play(t === 'lintel' ? 'passHi' : 'passLo', { gain: t === 'lintel' ? .6 : .26, rate: rv(.08) }), bump: () => play('bump', { gain: .75, rate: rv() }),
    hit: () => { play('hit', { gain: .72 }); dip(.35, .5); }, rewind: () => { if (soon('rewind', .5) || !ac) return; const t = ac.currentTime + .10; dip(.4, .7); [0, 4, 7].forEach((m, i) => play('dKey', { gain: .62 + .06 * i, rate: 2 ** (m / 12), when: t + i * .13, pan: .001 })); }, shield: () => { play('shield', { gain: .66 }); dip(.5, .4); }, dead: () => play('dead', { gain: .8 }), pickup: t => { if (t === 'bolt') { play('bolt', { gain: .7 }); dip(.12, .4); } else play('charm', { gain: .62 }); },
    lap: n => { if (n === undefined) { play('mark', { gain: .5 }); return; } play(n % 4 ? 'lap' : 'bells', { gain: n % 4 ? .7 : .8 }); for (let i = 0; i < (n % 4 ? 2 : 4); i++) play('hyu', { gain: .13, rate: rv(.12), pan: side(.8), when: ac.currentTime + i * .33 }); },
    // every foot has its own two samples, so left and right stay audible as a pair; faster steps are shorter and lighter, snow and wet boards lie on top of the wood
    step: (bed, s) => { wet = !!bed; other ^= 1; const r = s > 0 ? 0 : 1, pan = .14 * (s || 0), v = .88 + Math.random() * .24; if (bed) { play('splash' + r, { gain: .34 * v, rate: rv(.08) * 1.15, pan }); return; } const snow = place === 'castle', kind = hull()?.kind ?? 0, on = ROOF[kind], shoe = has('feet'), geta = shoe === 'geta', straw = shoe === 'yukigutsu'; if (geta) clog((on === 'mat' ? .16 : .30) * v * (snow ? .6 : 1), pan * 2, r); if (straw) play('mat' + r, { gain: .24 * v, rate: rv(.06) * .92, pan }); play(on + (r + (on === 'wood' && Math.random() < .5 ? 2 * other : 0)), { gain: (.44 - .05 * fast) * v * (snow ? .55 : 1) * (geta ? .72 : straw ? .62 : 1), rate: rv(.05) * (.94 + .14 * fast) * PITCHK[kind], pan }); if (snow) play('snow' + r, { gain: .24 * v, rate: rv(.08), pan }); else if (place === 'neon') play('splash' + r, { gain: .07 * v, rate: 1.5 * rv(.1), pan }); },
    clap: () => soon('clap', .08) || play('clap', { gain: .5, rate: rv(.03) }), stamp: (delay = 0) => soon('stamp', .8) || (ac && play('stamp', { gain: .5, when: ac.currentTime + delay })), wind: () => soon('wind', .8) || play('wind', { gain: .62 }), struck: (g = .5) => { last.struck = now; play('struck', { gain: g, rate: rv(.01), pan: side() }); },
    shell: (pan = 0, big = 0, delay = .22) => { if (!soon('shell', .13) && ac) play('shell' + (Math.random() < .4 ? 1 : 0), { gain: (.26 + .2 * big) * rv(.3), rate: rv(.22) * (big ? .85 : 1), pan, when: ac.currentTime + delay }); }, hyu: (pan = 0) => play('hyu', { gain: .16, rate: rv(.1), pan }),
    groan: () => timber(.4, 1), chain: x => x === undefined ? play('chain', { gain: .3, rate: rv(.1), pan: side() }) : machine('snap', .8, x, .8),
    // machines: a little to the side where they stand, never quite in one ear
    warn: (x = 0) => { if (soon('warn', .5)) return; machine('warn', .95, x, .7); under(.4, .62); under(.22, .62, .015, N.fan.gain); }, swing: (x = 0) => machine('swing', .62, x, .8, x * .2), hammer: (x = 0) => machine('hammer', .62, x, .7, undefined, rv(.02)), grille: (x = 0) => machine('grille', .52, x, .8),
    ami: (x = 0) => machine('ami', .6, x, .8, x * .2), yu: (x = 0) => machine('yu', .62, x, .8, x * .2), ikari: (x = 0) => machine('ikari', .66, x, .7), glass: (x = 0) => machine('glass', .62, x, .8, undefined, rv(.03)), kakon: (x = 0) => machine('kakon', .72, x, .7, undefined, rv(.02)), hane: (x = 0) => machine('hane', .62, x, .9, 0), unari: (x = 0) => machine('unari', .6, x, .8, 0), star: (x = 0) => machine('star', .74, x, 1, 0),
    snowfall: (x = 0) => machine('snowfall', .64, x, .8), dragon: (x = 0) => machine('dragon', .72, x, 1, -x * .6), burst: (k = 0) => { k = Math.max(0, Math.min(5, k | 0)); if (k === 1) for (const r of [...barrels]) if (!r.o || Math.abs(r.o.s - (ctx.mods.game?.player?.s ?? r.o.s)) < 6) lost(r, .015); if (k < 5) { play('burst' + k, { gain: [.62, .6, .62, .66, .6][k], rate: rv(.05) }); return; }      /* a wall: the first row gives way, the rows above it come down after it */ const t = ac.currentTime; play('burst1', { gain: .52, rate: .84 * rv(.04) }); play('burst1', { gain: .3, rate: 1.12 * rv(.04), when: t + .13, pan: -.4 }); play('burst1', { gain: .22, rate: .95 * rv(.04), when: t + .27, pan: .45 }); },
    // the arts of the couriers (game/goods.js): wood breaks and koban fall out; three strings that are pulled up; the escapement of the clock, slower and slower; gold runs into the crack; ready again
    ram: () => { if (!ac) return; const t = ac.currentTime; play('dThump', { gain: .95, rate: .62 }); play('burst0', { gain: .4, rate: 1.25 }); dip(.3, .3); for (let i = 0; i < 4; i++) play('dCoin', { gain: .34 * .85 ** i, rate: (i & 1 ? 1.3348 : 1) * rv(.004), when: t + .06 + i * .055, pan: side(.3) }); },
    thread: () => { if (!ac) return; const t = ac.currentTime; play('lane', { gain: .5, rate: 1.5 }); [0, 5, 12].forEach((m, i) => play(i ? 'k78' : 'k71', { gain: .30 + .04 * i, rate: 2 ** ((i ? m - 7 : m) / 12), when: t + i * .038, pan: -.2 + .2 * i || .001 })); },
    clock: () => { if (soon('clock', .5) || !ac) return; const t = ac.currentTime; dip(.5, 1.0); play('touch', { gain: .42, rate: .5 }); play('dKey', { gain: .4, rate: .7 }); for (let i = 0; i < 5; i++) play('dTick', { gain: .95, rate: i & 1 ? .62 : .78, when: t + .05 + i * .19, pan: i & 1 ? .25 : -.25 }); },
    mend: () => { if (soon('mend', .3) || !ac) return; const t = ac.currentTime; play('shield', { gain: .46, rate: .9 }); dip(.45, .5); [0, 4, 7, 12].forEach((m, i) => play('touch', { gain: .26 + .03 * i, rate: 2 ** ((m - 5) / 12), when: t + .07 + i * .075, pan: -.3 + .2 * i || .001 })); },
    ready: () => { if (soon('ready', .6) || !ac) return; const t = ac.currentTime; [0, 7].forEach((m, i) => play('touch', { gain: .20, rate: 2 ** (m / 12), when: t + i * .09, pan: .15 })); play('dKey', { gain: .22, rate: 1.35 }); },
    // どろん: a puff of smoke, and somebody else stands there
    doron: (k = 1, x = 0) => { if (soon('doron' + (k > .7), .12)) return; const p = Math.max(-.7, Math.min(.7, x * .6)) || .001; if (k > .7) { play('dThump', { gain: .8, rate: .66, pan: p }); play('gust', { gain: .5, rate: 1.7, pan: p }); play('splash0', { gain: .12, rate: .55, pan: p }); } else { play('dClack', { gain: .6, rate: 1.05, pan: p }); play('dCloth', { gain: .5, pan: p }); } },
    'kasa hit': (x = 0) => machine('burst3', .75, x, .7),
    roll: (x = 0, s) => { if (soon('roll', .1)) return; machine('kusabi', .8, x, .8); aside(.62, .4); if (!B.taru || !musicOn) return; const o = s > 0 ? null : nextBarrel(), t = ac.currentTime, p = ac.createStereoPanner ? ac.createStereoPanner() : null, out = G(p ? 1 : .72, N.sfx), g = G(0, p || out), f = ac.createBiquadFilter(); p?.connect(out); if (p) p.pan.value = Math.max(-.8, Math.min(.8, x)); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = 1200; f.connect(g);
      const r = { o, x, out, p, g, f, s: loopSrc(B.taru, f, t + .1, Math.random() * 1.6), end: t + (s > 0 ? Math.min(6, s) : o ? 6 : 2.2) }; barrels.add(r); follow(r, .06); },
    koma: (x = 0) => soon('koma', .1) || machine('koma', .7, x, .9, x * .15, rv(.03)), kasa: (x = 0) => { if (soon('kasa', .1)) return; machine('kasa', .9, x, .8, undefined, rv(.03)); aside(.7, .3); },
    // the last note is always D or A (third and fifth step of every scale here), a fifth or a fourth higher from step to step. From step 6 on a roll leads into it. In the silence before the leap it waits for the first beat behind it
    'step up': (n = 2) => { if (!ac || soon('step', .8)) return; const L = LADDER[SPACE[place || 'spring'].key], e = [3, 5, 8, 10][Math.max(0, Math.min(3, (n | 0) - 2))], t = ac.currentTime + (tension > 1 ? .9 : .012), q = BEAT / 2, w = musicOn && t > t0 ? t0 + Math.ceil((t - t0) / q) * q : t, S = BEAT / 4, D = N.fan, roll = n > 5 ? 2 : 0;
      for (let i = 0; i < roll * 2; i++) play('si', { gain: .3 + .07 * i, rate: .94 + .03 * i, pan: -.25, when: w + i * S / 2, out: D });
      for (let i = 0; i < 3; i++) { const a = w + (i + roll) * S; play(['nl', 'nm', 'nh'][i], { gain: .34 + .07 * i, pan: .3 * (i - 1), when: a, out: D }); play('si', { gain: .34, pan: -.25, when: a, out: D }); if (i) play('si', { gain: .2, pan: -.25, when: a + S / 2, out: D }); string2(L[e - 3 + i], .52 + .06 * i, a); }
      const a = w + (3 + roll) * S; string2(L[e], .8, a); play('hansho', { gain: .30, rate: 2 ** (L[e] / 12), pan: .1, when: a, out: D }); play('od', { gain: .46, when: a, out: D }); play('nh', { gain: .4, pan: .3, when: a, out: D }); if (roll) play('hansho', { gain: .14, rate: 2 ** (L[e] / 12), pan: -.2, when: a + S * 2, out: D }); aside(.72, w - ac.currentTime + (3 + roll) * S + .1, .05); },
    touch: (n = 0) => { const L = LADDER[SPACE[place || 'spring'].key]; play('touch', { gain: .5, rate: 2 ** (L[Math.max(0, n | 0) % L.length] / 12), pan: side(.3) }); },
    // the bell of New Year's Eve is struck 108 times. Every stroke that is heard counts, also over many evenings; after the last one all the bells of the town answer
    joya: () => { joya = joya % 108 + 1; try { localStorage.setItem('hikyaku-joya', joya); } catch {} play('toll', { gain: .5, rate: .94, pan: -.35 }); if (joya === 108) play('bells', { gain: .3, when: ac.currentTime + 1.5 }); }, furin: (k = 1) => play('furin' + (Math.random() < .5 ? 0 : 1), { gain: .24 * k, pan: side(.8) }), crow: () => play('karasu', { gain: .3, pan: side(.7) }), warbler: () => play('uguisu', { gain: .34, pan: side(.7) }), toll: () => play('toll', { gain: .5 }),
    danger: v => { if (low === !!v) return; low = !!v; if (musicOn && state === 'play' && tension < 1) arrange(place, nextBeat(), .2); },
    ...DOLL };
  // The context keeps the rate of the device (44.1 or 48 kHz; Safari crackles when it is asked for another one), the buffers have their own.
  // A swipe starts the game before the finger is lifted, and only the lift counts as a touch that may switch sound on. A phone call or Siri leaves iOS in the state 'interrupted': every touch and key, every return to the page and every change of the state asks again until it runs
  const wake = e => { if (!ac && e && /^(pointerup|touchend|click|keydown)$/.test(e.type) && e.isTrusted) api.unlock();
    if (ac && ac.state !== 'running' && ac.state !== 'closed' && !paused && !document.hidden) ac.resume()?.catch?.(() => {}); };
  for (const e of ['pointerup', 'touchend', 'click', 'keydown', 'focus', 'pageshow']) addEventListener(e, wake, true);
  // wooden clappers for every button of the screen (not the one that starts: there the spring is wound up), unless the button has a sound of its own: tags, boards and pages of the menu
  addEventListener('click', e => { if (ac && e.target?.closest?.('#ui button') && !e.target.closest('.go')) setTimeout(() => { if (performance.now() - own > 260) api.sfx('clap'); }, 0); }, true);
  // a tab in the background is silent, whatever the game is doing
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else wake(); });
  // somebody else's boat comes towards him on the outer lane: bow wave and timber as long as it is beside him
  let rush = null, rushOn = false; function passing(b) {
    if (!b || !B.water || !ac.createStereoPanner) return; if (!rush) { if (b.k < .01) return; const p = ac.createStereoPanner(), g = G(0, p), f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 220; f.connect(g); p.connect(N.master); const s = loopSrc(B.water, f, ac.currentTime, Math.random() * 5); g.connect(N.hall); rush = { p, g, s }; }
    const pan = Math.max(-.85, Math.min(.85, b.x / 11)); if (b.k > .06 !== rushOn) { rushOn = !rushOn; if (rushOn) world(() => { play('passLo', { gain: .5, rate: .6, pan: pan * .6, panTo: pan }); play('clack', { gain: .2, rate: rv(.1), pan }); }); } const t = ac.currentTime; rush.g.gain.setTargetAtTime(b.k * .5 * volume('amb'), t, .07); rush.p.pan.setTargetAtTime(pan, t, .1); rush.s.playbackRate.setTargetAtTime(1.2 + Math.min(1, b.v / 55) * .8, t, .2); }

  // The sliders of the settings are heard while he pulls them; the one of the effects brings a coin along, higher the louder. In a pause the context stands still: then it runs on for two seconds after the last pull, and fades out again
  // (not in the seconds before the leap, whose riser is timed to the frame)
  let trial = 0; const hear = f => { if (!paused) { f(); return; } if (muted || document.hidden || tension) return; clearTimeout(trial); const g = N.out.gain, up = () => { if (paused) { to(g, OUT, .03); f(); } }; if (ac.state === 'running') up(); else { g.cancelScheduledValues(0); g.setValueAtTime(0, ac.currentTime); ac.resume()?.then?.(up, () => {}); }
    trial = setTimeout(() => { if (!paused) return; to(g, 0, .12); trial = setTimeout(() => { if (paused) ac.suspend(); }, 700); }, 2000); };
  changed((k, v) => { const l = N?.dial[k]; if (!l) return; for (const g of l) to(g.gain, volume(k), .017); hear(() => { if (k === 'sfx') api.coin(v); }); });

  const api = {
    // a finger that has only just come down is no permission yet (its lift is: wake() above). Asking too early would only put a warning on the console
    unlock() { if (!ac && !ctx.manual && navigator.userActivation?.isActive === false) return; if (!ac) { ac = new AC(); graph(); ac.onstatechange = () => { if (ac.state !== 'running' && ac.state !== 'closed') setTimeout(wake, 250); else { for (const [n, a, b, t] of early) if (performance.now() - t < 400) FX[n](a, b); early.length = 0; } }; for (const n of [...raw.keys()]) toBuffer(n); const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 44100); s.connect(ac.destination); s.start(0); } wake(); },
    gates, get context() { return ac; }, get ready() { return ready; }, get beat() { return musicOn && ac.currentTime >= t0 ? (ac.currentTime - t0) / BEAT : -1; },
    debug: () => ({ state: ac?.state, zone, place, tension, musicOn, buffers: Object.keys(B).length, bar: ac ? (ac.currentTime - t0) / BAR : 0, stems: [...on.keys()], master: N?.master, lim: N?.lim, nodes: N }),
    coin(c) { if (!ac || ac.currentTime - lastCoin < .04) return; lastCoin = ac.currentTime; const L = LADDER[SPACE[place || 'spring'].key], k = Math.max(0, (c | 0) - 1), semi = k < L.length ? L[k] : L[L.length - 1 - [0, 2, 3, 1][k % 4]]; play(semi > 0 ? 'coin2' : 'coin', { gain: .34 - .006 * semi, rate: 2 ** ((semi > 0 ? semi - 12 : semi) / 12), pan: side(.2) }); },
    sfx(n, a, b) { if (MENU.has(n)) own = performance.now(); if (state === 'title' && ac?.state !== 'running') { if (FX[n]) early.push([n, a, b, performance.now()]); if (early.length > 8) early.shift(); } else if (ac) FX[n]?.(a, b); },      // the touch that switches the sound on is heard as well: the device needs a moment until it runs
    state(s) { const prev = state; state = s; since = performance.now(); for (const r of [...barrels]) lost(r, .12); if (dist && ac) { try { dist.s.stop(); } catch {} dist = null; near = 0; } if (paused && s !== 'over') api.pause(false); if (!ac || !musicOn) { if (s === 'play') runs++; return; } const t = ac.currentTime;
      if (s === 'play' && NEED.some(k => !B[k])) { runs++; silence(.1); for (const [, v] of on) drop1(v, t, .06); on.clear(); musicOn = false; return; }      // he starts before the drums are there: begin() comes in with them
      if (s === 'play') { silence(.1); calm(); years = 0; runs++; first = true; bolt = low = false; season = ''; hard = 1; to(N.amb.sparks.gain, 0, .05); for (const [, v] of on) drop1(v, t, .06); on.clear(); FX.wind(); enter(zone, () => arrange(zone, t + WIND, .02, 0)); }      // two beats of ratchet, then the first bar
      else if (s === 'over') { calm(); low = false; for (const [, { s }] of on) { s.playbackRate.cancelScheduledValues(t); s.playbackRate.setValueAtTime(1, t); s.playbackRate.linearRampToValueAtTime(.02, t + 1.15); } to(N.lp.frequency, 260, .5); beds('over', .8); setTimeout(() => { if (state === 'over' && ac) enter('over', () => arrange('over', ac.currentTime + .02, .5, 0)); }, 1900); }      // the band runs down with him
      else if (prev !== s) { calm(); low = bolt = false; hard = 1; to(N.amb.sparks.gain, 0, .05); settle(zone, .5); } },      // back on the title, from a pause or from the end panel
    pause(v) { paused = v; clearTimeout(trial); if (!ac) return; if (v) ac.suspend(); else { to(N.out.gain, muted ? 0 : OUT, .01); ac.resume()?.catch?.(() => {}); } },
    toggleMute() { muted = !muted; try { localStorage.setItem('hikyaku-mute', muted ? '1' : '0'); } catch {} if (N) { to(N.out.gain, muted ? 0 : OUT, .02); if (paused && !muted) hear(() => {}); } return muted; },
    update(dt, s) {
      now += dt; const z = s.zone || zone; if (!ac || !musicOn || paused) { zone = z; return; } const t = ac.currentTime, P = SPACE[place] || SPACE.title;
      if (s.playing) horizon(s.flow ?? s.S); const next = Math.floor((t + .14 - t0) / BAR); if (next > bar0) score(next);
      fast = s.playing ? Math.min(1, s.speed / 40) : .2; const w = (P.beds.air ?? 0) * fast * fast * .62; if (Math.abs(w - breeze) > .004) to(N.amb.air.gain, breeze = w, .2); passing(s.beside); for (const r of [...barrels]) follow(r);
      if (z !== zone) { const prev = first ? '' : zone; zone = z;      /* the first frame of a run may lie somewhere else than the last one of the run before: that is no lap and no leap */ if (s.playing) { if (z === 'gorge' && prev === 'vault') drop(); else { calm(); if (z === 'sea' && prev === 'neon' || z === 'spring' && prev === 'stars') years++; const p = SPACE[z], w = nextBeat(); enter(z, () => arrange(z, w, p.fresh ? .02 : .05, p.fresh ? START[z] ?? 0 : -1)); if (z === 'torii') { play('iki', { gain: .5, when: w, pan: -.1, out: N.music }); play('od', { gain: .6, when: w, out: N.music }); play('od', { gain: .28, rate: 1.02, when: w + .72, out: N.music }); } else if (z === 'castle') { play('ki', { gain: .3, when: w }); play('kaze', { gain: .5, when: w + 4 * BAR, pan: .25, out: N.music }); } else if (p.fresh && z !== 'vault' && z !== 'mill') play('ki', { gain: .42, when: w }); } } else if (state === 'title') settle(z, .35); }
      if (state === 'title') wait(t); if (!s.playing) { life(s); return; } first = false;
      if (!!s.bolt !== bolt) { bolt = !!s.bolt; if (tension < 1) arrange(place, t + .02, .06); if (bolt && B.sparks && !N.amb.sparks.src) N.amb.sparks.src = loopSrc(B.sparks, N.amb.sparks, t); to(N.amb.sparks.gain, bolt ? .3 : 0, .1); }
      // a step more: the players who come with it fall in on the next bar line
      const n = Math.max(1, s.step | 0); if (n !== hard && tension < 2) { hard = n; arrange(place, Math.max(t0, t0 + Math.ceil((t + .03 - t0) / BAR) * BAR), .05); }
      if (z === 'vault') { const eta = (s.hall ?? INDOOR.S1 - s.S) / Math.max(4, s.speed); if (tension < 1 && eta < RISE + HUSH) climb(eta); if (tension === 1 && eta < HUSH) { tension = 2; hush(); } }
      const q = SEASON[z]; if (q !== season) { if (season) stampAt = now + .2; season = q; } if (stampAt && now > stampAt) { stampAt = 0; FX.stamp(); }
      // the boats under him: his weight on the gangplank between two hulls, timber and chains when they feel like it
      const h = hull(); if (h && h.id !== plank) { plank = h.id; if (tension < 2 && s.speed > 6) play('clack', { gain: .14, rate: rv(.08), pan: side(.4) }); } if (now > squeak) { squeak = now + 3 + Math.random() * 5; world(() => { if (Math.random() < .5) timber(.14, rv(.1)); else play('chain', { gain: .12, rate: rv(.12), pan: side(.6) }); }); }
      if (z === 'torii') { const k = Math.floor((s.S - gates.s0) / gates.step); if (k !== gate) { gate = k; if (k >= 0 && s.S < gates.s1 && !soon('gate', .085)) play('gate', { gain: .3, rate: rv(.05) * (.8 + .4 * fast), pan: k & 1 ? .35 : -.35 }); } }
      if (z === 'mill' && now - (last.struck ?? -9) > 2.6) { const b = (t - t0) / BAR, w = t0 + Math.ceil(b) * BAR; if (w - t < .09) { last.struck = now; const x = side(); world(() => { play('struck', { gain: .42, when: w, pan: x }); play('fuigo', { gain: .3, when: w + BEAT * 2, pan: x }); }); } }
      life(s);
    },
  };
  return api;
  // what happens by itself in a place: birds, bells, wind chimes; and a burst for every flash of the fireworks (weather.js): 80 to 250 m away, so it is heard a quarter to three quarters of a second after it is seen, the later the softer
  function life() { world(alive); }
  function alive() {
    const L = (SPACE[place] || SPACE.title).now; for (let i = 0; i < L.length; i++) if (now > (due.get(L[i][0]) ?? 1e9)) { const [n, , a, b, gain] = L[i]; due.set(n, now + a + Math.random() * (b - a)); if (tension > 1) continue; if (n === 'joya') FX.joya(); else play(n, { gain: gain * rv(.2) * (state === 'title' ? .65 : 1), rate: rv(.04), pan: side(.8) }); }
    const f = ctx.mods.weather?.flash ?? 0; if (f > .9 && shine < .9) { const d = 80 + Math.random() * 170; FX.shell(side(.7), (250 - d) / 170 * (place === 'neon' ? .8 : 1.3), d / 343); } shine = f;
  }
}

