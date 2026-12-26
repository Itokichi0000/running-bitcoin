// ---------------------------------------------------------------------------
// The menu of the title: wooden tags on a lacquered beam, as in the hall of a dispatch office, and the four things that lie behind them on paper. Words: text.js MENU GUIDE SAYS, drawings: art.js CUT, looks: style.css.
//   着せ替え wear: his outfits     出発地 place: the ring of the canal     道中図鑑 book: a picture book to leaf through     飛脚帳 log: what the browser remembers
// What can be used and what is chosen is known by ctx.mods.game.book (game/book.js), what one sees of it is done by ctx.mods.game.stage (game/title.js). Here is only the DOM.
// RACK, PANEL: pieces of the page for ui.js.  hang(ctx, root, tools) ->
//   state(s)            title: the tags come down and swing once, everything else: whatever lies open is gone
//   key(a) -> used?     'left' 'right' 'up' 'down' 'ok' 'back', from the keyboard and from a gamepad. Moves the focus to the nearest thing in that direction, leafs in the book
//   free()              { x0, y0, x1, y1 } in 0..1 of the window: what tags or paper leave of the picture. The numbers are kept until something changes, so it may be asked in every frame
//   says(key)           he says something: a slip beside his hat.  touchHint(v): the slip that asks to be poked.  sayAt(x, y, r): where his hat is on the screen, r = half its width
//   gust(k)             the tags swing in the wind.  bits(x, y, kind, k, still): something comes loose at this point of the window: petals, paper, leaves, snow, dust, rings on the water (k = half their width in px), the light of a lantern (also px)
//   news(list)          [{ kind, id }] has just opened: a small seal on the tag until somebody has looked, and the lines for the sheet at the end of a run
// The paper lets the pointer through beside itself: whoever pokes the doll while he tries something on gets his answer
// ---------------------------------------------------------------------------
import { CUT, ICHI, CHAIN, ICON, coat, wood, seal } from './art.js';
import { JA, TOUCH, W, MENU, GUIDE, SAYS, TITLE_EN, SUB_EN, num, kanji } from './text.js';
import { WEAR, PLACES } from '../game/book.js';
import { LOOKS } from '../game/runner_wear.js';
import { STEPS, T } from '../game/tuning.js';
import { clamp } from '../util.js';

const KINDS = ['wear', 'place', 'book', 'log'], CORD = '<svg class="cord" viewBox="0 0 20 40" preserveAspectRatio="none" aria-hidden="true"><path d="M4 0 10 40 16 0"/><path d="M4 0 10 40 16 0"/></svg>';
const tag = (k, draw, extra = '') => `<button class="tag t-${k}" data-k="${k}">${CORD}<span class="wood">${draw}<b>${W[k] || MENU[k]}</b>${extra}</span></button>`;
export const RACK = `<nav class="rack" aria-label="${MENU.menu}"><div class="beam" aria-hidden="true">${JA ? '' : `<p><b>${TITLE_EN}</b><span>${SUB_EN}</span></p>`}<i></i></div>${tag('go', CUT.go, TOUCH ? '' : `<small><kbd>${W.space}</kbd></small>`)}${KINDS.map(k => tag(k, CUT[k])).join('')}</nav>`;
export const PANEL = `<section class="panel" hidden><div class="sheet" role="dialog" tabindex="-1"><div class="tabs">${KINDS.map(k => `<button data-k="${k}" aria-label="${MENU[k]}" title="${MENU[k]}">${CUT[k]}</button>`).join('')}</div><h2></h2><div class="rows"><div class="body"></div>
  <div class="foot"><button class="shut">${W.close}</button><span class="leaf" hidden><button class="prev" aria-label="${MENU.prev}">${ICON.turn}</button><em></em><button class="next" aria-label="${MENU.next}">${ICON.turn}</button></span><button class="act">${ICON.key}<span>${W.go}</span></button></div></div></div></section><p class="say" hidden aria-live="polite"></p>`;

// --- the picture book: page by page. do: the keys, at: the place on the ring where it stands
const PAGES = [{ k: 'ichi' }, { k: 'how' }, ['koban', 'drum', 'charm'], ['near', 'lamp', 'water'], ['beam', 'load', 'gap'], ['stack', 'roll', 'row'], ['top', 'kasa', 'sign'], ['swing', 'hammer', 'grille'], ['snap', 'snow', 'dragon'], { k: 'chain' }];
const DO = { lamp: '↑', water: '↑', beam: '↓', load: '↑', gap: '↑', stack: '←→', roll: '↑', row: '↑↓', top: '←→', kasa: '←→', sign: '←→', swing: '↓', hammer: '↑', grille: '←→', snap: '↑', snow: '↑', dragon: '↓', lane: '←→', jump: '↑', slide: '↓' };
const AT = { swing: 'matsuri', hammer: 'mill', grille: 'vault', snap: 'gorge', snow: 'castle', dragon: 'neon' }, COINS = { near: T.NEAR, lamp: T.TOUCH };
const caps = s => (s ? `<p class="do">${[...s].map(a => `<kbd${TOUCH ? ' class="tap"' : ''}>${a}</kbd>`).join('')}</p>` : ''), nameOf = q => (JA ? q.ja : q.en);
const item = (k, cut = k) => { const [name, what] = GUIDE[k], n = STEPS.findIndex(q => q[1] === k) + 1, at = AT[k] && PLACES.find(p => p.id === AT[k]), foot = n ? MENU.from(n) : at ? nameOf(at) : ''; return `<article>${CUT[cut]}${caps(DO[k])}<div class="tx"><h3>${name}${foot ? ` <small>${foot}</small>` : ''}</h3><p>${typeof what === 'function' ? what(COINS[k]) : what}</p></div></article>`; };
const page = i => { const q = PAGES[i]; if (!q) return ''; const no = `<i class="no">${JA ? kanji(i + 1) : i + 1}</i>`; if (Array.isArray(q)) return `<div class="three">${q.map(k => item(k)).join('')}</div>${no}`;
  if (q.k === 'how') return `<h3 class="cap">${MENU.how}</h3><div class="three">${item('lane')}${item('jump', 'gap')}${item('slide', 'beam')}</div><p class="more">${GUIDE.rule[1]}</p>${no}`;
  return `<div class="one ${q.k}">${q.k === 'ichi' ? ICHI : CHAIN}<div class="tx"><h3>${GUIDE[q.k][0]}</h3><p>${GUIDE[q.k][1]}</p></div></div>${no}`; };

// what flies up under a finger: shape and colours of the pieces, how many
const BITS = { spring: ['petal', ['#fbd0dc', '#f29fb8', '#fff3f5'], 15], matsuri: ['scrap', ['#cf3a20', '#edb93c', '#2f66a8', '#f6eedd'], 16], torii: ['maple', ['#5f8a3a', '#93a848', '#bd6a2c'], 12], gorge: ['maple', ['#b92d18', '#e0632a', '#eaa733'], 13], castle: ['flake', ['#fff'], 18], neon: ['scrap', ['#f0bd45', '#d8402c', '#f6eedd'], 16], mill: ['mote', ['#d9c49c', '#a98e66'], 12], vault: ['mote', ['#e4ddcd', '#b7ab95'], 12], roof: ['mote', ['#dcc9a4', '#b89a70'], 9], koban: ['scrap', ['#ffdf86', '#f0b429'], 9] };
export function hang(ctx, root, { show, again }) {
  const $ = s => root.querySelector(s), rack = $('.rack'), panel = $('.panel'), sheet = $('.panel .sheet'), body = $('.panel .body'), leaf = $('.panel .leaf'), slip = $('.slip'), say = $('.say'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const game = () => ctx.mods.game, book = () => game()?.book, sfx = (...a) => ctx.mods.audio?.sfx?.(...a), upright = () => innerHeight > innerWidth, fresh = new Set(); root.style.setProperty('--wood', `url(${wood()})`);
  let worn = '', cur = '', area = null, at = 0, flip = null, bye = 0, by = false;      // cur: what lies open, at: the page on top, by: opened with a key, so the focus has to come back
  const seen = e => !!e.offsetParent && getComputedStyle(e).visibility !== 'hidden', buttons = (...l) => l.flatMap(q => [...q.querySelectorAll('button')]).filter(e => !e.disabled && seen(e));

  // --- swinging: a push that runs from tag to tag and dies away. `far`: how many tags away from the one that was touched
  const push = (e, k = 1, late = 0) => { if (calm.matches) return; e.style.setProperty('--a', k.toFixed(2)); e.style.setProperty('--d', `${Math.round(late)}ms`); again(e, 'swing'); };
  const tags = [...rack.querySelectorAll('.tag')], poke = (e, k = 1) => { const i = tags.indexOf(e); tags.forEach((q, j) => { const n = Math.abs(i - j); if (n < 3) push(q, k * [1, -.4, .16][n] * (i % 2 ? -1 : 1), n * 90); }); };
  for (const e of tags) { let t = 0; e.addEventListener('pointerenter', q => { if (q.pointerType === 'mouse' && performance.now() - t > 700) { t = performance.now(); poke(e, .8); sfx('tag', .4); } }); e.addEventListener('focus', () => { if (e.matches(':focus-visible') || root.classList.contains('bykey')) { poke(e, .7); sfx('tag', .5); } }); }
  rack.addEventListener('click', q => { const e = q.target.closest('.tag'); if (!e) return; q.stopPropagation(); sfx('tag', 1); if (e.dataset.k === 'go') { e.blur(); return game()?.onInput?.('go'); } poke(e, 1.6); open(e.dataset.k, !q.detail); });
  // whoever uses the pointer sees no frames round things, whoever uses a gamepad does: the browser cannot know that by itself
  addEventListener('pointerdown', () => root.classList.remove('bykey'), true);

  // --- what lies open
  function open(k, keys = by) {
    if (!book() || k === cur) return; const was = cur; clearTimeout(bye); cur = k; by = keys; area = null; hush(); drop(); for (const x of [...fresh]) if (x.startsWith(k)) fresh.delete(x); marks();
    panel.dataset.k = k; panel.classList.remove('gone'); root.classList.add('board'); rack.inert = true; sheet.setAttribute('aria-label', MENU[k]); $('.panel h2').textContent = k === 'place' ? MENU.headPlace : k === 'log' ? MENU.headLog : MENU[k]; for (const e of $('.tabs').children) e.setAttribute('aria-current', e.dataset.k === k);
    show(leaf, k === 'book'); draw[k](); show(panel, true); if (was) again(body, 'in'); body.scrollTop = 0; sfx(k === 'book' || was ? 'page' : 'open'); game()?.stage?.view?.(k === 'log' ? 'book' : k);
    const aim = was ? $(`.tabs [data-k=${k}]`) : body.querySelector('[aria-pressed=true]') || (k === 'book' ? $('.panel .next') : $('.panel .shut')); (keys ? aim : sheet).focus({ preventScroll: true });
  }
  function close(quiet) { if (!cur) return false; const k = cur; cur = ''; area = null; drop(); root.classList.remove('board'); rack.inert = false; panel.classList.add('gone'); clearTimeout(bye); bye = setTimeout(() => { if (!cur) show(panel, false); }, quiet ? 0 : 200); const e = rack.querySelector(`.t-${k}`); if (by) e.focus({ preventScroll: true }); else document.activeElement?.blur?.(); if (!quiet) { sfx('close'); game()?.stage?.view?.('main'); tags.forEach((q, i) => push(q, i % 2 ? -.9 : 1.1, 160 + i * 60)); } return true; }
  panel.addEventListener('click', q => {
    const e = q.target.closest('button'); if (!e) return; q.stopPropagation(); if (e.closest('.tabs')) return open(e.dataset.k, !q.detail); if (e.classList.contains('shut')) { by = by || !q.detail; return close(); } if (e.classList.contains('act')) return game()?.onInput?.('go');
    if (q.detail && q.pointerType !== 'touch') sheet.focus({ preventScroll: true });      // a mouse leaves no focus behind (nobody would see it): Space after it starts the run and does not press the same button again
    if (e.closest('.leaf')) return turn(e.classList.contains('next') ? 1 : -1);
    if (e.dataset.id) choose(cur, e.dataset.id, e);
  });
  // Tab stays on the paper
  panel.addEventListener('keydown', e => { if (e.code !== 'Tab') return; const l = buttons(sheet), a = l[0], z = l[l.length - 1], d = document.activeElement; if (e.shiftKey && (d === a || d === sheet)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && d === z) { e.preventDefault(); a.focus(); } });
  // the page forbids scrolling by touch as a whole (input.js); in a very small window the paper itself may be moved
  for (const k of ['touchmove', 'wheel']) body.addEventListener(k, e => e.stopPropagation(), { passive: true });

  // --- outfits and places
  const LIST = { wear: WEAR, place: PLACES }, bar = h => `<u class="bar"><i style="transform:scaleX(${Math.min(1, h.have / h.need).toFixed(3)})"></i></u>`, stamps = {}, stampOf = (s, px = 96) => { const c = seal(s, px, s.charCodeAt(0) % 17); stamps[s] ??= c.toDataURL('image/png'); return `<img class="seal" alt="" src="${stamps[s]}">`; };
  const cell = (kind, q, pic) => { const h = book().how(kind, q.id), on = book().get(kind) === q.id, name = nameOf(q); return `<button data-id="${q.id}" class="${kind === 'wear' ? 'coat' : 'spot'}${h ? ' off' : ''}" aria-pressed="${on}" aria-label="${name}${h ? `, ${MENU.need[h.k](h.need)}` : ''}">${pic}<span><b>${name}</b>${h ? (h.k === 'seen' ? `<small>${MENU.need.seen()}</small>` : `<small>${MENU.need[h.k](h.need)}</small>${bar(h)}`) : kind === 'place' ? `<small class="here">${MENU.here}</small>` : ''}</span></button>`; };
  const tell = (id, line) => { const kind = cur, h = book().how(kind, id), e = body.querySelector('.tell'); if (!e) return; const q = LIST[kind].find(x => x.id === id); e.innerHTML = `<b>${nameOf(q)}</b><span>${line ? `${line} ` : ''}${h ? MENU.long[h.k](h.have, h.need) : MENU.about[id]}</span>`; };
  function choose(kind, id, e) {
    if (!book().open(kind, id)) { sfx('shut'); if (!calm.matches) again(e, 'no'); return tell(id, JA ? `「${pick('locked')}」` : `“${pick('locked')}”`); }
    const st = game()?.stage; if (kind === 'wear') st?.wear?.(id); else st?.go?.(id); book().set(kind, id); sfx('seal'); dress(); for (const b of body.querySelectorAll('[data-id]')) { const on = b === e; b.setAttribute('aria-pressed', on); if (on) again(b, 'hit'); } tell(id);
  }
  // looking at one with the mouse or the arrows: its line appears below, nothing changes yet
  const look = q => { const e = q.target.closest?.('[data-id]'); if (e && cur) tell(e.dataset.id); }; body.addEventListener('focusin', look); body.addEventListener('pointerover', q => { if (q.pointerType === 'mouse') look(q); }); body.addEventListener('pointerleave', () => { if (LIST[cur]) tell(book().get(cur)); });
  const SEASON = {}; for (const z of PLACES) SEASON[z.season] ??= z.id;
  const draw = {
    wear() { body.innerHTML = `<div class="shelf">${WEAR.map(q => cell('wear', q, coat(LOOKS[q.id]?.dots || ['#24344b', '#c23a24', '#171214']) + stampOf('着'))).join('')}</div><p class="tell" aria-live="polite"></p>`; tell(book().get('wear')); },
    // the ring as it is: four places down one side, four up the other, the canal behind them
    place() { body.innerHTML = `<div class="ring8"><div class="canal"></div>${PLACES.map((q, i) => cell('place', q, `<i class="disc">${CUT[q.id]}${SEASON[q.season] === q.id ? stampOf(q.season) : ''}</i>`).replace('<button', `<button style="grid-area:${i < 4 ? i + 1 : 8 - i}/${(i < 4) === JA ? 2 : 1}" `).replace('class="spot', `class="${(i < 4) === JA ? 'r' : 'l'} spot`)).join('')}</div><p class="tell" aria-live="polite"></p>`; tell(book().get('place')); },
    log() {
      const d = book().d, r = book().rec, row = (c, a, v, u = '') => `<div class="${c}"><dt>${a}</dt><dd><b>${v}</b>${u ? `<small>${u}</small>` : ''}</dd></div>`, step = JA ? kanji(Math.max(1, r.high || 1)) : Math.max(1, r.high || 1);
      if (!d.runs && !r.best) { body.innerHTML = `<div class="blank">${CUT.log}<p>${MENU.empty}</p></div>`; return; }
      const max = Math.max(...d.last.map(q => q.m), 1), top = Math.max(...d.last.map(q => q.m)); let hit = false;
      body.innerHTML = `<dl>${row('big', W.best, num(r.best || 0), 'm')}${row('big', W.most, num(r.most || 0), W.piece)}${row('', MENU.top, step)}${row('', MENU.runs, num(d.runs), MENU.times)}${row('', MENU.metres, num(d.metres < 1e5 ? d.metres : Math.floor(d.metres / 1e3)), d.metres < 1e5 ? 'm' : 'km')}${row('', MENU.coins, num(d.coins), W.piece)}</dl>
        ${d.metres ? `<p class="road">${MENU.road(d.metres)}</p>` : ''}<div class="two">${d.last.length ? `<div class="last"><h3>${MENU.last}</h3><ol>${d.last.map(q => { const b = !hit && q.m === top; hit ||= b; return `<li${b ? ' class="top"' : ''}><i style="transform:scaleY(${Math.max(.03, q.m / max).toFixed(3)})"></i><span>${num(q.m)}</span></li>`; }).join('')}</ol></div>` : ''}
        <div class="been"><h3>${MENU.seen}</h3><ul>${PLACES.map(q => `<li class="${d.seen.includes(q.id) ? '' : 'off'}" title="${nameOf(q)}">${CUT[q.id]}</li>`).join('')}</ul></div></div>`;
    },
    book() { body.innerHTML = '<div class="pages"></div>'; spread(); },
  };

  // --- leafing. A window on its side shows two pages. A Japanese book is bound on the right: it goes on to the left
  const flat = () => !JA || innerHeight <= 640, wide = () => innerWidth > innerHeight && innerHeight > 300, step = () => (wide() ? 2 : 1), face = (i, side) => `<div class="page ${side}">${page(i)}</div>`, sides = JA ? ['r', 'l'] : ['l', 'r'];
  function spread() { const n = step(), P = body.firstChild; at -= at % n; P.className = `pages ${n === 1 ? 'single' : ''} ${flat() ? 'flat' : 'stand'}`; P.innerHTML = n === 2 ? face(at, sides[0]) + face(at + 1, sides[1]) : face(at, sides[0]); foot(); }
  function foot() { const n = step(), N = PAGES.length, e = leaf.querySelector('em'); e.textContent = MENU.page(Math.min(at + n, N), N); leaf.querySelector('.prev').disabled = at <= 0; leaf.querySelector('.next').disabled = at + n >= N; }
  const drop = () => { if (flip) { clearTimeout(flip.t); flip.e.remove(); flip = null; if (cur === 'book' && body.firstChild?.classList.contains('pages')) spread(); } };
  function turn(d) {
    drop(); const n = step(), to = at + d * n; if (to < 0 || to >= PAGES.length) { sfx('shut'); return; } const old = at, P = body.firstChild, focus = document.activeElement; at = to; sfx('page'); if (calm.matches) { spread(); return keep(focus); }
    // the leaf lies on the side that is being turned: its front is a page that goes, its back one that comes. Below it the new page is there already, on the other side the old one stays until it is covered
    const e = document.createElement('div'), fwd = d > 0; e.className = `turn ${sides[fwd ? 1 : 0]} ${n === 1 ? 'lone' : ''} ${fwd ? 'on' : 'back'}`;
    if (n === 2) { P.innerHTML = fwd ? face(old, sides[0]) + face(to + 1, sides[1]) : face(to, sides[0]) + face(old + 1, sides[1]); e.innerHTML = (fwd ? face(old + 1, sides[1]) + face(to, sides[0]) : face(old, sides[0]) + face(to + 1, sides[1])); }
    else { P.innerHTML = face(fwd ? to : old, sides[0]); e.innerHTML = face(fwd ? old : to, sides[0]); }
    e.setAttribute('aria-hidden', 'true'); P.append(e); foot(); flip = { e, t: setTimeout(drop, n === 2 ? 620 : 460) }; keep(focus);
  }
  const keep = e => { if (e?.disabled) (leaf.querySelector('button:not(:disabled)')).focus({ preventScroll: true }); };
  // a flick over the paper turns it as well
  let px = 0, py = 0; body.addEventListener('pointerdown', e => { px = e.clientX; py = e.clientY; }); body.addEventListener('pointerup', e => { const x = e.clientX - px; if (cur !== 'book' || Math.abs(x) < 36 || Math.abs(x) < Math.abs(e.clientY - py) * 1.4) return; turn((x > 0) === JA ? 1 : -1); });
  addEventListener('resize', () => { area = null; if (cur === 'book') { drop(); spread(); } });

  // --- going from thing to thing with four keys: the nearest one whose middle lies in that direction, and what stands in the same row or column first, however near something wide lies above or below it
  const near = (l, e, a) => { const p = e.getBoundingClientRect(), flat = a === 'left' || a === 'right', s = a === 'left' || a === 'up' ? -1 : 1; let b = null, m = 1e9; for (const q of l) { if (q === e) continue; const r = q.getBoundingClientRect(), dx = (r.left + r.right - p.left - p.right) / 2, dy = (r.top + r.bottom - p.top - p.bottom) / 2, d = (flat ? dx : dy) * s; if (d < 6) continue; const gap = flat ? Math.max(r.top - p.bottom, p.top - r.bottom) : Math.max(r.left - p.right, p.left - r.right), k = d + (gap > -2 ? 1e4 + gap * 3 : 0) + Math.abs(flat ? dy : dx) * .3; if (k < m) { m = k; b = q; } } return b; };
  function move(l, a, start) { root.classList.add('bykey'); const e = document.activeElement; if (!l.includes(e)) { (start || l[0])?.focus({ preventScroll: true }); return true; } const to = near(l, e, a); if (to) { to.focus({ preventScroll: true }); if (body.contains(to)) to.scrollIntoView({ block: 'nearest' }); } return true; }
  function key(a, layer) {
    const d = document.activeElement, l = layer ? buttons(layer) : cur ? buttons(sheet) : buttons(rack, $('.btns')), on = l.includes(d);
    if (a === 'ok') { if (!on) return false; root.classList.add('bykey'); d.click(); return true; }
    if (a === 'back') { if (cur && !layer) return close(); if (on) { d.blur(); return true; } return false; }
    if (cur === 'book' && !layer && (a === 'left' || a === 'right')) { turn((a === 'left') === JA ? 1 : -1); return true; }
    if ((cur === 'book' || cur === 'log') && !layer && (a === 'up' || a === 'down')) { const e = cur === 'log' ? body : body.querySelector('.page'), y = e.scrollTop; e.scrollTop += a === 'up' ? -48 : 48; if (e.scrollTop !== y) return true; }      // only in very small windows there is something to scroll
    return move(l, a, cur && !layer ? body.querySelector('[aria-pressed=true]') || $('.panel .foot button:not(:disabled)') : null);
  }

  // --- what he says. The slip hangs beside his hat, on the side where there is room or covers less; written across it hangs above him
  const turnOf = {}; let hs = 0, hint = false, sw = 0, sh = 0, sx = NaN, sy = NaN; const pick = k => { const l = SAYS[k]; if (!l) return ''; const i = turnOf[k] = ((turnOf[k] ?? Math.floor(Math.random() * l.length) - 1) + 1) % l.length; return l[i]; };
  const lay = (text, c) => { say.className = `say ${c}`; say.innerHTML = `<span>${text}</span>`; show(say, true); again(say, 'up'); sw = say.offsetWidth; sh = say.offsetHeight; sx = sy = NaN; if (!say.style.transform) sayAt(innerWidth * .52, innerHeight * .46, innerHeight * .06); };
  const hush = () => { clearTimeout(hs); hint = false; show(say, false); };
  function sayAt(x, y, r) {
    if (say.hidden) return; const f = free(), W1 = innerWidth, g = Math.max(8, r * .28), a = Math.max(8, f.x0 * W1 + 6), b = Math.max(a + sw, Math.min(1, f.x1) * W1 - 6), q = x - r - g - sw, right = x + r + g + sw - b <= Math.max(0, a - q), X = JA ? clamp(right ? x + r + g : q, 8, W1 - sw - 8) : clamp(x - sw / 2, a, b - sw), Y = clamp(JA ? y - sh * .3 : y - r * .5 - g - sh, 8, innerHeight - sh - 8); if (Math.abs(X - sx) + Math.abs(Y - sy) < .4) return; sx = X; sy = Y; say.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; say.classList.toggle('lft', !right);
  }

  // --- loose things: thrown out from the finger, then they flutter down. They lie below everything else of the page and are gone after two seconds
  const loose = document.createElement('div'); loose.className = 'bits'; loose.setAttribute('aria-hidden', 'true'); root.prepend(loose);
  function bits(x, y, kind, k = 1, still = false) {
    if (loose.childElementCount > 54 || !loose.animate) return; still ||= calm.matches; const R = Math.random, u = Math.min(innerWidth, innerHeight) / 100, add = (c, css, frames, duration, delay = 0) => { const e = document.createElement('i'); e.className = c; e.style.cssText = `left:${x.toFixed()}px;top:${y.toFixed()}px;${css}`; loose.append(e); e.animate(frames, { duration, delay, fill: 'both' }).onfinish = () => e.remove(); };
    if (kind === 'light') { add('glow', `--b:${(k * 2).toFixed()}px`, [{ opacity: 1, scale: .7 }, { opacity: 0, scale: 1.25 }], 800); return; }
    if (kind === 'water') {
      for (let i = 0; i < (still ? 1 : 3); i++) add('ring', `--b:${Math.max(26, k * (1.3 + i * .7)).toFixed()}px`, [{ transform: 'scale(.12)', opacity: 1, easing: 'cubic-bezier(.1,.6,.4,1)' }, { transform: 'scale(1)', opacity: 0 }], 900 + i * 380, i * 110);
      if (!still) for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 1.7 + (R() - .5) * .3, h = (.35 + R() * .5) * Math.max(24, k), X = Math.sin(a) * h * .8; add('drop', '', [{ transform: 'translate(0,0)', easing: 'cubic-bezier(.1,.7,.5,1)' }, { transform: `translate(${(X * .6).toFixed(1)}px,${(-h * Math.cos(a)).toFixed(1)}px)`, offset: .42, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `translate(${X.toFixed(1)}px,${(h * .08).toFixed(1)}px) scale(.6)` }], 420 + h * 2.4); } return;
    }
    const q = BITS[kind]; if (!q) return; const [shape, col, n] = q, m = still ? 4 : Math.round(n * (.5 + .5 * Math.min(1, k)));
    for (let i = 0; i < m; i++) { const a = (i + R()) / m * 6.283, d = (still ? 5 : 8 + R() * 17) * u * k, X = Math.cos(a) * d, Y = Math.sin(a) * d * .8 - (still ? 0 : 6 * u * k), f = (still ? 2 : 9 + R() * 17) * u, w = (R() - .5) * (still ? 0 : 16) * u, s = (.65 + R() * .7) * (.55 + .45 * k), ax = `${(R() - .5).toFixed(2)},${(R() - .5).toFixed(2)},.6`, r = R() * 360, T = (x, y, z, s) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate3d(${ax},${z.toFixed()}deg) scale(${s.toFixed(2)})`;
      add(shape, `--c:${col[i % col.length]}`, [{ transform: T(X * .06, Y * .06, r, s * .6), opacity: 1, easing: 'cubic-bezier(.08,.75,.3,1)' }, { transform: T(X, Y, r + 200, s), opacity: 1, offset: .32, easing: 'cubic-bezier(.4,.05,.8,.7)' }, { transform: T(X + w, Y + f, r + 200 + (R() - .5) * 700, s * (shape === 'mote' ? 1.7 : 1)), opacity: 0 }], 1200 + R() * 900); }
  }
  function free() {
    if (area) return area; const w = innerWidth, h = innerHeight, all = { x0: 0, y0: 0, x1: 1, y1: 1 }; if (cur === 'book' || (!cur && $('.title').hidden)) return (area = all);
    const x1 = slip.offsetLeft * slip.getBoundingClientRect().width / (slip.offsetWidth || 1) / w;      // in the smallest frames the slip is zoomed, and what stands in the DOM is not
    if (cur) { const up = upright(), t = $('.tabs'); area = up ? { ...all, y1: (sheet.offsetTop - t.offsetHeight) / h } : { ...all, x1: (sheet.offsetLeft - t.offsetWidth) / w }; }
    else area = upright() ? { x0: 0, y0: 0, x1, y1: rack.offsetTop / h } : { x0: (rack.offsetLeft + rack.offsetWidth) / w, y0: 0, x1, y1: 1 };
    return area;
  }
  // the tags say how things stand: the first wears his colours, on the second is the season of the place where he waits
  function dress() { const b = book(); if (!b) return; const w = LOOKS[b.get('wear')]?.dots, p = PLACES.find(q => q.id === b.get('place')), e = rack.querySelector('.t-place .wood'), k = `${w}${p.season}`; if (worn === k) return; worn = k; rack.querySelector('.t-wear .wood svg').outerHTML = coat(w); e.querySelector('.when')?.remove(); e.insertAdjacentHTML('beforeend', stampOf(p.season[0]).replace('"seal"', '"when"')); }
  const marks = () => { for (const k of ['wear', 'place']) { const e = rack.querySelector(`.t-${k}`), on = [...fresh].some(x => x.startsWith(k)); if (!on) e.querySelector('.seal')?.remove(); else if (!e.querySelector('.seal')) e.insertAdjacentHTML('beforeend', stampOf('新')); } };
  return {
    key, free, sayAt, open, close, bits, gust(k = 1) { tags.forEach((q, i) => push(q, k * (1 + (i % 3) * .3), i * 70)); },
    get openNow() { return cur; }, forget() { fresh.clear(); marks(); dress(); },
    state(s) { area = null; hush(); if (s !== 'title') { loose.textContent = ''; close(true); } else dress(); if (s === 'title' && !calm.matches) tags.forEach((q, i) => push(q, i % 2 ? -2.2 : 2.6, 700 + i * 90)); },
    says(k) { if (cur || (hint && k === 'hello')) return; const t = pick(k); if (!t) return; clearTimeout(hs); hint = false; lay(t, 'his'); hs = setTimeout(hush, 1300 + t.length * (JA ? 130 : 55)); },
    touchHint(v) { if (!v) { if (hint) hush(); return; } if (hint || cur) return; clearTimeout(hs); hint = true; lay(MENU.touch, 'poke'); },
    news(l = []) { for (const q of l) fresh.add(`${q.kind}:${q.id}`); marks(); return ['wear', 'place'].map(k => { const n = l.filter(q => q.kind === k).map(q => LIST[k].find(x => x.id === q.id)).filter(Boolean); return n.length ? `<p>${stampOf('新')}<span>${k === 'wear' ? MENU.newWear : MENU.newPlace}</span><b>${n.map(nameOf).join(JA ? '・' : ', ')}</b></p>` : ''; }).join(''); },
  };
}
