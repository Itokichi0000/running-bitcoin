// ---------------------------------------------------------------------------
// The courier's book (飛脚帳): what the browser remembers between two runs, the money box (銭箱), what he owns and has learnt, the coats he can put on and the places he can set out from. No drawing, no THREE, no DOM: works in node too.
//   Kept in localStorage under 'hikyaku-book' (JSON), the last good text before it under 'hikyaku-book2'. A browser that forbids storage: what belongs to the shop goes into window.name, which lives as long as the tab does (also through the reloads of settings.js and quality.js).
//   The three oldest records keep their own keys: 'hikyaku-best' (metres), 'hikyaku-most' (coins in one run), 'hikyaku-step' (highest step of the difficulty). game.js reads and writes those, and hands them over in `rec`.
//   EVERY change goes through _do(): read the store again, change, save. So two tabs on the same book cannot overwrite each other's purchases. Never write into `d` from outside
// ctx.mods.game.book = one Book for the whole page
//   d                    { runs, metres, coins, seen: [zone ids], last: [{ m, c, n, k: 1 with skills }, ..newest first, at most LAST], wear, place, touched, told: [ids of things whose opening he has been told],
//                          who: id of the courier who runs (goods.js WHO), box: koban in the money box, own: ['wear:mino', 'gear:kasa', ..], on: { head, box, side, neck, feet }, skill: { purse: 0..3, .. }, off: [skills that are switched off, '*': all], plain: longest run without skills, wish: 'kind:id' or '', v }
//   ran({ m, c, n, ids, k })  a run is over: metres, coins, step, ids of the zones he was in, k: with skills. Returns the things that have just opened by a deed: [{ kind: 'wear'|'place', id }]
//   saw(ids, m)          he has been there, but the run does not count. m: metres he ran without skills
//   forget()             the book is empty again, the money box too
//   open(kind, id)       may he use it? kind 'wear' | 'place' | 'gear' (a thing, goods.js) | 'skill' (level 1 or more)
//   how(kind, id)        null when open, otherwise { k, have, need, price } for "120 / 300". k '': only for money (have = what is in the box, need = price)
//   set(kind, id)        'wear', 'place' or 'who' (the courier who runs): choose it (nothing happens when it is still shut). Returns true when it is the choice now
//   get(kind)            the choice, always something that is open
//   touch()              he has been touched for the first time: the little hint on the title is not needed any more
// the shop:
//   pay(c, paid)         c koban of a run go into the box -> { sum, bonus }: what went in, and which part of it 算盤 added. paid: what the same run has brought in before (so that a run paid in pieces brings exactly as much as one paid at once)
//   price(kind, id)      'who' | 'wear' | 'gear' | 'skill': koban for it (skill: for the next level), 0 = his already, null = nothing (more) to buy
//   buy(kind, id)        true: paid and his. Clothes and things are put on, a skill is switched on, a courier takes over (who). Clothes and things are ICHI's: whoever puts something on is ICHI again. false: too little in the box, unknown, his already
//   put(slot, id)        a thing he owns in its place, '' takes it off        on()  { coat, head, box, side, neck, feet }: what runner.dress wants
//   level(id) 0..3       use(id, v)  switch a skill on or off (v left out: the other way round), '*': all of them. uses(id): does it act? uses('*'): the switch for all        kit()  what player.js runs with (goods.js)
//   want(kind, id)       this is what he would like to have (tried on, not bought). want(): nothing
//   reach()              { kind, id, price, lack }: his wish, otherwise the cheapest thing that is not his. lack 0: he can have it now. null: he has everything
//   once(key)            true the first time only, ever: for lines that are said once
//   keeps                false: what he does here is gone when the page is closed        credit  koban that somebody who has played before found in the box at this visit (0: he knows the shop, or has never played), before: whether there are any        look()  read the store again (another tab may have been shopping), returns d
// ---------------------------------------------------------------------------
import { ZONES } from '../config.js';
import { GOODS, SKILLS, SLOTS, WHO, kitOf, bonusOf } from './goods.js';

// need: { k, n }: coins = all coins of all runs together, runs = finished runs, best = longest run in metres, step = highest step of the difficulty: a deed that opens it free of charge. price: koban for whoever does not want to wait for that. Neither: open from the start
// The first eight are colours of the same clothes, the others have a shape of their own (runner_cuts.js) and are shown from behind (view) while they are tried on
export const WEAR = [
  { id: 'shu', ja: '朱', en: 'Vermilion' },                                          // as he was built: indigo jacket, vermilion scarf, black and gold box
  { id: 'ai', ja: '藍', en: 'Indigo' },
  { id: 'sakura', ja: '桜', en: 'Cherry' },
  { id: 'matsu', ja: '松葉', en: 'Pine', price: 240 },                               // no deed: it would open by itself in the second run and spoil the first purchase
  { id: 'yuki', ja: '雪', en: 'Snow', price: 800, need: { k: 'best', n: 1000 } },
  { id: 'momiji', ja: '紅葉', en: 'Maple', price: 800, need: { k: 'runs', n: 10 } },
  { id: 'sumi', ja: '墨金', en: 'Ink & gold', price: 1600, need: { k: 'step', n: 8 } },
  { id: 'denko', ja: '電光', en: 'Lightning', price: 1800, need: { k: 'best', n: 2040 } },
  { id: 'mino', ja: '蓑', en: 'Straw cape', price: 1200, view: 'back' },
  { id: 'shosei', ja: '書生', en: 'Student', price: 2200, view: 'back' },
  { id: 'hikeshi', ja: '火消', en: 'Fire brigade', price: 3200, view: 'back' },
  { id: 'shishi', ja: '獅子舞', en: 'Lion dancer', price: 5500, view: 'back' },
  { id: 'karakuri', ja: '素からくり', en: 'Bare works', price: 9000, view: 'back' },
];
// The places of the ring (config.js ZONES) in their order. Three seasons are open from the start, the others as soon as he has been there once. S = where the title comes up there: chosen by eye (light, view, nothing before the camera; the boats drift another 7 m, title.js) and so that the first obstacle is a good 60 m away, in the mill 54
const AT = { spring: 20, matsuri: 566, torii: 727, mill: 868, vault: 970, gorge: 1183, castle: 1730, neon: 1830, sea: 2078, abyss: 2345, crystal: 2592, moon: 2862, lotus: 3092, forge: 3350, cloud: 3604, stars: 3862 }, FREE = ['spring', 'matsuri', 'gorge'];
export const PLACES = ZONES.map(z => ({ id: z.id, ja: z.ja, en: z.en, season: z.season, S: AT[z.id], far: !!z.far, need: FREE.includes(z.id) ? undefined : { k: 'seen', n: 1 } }));

const KEY = 'hikyaku-book', COPY = KEY + '2', NAME = /;rb-b=([\w-]*)/, PURSE = ['box', 'own', 'on', 'skill', 'off', 'plain', 'wear', 'who', 'v'], V = 3, LAST = 6, FULL = 9999999, GIFT = 2000;      // GIFT: at most so much is in the box of somebody who played before there was a shop: a welcome (three to five things), not the whole shop at once
const LIST = { __proto__: null, who: WHO, wear: WEAR, place: PLACES, gear: GOODS, skill: SKILLS }, find = (kind, id) => LIST[kind]?.find(q => q.id === id), SHOP = ['who', 'wear', 'gear', 'skill'], DEEDS = ['wear', 'place'], CHOICE = [...DEEDS, 'who'];
// what stands in the store may be anything: every field goes through these. Nothing that is written there can make him throw, get below 0 or own what does not exist
const int = (v, top = 1e9) => (v = typeof v === 'number' || typeof v === 'string' ? +v : 0, v > 0 ? Math.min(top, Math.floor(Math.min(v, top))) : 0), arr = v => (Array.isArray(v) ? v : []), obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : null), text = v => typeof v === 'string' && v.length < 40, uniq = a => [...new Set(a)];
const read = t => { try { return obj(JSON.parse(t)); } catch { return null; } }, known = (kind, x) => text(x) && (kind ? !!find(kind, x) : /^\w+:\w+$/.test(x) && !!find(...x.split(':'))), ids = (a, kind) => uniq(arr(a).filter(x => known(kind, x)));
const pack = o => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''), unpack = s => { try { return read(atob(s.replace(/-/g, '+').replace(/_/g, '/'))); } catch { return null; } };
// more: the book was written by a newer version of the game: what we do not know stays as it is
function clean(o, more) {
  const own = uniq(arr(o.own).filter(x => (known('', x) && /^(who|wear|gear):/.test(x)) || (more && text(x)))).slice(0, 120), on = {}, skill = {}, sk = obj(o.skill) || {}, was = obj(o.on) || {}; for (const s of SLOTS) on[s] = GOODS.some(g => g.slot === s && g.id === was[s]) && own.includes(`gear:${was[s]}`) ? was[s] : ''; for (const s of SKILLS) skill[s.id] = int(sk[s.id], 3);
  return { runs: int(o.runs), metres: int(o.metres), coins: int(o.coins), seen: ids(o.seen, 'place'), last: arr(o.last).filter(obj).slice(0, LAST).map(q => ({ m: int(q.m), c: int(q.c), n: Math.max(1, int(q.n)), ...(q.k ? { k: 1 } : {}) })),
    wear: ids([o.wear], 'wear')[0] || 'shu', place: ids([o.place], 'place')[0] || 'spring', who: ids([o.who], 'who')[0] || 'ichi', touched: !!o.touched, told: Array.isArray(o.told) ? uniq(o.told.filter(text)).slice(0, 80) : null,
    box: int(o.box, FULL), own, on, skill, off: uniq(arr(o.off).filter(x => x === '*' || known('skill', x))), plain: int(o.plain), wish: known('', o.wish) ? o.wish : '', v: Math.max(V, int(o.v)) };
}
// who runs, before there is a Book: his model is started as the very first thing of the page (ui.js). The same places as below, only read
export function courier(store, page = store === undefined ? globalThis : null) {
  let o = null; try { o = read((store === undefined ? globalThis.localStorage : store).getItem(KEY)); } catch {} try { const n = unpack(NAME.exec(String(page?.name ?? ''))?.[1] || ''); if (n) o = { ...o, ...n }; } catch {}
  const id = ids([o?.who], 'who')[0]; return id && arr(o.own).includes(`who:${id}`) ? id : 'ichi';
}
export class Book {
  // rec: { best, most, high } as game.js has them. store: something like localStorage, page: whatever has a `name` that outlives a reload (both for tests; undefined: those of the browser)
  constructor(rec = {}, store, page = store === undefined ? globalThis : null) {
    this.rec = rec; try { this.store = store === undefined ? globalThis.localStorage : store; } catch { this.store = null; } this.page = page; this.credit = 0; this.more = null;
    this.last = null; this.heard = false; this.ahead = false; this.can = this._try();      // last: the text in the store as we know it (always a good one), heard: the store has answered once, ahead: what is in `d` could not be saved, it is newer than the store
    let o = null, heal = false; try { const t = this.store?.getItem(KEY) ?? null; this.heard = !!this.store; if ((o = read(t))) this.last = t; else heal = !!(o = read(this.store?.getItem(COPY))); } catch {}
    const n = unpack(NAME.exec(this._name())?.[1] || ''); this.apart = !!n?.apart || (!this.heard && !n); const two = n?.apart && o; if (n) { if (!two) o = { ...o, ...n }; this.ahead = true; } this._take(o || {});      // apart: made without having seen what stands in the store
    // somebody who played before there was a book: the longest run says which places he has seen from the first town on, and nothing that is open already is news
    const d = this.d, old = o?.box === undefined; if (!d.runs && rec.best > 0) for (const z of ZONES) if (z.s0 < rec.best) this._see(z.id);
    // before there was a shop: what he has collected is in the box (once: from now on there is a box), whatever coat was open stays open, and all his records were made without skills
    if (old) { if (this.heard || !this.store) this.credit = d.box = Math.min(GIFT, Math.max(d.coins, int(rec.most))); d.plain = int(rec.best); if (o) d.own = uniq([...d.own, ...WEAR.filter(q => (q.id === 'matsu' ? d.coins >= 300 : q.need && this.open('wear', q.id))).map(q => `wear:${q.id}`)]); }
    if (two) this._join(clean(n)); this._news(); if (n || heal || (old && (o || d.box || d.plain))) this._save();      // heal: it came from the copy, the first text was broken or gone
  }
  // --- the store
  _name(v) { try { if (v === undefined) return String(this.page?.name ?? ''); if (this.page) { const was = this._name(), now = was.replace(NAME, '') + (v ? `;rb-b=${v}` : ''); if (now !== was) this.page.name = now; } } catch {} return ''; }
  _try() { try { this.store.setItem('hikyaku-try', '1'); const v = this.store.getItem('hikyaku-try') === '1'; this.store.removeItem?.('hikyaku-try'); return v; } catch { return false; } }
  _take(o) { const more = int(o.v) > V; this.more = more ? o : null; this.d = clean(o, more); }
  // two purses that knew nothing of each other: the store did not answer when the page was loaded (blocked for a while), he has played without it, and now it is there again with the book of before. Both are his
  _join(q) { const d = this.d; this.apart = false; d.box = Math.min(FULL, d.box + q.box); d.own = uniq([...d.own, ...q.own]); for (const s of SKILLS) d.skill[s.id] = Math.max(d.skill[s.id], q.skill[s.id]); d.plain = Math.max(d.plain, q.plain); }
  // what is in the store now: another tab may have been there since
  look() {
    if (this.ahead && this.heard) return this.d; let t; try { t = this.store ? this.store.getItem(KEY) : undefined; } catch {} if (t === undefined) return this.d; this.heard = true; if (t === this.last) return this.d;
    if (t === null) { this.last = null; this._blank(); return this.d; } const o = read(t); if (o) { const mine = this.d; this.last = t; if (this.ahead && !this.apart) return this.d; this._take({ ...this.d, ...o }); if (this.ahead) this._join(mine); this.apart = false; this._news(); } return this.d;      // gone: somebody has emptied the book in another tab. Half a text: ours is the better one. A field that is missing (an older version of the page wrote it): as we know it
  }
  _do(f) { const r = f(this.look()); if (r !== false && r !== null) this._save(); return r; }      // f returns false: no, null: nothing to change
  _save() {
    const m = this.more, d = this.d, t = JSON.stringify(m ? { ...m, ...d, skill: { ...obj(m.skill), ...Object.fromEntries(SKILLS.map(s => [s.id, Math.max(d.skill[s.id], int(obj(m.skill)?.[s.id], 99))])) } } : d), put = () => { this.store.setItem(KEY, t); if (this.store.getItem(KEY) !== t) throw 0; };
    try { if (!this.heard) throw 0; if (this.last && this.last !== t) try { this.store.setItem(COPY, this.last); } catch {} try { put(); } catch { this.store.removeItem?.(COPY); put(); } this.last = t; this.ahead = this.apart = false; this.can = true; this._name(''); }      // no room for two: the copy makes way
    catch { this.ahead = true; this._name(pack({ ...Object.fromEntries(PURSE.map(k => [k, d[k]])), ...(this.apart ? { apart: 1 } : {}) })); }
  }
  get before() { return this.credit > 0; }
  get keeps() { return this.can && !this.ahead; }
  _blank() { this._take({}); this._news(); }
  // everything he remembers is gone (settings, 記録を消す). Clear the records in `rec` first
  forget() { for (const k of [COPY, KEY]) try { this.store?.removeItem?.(k); } catch {} this._name(''); this.last = null; this.ahead = false; this.credit = 0; this._blank(); }
  // --- what is open
  _see(id) { if (!this.d.seen.includes(id)) this.d.seen.push(id); }
  _opened() { return DEEDS.flatMap(kind => LIST[kind].filter(q => this.open(kind, q.id)).map(q => `${kind}:${q.id}`)); }
  // whatever is open the first time the book is opened is no news, and what is open from the start never is
  _news() { const d = this.d; d.told ??= this._opened(); for (const kind of DEEDS) for (const q of LIST[kind]) if (!q.need && !q.price) this._told(`${kind}:${q.id}`); }
  _told(x) { if (this.d.told.includes(x)) return false; this.d.told.push(x); return true; }
  how(kind, id) {
    const q = find(kind, id), r = this.rec, d = this.d; if (!q) return { k: '', have: 0, need: 1, price: null }; const price = kind === 'skill' ? q.price[0] : q.price ?? null; if (kind === 'skill' ? d.skill[id] : d.own.includes(`${kind}:${id}`) || (!q.need && !price)) return null; if (!q.need) return { k: '', have: d.box, need: price, price };
    const { k, n } = q.need, have = k === 'coins' ? d.coins : k === 'runs' ? d.runs : k === 'best' ? r.best || 0 : k === 'step' ? r.high || 1 : k === 'seen' ? +d.seen.includes(id) : 0; return have >= n ? null : { k, have, need: n, price };
  }
  open(kind, id) { return !this.how(kind, id); }
  get(kind) { const id = this.d[kind]; return this.open(kind, id) ? id : LIST[kind][0].id; }
  set(kind, id) { return CHOICE.includes(kind) && this._do(d => { if (!this.open(kind, id)) return false; if (d[kind] === id && (kind !== 'wear' || d.who === 'ichi')) return null; d[kind] = id; if (kind === 'wear') d.who = 'ichi'; }) !== false; }
  touch() { if (!this.d.touched) this._do(d => { d.touched = true; }); }
  once(key) { return !this.d.told.includes(`say:${key}`) && this._do(() => this._told(`say:${key}`)); }
  // places he has come through in a run that was thrown away: he knows them now. That they are open is told after the next run that is finished
  saw(ids, m = 0) { this._do(d => { const n = d.seen.length, p = d.plain; for (const id of ids) if (find('place', id)) this._see(id); d.plain = Math.max(p, int(m)); if (d.seen.length === n && d.plain === p) return null; }); }
  // call it after the records in `rec` are up to date
  ran({ m = 0, c = 0, n = 1, ids = [], k = false }) {
    let news; this._do(d => { d.runs++; d.metres += int(m); d.coins += int(c); if (!k) d.plain = Math.max(d.plain, int(m)); d.last.unshift({ m: int(m), c: int(c), n: Math.max(1, int(n)), ...(k ? { k: 1 } : {}) }); d.last.length = Math.min(d.last.length, LAST); for (const id of ids) if (find('place', id)) this._see(id); news = this._opened().filter(x => this._told(x)); });
    return news.map(x => { const [kind, id] = x.split(':'); return { kind, id }; });
  }
  // --- the shop
  level(id) { return this.d.skill[id] || 0; }
  pay(c, paid = 0) {
    c = int(c); paid = int(paid); if (!c) return { sum: 0, bonus: 0 }; let r; this._do(d => { const k = this.uses('bonus') ? bonusOf(d.skill.bonus) : 0, was = d.box, bonus = Math.round((paid + c) * k) - Math.round(paid * k); d.box = Math.min(FULL, was + c + bonus); r = { sum: d.box - was, bonus }; }); return r;
  }
  price(kind, id) { const q = SHOP.includes(kind) && find(kind, id); return !q ? null : kind === 'skill' ? q.price[this.level(id)] ?? null : this.open(kind, id) ? 0 : q.price; }
  buy(kind, id) {
    return this._do(d => {
      const p = this.price(kind, id); if (!p || d.box < p) return false; d.box -= p; if (d.wish === `${kind}:${id}`) d.wish = '';
      if (kind === 'skill') { d.skill[id]++; this._act(id); } else { d.own.push(`${kind}:${id}`); d.who = kind === 'who' ? id : 'ichi'; if (kind === 'wear') { d.wear = id; this._told(`wear:${id}`); } else if (kind === 'gear') d.on[find(kind, id).slot] = id; } return true;
    });
  }
  put(slot, id = '') { return this._do(d => { if (!SLOTS.includes(slot) || (id && !(d.own.includes(`gear:${id}`) && find('gear', id)?.slot === slot))) return false; if (d.on[slot] === id && (!id || d.who === 'ichi')) return null; d.on[slot] = id; if (id) d.who = 'ichi'; }) !== false; }
  on() { return { coat: this.get('wear'), ...this.d.on }; }
  // one skill acts from now on. When all of them were switched off at once, the others stay off, one by one
  _act(id) { const d = this.d; if (d.off.includes('*')) d.off = SKILLS.map(s => s.id).filter(s => d.skill[s]); d.off = d.off.filter(s => s !== id); }
  uses(id) { const d = this.d; return !d.off.includes('*') && (id === '*' || (this.level(id) > 0 && !d.off.includes(id))); }
  use(id, v = !this.uses(id)) {
    return this._do(d => {
      if (id !== '*') { if (!this.level(id)) return false; if (v) this._act(id); else if (!d.off.includes(id)) d.off.push(id); return true; }
      d.off = d.off.filter(s => s !== '*'); if (!v) d.off.push('*'); else if (!SKILLS.some(s => this.uses(s.id))) d.off = []; return true;      // the switch for all brings back what was on before. If that was nothing: all
    });
  }
  kit() { return kitOf(Object.fromEntries(SKILLS.map(s => [s.id, this.uses(s.id) ? this.level(s.id) : 0])), this.get('who')); }
  want(kind = '', id = '') { const x = this.price(kind, id) ? `${kind}:${id}` : ''; if ((x || !kind) && x !== this.d.wish) this._do(d => { d.wish = x; }); return !!x; }
  reach() {
    const all = SHOP.flatMap(kind => LIST[kind].map(q => ({ kind, id: q.id, price: this.price(kind, q.id) }))).filter(q => q.price), w = this.d.wish, q = all.find(x => `${x.kind}:${x.id}` === w) || all.reduce((a, b) => (a && a.price <= b.price ? a : b), null); return q && { ...q, lack: Math.max(0, q.price - this.d.box) };
  }
}
