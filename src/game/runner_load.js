// A body costs half a second of arithmetic. The first one is started in a worker as the very first thing of the boot and is long ready when the runner module asks for it; later, when another courier takes over, the same.
import { buildHero } from './runner_body.js';
import { CAST } from './cast/index.js';
import { DES, use } from './who.js';
import WORKER from 'worker:./runner_worker.js';

const DETAIL = q => ({ low: .36, mobile: .45, medium: .62 }[q] ?? 1); let job = null;      // about 45k, 50k, 55k and 111k triangles (from high on the hat has every blade of its sedge); his shadow is a separate outline of 12k
// without a worker: here, in one go. For this moment the figure is the other one (who.js), nothing is drawn in between
function here(id, detail) { const was = DES; use(CAST[id]); try { return buildHero(detail); } finally { use(was); } }
// quality, id (cast/index.js) -> the model, or null if somebody else was asked for in the meantime. Only the last one is kept
export function prepareBody(quality, id = 'ichi') {
  if (job?.id === id) return job.done; job?.stop(); const detail = DETAIL(quality), J = job = { id };
  J.done = new Promise(done => {
    let w = null, url = '', over = false; const end = b => { if (over) return; over = true; clearTimeout(late); if (w) { w.terminate(); URL.revokeObjectURL(url); w = null; } done(b); }, self_ = () => { if (!over) end(here(id, detail)); };      // no worker, or it does not answer: do it here
    J.stop = () => end(null); const late = setTimeout(self_, 20000);
    try { url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })); w = new Worker(url); w.onmessage = e => end(e.data); w.onerror = e => { e.preventDefault?.(); self_(); }; w.postMessage({ detail, id }); } catch { self_(); }
  });
  return J.done;
}
