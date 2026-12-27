// Runs in one or two workers (fallback: main thread, one sound per turn). audio.js hands out the numbers of the jobs one by one, most urgent first:
// what his feet, hands and coins need, the first touch of the doll, the clockwork and the drums (music starts with these and the others join on the beat), title and spring, then the rest in the order of the lap; the menu and the smaller noises of the doll come last.
import { STEMS } from './music.js';
import { SFX } from './sfx.js';
import { forget } from './instruments.js';
const FIRST = 'coin coin2 wood0 wood1 wood2 wood3 jump land slide lane wind hit dClack dCloth dTag dTick duck tokei don k71 k64 k57 k78 k50 f75 f70 f80 tetsuke subA haru shaA shoA hana warn splash0 splash1 air water bump clack passHi passLo dead shield bolt charm ir uguisu tori od nl nm nh si clap sabi groan0 groan1 chain ki kumi hayashi subB fueM shaB semi hito kizami'.split(' ');
export const SOON = FIRST.indexOf('warn');      // so many of them are worked out at once when there is no worker
const LAST = 'kagari toll orgel kaze machi hyu shell0 shell1 sparks denko denshi bells moku dKey dHello dCoin dThump dCreak dDizzy page open close shut drip gust'.split(' '), LATER = 'semari yuki iki higurashi rin suisha usu wheel struck fuigo kori shizuku kagi riser impact nagare subH fueH shaH kasumi taki karasu iyo ami ikari glass kakon hane yu unari star'.split(' ');
const ALL = { ...SFX, ...STEMS }, rest = Object.keys(SFX).filter(k => !FIRST.includes(k) && !LATER.includes(k) && !LAST.includes(k));
export const JOBS = [...FIRST, ...rest, ...LATER, ...LAST].map(k => [k, ALL[k]]);
export function renderJob(i, emit) { const [k, f] = JOBS[i], t = f(); emit(k, t.L, t.stereo ? t.R : null, t.rate || 32000); }
export { forget };
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { self.postMessage(JOBS.length); self.onmessage = e => renderJob(e.data, (n, L, R, r) => self.postMessage([n, L, R, r], R ? [L.buffer, R.buffer] : [L.buffer])); }
