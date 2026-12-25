// Headless fairness and direction test. Run: node tests/level.test.mjs [seeds] [metres]
//   fair      the autopilot runs the golden path without a hit, a stumble or a fall, for every seed: nothing impossible is ever generated
//   reaction  between two actions on the golden path there is time to see and act
//   city      the set pieces meet their place: airborne at the tunnel mouth, sliding at the portal, calm stretches without obstacles
//   coins     what lies on the golden path can be collected by just following it; rows stay short
import { Level, HOPS, GATES, CALM } from '../src/game/level.js'; import { Player } from '../src/game/player.js'; import { Bot } from '../src/game/bot.js'; import { LOOP } from '../src/config.js'; import { mod } from '../src/util.js';
const seeds = +(process.argv[2] || 60), metres = +(process.argv[3] || 8000); let bad = 0, coins = 0, maxLive = 0, minutes = 0, picks = 0, offered = 0; const fails = [], S = {}, inc = (k, ok) => { (S[k] ||= [0, 0])[ok ? 0 : 1]++; };
let minGap = 9, acts = 0;
for (let seed = 1; seed <= seeds; seed++) {
  const S0 = (seed * 137) % LOOP, L = new Level(seed, S0), B = new Bot(), ev = []; let lastAct = -9, time = 0, prevS = S0; const P = new Player(L, (e, ...a) => { if (e === 'hit' || e === 'dead' || e === 'bump' || (e === 'land' && a[1])) ev.push([e, Math.round(P.s), P.lane, P.state, Math.round(mod(P.S, LOOP))]); if (e === 'pickup') picks++;
    if (e === 'jump' || e === 'slide' || e === 'lane') { if (P.s > 20) { minGap = Math.min(minGap, time - lastAct); acts++; } lastAct = time; } });
  P.coins = 1e6; const dt = 1 / 120, seen = new Set(); while (P.s < metres && ev.length < 4) { L.generate(P.s + 420); B.update(P, L); P.step(dt); time += dt; minutes += dt / 60; maxLive = Math.max(maxLive, L.trains.length);
    for (const c of L.coins) if (!c.extra && !c.seen && c.s < P.s - 3) { c.seen = true; if (!seen.has(c)) offered++; } L.prune(P.s - 20);
    const a = mod(prevS, LOOP), b = a + (P.S - prevS); prevS = P.S; const at = x => (x >= a && x < b) || (x + LOOP >= a && x + LOOP < b); if (P.s > 260) { for (const h of HOPS) if (at(h)) inc('hop ' + h, !P.grounded && P.y > 5); for (const [g, t] of GATES) if (at(g)) inc(t + ' ' + g, t === 'gantry' ? P.slideT > 0 : !P.grounded); for (const c of CALM) if (at(c[0] + 5)) inc('calm ' + c[0], !L.obstacles.some(o => o.lane === P.lane && o.s > P.s + 4 && o.s < P.s + (c[1] - c[0]) / 1.5 - 8)); } }
  if (ev.length) { bad++; fails.push('seed ' + seed + ' ' + JSON.stringify(ev)); } coins += P.taken;
}
for (const f of fails.slice(0, 12)) console.log(f);
console.log(`${seeds} seeds x ${metres} m: ${bad} seeds with a hit | ${(coins / minutes).toFixed(0)} coins/min, ${(100 * coins / (coins + offered)).toFixed(0)} % of the path coins | ${(acts / minutes).toFixed(0)} actions/min, shortest pause ${minGap.toFixed(2)} s | ${picks} pickups | max live trains ${maxLive}`);
for (const k in S) { const [y, n] = S[k], q = y / (y + n); console.log(`  ${k.padEnd(14)} ${(q * 100).toFixed(0).padStart(3)} % of ${y + n}`); if (q < (k.startsWith('gantry') || k.startsWith('barrier') ? .55 : .9)) { bad++; console.log('  FAIL: set piece ' + k + ' is missed too often'); } }
if (minGap < .25) { bad++; console.log('FAIL: two actions only', minGap.toFixed(2), 's apart'); } process.exitCode = bad ? 1 : 0;
