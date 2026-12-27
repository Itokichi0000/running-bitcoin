// The seven couriers as they look out of the shelf 飛脚 (menu.js): pictures of the real models, taken by tools/faces.mjs. Make them anew when a figure changes
import ichi from './faces/ichi.webp'; import tsugi from './faces/tsugi.webp'; import chahakobi from './faces/chahakobi.webp'; import tokei from './faces/tokei.webp'; import tomoshibi from './faces/tomoshibi.webp'; import hako from './faces/hako.webp'; import ito from './faces/ito.webp';
const pic = u => `<img class="who" alt="" src="${u}">`;
export const FACE = Object.fromEntries(Object.entries({ ichi, tsugi, chahakobi, tokei, tomoshibi, hako, ito }).map(([k, u]) => [k, pic(u)]));
