// ---------------------------------------------------------------------------
// The title in the world: six large paper lanterns, one brush letter each (か ら く り 飛 脚), on a straw rope over the canal. The boats lie before them on the title, the first thing he does is run under them.
//   AT = ring position S. Undersides at y >= 11, so the chase camera passes below. Poles stand on the quays at |x| = 14.1, guy ropes reach |x| = 16.3, S +-4: nobody else builds there,
//   and nothing crosses the canal in front of them (S 20 .. 78, y > 8), or the title cannot be read from the title camera.
//   Each lantern hangs from its own cord and swings: a little all the time, more in a gust, a lot when somebody taps it (title.js), and then the rope hands the swing on to its neighbours.
//   Drawn with the material of the machines in the mill (mill_kit.js mover, "swing"): no shader of its own. The swing itself is a sine in the shader, here only its size and phase are worked out, and only as long as it is dying away.
//   Costs 1 draw call, about 9 000 triangles, 6 signs of 208 x 208 in the atlas ('story-0' .. 'story-5'); 80 KB to the card per frame while they swing.
// titleLanterns(ctx) -> { object, hit(o, d) which lantern a ray meets, 0 .. 5, or -1, knock(i, v) v rad/s sideways, gust(k), update(dt) }
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { registerSign, signUV } from '../world/signs.js';
import { moverMaterial } from '../world/mill_kit.js';
import { CANAL } from '../config.js';
import { TITLE } from './text.js';

export const AT = 66; const N = 208, SWING_Z = 3 * 8 + 2, STEP = 2.62, R = .98, H = 1.18;      // R, H: half width and half height of a lantern
[...TITLE].forEach((ch, i) => registerSign(`story-${i}`, N, N, (x, w, h) => { x.fillStyle = '#fff'; x.font = `400 ${N * .93}px Fude`; x.textAlign = 'center'; const m = x.measureText(ch); x.fillText(ch, w / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); }));

export function titleLanterns(ctx) {
  const { SURF, world, G } = ctx, g = new GeoBuilder(), runs = [], rope = x => 15.1 - 1.35 * (1 - (x / 14.1) ** 2);      // the rope sags a good metre
  // the body bulges: half width at height t (-1 bottom .. 1 top)
  const rad = t => R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 3.1)), .36) * .985 + .02;
  // a piece of the skin: na x nb fields, height -V..V, angle c-A..c+A (0 = towards him), `off` metres in front of the paper
  function skin(na, nb, V, c, A, off, uv) {
    const ids = []; for (let b = 0; b <= nb; b++) for (let a = 0; a <= na; a++) { const q = c + (a / na * 2 - 1) * A, t = (b / nb * 2 - 1) * V, r = rad(t) + off, sl = (rad(t - .03) - rad(t + .03)) / (.06 * H), l = Math.hypot(1, sl); ids.push(g.v(Math.sin(q) * r, t * H, Math.cos(q) * r, Math.sin(q) / l, sl / l, Math.cos(q) / l, ...uv(a, b))); }
    for (let b = 0; b < nb; b++) for (let a = 0; a < na; a++) { const p = b * (na + 1) + a; g.tri(ids[p], ids[p + 1], ids[p + na + 2]).tri(ids[p], ids[p + na + 2], ids[p + na + 1]); }
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * STEP, y = rope(x) - .42 - H, from = g.verts, tilt = [-.025, .012, -.008, .02, -.015, .022][i]; g.push().translate(x, y + H, 0).rotateZ(tilt).translate(0, -H, 0);
    // paper skin
    g.set(SURF.LANTERN, '#ffe2b4', { emit: 7, seed: 31 + i * 7 }); skin(28, 16, .9, 0, Math.PI, 0, (a, b) => [a / 28, b / 16]);
    // the letter, painted on the side that he sees and bent round the paper
    const [u0, v0, u1, v1] = signUV(`story-${i}`); g.set(SURF.SIGN, '#1d0f08', { rough: .3 }); skin(12, 12, .74, 0, 1.02, .012, (a, b) => [u0 + (u1 - u0) * a / 12, v0 + (v1 - v0) * b / 12]);
    // lacquered hoops, gilt rings, hanger, tassel
    g.set(SURF.LACQUER, '#1a1210'); g.cyl([0, H * .86, 0], [0, H * .99, 0], rad(.9) + .035, rad(.9) - .02, 28); g.cyl([0, -H * .99, 0], [0, -H * .86, 0], rad(.9) - .02, rad(.9) + .035, 28);
    g.set(SURF.GOLD, '#fff'); for (const s of [-1, 1]) g.cyl([0, s * H * .925 - .02, 0], [0, s * H * .925 + .02, 0], rad(.9) + .042, rad(.9) + .042, 28);
    g.set(SURF.ROPE, '#d8bd86'); g.cyl([0, H * .98, 0], [0, H + .46, 0], .035, .035, 6); g.pop(); runs.push({ a: from, b: g.verts, x, y, top: rope(x) });
  }
  // rope and the two poles
  g.set(SURF.ROPE, '#d6bb84'); { const p = []; for (let k = 0; k <= 40; k++) { const x = -14.1 + 28.2 * k / 40; p.push([x, rope(x), 0]); } g.tube(p, .06, 7); }
  for (const s of [-1, 1]) {
    const x = s * 14.1, y = CANAL.QUAY_Y; g.set(SURF.WOOD_BEAM, '#c9b193', { rough: .2 }); g.cyl([x, y - .1, 0], [x, 16.1, 0], .17, .12, 14); g.set(SURF.IRON, '#fff'); for (const k of [y + .5, 15.0]) g.cyl([x, k, 0], [x, k + .09, 0], .185 - (k - y) * .0035, .185 - (k - y) * .0035, 14);
    g.set(SURF.VERMILION, '#c8371f').cyl([x, 16.1, 0], [x, 16.2, 0], .2, .2, 14); g.set(SURF.GOLD, '#fff').sphere(x, 16.36, 0, .17, 14, 10); g.set(SURF.STONE_CUT, '#ddd').box(x - .38, y - .1, -.38, x + .38, y + .22, .38, { skip: '-y' });
    g.set(SURF.ROPE, '#d6bb84'); for (const d of [-1, 1]) g.tube([[x, 14.2, 0], [x + s * 1.1, 8, d * 2.0], [x + s * 2.2, y, d * 4.0]], .022, 5);
  }
  // what the shader wants (mill_kit.js DEFORM): aPiv = point of the rope it hangs from, speed; aHow = kind of movement and axis, phase, size. What does not swing has the size 0
  const n = g.verts, piv = new Float32Array(n * 4), how = new Float32Array(n * 3).fill(0), W = runs.map((q, i) => 2.35 + [.05, -.12, .16, -.03, .11, -.08][i]), geo = g.geometry(); for (let i = 0; i < n; i++) how[i * 3] = SWING_Z;
  runs.forEach((q, i) => { for (let k = q.a; k < q.b; k++) { piv[k * 4] = q.x; piv[k * 4 + 1] = q.top; piv[k * 4 + 3] = W[i]; } });
  const aHow = new THREE.BufferAttribute(how, 3).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aPiv', new THREE.BufferAttribute(piv, 4)); geo.setAttribute('aHow', aHow);
  const o = new THREE.Group(); o.add(finishMesh(new THREE.Mesh(geo, moverMaterial(ctx)))); const chunk = world.add({ s0: AT, s1: AT + 5, object: o, name: 'titleLanterns', behind: 10 });
  // one pendulum each: angle = A sin(w t + p), it dies away to the little that the morning wind keeps up
  const CALM = .014, A = new Float32Array(6).fill(CALM), P = Float32Array.from(runs, (q, i) => i * 1.9), late = []; let live = true;
  const push = (i, v) => { const f = W[i] * G.uTime.value + P[i], a = A[i] * Math.sin(f), b = A[i] * Math.cos(f) + v / W[i], m = Math.hypot(a, b), k = Math.min(1, .42 / m); A[i] = m * k; P[i] = (Math.atan2(a, b) - W[i] * G.uTime.value) % 6.2831853; live = true; };
  const write = () => { runs.forEach((q, i) => { for (let k = q.a; k < q.b; k++) { how[k * 3 + 1] = P[i]; how[k * 3 + 2] = A[i]; } }); aHow.needsUpdate = true; }; write();
  const later = (i, v, t) => { if (late.length < 24) late.push([i, v, t]); };
  return { object: o,
    hit(p, d) { if (!chunk.on) return -1; const z = o.position.z; let best = -1, bt = 1e9; for (let i = 0; i < 6; i++) { const q = runs[i], x = q.x - p.x, y = q.y - p.y, w = z - p.z, t = x * d.x + y * d.y + w * d.z; if (t < 0 || t > bt) continue; if (x * x + y * y + w * w - t * t < 1.55) { best = i; bt = t; } } return best; },
    knock(i, v = 1) { push(i, v); for (let k = 0; k < 6; k++) { const n = Math.abs(k - i); if (n) later(k, v * .46 ** n, n * .16); } },
    gust(k = 1) { for (let i = 0; i < 6; i++) later(i, k * (.5 + .12 * (i % 3)), i * .07 + .25); },
    update(dt) { if (!live && !late.length) return; for (let i = late.length - 1; i >= 0; i--) if ((late[i][2] -= dt) <= 0) { push(late[i][0], late[i][1]); late.splice(i, 1); } if (!live) return; live = false; for (let i = 0; i < 6; i++) { A[i] += (CALM - A[i]) * Math.min(1, dt * .42); if (A[i] > CALM * 1.06) live = true; else A[i] = CALM; } write(); } };
}
