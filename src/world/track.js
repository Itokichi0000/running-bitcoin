// Track structure for the whole ring, |x| <= 13.2. Four themes: 'el' (open elevated deck over the street), 'bed' (tunnels),
// 'hall' (station) and 'bridge'. 'av' = 'el' along HODL AVENUE, S 370-638: no outer track on the right, the deck ends at x = 8.1 and the street
// begins behind the railing. Every 60 m piece = 1 draw call near, 1 cheap draw call far, 1 shadow-only mesh. (owner: tunnel)
import * as THREE from 'three';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { LANES, LOOP, DECK } from '../config.js';
import { makeRng } from '../util.js';
import { interior, casterOnly, IN as ID } from './tunnel_light.js';
import { beam, rivet, quadX, signZ } from './track_util.js';

const OX = DECK.OUTER_X, TRACKS5 = [...LANES, -OX, OX];
const RAIL = [[.07, -.16], [.07, -.146], [.012, -.126], [.012, -.046], [.037, -.036], [.037, -.007], [.028, 0], [-.028, 0], [-.037, -.007], [-.037, -.036], [-.012, -.046], [-.012, -.126], [-.07, -.146], [-.07, -.16]];
const TIE = ['#e8ddd2', '#c9bfb6', '#fff4e8', '#b5aca4', '#f4ece2', '#d8cbbd', '#a59b92'];
const THEME = {
  el:     { steel: '#4c6658', edge: '#566f62', rail: '#526c5f', walk: '#a5a097', curb: '#d9caae', tie: 1 },
  bed:    { steel: '#35594a', edge: '#6d6a62', rail: '#8b8d8c', walk: '#8f887c', curb: '#cfc4a8', tie: .62 },
  hall:   { steel: '#5a5a55', edge: '#77736a', rail: '#8b8d8c', walk: '#a3968a', curb: '#d6c8a6', tie: .62 },
  bridge: { steel: '#4f7191', edge: '#5a7c9b', rail: '#5a7c9b', walk: '#8d8f90', curb: '#b9ab92', tie: .9 },
};
const TIE2 = ['#6b5240', '#5c4636', '#7b604a', '#54402f', '#84694f', '#665040', '#8c7760'];   // open-air sleepers: warm, sun-bleached
// What lies beyond the walkway (|x| 7.66-13), per piece and side: [from z, kind]. ties = open deck with guard timbers and boards,
// tiesc = the same with a concrete footpath, slab = tracks cast into a service road, ballast = stone bed between kerbs with a concrete footpath
const STRIP = {
  0: [[[0, 'ties'], [36, 'ballast']], [[0, 'tiesc'], [48, 'slab']]],
  1: [[[0, 'slab']], [[0, 'ballast'], [42, 'slab']]],
  2: [[[0, 'ballast']], [[0, 'ties'], [48, 'slab']]],
  3: [[[0, 'slab'], [24, 'ties']], [[0, 'ties'], [30, 'ballast']]],
  6: [[[0, 'tiesc'], [36, 'slab']], [[0, 'tiesc']]], 7: [[[0, 'slab']], [[0, 'slab'], [36, 'tiesc']]],
};
export const AV = [370, 638];                                 // HODL AVENUE: here the deck ends at x = 8.1 on the right and there is no outer track
const SK = { skip: '-y-z' };                                  // the camera always looks down -z: back faces are never seen

export default async function build(ctx) {
  const { SURF, mats, world } = ctx; const IN = interior(ctx);

  // ---- parts ---------------------------------------------------------------------------------------------------------
  function ties(g, X, L, rng, th, lod) {
    const k = THEME[th].tie, dy = 0; g.surf(SURF.WOOD_TIE).rough(0).emit(0);
    for (let z = .31; z < L; z += .61) {
      const w = .115 + rng() * .02, a = 1.27 + rng.range(-.07, .07), off = rng.range(-.05, .05), y = -.16 - rng() * .012 + dy, c = rng.pick(TIE), zz = -z + rng.range(-.02, .02), uo = rng() * 7, sk = rng.range(-.02, .02);
      g.tint(c); if (k < 1) { const r = g._rgb; g._rgb = [r[0] * k | 0, r[1] * k | 0, r[2] * k | 0]; } g.seed(rng.int(0, 255));
      const x0 = X - a + off, x1 = X + a + off, za = zz + w, zb = zz - w; g.ao(1);
      g.quad([x0, y, za - sk], [x1, y, za + sk], [x1, y, zb + sk], [x0, y, zb - sk], { uvo: [uo, uo] });
      g.quad([x0, y - .2, za - sk], [x1, y - .2, za + sk], [x1, y, za + sk], [x0, y, za - sk], { uvo: [uo, uo + .3], ao: [.35, .35, .9, .9] });
      if (!lod) {
        g.quad([x0, y - .2, zb - sk], [x0, y - .2, za - sk], [x0, y, za - sk], [x0, y, zb - sk], { ao: [.4, .4, .9, .9] });
        g.quad([x1, y - .2, za + sk], [x1, y - .2, zb + sk], [x1, y, zb + sk], [x1, y, za + sk], { ao: [.4, .4, .9, .9] });
      }
    }
    if (!lod) for (let z = .31; z < L; z += .61) for (const s of [-1, 1]) {   // tie plates + spikes
      const x = X + s * .7525; g.set(SURF.RUST_METAL, rng.pick(['#d8c4b4', '#b8a698', '#e6d2c0']), { ao: .9 }); g.box(x - .16, -.17, -z - .085, x + .16, -.142, -z + .085, SK);
      g.tint('#cdbcab').box(x + s * .1 - .018, -.142, -z - .05, x + s * .1 + .018, -.118, -z - .014, { skip: '-y-z-x' });
    }
  }
  // Anything thin and long runs in pieces of about 8 m: a 60 m sliver of a triangle that reaches behind the camera loses so much depth
  // precision that single pixels of the rail shine through roofs and runner.
  const cut = (L, f) => { const n = Math.ceil(L / 8); for (let i = 0; i < n; i++) f(-L * i / n, -L * (i + 1) / n); };
  function rails(g, X, L, lod, dirt = 1) { const O = { segs: Math.ceil(L / 8) };
    for (const s of [-1, 1]) { const x = X + s * .7525; const at = r => r.map(([a, b]) => [a + x, b]);
      if (lod) { g.set(SURF.STEEL_BRUSHED, '#c9c0b4', { rough: -.05 }); cut(L, (a, b) => g.quad([x - .035, 0, a], [x + .035, 0, a], [x + .035, 0, b], [x - .035, 0, b])); g.set(SURF.RUST_METAL, '#8c98a4', { ao: .8 }); cut(L, (a, b) => { quadX(g, x - .036, -.16, 0, a, b, -1); quadX(g, x + .036, -.16, 0, a, b, 1); }); continue; }
      g.set(SURF.RUST_METAL, '#93a0ac', { ao: .85 }); g.extrudeZ(at(RAIL.slice(0, 5)), 0, -L, O); g.extrudeZ(at(RAIL.slice(9)), 0, -L, O);
      g.set(SURF.STEEL_BRUSHED, '#b5a695', { rough: .12 }); g.extrudeZ(at(RAIL.slice(4, 6)), 0, -L, O); g.extrudeZ(at(RAIL.slice(8, 10)), 0, -L, O);
      g.set(SURF.STEEL_BRUSHED, '#e2dcd2', { rough: -.12 }); g.extrudeZ(at(RAIL.slice(5, 9)), 0, -L, O);
      for (let z = 7 + s * 1.5 + (X + 10) % 5; z < L; z += 12) { g.set(SURF.RUST_METAL, '#a08d80', { ao: .8 }).box(x - .045, -.13, -z - .3, x + .045, -.05, -z + .3, SK); g.set(SURF.RUBBER, '#1a1614').box(x - .038, -.02, -z - .006, x + .038, .0015, -z + .006, SK); }
    }
  }
  // protected third rail: steel rail on insulators under a pale cover board
  function thirdRail(g, x, L, cover, lod, ao = 1) {
    g.set(SURF.WOOD_PLANK, cover, { ao }); const b = (y0, y1, x0, x1) => cut(L, (p, q) => { g.quad([x1, y1, p], [x1, y1, q], [x0, y1, q], [x0, y1, p]); quadX(g, x0, y0, y1, p, q, -1); quadX(g, x1, y0, y1, p, q, 1); });
    b(.17, .21, x - .13, x + .13); if (lod) return;
    g.set(SURF.STEEL_BRUSHED, '#8d8478', { ao: .5, rough: .1 }); cut(L, (p, q) => g.box(x - .035, -.05, q, x + .035, .07, p, SK));
    for (let z = 1.2; z < L; z += 3) { g.set(SURF.PLAIN, '#c9b9a0', { ao: .6 }).box(x - .06, -.2, -z - .08, x + .06, -.05, -z + .08, SK); g.set(SURF.RUST_METAL, '#5a463a', { ao: .7 }).box(x + .1, -.2, -z - .03, x + .13, .17, -z + .03, SK).box(x - .13, .14, -z - .03, x + .13, .17, -z + .03, SK); }
    for (let z = 5; z < L; z += 5) g.set(SURF.WOOD_PLANK, '#3a322b').box(x - .131, .165, -z - .008, x + .131, .2115, -z + .008, SK);
  }
  function timber(g, x0, x1, y0, y1, L, tint, lod) {                          // long guard timber, grain along z
    g.set(SURF.WOOD_PLANK, tint); cut(L, (p, q) => { g.quad([x0, y1, p], [x1, y1, p], [x1, y1, q], [x0, y1, q]); g.quad([x0, y0, q], [x0, y0, p], [x0, y1, p], [x0, y1, q], { ao: [.6, .6, 1, 1] }); g.quad([x1, y0, p], [x1, y0, q], [x1, y1, q], [x1, y1, p], { ao: [.6, .6, 1, 1] }); });
    if (!lod) for (let z = 2.5; z < L; z += 5) { g.set(SURF.WOOD_PLANK, '#453b32').box(x0 - .002, y1 - .03, -z - .01, x1 + .002, y1 + .002, -z + .01, SK); g.set(SURF.RUST_METAL, '#4a3a30'); for (const d of [-.25, .25]) g.box((x0 + x1) / 2 - .03, y1, -z + d - .03, (x0 + x1) / 2 + .03, y1 + .02, -z + d + .03, SK); }
  }
  function railing(g, c, x, L, y, tint, { h = 1.1, step = 1.5, lattice = false, kick = true } = {}, lod) {
    g.set(SURF.PAINTED_METAL, tint, { rough: -.1 });
    for (const [b, t] of [[g, 1], [c, 1]]) { if (!b) continue; if (b !== g) b.set(SURF.PAINTED_METAL, '#fff');
      const run = b === g ? cut : (L, f) => f(0, -L); for (const k of lod ? [h] : [h, h * .66, h * .33]) run(L, (p, q) => beam(b, [x, y + k, p], [x, y + k, q], .055, .055)); if (kick) run(L, (p, q) => beam(b, [x, y + .08, p], [x, y + .08, q], .02, .16));
      for (let z = step / 2; z < L; z += lod ? step * 2 : step) b.box(x - .035, y, -z - .03, x + .035, y + h, -z + .03, SK);
      if (lattice && !lod) for (let z = step / 2; z < L - step; z += step) { beam(b, [x, y + .16, -z], [x, y + h, -z - step], .02, .035); beam(b, [x, y + h, -z], [x, y + .16, -z - step], .02, .035); } }
  }
  function cabinet(g, x, y, z, w, h, d, tint, rng) {                          // relay case on legs with doors, label, conduit
    g.set(SURF.PAINTED_METAL, tint, { ao: .95 }).bevelBox(x - w / 2, y + .18, z - d, x + w / 2, y + .18 + h, z, .02); g.set(SURF.PAINTED_METAL, '#4a4a46').box(x - w / 2 + .05, y, z - d + .05, x - w / 2 + .12, y + .18, z - .05, SK).box(x + w / 2 - .12, y, z - d + .05, x + w / 2 - .05, y + .18, z - .05, SK);
    g.set(SURF.RUBBER, '#222').box(x - .006, y + .24, z - .001, x + .006, y + .12 + h, z + .004, SK); g.set(SURF.STEEL_BRUSHED, '#bbb').box(x + .04, y + .18 + h * .45, z, x + .08, y + .18 + h * .62, z + .03, SK);
    g.set(SURF.PLAIN, '#e8d27a').box(x - w * .36, y + h * .85, z, x - w * .14, y + h * 1.02, z + .004, SK); g.set(SURF.PAINTED_METAL, '#6c6a63'); beam(g, [x + w * .3, y + .02, z - d * .5], [x + w * .3, y + .02, z - d * .5 - 6], .05, .05);
  }
  // signal mast facing the runner. asp: aspect lamps lit 'g' | 'r' | 'y'
  function signal(g, x, y, z, H, asp, c) {
    g.set(SURF.PAINTED_METAL, '#8f938f').cyl([x, y, z], [x, y + H, z], .07, .06, 8); g.box(x - .2, y, z - .2, x + .2, y + .08, z + .2, SK); if (c) c.box(x - .06, y, z - .06, x + .06, y + H, z + .06);
    const hy = y + H - 1.25; g.set(SURF.PAINTED_METAL, '#23262a', { rough: -.05 }).bevelBox(x - .23, hy, z + .08, x + .23, hy + 1.25, z + .3, .03);
    const col = { r: '#ff2a18', y: '#ffb020', g: '#2cff8a' }; ['r', 'y', 'g'].forEach((k, i) => { const Y = hy + 1.02 - i * .4, on = asp.includes(k);
      g.set(SURF.PAINTED_METAL, '#14161a'); for (let s = 0; s < 6; s++) { const a = s / 6 * Math.PI, b = (s + 1) / 6 * Math.PI, R = .17; g.quad([x + Math.cos(b) * R, Y + Math.sin(b) * R, z + .3], [x + Math.cos(a) * R, Y + Math.sin(a) * R, z + .3], [x + Math.cos(a) * R, Y + Math.sin(a) * R, z + .58], [x + Math.cos(b) * R, Y + Math.sin(b) * R, z + .58]); }
      g.set(SURF.LIGHT, on ? col[k] : '#241c18', { emit: on ? 30 : 0 }); g.push().translate(x, Y, z + .31); const p = []; for (let s = 0; s < 10; s++) p.push([Math.cos(s * .6283) * .115, Math.sin(s * .6283) * .115]); g.poly(p, 0, 1); g.pop(); });
    g.set(SURF.PAINTED_METAL, '#777b78'); for (let k = .3; k < H - .3; k += .32) g.box(x - .17, y + k, z - .1, x + .17, y + k + .025, z - .07, SK); beam(g, [x - .17, y, z - .085], [x - .17, y + H, z - .085], .03, .03); beam(g, [x + .17, y, z - .085], [x + .17, y + H, z - .085], .03, .03);
  }

  // ---- outer strip of the open-air themes: x 7.66 .. 13.0 on side s, z0 .. z1 ------------------------------------------------
  function strip(g, c, s, z0, z1, kind, th, seed, rng, lod) {
    const T = THEME[th], X = s * OX, el = th === 'el', CONC = th === 'bridge' ? '#7c8283' : '#92918a';
    const pl = (a, b, y, o) => g.quad([Math.min(a, b), y, -z0], [Math.max(a, b), y, -z0], [Math.max(a, b), y, -z1], [Math.min(a, b), y, -z1], { uvo: [Math.min(a, b), z0 + seed * 60], ...o }), up = (x, y0, y1, d, o) => quadX(g, x, y0, y1, -z0, -z1, d, o);
    const each = (st, off, f) => { for (let z = Math.ceil((z0 - off) / st) * st + off; z < z1 - .05; z += st) f(z); };
    if (kind === 'slab') {
      g.set(ID.DECK, CONC, { seed: el ? 150 : 200 }); const r = .7525;
      pl(s * 7.66, X - s * (r + .10), -.012); pl(X - s * (r - .12), X - s * .17, -.012); pl(X + s * .17, X + s * (r - .12), -.012); pl(X + s * (r + .10), s * 13, -.012);
      g.set(SURF.PLAIN, '#26211d', { ao: .4 }); pl(X - s * (r + .10), X - s * (r - .12), -.12); pl(X + s * (r - .12), X + s * (r + .10), -.12); g.set(SURF.GRILLE, '#6f7470', { ao: .7 }); pl(X - .17, X + .17, -.016);
      if (lod) return;
      g.set(SURF.PLAIN, '#a89c80', { rough: .1 }); each(6, 1, z => g.quad([s * 11.62 - .05, -.006, -z], [s * 11.62 + .05, -.006, -z], [s * 11.62 + .05, -.006, -z - 3.6], [s * 11.62 - .05, -.006, -z - 3.6]));
      each(17, 6, z => { g.set(SURF.DIAMOND_PLATE, '#b9bcb6').box(s * 12.1 - .55, -.012, -z - 1.3, s * 12.1 + .55, .012, -z, SK); g.set(SURF.RUBBER, '#1c1b19', { ao: .8 }); g.quad([s * 8.2 - .3, -.008, -z - 5], [s * 8.2 + .3, -.008, -z - 5], [s * 8.2 + .3, -.008, -z - 5.5], [s * 8.2 - .3, -.008, -z - 5.5]); });
    } else if (kind === 'ties' || kind === 'tiesc') { const conc = kind === 'tiesc'; if (conc) { g.set(ID.DECK, CONC, { seed: el ? 120 : 190 }); pl(s * 11.28, s * 13, 0); }
      if (lod) { g.set(ID.TIE, '#54412f', { ao: .8 }); pl(X - 1.3, X + 1.3, -.17); if (!conc) { g.set(SURF.WOOD_PLANK, '#a39278'); pl(s * 11.28, s * 13, 0); } }
      else {
        openTies(g, X, z0, z1, rng);
        for (const d of [-1, 1]) { g.set(SURF.WOOD_PLANK, '#d3c3a6'); const a = X + d * 1.2, b = X + d * 1.4; pl(a, b, .03); up(a - (d < 0 ? .2 : 0) , -.16, .03, -1, { ao: [.5, .5, 1, 1] }); up(b + (d < 0 ? .2 : 0), -.16, .03, 1, { ao: [.5, .5, 1, 1] }); each(5, 2.5, z => g.set(SURF.WOOD_PLANK, '#4e4437').box(Math.min(a, b) - .002, 0, -z - .01, Math.max(a, b) + .002, .032, -z + .01, SK)); }
        const [a, b] = s > 0 ? [11.28, 13] : [-13, -11.28]; if (conc) { g.set(SURF.WOOD_PLANK, '#cbbb9e'); pl(s * 11.24, s * 11.44, .07); up(s * 11.44, 0, .07, s); up(s * 11.24, -.1, .07, -s); each(9, 4, z => g.set(SURF.DIAMOND_PLATE, '#b9bcb6').box(s * 12.1 - .5, 0, -z - .9, s * 12.1 + .5, .02, -z, SK)); }
        else for (let z = z0; z < z1 - .1;) { const w = Math.min(.232, z1 - z); g.set(SURF.WOOD_PLANK, rng.pick(['#c0ae92', '#ab9a80', '#cdbca0', '#9b8a72', '#b3a996'])); const j = rng.range(-.04, .04), y = rng.range(-.012, .006); g.quad([a + j, y, -z], [b + j, y, -z], [b + j, y, -z - w], [a + j, y, -z - w], { uvo: [rng() * 5, rng() * 5] }); g.ao(.5); g.quad([a + j, y - .05, -z], [b + j, y - .05, -z], [b + j, y, -z], [a + j, y, -z]); z += .245; }
        g.set(SURF.RIVETED_STEEL, T.steel); up(s * 11.28, -.6, -.03, -s, { ao: [.3, .3, .8, .8] });
      }
    } else {
      g.set(SURF.BALLAST, '#b8aa9a', { ao: .9 }); pl(X - 1.55, X + 1.55, -.20); g.set(ID.DECK, CONC, { seed: 90 }); pl(s * 11.28, s * 13, 0);
      for (const [a, b, d] of [[s * 7.66, s * 7.86, s], [s * 11.1, s * 11.3, -s]]) { g.set(SURF.CONCRETE, '#b7b1a6'); pl(a, b, .16); up(d === s ? b : a, -.2, .16, d, { ao: [.5, .5, 1, 1] }); if (d !== s) up(b, 0, .16, s, { ao: [.6, .6, 1, 1] }); }
      if (lod) return;
      each(.66, .3, z => { const v = rng.pick(['#aaa49a', '#9d978d', '#b5afa4', '#a59c8e']); g.set(SURF.CONCRETE, v); const w = .125, y = -.15 - rng() * .01; g.quad([X - 1.25, y, -z + w], [X + 1.25, y, -z + w], [X + 1.25, y, -z - w], [X - 1.25, y, -z - w], { uvo: [rng() * 9, rng() * 9] }); g.ao(.55); g.quad([X - 1.25, y - .08, -z + w + .02], [X + 1.25, y - .08, -z + w + .02], [X + 1.25, y, -z + w], [X - 1.25, y, -z + w]); for (const q of [-1, 1]) g.set(SURF.RUST_METAL, '#8a6f5c', { ao: .8 }).box(X + q * .7525 - .15, y, -z - .07, X + q * .7525 + .15, y + .025, -z + .07, SK); });
      // cable trough with loose lids along the railing
      each(1, 0, z => { g.set(SURF.CONCRETE, rng.pick(['#aba59a', '#b8b2a6', '#9c968b'])); g.box(s * 12.72 - .19, 0, -Math.min(z + .985, z1), s * 12.72 + .19, .13 + rng() * .008, -z - .008, SK); });
    }
  }
  function openTies(g, X, z0, z1, rng) {
    for (let z = z0 + .31; z < z1; z += .61) { const w = .12 + rng() * .02, a = 1.42 + rng.range(-.08, .08), o = rng.range(-.05, .05), y = -.16 - rng() * .014, uo = rng.int(0, 9), k = rng.range(-.02, .02); g.set(ID.TIE, rng.pick(TIE2), { seed: rng.int(0, 255) });
      const x0 = X - a + o, x1 = X + a + o, za = -z + w, zb = -z - w; g.quad([x0, y, za - k], [x1, y, za + k], [x1, y, zb + k], [x0, y, zb - k], { uvo: [uo, uo] }); g.quad([x0, y - .2, za - k], [x1, y - .2, za + k], [x1, y, za + k], [x0, y, za - k], { uvo: [uo, uo + .3], ao: [.35, .35, .85, .85] });
      for (const s of [-1, 1]) { const x = X + s * .7525; g.set(SURF.RUST_METAL, '#c9ab94', { ao: .9 }); g.box(x - .17, y, -z - .09, x + .17, y + .022, -z + .09, SK); } }
  }
  // edge of the structure: 0 pipe railing with a diagonal lattice, 1 plate girder with a hand rail, 2 welded mesh panels, 3 plain pipes
  function edge(g, c, s, L, T, kind, lod, X = 13.1) {
    if (kind !== 1) { railing(g, c, s * X, L, .16, T.rail, { lattice: kind === 0, h: 1.05 }, lod); if (kind === 2 && !lod) { g.set(SURF.PAINTED_METAL, T.rail); for (let z = .3; z < L; z += .3) beam(g, [s * X, .2, -z], [s * X, 1.2, -z], .014, .014); for (let y = .32; y < 1.1; y += .2) beam(g, [s * X, y, 0], [s * X, y, -L], .014, .014); } return; }
    g.set(SURF.RIVETED_STEEL, T.steel); quadX(g, s * 13.04, .1, .92, 0, -L, -s, { ao: [.6, .6, 1, 1] }); quadX(g, s * 13.16, .1, .92, 0, -L, s); if (c) c.set(0).box(s * 13.04, 0, -L, s * 13.16, .95, 0);
    g.set(SURF.PAINTED_METAL, T.rail, { rough: -.1 }); g.box(s * 12.92, .92, -L, s * 13.28, .97, 0, { skip: '-z' }); if (lod) return; for (let z = .75; z < L; z += 1.5) { g.box(s * 12.95, .12, -z - .03, s * 13.04, .92, -z + .03, SK); g.box(s * 13.07, .97, -z * 2 - .025, s * 13.12, 1.32, -z * 2 + .025, SK); if (z * 2 > L - 1.5) continue; } beam(g, [s * 13.095, 1.32, 0], [s * 13.095, 1.32, -L], .05, .05);
  }
  // trackside lamp: slim post outside the railing, warm bell lamp over the walkway
  function lamp(g, c, x, z, T, k) { const d = x > 0 ? -1 : 1; g.set(SURF.PAINTED_METAL, T.rail, { rough: -.1 }).cyl([x, -.4, z], [x, 3.1, z], .055, .04, 7); beam(g, [x, 3.05, z], [x + d * .7, 3.3, z], .04, .04); g.push().translate(x + d * .7, 3.02, z).lathe([[.17, 0], [.15, .1], [.05, .2], [.03, .3]], 9).pop(); g.set(SURF.LIGHT, '#ffd59a', { emit: 9 }).box(x + d * .7 - .09, 2.99, z - .09, x + d * .7 + .09, 3.03, z + .09, {}); g.set(SURF.PAINTED_METAL, '#3a3d3b').box(x - .52, 1.72, z + .05, x + .52, 2.24, z + .07, {}); g.surf(SURF.SIGN).tint('#fff').ao(1).emit(0).rough(-.1); signZ(g, 'tk-' + k % 4, x, 1.98, z + .075, 1.0, .5); if (c) c.set(0).box(x - .05, 0, z - .05, x + .05, 3.1, z + .05); }

  // ---- one piece -------------------------------------------------------------------------------------------------------
  // right edge of the narrow deck beside HODL AVENUE: a black cable duct along the timber, a pale ribbed walkway (or concrete), a girder and an open railing over the street
  function avenueEdge(g, c, L, T, seed, rng, lod) {
    const pl = (a, b, y, o) => g.quad([a, y, 0], [b, y, 0], [b, y, -L], [a, y, -L], { uvo: [a, seed * 60], ...o }), up = (x, y0, y1, d, o) => quadX(g, x, y0, y1, 0, -L, d, o), slat = seed % 2 === 0;
    if (slat) { // ribbed boards: the ribs run with the track, one butt joint every 3 m
      if (lod) { g.set(SURF.WOOD_PLANK, '#c9b89c'); pl(5.98, 7.5, .015); } else for (let z = 0; z < L; z += 3) { const z1 = Math.min(L, z + 3), v = rng.range(.84, 1); for (let k = 0; k < 9; k++) { const a = 5.98 + k * .169, b = a + .15, q = v * rng.range(.9, 1.04); g.set(SURF.WOOD_PLANK, '#fff', { seed: k }).rgb(Math.min(1, .86 * q), .775 * q, .64 * q); g.quad([a, .02, -z - .008], [b, .02, -z - .008], [b, .02, -z1 + .008], [a, .02, -z1 + .008], { uv: [z + k * 1.7, a, z1 + k * 1.7, b] }); } }
      g.set(SURF.PLAIN, '#3b332a', { ao: .5 }); pl(5.96, 7.5, .004);
    } else { g.set(ID.DECK, '#a7a49b', { seed: 110 }); pl(5.98, 7.5, .012); if (!lod) for (let z = 4; z < L; z += 11) { g.set(SURF.DIAMOND_PLATE, '#b9bcb6').box(6.3, .012, -z - 1.3, 7.3, .03, -z, SK); } }
    g.set(SURF.PAINTED_METAL, '#1d2322', { rough: -.12 }); pl(5.60, 5.86, .13); up(5.60, -.05, .13, -1); up(5.86, .0, .13, 1); if (!lod) for (let z = 1.5; z < L; z += 1.5) { g.set(SURF.PAINTED_METAL, '#39413e').box(5.59, .128, -z - .03, 5.87, .142, -z + .03, SK); if (z % 6 === 0) g.set(SURF.PLAIN, '#d8c98f').box(5.66, .131, -z - .62, 5.80, .134, -z - .30, SK); }
    g.set(SURF.PLAIN, '#17140f', { ao: .3 }); pl(5.86, 5.98, -.02);
    g.set(SURF.PAINTED_METAL, T.curb, { rough: .1 }); pl(7.5, 7.66, .16); up(7.5, .0, .16, -1, { ao: [.7, .7, 1, 1] }); g.set(SURF.RIVETED_STEEL, T.steel); pl(7.66, 8.06, .10); up(7.66, .1, .16, 1); up(8.06, -1.9, .10, 1, { ao: [.8, .8, 1, 1] });
    edge(g, c, 1, L, T, [0, 2, 3, 2][seed % 4], lod, 7.86); if (lod) return;
    for (let z = 10 + seed * 3, k = seed + 1; z < L - 2; z += 30, k += 2) lamp(g, c, 8.12, -z, T, k);
  }
  // where the outer right track stops: end wall of the wide deck, railing across, buffer stop with a red lamp. dir 1 = the wide deck begins here (its wall faces the runner)
  function deckEnd(g, dir, T) {
    if (dir > 0) { g.set(SURF.RIVETED_STEEL, T.steel, { ao: .85 }); g.quad([8.0, -2.2, 0], [13.2, -2.2, 0], [13.2, .1, 0], [8.0, .1, 0]); for (let x = 8.4; x < 13.2; x += 1.1) g.box(x - .05, -2.1, 0, x + .05, .0, .1, SK); g.set(SURF.PAINTED_METAL, T.curb); g.box(8.0, .06, -.3, 13.2, .16, .08, SK); }
    const z = dir > 0 ? -.12 : .12; g.set(SURF.PAINTED_METAL, T.rail, { rough: -.1 }); for (const y of [.42, .76, 1.15]) beam(g, [7.9, y, z], [13.1, y, z], .05, .05, { up: [0, 0, 1] }); for (let x = 8.0; x < 13.2; x += 1.27) g.box(x - .03, .1, z - .03, x + .03, 1.15, z + .03, SK);
    if (dir > 0) { const Z = -1.5; g.set(SURF.PAINTED_METAL, '#8e1f16', { rough: -.1 }).box(9.4 - 1.15, .55, Z - .3, 9.4 + 1.15, .95, Z, SK); g.set(SURF.PLAIN, '#e9e2d0'); for (const x of [-.8, 0, .8]) g.box(9.4 + x - .16, .56, Z, 9.4 + x + .16, .94, Z + .01, SK); g.set(SURF.PAINTED_METAL, '#33302b'); for (const s of [-1, 1]) { beam(g, [9.4 + s * .75, .75, Z - .1], [9.4 + s * .75, 0, Z - 1.9], .14, .14); g.box(9.4 + s * .75 - .08, 0, Z - .25, 9.4 + s * .75 + .08, .6, Z - .05, SK); } g.set(SURF.LIGHT, '#ff2a18', { emit: 16 }).box(9.3, 1.02, Z - .1, 9.5, 1.2, Z + .02, {}); }
  }

  function piece(th, L, seed, lod = false) {
    const cut = th === 'av', TRACKS = cut ? [...LANES, -OX] : TRACKS5; if (cut) th = 'el'; const T = THEME[th], rng = makeRng(seed + 11), g = new GeoBuilder(), c = lod ? null : new GeoBuilder(); const open = th === 'el', ind = th === 'bed' || th === 'hall', out = STRIP[seed % 8] || STRIP[0], segs = s => { const l = out[s > 0 ? 1 : 0]; return l.map(([z, k], i) => [z, Math.min(L, i + 1 < l.length ? l[i + 1][0] : L), k]).filter(([a, b]) => b > a + .1); };
    const plane = (x0, x1, y, o) => g.quad([x0, y, 0], [x1, y, 0], [x1, y, -L], [x0, y, -L], o), wall = (x, y0, y1, d, o) => quadX(g, x, y0, y1, 0, -L, d, o);
    // floor between / below the ties
    if (open) {
      g.set(SURF.PAINTED_METAL, T.steel, { ao: .5 }); if (!lod) for (const X of TRACKS) for (const s of [-1, 1]) { const x = X + s * .75; plane(x - .2, x + .2, -.4); wall(x - s * .2, -1.1, -.42, -s, { ao: [.4, .4, .9, .9] }); }
      if (!lod) for (let z = 5; z < L; z += 10) { g.ao(.55).box(-13, -1.9, -z - .22, cut ? 8 : 13, -.85, -z + .22, SK); for (const X of TRACKS) beam(g, [X - .7, -.55, -z + 1], [X + .7, -.55, -z + 9], .1, .1); }
      // street under the structure
      g.set(SURF.ASPHALT, '#b9b4ae', { ao: .42 }); plane(-13.5, 13.5, -7); g.set(SURF.PLAIN, '#a89a78', { ao: .4 }); if (!lod) for (let z = 1; z < L; z += 9) for (const x of [-4.6, 4.6]) g.quad([x - .07, -6.985, -z], [x + .07, -6.985, -z], [x + .07, -6.985, -z - 3], [x - .07, -6.985, -z - 3]);
      for (let z = 5; z < L; z += 20) for (const s of [-1, 1]) { const x = cut && s > 0 ? 7.2 : s * 12.1; g.set(SURF.RIVETED_STEEL, T.steel, { ao: .75 }).box(x - .3, -7, -z - .3, x + .3, -1.9, -z + .3, SK); g.set(SURF.CONCRETE, '#8f8a82', { ao: .7 }).box(x - .55, -7, -z - .55, x + .55, -6.3, -z + .55, SK); }
      if (lod) for (const X of LANES) { g.set(ID.TIE, '#54412f', { ao: .8 }); plane(X - 1.3, X + 1.3, -.17); }
    } else {
      const fl = th === 'bridge' ? [SURF.STUCCO, '#34383c'] : [SURF.BALLAST, '#6a635b'];
      if (lod) { g.set(ind ? SURF.BALLAST : SURF.WOOD_TIE, ind ? '#57504a' : '#4b433d', { ao: .8 }); for (const X of ind ? TRACKS : LANES) plane(X - 1.5, X + 1.5, -.17); }
      for (const [a, b] of ind ? [[-5.5, 5.5], [-11.32, -7.6], [7.6, 11.32]] : [[-5.5, 5.5]]) { g.set(fl[0], fl[1], { ao: .6 }); plane(a, b, -.33); }
    }
    for (const X of TRACKS) { if (!lod) { if (ind) ties(g, X, L, rng, th, lod); else if (Math.abs(X) < 5) openTies(g, X, 0, L, rng); } rails(g, X, L, lod); if (c && !ind) { c.set(0); for (let z = .31; z < L; z += .61) c.quad([X - 1.27, -.17, -z + .12], [X + 1.27, -.17, -z + .12], [X + 1.27, -.17, -z - .12], [X - 1.27, -.17, -z - .12]); } }
    // between the lanes: green guard channel (left of each gap) and covered third rail
    for (const x of [-1.85, 1.85]) { if (x > 0) thirdRail(g, x, L, ind ? '#8d8371' : '#b5a68b', lod, .85); else { g.set(SURF.RIVETED_STEEL, T.steel, { ao: .75 }); plane(x - .13, x + .13, .05); wall(x - .13, -.35, .05, -1, { ao: [.4, .4, 1, 1] }); wall(x + .13, -.35, .05, 1, { ao: [.4, .4, 1, 1] }); if (!lod) for (let z = .5; z < L; z += .5) { rivet(g, x - .09, .05, -z, 0, 0); } } }
    for (const s of [-1, 1]) {
      const S = (a, b) => s > 0 ? [a, b] : [-b, -a];
      // curb / guard timbers next to the lanes
      if (open) { const [a, b] = S(5.34, 5.54); timber(g, a, b, -.36, .1, L, T.curb, lod); } else { const [a, b] = S(5.36, 5.56); g.set(th === 'bridge' ? SURF.PAINTED_METAL : SURF.CONCRETE, th === 'bridge' ? T.edge : T.curb, { rough: th === 'bridge' ? .25 : 0 }); plane(a, b, .1); wall(s * 5.36, -.33, .1, -s, { ao: [.4, .4, 1, 1] }); wall(s * 5.56, -.05, .1, s); }
      if (cut && s > 0) { avenueEdge(g, c, L, T, seed, rng, lod); continue; }
      // walkway between lanes and outer track: x 5.6 .. 7.55
      { const [a, b] = S(5.56, 7.5); const y = open ? .0 : 0;
        if (lod) { g.set(ind ? SURF.STUCCO : ID.DECK, T.walk, { seed: 80 }); plane(a, b, y); }
        else for (let z = 0, i = 0; z < L; z += 3, i++) { const z1 = Math.min(L, z + 3); const grate = open && ((i + seed) % 7 === 3 || (seed % 3 === 1 && s < 0 && i % 5 === 1)); g.set(grate ? SURF.DIAMOND_PLATE : ind ? SURF.STUCCO : ID.DECK, grate ? '#f0f0ec' : T.walk, { rough: rng.range(-.12, .08), seed: 80 }); const v = rng.range(.86, 1); g._rgb = g._rgb.map(q => q * v | 0);
          const y1 = y + rng.range(-.006, .004); g.quad([a + .01, y1, -z - .012], [b - .01, y1, -z - .012], [b - .01, y1, -z1 + .012], [a + .01, y1, -z1 + .012], { uvo: [a, z + seed * 60] }); if (open) g.quad([a, y1 - .1, -z - .012], [b, y1 - .1, -z - .012], [b, y1, -z - .012], [a, y1, -z - .012], { ao: [.3, .3, .8, .8] }); }
        g.set(SURF.RUBBER, '#17150f', { ao: .3 }); if (!lod) plane(a, b, y - .03);
        // edge channel towards the outer track
        const e0 = s * 7.5, e1 = s * 7.66; g.set(open ? SURF.RIVETED_STEEL : th === 'bridge' ? SURF.PAINTED_METAL : SURF.CONCRETE, ind ? T.curb : T.edge, { rough: ind ? 0 : .3 }); plane(Math.min(e0, e1), Math.max(e0, e1), .13); wall(e0, -.05, .13, -s, { ao: [.7, .7, 1, 1] }); wall(e1, -.5, .13, s, { ao: [.35, .35, 1, 1] });
        // cable trunking with lids
        if (!lod) for (let z = 0; z < L; z += 1.0) { g.set(SURF.CONCRETE, rng.pick(['#8c877e', '#9a958b', '#7e7a72'])); const tx = s * 7.24; g.box(tx - .16, -.02, -z - .985, tx + .16, .11 + rng() * .006, -z - .008, SK); }
      }
      // beyond the outer track
      thirdRail(g, s * 11.02, L, ind ? '#8d8371' : T.curb, lod, .95);
      if (!ind) for (const [z0, z1, k] of segs(s)) strip(g, c, s, z0, z1, k, th, seed, rng, lod);
      if (open) {
        g.set(SURF.RIVETED_STEEL, T.steel); const gx = s * 13.0, gx2 = s * 13.2; plane(Math.min(gx, gx2), Math.max(gx, gx2), .16); wall(gx, -.1, .16, -s); wall(gx2, -1.9, .16, s, { ao: [.8, .8, 1, 1] });
        edge(g, c, s, L, T, (seed * 2 + (s > 0 ? 1 : 0) + (seed > 1 ? 1 : 0)) % 4, lod); if (!lod) for (let z = 13, k = seed + (s > 0 ? 1 : 0); z < L; z += 30, k += 2) lamp(g, c, s * 13.32, -z - (s > 0 ? 9 : 0), T, k);
      } else if (th === 'bridge') { g.set(ID.DECK, '#8d9093', { seed: 60 }); { const [p, q] = S(13, 14.2); plane(p, q, -.02); } }
      else if (th === 'bed') {                                                      // raised bench walkway along the tunnel wall
        const [a, b] = S(11.3, 13.45); g.set(SURF.CONCRETE, '#8f897e'); wall(s * 11.3, -.33, .95, -s, { ao: [.25, .25, .95, .95] }); plane(a, b, .95, { ao: s > 0 ? [1, .55, .55, 1] : [.55, 1, 1, .55] });
        const [p, q] = S(11.26, 11.46); g.set(SURF.PLAIN, '#c9a94a', { rough: .1 }); plane(p, q, .985); wall(s * 11.26, .86, .985, -s); railing(g, null, s * 11.62, L, .95, '#8d8a80', { h: .95, step: 2, kick: false }, lod);
        if (!lod) for (let z = 2; z < L; z += 4) { g.set(SURF.CONCRETE, '#4b4842', { ao: .6 }).box(s * 11.295, .1, -z - 1.1, s * 11.31, .62, -z, SK); }
      } else { g.set(SURF.CONCRETE, '#6f6a62', { ao: .5 }); wall(s * 11.25, -.33, 1.05, -s, { ao: [.4, .4, 1, 1] }); }
    }
    if (lod) return { g };
    // ---- clutter ------------------------------------------------------------------------------------------------------
    const seat = (x, z) => { const s = rng.sign(); g.set(SURF.RUST_METAL, '#7c5b48'); beam(g, [x, .06, z], [x + s * .06, .06, z - 7.5], .07, .12); };
    if (!ind || th === 'bed') { const n = L > 30 ? 3 : 1; for (let i = 0; i < n; i++) { const s = rng.sign(), z = -rng.range(4, L - 8), x = s * rng.range(6.0, 6.4); const k = rng.int(0, 3); if (th === 'bed' && k < 2) continue; if (k === 0) cabinet(g, x, 0, z, .8, 1.15, .5, rng.pick(['#9aa096', '#7f8a83', '#a7a295']), rng); else if (k === 1) cabinet(g, x, 0, z, .55, .7, .4, '#8b9188', rng); else if (k === 2) seat(s * 6.3, z); else { g.set(SURF.WOOD_TIE, '#7a6857'); for (let q = 0; q < 5; q++) beam(g, [x - .5 + q * .26 % .8, .11 + (q > 2 ? .2 : 0), z], [x - .5 + q * .26 % .8 + rng.range(-.05, .05), .11 + (q > 2 ? .2 : 0), z - 2.4], .22, .2, { caps: true }); } } }
    // what the track gang left behind: slack cables, a coil, boards, sandbags, small marker lamps on the edge, a trodden crossing of planks between the rails
    if (!ind) for (const s of [-1, 1]) { const y0 = cut && s > 0 ? .02 : .0, X = s * 6.45, one = seed * 2 + (s > 0 ? 1 : 0);
      const slack = (x, a, b, r, amp, ph, col) => { g.set(SURF.RUBBER, col, { rough: -.15 }); let p = null; for (let z = a; z <= b; z += 1.4) { const q = [x + Math.sin(z * .33 + ph) * amp + Math.sin(z * .91 + ph * 2) * amp * .35, y0 + r, -z]; if (p) g.cyl(p, q, r, r, 5, { caps: false }); p = q; } };
      slack(X + s * .28, 0, Math.min(L, 24), .032, .13, one, '#191a1b'); if (L > 30) { slack(X - s * .2, 17, 52, .022, .2, one * 1.7, one % 3 === 1 ? '#c4571c' : '#202224'); slack(X + s * .3, 38, L, .036, .10, one + 3, '#17181a'); }
      const zc = rng.range(6, Math.max(7, L - 8)); g.set(SURF.RUBBER, one % 3 === 1 ? '#c4571c' : '#1b1c1e', { rough: -.1 }); for (let k = 0; k < 4; k++) { const R = .30 - k * .025, q = [], cx = X - s * .12 + rng.range(-.04, .04); for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.2832; q.push([cx + Math.cos(a) * R, y0 + .03 + k * .042, -zc + Math.sin(a) * R]); } g.tube(q, .026, 5); }
      if (L > 30) { const zb = rng.range(14, 44), v = rng.range(-.03, .05); for (let k = 0; k < 4; k++) { g.set(SURF.WOOD_PLANK, rng.pick(['#c9b48f', '#b39c78', '#d8c8a6'])); beam(g, [X - s * .35 + k * .21, y0 + .03 + (k === 3 ? .05 : 0), -zb - rng() * .3], [X - s * .35 + k * .21 + v * 2 + rng.range(-.05, .05), y0 + .03 + (k === 3 ? .05 : 0), -zb - 3 - rng() * .4], .19, .045, { caps: true }); }
        const zs = rng.range(4, 54); g.set(SURF.STUCCO, '#a3947a', { ao: .9 }); for (let k = 0; k < 5; k++) g.sphere(X + (k % 3 - 1) * .3 + rng.range(-.04, .04), y0 + (k > 2 ? .24 : .1), -zs + (k > 2 ? .05 : 0) + rng.range(-.05, .05), .22, 7, 5, .5); }
      for (let z = 8 + one % 4 * 3, k = one; z < L; z += 20, k++) { const x = s * 7.58; g.set(SURF.PAINTED_METAL, '#2b2f2e').box(x - .045, .13, -z - .045, x + .045, .50, -z + .045, SK).box(x - .09, .50, -z - .09, x + .09, .53, -z + .1, {}); g.set(SURF.LIGHT, k % 3 === 0 ? '#ffb347' : k % 3 === 1 ? '#6fb8ff' : '#f4fbff', { emit: 9 }).box(x - .05, .53, -z - .05, x + .05, .64, -z + .05, {}); }
      const Xo = cut && s > 0 ? LANES[2] : s * OX, zp = Math.min(L - 4, 12 + one * 5 % 34); if (th === 'el') for (let k = 0; k < 4; k++) { g.set(SURF.WOOD_PLANK, rng.pick(['#b8a688', '#a08c6c', '#c8b898'])); g.box(Xo - .52 + k * .265, -.17, -zp - 2.6 - rng() * .25, Xo - .28 + k * .265, -.035, -zp + rng() * .2, SK); }
    }
    if (c && !ind) { for (const x of [-6.6, 6.6]) c.quad([x - 1, -.03, 0], [x + 1, -.03, 0], [x + 1, -.03, -L], [x - 1, -.03, -L]); for (const x of cut ? [-12.1] : [-12.1, 12.1]) c.quad([x - .9, -.03, 0], [x + .9, -.03, 0], [x + .9, -.03, -L], [x - .9, -.03, -L]);
      if (th === 'bridge') c.quad([-13.3, -.5, 0], [13.3, -.5, 0], [13.3, -.5, -L], [-13.3, -.5, -L]); else for (let z = 5; z < L; z += 10) c.box(-13, -1.9, -z - .22, cut ? 8 : 13, -.85, -z + .22); }
    // signals: dwarf signals on the walkway (below the line of sight over the roof edge, so never in the way), full masts only outside the railing
    if (L > 30) { if (seed % 2 === 0) signal(g, -6.62, 0, -31, 1.5, seed % 4 ? 'g' : 'r', c); if (seed % 3 === 1) signal(g, 6.62, 0, -47, 1.5, seed % 2 ? 'g' : 'y', c); if (open && seed === 2) signal(g, cut ? 8.3 : 13.45, -.2, -22, 4.1, 'g', c); if (open && seed === 3) signal(g, -13.45, -.2, -40, 4.1, 'r', c); }
    return { g, c };
  }

  // ---- lay the ring ------------------------------------------------------------------------------------------------------
  const cache = new Map(), depth = mats.surface; let tris = 0;
  const pause = () => new Promise(r => setTimeout(r));      // a breath after every new piece keeps the loading bar moving
  const get = async (th, L, v) => { const k = th + L + v; if (!cache.has(k)) { const p = piece(th, L, v), q = piece(th, L, v, true); cache.set(k, { near: p.g.geometry(), far: q.g.geometry(), cast: p.c && (th === 'el' || th === 'av' || th === 'bridge') ? p.c.geometry() : null, t: p.g.tris, tf: q.g.tris }); tris += p.g.tris; await pause(); } return cache.get(k); };
  const lay = async (th, s0, s1, vars) => { let i = 0; for (let s = s0; s < s1 - 1; i++) { const L = Math.min(60, s1 - s), k = await get(th, L, L < 60 ? 0 : vars[i % vars.length]); const ind = th === 'bed' || th === 'hall'; const m = ind ? IN.mat : IN.matSun, o = new THREE.Group(), f = new THREE.Group();
      const a = finishMesh(new THREE.Mesh(k.near, m), { cast: false }), b = finishMesh(new THREE.Mesh(k.far, m), { cast: false }); IN.add(o, a); IN.add(f, b); if (!ind) { const c = casterOnly(finishMesh(new THREE.Mesh(k.cast, depth))); o.add(c); }
      if (s1 - s < 61 && th === 'bed' && s >= 1000) { a.material = IN.matSun; b.material = IN.matSun; }
      world.add({ s0: s, s1: s + L, object: o, lod: f, lodDist: 105, name: 'track' }); s += L; } };
  await lay('el', 0, 360, [0, 1, 2, 3]); await lay('el', 360, AV[0], [0]); await lay('av', AV[0], AV[1] - 28, [2, 3, 0, 1]); await lay('av', AV[1] - 28, AV[1], [0]); await lay('el', AV[1], 674, [0]);
  { const e = new GeoBuilder(), b = new GeoBuilder(); deckEnd(e, 1, THEME.el); deckEnd(b, -1, THEME.el); for (const [s, k] of [[AV[1], e], [AV[0], b]]) { const o = new THREE.Group(); IN.add(o, finishMesh(new THREE.Mesh(k.geometry(), IN.matSun), { cast: false })); world.add({ s0: s, s1: s + 3, object: o, name: 'track-end' }); } }
  await lay('bed', 674, 680, [3]); await lay('bed', 680, 800, [3]); await lay('hall', 800, 940, [4]); await lay('bed', 940, 1060, [5]);
  await lay('bridge', 1060, 1500, [6, 7]); await lay('el', 1500, LOOP, [1, 3, 0, 2]);
  if (ctx.manual) console.info('[track]', [...cache].map(([k, v]) => `${k}:${v.t}/${v.tf}`).join(' '));
  return {};
}
