// ---------------------------------------------------------------------------
// What the player has set for himself (設定): how loud, how strong, which language. No drawing, no THREE, no DOM: works in node too. Kept in localStorage under 'hikyaku-set' (JSON); without storage it holds until the page is closed.
// The choice of the picture (画質) is older and lives in gfx/quality.js.
//   SET            the values as they are now, read only: { music, sfx, amb: 0..10, vibrate: bool, shake: bool, swipe: 0|1|2, lang: 'auto'|'ja'|'en' }
//   set(k, v)      changes one, keeps it and tells everybody. Returns the value that counts now
//   on(f)          f(k, v) after every change; called by audio.js, game.js, input.js, the panel. Returns a function that ends it
//   gain(k)        loudness as a factor for the mixer: 8 is the mix as it was made (1.0), 10 a little more, 0 silence
//   defaults()     everything back as delivered (not the language)
//   ja()           does he read Japanese? his choice, else the language of the browser. Read once by text.js and main.js: a change needs a reload
// ---------------------------------------------------------------------------
const KEY = 'hikyaku-set', DEF = { music: 8, sfx: 8, amb: 8, vibrate: true, shake: true, swipe: 1, lang: 'auto' }, vol = v => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(10, Math.max(0, Math.round(+v))) : null);
const OK = { music: vol, sfx: vol, amb: vol, vibrate: v => (typeof v === 'boolean' ? v : null), shake: v => (typeof v === 'boolean' ? v : null), swipe: v => ([0, 1, 2].includes(v) ? v : null), lang: v => (['auto', 'ja', 'en'].includes(v) ? v : null) };
const store = () => { try { return globalThis.localStorage; } catch { return null; } }, ears = new Set();
export const SET = { ...DEF };
export function load() { let o = {}; try { o = JSON.parse(store()?.getItem(KEY) || '{}') || {}; } catch {} for (const k in DEF) SET[k] = OK[k](o[k]) ?? DEF[k]; return SET; }
export function set(k, v) { if (!OK[k]) return undefined; const w = OK[k](v); if (w === null || w === SET[k]) return SET[k]; SET[k] = w; try { store()?.setItem(KEY, JSON.stringify(SET)); } catch {} for (const f of ears) f(k, w); return w; }
export const on = f => { ears.add(f); return () => ears.delete(f); }, gain = k => Math.pow(SET[k] / DEF[k], 1.6), defaults = () => { for (const k in DEF) if (k !== 'lang') set(k, DEF[k]); };
export const ja = () => (SET.lang === 'auto' ? /^ja/i.test(globalThis.navigator?.language || '') : SET.lang === 'ja');
load();
