// Every word on the screen, Japanese and English side by side. Japanese browsers get Japanese, all others plain English, unless he has chosen one himself (settings.js). Tone: a person who tells you what you need, nothing more.
// The things in the world (signs, boards) are always Japanese and live with their builders, not here. After a new character: python3 tools/fonts.py
import { ja } from '../game/settings.js';
import { ARTS } from '../game/goods.js';
export const JA = ja();
export const TOUCH = matchMedia('(pointer: coarse)').matches;
const t = (ja, en) => (JA ? ja : en);
export const num = v => v.toLocaleString('en-US');
// 0..99999 as it is written in vertical text: 2 -> 二, 14 -> 十四, 2000 -> 二千, 10000 -> 一万
export function kanji(v) { const D = '〇一二三四五六七八九'; if (v < 10) return D[v]; let s = ''; for (const [n, c] of [[10000, '万'], [1000, '千'], [100, '百'], [10, '十']]) { const q = Math.floor(v / n); if (q) { s += (q > 1 || n === 10000 ? kanji(q) : '') + c; v -= q * n; } } return s + (v ? D[v] : ''); }

export const TITLE = 'からくり飛脚', SUB = 'ビットコイン運河', TITLE_EN = 'Karakuri Courier', SUB_EN = 'The Bitcoin Canal';
export const W = {
  loading: t('ゼンマイを巻いています', 'Winding the spring'),
  go: t('走り出す', 'Run'), home: t('はじめの画面へ', 'Title screen'), set: t('設定', 'Settings'),
  swipe: t('スワイプで動く', 'Swipe'), lane: t('舟を移る', 'Change boat'), jump: t('跳ぶ', 'Jump'), slide: t('すべる', 'Slide'),
  // the story in three breaths: on the title and first of all while the world is built; its last line is on the sheet at the end
  who: t('からくり人形の「壱」。だれが作ったのかは、だれも知らない。背中の箱を、次の水門まで。', 'Ichi is a clockwork doll. Nobody knows who built him. He carries the box to the next water gate.'), next: t('箱は、次の飛脚が引き継ぐ。', 'The next courier takes over the box.'),
  over: t('ゼンマイ切れ', 'His spring ran down'), again: t('もう一度巻く', 'Wind him up again'), dist: t('走った距離', 'Distance'), coins: t('集めた小判', 'Coins collected'), best: t('これまでの最長', 'Longest run'), most: t('これまでの最多', 'Most coins'), piece: t('枚', ''),
  // how far it would have been to the next place, on the sheet at the end
  ahead: (z, m) => t(`「${z.ja}」まで、あと<b>${num(m)}</b> m`, `<b>${num(m)}</b> m to ${z.en}`), never: t('まだ見ぬ舞台', 'Never seen'), first: t('初', 'new'),
  keep: t('画像を保存', 'Save a picture'), send: t('画像を送る', 'Share a picture'),
  newBest: t('最長記録', 'Longest run so far'), newMost: t('最多記録', 'Most coins so far'), space: t('スペース', 'Space'),
  why: (price, had) => t(`ぶつかると小判を${num(price)}枚落とすところ、${had ? `手元には${num(had)}枚しかなかった` : '手元に一枚もなかった'}。`, `That hit cost ${num(price)} coins and you had ${had ? num(had) : 'none'}.`),
  paused: t('ひと休み', 'Taking a break'), resume: t('続きを走る', 'Run on'), restart: t('はじめから', 'Start again'), sound: t('音', 'Sound'), full: t('全画面', 'Full screen'), pause: t('一時停止', 'Pause'), on: t('入', 'On'), off: t('切', 'Off'),
  low: t('ゼンマイが残り少ない', 'His spring is running low'), near: t('紙一重', 'Close call'), drum: t('稲妻太鼓', 'Thunder drum'), charm: t('鍵のお守り', 'Key charm'),
  cost: t('ぶつかると小判を落とす。足りなければ、ゼンマイが切れる。', 'A hit costs coins. If you cannot pay, his spring runs down.'), beaten: t('最長記録を更新', 'Longest run so far'), rewind: t('もうひと巻き', 'One more turn'),
  // the choice of the picture (quality.js): low mobile medium high ultra; a phone has fewer of them
  look: t('画質', 'Picture'), auto: t('自動', 'Auto'), tier: TOUCH ? { low: t('軽い', 'Light'), mobile: t('標準', 'Standard'), medium: t('高', 'High'), high: t('最高', 'Best'), ultra: t('最高', 'Best') } : { low: t('軽い', 'Light'), mobile: t('軽い', 'Light'), medium: t('標準', 'Standard'), high: t('高', 'High'), ultra: t('最高', 'Best') },
  switch: t('読み込み直して切りかえる', 'Reload and switch'), close: t('とじる', 'Close'), wait: t('読み込んでいます', 'Loading'),
  // the steps of the difficulty (game/tuning.js STEPS): on the tag under the season, in the announcement, on the sheet at the end
  level: t('難易度', 'Level'), levelN: v => t(`難易度${kanji(v)}`, `Level ${v}`), top: t('自己最高', 'highest yet'), faster: t('さらに速くなる', 'Faster still'),
};
// What comes with a step of the difficulty: its name, the keys, what to do. He reads it while he runs: a name and a verb, no more
export const NEW = {
  stack: [t('高い積み荷', 'Tall stack'), '←→', t('左右によける', 'Too high to jump')], roll: [t('転がる樽', 'Rolling barrel'), '↑', t('跳びこえる', 'Jump over it')],
  row: [t('横一列', 'All in a row'), '↑↓', t('跳ぶか、すべる', 'Jump or slide')], top: [t('大独楽', 'Spinning top'), '←→', t('左右によける', 'Get out of its way')],
  kasa: [t('からかさ', 'Paper umbrella'), '←→', t('開く前によける', 'Dodge before it opens')],
};
// Shown one after the other while the world is built, after W.who
export const TIPS = [
  t('舟は一そうがひとつのブロック。どれも鎖で前の舟につながっている。', 'Every boat is a block, chained to the one before it.'),
  t('箱の中身は、いま刻まれたばかりのブロック。', 'In the box: a block that was cut a moment ago.'),
  t('1ビットコインは1億に分けられる。いちばん小さい単位が1サトシ。', 'One bitcoin splits into 100,000,000 parts. The smallest is called a satoshi.'),
  t('新しいブロックは、だいたい10分にひとつ見つかる。', 'A new block is found about every ten minutes.'),
  t('ビットコインの枚数は、2,100万枚で打ち止め。', 'There will never be more than 21 million bitcoin.'),
  t('鍵を持っている人が、持ち主。', 'Whoever holds the keys owns the coins.'),
  t('およそ四年に一度、新しく発行される枚数が半分になる。これが半減期。', 'About every four years the reward for a new block is cut in half. That is the halving.'),
  t('難易度調整は2,016ブロックごと。だいたい二週間に一度。', 'The difficulty is adjusted every 2,016 blocks, about every two weeks.'),
  t('飛脚は、江戸時代に手紙や荷物を走って届けた人たち。', 'Hikyaku were the couriers of the Edo period. They carried letters and parcels on foot.'),
  t('昔のからくり人形のゼンマイは、クジラのひげで作られていた。', 'The springs of old Japanese automata were made from whale baleen.'),
  t('稲妻太鼓を取ると、小判が寄ってくる。', 'The thunder drum pulls the coins towards you.'),
  t('鍵のお守りは、一度だけ身代わりになる。', 'A key charm takes one hit for you.'),
  t('舟の名前は、どれも「丸」で終わる。', 'The names of the boats all end in 丸, “maru”. Many real Japanese ships do the same.'),
  t('進むほど難しくなる。いまの難易度は、左上の黒い札に出ている。', 'The further he runs, the harder it gets. The black tag at the top left shows the level.'),
  t('赤と白の矢羽もようは、左右によけろというしるし。', 'A band of red and white arrows means: go around it.'),
  t('大独楽は隣の舟から移ってくる。来たほうの屋根は、もう空いている。', 'The spinning top glides over from the next boat. The roof it came from is free by then.'),
  t('水に落ちても、しばらくは水の上を走れる。跳べば屋根に戻れる。', 'If he falls, he can run on the water for a while. Jump to get back on a roof.'),
];
// key caps (one letter each), and what to do. The first run teaches them one by one (game.js COACH), and every new thing on the way once (ACT): so the words name no cargo and no beam, they fit bales, barrels, snow, a dragon
export const HINT = TOUCH ? { jump: ['↑', t('上にスワイプ　跳びこえる', 'Swipe up to jump over it')], gap: ['↑', t('上にスワイプ　次の舟へ跳ぶ', 'Swipe up to jump to the next boat')], slide: ['↓', t('下にスワイプ　すべってくぐる', 'Swipe down to slide under it')], left: ['←', t('左にスワイプ　左の舟へ', 'Swipe left to change boat')], right: ['→', t('右にスワイプ　右の舟へ', 'Swipe right to change boat')], aside: ['←→', t('横にスワイプ　隣の舟へ', 'Swipe sideways to change boat')] }
  : { jump: ['↑', t('跳びこえる', 'Jump over it')], gap: ['↑', t('次の舟へ跳ぶ', 'Jump to the next boat')], slide: ['↓', t('すべってくぐる', 'Slide under it')], left: ['←', t('左の舟へ', 'Go to the left boat')], right: ['→', t('右の舟へ', 'Go to the right boat')], aside: ['←→', t('隣の舟へ', 'Change to another boat')] };
// n laps are finished: [large, small]. A lap is a year, every fourth is the halving (config.js, docs/WORLD.md). The steps of the difficulty come by distance and are announced by themselves, see NEW
export const lap = n => [t(`${kanji(n + 1)}年目の春`, `Year ${n + 1}`), n % 4 ? t('水門をくぐった', 'Through the water gate') : t('半減期　花火は二倍', 'The halving. Twice the fireworks.')];
// messages for the cases where the game cannot go on
export const TROUBLE = {
  nogl: [t('この環境では表示できません', 'This browser cannot show the game'), t('WebGL 2 が必要です。最新の Chrome、Edge、Safari、Firefox で、ハードウェアアクセラレーションを有効にして開いてください。', 'It needs WebGL 2. Please use a current Chrome, Edge, Safari or Firefox with hardware acceleration switched on.'), ''],
  lost: [t('描画が中断されました', 'The graphics card took a break'), t('記録は残っています。再読み込みすると、また遊べます。', 'Your longest run is saved. Reload to play again.'), t('再読み込み', 'Reload')],
  crash: [t('起動できませんでした', 'The game could not start'), t('再読み込みしても直らないときは、ほかのブラウザで試してください。', 'If reloading does not help, please try another browser.'), t('再読み込み', 'Reload')],
};

// --- the board 設定 (board.js), names by the keys of settings.js
export const SETUP = {
  music: t('音楽', 'Music'), sfx: t('効果音', 'Effects'), amb: t('まわりの音', 'Surroundings'), still: t('音を消す', 'Mute all sound'), loud: t('音を出す', 'Sound on again'),
  shake: t('画面のゆれと光', 'Shake and flashes'), strong: t('強い', 'Strong'), gentle: t('おだやか', 'Gentle'), vibrate: t('振動', 'Vibration'), swipe: t('スワイプの感度', 'Swipe response'), much: [t('低い', 'Low'), t('ふつう', 'Normal'), t('高い', 'High')], lang: t('ことば', 'Language'),
  reset: t('初期設定に戻す', 'Back to defaults'), erase: t('記録と買い物を消す', 'Erase everything'), sure: t('ほんとうに、全部消す', 'Yes, records and purchases'), gone: t('消しました', 'Erased'),
  here: t('このゲームは、記録も小判も設定も、この端末の中だけにしまいます。どこにも送りません。', 'Records, coins and settings stay on this device. Nothing is sent anywhere.'),
  rights: `${t('権利表記　', 'Credits: ')}three.js © 2010-2026 three.js authors (MIT)${t('。書体　', '. Fonts: ')}Yuji Boku, Shippori Mincho B1, Dela Gothic One, Zen Kaku Gothic New, DotGothic16, Reggae One (SIL OFL 1.1)${t('。', '.')}`,
};

// --- the menu on the title (menu.js) -----------------------------------------------------------------------------------------------------------------
export const MENU = {
  menu: t('メニュー', 'Menu'), wear: t('支度', 'Outfitter'), place: t('出発地', 'Places'), half: [t('一年の道', 'The year'), t('暦の外', 'Beyond')], book: t('道中図鑑', 'Field guide'), log: t('飛脚帳', 'Logbook'),
  headPlace: t('出発地', 'Where he sets out'), headLog: t('飛脚帳', 'The courier’s logbook'), touch: t('つついてみて', 'Give him a poke'), fresh: '新',
  newWear: t('新しい装束', 'New outfit'), newPlace: t('新しい出発地', 'New place to start'), here: t('ここから', 'starting here'),
  // a place opens when he has been there once
  unseen: t('まだ行っていない', 'Not visited yet'), wait: t('一度通れば、次からここで待っている。', 'Run through it once, and next time he will wait for you there.'),
  // the outfitter's: four shelves, the money box, one button that says what it does. pay = what stands on it before he pays, paid = after it
  shelf: { who: t('飛脚', 'Couriers'), wear: t('装束', 'Clothes'), gear: t('持ち物', 'Things'), skill: t('技', 'Skills') }, till: t('銭箱', 'Money box'), coin: n => t(`${num(n)}枚`, `${num(n)} coins`), on: t('着用中', 'he has it on'), tried: t('試着', 'Trying on'), his: t('済', 'Yours'), met: t('お目見え', 'Meet'), runs1: t('走る番', 'runs now'), plain1: t('着せ替え', 'Dresses up'), full: t('皆伝', 'Mastered'), level: n => t(`${n}段`, `level ${n}`),
  pay: { who: n => t(`${num(n)}枚で迎える`, `Hire for ${num(n)}`), wear: n => t(`${num(n)}枚で買う`, `Buy for ${num(n)}`), teach: n => t(`${num(n)}枚で覚える`, `Learn for ${num(n)}`), raise: n => t(`${num(n)}枚で磨く`, `Improve for ${num(n)}`) }, lack: n => t(`あと${num(n)}枚`, `${num(n)} more to go`), paid: t('お買い上げ', 'It is yours'), learnt: t('身につけた', 'He knows it now'), joined: t('仲間入り', 'Welcome aboard'),
  // what stands below the shelf as long as nothing on it is meant
  help: { gear: t('押すと試着。買うのは、気に入ってから。', 'Press to try it on. Pay when you like it.'), skill: t('一度覚えれば、忘れない。', 'Learn it once, and he never forgets.') },
  again: t('もう一度押すと、外れる。', 'Press again to take it off.'), use: t('技を使う', 'Use skills'), plainly: t('技なしで走ると、素走り。記録は別に残る。', 'With skills off, the run goes down as a plain one.'), none: t('覚えた技は、走るたびに効く。', 'What he has learnt works in every run.'),
  // the second way to a coat: what he would have to do for it, and how far he is
  deed: { best: (h, n) => t(`一度に${num(n)}\u00a0m走れば、買わずに手に入る。${h ? `最長は${num(h)}\u00a0m。` : 'まだ走っていない。'}`, `Or run ${num(n)}\u00a0m in one go. ${h ? `Longest so far: ${num(h)}\u00a0m.` : 'You have not run yet.'}`), runs: (h, n) => t(`${n}回走れば、買わずに手に入る。いま${h}回。`, `Or run ${n} times. ${h} so far.`), step: (h, n) => t(`難易度${kanji(n)}まで進めば、買わずに手に入る。いまは${kanji(h)}。`, `Or get as far as level ${n}. Highest so far: ${h}.`) },
  // the strip on the sheet at the end of a run
  reach0: q => t(`${q}に手が届く`, `Within reach: ${q}`), reach: (q, n) => t(`${q}まで、あと${num(n)}枚`, `${q}: ${num(n)} more to go`), all: t('もう、欲しいものはない', 'Nothing left to want'), first: t('小判は銭箱にたまる。装束や持ち物が買える。', 'Your coins are saved up here. Spend them on clothes and gear.'), mate: q => t(`飛脚「${q}」`, `Courier “${q}”`), outfit: q => t(`装束「${q}」`, `${q} outfit`), skilled: q => t(`技「${q}」`, `Skill “${q}”`),
  lost: t('この画面では、閉じると銭箱が空になる。', 'This window cannot save. Close it and the money box is empty.'),
  // one dry line for each outfit and each place
  about: {
    ichi: t('最初の一体。装束と持ち物は、壱だけのもの。', 'The first of them. Only Ichi wears the clothes and the things.'), chahakobi: t('お茶をこぼしたことは、一度もない。', 'Never spilled a drop.'), hako: t('中身を聞くと、ふたが閉まる。', 'Ask what is inside, and the lid shuts.'), tomoshibi: t('油が切れる前に、着く。', 'Always there before the oil runs out.'),
    ito: t('もう、だれにも引かれていない。', 'Nobody pulls the strings now.'), tokei: t('遅れたことはない。進むことは、ある。', 'Never late. Sometimes early.'), tsugi: t('壊れた数だけ、光っている。', 'One bright line for every time it broke.'),
    shu: t('作られた日から、この姿。', 'The way he was built.'), ai: t('洗うほど、いい色になる。', 'Better with every wash.'), sakura: t('花見の席では、よく見失う。', 'Hard to find at a picnic.'), matsu: t('雨の日でも様になる。', 'Looks good even in the rain.'),
    yuki: t('寒くはない。人形なので。', 'He is not cold. He is a doll.'), momiji: t('葉は落ちても、これは落ちない。', 'The leaves come down. This one stays on.'), sumi: t('直したところが、いちばん光る。', 'It shines where it was mended.'), denko: t('夜道に提灯がいらない。', 'No need for a lantern at night.'),
    mino: t('雨が降ると、少しうれしい。', 'He rather hopes for rain.'), shosei: t('本は、一冊も入っていない。', 'Not one book in that box.'), hikeshi: t('半鐘より先に着く。', 'There before the bell.'), shishi: t('噛まれると、縁起がいい。', 'A bite brings good luck.'), karakuri: t('油のにおいがする。', 'Smells of oil.'),
    kasa: t('開くと、飛ばされる。', 'If he opens it, he is gone.'), yukigutsu: t('足あとが、大きくなる。', 'Leaves larger footprints.'), hanagasa: t('蜂がついてくる。', 'Bees follow him.'), kazaguruma: t('止まると、止まる。', 'They stop when he does.'), furin: t('着地のたびに、夏。', 'Every landing sounds like summer.'), chochin: t('照らすのは、かかとばかり。', 'Lights his heels, mostly.'),
    geta: t('背が二寸のびる。', 'Two inches taller.'), karakusa: t('泥棒ではありません。', 'He is not a burglar.'), hyottoko: t('うしろから、見られている。', 'It keeps an eye on you.'), koi: t('向かい風ほど、よく泳ぐ。', 'The stronger the wind, the better they swim.'), bonsai: t('水やりは、朝だけ。', 'Water in the morning only.'),
    purse: t('旅は、懐のあたたかいうちに。', 'Better to set out with something in your pocket.'), drum: t('長く鳴るほど、よく集まる。', 'Beat it longer and they come longer.'), charm: t('危ないのは、家を出てすぐ。', 'Most accidents happen near home.'), oil: t('さびるより、差すほうが安い。', 'Oil is cheaper than rust.'), bonus: t('一枚も、数え落とさない。', 'Not one coin goes uncounted.'), spare: t('ゼンマイは、あきらめが悪い。', 'A spring does not know when to stop.'),
    spring: t('朝いちばんの舟が出る。', 'The first boats leave at dawn.'), matsuri: t('屋台の前では、足が遅くなる。', 'People slow down near the food stalls.'), torii: t('数えに行った人は、まだ戻らない。', 'The man who went to count them is not back yet.'), mill: t('水車が休むのを、だれも見たことがない。', 'Nobody has ever seen the wheels stop.'),
    vault: t('夏でも寒い。鍵は、持ち主の手に。', 'Cold even in summer. The owners keep the keys.'), gorge: t('下は見ないほうがいい。', 'Better not look down.'), castle: t('雪かきは、今日も終わらない。', 'They have been shovelling since morning.'), neon: t('毎晩が大晦日。', 'Every night is New Year’s Eve.'),
    sea: t('暦の外へ出る、最初の波。', 'The first wave beyond the calendar.'), abyss: t('濡れずに着いた客は、飛脚だけ。', 'Only a courier has ever arrived here dry.'), crystal: t('灯りを消すと、かえって明るい。', 'Put out the lamp and it gets brighter.'), moon: t('一本だけ、内側から光る竹がある。', 'One of these stalks is lit from the inside.'),
    lotus: t('葉の上で、雨宿りができる。', 'You can sit out the rain under a leaf.'), forge: t('できたての小判は、まだ熱い。', 'Fresh from the mould. Do not touch.'), cloud: t('落とし物は、あきらめること。', 'Whatever you drop here is gone.'), stars: t('一年にひと晩だけの橋を、毎晩渡る。', 'The bridge stands one night a year. He crosses it every night.'),
  },
  // the logbook
  runs: t('走った回数', 'Runs'), metres: t('道のり', 'Distance run'), coins: t('集めた小判', 'All coins'), top: t('最高の難易度', 'Highest level'), plain: t('素走りの最長', 'Best without skills'), kit: t('技あり', 'With skills'), last: t('近ごろの走り', 'Last runs'), seen: t('通った場所', 'Places he has seen'), times: t('回', ''),
  empty: t('まだ何も書いていない。<br>一度走れば、最初の一行が入る。', 'Nothing written here yet.<br>One run, and there will be.'),
  road: m => { const k = m / 492e3, far = Math.ceil(492 - m / 1000); return k < 1 ? t(`江戸から京まで、あと${far} km。`, `From Edo to Kyoto it would be another ${far} km.`) : t(`江戸から京まで、もう${Math.floor(k)}回走った。`, Math.floor(k) === 1 ? 'He could have run from Edo to Kyoto by now.' : `He could have run from Edo to Kyoto ${k < 3 ? 'twice' : `${Math.floor(k)} times`} by now.`); },
  // the picture book
  next: t('次のページ', 'Next page'), prev: t('前のページ', 'Previous page'), page: (a, n) => t(`${kanji(a)}／${kanji(n)}`, `${a} / ${n}`), from: n => t(`難易度${kanji(n)}から`, `From level ${n}`), how: t('遊び方', 'How to play'),
};
// What a skill does (game/goods.js SKILLS): a = how much of it now (null: not learnt yet), b = how much of it with the next step (null: there is none). 小判5→10枚
const rise = (a, b, k = 1) => (a === null ? b * k : b === null ? a * k : `${a * k}→${b * k}`);
export const DOES = {
  purse: (a, b) => t(`小判${rise(a, b)}枚を持って出る`, `Sets out with ${rise(a, b)} coins`), drum: (a, b) => t(`稲妻太鼓が${rise(a, b)}秒長く鳴る`, `Thunder drum lasts ${rise(a, b)} s longer`), charm: (a, b) => t(`${rise(a, b)} mまで、お守り付き`, `Carries a charm for the first ${rise(a, b)} m`),
  oil: (a, b) => t(`ぶつかって落とす小判が${rise(a, b)}％減る`, `A hit costs ${rise(a, b)}% less`), bonus: (a, b) => t(`銭箱に入る小判が${rise(a, b, .1)}割増える`, `${rise(a, b)}% more coins for the money box`),
  spare: (a, b) => (!a && !b ? t('ゼンマイが切れても、一度だけ巻き直す', 'When his spring runs down, he winds it up again, once a run') : t(`一度だけ巻き直し、小判${rise(a, b)}枚で走り出す`, `Winds himself up again once a run and goes on with ${rise(a, b)} coins`)),
};
// What only one of the couriers can do (goods.js ARTS): [name, what it does]. The name also stands under the purse while it counts
export const CAN = {
  none: ['', t('芸はないが、装束と持ち物で着せ替えができる。', 'No trick of his own, but he takes every outfit and every thing.')],
  tray: [t('お盆', 'Tea tray'), t('隣の舟の小判まで、寄ってくる。', 'Coins from the next boat come over too.')],
  ram: [t('体当たり', 'Ram'), t(`低い荷を一つ砕いて、走り抜ける。${ARTS.ram.s}秒でまた使える。`, `Runs right through one low load. Ready again after ${ARTS.ram.s} s.`)],
  lantern: [t('夜道の灯', 'Night light'), t('暗い場所では、小判一枚が二枚になる。', 'In dark places every coin counts twice.')],
  thread: [t('糸の名残', 'Last thread'), t('空中で、もう一度跳べる。高い壁も越える。', 'Jumps once more in the air, even over a wall.')],
  clock: [t('刻をのばす', 'Slow time'), t(`ぶつかる寸前、時がゆっくり流れる。${ARTS.clock.s}秒でまた使える。`, `Time slows down just before a crash. Ready again after ${ARTS.clock.s} s.`)],
  mend: [t('金継ぎ', 'Golden mend'), t(`ぶつかっても、小判を落とさない。${ARTS.mend.coins}枚集めるとまた使える。`, `A hit costs nothing. Ready again after ${ARTS.mend.coins} coins.`)],
};
// What stands in the picture book (menu.js GUIDE says in which order, art.js CUT has the drawings): [name, what it does and what to do]
export const GUIDE = {
  ichi: ['壱', t('からくり人形。だれが作ったのかは、だれも知らない。背中の箱を、次の水門まで運ぶ。つつくと返事をする。', 'Ichi is a clockwork doll. Nobody knows who built him. He carries the box on his back to the next water gate. Poke him and he will answer.')],
  rule: ['', t('ぶつかると小判を落とす。足りなければ、ゼンマイが切れる。', 'A hit costs coins. If you cannot pay, his spring runs down.')],
  lane: [W.lane, TOUCH ? t('横にスワイプ。舟は三列ある。', 'Swipe sideways. There are three rows of boats.') : t('左右の矢印。舟は三列ある。', 'Left and right arrow. There are three rows of boats.')],
  jump: [W.jump, TOUCH ? t('上にスワイプ。タップでも跳べる。', 'Swipe up, or just tap.') : t('上の矢印。スペースでも跳べる。', 'Up arrow, or the space bar.')],
  slide: [W.slide, TOUCH ? t('下にスワイプ。空中なら、早く下りる。', 'Swipe down. In the air he comes down sooner.') : t('下の矢印。空中なら、早く下りる。', 'Down arrow. In the air he comes down sooner.')],
  koban: [t('小判', 'Koban'), t('ぶつかったときの支払いに使う。多いほど長く走れる。走り終えると、銭箱にたまる。', 'They pay for every hit. The more he has, the longer he runs. After the run they go into the money box.')],
  drum: [t('稲妻太鼓', 'Thunder drum'), t('小判のほうから寄ってくる。足も少し速くなる。', 'Coins come to him by themselves, and his feet get faster.')],
  charm: [t('鍵のお守り', 'Key charm'), t('一度だけ、身代わりになる。', 'Takes one hit for him.')],
  near: [t('紙一重', 'Close call'), v => t(`すれすれでよけると、小判${kanji(v)}枚。`, `Dodge at the last moment: ${v} coins.`)],
  lamp: [t('提灯', 'Paper lantern'), v => t(`跳んで笠でさわると、小判${kanji(v)}枚。`, `Jump and touch it with his hat: ${v} coins.`)],
  water: [t('水の上', 'On the water'), t('落ちても、しばらくは走れる。跳べば屋根に戻る。', 'If he falls, he can run on it for a while. Jump to get back on a roof.')],
  beam: [t('横木', 'Low beam'), t('ちょうど笠の高さ。すべってくぐる。', 'Exactly as high as his hat. Slide under it.')],
  load: [t('積み荷', 'Cargo'), t('俵や樽や千両箱。跳びこえる。', 'Bales, barrels, money chests. Jump over them.')],
  gap: [t('舟の切れ目', 'Gap'), t('前の舟まで跳ぶ。', 'Jump to the next boat.')],
  stack: [NEW.stack[0], t('跳ぶには高すぎる。隣の舟へ。', 'Too high to jump. Change boat.')],
  roll: [NEW.roll[0], t('向こうから転がってくる。跳びこえる。', 'It rolls towards him. Jump over it.')],
  row: [NEW.row[0], t('どの舟にも同じもの。低ければ跳ぶ、高ければすべる。', 'The same thing on every boat. Jump if it is low, slide if it is high.')],
  top: [NEW.top[0], t('隣の舟から移ってくる。来たほうの屋根が空く。', 'It glides over from the next boat and leaves that roof free.')],
  kasa: [NEW.kasa[0], t('近づくと開く。開く前に隣の舟へ。', 'It opens when he comes near. Change boat before it does.')],
  sign: [t('矢羽の布', 'Arrow band'), t('赤と白の矢羽は、左右によけろのしるし。', 'Red and white arrows mean: go around it.')],
  swing: [t('吊り荷', 'Swinging bales'), t('隣の舟の上から揺れてくる。すべってくぐる。', 'They swing over from the next boat. Slide under them.')],
  hammer: [t('大杵', 'Great hammer'), t('拍子に合わせて落ちてくる。跳びこえる。', 'It falls on the beat. Jump over it.')],
  grille: [t('鉄格子', 'Iron grille'), t('目の前で下りてくる。隣の舟へ。', 'It comes down right in front of him. Change boat.')],
  snap: [t('切れる鎖', 'Breaking chain'), t('鎖が切れて、舟が離れる。前の舟へ跳ぶ。', 'The chain breaks and the boats drift apart. Jump to the next one.')],
  snow: [t('落ちる雪', 'Falling snow'), t('橋の屋根から落ちて、山になる。跳びこえる。', 'It slides off the bridge and lies in a heap. Jump over it.')],
  dragon: [t('紙の龍', 'Paper dragon'), t('屋根の上を低く飛ぶ。すべってくぐる。', 'It flies low over the roofs. Slide under it.')],
  net: [t('鯛の網', 'Net of sea bream'), t('漁師の腕木から、網ごと揺れてくる。すべってくぐる。', 'The whole catch swings over from a fishing boat. Slide under it.')],
  anchor: [t('沈む錨', 'Sinking anchor'), t('鎖を引いて沈んできて、屋根に横たわる。跳びこえる。', 'It sinks on its chain and lies down across the roof. Jump over it.')],
  shard: [t('水晶の柱', 'Falling crystal'), t('天井から折れて落ち、砕ける。跳びこえる。', 'It breaks off the ceiling and lies in pieces. Jump over it.')],
  odoshi: [t('大きな鹿威し', 'Giant deer scarer'), t('水が満ちると、竹が石を打つ。跳びこえる。', 'When the bamboo is full it tips over and strikes the stone. Jump over it.')],
  tonbo: [t('紙のとんぼ', 'Paper dragonfly'), t('舞いおりて、目の前で羽ばたく。すべってくぐる。', 'It comes down and hovers right in front of him. Slide under it.')],
  ladle: [t('金の大柄杓', 'Ladle of gold'), t('溶けた金をこぼしながら揺れてくる。すべってくぐる。', 'It swings over, spilling molten gold. Slide under it.')],
  kites: [t('連凧', 'Train of kites'), t('先頭のやっこ凧が、低く下りてくる。すべってくぐる。', 'The one in front, with the face, comes down low. Slide under it.')],
  meteor: [t('流れ星', 'Falling star'), t('夜空から落ちてきて、まだ熱い。跳びこえる。', 'It drops out of the night and is still hot. Jump over it.')],
  gate: [t('暦の外', 'Beyond the year'), t('一年を走りきると、地図にない運河に出る。舞台は八つ。その先は、また春。', 'Whoever runs a whole year comes to a canal that is on no map. Eight places, and then it is spring again.')],
  veiled: [t('まだ見ぬ仕掛け', 'Not met yet'), t('その舞台を一度走ると、ここに描かれる。', 'Run through its place once, and it is drawn here.')],
  chain: [t('舟の鎖', 'The chain of boats'), t('舟は一そうがひとつのブロック。どれも鎖で前の舟につながっている。いちばん新しいのは、壱の背中にある。', 'Every boat is a block, chained to the one before it. The newest one is on his back.')],
  round: [t('二巡目', 'The second time round'), t('舞台をすべて抜けると、また花の宿場に出る。ただし、もう夜。来るたびに、空がちがう。', 'After the last place comes Blossom Town again, but now it is night. Each time he comes back, the sky is another one.')],
};
// What he says when he is touched, by the act he answers with (game/title.js): a polite doll with a dry spring. One after the other, never the same twice in a row
export const SAYS = {
  // the others introduce themselves (title.js say)
  chahakobi: [t('お茶を、どうぞ。', 'Tea?'), t('足もとに、お気をつけて。', 'Mind your step.'), t('冷めないうちに、着きます。', 'There before it gets cold.')],
  hako: [t('ぶつかるのは、得意です。', 'Bumping into things is what I do.'), t('中は、見ないで。', 'No peeking.'), t('丈夫が、取り柄です。', 'Built to last.')],
  tomoshibi: [t('暗い道は、お任せを。', 'Leave the dark to me.'), t('まぶしかったら、すみません。', 'Sorry if I am too bright.'), t('風は、少し苦手です。', 'Not fond of wind.')],
  ito: [t('糸は、もう切れています。', 'The strings are cut.'), t('自分の足で、立っています。', 'Standing on my own two feet.'), t('だれも、操っていません。', 'Nobody is moving me.')],
  tokei: [t('定刻です。', 'Right on time.'), t('お時間です。', 'It is time.'), t('急がなくても、間に合います。', 'No hurry. We will make it.')],
  tsugi: [t('まだ、直せます。', 'It can be mended.'), t('いろいろな所から、来ました。', 'I come from all over.'), t('継ぎ目は、自慢です。', 'I am proud of the seams.')],
  hello: [t('お届け先は、どちらで。', 'Where to?'), t('壱と申します。', 'Ichi. Courier.'), t('お待ちしておりました。', 'I have been waiting.')],
  bow: [t('これはどうも。', 'Much obliged.'), t('ごひいきに。', 'At your service.'), t('笠のままで失礼。', 'Pardon the hat.')],
  peek: [t('お呼びで。', 'You called?'), t('何か、ついていますか。', 'Something on my face?'), t('……はい。', '... Yes?')],
  rattle: [t('割れ物です。', 'Fragile.'), t('中身は秘密です。', 'The contents are private.'), t('揺らさないで。', 'Please do not shake.')],
  wind: [t('もう少し右に。', 'A little to the right.'), t('巻きすぎです。', 'That is plenty.'), t('きりきりします。', 'It does tickle.')],
  wave: [t('おーい。', 'Hello there.'), t('見えています。', 'I can see you.'), t('道中お気をつけて。', 'Safe travels.')],
  hop: [t('よっ。', 'Hup.'), t('足は軽いほうです。', 'Light on my feet.')],
  step: [t('とん、とん、とん。', 'Tap, tap, tap.'), t('三歩だけです。', 'Three steps, no more.')],
  spin: [t('回ります。', 'Round I go.'), t('独楽ではありません。', 'I am not a top.')],
  dizzy: [t('目が、回る。', 'Everything turns.'), t('岸は、どちら。', 'Which way is up?'), t('少し、座ります。', 'I shall sit down.')],
  jog: [t('足が、勝手に。', 'My legs. They do that.'), t('いつでも出られます。', 'Ready when you are.')],
  present: [t('似合いますか。', 'Does it suit me?'), t('いい布です。', 'Good cloth.'), t('袖が、少し長い。', 'The sleeves are long.')],
  tug: [t('それは襟巻です。', 'That is a scarf.'), t('首が。', 'My neck.'), t('ひっぱらないで。', 'Please do not pull.')],
  locked: [t('それは、まだ。', 'Not yet.'), t('そのうちに。', 'In good time.'), t('鍵がかかっています。', 'It is locked.')],
  price: [t('値札が、付いたままです。', 'The price tag is still on.'), t('似合うなら、このままで。', 'If it suits me, I shall keep it on.')],
  bought: [t('大事にします。', 'I shall take care of it.'), t('これで走れます。', 'Ready to run in it.')],
  poor: [t('もう少し、走りましょう。', 'A little more running, then.')],
  heavy: [t('銭箱が、重くなりました。', 'The money box is getting heavy.')],
  before: [t('これまでの小判は、銭箱の中です。', 'Your old coins are in there too.')],
  coin: [t('預かりものです。', 'That is not mine.'), t('見なかったことに。', 'You saw nothing.'), t('あとで拾います。', 'I will get that later.')],
};
