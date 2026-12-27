// Which parts of the one mesh are on. Pure arithmetic on lists of triangles: no THREE, no DOM, works in node.
//   An outfit is { coat, head, box, side, neck, feet }: a coat of book.js WEAR and one thing (goods.js) or '' for every place. What is not known is '' (the coat: 'shu')
//   outfitOf(o)               a complete and valid outfit out of anything
//   wears(o)                  Set of the names of the parts he has on
//   compose(body, o, out)     body as buildHero returns it -> { index, near, far }: numbers of triangles of the model and, behind them, of its outline for the shadow map. out: array to write into (runner.js: the one index buffer there is)
//   longest(body)             triangles of the longest outfit there can be, model and outline together: so long is that buffer
// Rules: the coat takes parts away and brings its own (runner_cuts.js CUTS). A thing wins over the same place of the coat: `head` and `feet` of its row are the parts that then go, the hat of every day comes back
import { SLOTS } from './goods.js';
import { THINGS } from './runner_parts.js';
import { CUTS } from './runner_cuts.js';
import { LOOKS } from './runner_wear.js';

const own = (o, k) => Object.hasOwn(o, k), EXTRA = new Set([...Object.values(CUTS), ...Object.values(THINGS)].flatMap(q => q.on).filter(p => p.includes('.')));      // parts of the shop have a dot in their name, those of the body have none
export function outfitOf(o = {}) { const r = { coat: own(LOOKS, o.coat) ? o.coat : 'shu' }; for (const s of SLOTS) r[s] = own(THINGS, o[s]) && THINGS[o[s]].slot === s ? o[s] : ''; return r; }
const swap = (set, off, on) => { for (const p of off || []) set.delete(p); for (const p of on || []) set.add(p); };
export function wears(o, base) { o = outfitOf(o); const c = CUTS[o.coat], set = new Set(base); if (c) swap(set, c.off, c.on); for (const s of SLOTS) if (o[s]) swap(set, [...(c?.[s] || []), ...THINGS[o[s]].off], THINGS[o[s]].on); return set; }
const baseOf = body => (body.base ||= Object.keys(body.parts).filter(p => !EXTRA.has(p))), count = (list, set) => { let n = 0; for (const p of set) for (const r of list[p] || []) n += r[1]; return n; };
export function compose(body, o, out) {
  const set = wears(o, baseOf(body)), src = body.index; out ||= new src.constructor((count(body.parts, set) + count(body.shade, set)) * 3); let n = 0;
  // in the order in which he was built: what is on in both outfits keeps its place among the others
  const put = list => { const runs = []; for (const p of set) if (list[p]) runs.push(...list[p]); runs.sort((a, b) => a[0] - b[0]); const from = n; for (let i = 0; i < runs.length;) { const a = runs[i][0]; let b = a; for (; i < runs.length && runs[i][0] === b; i++) b += runs[i][1]; out.set(src.subarray(a * 3, b * 3), n * 3); n += b - a; } return n - from; };
  const near = put(body.parts), far = put(body.shade); return { index: out, near, far };
}
export function longest(body) {
  const base = baseOf(body), coats = ['shu', ...Object.keys(CUTS)], of = s => ['', ...Object.keys(THINGS).filter(t => THINGS[t].slot === s)]; let most = 0;
  const go = (o, i) => { if (i < SLOTS.length) { for (const t of of(SLOTS[i])) go({ ...o, [SLOTS[i]]: t }, i + 1); return; } const set = wears(o, base); most = Math.max(most, count(body.parts, set) + count(body.shade, set)); }; for (const coat of coats) go({ coat }, 0); return most;
}
