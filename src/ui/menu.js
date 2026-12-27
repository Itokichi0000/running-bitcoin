// ---------------------------------------------------------------------------
// The menu of the title: wooden tags on a lacquered beam, as in the hall of a dispatch office, and the four things that lie behind them on paper. Words: text.js MENU GUIDE SAYS, drawings: art.js CUT, looks: style.css.
//   支度 wear: the outfitter's, see below     出発地 place: the ring of the canal     道中図鑑 book: a picture book to leaf through     飛脚帳 log: what the browser remembers
// What can be used and what is chosen is known by ctx.mods.game.book (game/book.js), what one sees of it is done by ctx.mods.game.stage (game/title.js). Here is only the DOM.
// RACK, PANEL: pieces of the page for ui.js.  hang(ctx, root, tools) ->
//   state(s)            title: the tags come down and swing once, everything else: whatever lies open is gone
//   key(a) -> used?     'left' 'right' 'up' 'down' 'ok' 'back', from the keyboard and from a gamepad. Moves the focus to the nearest thing in that direction, leafs in the book
//   free()              { x0, y0, x1, y1 } in 0..1 of the window: what tags or paper leave of the picture. The numbers are kept until something changes, so it may be asked in every frame
//   says(key)           he says something: a slip beside his hat.  touchHint(v): the slip that asks to be poked.  sayAt(x, y, r): where his hat is on the screen, r = half its width
//   gust(k)             the tags swing in the wind.  bits(x, y, kind, k, still): something comes loose at this point of the window: petals, paper, leaves, snow, dust, rings on the water (k = half their width in px), the light of a lantern (also px)
//   strip(o)            the button on the sheet at the end of a run: what is in the money box, what came in, what is within reach. shop(kind, id, keys): the sheet 支度 with that thing in sight. purse(): the book has been changed from outside
//   news(list)          [{ kind, id }] has just opened: a small seal on the tag until somebody has looked, and the lines for the sheet at the end of a run
// The paper lets the pointer through beside itself: whoever pokes the doll while he tries something on gets his answer
// The outfitter's (支度): four shelves, the couriers, clothes, things, skills (game/book.js WEAR, game/goods.js). Who presses a thing that is not his sees it on him at once (stage.try) and only then can press the button at the foot: two presses, no question.
//   The button at the foot always says what it does: run (nothing is being tried), buy, or how much is lacking. What has only been tried comes off again: another shelf, another sheet, closed, the run begins. All rules about money are in the book, this file never counts
// ---------------------------------------------------------------------------
import { CUT, WARE, ICHI, CHAIN, ROUND, ICON, coat, wood, seal } from './art.js';
import { FACE } from './faces.js';
import { JA, TOUCH, W, MENU, GUIDE, SAYS, DOES, CAN, TITLE_EN, SUB_EN, num, kanji } from './text.js';
import { WEAR, PLACES } from '../game/book.js';
import { GOODS, SKILLS, WHO } from '../game/goods.js';
import { LOOKS } from '../game/runner_wear.js';
import { STEPS, T } from '../game/tuning.js';
import { clamp } from '../util.js';

const KINDS = ['wear', 'place', 'book', 'log'], CORD = '<svg class="cord" viewBox="0 0 20 40" preserveAspectRatio="none" aria-hidden="true"><path d="M4 0 10 40 16 0"/><path d="M4 0 10 40 16 0"/></svg>';
const tag = (k, draw, extra = '') => `<button class="tag t-${k}" data-k="${k}">${CORD}<span class="wood">${draw}<b>${W[k] || MENU[k]}</b>${extra}</span></button>`;
export const RACK = `<nav class="rack" aria-label="${MENU.menu}"><div class="beam" aria-hidden="true">${JA ? '' : `<p><b>${TITLE_EN}</b><span>${SUB_EN}</span></p>`}<i></i></div>${tag('go', CUT.go, TOUCH ? '' : `<small><kbd>${W.space}</kbd></small>`)}${KINDS.map(k => tag(k, CUT[k])).join('')}</nav>`;
export const PANEL = `<section class="panel" hidden><div class="sheet" role="dialog" tabindex="-1"><div class="tabs">${KINDS.map(k => `<button data-k="${k}" aria-label="${MENU[k]}" title="${MENU[k]}">${CUT[k]}</button>`).join('')}</div><h2></h2><div class="rows"><div class="body"></div>
  <div class="foot"><button class="shut">${W.close}</button><span class="leaf" hidden><button class="prev" aria-label="${MENU.prev}">${ICON.turn}</button><em></em><button class="next" aria-label="${MENU.next}">${ICON.turn}</button></span><button class="act">${ICON.key}<span>${W.go}</span></button></div></div></div></section><p class="say" hidden aria-live="polite"></p>`;

// a koban as big as a letter
const KB = '<i class="kb"></i>', few = v => (v < 1e5 ? num(v) : JA ? `${num(Math.floor(v / 1e4))}万` : `${num(Math.floor(v / 1e3))}k`);

// --- the picture book: page by page. do: the keys, at: the place on the ring where it stands
const PAGES = [{ k: 'ichi' }, { k: 'how' }, ['koban', 'drum', 'charm'], ['near', 'lamp', 'water'], ['beam', 'load', 'gap'], ['stack', 'roll', 'row'], ['top', 'kasa', 'sign'], ['swing', 'hammer', 'grille'], ['snap', 'snow', 'dragon'], ['gate', 'net', 'anchor'], ['shard', 'odoshi', 'tonbo'], ['ladle', 'kites', 'meteor'], { k: 'chain' }, { k: 'round' }];
const DO = { lamp: '↑', water: '↑', beam: '↓', load: '↑', gap: '↑', stack: '←→', roll: '↑', row: '↑↓', top: '←→', kasa: '←→', sign: '←→', swing: '↓', hammer: '↑', grille: '←→', snap: '↑', snow: '↑', dragon: '↓', net: '↓', anchor: '↑', shard: '↑', odoshi: '↑', tonbo: '↓', ladle: '↓', kites: '↓', meteor: '↑', lane: '←→', jump: '↑', slide: '↓' };
const AT = { swing: 'matsuri', hammer: 'mill', grille: 'vault', snap: 'gorge', snow: 'castle', dragon: 'neon', net: 'sea', anchor: 'abyss', shard: 'crystal', odoshi: 'moon', tonbo: 'lotus', ladle: 'forge', kites: 'cloud', meteor: 'stars' }, COINS = { near: T.NEAR, lamp: T.TOUCH };
const caps = s => (s ? `<p class="do">${[...s].map(a => `<kbd${TOUCH ? ' class="tap"' : ''}>${a}</kbd>`).join('')}</p>` : ''), nameOf = q => (JA ? q.ja : q.en);
let veil = () => false;      // is this place still unknown to him (set by hang)
const item = (k, cut = k) => { if (AT[k] && veil(AT[k])) { k = cut = 'veiled'; } const [name, what] = GUIDE[k], n = STEPS.findIndex(q => q[1] === k) + 1, at = AT[k] && PLACES.find(p => p.id === AT[k]), foot = n ? MENU.from(n) : at ? nameOf(at) : ''; return `<article>${CUT[cut]}${caps(DO[k])}<div class="tx"><h3>${name}${foot ? ` <small>${foot}</small>` : ''}</h3><p>${typeof what === 'function' ? what(COINS[k]) : what}</p></div></article>`; };
const page = i => { const q = PAGES[i]; if (!q) return ''; const no = `<i class="no">${JA ? kanji(i + 1) : i + 1}</i>`; if (Array.isArray(q)) return `<div class="three">${q.map(k => item(k)).join('')}</div>${no}`;
  if (q.k === 'how') return `<h3 class="cap">${MENU.how}</h3><div class="three">${item('lane')}${item('jump', 'gap')}${item('slide', 'beam')}</div><p class="more">${GUIDE.rule[1]}</p>${no}`;
  return `<div class="one ${q.k === 'round' ? 'chain' : q.k}">${{ ichi: ICHI, chain: CHAIN, round: ROUND }[q.k]}<div class="tx"><h3>${GUIDE[q.k][0]}</h3><p>${GUIDE[q.k][1]}</p></div></div>${no}`; };

// what flies up under a finger: shape and colours of the pieces, how many
const BITS = { spring: ['petal', ['#fbd0dc', '#f29fb8', '#fff3f5'], 15], matsuri: ['scrap', ['#cf3a20', '#edb93c', '#2f66a8', '#f6eedd'], 16], torii: ['maple', ['#5f8a3a', '#93a848', '#bd6a2c'], 12], gorge: ['maple', ['#b92d18', '#e0632a', '#eaa733'], 13], castle: ['flake', ['#fff'], 18], neon: ['scrap', ['#f0bd45', '#d8402c', '#f6eedd'], 16], mill: ['mote', ['#d9c49c', '#a98e66'], 12], vault: ['mote', ['#e4ddcd', '#b7ab95'], 12], roof: ['mote', ['#dcc9a4', '#b89a70'], 9], koban: ['scrap', ['#ffdf86', '#f0b429'], 9] };
export function hang(ctx, root, { show, again }) {
  const $ = s => root.querySelector(s), rack = $('.rack'), panel = $('.panel'), sheet = $('.panel .sheet'), body = $('.panel .body'), leaf = $('.panel .leaf'), slip = $('.slip'), say = $('.say'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const game = () => ctx.mods.game, book = () => game()?.book; veil = id => !!PLACES.find(p => p.id === id)?.far && !!book()?.how('place', id); const sfx = (...a) => ctx.mods.audio?.sfx?.(...a), upright = () => innerHeight > innerWidth, fresh = new Set(); root.style.setProperty('--wood', `url(${wood()})`);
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
  function open(k, keys = by, thing) {
    if (!book() || k === cur) return; const was = cur; undress(); if (thing) shelf = thing.kind; else if (k === 'wear') { if (WEAR.some(q => fresh.has('wear:' + q.id))) shelf = 'wear'; else if (fresh.has('wear:wish')) shelf = glad.split(':')[0]; } clearTimeout(bye);      // the seal on the tag has called: straight to what is new, or to what he wished for
    cur = k; by = keys; area = null; hush(); drop(); for (const x of [...fresh]) if (x.startsWith(k)) fresh.delete(x); marks();
    panel.dataset.k = k; panel.classList.remove('gone'); root.classList.add('board'); rack.inert = true; sheet.setAttribute('aria-label', MENU[k]); $('.panel h2').textContent = k === 'place' ? MENU.headPlace : k === 'log' ? MENU.headLog : MENU[k]; for (const e of $('.tabs').children) e.setAttribute('aria-current', e.dataset.k === k);
    show(leaf, k === 'book'); act.className = 'act'; act.innerHTML = GO; draw[k](); show(panel, true); if (was) again(body, 'in'); body.scrollTop = 0; sfx(k === 'book' || was ? 'page' : 'open'); game()?.stage?.view?.(k === 'log' ? 'book' : k);
    const it = thing && body.querySelector(`[data-id=${thing.id}]`), aim = it || (was ? $(`.tabs [data-k=${k}]`) : body.querySelector('[aria-pressed=true]') || (k === 'book' ? $('.panel .next') : $('.panel .shut'))); (keys ? aim : sheet).focus({ preventScroll: true }); if (it) { it.scrollIntoView({ block: 'center' }); tell(thing.id); more(); setTimeout(again, 350, it, 'point'); }
  }
  function close(quiet) { if (!cur) return false; const k = cur; undress(quiet); cur = ''; area = null; drop(); root.classList.remove('board'); rack.inert = false; panel.classList.add('gone'); clearTimeout(bye); bye = setTimeout(() => { if (!cur) show(panel, false); }, quiet ? 0 : 200); const e = rack.querySelector(`.t-${k}`); if (by) e.focus({ preventScroll: true }); else document.activeElement?.blur?.(); if (!quiet) { sfx('close'); game()?.stage?.view?.('main'); tags.forEach((q, i) => push(q, i % 2 ? -.9 : 1.1, 160 + i * 60)); } return true; }
  panel.addEventListener('click', q => {
    const e = q.target.closest('button'); if (!e) return; q.stopPropagation(); if (e.closest('.tabs')) return open(e.dataset.k, !q.detail); if (e.classList.contains('shut')) { by = by || !q.detail; return close(); } if (e.classList.contains('act')) return press(!q.detail);
    if (q.detail && q.pointerType !== 'touch') sheet.focus({ preventScroll: true });      // a mouse leaves no focus behind (nobody would see it): Space after it starts the run and does not press the same button again
    if (e.closest('.leaf')) return turn(e.classList.contains('next') ? 1 : -1);
    if (e.dataset.shelf) return browse(e.dataset.shelf); if (e.dataset.half) { sfx('page'); return draw.half(+e.dataset.half); } if (e.dataset.use) return use(e.dataset.use); if (e.dataset.id) (cur === 'wear' ? take : choose)(e.dataset.id, e, !q.detail);
  });
  // Tab stays on the paper
  panel.addEventListener('keydown', e => { if (e.code !== 'Tab') return; const l = buttons(sheet), a = l[0], z = l[l.length - 1], d = document.activeElement; if (e.shiftKey && (d === a || d === sheet)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && d === z) { e.preventDefault(); a.focus(); } });
  // the page forbids scrolling by touch as a whole (input.js); in a very small window the paper itself may be moved
  for (const k of ['touchmove', 'wheel']) body.addEventListener(k, e => e.stopPropagation(), { passive: true });

  // --- the outfitter's
  const act = $('.panel .act'), GO = act.innerHTML, SHELVES = ['who', 'wear', 'gear', 'skill'], STOCK = { who: WHO, wear: [...WEAR].sort((a, b) => (a.price || 0) - (b.price || 0)), gear: GOODS, skill: SKILLS }, NONE = ['#24344b', '#c23a24', '#171214'], picOf = id => coat(LOOKS[id]?.dots || NONE, id), stamps = {}, stampOf = (s, px = 96) => { const c = seal(s, px, s.charCodeAt(0) % 17); stamps[s] ??= c.toDataURL('image/png'); return `<img class="seal" alt="" src="${stamps[s]}">`; };
  let shelf = 'who', last = null, topic = '', tries = {}, dead = 0, busy = 0, bounced = false, told = 0, shown = 0, rolling = 0;      // last: the thing the button at the foot is about; topic: the one the lines above it are about; tries: place on him -> what he only tries on, newest last; dead: until then the button does nothing, because it has just changed its meaning under the finger (not when the sheet has just been opened); busy: a purchase is being wrapped up
  const thing = (kind, id) => STOCK[kind].find(q => q.id === id), placeOf = (kind, id) => (kind === 'who' ? 'who' : kind === 'wear' ? 'coat' : thing(kind, id).slot), kindOf = place => (place === 'who' ? 'who' : place === 'coat' ? 'wear' : 'gear'), viewOf = (kind, id) => thing(kind, id)?.view || 'front', price = (kind, id) => (book().price ? book().price(kind, id) : 0), level = id => book().level?.(id) || 0;
  // who: the courier who stands there. The clothes and the things are ICHI's: whoever looks at those sees him
  const outfit = () => ({ ...(book().on?.() || { coat: book().get('wear') }), who: Object.keys(tries).some(k => k !== 'who') ? 'ichi' : book().get('who'), ...tries }), stage = () => game()?.stage, step1 = (id, lv) => (lv > 0 ? thing('skill', id).v[lv - 1] : null), voice = (k, now = true) => { const s = stage(); s?.say ? s.say(k, now) : 0; return !say.hidden; };
  // one cell of the shelf: a drawing that stands on the board, its name, and hanging from it a wooden tag with the price. What is his has a small seal instead, what he has on the big one
  const label = (p, box) => `<span class="pt">${KB}${num(p)}</span>${p > box ? `<u class="bar"><i style="transform:scaleX(${Math.min(1, box / p).toFixed(3)})"></i></u>` : ''}`;
  function ware(kind, q) {
    const p = price(kind, q.id), place = placeOf(kind, q.id), box = book().d.box || 0, trying = tries[place] === q.id, on = outfit()[place] === q.id && outfit().who === 'ichi', name = nameOf(q);
    return { c: `ware ${kind}${on ? ' on' : ''}${trying ? ' try' : ''}${p > box ? ' dear' : ''}`, on, say: `${name}, ${trying ? `${MENU.tried}, ` : ''}${p ? MENU.coin(p) : on ? MENU.on : MENU.his}`, h: `${kind === 'wear' ? picOf(q.id) : WARE[q.id]}<b class="nm">${name}</b><span class="tagline">${p ? label(p, box) : `<i class="mine${on ? ' not' : ''}">${MENU.his}</i>`}</span>${trying ? `<em class="tr">${MENU.tried}</em>` : on ? stampOf('着') : ''}` };
  }
  // a courier: his face, what only he can do, his price
  function mate(q) {
    const p = price('who', q.id), box = book().d.box || 0, trying = tries.who === q.id, on = outfit().who === q.id, [art, what] = CAN[q.art || 'none'];
    return { c: `mate${on ? ' on' : ''}${trying ? ' try' : ''}${p > box ? ' dear' : ''}`, on, say: `${nameOf(q)}, ${trying ? `${MENU.met}, ` : ''}${art ? `${art}: ` : ''}${what} ${p ? MENU.coin(p) : on ? MENU.runs1 : MENU.his}`, h: `<span class="face">${FACE[q.id]}${trying ? `<em class="tr">${MENU.met}</em>` : on ? stampOf('走') : ''}</span><b class="nm">${nameOf(q)}</b><i class="art">${art || MENU.plain1}</i><span class="tagline">${p ? label(p, box) : `<i class="mine${on ? ' not' : ''}">${MENU.his}</i>`}</span>` };
  }
  function lesson(q) {
    const lv = level(q.id), p = price('skill', q.id), box = book().d.box || 0, a = step1(q.id, lv), b = lv < 3 ? step1(q.id, lv + 1) : null, on = last?.id === q.id;
    return { c: `lesson${on ? ' on' : ''}${p > box ? ' dear' : ''}${lv && !uses(q.id) ? ' idle' : ''}`, on, say: `${nameOf(q)}, ${lv ? `${MENU.level(lv)}, ` : ''}${DOES[q.id](null, b ?? a)}, ${p ? MENU.coin(p) : MENU.full}`, h: `${WARE[q.id]}<span class="what"><b class="nm">${nameOf(q)}</b><i class="lv">${[1, 2, 3].map(n => `<i class="kb${n > lv ? ' nil' : ''}"></i>`).join('')}</i><small>${DOES[q.id](a, b)}</small></span><span class="tagline">${p ? label(p, box) : `<i class="mine">${MENU.full}</i>`}</span>` };
  }
  const uses = id => book().uses?.(id) !== false, made = q => (shelf === 'skill' ? lesson(q) : shelf === 'who' ? mate(q) : ware(shelf, q)), some = () => SKILLS.some(q => level(q.id)), asSwitch = (id, on, name) => `role="switch" aria-checked="${on}" data-use="${id}" aria-label="${name}"`, knob = on => `<i>${on ? W.on : W.off}</i>`;
  // the whole shelf anew
  function stock() {
    const g = body.querySelector('.goods'), one = q => { const m = made(q); return `<button class="${m.c}" data-id="${q.id}" aria-pressed="${m.on}" aria-label="${m.say}">${m.h}</button>`; }; for (const e of body.querySelectorAll('.shelves button')) e.setAttribute('aria-selected', e.dataset.shelf === shelf);
    g.className = `goods ${shelf}`; g.setAttribute('aria-label', MENU.shelf[shelf]); g.innerHTML = shelf === 'skill' ? `<div class="all"></div>${SKILLS.map(q => `<div class="row">${one(q)}<button class="sw" data-use="${q.id}"></button></div>`).join('')}` : STOCK[shelf].map(one).join('');
    g.scrollTop = 0; g.onscroll = more; shown = book().d.box || 0; body.querySelector('.till b').textContent = num(shown); fresh.clear(); marks(); refresh();
  }
  // only what has changed; the buttons stay, and with them the focus
  function refresh() {
    if (cur !== 'wear') return; for (const e of body.querySelectorAll('.goods [data-id]')) { const m = made(thing(shelf, e.dataset.id)); if (e.now !== m.h) { e.innerHTML = e.now = m.h; } e.className = m.c; e.setAttribute('aria-pressed', m.on); e.setAttribute('aria-label', m.say); }
    if (shelf === 'skill') {
      const all = body.querySelector('.all'), on = uses('*'); if (!some()) all.innerHTML = `<p>${MENU.none}</p>`; else if (!all.querySelector('button')) all.innerHTML = `<button data-use="*"></button><p></p>`; const b = all.querySelector('button'); if (b) { b.outerHTML = `<button class="sw" ${asSwitch('*', on, MENU.use)}><b>${MENU.use}</b>${knob(on)}</button>`; all.lastChild.textContent = on ? MENU.none : MENU.plainly; }
      for (const e of body.querySelectorAll('.row .sw')) { const id = e.dataset.use, v = uses(id); show(e, level(id) > 0); e.setAttribute('role', 'switch'); e.setAttribute('aria-checked', v); e.setAttribute('aria-label', `${nameOf(thing('skill', id))}: ${v ? W.on : W.off}`); e.innerHTML = knob(v); }
    }
    body.querySelector('.till').setAttribute('aria-label', `${MENU.till} ${MENU.coin(book().d.box || 0)}`); offer(); tell(last?.id || topic || (shelf === 'who' ? outfit().who : shelf === 'wear' ? book().get('wear') : shelf === 'gear' ? GOODS.find(q => outfit()[q.slot] === q.id)?.id : '')); more();
  }
  // the button at the foot. Whoever has just pressed something finds it asleep for a moment, so that a double tap never buys what was only to be tried
  const now = () => { if (busy) return 'paid'; const p = last && price(last.kind, last.id); return !p ? 'go' : p > (book().d.box || 0) ? 'poor' : 'buy'; };
  function offer() {
    const k = now(), p = last && price(last.kind, last.id), lv = last?.kind === 'skill' ? level(last.id) : 0, h = k === 'go' ? GO : k === 'paid' ? `<span>${busy === 'skill' ? MENU.learnt : busy === 'who' ? MENU.joined : MENU.paid}</span>` : `<span>${k === 'poor' ? MENU.lack(p - (book().d.box || 0)) : MENU.pay[last.kind === 'who' ? 'who' : last.kind !== 'skill' ? 'wear' : lv ? 'raise' : 'teach'](p)}</span>${KB}`;
    if (act.now !== h || act.dataset.do !== k) { if (act.dataset.do && (act.dataset.do !== k || k === 'buy')) dead = performance.now() + 400; act.now = h; act.innerHTML = h; } act.dataset.do = k; act.className = `act ${k}`; if (k === 'poor') act.setAttribute('aria-disabled', 'true'); else act.removeAttribute('aria-disabled');
  }
  function press(keys) {
    if (cur !== 'wear') return game()?.onInput?.('go'); const k = now(), t = performance.now(); if (k === 'paid' || t < dead) return; if (k === 'go') return game()?.onInput?.('go');
    if (k === 'poor') { sfx('shut'); if (!calm.matches) again(act, 'no'); if (!voice('poor')) tell(last.id, quote('poor')); return; } buy(last.kind, last.id, keys);
  }
  // he has it on now, or no longer. Without a stage (tests, tools) nothing is seen, the shelf works all the same
  const wearNow = view => { const s = stage(); if (Object.keys(tries).length) s?.try?.(outfit(), view); else if (s?.dress) s.dress(view); else s?.untry?.(); };
  function undress(quiet) { const any = Object.keys(tries).length; tries = {}; last = null; topic = ''; bounced = false; busy = 0; act.dataset.do = ''; act.now = ''; act.removeAttribute('aria-disabled'); if (any) stage()?.untry?.(quiet); }
  const browse = k => { if (k === shelf) return; undress(); shelf = k; sfx('page'); stock(); again(body.querySelector('.goods'), 'in'); };
  function use(id) { const was = document.activeElement?.dataset.use; book().use?.(id); sfx('tag', .8); refresh(); if (was === '*') body.querySelector('.all .sw')?.focus({ preventScroll: true }); }
  // a press on something on the shelf
  function take(id, e, keys) {
    e.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); const kind = shelf, b = book(), t = performance.now(); busy = 0; topic = id; if (kind === 'skill') { if (last?.id === id && keys && price(kind, id)) return act.focus({ preventScroll: true }); last = { kind, id }; sfx('tag', .8); return refresh(); }
    const place = placeOf(kind, id), view = viewOf(kind, id), was = tries[place];
    if (!price(kind, id)) {      // his: on with it. The thing he has on comes off (his clothes do not: he would stand there in nothing)
      delete tries[place]; const off = kind === 'gear' && was === undefined && b.on()[place] === id && b.get('who') === 'ichi'; if (kind !== 'gear') b.set(kind, id); else b.put(place, off ? '' : id); last = null; sfx('seal'); refresh(); if (!off) again(e, 'hit'); dress(); return wearNow(view);
    }
    if (was === id) {      // a second press: from the keyboard it leads to the button, with the finger it takes the thing off again
      if (keys && !bounced) { bounced = true; return act.focus({ preventScroll: true }); } if (t - told < 400) return; delete tries[place]; const l = Object.keys(tries).pop(); last = l ? { kind: kindOf(l), id: tries[l] } : null; bounced = false; sfx('tag', .6); refresh(); return wearNow(view);
    }
    delete tries[place]; tries[place] = id; last = { kind, id }; bounced = false; told = t; b.want?.(kind, id); sfx('tag', .8); refresh(); wearNow(view); if (kind !== 'who' && ++said % 3 === 1) voice('price', false);
  } let said = 0;
  function buy(kind, id, keys) {
    const b = book(), from = b.d.box || 0, e = body.querySelector(`[data-id=${id}]`), others = () => Object.keys(tries).length; if (!b.buy?.(kind, id)) { sfx('shut'); return refresh(); }
    if (kind !== 'skill') delete tries[placeOf(kind, id)]; last = null; busy = kind; bounced = false; clearTimeout(rolling); const quick = calm.matches, mark = quick ? 0 : 560; if (!quick) fly(body.querySelector('.till svg'), e); roll(from, b.d.box, quick ? 0 : 520); setTimeout(() => sfx('buy'), quick ? 0 : 250); if (keys) e?.focus({ preventScroll: true });
    if (quick) refresh(); else { offer(); setTimeout(() => refresh(), mark); } setTimeout(() => { if (cur === 'wear') { again(e, kind === 'skill' ? 'learn' : 'hit'); e?.scrollIntoView({ block: 'nearest', behavior: quick ? 'auto' : 'smooth' }); game()?.buzz?.('medium'); } }, mark); dress(); const v = kind === 'skill' ? 'front' : viewOf(kind, id); stage()?.bought?.(v, kind); if (kind !== 'skill') { if (others()) stage()?.try?.(outfit(), v); else if (!stage()?.bought) wearNow(v); } if (kind !== 'who' && bag++ % 2 === 0) setTimeout(voice, mark + 250, 'bought');      // even if the line about the price tag still hangs there: whoever buys the first thing at once would never hear it
    rolling = setTimeout(() => { busy = 0; refresh(); }, 1500);
  } let bag = 0;
  // six koban leave the money box one after the other, in a bow, and land where the thing is. Only transform and opacity move
  function fly(a, z) {
    if (!a || !z) return; const p = a.getBoundingClientRect(), q = (z.querySelector('.tagline') || z).getBoundingClientRect(), x = p.x + p.width / 2, y = p.y + p.height * .3, X = q.x + q.width / 2, Y = q.y + q.height / 2, up = Math.max(26, Math.abs(X - x) * .22);
    for (let i = 0; i < 6; i++) { const c = document.createElement('i'), side = (i % 3 - 1) * 9; c.className = 'kb flying'; root.append(c); c.animate(Array.from({ length: 9 }, (_, n) => { const t = n / 8, h = 4 * t * (1 - t) * up; return { transform: `translate(${(x + (X - x) * t + side * Math.sin(t * 3.14)).toFixed(1)}px,${(y + (Y - y) * t * t - h).toFixed(1)}px) rotate(${Math.round(t * 400 + i * 50)}deg) scale(${(1.15 - .25 * t).toFixed(2)})`, opacity: n === 8 ? 0 : 1 }; }), { duration: 270, delay: i * 58, fill: 'both', easing: 'linear' }).onfinish = () => c.remove(); }
  }
  function roll(a, z, ms) { const e = body.querySelector('.till b'), t0 = performance.now(), f = () => { const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1; if (!e?.isConnected) return; e.textContent = num(Math.round(a + (z - a) * k * (2 - k))); if (k < 1) requestAnimationFrame(f); }; shown = z; f(); }
  // is there more below?
  const more = () => { const g = body.querySelector('.goods'); if (!g) return; g.classList.toggle('up', g.scrollTop > 3); g.classList.toggle('down', g.scrollTop + g.clientHeight < g.scrollHeight - 3); }; addEventListener('resize', more);
  const quote = k => (JA ? `「${pick(k)}」` : `“${pick(k)}”`);
  // the lines below the shelf: what it is; what he could do instead of paying; how it comes off again
  function tell(id, line) {
    const e = body.querySelector('.tell'); if (!e || !cur) return; if (cur === 'place') { const q = PLACES.find(x => x.id === id); e.innerHTML = `<b>${nameOf(q)}</b><span>${line ? `${line} ` : ''}${book().open('place', id) ? MENU.about[id] : MENU.wait}</span>`; return; }
    const q = id && thing(shelf, id); if (!q) { e.innerHTML = `<span>${MENU.help[shelf] || ''}</span>`; return; } const p = price(shelf, id), h = shelf === 'wear' && p ? book().how('wear', id) : null, deed = h && MENU.deed[h.k]?.(h.have, h.need), off = shelf === 'gear' && !p && outfit()[q.slot] === id && outfit().who === 'ichi';
    if (shelf === 'who') { const [art, what] = CAN[q.art || 'none']; e.innerHTML = `<b>${nameOf(q)}</b><span>${line || `${art ? `<i class="art">${art}</i>` : ''}${what}`}</span><span class="or">${MENU.about[id]}</span>`; return; }
    e.innerHTML = `<b>${nameOf(q)}</b><span>${line || MENU.about[id]}</span>${deed ? `<span class="or">${deed}</span>` : off ? `<span class="or">${MENU.again}</span>` : ''}`;
  }

  // --- the strip on the sheet at the end of a run: money box, what is in it, what came in, what is within reach
  const called = r => { const q = nameOf(thing(r.kind, r.id)); return r.kind === 'who' ? MENU.mate(q) : r.kind === 'wear' ? MENU.outfit(q) : r.kind === 'skill' ? MENU.skilled(q) : q; };
  function strip({ earned, box = 0, reach }) {
    const e = earned || { sum: 0, bonus: 0 }, first = book()?.once?.('first'), say = first ? MENU.first : !reach ? MENU.all : reach.lack ? MENU.reach(called(reach), reach.lack) : MENU.reach0(called(reach));
    return `${WARE.till}<span class="sum"><b>${num(box)}</b>${KB}${e.sum ? `<i>+${num(e.sum - e.bonus)}</i>${e.bonus ? `<i class="ab" title="${nameOf(thing('skill', 'bonus'))}">+${num(e.bonus)}</i>` : ''}` : ''}</span><span class="to${!first && reach && !reach.lack ? ' ripe' : ''}">${say}</span>${ICON.turn}`;
  }

  // --- the places
  const spot = (q, pic) => { const h = book().how('place', q.id), on = book().get('place') === q.id, name = nameOf(q); return `<button data-id="${q.id}" class="spot${h ? ' off' : ''}" aria-pressed="${on}" aria-label="${name}${h ? `, ${MENU.unseen}` : ''}">${pic}<span><b>${name}</b>${h ? `<small>${MENU.unseen}</small>` : `<small class="here">${MENU.here}</small>`}</span></button>`; };
  function choose(id, e) {
    if (!book().open('place', id)) { sfx('shut'); if (!calm.matches) again(e, 'no'); return tell(id, quote('locked')); }
    stage()?.go?.(id); book().set('place', id); sfx('seal'); dress(); for (const b of body.querySelectorAll('[data-id]')) { const on = b === e; b.setAttribute('aria-pressed', on); if (on) again(b, 'hit'); } tell(id);
  }
  // looking at one with the mouse or the arrows: its line appears below, nothing changes yet
  const look = q => { const e = q.target.closest?.('[data-id]'); if (e && cur) tell(e.dataset.id); }, back = () => { if (cur === 'place') tell(book().get('place')); else if (cur === 'wear') refresh(); }; body.addEventListener('focusin', look); body.addEventListener('pointerover', q => { if (q.pointerType === 'mouse') look(q); }); body.addEventListener('pointerleave', back);
  const SEASON = {}; for (const z of PLACES) SEASON[z.season] ??= z.id;
  const draw = {
    wear() {
      const b = book(); b.look?.(); last = null; body.innerHTML = `<div class="front"><h3 class="noren" aria-label="${MENU.wear}">${JA ? [...'お支度処'].map(c => `<i aria-hidden="true"><b>${c}</b></i>`).join('') : `<i></i><i></i><i></i><i></i><b>${MENU.wear}</b>`}</h3><p class="till">${WARE.till}<b></b>${KB}</p></div>
        <div class="shelves" role="tablist" aria-label="${MENU.wear}">${SHELVES.map(k => `<button role="tab" data-shelf="${k}">${MENU.shelf[k]}</button>`).join('')}</div>${b.keeps === false ? `<p class="lost">${MENU.lost}</p>` : ''}<div class="goods" role="tabpanel"></div><p class="tell" aria-live="polite"></p>`; stock();
    },
    // the ring as it is: four places down one side, four up the other, the canal behind them
    place() { const far = PLACES.find(q => q.id === book().get('place'))?.far ? 1 : 0; body.innerHTML = `<div class="shelves halves" role="tablist" aria-label="${MENU.place}">${MENU.half.map((k, i) => `<button role="tab" data-half="${i}" aria-selected="false">${k}</button>`).join('')}</div><div class="half"></div><p class="tell" aria-live="polite"></p>`; draw.half(far); tell(book().get('place')); },
    half(n) { for (const b of body.querySelectorAll('[data-half]')) b.setAttribute('aria-selected', +b.dataset.half === n); body.querySelector('.half').innerHTML = `<div class="ring8"><div class="canal"></div>${PLACES.filter(q => !!q.far === !!n).map((q, i) => spot(q, `<i class="disc">${CUT[q.id]}${SEASON[q.season] === q.id ? stampOf(q.season) : ''}</i>`).replace('<button', `<button style="grid-area:${i < 4 ? i + 1 : 8 - i}/${(i < 4) === JA ? 2 : 1}" `).replace('class="spot', `class="${(i < 4) === JA ? 'r' : 'l'} spot`)).join('')}</div>`; },
    log() {
      const d = book().d, r = book().rec, row = (c, a, v, u = '') => `<div class="${c}"><dt>${a}</dt><dd><b>${v}</b>${u ? `<small>${u}</small>` : ''}</dd></div>`, step = JA ? kanji(Math.max(1, r.high || 1)) : Math.max(1, r.high || 1);
      if (!d.runs && !r.best) { body.innerHTML = `<div class="blank">${CUT.log}<p>${MENU.empty}</p></div>`; return; }
      const max = Math.max(...d.last.map(q => q.m), 1), top = Math.max(...d.last.map(q => q.m)); let hit = false;
      body.innerHTML = `<dl>${row('big', W.best, num(r.best || 0), 'm')}${row('big', W.most, num(r.most || 0), W.piece)}${row('', MENU.top, step)}${row('', MENU.runs, num(d.runs), MENU.times)}${row('', MENU.metres, num(d.metres < 1e5 ? d.metres : Math.floor(d.metres / 1e3)), d.metres < 1e5 ? 'm' : 'km')}${row('', MENU.coins, num(d.coins), W.piece)}${d.plain && (d.plain < r.best || d.last.some(q => q.k)) ? row('', MENU.plain, num(d.plain), 'm') + row('', MENU.till, num(d.box || 0), W.piece) : ''}</dl>
        ${d.metres ? `<p class="road">${MENU.road(d.metres)}</p>` : ''}<div class="two">${d.last.length ? `<div class="last"><h3>${MENU.last}</h3><ol>${d.last.map(q => { const b = !hit && q.m === top; hit ||= b; return `<li${b ? ' class="top"' : ''}><i style="transform:scaleY(${Math.max(.03, q.m / max).toFixed(3)})"></i><span>${num(q.m)}</span>${q.k ? `<em title="${MENU.kit}">技</em>` : ''}</li>`; }).join('')}</ol></div>` : ''}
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
  const near = (l, e, a) => { const p = e.getBoundingClientRect(), flat = a === 'left' || a === 'right', s = a === 'left' || a === 'up' ? -1 : 1; let b = null, m = 1e9; for (const q of l) { if (q === e) continue; const r = q.getBoundingClientRect(), dx = (r.left + r.right - p.left - p.right) / 2, dy = (r.top + r.bottom - p.top - p.bottom) / 2, d = (flat ? dx : dy) * s; if (d < 6) continue; const gap = flat ? Math.max(r.top - p.bottom, p.top - r.bottom) : Math.max(r.left - p.right, p.left - r.right), k = d + (gap > -2 ? 1e4 + gap * 3 : 0) + (flat && (r.top >= p.bottom || r.bottom <= p.top) ? 120 : 0) + Math.abs(flat ? dy : dx) * .3; if (k < m) { m = k; b = q; } } return b; };
  // at the outfitter's the things on the shelf come first, also those that have been scrolled away; sideways he stays in the row, and beyond its end there are only the tabs of the paper
  const walk = (l, e, a) => { const g = cur === 'wear' && e.closest('.goods,.shelves,.foot'), flat = a === 'left' || a === 'right'; if (!g) return near(l, e, a); const p = e.getBoundingClientRect(), row = q => { const r = q.getBoundingClientRect(); return r.top < p.bottom && r.bottom > p.top; }; return near(l.filter(q => g.contains(q) && (!flat || row(q))), e, a) || near(l.filter(q => !g.contains(q) && (!flat || q.closest('.tabs'))), e, a); };
  function move(l, a, start) { root.classList.add('bykey'); const e = document.activeElement; if (!l.includes(e)) { (start || l[0])?.focus({ preventScroll: true }); return true; } const to = walk(l, e, a); if (to) { to.focus({ preventScroll: true }); if (body.contains(to)) to.scrollIntoView({ block: 'nearest' }); } return true; }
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
  const over = () => (cur && upright() ? 68 : 8);      // below the round buttons while the sheet lies open
  const lay = (text, c) => { say.className = `say ${c}`; say.innerHTML = `<span>${cur && JA && upright() ? text.replace('、', '、<br>') : text}</span>`; show(say, true); again(say, 'up'); sw = say.offsetWidth; sh = say.offsetHeight; sx = sy = NaN; if (!say.style.transform) sayAt(innerWidth * .52, innerHeight * .46, innerHeight * .06); };
  const hush = () => { clearTimeout(hs); hint = false; show(say, false); };
  function sayAt(x, y, r) {
    if (say.hidden) return; const f = free(), W1 = innerWidth, g = Math.max(8, r * .28), a = Math.max(8, f.x0 * W1 + 6), b = Math.max(a + sw, Math.min(1, f.x1) * W1 - 6), q = x - r - g - sw, right = x + r + g + sw - b <= Math.max(0, a - q), X = JA ? clamp(right ? x + r + g : q, 8, W1 - sw - 8) : clamp(x - sw / 2, a, b - sw), Y = clamp(JA ? y - sh * .3 : y - r * .5 - g - sh, over(), Math.max(over(), (cur ? f.y1 : 1) * innerHeight - sh - 6)); if (Math.abs(X - sx) + Math.abs(Y - sy) < .4) return; sx = X; sy = Y; say.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; say.classList.toggle('lft', !right);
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
  // the tags say how things stand: on the first hang his clothes and a slip with what is in the money box, on the second is the season of the place where he waits
  function dress() {
    const b = book(); if (!b) return; const id = b.get('wear'), who = b.get('who'), p = PLACES.find(q => q.id === b.get('place')), e = rack.querySelector('.t-place .wood'), t = rack.querySelector('.t-wear .wood'), n = b.d.box || 0; let c = t.querySelector('.cash'); if (!c) { t.insertAdjacentHTML('beforeend', '<span class="cash"></span>'); c = t.lastChild; } c.innerHTML = `${KB}${few(n)}`; show(c, n > 0); t.parentNode.setAttribute('aria-label', `${MENU.wear}, ${MENU.till} ${MENU.coin(n)}`);
    const k = `${who}${id}${p.season}`; if (worn === k) return; worn = k; t.querySelector('svg,.face').outerHTML = who === 'ichi' ? picOf(id) : `<span class="face">${FACE[who]}</span>`; e.querySelector('.when')?.remove(); e.insertAdjacentHTML('beforeend', stampOf(p.season[0]).replace('"seal"', '"when"'));
  }
  const marks = () => { for (const k of ['wear', 'place']) { const e = rack.querySelector(`.t-${k}`), on = [...fresh].some(x => x.startsWith(k)); if (!on) e.querySelector('.seal')?.remove(); else if (!e.querySelector('.seal')) e.insertAdjacentHTML('beforeend', stampOf('新')); } };
  // the first time he could buy something, and later whenever his wish has come within reach: the seal on the tag. No window, no arrow. What there is to say about the money box he says once, when the camera has come down to him
  let first = true, late = 0; function heavy() {
    const b = book(), r = b?.reach?.(), ripe = r && !r.lack; clearTimeout(late); if (ripe && !b.d.told.includes('say:heavy')) fresh.add('wear:heavy'); if (ripe && b.d.wish === `${r.kind}:${r.id}` && glad !== b.d.wish) { glad = b.d.wish; fresh.add('wear:wish'); }
    const word = b?.before && !b.d.told.includes('say:before') ? 'before' : ripe && !b.d.told.includes('say:heavy') ? 'heavy' : ''; if (word) { const f = n => { if (cur || $('.title').hidden) return; if (hint) { if (n) late = setTimeout(f, 3000, n - 1); return; } if (b.once(word)) { if (word === 'before') b.once('heavy'); voice(word); } }; late = setTimeout(f, first ? 6200 : 1800, 4); } first = false;
  } let glad = '';
  return {
    key, free, sayAt, open: (k, keys) => open(k, keys), close, bits, gust(k = 1) { tags.forEach((q, i) => push(q, k * (1 + (i % 3) * .3), i * 70)); },
    get openNow() { return cur; }, forget() { fresh.clear(); glad = ''; marks(); dress(); }, strip, purse() { dress(); if (cur === 'wear') { if ((last && !price(last.kind, last.id)) || (Object.keys(tries).length && stage()?.tried === false)) undress(); body.querySelector('.till b').textContent = num(book().d.box || 0); refresh(); } else if (cur === 'log') draw.log(); }, shop(kind, id, keys) { open('wear', keys, id && { kind, id }); },
    state(s) { area = null; hush(); clearTimeout(late); if (s !== 'title') { loose.textContent = ''; close(true); } else { heavy(); dress(); marks(); } if (s === 'title' && !calm.matches) tags.forEach((q, i) => push(q, i % 2 ? -2.2 : 2.6, 700 + i * 90)); },
    says(k) { if ((cur && (cur !== 'wear' || free().x1 * innerWidth < 130)) || (hint && k === 'hello')) return; const t = pick(k); if (!t) return; clearTimeout(hs); hint = false; lay(t, 'his'); hs = setTimeout(hush, 1300 + t.length * (JA ? 130 : 55)); },
    touchHint(v) { if (!v) { if (hint) hush(); return; } if (hint || cur) return; clearTimeout(hs); hint = true; lay(MENU.touch, 'poke'); },
    news(l = []) { for (const q of l) fresh.add(`${q.kind}:${q.id}`); marks(); return ['wear', 'place'].map(k => { const n = l.filter(q => q.kind === k).map(q => (k === 'wear' ? WEAR : PLACES).find(x => x.id === q.id)).filter(Boolean); return n.length ? `<p>${stampOf('新')}<span>${k === 'wear' ? MENU.newWear : MENU.newPlace}</span><b>${n.map(nameOf).join(JA ? '・' : ', ')}</b></p>` : ''; }).join(''); },
  };
}
