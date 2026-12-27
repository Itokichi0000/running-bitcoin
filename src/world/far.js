// ---------------------------------------------------------------------------
// THE CANAL THAT IS ON NO MAP (S 2040 .. 4080): eight places that come and go. All of them at once would be too much for any telephone, so a place is built while he runs towards it and given back when he has passed.
//   900 m ahead   (600 in the hand: every place that waits there costs 12 MB on the card) a worker builds it (far/make.js: walls, trees of stone, lamps; one to four seconds), and its sky is baked, a strip per frame (sky.js want)
//   then          its shaders compile on the threads of the driver, one mesh per frame goes to the card, its lamps go into the lamp texture (lamps.js patch)
//   last          its light probe is captured, one side of the cube per frame (probes.js steps)
//   40 m behind   everything is given back
// Tools and tests (?manual) and jumps get the place at once, on this thread.
//
// A place = far/<id>_shapes.js (geometry, see make.js) and far/<id>.js, the page side:  export default { start(ctx, group), materials(ctx), raise(ctx, api) }
//   start      once, at the boot, for what costs nothing when nobody is there: ctx.life lists (group is a chunk that always stands), spots on the water, mist
//   materials  { key: material } for the parts with `mat`
//   raise      when the place goes up. api.add(chunk options), api.fx(mesh) (transparent, in fxScene), api.mirror(mesh) (its image in the water), api.world(z -> S helper). Returns nothing or update(dt, t, S). Everything given to the api is taken down with the place
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { ZONES, LOOP, lightOf } from '../config.js';
import { mod } from '../util.js';
import { finishMesh, place as unpack, FORMAT } from '../gfx/geo.js';
import { PROBES } from '../gfx/probes.js';
import { lamps } from '../gfx/lamps.js';
import { raise as raiseChunk } from './wa.js';
import { signTable } from './signs.js';
import { make, unwrap } from './far/make.js';
import { PLACES } from './far/places.js';
import WORKER from 'worker:./far/worker.js';

const BEHIND = 40;
const empty = function () { this.array = new this.array.constructor(0); };

export default async function build(ctx) {
  const { world, renderer, quality, manual, params } = ctx, stream = !manual || params.get('far') === 'worker', AHEAD = quality.lean ? 600 : 900, CLOSE = params.get('far') === 'all' ? AHEAD : 340, all = [];      // ?far=all: as many places as in a real run, at once (tests/limits.mjs)
  for (const id in PLACES) { const z = ZONES.find(z => z.id === id), group = new THREE.Group(), chunk = world.add({ s0: z.s0, s1: z.s1, object: group, name: 'far-' + id, behind: 30 }); await PLACES[id].start?.(ctx, group); all.push({ id, z, chunk, k: ZONES.indexOf(z), i: all.length, def: PLACES[id], state: 0, data: null, run: null, live: [], fx: [], mats: null, tick: null, lit: null, seen: false }); }
  // --- lamps of the neighbours that shine into a place
  const around = P => { const near = l => { const d = mod(l.S - P.z.s0 + 60, LOOP); return d < P.z.s1 - P.z.s0 + 120; }, out = (lamps.dbg || []).filter(near); for (const o of all) if (o !== P && o.lit) out.push(...o.lit.filter(near)); return out.map(({ own, dead, ...l }) => l); };
  const Q = () => { const { guess, ...q } = quality; return JSON.parse(JSON.stringify(q)); };
  // --- on this thread, now
  function here(P) { P.w?.stop(); P.data = make(P.id, quality, P.lit ? [] : around(P)); P.state = 2; }
  function ask(P) {
    P.state = 1; let url = '', w = null, late = 0; const stop = () => { clearTimeout(late); w?.terminate(); if (url) URL.revokeObjectURL(url); w = null; url = ''; P.w = null; }, fail = why => { stop(); if (P.state !== 1) return; console.warn('far place without a worker:', P.id, why || ''); here(P); };
    P.w = { stop }; late = setTimeout(() => fail('too slow'), 60000); try { url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })); w = new Worker(url); w.onmessage = e => { stop(); if (P.state === 1) { P.data = unwrap(e.data); P.state = 2; } }; w.onerror = e => { e.preventDefault?.(); fail(e.message); }; w.postMessage({ id: P.id, q: Q(), signs: signTable(), lean: FORMAT.lean, old: P.lit ? [] : around(P) }); } catch (e) { fail(String(e)); }
  }
  // --- up: a generator, one step per frame
  const ready = m => { const p = renderer.properties.get(m).currentProgram; return !p || p.isReady(); }, diet = g => { if (manual || !g) return; for (const a of [g.index, ...Object.values(g.attributes)]) a.onUpload(empty); };
  const small = new THREE.Scene(); small.matrixAutoUpdate = small.matrixWorldAutoUpdate = false;
  function touch(m, t = ctx.pipeline.gb) { // sends the mesh to the card (and its program through the driver) with a picture of 4 x 4 pixels
    if (ctx.sky.soft || !m.geometry || !t) return; const v = t.viewport.clone(), s = t.scissor.clone(), st = t.scissorTest, p = Object.create(m), set = (k, value) => Object.defineProperty(p, k, { value, writable: true }), ac = renderer.autoClear; set('children', []); set('visible', true); set('frustumCulled', false); set('layers', new THREE.Layers()); set('modelViewMatrix', new THREE.Matrix4()); set('normalMatrix', new THREE.Matrix3()); set('_listeners', undefined); set('onBeforeRender', () => {});
    t.viewport.set(0, 0, 4, 4); t.scissor.set(0, 0, 4, 4); t.scissorTest = true; small.children = [p]; renderer.autoClear = false; renderer.setRenderTarget(t); renderer.render(small, ctx.camera); t.viewport.copy(v); t.scissor.copy(s); t.scissorTest = st; renderer.autoClear = ac; renderer.setRenderTarget(null); small.children = [];
  }
  const warmed = new WeakSet();
  function own(P, o, p) {
    const mat = P.mats[o.mat], object = new THREE.Group(), lod = p.far ? new THREE.Group() : null, mesh = g => { const m = unpack(finishMesh(new THREE.Mesh(g, mat), { cast: !!o.cast, name: o.name })); if (o.free) m.frustumCulled = false; if (o.dry) m.userData.noMirror = true; return m; }; object.add(mesh(p.near)); if (lod) lod.add(mesh(p.far));
    return world.add({ s0: o.s0, s1: o.s1, object, lod, lodDist: o.lodDist, name: o.name || P.id, far: o.far || 0, ...(o.behind ? { behind: o.behind } : {}) });
  }
  function* up(P) {
    // what raise() makes waits outside the picture until its shaders are compiled: seen a frame too early, the driver would have to do it there and then
    const show = P.show = [], into = (scene, m, t) => { P.fx.push(m); show.push({ m: [m], t, put: () => scene.add(m) }); return m; };
    const api = { P, s0: P.z.s0, s1: P.z.s1, add: o => { const c = world.add(o); P.live.push(c); for (const r of [c.object, c.lod]) if (r?.children.length) { const kids = r.children, m = []; r.traverse(e => { if (e.isMesh) m.push(e); }); r.children = []; show.push({ m, t: ctx.pipeline.gb, put: () => { r.children = kids; } }); } return c; }, fx: m => into(ctx.fxScene, m, ctx.pipeline.hdrFx), solid: m => into(ctx.scene, m, ctx.pipeline.gb), mirror: m => { const p = ctx.pipeline; return p.q.mirror ? into(p.mirFx ||= new THREE.Scene(), m, p.mir) : m; } };
    // compiled with the very vertices they will meet: normals or none make two different shaders
    P.mats ||= P.def.materials?.(ctx) || {}; const list = Object.values(P.mats); yield;
    for (const { o, p } of P.data.parts) if (o.mat && p.near && ctx.warm?.submit([new THREE.Mesh(p.near, P.mats[o.mat])])) yield; for (let n = 0; n < 900 && !list.every(ready); n++) { P.idle = true; yield; }
    for (const { o, p } of P.data.parts) { for (const k in p) if (p[k]?.isBufferGeometry) diet(p[k]); if (o.mat && !p.near) continue; const c = o.mat ? own(P, o, p) : raiseChunk(ctx, o, p); P.live.push(c); for (const r of [c.object, c.lod]) if (r) for (const m of r.children) if (m.isMesh) { touch(m); if (stream) yield; } }
    if (!P.lit) { const l = P.data.lamps; lamps.patch(renderer, P.i, l, l.a, l.V, l.k); P.lit = l.kept; yield; }
    P.data = null; yield; P.tick = P.def.raise?.(ctx, api) || null; yield; P.state = 3;
    if (stream) for (const w of show) { if (ctx.warm?.submit(w.m)) yield; for (let n = 0; n < 600 && !w.m.every(m => ready(m.material)); n++) { P.idle = true; yield; } P.idle = false; for (const m of w.m) if (!warmed.has(m.material)) { warmed.add(m.material); touch(m, w.t); yield; } }
    for (const w of show) w.put(); P.show = [];
    // its light, as soon as its sky is there
    const n = turnAt(P.z), sky = lightOf(P.z, n); if (P.seen === sky || params.has('noprobe') && !params.has('farprobe')) return; while (stream && !ctx.sky.sets[sky]) { P.idle = true; yield; } P.seen = sky; for (const s of ctx.probes.steps(P.k, ctx, n)) { void s; yield; }
  }
  // The old places always stand, but when he comes round again another sky hangs over them (config.js TURNS): their probe is captured anew while he is still far away, and at once when the picture is dark
  const old = ZONES.map((z, k) => ({ z, k, run: null })).filter(o => !o.z.far && !PROBES[o.k].indoor);
  const ahead = z => { const S = mod(-ctx.camera.position.z, LOOP), len = z.s1 - z.s0; return mod(z.s0 - S + len + BEHIND, LOOP) - len - BEHIND; }, turnAt = z => (ctx.daylight?.turn || 0) + Math.floor((mod(-ctx.camera.position.z, LOOP) + ahead(z) + .5) / LOOP);
  function* relit(o, n, sky) { while (stream && !ctx.sky.sets[sky]) { o.idle = true; yield; } for (const s of ctx.probes.steps(o.k, ctx, n)) { void s; yield; } }
  function again(busy) {
    for (const o of old) {
      const d = ahead(o.z), n = turnAt(o.z), sky = lightOf(o.z, n), has = PROBES[o.k].now ?? PROBES[o.k].sky; if (o.run && (o.sky !== sky || d < 30)) { o.run = null; PROBES[o.k].now = ''; } if (o.run) { if (!busy) { o.idle = false; if (o.run.next().done) o.run = null; busy = !o.idle; } continue; } if (has === sky || d > 700 || !ctx.probes?.got.has(o.k)) continue;
      if (d < 30) { ctx.probes.capture(o.k, ctx, n); ctx.daylight.t = -1; world.shift(); } else if (stream) { o.sky = sky; o.run = relit(o, n, sky); }
    }
    return busy;
  }
  function down(P) {
    for (const w of P.show || []) w.put(); P.show = [];      // still waiting: back to where it is found and thrown away
    P.w?.stop(); P.def.lower?.(ctx); for (const c of P.live) { world.remove(c); for (const r of [c.object, c.lod]) r?.traverse(m => { if (m.isMesh && !m.userData.keep) m.geometry.dispose(); }); } for (const m of P.fx) { m.removeFromParent(); if (!m.userData.keep) m.geometry.dispose(); }
    P.live = []; P.fx = []; P.tick = null; P.data = null; P.run = null; P.state = 0;
  }
  const names = [];
  // before the light and the chunks of this frame are set (main.js)
  function before(dt) {
    void dt; const S = mod(-ctx.camera.position.z, LOOP); let busy = false;
    for (const P of all) {
      const len = P.z.s1 - P.z.s0, d = mod(P.z.s0 - S + len + BEHIND, LOOP) - len - BEHIND;      // metres to its beginning, negative inside it
      if (d > (stream ? AHEAD : CLOSE)) { if (P.state) down(P); continue; }
      if (P.state === 0) { if (stream && d > 60) { if (!all.some(o => o.state === 1)) ask(P); } else here(P); }
      if (P.state === 1 && d < 25) here(P);      // nobody may run into nothing
      if (P.state === 2 && !P.run) P.run = up(P);
      if (P.run && !busy) { const now = !stream || d < 25 && P.state < 3; do { P.idle = false; if (P.run.next().done) { P.run = null; break; } } while (now && !(stream && P.idle && P.state === 3)); busy = !P.idle; }
    }
    busy = again(busy);
    if (stream || CLOSE === AHEAD) { names.length = 0; for (const z of ZONES) { const d = mod(z.s0 - S + (z.s1 - z.s0), LOOP) - (z.s1 - z.s0); const sky = lightOf(z, turnAt(z)); if (d < AHEAD && !names.includes(sky)) names.push(sky); } const home = ZONES.find(z => z.id === ctx.mods.game?.book?.get?.('place')) || ZONES[0]; for (let n = stream ? 1 : 200; n && !busy; n--) ctx.sky.want(names, quality.lean ? 6 : 8, home.sky); }
  }
  // tools/live.mjs: another version of a place into the running page
  async function swap(id, def, data) { const P = all.find(o => o.id === id); down(P); if (def) { P.def = def; P.mats = null; P.chunk.on = false; P.chunk.object.visible = false; world.remove(P.chunk); const g = new THREE.Group(); P.chunk = world.add({ s0: P.z.s0, s1: P.z.s1, object: g, name: 'far-' + id, behind: 30 }); await def.start?.(ctx, g); } P.seen = false; P.data = data; P.state = 2; }
  const api = { all, swap, signTable, around: id => { const P = all.find(o => o.id === id); P.lit = null; return around(P); }, before, postUpdate(dt, t) { const S = mod(-ctx.camera.position.z, LOOP); for (const P of all) if (P.tick) P.tick(dt, t, S); }, stats: () => all.map(P => [P.id, P.state, P.live.length]) }; return api;
}
