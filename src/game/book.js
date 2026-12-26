// ---------------------------------------------------------------------------
// The courier's book (飛脚帳): what the browser remembers between two runs, the coats he can put on and the places he can set out from. No drawing, no THREE, no DOM: works in node too.
//   Kept in localStorage under 'hikyaku-book' (JSON); a browser that forbids storage simply forgets everything when the page is closed. The three oldest records keep their own keys:
//   'hikyaku-best' (metres), 'hikyaku-most' (coins in one run), 'hikyaku-step' (highest step of the difficulty). game.js reads and writes those, and hands them over in `rec`.
// ctx.mods.game.book = one Book for the whole page
//   d                    { runs, metres, coins, seen: [zone ids], last: [{ m, c, n }, ..newest first, at most LAST], wear, place, touched, told: [ids of things whose opening he has been told] }
//   ran({ m, c, n, ids })  a run is over: metres, coins, step, ids of the zones he was in. Returns the things that have just opened: [{ kind: 'wear'|'place', id }]
//   saw(ids)             he has been there, but the run does not count
//   forget()             the book is empty again
//   open(kind, id)       may he use it?        how(kind, id)  null when open, otherwise { k, have, need } for "120 / 300"
//   set(kind, id)        'wear' or 'place': choose it (nothing happens when it is still shut). Returns true when it is the choice now
//   get(kind)            the choice, always something that is open
//   touch()              he has been touched for the first time: the little hint on the title is not needed any more
// ---------------------------------------------------------------------------
import { ZONES } from '../config.js';

// need: { k, n }: coins = all coins of all runs together, runs = finished runs, best = longest run in metres, step = highest step of the difficulty. No need: open from the start
export const WEAR = [
  { id: 'shu', ja: '朱', en: 'Vermilion' },                                          // as he was built: indigo jacket, vermilion scarf, black and gold box
  { id: 'ai', ja: '藍', en: 'Indigo' },
  { id: 'sakura', ja: '桜', en: 'Cherry' },
  { id: 'matsu', ja: '松葉', en: 'Pine', need: { k: 'coins', n: 300 } },
  { id: 'yuki', ja: '雪', en: 'Snow', need: { k: 'best', n: 1000 } },
  { id: 'momiji', ja: '紅葉', en: 'Maple', need: { k: 'runs', n: 10 } },
  { id: 'sumi', ja: '墨金', en: 'Ink & gold', need: { k: 'step', n: 8 } },
  { id: 'denko', ja: '電光', en: 'Lightning', need: { k: 'best', n: 2040 } },
];
// The places of the ring (config.js ZONES) in their order. Three seasons are open from the start, the others as soon as he has been there once. S = where the title comes up there: chosen by eye (light, view, nothing before the camera; the boats drift another 7 m, title.js) and so that the first obstacle is a good 60 m away, in the mill 54
const AT = { spring: 20, matsuri: 566, torii: 727, mill: 868, vault: 970, gorge: 1183, castle: 1730, neon: 1830 }, FREE = ['spring', 'matsuri', 'gorge'];
export const PLACES = ZONES.map(z => ({ id: z.id, ja: z.ja, en: z.en, season: z.season, S: AT[z.id], need: FREE.includes(z.id) ? undefined : { k: 'seen', n: 1 } }));

const KEY = 'hikyaku-book', LAST = 6, LIST = { wear: WEAR, place: PLACES }, int = v => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0);
export class Book {
  // rec: { best, most, high } as game.js has them; store: something like localStorage (tests), undefined: the one of the browser
  constructor(rec = {}, store) {
    this.rec = rec; try { this.store = store === undefined ? globalThis.localStorage : store; } catch { this.store = null; }
    let o = {}; try { o = JSON.parse(this.store?.getItem(KEY) || '{}') || {}; } catch {} const ids = (a, l) => (Array.isArray(a) ? a.filter(x => l.some(q => q.id === x)) : []);
    this.d = { runs: int(o.runs), metres: int(o.metres), coins: int(o.coins), seen: [...new Set(ids(o.seen, PLACES))], last: (Array.isArray(o.last) ? o.last : []).filter(q => q && typeof q === 'object').slice(0, LAST).map(q => ({ m: int(q.m), c: int(q.c), n: Math.max(1, int(q.n)) })),
      wear: ids([o.wear], WEAR)[0] || 'shu', place: ids([o.place], PLACES)[0] || 'spring', touched: !!o.touched, told: Array.isArray(o.told) ? o.told.filter(x => typeof x === 'string').slice(0, 40) : null };
    // somebody who played before there was a book: the longest run says which places he has seen from the first town on, and nothing that is open already is news
    if (!o.runs && rec.best > 0) for (const z of ZONES) if (z.s0 < rec.best) this._see(z.id); if (!this.d.told) this.d.told = this._opened(); for (const kind in LIST) for (const q of LIST[kind]) if (!q.need && !this.d.told.includes(`${kind}:${q.id}`)) this.d.told.push(`${kind}:${q.id}`);
  }
  _see(id) { if (!this.d.seen.includes(id)) this.d.seen.push(id); }
  _opened() { const l = []; for (const kind in LIST) for (const q of LIST[kind]) if (this.open(kind, q.id)) l.push(`${kind}:${q.id}`); return l; }
  _save() { try { this.store?.setItem(KEY, JSON.stringify(this.d)); } catch {} }
  how(kind, id) {
    const q = LIST[kind]?.find(x => x.id === id); if (!q) return { k: '', have: 0, need: 1 }; if (!q.need) return null; const { k, n } = q.need, r = this.rec, d = this.d;
    const have = k === 'coins' ? d.coins : k === 'runs' ? d.runs : k === 'best' ? r.best || 0 : k === 'step' ? r.high || 1 : k === 'seen' ? +d.seen.includes(id) : 0; return have >= n ? null : { k, have, need: n };
  }
  open(kind, id) { return !this.how(kind, id); }
  get(kind) { const id = this.d[kind]; return this.open(kind, id) ? id : LIST[kind][0].id; }
  set(kind, id) { if (!this.open(kind, id)) return false; if (this.d[kind] !== id) { this.d[kind] = id; this._save(); } return true; }
  touch() { if (!this.d.touched) { this.d.touched = true; this._save(); } }
  // places he has come through in a run that was thrown away: he knows them now. That they are open is told after the next run that is finished
  saw(ids) { for (const id of ids) if (PLACES.some(p => p.id === id)) this._see(id); this._save(); }
  // everything he remembers is gone (settings, 記録を消す). Clear the records in `rec` first
  forget() { try { this.store?.removeItem(KEY); } catch {} this.d = new Book(this.rec, null).d; }
  // call it after the records in `rec` are up to date
  ran({ m = 0, c = 0, n = 1, ids = [] }) {
    const d = this.d; d.runs++; d.metres += int(m); d.coins += int(c); d.last.unshift({ m: int(m), c: int(c), n: Math.max(1, int(n)) }); d.last.length = Math.min(d.last.length, LAST); for (const id of ids) if (PLACES.some(p => p.id === id)) this._see(id);
    const news = this._opened().filter(x => !d.told.includes(x)); d.told.push(...news); this._save(); return news.map(x => { const [kind, id] = x.split(':'); return { kind, id }; });
  }
}
