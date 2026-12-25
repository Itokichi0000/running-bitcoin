// The river world around the LIGHTNING BRIDGE (S 1060-1500). Everything except the bridge itself (|x| <= 16).
//   left : cove + quay with stone arcade, waterfront road, brick warehouses, dense downtown
//   right: open harbour towards the sun, far shore skyline, a second (hazy) suspension bridge, warehouse + copper pavilion on the landing
import * as THREE from 'three';
import { GeoBuilder, instanced, M4 } from '../gfx/geo.js';
import { GLSL_SKY } from '../gfx/glsl.js';
import { makeRng, mod } from '../util.js';
import { DECK, LOOP } from '../config.js';
import { F, building, beacon, pyramid, BRICKS } from './skyline_facade.js';
import { registerSign, signUV, signAspect, bitcoinB } from './signs.js';

const W = DECK.WATER_Y, Y0 = -7;
const txt = (c, s, font, x, y, col, max) => { c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; const w = c.measureText(s).width; c.save(); c.translate(x, y); if (max && w > max) c.scale(max / w, 1); c.fillText(s, 0, 0); c.restore(); };
registerSign('sky-nakamoto', 512, 128, (c, w, h) => { txt(c, 'NAKAMOTO', '118px Alfa', w / 2, 48, '#ffe3ac', 500); txt(c, 'WORKS  EST. 2009', '800 34px Inter', w / 2, 110, '#fff', 420); });
registerSign('sky-hashrate', 512, 144, (c, w, h) => { txt(c, 'HASHRATE', '108px Anton', w / 2, 52, '#ff7f73', 500); txt(c, 'POWER & LIGHT CO.', '800 38px Inter', w / 2, 125, '#fff4ea', 480); });
registerSign('sky-pier', 384, 72, (c, w, h) => { c.fillStyle = '#21404a'; c.fillRect(0, 0, w, h); txt(c, 'PIER 21 · SOUND MONEY', '600 44px Oswald', w / 2, h / 2 + 2, '#f3ead6', 360); });
registerSign('sky-ferry', 256, 48, (c, w, h) => { txt(c, 'SATOSHI  FERRY', '800 36px Inter', w / 2, h / 2 + 2, '#16334a', 240); });

// shorelines as [x, S]; land is to the left of the left line / right line encloses the landing on the right
const LEFT = [[-16, 1084], [-90, 1088], [-196, 1112], [-172, 1168], [-138, 1232], [-112, 1306], [-94, 1384], [-78, 1444], [-52, 1482], [-16, 1488]];
const RIGHT = [[16, 1488], [60, 1482], [116, 1474], [128, 1494], [130, 1640], [182, 1720], [420, 1790], [700, 1930], [900, 2150]];
const S0 = 1040;

export function buildRiver(ctx, mat, put) {
  const { world, mats, SURF } = ctx, z = S => -(S - S0); const chunkO = { behind: 70, far: 1000 };
  // --- quay walls + land surfaces ---------------------------------------------------------------
  const land = new GeoBuilder();
  const wall = (pts, flip) => { let u = 0; for (let i = 0; i < pts.length - 1; i++) { const [xa, sa] = pts[i], [xb, sb] = pts[i + 1], L = Math.hypot(xb - xa, sb - sa); const A = flip ? [xb, z(sb)] : [xa, z(sa)], B = flip ? [xa, z(sa)] : [xb, z(sb)]; const n = Math.max(1, Math.round(L / 36));
      for (let k = 0; k < n; k++) { const p = [A[0] + (B[0] - A[0]) * k / n, A[1] + (B[1] - A[1]) * k / n], q = [A[0] + (B[0] - A[0]) * (k + 1) / n, A[1] + (B[1] - A[1]) * (k + 1) / n], l = L / n; const arches = Math.max(1, Math.round(l / 9)) * 9;
        land.set(F.ARCADE, '#a3968a').quad([p[0], W - 1, p[1]], [q[0], W - 1, q[1]], [q[0], Y0, q[1]], [p[0], Y0, p[1]], { uv: [u, 0, u + arches, 18], ao: [.6, .6, 1, 1] }); u += arches; }
      const dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L, nx = -dz, nz = dx; land.set(F.PLAIN, '#b7ab99');       // coping + parapet
      const c = (o, y0, y1) => land.quad([A[0] + nx * o, y0, A[1] + nz * o], [B[0] + nx * o, y0, B[1] + nz * o], [B[0] + nx * o, y1, B[1] + nz * o], [A[0] + nx * o, y1, A[1] + nz * o]); c(.55, Y0 - .7, Y0 + 1.1); c(.02, Y0 - .7, Y0 + .1); land.quad([A[0] + nx * .55, Y0 + 1.1, A[1] + nz * .55], [B[0] + nx * .55, Y0 + 1.1, B[1] + nz * .55], [B[0] - nx * .1, Y0 + 1.1, B[1] - nz * .1], [A[0] - nx * .1, Y0 + 1.1, A[1] - nz * .1]); } };
  // walking along LEFT with increasing S the water is on the right hand side; along RIGHT on the left/outer side
  wall(LEFT, false); wall(RIGHT, false);
  const fan = (pts, tint, y) => { land.set(F.GROUND, tint); const s = new THREE.Vector2(); const c = pts.map(p => [p[0], z(p[1])]); const f = THREE.ShapeUtils.triangulateShape(c.map(p => new THREE.Vector2(p[0], p[1])), []); const id = c.map(p => land.v(p[0], y, p[1], 0, 1, 0, p[0], -p[1])); for (const [a, b, d] of f) { const A = c[a], B = c[b], C = c[d]; ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) > 0 ? land.tri(id[a], id[d], id[b]) : land.tri(id[a], id[b], id[d]); } };
  fan([...LEFT, [-16, 1562], [-700, 1562], [-700, 1040], [-16, 1040]], '#5b554d', Y0 - .06);
  fan([...RIGHT.slice(0, 5), [130, 1690], [62, 1690], [62, 1562], [16, 1562]], '#5b554d', Y0 - .06);
  fan([[130, 1640], [182, 1720], [420, 1790], [700, 1930], [900, 2150], [130, 2150]], '#57534c', Y0 - .1);
  // hill above the tunnel mouth
  land.set(F.GROUND, '#58543a'); for (const s of [-1, 1]) { const q = (a, b, c, d) => s > 0 ? land.quad(a, b, c, d) : land.quad(b, a, d, c); const X0 = 17.5 * s, X1 = 330 * s; q([X0, Y0, z(1082)], [X1, Y0, z(1096)], [X1, 23, z(1044)], [X0, 23, z(1050)]); q([X0, 23, z(1050)], [X1, 23, z(1044)], [X1, 25, z(1000)], [X0, 25, z(1000)]); }
  land.set(F.ARCADE, '#a3968a').quad([16, W - 1, z(1084)], [330, W - 1, z(1096)], [330, Y0, z(1096)], [16, Y0, z(1084)], { uv: [0, 0, 315, 18] }).quad([330, W - 1, z(1096)], [16, W - 1, z(1084)], [16, Y0, z(1084)], [330, Y0, z(1096)], { uv: [0, 0, 315, 18] });
  // --- finger piers with sheds on the left ---------------------------------------------------------
  const r = makeRng(2140); const pier = (x0, x1, S, w, shed) => { land.set(F.PLAIN, '#6d6052', { ao: .8 }).box(x0, W + 1.6, z(S) - w / 2, x1, W + 2.5, z(S) + w / 2); land.set(F.PLAIN, '#41392f', { ao: .5 }); for (let x = x0 + 1; x < x1; x += 5) for (const d of [-1, 1]) land.box(x - .35, W - 1, z(S) + d * (w / 2 - .4) - .35, x + .35, W + 2.9, z(S) + d * (w / 2 - .4) + .35, { skip: '-y' });
    if (shed) { const a = x0 + 6, b = x1 - 8, h = 7.5, y = W + 2.5; land.set(F.LOFT, shed, { seed: S }).box(a, y, z(S) - w * .36, b, y + h, z(S) + w * .36, { skip: '-y', aoY: [.6, 1] }); land.set(F.COPPER, '#6f7f78'); const zz = z(S), k = w * .39; land.quad([a - 1, y + h, zz + k], [b + 1, y + h, zz + k], [b + 1, y + h + 3.4, zz], [a - 1, y + h + 3.4, zz]).quad([b + 1, y + h, zz - k], [a - 1, y + h, zz - k], [a - 1, y + h + 3.4, zz], [b + 1, y + h + 3.4, zz]); land.set(F.LOFT, shed, { seed: S }); const g1 = land.v(b, y + h, zz + w * .36, 1, 0, 0, 0, 0), g2 = land.v(b, y + h, zz - w * .36, 1, 0, 0, w * .7, 0), g3 = land.v(b, y + h + 3.2, zz, 1, 0, 0, w * .35, 3); land.tri(g1, g2, g3); } };
  pier(-122, -44, 1338, 22, '#8c5a45'); pier(-98, -40, 1412, 18, '#5f7c80'); pier(-152, -74, 1262, 20, null);
  // quay lamps
  for (let S = 1118; S < 1480; S += 17) { let x = -1e3; for (let i = 0; i < LEFT.length - 1; i++) if (LEFT[i][1] <= S && LEFT[i + 1][1] >= S && LEFT[i + 1][0] > LEFT[i][0]) x = LEFT[i][0] + (LEFT[i + 1][0] - LEFT[i][0]) * (S - LEFT[i][1]) / (LEFT[i + 1][1] - LEFT[i][1]); if (x < -999) continue; x -= 1.2; land.set(F.METAL, '#2f3532').cyl([x, Y0, z(S)], [x, Y0 + 5.2, z(S)], .12, .08, 5, { caps: false }); land.set(F.EMIT, '#ffd9a0', { emit: 9 }).sphere(x, Y0 + 5.5, z(S), .34, 7, 5); }
  put(land, S0, 1500, 'river-land', chunkO);

  // --- downtown on the left, in three draw calls -----------------------------------------------------
  const shoreX = S => { for (let i = 0; i < LEFT.length - 1; i++) if (LEFT[i][1] <= S && LEFT[i + 1][1] >= S && LEFT[i + 1][0] > LEFT[i][0] && LEFT[i][0] < -20) { const k = (S - LEFT[i][1]) / (LEFT[i + 1][1] - LEFT[i][1]); return LEFT[i][0] + (LEFT[i + 1][0] - LEFT[i][0]) * k; } return S > 1482 ? -66 : -196; };
  const secs = [[1100, 1240], [1240, 1380], [1380, 1560]];
  secs.forEach(([a, b], k) => { const g = new GeoBuilder(), q = makeRng(5000 + k * 7), zl = S => -(S - a);
    for (let S = a + 8; S < b - 10; S += q.range(36, 46)) { if (S > 1478) break; const w = q.range(28, 36), x = shoreX(S) - 22 - w / 2; building(g, q, 'loft', { x, z: zl(S + 14), w, d: 34, h: q.range(20, 32), near: true, tint: q.pick(BRICKS) }); }       // brick waterfront
    const row = (off, step, ws, hs, types, near) => { for (let S = a + q.range(0, 12); S < b; S += step * q.range(.85, 1.2)) { const w = q.range(...ws), d = Math.min(step * .82, q.range(...ws)); const h = hs[0] + (hs[1] - hs[0]) * Math.pow(q(), 1.25); building(g, q, q.pick(types), { x: Math.min(-86, shoreX(Math.min(S + 14, 1470)) - off - q.range(0, 14)), z: zl(S + d / 2), w, d, h, near }); } };
    row(92, 46, [30, 40], [48, 135], ['glass', 'dark', 'prewar', 'deco', 'slab', 'dark'], true); row(148, 54, [32, 44], [100, 215], ['deco', 'glass', 'dark', 'glass'], true); row(218, 66, [36, 48], [130, 260], ['glass', 'deco', 'dark', 'crane']); row(330, 88, [42, 58], [160, 310], ['deco', 'glass', 'dark']);
    if (k === 2) landmark(g, -176, zl(1452));
    put(g, a, b, 'downtown', { behind: 60, far: 1000 }); });

  // --- right landing + far shore + second bridge -------------------------------------------------------
  { const g = new GeoBuilder(), q = makeRng(6100);
    building(g, q, 'loft', { x: 88, z: z(1512), w: 44, d: 36, h: 27, near: true, tint: '#7b4030', seed: 14 }); building(g, q, 'loft', { x: 70, z: z(1552), w: 30, d: 34, h: 20, near: true, tint: '#8a5140', seed: 33 }); building(g, q, 'loft', { x: 104, z: z(1560), w: 36, d: 40, h: 33, near: true, tint: '#64382b', seed: 90 });
    g.set(F.PLAIN, '#7c4c3a', { ao: .9 }).cyl([112, Y0, z(1530)], [112, 62, z(1530)], 3.4, 2.1, 14, { caps: false }); g.set(F.PLAIN, '#d8cdbb').cyl([112, 54, z(1530)], [112, 58.5, z(1530)], 2.55, 2.45, 14, { caps: false }); beacon(g, 112, 62.5, z(1530), '#ff4a22', 20, .5);
    pavilion(g, 134, z(1486)); for (const [x, S, h, t] of [[98, 1610, 58, 'slab'], [102, 1660, 92, 'glass'], [96, 1712, 80, 'deco'], [170, 1765, 84, 'dark'], [250, 1800, 60, 'slab'], [330, 1830, 96, 'deco'], [440, 1870, 70, 'dark'], [560, 1930, 88, 'glass']]) building(g, q, t, { x, z: z(S), w: 32, d: 32, h, near: S < 1700 });
    // far shore: low waterfront strip, then rows of towers thinning out
    const shore = S => 860 + 90 * Math.sin(S * .004) - Math.max(0, S - 1700) * .25; g.set(F.GROUND, '#4c4a40'); for (let S = 700; S < 2300; S += 80) { const a = shore(S), b = shore(S + 80); g.quad([a, W, z(S)], [b, W, z(S + 80)], [b, W + 9 + q.range(0, 5), z(S + 80)], [a, W + 9 + q.range(0, 5), z(S)]); g.quad([a, W + 9, z(S)], [b, W + 9, z(S + 80)], [b + 500, W + 30, z(S + 80)], [a + 500, W + 30, z(S)]); }
    for (let S = 720; S < 2280; S += q.range(13, 30)) { const w = q.range(18, 46), x = shore(S) + q.range(12, 60), c = .5 + .5 * Math.sin(S * .011 + 1.2); g.set(q.pick([F.STONE, F.LOFT, F.BANDS, F.RIBS]), q.pick(['#a59681', '#7d5747', '#8d8c88', '#b8aa92']), { seed: q.int(0, 255) }).box(x, W + 8, z(S) - w / 2, x + w, W + 22 + q.range(0, 34) + 60 * c * c * q(), z(S) + w / 2, { skip: '-y' }); }
    for (let S = 760; S < 2250; S += q.range(34, 74)) { const c = Math.pow(.5 + .5 * Math.sin(S * .0075 - .8), 2); building(g, q, q.pick(['deco', 'glass', 'dark', 'deco', 'slab']), { x: shore(S) + q.range(110, 260), z: z(S), w: q.range(30, 46), d: 36, h: 50 + 190 * c * q.range(.4, 1), y: W + 10 }); }
    farBridge(g, z); put(g, S0, 1500, 'river-right', chunkO); }

  // --- rooftop letter signs ---------------------------------------------------------------------------
  { const g = new GeoBuilder(), fr = new GeoBuilder(); const sign = (name, x, y, zz, w, emit, ry = 0) => { const h = w / signAspect(name); g.push().translate(x, y, zz).rotateY(ry); g.set(SURF.SIGN, '#fff', { emit }).quad([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], { uv: signUV(name) }); g.pop(); fr.push().translate(x, y, zz).rotateY(ry); fr.set(F.METAL, '#4b443d'); for (let k = -4; k <= 4; k++) { fr.box(k * w / 8.6 - .12, -2.4, -.7, k * w / 8.6 + .12, h, -.5, { skip: '-y' }); fr.cyl([k * w / 8.6, h * .8, -.6], [k * w / 8.6, -2.2, -4], .09, .09, 4, { caps: false }); } for (const yy of [-.2, h * .33, h * .66, h]) fr.box(-w / 2, yy - .1, -.72, w / 2, yy + .1, -.5); fr.pop(); return h; };
    sign('sky-nakamoto', shoreX(1392) - 40, 25.5, z(1385), 34, 3.4, .16); sign('sky-hashrate', 88, 23.6, z(1495), 36, 3.6, -.04);
    g.set(SURF.SIGN, '#fff', { emit: .9 }).quad([-51.7, W + 7.4, z(1330)], [-51.7, W + 7.4, z(1346)], [-51.7, W + 10.4, z(1346)], [-51.7, W + 10.4, z(1330)], { uv: signUV('sky-pier') });
    put(fr, S0, 1500, 'river-frames', chunkO); const o = new THREE.Group(); o.add(g.mesh(mats.surface2, { cast: false, name: 'river-signs' })); world.add({ s0: S0, s1: 1500, object: o, name: 'river-signs', ...chunkO }); }

  // --- waterfront life through the street kit --------------------------------------------------------
  const kit = ctx.kit; if (kit?.trees) { const o = new THREE.Group(); world.add({ s0: S0, s1: 1500, object: o, name: 'river-trees', ...chunkO, far: 560 }); const L = [], n = Math.round(24 * ctx.quality.density); for (let i = 0; i < n; i++) { const S = 1130 + (1474 - 1130) * (i + .5) / n; L.push([shoreX(S) - 5.5, Y0, z(S), .85 + .3 * r()]); } for (const [x, S] of [[48, 1493], [72, 1490], [118, 1500], [123, 1516], [121, 1536], [123, 1560]]) L.push([x, Y0, z(S), .85 + .2 * r()]); kit.trees(o, { list: L, seed: 61 }); }
  const boats = buildBoats(ctx, z), water = buildWater(ctx, z, boats);
  const birds = buildGulls(ctx, z), heli = buildHeli(ctx, z);
  return { update(dt, t) { } , water, boats };
}

function landmark(g, x, z) { // the tallest downtown tower: stepped shaft, open lantern, orange beacon
  const t = '#d3c3a2', y = -7, T = (w, a, b, st = F.RIBS) => g.set(st, t, { seed: 41 }).box(x - w / 2, y + a, z - w / 2, x + w / 2, y + b, z + w / 2, { skip: '-y', aoY: [a ? .85 : .5, 1] });
  T(46, 0, 58, F.STONE); T(38, 58, 150); T(30, 150, 212); T(23, 212, 246); T(16, 246, 266, F.STONE); g.set(F.EMIT, '#ffb45a', { emit: 4 }).box(x - 5.5, y + 266, z - 5.5, x + 5.5, y + 274, z + 5.5, { skip: '-y' }); g.set(F.PLAIN, t); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(x + a * 6.5 - 1, y + 266, z + b * 6.5 - 1, x + a * 6.5 + 1, y + 275, z + b * 6.5 + 1); g.set(F.COPPER, '#5f8f7c'); pyramid(g, x - 8, z - 8, x + 8, z + 8, y + 275, y + 296, .08); g.set(F.METAL, '#b9b2a4').cyl([x, y + 294, z], [x, y + 330, z], .8, .12, 6, { caps: false }); beacon(g, x, y + 331, z, '#ff8a2a', 45, 1.5);
}
function pavilion(g, x, z) { // round ferry pavilion with a copper dome on its own little pier
  g.set(F.ARCADE, '#a3968a').cyl([x, DECK.WATER_Y - 1, z], [x, -7, z], 15, 15, 24, { caps: false }); g.set(F.PLAIN, '#a89c8a').cyl([x, -7.02, z], [x, -6.4, z], 15.4, 15.4, 24); g.push().translate(x, 0, z);
  g.set(F.STONE, '#cbbb9c', { seed: 9 }).lathe([[9.6, -6.4], [9.6, 1.6]], 16); g.set(F.PLAIN, '#d9ccb2', { ao: .9 }).lathe([[9.6, 1.4], [10.6, 1.7], [10.6, 2.6], [10, 2.9]], 24); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; g.cyl([Math.cos(a) * 10.4, -6.4, Math.sin(a) * 10.4], [Math.cos(a) * 10.4, 1.6, Math.sin(a) * 10.4], .42, .36, 7, { caps: false }); }
  g.set(F.COPPER, '#5da08a', { seed: 3 }).lathe([[11, 2.7], [10.2, 4.2], [8.4, 6.6], [5.6, 8.6], [2.4, 9.8], [2, 10]], 24); g.set(F.PLAIN, '#e5dac4').lathe([[2, 10], [1.8, 10.2], [1.8, 12.6], [2.3, 12.9]], 10); g.set(F.EMIT, '#ffd08a', { emit: 5 }).lathe([[1.5, 10.6], [1.5, 12.4]], 10); g.set(F.COPPER, '#5da08a').lathe([[2.4, 12.8], [1.5, 14], [.2, 15], [.12, 18]], 10); g.pop();
}
function farBridge(g, z) { // hazy suspension bridge crossing the harbour further up-river
  const A = [128, 1700], B = [880, 1760], at = k => [A[0] + (B[0] - A[0]) * k, z(A[1] + (B[1] - A[1]) * k)], c = '#6d7f8c', deck = 14, T = [.24, .72]; const [ax, az] = at(0), [bx, bz] = at(1); g.set(F.METAL, c);
  const beam = (k0, k1, y0, y1, w) => { const [a, b] = at(k0), [d, e] = at(k1); for (const s of [1]) { g.quad([a, y0, b + w], [d, y0, e + w], [d, y1, e + w], [a, y1, b + w]); } }; beam(0, 1, deck - 5, deck, 6);
  for (const k of T) { const [x, zz] = at(k); g.set(F.METAL, c); for (const s of [-1, 1]) g.box(x - 3, DECK.WATER_Y, zz + s * 9 - 2.4, x + 3, 104, zz + s * 9 + 2.4); for (const y of [30, 60, 98]) g.box(x - 2.4, y, zz - 9, x + 2.4, y + 5, zz + 9); g.set(F.PLAIN, '#8b8275').box(x - 9, DECK.WATER_Y - 1, zz - 16, x + 9, -14, zz + 16); beacon(g, x, 107, zz, '#ff5a28', 22, 1.2); }
  g.set(F.METAL, c); const cable = (k0, y0, k1, y1, sag, n) => { let p = null; for (let i = 0; i <= n; i++) { const t = i / n, k = k0 + (k1 - k0) * t, [x, zz] = at(k), y = y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), q = [x, y, zz + 9]; if (p) g.cyl(p, q, .55, .55, 4, { caps: false }); p = q; if (i && i < n) g.box(x - .13, deck, zz + 8.9, x + .13, y, zz + 9.1, { skip: '+y-y' }); } }; cable(T[0], 104, T[1], 104, 84, 34); cable(0, 16, T[0], 104, 14, 14); cable(T[1], 104, 1, 16, 14, 14);
}

// ---------------------------------------------------------------- water
const WATER_PARS = GLSL_SKY + /* glsl */`
uniform vec4 uBoat[6]; uniform vec4 uBoatP[6];
vec3 vnd(vec2 p){ vec2 i=floor(p), f=p-i; vec2 u=f*f*f*(f*(f*6.-15.)+10.), du=30.*f*f*(f*(f-2.)+1.); float a=hash12(i),b=hash12(i+vec2(1,0)),c=hash12(i+vec2(0,1)),d=hash12(i+vec2(1,1)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y, du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx)); }
`;
const WATER = /* glsl */`
  vec2 p=vOPos.xz; float dist=length(cameraPosition-vWPos); vec2 fpv=max(abs(dFdx(p)),abs(dFdy(p))); float fp=max(fpv.x,fpv.y);
  vec2 slope=vec2(0.); float var=0., amp=1.; float gust=vnoise(p*.009+uTime*.02), gust2=vnoise(p*vec2(.004,.02)+7.); float chop=mix(.55,1.35,gust)*mix(.75,1.2,gust2);
  float lam=34., ang=.7, k=.052;
  for(int i=0;i<7;i++){ float c=cos(ang), s=sin(ang); mat2 R=mat2(c,-s,s,c); vec2 q=R*p/lam*vec2(1.,.55); float sp=.9*sqrt(9.8*lam/6.283)/lam; q.x-=uTime*sp; vec3 n=vnd(q+float(i)*17.3); vec2 g=(n.yz*vec2(1.,.55))*R; float w=1.-smoothstep(.14*lam,.55*lam,fp); float kk=k*(i<2?1.:chop); slope+=g*kk*w; var+=kk*kk*(1.-w*w)*.55; lam*=.46; ang+=i%2==0?1.05:-.72; k*=1.10; }
  // wakes: boat i at uBoat.xy, heading uBoat.zw, uBoatP = (length, speed 0..1, _, _)
  float foam=0.; for(int i=0;i<6;i++){ vec4 b=uBoat[i]; vec2 d=p-b.xy; float along=-dot(d,b.zw), side=abs(dot(d,vec2(-b.w,b.z))); float L=uBoatP[i].x, sp=uBoatP[i].y; if(along>-L&&along<L*26.*sp){ float arm=abs(side-(along+L*.45)*.27-L*.10); float age=saturate(along/(L*26.*sp)); float a=(1.-age)*(1.-age); float wn=vnoise(p*2.3+uTime*.5)*.42+vnoise(p*6.1-uTime*.7)*.33+vnoise(p*.6+uTime*.2)*.25;
      float vv=exp(-sq(arm/(.35+.045*along)))*a*step(-L*.45,along); float ch=smoothstep(L*.16+along*.028,0.,side)*a*step(L*.4,along); foam+=(vv*.6+ch*.5)*smoothstep(.38,.72,wn+a*.22); slope+=vec2(-b.w,b.z)*sin(arm*2.6)*vv*.16; } }
  s.N=normalize(vec3(-slope.x,1.,-slope.y)); vec3 R=reflect(-V,s.N); if(R.y<.03){ R.y=.03; s.N=normalize(normalize(R)+V); }
  float deep=.5+.5*vnoise(p*.012); s.albedo=vec3(.004,.007,.007); s.emissive=mix(vec3(.010,.024,.029),vec3(.020,.036,.036),deep)*envDiff(vec3(0.,1.,0.), zoneAt(vWPos.z))*1.6;   // upwelling light: soft, not cut by shadows
  s.f0=.022; s.metal=0.; s.rough=clamp(sqrt(.0040+var*1.7),.06,.42);
  foam=saturate(foam); s.albedo=mix(s.albedo,vec3(.62,.62,.60),foam); s.rough=mix(s.rough,.9,foam); s.ao=1.;
  float k1=smoothstep(900.,1500.,dist); if(k1>0.){ s.albedo*=1.-k1; s.f0*=1.-k1; s.ao*=1.-k1; s.emissive=mix(s.emissive, skyColor(normalize(vec3(-V.x,.012,-V.z))), k1); }
`;
function buildWater(ctx, z, boats) {
  const m = ctx.mats.make({ name: 'water', uniforms: { uSkyTex: ctx.G.uSkyTex, uBoat: { value: boats.pos }, uBoatP: { value: boats.par } }, fragmentPars: WATER_PARS, surf: WATER });
  const g = new GeoBuilder(); g.surf(0); const xs = [-420, -160, -60, 0, 60, 160, 400, 900, 1900], zs = [z(1000), z(1120), z(1250), z(1400), z(1600), z(1900), z(2600)];
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) g.quad([xs[i], DECK.WATER_Y, zs[j]], [xs[i + 1], DECK.WATER_Y, zs[j]], [xs[i + 1], DECK.WATER_Y, zs[j + 1]], [xs[i], DECK.WATER_Y, zs[j + 1]]);
  const o = new THREE.Group(), me = g.mesh(m, { cast: false, name: 'water' }); o.add(me); ctx.world.add({ s0: S0, s1: 1500, object: o, name: 'water', behind: 70, far: 1000, update: boats.update }); return me;
}

// ---------------------------------------------------------------- boats
function buildBoats(ctx, z) {
  const { mats, SURF, world } = ctx, pos = [], par = [], list = []; for (let i = 0; i < 6; i++) { pos.push(new THREE.Vector4(1e5, 1e5, 0, 1)); par.push(new THREE.Vector4(10, .3, 0, 0)); }
  const grp = new THREE.Group(); // hull: bow towards -z, waterline at y=0
  const hull = (g, L, B, H, col, dk = '#8a6f4e') => { const sec = [[-.5, .82, 1], [-.25, .98, .98], [.1, 1, 1], [.34, .72, 1.1], [.5, .06, 1.3]]; g.set(SURF.PAINTED_METAL, col); for (const s of [-1, 1]) for (let i = 0; i < sec.length - 1; i++) { const [a, wa, ha] = sec[i], [b, wb, hb] = sec[i + 1]; const p0 = [s * B / 2 * wa * .72, -.5, -a * L], p1 = [s * B / 2 * wb * .6, -.5, -b * L], p2 = [s * B / 2 * wb, H * hb, -b * L], p3 = [s * B / 2 * wa, H * ha, -a * L]; s > 0 ? g.quad(p0, p1, p2, p3) : g.quad(p1, p0, p3, p2); } g.quad([-B / 2 * .59, -.5, L / 2], [B / 2 * .59, -.5, L / 2], [B / 2 * .82, H, L / 2], [-B / 2 * .82, H, L / 2]);
    g.set(SURF.WOOD_PLANK, dk); for (let i = 0; i < sec.length - 1; i++) { const [a, wa, ha] = sec[i], [b, wb, hb] = sec[i + 1]; g.quad([-B / 2 * wa, H * ha * .92, -a * L], [B / 2 * wa, H * ha * .92, -a * L], [B / 2 * wb, H * hb * .92, -b * L], [-B / 2 * wb, H * hb * .92, -b * L]); } };
  const sail = () => { const g = new GeoBuilder(); hull(g, 11, 3.2, 1.15, '#f1ede4'); g.set(SURF.PAINTED_METAL, '#e9e4d8').box(-1, 1, -1.2, 1, 1.9, 2.4); g.set(SURF.STEEL_BRUSHED, '#ddd').cyl([0, 1, -.8], [0, 15.5, -.8], .1, .06, 6).cyl([0, 2.4, -.8], [.9, 2.4, 4.8], .07, .07, 5);
    const curve = (a, b, c, bulge, col) => { g.set(SURF.FABRIC, col); const n = 7, P = []; for (let i = 0; i <= n; i++) { const t = i / n, L0 = [0, 1, 2].map(k => a[k] + (c[k] - a[k]) * t), L1 = [0, 1, 2].map(k => b[k] + (c[k] - b[k]) * t), row = []; for (let j = 0; j <= 4; j++) { const u = j / 4, q = [0, 1, 2].map(k => L0[k] + (L1[k] - L0[k]) * u); q[0] += bulge * Math.sin(u * 3.14) * Math.sin((.15 + .85 * (1 - t)) * 1.7); row.push(q); } P.push(row); } for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) g.quad(P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]); }; curve([0, 2.5, -.7], [.9, 2.5, 4.7], [0, 15.2, -.7], .8, '#fbf6ea'); curve([.25, 1.7, -5.2], [.8, 2, -.4], [0, 13.6, -.8], .7, '#f6efe0'); return g; };
  const ferry = () => { const g = new GeoBuilder(); hull(g, 46, 12, 3, '#d9742a', '#6d6a64'); const wh = '#efe9dc'; g.set(SURF.PAINTED_METAL, wh).box(-5.4, 2.8, -17, 5.4, 6.4, 19); g.set(SURF.PAINTED_METAL, wh).box(-4.8, 6.4, -14, 4.8, 9.4, 15); g.set(SURF.PAINTED_METAL, '#d9742a').box(-5.6, 6.2, -17.4, 5.6, 6.6, 19.4).box(-3, 9.4, -12, 3, 12, -5); g.set(SURF.DARK_GLASS, '#9ab', { emit: .1 }).box(-3.05, 10.2, -12.05, 3.05, 11.5, -8); for (const y of [4, 7.4]) for (let k = -14; k < 15; k += 2.6) { g.set(SURF.LIGHT, '#ffd59a', { emit: (k * 7 + y * 3 | 0) % 3 ? 1.6 : .25 }); const x = y < 5 ? 5.43 : 4.83; g.quad([x, y, k + 1.7], [x, y, k], [x, y + 1.3, k], [x, y + 1.3, k + 1.7]).quad([-x, y, k], [-x, y, k + 1.7], [-x, y + 1.3, k + 1.7], [-x, y + 1.3, k]); } g.set(SURF.PAINTED_METAL, '#2b2a29').cyl([0, 9.4, 4], [0, 14, 4.6], 1.3, 1.1, 10); g.set(SURF.LIGHT, '#fff', { emit: 20 }).sphere(0, 15.5, -8, .22, 6, 4); g.set(SURF.SIGN, '#fff', { emit: .3 }).quad([5.45, 5.35, 8], [5.45, 5.35, -8], [5.45, 6.2, -8], [5.45, 6.2, 8], { uv: signUV('sky-ferry') }).quad([-5.45, 5.35, -8], [-5.45, 5.35, 8], [-5.45, 6.2, 8], [-5.45, 6.2, -8], { uv: signUV('sky-ferry') }); return g; };
  const tug = () => { const g = new GeoBuilder(); hull(g, 17, 6.4, 1.9, '#7c2f25'); g.set(SURF.PAINTED_METAL, '#e6dfcf').box(-2.1, 1.7, -4, 2.1, 4.4, 2.6).box(-1.6, 4.4, -3.6, 1.6, 6.8, -.4); g.set(SURF.DARK_GLASS, '#678').box(-1.65, 5.2, -3.65, 1.65, 6.3, -.9); g.set(SURF.PAINTED_METAL, '#1f1e1d').cyl([0, 4.4, 1.2], [0, 7.6, 1.5], .75, .65, 10); // barge behind, loaded with containers
    g.push().translate(0, 0, 30); hull(g, 36, 10, 1.7, '#4a4d4c', '#5a564f'); const cs = ['#a4472f', '#3f6276', '#c98a2e', '#6e7466', '#8c3b30']; let k = 0; for (let a = -14; a < 12; a += 6.4) for (let b = 0; b < 3; b++) for (let c = 0; c < 1 + (k * 5 % 3 > 0); c++, k++) g.set(SURF.PAINTED_METAL, cs[(k * 3 + b) % 5]).box(-4 + b * 2.7, 1.6 + c * 2.6, a, -1.5 + b * 2.7, 4.1 + c * 2.6, a + 6); g.pop(); return g; };
  const speed = () => { const g = new GeoBuilder(); hull(g, 8, 2.6, 1, '#f4f1ea'); g.set(SURF.DARK_GLASS, '#456').box(-.9, 1, -1.2, .9, 1.7, .2); g.set(SURF.FABRIC, '#e2682c').box(-.8, .9, .8, .8, 1.3, 2.4); return g; };
  const add = (geo, x, S, h, v, L, sp, scale = 1) => { const m = new THREE.Mesh(geo, mats.surface2); m.layers.enable(1); m.matrixAutoUpdate = false; grp.add(m); const b = { m, x, z: z(S), dx: Math.sin(h), dz: -Math.cos(h), v, h, ph: list.length * 1.7, scale }; if (list.length < 6) { par[list.length].set(L, sp, 0, 0); b.u = pos[list.length]; } list.push(b); };
  const gs = sail().geometry(); add(ferry().geometry(), 215, 1330, .95, 5, 46, .34); add(tug().geometry(), 78, 1260, .22, 3.2, 17, .35); add(gs, 118, 1310, -.5, 2.6, 11, .12, 1.15); add(speed().geometry(), 150, 1190, .5, 11, 8, .8); add(gs, 168, 1395, 1.9, 2.4, 11, .12, 1.3); add(gs, 64, 1408, .7, 1.8, 11, .10); add(gs, 262, 1470, 1.2, 2.6, 11, .1, 1.4); add(gs, 320, 1360, -.9, 2.2, 11, .1, 1.3); add(gs, -58, 1290, .15, .15, 11, .1, .95); add(speed().geometry(), -66, 1352, 1.57, 0, 8, .1);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const update = (dt, t) => { for (const b of list) { const k = mod(t + 70, 200) - 70, x = b.x + b.dx * b.v * k, zz = b.z + b.dz * b.v * k; e.set(.018 * Math.sin(t * .9 + b.ph), -b.h, .03 * Math.sin(t * .7 + b.ph * 2), 'YXZ'); M.compose(v.set(x, DECK.WATER_Y + .10 * Math.sin(t * 1.1 + b.ph), zz), q.setFromEuler(e), sc.setScalar(b.scale)); b.m.matrix.copy(M); b.m.matrixWorldNeedsUpdate = true; b.m.updateMatrixWorld(true); if (b.u) b.u.set(x, zz, b.dx, b.dz); } };
  update(0, 0); world.add({ s0: S0, s1: 1500, object: grp, name: 'boats', behind: 60, far: 900 }); return { pos, par, update, list };
}

// ---------------------------------------------------------------- gulls (one draw call, animated in the vertex shader)
function buildGulls(ctx, z) {
  const n = Math.round(26 * ctx.quality.density), g = new GeoBuilder(); g.set(0, '#e9e6df');   // uv.x = |wing| (0 body, 1 tip)
  const w = (s) => { const a = [0, 0, -.16], b = [s * .55, .0, -.12], c = [s * .55, .0, .16], d = [0, 0, .2], e = [s * 1.15, 0, .10], f = [s * 1.1, 0, .24]; const V = (p, u) => g.v(p[0], p[1], p[2], 0, 1, 0, u, 0); const A = V(a, 0), B = V(b, .5), C = V(c, .5), D = V(d, 0), E = V(e, 1), F1 = V(f, 1); s > 0 ? g.tri(A, D, C).tri(A, C, B).tri(B, C, F1).tri(B, F1, E) : g.tri(A, C, D).tri(A, B, C).tri(B, F1, C).tri(B, E, F1); }; w(1); w(-1); g.tint('#d8d5cf').cyl([0, -.02, -.42], [0, .0, .42], .07, .05, 6);
  const m = ctx.mats.make({ name: 'gulls', side: THREE.DoubleSide, vertexDeform: /* glsl */`float ph=vSeed*37.; float fl=sin(uTime*(7.+3.*vSeed)+ph)*smoothstep(-.3,.4,sin(uTime*.7+ph*3.)); p.y+=uv.x*uv.x*(.42*fl+.12)+ (uv.x>.6?-.10*fl:0.);
    float r=9.+22.*fract(ph*1.7), a=uTime*(.22+.12*vSeed)*(fract(ph*3.1)>.5?1.:-1.)+ph; float hd=a+(fract(ph*3.1)>.5?1.5708:-1.5708); float bk=(fract(ph*3.1)>.5?1.:-1.)*.38; p.xy=mat2(cos(bk),sin(bk),-sin(bk),cos(bk))*p.xy; float c=cos(hd),s1=sin(hd); p.xz=vec2(-p.z*c-p.x*s1, -p.z*s1+p.x*c); p+=vec3(cos(a)*r, 2.*sin(uTime*.5+ph*5.), sin(a)*r); n=vec3(0.,1.,0.);`, surf: `s.albedo=vCol.rgb*mix(1.,.35,step(.92,vUv.x)); s.rough=.8; s.trans=.5; s.transCol=vCol.rgb;` });
  const r = makeRng(88), L = []; for (let i = 0; i < n; i++) { const a = i % 3; L.push(M4(a === 0 ? r.range(26, 70) : a === 1 ? r.range(-80, -26) : r.range(60, 160), r.range(-4, 26), z(r.range(1130, 1470)), 0, r.range(1, 1.5))); }
  const im = instanced(g.geometry(), m, L, { cast: false, name: 'gulls' }); im.frustumCulled = false; const o = new THREE.Group(); o.add(im); ctx.world.add({ s0: S0, s1: 1500, object: o, name: 'gulls', behind: 40, far: 420 }); return im;
}
// ---------------------------------------------------------------- helicopter
function buildHeli(ctx, z) {
  const { mats, SURF, world } = ctx, g = new GeoBuilder(); g.set(SURF.CARPAINT, '#d8702a'); g.push().scale(1, 1.02, 1.5).sphere(0, 0, -.4, 1.35, 16, 10); g.pop(); g.cyl([0, .35, 1.4], [0, .75, 7.6], .55, .16, 10); g.set(SURF.CARPAINT, '#f1ece2').box(-.06, .5, 6.9, .06, 2.5, 7.9).box(-1.1, .75, 6.6, 1.1, .82, 7.1); g.set(SURF.DARK_GLASS, '#345').push().scale(1.0, .95, 1.42).sphere(0, .12, -.72, 1.24, 14, 8); g.pop(); g.set(SURF.PAINTED_METAL, '#2b2b2b').cyl([0, 1.2, 0], [0, 2, 0], .22, .16, 8); for (const s of [-1, 1]) { g.cyl([s * 1.1, -1.75, -2.2], [s * 1.1, -1.75, 2], .07, .07, 6); for (const k of [-1, 1]) g.cyl([s * .7, -1, k], [s * 1.1, -1.75, k], .05, .05, 5); } g.set(SURF.LIGHT, '#ff3a20', { emit: 30 }).sphere(0, -1.45, .4, .14, 6, 4); g.set(SURF.LIGHT, '#fff', { emit: 40 }).sphere(0, 2.6, 7.6, .12, 6, 4);
  const b = new GeoBuilder(); b.set(SURF.PAINTED_METAL, '#1d1d1d'); for (let i = 0; i < 4; i++) { b.push().rotateY(i * Math.PI / 2); b.box(.3, 2, -.14, 5.6, 2.04, .14); b.pop(); }
  const m = mats.surfaceMoving(), body = g.mesh(m, { cast: false, dynamic: true, name: 'heli' }), rot = b.mesh(m, { cast: false, dynamic: true, name: 'heli-rotor' }); body.add(rot); const o = new THREE.Group(); o.add(body); const vel = m.uniforms.uVel.value; let px = 0, pz = 0, ok = false;
  const path = (t, v) => { const a = t * .11; return v.set(118 + 62 * Math.cos(a), 44 + 5 * Math.sin(a * 1.7), z(1400) + 88 * Math.sin(a)); }, p = new THREE.Vector3(), q = new THREE.Vector3(), pl = new THREE.Vector3();
  world.add({ s0: S0, s1: 1500, object: o, name: 'heli', behind: 40, far: 760, update(dt, t) { path(t, p); path(t + .1, q); const h = Math.atan2(-(q.x - p.x), -(q.z - p.z)); body.position.copy(p); body.rotation.set(-.12, h, -.10, 'YXZ'); rot.rotation.y = t * 31; body.updateMatrix(); body.updateMatrixWorld(true); if (ok && pl.distanceToSquared(p) < 100) vel.subVectors(p, pl); else vel.set(0, 0, 0); pl.copy(p); ok = true; } }); return body;
}
