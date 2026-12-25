// Bundled OFL-1.1 fonts, cut down to the characters used in src/ by tools/fonts.py (run it after adding Japanese text with a new character;
// the build warns). Latin letters, digits and all kana are always there. Family names for canvas 2D and CSS:
//   'Fude' bold brush (shop curtains, banners, title) | 'Mincho' 800 engraved serif | 'Dela' fat gothic (posters, neon) | 'Reggae' wild festival lettering
//   'Gothic' 500 / 900 (user interface, modern signs) | 'Dot' dot matrix (LED boards)
import fude from '../fonts/fude.woff2';
import mincho from '../fonts/mincho.woff2';
import dela from '../fonts/dela.woff2';
import gothic5 from '../fonts/gothic-500.woff2';
import gothic9 from '../fonts/gothic-900.woff2';
import dot from '../fonts/dot.woff2';
import reggae from '../fonts/reggae.woff2';
const F = [['Fude', fude, 400], ['Mincho', mincho, 800], ['Dela', dela, 400], ['Reggae', reggae, 400], ['Gothic', gothic5, 500], ['Gothic', gothic9, 900], ['Dot', dot, 400]];
export async function loadFonts() { await Promise.all(F.map(async ([n, u, w]) => { try { const f = new FontFace(n, Uint8Array.from(atob(u.slice(u.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer, { weight: String(w) }); await f.load(); document.fonts.add(f); } catch (e) { console.warn('font', n, e.message); } })); }
