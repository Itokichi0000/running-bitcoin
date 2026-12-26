// Swipes as fingers make them (60, 120 and 240 events a second, with and without trembling) against src/game/input.js. Run: node tests/input.test.mjs
const H = {}; globalThis.addEventListener = (k, f) => (H[k] ||= []).push(f); globalThis.document = { addEventListener() {} }; globalThis.innerWidth = 430; globalThis.innerHeight = 860; Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
const C = {}; const { bindInput } = await import('../src/game/input.js'); let out = []; bindInput({ renderer: { domElement: { addEventListener: (k, f) => (C[k] = f) } } }, a => out.push(a));
// path: list of [ms, x, y]; sampled at `hz`, whole pixels, only sent when something moved (as browsers do)
function finger(P, hz = 60, noise = 0) { out = []; let t = P[0][0], i = 0, lx, ly; const ev = (x, y, t) => ({ pointerId: 1, clientX: x, clientY: y, timeStamp: t }); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647 - .5;
  C.pointerdown(ev(P[0][1], P[0][2], t)); lx = P[0][1]; ly = P[0][2]; const end = P[P.length - 1][0]; for (t += 1000 / hz; t <= end; t += 1000 / hz) { while (P[i + 1][0] < t) i++; const a = P[i], b = P[i + 1], k = (t - a[0]) / (b[0] - a[0]), e = k * k * (3 - 2 * k), x = Math.round(a[1] + (b[1] - a[1]) * e + rnd() * noise), y = Math.round(a[2] + (b[2] - a[2]) * e + rnd() * noise); if (x !== lx || y !== ly) { for (const f of H.pointermove) f(ev(x, y, t)); lx = x; ly = y; } }
  for (const f of H.pointerup) f(ev(lx, ly, end)); return out.join(' '); }
let bad = 0; const is = (n, P, want) => { for (const hz of [60, 120, 240]) for (const noise of [0, 1.6]) { const g = finger(P, hz, noise); if (g !== want) { bad++; console.log('FAIL', n, hz + ' Hz', noise, '->', g || '(nothing)', '| wanted', want); } } };
is('short flick', [[0, 200, 500], [90, 260, 505]], 'right'); is('long flick', [[0, 60, 500], [220, 380, 520]], 'right'); is('slow long swipe', [[0, 60, 500], [700, 330, 520]], 'right');
is('flick that ends slowly', [[0, 100, 500], [120, 200, 505], [420, 222, 506]], 'right'); is('right then left', [[0, 200, 500], [110, 280, 500], [230, 190, 500]], 'right left'); is('right then up', [[0, 200, 500], [110, 280, 500], [230, 285, 400]], 'right jump');
is('right, rest, right', [[0, 100, 500], [100, 170, 500], [230, 171, 500], [330, 250, 500]], 'right right'); is('slalom', [[0, 200, 500], [100, 280, 500], [210, 190, 500], [320, 275, 500], [430, 185, 500]], 'right left right left');
is('up, rest, up', [[0, 200, 600], [100, 200, 520], [260, 201, 520], [350, 201, 440]], 'jump jump'); is('tap', [[0, 200, 500], [90, 202, 501]], 'tap'); is('hold after a flick', [[0, 200, 500], [100, 270, 500], [900, 272, 501]], 'right');
console.log(bad ? bad + ' wrong' : 'all good');
process.exitCode = bad ? 1 : 0;
