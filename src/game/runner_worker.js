// Runs in a worker while the world is built on the main thread: models the hero, answers with typed arrays (see Acc.pack in runner_mesh.js).
import { buildHero } from './runner_body.js';
self.onmessage = e => { const b = buildHero(e.data); self.postMessage(b, [...b.attr.map(a => a[1].buffer), b.index.buffer]); };
