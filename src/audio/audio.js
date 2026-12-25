// ---------------------------------------------------------------------------
// Sound of the game: Web Audio at run time. The sounds themselves are worked out in a worker while the world is built (worker.js: music.js + sfx.js, about 7 s of one core, 115 MB).
//
// ctx.mods.audio
//   unlock()  from a touch or key     state('title'|'play'|'over')     pause(on)     toggleMute() -> muted     context, ready, debug()
//   update(dt, { S, zone, speed, playing, dead, bolt, beside })  every frame: arrangement by place, beds, the riser before the gorge, boats, birds, bells, fireworks
//   coin(combo)       koban: climbs the scale of the place, two octaves in eleven coins
//   sfx(name, a, b)   nothing is ever missing: unknown names are silent
//       jump(high)  land(0..1)  slide()  lane(-1|1)  step(onWater, -1 left | 1 right)  bump()  near(type)  pass(type)  hit(n)  shield()  dead()  pickup('bolt'|'shield')      him
//       lap(n)      bell of the water gate, a tower of bells every fourth year; without n: a mark on the way (record, kilometre)
//       clap()  wooden clappers, for buttons (every button of #ui does it by itself)     stamp(delay s)  season seal (comes by itself when the season changes)     wind()  the spring is wound up (comes by itself at the start)
//       struck(gain)  a new block is struck in the mill     shell(pan, big, delay)  a firework bursts (comes by itself with every flash of mods.weather)     hyu(pan)  a shell climbs
//       groan() chain() furin() crow() warbler() toll()  things of the world          danger(on)  the next hit cannot be paid: only his clockwork and a low drum keep their level
//   gates             { s0, s1, step } the row of gates in the forest: he hears each of them go by over his head (set it to where they stand)
//   beat              beats since the first bar of the music that sounds now (160 a minute, 4 to the bar), or -1: lets hammers, lanterns, neon signs and dancers move in time
//
// How the music works: every stem is a loop; one clock (t0 = time of bar 0) for all. A place starts the stems it needs in step with that clock, or, if it is marked `fresh`, sets the clock back to bar 0 on the next beat.
// The leap into the gorge: 4 s of riser timed by speed and distance, .42 s of silence, and bar 0 of the hook in the very frame in which he comes out into the light.
// ---------------------------------------------------------------------------
import { SR } from './dsp.js';
import { BAR, BEAT, BARS, KEY, RISE, ladder } from './music.js';
import { WIND, BEDS } from './sfx.js';
import { MIX, SPACE, DRY, START, BOLT, BOLT_ADD, YEARS } from './mixer.js';
import { INDOOR, ZONES } from '../config.js';
import WORKER from 'worker:./worker.js';

const HUSH = .42, MUSIC = .8;                                      // MUSIC: the music stays under the effects (checked by tests/mix.mjs)
const SEASON = Object.fromEntries(ZONES.map(o => [o.id, o.season]));
const LADDER = Object.fromEntries(Object.keys(KEY).map(k => [k, ladder(k)])), NEED = ['duck', 'tokei', 'sabi', 'shoA', 'don', 'tetsuke', 'subA', 'haru'];
export default function build(ctx) {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC || ctx.manual) return {};
  let ac = null, muted = false, paused = false, state = 'title', zone = 'spring', N = null, t0 = 0, musicOn = false, tension = 0, riser = null, now = 0, ready = false, years = 0, bolt = false, low = false, place = '', season = '', cutoff = 20000;
  const raw = new Map(), B = {}, on = new Map(), due = new Map();        // B: finished sounds   on: stem -> { s, g } that sounds now   due: single sounds of the place -> time
  try { muted = localStorage.getItem('hikyaku-mute') === '1'; } catch {} setTimeout(() => ctx.mods.ui?.mute?.(muted), 0);

  // --- synthesis off the main thread ------------------------------------------------------------------------------------------
  const got = (n, L, R, rate) => { raw.set(n, [L, R, rate]); if (ac) toBuffer(n); };
  function toBuffer(n) { const [L, R, rate] = raw.get(n); raw.delete(n); const b = ac.createBuffer(R ? 2 : 1, L.length, rate); b.copyToChannel(L, 0); if (R) b.copyToChannel(R, 1); B[n] = b; if (n === 'ir') N.conv.buffer = b; if (!musicOn) begin(); else { if (BEDS.includes(n)) beds(place); if (levelOf(place, n) && !on.has(n)) arrange(place, nextBeat(), .05); } }
  const finished = () => { ready = true; };
  // No worker allowed: the main thread does it. What title and start need at once, the long stems one by one while the title or the end panel is standing still, so that they never freeze a run
  let since = 0; const rest = ms => new Promise(r => setTimeout(r, ms));
  async function fallback() { const { JOBS, ORDER, renderJob } = await import('./worker.js'), first = JOBS.length - ORDER.length + NEED.length; for (let i = 0; i < JOBS.length; i++) { while (i >= first && (state === 'play' || !window.RB?.bootMs || performance.now() - since < 2500)) await rest(300); renderJob(i, got); await rest(30); } finished(); }
  try { const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })), w = new Worker(url); w.onmessage = e => { if (e.data) got(...e.data); else { finished(); w.terminate(); URL.revokeObjectURL(url); } }; w.onerror = e => { e.preventDefault?.(); if (!raw.size && !Object.keys(B).length) fallback(); }; } catch { fallback(); }

  // --- graph ----------------------------------------------------------------------------------------------------------------------
  const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  function graph() {
    // last stage: nothing below 22 Hz (it only moves the cone), a limiter, and a soft ceiling, because the limiter of the browser adds gain of its own and lets the first 3 ms of a drum through
    const top = ac.createWaveShaper(), ceil = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 1.6, a = Math.abs(x); ceil[i] = Math.sign(x) * (a < .7 ? a : .7 + .26 * Math.tanh((a - .7) / .26)); } top.curve = ceil; top.connect(ac.destination);
    const lim = ac.createDynamicsCompressor(), hp = ac.createBiquadFilter(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = .003; lim.release.value = .16; lim.connect(G(1 / 1.6, top)); hp.type = 'highpass'; hp.frequency.value = 22; hp.connect(lim);
    const out = G(muted ? 0 : .85, hp), master = G(1, out), conv = ac.createConvolver(); conv.normalize = false; const wet = G(.85, master); conv.connect(wet);
    const music = G(MUSIC, master), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .6; lp.frequency.value = 20000; lp.connect(music); const send = G(0, conv); lp.connect(send); const duck = G(1, lp), depth = G(0, duck.gain);
    const sfx = G(1, master), hall = G(.03, conv); sfx.connect(hall); const amb = {}; for (const a of BEDS) amb[a] = G(0, master);
    N = { top, lim, out, master, conv, wet, music, lp, send, duck, depth, sfx, hall, amb };
  }
  const to = (p, v, tc = .08, at = ac.currentTime) => { p.cancelScheduledValues(at); p.setTargetAtTime(v, at, tc); };
  const loopSrc = (b, out, when, off = 0) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(out); s.start(Math.max(0, when), ((off % b.duration) + b.duration) % b.duration); return s; };

  // --- music transport ----------------------------------------------------------------------------------------------------------
  const levelOf = (z, k) => { let v = MIX[z]?.[k] ?? 0; const y = YEARS[z]; if (y && state === 'play') for (let i = 0; i < Math.min(years, y.length); i++) v = Math.max(v, y[i][k] ?? 0); if (bolt && z !== 'vault') v = Math.max(v * (BOLT[k] ?? 1), BOLT_ADD[k] ?? 0); if (low && !DRY.has(k) && k !== 'tokei') v *= .62; return v; };
  const nextBeat = () => { const t = ac.currentTime + .02; return Math.max(t0, t0 + Math.ceil((t - t0) / BEAT) * BEAT); };
  const drop1 = (v, when, tc) => { v.g.gain.cancelScheduledValues(when); v.g.gain.setTargetAtTime(0, when, tc); try { v.s.stop(when + tc * 7); } catch {} v.s.onended = () => v.g.disconnect(); };
  // brings the stems to the levels of place z at time `when`. bar: start again from there
  function arrange(z, when, tc = .05, bar = -1) {
    const p = SPACE[z]; if (bar >= 0) { t0 = when - bar * BAR; for (const [k, v] of on) drop1(v, when, .012); on.clear(); if (N.pump) try { N.pump.stop(when); } catch {} N.pump = loopSrc(B.duck, N.depth, when); }
    for (const k in BARS) { const v = levelOf(z, k), o = on.get(k); if (o) { if (v) to(o.g.gain, v, tc, when); else { drop1(o, when, tc); on.delete(k); } } else if (v && B[k]) { const g = G(bar >= 0 ? v : 0, DRY.has(k) ? N.lp : N.duck), s = loopSrc(B[k], g, when, when - t0); if (bar < 0) g.gain.setTargetAtTime(v, when, tc); on.set(k, { s, g }); } }
    to(N.lp.frequency, cutoff = low ? Math.min(p.lp, 5200) : p.lp, tc * 1.3, when); to(N.send.gain, p.send, tc, when); to(N.depth.gain, p.duck, tc, when);
  }
  function beds(z, tc = .35) { const p = SPACE[z]; for (const k of BEDS) { const v = p.beds[k] ?? 0, a = N.amb[k]; if (k === 'sparks') continue; if (v && B[k] && !a.src) a.src = loopSrc(B[k], a, ac.currentTime, Math.random() * 5); if (k !== 'air') { to(a.gain, v * .5, tc); if (!v && a.src) { a.src.stop(ac.currentTime + tc * 8); a.src = null; } } } to(N.hall.gain, p.hall, .12); }
  function enter(z, how) { place = z; due.clear(); for (const [n, first] of SPACE[z].now) due.set(n, now + first * (.8 + Math.random() * .4)); beds(z); how?.(); }
  const begin = () => { if (!ac || !N || musicOn || NEED.some(k => !B[k])) return; musicOn = true; const z = state === 'play' ? zone : state; enter(z, () => arrange(z, ac.currentTime + .05, .05, 0)); };        // unlocked, and what the start needs is there: the other stems join on the beat
  const free = () => { if (riser) { try { riser.stop(ac.currentTime + .03); } catch {} riser = null; } };
  function drop() { free(); tension = 0; const t = ac.currentTime + .015; for (const p of [[N.master.gain, 1], [N.music.gain, MUSIC]]) { p[0].cancelScheduledValues(t); p[0].setValueAtTime(p[1], t); } enter('gorge', () => arrange('gorge', t, .004, 0)); play('impact', { gain: .62 }); }
  function hush() { const t = ac.currentTime; N.music.gain.cancelScheduledValues(t); N.music.gain.setTargetAtTime(0, t, .012); to(N.master.gain, .16, .02); free(); }
  function calm() { free(); if (tension > 1) { to(N.music.gain, MUSIC, .05); to(N.master.gain, 1, .05); } tension = 0; }
  function climb(eta) { tension = 1; const off = Math.max(0, RISE + HUSH - eta); if (!B.riser) return; const r = ac.createBufferSource(); r.buffer = B.riser; r.connect(G(.6, N.music)); r.start(0, off); riser = r; }

  // --- one-shots ------------------------------------------------------------------------------------------------------------------
  function play(n, { gain = 1, rate = 1, pan = 0, when = 0, out = N?.sfx, panTo } = {}) { if (!ac || !B[n] || ac.state !== 'running') return null; const s = ac.createBufferSource(); s.buffer = B[n]; s.playbackRate.value = rate; const g = G(gain, out); const t = when || ac.currentTime; if ((pan || panTo !== undefined) && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; if (panTo !== undefined) p.pan.linearRampToValueAtTime(panTo, t + B[n].duration); s.connect(p); p.connect(g); } else s.connect(g); s.start(t); s.onended = () => g.disconnect(); return s; }
  const rv = (a = .06) => 1 + (Math.random() * 2 - 1) * a, side = (a = .5) => (Math.random() * 2 - 1) * a, last = {}, soon = (k, s) => { if (now - (last[k] ?? -9) < s) return true; last[k] = now; return false; };
  const gates = { s0: 684, s1: 796, step: 4 }; let gate = 0; let other = 0, lastCoin = 0, sliding = null, fast = .5, planks = 0, squeak = 0, shine = 0, stampAt = 0, breeze = -1;
  function dip(f, back) { if (!musicOn || tension > 1) return; const p = N.lp.frequency, t = ac.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(700, t, .015); p.setTargetAtTime(cutoff, t + f, back * .4); }
  const timber = (g, k) => { if (!soon('groan', .5)) play('groan' + (Math.random() < .5 ? 0 : 1), { gain: g, rate: rv(.14) * k, pan: side(.3) }); };
  const FX = {
    jump: a => { if (sliding) { const { s, t } = sliding; try { s.stop(Math.max(ac.currentTime + .03, t)); } catch {} sliding = null; } play('jump', { gain: a ? .85 : .62, rate: a ? .84 : rv() }); if (a) play('splash0', { gain: .5, rate: .8 }); },
    land: k => { k = k || 0; if (wet) { play('splash1', { gain: .5 + .4 * k, rate: .78 }); return; } play('land', { gain: .32 + .5 * k, rate: rv() }); if (k > .55) timber(.16 + .3 * k, .92); if (place === 'castle') play('snow0', { gain: .5, rate: .8 }); },
    slide: () => { const s = play('slide', { gain: .52, rate: rv() }); sliding = s && { s, t: ac.currentTime + .12 }; },
    near: t => { play(t === 'lintel' ? 'passHi' : 'passLo', { gain: .8, rate: 1.12 }); play('lane', { gain: .4, rate: 1.4 }); play('coin', { gain: .16, rate: 2 }); }, lane: d => play('lane', { gain: .5, rate: rv(.08), pan: -.5 * d, panTo: .6 * d }), pass: t => play(t === 'lintel' ? 'passHi' : 'passLo', { gain: t === 'lintel' ? .6 : .26, rate: rv(.08) }), bump: () => play('bump', { gain: .75, rate: rv() }),
    hit: () => { play('hit', { gain: .85 }); dip(.35, .5); }, shield: () => { play('shield', { gain: .8 }); dip(.5, .4); }, dead: () => play('dead', { gain: .8 }), pickup: t => { if (t === 'bolt') { play('bolt', { gain: .7 }); dip(.12, .4); } else play('charm', { gain: .62 }); },
    lap: n => { if (n === undefined) { play('mark', { gain: .5 }); return; } play(n % 4 ? 'lap' : 'bells', { gain: n % 4 ? .7 : .8 }); for (let i = 0; i < (n % 4 ? 2 : 4); i++) play('hyu', { gain: .13, rate: rv(.12), pan: side(.8), when: ac.currentTime + i * .33 }); },
    // every foot has its own two samples, so left and right stay audible as a pair; faster steps are shorter and lighter, snow and wet boards lie on top of the wood
    step: (bed, s) => { wet = !!bed; other ^= 1; const r = s > 0 ? 0 : 1, pan = .14 * (s || 0), v = .88 + Math.random() * .24; if (bed) { play('splash' + r, { gain: .34 * v, rate: rv(.08) * 1.15, pan }); return; } const snow = place === 'castle'; play('step' + (r + 2 * (Math.random() < .5 ? other : 0)), { gain: (.30 - .05 * fast) * v * (snow ? .55 : 1), rate: rv(.05) * (.94 + .14 * fast), pan }); if (snow) play('snow' + r, { gain: .24 * v, rate: rv(.08), pan }); else if (place === 'neon') play('splash' + r, { gain: .07 * v, rate: 1.5 * rv(.1), pan }); },
    clap: () => soon('clap', .08) || play('clap', { gain: .5, rate: rv(.03) }), stamp: (delay = 0) => soon('stamp', .8) || (ac && play('stamp', { gain: .5, when: ac.currentTime + delay })), wind: () => soon('wind', .8) || play('wind', { gain: .62 }), struck: (g = .5) => { last.struck = now; play('struck', { gain: g, rate: rv(.01), pan: side() }); },
    shell: (pan = 0, big = 0, delay = .22) => { if (!soon('shell', .13) && ac) play('shell' + (Math.random() < .4 ? 1 : 0), { gain: (.26 + .2 * big) * rv(.3), rate: rv(.22) * (big ? .85 : 1), pan, when: ac.currentTime + delay }); }, hyu: (pan = 0) => play('hyu', { gain: .16, rate: rv(.1), pan }),
    groan: () => timber(.4, 1), chain: () => play('chain', { gain: .3, rate: rv(.1), pan: side() }), furin: () => play('furin' + (Math.random() < .5 ? 0 : 1), { gain: .24, pan: side(.8) }), crow: () => play('karasu', { gain: .3, pan: side(.7) }), warbler: () => play('uguisu', { gain: .34, pan: side(.7) }), toll: () => play('toll', { gain: .5 }),
    danger: v => { if (low === !!v) return; low = !!v; if (musicOn && state === 'play' && tension < 1) arrange(place, nextBeat(), .2); },
  }; let wet = false;
  // a swipe starts the game before the finger is lifted, and only the lift counts as a touch that may switch sound on (iOS also takes it away for a phone call): every touch and key asks again until it runs
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => { if (ac && ac.state !== 'running' && !paused && !document.hidden) ac.resume()?.catch?.(() => {}); }, true);
  // wooden clappers for every button of the screen (not the one that starts: there the spring is wound up)
  addEventListener('click', e => { if (ac && e.target?.closest?.('#ui button') && !e.target.closest('.go')) FX.clap(); }, true);
  // a tab in the background is silent, whatever the game is doing
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (!paused) ac.resume(); });
  // somebody else's boat comes towards him on the outer lane: bow wave and timber as long as it is beside him
  let rush = null, rushOn = false; function passing(b) {
    if (!b || !B.water || !ac.createStereoPanner) return; if (!rush) { if (b.k < .01) return; const p = ac.createStereoPanner(), g = G(0, p), f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 220; f.connect(g); p.connect(N.master); const s = loopSrc(B.water, f, ac.currentTime, Math.random() * 5); g.connect(N.hall); rush = { p, g, s }; }
    const pan = Math.max(-.85, Math.min(.85, b.x / 11)); if (b.k > .06 !== rushOn) { rushOn = !rushOn; if (rushOn) { play('passLo', { gain: .5, rate: .6, pan: pan * .6, panTo: pan }); play('clack', { gain: .2, rate: rv(.1), pan }); } } const t = ac.currentTime; rush.g.gain.setTargetAtTime(b.k * .5, t, .07); rush.p.pan.setTargetAtTime(pan, t, .1); rush.s.playbackRate.setTargetAtTime(1.2 + Math.min(1, b.v / 55) * .8, t, .2); }

  return {
    unlock() { if (!ac) { try { ac = new AC({ sampleRate: SR, latencyHint: 'interactive' }); } catch { ac = new AC(); } graph(); for (const n of [...raw.keys()]) toBuffer(n); } if (ac.state !== 'running') ac.resume?.(); },
    gates, get context() { return ac; }, get ready() { return ready; }, get beat() { return musicOn && ac.currentTime >= t0 ? (ac.currentTime - t0) / BEAT : -1; },
    debug: () => ({ state: ac?.state, zone, place, tension, musicOn, buffers: Object.keys(B).length, bar: ac ? (ac.currentTime - t0) / BAR : 0, stems: [...on.keys()], master: N?.master, lim: N?.lim, nodes: N }),
    coin(c) { if (!ac || ac.currentTime - lastCoin < .04) return; lastCoin = ac.currentTime; const L = LADDER[SPACE[place || 'spring'].key], k = Math.max(0, (c | 0) - 1), semi = k < L.length ? L[k] : L[L.length - 1 - [0, 2, 3, 1][k % 4]]; play('coin', { gain: .34 - .006 * semi, rate: 2 ** (semi / 12), pan: side(.2) }); },
    sfx(n, a, b) { if (ac) FX[n]?.(a, b); },
    state(s) { const prev = state; state = s; since = performance.now(); if (!ac || !musicOn) return; const t = ac.currentTime;
      if (s === 'play') { calm(); years = 0; bolt = low = false; season = ''; to(N.amb.sparks.gain, 0, .05); for (const [, v] of on) drop1(v, t, .06); on.clear(); FX.wind(); enter(zone, () => arrange(zone, t + WIND, .02, 0)); }      // two beats of ratchet, then the first bar
      else if (s === 'over') { calm(); low = false; for (const [, { s }] of on) { s.playbackRate.cancelScheduledValues(t); s.playbackRate.setValueAtTime(1, t); s.playbackRate.linearRampToValueAtTime(.02, t + 1.15); } to(N.lp.frequency, 260, .5); beds('over', .8); setTimeout(() => { if (state === 'over' && ac) enter('over', () => arrange('over', ac.currentTime + .02, .5, 0)); }, 1900); }      // the band runs down with him
      else if (prev !== s) { calm(); enter(s, () => arrange(s, t + .05, .3, 0)); } },
    pause(v) { paused = v; if (ac) v ? ac.suspend() : ac.resume(); },
    toggleMute() { muted = !muted; try { localStorage.setItem('hikyaku-mute', muted ? '1' : '0'); } catch {} if (N) to(N.out.gain, muted ? 0 : .85, .02); return muted; },
    update(dt, s) {
      now += dt; const z = s.zone || zone; if (!ac || !musicOn || paused) { zone = z; return; } const t = ac.currentTime, P = SPACE[place] || SPACE.title;
      fast = s.playing ? Math.min(1, s.speed / 40) : .2; const w = (P.beds.air ?? 0) * fast * fast * .62; if (Math.abs(w - breeze) > .004) to(N.amb.air.gain, breeze = w, .2); passing(s.beside);
      if (z !== zone) { const prev = zone; zone = z; if (s.playing) { if (z === 'gorge' && prev === 'vault') drop(); else { calm(); if (z === 'spring' && prev === 'neon') years++; const p = SPACE[z], w = nextBeat(); enter(z, () => arrange(z, w, p.fresh ? .02 : .05, p.fresh ? START[z] ?? 0 : -1)); if (z === 'torii') play('iki', { gain: .8, when: w, out: N.music }); else if (p.fresh && z !== 'vault' && z !== 'mill') play('ki', { gain: .42, when: w }); } } }
      if (!s.playing) { life(s); return; }
      if (!!s.bolt !== bolt) { bolt = !!s.bolt; if (tension < 1) arrange(place, t + .02, .06); if (bolt && B.sparks && !N.amb.sparks.src) N.amb.sparks.src = loopSrc(B.sparks, N.amb.sparks, t); to(N.amb.sparks.gain, bolt ? .3 : 0, .1); }
      if (z === 'vault') { const eta = (INDOOR.S1 - s.S) / Math.max(4, s.speed); if (tension < 1 && eta < RISE + HUSH) climb(eta); if (tension === 1 && eta < HUSH) { tension = 2; hush(); } }
      const q = SEASON[z]; if (q !== season) { if (season) stampAt = now + .2; season = q; } if (stampAt && now > stampAt) { stampAt = 0; FX.stamp(); }
      // the boats under him: the gangplank between two hulls every 18 m, timber and chains when they feel like it
      planks += s.speed * .5 * dt; if (planks > 18) { planks -= 18; if (tension < 2) play('clack', { gain: .1, rate: rv(.08), pan: side(.4) }); } if (now > squeak) { squeak = now + 3 + Math.random() * 5; if (Math.random() < .5) timber(.14, rv(.1)); else play('chain', { gain: .12, rate: rv(.12), pan: side(.6) }); }
      if (z === 'torii') { const k = Math.floor((s.S - gates.s0) / gates.step); if (k !== gate) { gate = k; if (k >= 0 && s.S < gates.s1 && !soon('gate', .085)) play('gate', { gain: .3, rate: rv(.05) * (.8 + .4 * fast), pan: k & 1 ? .35 : -.35 }); } }
      if (z === 'mill' && now - (last.struck ?? -9) > 2.6) { const b = (t - t0) / BAR, w = t0 + Math.ceil(b) * BAR; if (w - t < .09) { last.struck = now; play('struck', { gain: .42, when: w, pan: side() }); } }
      life(s);
    },
  };
  // what happens by itself in a place: birds, bells, wind chimes; and a burst for every flash of the fireworks (weather.js)
  function life() {
    const L = (SPACE[place] || SPACE.title).now; for (let i = 0; i < L.length; i++) if (now > (due.get(L[i][0]) ?? 1e9)) { const [n, , a, b, gain] = L[i]; due.set(n, now + a + Math.random() * (b - a)); if (tension < 2) play(n, { gain, rate: rv(.04), pan: side(.8) }); }
    const f = ctx.mods.weather?.flash ?? 0; if (f > .9 && shine < .9) FX.shell(side(.7), place === 'neon' ? 0 : .8); shine = f;
  }
}

