// Runs in a worker while the world is built (or somebody else runs) on the main thread: models one courier, answers with typed arrays (see Acc.pack in runner_mesh.js).
import { buildHero } from './runner_body.js';
import { become } from './cast/index.js';
self.onmessage = e => { become(e.data.id); const b = buildHero(e.data.detail); self.postMessage(b, [...b.attr.map(a => a[1].buffer), b.index.buffer]); };
