// Keyboard, touch (swipes fire on move) and gamepad input -> 'left' 'right' 'jump' 'slide' 'start' 'pause' 'mute' 'restart', 'space' (jumps, and is the start key), 'tap' (short touch or click: the same), 'any' (every other key)
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'space', ArrowDown: 'slide', KeyS: 'slide', Enter: 'start', Escape: 'pause', KeyP: 'pause', KeyM: 'mute', KeyR: 'restart' }, QUIET = /^(Shift|Control|Alt|Meta|Tab|CapsLock|F\d+|Audio|Volume|Media|Print|Scroll|Pause|Num)/;
export function bindInput(ctx, fire) {
  addEventListener('keydown', e => { if ((e.code === 'Enter' || e.code === 'Space') && e.target.closest?.('button')) return;      // the button that has the focus gets it
    const a = KEYS[e.code] || (QUIET.test(e.code) || !e.code ? '' : 'any'); if (!a || e.metaKey || e.ctrlKey || e.altKey) return; if (a !== 'any') e.preventDefault(); if (!e.repeat) fire(a); });
  const active = new Map(); const TH = () => Math.max(22, Math.min(innerWidth, innerHeight) * .045);
  const target = ctx.renderer.domElement;
  target.addEventListener('pointerdown', e => { active.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, used: false }); });
  // a flick counts once however long it is; turning the finger (right, then up) gives a second command without lifting it
  addEventListener('pointermove', e => { const p = active.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < TH()) return; const a = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'slide'; p.x = e.clientX; p.y = e.clientY; if (a !== p.used) { p.used = a; fire(a); } });
  const up = e => { const p = active.get(e.pointerId); if (p && !p.used) fire(e.timeStamp - p.t < 260 && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 10 ? 'tap' : 'start'); active.delete(e.pointerId); };
  addEventListener('pointerup', up); addEventListener('pointercancel', e => active.delete(e.pointerId)); addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  // a page around this one may forbid gamepads: reading them throws then. They are only read once one has announced itself, and never again after an error
  let prev = {}, on = false; const poll = () => { let gp; try { gp = [...navigator.getGamepads()].find(g => g); } catch { return; } requestAnimationFrame(poll); if (!gp) return; const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, b = i => gp.buttons[i]?.pressed; const now = { left: ax < -.5 || b(14), right: ax > .5 || b(15), jump: ay < -.5 || b(0) || b(12), slide: ay > .5 || b(1) || b(13), start: b(9) }; for (const k in now) if (now[k] && !prev[k]) fire(k); prev = now; }; addEventListener('gamepadconnected', () => { if (!on && navigator.getGamepads) { on = true; poll(); } });
}
