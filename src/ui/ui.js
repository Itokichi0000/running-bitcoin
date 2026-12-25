// DOM overlay: loading, title, HUD (coin + count, exactly like a console runner), pause, game over.
import { bitcoinB } from '../world/signs.js';
const JA = /^ja/i.test(navigator.language || ''); const t = (ja, en) => (JA ? ja : en);
const TOUCH = matchMedia('(pointer: coarse)').matches;

// struck gold coin, drawn once
function coinIcon(px) {
  const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), r = px / 2; x.translate(r, r);
  const disc = (R, a, b, d) => { const g = x.createLinearGradient(-R * .7, -R, R * .7, R); g.addColorStop(0, a); g.addColorStop(.5, b); g.addColorStop(1, d); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill(); };
  disc(r * .98, '#ffe9a6', '#d99a1f', '#7e4a06'); disc(r * .9, '#a86a0c', '#f3c04a', '#fff0b8'); disc(r * .8, '#ffdf82', '#f0b235', '#c67f12');
  const shine = x.createRadialGradient(-r * .3, -r * .4, 0, -r * .3, -r * .4, r); shine.addColorStop(0, 'rgba(255,255,255,.55)'); shine.addColorStop(.5, 'rgba(255,255,255,0)'); x.fillStyle = shine; x.beginPath(); x.arc(0, 0, r * .8, 0, 7); x.fill();
  x.fillStyle = 'rgba(110,60,0,.75)'; bitcoinB(x, r * .035, r * .045, r * .84); x.fillStyle = 'rgba(255,250,215,.95)'; bitcoinB(x, -r * .03, -r * .035, r * .84); x.fillStyle = '#dc9a22'; bitcoinB(x, 0, 0, r * .84); return c;
}
export default function build(ctx) {
  const root = document.getElementById('ui'); root.innerHTML = `
  <div class="hud" hidden><span class="coin"></span><b class="n">0</b><div class="power"><i class="bolt" hidden><u></u></i><i class="wallet" hidden></i></div></div>
  <div class="toast" hidden><b></b><span></span></div>
  <div class="btns" hidden><button class="mute" aria-label="${t('音のオン・オフ', 'Toggle sound')}"></button><button class="pause" aria-label="${t('一時停止', 'Pause')}"></button></div>
  <section class="title" hidden><h1><span>RUNNING</span><span>BITC<em></em>IN</span></h1><p class="tag">${t('列車の屋根を駆け抜けて、₿を積み上げろ。', 'Run the roofs. Stack the sats.').replace('₿', '<svg class="b" viewBox="-46 -68 92 136"><path fill-rule="evenodd" d="M-40-50H8C28-50 38-40 38-26 38-13 30-5 20-2 34 1 43 10 43 24 43 41 30 50 9 50H-40V37H-28V-37H-40ZM-10-36V-8H2C13-8 18-14 18-22 18-31 12-36 2-36ZM-10 6V36H4C16 36 22 30 22 21 22 11 16 6 4 6ZM-18-66H-7V-49H-18ZM2-66H13V-49H2ZM-18 49H-7V66H-18ZM2 49H13V66H2Z"/></svg>')}</p>
    <p class="go">${TOUCH ? t('タップしてスタート', 'Tap to run') : t('<kbd>SPACE</kbd> かクリックでスタート', 'Press <kbd>SPACE</kbd> or click to run')}</p>
    <dl class="keys">${TOUCH ? `<div><dt>← →</dt><dd>${t('レーン移動', 'Change lane')}</dd></div><div><dt>↑</dt><dd>${t('ジャンプ', 'Jump')}</dd></div><div><dt>↓</dt><dd>${t('スライディング', 'Slide')}</dd></div>` : `<div><dt><kbd>←</kbd><kbd>→</kbd></dt><dd>${t('レーン移動', 'Change lane')}</dd></div><div><dt><kbd>↑</kbd></dt><dd>${t('ジャンプ', 'Jump')}</dd></div><div><dt><kbd>↓</kbd></dt><dd>${t('スライディング', 'Slide')}</dd></div>`}</dl></section>
  <section class="over" hidden><h2>${t('清算されました', 'Liquidated')}</h2><div class="stack"><span class="coin"></span><b>0</b></div><p class="stats"></p><p class="go">${TOUCH ? t('タップでもう一度', 'Tap to run again') : t('<kbd>SPACE</kbd> でもう一度', '<kbd>SPACE</kbd> to run again')}</p></section>
  <section class="paused" hidden><h2>${t('一時停止', 'Paused')}</h2><p class="go">${TOUCH ? t('タップで再開', 'Tap to resume') : t('<kbd>ESC</kbd> かクリックで再開', '<kbd>ESC</kbd> or click to resume')}</p></section>
  <section class="load"><div class="mark"></div><div class="bar"><i></i></div><p>${t('街をつくっています', 'Building the city')}</p></section>`;
  const $ = s => root.querySelector(s), show = (e, v) => { if (typeof e === 'string') e = $(e); if (e.hidden === !v) return; e.hidden = !v; };
  for (const e of root.querySelectorAll('.coin')) e.append(coinIcon(160)); $('.mark').append(coinIcon(240)); $('h1 em').append(coinIcon(320));
  const n = $('.hud .n'), hud = $('.hud'), bar = $('.bar i'), toast = $('.toast'); let last = 0, tt = 0;
  window.__progress = p => { bar.style.transform = `scaleX(${p})`; };
  $('.pause').onclick = e => { e.stopPropagation(); ctx.mods.game?.togglePause?.(); }; $('.mute').onclick = e => { e.stopPropagation(); api.mute(ctx.mods.audio?.toggleMute?.()); e.currentTarget.blur(); };
  const pulse = (el, c) => { el.classList.remove('up', 'down'); void el.offsetWidth; el.classList.add(c); };
  const api = {
    onReady() { const l = $('.load'); l.classList.add('done'); setTimeout(() => l.remove(), 900); },
    state(s) { show('.title', s === 'title'); show('.hud', s === 'play' || s === 'over'); show('.over', false); show('.btns', s !== 'over' && !ctx.manual); show('.pause', s === 'play'); hud.classList.toggle('out', s === 'over'); if (s !== 'play') { show('.bolt', false); show('.wallet', false); } },
    coins(v, d) { if (v !== last || d === 0) { n.textContent = last = v; } if (d) pulse(hud, d > 0 ? 'up' : 'down'); },
    power(b, s) { show('.bolt', b > 0); if (b > 0) $('.bolt u').style.transform = `scaleX(${b.toFixed(3)})`; show('.wallet', s); },
    pause(v) { show('.paused', v); }, mute(m) { root.classList.toggle('muted', !!m); },
    toast(a, b) { toast.children[0].textContent = a; toast.children[1].textContent = b; show(toast, true); pulse(toast, 'up'); clearTimeout(tt); tt = setTimeout(() => show(toast, false), 2600); },
    over({ coins, taken, dist, best, newBest }) { $('.over .stack b').textContent = taken; $('.over .stats').innerHTML = `${t('走った距離', 'Distance')} <b>${dist.toLocaleString()} m</b><i></i>${newBest ? `<b class="rec">${t('自己ベスト更新', 'New best')}</b>` : `${t('自己ベスト', 'Best')} <b>${best.toLocaleString()} m</b>`}`; setTimeout(() => ctx.mods.game?.state === 'over' && show('.over', true), 750); },
  };
  return api;
}
