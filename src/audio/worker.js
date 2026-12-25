// Runs in a worker (fallback: main thread, one sound per turn): renders every sound, most urgent first: effects, then what title and start need, then the rest in the order of the lap.
import { STEMS } from './music.js';
import { SFX } from './sfx.js';
import { forget } from './instruments.js';
export const ORDER = ['duck', 'tokei', 'sabi', 'shoA', 'don', 'tetsuke', 'subA', 'haru', 'shaA', 'hayashi', 'subB', 'fueM', 'shaB', 'yuki', 'iki', 'suisha', 'kori', 'riser', 'impact', 'kumi', 'subH', 'fueH', 'shaH', 'kasumi', 'nagare', 'orgel', 'denko', 'denshi'];
export const JOBS = [...Object.entries(SFX), ...ORDER.map(k => [k, STEMS[k]])];
export function renderJob(i, emit) { const [k, f] = JOBS[i], t = f(); emit(k, t.L, t.stereo ? t.R : null, t.rate || 44100); if (i === JOBS.length - 1) forget(); }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { for (let i = 0; i < JOBS.length; i++) renderJob(i, (n, L, R, r) => self.postMessage([n, L, R, r], R ? [L.buffer, R.buffer] : [L.buffer])); self.postMessage(null); }
