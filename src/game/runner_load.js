// The body costs half a second of arithmetic. It is started in a worker as the very first thing of the boot and is long ready when the runner module asks for it.
import { buildHero } from './runner_body.js';
import WORKER from 'worker:./runner_worker.js';

const DETAIL = q => ({ low: .36, mobile: .45, medium: .62 }[q] ?? 1); let job = null;      // about 45k, 50k, 55k and 111k triangles (from high on the hat has every blade of its sedge); his shadow is a separate outline of 12k
export function prepareBody(quality) {
  if (job) return job; const detail = DETAIL(quality);
  return job = new Promise(done => {
    let w = null, url = ''; const end = b => { clearTimeout(late); if (w) { w.terminate(); URL.revokeObjectURL(url); w = null; } done(b); }, self_ = () => end(buildHero(detail));      // no worker, or it does not answer: do it here
    const late = setTimeout(self_, 20000);
    try { url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })); w = new Worker(url); w.onmessage = e => end(e.data); w.onerror = e => { e.preventDefault?.(); self_(); }; w.postMessage(detail); } catch { self_(); }
  });
}
