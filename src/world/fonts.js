// Bundled OFL-1.1 fonts (latin subsets, inlined as data URLs). Family names usable in canvas 2D and CSS:
//   'Anton' (condensed poster) | 'Abril' (fat didone) | 'Alfa' (slab) | 'Lobster' (script) | 'Oswald' (condensed 600) |
//   'Inter' 500/800 (UI, LED ads) | 'Playfair' 700 (classic serif) | 'ShareMono' (terminal / LED ticker)
import anton from '../fonts/anton-latin-400-normal.woff2';
import abril from '../fonts/abril-fatface-latin-400-normal.woff2';
import alfa from '../fonts/alfa-slab-one-latin-400-normal.woff2';
import lobster from '../fonts/lobster-latin-400-normal.woff2';
import oswald from '../fonts/oswald-latin-600-normal.woff2';
import inter8 from '../fonts/inter-latin-800-normal.woff2';
import inter5 from '../fonts/inter-latin-500-normal.woff2';
import playfair from '../fonts/playfair-display-latin-700-normal.woff2';
import mono from '../fonts/share-tech-mono-latin-400-normal.woff2';
const F = [['Anton', anton, 400], ['Abril', abril, 400], ['Alfa', alfa, 400], ['Lobster', lobster, 400], ['Oswald', oswald, 600], ['Inter', inter8, 800], ['Inter', inter5, 500], ['Playfair', playfair, 700], ['ShareMono', mono, 400]];
export async function loadFonts() { await Promise.all(F.map(async ([n, u, w]) => { try { const f = new FontFace(n, Uint8Array.from(atob(u.slice(u.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer, { weight: String(w) }); await f.load(); document.fonts.add(f); } catch (e) { console.warn('font', n, e.message); } })); }
