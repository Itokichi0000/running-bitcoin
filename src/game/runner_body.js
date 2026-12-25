// The hero's body and clothes, modelled as signed distance fields in the bind pose and meshed at boot.
// Everything ends up in ONE skinned geometry. Regions (aMat.x): see REG. aLimb and uv carry region specific coordinates (see runner_mat.js).
import { makeRng } from '../util.js';
import { smin, smax, st, ell, noise3, curve, chain, bentAxis, surfaceNets, meshNormals, displace, trim, Folds, Acc, loftMesh } from './runner_mesh.js';
import { B, Frames, bindPose, FINGERS, THUMB, LEG } from './runner_rig.js';

export const REG = { HOODIE: 0, JEANS: 1, SKIN: 2, HAND: 3, HAIR: 4, STRAND: 5, SHOE: 6, SOLE: 7, LACE: 8, SOCK: 9, CORD: 10, EYE: 11 };
export const HOODIE_HEM = .928, PRINT = { y: 1.170, h: .232 };
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const SK = s => (s > 0 ? 'R' : 'L');

export function buildBody(detail = 1) {
  const acc = new Acc(), rng = makeRng(2009), F = new Frames().compute(bindPose()), J = n => F.pos(B[n]);
  const S = J('armR'), E = J('foreR'), W = J('handR'), H = J('thighR'), K = J('shinR'), A = J('footR');
  const T = {}; let t0 = performance.now(); const lap = n => { const t = performance.now(); T[n] = Math.round(t - t0); t0 = t; };

  // =============================================================================== HOODIE
  // torso columns: y, half width, front depth, back depth
  const TP = [[.92, .177, .120, .133], [.96, .176, .119, .132], [.982, .176, .120, .133], [1.008, .186, .133, .146], [1.040, .187, .134, .143], [1.09, .184, .131, .131], [1.15, .185, .130, .125], [1.22, .191, .131, .128], [1.31, .202, .130, .134], [1.38, .205, .126, .132], [1.43, .189, .112, .118], [1.47, .146, .090, .098], [1.505, .100, .070, .080], [1.54, .080, .060, .07]];
  const cA = curve(TP, 1), cF = curve(TP, 2), cB = curve(TP, 3), N = 400, Y0 = .80, DY = .8 / N, tab = [cA, cF, cB].map(c => Float64Array.from({ length: N + 2 }, (_, i) => c(Y0 + i * DY)));
  const torso = (x, y, z) => { let u = (y - Y0) / DY; u = u < 0 ? 0 : u > N ? N : u; const i = u | 0, f = u - i, a = tab[0][i] * (1 - f) + tab[0][i + 1] * f, q = z < 0 ? tab[1] : tab[2], b = q[i] * (1 - f) + q[i + 1] * f; const X = x / a, Z = z / b, e = X * X + Z * Z + 1e-9, m = X * X * Z * Z / (e * e), k0 = Math.sqrt(e) * (1 - .42 * m), k1 = Math.sqrt(X * X / (a * a) + Z * Z / (b * b)) + 1e-6; return k0 * (k0 - 1) / k1; };
  const sleeveAx = bentAxis(S, E, W, .065), SL = sleeveAx.len, perp = norm(sub([0, -1, 0], sleeveAx.u.map(v => v * dot([0, -1, 0], sleeveAx.u))));
  const CUFF = .052, tEnd = 1 + .012 / SL, tCuff = tEnd - CUFF / SL, drop = t => .024 * (1 - st(0, .36, t));   // the armhole hangs lower than the joint
  const sr = curve([[0, .064], [.08, .0715], [.20, .0735], [.36, .0690], [.47, .0650], [.56, .0650], [.66, .0630], [.78, .0590], [.87, .0560], [tCuff - .016, .0500], [tCuff + .008, .0375], [tEnd, .0350]]);
  const slN = []; for (let i = 0; i <= 22; i++) { const t = i / 22 * tEnd, p = add(sleeveAx.at(t), perp, drop(t)); slN.push([...p, sr(t)]); }
  const sleeveC = chain(slN); const Wd = sleeveAx.w, Wc = sleeveAx.at(tEnd);
  const sleeve = (x, y, z) => { const d = sleeveC(x, y, z), e = (x - Wc[0]) * Wd[0] + (y - Wc[1]) * Wd[1] + (z - Wc[2]) * Wd[2]; return smax(d, e, .010); };
  const trap = chain([[.035, 1.494, .040, .040], [.110, 1.466, .030, .044], [.182, 1.440, .016, .052]]);
  // hood lying on the back: a tall rim that stands around the neck, a puffy bag and a thick rounded lower lip that overhangs the back
  const rim = chain([[0, 1.430, -.098, .013], [.040, 1.455, -.086, .016], [.080, 1.490, -.048, .020], [.110, 1.518, .010, .023], [.120, 1.534, .070, .025], [.094, 1.545, .122, .026], [.046, 1.550, .146, .027], [.0, 1.550, .151, .027]]);
  const lip = chain([[.134, 1.508, .040, .019], [.158, 1.478, .078, .023], [.152, 1.434, .114, .028], [.116, 1.394, .138, .031], [.060, 1.370, .149, .032], [.0, 1.363, .152, .032]]);
  const bag = (x, y, z) => { let d = smin(ell(x, y, z, 0, 1.466, .116, .148, .104, .072), lip(x, y, z), .045); d = smin(d, rim(x, y, z), .040); return smax(d, -ell(x, y, z, 0, 1.572, .056, .092, .060, .074), .016); };
  const hoodAll = bag;
  const neckHole = chain([[0, 1.44, .030, .050], [0, 1.50, .024, .0605], [0, 1.60, .0, .078]]);
  const pocket = (x, y, z) => { const w = .150 - st(1.03, 1.14, y) * .035; return st(w + .006, w - .004, x) * st(.990, 1.000, y) * st(1.160, 1.148, y) * st(-.03, -.07, z) * .007; };
  const hoodieBase = (x, y, z) => { let d = smin(torso(x, y, z), trap(x, y, z), .06); d = smax(d, y - 1.505, .03); d = smin(d, sleeve(x, y, z), .062); return smax(d, HOODIE_HEM - y, .008); };
  const hoodie = (x, y, z) => { let d = hoodieBase(x, y, z); if (y > 1.28 && x < .22) { d = smin(d, hoodAll(x, y, z), .007); d = smax(d, -neckHole(x, y, z), .010); } return d; };

  // point on the torso: angle in degrees (0 = his right, 90 = back, 180 = left, 270 = front)
  const tor = (deg, y0) => { const y = y0 + .058 * Math.max(0, Math.min(1, (1.12 - y0) / .18)), a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), X = cA(y), Z = s > 0 ? cB(y) : cF(y), q = 1 / Math.max(.6, 1 - .42 * c * c * s * s); return [X * c * q, y, Z * s * q]; };
  // point on a sleeve: t along, phi around (0 = back / underside of the forearm, PI/2 = towards the body, PI = front / inside of the elbow)
  const frame = (axis, side0) => t => { const e = .01, d = norm(sub(axis.at(Math.min(t + e, 1.05)), axis.at(t - e))), a = norm(sub(side0, d.map(v => v * dot(side0, d)))); return [d, a, cross(d, a)]; };
  const slF = frame(sleeveAx, [0, 0, 1]);
  const slv = (s, t, phi, r = 1) => { const [, a, b] = slF(t), p = add(sleeveAx.at(t), perp, drop(t)), c = Math.cos(phi) * sr(t) * r, q = Math.sin(phi) * sr(t) * r; return [s * (p[0] + a[0] * c + b[0] * q), p[1] + a[1] * c + b[1] * q, p[2] + a[2] * c + b[2] * q]; };
  // Heavy fleece: few, broad, soft folds. The resting set is part of the mesh; everything that depends on the pose is a MODE (see modes below).
  // (the slack of the lower half was laid out for a longer hoodie: tor() moves it up with the hem). Where the mark is printed the cloth is stiffer and lies nearly flat
  const flat = (x, y, z) => 1 - .68 * st(.135, .085, Math.abs(x)) * st(1.030, 1.065, y) * st(1.315, 1.275, y) * st(.02, .06, z);
  const fo = new Folds(), j = (v, a) => v + rng.range(-a, a);
  // back: drag lines from the armpits into the small of the back, slack rolling over the hem (left and right deliberately different)
  for (const [a0, y0, a1, y1, a2, y2, am, sg] of [[20, 1.33, 44, 1.24, 82, 1.150, .0085, .026], [14, 1.23, 40, 1.13, 70, 1.060, .0075, .024], [162, 1.34, 140, 1.22, 104, 1.105, .0085, .027], [170, 1.20, 146, 1.10, 122, 1.030, .0070, .023],
    [30, 1.055, 62, 1.000, 96, 1.018, .0060, .024], [88, .984, 122, .990, 158, 1.045, .0056, .024], [4, 1.03, 24, .985, 48, .978, .0060, .019], [176, 1.02, 156, .985, 134, .980, .0060, .019], [66, 1.12, 88, 1.075, 116, 1.082, .0030, .026],
    [-24, 1.33, -46, 1.24, -74, 1.18, .0070, .024], [-156, 1.33, -134, 1.25, -108, 1.19, .0070, .024], [-8, 1.20, -30, 1.10, -58, 1.05, .0075, .022], [-172, 1.18, -150, 1.09, -124, 1.04, .0075, .022], [-30, 1.03, -80, .985, -128, 1.02, .0080, .021]])
    fo.add(tor(j(a0, 3), j(y0, .01)), tor(j(a1, 4), j(y1, .01)), tor(j(a2, 4), j(y2, .012)), am * rng.range(.85, 1.15), sg, .55);
  // gathers where the body is sewn to the ribbed hem: short, soft, uneven
  for (let i = 0; i < 26; i++) { const a = i * 360 / 26 + rng.range(-5, 5), l = rng.range(.035, .080); fo.add(tor(a, .926), tor(a + rng.range(-3, 3), .93 + l * .5), tor(a + rng.range(-7, 7), .93 + l), rng.range(.0004, .0030), rng.range(.012, .020), .6); }
  for (const s of [1, -1]) {
    // yoke: soft pulls from under the hood to the sleeve head
    fo.add([s * .115, 1.410, .125], [s * .155, 1.385, .112], [s * .200, 1.335, .082], .0060, .022, .6); fo.add([s * .10, 1.445, -.070], [s * .150, 1.40, -.090], [s * .19, 1.34, -.07], .0055, .020, .6);
    // sleeve: long drapes spiralling round the arm, slack stacked above the cuff
    for (const [ta, pa, tb, pb, am, sg] of [[.12, 2.7, .34, 1.1, .0060, .019], [.13, -2.4, .36, -.9, .0060, .019], [.24, .8, .48, -.5, .0060, .020], [.34, -1.3, .52, .1, .0050, .018], [.56, 1.0, .76, -.5, .0060, .018], [.60, -1.4, .82, .1, .0050, .017], [.58, 2.5, .72, 1.5, .0045, .016]]) fo.add(slv(s, j(ta, .02), j(pa, .3)), slv(s, (ta + tb) / 2, j((pa + pb) / 2, .3), 1.06), slv(s, j(tb, .02), j(pb, .3)), am * rng.range(.8, 1.2), sg, .55);
    for (let i = 0; i < 4; i++) { const t = tCuff - .022 - i * .040 - rng.range(0, .010), c = rng.range(-.9, .9), w = rng.range(1.0, 1.5), tl = rng.range(-.020, .020); fo.add(slv(s, t + tl, c - w), slv(s, t, c, 1.45), slv(s, t - tl, c + w), .0062 * (1 - i * .16), .0125 + i * .001, .8); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + rng.range(-.25, .25); fo.add(slv(s, tCuff - .004, a), slv(s, tCuff - .02, a + .05), slv(s, tCuff - .05, a + rng.range(-.2, .2)), .0020, .0085, .7); }
  }
  // hood: a slack buckle across the bag, soft drapes from the neck corners, the centre seam pulling it in
  for (const s of [1, -1]) { fo.add([s * .118, 1.500, .110], [s * .100, 1.440, .165], [s * .030, 1.418, .185], .0036, .019, .8); fo.add([s * .070, 1.560, .150], [s * .066, 1.500, .176], [s * .038, 1.455, .184], .0022, .018, .6); fo.add([s * .140, 1.470, .110], [s * .098, 1.405, .160], [s * .03, 1.378, .175], -.0035, .009, .2); }
  fo.add([0, 1.60, .150], [0, 1.49, .19], [0, 1.352, .165], -.0040, .0070, .5);

  const h1 = .0123 / Math.sqrt(detail), hm = surfaceNets(hoodie, [0, .905, -.40], [.52, 1.62, .24], h1, true); lap('hoodieNet');
  const armN = norm(add([1, 0, 0], sleeveAx.u)), signX = (x, v) => (x < 0 ? -v : v);
  displace(hm, (x, y, z) => { const X = Math.abs(x); let h = fo.at(x, y, z) * flat(x, y, z) + pocket(X, y, z); const rib = st(HOODIE_HEM + CUFF - .004, HOODIE_HEM + CUFF + .012, y); h += noise3(x * 7 + 3, y * 5.5, z * 7) * .0032 * rib; return h * (.12 + .88 * st(HOODIE_HEM + .012, HOODIE_HEM + CUFF + .006, y)); }); lap('hoodieFold');
  // Pose modes of the cloth: height fields (m) blended in the vertex shader. torso: 0/1 twist to either side, 2 this arm raised, 3 trunk bent; sleeve: 0 elbow bent, 1 elbow straight, 2 arm raised
  const roll = p => Math.sqrt(.5 + .5 * Math.cos(6.28318 * p) + .012), n1 = (x, y, z, k) => .5 + .5 * noise3(x * k + 7.3, y * k + 1.7, z * k + 4.1);
  const hoodieModes = (x, y, z, sleeveT, onArm, sS) => {
    const m = [0, 0, 0, 0], X = Math.abs(x), a = Math.atan2(z / (z > 0 ? cB(y) : cF(y)), x / cA(y)), arc = a * .165, wob = noise3(x * 6 + 1, y * 6, z * 6) * .55, on = 1 - onArm;
    if (on > .01) {
      const mid = st(.990, 1.07, y) * st(1.37, 1.22, y) * on, k = n1(x, y, z, 5), rx = .205 - X, ry = y - 1.350, r = Math.hypot(rx, ry), al = Math.atan2(ry, rx);
      m[0] = .0105 * mid * st(.20, .62, k) * (roll((arc * .8 + (y - 1.1)) / .125 + wob) - .55); m[1] = .0105 * mid * st(.20, .62, 1 - k) * (roll((arc * .8 - (y - 1.1)) / .125 + wob + .3) - .55);
      m[3] = mid * (.35 + .65 * (.5 - .5 * Math.sin(a))) * .0120 * (roll(y / .078 + wob * .9) - .5);
      { const f = flat(x, y, z); m[0] *= f; m[1] *= f; m[3] *= f; }
      m[2] = .0095 * flat(x, y, z) * (roll(al * .80 + (z > 0 ? .15 : .55) + wob * .4) - .5) * st(.035, .10, r) * st(.36, .15, r) * st(1.47, 1.40, y) * on;
    }
    const sl = st(-.02, .05, sS) * onArm; m[2] += .017 * Math.exp(-(((X - .205) / .055) ** 2) - ((y - 1.285) / .060) ** 2) * (1 - onArm * .5);          // loose cloth under the arm fills out when the arm goes up
    if (onArm > .01) { const [, e1, e2] = slF(sleeveT), o = add(sleeveAx.at(sleeveT), perp, drop(sleeveT)), d = [X - o[0], y - o[1], z - o[2]], ph = Math.atan2(dot(d, e2), dot(d, e1)), e = (sleeveT - sleeveAx.tj) * SL, inner = st(-.25, .95, -Math.cos(ph)), lim = st(tCuff - .01, tCuff - .09, sleeveT);
      m[0] += sl * lim * (.0125 * inner * Math.exp(-((e / .085) ** 2)) * (roll(e / .050 + wob * .5) - .35) + .0060 * (1 - inner) * st(.12, .03, Math.abs(e + .10)) * (roll((e + ph * .05) / .09) - .5));
      m[1] += sl * lim * st(.10, .30, sleeveT) * .0070 * (roll((e + ph * .030) / .088 + wob * .8) - .5);
      m[2] += onArm * (.016 * Math.exp(-(((sleeveT - .16) / .12) ** 2)) * st(-.1, .9, Math.sin(ph)) + .0065 * st(-.2, .8, -Math.sin(ph)) * st(.26, .10, sleeveT) * (roll(sleeveT / .085 + wob * .5) - .5)); }
    return m; };
  // share of the thigh rotation at height y: identical for the hem and the jeans under it, so they never cross
  const HEMROT = .30, hemRot = y => HEMROT * st(1.08, .918, y), share = (x, y) => { const w = .016 + .10 * st(.79, .875, y); return st(-w, w, x); };   // share of the right leg
  const torsoW = (a, y, m) => { const p = st(.99, 1.11, y), q = st(1.115, 1.235, y), r = st(1.245, 1.365, y); a.w(B.hips, (1 - p) * m); a.w(B.spine1, (p - q) * m); a.w(B.spine2, (q - r) * m); a.w(B.chest, r * m); };
  const tent = (a, t, b0, b1, b2, m) => { a.w(b0, Math.max(0, 1 - 2 * t) * m); a.w(b1, (1 - Math.abs(2 * t - 1)) * m); a.w(b2, Math.max(0, 2 * t - 1) * m); };
  acc.mesh(hm, (a, x, y, z, nx, ny, nz, i) => {
    const X = Math.abs(x), s = x < 0 ? -1 : 1, k = SK(s), dT = torso(X, y, z), dS = sleeveC(X, y, z), onArm = st(-.028, .030, dT - dS), dH = y > 1.28 ? hoodAll(X, y, z) : 1, hood = dH < .016 && dH < dT - .004 ? 1 : 0;
    const tp = sleeveC.param(X, y, z) / 22 * tEnd, sE = (tp - sleeveAx.tj) * SL, sS = (X - S[0]) * armN[0] + (y - S[1]) * armN[1] + (z - S[2]) * armN[2];
    const am = st(-.105, .095, sS) * onArm, lo = Math.max(0, 1 - 2 * am), el = st(-.075, .075, sE), up = Math.max(0, 2 * am - 1); let rest = lo;
    if (hood) { const hw = st(1.50, 1.40, y) * st(.06, .12, z) * .85; a.w(B.hood, hw * lo); rest = lo * (1 - hw); }
    const cl = st(.045, .165, X) * st(1.27, 1.43, y) * .75; a.w(B['clav' + k], cl * rest); rest *= 1 - cl;
    const h1w = 2 * hemRot(y) * (1 - .55 * st(.13, .02, X) * st(-.02, .08, z)), sr = share(x, y); a.w(B.hipR, h1w * sr * rest); a.w(B.hipL, h1w * (1 - sr) * rest); torsoW(a, y, rest * (1 - h1w));
    a.w(B['sho' + k], 1 - Math.abs(2 * am - 1)); if (up > 0) { a.w(B['arm' + k], Math.max(0, 1 - 2 * el) * up); a.w(B['elb' + k], (1 - Math.abs(2 * el - 1)) * up); a.w(B['fore' + k], Math.max(0, 2 * el - 1) * up); }
    const sl = onArm > .5 && sS > -.01, end = sl ? (tEnd - tp) * SL : y - HOODIE_HEM; let c = x, q = z; if (sl) { const [, e1, e2] = slF(tp), o = add(sleeveAx.at(tp), perp, drop(tp)), d = [X - o[0], y - o[1], z - o[2]]; c = dot(d, e1); q = dot(d, e2); }
    const px = X + s * nx * .024, py = y + ny * .024, pz = z + nz * .024, qx = X + s * nx * .06, qy = y + ny * .06, qz = z + nz * .06, ao = .22 + .33 * Math.min(1, Math.max(0, hoodie(Math.abs(px), py, pz) / .021)) + .45 * Math.min(1, Math.max(0, hoodie(Math.abs(qx), qy, qz) / .056));
    const fh = hm.H[i], inside = y > 1.47 && neckHole(X, y, z) < .012 ? .25 : 1, bot = y < HOODIE_HEM + .006 && ny < -.7 ? .1 : 1, cap = sl && end < .004 ? .3 : 1;
    a.v(x, y, z, nx, ny, nz, REG.HOODIE, 255, 255, 255, ao * inside * bot * cap, end, c, q, fh * 100, 128, hood ? 255 : sl ? 128 : 0); if (!hood) a.mode(hoodieModes(x, y, z, Math.max(.001, tp), onArm, sS));
    acc.uv.push(sS - .012 + (sS > .012 ? .3 : -.3) * st(.03, .07, dS), z);
  }); lap('hoodieAttr');

  // =============================================================================== JEANS
  const hemEnd = add(A, norm(sub(A, K)), -.008), legAx = bentAxis(H, K, hemEnd, .055), LL = legAx.len;
  const lr = curve([[0, .078], [.10, .0840], [.25, .0825], [.38, .0725], [.47, .0650], [.53, .0625], [.60, .0610], [.68, .0605], [.78, .0560], [.88, .0510], [.95, .0500], [1, .0510]]), back = curve([[0, 0], [.55, 0], [.66, .010], [.80, .004], [1, 0]]);
  const legF = frame(legAx, [0, 0, 1]), lgN = []; for (let i = 0; i <= 20; i++) { const t = i / 20; const q = legF(t); lgN.push([...add(add(legAx.at(t), q[1], back(t)), [-.010 * (1 - st(0, .22, t)), 0, 0]), lr(t)]); }
  const legC = chain(lgN), hd = legAx.w;
  const PP = [[.80, .150, .080, .088], [.86, .160, .090, .100], [.90, .148, .082, .092], [.94, .144, .084, .092], [.98, .147, .086, .096], [1.04, .147, .085, .096]], pA = curve(PP, 1), pF = curve(PP, 2), pB = curve(PP, 3);
  const pelvis = (x, y, z) => { const a = pA(y), b = z < 0 ? pF(y) : pB(y), X = x / a, Z = z / b, k0 = Math.sqrt(X * X + Z * Z) + 1e-6, k1 = Math.sqrt(X * X / (a * a) + Z * Z / (b * b)) + 1e-6; return smax(k0 * (k0 - 1) / k1, .862 - y, .05); };
  const jeans = (x, y, z) => { let d = legC(x, y, z); const e = (x - hemEnd[0]) * hd[0] + (y - hemEnd[1]) * hd[1] + (z - hemEnd[2]) * hd[2]; d = smax(d, e, .006); if (y > .70) { let p = pelvis(x, y, z); p = smin(p, ell(x, y, z, .070, .882, .050, .080, .080, .067), .035); d = smin(d, p, .045); d = smin(d, smax(Math.abs(x) - .03, .84 - y, .02) + Math.max(0, Math.abs(z + .005) - .055) * .8, .03); d = smax(d, y - 1.030, .01); } return d; };
  const lg = (s, t, phi, r = 1) => { const [, a, b] = legF(t), p = add(legAx.at(t), a, back(t)), c = Math.cos(phi) * lr(t) * r, q = Math.sin(phi) * lr(t) * r; return [s * (p[0] + a[0] * c + b[0] * q), p[1] + a[1] * c + b[1] * q, p[2] + a[2] * c + b[2] * q]; };   // phi 0 = back, PI = front
  const jf = new Folds();
  for (const q of [1, -1]) {
    for (const [ta, pa, tb, pb, am, sg] of [[.03, 2.4, .20, 3.4, .0045, .015], [.02, 3.6, .15, 4.4, .0045, .015], [.13, .2, .19, 1.7, .0055, .016], [.12, -.1, .18, -1.6, .0055, .016], [.19, .9, .36, -.3, .0045, .017], [.22, -1.3, .42, .2, .0045, .017], [.30, 1.8, .46, .9, .0035, .015], [.58, 2.5, .67, 1.3, .0040, .013], [.60, -.9, .74, .5, .0045, .014], [.68, 2.6, .84, 1.6, .0035, .013]]) jf.add(lg(q, j(ta, .015), j(pa, .2)), lg(q, (ta + tb) / 2, (pa + pb) / 2, 1.06), lg(q, j(tb, .02), j(pb, .2)), am * rng.range(.8, 1.2), sg, .6);
    for (let i = 0; i < 5; i++) { const t = .980 - i * .033 - rng.range(0, .010), c = rng.range(0, 6.28), w = rng.range(.9, 1.6), tl = rng.range(-.014, .014); jf.add(lg(q, t + tl, c - w), lg(q, t, c, 1.4), lg(q, t - tl, c + w), rng.range(.0032, .0050) * (1 - i * .10), rng.range(.0095, .0125), .8); }   // stacking at the ankle
  }
  // modes: 0 knee bent, 1 knee straight, 2 hip flexed (groin), 3 hip extended (under the seat)
  const jeansModes = (x, y, z, t) => {
    const X = Math.abs(x), [, e1, e2] = legF(t), o = legAx.at(t), d = [X - o[0], y - o[1], z - o[2]], ph = Math.atan2(dot(d, e2), dot(d, e1)), bk = st(-.3, .8, Math.cos(ph)), fr = st(-.3, .8, -Math.cos(ph)), e = (t - legAx.tj) * LL, wob = noise3(x * 9, y * 8 + 2, z * 9) * .45, in0 = st(.006, .05, X);
    return [.0100 * bk * Math.exp(-((e / .070) ** 2)) * (roll(e / .036 + wob) - .4) + .0040 * fr * st(.16, .06, Math.abs(e)) * (roll((e + Math.abs(ph - Math.PI * Math.sign(ph)) * .05) / .070) - .5),
      .0058 * (.35 + .65 * fr) * Math.exp(-(((e - .02) / .10) ** 2)) * (roll((e + ph * .010) / .046 + wob) - .5),
      in0 * .0085 * fr * st(.34, .06, t) * st(.985, .90, y) * (roll((t * LL + Math.abs(ph - Math.PI * Math.sign(ph)) * .045) / .050 + wob) - .45),
      in0 * .0070 * bk * Math.exp(-(((t - .16) / .09) ** 2)) * (roll((t * LL - ph * .040) / .048 + wob) - .5)]; };
  const h2 = .0142 / Math.sqrt(detail), jm = surfaceNets(jeans, [0, .12, -.30], [.24, 1.05, .20], h2, true); lap('jeansNet');
  displace(jm, (x, y, z) => jf.at(x, y, z) + noise3(x * 13, y * 9 + 5, z * 13) * .0022); trim(jm, (x, y) => y < 1.008);
  const hipN = norm(add([0, -1, 0], legAx.u)), pock = (x, y) => { const X = Math.abs(x) - .078, ey = y - .872; return Math.max(Math.abs(X) - .062, Math.abs(ey) - .068 + Math.abs(X) * .22); };
  const legIdx = (X, y, z) => legC.param(X, y, z) / 20;
  acc.mesh(jm, (a, x, y, z, nx, ny, nz, i) => {
    const X = Math.abs(x), s = x < 0 ? -1 : 1, k = SK(s), tp = legIdx(X, y, z), sK = (tp - legAx.tj) * LL, sH = (X - H[0]) * hipN[0] + (y - H[1]) * hipN[1] + (z - H[2]) * hipN[2], mh = st(.73, .872, y), am = st(-.105, .105, sH) * (1 - mh) + hemRot(y) * mh, sr = y > .74 ? share(x, y) : x < 0 ? 0 : 1, own = s > 0 ? sr : 1 - sr, ok = s > 0 ? 'L' : 'R', kn = st(-.080, .080, sK); let up = Math.max(0, 2 * am - 1);
    a.w(B.hips, Math.max(0, 1 - 2 * am)); a.w(B['hip' + k], (1 - Math.abs(2 * am - 1)) * own); a.w(B['hip' + ok], (1 - Math.abs(2 * am - 1)) * (1 - own)); a.w(B['thigh' + ok], up * (1 - own)); up *= own; a.w(B['thigh' + k], Math.max(0, 1 - 2 * kn) * up); a.w(B['knee' + k], (1 - Math.abs(2 * kn - 1)) * up); a.w(B['shin' + k], Math.max(0, 2 * kn - 1) * up);
    const [, e1, e2] = legF(tp), o = legAx.at(tp), d = [X - o[0], y - o[1], z - o[2]], fh = jm.H[i], end = (1 - tp) * LL, cap = end < .003 && Math.abs(dot([s * nx, ny, nz], hd)) > .6 ? .15 : 1;
    const px = X + s * nx * .03, ao = .45 + .55 * Math.min(1, Math.max(0, jeans(Math.abs(px), y + ny * .03, z + nz * .03) / .026));
    a.v(x, y, z, nx, ny, nz, REG.JEANS, 255, 255, 255, ao * cap * (1 - .45 * st(.875, .925, y)), end, -dot(d, e1), dot(d, e2), fh * 100, 128, s > 0 ? 40 : 200); acc.uv.push(z > .02 && y > .77 ? pock(x, y) : .1, tp); a.mode(jeansModes(x, y, z, tp));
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
  const hm2 = surfaceNets(head, [0, 1.47, -.125], [.095, 1.81, .125], .0092 / detail ** .3, true); trim(hm2, (x, y, z) => y < hairline(z) + .022 && y > 1.475);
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
  const thick = (x, y, z) => { const b = hairline(z), k = st(b - .006, b + .020, y); return (.0085 + .0165 * st(1.69, 1.785, y) + .009 * st(.0, -.07, z) * st(1.745, 1.775, y) + .0075 * st(.02, .10, z) * st(1.63, 1.72, y)) * k - .012 * (1 - k); };
  const flowAt = (x, y, z) => { const t = topness(y, z); let f = [x * 2.2, -1, .28 + (z > .07 ? -.4 : 0)]; const g = [.42 + noise3(x * 30, 4, z * 22) * .7, .12, -1]; return norm([f[0] * (1 - t) + g[0] * t, f[1] * (1 - t) + g[1] * t, f[2] * (1 - t) + g[2] * t]); };
  const cap = (x, y, z) => smin(skull(x, y, z), neckC(x, y, z), .022) - thick(x, y, z);
  const hc = surfaceNets(cap, [-.105, 1.60, -.115], [.105, 1.83, .140], .0096 / detail ** .3); trim(hc, (x, y, z) => y > hairline(z) - .006);
  displace(hc, (x, y, z) => { const t = topness(y, z), k = st(hairline(z), hairline(z) + .03, y); const a = noise3(x * 75 + z * 24, y * 20, 3 + z * 22) * t, b = noise3(Math.atan2(x, z - .02) * 9, y * 26, 7) * (1 - t); return (a * .0060 + b * .0030 + noise3(x * 34, y * 30, z * 34 + 5) * .0030) * k; });
  acc.mesh(hc, (a, x, y, z, nx, ny, nz, i) => { a.w(B.head, 1); const f = flowAt(x, y, z); a.v(x, y, z, nx, ny, nz, REG.HAIR, 255, 255, 255, (.62 + .38 * st(-.003, .004, hc.H[i])) * (.6 + .4 * st(1.62, 1.68, y)), f[0], f[1], f[2], 0); acc.uv.push(0, st(-.004, .02, y - hairline(z))); });
  const strands = [], nLock = Math.round(1150 * detail ** .6);
  for (let q = 0; q < nLock; q++) {
    const u = rng() * 6.2832, c = rng.range(-.92, 1), sn = Math.sqrt(1 - c * c), dir = [sn * Math.cos(u), c, sn * Math.sin(u)]; if (dir[2] < -.3 && c < .45) continue; let r = .17, p; for (let i = 0; i < 9; i++) { p = add(HC, dir, r); r -= cap(...p) * .95; } p = add(HC, dir, r - .0015); const b = hairline(p[2]); if (p[1] < b + .004) continue;
    const top = topness(p[1], p[2]), n = norm([p[0] / .0735 ** 2, (p[1] - 1.706) / .0905 ** 2, (p[2] - .018) / .0955 ** 2]), front = st(-.02, -.075, p[2]) * top; let f = flowAt(...p); f = norm(add(f, [rng.range(-.35, .35), rng.range(-.2, .2), rng.range(-.35, .35)])); const lift = top * rng.range(.15, .60) + rng.range(.06, .22) + front * .2, len = (.019 + .021 * top + .010 * front - .006 * st(1.66, 1.62, p[1])) * rng.range(.7, 1.3), wd = rng.range(.0014, .0030) * (1 + top * .5), side = norm(cross(f, n)), tw = rng.range(-.5, .5);
    const tn = Math.round(rng.range(170, 255)), sd = rng.int(0, 255), curl = rng.range(-.4, .4); let pos = p, dv = norm(add(f, n, lift)); const base = acc.count, SEG = 3;
    for (let i = 0; i <= SEG; i++) { const t = i / SEG, w = wd * (1 - t * .85) * (i === SEG ? .15 : 1), sd2 = norm(add(side, n, tw * (1 - t))), nn = norm(add(add(n, dv, -dot(n, dv) * .55), sd2, .0)); for (const e of [-1, 1]) { const v = add(pos, sd2, e * w); acc.w(B.head, 1); const nq = norm(add(nn, sd2, e * .55)); acc.v(v[0], v[1], v[2], nq[0], nq[1], nq[2], REG.STRAND, tn, tn, tn, .72 + .28 * t, dv[0], dv[1], dv[2], t * len * 30, 128, sd); acc.uv.push(e, t); }
      pos = add(pos, dv, len / SEG); dv = norm(add(add(dv, n, -.30 * (1 + top * .3)), side, curl)); }
    for (let i = 0; i < SEG; i++) { const a = base + i * 2; strands.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  for (let i = headStart; i < acc.count; i++) { const o = i * 3, y = acc.p[o + 1], k = 1 + .018 * st(1.50, 1.60, y); acc.p[o] *= k; acc.p[o + 2] = .012 + (acc.p[o + 2] - .012) * k; acc.p[o + 1] = 1.56 + (y - 1.56) * k - .013 * st(1.50, 1.585, y); }   // slightly shorter neck, head size measured against the garment
  lap('hair');

  // =============================================================================== HANDS (right one modelled in the hand's own frame, mirrored)
  const palm = (x, y, z) => { const qx = Math.abs(x + .001) - .0035, qy = Math.abs(y + .056) - .028, qz = Math.abs(z - .0005 + (y + .056) * .06) - .0245, m = Math.max(qx, 0), n = Math.max(qy, 0), o = Math.max(qz, 0); let d = Math.sqrt(m * m + n * n + o * o) + Math.min(Math.max(qx, qy, qz), 0) - .0115; const wr = Math.hypot(x * 1.32, z) - .0275, wy = Math.max(-y - .012, y - .055); d = smin(d, smax(wr * .85, wy, .008), .022); d = smin(d, ell(x, y, z, -.0115, -.040, -.0225, .0125, .029, .0155), .012); d = smin(d, ell(x, y, z, -.0085, -.048, .0225, .0105, .030, .0125), .010); for (const f of FINGERS) d = smin(d, ell(x, y, z, f.p[0] + .0045, f.p[1] + .004, f.p[2], .0088, .0105, .0090), .007); return d; };
  const pm = surfaceNets(palm, [-.036, -.115, -.052], [.030, .060, .050], .0076 / detail ** .3), v3 = [0, 0, 0], flip = I => I.map((_, i, a) => a[i - i % 3 + [0, 2, 1][i % 3]]);
  const handV = (a, s, p, n, ao, red, nail, w) => { for (const [b, q] of w) a.w(b, q); a.v(p[0], p[1], p[2], n[0], n[1], n[2], REG.HAND, 255, 255, 255, ao, red, nail, 0, 0); acc.uv.push(0, 0); };
  for (const s of [1, -1]) { const k = SK(s), hb = B['hand' + k], m = { P: new Float32Array(pm.P.length), I: s > 0 ? pm.I : flip(pm.I) }; for (let i = 0; i < pm.P.length; i += 3) { F.toWorld(hb, s * pm.P[i], pm.P[i + 1], pm.P[i + 2], v3); m.P.set(v3, i); } meshNormals(m);
    acc.mesh(m, (a, x, y, z, nx, ny, nz, i) => { const ly = pm.P[i * 3 + 1], lx = pm.P[i * 3], t = st(.035, -.015, ly); handV(a, s, [x, y, z], [nx, ny, nz], .75 + .25 * st(-.012, .004, lx), st(-.075, -.092, ly) * st(0, .01, lx), 0, [[B['fore' + k], (1 - t) * .5], [B['wri' + k], .5 * (1 - t) + .4 * t * (1 - st(-.01, -.04, ly))], [hb, t * (1 - .4 * (1 - st(-.01, -.04, ly)))]]); });
    const digits = [...FINGERS.map(f => ({ b1: B[f.n + k], b2: B[f.n + '2' + k], l: f.l, r: f.r, j: .47, start: -.16 })), { b1: B['th' + k], b2: B['th2' + k], l: THUMB.l, r: THUMB.r, j: .55, start: -.10, th: 1 }];
    for (const f of digits) { const rings = [], TS = [], prof = f.th ? curve([[0, 1.25], [.3, 1.02], [.55, 1.03], [.75, .93], [.88, .90], [.95, .72], [.99, .40], [1, .2]]) : curve([[-.16, .9], [0, 1.0], [.25, .97], [.47, 1.04], [.62, .90], [.74, .92], [.88, .83], [.95, .68], [.985, .42], [1, .2]]), M = detail < .6 ? 6 : 8;
      for (const t of detail < .6 ? [f.start, .2, .38, .47, .56, .75, .92, 1] : [f.start, .06, .22, .36, .44, .50, .58, .70, .80, .89, .95, .985, 1]) { const q = st(f.j - .09, f.j + .09, t), r = f.r * prof(t), ring = []; for (let i = 0; i < M; i++) { const an = s * i / M * 6.2832, cx = Math.cos(an) * r * .94, cz = Math.sin(an) * r * 1.0, a = [0, 0, 0], b = [0, 0, 0]; F.toWorld(f.b1, cx, -t * f.l, cz, a); F.toWorld(f.b2, cx, -(t - f.j) * f.l, cz, b); ring.push(a.map((v, c) => v * (1 - q) + b[c] * q)); TS.push([t, q, s * Math.cos(an)]); } rings.push(ring); }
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
  const solid = acc.i.length / 3; for (const q of strands) acc.i.push(q);      // strands last: shadow and mirror views stop before them
  const g = acc.pack(); lap('pack'); return { ...g, timing: T, solid, tris: acc.i.length / 3, verts: acc.count };
}
