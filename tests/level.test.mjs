// Is the level fair? Run: node tests/level.test.mjs [seeds=60] [metres=8000] [first seed=1]
//   path      the autopilot runs the golden path without a hit, a stumble or a fall, for every seed; between two keys there are never less than .365 s
//   rules     every obstacle keeps the rules of its kind (tuning.js STEPS): beside a wall there is a free roof he reaches in time (of a pair of walls: the third lane), a roll has free roof to roll on, a top a place to come from, a row leaves no lane out, nothing hides behind an umbrella or a top, nothing comes before its step
//   ways      whoever stands on any roof 1.1 s before any obstacle, on the golden path or not, still has a way through with at most one key every .38 s (bot.js Ways); for a part of them the real player.js runs that way
//   events    the machines of the ring stand alone: nothing else on any lane for solo() seconds (tuning.js) before and after, beside a grille there is a free roof
//   city      the set pieces meet their place on the canal: airborne at the tunnel mouth, sliding at the portal, quiet places without obstacles
//   coins     what lies on the golden path can be collected by just following it, and there is enough of it
import { Level, HOPS, GATES, SWERVE, CALM, spots } from '../src/game/level.js'; import { Player } from '../src/game/player.js'; import { Bot, Ways, TAU, RUN, J1, J12, SL, S1, S3, S10, D1, D2, WET, V1, V13 } from '../src/game/bot.js'; import { course } from '../src/course.js'; import { mod, makeRng } from '../src/util.js'; import { runSpeed, pace, solo, known } from '../src/game/tuning.js';
const seeds = +(process.argv[2] || 60), metres = +(process.argv[3] || 8000), from = +(process.argv[4] || 1), EV = new Set(['swing', 'hammer', 'grille', 'snow', 'dragon']), S = {}, inc = (k, ok) => { (S[k] ||= [0, 0])[ok ? 0 : 1]++; }, eye = new Ways(); eye.log = [];
let bad = 0, coins = 0, offered = 0, maxLive = 0, maxObst = 0, minutes = 0, picks = 0, minGap = 9, acts = 0, met = 0, asked = 0, ran = 0; const given = new Set(); const fails = [], count = {}, say = (what, t) => { count[what] = (count[what] || 0) + 1; if (count[what] <= 4) fails.push(`${what}: ${t}`); };

// --- the rules of the kinds, for the finished level around o
function rules(L, o, seed) {
  const V = runSpeed(o.s), R = pace(o.s, 1), t = L.roofAt(o.lane, o.s, 0), at = `seed ${seed} ${o.ev || o.kind || o.type} at ${Math.round(o.s)} lane ${o.lane}`, near = (l, a, b, f = () => true) => L.obstacles.find(q => q !== o && q.lane === l && q.s > o.s + a && q.s < o.s + b && f(q)), roof = (l, a, b) => { const r = L.roofAt(l, o.s, 0); return r && r.s0 <= o.s + a && r.s1 >= o.s + b; };
  if (!t) say('rule', at + ': stands in the water'); if (o.kind && o.kind !== 'grille' && !known(o.kind, o.s)) say('rule', at + ': before its step');
  if (o.pair) { const w = L.obstacles.find(q => q.id === o.pair), l = 2 - o.lane; if (o.lane === 1 || (w && (w.lane !== 1 || w.s !== o.s))) say('rule', at + ': half of a pair'); if (w && (!roof(l, -R * V, .45 * V) || near(l, -R * V, .45 * V))) say('rule', at + ': a pair without a free lane'); }
  if (o.type === 'wall') { if (!o.pair && ![o.lane - 1, o.lane + 1].some(l => l >= 0 && l < 3 && roof(l, -R * V, .45 * V) && !near(l, -R * V, .45 * V))) say('rule', at + ': no free roof beside it'); if ([0, 1, 2].every(l => l === o.lane || near(l, -Math.min(.4, R) * V, .4 * V, q => q.type === 'wall'))) say('rule', at + ': walls on all three lanes'); }
  if (o.run) { if (L.roofAt(o.lane, o.s + o.run, 0) !== t) say('rule', at + ': the roof ends before the barrel has rolled in'); const q = near(o.lane, 0, o.run); if (q) say('rule', at + ': it rolls through ' + (q.kind || q.type)); }
  if (o.kind === 'top') { if (!roof(o.from, -3, 3) || Math.abs(o.from - o.lane) !== 1) say('rule', at + ': no roof where it comes from'); if (near(o.from, -3.6, 3.6)) say('rule', at + ': something stands where it comes from'); }
  if ((o.kind === 'top' || o.kind === 'kasa') && near(o.lane, 0, .5 * V)) say('rule', at + ': something hides behind it');
  if (o.kind === 'row') { const lanes = [0, 1, 2].filter(l => L.roofAt(l, o.s, 0)), row = L.obstacles.filter(q => q.row === o.row); if (row.length !== lanes.length || row.some(q => q.s !== o.s || q.type !== o.type) || lanes.length < 2) say('rule', at + ': the row leaves a lane out'); if (row.filter(q => q.lead).length !== 1 || row.some(q => q.lanes.join() !== lanes.join())) say('rule', at + ': the row is not described well'); }
  if (o.ev) { met++; const q = L.obstacles.find(q => q !== o && Math.abs(q.s - o.s) < solo(o.s) * V * .98); if (q) say('event', at + `: ${q.kind || q.type} on lane ${q.lane} ${((q.s - o.s) / V).toFixed(2)} s from it`); }
}
// --- the ways: from every roof, REACT s before o. Out of the sets that the solver keeps comes a list of keys [slice, key], and the real player runs it
const next = (m, B, st, an, sw) => st ? (B ? (m & 7 && sw ? [RUN, 0] : m === V13 ? [RUN, 0] : m >= V1 << 4 ? [m << 1, 1] : null) : m === RUN || m === J12 || m === S10 ? [RUN, 0] : m === D2 ? [S3, 0] : [m << 1, 0]) : B ? (an ? (m >= V1 << 4 && m < V13 ? [m << 1, 1] : null) : m === V13 ? [8, 1] : m === WET ? [WET, 1] : [m << 1, 1]) : m & (RUN | SL) ? [1, 1] : an ? (m === J12 || m === D2 ? null : [m << 1, 0]) : m === J12 ? [8, 1] : m === D2 ? [4, 1] : [m << 1, 0];
const safe = (l, i, x) => { const w = eye.what(l, i); return !w || !x[1] && (w === 1 ? x[0] >= 1 << 3 && x[0] <= 1 << 10 : w === 2 && !!(x[0] & SL)); };      // does this moment pass what stands on lane l in slice i?
function plan(l, i, end) {
  const keys = [], { st, an, n } = eye, W = st.length / 3, has = (l, c, i, x) => eye.log[i][x[1]][l * 6 + c] & x[0]; let m = [RUN, 0], c = 0;
  for (; i < end && i < n - 1; i++) {
    const here = safe(l, i, m); let q = next(m[0], m[1], st[l * W + i + 1], an[l * W + i + 1], 0), go = null; if (here && q && has(l, Math.max(0, c - 1), i + 1, q)) { m = q; c = Math.max(0, c - 1); continue; }      // nothing to do as long as doing nothing leads through
    if (c > 0) return null; const opt = []; if (!m[1]) { if (m[0] === RUN) opt.push(['jump', J1, 0]); if (m[0] & (RUN | SL)) opt.push(['slide', S1, 0]); else if (m[0] > J1 && m[0] < J12) opt.push(['slide', D1, 0]); } else if (m[0] === WET) opt.push(['jump', V1, 1]);
    for (const [k, b, B] of opt) { if (!has(l, 5, i, [b, B]) || !safe(l, i, [b, B])) continue; q = next(b, B, st[l * W + i + 1], an[l * W + i + 1], 0); if (q && has(l, 4, i + 1, q)) { go = [k, q, l, 4]; break; } }
    if (!go && here) for (const [k, d] of [['left', -1], ['right', 1]]) { const t = l + d; if (t < 0 || t > 2) continue; q = next(m[0], m[1], st[t * W + i + 1], an[t * W + i + 1], 1); if (q && has(t, 5, i + 1, q)) { go = [k, q, t, 5]; break; } }
    if (!go) return null; keys.push([i, go[0]]); m = go[1]; l = go[2]; c = go[3];
  }
  return keys;
}
// the keys go down in the last possible moment, or a few hundredths of a second before it
function replay(L, l, i, end, keys, V, early) {
  let hit = null; const P = new Player({ obstacles: L.obstacles.map(o => ({ ...o, hit: false, passed: false })), boats: L.boats, coins: [], pickups: [], roofAt: L.roofAt }, (e, a) => { if (e === 'hit' || e === 'dead') hit = [e, a]; }); Object.assign(P, { s: eye.a + i * eye.h, lane: l, from: l, wasLane: l, x: (l - 1) * 3.7, coins: 1e6, speed: V }); const s0 = P.s; let k = 0, t = 0;
  while (t < (end - i) * TAU - .05 && !hit) { while (k < keys.length && t >= (keys[k][0] - i) * TAU - 1 / 240 - early) P.input(keys[k++][1]); P.speed = V; P.step(1 / 240); t += 1 / 240; } return hit && [...hit, Math.round(P.s * 10) / 10, P.state, Math.round((P.s - s0) / V * 100) / 100];
}
function ways(L, o, seed, r) {
  const V = runSpeed(o.s); eye.look(L, o.s - 1.3 * V, o.s + 2.1 * V, V); const i = eye.slot(o.s - Ways.REACT * V), end = eye.slot(o.s + .5 * V);
  for (let l = 0; l < 3; l++) { const w = eye.way(l, i); if (w < 0) continue; asked++; if (!w) { say('way', `seed ${seed} at ${Math.round(o.s)}: no way through for somebody on lane ${l}, 1.1 s before ${o.kind || o.ev || o.type} on lane ${o.lane}`); continue; }
    if (r() < .85) continue; const keys = plan(l, i, end); if (!keys) { say('plan', `seed ${seed} at ${Math.round(o.s)} lane ${l}: the way cannot be read`); continue; } ran++; let h; for (const early of [0, .03, .06]) if (!(h = replay(L, l, i, end, keys, V, early))) break; if (h) say('replay', `seed ${seed} at ${Math.round(o.s)} from lane ${l}, keys ${keys.map(q => ((q[0] - i) * TAU).toFixed(2) + q[1][0]).join(' ')}: ${h}`); }
}
for (let seed = from; seed < from + seeds; seed++) {
  const T = course.total, S0 = (seed * 137 + (seed % 3) * T / 3) % T, L = new Level(seed, S0), B = new Bot(), r = makeRng(seed + 5), ev = []; let last = -9, time = 0, prevS = S0; const P = new Player(L, (e, ...a) => { if (e === 'hit' || e === 'dead' || e === 'bump' || (e === 'land' && a[1])) ev.push([e, Math.round(P.s), P.lane, P.state, Math.round(course.S(P.S))]); if (e === 'pickup') picks++; });
  const press = P.input.bind(P); P.input = q => { press(q); if (P.s > 20) { minGap = Math.min(minGap, time - last); acts++; } last = time; }; P.coins = 1e6; const dt = 1 / 120;
  while (P.s < metres && ev.length < 4) { L.generate(P.s + 430); B.update(P, L); P.step(dt); time += dt; minutes += dt / 60; maxLive = Math.max(maxLive, L.boats.length); maxObst = Math.max(maxObst, L.obstacles.length);
    for (const c of L.coins) if (!c.extra && !c.seen && c.s < P.s - 3) { c.seen = true; offered++; } for (const o of L.obstacles) if (!o.told && o.s < P.s + 58) { o.told = true; rules(L, o, seed); if (o.s > 60) ways(L, o, seed, r); } L.prune(P.s - 45);
    const a = mod(prevS, T), b = a + (P.S - prevS); prevS = P.S; const at = (x, d = 0) => spots(x).some(v => (v + d >= a && v + d < b) || (v + d + T >= a && v + d + T < b)); const away = [...L.off].find(x => Math.abs(x - P.S) < 1.5); if (away) { given.add(seed + ' ' + away); continue; } if (P.s > 260) { for (const h of HOPS) if (at(h)) { inc('hop ' + h, L.path.some(q => q.set && Math.abs(q.b + 2.9 - P.s) < 4 + P.speed * .3)); } for (const [g, t, ev] of GATES) if (at(g)) ev ? inc(ev + ' ' + g, L.obstacles.some(o => o.ev === ev && Math.abs(o.s - P.s) < 40)) : inc(t + ' ' + g, L.obstacles.some(o => o.type === t && !o.ev && o.gold && Math.abs(o.s - P.s) < 10)); for (const q of SWERVE) if (at(q)) inc('grille ' + q, L.obstacles.some(o => o.ev === 'grille' && Math.abs(o.s - P.s) < 40));
      for (const c of CALM) if (at(c[0], 4)) { const q = L.calm(P.s, P.s + 1)[0]; inc('calm ' + c[0], !q || !L.obstacles.some(o => o.s > P.s && o.s < q[1])); } } }
  if (ev.length) { bad++; say('path', 'seed ' + seed + ' ' + JSON.stringify(ev)); } coins += P.taken;
}
console.log(`${seeds} seeds x ${metres} m: ${bad} seeds with a hit | ${(acts / minutes).toFixed(0)} actions/min, shortest pause ${minGap.toFixed(2)} s | ${(coins / minutes).toFixed(0)} coins/min, ${(100 * coins / (coins + offered)).toFixed(0)} % of the path coins | ${picks} pickups | most live boats ${maxLive}, obstacles ${maxObst}`);
console.log(`ways: asked ${asked} times from every roof 1.1 s before an obstacle, ${count.way || 0} without a way; the real player ran ${ran} of them (${count.replay || 0} hits). events: ${met} met, ${count.event || 0} not alone. rules: ${count.rule || 0} broken. ${given.size} set pieces made room for something new`);
for (const k in S) { const [y, n] = S[k], q = y / (y + n), k0 = k.split(' ')[0], min = k0 === 'lintel' || k0 === 'cargo' || k === 'hop 1262' ? .5 : .8; console.log(`  ${k.padEnd(14)} ${(q * 100).toFixed(0).padStart(3)} % of ${y + n}${q < min && y + n > 20 ? '   FAIL: missed too often' : ''}`); if (q < min && y + n > 20) bad++; }
if (minGap < .365) say('path', `two keys only ${minGap.toFixed(3)} s apart`); if (coins / (coins + offered) < .9) say('coins', 'he misses too many on his own way'); if (coins / minutes < 150) say('coins', 'too few to live on');
for (const f of fails) console.log('FAIL ' + f); process.exitCode = bad || fails.length ? 1 : 0; console.log(process.exitCode ? 'FAILED ' + JSON.stringify(count) : 'all good');
