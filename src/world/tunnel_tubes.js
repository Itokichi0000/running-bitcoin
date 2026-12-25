// GENESIS TUNNEL (S 680-800, brick + green riveted steel) and COLD STORAGE (S 940-1060, ribbed stainless steel). (owner: tunnel)
import { GeoBuilder } from '../gfx/geo.js';
import { makeRng } from '../util.js';
import { TUBE, IN } from './tunnel_light.js';
import { vault, band, tunnelProfile, profX, beam, quadX, signX } from './track_util.js';

const { W, SPRING, CROWN } = TUBE; const SK = { skip: '-y-z' };
export const wallX = y => profX(W, SPRING, CROWN, y);

// long pipes / trays common to both tubes, following the wall at height y
function run(g, y, off, r, L, seg = 6) { for (const s of [-1, 1]) { const x = s * (wallX(y) - off); g.cyl([x, y, 0], [x, y, -L], r, r, seg, { caps: false }); } }

// one module = 6 m bay: arched rib, pair of columns with a cross beam and three battens, wall lamp in the middle of the bay.
// until: columns (every second rib) and cross beams stand in z < until; behind that the vault is clear, so that the station hall shows in the mouth of the tube
export function tubeA(SURF, L = 60, until = 60) {
  const g = new GeoBuilder(), rng = makeRng(680), G1 = '#25352e', G2 = '#1f2d27', smooth = { rough: -.24 };
  // brick lining: courses run along the tunnel, sooty towards the crown
  g.set(SURF.BRICK_BROWN, '#86897a'); vault(g, tunnelProfile(W, SPRING, CROWN, -.35, 40, 0, (x, y) => y < 0 ? .5 : 1 - .45 * Math.max(0, (y - 5) / 8)), 0, -L, { segs: 1 });
  for (const s of [-1, 1]) { g.set(SURF.CONCRETE, '#7d7366'); g.box(s * (W - .12), .9, -L, s * W, 1.75, 0, { skip: '-y-z' }); }   // plinth course
  const o0 = tunnelProfile(W, SPRING, CROWN, -.35, 34, .02), o1 = tunnelProfile(W, SPRING, CROWN, -.35, 34, .34), o2 = tunnelProfile(W, SPRING, CROWN, -.35, 34, .40), out = o1.map(p => [p[0], p[1], -p[2], -p[3]]);
  for (let z = 0; z < L; z += 6) {
    const Z = -z, beamed = z < until, cols = beamed && z % 12 === 0 && L > 6;
    // arched rib: a deep, smooth I section on the brick
    g.set(SURF.PLAIN, G2, { ao: .85, ...smooth }); band(g, o0, o1, Z + .09, 1, .5, 1); g.set(SURF.PLAIN, G1, smooth); vault(g, o2, Z + .25, Z - .25); band(g, o1, o2, Z + .25, 1); g.set(SURF.PLAIN, G2, { ao: .7, ...smooth }); vault(g, out, Z + .25, Z + .07);
    for (const s of [-1, 1]) {
      const X = s * 7.12; if (cols) {
        g.set(SURF.CONCRETE, '#7d776d', { ao: .85 }).bevelBox(X - .46, -.1, Z - .5, X + .46, .42, Z + .5, .06);
        // column: welded box with softly bevelled corners, base and cap plates
        g.set(SURF.PLAIN, G1, smooth); const c = .27, b = .055, pr = [[-c, c - b], [-c, -c + b], [-c + b, -c], [c - b, -c], [c, -c + b], [c, c - b], [c - b, c], [-c + b, c]];
        for (let i = 0; i < 8; i++) { const [ax, az] = pr[i], [bx, bz] = pr[(i + 1) % 8]; if (az < 0 && bz < 0 && Math.abs(az - bz) < .01) continue; g.quad([X + ax, .42, Z - az], [X + bx, .42, Z - bz], [X + bx, 9.35, Z - bz], [X + ax, 9.35, Z - az], { ao: [.6, .6, 1, 1] }); }
        for (let i = 0; i < 8; i++) { const [ax, az] = pr[(i + 1) % 8], [bx, bz] = pr[i]; if (Math.max(az, bz) < .1) continue; g.quad([X + ax, .42, Z + az], [X + bx, .42, Z + bz], [X + bx, 9.35, Z + bz], [X + ax, 9.35, Z + az], { ao: [.6, .6, 1, 1] }); }
        g.set(SURF.PLAIN, G2, smooth); g.box(X - .4, .42, Z - .42, X + .4, .5, Z + .42, SK); g.box(X - .33, .5, Z - .33, X + .33, 1.2, Z + .33, { skip: '-y-z' }); g.box(X - .36, 9.12, Z - .36, X + .36, 9.36, Z + .36, { skip: '-z' });
        // knee braces to the cross beam and out to the wall
        g.set(SURF.PLAIN, G1, smooth); beam(g, [X - s * .1, 8.2, Z], [X - s * 1.3, 9.45, Z], .22, .18); beam(g, [X + s * .1, 8.2, Z], [X + s * 1.3, 9.45, Z], .22, .18);
        // small signal lamp on every second column
        if (z % 24 === 12) { const y = 5.15, k = (z / 12 + (s > 0 ? 1 : 0)) % 4 === 1; g.set(SURF.PAINTED_METAL, '#171c1a').box(X - .13, y - .24, Z + .27, X + .13, y + .24, Z + .40, SK); g.set(SURF.LIGHT, k ? '#ff3422' : '#34ffa0', { emit: k ? 12 : 15 }).box(X - .055, y - .01, Z + .40, X + .055, y + .10, Z + .42, SK); }
      }
      if (!beamed) continue;
      g.set(SURF.PLAIN, G1, smooth).box(X, 9.4, Z - .13, s * (wallX(9.6) - .2), 9.75, Z + .13, { skip: '-z' });
      if (z === 0) { g.set(SURF.PLAIN, G2, smooth); const a = X - .17, b = X + .17, e = -Math.min(L, until); g.quad([b, 9.3, e], [a, 9.3, e], [a, 9.3, 0], [b, 9.3, 0]); quadX(g, a, 9.3, 9.95, 0, e, -1); quadX(g, b, 9.3, 9.95, 0, e, 1); }   // longitudinal girder
    }
    // cross beam with stiffeners and three fluorescent battens under it
    if (beamed) { g.set(SURF.PLAIN, G2, smooth); g.box(-6.95, 9.42, Z - .06, 6.95, 9.98, Z + .06, { skip: '-z+y', aoY: [.8, 1] }); g.tint(G1); g.box(-6.95, 9.36, Z - .2, 6.95, 9.43, Z + .2, { skip: '-z' }); g.box(-6.95, 9.97, Z - .2, 6.95, 10.04, Z + .2, { skip: '-z' });
    for (let x = -4.8; x <= 4.9; x += 1.6) g.box(x - .03, 9.43, Z + .06, x + .03, 9.97, Z + .19, SK);
    for (const x of [-3.7, 0, 3.7]) { g.set(SURF.PAINTED_METAL, '#b9b9b0', { ao: .9 }).box(x - 1.32, 9.25, Z - .1, x + 1.32, 9.34, Z + .1, { skip: '-z' }); g.set(SURF.LIGHT, '#fff0d8', { emit: 11 }).box(x - 1.27, 9.20, Z - .04, x + 1.27, 9.25, Z + .04, { skip: '-z+y' }); }
    }
    // ---- wall bay, centre at z+3 ----
    const C = Z - 3;
    for (const s of [-1, 1]) {
      const lx = s * (W - .02); // square lamp in a bronze frame
      g.set(SURF.PAINTED_METAL, '#3a3228').box(lx - s * .2, 3.64, C - .33, lx, 4.30, C + .33, { skip: '-y' }); g.set(SURF.LIGHT, '#ffe2b8', { emit: 11 }).box(lx - s * .25, 3.71, C - .26, lx - s * .2, 4.23, C + .26, {});
      // short batten along the shoulder of the vault, throwing a cool fan of light on the brick
      { const y = 10.7, x = s * (wallX(y) - .42); g.set(SURF.PAINTED_METAL, '#8d8f8a').box(x - .11, y, C - .95, x + .11, y + .08, C + .95, { skip: '-z' }); g.set(SURF.LIGHT, '#fff4e4', { emit: 11 }).box(x - .06, y - .05, C - .9, x + .06, y, C + .9, { skip: '-z+y' }); g.set(SURF.PAINTED_METAL, G2); for (const d of [-.7, .7]) beam(g, [x, y + .05, C + d], [x + s * .12, y + .75, C + d], .03, .03); }
      // cable tray with a continuous line of tubes under it
      const ty = 5.62, tx = s * (wallX(ty) - .02); g.set(SURF.PAINTED_METAL, '#7d7b72', { ao: .9 }).box(tx - s * .4, ty + .02, Z - 6, tx, ty + .1, Z, { skip: '-z' }); g.box(tx - s * .4, ty + .1, Z - 6, tx - s * .37, ty + .22, Z, { skip: '-y-z' });
      for (const d of [.35, 3.35]) { g.set(SURF.PAINTED_METAL, '#c4c2b8').box(tx - s * .46, ty - .06, Z - d - 2.35, tx - s * .3, ty + .02, Z - d, { skip: '-z' }); g.set(SURF.LIGHT, '#ffeccb', { emit: 12 }).box(tx - s * .43, ty - .11, Z - d - 2.3, tx - s * .33, ty - .06, Z - d - .05, { skip: '+y-z' }); }
      g.set(SURF.RUBBER, '#2b2a28'); for (let k = 0; k < 3; k++) { const x = tx - s * (.09 + k * .09); beam(g, [x, ty + .13, Z], [x, ty + .13, Z - 6], .05, .05); }
      // brackets + junction boxes, fire cabinets, doors
      g.set(SURF.PAINTED_METAL, '#2c3a34'); for (const y of [6.95, 7.75, 8.45]) { const x = s * wallX(y); g.box(x - s * .42, y - .2, Z - 3.03, x + s * .1, y - .14, Z - 2.97, SK); }
      const r = rng(); if (r < .3) { g.set(SURF.PAINTED_METAL, rng.pick(['#565d55', '#6e6e66', '#434e48'])).bevelBox(lx - s * .3, 1.95, C + 1.2, lx, 2.95, C + 2, .02); g.set(SURF.PAINTED_METAL, '#5c5c56'); beam(g, [lx - s * .1, 2.95, C + 1.6], [lx - s * .1, ty, C + 1.6], .06, .06); }
      else if (r < .48) { g.set(SURF.PAINTED_METAL, '#8c1d14', { rough: -.2 }).bevelBox(lx - s * .24, 1.9, C - 1.9, lx, 2.75, C - 1.35, .02); g.set(SURF.PLAIN, '#e9e2d0').box(lx - s * .245, 2.2, C - 1.75, lx - s * .24, 2.45, C - 1.5, {}); }
      else if (r < .66) { g.set(SURF.PAINTED_METAL, '#2a3a32').box(lx - s * .1, .95, C - 2.3, lx, 3.2, C - 1.2, { skip: '-y' }); g.set(SURF.CONCRETE, '#8c8375').box(lx - s * .16, 3.2, C - 2.5, lx, 3.45, C - 1.0, {}); g.set(SURF.LIGHT, '#39ff9c', { emit: 6 }).box(lx - s * .2, 3.55, C - 2.05, lx - s * .12, 3.8, C - 1.45, {}); }
    }
  }
  // pipes: bold red main, grey conduits above it
  g.set(SURF.PAINTED_METAL, '#b3211a', { rough: -.2 }); run(g, 6.9, .30, .135, L, 8); g.set(SURF.PAINTED_METAL, '#7f7f78', { rough: -.15 }); run(g, 7.62, .3, .06, L); run(g, 7.95, .3, .045, L, 5); g.set(SURF.PAINTED_METAL, '#99988f', { rough: -.2 }); run(g, 8.62, .32, .12, L, 8); g.set(SURF.PAINTED_METAL, '#5f605b'); run(g, 6.35, .2, .035, L, 5);
  return g;
}

export function tubeB(SURF, L = 60) {
  const g = new GeoBuilder(), full = tunnelProfile(W, SPRING, CROWN, -.35, 44), up = full.filter(p => p[1] >= 5.0);
  // brushed lining above the walls: 2.5 m sheets, slightly pillowed (LINING), between dark rolled ribs
  g.set(IN.LINING, '#b4b7ba'); vault(g, up, 0, -L, { segs: 1, swap: false });
  for (let z = 0; z < L; z += 2.5) { const major = z % 10 === 0, h = major ? .26 : .13, w = major ? .30 : .15; const cut = (o, y) => tunnelProfile(W, SPRING, CROWN, -.35, 44, o).filter(q => q[1] > y), p = cut(h, 4.95), b0 = cut(0, 4.95), n = Math.min(p.length, b0.length);
    g.set(SURF.STEEL_BRUSHED, major ? '#6d6f70' : '#5d5f61', { rough: .1 }); vault(g, p, -z + w / 2, -z - w / 2, { swap: false }); g.ao(.7); band(g, b0.slice(0, n), p.slice(0, n), -z + w / 2, 1, .4, 1); }
  for (const s of [-1, 1]) {
    // lower wall: olive render under the lamps, safe-deposit boxes framed in steel, dark green plinth
    const x = s * (W - .02); g.set(SURF.STUCCO, '#7f8069'); quadX(g, x, 3.55, 4.95, 0, -L, -s); g.set(IN.DEPOSIT, '#64806f', { ao: .95 }); quadX(g, x, 1.35, 3.55, 0, -L, -s); g.set(SURF.PAINTED_METAL, '#2c4038'); quadX(g, x, -.35, 1.35, 0, -L, -s, { ao: [.6, .6, 1, 1] });
    g.set(SURF.STEEL_BRUSHED, '#8f9292', { rough: .1 }); g.box(x - s * .10, 1.24, -L, x, 1.36, 0, SK); g.box(x - s * .10, 3.5, -L, x, 3.62, 0, { skip: '-z' }); g.box(x - s * .16, 4.9, -L, x, 5.12, 0, { skip: '-z' });
    for (let z = 0; z < L; z += 5) g.set(SURF.PAINTED_METAL, '#33473f', { rough: -.1 }).box(x - s * .18, .95, -z - .2, x, 4.95, -z + .2, { skip: '-z-y', aoY: [.7, 1] });
    // tray with a line of tubes under it
    const ty = 5.42, tx = s * (wallX(ty) - .02); g.set(SURF.STEEL_BRUSHED, '#7e8385', { rough: .1 }).box(tx - s * .42, ty + .02, -L, tx, ty + .12, 0, { skip: '-z' }); for (let z = .3; z < L; z += 2.5) g.set(SURF.LIGHT, '#fff3e0', { emit: 17 }).box(tx - s * .41, ty - .05, -z - 2.05, tx - s * .31, ty + .02, -z, { skip: '+y-z' });
    for (let z = 5; z < L; z += 10) {
      const k = ((z - 5) / 10 + (s > 0 ? 1 : 0)) % 3; // exit signs, fire cabinets, doors
      g.set(SURF.PAINTED_METAL, '#1b2b28').box(x - s * .1, 3.86, -z - 1.45, x, 4.36, -z - .45, {}); g.surf(SURF.SIGN).tint('#fff').ao(1).emit(4.5); signX(g, 'tn-exit', x - s * .105, 4.11, -z - .95, .88, .41, -s);
      if (k !== 1) for (const d of k ? [1.2] : [1.0, 3.2]) { g.set(SURF.PAINTED_METAL, '#a01c14', { rough: -.25 }).bevelBox(x - s * .3, 1.75, -z + d - .35, x, 2.95, -z + d + .35, .03); g.set(SURF.PLAIN, '#efe8d8').box(x - s * .305, 2.45, -z + d - .2, x - s * .3, 2.65, -z + d + .2, {}); }
      if (k === 1) { g.set(SURF.PAINTED_METAL, '#16302a').box(x - s * .06, .95, -z - 1.6, x, 3.3, -z - .35, { skip: '-y' }); g.set(SURF.STEEL_BRUSHED, '#8f9494'); g.box(x - s * .12, .95, -z - 1.72, x, 3.38, -z - 1.6, SK); g.box(x - s * .12, .95, -z - .35, x, 3.38, -z - .23, SK); g.cyl([x - s * .06, 2, -z - .6], [x - s * .14, 2, -z - .6], .05, .05, 6); }
    }
  }
  // light rings every 20 m: slim opal tube in a shallow channel, following the vault
  for (let z = 10; z < L; z += 20) { const cut = o => tunnelProfile(W, SPRING, CROWN, -.35, 44, o).filter(p => p[1] > 5.3), a = cut(.06), b = cut(.36), c = cut(.42), n = Math.min(a.length, b.length, c.length);
    g.set(SURF.STEEL_BRUSHED, '#9a9c9d', { rough: .1 }); band(g, a.slice(0, n), b.slice(0, n), -z + .17, 1, .6, 1); vault(g, b, -z + .17, -z - .17, { swap: false }); g.set(SURF.LIGHT, '#fff6ea', { emit: 9 }); vault(g, c, -z + .045, -z - .045); band(g, b.slice(0, n), c.slice(0, n), -z + .045, 1); }
  // hanging battens along the tunnel at the shoulders
  for (let z = 1; z < L; z += 10) for (const s of [-1, 1]) { const y = 10.6, x = s * (wallX(y) - .5); g.set(SURF.PAINTED_METAL, '#a9adae').box(x - .1, y, -z - 2.6, x + .1, y + .07, -z, { skip: '-z' }); g.set(SURF.LIGHT, '#fff6ea', { emit: 17 }).box(x - .06, y - .05, -z - 2.55, x + .06, y, -z - .05, { skip: '-z+y' }); g.set(SURF.STEEL_BRUSHED, '#888'); for (const d of [.3, 2.3]) beam(g, [x, y + .05, -z - d], [x + s * .1, y + .7, -z - d], .03, .03); }
  g.set(SURF.PAINTED_METAL, '#b3211a', { rough: -.2 }); run(g, 6.5, .32, .13, L, 8); g.set(SURF.PAINTED_METAL, '#a3a5a3', { rough: -.2 }); run(g, 7.2, .3, .06, L); run(g, 7.6, .32, .08, L, 7); g.set(SURF.PAINTED_METAL, '#bdbdb8', { rough: -.2 }); run(g, 8.6, .3, .12, L, 8);
  return g;
}

// the same tube from more than 70 m away: thin tubes would break up into sparkling dots, so the lamps are drawn wide and dim
export function tubeBFar(SURF, L = 60) {
  const g = new GeoBuilder(), up = tunnelProfile(W, SPRING, CROWN, -.35, 30).filter(p => p[1] >= 5.0); g.set(IN.LINING, '#b0b3b6'); vault(g, up, 0, -L, { segs: 1, swap: false });
  const cut = (o, y) => tunnelProfile(W, SPRING, CROWN, -.35, 30, o).filter(q => q[1] > y);
  for (let z = 0; z < L; z += 5) { const a = cut(0, 4.95), b = cut(z % 10 ? .18 : .28, 4.95), n = Math.min(a.length, b.length); g.set(SURF.STEEL_BRUSHED, '#66686a', { rough: .2, ao: .8 }); vault(g, b, -z + .3, -z - .3, { swap: false }); band(g, a.slice(0, n), b.slice(0, n), -z + .3, 1); }
  for (const s of [-1, 1]) { const x = s * (W - .02); g.set(SURF.STUCCO, '#7f8069'); quadX(g, x, 3.55, 4.95, 0, -L, -s); g.set(SURF.STUCCO, '#4f655a', { ao: .95 }); quadX(g, x, 1.35, 3.55, 0, -L, -s); g.set(SURF.PAINTED_METAL, '#2c4038'); quadX(g, x, -.35, 1.35, 0, -L, -s, { ao: [.6, .6, 1, 1] });
    g.set(SURF.LIGHT, '#fff3e0', { emit: 3 }); quadX(g, s * (wallX(5.4) - .35), 5.32, 5.6, 0, -L, -s); g.set(SURF.PAINTED_METAL, '#8f1c16', { rough: 0 }); quadX(g, s * (wallX(6.5) - .3), 6.34, 6.66, 0, -L, -s); }
  for (let z = 10; z < L; z += 20) { const a = cut(.06, 5.3), c = cut(.42, 5.3), n = Math.min(a.length, c.length); g.set(SURF.LIGHT, '#fff6ea', { emit: 2.6 }); vault(g, c, -z + .22, -z - .22); band(g, a.slice(0, n), c.slice(0, n), -z + .22, 1); }
  return g;
}
