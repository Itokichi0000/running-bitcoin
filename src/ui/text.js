// Every word on the screen, Japanese and English side by side. Japanese browsers get Japanese, all others plain English. Tone: a person who tells you what you need, nothing more.
// The things in the world (signs, boards) are always Japanese and live with their builders, not here. After a new character: python3 tools/fonts.py
export const JA = /^ja/i.test(navigator.language || '');
export const TOUCH = matchMedia('(pointer: coarse)').matches;
const t = (ja, en) => (JA ? ja : en);
export const num = v => v.toLocaleString('en-US');
// 0..99999 as it is written in vertical text: 2 -> 二, 14 -> 十四, 2000 -> 二千, 10000 -> 一万
export function kanji(v) { const D = '〇一二三四五六七八九'; if (v < 10) return D[v]; let s = ''; for (const [n, c] of [[10000, '万'], [1000, '千'], [100, '百'], [10, '十']]) { const q = Math.floor(v / n); if (q) { s += (q > 1 || n === 10000 ? kanji(q) : '') + c; v -= q * n; } } return s + (v ? D[v] : ''); }

export const TITLE = 'からくり飛脚', SUB = 'ビットコイン運河', TITLE_EN = 'Karakuri Courier', SUB_EN = 'The Bitcoin Canal';
export const W = {
  loading: t('ゼンマイを巻いています', 'Winding the spring'),
  go: TOUCH ? t('タップで走り出す', 'Tap to run') : t('<kbd>スペース</kbd>かクリックで走り出す', 'Press <kbd>Space</kbd> or click to run'),
  swipe: t('スワイプで動く', 'Swipe'), lane: t('舟を移る', 'Change boat'), jump: t('跳ぶ', 'Jump'), slide: t('すべる', 'Slide'),
  // the story in three breaths: on the title and first of all while the world is built; its last line is on the sheet at the end
  who: t('からくり人形の「壱」。だれが作ったのかは、だれも知らない。背中の箱を、次の水門まで。', 'Ichi is a clockwork doll. Nobody knows who built him. He carries the box to the next water gate.'), next: t('箱は、次の飛脚が引き継ぐ。', 'The next courier takes over the box.'),
  over: t('ゼンマイ切れ', 'His spring ran down'), again: t('もう一度巻く', 'Wind him up again'), dist: t('走った距離', 'Distance'), coins: t('集めた小判', 'Coins collected'), best: t('これまでの最長', 'Longest run'), most: t('これまでの最多', 'Most coins'), piece: t('枚', ''),
  keep: t('画像を保存', 'Save a picture'), send: t('画像を送る', 'Share a picture'),
  newBest: t('最長記録', 'Longest run so far'), newMost: t('最多記録', 'Most coins so far'), space: t('スペース', 'Space'),
  why: (price, had) => t(`ぶつかると小判を${num(price)}枚落とすところ、${had ? `手元には${num(had)}枚しかなかった` : '手元に一枚もなかった'}。`, `That hit cost ${num(price)} coins and you had ${had ? num(had) : 'none'}.`),
  paused: t('ひと休み', 'Taking a break'), resume: t('続きを走る', 'Run on'), restart: t('はじめから', 'Start again'), sound: t('音', 'Sound'), full: t('全画面', 'Full screen'), pause: t('一時停止', 'Pause'), on: t('入', 'on'), off: t('切', 'off'),
  low: t('ゼンマイが残り少ない', 'His spring is running low'), near: t('紙一重', 'Close call'), drum: t('稲妻太鼓', 'Thunder drum'), charm: t('鍵のお守り', 'Key charm'),
  cost: t('ぶつかると小判を落とす。足りなければ、ゼンマイが切れる。', 'A hit costs coins. If you cannot pay, his spring runs down.'), beaten: t('最長記録を更新', 'Longest run so far'),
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
// key cap, and what to do. The first run teaches them one by one (game.js COACH), and every new thing on the way once (ACT): so the words name no cargo and no beam, they fit bales, barrels, snow, a dragon
export const HINT = TOUCH ? { jump: ['↑', t('上にスワイプ　跳びこえる', 'Swipe up to jump over it')], gap: ['↑', t('上にスワイプ　次の舟へ跳ぶ', 'Swipe up to jump to the next boat')], slide: ['↓', t('下にスワイプ　すべってくぐる', 'Swipe down to slide under it')], left: ['←', t('左にスワイプ　左の舟へ', 'Swipe left to change boat')], right: ['→', t('右にスワイプ　右の舟へ', 'Swipe right to change boat')], aside: ['↔', t('横にスワイプ　隣の舟へ', 'Swipe sideways to change boat')] }
  : { jump: ['↑', t('跳びこえる', 'Jump over it')], gap: ['↑', t('次の舟へ跳ぶ', 'Jump to the next boat')], slide: ['↓', t('すべってくぐる', 'Slide under it')], left: ['←', t('左の舟へ', 'Go to the left boat')], right: ['→', t('右の舟へ', 'Go to the right boat')], aside: ['↔', t('隣の舟へ', 'Change to another boat')] };
// n laps are finished: [large, small]. A lap is a year, every fourth is the halving (config.js, docs/WORLD.md). The steps of the difficulty come by distance and are announced by themselves, see NEW
export const lap = n => [t(`${kanji(n + 1)}年目の春`, `Year ${n + 1}`), n % 4 ? t('水門をくぐった', 'Through the water gate') : t('半減期　花火は二倍', 'The halving. Twice the fireworks.')];
// messages for the cases where the game cannot go on
export const TROUBLE = {
  nogl: [t('この環境では表示できません', 'This browser cannot show the game'), t('WebGL 2 が必要です。最新の Chrome、Edge、Safari、Firefox で、ハードウェアアクセラレーションを有効にして開いてください。', 'It needs WebGL 2. Please use a current Chrome, Edge, Safari or Firefox with hardware acceleration switched on.'), ''],
  lost: [t('描画が中断されました', 'The graphics card took a break'), t('記録は残っています。再読み込みすると、また遊べます。', 'Your longest run is saved. Reload to play again.'), t('再読み込み', 'Reload')],
  crash: [t('起動できませんでした', 'The game could not start'), t('再読み込みしても直らないときは、ほかのブラウザで試してください。', 'If reloading does not help, please try another browser.'), t('再読み込み', 'Reload')],
};
