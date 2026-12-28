// ---------------------------------------------------------------------------
// The screen: loading, title, what counts during the run, pause, end of the run, trouble messages. Words: text.js, drawings: art.js, looks: style.css.
//   Three materials: paper = what is read (title slip, name of the place, result), black lacquer = what counts (purse, difficulty, hints, buttons), the vermilion seal = season and "now".
//   Where words may stand during the run: the season, the difficulty and the name of the place hang in one column at the left edge; what happens to the coins and the drum stands beside and under the purse; a slip of paper (say) has the sky, one at a time; hints lie at the bottom.
// Called by game.js:  state('title'|'play'|'over') zone(ZONES[i], quiet) coins(v, d, lost) near(v) power(bolt 0..1, shield, got) art(id, 0..1 how far he is with it, on: it acts right now) did(id, koban) danger(on) step(n, kind) lap(n) mark('best'|'cost'|'rewind') hint(which|'now'|'done'|null) pause(on) over({...})
// The board 設定 (sound, picture, language ..) is board.js: one sheet for the title, the pause and the end panel. While it, the pause or the end panel lies there, `modal` is true and key(a) belongs to it: game.js asks for the gamepad
// The menu of the title (tags, wardrobe, places, picture book, logbook, and what he says when he is touched) is menu.js; its functions key free says sayAt touchHint gust hang on the api of this module, over() takes the things that have just opened as `news`, and `earned`, `box`, `reach` for the strip that leads to the outfitter's (menu.js strip)
// Called by main.js:  message(id), window.__progress(p, name, ms), onReady();  by audio.js: mute(on)
// ---------------------------------------------------------------------------
import { prepareBody } from '../game/runner_load.js';
import { koban, seal, ring, paper, keepsake, ICON, ART, CUT, THING, RING_START } from './art.js';
import { BOARD, hang as hangBoard } from './board.js';
import { RACK, PANEL, hang as hangMenu } from './menu.js';
import { JA, TOUCH, TITLE, SUB, TITLE_EN, W, MENU, CAN, NEW, TIPS, HINT, TROUBLE, num, kanji, lap as lapText } from './text.js';

// full-screen message for the cases where the game cannot go on; works without any of the rest
export function message(id) {
  const [h, b, btn] = TROUBLE[id]; document.querySelector('.msg')?.remove(); const e = document.createElement('section'); e.className = 'msg'; e.setAttribute('role', 'alert');
  e.innerHTML = `<div class="sheet"><h2>${h}</h2><p>${b}</p>${btn ? `<button class="act">${btn}</button>` : ''}</div>`; e.querySelector('button')?.addEventListener('click', () => location.reload()); document.getElementById('ui').append(e);
}

const TICK = '<svg viewBox="0 0 16 22" fill="none" stroke="currentColor" stroke-width="3"><path d="M1.5 11.5 6 16.5 14.5 5"/></svg>';      // drawn: none of the fonts has one
const KEYS = TOUCH ? '' : `<div><dt><kbd>←</kbd><kbd>→</kbd></dt><dd>${W.lane}</dd></div><div><dt><kbd>↑</kbd></dt><dd>${W.jump}</dd></div><div><dt><kbd>↓</kbd></dt><dd>${W.slide}</dd></div>`;
const HTML = `
  <div class="hud" hidden>
    <div class="where" aria-hidden="true"><div class="season"></div><div class="level"><small>${W.level}</small><b></b></div><div class="place"><p></p></div></div>
    <div class="have"><div class="purse"><span class="koban"></span><b class="n">0</b><span class="low" title="${W.low}">${ICON.key}</span></div><u class="loss"></u><u class="gain"></u><u class="warn">${W.low}</u>
    <div class="power"><div class="art" hidden></div><div class="bolt" hidden>${ICON.drum}<b>${W.drum}</b><i><u></u></i></div><div class="charm" hidden>${ICON.charm}<b>${W.charm}</b></div></div></div>
  </div>
  <div class="toast" hidden role="status"></div>
  <div class="hint" hidden></div>
  <div class="btns" hidden><button class="pict" aria-label="${W.set}" title="${W.set}" hidden>${ICON.look}</button><button class="mute" aria-label="${W.sound}">${ICON.sound}</button><button class="full" aria-label="${W.full}" hidden>${ICON.full}</button><button class="pause" aria-label="${W.pause}">${ICON.pause}</button></div>
  <section class="title" hidden>
    <div class="slip"><h1 lang="ja" aria-label="${JA ? TITLE : TITLE_EN}">${TITLE}</h1><p lang="ja">${SUB}</p><span class="mark"></span></div>
    ${RACK}${KEYS && `<dl class="keys">${KEYS}</dl>`}
  </section>${PANEL}
  <section class="over" hidden><div class="sheet"><h2>${W.over}</h2><div class="rows">
    <dl><div class="d"><dt>${W.dist}</dt><dd></dd></div><div class="l"><dt>${W.level}</dt><dd></dd></div><div class="c"><dt>${W.coins}</dt><dd></dd></div><div class="r"><dt></dt><dd></dd></div></dl><div class="way" hidden></div><p class="why"></p><div class="news" hidden></div><p class="next">${W.next}</p><button class="purseline" hidden></button>
    <button class="act">${ICON.key}<span>${W.again}</span>${TOUCH ? '' : `<kbd>${W.space}</kbd>`}</button><div class="quiet"><button class="home"><span>${W.home}</span></button><button class="conf"><span>${W.set}</span></button><button class="pic">${ICON.pic}<span></span></button></div></div><span class="mark"></span></div></section>
  <section class="paused" hidden><div class="sheet"><h2>${W.paused}</h2><div class="rows"><button class="act resume"><span>${W.resume}</span>${TOUCH ? '' : '<kbd>Esc</kbd>'}</button><button class="again"><span>${W.restart}</span>${TOUCH ? '' : '<kbd>R</kbd>'}</button><button class="conf"><span>${W.set}</span></button><button class="home"><span>${W.home}</span></button></div></div></section>
  ${BOARD}
  <section class="load"><div class="ring" role="progressbar" aria-label="${W.loading}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="veil"><i class="a"><u></u></i><i class="b"><u></u></i></div><p class="name" lang="ja">${TITLE}</p></div><p>${W.loading}</p><p class="tip"></p></section>`;

export default function build(ctx) {
  prepareBody(ctx.quality.name, ctx.who);      // first module of the boot: the hero is modelled in a worker from now on
  const root = document.getElementById('ui'); root.innerHTML = HTML; root.classList.toggle('ja', JA); root.style.setProperty('--paper', `url(${paper()})`);
  const $ = s => root.querySelector(s), all = s => root.querySelectorAll(s), show = (e, v) => { if (typeof e === 'string') e = $(e); if (e.hidden === !v) return; e.hidden = !v; };
  const n = $('.hud .n'), hud = $('.hud'), toast = $('.toast'), season = $('.season'), place = $('.place'), stick = $('.bolt i u'), level = $('.level'), game = () => ctx.mods.game; let last = 0, tt = 0, pt = 0, ht = 0, inked = '', skill = '', full1 = null, part1 = -1;
  $('.koban').append(koban(180)); level.lastChild.textContent = JA ? kanji(1) : 1; root.append($('.load'));
  { const r = $('.ring'); r.prepend(ring(Math.min(900, Math.round(r.getBoundingClientRect().width * Math.min(2, devicePixelRatio || 1)) || 480))); $('.veil').style.transform = `rotate(${RING_START}deg)`; }
  // The stroke is painted already; two half discs in the colour of the lacquer turn away from it, so the circle closes with the progress. They run on the compositor: each step says where it ends and
  // how long it will take, and the brush keeps moving while the main thread is busy.
  const A = $('.veil .a u'), B = $('.veil .b u'); let at = 0;
  window.__progress = (p, name, ms = 250) => { p = Math.max(at, Math.min(1, p)); ms = Math.min(ms, 6000); const d = p - at || 1, m = Math.max(0, Math.min(1, (.5 - at) / d)); for (const [e, q, t, w] of [[A, Math.min(p, .5), ms * m, 0], [B, Math.max(p - .5, 0), ms * (1 - m), ms * m]]) { e.style.transition = `transform ${Math.round(t)}ms linear ${Math.round(w)}ms`; e.style.transform = `rotate(${q * 360 + (q >= .5 ? 2 : 0)}deg)`; } if (p >= 1) { const v = $('.veil'); if (v) { v.style.transition = `opacity 0s ${Math.round(ms)}ms`; v.style.opacity = 0; } } at = p; if (name && !/^(ui|audio|fonts)$/.test(name)) $('.load')?.classList.add('inked'); $('.ring')?.setAttribute('aria-valuenow', Math.round(p * 100)); };
  const tip = $('.tip'); let tipI = Math.floor(Math.random() * TIPS.length), told = false; const nextTip = () => { tip.textContent = told ? TIPS[tipI++ % TIPS.length] : W.who; told = true; again(tip, 'in'); }, tips = setInterval(nextTip, 4600);
  // starts a CSS animation from the beginning: the class goes and comes back, and the browser has to look at the styles in between. getAnimations makes it do just that; offsetWidth, which stood here, made it lay out the whole page as well, in the middle of a frame, at every single coin
  function again(e, c) { e.classList.remove(c); e.getAnimations({ subtree: true }); e.classList.add(c); }
  const pulse = (e, c) => { e.classList.remove('up', 'down'); again(e, c); }; nextTip();
  // the seals are cut when the fonts are there: at the first look at them
  const seals = {}, stamp = (text, px, s) => (seals[text] ??= seal(text, px, s));

  // --- buttons. Whoever clicks one does not lose the keyboard of the game to it
  const press = (s, f) => { for (const e of all(s)) e.addEventListener('click', q => { q.stopPropagation(); f(); if (q.detail) e.blur(); }); };
  // a finger presses a button when it lifts, not with the click that follows: WebKit drops that click if anything on the page became visible at the moment of the touch (the key beside the purse, a sign), and gives none at all while a second finger is steering
  let down = null; root.addEventListener('touchstart', q => { const t = q.changedTouches[0], b = q.target.closest?.('button'); down = b ? { b, id: t.identifier, x: t.clientX, y: t.clientY } : null; }, { passive: true }); root.addEventListener('touchcancel', () => { down = null; }, { passive: true });
  root.addEventListener('touchend', q => { const d = down, t = d && [...q.changedTouches].find(t => t.identifier === d.id); if (!t) return; down = null; if (!q.cancelable || !d.b.isConnected || Math.hypot(t.clientX - d.x, t.clientY - d.y) > 14) return; q.preventDefault(); if (!d.b.disabled) d.b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 1, clientX: t.clientX, clientY: t.clientY })); }, { passive: false });
  press('.btns .pause, .resume', () => game()?.togglePause?.()); press('.mute', () => game()?.onInput?.('mute')); press('.paused .again', () => game()?.onInput?.('restart')); press('.over .act', () => game()?.onInput?.('go')); press('.home', () => game()?.menu?.()); press('.conf, .btns .pict', () => board.open());
  const menu = hangMenu(ctx, root, { show, again }), board = hangBoard(ctx, root, { show, before: () => menu.close(), wiped: () => { menu.forget(); show($('.over .purseline'), false); show('.over .next', true); } }), app = window.RBNative;      // app: the page runs inside our own iPhone app (ios/)
  // in the pause the arrows go through the lines of the sheet, any other key goes on running
  const ARROW = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' }; addEventListener('keydown', e => { const a = ARROW[e.code]; if (!a || board.isOpen || $('.paused').hidden || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); e.stopImmediatePropagation(); menu.key(a, $('.paused')); }, true);
  // the picture of this run: drawn in the frame the game has just drawn, then to the share sheet of the phone or into the downloads. Nothing leaves the machine by itself
  let run = null; const file = b => new File([b], 'karakuri-courier.png', { type: 'image/png' }), host = window.claude?.use ? window.claude : null, canSend = !host && TOUCH && (() => { try { return !!navigator.canShare?.({ files: [file(new Blob(['x']))] }); } catch { return false; } })(), picName = s => { $('.pic span').textContent = s || (canSend || app?.share ? W.send : W.keep); }; picName();
  // as a page on claude.ai the frame allows no downloads of its own: the host saves the file, and where it cannot there is no button
  let store = null; if (host) { show('.over .pic', false); Promise.resolve().then(() => host.use('downloads')).then(d => { store = d; show('.over .pic', !!d); }, () => {}); }
  press('.over .pic', () => requestAnimationFrame(() => { if (!run) return; let c; try { ctx.redraw?.(); c = keepsake(document.getElementById('gl'), run); } catch { return; } if (app?.share) return app.share(c.toDataURL('image/png'), 'karakuri-courier.png'); c.toBlob(b => { if (!b) return; const f = file(b), save = () => { if (host) return store?.save({ filename: f.name, data: b }).catch(e => { if (!/declined|rate_limited/.test(e?.code)) show('.over .pic', false); }); const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 20000); }; if (canSend) navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') save(); }); else save(); }, 'image/png'); }));
  const canFull = !app && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement), full = () => { try { const d = document, e = d.documentElement; (isFull() ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' }))?.catch?.(() => {}); } catch {} };
  const words = () => { root.classList.toggle('isfull', isFull()); const m = root.classList.contains('muted'); board.words(); for (const e of all('.mute')) e.setAttribute('aria-pressed', !m); };
  for (const e of all('.full')) show(e, canFull); press('.full', full); for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, words); words();

  // --- slips of paper: one at a time. Rank: 3 what a hit costs (only once in his life), 2 a new step, 1 a year, 0 his record. A higher one takes the place of a lower one at once, everybody else waits until the slip on the screen has been read.
  // Whoever was cut off before half of his time comes again; what has waited for more than LATE is not news any more
  const LATE = 6000, MS = { step: 2400, small: 2000, rule: 4800, half: 4800, lap: 3600 }, queue = []; let cur = null;
  const lay = m => { cur = m; m.at = performance.now(); toast.className = `toast ${m.c}`; toast.innerHTML = m.html; show(toast, true); again(toast, 'up'); clearTimeout(tt); tt = setTimeout(lift, MS[m.c]); };
  const lift = () => { cur = null; show(toast, false); const t = performance.now(); while (queue.length) { const m = queue.shift(); if (t - m.due < LATE) return lay(m); } }, hush = () => { queue.length = 0; clearTimeout(tt); cur = null; show(toast, false); };
  const say = (rank, c, html) => { const t = performance.now(), m = { rank, c, html, due: t, at: 0 }; if (cur && cur.rank >= rank) { queue.push(m); queue.sort((a, b) => b.rank - a.rank || a.due - b.due); return; } if (cur && t - cur.at < MS[cur.c] / 2) queue.unshift({ ...cur, due: t }); lay(m); };
  const two = (a, b) => `${a ? `<b>${a}</b>` : ''}<span>${b}</span>`;

  const api = {
    full: canFull ? full : null, free: menu.free, says: menu.says, sayAt: menu.sayAt, touchHint: menu.touchHint, gust: menu.gust, bits: menu.bits, open: menu.open, purse: menu.purse,      // purse(): another tab has been shopping
   
    get modal() { return board.isOpen || !$('.paused').hidden || !$('.over').hidden; },
    key(a) { if (board.isOpen) return board.key(a); if (!$('.paused').hidden) { if (a !== 'back') return menu.key(a, $('.paused')); game()?.togglePause?.(false); return true; } return $('.over').hidden ? menu.key(a) : menu.key(a, $('.over')); },
    onReady() { const l = $('.load'); clearInterval(tips); window.__progress(1, '', 200); l.classList.add('done'); setTimeout(() => l.remove(), 1000); },
    state(s) {
      if (s === 'title') { const m = $('.slip .mark'); if (!m.firstChild) m.append(stamp('壱', 150, 3)); }
      show('.title', s === 'title'); show(hud, s === 'play' || s === 'over'); show('.over', false); show('.btns', s !== 'over' && !ctx.manual); show('.btns .pause', s === 'play'); show('.btns .pict', s === 'title'); board.close(true); menu.state(s); root.classList.toggle('playing', s === 'play'); show('.hint', false); hud.classList.toggle('out', s === 'over');
      if (s !== 'play') { show('.bolt', false); show('.charm', false); api.art(''); } hud.classList.remove('danger'); hush();
    },
    // z = entry of ZONES: the season is stamped anew when it changes, the name of the place unrolls for a few seconds. quiet = just be right (stills). first: he has never been here, the slip gets a seal
    zone(z, quiet, first) {
      if (inked !== z.season) { inked = z.season; season.replaceChildren(stamp(z.season, 200, z.s0 / 7)); season.style.setProperty('--turn', `${((z.s0 * 7) % 5) - 2}deg`); again(season, quiet ? 'set' : 'stamp'); }
      clearTimeout(pt); place.classList.remove('open'); if (quiet) return; place.firstChild.innerHTML = `<b lang="ja">${z.ja}${first ? '<i></i>' : ''}</b>${JA ? '' : `<span>${z.en}</span>`}`; if (first) place.querySelector('i').append(stamp('初', 120, 5)); place.getAnimations({ subtree: true }); place.classList.add('open'); pt = setTimeout(() => place.classList.remove('open'), 4600);
    },
    // d: +1 picked up, -1 lost (then `lost` = how many), 0 set
    coins(v, d, lost) { if (lost) { const l = $('.loss'); l.textContent = `−${lost}`; $('.gain').classList.remove('up'); pulse(l, 'up'); } if (v !== last || d === 0) { last = v; n.textContent = num(v); } if (d) pulse(hud, d > 0 ? 'up' : 'down'); },
    // a hair's breadth: what it was worth, beside the purse
    near(v) { const g = $('.gain'); $('.loss').classList.remove('up'); g.textContent = `${W.near} +${v}`; pulse(g, 'up'); },
    // b = what is left of the drum, 0..1: a stick of incense that burns down. `got`: picked up just now, its name is shown for a moment
    power(b, s, got) { show('.bolt', b > 0); if (b > 0) stick.style.transform = `translateX(${((b - 1) * 100).toFixed(1)}%)`; show('.charm', s); if (got) again($(got === 'bolt' ? '.bolt' : '.charm'), 'new'); },
    // the art of the courier who runs (goods.js ARTS, text.js CAN): the rim of its sign fills up until he can do it again. The name is shown at the start, and whenever it is ready again
    art(id, k = 1, on = false) {
      const e = $('.power .art'); if (skill !== id) { skill = id; show(e, !!id); if (!id) return; e.innerHTML = `<span class="sign">${ART[id]}</span><b>${CAN[id][0]}</b>`; full1 = null; part1 = -1; } if (!id) return;
      const f = k >= 1; if (f !== full1) { e.classList.toggle('full', f); if (f) again(e, 'new'); full1 = f; } const p = Math.round(k * 50) * 2; if (p !== part1) { part1 = p; e.querySelector('.sign').style.setProperty('--p', p); } e.classList.toggle('acts', on);
    },
    did(id, v) { const g = $('.gain'); $('.loss').classList.remove('up'); g.textContent = `${CAN[id][0]}${v ? ` +${v}` : ''}`; pulse(g, 'up'); },
    danger(v) { hud.classList.toggle('danger', v); if (v) pulse($('.warn'), 'up'); },
    pause(v) { board.close(true); show('.paused', v); root.classList.toggle('resting', v); }, mute(m) { root.classList.toggle('muted', !!m); words(); },
    // n = the difficulty from now on (tuning.js STEPS). kind: what comes with it, null: only faster, undefined: just be right (start of a run, stills). The new number is struck into the tag like a stamp and glows as long as the slip hangs in the sky
    step(n, kind) {
      level.lastChild.textContent = JA ? kanji(n) : n; if (kind === undefined) { level.classList.remove('new'); return; } again(level, 'new'); const q = NEW[kind], k = W.levelN(n);
      say(2, 'step', q ? `${THING[kind]}<div><small>${k}</small><b>${q[0]}</b></div><p><i>${[...q[1]].map(a => `<kbd>${a}</kbd>`).join('')}</i><span>${q[2]}</span></p>` : `<div><b>${k}</b></div><p><span>${W.faster}</span></p>`);
    },
    lap(n) { say(1, n % 4 ? 'lap' : 'half', two(...lapText(n))); },
    // 'best': he has just passed his record, 'cost': the first hit ever, 'rewind': the spring has run down and he has wound himself up again
    mark(k) { if (k === 'cost') say(3, 'rule', two('', W.cost)); else if (k === 'rewind') say(3, 'small', two('', W.rewind)); else say(0, 'small', two('', W.beaten)); },
    // k: which one (quiet at first), 'now' (the moment has come: it lights up), 'done' (he has done it: a tick, then it goes), null
    hint(k) { const e = $('.hint'); clearTimeout(ht); if (k === 'now') { e.classList.add('now'); return; } if (k === 'done') { if (e.hidden) return; e.classList.add('done'); const [a, ...l] = e.querySelectorAll('kbd'); a.innerHTML = TICK; for (const q of l) q.remove(); ht = setTimeout(() => show(e, false), 420); return; } show(e, !!k); if (k) { e.classList.remove('now', 'done'); e.innerHTML = `<span>${[...HINT[k][0]].map(a => `<kbd>${a}</kbd>`).join('')}${HINT[k][1]}</span>`; pulse(e, 'up'); } },
    // the end of a run, called when he has sat down. `price` = what the last hit would have cost, `had` = what was left
    over({ taken, dist, best, newBest, most, newMost, price, had, step = 1, newHigh, news = [], earned, box = 0, reach, kit, way }) {
      const v = (v, u) => `<b>${num(v)}</b>${u ? `<small>${u}</small>` : ''}`; $('.over .d dd').innerHTML = v(dist, 'm'); $('.over .c dd').innerHTML = v(taken, W.piece); $('.over .l dd').innerHTML = `${newHigh ? `<em>${W.top}</em>` : ''}<b>${JA ? kanji(step) : step}</b>`;
      $('.over .d dt').textContent = !JA && newBest ? W.newBest : W.dist; if (kit) $('.over .d dt').insertAdjacentHTML('beforeend', `<em class="kit">${MENU.kit}</em>`); $('.over .c dt').textContent = !JA && newMost ? W.newMost : W.coins;      // the stamp says it in Japanese
      const r = $('.over .r'); r.hidden = newBest && !(most > taken); r.children[0].textContent = newBest ? W.most : W.best; r.children[1].innerHTML = newBest ? v(most, W.piece) : v(best, 'm'); $('.over .why').textContent = price ? W.why(price, had) : '';
      const Y = $('.over .way'); show(Y, !!way); if (way) { Y.innerHTML = `<i>${CUT[way.from]}</i><p>${W.ahead(way.to, way.left)}${way.seen ? '' : `<em>${W.never}</em>`}<u><s style="--k:${way.k.toFixed(3)}"></s></u></p><i class="${way.seen ? '' : 'off'}">${CUT[way.to.id]}</i>`; }
      const N = $('.over .news'); N.innerHTML = menu.news(news); show(N, news.length > 0); if (news.length) ctx.mods.audio?.sfx?.('news');
      const S = $('.over .purseline'), shop = !!earned; show(S, shop); show('.over .next', !shop); if (shop) { S.innerHTML = menu.strip({ earned, box, reach }); S.onclick = q => { q.stopPropagation(); game()?.menu?.(); menu.shop(reach?.kind, reach?.id, !q.detail); }; const b = S.querySelector('.sum b'), from = Math.max(0, box - earned.sum), t0 = performance.now() + 500, f = () => { const k = Math.max(0, Math.min(1, (performance.now() - t0) / 600)); if (!b.isConnected) return; b.textContent = num(Math.round(from + (box - from) * k * (2 - k))); if (k < 1) requestAnimationFrame(f); }; if (earned.sum && !matchMedia('(prefers-reduced-motion: reduce)').matches) f(); }
      const m = $('.over .mark'), k = newBest ? '最長' : newMost ? '最多' : ''; m.replaceChildren(...(k ? [stamp(k, 160, 8)] : [])); m.title = newBest ? W.newBest : newMost ? W.newMost : ''; run = { dist: num(dist), coins: num(taken), unit: W.piece, level: W.levelN(step) + (kit ? (JA ? '・技' : `, ${MENU.kit.toLowerCase()}`) : ''), mark: k || inked || '壱', sub: JA ? '' : TITLE_EN }; show('.over', true);
    },
  };
  return api;
}
