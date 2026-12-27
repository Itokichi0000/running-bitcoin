// ---------------------------------------------------------------------------
// The shop (支度): what there is for koban. Pure data, no rules (those are in book.js), no THREE, no DOM.
//   Everything here is bought once and is his for good. Nothing by chance, nothing that runs out, nothing for real money.
//   The clothes (装束) stand in book.js WEAR, with a `price` of their own; here are the things he carries (持ち物) and what he can learn (技).
// All prices were set with simulated players: a normal one meets something new about every second run at first, every fourth later on (tests/shop.test.mjs). To make the shop dearer or cheaper as a whole multiply all of them: nothing else depends on them
// ---------------------------------------------------------------------------

// one place on him, one thing in it. A thing always wins over the same place of the clothes, so that every mixture is allowed. A thing never changes a hit box, a speed or a coin
export const SLOTS = ['head', 'box', 'side', 'neck', 'feet'];
// view: from where he is shown while it is tried on. Order of the shelf = price
export const GOODS = [
  { id: 'kasa', slot: 'box', price: 450, view: 'back', ja: '番傘', en: 'Paper umbrella' },
  { id: 'yukigutsu', slot: 'feet', price: 550, view: 'front', ja: '雪沓', en: 'Snow boots' },
  { id: 'hanagasa', slot: 'head', price: 650, view: 'back', ja: '花笠', en: 'Flower hat' },
  { id: 'kazaguruma', slot: 'box', price: 750, view: 'back', ja: '風車', en: 'Pinwheels' },
  { id: 'furin', slot: 'side', price: 850, view: 'back', ja: '風鈴', en: 'Wind bell' },
  { id: 'chochin', slot: 'side', price: 1000, view: 'back', ja: '提灯', en: 'Paper lantern' },
  { id: 'geta', slot: 'feet', price: 1100, view: 'front', ja: '高下駄', en: 'High geta' },
  { id: 'karakusa', slot: 'box', price: 1300, view: 'back', ja: '唐草の包み', en: 'Cloth bundle' },
  { id: 'hyottoko', slot: 'head', price: 1500, view: 'back', ja: 'ひょっとこ', en: 'Hyottoko mask' },
  { id: 'koi', slot: 'neck', price: 2000, view: 'back', ja: '鯉の襟巻', en: 'Carp scarf' },
  { id: 'bonsai', slot: 'box', price: 2500, view: 'back', ja: '盆栽', en: 'Bonsai' },
];

// what he can learn, three steps each: price[level - 1], and v[level - 1] = how much of it
export const SKILLS = [
  { id: 'purse', price: [500, 1200, 2800], v: [5, 10, 15], ja: '路銀', en: 'Travel money' },              // koban in his hand when he sets out (they count neither for the record nor for the box)
  { id: 'drum', price: [600, 1200, 2400], v: [1, 2, 3], ja: '長鳴り', en: 'Long roll' },                  // seconds more for the thunder drum
  { id: 'charm', price: [650, 1400, 3200], v: [300, 600, 900], ja: '門出のお守り', en: 'Parting charm' }, // a charm from the first step, as far as this (metres)
  { id: 'oil', price: [700, 1600, 3600], v: [5, 10, 15], ja: '油差し', en: 'Oil can' },                   // a hit costs less (percent)
  { id: 'bonus', price: [600, 1500, 3200], v: [20, 40, 60], ja: '算盤', en: 'Abacus' },                   // more koban for the box (percent): does nothing in the run
  { id: 'spare', price: [900, 2200, 5000], v: [0, 10, 20], ja: 'もうひと巻き', en: 'One more turn' },     // once per run, when a hit cannot be paid: he goes on, with so many koban
];

// What player.js runs with. PLAIN = the player whose difficulty was approved: whoever has learnt nothing, or has switched everything off, runs with exactly this object (a run "without skills" is recognised by it)
export const PLAIN = Object.freeze({ purse: 0, drum: 6.5, charm: 0, oil: 1, spare: -1 });
const val = (id, lv) => { const n = Math.min(3, Math.max(0, Math.floor(+lv || 0))); return n ? SKILLS.find(s => s.id === id).v[n - 1] : null; };
// lv: { purse: 0..3, drum: .., .. } -> the kit. 算盤 is not in it: a run with it alone is a plain one
export function kitOf(lv = {}) {
  const p = val('purse', lv.purse), d = val('drum', lv.drum), c = val('charm', lv.charm), o = val('oil', lv.oil), s = val('spare', lv.spare);
  if (p === null && d === null && c === null && o === null && s === null) return PLAIN;
  return Object.freeze({ purse: p ?? 0, drum: PLAIN.drum + (d ?? 0), charm: c ?? 0, oil: 1 - (o ?? 0) / 100, spare: s ?? -1 });
}
export const bonusOf = lv => (val('bonus', lv) ?? 0) / 100;
