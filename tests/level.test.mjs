// Headless fairness test: the autopilot must be able to run the golden path without a single hit or stumble,
// so the generator can never emit an impossible situation. Run: node tests/level.test.mjs [seeds] [metres]
import { Level } from '../src/game/level.js'; import { Player } from '../src/game/player.js'; import { Bot } from '../src/game/bot.js';
const seeds = +(process.argv[2] || 60), metres = +(process.argv[3] || 8000); let bad = 0, coins = 0, maxLive = 0, minutes = 0, picks = 0;
for (let seed = 1; seed <= seeds; seed++) {
  const L = new Level(seed), B = new Bot(), ev = []; const P = new Player(L, (e, ...a) => { if (e === 'hit' || e === 'dead' || e === 'bump' || (e === 'land' && a[1])) ev.push([e, Math.round(P.s), P.lane, P.state]); if (e === 'pickup') picks++; });
  P.coins = 1e6; const dt = 1 / 120; while (P.s < metres && ev.length < 4) { L.generate(P.s + 420); B.update(P, L); P.step(dt); minutes += dt / 60; L.prune(P.s - 20); maxLive = Math.max(maxLive, L.trains.length); }
  if (ev.length) { bad++; console.log('seed', seed, JSON.stringify(ev)); } coins += P.taken;
}
console.log(`${seeds} seeds x ${metres} m: ${bad} seeds with a hit | ${(coins / minutes).toFixed(0)} coins/min | ${picks} pickups | max live trains ${maxLive}`); process.exitCode = bad ? 1 : 0;
