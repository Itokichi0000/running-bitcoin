// ---------------------------------------------------------------------------
// The title in the world: six large paper lanterns, one brush letter each (か ら く り 飛 脚), on a straw rope over the canal. The boats lie before them on the title, the first thing he does is run under them.
//   AT = ring position S. Undersides at y >= 11, so the chase camera passes below. Poles stand on the quays at |x| = 14.1, guy ropes reach |x| = 16.3, S +-4: nobody else builds there,
//   and nothing crosses the canal in front of them (S 20 .. 78, y > 8), or the title cannot be read from the title camera.
//   Costs 1 draw call, about 9 000 triangles, 6 signs of 208 x 208 in the atlas ('story-0' .. 'story-5').
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { registerSign, signUV } from '../world/signs.js';
import { CANAL } from '../config.js';
import { TITLE } from './text.js';

export const AT = 66; const N = 208, STEP = 2.62, R = .98, H = 1.18;      // R, H: half width and half height of a lantern
[...TITLE].forEach((ch, i) => registerSign(`story-${i}`, N, N, (x, w, h) => { x.fillStyle = '#fff'; x.font = `400 ${N * .93}px Fude`; x.textAlign = 'center'; const m = x.measureText(ch); x.fillText(ch, w / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); }));

export function titleLanterns(ctx) {
  const { SURF, mats, world } = ctx, g = new GeoBuilder(), rope = x => 15.1 - 1.35 * (1 - (x / 14.1) ** 2);      // the rope sags a good metre
  // the body bulges: half width at height t (-1 bottom .. 1 top)
  const rad = t => R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 3.1)), .36) * .985 + .02;
  // a piece of the skin: na x nb fields, height -V..V, angle c-A..c+A (0 = towards him), `off` metres in front of the paper
  function skin(na, nb, V, c, A, off, uv) {
    const ids = []; for (let b = 0; b <= nb; b++) for (let a = 0; a <= na; a++) { const q = c + (a / na * 2 - 1) * A, t = (b / nb * 2 - 1) * V, r = rad(t) + off, sl = (rad(t - .03) - rad(t + .03)) / (.06 * H), l = Math.hypot(1, sl); ids.push(g.v(Math.sin(q) * r, t * H, Math.cos(q) * r, Math.sin(q) / l, sl / l, Math.cos(q) / l, ...uv(a, b))); }
    for (let b = 0; b < nb; b++) for (let a = 0; a < na; a++) { const p = b * (na + 1) + a; g.tri(ids[p], ids[p + 1], ids[p + na + 2]).tri(ids[p], ids[p + na + 2], ids[p + na + 1]); }
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * STEP, y = rope(x) - .42 - H, tilt = [-.025, .012, -.008, .02, -.015, .022][i]; g.push().translate(x, y + H, 0).rotateZ(tilt).translate(0, -H, 0);
    // paper skin
    g.set(SURF.LANTERN, '#ffe2b4', { emit: 7, seed: 31 + i * 7 }); skin(28, 16, .9, 0, Math.PI, 0, (a, b) => [a / 28, b / 16]);
    // the letter, painted on the side that he sees and bent round the paper
    const [u0, v0, u1, v1] = signUV(`story-${i}`); g.set(SURF.SIGN, '#1d0f08', { rough: .3 }); skin(12, 12, .74, 0, 1.02, .012, (a, b) => [u0 + (u1 - u0) * a / 12, v0 + (v1 - v0) * b / 12]);
    // lacquered hoops, gilt rings, hanger, tassel
    g.set(SURF.LACQUER, '#1a1210'); g.cyl([0, H * .86, 0], [0, H * .99, 0], rad(.9) + .035, rad(.9) - .02, 28); g.cyl([0, -H * .99, 0], [0, -H * .86, 0], rad(.9) - .02, rad(.9) + .035, 28);
    g.set(SURF.GOLD, '#fff'); for (const s of [-1, 1]) g.cyl([0, s * H * .925 - .02, 0], [0, s * H * .925 + .02, 0], rad(.9) + .042, rad(.9) + .042, 28);
    g.set(SURF.ROPE, '#d8bd86'); g.cyl([0, H * .98, 0], [0, H + .46, 0], .035, .035, 6); g.pop();
  }
  // rope and the two poles
  g.set(SURF.ROPE, '#d6bb84'); { const p = []; for (let k = 0; k <= 40; k++) { const x = -14.1 + 28.2 * k / 40; p.push([x, rope(x), 0]); } g.tube(p, .06, 7); }
  for (const s of [-1, 1]) {
    const x = s * 14.1, y = CANAL.QUAY_Y; g.set(SURF.WOOD_BEAM, '#c9b193'); g.cyl([x, y - .1, 0], [x, 16.1, 0], .17, .12, 14); g.set(SURF.IRON, '#fff'); for (const k of [y + .5, 15.0]) g.cyl([x, k, 0], [x, k + .09, 0], .185 - (k - y) * .0035, .185 - (k - y) * .0035, 14);
    g.set(SURF.VERMILION, '#c8371f').cyl([x, 16.1, 0], [x, 16.2, 0], .2, .2, 14); g.set(SURF.GOLD, '#fff').sphere(x, 16.36, 0, .17, 14, 10); g.set(SURF.STONE_CUT, '#ddd').box(x - .38, y - .1, -.38, x + .38, y + .22, .38, { skip: '-y' });
    g.set(SURF.ROPE, '#d6bb84'); for (const d of [-1, 1]) g.tube([[x, 14.2, 0], [x + s * 1.1, 8, d * 2.0], [x + s * 2.2, y, d * 4.0]], .022, 5);
  }
  const o = new THREE.Group(); o.add(g.mesh(mats.surface)); world.add({ s0: AT, s1: AT + 5, object: o, name: 'titleLanterns', behind: 10 }); return o;
}
