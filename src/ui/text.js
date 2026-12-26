// Every word on the screen, Japanese and English side by side. Japanese browsers get Japanese, all others plain English, unless he has chosen one himself (settings.js). Tone: a person who tells you what you need, nothing more.
// The things in the world (signs, boards) are always Japanese and live with their builders, not here. After a new character: python3 tools/fonts.py
import { ja } from '../game/settings.js';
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
  keep: t('画像を保存', 'Save a picture'), send: t('画像を送る', 'Share a picture'),
  newBest: t('最長記録', 'Longest run so far'), newMost: t('最多記録', 'Most coins so far'), space: t('スペース', 'Space'),
  why: (price, had) => t(`ぶつかると小判を${num(price)}枚落とすところ、${had ? `手元には${num(had)}枚しかなかった` : '手元に一枚もなかった'}。`, `That hit cost ${num(price)} coins and you had ${had ? num(had) : 'none'}.`),
  paused: t('ひと休み', 'Taking a break'), resume: t('続きを走る', 'Run on'), restart: t('はじめから', 'Start again'), sound: t('音', 'Sound'), full: t('全画面', 'Full screen'), pause: t('一時停止', 'Pause'), on: t('入', 'On'), off: t('切', 'Off'),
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
  reset: t('初期設定に戻す', 'Back to defaults'), erase: t('記録を消す', 'Erase records'), sure: t('ほんとうに消す', 'Yes, erase them'), gone: t('消しました', 'Erased'),
  here: t('このゲームは、記録も設定もこの端末の中だけにしまいます。どこにも送りません。', 'Records and settings stay on this device. Nothing is sent anywhere.'),
  rights: `${t('権利表記　', 'Credits: ')}three.js © 2010-2026 three.js authors (MIT)${t('。書体　', '. Fonts: ')}Yuji Boku, Shippori Mincho B1, Dela Gothic One, Zen Kaku Gothic New, DotGothic16, Reggae One (SIL OFL 1.1)${t('。', '.')}`,
};

// --- the menu on the title (menu.js) -----------------------------------------------------------------------------------------------------------------
export const MENU = {
  menu: t('メニュー', 'Menu'), wear: t('着せ替え', 'Wardrobe'), place: t('出発地', 'Places'), book: t('道中図鑑', 'Field guide'), log: t('飛脚帳', 'Logbook'),
  headPlace: t('出発地', 'Where he sets out'), headLog: t('飛脚帳', 'The courier’s logbook'), touch: t('つついてみて', 'Give him a poke'), fresh: '新',
  newWear: t('新しい装束', 'New outfit'), newPlace: t('新しい出発地', 'New place to start'), on: t('着ている', 'wearing it'), here: t('ここから', 'starting here'), shut: t('まだ', 'not yet'),
  // what something needs before it opens: short, for the shelf / in full, below it
  need: { coins: n => t(`小判${num(n)}枚`, `${num(n)} coins`), runs: n => t(`${n}回走る`, `${n} runs`), best: n => t(`${num(n)}\u00a0m走る`, `${num(n)}\u00a0m run`), step: n => t(`難易度${kanji(n)}`, `Level ${n}`), seen: () => t('まだ行っていない', 'Not visited yet') },
  long: {
    coins: (h, n) => t(`小判を全部で${num(n)}枚。いま${num(h)}枚。`, `${num(n)} coins in all. ${num(h)} so far.`), runs: (h, n) => t(`${n}回走ること。いま${h}回。`, `Run ${n} times. ${h} so far.`),
    best: (h, n) => t(`一度に${num(n)}\u00a0m走ること。${h ? `最長は${num(h)}\u00a0m。` : 'まだ走っていない。'}`, `Run ${num(n)}\u00a0m in one go. ${h ? `Longest so far: ${num(h)}\u00a0m.` : 'You have not run yet.'}`), step: (h, n) => t(`難易度${kanji(n)}まで進むこと。いまは${kanji(h)}まで。`, `Get as far as level ${n}. Highest so far: ${h}.`),
    seen: () => t('一度通れば、次からここで待っている。', 'Run through it once, and next time he will wait for you there.'),
  },
  // one dry line for each outfit and each place
  about: {
    shu: t('作られた日から、この姿。', 'The way he was built.'), ai: t('洗うほど、いい色になる。', 'Better with every wash.'), sakura: t('花見の席では、よく見失う。', 'Hard to find at a picnic.'), matsu: t('雨の日でも様になる。', 'Looks good even in the rain.'),
    yuki: t('寒くはない。人形なので。', 'He is not cold. He is a doll.'), momiji: t('葉は落ちても、これは落ちない。', 'The leaves come down. This one stays on.'), sumi: t('直したところが、いちばん光る。', 'It shines where it was mended.'), denko: t('夜道に提灯がいらない。', 'No need for a lantern at night.'),
    spring: t('朝いちばんの舟が出る。', 'The first boats leave at dawn.'), matsuri: t('屋台の前では、足が遅くなる。', 'People slow down near the food stalls.'), torii: t('数えに行った人は、まだ戻らない。', 'The man who went to count them is not back yet.'), mill: t('水車が休むのを、だれも見たことがない。', 'Nobody has ever seen the wheels stop.'),
    vault: t('夏でも寒い。鍵は、持ち主の手に。', 'Cold even in summer. The owners keep the keys.'), gorge: t('下は見ないほうがいい。', 'Better not look down.'), castle: t('雪かきは、今日も終わらない。', 'They have been shovelling since morning.'), neon: t('毎晩が大晦日。', 'Every night is New Year’s Eve.'),
  },
  // the logbook
  runs: t('走った回数', 'Runs'), metres: t('道のり', 'Distance run'), coins: t('集めた小判', 'All coins'), top: t('最高の難易度', 'Highest level'), last: t('近ごろの走り', 'Last runs'), seen: t('通った場所', 'Places he has seen'), times: t('回', ''),
  empty: t('まだ何も書いていない。<br>一度走れば、最初の一行が入る。', 'Nothing written here yet.<br>One run, and there will be.'),
  road: m => { const k = m / 492e3, far = Math.ceil(492 - m / 1000); return k < 1 ? t(`江戸から京まで、あと${far} km。`, `From Edo to Kyoto it would be another ${far} km.`) : t(`江戸から京まで、もう${Math.floor(k)}回走った。`, Math.floor(k) === 1 ? 'He could have run from Edo to Kyoto by now.' : `He could have run from Edo to Kyoto ${k < 3 ? 'twice' : `${Math.floor(k)} times`} by now.`); },
  // the picture book
  next: t('次のページ', 'Next page'), prev: t('前のページ', 'Previous page'), page: (a, n) => t(`${kanji(a)}／${kanji(n)}`, `${a} / ${n}`), from: n => t(`難易度${kanji(n)}から`, `From level ${n}`), how: t('遊び方', 'How to play'),
};
// What stands in the picture book (menu.js GUIDE says in which order, art.js CUT has the drawings): [name, what it does and what to do]
export const GUIDE = {
  ichi: ['壱', t('からくり人形。だれが作ったのかは、だれも知らない。背中の箱を、次の水門まで運ぶ。つつくと返事をする。', 'Ichi is a clockwork doll. Nobody knows who built him. He carries the box on his back to the next water gate. Poke him and he will answer.')],
  rule: ['', t('ぶつかると小判を落とす。足りなければ、ゼンマイが切れる。', 'A hit costs coins. If you cannot pay, his spring runs down.')],
  lane: [W.lane, TOUCH ? t('横にスワイプ。舟は三列ある。', 'Swipe sideways. There are three rows of boats.') : t('左右の矢印。舟は三列ある。', 'Left and right arrow. There are three rows of boats.')],
  jump: [W.jump, TOUCH ? t('上にスワイプ。タップでも跳べる。', 'Swipe up, or just tap.') : t('上の矢印。スペースでも跳べる。', 'Up arrow, or the space bar.')],
  slide: [W.slide, TOUCH ? t('下にスワイプ。空中なら、早く下りる。', 'Swipe down. In the air he comes down sooner.') : t('下の矢印。空中なら、早く下りる。', 'Down arrow. In the air he comes down sooner.')],
  koban: [t('小判', 'Koban'), t('ぶつかったときの支払いに使う。多いほど長く走れる。', 'They pay for every hit. The more he has, the longer he runs.')],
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
  chain: [t('舟の鎖', 'The chain of boats'), t('舟は一そうがひとつのブロック。どれも鎖で前の舟につながっている。いちばん新しいのは、壱の背中にある。', 'Every boat is a block, chained to the one before it. The newest one is on his back.')],
};
// What he says when he is touched, by the act he answers with (game/title.js): a polite doll with a dry spring. One after the other, never the same twice in a row
export const SAYS = {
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
  coin: [t('預かりものです。', 'That is not mine.'), t('見なかったことに。', 'You saw nothing.'), t('あとで拾います。', 'I will get that later.')],
};
