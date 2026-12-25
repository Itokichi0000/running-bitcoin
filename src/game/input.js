// Keyboard, touch (swipes fire on move, several per gesture) and gamepad input -> 'left' 'right' 'jump' 'slide' 'start' 'pause' 'mute'
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'slide', KeyS: 'slide', Enter: 'start', Escape: 'pause', KeyP: 'pause', KeyM: 'mute' };
export function bindInput(ctx, fire) {
  addEventListener('keydown', e => { const a = KEYS[e.code]; if (!a || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); if (!e.repeat) fire(a); });
  const active = new Map(); const TH = () => Math.max(22, Math.min(innerWidth, innerHeight) * .045);
  const target = ctx.renderer.domElement;
  target.addEventListener('pointerdown', e => { active.set(e.pointerId, { x: e.clientX, y: e.clientY, used: false }); });
  addEventListener('pointermove', e => { const p = active.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, t = p.used ? TH() * 1.7 : TH(); if (Math.max(Math.abs(dx), Math.abs(dy)) < t) return; p.used = true; p.x = e.clientX; p.y = e.clientY; fire(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'slide'); });
  const up = e => { const p = active.get(e.pointerId); if (p && !p.used) fire('start'); active.delete(e.pointerId); };
  addEventListener('pointerup', up); addEventListener('pointercancel', e => active.delete(e.pointerId)); addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  let prev = {}; const poll = () => { requestAnimationFrame(poll); const gp = navigator.getGamepads?.().find?.(g => g); if (!gp) return; const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, b = i => gp.buttons[i]?.pressed; const now = { left: ax < -.5 || b(14), right: ax > .5 || b(15), jump: ay < -.5 || b(0) || b(12), slide: ay > .5 || b(1) || b(13), start: b(9) }; for (const k in now) if (now[k] && !prev[k]) fire(k); prev = now; }; if (navigator.getGamepads) poll();
}
