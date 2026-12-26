// ---------------------------------------------------------------------------
// The screen: loading, title, what counts during the run, pause, end of the run, trouble messages. Words: text.js, drawings: art.js, looks: style.css.
//   Three materials: paper = what is read (title slip, name of the place, result), black lacquer = what counts (purse, difficulty, hints, buttons), the vermilion seal = season and "now".
//   Where words may stand during the run: the season, the difficulty and the name of the place hang in one column at the left edge; what happens to the coins and the drum stands beside and under the purse; a slip of paper (say) has the sky, one at a time; hints lie at the bottom.
// Called by game.js:  state('title'|'play'|'over') zone(ZONES[i], quiet) coins(v, d, lost) near(v) power(bolt 0..1, shield, got) danger(on) step(n, kind) lap(n) mark('best'|'cost') hint(which|'now'|'done'|null) pause(on) over({...})
// The choice of the picture (画質) sits in the pause panel and, behind a button at the top right, on the title. A choice is only marked at first: switching means loading everything again (ctx.setQuality)
// Called by main.js:  message(id), window.__progress(p, name, ms), onReady();  by audio.js: mute(on)
// ---------------------------------------------------------------------------
import { prepareBody } from '../game/runner_load.js';
import { koban, seal, ring, paper, keepsake, ICON, THING, RING_START } from './art.js';
import { JA, TOUCH, TITLE, SUB, TITLE_EN, SUB_EN, W, NEW, TIPS, HINT, TROUBLE, num, kanji, lap as lapText } from './text.js';

// full-screen message for the cases where the game cannot go on; works without any of the rest
export function message(id) {
  const [h, b, btn] = TROUBLE[id]; document.querySelector('.msg')?.remove(); const e = document.createElement('section'); e.className = 'msg'; e.setAttribute('role', 'alert');
  e.innerHTML = `<div class="sheet"><h2>${h}</h2><p>${b}</p>${btn ? `<button class="act">${btn}</button>` : ''}</div>`; e.querySelector('button')?.addEventListener('click', () => location.reload()); document.getElementById('ui').append(e);
}

const KEYS = TOUCH ? `<div class="how"><dt>${W.swipe}</dt></div><div><dt><kbd>←</kbd><kbd>→</kbd></dt><dd>${W.lane}</dd></div><div><dt><kbd>↑</kbd></dt><dd>${W.jump}</dd></div><div><dt><kbd>↓</kbd></dt><dd>${W.slide}</dd></div>`
  : `<div><dt><kbd>←</kbd><kbd>→</kbd></dt><dd>${W.lane}</dd></div><div><dt><kbd>↑</kbd></dt><dd>${W.jump}</dd></div><div><dt><kbd>↓</kbd></dt><dd>${W.slide}</dd></div>`;
const LOOK = `<div class="look"><p id="lk"><span>${W.look}</span><em></em></p><div class="opts" role="radiogroup" aria-labelledby="lk"></div><button class="switch" hidden>${W.switch}</button></div>`;
const HTML = `
  <div class="hud" hidden>
    <div class="where" aria-hidden="true"><div class="season"></div><div class="level"><small>${W.level}</small><b></b></div><div class="place"><p></p></div></div>
    <div class="have"><div class="purse"><span class="koban"></span><b class="n">0</b><span class="low" title="${W.low}">${ICON.key}</span></div><u class="loss"></u><u class="gain"></u><u class="warn">${W.low}</u>
    <div class="power"><div class="bolt" hidden>${ICON.drum}<b>${W.drum}</b><i><u></u></i></div><div class="charm" hidden>${ICON.charm}<b>${W.charm}</b></div></div></div>
  </div>
  <div class="toast" hidden role="status"></div>
  <div class="hint" hidden></div>
  <div class="btns" hidden><button class="pict" aria-label="${W.look}" title="${W.look}" hidden>${ICON.look}</button><button class="mute" aria-label="${W.sound}">${ICON.sound}</button><button class="full" aria-label="${W.full}" hidden>${ICON.full}</button><button class="pause" aria-label="${W.pause}">${ICON.pause}</button></div>
  <section class="title" hidden>
    <div class="slip"><h1 lang="ja" aria-label="${JA ? TITLE : TITLE_EN}">${TITLE}</h1><p lang="ja">${SUB}</p><span class="mark"></span></div>
    <div class="start">${JA ? '' : `<p class="en"><b>${TITLE_EN}</b><span>${SUB_EN}</span></p>`}<p class="who">${W.who}</p><button class="go">${W.go}</button><dl class="keys">${KEYS}</dl></div>
  </section>
  <section class="over" hidden><div class="sheet"><h2>${W.over}</h2><div class="rows">
    <dl><div class="d"><dt>${W.dist}</dt><dd></dd></div><div class="l"><dt>${W.level}</dt><dd></dd></div><div class="c"><dt>${W.coins}</dt><dd></dd></div><div class="r"><dt></dt><dd></dd></div></dl><p class="why"></p><p class="next">${W.next}</p>
    <button class="act">${ICON.key}<span>${W.again}</span>${TOUCH ? '' : `<kbd>${W.space}</kbd>`}</button><button class="pic">${ICON.pic}<span></span></button></div><span class="mark"></span></div></section>
  <section class="paused" hidden><div class="sheet"><h2>${W.paused}</h2><div class="rows"><button class="act resume"><span>${W.resume}</span>${TOUCH ? '' : '<kbd>Esc</kbd>'}</button><button class="again"><span>${W.restart}</span>${TOUCH ? '' : '<kbd>R</kbd>'}</button><button class="mute"><span>${W.sound}</span><em></em>${TOUCH ? '' : '<kbd>M</kbd>'}</button><button class="full" hidden><span>${W.full}</span><em></em>${TOUCH ? '' : '<kbd>F</kbd>'}</button></div></div></section>
  <section class="setup" hidden><div class="sheet" role="dialog" aria-label="${W.look}"><div class="rows"><button class="shut"><span>${W.close}</span>${TOUCH ? '' : '<kbd>Esc</kbd>'}</button></div></div></section>
  <section class="load"><div class="ring" role="progressbar" aria-label="${W.loading}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="veil"><i class="a"><u></u></i><i class="b"><u></u></i></div><p class="name" lang="ja">${TITLE}</p></div><p>${W.loading}</p><p class="tip"></p></section>`;

export default function build(ctx) {
  prepareBody(ctx.quality.name);      // first module of the boot: the hero is modelled in a worker from now on
  const root = document.getElementById('ui'); root.innerHTML = HTML; root.classList.toggle('ja', JA); root.style.setProperty('--paper', `url(${paper()})`);
  const $ = s => root.querySelector(s), all = s => root.querySelectorAll(s), show = (e, v) => { if (typeof e === 'string') e = $(e); if (e.hidden === !v) return; e.hidden = !v; };
  const n = $('.hud .n'), hud = $('.hud'), toast = $('.toast'), season = $('.season'), place = $('.place'), stick = $('.bolt i u'), level = $('.level'), game = () => ctx.mods.game; let last = 0, tt = 0, pt = 0, ht = 0, inked = '';
  $('.koban').append(koban(180)); level.lastChild.textContent = JA ? kanji(1) : 1; root.append($('.load'));
  { const r = $('.ring'); r.prepend(ring(Math.min(900, Math.round(r.getBoundingClientRect().width * Math.min(2, devicePixelRatio || 1)) || 480))); $('.veil').style.transform = `rotate(${RING_START}deg)`; }
  // The stroke is painted already; two half discs in the colour of the lacquer turn away from it, so the circle closes with the progress. They run on the compositor: each step says where it ends and
  // how long it will take, and the brush keeps moving while the main thread is busy.
  const A = $('.veil .a u'), B = $('.veil .b u'); let at = 0;
  window.__progress = (p, name, ms = 250) => { p = Math.max(at, Math.min(1, p)); ms = Math.min(ms, 6000); const d = p - at || 1, m = Math.max(0, Math.min(1, (.5 - at) / d)); for (const [e, q, t, w] of [[A, Math.min(p, .5), ms * m, 0], [B, Math.max(p - .5, 0), ms * (1 - m), ms * m]]) { e.style.transition = `transform ${Math.round(t)}ms linear ${Math.round(w)}ms`; e.style.transform = `rotate(${q * 360 + (q >= .5 ? 2 : 0)}deg)`; } if (p >= 1) { const v = $('.veil'); if (v) { v.style.transition = `opacity 0s ${Math.round(ms)}ms`; v.style.opacity = 0; } } at = p; if (name && !/^(ui|audio|fonts)$/.test(name)) $('.load')?.classList.add('inked'); $('.ring')?.setAttribute('aria-valuenow', Math.round(p * 100)); };
  const tip = $('.tip'); let tipI = Math.floor(Math.random() * TIPS.length), told = false; const nextTip = () => { tip.textContent = told ? TIPS[tipI++ % TIPS.length] : W.who; told = true; again(tip, 'in'); }, tips = setInterval(nextTip, 4600);
  function again(e, c) { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }      // starts a CSS animation from the beginning
  const pulse = (e, c) => { e.classList.remove('up', 'down'); again(e, c); }; nextTip();
  // the seals are cut when the fonts are there: at the first look at them
  const seals = {}, stamp = (text, px, s) => (seals[text] ??= seal(text, px, s));

  // --- buttons. Whoever clicks one does not lose the keyboard of the game to it
  const press = (s, f) => { for (const e of all(s)) e.addEventListener('click', q => { q.stopPropagation(); f(); if (q.detail) e.blur(); }); };
  press('.btns .pause, .resume', () => game()?.togglePause?.()); press('.mute', () => game()?.onInput?.('mute')); press('.paused .again', () => game()?.onInput?.('restart')); press('.title .go, .over .act', () => game()?.onInput?.('go'));
  // the picture of this run: drawn in the frame the game has just drawn, then to the share sheet of the phone or into the downloads. Nothing leaves the machine by itself
  let run = null; const file = b => new File([b], 'karakuri-courier.png', { type: 'image/png' }), host = window.claude?.use ? window.claude : null, canSend = !host && TOUCH && (() => { try { return !!navigator.canShare?.({ files: [file(new Blob(['x']))] }); } catch { return false; } })(), picName = s => { $('.pic span').textContent = s || (canSend ? W.send : W.keep); }; picName();
  // as a page on claude.ai the frame allows no downloads of its own: the host saves the file, and where it cannot there is no button
  let store = null; if (host) { show('.over .pic', false); Promise.resolve().then(() => host.use('downloads')).then(d => { store = d; show('.over .pic', !!d); }, () => {}); }
  press('.over .pic', () => requestAnimationFrame(() => { if (!run) return; let c; try { c = keepsake(document.getElementById('gl'), run); } catch { return; } c.toBlob(b => { if (!b) return; const f = file(b), save = () => { if (host) return store?.save({ filename: f.name, data: b }).catch(e => { if (!/declined|rate_limited/.test(e?.code)) show('.over .pic', false); }); const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 20000); }; if (canSend) navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') save(); }); else save(); }, 'image/png'); }));
  const canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement), full = () => { try { const d = document, e = d.documentElement; (isFull() ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' }))?.catch?.(() => {}); } catch {} };
  const words = () => { root.classList.toggle('isfull', isFull()); const m = root.classList.contains('muted'); $('.paused .mute em').textContent = m ? W.off : W.on; $('.paused .full em').textContent = isFull() ? W.on : W.off; for (const e of all('.mute')) e.setAttribute('aria-pressed', !m); };
  for (const e of all('.full')) show(e, canFull); press('.full', full); for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, words); words();

  // --- the choice of the picture. One little board that hangs in the pause panel or on the sheet of the title, wherever it is asked for
  const board = document.createElement('div'); board.innerHTML = LOOK; const look = board.firstChild, opts = look.querySelector('.opts'), line = look.querySelector('em'), go = look.querySelector('.switch'); let want = '', tock = 0;
  const own = () => (ctx.quality.chosen ? ctx.quality.name : 'auto'), kinds = () => ['auto', ...(ctx.tiers || ['low', 'medium', 'high', 'ultra'])];
  const says = () => { const P = ctx.pipeline, c = document.getElementById('gl'), f = ctx.auto?.fps; if (!P) return; const a = `${Math.round(P.w)}×${Math.round(P.h)}`, b = `${c.width}×${c.height}`; line.textContent = [W.tier[ctx.quality.name], a === b ? a : `${a} → ${b}`, f ? `${f} fps` : ''].filter(Boolean).join(' · '); };
  const mark = k => { want = k; for (const e of opts.children) { const on = e.dataset.k === k; e.setAttribute('aria-checked', on); e.tabIndex = on ? 0 : -1; } show(go, k !== own()); };
  const hang = (rows, top) => { if (ctx.tiers && !ctx.tiers.length) return; if (!opts.children.length) { opts.innerHTML = kinds().map(k => `<button role="radio" data-k="${k}">${k === 'auto' ? W.auto : W.tier[k]}</button>`).join(''); for (const e of opts.children) e.addEventListener('click', q => { q.stopPropagation(); mark(e.dataset.k); }); } if (top) rows.prepend(look); else rows.append(look); mark(own()); says(); clearInterval(tock); tock = setInterval(says, 500); };
  // arrows go from choice to choice here and must not reach the game, where any of them would end the pause
  look.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code]; if (!d) return; e.preventDefault(); e.stopPropagation(); const n = opts.children.length, i = [...opts.children].findIndex(x => x.dataset.k === want), x = opts.children[(i + d + n) % n]; mark(x.dataset.k); x.focus(); });
  go.addEventListener('click', e => { e.stopPropagation(); go.disabled = true; go.textContent = W.wait; requestAnimationFrame(() => setTimeout(() => ctx.setQuality?.(want), 30)); setTimeout(() => { go.disabled = false; go.textContent = W.switch; }, 9000); });      // still here after nine seconds: the frame around us does not let the page load itself again
  const setup = v => { show('.setup', v); if (!v) { clearInterval(tock); $('.btns .pict').focus({ preventScroll: true }); document.activeElement.blur(); return; } hang($('.setup .rows'), true); opts.querySelector('[aria-checked=true]')?.focus({ preventScroll: true }); };
  press('.btns .pict', () => setup($('.setup').hidden)); press('.setup .shut', () => setup(false)); $('.setup').addEventListener('click', e => { if (e.target === e.currentTarget) setup(false); });
  addEventListener('keydown', e => { if ($('.setup').hidden || e.code === 'Tab' || (/^Arrow/.test(e.code) && look.contains(e.target)) || ((e.code === 'Enter' || e.code === 'Space') && e.target.closest?.('button'))) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.code === 'Escape') setup(false); }, true);      // while the sheet lies on the title, no key starts the run

  // --- slips of paper: one at a time. Rank: 3 what a hit costs (only once in his life), 2 a new step, 1 a year, 0 his record. A higher one takes the place of a lower one at once, everybody else waits until the slip on the screen has been read.
  // Whoever was cut off before half of his time comes again; what has waited for more than LATE is not news any more
  const LATE = 6000, MS = { step: 2400, small: 2000, rule: 4800, half: 4800, lap: 3600 }, queue = []; let cur = null;
  const lay = m => { cur = m; m.at = performance.now(); toast.className = `toast ${m.c}`; toast.innerHTML = m.html; show(toast, true); again(toast, 'up'); clearTimeout(tt); tt = setTimeout(lift, MS[m.c]); };
  const lift = () => { cur = null; show(toast, false); const t = performance.now(); while (queue.length) { const m = queue.shift(); if (t - m.due < LATE) return lay(m); } }, hush = () => { queue.length = 0; clearTimeout(tt); cur = null; show(toast, false); };
  const say = (rank, c, html) => { const t = performance.now(), m = { rank, c, html, due: t, at: 0 }; if (cur && cur.rank >= rank) { queue.push(m); queue.sort((a, b) => b.rank - a.rank || a.due - b.due); return; } if (cur && t - cur.at < MS[cur.c] / 2) queue.unshift({ ...cur, due: t }); lay(m); };
  const two = (a, b) => `${a ? `<b>${a}</b>` : ''}<span>${b}</span>`;

  const api = {
    full: canFull ? full : null,
    onReady() { const l = $('.load'); clearInterval(tips); window.__progress(1, '', 200); l.classList.add('done'); setTimeout(() => l.remove(), 1000); },
    state(s) {
      if (s === 'title') { const m = $('.slip .mark'); if (!m.firstChild) m.append(stamp('壱', 150, 3)); }
      show('.title', s === 'title'); show(hud, s === 'play' || s === 'over'); show('.over', false); show('.btns', s !== 'over' && !ctx.manual); show('.btns .pause', s === 'play'); show('.btns .pict', s === 'title' && !(ctx.tiers && !ctx.tiers.length)); if (s !== 'title') show('.setup', false); root.classList.toggle('playing', s === 'play'); show('.hint', false); hud.classList.toggle('out', s === 'over');
      if (s !== 'play') { show('.bolt', false); show('.charm', false); } hud.classList.remove('danger'); hush();
    },
    // z = entry of ZONES: the season is stamped anew when it changes, the name of the place unrolls for a few seconds. quiet = just be right (stills)
    zone(z, quiet) {
      if (inked !== z.season) { inked = z.season; season.replaceChildren(stamp(z.season, 200, z.s0 / 7)); season.style.setProperty('--turn', `${((z.s0 * 7) % 5) - 2}deg`); again(season, quiet ? 'set' : 'stamp'); }
      clearTimeout(pt); place.classList.remove('open'); if (quiet) return; place.firstChild.innerHTML = `<b lang="ja">${z.ja}</b>${JA ? '' : `<span>${z.en}</span>`}`; void place.offsetWidth; place.classList.add('open'); pt = setTimeout(() => place.classList.remove('open'), 4600);
    },
    // d: +1 picked up, -1 lost (then `lost` = how many), 0 set
    coins(v, d, lost) { if (lost) { const l = $('.loss'); l.textContent = `−${lost}`; $('.gain').classList.remove('up'); pulse(l, 'up'); } if (v !== last || d === 0) { last = v; n.textContent = num(v); } if (d) pulse(hud, d > 0 ? 'up' : 'down'); },
    // a hair's breadth: what it was worth, beside the purse
    near(v) { const g = $('.gain'); $('.loss').classList.remove('up'); g.textContent = `${W.near} +${v}`; pulse(g, 'up'); },
    // b = what is left of the drum, 0..1: a stick of incense that burns down. `got`: picked up just now, its name is shown for a moment
    power(b, s, got) { show('.bolt', b > 0); if (b > 0) stick.style.transform = `translateX(${((b - 1) * 100).toFixed(1)}%)`; show('.charm', s); if (got) again($(got === 'bolt' ? '.bolt' : '.charm'), 'new'); },
    danger(v) { hud.classList.toggle('danger', v); if (v) pulse($('.warn'), 'up'); },
    pause(v) { if (v) hang($('.paused .rows')); else clearInterval(tock); show('.paused', v); root.classList.toggle('resting', v); }, mute(m) { root.classList.toggle('muted', !!m); words(); },
    // n = the difficulty from now on (tuning.js STEPS). kind: what comes with it, null: only faster, undefined: just be right (start of a run, stills). The new number is struck into the tag like a stamp and glows as long as the slip hangs in the sky
    step(n, kind) {
      level.lastChild.textContent = JA ? kanji(n) : n; if (kind === undefined) { level.classList.remove('new'); return; } again(level, 'new'); const q = NEW[kind], k = W.levelN(n);
      say(2, 'step', q ? `${THING[kind]}<div><small>${k}</small><b>${q[0]}</b></div><p><i>${[...q[1]].map(a => `<kbd>${a}</kbd>`).join('')}</i><span>${q[2]}</span></p>` : `<div><b>${k}</b></div><p><span>${W.faster}</span></p>`);
    },
    lap(n) { say(1, n % 4 ? 'lap' : 'half', two(...lapText(n))); },
    // 'best': he has just passed his record, 'cost': the first hit ever
    mark(k) { if (k === 'cost') say(3, 'rule', two('', W.cost)); else say(0, 'small', two('', W.beaten)); },
    // k: which one (quiet at first), 'now' (the moment has come: it lights up), 'done' (he has done it: a tick, then it goes), null
    hint(k) { const e = $('.hint'); clearTimeout(ht); if (k === 'now') { e.classList.add('now'); return; } if (k === 'done') { if (e.hidden) return; e.classList.add('done'); e.querySelector('kbd').textContent = '✓'; ht = setTimeout(() => show(e, false), 420); return; } show(e, !!k); if (k) { e.classList.remove('now', 'done'); e.innerHTML = `<span><kbd>${HINT[k][0]}</kbd>${HINT[k][1]}</span>`; pulse(e, 'up'); } },
    // the end of a run, called when he has sat down. `price` = what the last hit would have cost, `had` = what was left
    over({ taken, dist, best, newBest, most, newMost, price, had, step = 1, newHigh }) {
      const v = (v, u) => `<b>${num(v)}</b>${u ? `<small>${u}</small>` : ''}`; $('.over .d dd').innerHTML = v(dist, 'm'); $('.over .c dd').innerHTML = v(taken, W.piece); $('.over .l dd').innerHTML = `${newHigh ? `<em>${W.top}</em>` : ''}<b>${JA ? kanji(step) : step}</b>`;
      $('.over .d dt').textContent = !JA && newBest ? W.newBest : W.dist; $('.over .c dt').textContent = !JA && newMost ? W.newMost : W.coins;      // the stamp says it in Japanese
      const r = $('.over .r'); r.hidden = newBest && !(most > taken); r.children[0].textContent = newBest ? W.most : W.best; r.children[1].innerHTML = newBest ? v(most, W.piece) : v(best, 'm'); $('.over .why').textContent = price ? W.why(price, had) : '';
      const m = $('.over .mark'), k = newBest ? '最長' : newMost ? '最多' : ''; m.replaceChildren(...(k ? [stamp(k, 160, 8)] : [])); m.title = newBest ? W.newBest : newMost ? W.newMost : ''; run = { dist: num(dist), coins: num(taken), unit: W.piece, level: W.levelN(step), mark: k || inked || '壱', sub: JA ? '' : TITLE_EN }; show('.over', true);
    },
  };
  return api;
}
