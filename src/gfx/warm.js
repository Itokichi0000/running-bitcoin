// ---------------------------------------------------------------------------
// Everything a graphics driver does lazily, moved behind the loading bar, so that nothing hitches when a zone comes into view.
//   submit(objects | root)   hand the shaders of all new objects to the driver and go on (KHR_parallel_shader_compile: they compile on other threads while we build the world)
//   ready(report)            wait until the driver is done, report(done, total)
//   draw(ctx, report)        draw every program into the REAL targets once, one after the other. Direct3D builds a second version of a shader for each set of colour
//                            outputs at the first draw, Metal and Vulkan a pipeline per target format: compiling alone is not enough. main.js then visits every zone once
// Work is cut into short tasks; between them we wait for a fence, not for a finish(), so the bar keeps moving and shows what is really done.
// ---------------------------------------------------------------------------
import * as THREE from 'three';

const kind = o => (o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0) + (o.isSkinnedMesh ? 4 : 0), solid = o => o.isMesh || o.isPoints || o.isLine;
const nap = ms => new Promise(r => setTimeout(r, ms));
// a stand-in that shares everything with the object but is always visible, never culled, has no children and at least one instance
function standIn(o) { const p = Object.create(o), own = (k, value) => Object.defineProperty(p, k, { value, writable: true, configurable: true, enumerable: true }); own('children', []); own('visible', true); own('frustumCulled', false); own('layers', new THREE.Layers()); p.layers.enableAll(); own('modelViewMatrix', new THREE.Matrix4()); own('normalMatrix', new THREE.Matrix3()); own('_listeners', undefined); if (o.isInstancedMesh) own('count', Math.min(1, o.instanceMatrix.count)); return p; }

export class Warm {
  constructor(renderer, scene, camera) { this.renderer = renderer; this.gl = renderer.getContext(); this.scene = scene; this.camera = camera; this.seen = new Set(); this.parallel = renderer.extensions.has('KHR_parallel_shader_compile'); this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); }
  // root: Object3D, list of objects or list of materials (fullscreen passes). override: compile this material for the objects instead of their own (shadow maps)
  submit(root, override = null, filter = null) {
    const list = [], add = o => { if (o.isMaterial) o = new THREE.Mesh(this.geo, o); if (!solid(o) || (filter && !filter(o))) return; for (const m of [override || o.material].flat()) { const k = `${m.uuid}|${kind(o)}`; if (this.seen.has(k)) continue; this.seen.add(k); const p = standIn(o); Object.defineProperty(p, 'material', { value: m }); list.push(p); } };
    if (root.traverse) root.traverse(add); else for (const o of root) o.traverse ? o.traverse(add) : add(o); if (list.length) this.renderer.compile({ traverse: f => list.forEach(f), traverseVisible() {} }, this.camera, this.scene); return list.length;
  }
  async ready(report, limit = 90000) {
    const P = () => this.renderer.info.programs, t0 = performance.now(); if (!this.parallel) return; for (;;) { const a = P(), n = a.filter(p => p.isReady()).length; report?.(n, a.length); if (n === a.length || performance.now() - t0 > limit || this.gl.isContextLost()) return; await nap(30); }
  }
  // every texture the scene reads that comes from the CPU (canvases, data), largest first
  textures({ scene, fxScene }) { const T = new Set(), add = t => { if (t?.isTexture && !t.isRenderTargetTexture && !t.isDepthTexture && t.image && t.version > 0) T.add(t); }; for (const s of [scene, fxScene]) s.traverse(o => { if (o.material) for (const m of [o.material].flat()) for (const k in m.uniforms) add(m.uniforms[k].value); }); const px = t => (t.image.width || 0) * (t.image.height || 0); return [...T].sort((a, b) => px(b) - px(a)); }
  // resolves when the graphics process has worked through everything sent so far
  fence(limit = 30000) { const gl = this.gl, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); const t0 = performance.now(); return new Promise(r => { const q = () => { if (!s || gl.isContextLost() || gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED || performance.now() - t0 > limit) { if (s) gl.deleteSync(s); r(); } else setTimeout(q, 5); }; setTimeout(q, 0); }); }
  async draw(ctx, report) {
    const { renderer: r, camera } = this, { scene, fxScene, pipeline: pl, shadows } = ctx, S = new THREE.Scene(); S.matrixAutoUpdate = S.matrixWorldAutoUpdate = false; const ac = r.autoClear; r.autoClear = false; scene.updateMatrixWorld(true); fxScene.updateMatrixWorld(true);
    const jobs = [], pick = (root, target, mat, filter) => { const best = new Map(); root.traverse(o => { if (!solid(o) || (filter && !filter(o))) return; const k = `${(mat || o.material).uuid}|${kind(o)}`, n = o.geometry.attributes.position?.count || 0, b = best.get(k); if (!b || n < b[1]) best.set(k, [o, n]); }); for (const [o] of best.values()) jobs.push([o, target, mat]); };      // the smallest mesh of every kind
    pick(scene, pl.gb); if (pl.mir || pl.dk) pick(scene, pl.mir || pl.dk); pick(fxScene, pl.hdrFx); if (shadows) pick(scene, shadows.rt, shadows.mat, o => o.layers.isEnabled(1));
    for (let i = 0; i < jobs.length; i++) {
      const [o, t, mat] = jobs[i], v = t.viewport.clone(), sc = t.scissor.clone(), st = t.scissorTest; t.viewport.set(0, 0, 4, 4); t.scissor.set(0, 0, 4, 4); t.scissorTest = true; S.overrideMaterial = mat || null; S.children = [standIn(o)];
      r.setRenderTarget(t); r.render(S, camera); t.viewport.copy(v); t.scissor.copy(sc); t.scissorTest = st; await this.fence(); report?.(i + 1, jobs.length);
    }
    r.autoClear = ac; r.setRenderTarget(null); return jobs.length;
  }
  // the drawings behind the textures are on the card now: give the canvases back (the sign atlas alone is 64 MB). Nothing draws into them during play, and a lost context reloads the page
  release(ctx) { let n = 0; for (const t of this.textures(ctx)) { const c = t.image; if (!c.getContext || c.width * c.height < 1 << 18) continue; n += c.width * c.height * 4; c.width = c.height = 1; }
    // the same for the static geometry of GeoBuilder (its bounds are known, nobody reads the vertices again); what has not been drawn yet goes when it is
    const drop = function () { n += this.array.byteLength; this.array = new this.array.constructor(0); }; for (const s of [ctx.scene, ctx.fxScene]) s.traverse(o => { const g = o.geometry; if (!g?.isBufferGeometry || !g.index) return; const all = [g.index, ...Object.values(g.attributes)]; if (!g.boundingSphere || !g.boundingBox) return; for (const a of all) if (a.fixed) { a.fixed = false; if (a.up) drop.call(a); else a.onUpload(drop); } });
    return n; }
  // a program that did not link draws nothing and says nothing in a production build: name it
  check() { const gl = this.gl, bad = this.renderer.info.programs.filter(p => !gl.getProgramParameter(p.program, gl.LINK_STATUS)); for (const p of bad) console.error('shader', p.name || p.type, (gl.getProgramInfoLog(p.program) || '').slice(0, 300)); return bad.length; }
  dispose() { this.geo.dispose(); }
}
