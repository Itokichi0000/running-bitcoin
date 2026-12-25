// The wooden aqueduct of the gorge, 40 m at a time. Like WA.aqueduct, but each side is made of closed and open stretches: where the canal spills over (canal.SPILLS) the sill lies under the water, there is no
// walkway and no railing, only the posts that end them, each with a lantern. What repeats is shared: span(ctx, S) builds a chunk.
import * as WA from './wa.js';
const { SURF, PI, HP, TINT, bar, shade, hash } = WA;

const HALF = 7.35, WALK = 1.3, TOP = .72, LEGS = 36, WOOD = '#8f7a67';
// giboshi post: vermilion, with an onion of bronze, taller than the railing
function endPost(k, x, z, h = 1.55) { const g = k.g; g.set(SURF.VERMILION, TINT.red).cyl([x, .2, z], [x, h, z], .13, .12, k.lod ? 5 : 10, { caps: false }); g.set(SURF.BRONZE, '#fff'); g.push().translate(x, h, z); g.lathe(k.lod ? [[.15, -.05], [.17, .12], [0, .42]] : [[.135, -.16], [.15, -.10], [.15, .02], [.10, .05], [.09, .09], [.155, .16], [.165, .24], [.12, .33], [.03, .42], [0, .47]], k.lod ? 6 : 12); g.pop(); }
function side(k, L, open, seed, lampAt, bays = []) {
  const g = k.g, lod = k.lod, clip = (a, b) => [Math.max(0, a), Math.min(L, b)], gaps = open.map(([a, b]) => clip(a, b)).filter(([a, b]) => b > a), full = []; let p = 0; for (const [a, b] of gaps) { if (a > p) full.push([p, a]); p = b; } if (p < L) full.push([p, L]);
  const wall = (x, y0, y1, dir, a, b, ao) => dir < 0 ? g.quad([x, y0, -b], [x, y0, -a], [x, y1, -a], [x, y1, -b], { uv: [a, y0, b, y1], ao }) : g.quad([x, y0, -a], [x, y0, -b], [x, y1, -b], [x, y1, -a], { uv: [a, y0, b, y1], ao });
  for (const [a, b] of gaps) { g.set(SURF.WOOD_CEDAR, '#5d5046', { rough: -.45 }); wall(0, -1.4, -.04, -1, a, b, [.5, .5, .9, .9]); wall(.34, -1.9, -.04, 1, a, b, [.6, .6, 1, 1]); g.set(SURF.WOOD_DECK, '#6d6055', { rough: -.5 }).quad([0, -.04, -a], [.36, -.04, -a], [.36, -.04, -b], [0, -.04, -b], { uv: [0, 0, .36, b - a] }); }
  for (const [a, b] of full) { g.set(SURF.WOOD_CEDAR, '#8d7b6b', { rough: -.25 }); wall(0, -1.4, TOP, -1, a, b, [.5, .5, 1, 1]); wall(.34, -1.9, TOP, 1, a, b, [.6, .6, 1, 1]); g.set(SURF.WOOD_DECK, '#c1ae99').quad([0, TOP, -a], [.36, TOP, -a], [.36, TOP, -b], [0, TOP, -b], { uv: [0, 0, .36, b - a] });
    const m = lod ? 1 : Math.max(1, Math.round((b - a) / (k.mid ? 1.2 : .4))); g.set(SURF.WOOD_DECK, '#b8a48f'); for (let i = 0; i < m; i++) { const z0 = -a - (b - a) * i / m, z1 = -a - (b - a) * (i + 1) / m + (lod ? 0 : .012); g.tint(shade('#bba893', .78 + .32 * hash(i + (a | 0), 3, seed))); g.box(.36, .22, z1, .36 + WALK, .30, z0, { skip: lod ? '-x,-y' : '-y,-x' }); }
    let at0 = a; for (const [c, d] of [...bays.filter(q => q[0] < b && q[1] > a), [b, b]]) { if (c > at0 + .2) { k.push().translate(.26 + WALK, 0, -at0).rotateY(HP); WA.railing(k, 0, c - at0, .30, 0, { h: 1.0, style: 'red', caps: true, post: 2.5 }); k.pop(); } at0 = d; }
    for (const e of [a, b]) if (e > .1 && e < L - .1) { endPost(k, .26 + WALK, -e); endPost(k, .40, -e, 1.35); if (!lod) { g.set(SURF.VERMILION, TINT.red); bar(g, [.36, 1.0, -e], [.26 + WALK, 1.0, -e], .07, .07); bar(g, [.36, .65, -e], [.26 + WALK, .65, -e], .05, .05); } WA.lantern(k, .84, .98, -e, { kind: 'long', r: .15, h: .42, col: '#ffcf8a' }); } }
  if (!lod) { g.set(SURF.WOOD_BEAM, WOOD); const m = Math.round(L / 2.5); for (let i = 0; i < m; i++) { const q = (i + .5) * L / m, z = -q, isOpen = gaps.some(([a, b]) => q > a && q < b); bar(g, [.42, -1.9, z], [.42, isOpen ? -.12 : TOP + .12, z], .2, .2, { ends: 'b' }); if (isOpen) continue; bar(g, [.36, -.1, z], [.36 + WALK + .12, .12, z], .14, .2); bar(g, [.5, -1.3, z], [.36 + WALK - .2, .05, z], .12, .14, { ends: 0 }); } }
  for (const q of lampAt) if (full.some(([a, b]) => q > a + 1 && q < b - 1)) WA.lampPost(k, .36 + WALK - .34, .30, -q, { kind: 'andon', h: 1.75, col: '#ffd29a' });
  bar(g.set(SURF.WOOD_BEAM, WOOD), [.3, -2.1, 0], [.3, -2.1, -L], .5, .7, { ends: 0 });
}
function trestle(k, L, bays) {
  const g = k.g, lod = k.lod, w = TINT.red, wood = WOOD, H = LEGS, sp = [-HALF * .9, -HALF * .32, HALF * .32, HALF * .9], X = (x, y) => x * (1 + .55 * (-2.4 - y) / 38); g.set(SURF.WOOD_CEDAR, '#7e6d5e', { ao: .5 }).quad([-HALF, -1.9, -L], [HALF, -1.9, -L], [HALF, -1.9, 0], [-HALF, -1.9, 0]);
  for (let i = 0; i < bays; i++) { const z = -L * (i + .5) / bays; g.set(SURF.VERMILION, w); bar(g, [-HALF - 1.6, -2.6, z], [HALF + 1.6, -2.6, z], .6, .7); for (const x of sp) for (const dz of lod ? [0] : [-.9, .9]) bar(g, [X(x, -H), -H, z + dz * (1 + H / 40)], [x, -2.9, z + dz * .5], .5, .5, { ends: 0, ao: .8, aoB: .55 });
    for (let j = 1; j <= H / 7; j++) { const y = -.9 - j * 7; if (y < -H) break; g.set(SURF.WOOD_BEAM, wood); bar(g, [X(sp[0], y) - .8, y, z], [X(sp[3], y) + .8, y, z], .3, .55); if (!lod) { const y2 = Math.max(-H, y - 7); bar(g, [X(sp[0], y), y, z], [X(sp[3], y2), y2, z], .22, .32, { ends: 0 }); bar(g, [X(sp[3], y), y, z], [X(sp[0], y2), y2, z], .22, .32, { ends: 0 }); } } }
}
// one chunk of 40 m from S. spills: canal.SPILLS
// bays: stretches where the railing gives way to a roofed platform beside the walkway (gorge_sets.js)
export function span(ctx, S, spills, bays = [], name = 'gorge-aqueduct') {
  const L = 40, near = s => spills.filter(q => q.side === s && q.S1 > S && q.S0 < S + L).map(q => [q.S0 - S, q.S1 - S]), R = near(1), Q = near(-1), B = s => bays.filter(q => q.side === s && q.S >= S && q.S < S + L).map(q => [q.S - S, q.S - S + q.W]), key = `aq|${JSON.stringify([R, Q, B(1), B(-1)])}`;
  return WA.chunk(ctx, { s0: S, s1: S + L, name, seed: 5, share: key, lodDist: 130, tileDist: 40, lamp: 2.4, build(k) {
    k.push().translate(HALF, 0, 0); side(k, L, R, 5, [9, 35], B(1)); k.pop();
    k.push().translate(0, 0, -L).rotateY(PI).translate(HALF, 0, 0); side(k, L, Q.map(([a, b]) => [L - b, L - a]), 6, [18], B(-1).map(([a, b]) => [L - b, L - a])); k.pop(); trestle(k, L, 4); } });
}
