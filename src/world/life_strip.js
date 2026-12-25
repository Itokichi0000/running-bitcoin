// strip(): a ready mixture of life for one side of a chunk, zone by zone. A first dressing for zone builders and a worked example of the calls; take what you like and replace the rest by hand.
//   life.strip(group, { zone, side: -1 | 1, len, x = 13.6 edge of the quay, w = 3 width of the walk, y = 1.6, seed = 1, density = 1, people = 1, boats = 1, skip: ['trees', ..] })
//   zone  'spring' 'matsuri' 'torii' 'mill' 'gorge' 'castle' 'neon'      skip  'trees' 'low' 'people' 'boats' 'cloth' 'animals' 'smoke'
import { makeRng } from '../util.js';
export function strip(life, group, o) {
  const { zone = 'spring', side = 1, len = 60, x = 13.6, w = 3, y = 1.6, seed = 1, density = 1 } = o, d = Math.sign(side) || 1, r = makeRng(seed * 97 + (d > 0 ? 13 : 0)), skip = new Set(o.skip || []);
  // places along the strip: one every `step` metres, `out` metres behind the edge
  const row = (step, out, s = 1, jx = .3, dy = 0) => { const L = [], n = Math.max(1, Math.round(len / step * density)); for (let i = 0; i < n; i++) L.push([d * (x + out + r.range(-jx, jx)), y + dy, -len * (i + r.range(.3, .7)) / n, s]); return L; };
  const trees = (kind, list, q = {}) => skip.has('trees') || life.trees(group, { kind, list, seed: r.int(1, 999), ...q }), low = (kind, list, q = {}) => skip.has('low') || life.trees(group, { kind, list, seed: r.int(1, 999), ...q });
  const walk = (dress, per60, q = {}) => skip.has('people') || life.people(group, { x0: d * (x + .7), x1: d * (x + w), y, z0: 0, z1: -len, count: Math.round(per60 * len / 60 * density * (o.people ?? 1)), dress, seed: r.int(1, 999), walk: .6, wave: .25, ...q });
  const boats = (per60, q = {}) => skip.has('boats') || !(o.boats ?? 1) || life.boats(group, { x: d * (x - 1.6), z0: 0, z1: -len, count: Math.max(1, Math.round(per60 * len / 60 * (o.boats ?? 1))), speed: 0, seed: r.int(1, 999), ...q });
  const cloth = f => skip.has('cloth') || f(), beast = (kind, n, out = .3) => skip.has('animals') || life.animals(group, { kind, seed: r.int(1, 999), list: Array.from({ length: n }, () => [d * (x + out + r() * .4), y, -r() * len]) }), smoke = (n, out, h, kind) => skip.has('smoke') || life.smoke(group, Array.from({ length: n }, (_, i) => [d * (x + out), h, -len * (i + r()) / n, r.range(.8, 1.1)]), { kind });
  switch (zone) {
    case 'spring': trees('sakura', row(15, 1.1)); low('azalea', row(15, .8, .75)); if (r() < .5) trees('willow', row(len, .9)); walk('spring', 14); boats(1.6); beast('cat', 1); skip.has('animals') || (life.ducks(group, { x: d * (x - 2.4), z: -r() * len, count: 4, seed }), life.koi(group, { list: [[d * (x - 2), -r() * len, 1.3, 5]], seed }), life.birds(group, { kind: 'swallow', x: d * 6, y: 5, z: -len / 2, r: 11, count: 5, seed })); smoke(1, 7, 9.5, 'chimney'); break;
    case 'matsuri': trees(d > 0 ? 'pine' : 'willow', row(28, 1.2)); cloth(() => { life.banners(group, { list: row(9, .5, 1, .05), seed }); life.koinobori(group, { list: [[d * (x + 1.4), y, -r() * len, 11, 3]], seed }); }); walk('summer', 22, { wave: .35 }); boats(1.6); beast('sitdog', 1, 1.6); smoke(1, 1.6, y + 2.4, 'kitchen'); skip.has('animals') || life.birds(group, { kind: 'kite', x: d * 14, y: 22, z: -len / 2, r: 15, count: 1, seed }); break;
    case 'torii': trees('cedar', [...row(9, 2.5, 1, 1), ...row(8, 8, 1, 2), ...row(8, 15, 1.05, 3), ...row(9, 24, 1.1, 4)]); low('fern', [...row(3, 1, .8, .6), ...row(3, 3.6, 1, 1.4)]); low('moss', row(6, .7, 1, .4)); low('bush', row(17, 5, 1.2, 1.5)); beast('crow', 1); break;
    case 'mill': trees('bamboo', row(7, 5, 1, 1.4)); low('reed', row(5, .3, .9, .2)); walk('worker', 9, { wave: .15 }); boats(1.6, { kinds: ['goods', 'raft', 'fishing'] }); beast('dog', 1, 1.4); smoke(1, 6, 9, 'chimney'); break;
    case 'gorge': trees('maple', [...row(12, 1.5, 1, .5), ...row(10, 6, 1.2, 1.5)], { hue: r.pick(['mixed', 'red', 'orange', 'mixed']) }); low('susuki', row(4, .7, .9, .3)); low('fern', row(5, 1.6, .9, .6)); skip.has('animals') || (d > 0 && life.birds(group, { kind: 'crane', from: [-32, -8], to: [32, -44], y: 17, count: 5, seed })); break;
    case 'castle': trees('pine', row(17, 1.2), { snow: .8, ropes: 1 }); low('bush', row(17, .8, .8), { snow: .9 }); walk('winter', 13); boats(1, { guests: 'winter' }); beast('loaf', 1); smoke(1, 7, 10, 'chimney'); break;
    case 'neon': trees('willow', row(30, .9, .9)); walk('neon', 26, { wave: .2 }); boats(1, { guests: 'neon', speed: d * .8, kinds: ['ferry', 'goods'] }); beast('cat', 1); smoke(1, 1.4, y + 1.4, 'kitchen'); break;
  }
  return null;
}
