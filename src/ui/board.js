// ---------------------------------------------------------------------------
// The board 設定: one sheet of paper, the same on the title (round button with the sliders), in the pause and on the end panel; closing it leads back to where one was.
//   What can be set and where it is kept: game/settings.js (SET, set, defaults). Here is only the paper: cords with a koban on them (how loud), strips of ink (one out of a few), quiet lines.
//   Two things need the page to be loaded again, the picture (画質, ctx.setQuality) and the language: they are only marked at first, and one red button at the foot does it.
// BOARD = the HTML of the section .setup. hang(ctx, root, tools) -> { open() close(quiet) key(a) words() isOpen }
//   key(a)   'left' 'right' 'up' 'down' 'ok' 'back' of the gamepad; the keyboard comes here by itself and reaches nobody else while the board lies there (but M and F, which do what they always do)
// audio.js hears by itself what is set (and lets him hear it, also in the pause); game.forget() empties the records and the book, game.buzz(kind) is what the hand feels
// ---------------------------------------------------------------------------
import { SET, set, on, defaults } from '../game/settings.js';
import { CUT } from './art.js';
import { JA, TOUCH, W, SETUP as S, kanji } from './text.js';

const app = globalThis.RBNative, shakes = !!(app?.haptic || (TOUCH && navigator.vibrate)), VOL = ['music', 'sfx', 'amb'], tongue = v => (v === 'auto' ? /^ja/i.test(navigator.language || '') : v === 'ja');
// without storage a language could not outlive the loading it needs
const keeps = (() => { try { localStorage.setItem('hikyaku-try', '1'); localStorage.removeItem('hikyaku-try'); return true; } catch { return false; } })();
const cord = k => `<div class="set"><p>${S[k]}</p><div class="rope"><input type="range" min="0" max="10" step="1" data-k="${k}" aria-label="${S[k]}"><i>${CUT.koban}</i></div><output aria-hidden="true"></output></div>`;
const strip = (k, list) => `<div class="set"><p id="s-${k}">${S[k]}</p><div class="opts" role="radiogroup" aria-labelledby="s-${k}" data-set="${k}">${list.map(([v, name]) => `<button role="radio" data-v="${v}">${name}</button>`).join('')}</div></div>`;
export const BOARD = `<section class="setup" hidden><div class="sheet" role="dialog" aria-label="${W.set}" tabindex="-1"><h2>${W.set}</h2><div class="rows"><div class="body">
  ${VOL.map(cord).join('')}<div class="set line"><button class="still"></button></div>
  <div class="set look"><p id="lk"><span>${W.look}</span><em></em></p><div class="opts" role="radiogroup" aria-labelledby="lk"></div></div>
  ${strip('shake', [[true, S.strong], [false, S.gentle]])}${shakes ? strip('vibrate', [[true, W.on], [false, W.off]]) : ''}${TOUCH ? strip('swipe', S.much.map((q, i) => [i, q])) : ''}${keeps ? strip('lang', [['auto', W.auto], ['ja', '日本語'], ['en', 'English']]) : ''}
  <div class="set line two"><button class="reset">${S.reset}</button><button class="erase">${S.erase}</button></div><p class="fine">${S.here}</p><p class="fine">${S.rights}</p></div>
  <div class="foot"><button class="shut"><span>${W.close}</span>${TOUCH ? '' : '<kbd>Esc</kbd>'}</button><button class="switch" hidden>${W.switch}</button></div></div></div></section>`;

export function hang(ctx, root, { show, before, wiped }) {
  const $ = s => root.querySelector(s), box = $('.setup'), sheet = $('.setup .sheet'), body = $('.setup .body'), look = $('.setup .look'), opts = look.querySelector('.opts'), line = look.querySelector('em'), go = $('.setup .switch'), erase = $('.setup .erase'), game = () => ctx.mods.game, sfx = (...a) => ctx.mods.audio?.sfx?.(...a);
  let from = null, keys = false, want = '', lang = SET.lang, tock = 0, sure = 0; const under = ['.title', '.paused', '.over'].map($);
  const own = () => (ctx.quality.chosen ? ctx.quality.name : 'auto'), muted = () => root.classList.contains('muted'), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // --- what stands on it now
  const cords = [...box.querySelectorAll('.rope')], check = (l, f) => { for (const e of l.children) { const v = f(e); e.setAttribute('aria-checked', v); e.tabIndex = v ? 0 : -1; } };
  function paint() {
    for (const c of cords) { const e = c.firstChild, v = SET[e.dataset.k]; e.value = v; e.setAttribute('aria-valuetext', v ? v : W.off); c.style.setProperty('--v', v / 10); c.nextSibling.textContent = JA ? kanji(v) : v; }
    for (const l of box.querySelectorAll('[data-set]')) { const k = l.dataset.set, v = String(k === 'lang' ? lang : SET[k]); check(l, e => e.dataset.v === v); }
    check(opts, e => e.dataset.k === want); show(go, want !== own() || tongue(lang) !== JA); box.classList.toggle('dumb', muted()); $('.setup .still').textContent = muted() ? S.loud : S.still;
  }
  const says = () => { const P = ctx.pipeline, c = document.getElementById('gl'), f = ctx.auto?.fps; if (!P) return; const a = `${Math.round(P.w)}×${Math.round(P.h)}`, b = `${c.width}×${c.height}`; line.textContent = [W.tier[ctx.quality.name], a === b ? a : `${a} → ${b}`, f ? `${f} fps` : ''].filter(Boolean).join(' · '); };
  const more = () => { body.classList.toggle('up', body.scrollTop > 3); body.classList.toggle('down', body.scrollTop + body.clientHeight < body.scrollHeight - 3); }; body.addEventListener('scroll', more, { passive: true }); addEventListener('resize', more);
  const ask = v => { clearTimeout(sure); sure = 0; erase.classList.toggle('sure', !!v); erase.textContent = v ? S.sure : S.erase; if (v) sure = setTimeout(ask, 6000); };
  on(() => { if (!box.hidden) paint(); });

  // --- the cords. Mouse: the koban jumps to the place; finger: only a tap or a move along the cord counts, so that a finger that wants to move the paper does not turn the music down
  const put = (e, v) => { v = clamp(v, 0, 10); if (v === SET[e.dataset.k]) return; if (muted()) game()?.onInput?.('mute'); set(e.dataset.k, v); };
  for (const c of cords) {
    const e = c.firstChild, at = x => { const r = c.getBoundingClientRect(), t = c.querySelector('i').getBoundingClientRect().width; return Math.round((x - r.left - t / 2) / (r.width - t) * 10); }; let id = null, x0 = 0, live = false;
    c.addEventListener('pointerdown', q => { if (q.button > 0) return; id = q.pointerId; x0 = q.clientX; live = q.pointerType !== 'touch'; try { c.setPointerCapture(id); } catch {} e.focus({ preventScroll: true }); if (live) put(e, at(q.clientX)); });
    c.addEventListener('pointermove', q => { if (q.pointerId !== id) return; live ||= Math.abs(q.clientX - x0) > 5; if (live) put(e, at(q.clientX)); });
    c.addEventListener('pointerup', q => { if (q.pointerId === id && !live) put(e, at(q.clientX)); id = null; }); c.addEventListener('pointercancel', () => { id = null; }); e.addEventListener('input', () => put(e, +e.value));
  }
  for (const k of ['touchmove', 'wheel']) body.addEventListener(k, e => e.stopPropagation(), { passive: true });      // the page as a whole must not move (input.js, main.js), the paper may

  // --- the choices
  const pick = e => { const k = e.parentNode.dataset.set, v = e.dataset.v; if (!k) want = e.dataset.k; else if (k === 'lang') { lang = v; if (tongue(v) === JA) set('lang', v); } else set(k, k === 'swipe' ? +v : v === 'true'); paint(); more(); sfx('tag', .7); if (k === 'vibrate' && v === 'true') game()?.buzz?.('medium'); };
  const load = () => { go.disabled = true; go.textContent = W.wait; requestAnimationFrame(() => setTimeout(() => { set('lang', lang); if (want !== own()) ctx.setQuality?.(want); else location.reload(); }, 30)); setTimeout(() => { go.disabled = false; go.textContent = W.switch; }, 9000); };      // still here after nine seconds: the frame around us does not let the page load itself again
  const wipe = () => { const g = game(); if (g?.forget) g.forget(); else { try { for (const k of ['best', 'most', 'step', 'learned', 'book']) localStorage.removeItem(`hikyaku-${k}`); } catch {} location.reload(); } };
  box.addEventListener('click', q => {
    if (q.target === box) return close(); const e = q.target.closest('button'); if (!e) return; q.stopPropagation(); if (e !== erase && sure) ask(false);
    if (e.getAttribute('role') === 'radio') pick(e); else if (e === go) load(); else if (e.classList.contains('shut')) { keys ||= !q.detail; close(); } else if (e.classList.contains('still')) game()?.onInput?.('mute');
    else if (e.classList.contains('reset')) { if (muted()) game()?.onInput?.('mute'); want = 'auto'; defaults(); paint(); more(); sfx('seal'); } else if (e === erase) { if (!sure) return ask(true); ask(false); wipe(); wiped?.(); erase.textContent = S.gone; sfx('seal'); }
  });

  // --- coming, going, and the keys
  const stops = () => [...sheet.querySelectorAll('input,button')].filter(e => !e.disabled && e.tabIndex >= 0 && e.offsetParent), aim = e => { e?.focus({ preventScroll: true }); if (body.contains(e)) (e.closest('.set') || e).scrollIntoView({ block: 'nearest' }); };
  function open() {
    if (!box.hidden) return; before?.(); from = document.activeElement; keys = root.classList.contains('bykey') || !!from?.matches?.('button:focus-visible'); for (const e of under) e.inert = true; root.classList.add('set'); lang = SET.lang; want = own(); ask(false);
    if (ctx.tiers && !ctx.tiers.length) show(look, false); else if (!opts.children.length) opts.innerHTML = ['auto', ...(ctx.tiers || ['low', 'medium', 'high', 'ultra'])].map(k => `<button role="radio" data-k="${k}">${k === 'auto' ? W.auto : W.tier[k]}</button>`).join('');
    paint(); says(); clearInterval(tock); tock = setInterval(says, 500); show(box, true); body.scrollTop = 0; more(); if (keys) aim(stops()[0]); else sheet.focus({ preventScroll: true }); sfx('open');
  }
  function close(quiet) { if (box.hidden) return false; clearInterval(tock); ask(false); show(box, false); for (const e of under) e.inert = false; root.classList.remove('set'); if (keys && !quiet && from?.isConnected) from.focus({ preventScroll: true }); else document.activeElement?.blur?.(); if (!quiet) sfx('close'); return true; }
  function key(a) {
    const d = document.activeElement, l = stops(), i = l.indexOf(d); root.classList.add('bykey'); keys = true; if (a === 'back') return close(); if (a === 'ok') { if (i >= 0 && d.tagName === 'BUTTON') d.click(); return true; } const s = a === 'left' || a === 'up' ? -1 : 1;
    if (i >= 0 && (a === 'left' || a === 'right')) { if (d.type === 'range') { put(d, SET[d.dataset.k] + s); return true; } if (d.getAttribute('role') === 'radio') { const q = [...d.parentNode.children], n = q[(q.indexOf(d) + s + q.length) % q.length]; pick(n); aim(n); return true; } }
    aim(i < 0 ? l[0] : l[clamp(i + s, 0, l.length - 1)]); return true;
  }
  const ARROW = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
  addEventListener('keydown', e => {
    if (box.hidden || e.metaKey || e.ctrlKey || e.altKey || /^(KeyM|KeyF|F\d+)$/.test(e.code)) return; e.stopImmediatePropagation(); const a = ARROW[e.code], l = stops(), d = document.activeElement, i = l.indexOf(d);
    if (a) { e.preventDefault(); key(a); } else if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) { keys = true; close(); } } else if (e.code === 'Tab') { if (i < 0 || i === (e.shiftKey ? 0 : l.length - 1)) { e.preventDefault(); aim(l[e.shiftKey ? l.length - 1 : 0]); } } else if (e.code === 'Space' && d?.tagName !== 'BUTTON') e.preventDefault();
  }, true);
  return { open, close, key, words() { if (!box.hidden) paint(); }, get isOpen() { return !box.hidden; } };
}
