// ---------------------------------------------------------------------------
// Signage atlas. Any module can register artwork at import time:
//     registerSign('hodl-mural', 1024, 768, (ctx, w, h) => { ...canvas 2D... });
// and use it with   g.surf(SURF.SIGN).tint('#fff').emit(3); g.quad(a,b,c,d,{uv: signUV('hodl-mural')})
// (signUV works after buildSignAtlas() has run, i.e. inside world builders)
// Transparent pixels are cut out (alpha test). Keep sizes to what is needed: the whole atlas is 4096x4096.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { G } from '../gfx/uniforms.js';

const REG = new Map(); let packed = null;
export function registerSign(name, w, h, draw) { if (!REG.has(name)) REG.set(name, { name, w, h, draw }); }
export function signUV(name) { const r = packed?.get(name); if (!r) { console.warn('unknown sign', name); return [0, 0, 1, 1]; } return r.uv; }
export const signAspect = name => { const r = REG.get(name); return r ? r.w / r.h : 1; };
export const signNames = prefix => [...REG.keys()].filter(k => k.startsWith(prefix));

// The Bitcoin "B with ticks" as a vector path (system fonts often lack U+20BF). Centre x,y; s = cap height.
export function bitcoinB(ctx, x, y, s, tilt = 0.24) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(s / 100, s / 100); ctx.beginPath();
  // outer
  const p = ctx; p.moveTo(-40, -50); p.lineTo(8, -50); p.bezierCurveTo(28, -50, 38, -40, 38, -26); p.bezierCurveTo(38, -13, 30, -5, 20, -2); p.bezierCurveTo(34, 1, 43, 10, 43, 24); p.bezierCurveTo(43, 41, 30, 50, 9, 50); p.lineTo(-40, 50); p.lineTo(-40, 37); p.lineTo(-28, 37); p.lineTo(-28, -37); p.lineTo(-40, -37); p.closePath();
  // counters
  p.moveTo(-10, -36); p.lineTo(-10, -8); p.lineTo(2, -8); p.bezierCurveTo(13, -8, 18, -14, 18, -22); p.bezierCurveTo(18, -31, 12, -36, 2, -36); p.closePath();
  p.moveTo(-10, 6); p.lineTo(-10, 36); p.lineTo(4, 36); p.bezierCurveTo(16, 36, 22, 30, 22, 21); p.bezierCurveTo(22, 11, 16, 6, 4, 6); p.closePath();
  for (const tx of [-18, 2]) { p.rect(tx, -66, 11, 18); p.rect(tx, 48, 11, 18); }
  ctx.fill('evenodd'); ctx.restore();
}
export function bitcoinBadge(ctx, x, y, r, bg = '#f7931a', fg = '#fff') { ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = fg; bitcoinB(ctx, x, y, r * 1.12); }

registerSign('white', 16, 16, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); });

// Painting the sheet takes a few hundred milliseconds. *paint() stops after every sign: paintSigns() lets the page breathe in between (the loading bar keeps moving, no long task),
// buildSignAtlas() paints whatever is left in one go and hands the sheet to the card. Works with or without paintSigns() before it; signUV() is valid after buildSignAtlas().
let job = null;
function* paint(size) {
  const items = [...REG.values()].sort((a, b) => b.h - a.h || b.w - a.w); const PAD = 4;
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const cx = cv.getContext('2d'), map = new Map(); let done = 0;
  // skyline packer
  let sky = [{ x: 0, y: 0, w: size }]; let used = 0;
  for (const it of items) {
    const W = it.w + PAD * 2, H = it.h + PAD * 2; let best = null;
    for (let i = 0; i < sky.length; i++) { let x = sky[i].x, y = 0, w = W, j = i; if (x + W > size) continue; while (w > 0 && j < sky.length) { y = Math.max(y, sky[j].y); w -= sky[j].w; j++; } if (y + H <= size && (!best || y < best.y)) best = { x, y, i }; }
    if (!best) { console.warn('sign atlas full, dropped', it.name); map.set(it.name, { uv: [0, 0, 1e-4, 1e-4] }); continue; }
    const { x, y } = best; const ns = []; let placed = false; for (const s of sky) { if (s.x + s.w <= x || s.x >= x + W) { ns.push(s); continue; } if (s.x < x) ns.push({ x: s.x, y: s.y, w: x - s.x }); if (!placed) { ns.push({ x, y: y + H, w: W }); placed = true; } if (s.x + s.w > x + W) ns.push({ x: x + W, y: s.y, w: s.x + s.w - x - W }); } sky = ns.sort((a, b) => a.x - b.x); used += W * H;
    cx.save(); cx.translate(x + PAD, y + PAD); cx.beginPath(); cx.rect(-1, -1, it.w + 2, it.h + 2); cx.clip(); try { it.draw(cx, it.w, it.h); } catch (e) { console.error('sign', it.name, e); } cx.restore();
    const px = x + PAD, py = y + PAD; map.set(it.name, { uv: [(px + .5) / size, 1 - (py + it.h - .5) / size, (px + it.w - .5) / size, 1 - (py + .5) / size] });
    yield [++done, items.length];
  }
  return { cv, map, fill: used / size / size };
}
// part(done, all) = progress. A slice is at most `ms` long plus the one sign that is being painted
export async function paintSigns(part, size = 4096, ms = 14) {
  job = { size, it: paint(size), out: null }; let t = performance.now();
  for (;;) { const r = job.it.next(); if (r.done) { job.out = r.value; return; } if (performance.now() - t > ms) { part?.(...r.value); await new Promise(f => setTimeout(f, 0)); t = performance.now(); } }
}
export function buildSignAtlas(renderer, size = 4096) {
  if (job?.size !== size) job = { size, it: paint(size), out: null }; while (!job.out) { const r = job.it.next(); if (r.done) job.out = r.value; }
  const { cv, map, fill } = job.out; job = null; packed = map;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; G.uSignTex.value = t;
  buildSignAtlas.fill = fill; buildSignAtlas.canvas = cv; return t;
}
// where every sign lies in the atlas, for the worker that builds places (far/worker.js)
export const signTable = () => [...(packed || [])].map(([k, r]) => [k, { uv: r.uv }]), setSigns = t => { packed = new Map(t); };
