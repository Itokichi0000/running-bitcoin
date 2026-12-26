// How long does a frame take on this machine? node tools/promo.mjs --html index.html --js tools/gpu.js --q high   (ms per frame, the card included; CPU alone; and without single passes)
async () => {
  const out = {}, gl = RB.ctx.renderer.getContext(), now = () => performance.now(), px = new Uint8Array(4), done = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const time = n => { done(); const t = now(); let cpu = 0; for (let i = 0; i < n; i++) { const a = now(); RB.step(1, 1 / 60); cpu += now() - a; } done(); return [+((now() - t) / n).toFixed(1), +(cpu / n).toFixed(1)]; };
  for (const S of [60, 330, 520, 740, 880, 1010, 1240, 1450, 1650, 1900]) { RB.seek(S, 0); RB.step(12); out['S ' + S] = time(40); await new Promise(r => setTimeout(r, 0)); }
  const P = RB.ctx.pipeline; out.size = `${P.w}x${P.h}`; out.tier = RB.ctx.quality.name; out.keys = Object.keys(P).filter(k => typeof P[k] !== 'object' && typeof P[k] !== 'function').slice(0, 60); return out;
}
