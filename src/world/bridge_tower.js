// Masonry of the LIGHTNING BRIDGE: pale blue-grey ashlar material, the two gothic towers and the copper-roofed anchor houses.
// Tower: one tall pointed arch over all five tracks, a small arch over each promenade, twin lancets with sky behind them above.
import { GeoBuilder } from '../gfx/geo.js';
import { beam, band, soffit, pointedArch, quadX } from './track_util.js';

export const TD = 9, ARCH = { w: 12.6, spring: 9.4, rise: 14.4 };                  // tower depth, central opening
const SK = { skip: '-y-z' }, WX = 19.4, UX = 18.5, STR = 26.2, CROWN = 40.6;         // half widths of the two stages, string course, start of the crown

// Library relief, own colour: vertex colour IS the stone colour (the library's sandy hue is divided out). Clean ashlar, courses 0.78 m,
// block-to-block tone, rain streaks under ledges, damp foot. uv in metres, v up.
export function stoneMaterial(ctx) {
  return ctx.mats.make({ name: 'bridge-stone', surf: /* glsl */`
    int id=int(vMat.x+.5); float em=vMat.y/255.; em=em*em*60.;
    if (id==5||id==9){
      vec2 u=vUv/1.3; surfLib(s, id, u, id==9?.9:1.25); float l=luma(s.albedo)/(id==9?.215:.36);
      float row=floor(u.y/2.4*4.), px=max(fwidth(u.x),fwidth(u.y)); vec2 blk=vec2(floor(u.x/2.4*2.+.5*mod(row,2.)),row); float fade=1.-smoothstep(.25,.9,px);
      float h=hash12(blk+vSeed*91.), h2=hash12(blk*1.7+11.); vec3 tone=mix(vec3(1.),mix(vec3(.80,.83,.87),vec3(1.13,1.10,1.05),h)*mix(.93,1.05,h2),fade*(id==9?.8:.62));
      float streak=vnoise(vec2(vUv.x*1.7,vWPos.y*.07+3.))*.6+vnoise(vec2(vUv.x*5.1,vWPos.y*.16))*.4, big=vnoise(vUv*.13+vSeed*40.);
      s.albedo=vCol.rgb*mix(1.,clamp(l,.25,1.5),.8)*tone*(.80+.26*big)*mix(1.,.72,smoothstep(.52,.80,streak)*.8);
      s.albedo*=mix(vec3(.70,.76,.74),vec3(1.),smoothstep(-7.,3.,vWPos.y));
      { float soot=1.-smoothstep(-2.,25.,vWPos.y+7.*(big-.5)); s.albedo*=mix(vec3(1.),vec3(.44,.42,.41),soot); s.ao*=1.-.45*soot; }               // a century of brake dust and engine smoke: dark at the tracks, clean stone above
      s.rough=clamp(s.rough+(vMat.z-128.)/128.,.3,1.); s.f0=.03; s.emissive=vCol.rgb*em;
    } else if (id==21){                                               // lattice steel: grey-teal paint, soot low down and in the lee of the joints, rust weeping out of rivet lines and lower edges
      surfLib(s,id,vUv,1.); vec2 q=vec2(vOPos.z+vOPos.x*.7,vOPos.y); float n=vnoise(q*vec2(.62,.9)+vSeed*31.), n2=vnoise(q*vec2(3.7,1.1)+7.), n3=vnoise(q*vec2(9.,6.5)+3.), low=1.-smoothstep(-.4,1.9,vWPos.y), up=smoothstep(.5,.95,Ng.y);
      float joint=1.-smoothstep(.12,.75,abs(fract(vOPos.z/3.+.5)-.5)*3.); joint*=1.-smoothstep(3.4,4.2,vWPos.y);
      s.albedo=mix(vec3(luma(s.albedo)),s.albedo,.45)*vCol.rgb*(.80+.34*n);
      float rust=smoothstep(.60,.84,n2*.42+n*.26+n3*.18+joint*.14+low*.10); s.albedo=mix(s.albedo,mix(vec3(.085,.050,.034),vec3(.19,.098,.052),n3),rust*.5);
      float soot=saturate(low*.62+joint*.22+up*.30*(1.-low)+.35*smoothstep(.45,.8,1.-n)); s.albedo*=mix(vec3(1.),vec3(.46,.44,.43),soot); s.ao*=1.-.35*low;
      s.rough=clamp(s.rough+(vMat.z-128.)/128.+.14+.25*rust+.12*soot,.3,1.); s.f0=mix(.04,.025,soot);
      s.N=normalize(s.N-uSunDir*(max(dot(s.N,uSunDir),0.)*.62)); s.emissive=vCol.rgb*em;                                                        // old paint is chalky: the low sun through the lattice lies on it as a glow, not as white patches
    } else if (id<40){ surfLib(s,id,vUv,1.); s.albedo*=vCol.rgb; s.rough=clamp(s.rough+(vMat.z-128.)/128.,.04,1.); s.emissive=vCol.rgb*em; }
    else specialSurf(s,id,V,Ng,em);` });
}
const A0 = '#8d8b86', A1 = '#979590', T1 = '#aeaba3', T2 = '#a19e97';                 // wall, light wall, trim, second trim

export function tower(SURF) {
  const g = new GeoBuilder(), D = -TD, S9 = SURF.GRANITE_BLOCK, S5 = SURF.LIMESTONE;
  const wall = (x0, y0, z0, x1, y1, z1, c = A0, o = SK) => g.set(S5, c).box(x0, y0, z0, x1, y1, z1, o), trim = (x0, y0, z0, x1, y1, z1, c = T1, o = { skip: '-z' }) => g.set(S5, c, { rough: -.05 }).box(x0, y0, z0, x1, y1, z1, o);
  const AC = (off = 0, n = 20) => pointedArch(0, ARCH.w, -2, ARCH.spring, ARCH.rise, n, off), AP = (s, off = 0) => pointedArch(s * 15.2, 1.25, -.36, 5.3, 2.3, 8, off), AW = (s, off = 0) => pointedArch(s * 2.75, 1.5, 29.4, 33.6, 2.9, 9, off);
  // front slab with all openings
  const out = [[-WX, -2], [WX, -2], [WX, STR], [UX, STR], [UX, CROWN + 1], [-UX, CROWN + 1], [-UX, STR], [-WX, STR]], holes = [AC(), AP(1), AP(-1), AW(1), AW(-1)];
  g.set(S5, A0); g.shape(out, holes, 0, 1); for (const s of [-1, 1]) { quadX(g, s * WX, -2, STR, 0, D, s); quadX(g, s * UX, STR, CROWN + 1, 0, D, s); g.quad([s > 0 ? UX : -WX, STR, 0], [s > 0 ? WX : -UX, STR, 0], [s > 0 ? WX : -UX, STR, D], [s > 0 ? UX : -WX, STR, D]); }
  // reveals: the passage walls carry two broad transverse ribs, a plinth and a springing course, so the wall beside the track is never flat
  g.set(S5, A1, { ao: .92 }); soffit(g, AC(), 0, D, { segs: 2 }); for (const s of [-1, 1]) { g.set(S5, A0, { ao: .7 }); soffit(g, AP(s), 0, D); soffit(g, AW(s), 0, D, { ao: null }); }
  for (const z of [-.9, -7.0]) { const a = AC(-.34); g.set(S5, T2); soffit(g, a, z, z - 1.2); band(g, a, AC(), z, 1, 1, .7); g.ao(.8); band(g, a, AC(), z - 1.2, -1); }
  for (const s of [-1, 1]) { const x = s * ARCH.w, q = (a, y0, y1, c) => trim(Math.min(x, x - s * a), y0, D - .1, Math.max(x, x - s * a), y1, .3, c, { skip: '-z' }); q(.3, -2, .9, T2); q(.2, .9, 1.25, T1); q(.5, ARCH.spring - .55, ARCH.spring - .15, T1); q(.36, ARCH.spring - .95, ARCH.spring - .55, T2);
    for (const z of [-3.3, -6.1]) { g.set(S5, T2); g.cyl([x - s * .1, 1.2, z], [x - s * .1, ARCH.spring - .9, z], .2, .2, 8, { caps: false }); }
    g.set(SURF.PAINTED_METAL, '#28323a').box(x - s * .1, 4.5, -4.85, x - s * .55, 4.62, -4.65); g.push().translate(x - s * .55, 3.75, -4.75); g.set(SURF.LIGHT, '#ffd9a0', { emit: 9 }); g.lathe([[.11, .1], [.17, .6]], 7); g.set(SURF.PAINTED_METAL, '#28323a'); g.lathe([[.02, -.08], [.13, .08]], 7); g.lathe([[.22, .59], [.1, .8], [.02, .92]], 7); g.pop(); }
  // archivolts: receding orders + hood mould, long keystones
  const orders = (f, k, zs) => { let o = 0; zs.forEach(([w, z, c], i) => { const A = f(o * k), B = f((o + w) * k); g.set(S5, c); band(g, A, B, z, 1, i ? 1 : .9, 1); soffit(g, A, z, 0); if (i === zs.length - 1 || zs[i + 1][1] < z) soffit(g, B, z, i === zs.length - 1 ? 0 : zs[i + 1][1], { flip: -1 }); o += w; }); };
  orders(AC, 1, [[.62, .24, A1], [.55, .46, T2], [.42, .78, T1]]); for (const s of [-1, 1]) { orders(r => AP(s, r), .55, [[.62, .16, A1], [.5, .34, T1]]); orders(r => AW(s, r), .5, [[.6, .16, A1], [.5, .36, T1]]); trim(s * 2.75 - 2.1, 28.95, 0, s * 2.75 + 2.1, 29.4, .5, T1, SK); }
  { const y = ARCH.spring + ARCH.rise; g.set(S5, T1); g.poly([[-.55, y - .5], [.55, y - .5], [.95, y + 2.05], [-.95, y + 2.05]], 1.05, 1); quadX(g, .75, y - .5, y + 2.05, 1.05, 0, 1); quadX(g, -.75, y - .5, y + 2.05, 1.05, 0, -1); }
  for (const s of [-1, 1]) {
    // tall recessed panel over the promenade arch, dark louvres in the shade of the reveal
    const P = (off = 0) => pointedArch(s * 15.2, 1.15, 10.6, 20.2, 2.1, 8, off); g.set(S5, '#8f9393', { ao: .72 }); g.shape(P(), [], .02, 1); g.set(S5, T2); band(g, P(), P(.42), .34, 1); soffit(g, P(), .34, 0); soffit(g, P(.42), .34, 0, { flip: -1 }); trim(s * 15.2 - 1.75, 10.2, 0, s * 15.2 + 1.75, 10.62, .5, T1, SK);
    // blind lancets of the upper stage
    for (const [x, w] of [[7.6, .72], [9.5, .72], [14.2, .85]]) { const L = (off = 0) => pointedArch(s * x, w, 29.4, 34, 1.7, 7, off); g.set(S5, '#868a8a', { ao: .66 }); g.shape(L(), [], .02, 1); g.set(S5, T2); band(g, L(), L(.3), .26, 1); soffit(g, L(), .26, 0); soffit(g, L(.3), .26, 0, { flip: -1 }); trim(s * x - w - .4, 29.05, 0, s * x + w + .4, 29.4, .4, T1, SK); }
    // buttresses with sloped set-offs: outer corner, and a slim one between arch and promenade
    const butt = (a, b, st) => { let y = -2; const x0 = s > 0 ? a : -b, x1 = s > 0 ? b : -a; for (const [y1, d] of st) { wall(x0, y, 0, x1, y1, d, A1); g.set(S5, T1); g.quad([x0 - .06, y1, d + .08], [x1 + .06, y1, d + .08], [x1 + .06, y1 + d * 1.15, .02], [x0 - .06, y1 + d * 1.15, .02]); g.box(x0 - .06, y1 - .26, 0, x1 + .06, y1, d + .08, SK); y = y1; } };
    butt(17.55, 19.5, [[10.2, 1.5], [22.6, 1.0]]); butt(17.0, 18.6, [[38.4, .6]]); butt(11.2, 12.5, [[38.4, .45]].map(([y, d]) => [y, d])); 
    // little stair windows
    for (const y of [4.2, 14, 18.4]) g.set(SURF.PLAIN, '#2c3138').box(s * 18.5 - .16, y, 0, s * 18.5 + .16, y + 1.5, y < 10 ? 1.515 : 1.015, SK);
  }
  // string courses + crown: corbel table, cornice, plain parapet with a coping
  const course = (y, w, d, h = .55) => { trim(-w - d, y, D - d, w + d, y + h * .6, d, T2); trim(-w - d * 1.6, y + h * .6, D - d * 1.6, w + d * 1.6, y + h, d * 1.6, T1); };
  course(STR - .3, WX, .32, .75); course(27.7, UX, .16, .4); course(38.6, UX, .2, .45); for (let x = -UX + .5; x < UX; x += 1.15) trim(x - .2, CROWN - .85, 0, x + .2, CROWN, .62, T2, SK);
  course(CROWN, UX, .55, 1.0); wall(-UX - .1, CROWN + 1, D, UX + .1, CROWN + 2.4, .1, A1, { skip: '-z-y' }); trim(-UX - .45, CROWN + 2.4, D - .4, UX + .45, CROWN + 2.85, .45); for (let x = -UX + 1.7; x < UX - 1; x += 2.36) trim(x - .16, CROWN + 1, .1, x + .16, CROWN + 2.4, .24, T2, SK);
  // copper saddle houses for the cables
  for (const s of [-1, 1]) { const a = s * 14.75; g.set(SURF.COPPER_PATINA, '#b9d2c8').box(a - 1.9, CROWN + 2.8, D * .5 - 1.6, a + 1.9, CROWN + 4.6, D * .5 + 1.6, SK); g.box(a - 2.1, CROWN + 4.6, D * .5 - 1.8, a + 2.1, CROWN + 4.85, D * .5 + 1.8, SK); }
  // roundel under the crown: gilded lightning bolt in a stone ring
  { const cy = 37.2 - .15, n = 28, C = r => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * 6.28319) * r, cy + Math.sin(i / n * 6.28319) * r]); g.set(S5, T1); band(g, C(.92), C(1.25), .42, 1); soffit(g, C(1.25), .42, 0, { flip: -1 }); g.set(SURF.PAINTED_METAL, '#22313f', { ao: .8 }); band(g, C(.02), C(.93), .1, 1); const k = .72; g.set(SURF.GOLD, '#ffd27a', { rough: -.05 }).shape([[.18, 1], [-.5, -.1], [-.06, -.1], [-.22, -1], [.52, .16], [.08, .16]].map(([a, b]) => [a * k, cy + b * k]), [], .22, 1); }
  // foot in the river
  g.set(S9, '#8e959c').box(-WX - 1.4, -26, D - 1.4, WX + 1.4, -2.3, 1.6, { skip: '-z-y' }); trim(-WX - 1.6, -2.5, D - 1.6, WX + 1.6, -2, 1.8); g.set(S9, '#565c60', { ao: .7 }).box(-WX - 1.8, -26, D - 1.8, WX + 1.8, -21.5, 2, { skip: '-z-y' });
  return g;
}

// stone pylons that swallow the cables behind the second tower: [z front, width, depth, wall height]
export function anchorHouses(SURF, list) {
  const g = new GeoBuilder(), S5 = SURF.LIMESTONE;
  for (const s of [-1, 1]) for (const [z, w, d, h] of list) { const x0 = 13.95, x1 = x0 + w, a = s > 0 ? x0 : -x1, b = s > 0 ? x1 : -x0, c = (a + b) / 2;
    g.set(SURF.GRANITE_BLOCK, '#9a9c98').box(a, -8, z - d, b, h, z, { skip: '-z-y' }); g.set(S5, '#9ba09e'); g.box(a - .14, -.4, z - d, b + .14, .8, z + .14, SK); g.box(a - .16, h - 1.0, z - d - .16, b + .16, h - .74, z + .16, SK); g.box(a - .28, h, z - d - .28, b + .28, h + .4, z + .28, { skip: '-z' }); g.box(a - .5, h + .4, z - d - .5, b + .5, h + .74, z + .5, { skip: '-z' });
    for (const [p, q] of [[a, a + .7], [b - .7, b]]) for (let y = .8, i = 0; y < h - 1.1; y += .78, i++) if (i % 2) g.set(S5, '#7f8585').box(p - .03, y, z - .8, q + .03, y + .74, z + .06, SK);      // quoins
    const yt = h + .74, k = .55, A = [a - k, yt, z + k], B = [b + k, yt, z + k], C = [b + k, yt, z - d - k], E = [a - k, yt, z - d - k], rh = w * .62, r0 = [c, yt + rh, z - w * .5 - k * .3], r1 = [c, yt + rh, z - d + w * .5]; g.set(SURF.COPPER_PATINA, '#a9d6d6');
    const face = (...p) => { const e1 = p[1].map((v, i) => v - p[0][i]), e2 = p[2].map((v, i) => v - p[0][i]), N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], L = Math.hypot(...e1), U = e1.map(v => v / L); const id = p.map(q => { const r = q.map((v, i) => v - p[0][i]), u = r[0] * U[0] + r[1] * U[1] + r[2] * U[2]; return g.v(...q, ...N, u, Math.sqrt(Math.max(0, r[0] ** 2 + r[1] ** 2 + r[2] ** 2 - u * u))); }); g.tri(id[0], id[1], id[2]); if (id[3] !== undefined) g.tri(id[0], id[2], id[3]); };
    face(A, B, r0); face(B, C, r1, r0); face(E, A, r0, r1); g.set(SURF.COPPER_PATINA, '#90bfbc'); for (const [p, q] of [[A, r0], [B, r0], [r0, r1]]) beam(g, p, q, .16, .12);
    const W1 = (o = 0) => pointedArch(c, .55, 2.2, 4.6, .95, 6, o); g.set(SURF.PLAIN, '#39424a', { ao: .6 }); g.shape(W1(), [], z + .02, 1); g.set(S5, '#9ba09e'); band(g, W1(), W1(.26), .18 + z, 1); soffit(g, W1(), z + .18, z); g.box(c - .9, 1.9, z, c + .9, 2.2, z + .24, SK); g.set(SURF.PAINTED_METAL, '#2a3a40').box(c - .03, 2.2, z + .02, c + .03, 5.5, z + .07, SK).box(c - .55, 3.5, z + .02, c + .55, 3.56, z + .07, SK); }
  return g;
}
