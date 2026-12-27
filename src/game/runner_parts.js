// The eleven things of the shop (持ち物, goods.js GOODS) that he wears or carries. Runs with runner_body.js in the worker: no THREE, no DOM.
//   THINGS[id]            { slot, on: parts that come, off: parts that go }. A thing on the head brings the hat of every day back, whatever the costume has done with it
//   buildThings(acc, K)   called by buildBody at its end: appends all of them, each after acc.part(name). K: the tools of buildBody. In the outline for the shadow map (K.lo) they are made of a handful of triangles, but they are there
// Material: REG.PAINT (runner_mat.js, paint()). The colour is given linear, C(r, g, b), and stands in the vertices; the number in front of it is the kind of stuff: CLOTH 0 .. NEEDLE 220
// Vertices are dear (tests/body.test.mjs has the limit of every thing): a shape gets rings where its outline bends or its colour changes, everything finer is drawn by the shader in uv
import { B, BOX, BOXO, HAT, LEG, SCARF, TASSEL, PIN } from './runner_rig.js';
import { loftMesh, lathe, move, tube, orient, meshNormals, curve, noise3, st, ball } from './runner_mesh.js';
import { makeRng } from '../util.js';

export const THINGS = {
  kasa: { slot: 'box', on: ['th.kasa'], off: [] },
  yukigutsu: { slot: 'feet', on: ['th.boots'], off: ['sandals'] },
  hanagasa: { slot: 'head', on: ['hat', 'th.flowers'], off: [] },
  kazaguruma: { slot: 'box', on: ['th.pins'], off: [] },
  furin: { slot: 'side', on: ['th.bell'], off: ['tasselL'] },
  chochin: { slot: 'side', on: ['th.lantern'], off: ['tasselL'] },
  geta: { slot: 'feet', on: ['th.geta'], off: ['sandals'] },
  karakusa: { slot: 'box', on: ['th.wrap'], off: ['box', 'swag', 'tasselR', 'tasselL'] },
  hyottoko: { slot: 'head', on: ['hat', 'th.mask'], off: [] },
  koi: { slot: 'neck', on: ['th.carp'], off: ['tails'] },
  bonsai: { slot: 'box', on: ['th.bonsai'], off: [] },
};
export const GETA_LIFT = .055;      // so much higher he stands on them (runner.js)
const CLOTH = 0, SCALE = 20, SCROLL = 40, SPOT = 60, PAPER = 80, PLAIT = 100, WOOD = 120, GLASS = 140, LACQ = 160, PETAL = 200, NEEDLE = 220, GLOW = 240, LOOSE = 255;
const TAU = 6.28319, { sin, cos, abs, min, max, sqrt, hypot, PI } = Math;
// the shader squares the colour of the vertex, so that dark tones keep their steps: the byte is the root of the linear value
const byte = v => { v = sqrt(max(0, v)); return min(255, 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)); }, C = (r, g, b) => [byte(r), byte(g), byte(b)], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const VERM = C(.55, .045, .018), WHITE = C(.78, .74, .66), INK = C(.012, .010, .011), STRAW = C(.62, .43, .19), BAMBOO = C(.50, .34, .13), INDIGO = C(.030, .062, .16);
// turn a part about axis 0 1 2 (= x y z)
const rot = (m, ax, a) => { const c = cos(a), s = sin(a), u = (ax + 1) % 3, v = (ax + 2) % 3, f = A => { const r = A.slice(); for (let i = 0; i < A.length; i += 3) { r[i + u] = A[i + u] * c - A[i + v] * s; r[i + v] = A[i + u] * s + A[i + v] * c; } return r; }; return { ...m, P: f(m.P), N: f(m.N) }; };
const scale = (m, x, y, z) => { const P = m.P.slice(); for (let i = 0; i < P.length; i += 3) { P[i] *= x; P[i + 1] *= y; P[i + 2] *= z; } return meshNormals({ ...m, P }); };
// rings of n + 1 points, the last one on the first (uv need a seam, light must not show it). f(j, i, a) -> [x, y, z, u, v]
const wrap = (rows, n, f, o = {}) => { const U = [], m = loftMesh(rows.map((r, j) => Array.from({ length: n + 1 }, (_, i) => { const p = f(r, i, i % n / n * TAU, j); U.push(p[3] ?? i, p[4] ?? j); return p; })), { open: true, ...o }); while (U.length < m.P.length / 3 * 2) U.push(.5, 0); m.U = U; if (o.flip) for (let t = 0; t < m.I.length; t += 3) { const q = m.I[t + 1]; m.I[t + 1] = m.I[t + 2]; m.I[t + 2] = q; } meshNormals(m);
  rows.forEach((_, j) => { const a = j * (n + 1) * 3, b = a + n * 3, v = [0, 1, 2].map(k => m.N[a + k] + m.N[b + k]), l = hypot(...v) || 1; for (let k = 0; k < 3; k++) m.N[a + k] = m.N[b + k] = v[k] / l; }); return m; };
// a sheet of points g[row][column] = [x, y, z, u, v], seen from both sides: the second skin lies t behind the first
const sheet = (g, t = .0008, two = true, dir) => { const n = g[0].length, U = []; let a = loftMesh(g, { open: true }); if (dir) a = facing(a, dir); for (const r of g) for (const p of r) U.push(p[3] ?? 0, p[4] ?? 0); if (!two) return { ...a, U }; const c = a.P.length / 3, P = [...a.P], N = [...a.N], I = [...a.I]; for (let i = 0; i < c * 3; i++) { P.push(a.P[i] - a.N[i] * t); N.push(-a.N[i]); } for (let k = 0; k < a.I.length; k += 3) I.push(a.I[k] + c, a.I[k + 2] + c, a.I[k + 1] + c); return { P: Float32Array.from(P), N: Float32Array.from(N), I, U: [...U, ...U], n }; };

// an open shape turned so that its triangles look along f(x, y, z) -> direction
const scale1 = (m, k) => ({ ...m, P: m.P.map(v => v * k) }), invert = m => { const N = m.N.map(v => -v), I = m.I.slice(); for (let t = 0; t < I.length; t += 3) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; } return { ...m, N, I }; };
const facing = (m, f) => { let s = 0; const { P, N } = m; for (let i = 0; i < N.length; i += 3) { const d = f(P[i], P[i + 1], P[i + 2]); s += N[i] * d[0] + N[i + 1] * d[1] + N[i + 2] * d[2]; } return s < 0 ? invert(m) : m; }, orientUp = m => facing(m, () => [0, 1, 0]);

export function buildThings(acc, K) {
  const { lo, eco, F, REG, GRP, rigid, both, brim, outl } = K, n = (a, b, c) => (lo ? a : eco ? b : c), rng = makeRng(4711);
  // c: one colour or fn(i, x, y, z) for every vertex
  const paint = (b, m, kind, c, o = {}) => { const from = acc.count, f = typeof c === 'function'; acc.kind = kind; rigid(b, m, REG.PAINT, { ...o, tint: f ? undefined : c }); acc.kind = 128; if (f) for (let i = from; i < acc.count; i++) { const k = i - from, t = c(k, m.P[k * 3], m.P[k * 3 + 1], m.P[k * 3 + 2]); for (let q = 0; q < 3; q++) acc.c[i * 4 + q] = t[q]; } };
  const [hx, hy, hz] = BOX.h, inBox = (m, x = 0, y = 0, z = 0) => move(m, BOXO[0] + x, BOXO[1] + y, BOXO[2] + z);
  const MAKE = { kasa, yukigutsu, hanagasa, kazaguruma, furin, chochin, geta, karakusa, hyottoko, koi, bonsai };
  for (const id in THINGS) { for (const p of THINGS[id].on) if (p.startsWith('th.')) acc.part(p); MAKE[id]?.(); }

  // 番傘: a folded umbrella of oiled paper across the lid. Folded it is a slim body with sharp pleats, wide where the ribs end, the black hood at the other end, a white ring round the middle (it is the ring of the open umbrella), the bamboo stick looks out below
  function kasa() {
    acc.g = GRP.BOX; const GR = 1.27, SK = .10, y0 = hy - .006, z0 = hz + .066, fat = m => scale(m, GR, 1.04, GR), lay = m => inBox(rot(rot(m, 2, -PI / 2), 1, .03), .025, y0, z0), tilt = m => rot(fat(m), 2, SK), M = n(6, 14, 28), W = { L: BOXO };      // built along y: +y = the hood = his right
    const S = [[-.205, .029, 0], [-.212, .0425, 0], [-.120, .0405, 0], [-.004, .0372, 0], [-.004, .0372, 1], [.070, .0345, 1], [.070, .0345, 0], [.275, .0235, 0]], pl = lo ? S.filter((_, i) => i === 1 || i === 7) : S;
    const body = wrap(pl, M, ([y, r], i, a) => { const q = r * (1 + (lo ? 0 : i & 1 ? -.15 : .12) * (r > .03 ? 1 : .6)); return [cos(a) * q, y + (y < -.2 && !(i & 1) ? -.006 : 0), sin(a) * q, i, y * 8]; }, { flip: true, capA: lo, capB: lo });
    paint(B.box, lay(tilt(body)), PAPER, i => { const s = pl[(i / (M + 1)) | 0] || pl[0], k = i % (M + 1) & 1 ? .55 : 1; return s === S[0] ? C(.05, .006, .003) : mix(INK, s[2] ? WHITE : VERM, k); }, { ...W, ao: (x, y, z) => 1 });
    if (lo) return paint(B.box, lay(tilt(lathe([[-.45, .012], [-.2, .012]], 4))), WOOD, BAMBOO, W);
    paint(B.box, lay(tilt(lathe([[.262, .0250], [.270, .0280], [.306, .0220], [.330, .0110], [.366, .0085], [.372, .0036]], n(4, 8, 16)))), LACQ, INK, W);
    // the stick: bamboo with its knots, the grip bound with black rattan
    paint(B.box, lay(tilt(lathe([[-.448, .0085], [-.444, .0122], [-.372, .0118], [-.370, .0102], [-.296, .0100], [-.292, .0122], [-.288, .0100], [-.20, .0100]], n(4, 6, 10)))), WOOD, (i, x) => (x < -.36 - 0 ? C(.05, .032, .022) : BAMBOO), W);
    // tied on with two turns of the same silk that hangs at the box: from the lid over it, round it and in under it
    for (const x of [-.112, .128]) { const c = y0 + x * SK, r = (.044 - x * .02) * GR, at = (a, k = 1) => [x, c + sin(a) * r * k, z0 + cos(a) * r * k]; rigid(B.box, inBox(tube([[x, hy + .003, hz - .040], at(1.75, 1.08), at(.60, 1.08), at(-.55, 1.08), at(-1.75, 1.08), [x, c - r - .012, hz + .012]], .0062, n(3, 3, 6))), REG.CORD, { ...W, seed: 230, k: 1 }); }
  }

  // 雪沓: boots of thick plaited straw up to the middle of the shin. One sock from the toes round the heel up the leg, a rope for an edge, a second skin of straw for a sole, tied above the ankle
  function yukigutsu() {
    const G = -LEG.ANKLE_Y, M = n(6, 10, 16), top = .178;
    // axis of the sock (frame of the foot, he looks to -z): [y, z, tilt of the ring (0 = it stands upright across the foot, 1 = it lies flat round the leg), half width, half height]
    const S = lo ? [[G + .034, -.200, 0, .036, .028], [G + .046, -.10, 0, .050, .044], [-.045, .010, .5, .052, .072], [top, .012, 1, .066, .070]]
      : [[G + .034, -.219, 0, .029, .022], [G + .041, -.188, 0, .0510, .0370], [G + .049, -.112, 0, .0560, .0470], [G + .060, -.056, .18, .0550, .0600], [-.050, .010, .5, .0565, .1040], [-.004, .010, .86, .0590, .0720], [.060, .012, 1, .0640, .0680], [top, .013, 1, .0750, .0780]];
    const w = (a, y, z, k) => { const up = st(-.045, .050, y), t = (1 - up) * st(-.108, -.150, z - (y - G) * .3); a.w(B['shin' + k], up); a.w(B['toe' + k], t); a.w(B['foot' + k], 1 - up - t); };
    both((s, k, mir) => { acc.g = s > 0 ? GRP.LEG_R : GRP.LEG_L; const fb = B['foot' + k], o = { w: (a, x, y, z) => w(a, y, z, k) }; let run = 0;
      const sock = wrap(S, M, ([y, z, t, hw, hh], i, a, j) => { if (!i && j) run += hypot(y - S[j - 1][0], z - S[j - 1][1]); const c = cos(a), q = sin(a), e = t * PI / 2, u = hh * q, lump = lo ? 0 : .0022 * noise3(c * 3, j * 1.7, q * 3 + s); return [c * (hw + lump) + (1 - t) * .003, max(G + .004, y + cos(e) * u), z - sin(e) * u, run / .0145, i / M * 15]; }, { capA: true });
      paint(fb, mir(sock), PLAIT, (i, x, y) => mix(STRAW, C(.40, .25, .10), .55 * st(-.02, G, y) + .25 * abs(noise3(x * 40, y * 40, i))), { ...o, ao: (x, y, z) => .72 + .28 * st(G, G + .05, y) });
      if (lo) return;
      // the sole, wider than the foot and turned up a little in front
      const MS = n(6, 11, 20), sole = [[G, .003], [G + .008, -.004], [G + .021, .002]].map(([y, d]) => Array.from({ length: MS }, (_, i) => { const p = outl(i / MS * K.MO), l = hypot(p[0], p[1] + .06) || 1, q = (.012 - d) / l; return [p[0] * (1 + q) + .003, y + .012 * st(-.150, -.214, p[1]), -.06 + (p[1] + .06) * (1 + q)]; }));
      rigid(fb, mir(orient(loftMesh(sole, { capA: true }))), REG.SOLE, { ...o, ao: .8 });
      // edge of rope, two cords
      const hoop = (y, rx, rz, z, r, q, seg) => tube(Array.from({ length: q }, (_, i) => { const a = i / q * TAU; return [cos(a) * rx, y + .003 * sin(a * 2 + 1), z + sin(a) * rz]; }), r, seg, { closed: true });
      paint(fb, mir(hoop(top, .0755, .0785, .013, .0115, n(6, 8, 16), n(3, 4, 7))), PLAIT, STRAW, { ...o, uv: (x, y, z, i) => [(i % n(3, 4, 7)) / n(3, 4, 7), ((i / n(3, 4, 7)) | 0) * 2.2] });
      rigid(fb, mir(hoop(.022, .0665, .0760, .011, .0058, n(6, 8, 16), 3)), REG.CORD, { ...o, seed: 200, k: 1 });
      for (const e of [1, -1]) rigid(fb, mir(tube([[0, .024, -.0640], [e * .025, .040, -.0700], [e * .020, .008, -.0720]], .0054, 3)), REG.CORD, { ...o, seed: 200, k: 1 });
    });
  }

  // 花笠: nine peonies of crumpled paper, sewn on along the edge of the hat, white and vermilion in turn, green between them
  function hanagasa() {
    acc.g = GRP.HEAD; const o = { L: [0, HAT.y, HAT.z] };
    // frame on the hat at (r, angle from the back): point, outward normal
    const on = (r, a) => { const h = .04, p = q => [HAT.R * q, brim(q, a)], [x0, y0] = p(r - h), [x1, y1] = p(r + h), l = hypot(x1 - x0, y1 - y0); return { y: brim(r, a), q: HAT.R * r, tip: Math.atan2(y0 - y1, x1 - x0) }; }, set = (m, r, a, up = 0) => { const f = on(r, a); return rot(move(rot(m, 0, f.tip), 0, f.y + up, f.q), 1, a); }, put = m => move(m, 0, 0, HAT.z);
    const PW = [C(.86, .82, .74), C(.62, .30, .24)], PV = [C(.66, .060, .026), C(.22, .010, .008)], GR = C(.050, .150, .045);
    // whorls inside each other, each a ring of petals: out to the wavy tips and back in under the next one. One skin, no petal is ever seen from behind
    const L = lo ? [[.006, .056]] : [[.008, .060, .17, 0], [.016, .032, .0, 1], [.031, .046, .20, 0], [.035, .020, .0, 1], [.049, .025, .24, 0], [.042, .006, .0, 1]], M = n(4, 10, 20), P = 5;
    const flower = (sz, ph) => { const U = [], m = loftMesh(lo ? [L[0], L[0]].map(([y, r], j) => Array.from({ length: M }, (_, i) => [sin(i / M * TAU) * r, y, cos(i / M * TAU) * r])).slice(1).concat([Array(M).fill([0, .046, 0])]) : L.map(([y, r, w, e], j) => Array.from({ length: M }, (_, i) => { const a = i / M * TAU, lobe = .5 + .5 * cos(a * P + ph + j * 1.6), q = sz * r * (1 + w * (lobe - .55) + .10 * noise3(cos(a) * 2 + ph, j, sin(a) * 2)), h = sz * (y + (w ? .010 * (lobe - .5) + .006 * noise3(cos(a) * 2.5, j + ph, sin(a) * 2.5) : 0)); U.push(sin(a * P) * .9, e ? .1 : 1); return [sin(a) * q, h, cos(a) * q]; })), { capB: !lo }); if (!lo) U.push(0, 0); m.U = lo ? undefined : U; return orientUp(m); };
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, wh = min(i, 9 - i) % 2 === 0, T = wh ? PW : PV, sz = 1.12 + .08 * sin(i * 2.4 + .6), f = flower(sz, i * 1.3), m = put(set(f, .74, a, -.002)); paint(B.hat, m, PETAL, k => { const j = min(L.length - 1, (k / M) | 0); return lo ? T[0] : j === L.length - 1 ? C(.62, .40, .06) : L[j][3] ? T[1] : T[0]; }, { ...o, ao: (x, y, z) => 1 });
      if (lo) continue;
      // two leaves in every gap, folded along the middle
      const b = a + TAU / 18; for (const e of i % 2 ? [1, -1] : [1]) { const l = .066, leaf = orientUp(meshNormals({ P: Float32Array.from([-.004, .004, 0, l * .45, .011, -.020, l * .48, .004, 0, l * .45, .011, .020, l, .014, 0]), I: [0, 3, 2, 0, 2, 1, 2, 3, 4, 1, 2, 4], U: [0, 0, -1, .5, 0, .5, 1, .5, 0, 1] })); paint(B.hat, put(set(rot(leaf, 1, e * 1.05 + PI / 2), .765 - .05 * e, b, .001)), PETAL, GR, o); } }
  }
  // 風車: a square of paper, cut from its corners, every second corner folded over to the pin: four hollow blades. They turn on bones of their own (Animator), the sticks are tied to the edges of the box
  function kazaguruma() {
    acc.g = GRP.BOX; const RR = .124, Q = RR / .096, PAPERS = [VERM, C(.86, .52, .035), C(.030, .20, .55), C(.90, .86, .76)]; for (const [s, k] of [[1, 'R'], [-1, 'L']]) {
      const at = (r, a, z) => [cos(a) * r * s, sin(a) * r, z], skins = [];
      for (let b = 0; b < 4; b++) { const a = b * TAU / 4 + (s > 0 ? .3 : .9), g = [[at(.003, a, .002), at(.004, a + 1.2, .003), at(.006, a + 1.3, .024)], [at(.052 * Q, a - .10, .001), at(.066 * Q, a + 1.02, .028), at(.030 * Q, a + .86, .046)], [at(RR, a, .000), at(.094 * Q, a + .56, .018), at(.060 * Q, a + .50, .041)]].map((r, i) => r.map((p, j) => [...p, .5, i / 2]));
        if (lo) { if (!b) paint(B['pin' + k], { P: Float32Array.from([RR, 0, .01, 0, RR, .01, -RR, 0, .01, 0, -RR, .01]), N: new Float32Array(12).map((_, i) => (i % 3 === 2 ? 1 : 0)), I: [0, 1, 2, 0, 2, 3] }, PAPER, WHITE); continue; }
        const m = sheet(g, .0010, true, () => [0, 0, 1]), nb = 9, col = [PAPERS[b], PAPERS[b].map(v => v * .80 + 26)];
        paint(B['pin' + k], m, PAPER, i => col[i >= nb ? 1 : 0], { ao: (x, y, z) => .62 + .38 * st(.0, .05, hypot(x, y)) }); }
      if (lo) { paint(B.box, inBox(tube([[s * .186, .02, .100], [s * PIN[0], PIN[1], PIN[2] - .008]], .005, 3)), WOOD, BAMBOO, { L: BOXO }); continue; }
      paint(B['pin' + k], rot(lathe([[.024, .0135], [.052, .0105]], n(3, 4, 9)), 0, PI / 2), LACQ, C(.60, .36, .05));
      paint(B.box, inBox(tube([[s * .1850, .030, .1300], [s * PIN[0], PIN[1] + .006, PIN[2] - .006]], .0048, n(3, 3, 6))), WOOD, BAMBOO, { L: BOXO }); }
  }

  // what hangs at the box in the place of the left tassel swings on its bone. A brass hook leads from the ring outwards: it must not lie inside the lacquer, and nobody shall ask what holds it there
  function hang(x, y, z, r = .0058) { if (!lo) paint(B.tasL, tube([[.004, -.004, -.004], [x * .25, .020, z * .42], [x * .85, .024, z * .92], [x, y, z]], r, n(3, 3, 5)), LACQ, C(.60, .36, .05)); }
  // 風鈴: a bell of blown glass with a goldfish painted on it, a strip of paper below that catches the wind
  function furin() {
    acc.g = GRP.BOX; const b = B.tasL, z = .072, y0 = -.026, M = n(6, 10, 20), Z = 1.85, at = m => move(scale1(m, Z), -.026, y0, z); hang(-.026, y0 + .008, z);
    const S = lo ? [[0, .012], [-.036, .040], [-.066, .030]] : [[.004, .0050], [-.003, .0190], [-.018, .0350], [-.038, .0405], [-.058, .0340], [-.066, .0310]]; const bell = orient(loftMesh(S.map(([y, r]) => Array.from({ length: M }, (_, i) => { const a = i / M * TAU; return [cos(a) * r, y, sin(a) * r]; })), { capA: true }));
    paint(b, at(bell), GLASS, C(.62, .86, .90)); if (lo) return paint(b, at(move(lathe([[-.125, .018], [0, .018]], 4), 0, -.068, 0)), PAPER, WHITE);
    // inside of the bell, seen past the rim
    paint(b, at(facing(loftMesh([S[3], S[5]].map(([y, r]) => Array.from({ length: M }, (_, i) => { const a = i / M * TAU; return [cos(a) * r * .97, y, sin(a) * r * .97]; }))), (x, y, z) => [-x, 0, -z])), GLASS, C(.45, .70, .76));
    // the goldfish: body, tail, one fin, laid on the curve of the glass where he is seen from behind; three blades of water weed
    const R = curve(S.map(([y, r]) => [-y, r]).sort((p, q) => p[0] - q[0])), on = (x, y) => { const r = R(-y) + .0012, a = x / r; return [sin(a) * r, y, cos(a) * r]; }, flat = (pts, I, c) => { const P = pts.map(p => on(p[0], p[1])), l = P.map(p => { const q = hypot(p[0], p[2]); return [p[0] / q, 0, p[2] / q]; }); paint(b, at({ P: Float32Array.from(P.flat()), N: Float32Array.from(l.flat()), I }), LACQ, c); };
    flat([[-.021, -.031], [-.011, -.022], [.005, -.024], [.011, -.033], [.004, -.042], [-.011, -.041], [.027, -.021], [.021, -.034], [.029, -.046]], [0, 5, 1, 1, 5, 4, 1, 4, 2, 2, 4, 3, 3, 7, 6, 3, 8, 7], C(.72, .070, .020));
    // clapper and strip: a wish on red-edged paper
    const l0 = -.072, len = .118; paint(b, at(tube([[0, -.020, 0], [.001, l0 - .012, .001]], .0016, 3)), CLOTH, WHITE);
    const from = acc.count, g = [0, .10, .5, 1].map(t => [-1, 1].map(e => [e * .0175 + .004 * t * t, l0 - .010 - len * t, .004 * sin(t * 4), .5, 1 - t])), strip = sheet(g, .0008, true, () => [0, 0, 1]); paint(b, at(strip), LOOSE, i => ((i % 8) < 4 ? VERM : C(.80, .75, .62))); for (let i = from; i < acc.count; i++) acc.l[i * 4] = .012 + .10 * strip.U[(i - from) * 2 + 1];
    // three strokes of writing on it: thin quads, a hair in front of the paper
    for (const [y, w, h] of [[-.034, .009, .0022], [-.050, .0022, .016], [-.066, .010, .0022], [-.084, .0022, .012]]) { const m = { P: Float32Array.from([-w, y - h, 0, w, y - h, 0, w, y + h, 0, -w, y + h, 0]), N: Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), I: [0, 1, 2, 0, 2, 3] }, f2 = acc.count, t = -(y + .010) / len; paint(b, at(move(m, .003 * t, l0, .0016 + .004 * sin(t * 4))), LOOSE, INK); for (let i = f2; i < acc.count; i++) acc.l[i * 4] = .012 + .10 * (1 - t); }
  }

  // 提灯: a folding lantern of the couriers, with his number 壱 on it. Its candle shows by day as a warm breath, at night it is a lamp
  function chochin() {
    acc.g = GRP.BOX; const b = B.tasL, z = .078, y0 = -.030, BIG = 1.32, M = n(6, 12, 24), H2 = .140, R0 = .0590, at = m => move(scale1(m, BIG), -.040, y0 - .012, z), rad = curve([[0, .034], [.12, .0505], [.32, R0], [.55, R0 * 1.005], [.80, .0530], [1, .0350]]); hang(-.040, y0 + .003, z);
    const T = lo ? [0, .4, 1] : [0, .10, .26, .44, .62, .80, .92, 1], body = facing(wrap(T, M, (t, i, a) => [cos(a) * rad(t), -t * H2, sin(a) * rad(t), t * 13, 1 - abs(t - .52) * 1.5]), (x, y, z) => [x, 0, z]);
    paint(b, at(body), GLOW, C(.80, .58, .30), { ao: 1 }); const ring = (y, h, r) => paint(b, at(move(lathe([[0, r * .93], [0, r], [h, r], [h, r * .86]], n(5, 9, 18)), 0, y, 0)), LACQ, INK); if (lo) return;
    ring(-.004, .013, .0385); ring(-H2 - .009, .013, .0395); rigid(b, at(tube([[0, .040, -.002], [0, .008, 0]], .0030, 3)), REG.CORD, { seed: 230, k: 1 });
    // the number, brushed on the paper: strokes as thin strips that follow the curve. x, y in a square of 1
    const Q = .074, Y = -.108, on = (u, v) => { const x = (u - .5) * Q, y = Y + v * Q, r = rad(-y / H2) + .0016, a = x / r; return [sin(a) * r, y, cos(a) * r]; };
    for (const [x0, v0, x1, v1, w, e = 1, k = 1] of [[.06, .885, .94, .905, .046, 3], [.50, 1.0, .50, .71, .050], [.20, .70, .80, .715, .042, 3], [.07, .535, .93, .555, .042, 3, .9], [.095, .56, .055, .40, .046, 1, .5], [.93, .57, .86, .41, .046, 1, .5], [.74, .37, .33, .25, .042, 2, .7], [.31, .44, .31, .06, .048], [.29, .045, .84, .045, .044, 2], [.82, .05, .86, .19, .040, 1, .4]]) { const dx = x1 - x0, dy = v1 - v0, l = hypot(dx, dy), nx = -dy / l * w, ny = dx / l * w, P = [], N = [], I = []; for (let i = 0; i <= e; i++) { const t = i / e, q = 1 - (1 - k) * t; for (const s of [-1, 1]) { const p = on(x0 + dx * t + nx * s * q, v0 + dy * t + ny * s * q); P.push(...p); N.push(p[0], 0, p[2]); } if (i) { const a = i * 2 - 2; I.push(a, a + 2, a + 3, a, a + 3, a + 1); } }
      const m = { P: Float32Array.from(P), N: Float32Array.from(N.map((v, i) => v / R0)), I }; paint(b, at(m), CLOTH, INK); }
  }

  // 唐草の包み: the whole box tied up in a green cloth. The cloth is drawn tight over the corners and gathered above, where two ears stick out of the knot. Coordinates of the middle of the box
  function karakusa() {
    acc.g = GRP.BOX; const X = hx + .013, Z = hz + .011, o = { L: BOXO }, GREEN = C(.010, .125, .034), DEEP = C(.006, .072, .020), cr = .034, side = n(0, 5, 8), arc = n(1, 3, 5), O = [];
    // once round: corners as arcs, points between them; [x, z] of a square of half size 1 with the arcs drawn in
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([a, b], q) => { const h0 = q * PI / 2, c = [a * (X - cr), b * (Z - cr)], next = [[-1, 1], [-1, -1], [1, -1], [1, 1]][q]; for (let i = 0; i < arc; i++) { const t = h0 + (arc > 1 ? i / (arc - 1) : .5) * PI / 2; O.push([c[0] + cos(t) * cr * (arc > 1 ? 1 : 1.3), c[1] + sin(t) * cr * (arc > 1 ? 1 : 1.3)]); } const e0 = O[O.length - 1], t1 = h0 + PI / 2, e1 = [next[0] * (X - cr) + cos(t1) * cr, next[1] * (Z - cr) + sin(t1) * cr]; for (let i = 1; i <= side; i++) O.push([e0[0] + (e1[0] - e0[0]) * i / (side + 1), e0[1] + (e1[1] - e0[1]) * i / (side + 1)]); });
    // begin the seam in the middle of the side that lies on his back
    const M = O.length, rn = O.findIndex((p, i) => p[1] < -Z + .001 && abs(p[0]) < X * .4), at = i => O[((i % M) + (lo ? 0 : rn)) % M], len = [0]; for (let i = 1; i <= M; i++) len.push(len[i - 1] + hypot(at(i)[0] - at(i - 1)[0], at(i)[1] - at(i - 1)[1]));
    // [height, size, how much of the gathers, way]
    const R = lo ? [[-hy - .006, .95, 0, 0], [hy + .010, .95, 0, .4], [.262, .10, 0, .6]] : [[-hy - .009, .86, 0, 0], [-hy - .008, .960, 0, .02], [-hy + .016, 1, 0, .045], [-.105, 1.008, .15, .13], [-.010, 1.010, .25, .22], [.085, 1.006, .45, .31], [.160, 1.000, .8, .385], [hy + .004, .968, 1, .43], [hy + .015, .84, 1.2, .455], [hy + .021, .62, 1.6, .50], [hy + .030, .38, 1.6, .55], [hy + .044, .17, .6, .59]];
    const m = wrap(R, M, ([y, k, g, v], i) => { const p = at(i), a = Math.atan2(p[1], p[0]), f = lo ? 0 : g * (.0050 * sin(a * 9 + 1) + .0030 * sin(a * 17 + y * 30)) + .0035 * noise3(p[0] * 14, y * 13, p[1] * 14), out = y < hy + .01 ? 1 + f / .16 : 1; return [p[0] * k * out, y + (out === 1 ? f * 1.5 : 0) + (k > .9 && y > .1 ? -.004 * cos(a * 4) : 0), p[1] * k * out + (1 - k) * .012, len[i], v]; }, { capA: true, capB: lo });
    paint(B.box, inBox(facing(m, (x, y, z) => [x, 0, z])), SCROLL, (i, x, y) => mix(DEEP, GREEN, .35 + .65 * st(-.2, .1, y - BOXO[1])), { ...o, ao: (x, y, z) => { const r = hypot((x - BOXO[0]) / X, (z - BOXO[2] - .012) / Z), h = y - BOXO[1]; return (h > hy ? .42 + .58 * st(.10, .7, r) : .74 + .26 * st(-hy, -hy + .05, h)); } });
    // the knot: a tight roll across, one over it; two ears, folded once, that stand up and out and let their tips hang; the short ends of the other two corners
    const top = m2 => inBox(m2, 0, hy + .052, .012), knot = (sx, sy, sz, q) => { const e = ball(1, q, n(3, 5, 8)); return scale(e, sx, sy, sz); };
    paint(B.box, top(rot(knot(.040, .025, .026, n(4, 7, 14)), 2, .15)), SCROLL, GREEN, { ...o, uv: (x, y, z) => [x * 1.4, y + z], ao: .85 }); if (!lo) paint(B.box, top(rot(knot(.019, .030, .031, n(4, 7, 14)), 2, .10)), SCROLL, GREEN, { ...o, uv: (x, y, z) => [x + .02, y * 1.4 + z], ao: .95 });
    const ear = (dir, L, lift, w0, yaw) => { const T = lo ? [0, .55, 1] : [0, .16, .38, .64, .86, 1], Q = n(3, 7, 12), P = T.map(t => { const s = sin(t * PI * .86), hw = .012 + w0 * Math.pow(s, .75) * (1 - .25 * t), th = (.010 + .006 * s) * (1 - .7 * t); return Array.from({ length: Q }, (_, i) => { const a = i / Q * TAU, c = cos(a), q = sin(a); return [.012 + L * t, lift * sin(t * 2.25) - .012 * t * t + th * q + .010 * abs(c) * s, c * hw]; }); }), e = loftMesh(P, { capA: true, capB: true }); return top(rot(rot(dir > 0 ? orient(e) : orient({ ...e, P: e.P.map((v, i) => (i % 3 ? v : -v)) }), 0, .55), 1, yaw)); };
    for (const [d, L, l, w, yaw] of lo ? [[1, .150, .085, .036, 0], [-1, .150, .080, .036, 0]] : [[1, .152, .086, .036, .18], [-1, .146, .078, .034, -.10], [1, .074, .020, .024, -1.05], [-1, .070, .016, .022, -.95]]) paint(B.box, ear(d, L, l, w, yaw), SCROLL, GREEN, { ...o, uv: (x, y, z) => [x * 1.0 + .3, z * 1.0 + y * .3], ao: (x, y, z) => .55 + .45 * st(.02, .07, abs(x)) });
  }

  // 高下駄: a board of paulownia on two high teeth, thongs of vermilion silk. The board stays flat with the toes while the heel leaves it: that is how one walks on them
  function geta() {
    const G = -LEG.ANKLE_Y, T = G + .0145, M = n(4, 8, 18), low = G - GETA_LIFT; both((s, k, mir) => { acc.g = s > 0 ? GRP.LEG_R : GRP.LEG_L; const fb = B['foot' + k], o = { w: a => { a.w(B['toe' + k], .72); a.w(fb, .28); } }, base = C(.66, .46, .26), kiri = o => o;
      const out = d => Array.from({ length: M }, (_, i) => { const a = (i + .5) / M * TAU, c = cos(a), q = sin(a), p = v => Math.sign(v) * Math.pow(abs(v), .42); return [.003 + p(c) * (.0455 - d), 0, -.060 + p(q) * (.139 - d)]; }), ring = (y, d) => out(d).map(p => [p[0], y, p[2]]);
      if (lo) { paint(fb, mir(orient(loftMesh([ring(T - .022, 0), ring(T, 0)], { capA: true, capB: true }))), WOOD, base, o); }
      else paint(fb, mir(orient(loftMesh([ring(T - .0215, .001), ring(T - .021, .0), ring(T - .001, 0), ring(T, .0015)], { capA: true, capB: true }))), WOOD, (i, x, y) => (y > T - .003 ? base : C(.42, .27, .14)), o);
      for (const [z, d] of [[-.118, 1], [-.004, -1]]) { const x0 = .0400, x1 = .0500, h = .0085, h2 = .0100, y1 = T - .020, P = [], N = [], I = [], face = (pts, nn) => { const q = P.length / 3; for (const p of pts) { P.push(p[0] + .003, p[1], p[2] + z); N.push(...nn); } I.push(q, q + 1, q + 2, q, q + 2, q + 3); }; if (!lo) { face([[-x0, y1, h], [-x1, low, h2], [x1, low, h2], [x0, y1, h]], [0, 0, 1]); face([[x0, y1, -h], [x1, low, -h2], [-x1, low, -h2], [-x0, y1, -h]], [0, 0, -1]); face([[x0, y1, h], [x1, low, h2], [x1, low, -h2], [x0, y1, -h]], [1, 0, 0]); face([[-x0, y1, -h], [-x1, low, -h2], [-x1, low, h2], [-x0, y1, h]], [-1, 0, 0]); face([[-x1, low, h2], [-x1, low, -h2], [x1, low, -h2], [x1, low, h2]], [0, -1, 0]); } else { face([[-x0, y1, 0], [-x1, low, 0], [x1, low, 0], [x0, y1, 0]], [0, 0, 1]); }
        paint(fb, mir({ P: Float32Array.from(P), N: Float32Array.from(N), I }), WOOD, (i, x, y) => (y < low + .001 ? C(.20, .12, .065) : C(.50, .33, .17)), o); }
      if (lo) return; for (const e of [1, -1]) paint(fb, mir(tube([[-.0005, T + .008, -.150], [e * .022 + .002, T + .044, -.108], [e * .0405 + .003, T - .002, -.036]], n(0, .0070, .0072), n(3, 3, 7))), CLOTH, VERM, o); });
  }

  // ひょっとこ: the mask of the clown who blows into the fire: one eye wide open, one brow far too high, the mouth pushed out to one side, a spotted towel round his head. He lies on the back of the hat and looks at whoever runs behind
  function hyottoko() {
    acc.g = GRP.HEAD; const o = { L: [0, HAT.y, HAT.z] }, tilt = -.84, put = m => move(rot(scale1(m, 1.36), 0, tilt), 0, brim(.65, 0) - .004, HAT.R * .715 + HAT.z);      // own frame: x to his right as one sees it from behind, y up, z out of the face
    const W = curve([[-1, .035], [-.86, .044], [-.5, .0585], [-.1, .0660], [.4, .0640], [.8, .0500], [1, .0300]]), H = .083, SK = C(.74, .37, .17), RED = C(.66, .085, .040), LIP = C(.80, .040, .018), bump = (x, y, cx, cy, rx, ry) => { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; return Math.exp(-d); };
    const Z = (x, y) => { const v = y / H, q = min(1, (x / W(v)) ** 2 * .92 + max(0, abs(v) - .55) ** 2 * 1.6); return .050 * sqrt(max(0, 1 - q)) + .0170 * bump(x, y, 0, -.006, .0135, .0150) + .0060 * bump(x, y, 0, .018, .010, .020) + .0100 * bump(x, y, .036, -.018, .017, .017) + .0085 * bump(x, y, -.036, -.022, .017, .017) + .0060 * bump(x, y, .028, .044, .020, .010) + .0040 * bump(x, y, -.028, .030, .020, .010) - .0070 * bump(x, y, .026, .018, .013, .011) - .0060 * bump(x, y, -.026, .012, .013, .009) + .0120 * bump(x, y, -.015, -.046, .020, .015); };
    const nu = n(4, 12, 22), nv = n(4, 13, 24), g = []; for (let j = 0; j <= nv; j++) { const v = -1 + 2 * j / nv, w = W(v); g.push(Array.from({ length: nu + 1 }, (_, i) => { const u = sin((i / nu - .5) * PI * .98), x = u * w, y = v * H; return [x, y, Z(x, y), .5, 0]; })); }
    const face = sheet(g, 0, false, () => [0, 0, 1]); paint(B.hat, put(face), LACQ, i => { const x = face.P[i * 3], y = face.P[i * 3 + 1], ch = max(bump(x, y, .037, -.018, .015, .014), bump(x, y, -.038, -.022, .015, .014)), be = bump(x, y, -.010, -.062, .034, .013) * .55, nose = bump(x, y, 0, -.010, .010, .010) * .6; return mix(mix(SK, RED, min(1, ch * .75 + nose)), C(.34, .30, .30), be); }, { ...o, ao: (x, y, z) => 1 });
    if (!lo) {
      // eyes: white, black; the right one stares, the left one squints. Brows of black hair, one of them far up
      const lay = (cx, cy, rx, ry, q, up, c, kind = LACQ) => { const P = [cx, cy, Z(cx, cy) + up + .0012], N = [0, 0, 1], I = []; for (let i = 0; i < q; i++) { const a = i / q * TAU, x = cx + cos(a) * rx, y = cy + sin(a) * ry; P.push(x, y, Z(x, y) + up); N.push(cos(a) * .5, sin(a) * .5, .8); I.push(0, i + 1, (i + 1) % q + 1); } paint(B.hat, put({ P: Float32Array.from(P), N: Float32Array.from(N), I }), kind, c, o); };
      lay(.027, .016, .0215, .0205, n(5, 9, 18), .0034, C(.90, .87, .78)); lay(.025, .012, .0100, .0105, n(4, 7, 14), .0060, INK, CLOTH); lay(-.027, .009, .0195, .0095, n(5, 9, 18), .0034, C(.90, .87, .78)); lay(-.023, .008, .0088, .0080, n(4, 6, 14), .0058, INK, CLOTH);
      const brow = (x0, y0, x1, y1, x2, y2, w) => { const P = [], N = [], I = []; for (let i = 0; i <= 4; i++) { const t = i / 4, x = x0 * (1 - t) ** 2 + 2 * x1 * t * (1 - t) + x2 * t * t, y = y0 * (1 - t) ** 2 + 2 * y1 * t * (1 - t) + y2 * t * t, h = w * (.35 + sin(t * 2.7 + .3) * .8); for (const e of [-1, 1]) { P.push(x, y + e * h, Z(x, y + e * h) + .0045); N.push(0, .2, 1); } if (i) { const a = i * 2 - 2; I.push(a, a + 2, a + 3, a, a + 3, a + 1); } } paint(B.hat, put(facing({ P: Float32Array.from(P), N: Float32Array.from(N), I }, () => [0, 0, 1])), CLOTH, INK, o); };
      brow(.008, .046, .028, .070, .050, .044, .0078); brow(-.008, .030, -.028, .038, -.050, .022, .0072);
      // the mouth: a trumpet that points to his left and up a little
      const cx = -.016, cy = -.047, dir = [-.46, -.16, .87], MQ = n(5, 10, 20), rows = [[0, .0235], [.009, .0190], [.018, .0175], [.0250, .0250], [.0300, .0170], [.020, .0070]]; const mouth = loftMesh(rows.map(([t, r]) => Array.from({ length: MQ }, (_, i) => { const a = i / MQ * TAU, u = [dir[2], 0, -dir[0]], v = [0, 1, 0]; return [0, 1, 2].map(k => [cx, cy, Z(cx, cy) - .006][k] + dir[k] * t + (u[k] * cos(a) * 1.08 + v[k] * sin(a) * .92) * r); })), { capB: true }); paint(B.hat, put(orient(mouth)), LACQ, i => { const j = min(5, (i / MQ) | 0); return j < 2 ? mix(SK, RED, .15 + .3 * j) : j < 5 ? LIP : C(.05, .008, .006); }, o); }
    // the towel: from the forehead round the cheeks to a knot under the chin; it closes the mask against the hat
    const q = n(8, 18, 32), T = loftMesh([[1.0, -.004, 0], [1.10, .0115, 0], [1.22, .002, 0], [1.20, -.030, 0]].slice(lo ? 1 : 0).map(([k, z]) => Array.from({ length: q + 1 }, (_, i) => { const a = i % q / q * TAU, v = -cos(a), s = sin(a), x = W(max(-1, min(1, v * .98))), e = Math.pow(abs(s), .55) * Math.sign(s), lump = lo ? 0 : .0030 * noise3(s * 4, v * 4, k * 9); return [e * max(x, .036) * (k + lump * 9), v * H * (1 + (k - 1) * .85), z + .012 + lump]; })), { open: true }); const U = []; for (let j = 0; j < (lo ? 3 : 4); j++) for (let i = 0; i <= q; i++) U.push(i / q * 22, j * 1.3 + .3); T.U = U; paint(B.hat, put(facing(T, (x, y, z) => [x, y, .02])), SPOT, C(.80, .77, .70), { ...o, ao: .95 });
    if (!lo) { const kn = [0, -H - .010, .020]; paint(B.hat, put(move(scale(ball(1, 6, 4), .0125, .0100, .0110), ...kn)), SPOT, C(.80, .77, .70), { ...o, uv: (x, y) => [x * 80, y * 80] }); for (const s of [1, -1]) { const e = sheet([[0, .004], [.5, .0125], [1, .0145]].map(([t, w]) => [-1, 1].map(c => [s * (.006 + .040 * t) + c * w * .35 * s, kn[1] - .020 * t * t + c * w, kn[2] + .006 * sin(t * 3), t * 2.4, c * .9])), .0012, true, () => [0, 0, 1]); paint(B.hat, put(e), SPOT, C(.80, .77, .70), o); } }
  }

  // 鯉の襟巻: the two tails of the scarf are carp of thin silk, as they fly over the houses in May: the round mouth sits at the knot, the wind blows through it. The cloth of the scarf moves them (its bones, runner_scarf.js). Black one long, vermilion one short; scales, gill and eye are painted by the shader
  function koi() {
    acc.g = GRP.SCARF; const M = n(5, 12, 18), hw = curve([[0, .030], [.05, .046], [.14, .064], [.30, .074], [.48, .066], [.66, .046], [.80, .027], [.88, .022]]), ht = curve([[0, .028], [.05, .037], [.14, .044], [.30, .043], [.50, .033], [.70, .019], [.88, .008]]);
    for (let t = 0; t < 2; t++) { const sg = SCARF.SEG[t], len = sg * (SCARF.N - 1), b0 = B['sc' + t + '_0'], O = F.pos(b0), BODY = t ? C(.62, .062, .018) : C(.020, .021, .028), FIN = t ? C(.62, .105, .035) : C(.046, .048, .062), back = -1;
      const w = (a, x, y) => { const f = max(0, (O[1] - y) / sg), c = Math.round(f), e = f - c; for (const [k, v] of [[c - 1, .5 * (.5 - e) ** 2], [c, .75 - e * e], [c + 1, .5 * (.5 + e) ** 2]]) a.w(b0 + max(0, min(SCARF.N - 1, k)), v); };
      // points are given as (across, metres from the mouth, out of the cloth); the back of the fish lies behind him, where he is looked at from
      const add = (m, kind, c, ao = 1) => { acc.kind = kind; const f = typeof c === 'function'; acc.mesh(m, (a, x, y, z, nx, ny, nz, i) => { const T2 = f ? c(i) : c; w(a, x, y); a.v(x, y, z, nx, ny, nz, REG.PAINT, T2[0], T2[1], T2[2], typeof ao === 'function' ? ao(i) : ao, x - O[0], y - O[1], z, 0, m.U ? m.U[i * 2] : .5, m.U ? m.U[i * 2 + 1] : 0, 0); }); acc.kind = 128; };
      const TT = lo ? [0, .12, .32, .62, .88] : eco ? [0, .03, .08, .14, .22, .31, .40, .49, .58, .66, .74, .81, .88] : Array.from({ length: 20 }, (_, i) => i / 19 * .88), U = [];
      const ring = (v, k = 1, dy = 0) => Array.from({ length: M }, (_, i) => { const a = i / M * TAU, c = cos(a), s = sin(a); U.push(min(i, M - i) / M * 2, v * len); return [O[0] + back * c * hw(v) * k, O[1] - v * len - dy, s * ht(v) * k]; });
      const body = facing(loftMesh([...TT.map(v => ring(v))], { capB: true }), (x, y, z) => [x - O[0], 0, z * 3]); U.push(.5, .88 * len); body.U = U; add(body, SCALE, BODY);
      if (lo) { const e = O[1] - .87 * len; add(facing(loftMesh([[[-.02, e, 0], [.02, e, 0]], [[-.075, O[1] - len, 0], [.075, O[1] - len, 0]]].map(r => r.map(p => [p[0] + O[0], p[1], p[2]])), { open: true }), () => [0, 0, 1]), PETAL, FIN); continue; }
      // the mouth: a white hoop, and the dark inside of the sleeve behind it
      { U.length = 0; const hoop = tube(Array.from({ length: M }, (_, i) => { const a = i / M * TAU; return [O[0] + cos(a) * .031, O[1] + .002, sin(a) * .029]; }), .0058, n(3, 3, 6), { closed: true }); add(hoop, CLOTH, C(.78, .74, .66)); const inn = facing(loftMesh([ring(.002, .9), ring(.05, .7)], { capB: true }), (x, y, z) => [O[0] - x, .1, -z]); inn.U = undefined; add(inn, CLOTH, C(.10, .04, .03), .5); }
      const fin = (g, c = FIN) => add(sheet(g.map(r => r.map(p => [O[0] + back * p[0], O[1] - p[1], p[2], p[3], p[4]])), .0010, true, () => [0, 0, 1]), PETAL, c), L = len;
      // tail: forked, wide, soft; back fin with a wavy edge; two pairs of small fins below
      fin([[0, .018], [.5, .056], [1, .092]].map(([u, w2]) => [-1, -.5, 0, .5, 1].map(e => [e * w2 * (e > 0 ? 1.08 : .95), L * .872 + L * .132 * u * (.72 + .30 * abs(e)) , .006 * sin(e * 5 + u * 3) * u, e, u])));
      fin([[.24, .016], [.33, .036], [.43, .030], [.54, .012]].map(([v, h], i) => [0, 1].map(e => [hw(v) - .004 + e * h, L * (v + e * .035), .004 * sin(i * 2) * e, (i - 1.5) / 1.5, e])));
      for (const [v, h, x] of [[.205, .056, -.25], [.52, .034, -.62]]) for (const s of [1, -1]) fin([0, .5, 1].map(u => [-1, 1].map(e => [hw(v) * x - h * u * .45 + e * .010 * (.5 + u), L * v + h * u + e * .004, s * (ht(v) * .80 + .016 * sin(u * 2.2)), e, u]))); }
  }

  // 盆栽: a pine of twenty centimetres in a glazed pot. A trunk that has thought it over three times, needles in clouds, moss; tied to the lid, because he runs. It stands on the back edge of the lid and leans out to his right as if grown in the wind: under the brim of the hat nobody would see it in the run
  function bonsai() {
    acc.g = GRP.BOX; const BX = .078, BZ = hz - .056, o = { L: BOXO }, BIG = 1.30, put = (m, x = 0, y = 0, z = 0) => inBox(rot(scale1(move(m, x, y, z), BIG), 1, .16), BX, hy + .002, BZ), GL = C(.018, .066, .160), GD = C(.010, .034, .085), sq8 = (a, b, y, c = .3) => [[1, c], [c, 1], [-c, 1], [-1, c], [-1, -c], [-c, -1], [c, -1], [1, -c]].map(([x, z]) => [x * a * (abs(x) === 1 ? 1 : 2.35), y, z * b * (abs(z) === 1 ? 1 : 2.35)]);
    if (lo) { paint(B.box, put(orient(loftMesh([sq8(.050, .036, 0), sq8(.064, .046, .044)], { capA: true, capB: true }))), LACQ, GL, o); }
    else { paint(B.box, put(orient(loftMesh([sq8(.050, .036, .004), sq8(.055, .040, .014), sq8(.060, .043, .036), sq8(.060, .043, .036), sq8(.066, .049, .0375), sq8(.066, .049, .0465), sq8(.0655, .0485, .048), sq8(.058, .041, .048), sq8(.057, .040, .041)], { capA: true }))), LACQ, (i, x, y) => (((i / 8) | 0) > 7 ? GD : mix(GD, GL, st(0, .03, y - BOXO[1] - hy))), o);
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) paint(B.box, put(lathe([[-.002, .008], [.006, .010]], 4, { capA: false, capB: false }), x * .036, 0, z * .024), LACQ, GD, o); }
    const moss = loftMesh([sq8(.057, .040, .040), sq8(.036, .026, .049)], { capB: true }); if (!lo) paint(B.box, put(orientUp(moss)), NEEDLE, C(.085, .150, .022), o);
    const T = [[-.012, .040, .004], [.010, .058, .004], [.034, .074, .002], [.036, .096, .002], [.020, .114, .004], [.024, .134, .008], [.050, .150, .008]], bark = C(.115, .062, .036); paint(B.box, put(tube(lo ? [T[0], T[2], T[4], T[6]] : T, t => .0135 - .0085 * t + (t < .1 ? .004 : 0), n(3, 6, 10))), WOOD, (i, x, y, z) => mix(bark, C(.22, .13, .08), .5 + .5 * noise3(x * 90, y * 60, z * 90)), o);
    // clouds of needles: [x, y, z, half width, height]
    const P = [[-.046, .098, .010, .044, .020], [.106, .078, .010, .050, .021], [-.022, .136, .000, .038, .019], [.094, .122, .000, .044, .021], [.054, .164, .008, .050, .025], [.046, .100, .036, .034, .017], [.002, .112, .036, .030, .016]], S = K.xh ? [[-.30, .55], [-.10, .95], [.12, 1], [.42, .90], [.70, .66], [.90, .36]] : lo ? [[0, 1]] : [[-.22, .62], [.02, 1], [.48, .84], [.86, .46]], Q = n(4, 9, 18);
    P.slice(0, lo ? 5 : 7).forEach(([x, y, z, r, h], c) => { if (!lo && c !== 4) paint(B.box, put(tube([T[c < 2 || c > 4 ? 2 : 4], [x * .55, y - .006, z * .5], [x * .9, y + .002, z * .9]], .0036, 3)), WOOD, bark, o);
      const m = loftMesh(S.map(([v, k]) => Array.from({ length: Q }, (_, i) => { const a = i / Q * TAU + c + v, w = k * r * (1 + (lo ? 0 : .34 * noise3(cos(a) * 2.2 + c * 5, v * 2, sin(a) * 2.2))); return [cos(a) * w * 1.08, h * v + (lo ? 0 : .0065 * noise3(cos(a) * 3, c * 7, sin(a) * 3)), sin(a) * w * .88]; })), { capA: true, capB: true }); if (lo) { m.P[(Q + 1) * 3 + 1] += h * .9; m.P[Q * 3 + 1] -= .003; }
      paint(B.box, put(orient(m), x, y, z), NEEDLE, (i, X, Y) => mix(C(.018, .056, .020), C(.110, .225, .050), st(-.004, h * .8, Y - BOXO[1] - hy - .002 - y)), { ...o, ao: (X, Y) => .55 + .45 * st(-.004, h * .5, Y - BOXO[1] - hy - .002 - y) }); });
    // two turns of cord over the pot, down to the edge of the lid
    if (!lo) for (const s of [1, -1]) rigid(B.box, inBox(tube([[BX + s * .040, .134, hz + .007], [BX + s * .038, hy + .004, hz + .007], [BX + s * .034, hy + .049, BZ + .050], [BX + s * .028, hy + .052, BZ - .046]], .0036, 3)), REG.CORD, { ...o, seed: 230, k: 1 });
  }
}
