// The people of the festival that the life kit cannot give: rows of guests on the stands and platforms, dancers, drummers, the ones who haul the float. They move with the music.
// Two models (330 and 96 triangles); arms, fans and steps are a function of time, beat and instance in the vertex shader.
//   folkPool(ctx) -> update(ctx, t)      once, before the first folk(); call the update every frame after camera and world have moved
//   folk(ctx, chunk, list, { offset })   list: [[x, y, z, yaw, mode, { dress, fan, hat, band, scale, seed }], ..], places local to the chunk
//     yaw as in the life kit: 0 looks to -z, positive to the left      mode SIT | STAND | DANCE | DRUM | PULL      dress 0 summer kimono, 1 festival jacket, 2 dancers (all alike)
//   beat(ctx, t)  call it once per frame: the music leads, without it the same tempo goes on by the clock
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { Pool, A, loft } from './pool.js';
import { makeRng } from '../util.js';

export const SIT = 0, STAND = 1, DANCE = 2, DRUM = 3, PULL = 4;
const PART = { robe: 0, obi: 1, skin: 2, hair: 3, fan: 4, straw: 5, legs: 6, wood: 7, band: 8 }, LIMB = { body: 0, armL: 1, armR: 2, head: 3, leg: 4, fanR: 5, stickR: 6, stickL: 7, hat: 8, band: 9 }, TAU = Math.PI * 2;
export const uBeat = { value: 0 };
export function beat(ctx, t) { const b = ctx.mods.audio?.beat ?? -1; uBeat.value = b >= 0 ? b : t * 160 / 60; }

function model(far) {
  const g = new GeoBuilder(), set = (p, l, ao = 1) => { g.surf(SURF.SKIN).tint('#fff').ao(ao).seed(LIMB[l]); g._em = PART[p]; g._ro = 128; };
  const tube = (P, n, part, limb, ao) => { set(part, limb, ao); loft(g, P.map(([x, y, z, rx, rz]) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * TAU; return [x + Math.sin(a) * rx, y, z + Math.cos(a) * rz]; })), { closed: true, crease: -.2, uv: (p, i, j) => [j / n, p[1]] }); };
  if (far) { // behind 125 m: robe, sash, head, two sleeves
    tube([[0, 1.43, .01, .07, .07], [0, 1.36, .004, .2, .12], [0, .84, .004, .18, .14], [0, .06, 0, .138, .12]], 5, 'robe', 'body'); tube([[0, 1.12, 0, .17, .135], [0, .93, 0, .185, .15]], 5, 'obi', 'body'); for (const s of [-1, 1]) tube([[s * .20, 1.38, 0, .05, .06], [s * .22, .84, 0, .06, .07]], 4, 'robe', s < 0 ? 'armL' : 'armR', .9); tube([[0, 1.60, -.02, .06, .07], [0, 1.44, -.01, .05, .06]], 5, 'skin', 'head'); tube([[0, 1.72, .03, .03, .03], [0, 1.64, .02, .085, .095], [0, 1.50, .05, .07, .06]], 5, 'hair', 'head'); set('straw', 'hat'); g.lathe([[.21, 1.62], [.01, 1.82]], 5); return g.geometry(); }
  tube([[0, 1.43, .01, .06, .06], [0, 1.37, .004, .172, .10], [0, 1.10, 0, .156, .118], [0, .84, .004, .176, .138], [0, .50, 0, .164, .132], [0, .09, 0, .136, .122]], 8, 'robe', 'body');
  tube([[0, 1.12, 0, .163, .125], [0, .93, 0, .176, .139]], 8, 'obi', 'body'); set('obi', 'body', .9); g.box(-.12, .90, .12, .12, 1.12, .20, { skip: '-z' });
  for (const s of [-1, 1]) { tube([[s * .075, .20, .012, .038, .046], [s * .075, .02, -.02, .045, .10]], 4, 'legs', 'leg', .7); const L = s < 0 ? 'armL' : 'armR', x = s * .185;
    tube([[x - s * .03, 1.395, 0, .045, .058], [x + s * .018, 1.24, .004, .058, .068], [x + s * .026, 1.08, .008, .058, .066], [x + s * .028, .89, 0, .056, .060]], 5, 'robe', L, .95); set('robe', L, .8); const q = x + s * .026; g.quad([q, .87, .02], [q, .87, .26], [q, 1.07, .26], [q, 1.09, .02]).quad([q, .87, .26], [q, .87, .02], [q, 1.09, .02], [q, 1.07, .26]); tube([[x + s * .028, .90, 0, .028, .032], [x + s * .028, .77, -.012, .024, .034]], 4, 'skin', L, .9); }
  tube([[0, 1.655, .004, .034, .04], [0, 1.625, 0, .066, .08], [0, 1.56, -.006, .076, .09], [0, 1.49, -.012, .056, .068], [0, 1.445, 0, .042, .044], [0, 1.38, .01, .048, .05]], 7, 'skin', 'head'); tube([[0, 1.685, .012, .03, .034], [0, 1.655, .012, .068, .076], [0, 1.58, .024, .087, .094], [0, 1.50, .044, .070, .066]], 7, 'hair', 'head'); tube([[0, 1.725, .075, .025, .025], [0, 1.68, .085, .054, .05], [0, 1.635, .085, .034, .034]], 5, 'hair', 'head');
  tube([[0, 1.638, .004, .088, .102], [0, 1.600, .002, .091, .105]], 7, 'band', 'band');
  // round fan: handle and a disc of paper; drum sticks; folded straw hat of the dancers
  set('fan', 'fanR'); { const n = 8, X = .213, y = .98, z = -.03; for (const s of [1, -1]) { const c = g.v(X, y, z + .003 * s, 0, 0, s, 0, 0), R = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU; return g.v(X + Math.sin(a) * .125, y + Math.cos(a) * .115, z + .003 * s, 0, 0, s, Math.sin(a), Math.cos(a)); }); for (let i = 0; i < n; i++) s > 0 ? g.tri(c, R[i + 1], R[i]) : g.tri(c, R[i], R[i + 1]); } } set('wood', 'fanR'); g.box(.206, .74, -.036, .220, .89, -.024, { skip: '+y' });
  for (const [s, l] of [[1, 'stickR'], [-1, 'stickL']]) { set('wood', l); g.cyl([s * .213, .79, .06], [s * .213, .76, -.36], .014, .011, 4); }
  set('straw', 'hat'); { const n = 10, a0 = [0, 1.83, .02], P = i => { const a = i / n * TAU; return [Math.sin(a) * .215, 1.60 + .10 * Math.abs(Math.sin(a)) ** 2 * -1 + .055, Math.cos(a) * .17 - .05]; }; for (let i = 0; i < n; i++) { const p = P(i), q = P(i + 1); g.ao(1); g.quad(p, q, a0, a0); g.ao(.45); g.quad(q, p, a0, a0); } }
  return g.geometry();
}

const PARS = /* glsl */`
  uniform float uBeat; flat out vec4 vP;       // part, seed, dress, bits
  mat2 rot2(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
  // shoulder: pitch forward, spread outwards, elbow. The arm hangs along -y
  void arm(inout vec3 p, inout vec3 n, vec3 a, float sd){
    if (p.y < 1.16) { float k = a.z*smoothstep(1.16,1.04,p.y); mat2 e = rot2(k); vec2 c = vec2(1.10,0.); p.yz = e*(p.yz-c)+c; n.yz = e*n.yz; }
    mat2 s = rot2(a.x); vec2 c = vec2(1.37,0.); p.yz = s*(p.yz-c)+c; n.yz = s*n.yz; mat2 t = rot2(a.y*sd); c = vec2(.17*sd,1.37); p.xy = t*(p.xy-c)+c; n.xy = t*n.xy; }`;
const MOVE = /* glsl */`
  int lim = int(aMat.w+.5), bits = int(aInstData.w+.5), mode = int(aInstData.x+.5); float sd = aInstData.y, t = uTime+sd*57.; vP = vec4(aMat.y, sd, aInstData.z, aInstData.w);
  bool gone = (lim == 5 && (bits&1) == 0) || (lim == 8 && (bits&2) == 0) || (lim == 9 && (bits&4) == 0) || ((lim == 6 || lim == 7) && mode != 3);
  float br = sin(t*1.4)*.03, cheer = smoothstep(.55,.9,sin(t*.62+sd*31.)); vec3 aR = vec3(.38,.04,1.72+.20*sin(t*8.)), aL = vec3(.14,-.02,1.35+br); if ((bits&1) == 0) aR = vec3(.14,-.02,1.35-br);
  if (mode < 2) { vec3 up = vec3(2.55,.30+.16*sin(t*9.),.45+.35*sin(t*9.)); aL = mix(aL, up, cheer*step(.45,sd)); if ((bits&1) == 0) aR = mix(aR, up, cheer); }
  float yaw = 0., lean = 0., b = uBeat;
  if (mode == 2) { float c = b*.5+floor(sd*2.)*.0, s = sin(PI*c), s2 = sin(PI*c*.5); aR = vec3(1.75+.75*s,.22+.18*s2,.55-.35*s); aL = vec3(1.75-.75*s,.22-.18*s2,.55+.35*s); yaw = .45*s2; p.y += .05*abs(s); p.z -= .16*s2; if (lim == 4) p.y += max(0.,s*sign(p.x))*.14; }
  else if (mode == 3) { float fR = smoothstep(.10,.80,fract(b)), fL = smoothstep(.10,.80,fract(b+.5)); aR = vec3(1.05+1.65*fR,.10,.55-.2*fR); aL = vec3(1.05+1.65*fL,.10,.55-.2*fL); lean = .10+.10*(1.-fR); yaw = .12*sin(PI*b); }
  else if (mode == 4) { float q = t*5.2; aR = vec3(1.15,.02,.35+.1*sin(q)); aL = vec3(1.35,-.10,.25-.1*sin(q)); lean = .42; if (lim == 4) p.z += sin(q)*sign(p.x)*.20; if (lim == 0 && p.y < .8) p.z += sin(q)*sign(p.x)*.12*(.8-p.y); p.y += .02*abs(sin(q)); }
  if (lim == 1 || lim == 2) arm(p, n, lim == 2 ? aR : aL, lim == 2 ? 1. : -1.);
  else if (lim >= 5 && lim <= 7) { bool R = lim != 7; float s = R ? 1. : -1.; vec3 h0 = vec3(.213*s,.78,-.01), h = h0, nn = vec3(0.,0.,-1.), a = R ? aR : aL; arm(h, nn, a, s); vec3 o = p-h0; if (lim == 5) { mat2 k = rot2(.45*sin(t*8.)); o.yz = k*o.yz; n.yz = k*n.yz; } else { mat2 k = rot2(a.x+a.z-1.35); o.yz = k*o.yz; n.yz = k*n.yz; } p = h+o; }
  if (lim == 3 || lim == 8 || lim == 9) { float w = sin(t*.37+sd*20.)*(mode < 2 ? .5 : .15); mat2 k = rot2(w); p.xz = k*p.xz; n.xz = k*n.xz; }
  if (lean > 0.) { float k = lean*smoothstep(.2,1.,p.y); mat2 m = rot2(k); p.yz = m*(p.yz-vec2(.7,0.))+vec2(.7,0.); n.yz = m*n.yz; }
  if (yaw != 0.) { mat2 k = rot2(yaw); p.xz = k*p.xz; n.xz = k*n.xz; }
  // nobody stands like a post: hip to one side, shoulders turned against the feet, a slow shift of the weight
  if (mode < 2) { float q = fract(sd*17.31)-.5, h = smoothstep(.05,.92,p.y), u = smoothstep(.8,1.3,p.y); p.x += q*.17*h*(1.-.75*u)+sin(t*.8)*.018*p.y; mat2 k = rot2((fract(sd*7.7)-.5)*.7*u); p.xz = k*p.xz; n.xz = k*n.xz; if (mode == 1) p.z -= .05*fract(sd*5.3)*u; }
  // sitting on a mat: the robe folds under, everything above comes down
  if (mode == 0) { if (lim == 4) gone = true; if (p.y < .84) { float q = (.84-p.y)/.84; p.y = .84-.20*q; p.x *= 1.+.30*smoothstep(0.,.5,q); p.z = p.z*(1.+.95*smoothstep(0.,.5,q))-.13*smoothstep(0.,.4,q); } p.y -= .62; }
  if (gone) p = vec3(0.);`;
const LOOK = /* glsl */`
  int part = int(vP.x+.5), dress = int(vP.z+.5); float h = vP.y, h1 = fract(h*7.13+.11), h2 = fract(h*13.7+.37), h3 = fract(h*29.3+.71), px = max(length(dFdx(vRel)),length(dFdy(vRel))); vec3 o = vOPos; s.rough = .85; s.sheen = .4; float fold = vnoise(vec2(o.x*34.+o.z*22., o.y*5.)+h*40.);
  if (part == 0) { float i = floor(h1*12.); vec3 c = i < 3. ? vec3(.84,.82,.76) : i < 4. ? vec3(.035,.085,.27) : i < 5. ? vec3(.34,.52,.66) : i < 6. ? vec3(.86,.40,.46) : i < 7. ? vec3(.88,.60,.12) : i < 8. ? vec3(.72,.075,.05) : i < 9. ? vec3(.30,.58,.44) : i < 10. ? vec3(.90,.66,.58) : i < 11. ? vec3(.44,.22,.50) : vec3(.82,.74,.50), e = luma(c) > .3 ? (h2 < .4 ? vec3(.06,.12,.28) : h2 < .7 ? vec3(.72,.08,.12) : vec3(.86,.30,.42)) : vec3(.84,.82,.76);
    if (dress == 1) { c = h2 < .75 ? vec3(.020,.055,.20) : vec3(.60,.055,.04); e = vec3(.76,.74,.68); } else if (dress == 2) { c = mix(vec3(.74,.30,.38), vec3(.10,.30,.58), step(.5,h1)); e = vec3(.80,.77,.70); }
    vec2 q = vec2(vUv.x, vUv.y); float f = 0., aa = px*14.; vec2 g = fract(q*14.+vec2(0.,0.)); if (dress == 1) f = step(.52,fract(q.x*5.))*step(o.y,.62)*step(.50,o.y); else if (h3 < .35) f = smoothstep(.30+aa,.30-aa,length(g-.5)); else if (h3 < .6) f = smoothstep(.20+aa,.20-aa,abs(fract(q.x*12.)-.5)); else if (h3 < .8) { vec2 k = fract(q*vec2(7.,7.))-.5; f = smoothstep(.10+aa*.5,.10-aa*.5,abs(length(k)-.30)); } f *= saturate(1.6-px*30.);
    s.albedo = mix(c, e, f*.75)*(.82+.30*fold); if (o.z < 0. && o.y > 1.15) { float w = (1.44-o.y)*.30; if (abs(abs(o.x+.02*(1.44-o.y))-w) < .014) s.albedo = mix(e, vec3(.80,.78,.72), .6); else if (abs(o.x) < w && o.y > 1.31) s.albedo = vec3(.62,.38,.27); } s.trans = .25; s.transCol = s.albedo; }
  else if (part == 1) { float i = floor(h2*6.); vec3 c = i < 1. ? vec3(.66,.07,.05) : i < 2. ? vec3(.78,.50,.08) : i < 3. ? vec3(.03,.07,.20) : i < 4. ? vec3(.22,.40,.18) : i < 5. ? vec3(.74,.30,.40) : vec3(.74,.70,.62); s.albedo = (dress == 1 ? vec3(.74,.70,.62) : c)*(.85+.2*fold); }
  else if (part == 2) { s.albedo = mix(vec3(.62,.38,.265), vec3(.46,.26,.16), h2); s.rough = .52; s.sheen = 0.; if (o.y > 1.44 && o.z < -.03) { vec2 e = vec2(abs(o.x)-.030, o.y-1.565); s.albedo = mix(s.albedo, vec3(.03,.018,.014), smoothstep(.0135,.0085,length(e*vec2(1.,2.1)))*.9); } }
  else if (part == 3) { s.albedo = h3 > .9 ? vec3(.42) : mix(vec3(.010,.008,.008), vec3(.045,.026,.016), h2*h2); s.rough = .42; s.sheen = .1; }
  else if (part == 4) { float r = length(vUv); vec3 c = h3 < .35 ? vec3(.74,.08,.05) : h3 < .6 ? vec3(.05,.20,.52) : h3 < .8 ? vec3(.80,.56,.12) : vec3(.10,.38,.24); s.albedo = h2 < .5 ? mix(c, vec3(.82,.80,.73), smoothstep(.46,.40,r)) : mix(vec3(.82,.80,.73), c, smoothstep(.62,.56,r)); s.rough = .6; s.sheen = 0.; s.trans = .6; s.transCol = s.albedo; }
  else if (part == 5) { s.albedo = vec3(.66,.50,.24)*(.75+.4*fold); s.trans = .2; s.transCol = vec3(.6,.42,.18); }
  else if (part == 6) { s.albedo = dress == 1 ? vec3(.70,.67,.60) : o.y > .07 ? vec3(.52,.32,.22) : vec3(.10,.06,.035); }
  else if (part == 7) { s.albedo = vec3(.62,.46,.27); s.sheen = 0.; }
  else { s.albedo = h3 < .5 ? vec3(.80,.78,.72) : vec3(.66,.07,.05); }
  s.ao *= .72+.28*smoothstep(0.,.6,o.y);`;
export const folkMaterial = ctx => ctx.mats.matsuriFolk ||= ctx.mats.make({ name: 'folk', defines: { INST_DATA: 1, SURF_LITE: 1 }, uniforms: { uBeat }, vertexPars: PARS, vertexDeform: MOVE, fragmentPars: 'flat in vec4 vP;', surf: LOOK });

// --- the pool: three draw calls for all of them (near model, far model, shadows), refilled every frame from the chunks that are switched on. Same idea as the pools of the life kit --------------
//   folk(ctx, chunk, list, { offset })   offset: { x, y, z } added to all places, for things that move
const NEAR = 24, THIN = 165, FAR = 270,       // beyond THIN every second one is enough (five pixels high)
  SHADE = 62, GROUPS = []; let P = null;
export function folk(ctx, chunk, list, { offset = null, seed = 1 } = {}) { const r = makeRng(seed * 13 + 5), n = list.length, D = new Float32Array(n * 11); list.forEach(([x, y, z, yaw = 0, mode = STAND, o = {}], i) => { const h = o.scale ?? r.range(.92, 1.06), w = h * r.range(.97, 1.08), dress = o.dress ?? (r() < .2 ? 1 : 0), sd = o.seed ?? r(); D.set([x, y, z, Math.cos(yaw), Math.sin(yaw), w, h, mode, sd, dress, ((o.fan ?? (mode < 2 && r() < .55)) ? 1 : 0) | (o.hat ? 2 : 0) | ((o.band ?? (dress === 1 && r() < .7)) ? 4 : 0)], i * 11); }); GROUPS.push({ chunk, D, n, offset }); }
export function folkPool(ctx) { const mat = ctx.mats.matsuriFolk ||= ctx.mats.make({ name: 'folk', defines: { INST_DATA: 1, SURF_LITE: 1 }, uniforms: { uBeat }, vertexPars: PARS, vertexDeform: MOVE, fragmentPars: 'flat in vec4 vP;', surf: LOOK }), low = ctx.quality.name === 'low', p = (far, cap, o) => new Pool(ctx.scene, model(far), mat, cap, { data: true, ...o }); GROUPS.length = 0;
  P = { near: p(false, low ? 40 : 110, { passes: 'v', name: 'folk-near' }), far: p(true, 640, { passes: 'vm', lateCap: 110, name: 'folk-far' }), shade: p(true, 240, { passes: 's', name: 'folk-shade' }), reach: low ? 15 : NEAR }; return fill; }
function fill(ctx, t) { beat(ctx, t); const { near, far, shade, reach } = P, cam = ctx.camera, e = cam.projectionMatrix.elements, q = cam.matrixWorld.elements, l = Math.hypot(q[8], q[10]) || 1, fx = -q[8] / l, fz = -q[10] / l, tan = 1.25 / e[0]; near.begin(); far.begin(); shade.begin();
  for (let g = 0; g < GROUPS.length; g++) { const G = GROUPS[g], c = G.chunk; if (!c.on) continue; const D = G.D, o = G.offset, ox = o ? o.x : 0, oy = o ? o.y : 0, oz = c.z + (o ? o.z : 0);
    for (let i = 0, j = 0; i < G.n; i++, j += 11) { const x = D[j] + ox, z = D[j + 2] + oz, dx = x - cam.position.x, dz = z - cam.position.z, f = dx * fx + dz * fz, s = Math.abs(dz * fx - dx * fz), seen = f > -1 && s < f * tan + 3 && f < (i & 1 ? THIN : FAR), sh = f > -14 && f < SHADE; if (!seen && !sh) continue;
      A[0] = x; A[1] = D[j + 1] + oy; A[2] = z; A[3] = D[j + 3]; A[4] = D[j + 4]; A[5] = A[7] = D[j + 5]; A[6] = D[j + 6]; A[8] = A[18] = A[19] = 0; A[12] = D[j + 7]; A[13] = D[j + 8]; A[14] = D[j + 9]; A[15] = D[j + 10]; if (seen) { if (dx * dx + dz * dz < reach * reach && near.put()) far.late(); else far.put(); } if (sh) shade.put(); } }
  near.end(); far.end(); shade.end(); }
// n people in a strip, in families and little groups of two to five who stand close together. face: the direction they look at (yaw), spread around it
export function crowd(list, { x0, x1, y = 1.6, z0, z1, n, seed = 1, face = 0, spread = .8, near = .5, mode = STAND, o = {} }) { const r = makeRng(seed * 71 + 9), P = []; let gx = 0, gz = 0, gf = 0, left = 0;
  for (let i = 0; i < n; i++) { if (left-- <= 0) { gx = r.range(x0, x1); gz = r.range(z0, z1); gf = (typeof face === 'function' ? face(gx, gz) : face) + (r() - .5) * 1.4 * spread; left = r() < .22 ? 0 : 1 + (r() * 4 | 0); } let x, z, ok = false; for (let t = 0; t < 9 && !ok; t++) { const q = .35 + t * .12; x = Math.min(x1, Math.max(x0, gx + (r() - .5) * 2 * q * 1.2)); z = Math.min(z1, Math.max(z0, gz + (r() - .5) * 2 * q * 1.8)); ok = !P.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < near * near); } if (!ok) continue; P.push([x, z]); list.push([x, y, z, gf + (r() - .5) * .9 * spread, mode, { seed: r(), scale: r() < .15 ? r.range(.60, .75) : r.range(.92, 1.06), ...o }]); } return list; }
