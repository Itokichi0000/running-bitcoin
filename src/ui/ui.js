// DOM overlay: loading, title, HUD (coin + count, exactly like a console runner), pause, game over, trouble messages.
import { bitcoinB } from '../world/signs.js';
import { prepareBody } from '../game/runner_load.js';
const JA = /^ja/i.test(navigator.language || ''); const t = (ja, en) => (JA ? ja : en);
const TOUCH = matchMedia('(pointer: coarse)').matches;
// shown one after the other while the city is built
const TIPS = [t('1ビットコインは1億satoshi。小さく積める。', 'One bitcoin is 100,000,000 sats. Small steps count.'), t('ブロックは、およそ10分にひとつ。', 'A new block arrives about every ten minutes.'), t('発行上限は2,100万枚。', 'There will never be more than 21 million.'), t('鍵を持つ人が、持ち主。', 'Whoever holds the keys owns the coins.'),
  t('稲妻を取ると、コインが寄ってくる。', 'Lightning pulls the coins towards you.'), t('コールドウォレットは、一度だけ身代わりになる。', 'A cold wallet takes one hit for you.'), t('ぶつかるとコインが減る。足りなければ、そこで終わり。', 'Hits cost coins. No coins, no run.'), t('信じるより、検証しよう。', 'Don’t trust, verify.')];
const LAPS = [['NEW BLOCK FOUND', t('ブロックが見つかった', 'The chain grows')], ['DIFFICULTY ADJUSTMENT', t('ここから少し速くなる', 'It gets a little harder')], ['TICK TOCK, NEXT BLOCK', t('止まらない', 'It never stops')], ['PROOF OF WORK', t('走りが証明になる', 'Your run is the proof')], ['HALVING', t('ここからが本番', 'Now it counts')]];

// the two powers: sign in the HUD and name shown when it is picked up
const BOLT = '<svg viewBox="0 0 20 24"><path d="M12.5 0 1.5 13.6h6.4L6 24 18.5 9.4h-7L15 0Z"/></svg>', WALLET = '<svg viewBox="0 0 20 24"><path fill-rule="evenodd" d="M10 0 19 3.4V11c0 6.2-3.7 10.6-9 13C4.7 21.6 1 17.2 1 11V3.4ZM8.7 13 5.9 10.2 4.3 11.8 8.7 16.2 15.7 9.2 14.1 7.6Z"/></svg>';
const num = v => v.toLocaleString('en-US');
// full-screen message for the cases where the game cannot go on; works without any of the rest
export function message(id) {
  const [h, b, btn] = { nogl: [t('この環境では表示できません', 'This browser cannot show the game'), t('WebGL 2 が必要です。最新の Chrome、Edge、Safari、Firefox で、ハードウェアアクセラレーションを有効にして開いてください。', 'It needs WebGL 2. Please use a current Chrome, Edge, Safari or Firefox with hardware acceleration switched on.'), ''],
    lost: [t('描画が中断されました', 'The graphics card took a break'), t('記録は残っています。再読み込みすると続けられます。', 'Your best run is safe. Reload to go on.'), t('再読み込み', 'Reload')],
    crash: [t('起動できませんでした', 'The game could not start'), t('再読み込みしても直らないときは、ほかのブラウザでお試しください。', 'If reloading does not help, please try another browser.'), t('再読み込み', 'Reload')] }[id];
  document.querySelector('.msg')?.remove(); const e = document.createElement('section'); e.className = 'msg'; e.setAttribute('role', 'alert'); e.innerHTML = `<h2>${h}</h2><p>${b}</p>${btn ? `<button>${btn}</button>` : ''}`; e.querySelector('button')?.addEventListener('click', () => location.reload()); document.getElementById('ui').append(e);
}

// struck gold coin, drawn once
function coinIcon(px) {
  const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), r = px / 2; x.translate(r, r);
  const disc = (R, a, b, d) => { const g = x.createLinearGradient(-R * .7, -R, R * .7, R); g.addColorStop(0, a); g.addColorStop(.5, b); g.addColorStop(1, d); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill(); };
  disc(r * .98, '#ffe9a6', '#d99a1f', '#7e4a06'); disc(r * .9, '#a86a0c', '#f3c04a', '#fff0b8'); disc(r * .8, '#ffdf82', '#f0b235', '#c67f12');
  const shine = x.createRadialGradient(-r * .3, -r * .4, 0, -r * .3, -r * .4, r); shine.addColorStop(0, 'rgba(255,255,255,.55)'); shine.addColorStop(.5, 'rgba(255,255,255,0)'); x.fillStyle = shine; x.beginPath(); x.arc(0, 0, r * .8, 0, 7); x.fill();
  x.fillStyle = 'rgba(110,60,0,.75)'; bitcoinB(x, r * .035, r * .045, r * .84); x.fillStyle = 'rgba(255,250,215,.95)'; bitcoinB(x, -r * .03, -r * .035, r * .84); x.fillStyle = '#dc9a22'; bitcoinB(x, 0, 0, r * .84); return c;
}
export default function build(ctx) {
  prepareBody(ctx.quality.name);      // first module of the boot: the hero is modelled in a worker from now on
  const root = document.getElementById('ui'); root.innerHTML = `
  <div class="hud" hidden><span class="coin"></span><b class="n">0</b><svg class="warn" viewBox="0 0 24 22"><path fill-rule="evenodd" d="M12 0 24 22H0ZM10.8 7.5V14.5H13.2V7.5ZM10.8 16.4V18.8H13.2V16.4Z"/></svg><u class="loss"></u><u class="gain"></u><div class="power"><div class="wallet" hidden><b>${t('コールドウォレット', 'Cold wallet')}</b>${WALLET}</div><div class="bolt" hidden><b>${t('稲妻', 'Lightning')}</b>${BOLT}<i><u></u></i></div></div></div>
  <div class="toast" hidden role="status"><b></b><span></span></div>
  <div class="hint" hidden></div>
  <div class="btns" hidden><button class="mute" aria-label="${t('音のオン・オフ', 'Toggle sound')}"></button><button class="pause" aria-label="${t('一時停止', 'Pause')}"></button></div>
  <section class="title" hidden><h1><span>RUNNING</span><span>BITC<em></em>IN</span></h1><p class="tag">${t('列車の屋根を駆け抜けて、₿を積み上げろ。', 'Run the roofs. Stack the sats.').replace('₿', '<svg class="b" viewBox="-46 -68 92 136"><path fill-rule="evenodd" d="M-40-50H8C28-50 38-40 38-26 38-13 30-5 20-2 34 1 43 10 43 24 43 41 30 50 9 50H-40V37H-28V-37H-40ZM-10-36V-8H2C13-8 18-14 18-22 18-31 12-36 2-36ZM-10 6V36H4C16 36 22 30 22 21 22 11 16 6 4 6ZM-18-66H-7V-49H-18ZM2-66H13V-49H2ZM-18 49H-7V66H-18ZM2 49H13V66H2Z"/></svg>')}</p>
    <p class="go">${TOUCH ? t('タップしてスタート', 'Tap to run') : t('<kbd>SPACE</kbd> かクリックでスタート', 'Press <kbd>SPACE</kbd> or click to run')}</p>
    <dl class="keys">${TOUCH ? `<div><dd>${t('スワイプ', 'Swipe')}</dd></div><div><dt>← →</dt><dd>${t('レーン移動', 'Change lane')}</dd></div><div><dt>↑</dt><dd>${t('ジャンプ', 'Jump')}</dd></div><div><dt>↓</dt><dd>${t('スライディング', 'Slide')}</dd></div>` : `<div><dt><kbd>←</kbd><kbd>→</kbd></dt><dd>${t('レーン移動', 'Change lane')}</dd></div><div><dt><kbd>↑</kbd></dt><dd>${t('ジャンプ', 'Jump')}</dd></div><div><dt><kbd>↓</kbd></dt><dd>${t('スライディング', 'Slide')}</dd></div>`}</dl></section>
  <section class="over" hidden><h2>${t('ランはここまで', 'End of the run')}</h2><div class="stack"><span class="coin"></span><b>0</b></div><p class="got"></p><p class="stats"></p><p class="why"></p><p class="go">${TOUCH ? t('タップでもう一度', 'Tap to run again') : t('<kbd>SPACE</kbd> でもう一度', '<kbd>SPACE</kbd> to run again')}</p></section>
  <section class="paused" hidden><h2>${t('一時停止', 'Paused')}</h2><p class="go">${TOUCH ? t('タップで再開', 'Tap to resume') : t('<kbd>ESC</kbd> かクリックで再開', '<kbd>ESC</kbd> or click to resume')}</p>${TOUCH ? '' : `<dl class="keys"><div><dt><kbd>R</kbd></dt><dd>${t('最初から', 'Start again')}</dd></div><div><dt><kbd>M</kbd></dt><dd>${t('音のオン・オフ', 'Sound on or off')}</dd></div></dl>`}</section>
  <section class="load"><div class="mark"></div><div class="bar"><i></i></div><p>${t('街をつくっています', 'Building the city')}</p><p class="tip"></p></section>`;
  const $ = s => root.querySelector(s), show = (e, v) => { if (typeof e === 'string') e = $(e); if (e.hidden === !v) return; e.hidden = !v; };
  for (const e of root.querySelectorAll('.coin')) e.append(coinIcon(160)); $('.mark').append(coinIcon(240)); $('h1 em').append(coinIcon(320));
  const n = $('.hud .n'), hud = $('.hud'), bar = $('.bar i'), toast = $('.toast'); let last = 0, tt = 0;
  // the bar runs on the compositor: it is told where the coming step ends and how long it will take, and keeps moving while the main thread is busy
  window.__progress = (p, name, ms = 250) => { bar.style.transitionDuration = `${Math.round(Math.min(ms, 6000))}ms`; bar.style.transform = `scaleX(${p})`; };
  const tip = $('.tip'); let tipI = Math.floor(Math.random() * TIPS.length); const nextTip = () => { tip.textContent = TIPS[tipI++ % TIPS.length]; tip.classList.remove('in'); void tip.offsetWidth; tip.classList.add('in'); }; nextTip(); const tips = setInterval(nextTip, 3200);
  const HINT = TOUCH ? { jump: ['↑', t('上にスワイプでジャンプ', 'Swipe up to jump')], gap: ['↑', t('上にスワイプで、すきまを跳びこえる', 'Swipe up to jump the gap')], slide: ['↓', t('下にスワイプでスライディング', 'Swipe down to slide')], left: ['←', t('左にスワイプで左のレーンへ', 'Swipe left to change lane')], right: ['→', t('右にスワイプで右のレーンへ', 'Swipe right to change lane')] }
    : { jump: ['↑', t('ジャンプ', 'Jump over it')], gap: ['↑', t('すきまを跳びこえる', 'Jump the gap')], slide: ['↓', t('スライディング', 'Slide under it')], left: ['←', t('左のレーンへ', 'Go to the left lane')], right: ['→', t('右のレーンへ', 'Go to the right lane')] };
  $('.pause').onclick = e => { e.stopPropagation(); ctx.mods.game?.togglePause?.(); e.currentTarget.blur(); }; $('.mute').onclick = e => { e.stopPropagation(); api.mute(ctx.mods.audio?.toggleMute?.()); e.currentTarget.blur(); };
  const pulse = (el, c) => { el.classList.remove('up', 'down'); void el.offsetWidth; el.classList.add(c); };
  let ht = 0; const api = {
    onReady() { const l = $('.load'); clearInterval(tips); l.classList.add('done'); setTimeout(() => l.remove(), 900); },
    state(s) { show('.title', s === 'title'); show('.hud', s === 'play' || s === 'over'); show('.over', false); show('.btns', s !== 'over' && !ctx.manual); show('.pause', s === 'play'); root.classList.toggle('playing', s === 'play'); show('.hint', false); hud.classList.toggle('out', s === 'over'); if (s !== 'play') { show('.bolt', false); show('.wallet', false); } hud.classList.remove('danger'); show(toast, false); },
    // d: +1 picked up, -1 lost (then `lost` = how many), 0 set
    coins(v, d, lost) { if (lost) { const l = $('.loss'); l.textContent = `−${lost}`; pulse(l, 'up'); } if (v !== last || d === 0) { last = v; n.textContent = num(v); } if (d) pulse(hud, d > 0 ? 'up' : 'down'); },
    // a hair's breadth: what it was worth, beside the counter
    near(v) { const g = $('.gain'); g.textContent = `${t('ギリギリ', 'Close')} +${v}`; pulse(g, 'up'); },
    // `got`: this one was picked up just now, its name is shown for a moment
    power(b, s, got) { if (got) { const p = $('.power'); p.classList.remove('new-bolt', 'new-shield'); void p.offsetWidth; p.classList.add(`new-${got}`); } show('.bolt', b > 0); if (b > 0) $('.bolt i u').style.transform = `scaleX(${b.toFixed(3)})`; show('.wallet', s); },
    danger(v) { hud.classList.toggle('danger', v); },
    pause(v) { show('.paused', v); }, mute(m) { root.classList.toggle('muted', !!m); },
    toast(a, b, c = '') { toast.className = `toast ${c}`; toast.children[0].textContent = a; toast.children[1].textContent = b; show(toast, true); pulse(toast, 'up'); clearTimeout(tt); tt = setTimeout(() => show(toast, false), c === 'rule' ? 4200 : c ? 1700 : 2600); },
    lap(n) { const [a, b] = LAPS[(n - 1) % LAPS.length]; api.toast(a, `${t(`${n + 1}周目`, `Lap ${n + 1}`)}  ·  ${b}`); },
    // metres of a full kilometre, 'best' (he has just passed his record), 'cost' (the first hit ever)
    mark(k) { if (k === 'cost') api.toast('', t('ぶつかるとコインが減る。足りなければ、そこで終わり。', 'Hits cost coins. No coins, no run.'), 'rule'); else if (k === 'best') api.toast('', t('自己ベスト更新', 'New best'), 'small'); else api.toast(`${num(k)} m`, '', 'small'); },
    // k: which one (quiet at first), 'now' (the moment has come: it lights up), 'done' (he has done it: a tick, then it goes), null
    hint(k) { const e = $('.hint'); clearTimeout(ht); if (k === 'now') { e.classList.add('now'); return; } if (k === 'done') { if (e.hidden) return; e.classList.add('done'); e.querySelector('kbd').textContent = '✓'; ht = setTimeout(() => show(e, false), 420); return; } show(e, !!k); if (k) { e.classList.remove('now', 'done'); e.innerHTML = `<span><kbd>${HINT[k][0]}</kbd>${HINT[k][1]}</span>`; pulse(e, 'up'); } },
    // `price` = what the last hit would have cost, `had` = what was left
    over({ taken, dist, best, newBest, most, newMost, price, had }) {
      const rec = s => `<b class="rec">${s}</b>`; $('.over .stack b').textContent = num(taken); $('.over .got').innerHTML = `${t('集めたコイン', 'Coins collected')}${newMost ? `<i></i>${rec(t('最多記録', 'Most ever'))}` : most > taken ? `<i></i>${t('最多', 'Most')} <b>${num(most)}</b>` : ''}`;
      $('.over .stats').innerHTML = `${t('走った距離', 'Distance')} <b>${num(dist)} m</b><i></i>${newBest ? rec(t('自己ベスト更新', 'New best')) : `${t('自己ベスト', 'Best')} <b>${num(best)} m</b>`}`;
      $('.over .why').textContent = price ? t(`ぶつかると${num(price)}枚かかるところ、残りは${num(had)}枚でした。`, `The hit cost ${num(price)} coins, you had ${num(had)}.`) : ''; setTimeout(() => ctx.mods.game?.state === 'over' && show('.over', true), 380);
    },
  };
  return api;
}
