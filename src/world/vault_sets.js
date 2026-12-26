// ---------------------------------------------------------------------------
// THE SURPRISES of the cold storehouse (vault.js), one after the other, so that the long hall is never the same twice:
//   bridge     S 975   a plank bridge on iron rods over the canal, the guard with his lamp stands on it (nothing below y 10.6 over the lanes)
//   hoard      S 980 .. 1000 left   no cells but one wall of iron bars, behind it a slope of koban nine metres high
//   lowered    S 995   the newest block comes down on chains, still glowing in its seams
//   iceWall    S 958 .. 968 right, S 1030 left   winter ice, a light burns inside
// gemMaterial(ctx): coins and ice, worked out per pixel (names below), because thousands of coins are too many triangles.
//   SURF.GOLD   uv in metres: koban lying over each other, every one with its own tilt, ridges and rim, so that they flash one by one while he runs past
//   SURF.GLASS  ice: tint = colour of the depth, emissive code = how strongly the light inside shines through, cracks and bubbles in three depths behind the surface
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import * as WA from './wa.js';
import * as M from './mill_parts.js';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { makeRng } from '../util.js';
const { SURF, HP, PI, TAU, bar, beamX, beamZ, sweep, rect, hash } = WA, COAL = '#4a4643', FROST = '#eef5fb';

let MAT = null;
export const gemMaterial = ctx => MAT ||= ctx.mats.make({ name: 'gem', defines: { SURF_LITE: 1 }, fragmentPars: /* glsl */`
vec3 kobanAt(vec2 u, float px, out float edge, out float h0){      // xy = tilt, z = tone. The highest coin of nine cells wins
  vec2 c0 = floor(u); float top = -1.; vec3 res = vec3(0.,0.,.25); edge = 0.; h0 = 0.;
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++) { vec2 c = c0+vec2(i,j); vec3 h = hash32(c), q = hash32(c+37.3); if (q.x < top) continue; vec2 d = u-(c+.5+(h.xy-.5)*.7); float a = h.z*6.2831853, cs = cos(a), sn = sin(a); d = vec2(cs*d.x+sn*d.y, -sn*d.x+cs*d.y)*vec2(1.,1.55);
    float r = length(d)*1.18; if (r > 1.) continue; top = q.x; edge = r; h0 = q.z; float ridge = sin(d.x*26.)*(1.-smoothstep(.62,.72,r))*(1.-smoothstep(.02,.07,px)), rim = smoothstep(.70,.80,r)*(1.-smoothstep(.90,1.,r)); vec2 t = (q.yz-.5)*.95; res = vec3(t+vec2(cs,sn)*ridge*.16+vec2(cs*d.x-sn*d.y, sn*d.x+cs*d.y)*(smoothstep(.80,1.,r)-.6*rim)*.55, .72+.28*h.x); }
  return res; }`, surf: /* glsl */`
    float dist = length(vRel), em = vMat.y/255.; em = em*em*60.;
    if (vMat.x < 30.) { float e, h; vec2 u = vUv*2.9; float px = dist*.0014*2.9; vec3 k = kobanAt(u, px, e, h); float calm = smoothstep(.18,.7,px); vec3 T = normalize(cross(vec3(0.,1.,0.), Ng)+vec3(1e-4,0.,0.)), B = cross(Ng,T); s.N = normalize(Ng+(T*k.x+B*k.y)*(1.-.75*calm));
      s.albedo = mix(vec3(1.,.50,.10), vec3(1.,.66,.22), h)*k.z*vCol.rgb; s.metal = 1.; s.rough = mix(.15+.18*h, .34, calm); s.f0 = 1.; float gap = mix(smoothstep(.0,.35,e)*(1.-smoothstep(.86,1.02,e))*.9+.10, .62, calm); s.ao *= gap; s.albedo *= .35+.65*gap; s.emissive = s.albedo*em*(.4+.6*k.z)*gap;
      float gl = smoothstep(.955,.985,fract(h*13.7+dist*.035))*(1.-smoothstep(.985,1.,fract(h*13.7+dist*.035))); s.emissive += vec3(1.,.78,.40)*gl*14.*(1.-.5*calm); }      // now and then one flashes
    else { vec3 I = -V, R = refract(I, Ng, .763); float fr = pow(1.-saturate(dot(V,Ng)),4.); vec3 c = vec3(0.); float lit = 0.;
      for (int i=0;i<3;i++) { vec3 p = vWPos+R*(.10+.24*float(i)); float a = vnoise(p.xy*3.1+p.z*1.7), b = vnoise(p.zy*5.3+p.x*2.3+9.), cr = (1.-smoothstep(.0,.030,abs(a-.5)*(.6+b))), bub = smoothstep(.80,.97,vnoise(p.zx*21.+p.y*19.)); lit += (cr*.55+bub*.35+.20*b)*(1.-.27*float(i)); }
      float zS = mod(-vWPos.z, uLoop), zc = min(abs(zS-964.7), abs(zS-1034.7)), edge = 1.-smoothstep(.90,.985,max(abs(Ng.x),max(abs(Ng.y),abs(Ng.z)))), core = length(vec3(abs(vWPos.x+R.x*.5)-14.7, (vWPos.y+R.y*.5-2.7)*1.15, zc)); float in_ = 5.2*exp(-core*1.05)+.16;      // one lamp behind the blocks: white near it, deep blue at the ends of the stack
      s.N = normalize(Ng+(vec3(vnoise(vWPos.zy*2.3),vnoise(vWPos.xz*2.7),vnoise(vWPos.yx*2.5))-.5)*.10); s.albedo = vCol.rgb*.18*(.5+lit*.5); s.metal = 0.; s.rough = .07; s.f0 = .035;
      s.emissive = mix(vCol.rgb*vCol.rgb*vec3(.55,.80,1.), vec3(.86,.96,1.), saturate(in_*.22))*in_*(.42+.75*lit)*(1.-.5*fr)*em; s.rough = mix(.06, .55, edge); s.albedo += edge*vec3(.55,.62,.68); s.emissive += edge*vec3(.5,.7,.85)*in_*.35*em; }` });
const place = (o, g, ctx, name) => { const m = finishMesh(new THREE.Mesh(g.geometry(), gemMaterial(ctx)), { cast: false, name }); o.add(m); return m; };

// --- the wall of gold: left bank, z from 0 to -L (two cells of 10 m, the pier stands between them) ---------------------------------------------------------------------------------------
export function hoardBars(k, L) {
  const g = k.g, lod = k.lod, X = -15.9, top = 10.9; g.set(SURF.STONE_CUT, '#aab2ba').box(-16.6, 1.55, -L + .9, -15.6, 2.25, -.9, { skip: '-y' }); g.set(SURF.IRON, '#fff');
  const n = Math.round(L / (lod ? 1.4 : .72)); for (let i = 2; i < n - 1; i++) { const z = -L * i / n; g.cyl([X, 2.2, z], [X, top, z], .055, .055, lod ? 4 : 6, { caps: false }); } for (const y of lod ? [4.6, 8.0] : [3.4, 6.2, 9.0]) beamZ(g, X - .02, y, -.8, -L + .8, .13, .20, { ends: 0 });
  g.set(SURF.WOOD_BEAM, COAL); beamZ(g, X, top + .2, 0, -L, .7, .6, { ends: 0 }); for (const z of [-1.0, -L / 2 + 1.0, -L / 2 - 1.0, -L + 1.0]) bar(g, [X, 1.6, z], [X, top, z], .5, .5, { ends: 0 });
  if (!lod) { g.set(SURF.SNOW, FROST); g.box(X - .3, top + .52, -L, X + .32, top + .60, 0, { skip: '-y,+z,-z' }); for (const z of [-L / 2 + 4.6, -L / 2 - 4.6]) { g.push().translate(X + .16, 5.5, z).rotateZ(-HP); g.set(SURF.BRASS, '#ffe6b8'); g.lathe([[.62, -.08], [.62, .12], [.50, .20], [0, .20]], 24); g.set(SURF.IRON, '#fff'); g.lathe([[.16, .2], [.16, .30], [0, .30]], 10); g.pop(); } }
  // lamps over the gold, behind the bars
  for (let z = -2.5; z > -L; z -= 5) { g.set(SURF.LANTERN, '#ffcf88', { emit: 15, seed: (z * -3) | 0 }); g.push().translate(-16.9, 9.4, z); g.lathe([[.02, -.45], [.30, -.36], [.34, 0], [.30, .36], [.02, .45]], lod ? 6 : 12, { smooth: true }); g.pop(); g.set(SURF.IRON, '#fff'); bar(g, [-16.9, 9.8, z], [-16.9, 11.4, z], .04, .04, { ends: 0 }); }
}
export function hoardGold(ctx, o, L, lod) {
  const g = new GeoBuilder(), nz = lod ? 10 : 34, nu = lod ? 5 : 14, rows = []; g.set(SURF.GOLD, '#fff', { emit: .34 });
  for (let i = 0; i <= nz; i++) { const z = -L * i / nz, row = []; let u = 0, py = 0, px = 0; for (let j = 0; j <= nu; j++) { const t = j / nu, w = Math.sin(z * .55 + 1) * .5 + Math.sin(z * 1.27) * .28, up = 5.4 + w * 1.5, f = Math.min(1, (1 - t) / .42), b = Math.max(0, (.58 - t) / .58), x = -16.12 - .30 * f * f - 4.3 * Math.pow(b, .9) + .10 * hash(i, j, 3) * f, y = 1.7 + (up - 1.7) * f + (10.2 - up) * Math.pow(b, 1.15) + .20 * hash(i, j, 4) * b;      // pressed against the bars to the height of three men, behind it rises to the ceiling
    if (j) u += Math.hypot(x - px, y - py); px = x; py = y; row.push([x, y, z, u]); } rows.push(row); }
  const N = (i, j) => { const a = rows[Math.max(0, i - 1)][j], b = rows[Math.min(nz, i + 1)][j], c = rows[i][Math.max(0, j - 1)], d = rows[i][Math.min(nu, j + 1)], U = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], W = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = [U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]], l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1) || 1; return n.map(v => v / l); };
  const id = rows.map((r, i) => r.map((p, j) => { g.ao(.55 + .45 * j / nu); return g.v(p[0], p[1], p[2], ...N(i, j), -p[2], p[3]); })); for (let i = 0; i < nz; i++) for (let j = 0; j < nu; j++) g.tri(id[i][j], id[i][j + 1], id[i + 1][j + 1]).tri(id[i][j], id[i + 1][j + 1], id[i + 1][j]);
  return place(o, g, ctx, 'vault-hoard');
}
// --- ice: a stack of sawn blocks with straw between them, the light stands behind and between --------------------------------------------------------------------------------------------------
export function iceStack(ctx, o, x0, z0, seed, { rows = 4, cols = 7, deep = 2, sg = 1, lod = false } = {}) {
  const g = new GeoBuilder(), r = makeRng(seed); for (let q = 0; q < rows; q++) for (let j = 0; j < cols - (q >> 1); j++) for (let i = 0; i < deep; i++) { if (q === rows - 1 && (i || r() < .35)) continue; if (i < deep - 1 && q < 1 && lod) continue; const x = x0 + sg * i * 1.06, z = z0 - (j + (q >> 1) * .5) * 1.34, y = 1.72 + q * .90, e = r() * .06, glow = .8 + .4 * r();
    g.set(SURF.GLASS, ['#8fd0ea', '#a9dcf0', '#78bfe2'][r.int(0, 2)], { emit: glow }); const a = Math.min(x, x + sg * 1.0); lod ? g.box(a, y, z - 1.26, a + 1.0, y + .85, z, { skip: '-y' }) : g.bevelBox(a + e, y, z - 1.26 + e, a + 1.0, y + .86 - e, z, .05); }
  return place(o, g, ctx, 'vault-ice');
}
export function iceDress(k, x0, z0, len, sg) { const g = k.g, r = makeRng(len * 7 | 0); g.set(SURF.STRAW, '#d9c594').box(Math.min(x0 - sg * .2, x0 + sg * 2.4), 1.6, z0 - len, Math.max(x0 - sg * .2, x0 + sg * 2.4), 1.73, z0 + .3, { skip: '-y' }); g.set(SURF.SNOW, FROST); if (!k.lod) for (let i = 0; i < 9; i++) { const z = z0 - r.range(.3, len - .5), x = x0 + sg * r.range(-.5, .1), a = r.range(.2, .5); g.push().translate(x, 1.6, z); g.lathe([[a, 0], [a * .7, a * .22], [0, a * .32]], 9, { smooth: true }); g.pop(); }
  g.set(SURF.IRON, '#fff'); if (!k.lod) for (const z of [z0 - 1.2, z0 - len * .55]) { bar(g, [x0 - sg * .1, 1.75, z], [x0 - sg * .55, 3.9, z - .3], .05, .05); bar(g, [x0 - sg * .55, 3.9, z - .3], [x0 - sg * .2, 4.05, z - .55], .05, .08); } }

// --- the bridge: z = 0 is its axis. High over the lanes, steps lead down to the walk of the second floor ----------------------------------------------------------------------------------------
export const DECK = 11.0;
export function bridge(k) {
  const g = k.g, lod = k.lod, y = DECK, X = 11.2, w = .92; g.set(SURF.WOOD_BEAM, '#7a6350', { rough: -.2 }); for (const s of [-1, 1]) { beamX(g, -X, X, y - .20, s * w, .26, .30); for (const e of [-1, 1]) bar(g, [e * X, y - .2, s * w], [e * 15.0, 8.3, s * w], .16, .36, { ends: 0 }); }
  g.set(SURF.WOOD_DECK, '#a08a72', { rough: -.12 }); g.box(-X, y - .06, -w, X, y, w, { skip: '-y' }); g.ao(.45); g.quad([-X, y - .07, -w], [X, y - .07, -w], [X, y - .07, w], [-X, y - .07, w]); g.ao(1); if (!lod) { g.set(SURF.WOOD_BEAM, '#7a6350'); for (let x = -X + .6; x < X; x += 1.2) g.box(x - .07, y - .34, -w, x + .07, y - .08, w, { skip: '+y' }); }
  for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { const t = (i + .6) / 9; g.set(SURF.WOOD_DECK, '#a08a72'); g.box(e * (X + 3.8 * t) - .2, y - 2.7 * t - .06, -w, e * (X + 3.8 * t) + .2, y - 2.7 * t, w); }
  // railing: vermilion posts with bronze caps, a lattice between them, and frost on the rail
  for (const s of [-1, 1]) { const z = s * w; g.set(SURF.VERMILION, '#b8341f'); beamX(g, -X, X, y + .98, z, .11, .14); beamX(g, -X, X, y + .55, z, .06, .09, { ends: 0 }); beamX(g, -X, X, y + .16, z, .07, .09, { ends: 0 }); for (let i = 0; i <= 8; i++) { const x = -X + 2 * X * i / 8; bar(g, [x, y - .3, z], [x, y + 1.16, z], .15, .15, { ends: 'b' }); if (!lod) { g.set(SURF.BRASS, '#ffe6b8').push().translate(x, y + 1.16, z); g.lathe([[.10, 0], [.12, .06], [.07, .13], [.09, .19], [0, .30]], 10, { smooth: true }); g.pop(); g.set(SURF.VERMILION, '#b8341f'); if (i < 8) for (let j = 1; j < 5; j++) bar(g, [x + j * .56, y + .18, z], [x + j * .56, y + .95, z], .045, .045, { ends: 0 }); } }
    g.set(SURF.SNOW, FROST); if (!lod) g.box(-X, y + 1.05, z - .06, X, y + 1.09, z + .06, { skip: '-y' }); for (const e of [-1, 1]) { g.set(SURF.VERMILION, '#b8341f'); bar(g, [e * X, y + .98, z], [e * 15.0, 9.4, z], .1, .12); } }
  // hung from the great ribs by four pairs of rods with turnbuckles
  for (const x of [-9, -3.2, 3.2, 9]) for (const s of [-1, 1]) { g.set(SURF.IRON, '#fff'); g.cyl([x, y - .3, s * w], [x, 21.6 - Math.abs(x) * .28, s * w * .4], .035, .035, lod ? 4 : 6, { caps: false }); if (!lod) { g.set(SURF.BRASS, '#ffe6b8').cyl([x, y + 2.4, s * w * .9], [x, y + 2.8, s * w * .88], .08, .08, 8); } }
  // lamps on the posts of the railing: the guard has to see and to be seen
  for (const [x, s] of [[-5.6, 1], [-2.8, -1], [2.8, 1], [5.6, -1]]) { g.set(SURF.LANTERN, '#ffd9a0', { emit: 17, seed: (x * 10) | 0 }); g.push().translate(x, y + 1.62, s * w); g.lathe([[.02, -.34], [.17, -.28], [.19, 0], [.17, .28], [.02, .34]], lod ? 5 : 10, { smooth: true }); g.pop(); g.set(SURF.IRON, '#fff'); g.cyl([x, y + 1.95, s * w], [x, y + 2.05, s * w], .13, .03, 6); }
  // two lamps under it, outside the lanes, and the crest of the house in the middle of the railing
  for (const s of [-1, 1]) WA.lantern(k, s * 8.2, y - .4, 0, { kind: 'barrel', r: .55, h: 1.25, em: 13, col: '#ffd9a4', cord: .3, seed: 60 + s }); g.set(SURF.LACQUER, '#17130f').push().translate(0, y + .56, w + .06).rotateX(HP); g.lathe([[.62, 0], [.62, .07], [0, .07]], lod ? 10 : 28); g.pop(); g.push().translate(0, y + .56, w + .13); M.giltB(g, .74, .05, { tint: '#ffd27a', emit: .7 }); g.pop();
}
// --- the block that comes down: mover part, x = 0, z in the chunk --------------------------------------------------------------------------------------------------------------------------------------
export function lowered(m, lod, z) {
  m.part({ how: 'bob', axis: 'y', c: [0, 0, 0], r: .021, ph: .34, a: -3.1 }, g => { const y = 14.2, h = .92; g.push().translate(0, y + h, z).rotateY(.5); g.set(SURF.LACQUER, '#120e0c', { rough: -.1 }); g.bevelBox(-h, -h, -h, h, h, h, .06); const e = .11; g.set(SURF.GOLD, '#ffb53c', { emit: 3.4 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { bar(g, [a * h, -h, b * h], [a * h, h, b * h], e, e, { ends: 0 }); bar(g, [-h, a * h, b * h], [h, a * h, b * h], e, e, { ends: 1 }); bar(g, [a * h, b * h, -h], [a * h, b * h, h], e, e, { ends: 1 }); }
    // golden seams that run over it like a circuit and the sign in the middle of every side
    for (let f = 0; f < 4; f++) { g.push().rotateY(f * HP).translate(0, 0, h + .012); M.giltB(g, .98, .035, { tint: '#ffd27a', emit: 5 }); g.set(SURF.GOLD, '#ffb53c', { emit: 4.4 }); if (!lod) for (const P of [[[-.9, .52], [-.62, .52], [-.44, .30]], [[.9, -.6], [.58, -.6], [.42, -.34]], [[-.7, -.9], [-.7, -.58], [-.42, -.36]], [[.6, .9], [.6, .62], [.40, .40]]]) for (let i = 0; i < 2; i++) bar(g, [P[i][0], P[i][1], 0], [P[i + 1][0], P[i + 1][1], 0], .045, .02, { ends: 0, up: [0, 0, 1] }); g.pop(); }
    g.pop(); g.set(SURF.IRON, '#fff'); for (const u of [-1, 1]) for (const v of [-1, 1]) bar(g, [u * .8, y + 2 * h, z + v * .8], [0, y + 3.5, z], .06, .06, { ends: 0 }); for (const u of [-.12, .12]) if (lod) bar(g, [u, y + 3.4, z], [u, y + 13, z], .08, .08, { ends: 0 }); else WA.chain(g, [u, y + 13, z], [u, y + 3.4, z], { r: .11, w: .045 }); });
}
export { beamZ, sweep, rect, PI, TAU };
