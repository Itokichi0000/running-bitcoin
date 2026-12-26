// ---------------------------------------------------------------------------
// WATERFALLS, for cliffs, weirs, mill races and the edge of the aqueduct.
//
//   const group = ctx.canal.fall({ x, y0, y1, z, w, yaw = 0, s0, out = .9, lip = .8, split = .35, body = 1, tint = '#fff', mist = 1, foam = false, seed = 1, lod = 0 })
//     x, z    middle of the lip, local coordinates of the object you add the group to (chunk: z = -(S - s0))      w   width in m
//     y0, y1  bottom and top (m above the canal; the river of the gorge lies at about -40)
//     yaw     degrees: 0 falls towards the viewer (+z), 90 towards +x, -90 towards -x
//     s0      S of your chunk's start: needed only for the cloud of spray at the bottom (mist: its strength, 0 = none)
//     out     how far the sheet is thrown forward over 10 m of fall     lip   length of the smooth sheet that slides over the edge
//     split   0 = one closed curtain, 1 = many single strands          body  opacity: .4 a veil, 1 white water
//     foam    true: paints the churned water into the canal where it lands (only when it falls into the canal, y0 near 0, and s0 is given)
//   Returns a THREE.Group with one mesh (about 300 triangles, one shared material and program). It is ordinary opaque geometry with a dithered edge: it is mirrored, stands in the air, gets sun and shadow.
//   The pattern speeds up on its way down as real water does (time of fall instead of height), long falls tear into arrows and end in spray.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { waterHalf } from '../config.js';
import { DEG, makeRng } from '../util.js';

// where the aqueduct runs over: side (-1 left, 1 right), from S to S. The sheets are built here; the builder of the aqueduct leaves the sill low (top at y <= -.02) and the railing open or on posts there
export const SPILLS = [{ side: 1, S0: 1122, S1: 1140 }, { side: -1, S0: 1186, S1: 1206 }, { side: 1, S0: 1262, S1: 1276 }, { side: -1, S0: 1318, S1: 1344 }, { side: 1, S0: 1392, S1: 1412 }, { side: -1, S0: 1454, S1: 1470 }];

const SURF_FALL = /* glsl */`
  // vUv: metres across, metres fallen (negative on the lip). vCol: tint. vMat.w free, vSeed random. aMat rough channel = split, emissive channel = body, ao = thinning towards the bottom
  float split = vMat.z/255., bodyK = vMat.y/255., v = vUv.y, fall = max(v,0.), tau = sqrt(2.*fall/9.8)+min(v,0.)*.55, u = vUv.x+vSeed*37., te = tau-uTime; float px = max(length(vec2(dFdx(vUv.x),dFdy(vUv.x))),.0005), py = max(length(vec2(dFdx(tau),dFdy(tau))),.0005);
  float deep = smoothstep(2.5,14.,fall), sway = (textureLod(uFoam, vec2(u*.07,te*.21), 1.).b-.5)*(.10+.05*min(fall,12.));
  // tongues: where the lip lets more water through one hangs. They wander as they fall (bent by a slow noise in the time of the fall), so they run together, part again and leave the rock bare between them, wider and softer the deeper it falls, until they are one torn veil. Rulers standing side by side were a bead curtain.
  // What falls are the threads in them, finer and finer, and clouds of drops
  float slow = uTime*.045, go = min(tau*1.3,1.), wide = u+sway+((textureLod(uFoam, vec2(u*.045+vSeed,tau*.16-slow), 0.).b-.5)*3.4+(textureLod(uFoam, vec2(u*.19+.3,tau*.40-slow*2.), 0.).a-.5)*1.5)*go;
  float st = textureLod(uFoam, vec2(wide*.115,.41+vSeed+tau*.12-slow*.7), 0.).b*.50+textureLod(uFoam, vec2(wide*.43,.77+vSeed+tau*.27-slow*1.6), 0.).a*.34+textureLod(uFoam, vec2(wide*1.37,.13+vSeed+tau*.45-slow*3.), 1.).b*.16, hw = mix(.07,.20,deep), stream = smoothstep(.54-hw,.54+hw,(st-.5)*1.45+.5+(1.-split)*.12+.05*deep);
  float low = fall > .05 ? (1.-vFall.z)*fall/max(vFall.z,.003) : 9., crash = 1.-smoothstep(.15,1.3,low), lipF = smoothstep(-.35,.05,v)*(1.-smoothstep(.1,1.0,v));      // low: metres left to the ledge it falls on. It breaks white where it goes over the edge and where it lands
  float a = textureGrad(uFoam, vec2(wide*.52,te*.26), vec2(px*.52,0.), vec2(0.,py*.26)).b, b = textureGrad(uFoam, vec2(wide*1.35+.3,te*.52), vec2(px*1.35,0.), vec2(0.,py*.52)).a, c = textureGrad(uFoam, vec2(wide*3.6+.7,te*1.05), vec2(px*3.6,0.), vec2(0.,py*1.05)).b, d = textureGrad(uFoam, vec2(wide*.23+.1,te*1.15), vec2(px*.23,0.), vec2(0.,py*1.15)).b;
  float th = a*.38+b*.32+c*.30, white = smoothstep(-.4,1.6,v), thr = smoothstep(.34,.68,th), puffs = smoothstep(.30,.70,d*.55+a*.45);
  float dens = saturate(stream*(.06+1.02*thr)*mix(1.,.30+.95*puffs,.35+.65*deep)+.14*deep*puffs*thr+.03+(crash*.55+lipF*.30)*smoothstep(.30,.62,b*.55+c*.45)*(.35+.65*stream));                                    // 0..1: how much water one looks through
  float ed = min(vFall.x,1.-vFall.x)*vFall.y, soft = min(.45+.11*fall,.46*vFall.y), edge = smoothstep(.02,1.,ed/soft+(b-.5)*1.4+(d-.5)*1.2+(st-.5)*1.6);      // the rim frays out into drops, wider the deeper it has fallen
  float al = saturate(dens*(.70+1.05*bodyK))*edge*(1.-.60*smoothstep(.66,1.,vFall.z)*deep)*smoothstep(-.30,.35,low+(a-.5)*1.5+(st-.5)*2.2-.05); al = mix(edge*(.45+.4*thr), al, white);
  float dn = ign(gl_FragCoord.xy+mod(uFrame,16.)*5.588238); if (al < dn*.96+.02) discard;
  vec3 up = vec3(0.,1.,0.); s.N = normalize(Ng+vec3((b-.5)*1.3,(c-.45)*.7+.12,(a-.5)*.8)*.8); if (dot(s.N,V) < 0.) s.N = normalize(s.N-V*dot(s.N,V)*1.1);
  // white because the light wanders about between the drops: sun and sky come out on every side, shadows that fall on it have no edge. Brightness follows the amount of water, so the threads stand out in the shade as well
  float foam = saturate(.10+1.15*dens)*white; vec3 w = mix(vec3(.07,.10,.11), vec3(.80,.86,.89), foam)*mix(.30,1.10,thr*.55+.45*smoothstep(.28,.80,c*.6+puffs*.4))*vCol.rgb; ZoneInfo zi = zoneAt(vWPos.z); float mu = saturate(dot(-V,uSunDir)), sl = 0.;
  { float r1 = dn*6.2832, r2 = fract(dn*7.31)*1.1+.25; vec3 j = vec3(cos(r1),sin(r1*1.7),sin(r1))*r2; sl = (shadow1(vWPos+uSunDir*.6+j)+shadow1(vWPos+uSunDir*.6-j.zxy)+shadow1(vWPos+uSunDir*.6+j.yzx))/3.; }
  s.albedo = w*.40; s.rough = mix(.16,.60,white); s.f0 = .02; s.trans = 0.; s.ao = vCol.a*mix(.7,1.,dens); s.specOcc = .5;
  vec3 ev = envDiff(normalize(vec3(V.x,.8,V.z)),zi)*.55+envDiff(normalize(vec3(-V.x,.3,-V.z)),zi)*.35; ev = mix(vec3(luma(ev)), ev, .42);      // foam takes the light from everywhere at once: under a blue sky it is grey-white, never blue paint
  s.emissive = w*white*(ev*(.6+.4*vCol.a)+uSunColor*sl*(.055+.13*mu*mu*mu*mu));
  gVel = vec3(0.,-min(sqrt(19.6*fall+.5),16.),0.)*uDt*step(0.,v)*.22;      // the eye follows the falling water a little, full motion blur would comb it into a curtain
`;
const FALL_PARS = /* glsl */`uniform sampler2D uFoam; in vec3 vFall; vec3 gVel = vec3(0.);
#define vVel gVel
`;
export function makeFalls(ctx, w, mist) {
  const { mats, world } = ctx, mat = mats.make({ name: 'waterfall', side: THREE.DoubleSide, uniforms: { uFoam: w.uFoam }, vertexPars: 'in vec3 aFall; out vec3 vFall;', vertexDeform: 'vFall = aFall;', fragmentPars: FALL_PARS, surf: SURF_FALL });
  // aFall: across 0..1, width in m, height 0 top .. 1 bottom
  function fall({ x = 0, y0 = 0, y1 = 10, z = 0, w: W = 3, yaw = 0, s0, out = .9, lip = .8, split = .35, body = 1, tint = '#fff', mist: mk = 1, foam = false, seed = 1, lod = 0 } = {}) {
    if (y0 > y1) [y0, y1] = [y1, y0]; const h = y1 - y0, nv = Math.max(4, Math.min(lod ? 6 : 16, Math.round(h / 1.6))), nu = lod ? 2 : Math.max(3, Math.min(10, Math.round(W / 1.2))), g = new GeoBuilder(), rng = makeRng(seed * 31 + 7), rows = [[-lip, 0, -lip]], F = [];
    for (let i = 0; i <= nv; i++) { const t = i / nv, f = h * t * t * (1.6 - .6 * t); rows.push([f, -f, out * Math.sqrt(f / 10) * 1.0]); } g.surf(0).tint(tint).emit(0).seed(seed * 29 % 256); g._em = Math.round(255 * Math.min(1, body)); g._ro = Math.round(255 * Math.min(1, split));
    g.push().translate(x, y1, z).rotateY(yaw * DEG); const bulge = i => .12 * Math.sin(i * 2.1 + seed) + .05 * rng.range(-1, 1), B = Array.from({ length: nu + 1 }, (_, i) => bulge(i));
    // high falls get a second sheet half a metre behind the first with other streams in it: one looks through the veils of the front one into depth
    for (const back of h > 7 && !lod ? [1, 0] : [0]) { g.seed((seed * 29 + back * 101) % 256); for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < nu; i++) { const [fa, ya, za] = rows[j], [fb, yb, zb] = rows[j + 1], u0 = i / nu, u1 = (i + 1) / nu, X = k => (k - .5) * W, sp = f => 1.12 + .30 * Math.min(1, Math.max(0, f) / 14), bz = (f, k) => (B[back ? nu - k : k] - back * .5) * Math.min(1, Math.max(0, f)) * (1 + f * .06);
        g.quad([X(u0) * sp(fb), yb, zb + bz(fb, i)], [X(u1) * sp(fb), yb, zb + bz(fb, i + 1)], [X(u1) * sp(fa), ya, za + bz(fa, i + 1)], [X(u0) * sp(fa), ya, za + bz(fa, i)], { uv: [X(u0), fb, X(u1), fa] }); for (const [q, f] of [[u0, fb], [u1, fb], [u1, fa], [u0, fa]]) F.push(q, W, Math.max(0, f) / Math.max(h, .1)); } }
    g.pop(); const geo = g.geometry(); geo.setAttribute('aFall', new THREE.BufferAttribute(new Float32Array(F), 3)); const m = new THREE.Mesh(geo, mat); m.name = 'waterfall'; m.matrixAutoUpdate = false; m.updateMatrix(); const grp = new THREE.Group(); grp.add(m); grp.name = 'fall';
    if (s0 !== undefined) { const c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG), o = out * Math.sqrt(h / 10), X = x + s * o, S = s0 - (z + c * o); if (mk > 0) { const n = Math.max(1, Math.round(W / 4)); for (let i = 0; i < n; i++) { const k = (i + .5) / n - .5; mist.add([{ x: X + c * k * W, y: y0 + W * .12 + .6, S: S + s * k * W, w: 2.0 + W * .50 / n + h * .05, h: 1.4 + W * .24 / n + h * .06, a: .24 * mk, kind: 1 }, { x: X + c * k * W, y: y0 + W * .3 + 1.5 + h * .06, S: S + s * k * W, w: 3.5 + W * .7 / n + h * .09, h: 2.6 + W * .4 / n + h * .09, a: .13 * mk, kind: 1 }]); } mist.add([{ x: X + s * 1.5, y: y0 + W * .35 + h * .16, S: S - c * 1.5, w: W * .7 + h * .20, h: W * .4 + h * .20, a: .07 * mk, kind: 1 }]); }
      if (foam) { ctx.canal.paint([{ x: X, S, r: W * .62 + .8, foam: .6, rough: .9 }, { x: X, S, r: W + 3, foam: .22, rough: .5 }]); } }
    return grp;
  }
  // the canal runs over the edge of its wooden trough
  for (const { side, S0, S1 } of SPILLS) { const L = S1 - S0, W = waterHalf(S0), o = new THREE.Group(); o.add(fall({ x: side * (W + .22), y1: .0, y0: -34, z: -L / 2, w: L, yaw: side * 90, out: 1.5, lip: .75, split: .8, body: .72, seed: S0 % 50, s0: S0, mist: 0 })); world.add({ s0: S0, s1: S1, object: o, name: 'spill' });
    ctx.canal.paint(Array.from({ length: Math.ceil(L / 1.2) }, (_, i) => ({ x: side * (W - .1), S: S0 + .6 + i * 1.2, r: 1.5, foam: .34, rough: .35 }))); mist.add(Array.from({ length: Math.ceil(L / 6) }, (_, i) => ({ x: side * (W + 2.6), y: -3.4, S: S0 + 3 + i * 6, w: 4, h: 2.4, a: .10, kind: 1 })));
    const r = makeRng(S0); mist.add(Array.from({ length: Math.ceil(L / 2.4) }, () => { const k = r(); return ({ x: side * (W + 1.6 + k * 3.2 + r.range(-1, 1)), y: -5 - k * 26, S: S0 + r() * L, w: r.range(3, 6) + k * 3, h: r.range(4, 8) + k * 3, a: r.range(.05, .11) + .06 * k, kind: 1 }); })); }
  return { fall, material: mat };
}
