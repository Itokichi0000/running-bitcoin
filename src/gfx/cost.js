// What a place costs: RB.cost(S, frames) draws some frames at S and says who asked for how many draw calls and triangles in which pass, RB.memory() how many MB of geometry every zone keeps on the card.
// For the people who build zones (docs/ARCHITECTURE.md "What does my place cost?"); tools: node tests/cost.mjs. Nothing here runs during play.
const PASS = ['camera', 'mirror', 'shadow'];
// the pass is known by its camera, as in world/pool.js: shadow maps are orthographic, the mirror of the water is oblique
const passOf = cam => { const e = cam.projectionMatrix.elements; return cam.isOrthographicCamera ? 2 : Math.abs(e[2]) + Math.abs(e[6]) > 1e-6 ? 1 : 0; };
// whose is it? chunks answer with their name, pools and effects with their own, up to the first dash ('spring-piece' -> 'spring')
const ownerOf = (o, ctx) => { let n = o.name || ''; for (let p = o; p; p = p.parent) { if (p.parent === ctx.world.root) { n = p.name || n; break; } if (p === ctx.boatFrame) return 'boats'; if (p.name) n = p.name; if (p.parent === ctx.scene || p.parent === ctx.fxScene) break; } if (o.isInstancedMesh && /^life/.test(o.name)) return 'life'; return (n || 'other').split(/[-_ ]/)[0]; };
export function cost(ctx, S, frames = 6, RB = window.RB) {
  const r = ctx.renderer, f = r.renderBufferDirect, W = new Map(), I = r.info.render, all = [[0, 0], [0, 0], [0, 0]]; let max = [0, 0];
  if (S !== undefined) { if (S?.V !== undefined) { RB.goto(S.V); S = 'V' + S.V; } else RB.seek(S); RB.step(3); }      // { V }: a metre of the way (course.js) and not of the ring
  r.renderBufferDirect = function (cam, sc, geo, mat, o, group) { const t = I.triangles, c = I.calls; f.call(r, cam, sc, geo, mat, o, group); const p = passOf(cam), k = I.triangles - t, n = I.calls - c; if (!o.isMesh || !o.parent) return; const w = ownerOf(o, ctx); let q = W.get(w); if (!q) W.set(w, q = [[0, 0], [0, 0], [0, 0]]); q[p][0] += k; q[p][1] += n; all[p][0] += k; all[p][1] += n; };
  try { for (let i = 0; i < frames; i++) { const s = RB.step(1); max = [Math.max(max[0], s.tris), Math.max(max[1], s.calls)]; } } finally { r.renderBufferDirect = f; }
  const row = q => q.map(([t, n]) => [Math.round(t / frames), +(n / frames).toFixed(1)]); return { S: S ?? null, whole: { tris: max[0], calls: max[1] }, passes: Object.fromEntries(row(all).map((v, i) => [PASS[i], v])), owners: Object.fromEntries([...W].sort((a, b) => b[1].reduce((x, y) => x + y[0], 0) - a[1].reduce((x, y) => x + y[0], 0)).map(([k, q]) => [k, row(q)])) };
}
// MB on the card per owner. Shared attributes count once, for the first who shows them
export function memory(ctx) {
  const seen = new Set(), M = {}; for (const sc of [ctx.scene, ctx.fxScene]) sc.traverse(o => { const g = o.geometry; if (!g) return; let b = 0; const add = a => { const q = a?.isInterleavedBufferAttribute ? a.data : a; if (!q || seen.has(q)) return; seen.add(q); b += q.count * (q.itemSize || q.stride) * (q.array?.BYTES_PER_ELEMENT || 4); }; add(g.index); for (const k in g.attributes) add(g.attributes[k]); add(o.instanceMatrix); add(o.instanceColor); if (b) { const w = ownerOf(o, ctx); M[w] = (M[w] || 0) + b; } });
  let sum = 0; for (const k in M) { sum += M[k]; M[k] = +(M[k] / 1048576).toFixed(1); } return { all: +(sum / 1048576).toFixed(1), ...Object.fromEntries(Object.entries(M).sort((a, b) => b[1] - a[1])) };
}
// the same as lines of text, for a console or a log: thousands of triangles / draw calls
export function report(ctx, list, frames) {
  const L = ['   S | whole frame (worst) | camera      mirror      shadows    | per owner (k triangles / calls): camera | mirror | shadows'], k = v => (v / 1000).toFixed(0), p = (v, n) => String(v).padStart(n);
  for (const S of [].concat(list)) { const c = cost(ctx, S, frames), q = c.passes, own = (i, n) => Object.entries(c.owners).filter(([, v]) => v[i][1] > .4).sort((a, b) => b[1][i][0] - a[1][i][0]).slice(0, n).map(([n, v]) => `${n} ${k(v[i][0])}/${Math.round(v[i][1])}`).join('  '); L.push(`${p(S, 5)}| ${p((c.whole.tris / 1e6).toFixed(2), 5)} M ${p(c.whole.calls, 4)} calls  | ${['camera', 'mirror', 'shadow'].map(n => (k(q[n][0]) + '/' + Math.round(q[n][1])).padEnd(9)).join('   ')} | ${own(0, 8)} | mirror ${own(1, 4)} | shadows ${own(2, 5)}`); }
  const m = memory(ctx); L.push('geometry MB: ' + Object.entries(m).map(([n, v]) => n + ' ' + v).join('  ')); return L.join('\n');
}
