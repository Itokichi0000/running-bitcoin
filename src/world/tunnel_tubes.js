// GENESIS TUNNEL (S 680-800, brick + green riveted steel) and COLD STORAGE (S 940-1060, ribbed stainless steel). (owner: tunnel)
import { GeoBuilder } from '../gfx/geo.js';
import { makeRng } from '../util.js';
import { TUBE, IN } from './tunnel_light.js';
import { vault, band, tunnelProfile, profX, beam, rivet, rivetLine, quadX, signX, signZ } from './track_util.js';

const { W, SPRING, CROWN } = TUBE; const SK = { skip: '-y-z' };
export const wallX = y => profX(W, SPRING, CROWN, y);

// long pipes / trays common to both tubes, following the wall at height y
function run(g, y, off, r, L, seg = 6) { for (const s of [-1, 1]) { const x = s * (wallX(y) - off); g.cyl([x, y, 0], [x, y, -L], r, r, seg, { caps: false }); } }

export function tubeA(SURF, L = 60) {
  const g = new GeoBuilder(), rng = makeRng(680);
  // brick lining: courses run along the tunnel. darker, sootier towards the crown
  g.set(SURF.BRICK_TAN, '#b3a597'); const pr = tunnelProfile(W, SPRING, CROWN, -.35, 40, 0, (x, y) => y < 0 ? .5 : 1); vault(g, pr, 0, -L, { segs: 1 });
  // stone plinth course + string course at the springing
  for (const s of [-1, 1]) { g.set(SURF.CONCRETE, '#8f8578'); g.box(s * (W - .12), .9, -L, s * W, 1.75, 0, { skip: '-y-z' }); }
  for (let z = 0; z < L; z += 6) {
    const Z = -z, first = z === 0;
    // arched rib: riveted plate girder on the brick
    const o0 = tunnelProfile(W, SPRING, CROWN, -.35, 34, .02), o1 = tunnelProfile(W, SPRING, CROWN, -.35, 34, .3), o2 = tunnelProfile(W, SPRING, CROWN, -.35, 34, .36);
    g.set(SURF.PAINTED_METAL, '#41584f', { ao: .85 }); band(g, o0, o1, Z + .12, 1, .55, 1); g.set(SURF.RIVETED_STEEL, '#4a6359', { rough: -.08 }); vault(g, o2, Z + .24, Z - .24); band(g, o1, o2, Z + .24, 1); g.set(SURF.PAINTED_METAL, '#3a5047', { ao: .8 }); vault(g, o1.map(p => [p[0], p[1], -p[2], -p[3]]), Z + .24, Z + .1);
    for (const s of [-1, 1]) {
      // column: H section, plates and rivets, concrete shoe
      const X = s * 6.6; g.set(SURF.CONCRETE, '#8a847a', { ao: .85 }).bevelBox(X - .52, -.1, Z - .52, X + .52, .42, Z + .52, .06);
      g.set(SURF.PAINTED_METAL, '#3d544b', { ao: .8 }); g.box(X - .05, .42, Z - .24, X + .05, 9.35, Z + .24, { skip: '+y-y+z-z' });
      g.set(SURF.PAINTED_METAL, '#48635a', { rough: -.06, ao: .97 }); g.box(X - .27, .42, Z + .2, X + .27, 9.35, Z + .27, { skip: '+y-y', aoY: [.7, 1] }); g.box(X - .27, .42, Z - .27, X + .27, 9.35, Z - .2, { skip: '+y-y-z' });
      g.box(X - .4, .42, Z - .36, X + .4, .5, Z + .4, SK); g.box(X - .3, .5, Z + .27, X + .3, 1.35, Z + .3, SK); g.box(X - .3, 8.2, Z + .27, X + .3, 9.3, Z + .3, SK);
      g.set(SURF.PAINTED_METAL, '#526e64'); for (const d of [-.21, .21]) { rivetLine(g, X + d, .62, 1.28, Z + .3, .16, .03); rivetLine(g, X + d, 1.5, 8.1, Z + .27, .24, .027); rivetLine(g, X + d, 8.3, 9.2, Z + .3, .16, .03); }
      // knee braces to the cross beam and out to the wall, strut
      g.set(SURF.PAINTED_METAL, '#435c52'); beam(g, [X - s * .1, 7.5, Z], [X - s * 2.0, 9.45, Z], .2, .16); beam(g, [X + s * .1, 7.7, Z], [X + s * 1.8, 9.45, Z], .18, .14);
      g.box(X, 9.4, Z - .13, s * (wallX(9.6) - .2), 9.75, Z + .13, { skip: '-z' });
      // longitudinal girder over the columns
      if (first) { g.set(SURF.RIVETED_STEEL, '#40584f'); const a = X - .16, b = X + .16; g.quad([b, 9.3, -L], [a, 9.3, -L], [a, 9.3, 0], [b, 9.3, 0]); quadX(g, a, 9.3, 9.95, 0, -L, -1); quadX(g, b, 9.3, 9.95, 0, -L, 1); }
      // small signal lamp on the column, facing the runner
      if (z % 12 === 0) { const y = 5.15, c = (z / 12 + (s > 0 ? 1 : 0)) % 3 === 1 ? '#ff3422' : '#28ff93'; g.set(SURF.PAINTED_METAL, '#1c2220').box(X - .15, y - .3, Z + .27, X + .15, y + .3, Z + .42, SK); g.set(SURF.LIGHT, c, { emit: 26 }).box(X - .075, y - .02, Z + .42, X + .075, y + .13, Z + .44, SK); }
    }
    // cross beam: lattice-stiffened plate girder with three fluorescent battens under it
    g.set(SURF.RIVETED_STEEL, '#465f56'); g.box(-6.45, 9.42, Z - .06, 6.45, 9.98, Z + .06, { skip: '-z+y', aoY: [.8, 1] }); g.set(SURF.PAINTED_METAL, '#4d675d'); g.box(-6.45, 9.36, Z - .2, 6.45, 9.43, Z + .2, { skip: '-z' }); g.box(-6.45, 9.97, Z - .2, 6.45, 10.04, Z + .2, { skip: '-z' });
    for (let x = -5.6; x <= 5.7; x += 1.6) g.box(x - .03, 9.43, Z + .06, x + .03, 9.97, Z + .19, SK);
    for (const x of [-3.7, 0, 3.7]) { g.set(SURF.PAINTED_METAL, '#c8c8c0', { ao: .9 }).box(x - 1.25, 9.24, Z - .1, x + 1.25, 9.34, Z + .1, { skip: '-z' }); g.set(SURF.LIGHT, '#fff0d8', { emit: 24 }).box(x - 1.2, 9.17, Z - .07, x + 1.2, 9.24, Z + .07, { skip: '-z+y' }); }
    // struts carrying the crown between ribs
    // ---- wall bay, centre at z+3 ----
    const C = Z - 3;
    for (const s of [-1, 1]) {
      const lx = s * (W - .02); // square lamp in a bronze frame
      g.set(SURF.PAINTED_METAL, '#4a4032').box(lx - s * .2, 3.66, C - .3, lx, 4.24, C + .3, { skip: '-y' }); g.set(SURF.LIGHT, '#ffdfae', { emit: 22 }).box(lx - s * .24, 3.72, C - .24, lx - s * .2, 4.18, C + .24, {});
      // cable tray with tubes on it
      const ty = 5.62, tx = s * (wallX(ty) - .02); g.set(SURF.PAINTED_METAL, '#8d8a80', { ao: .9 }).box(tx - s * .4, ty + .02, Z - 6, tx, ty + .1, Z, { skip: '-z' }); g.box(tx - s * .4, ty + .1, Z - 6, tx - s * .37, ty + .22, Z, { skip: '-y-z' });
      for (const d of [.35, 3.35]) { g.set(SURF.PAINTED_METAL, '#d8d6cc').box(tx - s * .46, ty - .06, Z - d - 2.35, tx - s * .3, ty + .02, Z - d, { skip: '-z' }); g.set(SURF.LIGHT, '#ffeccb', { emit: 26 }).box(tx - s * .44, ty - .11, Z - d - 2.3, tx - s * .32, ty - .06, Z - d - .05, { skip: '+y-z' }); }
      g.set(SURF.RUBBER, '#2b2a28'); for (let k = 0; k < 3; k++) { const x = tx - s * (.09 + k * .09); beam(g, [x, ty + .13, Z], [x, ty + .13, Z - 6], .05, .05); }
      // brackets + junction boxes
      g.set(SURF.PAINTED_METAL, '#3a4a44'); for (const y of [6.95, 7.75, 8.25]) { const x = s * wallX(y); g.box(x - s * .42, y - .16, Z - 3.03, x + s * .1, y - .1, Z - 2.97, SK); }
      const r = rng(); if (r < .3) { g.set(SURF.PAINTED_METAL, rng.pick(['#6d756c', '#8a8a80', '#54625b'])).bevelBox(lx - s * .3, 1.95, C + 1.2, lx, 2.95, C + 2, .02); g.set(SURF.PAINTED_METAL, '#6c6c66'); beam(g, [lx - s * .1, 2.95, C + 1.6], [lx - s * .1, ty, C + 1.6], .06, .06); }
      else if (r < .48) { g.set(SURF.PAINTED_METAL, '#8c1d14', { rough: -.2 }).bevelBox(lx - s * .24, 1.9, C - 1.9, lx, 2.75, C - 1.35, .02); g.set(SURF.PLAIN, '#e9e2d0').box(lx - s * .245, 2.2, C - 1.75, lx - s * .24, 2.45, C - 1.5, {}); }
      else if (r < .66) { g.set(SURF.PAINTED_METAL, '#35463e').box(lx - s * .1, .95, C - 2.3, lx, 3.2, C - 1.2, { skip: '-y' }); g.set(SURF.CONCRETE, '#a49a8a').box(lx - s * .16, 3.2, C - 2.5, lx, 3.45, C - 1.0, {}); g.set(SURF.LIGHT, '#39ff9c', { emit: 7 }).box(lx - s * .2, 3.55, C - 2.05, lx - s * .12, 3.8, C - 1.45, {}); }
    }
  }
  // pipes: red cable, grey conduits
  g.set(SURF.PAINTED_METAL, '#c31f17', { rough: -.2 }); run(g, 7.0, .3, .085, L, 7); g.set(SURF.PAINTED_METAL, '#8f8f88', { rough: -.15 }); run(g, 7.82, .3, .06, L); g.set(SURF.PAINTED_METAL, '#a5a49b', { rough: -.2 }); run(g, 8.34, .32, .1, L, 7); g.set(SURF.PAINTED_METAL, '#6f706b'); run(g, 6.4, .2, .035, L, 5);
  return g;
}

export function tubeB(SURF, L = 60) {
  const g = new GeoBuilder(), rng = makeRng(940);
  // ribbed stainless lining above y = 5.2 : panels between rolled ribs
  const full = tunnelProfile(W, SPRING, CROWN, -.35, 44), up = full.filter(p => p[1] >= 5.0); g.set(SURF.STEEL_BRUSHED, '#a9b0b6', { rough: .06 }); vault(g, up, 0, -L, { segs: 1, swap: false });
  for (let z = .5; z < L; z += 1) { const major = Math.abs((z + 2) % 5 - 2.5) < .1; const h = major ? .3 : .09, w = major ? .2 : .06; const p = tunnelProfile(W, SPRING, CROWN, -.35, 40, h).filter(q => q[1] > 4.95), b0 = tunnelProfile(W, SPRING, CROWN, -.35, 40, 0).filter(q => q[1] > 4.95); const n = Math.min(p.length, b0.length);
    g.set(SURF.STEEL_BRUSHED, major ? '#8d959b' : '#c3c9cd', { rough: major ? .1 : -.04 }); vault(g, p, -z + w / 2, -z - w / 2, { swap: false }); band(g, b0.slice(0, n), p.slice(0, n), -z + w / 2, 1, .5, 1); }
  for (const s of [-1, 1]) {
    // teal wall of safe-deposit boxes in steel portals
    const x = s * (W - .02); g.set(IN.DEPOSIT, '#58736c', { ao: .95 }); quadX(g, x, 1.35, 4.95, 0, -L, -s); g.set(SURF.PAINTED_METAL, '#3b4f4a'); quadX(g, x, -.35, 1.35, 0, -L, -s, { ao: [.6, .6, 1, 1] });
    g.set(SURF.STEEL_BRUSHED, '#b7bcc0', { rough: -.05 }); g.box(x - s * .12, 1.22, -L, x, 1.36, 0, SK); g.box(x - s * .16, 4.9, -L, x, 5.12, 0, { skip: '-z' });
    for (let z = 0; z < L; z += 5) { g.set(SURF.STEEL_BRUSHED, '#a3aab0', { rough: .02 }).box(x - s * .2, .95, -z - .22, x, 4.95, -z + .22, { skip: '-z-y', aoY: [.7, 1] }); g.set(SURF.STEEL_BRUSHED, '#d8b468', { rough: -.1 }); for (const y of [1.5, 2.6, 3.7, 4.6]) g.cyl([x - s * .2, y, -z], [x - s * .25, y, -z], .05, .035, 6); }
    // light strip under the tray
    const ty = 5.42, tx = s * (wallX(ty) - .02); g.set(SURF.STEEL_BRUSHED, '#9aa2a6').box(tx - s * .42, ty + .02, -L, tx, ty + .12, 0, { skip: '-z' }); for (let z = .3; z < L; z += 2.5) g.set(SURF.LIGHT, '#fff8ee', { emit: 28 }).box(tx - s * .42, ty - .07, -z - 2.2, tx - s * .3, ty + .02, -z, { skip: '+y-z' });
    for (let z = 5; z < L; z += 10) {
      const k = ((z - 5) / 10 + (s > 0 ? 1 : 0)) % 3; // exit signs, fire cabinets, doors
      g.set(SURF.PAINTED_METAL, '#1b2b28').box(x - s * .1, 3.2, -z - 1.4, x, 3.66, -z - .5, {}); g.surf(SURF.SIGN).tint('#fff').ao(1).emit(7); signX(g, 'tn-exit', x - s * .105, 3.43, -z - .95, .82, .38, -s);
      if (k === 0) { g.set(SURF.PAINTED_METAL, '#a81c14', { rough: -.25 }).bevelBox(x - s * .3, 1.75, -z + .9, x, 2.75, -z + 1.6, .03); g.set(SURF.PLAIN, '#efe8d8').box(x - s * .305, 2.35, -z + 1.05, x - s * .3, 2.55, -z + 1.45, {}); }
      if (k === 1) { g.set(SURF.PAINTED_METAL, '#1a3836').box(x - s * .06, .95, -z - 1.6, x, 3.1, -z - .35, { skip: '-y' }); g.set(SURF.STEEL_BRUSHED, '#c0c4c6'); g.box(x - s * .12, .95, -z - 1.72, x, 3.18, -z - 1.6, SK); g.box(x - s * .12, .95, -z - .35, x, 3.18, -z - .23, SK); g.cyl([x - s * .06, 2, -z - .6], [x - s * .14, 2, -z - .6], .05, .05, 6); }
    }
  }
  // light rings: white tube in a steel channel, following the vault
  for (let z = 5; z < L; z += 10) { const a = tunnelProfile(W, SPRING, CROWN, -.35, 44, .06).filter(p => p[1] > 5.3), b = tunnelProfile(W, SPRING, CROWN, -.35, 44, .34).filter(p => p[1] > 5.3), c = tunnelProfile(W, SPRING, CROWN, -.35, 44, .42).filter(p => p[1] > 5.3); const n = Math.min(a.length, b.length, c.length);
    g.set(SURF.STEEL_BRUSHED, '#d3d8dc'); band(g, a.slice(0, n), b.slice(0, n), -z + .16, 1, .6, 1); vault(g, b, -z + .16, -z - .16, { swap: false }); g.set(SURF.LIGHT, '#fffaf2', { emit: 26 }); vault(g, c, -z + .055, -z - .055); band(g, b.slice(0, n), c.slice(0, n), -z + .055, 1); }
  // hanging tubes along the tunnel at the shoulders
  for (let z = 1; z < L; z += 10) for (const s of [-1, 1]) { const y = 10.6, x = s * (wallX(y) - .5); g.set(SURF.PAINTED_METAL, '#c9ced0').box(x - .1, y, -z - 2.6, x + .1, y + .07, -z, { skip: '-z' }); g.set(SURF.LIGHT, '#fffaf2', { emit: 24 }).box(x - .07, y - .06, -z - 2.55, x + .07, y, -z - .05, { skip: '-z+y' }); g.set(SURF.STEEL_BRUSHED, '#999'); for (const d of [.3, 2.3]) beam(g, [x, y + .05, -z - d], [x + s * .1, y + .7, -z - d], .03, .03); }
  g.set(SURF.PAINTED_METAL, '#c31f17', { rough: -.2 }); run(g, 6.55, .32, .1, L, 8); g.set(SURF.STEEL_BRUSHED, '#c7ccd0'); run(g, 7.25, .3, .06, L); run(g, 7.75, .32, .09, L, 7); g.set(SURF.STEEL_BRUSHED, '#dfe3e6'); run(g, 8.7, .3, .11, L, 8);
  return g;
}
