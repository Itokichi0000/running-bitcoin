// Roads, pavements and their paint. Geometry goes into the caller's GeoBuilder. Mesh it with ctx.kit.roadMat for the full look
// (worn paint, cracks, tar seams, polished wheel tracks, wet patches); with mats.surface it still reads correctly, just plainer.
import { OPEN_GLSL } from './avenue_light.js';
import { SURF } from '../gfx/surf_ids.js';
import { makeRng } from '../util.js';

export function roadMaterial(ctx) {
  return ctx.mats.make({ name: 'road', fragmentPars: OPEN_GLSL + /* glsl */`
      float ridge(vec2 p){ return abs(vnoise(p)-.5)*2.; }`,
    surf: /* glsl */`
      int id = int(vMat.x+.5); vec2 q = vUv; float wetAmt = clamp((128.-vMat.z)/128., 0., 1.);
      if (id == 12 || id == 0) {
        surfLib(s, 12, q, 1.); vec3 N1 = s.N; float grain = luma(s.albedo);
        float big = fbm(q*vec2(.11,.035)+vec2(3.,7.)), mid = vnoise(q*vec2(.7,.22)+11.), fine = vnoise(q*vec2(5.,2.3));
        vec3 asph = s.albedo*(id==12 ? vCol.rgb : vec3(.8))*(.86+.6*big+.28*mid)*vec3(1.07,1.,.93); float r = s.rough;
        // hairline cracks and tar-sealed joints
        float cz = smoothstep(.52,.66,vnoise(q*vec2(.13,.07)+31.)); float cr = 1.-smoothstep(.0,.05,ridge(q*vec2(.9,.55)+fine*.35)); cr *= cz;
        vec2 qs = q+vec2(vnoise(q*vec2(.6,.35)),vnoise(q*vec2(.35,.6)+7.))*1.1; vec2 jc = floor(qs/vec2(5.7,13.)); vec2 jf = abs(fract(qs/vec2(5.7,13.))-.5)*vec2(5.7,13.); float seal = max((1.-smoothstep(.025,.06,jf.x))*step(.62,hash12(jc+3.)), (1.-smoothstep(.025,.06,jf.y))*step(.55,hash12(jc+9.))); asph *= 1.-.55*cr*.8; asph = mix(asph, vec3(.02), seal*.7); r = mix(r, .55, seal*.8);
        // oil drips
        float oil = smoothstep(.66,.86,vnoise(q*vec2(1.3,.5)+53.)*.7+.3*fine); asph *= 1.-.45*oil; r -= .16*oil;
        vec3 c = asph;
        if (id == 0) { float w = vnoise(q*vec2(7.,3.5))*.55+vnoise(q*vec2(31.,17.))*.3+grain*1.4+.22*mid; float m = smoothstep(.34,.5,w+vCol.a-.62); c = mix(asph, vCol.rgb*(.78+.3*fine)*.86, m*.95); r = mix(r, .62, m); }
        else if (vMat.w > .5 && vMat.w < 1.5) { float w = vnoise(q*vec2(3.,1.2))*.5+vnoise(q*vec2(19.,9.))*.35+big*.35; c = mix(asph, vec3(.235,.05,.036)*(.7+.5*mid), smoothstep(.2,.55,w)*.9); }
        // damp streaks along the lanes, a few real puddles in the low spots
        float wn = fbm(q*vec2(.34,.06)+vec2(17.,5.))+.06*(fine-.5); float wet = smoothstep(.75-.13*wetAmt, .80-.12*wetAmt, wn)*step(.01,wetAmt); float damp = smoothstep(.56-.22*wetAmt, .82-.2*wetAmt, wn)*step(.01,wetAmt);
        c *= 1.-.3*damp; r = max(r, .74); r = mix(mix(r, .62, damp), .1, wet); float sheen = aveOpen(vWPos)*(1.-.35*seal*(1.-wet));      // HODL AVENUE after a shower: the whole asphalt has a satin film that throws the low sun and the sky back in long streaks
        float worn = vnoise(vec2(q.x*2.3, q.y*.16)+7.);      // wheel tracks dry first: streaks along the lane instead of one white flood
        r = mix(r, min(r, .50+.20*mid+.16*worn-.12*damp), sheen*.85); s.N = normalize(mix(N1, Ng, max(max(damp*.4, wet*.96), sheen*.25)));
        s.albedo = c; s.rough = clamp(r, .05, 1.); s.f0 = mix(mix(mix(.02,.032,damp),.030,sheen),.05,wet); s.ao = max(s.ao, .7)*(id==0 ? 1. : vCol.a); s.metal = 0.;
      } else if (id < 40) { surfLib(s, id, vUv, 1.); vec3 c0 = s.albedo; float st = fbm(q*vec2(.31,.23)); s.albedo = c0*vCol.rgb*(.7+.5*st); s.rough = clamp(s.rough+(vMat.z-128.)/128., .05, 1.);
        if (id == 13) { float sp = smoothstep(.79,.83,vnoise(q*4.3+9.)); s.albedo *= 1.-.45*sp; s.rough = max(s.rough, .66); s.f0 = .028; s.albedo *= 1.-.35*aveOpen(vWPos); } }
      else specialSurf(s, id, V, Ng, vMat.y/255.*vMat.y/255.*60.);
      if (id < 40) s.emissive += s.albedo*openFill(vWPos, s.N)*.34*s.ao;` });
}

const PAINT = '#d9d4c6', YEL = '#d9a520';

export function makeRoad(uvK) {
  // dir: 'z' (default; |dir|=1 accepted) or 'x'. lanes: count or explicit boundaries (metres from the left edge). center: index of the boundary with the double yellow line (null = one-way).
  // crosswalks: positions along the road (local z, or x when dir='x'). stop: 'both' | 'near' | 'far' | 'none'. busLane: lane index or true (= last lane). wet 0..1. v0: offset of the texture along the road.
  const road = (g, o) => {
    const { x0, x1, z0, z1, y, marks = true, wet = .25, seed = 1, stop = 'both', flat = false } = o; const alongX = o.dir === 'x', W = alongX ? Math.abs(z0 - z1) : x1 - x0, L = alongX ? x1 - x0 : Math.abs(z0 - z1), zN = Math.max(z0, z1), r = makeRng(seed * 71 + 5), v0 = o.v0 ?? 0;
    // a = across from the left/near edge, l = along
    const rect = (a0, a1, l0, l1, h = 0) => { const Y = y + h; return alongX ? g.quad([x0 + l0, Y, zN - a0], [x0 + l1, Y, zN - a0], [x0 + l1, Y, zN - a1], [x0 + l0, Y, zN - a1], { uv: [l0 + v0, a0, l1 + v0, a1] }) : g.quad([x0 + a0, Y, zN - l0], [x0 + a1, Y, zN - l0], [x0 + a1, Y, zN - l1], [x0 + a0, Y, zN - l1], { uv: [x0 + a0, l0 + v0, x0 + a1, l1 + v0] }); };
    const nl = o.lanes ?? Math.max(1, Math.round(W / 3.35)), B = Array.isArray(nl) ? nl : Array.from({ length: nl + 1 }, (_, i) => W * i / nl), n = B.length - 1; const bus = o.busLane === true ? n - 1 : o.busLane ?? -1; const wr = -wet;
    const cw = (o.crosswalks || []).map(z => alongX ? z - x0 : zN - z).sort((a, b) => a - b), cd = o.crossDepth ?? 3.6, free = l => cw.every(c => Math.abs(l - c) > cd / 2 + 2.2);
    // base, tinted by wheel tracks
    const xs = [0]; for (let i = 0; i < n; i++) { const a = B[i], w = B[i + 1] - a; for (const f of w > 2.6 ? [.14, .32, .5, .68, .86, 1] : [1]) xs.push(a + w * f); } if (xs[xs.length - 1] < W - .01) xs.push(W); if (B[0] > .01) xs.splice(1, 0, B[0]);
    const ls = [0]; const step = 9; while (ls[ls.length - 1] < L - .01) ls.push(Math.min(L, ls[ls.length - 1] + step));
    const tone = xs.map((a, i) => { let k = -1; for (let q = 0; q < n; q++) if (a >= B[q] && a <= B[q + 1]) k = q; if (k < 0) return .72; const f = (a - B[k]) / (B[k + 1] - B[k]); return .84 + .2 * Math.exp(-(((f - .3) / .09) ** 2)) + .2 * Math.exp(-(((f - .7) / .09) ** 2)) - .12 * Math.exp(-(((f - .5) / .1) ** 2)); });
    const tz = ls.map(() => r.range(.9, 1.06));
    for (let i = 0; i < xs.length - 1; i++) { const mid = (xs[i] + xs[i + 1]) / 2, isBus = bus >= 0 && mid > B[bus] && mid < B[bus + 1]; const edge = Math.min(mid, W - mid) < 1 ? .8 : 1;
      for (let k = 0; k < ls.length - 1; k++) { const t = (a, b) => Math.min(1, tone[a] * tz[b] * edge * .92); const c = [t(i, k), t(i + 1, k), t(i + 1, k + 1), t(i, k + 1)], m = (c[0] + c[1] + c[2] + c[3]) / 4; g.set(SURF.ASPHALT, '#fff', { rough: wr, seed: isBus ? 1 : 0, ao: 1 }); isBus ? g.rgb(m, m * .42, m * .34) : g.rgb(m, m * .985, m * .96); rect(xs[i], xs[i + 1], ls[k], ls[k + 1]); } }
    if (flat) return;
    // repairs: darker patches with tar rims
    const np = Math.round(W * L / 260); for (let i = 0; i < np; i++) { const w = r.range(1, 2.6), h = r.range(1.6, 7), a = r.range(.6, W - w - .6), l = r.range(1, Math.max(1.1, L - h - 1)), t = r.range(.45, .78); g.set(SURF.ASPHALT, '#111', { rough: wr }); rect(a - .05, a + w + .05, l - .05, l + h + .05, .004); g.rgb(t, t, t); rect(a, a + w, l, l + h, .007); }
    // manholes + small covers
    for (let i = 0; i < Math.round(L / 19); i++) { const k = r.int(0, n - 1), a = (B[k] + B[k + 1]) / 2 + r.range(-.5, .5), l = r.range(2, L - 2); disc(g, rect, a, l, .5, .36); if (r.chance(.6)) { g.set(SURF.PAINTED_METAL, '#2b2a28', { ao: .7 }); rect(a + 1, a + 1.3, l + .6, l + .9, .011); } }
    if (marks) {
      const line = (a, w, l0, l1, col, worn = 1) => { for (let l = l0; l < l1 - .05; l += 7) { g.set(SURF.PLAIN, col, { rough: wr, ao: worn * r.range(.52, .8) }); rect(a - w / 2, a + w / 2, l, Math.min(l1, l + 7), .012); } };
      // stretches between the crosswalks
      const seg = []; let p = 0; for (const c of cw) { seg.push([p, c - cd / 2 - 1.6]); p = c + cd / 2 + 1.6; } seg.push([p, L]);
      for (const [a0, a1] of seg) { if (a1 - a0 < 1) continue; 
        for (let i = 1; i < n; i++) { if (i === o.center) { line(B[i] - .13, .12, a0, a1, YEL); line(B[i] + .13, .12, a0, a1, YEL); } else if (i === bus || i === bus + 1) line(B[i], .16, a0, a1, PAINT); else { const ph = Math.ceil(((a0 + v0) / 9.1)) * 9.1 - v0; for (let l = ph; l < a1 - 3; l += 9.1) line(B[i], .13, l, l + 3, PAINT); if (o.center === undefined ? false : cw.length) { if (a1 < L - .1) line(B[i], .13, Math.max(a0, a1 - 14), a1, PAINT); } } }
        if (o.edges !== false) { line(B[0] + .1, .12, a0, a1, PAINT, .8); line(B[n] - .1, .12, a0, a1, PAINT, .8); } }
      for (const c of cw) { // zebra bars + stop lines
        for (let a = B[0] + .35; a < B[n] - .5; a += 1.12) { const w = .56; for (let k = 0; k < 3; k++) { g.set(SURF.PLAIN, PAINT, { rough: wr, ao: r.range(.56, .92) }); rect(a, a + w, c - cd / 2 + k * cd / 3, c - cd / 2 + (k + 1) * cd / 3, .012); } }
        const ce = o.center !== undefined && o.center !== null ? B[o.center] : null; g.set(SURF.PLAIN, PAINT, { rough: wr, ao: .85 }); if (stop !== 'none') { // traffic on the right goes away (+l) and stops before c; oncoming stops behind it
          if (ce === null) { if (stop !== 'far') rect(B[0], B[n], c - cd / 2 - 1.5, c - cd / 2 - 1.05, .012); } else { if (stop !== 'far') rect(ce + .3, B[n], c - cd / 2 - 1.5, c - cd / 2 - 1.05, .012); if (stop !== 'near') rect(B[0], ce - .3, c + cd / 2 + 1.05, c + cd / 2 + 1.5, .012); } } }
      // lane arrows and bus-lane lettering
      if (n >= 3 && L > 30) for (const c of cw) for (let i = 0; i < n; i++) { const on = o.center == null || i >= o.center, l = on ? c - cd / 2 - 9 : c + cd / 2 + 9, s = on ? 1 : -1; if (i === bus || l < 4 || l > L - 4 || B[i + 1] - B[i] < 2.6) continue; const m = (B[i] + B[i + 1]) / 2; g.set(SURF.PLAIN, PAINT, { rough: wr, ao: .8 }); arrow(g, rect, alongX, x0, zN, y + .012, m, l, s); }
      if (bus >= 0 && uvK) for (let l = r.range(8, 16); l < L - 8; l += 34) if (free(l) && free(l + 5)) { const m = (B[bus] + B[bus + 1]) / 2; g.set(SURF.SIGN, '#d8d2c2', { ao: .8 }); const uv = uvK('only'); alongX ? 0 : g.quad([x0 + m - 1.15, y + .014, zN - l], [x0 + m + 1.15, y + .014, zN - l], [x0 + m + 1.15, y + .014, zN - l - 5.4], [x0 + m - 1.15, y + .014, zN - l - 5.4], { uv }); }
    }
  };
  const disc = (g, rect, a, l, R, r) => { // square-approximated iron cover: octagon out of 3 rects keeps it cheap
    g.set(SURF.ASPHALT, '#1c1c1c', { rough: -.1 }); rect(a - R, a + R, l - R, l + R, .008); g.set(SURF.PAINTED_METAL, '#4a4743', { ao: .85, rough: -.25 }); const k = r * .55; rect(a - k, a + k, l - r, l + r, .012); rect(a - r, a - k, l - k, l + k, .012); rect(a + k, a + r, l - k, l + k, .012); rect(a - r * .82, a - k, l - r * .82, l - k, .0121); rect(a + k, a + r * .82, l + k, l + r * .82, .0121); rect(a - r * .82, a - k, l + k, l + r * .82, .0121); rect(a + k, a + r * .82, l - r * .82, l - k, .0121); };
  const arrow = (g, rect, alongX, x0, zN, Y, m, l, s) => { const P = (a, q) => alongX ? [x0 + l + q * s, Y, zN - (m + a * s)] : [x0 + m + a * s, Y, zN - (l + q * s)]; const V = p => g.v(p[0], p[1], p[2], 0, 1, 0, p[0], -p[2]); const Q = (a, b, c, d) => { const i = [a, b, c, d].map(V); g.tri(i[0], i[1], i[2]).tri(i[0], i[2], i[3]); }; Q(P(-.09, -1.6), P(.09, -1.6), P(.09, .3), P(-.09, .3)); const t = [P(-.45, .3), P(.45, .3), P(0, 1.6)].map(V); g.tri(t[0], t[1], t[2]); };

  const sidewalk = (g, o) => { // z0 > z1. kerb: 'both' | 'x0' | 'x1' | 'none' | 'all'
    const { x0, x1, y, seed = 3, kerb = 'both', h = .15 } = o, zN = Math.max(o.z0, o.z1), zF = Math.min(o.z0, o.z1), r = makeRng(seed * 31 + 7), T = y + h, kw = .17, v0 = o.v0 ?? 0;
    const kL = kerb === 'both' || kerb === 'all' || kerb === 'x0', kR = kerb === 'both' || kerb === 'all' || kerb === 'x1', kE = kerb === 'all'; const a0 = x0 + (kL ? kw : 0), a1 = x1 - (kR ? kw : 0);
    const nz = Math.max(1, Math.round((zN - zF) / 6)), nx = Math.max(1, Math.round((a1 - a0) / 3)); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const p = a0 + (a1 - a0) * i / nx, q = a0 + (a1 - a0) * (i + 1) / nx, s = zN + (zF - zN) * k / nz, e = zN + (zF - zN) * (k + 1) / nz, t = r.range(.8, 1); g.set(SURF.SIDEWALK, '#fff', { ao: 1, rough: r.chance(.2) ? -.12 : 0 }).rgb(t, t * .985, t * .96); g.quad([p, T, s], [q, T, s], [q, T, e], [p, T, e], { uv: [p, -s + v0, q, -e + v0] }); }
    const K = (xa, xb, side) => { for (let k = 0; k < nz * 2; k++) { const s = zN + (zF - zN) * k / nz / 2, e = zN + (zF - zN) * (k + 1) / nz / 2, t = r.range(.72, .95); g.set(SURF.CONCRETE, '#fff', { ao: 1 }).rgb(t, t * .99, t * .96).box(xa, y - .1, e, xb, T, s, { skip: '-y' + (side > 0 ? '-x' : '+x') + '-z+z', aoY: [.45, 1] }); } };
    if (kL) K(x0, a0, -1); if (kR) K(a1, x1, 1); if (kE) { g.set(SURF.CONCRETE, '#d8d4cc', { ao: 1 }).box(x0, y - .1, zN - .02, x1, T, zN, { skip: '-y' }).box(x0, y - .1, zF, x1, T, zF + .02, { skip: '-y' }); }
  };
  return { road, sidewalk };
}
