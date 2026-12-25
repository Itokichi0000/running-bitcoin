// Runs in a worker (fallback: main thread, one sound per turn): renders every sound, most urgent first.
import { STEMS } from './music.js';
import { SFX } from './sfx.js';
export const JOBS = [...Object.entries(SFX).map(([k, f]) => [k, f]), ...['duck', 'drums', 'bass', 'keys', 'guitar', 'riser', 'impact', 'lead', 'strings', 'arp', 'pad'].map(k => [k, STEMS[k]])];
export function renderJob(i, emit) { const [k, f] = JOBS[i], r = f(); const list = r.L ? [[k, r]] : Object.entries(r); for (const [n, t] of list) emit(n, t.L, t.stereo ? t.R : null); }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { for (let i = 0; i < JOBS.length; i++) renderJob(i, (n, L, R) => self.postMessage([n, L, R], R ? [L.buffer, R.buffer] : [L.buffer])); self.postMessage(null); }
