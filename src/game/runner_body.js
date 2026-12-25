// The hero's body and clothes, modelled as signed distance fields in the bind pose and meshed at boot.
// Everything ends up in ONE skinned geometry. Regions (aMat.x): see REG. aLimb and uv carry region specific coordinates (see runner_mat.js).
import { makeRng } from '../util.js';
import { smin, smax, st, ell, noise3, curve, chain, bentAxis, surfaceNets, meshNormals, displace, trim, Folds, Acc, loftMesh } from './runner_mesh.js';
import { B, Frames, bindPose, FINGERS, THUMB, LEG } from './runner_rig.js';

export const REG = { HOODIE: 0, JEANS: 1, SKIN: 2, HAND: 3, HAIR: 4, STRAND: 5, SHOE: 6, SOLE: 7, LACE: 8, SOCK: 9, CORD: 10, EYE: 11 };
export const HOODIE_HEM = .868, PRINT = { y: 1.168, h: .232 };
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const SK = s => (s > 0 ? 'R' : 'L');

export function buildBody(detail = 1) {
  const acc = new Acc(), rng = makeRng(2009), F = new Frames().compute(bindPose()), J = n => F.pos(B[n]);
  const S = J('armR'), E = J('foreR'), W = J('handR'), H = J('thighR'), K = J('shinR'), A = J('footR');
  const T = {}; let t0 = performance.now(); const lap = n => { const t = performance.now(); T[n] = Math.round(t - t0); t0 = t; };

  // =============================================================================== HOODIE
  // torso columns: y, half width, front depth, back depth
  const TP = [[.86, .183, .122, .133], [.90, .182, .121, .133], [.925, .183, .124, .136], [.955, .198, .138, .150], [1.0, .197, .138, .147], [1.07, .187, .131, .129], [1.15, .188, .130, .122], [1.23, .197, .131, .128], [1.31, .207, .131, .134], [1.38, .205, .126, .130], [1.43, .184, .112, .114], [1.47, .142, .088, .094], [1.505, .100, .070, .080], [1.54, .080, .060, .07]];
  const cA = curve(TP, 1), cF = curve(TP, 2), cB = curve(TP, 3), N = 400, Y0 = .80, DY = .8 / N, tab = [cA, cF, cB].map(c => Float64Array.from({ length: N + 2 }, (_, i) => c(Y0 + i * DY)));
  const torso = (x, y, z) => { let u = (y - Y0) / DY; u = u < 0 ? 0 : u > N ? N : u; const i = u | 0, f = u - i, a = tab[0][i] * (1 - f) + tab[0][i + 1] * f, q = z < 0 ? tab[1] : tab[2], b = q[i] * (1 - f) + q[i + 1] * f; const X = x / a, Z = z / b, e = X * X + Z * Z + 1e-9, m = X * X * Z * Z / (e * e), k0 = Math.sqrt(e) * (1 - .42 * m), k1 = Math.sqrt(X * X / (a * a) + Z * Z / (b * b)) + 1e-6; return k0 * (k0 - 1) / k1; };
  const sleeveAx = bentAxis(S, E, W, .055), SL = sleeveAx.len, perp = norm(sub([0, -1, 0], sleeveAx.u.map(v => v * dot([0, -1, 0], sleeveAx.u))));
  const CUFF = .052, tEnd = 1 + .012 / SL, tCuff = tEnd - CUFF / SL;
  const sr = curve([[0, .062], [.07, .0685], [.18, .0700], [.35, .0655], [.47, .062], [.54, .063], [.64, .060], [.76, .0555], [.85, .0535], [tCuff - .018, .0500], [tCuff + .008, .0385], [tEnd, .0355]]);
  const slN = []; for (let i = 0; i <= 22; i++) { const t = i / 22 * tEnd, p = add(sleeveAx.at(t), perp, .021 * (1 - st(0, .33, t))); slN.push([...p, sr(t)]); }
  const sleeveC = chain(slN); const Wd = sleeveAx.w, Wc = sleeveAx.at(tEnd);
  const sleeve = (x, y, z) => { const d = sleeveC(x, y, z), e = (x - Wc[0]) * Wd[0] + (y - Wc[1]) * Wd[1] + (z - Wc[2]) * Wd[2]; return smax(d, e, .010); };
  const trap = chain([[.035, 1.490, .040, .040], [.105, 1.462, .030, .042], [.165, 1.442, .018, .047]]);
  // hood lying on the back: two thick lobes from the neck sides to the bottom tip, a filled bag between them, a collar roll around the neck
  const lobe = chain([[.078, 1.522, .010, .022], [.090, 1.520, .052, .031], [.092, 1.484, .096, .038], [.070, 1.434, .124, .038], [.038, 1.390, .136, .032], [.0, 1.366, .138, .027]]);
  const collar = chain([[0, 1.440, -.090, .015], [.038, 1.460, -.078, .018], [.066, 1.492, -.048, .021], [.077, 1.524, -.008, .021], [.076, 1.546, .034, .021], [.056, 1.560, .074, .023], [.0, 1.560, .092, .024]]);
  const bag = (x, y, z) => { let d = smin(lobe(x, y, z), ell(x, y, z, 0, 1.452, .112, .092, .090, .046), .035); return smax(d, -ell(x, y, z, 0, 1.560, .070, .046, .026, .030), .016); };
  const hoodAll = (x, y, z) => smin(bag(x, y, z), collar(x, y, z), .030);
  const chain0 = chain([[.072, 1.500, -.005, .022], [.070, 1.522, .045, .026], [.050, 1.528, .076, .028], [0, 1.528, .088, .028]]);   // fills the gap between collar and bag
  const neckHole = chain([[0, 1.44, .030, .050], [0, 1.50, .024, .0585], [0, 1.60, .0, .075]]);
  const pocket = (x, y, z) => { const w = .150 - st(.99, 1.10, y) * .035; return st(w + .006, w - .004, x) * st(.935, .945, y) * st(1.125, 1.113, y) * st(-.03, -.07, z) * .007; };
  const hoodieBase = (x, y, z) => { let d = smin(torso(x, y, z), trap(x, y, z), .06); d = smax(d, y - 1.505, .03); d = smin(d, sleeve(x, y, z), .058); return smax(d, HOODIE_HEM - y, .008); };
  const hoodie = (x, y, z) => { let d = hoodieBase(x, y, z); if (y > 1.28 && x < .19) { d = smin(d, hoodAll(x, y, z), .012); d = smin(d, chain0(x, y, z), .02); d = smax(d, -neckHole(x, y, z), .010); } return d; };

  // point on the torso: angle in degrees (0 = his right, 90 = back, 180 = left, 270 = front)
  const tor = (deg, y) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), X = cA(y), Z = s > 0 ? cB(y) : cF(y), q = 1 / Math.max(.6, 1 - .42 * c * c * s * s); return [X * c * q, y, Z * s * q]; };
  // point on a sleeve: t along, phi around (0 = outward/back side, + towards the front/top)
  const frame = (axis, side0) => t => { const e = .01, d = norm(sub(axis.at(Math.min(t + e, 1.05)), axis.at(t - e))), a = norm(sub(side0, d.map(v => v * dot(side0, d)))); return [d, a, cross(d, a)]; };
  const slF = frame(sleeveAx, [0, 0, 1]);
  const slv = (s, t, phi, r = 1) => { const [, a, b] = slF(t), p = add(sleeveAx.at(t), perp, .021 * (1 - st(0, .33, t))), c = Math.cos(phi) * sr(t) * r, q = Math.sin(phi) * sr(t) * r; return [s * (p[0] + a[0] * c + b[0] * q), p[1] + a[1] * c + b[1] * q, p[2] + a[2] * c + b[2] * q]; };
  const fo = new Folds(), j = (v, a) => v + rng.range(-a, a);
  for (const s of [0, 1]) { const D = d => s ? 180 - d : d;                              // mirrored angles, independent jitter
    // drag lines from the armpit towards the small of the back / front
    for (const [a0, y0, a1, y1, am, sg] of [[22, 1.335, 80, 1.165, .0095, .020], [12, 1.245, 60, 1.060, .0080, .017], [28, 1.385, 84, 1.300, .0055, .017], [2, 1.17, 28, .985, .006, .014], [-26, 1.33, -72, 1.17, .0042, .018], [-14, 1.25, -56, 1.06, .005, .016], [-4, 1.19, -30, 1.0, .006, .014]])
      fo.add(tor(D(j(a0, 4)), j(y0, .015)), tor(D(j((a0 + a1) / 2, 9)), j((y0 + y1) / 2 - .02, .018)), tor(D(j(a1, 11)), j(y1, .03)), am * rng.range(.65, 1.25), sg * rng.range(.85, 1.2), .65);
    // slack collapsing above the hem: sagging rolls, each a different length
    for (const [a0, a1, y, am] of [[6, 58, 1.040, .0075], [44, 86, .992, .0070], [-8, 34, .984, .006], [-10, -66, 1.03, .007], [-40, -92, .99, .006]])
      fo.add(tor(D(j(a0, 7)), j(y + .026, .014)), tor(D(j((a0 + a1) / 2, 8)), j(y - .016, .008)), tor(D(j(a1, 10)), j(y + .012, .016)), am * rng.range(.7, 1.25), rng.range(.013, .020), .7);
  }
  fo.add(tor(100, 1.13), tor(84, 1.06), tor(60, 1.02), .006, .019, .6); fo.add(tor(74, 1.23), tor(98, 1.17), tor(118, 1.12), .0045, .021, .5);
  // gathers where the body is sewn to the ribbed hem
  for (let i = 0; i < 46; i++) { const a = i * 360 / 46 + rng.range(-3, 3), l = rng.range(.028, .075); fo.add(tor(a, .926), tor(a + rng.range(-3, 3), .93 + l * .5), tor(a + rng.range(-6, 6), .93 + l), rng.range(.002, .0045), rng.range(.007, .011), .8); }
  // shoulder blades / yoke: soft diagonal pulls from the hood to the sleeve head
  for (const s of [1, -1]) {
    fo.add([s * .10, 1.445, .110], [s * .150, 1.425, .098], [s * .205, 1.385, .078], .0055, .016, .7); fo.add([s * .085, 1.385, .134], [s * .140, 1.350, .128], [s * .188, 1.315, .092], .0055, .017, .7); fo.add([s * .10, 1.445, -.070], [s * .150, 1.40, -.090], [s * .19, 1.34, -.07], .006, .016, .7);
    // sleeve: pulls from the armpit, compression at the elbow (inside = front/top), stacked slack above the cuff
    for (const [ta, pa, tb, pb, am, sg] of [[.10, 2.6, .30, 1.2, .007, .015], [.14, -2.6, .34, -1.0, .007, .015], [.08, 2.0, .20, .5, .005, .013], [.10, -1.9, .24, -.5, .005, .013]]) fo.add(slv(s, j(ta, .02), j(pa, .3)), slv(s, (ta + tb) / 2, j((pa + pb) / 2, .3), 1.08), slv(s, j(tb, .03), j(pb, .3)), am * rng.range(.85, 1.2), sg, .8);
    for (const [t, am, sg, w] of [[.40, .0055, .012, 1.0], [.465, .0085, .012, 1.35], [.525, .0100, .0115, 1.5], [.585, .0085, .012, 1.35], [.645, .006, .013, 1.1]]) { const c = Math.PI + j(0, .25), tl = rng.range(-.03, .03); fo.add(slv(s, t + tl, c - w), slv(s, t - .012 * Math.sign(t - .525), c, 1.55), slv(s, t - tl, c + w), am, sg, .9); }
    for (const [ta, pa, tb, pb, am, sg] of [[.20, .5, .40, -.7, .005, .015], [.30, -.9, .50, .3, .0055, .014], [.44, .9, .58, -.6, .0055, .013], [.55, -.5, .70, .9, .005, .013], [.62, .3, .80, -.8, .0045, .013], [.25, 1.6, .42, .8, .0045, .014]]) fo.add(slv(s, j(ta, .02), j(pa, .3)), slv(s, (ta + tb) / 2, j((pa + pb) / 2, .3), 1.06), slv(s, j(tb, .02), j(pb, .3)), am * rng.range(.75, 1.25), sg, .7);
    for (let i = 0; i < 9; i++) { const t = tCuff - .02 - i * .021 - rng.range(0, .008), c = rng.range(0, 6.28), w = rng.range(.7, 1.3), tl = rng.range(-.022, .022); fo.add(slv(s, t + tl, c - w), slv(s, t, c, 1.45), slv(s, t - tl, c + w), rng.range(.004, .0062) * (1 - i * .055), rng.range(.008, .0115), .9); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + rng.range(-.2, .2); fo.add(slv(s, tCuff - .004, a), slv(s, tCuff - .02, a + .05), slv(s, tCuff - .05, a + rng.range(-.2, .2)), .0024, .0065, .8); }
  }
  // hood: creases running from the neck corners down to the tip + the centre seam
  for (const s of [1, -1]) { fo.add([s * .10, 1.492, .115], [s * .088, 1.42, .165], [s * .022, 1.366, .164], .005, .011, 1); fo.add([s * .055, 1.505, .12], [s * .055, 1.44, .165], [s * .016, 1.385, .17], .0045, .011, 1); fo.add([s * .100, 1.46, .125], [s * .06, 1.405, .16], [s * .01, 1.375, .165], -.003, .009, .3); }
  fo.add([0, 1.50, .14], [0, 1.44, .16], [0, 1.35, .163], -.0026, .0048, .5);

  const h1 = .0122 / Math.sqrt(detail), hm = surfaceNets(hoodie, [0, .845, -.40], [.52, 1.60, .22], h1, true); lap('hoodieNet');
  const armN = norm(add([1, 0, 0], sleeveAx.u)), signX = (x, v) => (x < 0 ? -v : v);
  displace(hm, (x, y, z) => { const X = Math.abs(x); let h = fo.at(x, y, z) + pocket(X, y, z); const rib = st(HOODIE_HEM + CUFF - .004, HOODIE_HEM + CUFF + .012, y); h += (noise3(x * 9 + 3, y * 7, z * 9) * .0040 + noise3(x * 19, y * 13 + 9, z * 19) * .0011) * rib; return h * (y < HOODIE_HEM + .03 ? .25 : 1); }); lap('hoodieFold');
  // share of the thigh rotation at height y: identical for the hem and the jeans under it, so they never cross
  const HEMROT = .30, hemRot = y => HEMROT * st(1.05, .868, y), share = (x, y) => { const w = .016 + .10 * st(.79, .875, y); return st(-w, w, x); };   // share of the right leg
  const torsoW = (a, y, m) => { const p = st(.99, 1.11, y), q = st(1.115, 1.235, y), r = st(1.245, 1.365, y); a.w(B.hips, (1 - p) * m); a.w(B.spine1, (p - q) * m); a.w(B.spine2, (q - r) * m); a.w(B.chest, r * m); };
  const tent = (a, t, b0, b1, b2, m) => { a.w(b0, Math.max(0, 1 - 2 * t) * m); a.w(b1, (1 - Math.abs(2 * t - 1)) * m); a.w(b2, Math.max(0, 2 * t - 1) * m); };
  acc.mesh(hm, (a, x, y, z, nx, ny, nz, i) => {
    const X = Math.abs(x), s = x < 0 ? -1 : 1, k = SK(s), dT = torso(X, y, z), dS = sleeveC(X, y, z), onArm = st(-.028, .030, dT - dS), dH = y > 1.28 ? hoodAll(X, y, z) : 1, hood = dH < .016 && dH < dT - .004 ? 1 : 0;
    const tp = sleeveC.param(X, y, z) / 22 * tEnd, sE = (tp - sleeveAx.tj) * SL, sS = (X - S[0]) * armN[0] + (y - S[1]) * armN[1] + (z - S[2]) * armN[2];
    const am = st(-.105, .095, sS) * onArm, lo = Math.max(0, 1 - 2 * am), el = st(-.075, .075, sE), up = Math.max(0, 2 * am - 1); let rest = lo;
    if (hood) { const hw = st(1.50, 1.40, y) * st(.06, .12, z) * .85; a.w(B.hood, hw * lo); rest = lo * (1 - hw); }
    const cl = st(.045, .165, X) * st(1.27, 1.43, y) * .75; a.w(B['clav' + k], cl * rest); rest *= 1 - cl;
    const h1w = 2 * hemRot(y), sr = share(x, y); a.w(B.hipR, h1w * sr * rest); a.w(B.hipL, h1w * (1 - sr) * rest); torsoW(a, y, rest * (1 - h1w));
    a.w(B['sho' + k], 1 - Math.abs(2 * am - 1)); if (up > 0) { a.w(B['arm' + k], Math.max(0, 1 - 2 * el) * up); a.w(B['elb' + k], (1 - Math.abs(2 * el - 1)) * up); a.w(B['fore' + k], Math.max(0, 2 * el - 1) * up); }
    const sl = onArm > .5 && sS > -.01, end = sl ? (tEnd - tp) * SL : y - HOODIE_HEM; let c = x, q = z; if (sl) { const [, e1, e2] = slF(tp), o = sleeveAx.at(tp), d = [X - o[0], y - o[1], z - o[2]]; c = dot(d, e1); q = dot(d, e2); }
    const px = X + s * nx * .024, py = y + ny * .024, pz = z + nz * .024, qx = X + s * nx * .06, qy = y + ny * .06, qz = z + nz * .06, ao = .35 + .35 * Math.min(1, Math.max(0, hoodie(Math.abs(px), py, pz) / .021)) + .30 * Math.min(1, Math.max(0, hoodie(Math.abs(qx), qy, qz) / .050));
    const fh = hm.H[i], inside = y > 1.47 && neckHole(X, y, z) < .012 ? .25 : 1, bot = y < HOODIE_HEM + .006 && ny < -.7 ? .1 : 1, cap = sl && end < .004 ? .3 : 1;
    a.v(x, y, z, nx, ny, nz, REG.HOODIE, 255, 255, 255, ao * inside * bot * cap * (1 + Math.max(-.27, Math.min(0, fh * 46))), end, c, q, fh * 100, 128, hood ? 255 : sl ? 128 : 0);
    acc.uv.push(sS - .012 + (sS > .012 ? .3 : -.3) * st(.03, .07, dS), z);
  }); lap('hoodieAttr');

  // =============================================================================== JEANS
  const hemEnd = add(A, norm(sub(A, K)), -.008), legAx = bentAxis(H, K, hemEnd, .055), LL = legAx.len;
  const lr = curve([[0, .078], [.10, .0840], [.25, .0825], [.38, .0725], [.47, .0650], [.53, .0625], [.60, .0610], [.68, .0605], [.78, .0560], [.88, .0510], [.95, .0500], [1, .0510]]), back = curve([[0, 0], [.55, 0], [.66, .010], [.80, .004], [1, 0]]);
  const legF = frame(legAx, [0, 0, 1]), lgN = []; for (let i = 0; i <= 20; i++) { const t = i / 20; const q = legF(t); lgN.push([...add(add(legAx.at(t), q[1], back(t)), [-.010 * (1 - st(0, .22, t)), 0, 0]), lr(t)]); }
  const legC = chain(lgN), hd = legAx.w;
  const PP = [[.80, .150, .080, .088], [.86, .160, .090, .100], [.90, .148, .082, .092], [.94, .142, .080, .086], [.98, .145, .085, .090], [1.04, .14, .08, .09]], pA = curve(PP, 1), pF = curve(PP, 2), pB = curve(PP, 3);
  const pelvis = (x, y, z) => { const a = pA(y), b = z < 0 ? pF(y) : pB(y), X = x / a, Z = z / b, k0 = Math.sqrt(X * X + Z * Z) + 1e-6, k1 = Math.sqrt(X * X / (a * a) + Z * Z / (b * b)) + 1e-6; return smax(k0 * (k0 - 1) / k1, .862 - y, .05); };
  const jeans = (x, y, z) => { let d = legC(x, y, z); const e = (x - hemEnd[0]) * hd[0] + (y - hemEnd[1]) * hd[1] + (z - hemEnd[2]) * hd[2]; d = smax(d, e, .006); if (y > .70) { let p = pelvis(x, y, z); p = smin(p, ell(x, y, z, .070, .882, .050, .080, .080, .067), .035); d = smin(d, p, .045); d = smin(d, smax(Math.abs(x) - .03, .84 - y, .02) + Math.max(0, Math.abs(z + .005) - .055) * .8, .03); d = smax(d, y - .975, .01); } return d; };
  const lg = (s, t, phi, r = 1) => { const [, a, b] = legF(t), p = add(legAx.at(t), a, back(t)), c = Math.cos(phi) * lr(t) * r, q = Math.sin(phi) * lr(t) * r; return [s * (p[0] + a[0] * c + b[0] * q), p[1] + a[1] * c + b[1] * q, p[2] + a[2] * c + b[2] * q]; };   // phi 0 = back, PI = front
  const jf = new Folds();
  for (const s of [1, -1]) {
    for (const [t, am, sg, w] of [[.40, .0045, .011, .9], [.445, .0065, .0105, 1.2], [.485, .0085, .010, 1.4], [.525, .0090, .010, 1.5], [.565, .0075, .010, 1.3], [.61, .0055, .011, 1.1], [.655, .004, .011, .9]]) { const tl = rng.range(-.022, .022), c = rng.range(-.25, .25); jf.add(lg(s, t + tl, c - w), lg(s, t + .008 * Math.sign(t - .51), c, 1.5), lg(s, t - tl, c + w), am, sg, .9); }   // back of the knee
    for (const [ta, pa, tb, pb, am, sg] of [[.03, 2.4, .20, 3.4, .0055, .012], [.07, 2.2, .26, 3.0, .005, .012], [.02, 3.6, .15, 4.4, .005, .012], [.13, .2, .19, 1.7, .0065, .013], [.12, -.1, .18, -1.6, .0065, .013], [.20, .9, .36, -.2, .0045, .013], [.22, -1.2, .40, .1, .0045, .013], [.30, 1.8, .44, .9, .004, .012], [.33, 2.3, .47, 3.0, .004, .012], [.33, 4.1, .47, 3.4, .004, .012], [.58, 2.5, .66, 1.3, .0045, .011], [.58, 3.8, .67, 5.0, .0045, .011], [.66, .7, .82, -.3, .004, .012], [.68, 2.6, .84, 1.6, .0035, .011]]) jf.add(lg(s, j(ta, .015), j(pa, .2)), lg(s, (ta + tb) / 2, (pa + pb) / 2, 1.06), lg(s, j(tb, .02), j(pb, .2)), am * rng.range(.8, 1.2), sg, .8);
    for (let i = 0; i < 8; i++) { const t = .985 - i * .024 - rng.range(0, .008), c = rng.range(0, 6.28), w = rng.range(.7, 1.5), tl = rng.range(-.014, .014); jf.add(lg(s, t + tl, c - w), lg(s, t, c, 1.4), lg(s, t - tl, c + w), rng.range(.0035, .006) * (1 - i * .06), rng.range(.0075, .0105), .9); }   // stacking at the ankle
  }
  const h2 = .0136 / Math.sqrt(detail), jm = surfaceNets(jeans, [0, .12, -.30], [.24, .99, .20], h2, true); lap('jeansNet');
  displace(jm, (x, y, z) => jf.at(x, y, z) + noise3(x * 13, y * 9 + 5, z * 13) * .0022); trim(jm, (x, y) => y < .955);
  const hipN = norm(add([0, -1, 0], legAx.u)), pock = (x, y) => { const X = Math.abs(x) - .078, ey = y - .872; return Math.max(Math.abs(X) - .062, Math.abs(ey) - .068 + Math.abs(X) * .22); };
  const legIdx = (X, y, z) => legC.param(X, y, z) / 20;
  acc.mesh(jm, (a, x, y, z, nx, ny, nz, i) => {
    const X = Math.abs(x), s = x < 0 ? -1 : 1, k = SK(s), tp = legIdx(X, y, z), sK = (tp - legAx.tj) * LL, sH = (X - H[0]) * hipN[0] + (y - H[1]) * hipN[1] + (z - H[2]) * hipN[2], mh = st(.73, .872, y), am = st(-.105, .105, sH) * (1 - mh) + hemRot(y) * mh, sr = y > .74 ? share(x, y) : x < 0 ? 0 : 1, own = s > 0 ? sr : 1 - sr, ok = s > 0 ? 'L' : 'R', kn = st(-.080, .080, sK); let up = Math.max(0, 2 * am - 1);
    a.w(B.hips, Math.max(0, 1 - 2 * am)); a.w(B['hip' + k], (1 - Math.abs(2 * am - 1)) * own); a.w(B['hip' + ok], (1 - Math.abs(2 * am - 1)) * (1 - own)); a.w(B['thigh' + ok], up * (1 - own)); up *= own; a.w(B['thigh' + k], Math.max(0, 1 - 2 * kn) * up); a.w(B['knee' + k], (1 - Math.abs(2 * kn - 1)) * up); a.w(B['shin' + k], Math.max(0, 2 * kn - 1) * up);
    const [, e1, e2] = legF(tp), o = legAx.at(tp), d = [X - o[0], y - o[1], z - o[2]], fh = jm.H[i], end = (1 - tp) * LL, cap = end < .003 && Math.abs(dot([s * nx, ny, nz], hd)) > .6 ? .15 : 1;
    const px = X + s * nx * .03, ao = .45 + .55 * Math.min(1, Math.max(0, jeans(Math.abs(px), y + ny * .03, z + nz * .03) / .026));
    a.v(x, y, z, nx, ny, nz, REG.JEANS, 255, 255, 255, ao * cap * (1 + Math.max(-.24, Math.min(0, fh * 48))), end, -dot(d, e1), dot(d, e2), fh * 100, 128, s > 0 ? 40 : 200); acc.uv.push(z > .02 && y > .77 ? pock(x, y) : .1, tp);
  }); lap('jeansAttr');

  // =============================================================================== HEAD
  const HC = [0, 1.706, .018];
  const skull = (x, y, z) => ell(x, y, z, 0, 1.706, .018, .0735, .0905, .0955);
  const neckC = chain([[0, 1.47, .042, .062], [0, 1.53, .034, .0575], [0, 1.585, .020, .0555], [0, 1.63, .014, .054]]);
  const jaw = chain([[.050, 1.655, .000, .018], [.047, 1.616, -.012, .017], [.030, 1.590, -.048, .015], [.0, 1.583, -.066, .017]]), noseC = chain([[0, 1.700, -.0750, .0072], [0, 1.674, -.0880, .0080], [0, 1.663, -.0935, .0095]]);
  const head = (x, y, z) => {
    let d = skull(x, y, z); d = smin(d, ell(x, y, z, 0, 1.640, -.018, .056, .062, .062), .03); d = smin(d, jaw(x, y, z), .035); d = smin(d, neckC(x, y, z), .022);
    if (z < .02 && y > 1.55) { d = smin(d, ell(x, y, z, .045, 1.668, -.048, .021, .014, .018), .02); d = smin(d, ell(x, y, z, .022, 1.7145, -.0705, .026, .0075, .010), .014); d = smax(d, -ell(x, y, z, .0300, 1.6930, -.0885, .0175, .0110, .0125), .016); d = smin(d, ell(x, y, z, .0305, 1.6920, -.0640, .0135, .0125, .0130), .004); d = smin(d, noseC(x, y, z), .010); d = smin(d, ell(x, y, z, .0115, 1.6585, -.0865, .0075, .0065, .0095), .006); d = smin(d, ell(x, y, z, 0, 1.6285, -.0735, .0205, .0085, .0115), .008); d = smax(d, -ell(x, y, z, 0, 1.6275, -.0885, .021, .0014, .004), .003); }
    return d; };
  const hairline = curve([[-.10, 1.768], [-.070, 1.760], [-.050, 1.742], [-.036, 1.712], [-.028, 1.688], [-.010, 1.686], [.002, 1.716], [.032, 1.716], [.042, 1.668], [.056, 1.622], [.075, 1.604], [.12, 1.600]]);
  const headStart = acc.count;
  const hm2 = surfaceNets(head, [0, 1.47, -.125], [.095, 1.81, .125], .0084, true); trim(hm2, (x, y, z) => y < hairline(z) + .022 && y > 1.475);
  const headW = (a, y, z) => { const n = st(1.475, 1.53, y - z * .15), hq = st(1.555, 1.645, y + z * .25); a.w(B.chest, 1 - n); a.w(B.neck, n * (1 - hq)); a.w(B.head, n * hq); };
  acc.mesh(hm2, (a, x, y, z, nx, ny, nz) => { headW(a, y, z); const X = Math.abs(x); const ao = Math.min(1, .5 + .5 * Math.max(0, head(Math.abs(x + nx * .02), y + ny * .02, z + nz * .02) / .018)) * (.45 + .55 * st(1.495, 1.545, y)) * (1 - .35 * st(.03, .0, Math.hypot(X - .078, y - 1.685, z - .02))); a.v(x, y, z, nx, ny, nz, REG.SKIN, 255, 255, 255, ao, x, y - 1.606, z, 0); acc.uv.push(0, 0); });
  // ears (own finer grid): dish with a rolled rim
  const earS = (x, y, z) => { const w = 1 - .28 * st(.004, -.030, y); let d = ell(x, y, z / w, 0, 0, 0, .0085, .0315, .0190) * .9; d = smax(d, -ell(x, y, z, .0095, .004, -.002, .0085, .0205, .0112), .004); d = smax(d, -ell(x, y, z, .0075, .017, .001, .0045, .0085, .0115), .003); d = smin(d, ell(x, y, z, .001, -.003, .004, .005, .013, .0032), .004); d = smin(d, ell(x, y, z, .003, -.004, -.0125, .0045, .006, .0035), .004); return d; };
  const em = surfaceNets(earS, [-.012, -.036, -.024], [.016, .036, .024], .0046), eY = .42, eX = .16;
  for (const s of [1, -1]) { const tr = (x, y, z) => { const y1 = y * Math.cos(eX) + z * Math.sin(eX), z1 = -y * Math.sin(eX) + z * Math.cos(eX), x2 = x * Math.cos(eY) + z1 * Math.sin(eY), z2 = -x * Math.sin(eY) + z1 * Math.cos(eY); return [s * x2, y1, z2]; }; const m = { P: em.P.slice(), N: em.N.slice(), I: s > 0 ? em.I : em.I.map((_, i, a) => a[i - i % 3 + [0, 2, 1][i % 3]]) };
    for (let i = 0; i < m.P.length; i += 3) { const p = tr(em.P[i], em.P[i + 1], em.P[i + 2]), n = tr(em.N[i], em.N[i + 1], em.N[i + 2]); m.P[i] = p[0] + s * .0775; m.P[i + 1] = p[1] + 1.686; m.P[i + 2] = p[2] + .0215; m.N[i] = n[0]; m.N[i + 1] = n[1]; m.N[i + 2] = n[2]; }
    acc.mesh(m, (a, x, y, z, nx, ny, nz, i) => { a.w(B.head, 1); const ex = em.P[i * 3], ao = .5 + .5 * st(-.006, .006, ex); a.v(x, y, z, nx, ny, nz, REG.SKIN, 255, 240, 236, ao, x, y - 1.606, z, 0); acc.uv.push(1, 0); }); }
  lap('head');

  // =============================================================================== HAIR
  // scalp volume, then a few hundred tapered locks combed along a flow field on top of it
  const topness = (y, z) => st(1.742, 1.785, y + z * .10);
  const thick = (x, y, z) => { const b = hairline(z), k = st(b - .006, b + .020, y); return (.0065 + .0125 * st(1.70, 1.785, y) + .007 * st(.0, -.07, z) * st(1.745, 1.775, y) + .0035 * st(.02, .10, z) * st(1.63, 1.70, y)) * k - .012 * (1 - k); };
  const flowAt = (x, y, z) => { const t = topness(y, z); let f = [x * 2.2, -1, .28 + (z > .07 ? -.4 : 0)]; const g = [.42 + noise3(x * 30, 4, z * 22) * .7, .12, -1]; return norm([f[0] * (1 - t) + g[0] * t, f[1] * (1 - t) + g[1] * t, f[2] * (1 - t) + g[2] * t]); };
  const cap = (x, y, z) => smin(skull(x, y, z), neckC(x, y, z), .022) - thick(x, y, z);
  const hc = surfaceNets(cap, [-.105, 1.60, -.115], [.105, 1.83, .140], .0092); trim(hc, (x, y, z) => y > hairline(z) - .006);
  displace(hc, (x, y, z) => { const t = topness(y, z), k = st(hairline(z), hairline(z) + .03, y); const a = noise3(x * 75 + z * 24, y * 20, 3 + z * 22) * t, b = noise3(Math.atan2(x, z - .02) * 9, y * 26, 7) * (1 - t); return (a * .0060 + b * .0030 + noise3(x * 34, y * 30, z * 34 + 5) * .0030) * k; });
  acc.mesh(hc, (a, x, y, z, nx, ny, nz, i) => { a.w(B.head, 1); const f = flowAt(x, y, z); a.v(x, y, z, nx, ny, nz, REG.HAIR, 255, 255, 255, (.62 + .38 * st(-.003, .004, hc.H[i])) * (.6 + .4 * st(1.62, 1.68, y)), f[0], f[1], f[2], 0); acc.uv.push(0, st(-.004, .02, y - hairline(z))); });
  const nLock = Math.round(1500 * (.5 + .5 * detail));
  for (let q = 0; q < nLock; q++) {
    const u = rng() * 6.2832, c = rng.range(-.92, 1), sn = Math.sqrt(1 - c * c), dir = [sn * Math.cos(u), c, sn * Math.sin(u)]; if (dir[2] < -.3 && c < .45) continue; let r = .17, p; for (let i = 0; i < 9; i++) { p = add(HC, dir, r); r -= cap(...p) * .95; } p = add(HC, dir, r - .0015); const b = hairline(p[2]); if (p[1] < b + .004) continue;
    const top = topness(p[1], p[2]), n = norm([p[0] / .0735 ** 2, (p[1] - 1.706) / .0905 ** 2, (p[2] - .018) / .0955 ** 2]), front = st(-.02, -.075, p[2]) * top; let f = flowAt(...p); f = norm(add(f, [rng.range(-.35, .35), rng.range(-.2, .2), rng.range(-.35, .35)])); const lift = top * rng.range(.15, .60) + rng.range(.06, .22) + front * .2, len = (.019 + .021 * top + .010 * front - .006 * st(1.66, 1.62, p[1])) * rng.range(.7, 1.3), wd = rng.range(.0014, .0030) * (1 + top * .5), side = norm(cross(f, n)), tw = rng.range(-.5, .5);
    const tn = Math.round(rng.range(170, 255)), sd = rng.int(0, 255), curl = rng.range(-.4, .4); let pos = p, dv = norm(add(f, n, lift)); const base = acc.count, SEG = 3;
    for (let i = 0; i <= SEG; i++) { const t = i / SEG, w = wd * (1 - t * .85) * (i === SEG ? .15 : 1), sd2 = norm(add(side, n, tw * (1 - t))), nn = norm(add(add(n, dv, -dot(n, dv) * .55), sd2, .0)); for (const e of [-1, 1]) { const v = add(pos, sd2, e * w); acc.w(B.head, 1); const nq = norm(add(nn, sd2, e * .55)); acc.v(v[0], v[1], v[2], nq[0], nq[1], nq[2], REG.STRAND, tn, tn, tn, .72 + .28 * t, dv[0], dv[1], dv[2], t * len * 30, 128, sd); acc.uv.push(e, t); }
      pos = add(pos, dv, len / SEG); dv = norm(add(add(dv, n, -.30 * (1 + top * .3)), side, curl)); }
    for (let i = 0; i < SEG; i++) { const a = base + i * 2; acc.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  for (let i = headStart; i < acc.count; i++) acc.p[i * 3 + 1] -= .013 * st(1.50, 1.585, acc.p[i * 3 + 1]);                 // slightly shorter neck
  lap('hair');

  // =============================================================================== HANDS (right one modelled in the hand's own frame, mirrored)
  const palm = (x, y, z) => { const qx = Math.abs(x + .001) - .0035, qy = Math.abs(y + .056) - .028, qz = Math.abs(z - .0005 + (y + .056) * .06) - .0245, m = Math.max(qx, 0), n = Math.max(qy, 0), o = Math.max(qz, 0); let d = Math.sqrt(m * m + n * n + o * o) + Math.min(Math.max(qx, qy, qz), 0) - .0115; const wr = Math.hypot(x * 1.32, z) - .0275, wy = Math.max(-y - .012, y - .055); d = smin(d, smax(wr * .85, wy, .008), .022); d = smin(d, ell(x, y, z, -.0115, -.040, -.0225, .0125, .029, .0155), .012); d = smin(d, ell(x, y, z, -.0085, -.048, .0225, .0105, .030, .0125), .010); for (const f of FINGERS) d = smin(d, ell(x, y, z, f.p[0] + .0045, f.p[1] + .004, f.p[2], .0088, .0105, .0090), .007); return d; };
  const pm = surfaceNets(palm, [-.036, -.115, -.052], [.030, .060, .050], .0070), v3 = [0, 0, 0], flip = I => I.map((_, i, a) => a[i - i % 3 + [0, 2, 1][i % 3]]);
  const handV = (a, s, p, n, ao, red, nail, w) => { for (const [b, q] of w) a.w(b, q); a.v(p[0], p[1], p[2], n[0], n[1], n[2], REG.HAND, 255, 255, 255, ao, red, nail, 0, 0); acc.uv.push(0, 0); };
  for (const s of [1, -1]) { const k = SK(s), hb = B['hand' + k], m = { P: new Float32Array(pm.P.length), I: s > 0 ? pm.I : flip(pm.I) }; for (let i = 0; i < pm.P.length; i += 3) { F.toWorld(hb, s * pm.P[i], pm.P[i + 1], pm.P[i + 2], v3); m.P.set(v3, i); } meshNormals(m);
    acc.mesh(m, (a, x, y, z, nx, ny, nz, i) => { const ly = pm.P[i * 3 + 1], lx = pm.P[i * 3], t = st(.035, -.015, ly); handV(a, s, [x, y, z], [nx, ny, nz], .75 + .25 * st(-.012, .004, lx), st(-.075, -.092, ly) * st(0, .01, lx), 0, [[B['fore' + k], (1 - t) * .5], [B['wri' + k], .5 * (1 - t) + .4 * t * (1 - st(-.01, -.04, ly))], [hb, t * (1 - .4 * (1 - st(-.01, -.04, ly)))]]); });
    const digits = [...FINGERS.map(f => ({ b1: B[f.n + k], b2: B[f.n + '2' + k], l: f.l, r: f.r, j: .47, start: -.16 })), { b1: B['th' + k], b2: B['th2' + k], l: THUMB.l, r: THUMB.r, j: .55, start: -.10, th: 1 }];
    for (const f of digits) { const rings = [], TS = [], prof = f.th ? curve([[0, 1.25], [.3, 1.02], [.55, 1.03], [.75, .93], [.88, .90], [.95, .72], [.99, .40], [1, .2]]) : curve([[-.16, .9], [0, 1.0], [.25, .97], [.47, 1.04], [.62, .90], [.74, .92], [.88, .83], [.95, .68], [.985, .42], [1, .2]]), M = 8;
      for (const t of [f.start, .06, .22, .36, .44, .50, .58, .70, .80, .89, .95, .985, 1]) { const q = st(f.j - .09, f.j + .09, t), r = f.r * prof(t), ring = []; for (let i = 0; i < M; i++) { const an = s * i / M * 6.2832, cx = Math.cos(an) * r * .94, cz = Math.sin(an) * r * 1.0, a = [0, 0, 0], b = [0, 0, 0]; F.toWorld(f.b1, cx, -t * f.l, cz, a); F.toWorld(f.b2, cx, -(t - f.j) * f.l, cz, b); ring.push(a.map((v, c) => v * (1 - q) + b[c] * q)); TS.push([t, q, s * Math.cos(an)]); } rings.push(ring); }
      acc.mesh(loftMesh(rings, { capB: true }), (a, x, y, z, nx, ny, nz, i) => { const [t, q, dors] = TS[i] || [1, 1, 0]; handV(a, s, [x, y, z], [nx, ny, nz], .7 + .3 * st(-.1, .35, t), (f.th ? .3 : Math.exp(-(((t - f.j) / .1) ** 2)) * .7 + st(.8, .95, t) * .5), t > .8 && t < .985 && dors > .55 ? 1 : 0, [[hb, t < 0 ? .8 : t < .1 ? .3 : 0], [f.b1, 1 - q], [f.b2, q]]); }); } }
  lap('hands');

  // =============================================================================== SNEAKERS (lofts in the foot frame: ankle joint at the origin, ground at -ANKLE_Y, toes towards -z)
  const G = -LEG.ANKLE_Y, OUT = [[.0855, 0], [.079, .021], [.062, .0325], [.036, .0365], [.0, .0355], [-.040, .0385], [-.082, .0480], [-.120, .0535], [-.155, .0495], [-.184, .0365], [-.203, .0185], [-.210, -.004], [-.206, -.024], [-.190, -.0385], [-.160, -.0465], [-.122, -.0455], [-.080, -.0375], [-.040, -.0305], [.0, -.0310], [.036, -.0345], [.062, -.0315], [.079, -.0205]];
  const MO = 44, outl = i => { const n = OUT.length, u = ((i % MO + MO) % MO) / MO * n, a = Math.floor(u), f = u - a, g = o => OUT[((a + o) % n + n) % n], c = k => { const p0 = g(-1)[k], p1 = g(0)[k], p2 = g(1)[k], p3 = g(2)[k]; return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); }; return [c(1), c(0)]; };  // [x, z]
  const cx0 = z => curve([[-.21, -.002], [-.12, .004], [0, .002], [.09, 0]])(z), spring = z => .020 * st(-.130, -.225, z) + .006 * st(.055, .095, z);
  const midTop = z => G + curve([[-.22, .022], [-.12, .0235], [-.04, .028], [.03, .0345], [.09, .037]])(z);
  const inset = (p, d) => { const c = [cx0(p[1]) , Math.max(-.165, Math.min(.045, p[1]))], v = [p[0] - c[0], p[1] - c[1]], l = Math.hypot(...v) || 1; return [p[0] - v[0] / l * d, p[1] - v[1] / l * d]; };
  const sole = [], soleT = []; for (const [f, d, t] of [[0, .030, 0], [0, .012, 0], [0, .0035, 0], [.07, .0005, 1], [.22, -.001, 1], [.27, .0012, 1], [.33, -.0022, 2], [.62, -.0040, 2], [.88, -.0032, 2], [1, .0006, 2], [1.02, .008, 2]]) { sole.push(Array.from({ length: MO }, (_, i) => { const o = outl(i), p = inset(o, d), y0 = G + spring(o[1]), y1 = midTop(o[1]) + spring(o[1]) * .8; soleT.push(t); return [p[0], y0 + (y1 - y0) * f, p[1]]; })); }
  // upper: from the sole edge over a dome to the collar loop (rear) or the lace throat / toe seam (front)
  const ridge = curve([[-.205, -.066], [-.185, -.059], [-.150, -.050], [-.115, -.040], [-.080, -.0235], [-.050, -.006], [-.030, .008]]), upper = [], NV = 11;
  const topAt = o => { const z = o[1], sx = Math.sign(o[0] - cx0(z)) || 1, a = Math.atan2(o[0], -(z - .024)), rear = st(-.052, -.030, z); const cl = [.0335 * Math.sin(a), .012 + .020 * st(.045, .085, z) + .010 * st(-.01, -.045, z), .026 - .046 * Math.cos(a)], zz = Math.max(-.192, z * .93 - .002), thr = [cx0(z) + sx * .0155 * st(-.150, -.118, z), ridge(zz), zz]; return cl.map((v, i) => v * rear + thr[i] * (1 - rear)); };
  for (let v = 0; v <= NV; v++) { const q = v / NV * 1.5708, c = Math.pow(Math.max(0, Math.cos(q)), .74), sn = Math.pow(Math.sin(q), .86); upper.push(Array.from({ length: MO }, (_, i) => { const o = inset(outl(i), .0035), y0 = midTop(o[1]) + spring(o[1]) * .8 - .004, t = topAt(o); return [t[0] + (o[0] - t[0]) * c, y0 + (t[1] - y0) * sn, t[2] + (o[1] - t[2]) * c]; })); }
  upper.push(upper[NV].map((p, i) => { const r = st(-.052, -.030, outl(i)[1]); return [p[0] * (1 - .16 * r), p[1] - .012 * r - .003, p[2] + (p[2] - .026) * -.13 * r]; }));   // rolled collar
  const local = (rings, opt, reg, tint, fn = () => 0, wob = 0) => { for (const s of [1, -1]) { const k = SK(s), fb = B['foot' + k], tb = B['toe' + k], m = loftMesh(s > 0 ? rings : rings.map(r => r.map(p => [-p[0], p[1], p[2]])), opt); if (s < 0) m.I = flip(m.I); meshNormals(m); const L = m.P.slice(), Nn = m.N.slice(), o = [0, 0, 0]; for (let i = 0; i < L.length; i += 3) { F.toWorld(fb, L[i], L[i + 1], L[i + 2], o); m.P.set(o, i); o[0] = o[1] = o[2] = 0; const n0 = [0, 0, 0], n1 = [0, 0, 0]; F.toWorld(fb, 0, 0, 0, n0); F.toWorld(fb, Nn[i], Nn[i + 1], Nn[i + 2], n1); m.N[i] = n1[0] - n0[0]; m.N[i + 1] = n1[1] - n0[1]; m.N[i + 2] = n1[2] - n0[2]; }
    acc.mesh(m, (a, x, y, z, nx, ny, nz, i) => { const lx = L[i * 3], ly = L[i * 3 + 1], lz = L[i * 3 + 2], t = reg === REG.SOCK ? 0 : st(-.108, -.142, lz - (ly - G) * .35); a.w(tb, t); if (reg === REG.SOCK) { const q = st(.02, .055, ly); a.w(fb, 1 - q); a.w(B['shin' + k], q); } else a.w(fb, 1 - t); const e = fn(i, lx, ly, lz); a.v(x, y, z, nx, ny, nz, reg, ...tint, (reg === REG.SOLE ? .85 : .55 + .45 * st(G + .02, G + .045, ly)) * (e.ao ?? 1), s * lx, ly, lz, e.k ?? 0); acc.uv.push(s, e.u ?? 0); }); } };
  local(sole, { capA: true }, REG.SOLE, [255, 255, 255], i => ({ k: soleT[i] ?? 0 }));
  local(upper, {}, REG.SHOE, [255, 255, 255], i => { const v = Math.floor(i / MO) / NV; return { u: v, ao: v > 1 ? .45 : 1 }; });
  // tongue
  const tg = []; for (let i = 0; i <= 8; i++) { const z = -.142 + i / 8 * .118, y = ridge(z) + .0015 + .012 * st(.75, 1, i / 8), w = .0165; tg.push([[-w, y - .007, z], [-w * .7, y + .0008, z], [0, y + .0035, z], [w * .7, y + .0008, z], [w, y - .007, z], [0, y - .011, z]].reverse()); } local(tg, { capA: true, capB: true }, REG.SHOE, [228, 228, 230], () => ({ u: 2 }));
  // laces: five flat bars
  for (let q = 0; q < 6; q++) { const z = -.128 + q * .0165, y = ridge(z), rings = []; for (let i = 0; i <= 8; i++) { const u = i / 4 - 1, x = u * .0215, yy = y + .0062 - Math.abs(u) ** 2.2 * .0085, zz = z + (q % 2 ? 1 : -1) * u * .0035; rings.push([[x, yy - .0012, zz - .0034], [x, yy + .0014, zz - .0022], [x, yy + .0014, zz + .0022], [x, yy - .0012, zz + .0034]]); } local(rings, { capA: true, capB: true }, REG.LACE, [255, 255, 255]); }
  // sock + shin
  const sk = []; for (const [y, r, zc] of [[-.045, .034, .010], [-.01, .0345, .014], [.012, .0335, .018], [.04, .0325, .018], [.070, .0325, .012], [.088, .030, .008]]) sk.push(Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.2832; return [Math.sin(a) * r * .92, y, zc - .004 + Math.cos(a) * r * (1.05)]; })); local(sk, {}, REG.SOCK, [255, 255, 255], () => ({ ao: .8 }));
  lap('shoes');

  // hood draw cords: marched onto the garment surface, collar to chest
  for (const s of [1, -1]) { const rings = []; for (let i = 0; i <= 12; i++) { const t = i / 12, y = 1.482 - t * (s > 0 ? .225 : .195), x = s * (.030 + .012 * Math.sin(t * 3)); let z = -.30; for (let k = 0; k < 24; k++) z += Math.max(0, hoodie(Math.abs(x), y, z)) * .8; z -= .0045 + Math.max(0, fo.at(x, y, z)); rings.push(Array.from({ length: 5 }, (_, q) => { const a = q / 5 * 6.2832, r = i > 10 ? .0036 : .0026; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; })); } acc.mesh(loftMesh(rings, { capA: true, capB: true }), (a, x, y, z, nx, ny, nz) => { torsoW(a, y, 1); a.v(x, y, z, nx, ny, nz, REG.CORD, 255, 255, 255, .85, 0, 0, 0, 0); acc.uv.push(0, 0); }); }
  const g = acc.geometry(); lap('pack'); return { geometry: g, timing: T, tris: acc.i.length / 3, verts: acc.count };
}
