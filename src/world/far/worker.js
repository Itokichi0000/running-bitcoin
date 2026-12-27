// Builds one place of the canal that is on no map (make.js) beside the running game. { id, q, signs, lean, old } -> the arrays of its meshes and lamps
import { make, wrap } from './make.js';
import { setSigns } from '../signs.js';
import { FORMAT } from '../../gfx/geo.js';

onmessage = e => { const { id, q, signs, lean, old } = e.data; FORMAT.lean = lean; setSigns(signs); const [r, list] = wrap(make(id, q, old)); postMessage(r, list); };
