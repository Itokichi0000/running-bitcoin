// How far do people get? Simulated players of three skills (reaction scatter, share of missed actions). node tests/balance.mjs [runs]
//   prints distance, time and coins at the end of the run; fails if beginners die at once or if good players never do
import { Level } from '../src/game/level.js'; import { Player } from '../src/game/player.js'; import { Bot } from '../src/game/bot.js'; import { makeRng } from '../src/util.js';
const runs = +(process.argv[2] || 60), q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)]; let bad = 0;
for (const [name, sigma, miss, lo, hi] of [['beginner', .13, .16, 25, 150], ['average', .10, .06, 60, 420], ['good', .075, .022, 140, 1500]]) { const D = [], M = [], C = [], H = [];
  for (let k = 1; k <= runs; k++) { const L = new Level(k * 7, k * 311 % 2040), B = new Bot({ rng: makeRng(k + 900), sigma, miss }); let over = false; const P = new Player(L, e => { if (e === 'dead') over = true; }); let t = 0; while (!over && t < 1800) { L.generate(P.s + 420); B.update(P, L); P.step(1 / 120); t += 1 / 120; L.prune(P.s - 20); } D.push(P.s); M.push(t); C.push(P.taken); H.push(P.hits); }
  const m = q(M, .5); console.log(`${name.padEnd(9)} median ${q(D, .5).toFixed(0)} m, ${m.toFixed(0)} s (quartiles ${q(M, .25).toFixed(0)}-${q(M, .75).toFixed(0)} s), ${q(C, .5)} coins, ${q(H, .5)} hits`); if (m < lo || m > hi) { bad++; console.log(`  FAIL: expected ${lo}-${hi} s`); } }
process.exitCode = bad ? 1 : 0;
