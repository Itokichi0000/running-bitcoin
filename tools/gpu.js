// How long does a frame take on a real card? One line per page: node tools/promo.mjs --html index.html --js tools/gpu.js --query "manual&q=high|manual&q=high&ao=0|live&q=high"
// manual: ms per frame with the card, then the processor alone, at five places. manual&parts: the same with one part after the other switched off: what is each of them worth? live: the game runs by itself for 12 s, once a second [callbacks of the browser, size of the picture, lite, beat in ms, beats per frame]
async query => {
  const now = () => performance.now(), later = ms => new Promise(r => setTimeout(r, ms)), P = RB.ctx.pipeline, size = () => `${P.w}x${P.h}`;
  if (!query.includes('live')) {
    const gl = RB.ctx.renderer.getContext(), px = new Uint8Array(4), done = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; let cpu = 0, n = 0;
    const at = async (S, N = 24) => { RB.seek(S, 0); RB.step(10); done(); const t = now(); for (let i = 0; i < N; i++) { const a = now(); RB.step(1, 1 / 60); cpu += now() - a; n++; } done(); const v = (now() - t) / N; await later(0); return v; }, mean = async L => { let s = 0; for (const S of L) s += await at(S); return +(s / L.length).toFixed(2); };
    if (query.includes('parts')) {
      const q = P.q, L = [60, 740, 1240], out = {}, R = P.render, M = P._mirror, off = (o, k, v) => { const w = o[k]; o[k] = v; return () => (o[k] = w); }, scale = s => { RB.ctx.dynScale = s; RB.ctx.resize(); };
      const T = { all: () => () => {}, shadows: () => { P.render = (s, f, c) => R.call(P, s, f, c, null); return () => delete P.render; }, water: () => off(q, 'mirror', 0), deck: () => off(q, 'deck', 0), ao: () => off(q, 'ao', 0), gi: () => off(q, 'gi', 0), reflect: () => off(P, 'mRf', null), air: () => off(q, 'vol', 0), blur: () => off(q, 'blur', 0), post: () => { P._post = () => {}; return () => delete P._post; }, glow: () => { P.render = (s, f, c, h) => { const k = f.children; f.children = []; R.call(P, s, f, c, h); f.children = k; }; return () => delete P.render; },
        bare: () => { const u = [off(q, 'mirror', 0), off(q, 'deck', 0), off(q, 'ao', 0), off(P, 'mRf', null), off(q, 'vol', 0)]; P._post = () => {}; P.render = (s, f, c) => R.call(P, s, f, c, null); return () => { u.forEach(x => x()); delete P._post; delete P.render; }; }, 'size .7': () => { scale(.7); return () => scale(1); }, 'size .5': () => { scale(.5); return () => scale(1); }, 'all again': () => () => {} };
      for (const k in T) { const back = T[k](); out[k] = await mean(L); back(); } return out;
    }
    const all = []; for (const S of [60, 330, 740, 1240, 1900]) all.push(+(await at(S)).toFixed(1)); return { ms: +(all.reduce((a, b) => a + b) / 5).toFixed(2), places: all.join(' '), cpu: +(cpu / n).toFixed(1), size: size(), tier: RB.ctx.quality.name };
  }
  const A = RB.ctx.auto, rate = async ms => { let n = 0, go = true; const t = now(), f = () => { n++; if (go) requestAnimationFrame(f); }; requestAnimationFrame(f); await later(ms); go = false; return +(n * 1000 / (now() - t)).toFixed(0); };
  const log = [], still = await rate(1000); RB.seek(20, 0); for (let i = 0; i < 12; i++) log.push([await rate(1000), +RB.ctx.dynScale.toFixed(2), P.lite, +(A.best * 1000).toFixed(1), A.div].join('/')); return { title: still, period: +((RB.ctx.period || 0) * 1000).toFixed(1), guess: RB.ctx.quality.guess, tier: RB.ctx.quality.name, size: size(), log: log.join(' ') };
}
