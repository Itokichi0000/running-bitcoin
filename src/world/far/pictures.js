// Boards and cloth of the far places. Only the page paints (the worker gets the table of where everything lies: signTable in ../signs.js)
import { registerSign, bitcoinB } from '../signs.js';

const board = (name, text, w, h, { font = 'Fude', col = '#fff', size = .8, vertical = false } = {}) => registerSign(name, w, h, c => { c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; const T = [...text]; if (vertical) { const s = Math.min(w * .92, h / T.length * .96); c.font = `${s}px ${font}`; T.forEach((t, i) => c.fillText(t, w / 2, h * (i + .5) / T.length + s * .04)); } else { const s = Math.min(h * size, w / T.length * .98); c.font = `${s}px ${font}`; T.forEach((t, i) => c.fillText(t, w * (i + .5) / T.length, h / 2 + s * .04)); } });
board('far-ryugu', '龍宮', 256, 140);
registerSign('far-sail', 256, 256, (c, w) => { c.strokeStyle = c.fillStyle = '#b3261a'; c.lineWidth = 15; c.beginPath(); c.arc(w / 2, w / 2, w * .44, 0, 7); c.stroke(); bitcoinB(c, w / 2 - 2, w / 2, w * .50, .20); });
