// People of the canal: one instanced model per cut of clothes, everything they wear or carry is part of the model and folded away in the vertex shader when the instance does not have it.
// Bodies: 0 robe (kimono, yukata; with haori, cape ..) | 1 jacket and leggings (happi, workers, ferrymen) | 2 long coat, trousers, scarf (winter, city of tomorrow). They face -z and are 1.64 m tall.
// Vertex data: aMat.w = part * 16 + limb,  aMat.y = option (0 always there, n: only when bit n of the instance is set).
// Instance data: x walk phase (rad) | y stride 0..1 + 2 * pose | z dress + 8 * body + colour seed 0..1 | w bits of the options (below)
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { loft } from './pool.js';

const PART = { skin: 0, hair: 1, robe: 2, obi: 3, collar: 4, over: 5, legs: 6, feet: 7, straw: 8, paper: 9, wood: 10, basket: 11, cloth: 12, light: 13, sleeve: 14 };
const LIMB = { body: 0, legL: 1, legR: 2, armL: 3, armR: 4, head: 5, hem: 6, prop: 7, propL: 8 };       // L = -x
export const OPT = { knot: 1, bun: 2, haori: 3, hat: 4, umbrella: 5, bundle: 6, yoke: 7, stick: 8, fan: 9, band: 10, child: 11, cape: 12, lantern: 13, pole: 14, scarf: 15 };
export const POSE = { free: 0, wave: 1, hold: 2, punt: 3, fold: 4, stick: 5, fan: 6, yoke: 7, sit: 8 };
export const DRESS = ['spring', 'summer', 'autumn', 'winter', 'neon', 'worker'];
const TAU = Math.PI * 2, H = [.215, .80, -.02];        // the hand of the hanging arm: props are modelled round this point and follow the hand, but stay upright

export function personGeometry(k, lod) {
  const g = new GeoBuilder(), hi = !lod;
  const set = (part, limb = 0, opt = 0, ao = 1) => { g.surf(SURF.SKIN).tint('#fff').ao(ao).seed(PART[part] * 16 + limb); g._em = opt; g._ro = 128; };
  // rings [x, y, z, rx, rz] from top to bottom; uv: metres round / height
  const tube = (P, seg, part, limb = 0, opt = 0, ao = 1, flat = -.2) => { set(part, limb, opt, ao); const rows = P.map(([x, y, z, rx, rz]) => { const R = []; for (let i = 0; i < seg; i++) { const a = (i + .5) / seg * TAU; R.push([x + Math.sin(a) * rx, y, z + Math.cos(a) * rz]); } return R; }); loft(g, rows, { closed: true, crease: flat, uv: (p, i, j) => [j / seg, p[1]] }); };
  const S = hi ? 12 : 6, s2 = hi ? 7 : 4;
  // head: a calm oval, hair cap, bun with a pin
  if (hi) { tube([[0, 1.655, .005, .03, .035], [0, 1.635, 0, .058, .07], [0, 1.585, -.004, .074, .09], [0, 1.53, -.01, .070, .086], [0, 1.485, -.018, .052, .066], [0, 1.455, -.018, .030, .042], [0, 1.45, .004, .041, .044], [0, 1.37, .012, .046, .05]], 10, 'skin', LIMB.head);
    tube([[0, 1.678, .010, .02, .025], [0, 1.664, .010, .056, .066], [0, 1.62, .012, .080, .094], [0, 1.57, .020, .086, .094], [0, 1.515, .038, .078, .072], [0, 1.47, .052, .05, .042]], 10, 'hair', LIMB.head, 0, .95);
    tube([[0, 1.715, .075, .02, .02], [0, 1.70, .08, .048, .045], [0, 1.665, .09, .058, .052], [0, 1.63, .09, .04, .04]], 8, 'hair', LIMB.head, OPT.bun, .95); set('cloth', LIMB.head, OPT.bun); g.box(-.075, 1.672, .082, .075, 1.68, .09); g.sphere(.083, 1.677, .086, .013, 6, 4);
    tube([[0, 1.632, .005, .083, .097], [0, 1.598, .002, .087, .101]], 10, 'cloth', LIMB.head, OPT.band); set('cloth', LIMB.head, OPT.band); g.box(-.02, 1.59, .098, .055, 1.63, .118);
  } else { tube([[0, 1.655, .005, .04, .05], [0, 1.57, 0, .078, .092], [0, 1.45, 0, .045, .05]], 5, 'skin', LIMB.head); tube([[0, 1.68, .012, .035, .04], [0, 1.60, .018, .084, .096], [0, 1.49, .045, .06, .06]], 5, 'hair', LIMB.head); tube([[0, 1.72, .08, .02, .02], [0, 1.63, .09, .055, .05]], 4, 'hair', LIMB.head, OPT.bun); tube([[0, 1.635, .005, .09, .104], [0, 1.595, .002, .092, .106]], 5, 'cloth', LIMB.head, OPT.band); }
  // sedge hat: shallow cone, both sides
  { set('straw', LIMB.head, OPT.hat); const n = hi ? 16 : 8; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, p = [0, 1.775, .01], q = [Math.sin(a) * .245, 1.635, Math.cos(a) * .245 + .01], e = [Math.sin(b) * .245, 1.635, Math.cos(b) * .245 + .01], N = t => [Math.sin(t) * .5, .87, Math.cos(t) * .5]; const A = g.v(...p, 0, 1, 0, i / n, 1), B = g.v(...q, ...N(a), i / n, 0), C = g.v(...e, ...N(b), (i + 1) / n, 0); g.tri(A, B, C); g.ao(.35); const D = g.v(...p, 0, -1, 0, i / n, 1), E = g.v(...q, 0, -1, 0, i / n, 0), F = g.v(...e, 0, -1, 0, (i + 1) / n, 0); g.tri(D, F, E); g.ao(1); } }

  const arms = (part, r, bag, len = 0) => { for (const s of [-1, 1]) { const L = s < 0 ? LIMB.armL : LIMB.armR, x = s * .185;
    if (hi) { tube([[x - s * .045, 1.388, 0, .035, .055], [x - s * .006, 1.350, 0, .054 * r, .066 * r], [x + s * .018, 1.22, .004, .055 * r, .064 * r], [x + s * .024, 1.10, .008, .054 * r, .062 * r], [x + s * .026, 1.02, .008, .052 * r, .060 * r], [x + s * .028, .875 - len, 0, .050 * r, .056 * r]], s2, part, L, 0, .92);
      if (bag) { set(part, L, 0, .8); const x0 = x + s * .026, w = .022, y0 = 1.09, y1 = .885, d = bag; const f = [[y0, .03], [y0 - .01, d * .82], [y0 - .04, d], [y1 + .03, d], [y1, d * .9], [y1, .03]]; for (const q of [-1, 1]) { const ids = f.map(([y, z]) => g.v(x0 + q * w, y, z, q, 0, .15, z, y)); for (let i = 1; i < f.length - 1; i++) q > 0 ? g.tri(ids[0], ids[i + 1], ids[i]) : g.tri(ids[0], ids[i], ids[i + 1]); } for (let i = 0; i < f.length - 1; i++) { const [a, b] = [f[i], f[i + 1]]; g.quad([x0 - w, a[0], a[1]], [x0 + w, a[0], a[1]], [x0 + w, b[0], b[1]], [x0 - w, b[0], b[1]]); g.quad([x0 + w, a[0], a[1]], [x0 - w, a[0], a[1]], [x0 - w, b[0], b[1]], [x0 + w, b[0], b[1]]); } }
      tube([[x + s * .028, .89 - len, 0, .026, .030], [x + s * .030, .83, -.008, .030, .036], [x + s * .028, .77, -.014, .016, .026]], 5, 'skin', L, 0, .85);
    } else { tube([[x - s * .02, 1.39, 0, .05, .06], [x + s * .02, 1.10, .006, .056 * r, .064 * r], [x + s * .028, .84, 0, .046 * r, .05 * r]], 4, part, L, 0, .92); if (bag) { set(part, L, 0, .8); const x0 = x + s * .026; g.quad([x0, .885, .02], [x0, .885, bag], [x0, 1.08, bag], [x0, 1.09, .02]).quad([x0, .885, bag], [x0, .885, .02], [x0, 1.09, .02], [x0, 1.08, bag]); } } } };
  const feet = part => { for (const s of [-1, 1]) { const L = s < 0 ? 1 : 2, x = s * .075; if (hi) { tube([[x, .16, .012, .034, .042], [x, .075, .0, .036, .058], [x, .045, -.035, .042, .11]], 6, part, L, 0, .7); set('wood', L, 0, .6); g.box(x - .045, .018, -.15, x + .045, .042, .08).box(x - .045, 0, -.09, x + .045, .018, -.06).box(x - .045, 0, .02, x + .045, .018, .05); } else { set(part, L, 0, .65); g.box(x - .04, 0, -.13, x + .04, .15, .06, { skip: '-y' }); } } };

  if (k === 0) { // ---- robe: straight tube that narrows to the hem, sleeves with bags, collar crossing on the chest (painted in the shader)
    if (hi) tube([[0, 1.43, .018, .062, .062], [0, 1.41, .012, .115, .085], [0, 1.375, .004, .160, .102], [0, 1.30, -.002, .172, .116], [0, 1.12, -.002, .156, .118], [0, .98, 0, .160, .122], [0, .84, .004, .176, .138], [0, .62, .002, .170, .134], [0, .40, 0, .158, .128], [0, .22, 0, .152, .128], [0, .085, 0, .158, .134]], S, 'robe', LIMB.hem);
    else tube([[0, 1.42, .012, .08, .07], [0, 1.36, .004, .178, .106], [0, 1.0, 0, .156, .12], [0, .80, .004, .176, .136], [0, .08, 0, .156, .132]], S, 'robe', LIMB.hem);
    if (hi) { tube([[0, 1.135, -.001, .160, .122], [0, 1.12, -.001, .166, .129], [0, .90, .001, .175, .138], [0, .885, .001, .170, .133]], S, 'obi', LIMB.body, OPT.knot); tube([[0, .985, 0, .166, .129], [0, .915, 0, .174, .137]], S, 'obi'); set('obi', LIMB.body, OPT.knot, .9); g.bevelBox(-.125, .905, .125, .125, 1.135, .205, .025); g.box(-.10, .84, .13, .10, .91, .17); g.ao(1); }
    else { tube([[0, 1.13, 0, .17, .132], [0, .89, 0, .178, .142]], S, 'obi', LIMB.body, OPT.knot); tube([[0, .99, 0, .17, .132], [0, .91, 0, .178, .142]], S, 'obi'); set('obi', LIMB.body, OPT.knot, .9); g.box(-.12, .87, .12, .12, 1.13, .20); }
    arms('sleeve', 1.05, .30); feet('collar');
    // haori: open jacket down to the thigh; cape: layered straw from the shoulders to the hips
    if (hi) tube([[0, 1.425, .022, .085, .075], [0, 1.40, .012, .150, .100], [0, 1.365, .004, .194, .118], [0, 1.2, 0, .190, .138], [0, .95, .004, .196, .152], [0, .70, .006, .212, .168], [0, .56, .006, .218, .172]], S, 'over', LIMB.hem, OPT.haori); else tube([[0, 1.42, .012, .09, .08], [0, 1.36, .004, .196, .12], [0, .56, .006, .218, .172]], S, 'over', LIMB.hem, OPT.haori);
  } else if (k === 1) { // ---- short jacket (happi) over leggings, straw or cloth shoes
    if (hi) tube([[0, 1.43, .016, .064, .062], [0, 1.41, .012, .12, .086], [0, 1.375, .004, .188, .108], [0, 1.25, -.004, .186, .128], [0, 1.05, 0, .170, .126], [0, .97, 0, .172, .128], [0, .82, .002, .196, .15], [0, .70, .002, .204, .158]], S, 'robe', LIMB.hem); else tube([[0, 1.42, .012, .09, .07], [0, 1.36, .004, .188, .11], [0, 1.0, 0, .168, .126], [0, .70, .002, .204, .158]], S, 'robe', LIMB.hem);
    tube([[0, 1.02, 0, .177, .133], [0, .945, 0, .182, .138]], S, 'obi'); arms('sleeve', 1.12, 0, -.12);
    for (const s of [-1, 1]) { const L = s < 0 ? 1 : 2, x = s * .088; hi ? tube([[x, .92, 0, .092, .108], [x, .70, -.004, .082, .092], [x, .48, -.010, .060, .068], [x, .32, .010, .056, .064], [x, .10, .010, .040, .046]], 7, 'legs', L, 0, .85) : tube([[x, .92, 0, .09, .1], [x, .48, -.01, .06, .066], [x, .06, .01, .042, .05]], 4, 'legs', L, 0, .85); if (hi) tube([[x, .11, .008, .042, .05], [x, .05, -.035, .048, .112], [x, 0, -.035, .050, .118]], 6, 'feet', L, 0, .7); else { set('feet', L, 0, .7); g.box(x - .045, 0, -.13, x + .045, .09, .06, { skip: '-y' }); } }
  } else { // ---- long coat with collar, trousers, boots, scarf
    if (hi) tube([[0, 1.445, .014, .072, .072], [0, 1.415, .012, .122, .09], [0, 1.375, .004, .192, .114], [0, 1.24, -.002, .190, .134], [0, 1.04, 0, .172, .130], [0, .90, .002, .190, .148], [0, .62, .006, .214, .172], [0, .46, .008, .224, .182]], S, 'over', LIMB.hem); else tube([[0, 1.43, .012, .09, .08], [0, 1.36, .004, .192, .114], [0, 1.02, 0, .172, .13], [0, .46, .008, .224, .182]], S, 'over', LIMB.hem);
    arms('over', 1.14, 0, .02); for (const s of [-1, 1]) { const L = s < 0 ? 1 : 2, x = s * .088; hi ? tube([[x, .90, 0, .088, .10], [x, .50, -.008, .062, .070], [x, .30, .008, .056, .064], [x, .10, .010, .050, .058]], 7, 'legs', L, 0, .8) : tube([[x, .7, 0, .075, .085], [x, .06, .01, .05, .058]], 4, 'legs', L, 0, .8); if (hi) tube([[x, .16, .008, .05, .058], [x, .055, -.03, .052, .118], [x, 0, -.03, .054, .124]], 6, 'feet', L, 0, .7); else { set('feet', L, 0, .7); g.box(x - .05, 0, -.14, x + .05, .12, .06, { skip: '-y' }); } }
  }
  if (k !== 0 || hi) { tube([[0, 1.49, .004, .066, .070], [0, 1.455, -.002, .096, .098], [0, 1.40, -.004, .112, .102]], hi ? 9 : 5, 'cloth', LIMB.body, OPT.scarf); if (hi) { set('cloth', LIMB.body, OPT.scarf); g.box(.035, 1.08, -.142, .105, 1.42, -.122); } }
  if (k < 2) tube(hi ? [[0, 1.47, .012, .06, .06], [0, 1.41, .008, .19, .13], [0, 1.28, .004, .262, .196], [0, 1.27, .004, .235, .172], [0, 1.08, .004, .290, .226], [0, 1.07, .004, .262, .198], [0, .84, .004, .312, .250], [0, .70, .004, .316, .256]] : [[0, 1.46, .012, .07, .07], [0, 1.34, .004, .25, .18], [0, .72, .004, .316, .256]], hi ? 12 : 6, 'straw', LIMB.body, OPT.cape, .95);
  // --- things in the hand and on the back -------------------------------------------------------------------------------
  { // oiled-paper umbrella: shallow cone with a small cap; the handle passes the hand. Both sides
    const n = hi ? 20 : 10, R = .60, y0 = H[1] + 1.02, y1 = y0 - .225, X = H[0], Z = H[2]; set('paper', LIMB.prop, OPT.umbrella); for (const side of [1, -1]) { g.ao(side > 0 ? 1 : .8); const rows = [[0, 0], [.5, .40], [1, 1]].map(([t, q]) => { const row = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, m = Math.sin(a), c = Math.cos(a); row.push(g.v(X + m * R * t, y0 + (y1 - y0) * q - (side < 0 ? .006 : 0), Z + c * R * t, m * .36 * side, .93 * side, c * .36 * side, i / n, t)); } return row; }); for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const a = rows[j][i], b = rows[j + 1][i], c = rows[j + 1][i + 1], d = rows[j][i + 1]; side > 0 ? g.tri(a, b, c).tri(a, c, d) : g.tri(a, c, b).tri(a, d, c); } }
    set('wood', LIMB.prop, OPT.umbrella); g.cyl([X, H[1] - .14, Z], [X, y0 + .03, Z], .011, .011, hi ? 5 : 3, { caps: false }); if (hi) g.cyl([X, y0 - .02, Z], [X, y0 + .05, Z], .03, .016, 6);
  }
  set('wood', LIMB.prop, OPT.stick); g.cyl([H[0], 0, H[2] - .02], [H[0], H[1] + .05, H[2]], .012, .016, hi ? 5 : 3); 
  if (hi) { set('paper', LIMB.prop, OPT.fan); const X = H[0] - .02, Y = H[1], Z = H[2] - .03; const n = 10; for (const q of [-1, 1]) { const c = g.v(X, Y + .17, Z + q * .003, 0, 0, q, .5, .25), ids = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; ids.push(g.v(X + Math.sin(a) * .115, Y + .17 + Math.cos(a) * .105, Z + q * .003, 0, 0, q, i / n, .8)); } for (let i = 0; i < n; i++) q < 0 ? g.tri(c, ids[i], ids[i + 1]) : g.tri(c, ids[i + 1], ids[i]); } set('wood', LIMB.prop, OPT.fan); g.box(X - .006, Y - .05, Z - .004, X + .006, Y + .10, Z + .004); }
  // a hand lantern on a short stick
  set('wood', LIMB.prop, OPT.lantern); g.box(H[0] - .006, H[1] - .005, H[2] - .26, H[0] + .006, H[1] + .007, H[2] + .06); set('light', LIMB.prop, OPT.lantern); g.push().translate(H[0], H[1] - .19, H[2] - .25).lathe([[.02, -.115], [.062, -.10], [.088, -.05], [.092, 0], [.088, .05], [.062, .10], [.02, .115]], hi ? 10 : 5).pop();
  // bundle in a wrapping cloth on the back, yoke with two tubs, long punting pole
  set('cloth', LIMB.body, OPT.bundle); if (hi) { g.push().translate(0, 1.19, .25).scale(1, .78, .72).sphere(0, 0, 0, .185, 10, 7).pop(); g.box(-.03, 1.30, .22, .03, 1.38, .30); tube([[-.02, 1.40, -.075, .02, .03], [.02, 1.30, -.142, .05, .012], [.09, 1.12, -.140, .02, .012]], 5, 'cloth', LIMB.body, OPT.bundle); } else g.box(-.16, 1.05, .12, .16, 1.33, .36);
  if (k === 1) { set('wood', LIMB.body, OPT.yoke); g.cyl([.06, 1.425, -.74], [.06, 1.425, .74], .02, .02, hi ? 6 : 4); for (const z of [-.68, .68]) { set('wood', LIMB.body, OPT.yoke); if (hi) for (const q of [-.15, .15]) g.cyl([.06, 1.42, z], [.06 + q, .66, z], .004, .004, 3, { caps: false }); set('basket', LIMB.body, OPT.yoke); g.push().translate(.06, .40, z).lathe([[.001, 0], [.15, 0], [.175, .26], [.15, .26], [.145, .17], [.001, .17]], hi ? 12 : 6).pop(); } }
  if (k === 1) { set('wood', LIMB.prop, OPT.pole); g.cyl([H[0] + .02, H[1] - 2.1, H[2] + 1.15], [H[0] - .05, H[1] + 1.35, H[2] - .62], .022, .019, hi ? 6 : 4); }
  return g;
}

export function peopleMaterial(ctx) {
  return ctx.mats.make({ name: 'people', defines: { INST_VEL: 1, INST_DATA: 1 },
    vertexPars: /* glsl */`
      flat out vec4 vP;       // part, colour seed, dress, option bits
      mat2 rot2(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
      // shoulder: x pitch (forward +), y spread outwards, z elbow. Arm hangs along -y at |x| = .2
      void arm(inout vec3 p, inout vec3 n, vec3 a, float sd){
        if (p.y < 1.16) { float k = a.z*(1.-smoothstep(1.04,1.16,p.y)); mat2 e = rot2(k); vec2 c = vec2(1.10,0.); p.yz = e*(p.yz-c)+c; n.yz = e*n.yz; }
        mat2 s = rot2(a.x); vec2 c = vec2(1.37,0.); p.yz = s*(p.yz-c)+c; n.yz = s*n.yz; mat2 t = rot2(a.y*sd); c = vec2(.17*sd,1.37); p.xy = t*(p.xy-c)+c; n.xy = t*n.xy; }`,
    vertexDeform: /* glsl */`
      int lim = int(mod(aMat.w+.5, 16.)), part = int(aMat.w+.5) >> 4, opt = int(aMat.y+.5), bits = int(aInstData.w+.5); float ph = aInstData.x, pose = floor(aInstData.y*.5), amp = aInstData.y-pose*2., sd = fract(aInstData.z);
      vP = vec4(float(part), sd, mod(floor(aInstData.z), 8.), aInstData.w); bool gone = opt > 0 && ((bits>>opt)&1) == 0; float t = uTime+sd*40., robe = step(aInstData.z, 8.);
      // legs: long steps in leggings, small ones in a robe
      if (lim == 1 || lim == 2) { float q = ph + (lim == 1 ? 0. : PI), knee = max(0., sin(q+1.9))*.95*amp, hip = sin(q)*mix(.50,.24,robe)*amp;
        if (p.y < .48) { mat2 k = rot2(-knee*mix(1.,.6,robe)); p.yz = k*(p.yz-vec2(.48,0.))+vec2(.48,0.); n.yz = k*n.yz; } mat2 h = rot2(hip); p.yz = h*(p.yz-vec2(.92,0.))+vec2(.92,0.); n.yz = h*n.yz; }
      if (lim == 6 && p.y < .9) { float k = (.9-p.y); p.z += (sin(ph)*sign(p.x)*.12*amp-.03*amp)*k*smoothstep(0.,.12,abs(p.x)); p.z += sin(t*1.3+p.x*9.)*.012*k; if (n.z < 0.) p.x += .02*k*sin(ph*2.)*amp; }
      // arms: (pitch, spread, elbow) for each side
      vec3 aR = vec3(sin(ph)*.42*amp, .05, .16+.12*amp), aL = vec3(-sin(ph)*.42*amp, .05, .16+.12*amp); float breathe = sin(t*1.4)*.02;
      if (robe > .5) { aR = vec3(.10+sin(ph)*.10*amp, .10, 1.28+breathe); aL = vec3(.10-sin(ph)*.10*amp, .10, 1.28-breathe); }
      if (pose == 1.) aR = vec3(2.35, .42+.10*sin(t*7.), .55+.30*sin(t*7.));
      else if (pose == 2.) aR = vec3(.42, .06, 1.62+breathe);
      else if (pose == 3.) { float s = sin(t*1.15); aR = vec3(1.25+.35*s, -.10, .55-.35*s); aL = vec3(.95+.35*s, -.28, .85-.35*s); }
      else if (pose == 4.) { aR = vec3(.16, -.02, 1.45+breathe); aL = vec3(.16, -.02, 1.45-breathe); }
      else if (pose == 5.) { aR = vec3(.42+.12*sin(ph)*amp, .04, .62); }
      else if (pose == 6.) aR = vec3(.40, .02, 1.75+.16*sin(t*8.));
      else if (pose == 7.) aR = vec3(1.75, .05, 1.1);
      if (lim == 3 || lim == 4) { bool R = lim == 4; vec3 a = R ? aR : aL; float s = R ? 1. : -1.; if (p.z > .07 && part == 14) p.z = mix(.05, p.z, saturate(a.z*.9)); arm(p, n, a, s); if (pose == 4. || robe > .5) { if (pose != 1. || !R) p.x -= s*.14*saturate((-p.z-.05)*3.2); } }
      if (lim == 7) { vec3 h0 = vec3(.215,.80,-.02), h = h0, nn = vec3(0.); arm(h, nn, aR, 1.); if (robe > .5 && pose != 1.) h.x -= .14*saturate((-h.z-.05)*3.2); vec3 o = p-h0;
        if (opt == 5) { mat2 k = rot2(-.10+.03*sin(t*.9)); o.yz = k*o.yz; n.yz = k*n.yz; k = rot2(.10+sd*.12); o.xy = k*o.xy; n.xy = k*n.xy; } else if (opt == 9) { mat2 k = rot2(.35*sin(t*8.)); o.yz = k*o.yz; n.yz = k*n.yz; } else if (opt == 8) { o.y = o.y < 0. ? max(o.y, -h.y) : o.y; o.z += .10*(o.y+.8)*0.; } else if (opt == 13) { mat2 k = rot2(.06*sin(t*2.+ph)); if (o.y < -.03) o.yz = k*o.yz; } else if (opt == 14) o.z += .25*sin(t*1.15);
        p = h+o; }
      bool kid = ((bits>>11)&1) == 1, old = ((bits>>8)&1) == 1; if (lim == 5) { if (kid) { p = (p-vec3(0.,1.40,0.))*1.26+vec3(0.,1.40,0.); } float yaw = sin(t*.31+sd*20.)*.35*(1.-amp); mat2 k = rot2(yaw); p.xz = k*p.xz; n.xz = k*n.xz; }
      if (old && p.y > .9) { float b = .30*smoothstep(.9,1.25,p.y); if (lim != 7) { mat2 k = rot2(b); p.yz = k*(p.yz-vec2(.95,0.))+vec2(.95,0.); n.yz = k*n.yz; } else { p.z -= .12; } }
      p.y += abs(sin(ph))*mix(.028,.012,robe)*amp; if (amp < .01 && lim != 1 && lim != 2) p.x += sin(t*.7)*.010*p.y;
      if (pose == 3.) { float s = sin(t*1.15); if (p.y > .5 && lim != 7) p.z -= .10*(p.y-.5)*(s+1.); }
      // kneeling or sitting on a mat: the robe folds under, everything above comes down
      if (pose == 8.) { if (lim == 1 || lim == 2) gone = true; if (p.y < .84) { float q = (.84-p.y)/.84; p.y = .84-.20*q; p.x *= 1.+.30*smoothstep(0.,.5,q); p.z = p.z*(1.+.95*smoothstep(0.,.5,q))-.13*smoothstep(0.,.4,q); } p.y -= .62; }
      if (gone) p = vec3(0.);`,
    fragmentPars: 'flat in vec4 vP;' + /* glsl */`
      vec3 pick0(int d, float h){ // main cloth by dress; quiet colours of plant dyes, a few strong ones
        float i = floor(h*10.);
        if (d == 0) return i<1.?vec3(.62,.30,.33):i<2.?vec3(.17,.33,.40):i<3.?vec3(.32,.36,.14):i<4.?vec3(.34,.24,.42):i<5.?vec3(.66,.58,.44):i<6.?vec3(.035,.065,.15):i<7.?vec3(.24,.20,.17):i<8.?vec3(.56,.40,.13):i<9.?vec3(.10,.19,.17):vec3(.50,.13,.13);
        if (d == 1) return i<3.?vec3(.74,.73,.69):i<6.?vec3(.022,.05,.16):i<7.?vec3(.05,.16,.34):i<8.?vec3(.55,.055,.05):i<9.?vec3(.17,.055,.22):vec3(.62,.36,.40);
        if (d == 2) return i<1.?vec3(.30,.075,.03):i<2.?vec3(.42,.22,.045):i<3.?vec3(.055,.10,.05):i<4.?vec3(.19,.025,.04):i<5.?vec3(.14,.075,.04):i<6.?vec3(.022,.032,.07):i<7.?vec3(.40,.33,.22):i<8.?vec3(.10,.05,.10):i<9.?vec3(.06,.06,.065):vec3(.48,.15,.04);
        if (d == 3) return i<2.?vec3(.022,.034,.075):i<4.?vec3(.055,.053,.055):i<5.?vec3(.13,.075,.045):i<6.?vec3(.25,.035,.035):i<7.?vec3(.09,.10,.13):i<8.?vec3(.05,.085,.065):i<9.?vec3(.11,.06,.12):vec3(.34,.29,.22);
        if (d == 4) return i<3.?vec3(.014,.014,.018):i<5.?vec3(.045,.05,.06):i<6.?vec3(.09,.022,.15):i<7.?vec3(.012,.10,.12):i<8.?vec3(.42,.045,.030):i<9.?vec3(.30,.30,.32):vec3(.05,.03,.10);
        return i<5.?vec3(.020,.045,.12):i<7.?vec3(.05,.085,.15):i<8.?vec3(.36,.05,.03):i<9.?vec3(.05,.10,.07):vec3(.16,.10,.06); }
      vec3 pick(int d, float h){ vec3 c = pick0(d, h); return mix(c, vec3(luma(c)), .20)*.88; }
      // woven and dyed patterns, faded out before they alias. q in metres
      float line1(float x, float w, float aa){ float f = abs(fract(x)-.5); return smoothstep(w+aa, w-aa, f); }
      float pattern(vec2 q, float h, float px){ float i = floor(h*8.); vec2 g; float f = 0., s = 1.;
        q *= 1.45; px *= 1.45; if (i < 1.) return 0.; if (i < 2.) { s = 30.; f = line1(q.x*s, .16, px*s); }                                             // fine stripes
        else if (i < 3.) { s = 16.; f = max(line1(q.x*s, .07, px*s), line1(q.y*s, .07, px*s)); }                                   // lattice
        else if (i < 4.) { s = 15.; g = q*s; g.x += .5*mod(floor(g.y), 2.); g = fract(g)-.5; f = smoothstep(.20+px*s, .20-px*s, max(abs(g.x),abs(g.y))); }      // rows of small blocks
        else if (i < 5.) { s = 9.; g = q*s; vec2 a = fract(g)-.5, b = fract(g+.5)-.5; float r = abs(length(a)-.5), r2 = abs(length(b)-.5); f = smoothstep(.07+px*s, .07-px*s, min(r,r2)); }   // linked rings
        else if (i < 6.) { s = 7.; g = q*s; vec2 c = floor(g), a = fract(g)-.5+.5*(hash22(c)-.5); float t = atan(a.y,a.x), r = length(a); f = step(.35,hash12(c+h*7.))*smoothstep(.0+px*s*.7, -.0-px*s*.7, r-.22*(.75+.25*cos(t*5.+c.x))); }   // scattered blossoms
        else if (i < 7.) { s = 26.; f = line1(q.y*s*.5, .22, px*s*.5)*.7; }                                                          // bands
        else { s = 11.; g = q*s; g = vec2(g.x+g.y, g.x-g.y); f = max(line1(g.x, .06, px*s), line1(g.y, .06, px*s)); }                // diamonds
        return f*saturate(1.6-px*s*2.2); }`,
    surf: /* glsl */`
      int part = int(vP.x+.5), d = int(vP.z+.5), bits = int(vP.w+.5); float h = vP.y, h1 = fract(h*7.13+.11), h2 = fract(h*13.7+.37), h3 = fract(h*29.3+.71); vec2 q = vec2(vUv.x*1.02, vUv.y); float px = max(length(dFdx(vWPos)), length(dFdy(vWPos)));
      bool haori = ((bits>>3)&1) == 1; vec3 o = vOPos; s.rough = .85; s.sheen = .45; float fold = vnoise(vec2(o.x*34.+o.z*22., o.y*5.)+h*40.);
      if (part == 14) part = haori ? 5 : 2;
      if (part == 2) { vec3 c = pick(d, h), e = luma(c) > .22 ? pick(d, .36)*.8 : mix(c*2.6+.04, vec3(.66,.62,.54), .55); bool worker = d == 5 || ((bits>>10)&1) == 1; float f = pattern(q, worker ? .1+h1*.15 : h1, px);
        if (worker && o.y < .80 && o.y > .72) f = step(.5, fract(q.x*9.))*saturate(1.5-px*18.); if (d == 0 && h2 > .5) f *= (1.-smoothstep(.3,1.0,o.y));                    // blossoms gather at the hem
        s.albedo = mix(c, mix(c, e, .62), f); if (o.z < 0. && o.y > 1.0) { float v = abs(o.x-.02+(1.40-o.y)*.24*(o.x > -.02 ? -.2 : .2)); float w = (1.44-o.y)*.36; if (abs(abs(o.x)-w) < (worker ? .013 : .017)) s.albedo = worker ? mix(c, vec3(.55,.53,.47), .55) : mix(e, vec3(.70,.67,.60), .5); else if (abs(o.x) < w && o.y > 1.24) s.albedo = o.y > 1.34 ? vec3(.62,.38,.27) : vec3(.72,.70,.66); }
        s.albedo *= .80+.32*fold;
      } else if (part == 5) { vec3 c = pick(d, fract(h*3.7+.29)); c = mix(c, vec3(luma(c)), .35)*.75; if (d == 4) c = pick(4, h); s.albedo = c*(.80+.32*fold); if (vP.x < 13.5 && o.z < 0. && abs(o.x) < .05 && haori) s.albedo = pick(d, h)*(.8+.3*fold); s.sheen = .6; }
      else if (part == 3) { vec3 c = pick(d, fract(h*5.3+.47)); c = luma(c) < .06 ? c*3.+vec3(.05,.035,.02) : c; float f = pattern(q*1.3, .3+h2*.6, px); s.albedo = mix(c, vec3(.62,.46,.18), f*.6)*(.86+.2*fold); s.rough = .6; }
      else if (part == 0) { s.albedo = mix(vec3(.60,.37,.255), vec3(.44,.25,.155), h2); s.rough = .52; s.sheen = 0.; s.trans = .10; s.transCol = vec3(.7,.22,.12);
        if (o.y > 1.44 && o.z < -.03) { vec2 e = vec2(abs(o.x)-.030, o.y-1.565); float a = (1.-smoothstep(.0085,.0135,length(e*vec2(1.,2.1)))), b = (1.-smoothstep(.012,.022,length((e-vec2(.002,.024))*vec2(1.,4.5)))); s.albedo = mix(s.albedo, vec3(.02,.012,.01), a*.95); s.albedo = mix(s.albedo, vec3(.05,.03,.022), b*.6); float m = (1.-smoothstep(.010,.017,length(vec2(o.x,(o.y-1.497)*2.6)))); s.albedo = mix(s.albedo, vec3(.40,.10,.08), m*.7); s.albedo *= 1.+.10*(1.-smoothstep(.0,.02,length(vec2(o.x,o.y-1.53)))); } }
      else if (part == 1) { bool old = ((bits>>8)&1) == 1; s.albedo = old ? mix(vec3(.34,.33,.32), vec3(.55), h2) : d == 4 && h2 > .85 ? mix(vec3(.35,.05,.10), vec3(.05,.20,.24), h3) : mix(vec3(.010,.008,.008), vec3(.045,.026,.016), h2*h2); s.rough = .42; s.sheen = .15; s.f0 = .05; }
      else if (part == 4) { s.albedo = vec3(.70,.68,.63); }
      else if (part == 6) { s.albedo = d == 5 || d == 1 ? (h2 < .55 ? vec3(.62,.58,.48) : vec3(.030,.045,.09)) : d == 4 ? mix(vec3(.012,.013,.018), vec3(.05,.055,.075), h2) : vec3(.035,.038,.055); s.albedo *= .84+.24*fold; }
      else if (part == 7) { s.albedo = d == 4 ? vec3(.02) : d == 3 ? vec3(.42,.32,.17) : h3 < .5 ? vec3(.44,.34,.19) : vec3(.03,.035,.06); }
      else if (part == 8) { float r = length(o.xz-vec2(0.,.01)); float w = .5+.5*sin(atan(o.x,o.z-.01)*46.), l = .5+.5*sin(o.y*160.); s.albedo = mix(vec3(.30,.21,.10), vec3(.60,.46,.24), o.y > 1.6 ? .35+.5*w*saturate(1.5-px*30.) : .2+.8*vnoise(vec2(atan(o.x,o.z)*60., o.y*9.))); if (o.y < 1.6) s.albedo *= .7+.5*fold; s.sheen = .2; s.trans = .15; s.transCol = vec3(.5,.35,.15); }
      else if (part == 9) { // umbrella or fan: oiled paper over thin ribs, ring patterns
        vec3 c = h2 < .30 ? vec3(.52,.045,.025) : h2 < .45 ? vec3(.030,.055,.17) : h2 < .58 ? vec3(.17,.045,.22) : h2 < .72 ? vec3(.62,.50,.30) : h2 < .84 ? vec3(.05,.17,.13) : vec3(.60,.24,.28), pap = vec3(.70,.64,.52); if (d == 4) { pap = vec3(.82,.44,.13); c = h2 < .6 ? vec3(.72,.10,.03) : vec3(.66,.24,.05); } float r = vUv.y, aa = px*2.; float ring = smoothstep(.40-aa,.40+aa,r)*(1.-smoothstep(.62-aa,.62+aa,r)); float a = fract(vUv.x*20.+.5); float rib = smoothstep(.10+px*14.,.02,abs(a-.5)*2.*r)*saturate(1.3-px*20.);
        s.albedo = h3 < .45 ? mix(c, pap, ring) : h3 < .7 ? mix(pap, c, smoothstep(.70-aa,.70+aa,r)) : c; s.albedo *= 1.-.42*rib; if (r < .06) s.albedo = vec3(.02); s.rough = .42; s.sheen = 0.; s.trans = .75; s.transCol = s.albedo*vec3(1.15,1.,.8);
        if (d == 4 && vP.w > 31.) { s.emissive = pow(s.albedo, vec3(.8))*(1.-.5*rib)*(.35+1.3*(1.-r))*mix(.2,2.4,uNight); } }
      else if (part == 10) { s.albedo = vec3(.17,.10,.055)*(.7+.6*vnoise(o.yz*vec2(30.,8.))); s.sheen = 0.; s.rough = .6; }
      else if (part == 11) { s.albedo = (o.y > .56 ? vec3(.10,.20,.06) : vec3(.34,.22,.11))*(.7+.5*step(.12,fract(o.y*11.))); s.sheen = 0.; }
      else if (part == 12) { vec3 c = h3 < .3 ? vec3(.70,.67,.60) : h3 < .5 ? vec3(.48,.05,.035) : h3 < .75 ? vec3(.035,.065,.16) : vec3(.20,.30,.16); s.albedo = mix(c, vec3(.72,.70,.64), .7*pattern(q*1.6+o.zx, h1, px))*(.82+.28*fold); }
      else if (part == 13) { vec3 c = h3 < .6 ? vec3(1.,.56,.22) : vec3(1.,.28,.12); float rb = .86+.14*sin(o.y*260.)*saturate(1.4-px*60.); s.albedo = vec3(.7,.55,.4); s.emissive = c*rb*mix(.5,6.5,uNight)*(.6+.4*saturate(dot(Ng,V))); }
      // at night people on a quay stand in the light of the shops behind them: warm, from the side away from the water
      s.emissive += s.albedo*vec3(1.,.60,.29)*uNight*.34*saturate(.42+.58*Ng.x*sign(vWPos.x))*(.55+.45*(1.-smoothstep(.4,2.4,o.y)));
      s.ao *= .80+.20*smoothstep(0.,.5,o.y);` });
}
