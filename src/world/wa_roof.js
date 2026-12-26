// ---------------------------------------------------------------------------
// WA roofs. One height law for every form:  y(d) over the horizontal distance d from the eaves (concave: flatter at the eaves, steeper at the ridge),
// plus a lift of the eaves towards the corners. Hips meet by themselves because both slopes use the same law.
//
//   roof(k, { form, W, D, y, axis, eave, verge, pitch, sag, lift, cover, ridge, gable, ... })   whole roof over walls x 0..W, z 0..-D, wall top at y. Returns { top, run }
//     form  'kirizuma' gable | 'yosemune' hip | 'irimoya' hip-and-gable | 'hogyo' pyramid
//     axis  'x' ridge along the street (default) | 'z' gable towards the street
//     cover 'san' pantiles of town houses | 'hon' round and flat tiles of castles, gates, temples | 'thatch' | 'shingle' | 'bronze' | 'lacquer'
//   hisashi(k, { x0, x1, y, out, drop, cover, ... })   lean-to eaves against a wall
//   karahafu(k, { W, y, out, h, back, cover })         curved gable over an entrance
//
// Near slopes that can be seen from the boats get every tile modelled (2 cm steps, own colour, dark joint), higher ones (from about y = 9..11 on) only the eaves row,
// far away and turned away ones are flat SURF.KAWARA. The kit decides by itself (k.faces, k.height); { detail: 0..3 } overrides.
// ---------------------------------------------------------------------------
import { SURF, TINT, PI, HP, TAU, rgb, shade, hash, noise2, bar, beamX, sweep, rect, ring, sideShape, mould } from './wa_core.js';
import { signUV } from './signs.js';

const COVER = {
  //      column, exposed, thickness, tint            profile of one tile: [x 0..1, height]
  // from valley to valley with as few points as the camera (never nearer than some 12 m) needs: the normals make the curve. Each point more costs a quarter of a street's triangles and memory
  san: { p: .29, e: .30, t: .026, prof: [[0, .000], [.42, .056], [1, .000]], disc: [.42, .030, .052], lip: .055, wave: true },
  hon: { p: .30, e: .30, t: .022, prof: [[0, .002], [.50, .000], [.60, .078], [.92, .078], [1, .002]], disc: [.76, .036, .082], lip: .06 },
};
export const CREST = { coin: 'wa-crest-coin', key: 'wa-crest-key', gear: 'wa-crest-gear', wave: 'wa-crest-wave' };

// The law of a roof. run = horizontal distance eaves to ridge
export const law = ({ run, pitch = .5, sag = .16, lift = 0, R = 3 }) => { const H = run * pitch; return { run, H,
  h: d => { const t = d / run; return H * ((1 - sag) * t + sag * t * t); }, dh: d => pitch * (1 - sag + 2 * sag * d / run),
  l: (c, d) => { if (!lift) return 0; const a = Math.max(0, 1 - c / R), b = Math.max(0, 1 - d / (run * .9)); return lift * a * a * b * b; } }; };

// Is a slope with its eaves at this height still seen from above (camera at 6.3 to 8.6 m, some 15 m away), or only its edge?
const seen = (k, y, pitch) => 15 * pitch - (k.height(y) - 7) > 3.6;

// One slope in its own frame: eaves along +x from 0 to L at z = 0 (y = 0 at the eaves), rising towards -z up to dMax.
// cutA / cutB: how much the ends have moved in at distance d (hips). detail 0 flat, 1 eaves row, 2 tiles, 3 tiles with thick edges
function slope(k, lw, L, dMax, { cutA = () => 0, cutB = cutA, cover = 'san', detail = 2, tint = '#fff', seed = 1, crest = 'coin', thick = .1, soffit = true, d0 = 0 } = {}) {
  const mid = k.mid && detail > 0; if (mid) detail = 0; const g = k.g, C = COVER[cover], yAt = (a, d) => lw.h(d) + lw.l(Math.min(a - 0, L - a), d);
  if (!C) return sheet(k, lw, L, dMax, { cutA, cutB, cover, detail, tint, seed, thick, yAt });
  const nEave = detail === 1 ? 1 : 0, T = rgb(tint), K = [0, 0, 0];
  // smooth field: far version, everything above the eaves row, and the dark bed under modelled tiles
  const bed = detail >= 2, sA = detail ? .985 : 1; field(k, yAt, L, dMax, { cutA, cutB, surf: SURF.KAWARA, tint: bed ? '#3a3c40' : shade(tint, 1), off: bed ? -.004 : detail ? .03 : .06, nA: lw.l(0, 0) > 0 ? 8 : k.lod ? 1 : 4, nD: k.lod ? 2 : 4, d0, ao: bed ? .45 : 1 }); void sA;
  // middle distance: flat field, a plain lip and the row of round end tiles, which gives the edge its rhythm
  if (mid && C && d0 === 0) { const n = Math.max(1, Math.round(L / C.p)), p = L / n, uv = signUV(CREST[crest] || CREST.coin), [cx, cy, r] = C.disc, m = lw.l(0, 0) ? 8 : 1; g.set(SURF.TILE, shade(tint, .8)); for (let i = 0; i < m; i++) { const a = L * i / m, b = L * (i + 1) / m; g.quad([a, yAt(a, 0) - .03, .012], [b, yAt(b, 0) - .03, .012], [b, yAt(b, 0) + .07, 0], [a, yAt(a, 0) + .07, 0]); } g.set(SURF.SIGN, shade(tint, .74), { rough: -.2 }); for (let i = 0; i < n; i++) { const x = (i + cx) * p; if (x < cutA(0) || x > L - cutB(0)) continue; const y = yAt(x, 0) + cy; g.quad([x - r, y - r, .022], [x + r, y - r, .022], [x + r, y + r, .022], [x - r, y + r, .022], { uv }); } }
  if (detail && !k.lod) {
    const n = Math.max(1, Math.round(L / C.p)), p = L / n, arc = Math.hypot(dMax, lw.h(dMax)), m = nEave || Math.max(1, Math.round(arc / C.e)), dd = nEave ? C.e / Math.hypot(1, lw.dh(0)) : dMax / m, pr = C.prof, q = pr.length; g.set(SURF.TILE, tint); g._rgb = K;
    const nx = pr.map((a, i) => { if (C.wave && (i === 0 || i === q - 1)) return 0; const b = pr[Math.max(0, i - 1)], c = pr[Math.min(q - 1, i + 1)]; return -(c[1] - b[1]) / ((c[0] - b[0]) * p); });
    for (let j = 0; j < m; j++) { const a0 = d0 + j * dd, a1 = Math.min(dMax, a0 + dd), dm = (a0 + a1) / 2, cA = cutA(dm), cB = L - cutB(dm), th = Math.atan(lw.dh(dm)), th1 = th - C.t / C.e * .8, cs = Math.cos(th1), sn = Math.sin(th1), up = Math.cos(th), fw = Math.sin(th);
      for (let i = 0; i < n; i++) { const xc = (i + .5) * p; if (xc < cA || xc > cB) continue;
        const r = hash(i, j, seed), r2 = hash(i, j, seed + 5), s = .80 + .34 * r - (r2 > .93 ? .16 : 0); K[0] = Math.min(255, T[0] * s); K[1] = Math.min(255, T[1] * s); K[2] = Math.min(255, T[2] * (s + .015 * (r2 - .5))); g.seed(r2 * 255);
        const y0 = yAt(xc, a0), y1 = yAt(xc, a1), sl = lw.l(0, 0) ? (yAt(Math.min(L, xc + .1), a0) - yAt(Math.max(0, xc - .1), a0)) / .2 : 0, jit = .004 * (r2 - .5), base = g.verts, x0 = i * p, u0 = i * .31 + r, v0 = j * .27 + r2;
        for (let t = 0; t < q; t++) { const x = pr[t][0], h = pr[t][1], X = x0 + x * p, w = nx[t], sy = sl * (X - xc), lo = h + C.t + jit; g._ao = 255 * (h < .02 ? .84 : 1); g.v(X, y0 + sy + lo * up, -a0 + lo * fw, w, cs, sn, u0 + x * p, v0); g._ao = 255 * (h < .02 ? .5 : .74); g.v(X, y1 + sy + h * up, -a1 + h * fw, w, cs, sn, u0 + x * p, v0 + C.e); }
        for (let e = 0; e < q - 1; e++) { const a = base + e * 2; g.tri(a, a + 2, a + 3).tri(a, a + 3, a + 1); }
        if (detail > 2 || j === 0) { // the thick lower edge; at the eaves it hangs down as a lip and carries the round end tile
          const f = j ? C.t : C.lip, b2 = g.verts; g._ao = 230; for (let e = 0; e < q; e++) { const [x, h] = pr[e], X = x0 + x * p, lo = h + C.t + jit, sy = sl * (X - xc), dn = j ? lo - f : Math.max(lo - f - .012 * Math.sin(Math.min(1, x / .55) * PI), h > .02 ? .005 : -9); g.v(X, y0 + sy + dn * up, -a0 + dn * fw, 0, -.2, 1, u0 + x * p, v0); g.v(X, y0 + sy + lo * up, -a0 + lo * fw, 0, .1, 1, u0 + x * p, v0 + f); }
          for (let e = 0; e < q - 1; e++) { const a = b2 + e * 2; g.tri(a, a + 2, a + 3).tri(a, a + 3, a + 1); } }
      } }
    // round end tiles with a small crest, one quad each (the round shape is cut out of the atlas)
    if (d0 === 0) { const uv = signUV(CREST[crest] || CREST.coin), [cx, cy, r] = C.disc; g.set(SURF.SIGN, shade(tint, .74), { rough: -.2 }); for (let i = 0; i < n; i++) { const x = (i + cx) * p; if (x < cutA(0) || x > L - cutB(0)) continue; const y = yAt(x, 0) + cy; g.quad([x - r, y - r, .022], [x + r, y - r, .022], [x + r, y + r, .022], [x - r, y + r, .022], { uv }); } }
  }
}
// smooth grid between the two cuts. off = height above the law, measured upright
function field(k, yAt, L, dMax, { cutA = () => 0, cutB = cutA, surf, tint, off = 0, nA = 4, nD = 4, d0 = 0, ao = 1, bumps = 0, seed = 1, uvK = 1, front = 0 }) {
  const g = k.g, base = g.verts, W = nA + 1, B = rgb(tint), C = [0, 0, 0]; g.set(surf, tint); g._rgb = C; let v = 0, py = 0;
  for (let j = 0; j <= nD; j++) { const d = d0 + (dMax - d0) * j / nD, a0 = cutA(d), a1 = L - cutB(d); const y = yAt(L / 2, d); if (j) v += Math.hypot((dMax - d0) / nD, y - py); py = y;
    for (let i = 0; i <= nA; i++) { const x = a0 + (a1 - a0) * i / nA, n = bumps ? noise2(x * 1.4 + seed, d * 1.1, seed) : .5, Y = yAt(x, d) + off + bumps * (n - .5), e = .05, dy = (yAt(x, Math.min(dMax, d + e)) - yAt(x, Math.max(0, d - e))) / (Math.min(dMax, d + e) - Math.max(0, d - e)), dx = (yAt(Math.min(L, x + e), d) - yAt(Math.max(0, x - e), d)) / (Math.min(L, x + e) - Math.max(0, x - e)), b = bumps ? (noise2((x + .2) * 1.4 + seed, d * 1.1, seed) - n) * bumps * 5 : 0, q = 1 + (n - .5) * (bumps ? .16 : 0) + (noise2(x * .5, d * .6, seed + 4) - .5) * .14;
      for (let c = 0; c < 3; c++) C[c] = Math.min(255, B[c] * q); g._ao = 255 * ao * (j === nD ? .8 : 1); g.v(x, Y, -d + (j === 0 ? front : 0), -dx - b, 1, dy, x * uvK, v * uvK); } }
  for (let j = 0; j < nD; j++) for (let i = 0; i < nA; i++) { const a = base + j * W + i; g.tri(a, a + 1, a + W + 1).tri(a, a + W + 1, a + W); } g.tint(tint).ao(1);
}
// thatch, shingles, bronze with standing seams, lacquer: one skin with a real edge
const SHEET = { thatch: { surf: SURF.THATCH, t: .42, tint: '#fff', b: .10 }, shingle: { surf: SURF.SHINGLE, t: .12, tint: '#fff', b: .03 }, bronze: { surf: SURF.BRONZE, t: .05, tint: '#fff', b: 0 }, lacquer: { surf: SURF.LACQUER, t: .06, tint: '#2a1512', b: 0 } };
function sheet(k, lw, L, dMax, { cutA, cutB, cover, tint, seed, yAt, detail }) {
  const S = SHEET[cover], g = k.g, t = S.t, tt = tint === '#fff' ? S.tint : tint, nA = k.lod ? 2 : Math.max(4, Math.round(L / (cover === 'thatch' ? .7 : 1.4))), nD = k.lod ? 2 : cover === 'thatch' ? 7 : 5, round = cover === 'thatch' ? .16 : .01;
  field(k, yAt, L, dMax, { cutA, cutB, surf: S.surf, tint: tt, off: t, nA, nD, bumps: S.b, seed, front: round * .2 });
  // the cut edge at the eaves: rounded over, then a face that leans back
  const pr = k.lod ? [[0, t], [-.1, 0]] : [[round * .2, t], [round * .4, t - round * .7], [0, t * .45], [-t * .35, 0]]; g.set(S.surf, shade(tt, cover === 'thatch' ? .8 : .9)); const xs = Array.from({ length: nA + 1 }, (_, i) => cutA(0) + (L - cutA(0) - cutB(0)) * i / nA);
  for (let i = 0; i < nA; i++) for (let j = 0; j < pr.length - 1; j++) { const [z0, h0] = pr[j], [z1, h1] = pr[j + 1], a = xs[i], b = xs[i + 1], A = yAt(a, 0), B = yAt(b, 0); g.quad([a, A + h1, z1], [b, B + h1, z1], [b, B + h0, z0], [a, A + h0, z0], { uv: [a, h1, b, h0], ao: [1 - .3 * (j + 1) / 3, 1 - .3 * (j + 1) / 3, 1 - .3 * j / 3, 1 - .3 * j / 3] }); }
  if (cover === 'bronze' && detail && !k.lod) { const n = Math.round(L / .48); g.set(S.surf, shade(tt, 1.1)); for (let i = 0; i <= n; i++) { const x = i / n * L; let dA = 0, dB = dMax; for (let j = 0; j <= 12; j++) { const d = dMax * j / 12; if (x < cutA(d) - .02 || x > L - cutB(d) + .02) { dB = dMax * (j - 1) / 12; break; } } if (dB <= dA + .1) continue; const N = 4; for (let j = 0; j < N; j++) { const d = dA + (dB - dA) * j / N, e = dA + (dB - dA) * (j + 1) / N; bar(g, [x, yAt(x, d) + t + .02, -d], [x, yAt(x, e) + t + .02, -e], .045, .05, { ends: j ? 0 : 'a', skip: 'b' }); } } }
}
// Snow lying on a slope: soft, thick, with a rounded lip that hangs over the eaves
function snowOn(k, yAt, L, dMax, cutA, cutB, seed) {
  const g = k.g, s = k.snow, t = .06 + .16 * s, nA = k.lod ? 2 : Math.max(5, Math.round(L / .8)), nD = k.lod ? 2 : 5, off = .07 + t, cA = d => cutA(d) + .04, cB = d => cutB(d) + .04;
  // the lower edge has slid down unevenly: between 0 and 35 cm of the first tiles look out, so the roof still reads as a tiled one
  const d0 = k.lod ? .1 : .44, back = x => .36 * Math.max(0, Math.min(1, noise2(x * .8 + seed, seed * .7, 9) * 1.5 - .25)), n2 = Math.round(nA * 1.5);
  field(k, yAt, L, dMax, { cutA: cA, cutB: cB, surf: SURF.SNOW, tint: '#fff', off, nA: k.lod ? nA : n2, nD, bumps: k.lod ? 0 : .11, seed, d0 }); if (k.lod) return;
  // z of the edge relative to the slid line, height above the slope; the first row meets the field
  const xs = Array.from({ length: n2 + 1 }, (_, i) => cA(d0) + (L - cA(d0) - cB(d0)) * i / n2), P = [[-.1, off], [.0, off - t * .16], [.045, off - t * .5], [.02, off - t * .9], [-.02, off - t]]; g.set(SURF.SNOW, '#fff');
  const at = (x, m) => { const [z, h] = P[m], Z = m ? z - back(x) : -d0; return [x, yAt(x, Math.max(0, -Z)) + h + (m ? 0 : .11 * (noise2(x * 1.4 + seed, d0 * 1.1, seed) - .5)), Z]; };
  for (let i = 0; i < n2; i++) for (let m = 0; m < 4; m++) { const a = xs[i], b = xs[i + 1], q = P[m][1], w = P[m + 1][1]; g.quad(at(a, m + 1), at(b, m + 1), at(b, m), at(a, m), { uv: [a, w, b, q] }); }
}
// everything below the tiles at the eaves: boards, rafters, the board that carries the first row
function under(k, yAt, L, { cutA = () => 0, cutB = cutA, eave, wood = TINT.mid, detail = 2, step = .42, double = false, cover = 'san' }) {
  const g = k.g, nA = Math.max(1, yAt(0, 0) > .02 ? 8 : 1), off = -.05; if (k.lod) { g.set(SURF.WOOD_CEDAR, shade(wood, .7), { ao: .5 }); g.quad([0, off, -eave], [L, off, -eave], [L, off - .04, 0], [0, off - .04, 0]); return; }
  const E = eave + .06; for (let i = 0; i < nA; i++) { const a = L * i / nA, b = L * (i + 1) / nA; g.set(SURF.WOOD_CEDAR, shade(wood, .86), { ao: .62 }); g.quad([a, yAt(a, E) + off, -E], [b, yAt(b, E) + off, -E], [b, yAt(b, 0) + off, 0], [a, yAt(a, 0) + off, 0], { uv: [a, 0, b, E], ao: [.45, .45, 1, 1] });
    bar(g.set(SURF.WOOD_BEAM, wood), [a, yAt(a, 0) + off + .015, -.02], [b, yAt(b, 0) + off + .015, -.02], .05, .085, { ends: 0 }); }
  if (!detail) return; if (k.mid) { step *= k.height(yAt(L / 2, 0)) > 7 ? 3 : 2; double = false; } const n = Math.max(2, Math.round(L / step)); g.set(SURF.WOOD_BEAM, wood);
  for (let i = 0; i <= n; i++) { const x = .05 + (L - .1) * i / n, e = Math.min(E, Math.min(x, L - x) + E * (cutA(1) ? 0 : 1) + .12); if (cutA(1) && e < .25) continue; bar(g, [x, yAt(x, .07) + off - .045, -.07], [x, yAt(x, e) + off - .045, -e], .055, .075, { ends: 'a', skip: 't', ao: 1, aoB: .5 });
    if (double && i % 2 === 0) bar(g, [x, yAt(x, eave * .45) + off - .13, -eave * .45], [x, yAt(x, e) + off - .13, -e], .06, .08, { ends: 'a', skip: 't', ao: .85, aoB: .45 }); }
  if (double) beamX(g, cutA(eave * .4), L - cutB(eave * .4), yAt(L / 2, eave * .4) + off - .1, -eave * .4, .07, .06);
}

// --- ridges and their ornaments -------------------------------------------------------------------------------------
// path of points at tile height. layers of flat tiles, then a round cover. end: ornament at both ends
export function ridge(k, path, { w = .3, layers = 4, tint = '#fff', plaster = false, end = 'wave', ends = 'ab', scale = 1, cover = 'san' } = {}) {
  const g = k.g, m = path.length; if (k.lod) { const h = .05 * layers + .12; sweep(g.set(SURF.TILE, shade(tint, .9)), path, rect(w, h + .1, h / 2 - .05), { caps: 'ab' }); return h; }
  const high = k.mid || k.height(path[0][1]) > 10.5, prof = []; let y = -.10, hw = w / 2; const L = [[hw, y]]; y = .02; L.push([hw, y]); for (let i = 0; i < layers; i++) { const q = hw + .018 - i * .006; if (high) { if (i % 2) L.push([q - .03, y], [q, y + .05]); y += .052; continue; } L.push([q, y + .004], [q, y + .036], [q - .03, y + .040], [q - .03, y + .052]); y += .052; }
  for (const [a, b] of L) prof.push([a, b]); const r = .085; const RN = high ? 4 : 6; for (let i = 0; i <= RN; i++) { const a = i / RN * PI; prof.push([Math.cos(a) * r, y + Math.sin(a) * r]); } for (let i = L.length - 1; i >= 0; i--) prof.push([-L[i][0], L[i][1]]);
  const ao = prof.map(([a, b], i) => i < L.length || i > L.length + RN ? (high ? .8 : ((i < L.length ? i : prof.length - 1 - i) - 2) % 4 >= 2 ? .55 : .95) : 1); sweep(g.set(plaster ? SURF.PLASTER : SURF.TILE, tint), path, prof, { caps: ends, ao }); const H = y + r;
  // cover tiles overlap every 40 cm: thin rings on the round top
  let acc = 0; if (!k.mid) for (let i = 0; i < m - 1; i++) { const a = path[i], b = path[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (; acc < l; acc += high ? .84 : .42) { const t = acc / l, P = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], q = .02 / l, Q = [P[0] + (b[0] - a[0]) * q * 1.6, P[1] + (b[1] - a[1]) * q * 1.6, P[2] + (b[2] - a[2]) * q * 1.6]; sweep(g.set(SURF.TILE, shade(tint, .92)), [P, Q], Array.from({ length: high ? 4 : 6 }, (_, j) => { const f = j / (high ? 3 : 5) * PI; return [Math.cos(f) * r * 1.13, y + Math.sin(f) * r * 1.13]; }), { closed: false, smooth: true }); } acc -= l; }
  if (k.snow) { const t = .05 + .14 * k.snow; sweep(g.set(SURF.SNOW, '#fff'), path, [[r * 1.15, y + r * .5], [r * 1.3, y + r + t * .5], [r * .6, y + r + t], [-r * .6, y + r + t], [-r * 1.3, y + r + t * .5], [-r * 1.15, y + r * .5]], { smooth: true, caps: 'ab', closed: true }); }
  if (end) { const E = (a, b) => { const yaw = Math.atan2(-(a[0] - b[0]), -(a[2] - b[2])) + PI; k.push().translate(a[0], a[1], a[2]).rotateY(yaw); ridgeEnd(k, end, H * scale, w, tint); k.pop(); }; if (ends.includes('a')) E(path[0], path[1]); if (ends.includes('b')) E(path[m - 1], path[m - 2]); }
  return H;
}
// End tile of a ridge, looking to +z. 'wave': a crest of water that curls to both sides | 'coin': round plate in a frame | 'gear' | 'key': tall key bow of castles, gilt
export function ridgeEnd(k, kind, H, w, tint = '#fff') {
  const g = k.g, s = H / .4, disc = (r, y, z, name, col, rough = -.2) => g.set(SURF.SIGN, col, { rough }).quad([-r, y - r, z], [r, y - r, z], [r, y + r, z], [-r, y + r, z], { uv: signUV(name) });
  const slab = (pts, z0, z1, surf, col) => { g.set(surf, col); g.shape(pts, [], z1, 1); for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; g.quad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1]); } };
  const mir = p => [...p, ...p.slice().reverse().filter(q => Math.abs(q[0]) > 1e-4).map(([x, y]) => [-x, y])], S = p => p.map(([x, y]) => [x * s, y * s]);
  if (kind === 'key') { const c = shade(TINT.white, 1); slab(S(mir([[0, -.08], [.2, -.08], [.2, .1], [.13, .16], [.13, .3], [0, .3]])), -.05 * s, .07 * s, SURF.TILE, tint); // gilt bow of a key, three rings, standing on the ridge
    g.set(SURF.GOLD, c); for (const [x, y, r] of [[0, .82, .15], [-.17, .6, .12], [.17, .6, .12]]) { const n = 12, R = r * s, q = .042 * s, path = Array.from({ length: n + 1 }, (_, i) => [x * s + Math.cos(i / n * TAU) * R, y * s + Math.sin(i / n * TAU) * R, .01]); for (let i = 0; i < n; i++) bar(g, path[i], path[i + 1], q * 1.4, q * 1.4, { ends: 0, up: [0, 0, 1] }); } bar(g, [0, .2 * s, .01], [0, .68 * s, .01], .07 * s, .07 * s, { up: [0, 0, 1] }); return; }
  const P = kind === 'wave' ? mir([[0, -.1], [.25, -.1], [.36, -.04], [.41, .06], [.36, .13], [.30, .10], [.31, .04], [.25, .03], [.22, .10], [.26, .22], [.22, .33], [.14, .40], [.10, .50], [0, .55]]) : kind === 'gear' ? mir([[0, -.1], [.22, -.1], [.24, .05], [.31, .08], [.31, .17], [.25, .20], [.23, .27], [.27, .33], [.21, .40], [.15, .37], [.08, .41], [.07, .48], [0, .48]]) : mir([[0, -.1], [.21, -.1], [.27, 0], [.23, .08], [.26, .22], [.18, .36], [0, .43]]);
  slab(S(P), -.03 * s, .07 * s, SURF.TILE, tint); const r = .135 * s; disc(r, .2 * s, .085 * s, CREST[kind] || CREST.coin, shade(tint, .82)); void w;
}
// board along the gable edge, pendant below the top. pts of the slope [[z, y], ...] eaves front -> ridge -> eaves back, at x; dir = outside
function bargeboard(k, x, dir, pts, { h = .24, t = .055, wood = TINT.mid, surf = SURF.WOOD_BEAM, gold = false, pendant = true, verge = 'san', tint = '#fff' }) {
  const g = k.g, path = pts.map(([z, y]) => [x, y, z]), mid = pts.reduce((a, p) => p[1] > a[1] ? p : a, pts[0]); if (k.lod) { sweep(g.set(surf, wood), path, rect(t, h, -h / 2 - .02), {}); return; }
  sweep(g.set(surf, wood), path, rect(t, h, -h / 2 - .01), { caps: 'ab', scale: () => 1 });
  sweep(g.set(surf, shade(wood, .86)), path.map(([a, b, c]) => [a - dir * .05, b, c]), rect(t * 1.6, .07, -.0), { caps: 'ab' });
  if (verge && COVER[verge]) { for (const o of [.09, .30]) sweep(g.set(SURF.TILE, shade(tint, .95)), path.map(([a, b, c]) => [a - dir * o, b + .035, c]), Array.from({ length: 6 }, (_, i) => { const a = i / 5 * PI; return [Math.cos(a) * .075, Math.sin(a) * .08]; }), { closed: false, smooth: true });
    sweep(g.set(SURF.TILE, shade(tint, .8)), path.map(([a, b, c]) => [a - dir * .0, b, c]), [[-.012, -.06], [.012, -.06], [.012, .085], [-.012, .085]], {}); }
  if (gold) { g.set(SURF.GOLD, '#d8b878'); const N = pts.length - 1; for (const [q, n] of [[pts[0], pts[1]], [pts[N], pts[N - 1]]]) { const l = Math.hypot(n[0] - q[0], n[1] - q[1]), uz = (n[0] - q[0]) / l, uy = (n[1] - q[1]) / l; sideShape(g, x + dir * (t * .5 + .012), [[.01, .03], [.01, .98], [.13, .98], [.17, .84], [.25, .72], [.20, .52], [.25, .32], [.17, .2], [.13, .03]].map(([a, b]) => [q[0] + uz * a, q[1] + uy * a - .01 - b * h]), dir); } }
  if (pendant) { const s = h / .24, P = [[0, -.52], [.07, -.44], [.05, -.36], [.13, -.32], [.21, -.22], [.17, -.12], [.10, -.10], [.13, .04], [0, .08]].map(([a, b]) => [a * s, b * s]), F = [...P, ...P.slice(1, -1).reverse().map(([a, b]) => [-a, b])]; g.push().translate(x + dir * (t * .5 + .02), mid[1] - h * .72, mid[0]).rotateY(dir * HP); g.set(surf, shade(wood, .92)); g.shape(F, [], .03, 1); for (let i = 0; i < F.length; i++) { const a = F[i], b = F[(i + 1) % F.length]; g.quad([a[0], a[1], .03], [a[0], a[1], -.03], [b[0], b[1], -.03], [b[0], b[1], .03], { ao: [.7, .7, .7, .7] }); } g.set(SURF.GOLD, gold ? '#fff' : '#8d8470').push().translate(0, -.12 * s, .035).rotateX(HP); g.lathe([[.045 * s, 0], [.04 * s, .02], [.0, .028]], 6); g.pop(); g.pop(); }
}

// --- whole roofs ------------------------------------------------------------------------------------------------------
export function roof(k, o) {
  if (o.axis === 'z') { k.push().translate(o.W, 0, 0).rotateY(HP); const r = roof(k, { ...o, axis: 'x', W: o.D, D: o.W, _z: true }); k.pop(); return r; }
  const { W, D, y = 0, form = 'kirizuma', eave = .9, verge = .55, pitch = .48, sag = .16, lift = 0, cover = 'san', tint = '#fff', wood = TINT.mid, seed = 1, crest = 'coin', double = false, gold = false, layers = 4, end = 'wave', plaster = false, gable = {}, detail, rafter = .42 } = o, g = k.g;
  const hip = form !== 'kirizuma', X0 = hip ? -eave : -verge, X1 = W - X0, Z0 = eave, Z1 = -D - eave, L = X1 - X0, B = Z0 - Z1, run = B / 2, lw = law({ run, pitch, sag, lift, R: Math.min(L / 2, o.liftR ?? 3.2) }), yE = y - lw.h(eave) - .02, dg = form === 'irimoya' ? (o.hipRun ?? Math.min(run * .55, eave + 1.1)) : run;
  const cut = form === 'kirizuma' ? () => 0 : form === 'irimoya' ? d => Math.min(d, dg - .001) : d => d, top = yE + lw.H, high = !seen(k, yE, pitch), det = f => k.lod ? 0 : detail ?? (f === 'back' ? 0 : high ? 1 : 2);
  const face = (len, dMax, c, f) => { const yAt = (a, d) => lw.h(d) + lw.l(Math.min(a, len - a), d), q = det(f), sn = k.snow > 0; slope(k, lw, len, dMax, { cutA: c, cover, detail: sn ? Math.min(q, 1) : q, tint, seed: seed + len * 7 | 0, crest }); if (sn) snowOn(k, yAt, len, dMax, c, c, seed); under(k, yAt, len, { cutA: c, eave, wood, detail: f === 'back' ? 0 : 1, double, cover, step: rafter }); };
  const go = (x, z, r, len, dMax, c) => { k.push().translate(x, yE, z).rotateY(r); face(len, dMax, c, k.faces(0, 1)); k.pop(); };
  go(X0, Z0, 0, L, run, cut); go(X1, Z1, PI, L, run, cut); if (hip) { const s = Math.min(dg, form === 'irimoya' ? dg : run); go(X1, Z0, HP, B, s, d => d); go(X0, Z1, -HP, B, s, d => d); }
  const zR = (Z0 + Z1) / 2, tileish = !!COVER[cover], q = d => lw.h(d) + yE, hipTo = form === 'irimoya' ? dg : Math.min(run, L / 2), xa = form === 'kirizuma' ? X0 : X0 + hipTo, xb = W - xa, t0 = SHEET[cover]?.t ?? .05;
  // hip ridges climb from the corners
  if (hip) { const N = k.lod ? 1 : 5; for (const [sx, sz] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = Array.from({ length: N + 1 }, (_, i) => { const d = .06 + (hipTo - .06) * i / N, c = d; return [sx ? X1 - d : X0 + d, q(d) + lw.l(c, d) + t0 * .8, sz ? Z1 + d : Z0 - d]; }); if (tileish) ridge(k, p, { w: .22, layers: Math.max(1, layers - 3), tint, end: k.lod ? null : 'coin', ends: 'a', scale: .8 }); else sweep(g.set(SHEET[cover].surf, shade(SHEET[cover].tint, .95)), p, ring(.12, 6), { smooth: true, caps: 'a' }); } }
  // main ridge; a little higher towards its ends
  if (xb - xa > .3) { const up = (o.ridgeLift ?? .03) * Math.min(3, xb - xa), N = k.lod ? 1 : (o.ridgeLift ?? 0) > .05 ? 6 : 4, p = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, e = 2 * t - 1; return [xa + .02 + (xb - xa - .04) * t, top + t0 * .6 + up * e * e * e * e, zR]; });
    if (tileish) ridge(k, p, { w: layers > 5 ? .4 : .3, layers, tint, plaster, end, scale: o.endScale ?? 1 }); else if (cover === 'thatch') thatchRidge(k, xa, xb, top + SHEET.thatch.t, zR); else ridge(k, p, { w: .26, layers: 2, tint: cover === 'bronze' ? '#6d8a78' : shade(tint, .7), end, scale: o.endScale ?? 1 }); }
  else if (form === 'hogyo' || form === 'yosemune') { g.set(tileish ? SURF.TILE : SURF.BRONZE, tint); g.push().translate((X0 + X1) / 2, top - .1, zR); g.lathe([[.34, 0], [.34, .22], [.26, .26], [.26, .34], [.16, .4], [.22, .5], [.2, .64], [.05, .82], [0, .86]].map(([a, b]) => [a * (o.finial ?? 1), b * (o.finial ?? 1)]), k.lod ? 5 : 12); g.pop(); }
  // gables
  if (form === 'kirizuma' || form === 'irimoya') { const N = k.lod ? 2 : 6, x = form === 'kirizuma' ? 0 : xa + .62, dn = form === 'kirizuma' ? eave : dg, edge = form === 'kirizuma' ? 0 : dg; const { surf = SURF.PLASTER, tint: gt = TINT.white, struts = true, window: win } = gable;
    const S = []; for (let i = 0; i <= N; i++) { const d = edge + (run - edge) * i / N; S.push([Z0 - d, q(d) - .005]); } for (let i = N - 1; i >= 0; i--) { const d = edge + (run - edge) * i / N; S.push([Z1 + d, q(d) - .005]); }
    for (const [gx, vx, dir] of [[x, form === 'kirizuma' ? X0 : xa, -1], [W - x, form === 'kirizuma' ? X1 : xb, 1]]) { const f = k.faces(dir, 0); 
      const inn = S.filter(([z, h]) => h >= q(dn) - .01).map(([z, h]) => [z, h - .06]); const P = form === 'kirizuma' ? [[-D, y - .4], [0, y - .4], [0, y - .05], ...inn.filter(p => p[0] < -.01 && p[0] > -D + .01), [-D, y - .05]] : [[Z1 + dg, q(dg) - .25], [Z0 - dg, q(dg) - .25], ...inn]; g.set(surf, gt, { ao: f === 'back' ? .7 : .86 }); sideShape(g, gx, P, dir);
      bargeboard(k, vx, dir, S, { wood: o.barge ?? wood, surf: o.bargeSurf, gold, verge: tileish ? cover : null, tint, h: o.bargeH ?? .24, pendant: f !== 'back' && o.pendant !== false });
      if (!k.lod && f !== 'back') { // underside of the verge, struts of the gable wall
        for (let i = 0; i < S.length - 1; i++) { const a = S[i], b = S[i + 1], w0 = Math.min(vx, gx), w1 = Math.max(vx, gx); g.set(SURF.WOOD_CEDAR, shade(wood, .8), { ao: .55 }); g.quad([w1, a[1] - .05, a[0]], [w0, a[1] - .05, a[0]], [w0, b[1] - .05, b[0]], [w1, b[1] - .05, b[0]]); }
        if (struts) { g.set(SURF.WOOD_BEAM, wood); const c = gx + dir * .03, base = form === 'kirizuma' ? y - .02 : q(dg) + .1, half = form === 'kirizuma' ? D / 2 : B / 2 - dg; bar(g, [c, base, zR + half], [c, base, zR - half], .08, .18); bar(g, [c, base, zR], [c, top - .2, zR], .1, .14, { ends: 0 }); for (const s of [-.5, .5]) if (half > 1.6) bar(g, [c, base, zR + half * s], [c, yE + lw.h(run - half * .5) - .25, zR + half * s], .1, .12, { ends: 0 }); if (half > 1.6) bar(g, [c, base + (top - base) * .42, zR + half * .56], [c, base + (top - base) * .42, zR - half * .56], .07, .13); }
        if (win) { const r = win; g.set(SURF.WOOD_BEAM, wood); g.push().translate(gx + dir * .02, y + (top - y) * .28, zR).rotateY(dir * HP); g.box(-r / 2 - .06, -.06, 0, r / 2 + .06, r + .06, .06, { skip: '-z' }); g.set(SURF.LATTICE, wood, { seed: seed * 7 }).quad([-r / 2, 0, .065], [r / 2, 0, .065], [r / 2, r, .065], [-r / 2, r, .065], { uv: [0, 0, 1, 1] }); g.pop(); } }
    } }
  return { top, run, eaveY: yE, X0, X1, Z0, Z1, h: q };
}
// ridge of a thatched roof: bark saddle held by bamboo and crossed logs
function thatchRidge(k, x0, x1, y, z) { const g = k.g; sweep(g.set(SURF.THATCH, '#b9ab93'), [[x0 - .1, y - .12, z], [x1 + .1, y - .12, z]], [[-.62, -.42], [-.5, -.5], [.5, -.5], [.62, -.42], [.36, .02], [.12, .16], [-.12, .16], [-.36, .02]], { caps: 'ab', smooth: true }); if (k.lod) return; g.set(SURF.BAMBOO, '#c9b684'); for (const [s, h] of [[-.5, -.28], [.5, -.28], [-.24, .06], [.24, .06]]) g.cyl([x0 - .25, y - .12 + h, z + s], [x1 + .25, y - .12 + h, z + s], .035, .035, 6); const n = Math.max(2, Math.round((x1 - x0) / 1.3)); g.set(SURF.WOOD_BEAM, TINT.mid); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; for (const s of [-1, 1]) bar(g, [x + s * .02, y + .34, z - s * .24], [x + s * .02, y - .56, z + s * .64], .1, .1); } }

// Roof that runs round a smaller upper storey (castles, pagodas): walls W x D below, slopes from the eaves up to `inset` metres inside the wall. Returns the height of its upper edge
export function skirt(k, { W, D, y, eave = 1.2, inset = 1, pitch = .48, sag = .12, lift = .22, cover = 'hon', tint = '#fff', wood = TINT.mid, seed = 1, crest = 'key', double = false, detail, rafter = .42, faces = 'frbl', hipEnd = 'coin' }) {
  const g = k.g, run = eave + inset, X0 = -eave, X1 = W + eave, Z0 = eave, Z1 = -D - eave, L = X1 - X0, B = Z0 - Z1, lw = law({ run, pitch, sag, lift, R: Math.min(3.4, Math.min(L, B) / 2) }), yE = y - lw.h(eave) - .02, cut = d => d, hi = seen(k, yE, pitch);
  for (const [n, x, z, r, len] of [['f', X0, Z0, 0, L], ['b', X1, Z1, PI, L], ['r', X1, Z0, HP, B], ['l', X0, Z1, -HP, B]]) { if (!faces.includes(n)) continue; k.push().translate(x, yE, z).rotateY(r); const f = k.faces(0, 1), q = k.lod ? 0 : detail ?? (f === 'back' ? 0 : hi ? 2 : 1), yAt = (a, d) => lw.h(d) + lw.l(Math.min(a, len - a), d);
    slope(k, lw, len, run, { cutA: cut, cover, detail: k.snow ? Math.min(q, 1) : q, tint, seed: seed + r * 3 | 0, crest }); if (k.snow) snowOn(k, yAt, len, run, cut, cut, seed); under(k, yAt, len, { cutA: cut, eave, wood, detail: f === 'back' ? 0 : 1, double, cover, step: rafter }); if (!k.lod && f !== 'back' && COVER[cover]) mould(g.set(SURF.TILE, shade(tint, .9)), [[.16 - run, lw.H + .02], [.16 - run, lw.H + .1], [.08 - run, lw.H + .2], [-run, lw.H + .2]], run, len - run, { ends: false }); k.pop(); }
  const N = k.lod ? 1 : 4; for (const [sx, sz] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { if (!faces.includes(sz ? 'b' : 'f') && !faces.includes(sx ? 'r' : 'l')) continue; const p = Array.from({ length: N + 1 }, (_, i) => { const d = .06 + (run - .06) * i / N; return [sx ? X1 - d : X0 + d, yE + lw.h(d) + lw.l(d, d) + .04, sz ? Z1 + d : Z0 - d]; }); if (COVER[cover]) ridge(k, p, { w: .22, layers: 1, tint, end: k.lod ? null : hipEnd, ends: 'a', scale: .8 }); else sweep(g.set(SHEET[cover].surf, SHEET[cover].tint), p, ring(.1, 6), { smooth: true, caps: 'a' }); }
  return yE + lw.H; }

// Lean-to roof against a wall (z = 0) from x0 to x1: y = height at the wall, out = depth, pitch. brackets: arms or posts that carry it
export function hisashi(k, { x0 = 0, x1, y, out = 1, pitch = .36, cover = 'san', tint = '#fff', wood = TINT.mid, seed = 1, crest = 'coin', brackets = 1.8, detail, ends = 'ab', ridgeTile = true } = {}) {
  const g = k.g, L = x1 - x0, lw = law({ run: out, pitch, sag: .06 }), f = k.faces(0, 1), q = k.lod ? 0 : detail ?? (f === 'back' ? 0 : seen(k, y - out * pitch, pitch) ? 2 : 1), none = () => 0, yAt = (a, d) => lw.h(d);
  k.push().translate(x0, y - lw.H, out); slope(k, lw, L, out, { cutA: none, cover, detail: k.snow ? Math.min(q, 1) : q, tint, seed, crest }); if (k.snow) snowOn(k, yAt, L, out - .05, none, none, seed); under(k, yAt, L, { eave: out, wood, detail: q ? 1 : 0, step: .45 });
  if (!k.lod) for (const [x, d] of [[0, -1], [L, 1]]) { if (!ends.includes(d < 0 ? 'a' : 'b')) continue; const S = [[0, lw.h(0)], [-out / 2, lw.h(out / 2)], [-out, lw.H]]; sweep(g.set(SURF.WOOD_BEAM, wood), S.map(([z, h]) => [x + d * .01, h, z]), rect(.05, .17, -.075), { caps: 'a' }); if (COVER[cover]) sweep(g.set(SURF.TILE, shade(tint, .92)), S.map(([z, h]) => [x - d * .05, h + .035, z]), Array.from({ length: 6 }, (_, i) => { const a = i / 5 * PI; return [Math.cos(a) * .075, Math.sin(a) * .08]; }), { closed: false, smooth: true, caps: '' }); }
  k.pop(); if (k.lod) return;
  if (ridgeTile && COVER[cover]) mould(g.set(SURF.TILE, shade(tint, .9)), [[.10, y + .02], [.12, y + .035], [.12, y + .075], [.085, y + .085], [.10, y + .095], [.10, y + .135], [.03, y + .19], [0, y + .19]], x0, x1);
  if (brackets) { const n = Math.max(1, Math.round(L / brackets)), yb = y - lw.H - .02; g.set(SURF.WOOD_BEAM, wood); beamX(g, x0, x1, yb + .30 * pitch - .10 + .02, out - .30, .12, .09); for (let i = 0; i <= n; i++) { const x = x0 + .07 + (L - .14) * i / n; bar(g, [x, yb - .10, 0], [x, yb + .02, out - .22], .09, .13, { ends: 'b' }); bar(g, [x, yb - .62, .02], [x, yb - .10, out * .52], .07, .09, { ends: 0, ao: .8 }); } }
}

// Curved gable (karahafu) that looks to +z over x 0..W: y = level of its low ends, h = rise of the bow, out = how far it stands out of the wall (z = 0), back = how far it runs behind it
export function karahafu(k, { W, y, h = W * .17, out = 1.4, back = .8, cover = 'hon', tint = '#fff', wood = TINT.dark, surf = SURF.WOOD_BEAM, gold = true, wall: fill = TINT.white, eave = .5 }) {
  const g = k.g, a = W / 2 + eave, N = k.lod ? 8 : k.mid ? 14 : 24, f = t => { const u = Math.abs(t); return h * (u < .52 ? 1 - 1.55 * u * u : Math.max(0, .581 * Math.pow(Math.max(0, (1 - u) / .48), 1.75)) + .0) + .07 * h * Math.max(0, u - .8) / .2; };
  const P = Array.from({ length: N + 1 }, (_, i) => { const t = -1 + 2 * i / N; return [W / 2 + t * a, y + f(t)]; }), path = z => P.map(([x, v]) => [x, v, z]);
  // skin with rolls running down from the ridge line, then the edge
  const S = COVER[cover] ? SURF.KAWARA : SHEET[cover].surf; g.set(S, tint); for (let i = 0; i < N; i++) { const p = P[i], q = P[i + 1]; g.quad([p[0], p[1] + .16, out + .04], [q[0], q[1] + .16, out + .04], [q[0], q[1] + .16, -back], [p[0], p[1] + .16, -back], { uv: [0, i * a * 2 / N, out + back, (i + 1) * a * 2 / N] }); }
  if (!k.lod && COVER[cover]) { const m = Math.round((out + back) / (k.mid ? .6 : .3)); for (let j = 0; j <= m; j++) { const z = out - (out + back) * j / m; sweep(g.set(SURF.TILE, shade(tint, .84 + .2 * hash(j, 1, 7))), P.map(([x, v]) => [x, v + .17, z]), Array.from({ length: 5 }, (_, i) => { const b = i / 4 * PI; return [Math.cos(b) * .07, Math.sin(b) * .075]; }), { closed: false, smooth: true }); } }
  sweep(g.set(SURF.TILE, shade(tint, .8)), path(out + .02), [[-.05, .02], [.05, .02], [.05, .17], [-.05, .17]], { caps: 'ab' }); sweep(g.set(surf, wood), path(out - .04), [[-.05, -.26], [.05, -.26], [.05, .02], [-.05, .02]], { caps: 'ab' });
  if (k.lod) return y + h; sweep(g.set(surf, shade(wood, .8)), path(out - .12), [[-.03, -.18], [.03, -.18], [.03, .02], [-.03, .02]], {}); if (gold) { sweep(g.set(SURF.GOLD, '#fff'), P.filter((_, i) => Math.abs(i - N / 2) < 4).map(([x, v]) => [x, v, out + .016]), [[-.004, -.2], [.004, -.2], [.004, -.04], [-.004, -.04]], {}); }
  // boarded underside, filled gable with a carved wave, beam with a hollow-chamfered end
  g.set(SURF.WOOD_CEDAR, shade(wood, .8), { ao: .55 }); for (let i = 0; i < N; i++) { const p = P[i], q = P[i + 1]; g.quad([q[0], q[1], out], [p[0], p[1], out], [p[0], p[1], 0], [q[0], q[1], 0]); }
  g.set(SURF.PLASTER, fill, { ao: .7 }); g.shape([[W / 2 - a * .8, y - .05], [W / 2 + a * .8, y - .05], ...P.filter(([x]) => Math.abs(x - W / 2) < a * .8).reverse().map(([x, v]) => [x, v - .02])], [], .03, 1); bar(g.set(surf, wood), [-.15, y - .12, out * .8], [W + .15, y - .12, out * .8], .16, .3); bar(g, [W / 2, y + .02, out * .8], [W / 2, y + h - .1, out * .8], .16, .2, { ends: 0 });
  { const D = [[0, -.5], [.10, -.40], [.07, -.3], [.22, -.28], [.36, -.16], [.3, -.05], [.16, -.06], [.12, .05], [0, .1]], F = [...D, ...D.slice(1, -1).reverse().map(([x, v]) => [-x, v])].map(([x, v]) => [x * .9, v * .9]); g.push().translate(W / 2, y + h - .2, out + .02); g.set(gold ? SURF.GOLD : surf, gold ? '#fff' : wood); g.shape(F, [], .02, 1); g.pop(); }
  ridge(k, [[W / 2, y + h + .16, out + .06], [W / 2, y + h + .16, -back]], { layers: 3, w: .24, tint, end: 'wave', ends: 'a' }); return y + h;
}
