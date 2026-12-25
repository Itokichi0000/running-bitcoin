// Web Audio runtime: stem transport + arrangement that follows the city, effects, ambience.
import { SR } from './dsp.js';
import { BAR, BEAT, LEN } from './music.js';
import { MIX, SPACE } from './mixer.js';
import { INDOOR } from '../config.js';
import WORKER from 'worker:./worker.js';

const STEM = Object.keys(MIX.spring), COINS = [-8, -5, -3, 0, 2, 4, 7, 9, 12], RISE = 4, HUSH = .42;
const MUSIC = .64;                                              // the music stays under the effects (checked by tests/mix.mjs)
export default function build(ctx) {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC || ctx.manual) return {};
  let ac = null, muted = false, paused = false, state = 'title', zone = 'spring', B = {}, N = null, src = [], t0 = 0, musicOn = false, tension = 0, riser = null, clackD = 0, sirenAt = 6, now = 0, ready = false; const raw = new Map();
  try { muted = localStorage.getItem('rb-mute') === '1'; } catch {} setTimeout(() => ctx.mods.ui?.mute?.(muted), 0);

  // --- synthesis off the main thread ------------------------------------------------------------------------------------------
  const got = (n, L, R) => { raw.set(n, [L, R]); if (ac) toBuffer(n); };
  function toBuffer(n) { const [L, R] = raw.get(n); raw.delete(n); const b = ac.createBuffer(R ? 2 : 1, L.length, SR); b.copyToChannel(L, 0); if (R) b.copyToChannel(R, 1); B[n] = b; if (n === 'ir' && N) N.conv.buffer = b; if (!musicOn) begin(); else if (STEM.includes(n)) { const w = nextBeat(); src.push(loopSrc(b, N.stems[n], w, w - t0)); } }
  const finished = () => { ready = true; };
  // No worker allowed: the main thread does it. The effects, the drums and the bass (short jobs) at once, so that there is music from the start; the long stems take up to a second or two each and would freeze a run:
  // they are made one by one while the title or the end panel is standing still
  let slow = false, since = 0; const LONG = /^(keys|guitar|lead|strings|arp|pad)$/, rest = ms => new Promise(r => setTimeout(r, ms));
  async function fallback() { slow = true; const { JOBS, renderJob } = await import('./worker.js'); for (const long of [false, true]) for (let i = 0; i < JOBS.length; i++) { if (LONG.test(JOBS[i][0]) !== long) continue; while (long && (state === 'play' || !window.RB?.bootMs || performance.now() - since < 2500)) await rest(300); renderJob(i, got); await rest(30); } finished(); }
  try { const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })), w = new Worker(url); w.onmessage = e => { if (e.data) got(...e.data); else { finished(); w.terminate(); URL.revokeObjectURL(url); } }; w.onerror = e => { e.preventDefault?.(); if (!raw.size && !Object.keys(B).length) fallback(); }; } catch { fallback(); }

  // --- graph ----------------------------------------------------------------------------------------------------------------------
  const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  function graph() {
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = .003; lim.release.value = .16; lim.connect(ac.destination);
    const out = G(muted ? 0 : .85, lim), master = G(1, out), conv = ac.createConvolver(); conv.normalize = false; const wet = G(.85, master); conv.connect(wet); if (B.ir) conv.buffer = B.ir;
    const music = G(MUSIC, master), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .6; lp.frequency.value = 20000; lp.connect(music); const send = G(0, conv); lp.connect(send); const duck = G(1, lp);
    const sfx = G(1, master), sfxSend = G(.03, conv); sfx.connect(sfxSend); const stems = {}; for (const s of STEM) stems[s] = G(0, s === 'kick' || s === 'top' ? lp : duck); const amb = {}; for (const a of ['city', 'wind', 'rumble', 'crowd']) amb[a] = G(0, master); const depth = G(0, duck.gain);
    N = { lim, out, master, conv, wet, music, lp, send, duck, sfx, sfxSend, stems, amb, depth };
  }
  const to = (p, v, tc = .08, at = ac.currentTime) => { p.cancelScheduledValues(at); p.setTargetAtTime(v, at, tc); };
  const loopSrc = (b, out, when, off = 0) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(out); s.start(when, off % b.duration); return s; };

  // --- music transport ----------------------------------------------------------------------------------------------------------
  function section(bar, when) { for (const s of src) try { s.stop(when); } catch {} src = STEM.filter(k => B[k]).map(k => loopSrc(B[k], N.stems[k], when, bar * BAR)); src.push(loopSrc(B.duck, N.depth, when)); t0 = when - bar * BAR; }
  function levels(z, tc = .08, at = ac.currentTime) { const m = MIX[z], s = SPACE[z]; for (const k of STEM) to(N.stems[k].gain, m[k] ?? 0, tc, at); to(N.lp.frequency, s.lp, tc * 1.3, at); to(N.send.gain, s.send, tc, at); to(N.depth.gain, s.duck, tc, at); }
  function ambience(z, tc = .35) { const s = SPACE[z]; to(N.amb.city.gain, s.city * .3, tc); to(N.amb.crowd.gain, s.crowd * .32, tc); amb = s; const tun = z === 'torii' || z === 'vault' || z === 'mill'; to(N.sfxSend.gain, tun ? .34 : .025, .12); } let amb = SPACE.title;
  const nextBeat = () => { const t = ac.currentTime + .02; return t0 + Math.ceil((t - t0) / BEAT) * BEAT; };
  function begin() { // music can start: unlocked and the rhythm section is rendered (the other stems join on the beat)
    if (!ac || !N || ['duck', 'kick', 'top', 'bass', 'keys', 'rumble', 'wind', 'city', 'crowd'].some(k => !B[k] && !(slow && k === 'keys'))) return; musicOn = true; for (const a in N.amb) if (!N.amb[a].src) N.amb[a].src = loopSrc(B[a], N.amb[a], ac.currentTime, Math.random() * 5); section(0, ac.currentTime + .04); levels(state === 'play' ? zone : state, .03); ambience(state === 'play' ? zone : state); }
  function drop() { if (riser) { try { riser.stop(); } catch {} riser = null; } tension = 0; const t = ac.currentTime + .015; N.master.gain.cancelScheduledValues(t); N.master.gain.setValueAtTime(1, t); section(8, t); N.music.gain.cancelScheduledValues(t); N.music.gain.setValueAtTime(MUSIC, t); levels('gorge', .004, t); play('impact', { gain: .62 }); }
  function hush() { const t = ac.currentTime; N.music.gain.cancelScheduledValues(t); N.music.gain.setTargetAtTime(0, t, .012); to(N.master.gain, .16, .02); if (riser) { try { riser.stop(t + .03); } catch {} riser = null; } }
  function calm() { if (riser) { try { riser.stop(); } catch {} riser = null; } if (tension > 1) { to(N.music.gain, MUSIC, .05); to(N.master.gain, 1, .05); } tension = 0; }

  // --- one-shots ------------------------------------------------------------------------------------------------------------------
  function play(n, { gain = 1, rate = 1, pan = 0, when = 0, out = N?.sfx, panTo } = {}) { if (!ac || !B[n] || ac.state !== 'running') return null; const s = ac.createBufferSource(); s.buffer = B[n]; s.playbackRate.value = rate; const g = G(gain, out); const t = when || ac.currentTime; if ((pan || panTo !== undefined) && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; if (panTo !== undefined) p.pan.linearRampToValueAtTime(panTo, t + B[n].duration); s.connect(p); p.connect(g); } else s.connect(g); s.start(t); s.onended = () => g.disconnect(); return s; }
  const rv = (a = .06) => 1 + (Math.random() * 2 - 1) * a; let lastStep = 0, lastCoin = 0, sliding = null;
  const FX = { jump: a => { if (sliding) { const { s, t } = sliding; try { s.stop(Math.max(ac.currentTime + .03, t)); } catch {} sliding = null; } play('jump', { gain: a ? .8 : .6, rate: a ? .8 : rv() }); }, land: k => play('land', { gain: .3 + .5 * (k || 0), rate: rv() }), slide: () => { const s = play('slide', { gain: .5, rate: rv() }); sliding = s && { s, t: ac.currentTime + .12 }; },
    near: t => { play(t === 'lintel' ? 'passHi' : 'passLo', { gain: .8, rate: 1.12 }); play('lane', { gain: .34, rate: 1.5 }); }, lane: d => play('lane', { gain: .44, rate: rv(.08), pan: -.5 * d, panTo: .6 * d }), pass: t => play(t === 'lintel' ? 'passHi' : 'passLo', { gain: t === 'lintel' ? .6 : .26, rate: rv(.08) }), bump: () => play('bump', { gain: .75, rate: rv() }),
    hit: () => { play('hit', { gain: .85 }); dip(.35, .5); }, shield: () => { play('shield', { gain: .8 }); dip(.5, .4); }, dead: () => play('dead', { gain: .74 }), pickup: t => play(t === 'bolt' ? 'bolt' : 'wallet', { gain: .6 }), lap: () => play('lap', { gain: .5 }),
    // every foot has its own two samples, so left and right stay audible as a pair
    step: (bed, side) => { lastStep ^= 1; const r = side > 0 ? 0 : 1; play(bed ? 'gravel' + r : 'step' + (r + 2 * (Math.random() < .5 ? lastStep : 0)), { gain: (bed ? .34 : .25) * (.88 + Math.random() * .24), rate: rv(.05), pan: .14 * (side || 0) }); } };
  // a swipe starts the game before the finger is lifted, and only the lift counts as a touch that may switch sound on (iOS also takes it away for a phone call): every touch and key asks again until it runs
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => { if (ac && ac.state !== 'running' && !paused && !document.hidden) ac.resume()?.catch?.(() => {}); }, true);
  // a tab in the background is silent, whatever the game is doing
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (!paused) ac.resume(); });
  // the oncoming boat on the outer track: a whoosh when its front arrives, then its wheels as long as it is next to us
  let rush = null, rushOn = false; function passing(b) {
    if (!b || !B.rumble || !ac.createStereoPanner) return; if (!rush) { if (b.k < .01) return; const p = ac.createStereoPanner(), g = G(0, p), f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 160; f.connect(g); p.connect(N.master); const s = loopSrc(B.rumble, f, ac.currentTime, Math.random() * 5); s.playbackRate.value = 1.9; g.connect(N.sfxSend); rush = { p, g, s }; }
    const pan = Math.max(-.85, Math.min(.85, b.x / 11)); if (b.k > .06 !== rushOn) { rushOn = !rushOn; if (rushOn) play('passHi', { gain: .55, rate: .62, pan: pan * .6, panTo: pan }); } const t = ac.currentTime; rush.g.gain.setTargetAtTime(b.k * .30, t, .07); rush.p.pan.setTargetAtTime(pan, t, .1); rush.s.playbackRate.setTargetAtTime(1.3 + Math.min(1, b.v / 55) * .9, t, .2); }
  function dip(f, back) { if (!musicOn || tension > 1) return; const p = N.lp.frequency, t = ac.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(700, t, .015); p.setTargetAtTime(SPACE[zone].lp, t + f, back * .4); }

  return {
    unlock() { if (!ac) { try { ac = new AC({ sampleRate: SR, latencyHint: 'interactive' }); } catch { ac = new AC(); } graph(); for (const n of [...raw.keys()]) toBuffer(n); } if (ac.state !== 'running') ac.resume?.(); },
    get context() { return ac; }, get ready() { return ready; }, debug: () => ({ state: ac?.state, zone, tension, musicOn, buffers: Object.keys(B).length, bar: ac ? ((ac.currentTime - t0) % LEN) / BAR : 0, master: N?.master, lim: N?.lim, nodes: N }),
    coin(c) { if (!ac || ac.currentTime - lastCoin < .04) return; lastCoin = ac.currentTime; const k = Math.max(0, (c | 0) - 1), semi = k < COINS.length ? COINS[k] : [9, 12, 7, 12][k % 4]; play('coin', { gain: .34, rate: 2 ** (semi / 12), pan: rv(.2) - 1 }); },
    sfx(n, a, b) { if (ac) FX[n]?.(a, b); },
    state(s) { const prev = state; state = s; since = performance.now(); if (!ac || !musicOn) return; if (s === 'play') { calm(); section(0, ac.currentTime + .03); levels(zone, .02); ambience(zone); }
      else if (s === 'over') { calm(); const t = ac.currentTime; for (const x of src) { x.playbackRate.cancelScheduledValues(t); x.playbackRate.setValueAtTime(1, t); x.playbackRate.linearRampToValueAtTime(.02, t + .95); } to(N.lp.frequency, 260, .4); setTimeout(() => { if (state === 'over' && ac) { levels('over', .01); N.lp.frequency.cancelScheduledValues(ac.currentTime); N.lp.frequency.setValueAtTime(120, ac.currentTime); to(N.lp.frequency, SPACE.over.lp, 1); section(4, ac.currentTime + .02); ambience('over'); } }, 1250); } else if (prev !== s) { levels(s, .3); ambience(s); } },
    pause(v) { paused = v; if (ac) v ? ac.suspend() : ac.resume(); },
    toggleMute() { muted = !muted; try { localStorage.setItem('rb-mute', muted ? '1' : '0'); } catch {} if (N) to(N.out.gain, muted ? 0 : .85, .02); return muted; },
    update(dt, s) {
      now += dt; const z = s.zone || zone; if (!ac || !musicOn || paused) { zone = z; return; }
      const v = s.playing ? Math.min(1, s.speed / 34) : .25; to(N.amb.wind.gain, amb.wind * v * v * .55, .2); to(N.amb.rumble.gain, amb.rumble * (.12 + .2 * v), .2); passing(s.beside);
      if (z !== zone) { const prev = zone; zone = z; if (s.playing) { if (z === 'gorge' && prev === 'vault') drop(); else { calm(); const tun = z === 'torii' || z === 'vault' || z === 'mill'; levels(z, z === 'torii' ? .07 : tun ? .5 : .05, tun ? ac.currentTime : nextBeat()); } } ambience(z); }
      if (s.playing && z === 'vault') { const eta = (INDOOR.S1 - s.S) / Math.max(4, s.speed); if (tension < 1 && eta < RISE + HUSH) { tension = 1; const off = Math.max(0, RISE + HUSH - eta); riser = play('riser', { gain: .55, out: N.music }); if (riser && off > .3) { riser.stop(); const r = ac.createBufferSource(); r.buffer = B.riser; r.connect(G(.55, N.music)); r.start(0, off); riser = r; } } if (tension === 1 && eta < HUSH) { tension = 2; hush(); } }
      if (s.playing) { clackD += s.speed * .36 * dt; if (clackD > 12) { clackD -= 12; play('clack', { gain: .13 * amb.rumble + .05, rate: rv(.05), pan: rv(.5) - 1 }); } if (now > sirenAt && (z === 'spring' || z === 'matsuri' || z === 'castle')) { sirenAt = now + 38 + Math.random() * 30; const d = Math.random() < .5 ? -1 : 1; play('siren', { gain: .2, pan: -.8 * d, panTo: .7 * d }); } }
    },
  };
}
