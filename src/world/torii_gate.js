// ---------------------------------------------------------------------------
// One gate of the thousand: thin red posts on black feet in the water, black collars, two beams, black roof beam with lifted ends, wedges, writing, sometimes a straw rope.
// Frame: the chunk (x = 0 middle of the canal, y = 0 water, z = -(S - s0)). Everything over |x| < 6 stays above y 10.7 (the camera of a jump flies at 8.6).
//   gate(k, G, s0)         a big one from GATES (torii_plan.js)       about 1000 / 380 / 90 triangles near / mid / far
//   smallGate(k, o)        a man-sized one over a path, W wide
// ---------------------------------------------------------------------------
import { SURF, bar, sweep, rect, ring, hang, hash, shade, rgb } from './wa_core.js';
import { shimenawa } from './wa_works.js';
import { lantern } from './wa_parts.js';
import { signUV } from './signs.js';
import { POSTS, BEAMS } from './torii_signs.js';

const { sin, cos, PI } = Math, TAU = PI * 2;
// paint by age: orange-red when fresh, brick, rose-brown, at last bare grey wood with rests of colour
const RED = ['#d63c17', '#cf3715', '#c23514', '#b03416', '#9c371c', '#864028'];          // age makes the red deeper and duller, not paler: a light rose-brown turns mauve in the blue light under the trees
export const paint = (age, j = 0) => { const t = Math.min(.999, Math.max(0, age)) * (RED.length - 1), i = Math.floor(t), a = rgb(RED[i]), b = rgb(RED[i + 1]), f = t - i, q = .94 + .12 * j; return '#' + [0, 1, 2].map(n => Math.min(255, Math.round((a[n] + (b[n] - a[n]) * f) * q)).toString(16).padStart(2, '0')).join(''); };
const BLACK = '#1b1614';

// a round post from y0 to y1 whose foot stands at x and which leans inwards; rings: [[y, radius, ao], ..]
function shaft(g, xAt, rows, seg, z = 0) {
  let prev = null; const r0 = rows[0][1]; for (const [y, r, ao] of rows) { const row = [], x = xAt(y); g.ao(ao); for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, c = cos(a), s = sin(a); row.push(g.v(x + c * r, y, z + s * r, c, 0, s, i / seg * TAU * r0, y)); } if (prev) for (let i = 0; i < seg; i++) g.tri(prev[i], row[i], row[i + 1]).tri(prev[i], row[i + 1], prev[i + 1]); prev = row; } return g.ao(1);
}
const disc = (g, x, y, z, r, seg, dir = 1) => { const c = []; for (let i = 0; i < seg; i++) { const a = i / seg * TAU; c.push(g.v(x + cos(a) * r, y, z - sin(a) * r, 0, dir, 0, cos(a) * r, sin(a) * r)); } for (let i = 1; i < seg - 1; i++) dir > 0 ? g.tri(c[0], c[i], c[i + 1]) : g.tri(c[0], c[i + 1], c[i]); };
// writing bent round a post: from y0 to y1, `w` wide, middle at the angle a0 (0 = towards the runner, + = to +x)
function strip(g, uv, xAt, y0, y1, r, w, a0, col, n = 4) { g.set(SURF.SIGN, col, { rough: .1 }); const da = w / r, base = g.verts; for (const [y, v] of [[y0, uv[1]], [y1, uv[3]]]) for (let i = 0; i <= n; i++) { const a = a0 + (i / n - .5) * da, s = sin(a), c = cos(a); g.v(xAt(y) + s * r, y, c * r, s, 0, c, uv[0] + (uv[2] - uv[0]) * i / n, v); } for (let i = 0; i < n; i++) { const a = base + i, b = a + n + 1; g.tri(a, a + 1, b + 1).tri(a, b + 1, b); } }

// The rope of the great gate: new pale straw, three strands laid round each other, thin at the posts and as thick as a man's waist in the middle, just below the lower beam, so that the board above it stays free.
// Three straw tassels, four strips of white paper folded in zigzag between them, evenly spaced. Nothing of it hangs lower than y 10.6
function greatRope(k, X, y, z, r, sag) {
  const g = k.g, c = k.c, near = !k.lod && !k.mid, TW = 13, n = k.lod ? 10 : TW * (near ? 9 : 6), F = t => [(2 * t - 1) * X, y - sag * 4 * t * (1 - t), z], R = t => .38 + .62 * Math.pow(sin(Math.min(1, Math.max(0, t)) * PI), .8), STRAWS = ['#fff0c4', '#f3e0a8', '#fff7da'];
  if (k.lod) { sweep(g.set(SURF.ROPE, STRAWS[1], { emit: .05 }), Array.from({ length: n + 1 }, (_, i) => F(i / n)), ring(r, 6), { smooth: true, scale: R }); }
  else for (let s = 0; s < 3; s++) { g.set(SURF.ROPE, STRAWS[s], { emit: .05 }); sweep(g, Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = F(t), w = s / 3 * TAU + t * TAU * TW, q = r * .50 * R(t); return [p[0], p[1] + sin(w) * q, p[2] + cos(w) * q]; }), ring(r * .56, near ? 7 : 5), { smooth: true, scale: R }); }
  if (near) { g.set(SURF.STRAW, '#e9d8a4'); for (let i = 0; i < 70; i++) { const t = .06 + .88 * hash(i, 1, 41), p = F(t), a = hash(i, 2, 41) * TAU, q = r * R(t), l = .10 + .16 * hash(i, 3, 41), d = (hash(i, 4, 41) - .5) * .3; bar(g, [p[0], p[1] + sin(a) * q * .8, p[2] + cos(a) * q * .8], [p[0] + d, p[1] + sin(a) * (q + l), p[2] + cos(a) * (q + l)], .010, .010, { ends: 0 }); } }      // loose straws
  if (!k.lod) for (const t of [.25, .5, .75]) { const p = F(t), q = r * R(t), b = p[1] - q * .8, L = Math.min(1.05, b - 10.62); g.set(SURF.STRAW, '#f3e0a8', { emit: .05 }).push().translate(p[0], b, p[2]); g.lathe([[.30, -L], [.27, -L * .72], [.17, -L * .30], [.20, -L * .16], [.10, .06]], near ? 14 : 8, { smooth: true }); g.ao(.45); g.lathe([[0, -L + .05], [.30, -L]], near ? 14 : 8); g.ao(1); g.set(SURF.ROPE, '#efdfae').cyl([0, -L * .30 - .04, 0], [0, -L * .30 + .05, 0], .195, .195, near ? 12 : 7, { caps: false }); g.pop(); }
  c.set(SURF.PAPER, '#ffffff', { emit: .05 }); for (const t of [.125, .375, .625, .875]) { const p = F(t), b = p[1] - r * R(t) * .7, s = Math.min(.46, (b - 10.66) / 3.7); for (let j = 0; j < (k.lod ? 1 : 4); j++) { const x = p[0] + (j % 2 ? .26 : -.26) * s, h = k.lod ? s * 3.4 : s, Y = b - j * s * .84; hang(c, [x - s * .52, Y, p[2] + .05 + .02 * j], [x + s * .52, Y - s * .10, p[2] + .05 + .02 * j], h, { rows: 1, w0: .15 * j, w: .15 * (j + 1) }); } }
}

export function gate(k, G, s0) {
  const g = k.g, { r, X, yb, gap, id } = G, far = k.lod, near = !far && !k.mid, H = yb + gap, seg = far ? 5 : k.mid ? 8 : 14, lean = .021, xAt = s => y => s * (X - lean * y), h = i => hash(id, i, 77);
  const wood = G.wood ? SURF.WOOD_BEAM : SURF.VERMILION, col = j => G.wood ? shade('#a89c90', .85 + .25 * h(j)) : paint(G.age + (h(j) - .5) * .16, h(j + 9));
  k.push().translate(0, 0, -(G.S - s0)).rotateY(G.yaw).rotateX(G.pitch).rotateZ(G.roll);
  for (const s of [-1, 1]) { const x = xAt(s), q = s > 0 ? 1 : 0, yf = 1.55 + .5 * h(q) + (G.great ? .5 : 0);
    g.set(wood, col(q)); shaft(g, x, far ? [[yf, r, .7], [H, r * .9, .8]] : [[yf - .02, r, .55], [yf + 1.2, r * .99, .85], [yb - .5, r * .93, 1], [yb + .4, r * .92, .72], [H, r * .9, .78]], seg);
    g.set(SURF.LACQUER, BLACK, { rough: .42 }); shaft(g, x, far ? [[-.6, r * 1.14, .6], [yf, r * 1.12, .8]] : [[-1.4, r * 1.2, .4], [.1, r * 1.17, .6], [yf - .05, r * 1.13, .9], [yf, r * 1.04, .9]], seg);                      // the black foot
    if (!far) { g.set(SURF.IRON, '#8d8880'); shaft(g, x, [[yf - .42, r * 1.16, .8], [yf - .30, r * 1.16, .9]], seg);
      g.set(SURF.LACQUER, BLACK, { rough: .3 }); disc(g, x(H - .34), H - .34, 0, r * 1.34, seg, -1); shaft(g, x, [[H - .34, r * 1.34, .6], [H - .04, r * 1.42, .8]], seg); }                                                 // the collar under the upper beam
    if (near) for (const e of [-1, 1]) { g.set(wood, col(5)); const a = x(yb) + e * (r + .10); g.box(a - .10, yb - .20, -r * .46, a + .10, yb + .42, r * .46); } }                                                             // wedges of the lower beam
  const bh = G.great ? .74 : .50 + .10 * h(3), bw = r * .92, out = X * .085 + .55; g.set(wood, col(2), { ao: .92 }); bar(g, [-X - out, yb, 0], [X + out, yb, 0], bw, bh, { ends: far ? 0 : 1 });
  // upper beam (red) and the black roof beam on it: both rise towards the ends
  const N = far ? 4 : k.mid ? 8 : 16, ext = X + 1.9 + h(4) * .5 + (G.great ? .6 : 0), up = .75 + .35 * h(5), path = e => Array.from({ length: N + 1 }, (_, i) => { const t = 2 * i / N - 1; return [t * (ext + e), H + up * t * t * Math.abs(t), 0]; }), w = r * 1.5, hh = G.great ? .62 : .44;
  g.set(wood, col(6), { ao: .9 }); sweep(g, path(-.25), rect(w, hh, hh / 2), { caps: far ? '' : 'ab', ao: [.62, .62, .9, .9] });
  g.set(SURF.LACQUER, BLACK, { rough: .34 }); const c0 = hh, c1 = hh + r * .62, a = w * .62; sweep(g, path(0), far ? [[-a, c0], [a, c0], [a * 1.1, c1], [-a * 1.1, c1]] : [[-a * .96, c0], [a * .96, c0], [a * 1.16, c1 - .05], [a * 1.18, c1 + .02], [0, c1 + r * .30], [-a * 1.18, c1 + .02], [-a * 1.16, c1 - .05]], { caps: far ? '' : 'ab' });
  if (!far) { g.set(wood, col(7), { ao: .8 }); bar(g, [0, yb + bh / 2, 0], [0, H, 0], r * .95, r * .7, { ends: 0 }); }                                                                                                           // the strut in the middle
  if (G.plate && !far) { const uv = signUV('torii-g-' + (G.plate - 1)), hh2 = gap * .98, ww = hh2 * .5, y0 = yb + .30, z = r * .75; g.set(SURF.LACQUER, '#b5301a', { rough: .2 }).box(-ww / 2 - .10, y0 - .10, z - .10, ww / 2 + .10, y0 + hh2 + .10, z, {}); g.set(SURF.SIGN, '#fff').quad([-ww / 2, y0, z + .012], [ww / 2, y0, z + .012], [ww / 2, y0 + hh2, z + .012], [-ww / 2, y0 + hh2, z + .012], { uv }); }
  // who gave it
  if (!far) { const n = POSTS.length, fade = G.wood ? '#4a403a' : '#fff', yT = 9.2 + .7 * h(11), L = 5.4 + .7 * h(12), W = L / 8, o = near ? .006 : .014; strip(g, signUV('torii-p-' + (G.ink[0] % n)), xAt(-1), yT - L, yT, r * .985 + o, Math.min(W, r * 1.75), .42, fade, near ? 5 : 3); strip(g, signUV('torii-p-' + ((G.ink[1] + 5) % n)), xAt(1), yT - L - .2, yT - .2, r * .985 + o, Math.min(W, r * 1.75), -.42, fade, near ? 5 : 3);
    if (G.beam >= 0 && !G.great) { const uv = signUV('torii-b-' + G.beam % BEAMS.length), hs = bh * .78, ws = hs * 448 / 52, x0 = G.beam & 1 ? 3.3 : -3.3 - ws, z = bw / 2 + o; g.set(SURF.SIGN, fade).quad([x0, yb - hs / 2, z], [x0 + ws, yb - hs / 2, z], [x0 + ws, yb + hs / 2, z], [x0, yb + hs / 2, z], { uv }); } }
  if (G.great) greatRope(k, X - .05, yb - bh / 2 - .42, r * 1.05, .40, .36); else if (G.rope) { const y1 = yb + gap * .55, xr = X - .28; shimenawa(k, [-xr, y1, r * .95], [xr, y1, r * .95], { r: .15, sag: .45, tassels: 7, papers: 8, drop: y1 - 10.95 }); }
  if (G.lamp) for (const s of [-1, 1]) { const x = s * (X - 1.75 - .25 * h(13)); if (!far) { g.set(SURF.IRON, '#6d6862'); g.cyl([x, yb - bh / 2, .0], [x, yb - bh / 2 - .5, 0], .012, .012, 4, { caps: false }); } lantern(k, x, yb - bh / 2 - .45, 0, { kind: 'long', r: .23, col: '#ffbe78', em: 6, seed: id }); }
  k.pop();
}

// a small gate over a path: posts .12 to .15 thick, a hand wider than a man. local: x across the path, z towards the viewer
export function smallGate(k, { W = 1.9, H = 2.75, age = .2, seed = 1, y0 = -.35, t = 1 } = {}) {      // t: how much thicker
  const g = k.g, h = i => hash(seed, i, 31), r = (.125 + .02 * h(0)) * t, seg = k.lod ? 4 : k.mid ? 5 : 8, xAt = s => y => s * (W / 2 - .02 * y), yb = H * .78; k.push().rotateZ((h(1) - .5) * .03).rotateX((h(2) - .5) * .03);
  for (const s of [-1, 1]) { g.set(SURF.VERMILION, paint(age + (h(3) - .5) * .2, h(4))); shaft(g, xAt(s), [[.42, r, .75], [H, r * .92, .95]], seg); g.set(SURF.LACQUER, BLACK, { rough: .4 }); shaft(g, xAt(s), [[y0, r * 1.18, .5], [.44, r * 1.15, .9]], seg); }
  g.set(SURF.VERMILION, paint(age, h(5)), { ao: .9 }); bar(g, [-W / 2 - .28, yb, 0], [W / 2 + .28, yb, 0], .13 * t, .22 * t); const N = k.lod ? 2 : 4, p = Array.from({ length: N + 1 }, (_, i) => { const t = 2 * i / N - 1; return [t * (W / 2 + .5), H + .15 * t * t, 0]; }); sweep(g, p, rect(.21 * t, .20 * t, .10 * t), { caps: 'ab' }); sweep(g.set(SURF.LACQUER, BLACK, { rough: .34 }), p, [[-.13, .20], [.13, .20], [.17, .33], [0, .38], [-.17, .33]].map(p => [p[0] * t, p[1] * t]), { caps: 'ab' }); k.pop();
}
