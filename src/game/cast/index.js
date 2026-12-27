// The couriers that can be bought, beside ICHI (壱). Each file is one table of what is different about him: who.js says what may stand in it.
import { ICHI, use } from '../who.js';
import tsugi from './tsugi.js';
import chahakobi from './chahakobi.js';
import tokei from './tokei.js';
import tomoshibi from './tomoshibi.js';
import hako from './hako.js';
import ito from './ito.js';

export const CAST = { ichi: ICHI, tsugi, chahakobi, tokei, tomoshibi, hako, ito };
export const become = id => use(Object.hasOwn(CAST, id) ? CAST[id] : ICHI);
