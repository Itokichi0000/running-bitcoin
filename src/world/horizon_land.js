// ---------------------------------------------------------------------------
// LAND: the real ground behind the banks of the whole ring, from just behind the plots of the zones out to 1300 m, where the painted ranges of the band take over. Flat where the zones build (always a little below
// their own ground), then slowly rising; fields, rice terraces, snow, wet dark ground. On it belts of cheap trees and roofs or towers, so that a gap between two houses shows a place and not a plane.
// One chunk of land per 170 m (one draw call, a few hundred triangles), no shadows, not in the mirror. The gorge has land of its own (gorge_land.js).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { LOOP, YEAR } from '../config.js';
import { SURF } from '../gfx/surf_ids.js';
import { makeRng, smooth, lerp } from '../util.js';
import { noise2, hash } from './wa_core.js';
import { forest } from './horizon_trees.js';

const X = [26, 34, 46, 62, 84, 116, 160, 230, 340, 520, 820, 1300], LEN = 170;
// kind of land: 0 fields and gardens of the town in spring, 1 rice terraces, 2 forest floor, 3 snow, 4 wet dark ground of the city.   y: level near the plots, up: how high it rises 1300 m away, from: where it begins
const LAND = [ // S from, S to, kind, y, height far away, from |x|, roughness
  [0, 360, 0, .9, 46, 26, 1], [360, 680, 1, .9, 95, 26, 1.2], [680, 800, 2, .7, 95, 46, 1], [800, 1060, 2, .9, 120, 26, 1.3], [1500, 1800, 3, .8, 90, 46, 1.4], [1800, YEAR, 4, .8, 26, 26, .3]];
const landAt = S => LAND.find(l => S >= l[0] && S < l[1]);
export function landY(d, S, x) { // blended over 30 m at the borders, or the ground would have steps
  const at = s => { s = (s + LOOP) % LOOP; const l = landAt(s) || (s < 1280 ? LAND[3] : s < 1500 ? LAND[4] : s < 2400 ? LAND[5] : LAND[0]), far = smooth(90, 1300, x), mid = smooth(50, 170, x); return l[3] + l[6] * mid * 9 * (noise2(S * .011, x * .009, 81 + d) - .22) + l[4] * far * (.45 + 1.1 * noise2(S * .0042, x * .0025, 83 + d)) ; };
  const e = [-30, 0, 30].map(q => at(S + q)); return Math.max((e[0] + e[1] * 2 + e[2]) / 4, .4 + 0 * x); }

const SURFACE = /* glsl */`
  float S = mod(-vWPos.z,uLoop), dist = length(vRel), fp = max(length(gPx),length(gPy)); vec2 p = vWPos.xz; vec3 w = vK; // fields, snow, city (the rest is forest floor)
  float n1 = vnoise(p*.021), n2 = vnoise(p*.13+7.), n3 = vnoise(p*1.1), n4 = vnoise(p*4.7), fine = (1.-smoothstep(.1,.6,fp)); vec3 c = mix(vec3(.050,.075,.026), vec3(.10,.10,.045), n2)*(.7+.6*n3); s.rough = .92;
  // fields: plots of 26 x 14 m between earth walls, each with its own crop; on a slope they become terraces that follow the height
  vec2 q = vec2(p.y+6.*vnoise(p*.012)*4., mix(p.x, sign(p.x)*vWPos.y*9., smoothstep(3.,10.,vWPos.y))+8.*vnoise(p*.02+9.)); vec2 cell = vec2(26.,13.), id = floor(q/cell), f = (fract(q/cell)-.5)*cell; float h = hash12(id+3.), e = min(cell.x*.5-abs(f.x),cell.y*.5-abs(f.y)), wall = 1.-smoothstep(.35,.75+fp,e);
  float rice = step(362.,S)*step(S,900.); vec3 crop = rice > .5 ? mix(vec3(.105,.235,.035), vec3(.20,.30,.055), h) : (h < .3 ? vec3(.40,.34,.035) : h < .55 ? vec3(.13,.21,.050) : h < .75 ? vec3(.115,.075,.050) : vec3(.17,.20,.075)); crop *= .72+.5*mix(.5,sin(f.y*6.283/.45)*.5+.5,fine*.8)*(.6+.8*n4); crop = mix(crop, vec3(.13,.145,.055)*(.7+.6*n3), wall);
  c = mix(c, crop, w.x); if (w.x > .4 && rice > .5 && wall < .5 && h > .55) { s.rough = .22; c *= .55; }                                                        // some paddies stand under water
  vec3 sn = vec3(.70,.74,.82)*(.86+.18*n2+.05*n3); c = mix(c, sn, w.y); s.rough = mix(s.rough,.78,w.y); vec3 ci = mix(vec3(.020,.021,.025), vec3(.045,.042,.042), n2)*(.7+.6*n3); c = mix(c, ci, w.z); s.rough = mix(s.rough, mix(.25,.7,n2), w.z);
  // the city: streets of light seen from above, a grid of small warm points
  vec2 g = p/vec2(11.,7.); vec2 gi = floor(g), gf = fract(g)-.5; float lamp = step(.80,hash12(gi))*(1.-smoothstep(.02,.16+fp*.08,length(gf))); s.emissive = w.z*uNight*(lamp*mix(vec3(9.,4.6,1.6),vec3(2.6,5.,8.),step(.8,hash12(gi+9.)))+vec3(.030,.020,.022)*n1)*smoothstep(30.,80.,abs(p.x))*(1.-smoothstep(.6,1.4,fp));
  s.albedo = c; s.N = normalize(Ng+vec3(n3-.5,0.,n4-.5)*.5*fine); s.ao = 1.; s.specOcc = .6;
`;
export function land(ctx) {
  const { world, mats, quality } = ctx, mat = mats.make({ name: 'horizon-land', defines: { SURF_LITE: 1 }, vertexPars: 'out vec3 vK;', vertexDeform: 'vK = aMat.yzw/255.;', fragmentPars: 'in vec3 vK;', surf: SURFACE }), low = quality.lean;
  const strip = (S0, S1) => { const g = new GeoBuilder(), n = Math.max(2, Math.round((S1 - S0) / 17));
    for (const d of [-1, 1]) { const id = []; for (let i = 0; i <= n; i++) { const S = lerp(S0, S1, i / n), l = landAt(Math.min(S, S1 - .1)) || LAND[0], k = [0, 0, 0]; if (l[2] < 2) k[0] = 1; if (l[2] === 3) k[1] = 1; if (l[2] === 4) k[2] = 1; g.surf(0); g._rgb = [255, 255, 255]; g._em = k[0] * 255; g._ro = k[1] * 255; g._seed = k[2] * 255; const x0 = l[5];
        id.push(X.map((x, j) => { const q = j ? Math.max(x, x0 + j) : x0, y = j ? landY(d, S, q) : l[3] - 2.5, e = 4 + q * .05, nx = -(landY(d, S, q + e) - landY(d, S, q - e)) / (2 * e) * d, nz = (landY(d, S + e, q) - landY(d, S - e, q)) / (2 * e); return g.v(d * q, y, -(S - S0), nx, 1, nz, S, q); })); }
      for (let i = 0; i < n; i++) for (let j = 0; j < X.length - 1; j++) { const a = id[i][j], b = id[i + 1][j], c = id[i + 1][j + 1], e = id[i][j + 1]; d > 0 ? g.tri(a, e, c).tri(a, c, b) : g.tri(a, c, e).tri(a, b, c); } }
    const m = finishMesh(new THREE.Mesh(g.geometry(), mat), { cast: false, name: 'horizon-land' }); m.userData.noMirror = true; return m; };
  for (const [A, B, kind, , , from] of LAND) for (let S0 = A; S0 < B - 1; ) { const S1 = B - S0 < LEN * 1.5 ? B : S0 + LEN, o = new THREE.Group(), r = makeRng(S0 + 11); o.add(strip(S0, S1));
    const put = (kind_, n, x0, x1, h0, h1, o2 = {}) => { const list = []; for (let i = 0, t = 0; i < n && t < n * 6; t++) { const d = r() < .5 ? -1 : 1, S = r.range(S0, S1), x = x0 + (x1 - x0) * Math.pow(r(), o2.pow ?? 1.4); if (noise2(S * .021 + 5, x * .017 + d * 3, 87) < (o2.min ?? .42)) continue; list.push([d * x, landY(d, S, x), -(S - S0), r.range(h0, h1)]); i++; } forest(ctx, o, { kind: kind_, list, lod: o2.lod ?? (kind_ === 'cedar' ? 2 : 1), seed: S0 + n, hue: o2.hue, snow: o2.snow ?? 0 }); }, q = low ? .4 : 1;
    if (kind === 0) { put('green', 60 * q, 130, 300, 6, 13); put('cedar', 40 * q, 130, 420, 10, 20, { min: .55 }); }
    if (kind === 1) { put('green', 150 * q, 46, 420, 7, 14); put('cedar', 90 * q, 60, 500, 12, 24, { min: .55 }); }
    if (kind === 2) { put('cedar', 260 * q, from + 14, 420, 14, 28, { min: .3 }); put('green', 90 * q, from + 10, 260, 8, 14); }
    if (kind === 3) { put('cedar', 220 * q, 58, 460, 11, 25, { snow: .85, min: .4 }); }
    world.add({ s0: S0, s1: S1, object: o, name: 'horizon-land', behind: 60, far: 1500 }); S0 = S1; }
  void SURF; void hash; return { material: mat, y: landY };
}
