// ---------------------------------------------------------------------------
// Train material: the uber-material plus train-only surfaces (ids >= 60), driven by a per-instance payload
//   vInst = (line 0..5 + 8 * roof type, kind 0 tail | 1 head | 2 parked  (+4: first car, +8: last car of a train), seed 0..1, car number)
// One program for every car / coin instance, one (non-instanced) for gantries and barriers.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { registerSign, signUV, bitcoinB } from '../world/signs.js';
import { makeRng } from '../util.js';

export const TS = { ROOF: 60, STRIPE: 61, LED: 62, BULLET: 63, LAMP: 64, WINDOW: 65, VENT: 67, CAB_GLASS: 68, HAZARD: 69, PLATE: 70, COIN: 71, BLINK: 72, COIN_FACE: 73, STEEL: 74, PAINT: 75, FLUTE: 76 };
export const ROOFS = 6;   // roof types, see roofSurf()

export const LINES = [
  { name: 'GENESIS LOCAL', color: '#ff7a12', glyph: 'B' },
  { name: 'MERKLE EXP', color: '#1f7dff', glyph: 'M' },
  { name: 'HALVING LOOP', color: '#ee2030', glyph: 'H' },
  { name: 'HODL LINE', color: '#8a45ff', glyph: 'N' },
  { name: 'LIGHTNING EXP', color: '#ffc400', glyph: '*' },
  { name: 'MEMPOOL SHUTTLE', color: '#18b957', glyph: 'S' },
];

// --- dot-matrix destination signs ------------------------------------------
const FONT = { A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141413E', E: '7F49494941', F: '7F09090901', G: '3E41415173', H: '7F0808087F', I: '00417F4100', J: '2040413F01', K: '7F08142241', L: '7F40404040', M: '7F021C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946', S: '2649494932', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', Y: '0304780403', Z: '6159494D43' };
const ROWMAP = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6];
function dotText(c, w, h, text, p) {
  const cols = Math.floor(w / p), rows = Math.floor(h / p); c.fillStyle = '#050302'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#1c1003'; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) c.fillRect(x * p + 1, y * p + 1, p - 2, p - 2);
  let x0 = Math.floor((cols - text.length * 6 + 1) / 2); const y0 = Math.floor((rows - ROWMAP.length) / 2);
  for (const ch of text) { const f = FONT[ch]; if (f) for (let i = 0; i < 5; i++) { const bits = parseInt(f.substr(i * 2, 2), 16); ROWMAP.forEach((r, j) => { if (!(bits >> r & 1)) return; const x = (x0 + i) * p, y = (y0 + j) * p; c.fillStyle = '#c96a00'; c.fillRect(x, y, p, p); c.fillStyle = '#ffb52a'; c.fillRect(x + .5, y + .5, p - 1, p - 1); c.fillStyle = '#ffe08a'; c.fillRect(x + 1.5, y + 1.5, p - 3, p - 3); }); } x0 += 6; }
}
LINES.forEach((l, i) => registerSign('tr-led-' + i, 480, 70, (c, w, h) => dotText(c, w, h, l.name, 5)));
registerSign('tr-bul', 576, 96, (c, w, h) => LINES.forEach((l, i) => { const x = i * 96 + 48; c.save(); c.beginPath(); c.rect(i * 96, 0, 96, 96); c.clip(); c.fillStyle = l.color; c.fillRect(i * 96, 0, 96, 96);
  const g = c.createRadialGradient(x, 48, 6, x, 48, 50); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(i * 96, 0, 96, 96); c.fillStyle = '#fff';
  if (l.glyph === 'B') bitcoinB(c, x, 48, 50); else if (l.glyph === '*') { c.fillStyle = '#17110a'; c.beginPath(); [[58, 12], [27, 53], [45, 53], [37, 85], [70, 41], [51, 41]].forEach(([a, b]) => c.lineTo(i * 96 + a, b)); c.fill(); }
  else { c.font = '800 62px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(l.glyph, x, 52); } c.restore(); }));
registerSign('tr-dig', 320, 44, (c, w, h) => { c.fillStyle = '#cfcbbd'; c.fillRect(0, 0, w, h); c.fillStyle = '#14130f'; c.font = '600 38px Oswald'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 10; i++) c.fillText(String(i), i * 32 + 16, 24); });

// --- passengers: 12 half figures, each 0.7 x 1.4 m: 0-4 seen from behind, 5-7 seated, facing us, 8-11 standing, one hand up at the pole --------------------------
// Natural proportions (160 px = 1 m): head 15 x 23 cm, sloping shoulders 42 cm wide, arms that hang free of the waist. Dark winter clothes; the light comes from the ceiling.
const SKINS = ['#d9ab86', '#c08c66', '#9a6646', '#6e452c', '#4a2d1e', '#cf9c78'], HAIR = ['#15110f', '#1f1712', '#33231a', '#533a26', '#7d6240', '#6d6964', '#0f0e0d'];
const COATS = ['#23262e', '#3b3531', '#2c3a48', '#4d463c', '#1d2129', '#5a5650', '#3a2f3a', '#31403a', '#6e675a', '#5b322c', '#26334a', '#454b52'];
function person(c, W, H, i, r, opt = {}) {
  const k = W / 112, cx = W / 2 + r.range(-3, 3) * k, coat = opt.coat || COATS[i % COATS.length], skin = opt.skin || r.pick(SKINS), hair = opt.hair || r.pick(HAIR), back = opt.back ?? i < 5, hy = r.range(27, 33) * k, sh = r.range(30, 35) * k, turn = back ? 0 : r.range(-3.5, 3.5) * k, up = opt.arm ?? i > 7, side = r.sign();
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round'; const ty = hy + 17 * k, tilt = r.range(-1.5, 1.5) * k;      // ty: base of the neck
  const limb = (pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(...pts[0]); for (let q = 1; q < pts.length; q++) c.lineTo(...pts[q]); c.stroke(); };
  // hanging arms first, they sit behind the chest; the gap to the waist is what makes it a body
  for (const s of [-1, 1]) if (!(up && s === side)) { const e = [cx + s * (sh + r.range(1, 5) * k), ty + 86 * k], hnd = [cx + s * (sh - r.range(4, 14) * k), ty + 138 * k]; limb([[cx + s * (sh - 7 * k), ty + 25 * k], e, hnd], 14 * k, coat); limb([[cx + s * (sh - 7 * k), ty + 25 * k], e, hnd], 14 * k, 'rgba(0,0,0,.28)'); }
  // trunk: trapezius slope, deltoids, chest, waist
  c.beginPath(); c.moveTo(cx - 6 * k, ty - 4 * k); c.bezierCurveTo(cx - 10 * k, ty + 5 * k, cx - sh * .6, ty + 7 * k, cx - sh + 3 * k, ty + 14 * k); c.quadraticCurveTo(cx - sh - 2 * k, ty + 19 * k, cx - sh, ty + 36 * k); c.bezierCurveTo(cx - sh + 7 * k, ty + 60 * k, cx - sh + 11 * k, ty + 84 * k, cx - sh + 8 * k, H);
  c.lineTo(cx + sh - 8 * k, H); c.bezierCurveTo(cx + sh - 11 * k, ty + 84 * k, cx + sh - 7 * k, ty + 60 * k, cx + sh, ty + 36 * k); c.quadraticCurveTo(cx + sh + 2 * k, ty + 19 * k, cx + sh - 3 * k, ty + 14 * k); c.bezierCurveTo(cx + sh * .6, ty + 7 * k, cx + 10 * k, ty + 5 * k, cx + 6 * k, ty - 4 * k); c.closePath(); c.fillStyle = coat; c.fill(); c.save(); c.clip();
  if (!back) { c.fillStyle = r.pick(['#8d8a82', '#1a1b1f', '#4b5a68', '#6d6455']); c.beginPath(); c.moveTo(cx - 7 * k + turn, ty - 3 * k); c.lineTo(cx + 7 * k + turn, ty - 3 * k); c.lineTo(cx + turn, ty + r.range(26, 62) * k); c.fill(); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(cx + turn, ty + 40 * k); c.lineTo(cx + turn, H); c.stroke(); }
  else { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(cx, ty + 14 * k); c.lineTo(cx + tilt, H); c.stroke(); }
  c.strokeStyle = 'rgba(0,0,0,.20)'; c.lineWidth = 2.2 * k; for (let q = 0; q < 6; q++) { const y = ty + r.range(30, 150) * k; c.beginPath(); c.moveTo(cx - sh * r(), y); c.quadraticCurveTo(cx, y + r.range(2, 12) * k, cx + sh * r(), y + r.range(-10, 10) * k); c.stroke(); }
  let g = c.createLinearGradient(cx - sh, 0, cx + sh, 0); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.3, 'rgba(0,0,0,.05)'); g.addColorStop(.6, 'rgba(255,240,215,.07)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  g = c.createLinearGradient(0, ty, 0, H); g.addColorStop(0, 'rgba(255,236,205,.30)'); g.addColorStop(.10, 'rgba(255,236,205,.10)'); g.addColorStop(.25, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.72)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (!opt.plain && r.chance(.45)) { limb([[cx - sh * .62, ty + 6 * k], [cx + (back ? -sh * .5 : sh * .7), ty + 100 * k]], 5 * k, r.pick(['#0f0f11', '#3a2a1c'])); if (back && r.chance(.6)) { c.fillStyle = r.pick(['#17191d', '#2b2a27', '#27303a']); c.beginPath(); c.roundRect(cx - 21 * k, ty + 22 * k, 42 * k, 68 * k, 9 * k); c.fill(); c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = 1.5 * k; c.stroke(); } }
  c.restore();
  // neck, head (a little turned), ears, hair
  const hx = cx + turn * .6 + tilt; c.fillStyle = skin; c.beginPath(); c.moveTo(cx - 6 * k, ty + 3 * k); c.lineTo(hx - 6 * k, hy + 4 * k); c.lineTo(hx + 6 * k, hy + 4 * k); c.lineTo(cx + 6 * k, ty + 3 * k); c.fill(); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(cx - 8 * k, hy + 9 * k, 16 * k, 10 * k);
  if (r.chance(.35) && !opt.plain) { c.fillStyle = r.pick(['#5a2f28', '#6f695c', '#22262c', '#3f4c56']); c.beginPath(); c.ellipse(cx, ty + 2 * k, 12 * k, 6.5 * k, 0, 0, 7); c.fill(); }       // scarf
  c.fillStyle = skin; c.beginPath(); c.ellipse(hx, hy, 11.2 * k, 16 * k, 0, 0, 7); c.fill(); if (!back) { c.beginPath(); c.ellipse(hx, hy + 8 * k, 7.5 * k, 9 * k, 0, 0, 7); c.fill(); } for (const s of [-1, 1]) { c.beginPath(); c.ellipse(hx + s * 11.5 * k, hy + 2 * k, 2.2 * k, 4 * k, 0, 0, 7); c.fill(); }
  const long = r.chance(.4) && !opt.plain; c.fillStyle = hair; c.beginPath();
  if (back) { c.ellipse(hx, hy - 2.5 * k, 12.6 * k, 15.5 * k, 0, 0, 7); c.fill(); if (long) { c.beginPath(); c.moveTo(hx - 12.5 * k, hy - 2 * k); c.quadraticCurveTo(hx - 15 * k, hy + 20 * k, hx - 10 * k, hy + 34 * k); c.quadraticCurveTo(hx, hy + 38 * k, hx + 10 * k, hy + 34 * k); c.quadraticCurveTo(hx + 15 * k, hy + 20 * k, hx + 12.5 * k, hy - 2 * k); c.fill(); } }
  else { c.moveTo(hx - 12.3 * k, hy + 1 * k); c.bezierCurveTo(hx - 14 * k, hy - 22 * k, hx + 14 * k, hy - 22 * k, hx + 12.3 * k, hy + 1 * k); c.quadraticCurveTo(hx + 10 * k, hy - 7 * k, hx + turn, hy - 9 * k); c.quadraticCurveTo(hx - 10 * k, hy - 7 * k, hx - 12.3 * k, hy + 1 * k); c.fill(); if (long) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(hx + s * 9 * k, hy - 9 * k); c.quadraticCurveTo(hx + s * 16 * k, hy + 6 * k, hx + s * 13 * k, hy + 30 * k); c.lineTo(hx + s * 7 * k, hy + 26 * k); c.quadraticCurveTo(hx + s * 11 * k, hy + 6 * k, hx + s * 9 * k, hy - 9 * k); c.fill(); }
    c.fillStyle = 'rgba(15,8,4,.55)'; for (const s of [-1, 1]) c.fillRect(hx + turn + s * 4.3 * k - 2 * k, hy + .5 * k, 4 * k, 1.8 * k); c.fillStyle = 'rgba(20,8,4,.28)'; c.fillRect(hx + turn - 1.2 * k, hy + 3 * k, 2.6 * k, 5 * k); c.fillRect(hx + turn - 3.5 * k, hy + 10.5 * k, 7 * k, 1.6 * k); }
  // the light from above: bright crown, dark jaw
  c.globalCompositeOperation = 'source-atop'; g = c.createLinearGradient(0, hy - 18 * k, 0, hy + 18 * k); g.addColorStop(0, 'rgba(255,232,200,.26)'); g.addColorStop(.3, 'rgba(255,232,200,.05)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = g; c.fillRect(hx - 18 * k, hy - 22 * k, 36 * k, 40 * k); c.globalCompositeOperation = 'source-over';
  if (opt.cap || (!opt.plain && r.chance(.22))) { c.fillStyle = opt.cap || r.pick(['#1b1e24', '#4a2723', '#2e3a33', '#55504a']); c.beginPath(); c.moveTo(hx - 13 * k, hy - 5 * k); c.bezierCurveTo(hx - 14 * k, hy - 24 * k, hx + 14 * k, hy - 24 * k, hx + 13 * k, hy - 5 * k); c.closePath(); c.fill(); if (opt.cap) c.fillRect(hx - 14 * k, hy - 7 * k, 28 * k, 4 * k); else { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(hx - 13 * k, hy - 9 * k, 26 * k, 5 * k); } }
  if (up) { const s = side, S = [cx + s * (sh - 7 * k), ty + 22 * k], E = [cx + s * (sh + 9 * k), ty + 6 * k], N = [cx + s * (sh + 6 * k), hy - 20 * k]; limb([S, E, N], 12 * k, coat); limb([S, E], 12 * k, 'rgba(0,0,0,.25)'); limb([N, [N[0] - s * k, N[1] - 5 * k]], 8 * k, skin); }
  else if (!back && !opt.plain) { limb([[cx - 12 * k, ty + 82 * k], [cx + 3 * k, ty + 70 * k]], 7 * k, skin); c.fillStyle = '#0c0d10'; c.fillRect(cx - 4 * k, ty + 52 * k, 11 * k, 20 * k); c.fillStyle = '#9fb7cc'; c.fillRect(cx - 2.5 * k, ty + 54 * k, 8 * k, 15 * k); }       // reading the phone
  c.restore();
}
registerSign('tr-pax', 1344, 224, (c, w, h) => { const r = makeRng(77); for (let i = 0; i < 12; i++) { c.save(); c.translate(i * 112, 0); c.beginPath(); c.rect(1, 0, 110, h); c.clip(); person(c, 112, 224, i, r); c.restore(); } });
registerSign('tr-drv', 176, 240, (c, w, h) => { const r = makeRng(5); person(c, w, h, 2, r, { coat: '#b9b3a4', skin: '#c99672', hair: '#2c1e16', cap: '#27303f', back: false, arm: false, plain: true }); });
// coin relief (far LOD): white = raised
registerSign('tr-coin', 192, 192, (c, w) => { c.fillStyle = '#5a5a5a'; c.fillRect(0, 0, w, w); c.strokeStyle = '#fff'; c.lineWidth = 15; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 9, 0, 7); c.stroke(); c.filter = 'blur(1.5px)'; c.fillStyle = '#141414'; bitcoinB(c, w / 2 + 5, w / 2 + 6, 92); c.filter = 'none'; c.fillStyle = '#fff'; bitcoinB(c, w / 2, w / 2, 92); });

// ---------------------------------------------------------------------------
const lin = hex => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
const PARS = /* glsl */`
uniform vec4 uPax, uBul, uDig, uDrv, uCoinT, uLed[6];
#define COIN_GAIN .55
const vec3 LINE_C[6] = vec3[6](${LINES.map(l => lin(l.color)).join(',')});
vec4 atl(vec4 r, vec2 p, vec2 dx, vec2 dy){ vec2 s = r.zw-r.xy; return textureGrad(uSignTex, r.xy+s*clamp(p,0.,1.), dx*s, dy*s); }
// Lit interior of a car, traced in car space from the glass. Box |x|<1.42, floor 1.08, ceiling 3.4, z -17..-0.2. We look down into it from another roof; true perspective would show
// little but floor and coats, so the ray is flattened: heads, the far windows and the lamps come into view, like from a platform.
// One row of people in the plane x = px: cells of .74 m, tiles w0 .. w0+wn-1 of the atlas, base = height of the lower edge
vec4 paxPlane(float px, vec3 ro, vec3 rd, float t, float base, float seed, float dens, float w0, float wn, vec2 dx, vec2 dy, float dist){
  float tp = (px-ro.x)/(abs(rd.x)<1e-3 ? 1e-3 : rd.x); if (tp < 0. || tp > t) return vec4(0.);
  vec3 h = ro+rd*tp; float q = h.z/.74+seed*13.; float c = floor(q); vec2 r = hash22(vec2(c, seed*97.+px*3.));
  float py = (h.y-base-.15*(r.y-.5))/1.4; if (r.x > dens || py > .995 || py < 0.) return vec4(0.);
  float w = w0+floor(hash12(vec2(c*3.1+px, seed*41.))*wn); float k = 1.+tp/dist;
  float fx = fract(q); if (hash11(c+seed)>.5) fx = 1.-fx;
  vec2 gx = vec2(dx.x/.74/12., dx.y/1.4)*k, gy = vec2(dy.x/.74/12., dy.y/1.4)*k;
  vec4 p = atl(uPax, vec2((w+clamp(fx,.02,.98))/12., py), gx, gy); p.rgb *= .40+1.1*smoothstep(1.4,2.4,h.y); return p;       // light falls from the ceiling
}
float winMask(float z){ z = -z; float a = step(4.25,z)*step(z,7.25)+step(9.95,z)*step(z,12.95)+step(.5,z)*step(z,1.7)+step(15.5,z)*step(z,16.7);
  float d = min(min(abs(z-3.),abs(z-8.6)),abs(z-14.2)); return a+step(.12,d)*step(d,.52); }
vec3 carInterior(vec3 ro, vec3 rd, float seed, vec2 dx, vec2 dy, float dist){
  rd = normalize(vec3(rd.x, rd.y*.34, rd.z)); float sx = ro.x > 0. ? 1. : -1.; float full = .40+.42*hash11(seed*57.3);        // how full the car is
  vec3 lo = vec3(-1.42,1.08,-17.), hi = vec3(1.42,3.4,-.2); vec3 q = vec3(abs(rd.x)<1e-4?1e-4:rd.x, abs(rd.y)<1e-4?1e-4:rd.y, abs(rd.z)<1e-4?1e-4:rd.z);
  vec3 t3 = (mix(lo,hi,step(0.,q))-ro)/q; float t = min(t3.x,min(t3.y,t3.z)); vec3 h = ro+rd*t; vec3 c; float lamp = smoothstep(.55,.0,abs(fract(h.z/1.6)-.5)-.12);
  if (t == t3.y) c = rd.y > 0. ? vec3(.21,.19,.155)+vec3(3.4,2.9,2.1)*smoothstep(.13,.1,abs(abs(h.x)-.66))*step(.07,fract(h.z/1.6)) : vec3(.050,.046,.040)+vec3(.085,.070,.048)*lamp*smoothstep(.9,.1,abs(h.x));
  else if (t == t3.x) { float y = h.y; c = vec3(.062,.048,.032)*(.60+.55*lamp);                                      // (heights of the far wall are pressed together to fit the flattened view: seats, windows, lamp strip)
    float w = winMask(h.z)*smoothstep(1.56,1.58,y)*smoothstep(2.10,2.08,y); c = mix(c, vec3(.034,.036,.040)*(.45+1.1*hash12(vec2(floor(h.z/.73),seed*31.)))*(.7+.6*smoothstep(1.56,2.08,y)), w);            // the far windows: a strip of evening street
    c += vec3(1.3,.94,.52)*smoothstep(2.150,2.162,y)*smoothstep(2.206,2.194,y)*step(.05,fract(h.z/1.6));
    float door = step(min(min(abs(h.z+3.),abs(h.z+8.6)),abs(h.z+14.2)),.75), seat = step(y,1.50)*(1.-door); c = mix(c, mix(vec3(.026,.023,.021),vec3(.062,.028,.014),step(.5,hash11(floor(seed*7.))))*(.8+.2*step(.06,fract(h.z/.46))), seat); }
  else c = vec3(.058,.045,.030)*mix(1.,.35,step(abs(h.x),.4)*step(h.y,2.95));
  c *= .55+.55*smoothstep(1.1,2.3,h.y);
  // from far to near: people on the far bench, poles, people standing in the aisle, seat backs with the heads of those who sit with their backs to us
  vec4 p = paxPlane(-1.0*sx, ro, rd, t, .80, seed, full*1.1, 5., 3., dx, dy, dist); c = mix(c, p.rgb*vec3(1.,.90,.76)*.80, p.a);
  float tp = (.1*sx-ro.x)/q.x; vec3 hp = ro+rd*tp; if (tp>0. && tp<t) c = mix(c, vec3(.46,.42,.35)*(.5+.5*smoothstep(1.6,2.8,hp.y)), smoothstep(.024,.012,abs(fract(hp.z/1.9)-.5)*1.9)*.85);
  p = paxPlane(.05*sx, ro, rd, t, 1.16, seed+.31, full*.70, 8., 4., dx, dy, dist); c = mix(c, p.rgb*vec3(1.,.91,.78)*.92, p.a);
  p = paxPlane(1.02*sx, ro, rd, t, 1.06, seed+.57, full, 0., 5., dx, dy, dist); c = mix(c, p.rgb*vec3(1.,.92,.82)*.62, p.a);
  tp = (1.18*sx-ro.x)/q.x; hp = ro+rd*tp; if (tp>0. && tp<t) { float dz = min(min(abs(hp.z+3.),abs(hp.z+8.6)),abs(hp.z+14.2)), f = abs(fract(hp.z/.49)-.5); c = mix(c, vec3(.020,.018,.017)+vec3(.05,.045,.035)*smoothstep(2.02,2.07,hp.y), smoothstep(2.085,2.07,hp.y+smoothstep(.40,.5,f)*.05)*step(.80,dz)); }
  return c;
}
// The side of a car. It is brushed along the car, so it smears everything it mirrors from top to bottom: sky from above, the dark deck from below, and the lit shops of the street go by as soft
// upright patches. A probe in the middle of the street knows none of that, it only gives one brown tone.
void sideLight(inout Surf s, vec3 V, vec3 Ng, bool flute, float st, float pz, float py, float dist){
  ZoneInfo zi = zoneAt(vWPos.z); bool inside = zi.indoorW > 0. && abs(vWPos.x) < zi.indoorW && vWPos.y < zi.indoorH; float y = vOPos.y, u = -vOPos.z, up = smoothstep(.95,3.35,y); vec3 F = mix(vec3(.04), s.albedo, s.metal);
  // shadow lines: around the doors, under and over the windows, and where two sheets meet
  float dd = min(min(abs(u-3.),abs(u-8.6)),abs(u-14.2)), ln = max(cov(dd,.682,.698,pz), max(cov(y,1.852,1.866,py), cov(y,2.905,2.917,py)*step(.70,dd))); ln = max(ln, covP(u-5.8,5.6,-.005,.005,pz)*step(2.93,y)*.8); s.albedo *= 1.-.72*ln; s.ao *= 1.-.5*ln;
  s.albedo *= mix(.62,1.16,up)*(1.+.22*(st-.5));
  if (inside) return;
  vec3 sky = envDiff(normalize(vec3(Ng.x*.6,1.,-.25)), zi); s.emissive += F*sky*(flute ? .16 : mix(.05,.34,up*up))*s.ao*(1.-.7*ln);
  if (zi.occH > 1. && dist < 120.) { vec3 R = reflect(-V, Ng); float k = (15.-vWPos.x*sign(R.x))/max(abs(R.x),.10), z = vWPos.z+R.z*k; float a = vnoise(vec2(z*.21,3.7)), b = vnoise(vec2(z*.083,sign(R.x)*9.1+1.3)); vec3 c = mix(vec3(1.,.70,.40), b > .5 ? vec3(1.,.30,.22) : vec3(.35,.80,.95), smoothstep(.60,.72,vnoise(vec2(z*.13,21.)))*.7);
    s.emissive += F*c*smoothstep(.50,.80,a)*(.10+.30*b)*(1.-.45*up)*exp(-dist*.012)*s.ao*(1.-.7*ln)*(1.+.8*(st-.5)); }
}
// driver's cab seen through the windscreen (front face at z ~ 0)
vec3 cabInterior(vec3 ro, vec3 rd, float seed, vec2 dx, vec2 dy, float dist){
  vec3 lo = vec3(-1.4,1.2,-1.75), hi = vec3(1.4,3.3,0.); vec3 q = vec3(abs(rd.x)<1e-4?1e-4:rd.x, abs(rd.y)<1e-4?1e-4:rd.y, min(rd.z,-1e-3));
  vec3 t3 = (mix(lo,hi,step(0.,q))-ro)/q; float t = min(t3.x,min(t3.y,t3.z)); vec3 h = ro+rd*t; vec3 c = vec3(.062,.058,.046);
  if (t == t3.z) { c = mix(vec3(.040,.038,.030), vec3(.085,.078,.058), smoothstep(1.3,3.1,h.y)); float d = step(abs(h.x-.18),.34); c *= 1.-.35*d; c = mix(c, vec3(.26,.22,.14)*(.7+.6*smoothstep(2.35,2.85,h.y)), d*step(abs(h.x-.18),.2)*step(2.35,h.y)*step(h.y,2.85)); c = mix(c, vec3(.12,.10,.07)*(.4+hash12(floor(h.xy*vec2(9.,14.)))), step(.62,h.x)*step(h.x,1.22)*step(1.9,h.y)*step(h.y,2.7)*.8); }
  else if (t == t3.y) c = rd.y > 0. ? vec3(.10,.095,.075)+vec3(.8,.7,.5)*step(length(h.xz-vec2(.5,-1.)),.12) : vec3(.02);
  float ts = (-.62-ro.z)/q.z; vec3 hs = ro+rd*ts; vec2 k = vec2(1.)*(1.+ts/dist);
  if (ts > 0. && ts < t) { vec2 p = vec2((hs.x+.86)/.94+.5, (hs.y-1.50)/1.282); if (p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.) { vec4 d = atl(uDrv, p, vec2(dx.x/.94,dx.y/1.282)*k, vec2(dy.x/.94,dy.y/1.282)*k); c = mix(c, d.rgb*vec3(.34,.31,.24), d.a); } }
  float tc = (-.28-ro.z)/q.z; vec3 hc = ro+rd*tc; if (tc < t && hc.y < 1.98+.03*step(hc.x,-.3)) { c = vec3(.035,.035,.036); c += vec3(.02,.5,.35)*step(abs(hc.x+.55),.12)*step(abs(hc.y-1.9),.04)*.6; c += vec3(.9,.3,.02)*step(.8,hash12(floor(hc.xy*28.)))*step(abs(hc.y-1.88),.05)*step(abs(hc.x+.9),.2)*.6; }
  return c;
}
`;
// The whole roof sheet in car space: x across, u along the car (0 = near end). Everything is box filtered with the pixel footprint pw, so one shader serves all distances.
// type 0 single ribs, two fan wells | 1 rib pairs, long narrow grilles | 2 single ribs, wide grille | 3 rib pairs, small vents, hatch | 4 fine ribs, hatches | 5 enamelled, rib pairs, grille
const ROOF = /* glsl */`
#define SUN_GAIN 1.1
void roofSurf(inout Surf s, int t, float seed, vec3 V, vec3 Ng, vec3 dpx, vec3 dpy, float dist){
  float x = vOPos.x, u = -vOPos.z, a = abs(x), sx = x < 0. ? -1. : 1.; vec2 pw = max(vec2(abs(dpx.x)+abs(dpy.x), abs(dpx.z)+abs(dpy.z)), vec2(1e-4)); float py = max(abs(dpx.y)+abs(dpy.y), 1e-4);
  bool pairs = t == 1 || t == 3 || t == 5; float sh = smoothstep(1.10, 1.16, a);                 // sh: on the rounded shoulder
  // --- sheet: rolled stainless, brushed along the car, six panels per car that sit at very slightly different angles
  vec2 q = vUv+vec2(seed*37., seed*91.); surfLib(s, 18, q, .5); float fade = exp(-dist*.022), pn = floor(u/2.867)+seed*50.; vec3 ph = hash32(vec2(pn, sx*.5+3.))-.5;
  float st = vnoise(vec2(q.x*31., q.y*.28))*.55+vnoise(vec2(q.x*9., q.y*.16))*.45, cl = vnoise(q*vec2(1.3,.31)+3.)*.65+vnoise(q*vec2(3.1,.8)+17.)*.35; float dirt = smoothstep(.36,.86, st*.22+cl*.80);
  vec2 k = q*vec2(1.55,.42); float w0 = vnoise(k+5.); vec2 wv = vec2(vnoise(k+vec2(5.3,5.))-w0, vnoise(k+vec2(5.,5.3))-w0);
  vec3 N = normalize(mix(Ng,s.N,.22)+vec3(wv.x*.014+ph.x*.010, 0., wv.y*.010+ph.y*.008)*fade);
  float gz = 1.-smoothstep(.12,.60,dot(V,Ng)); vec3 alb = mix(s.albedo, mix(vec3(.600,.590,.630), vec3(.695,.675,.690), gz), .88)*mix(1.10,.80,dirt)*(1.+.14*ph.z)*(1.+.16*(st-.5)); float metal = mix(.92,.78,dirt), rough = s.rough*.14+.082+.080*dirt, coat = 0.;
  // the sheet bulges a little between two ribs and carries fine brush lines: what it mirrors, the sun above all, breaks into streaks along the car
  float bay = pairs ? (a < .385 ? x/.77 : a < .82 ? (a-.6025)/.435*sx : 0.) : t == 4 ? fract(x/.16+.5)-.5 : fract(x/.26+.5)-.5; N = normalize(N+vec3((bay*.075+(st-.5)*.035*saturate(1.5-pw.x/.012))*saturate(1.6-pw.x/.09)*(1.-sh),0.,0.));
  if (t == 5) { vec3 h = hash32(vec2(floor(seed*91.),7.)); vec3 c = h.x < .4 ? vec3(.058,.066,.080) : h.x < .7 ? vec3(.098,.092,.092) : vec3(.066,.060,.066); float wn = smoothstep(.55,.85,cl*.7+st*.35); c = mix(c, vec3(dot(c,vec3(.4)))+.03, .35*wn); alb = mix(c, alb, sh); metal *= sh; rough = mix(.30+.16*wn, rough, sh); coat = (1.-sh)*(.55-.35*wn); }
  // shoulders: coarser brushing, warm run-off stains
  float stain = smoothstep(.46,.78, vnoise(vec2(u*.42+seed*60., sx*5.))*.62+vnoise(vec2(u*2.6, sx*9.+seed*9.))*.38)*smoothstep(1.0,1.30,a); alb = mix(alb, alb*.66+vec3(.030,.028,.026), sh*.92); alb *= mix(vec3(1.), vec3(.72,.56,.44), stain*.8); rough += .10*sh+.10*stain; metal *= 1.-.25*stain;
  float ao = 1., seam = 0.; vec3 add = vec3(0.);
  // --- where the ribs are interrupted, and what sits there
  float c0 = u < 8.6 ? 4.5 : 12.7, e = u-c0; vec2 gh = vec2(0.); float hole = 0.;
  if (t == 0) hole = step(abs(e),1.17)*step(a,.80); else if (t == 1) gh = vec2(.225,1.18); else if (t == 2) { e = u-8.6; gh = vec2(.475,1.60); hole = step(abs(e),1.66)*step(a,.53); }
  else if (t == 3) gh = vec2(.29,.52); else if (t == 5) { e = u-8.6; gh = vec2(.225,1.45); } float ae = abs(e);
  // --- ribs: d = signed distance to the nearest one, w = half width
  float w = .0078, d = 9.; if (t == 4) { d = (fract(x/.16)-.5)*.16; w = .0050; if (a > 1.05) d = 9.; } else if (!pairs) { d = (fract(x/.26)-.5)*.26; if (a > 1.05) d = 9.; } else { float p = a < .60 ? .385 : .82, o = a-p; d = (abs(o)-.033)*(o < 0. ? -1. : 1.)*sx; w = .0068; }
  if (hole > .5) d = 9.; { float g = a-1.085; if (abs(g) < .03) { d = g*sx; w = .010; } } d = abs(u-8.6) > 8.79 ? 9. : d; float ad = abs(d);
  // a rib = a narrow round crest in a folded groove. The groove is what one sees in the shade (a dark line in the mirror), the crest only where the sun meets it (a bright thread beside that line)
  w *= .62; float rib = cov(ad,-w,w,pw.x), foot = cov(ad,w,w+.009,pw.x)+cov(ad,w+.009,w+.018,pw.x)*.45, near = 1.-smoothstep(.65,1.7,pw.x/(2.*w)); float tt = clamp(d/w,-1.,1.);
  // --- transverse joints with a rolled lip and rivets
  float su = mod(u+.001,2.867); if (hole < .5 && !(gh.x > 0. && a < gh.x+.04 && ae < gh.y+.04)) { seam = cov(su,0.,.0045,pw.y); float lip = cov(su,.0045,.020,pw.y)*(1.-rib); N = normalize(N+vec3(0.,0.,.22*lip*saturate(2.-pw.y/.02))); ao *= 1.-.55*seam;
    vec2 bp = vec2((fract(x/.13+.5)-.5)*.13, su-.045); float bo = 1.-smoothstep(.0065-pw.x*.5, .0065+pw.x*.5, length(bp)); bo *= saturate(1.6-pw.x/.012)*step(a,1.05)*step(su,.08); N = normalize(N+vec3(bp.x,0.,bp.y)*70.*bo); alb *= 1.-.35*bo; }
  // short expansion slots beside the pairs, hatch covers
  if (pairs) { float o = cov(a,.322,.334,pw.x)*covP(u+seed*3.,5.733,1.0,1.30,pw.y)*step(gh.x+.05,.30); alb *= 1.-.94*o; ao *= 1.-.8*o; metal *= 1.-o; }
  if (t == 3 || t == 4) { float c1 = t == 3 ? 8.6 : (u < 8.6 ? 4.4 : 12.8); vec2 h = vec2(a-.27, abs(u-c1)-.46)+.05; float sd = length(max(h,0.))+min(max(h.x,h.y),0.)-.05, wd = max(pw.x,pw.y*.7);
    if (sd < .03) { float l = cov(sd,-.0055,.0045,wd), bv = cov(sd,-.026,-.0055,wd); vec2 g = h.x > h.y ? vec2(sx,0.) : vec2(0.,sign(c1-u)); if (sd < 0.) { rib = 0.; foot = 0.; near = 0.; } N = normalize(N+vec3(g.x,0.,g.y)*.35*bv*saturate(1.6-wd/.02)); ao *= 1.-.75*l; alb *= 1.-.8*l; metal *= 1.-.8*l; rough += .06*step(sd,0.);
      float bo = 1.-smoothstep(.013-wd*.5,.013+wd*.5,length(vec2(a-.215,abs(u-c1)-.40))); alb *= 1.-.55*bo; ao *= 1.-.3*bo; } }
  N = normalize(mix(N, normalize(vec3(tt*1.05, sqrt(1.02-tt*tt*.96), 0.)+Ng*vec3(1.,0.,0.)*sh), rib*near)); foot = min(foot,1.);
  ZoneInfo zi = zoneAt(vWPos.z); bool inside = zi.indoorW > 0. && abs(vWPos.x) < zi.indoorW && vWPos.y < zi.indoorH;
  float lit = rib+foot > .004 && !inside && t != 5 ? shadow1(vWPos+vec3(0.,.06,0.)) : 0.;
  rough = mix(rough, .27, rib*.85); if (t != 5) metal = mix(metal, mix(.75,.42,lit), rib); alb = mix(alb, mix(alb*.52, vec3(.84,.80,.75), lit), rib*(t == 5 ? .2 : .92)); alb *= 1.-.74*foot; ao *= 1.-.55*foot; metal *= 1.-.4*foot;
  if (rib*(1.-near)*lit > .004) {       // ribs thinner than a pixel: average sun glint of a round bar along the car. No bar is straight: the thread swells and breaks off, another way on every rib
    float br = vnoise(vec2(u*.62+seed*31., floor(x/.13+.5)*7.3))*.6+vnoise(vec2(u*2.3+seed*17., floor(x/.13+.5)*5.1))*.4; br = .25+1.25*smoothstep(.30,.72,br+ph.x*.18);
    vec3 H = normalize(uSunDir+V); float hl = length(H.xy), nl = saturate(dot(H.xy/hl, uSunDir.xy)); add += uSunColor*lit*br*nl*D_GGX(hl,.11)*.0115/max(dot(V,Ng),.18)*rib*(1.-near)*vec3(.50,.44,.36); }
  // fine pressed lines low on the shoulder
  if (a > 1.2) { float yy = vOPos.y, f = covP(yy-3.440,.022,0.,.008,py)*step(3.440,yy)*step(yy,3.506), h = covP(yy-3.440,.022,.008,.016,py)*step(3.440,yy)*step(yy,3.506); alb *= 1.-.55*f; ao *= 1.-.4*f; N = normalize(N+vec3(0.,.45*h*saturate(1.8-py/.012),0.)); float r = cov(yy,3.396,3.408,py); alb *= 1.-.85*r; ao *= 1.-.7*r; metal *= 1.-r; }
  // --- slatted grille: bars along the car over a deep well
  if (gh.x > 0. && a < gh.x+.05 && ae < gh.y+.05) {
    float fr = max(a-gh.x, ae-gh.y), wd = a-gh.x > ae-gh.y ? pw.x : pw.y, in_ = cov(fr,-9.,0.,wd), rim = cov(fr,0.,.022,wd), out_ = cov(fr,.022,.032,wd);
    float P = t == 2 ? .038 : .0281, res = 1.-smoothstep(.45,1.2,pw.x/P), f = fract(x/P), bar = covP(x,P,P*.32,P*.68,pw.x), cr = covP(e,t == 2 ? .20 : .59,-.008,.008,pw.y)*.55; float m = max(bar,cr);
    vec3 rd = -V; float dx = rd.x/max(-rd.y,.08), side = covP(x+dx*.016,P,P*.32,P*.68,pw.x); vec3 well = vec3(.0045,.005,.006)+vec3(.075,.078,.085)*side*.55*(1.-bar); float edge = smoothstep(0.,.05,-fr);
    vec3 ga = mix(well, vec3(.13,.135,.145)*(.35+.65*edge), m); alb = mix(alb, ga, in_); metal = mix(metal, .45*m, in_); rough = mix(rough, mix(.90,.55,m), in_); ao = mix(ao, mix(.22,1.,m)*(.4+.6*edge), in_); coat *= 1.-in_; add *= 1.-in_;
    N = normalize(mix(N, normalize(vec3((f-.5)*2.2*res,1.,0.)), in_*m)); vec2 g = a-gh.x > ae-gh.y ? vec2(sx,0.) : vec2(0.,sign(-e)); alb = mix(alb, vec3(.40,.41,.43), rim); rough = mix(rough,.26,rim); N = normalize(N+vec3(g.x,0.,g.y)*(smoothstep(.011,.022,fr)-smoothstep(.011,.0,fr))*.8*rim*saturate(1.5-wd/.015)); alb *= 1.-.75*out_; ao *= 1.-.6*out_;
  }
  // --- pair of fan wells in a flat panel: slim steel ring, dark shallow well, turning blades under guard bars that run along the car
  if (t == 0 && a < .82 && ae < 1.22) {
    float bx = max(a-.80, ae-1.17), wb = a-.80 > ae-1.17 ? pw.x : pw.y, ln = cov(bx,-.006,.004,wb); alb *= 1.-.7*ln; ao *= 1.-.5*ln; float sl = covP(x,.036,0.,.018,pw.x)*cov(ae,1.075,1.125,pw.y)*step(a,.74); alb *= 1.-.85*sl; ao *= 1.-.6*sl; metal *= 1.-.8*sl;
    float se = e < 0. ? -1. : 1.; vec2 p = vec2(x, e-se*.53); float r = length(p), wr = max(pw.x,pw.y*.75), in_ = 1.-smoothstep(.405-wr*.5,.405+wr*.5,r);
    if (r < .50) { vec2 rd = vec2(-V.x, V.z)/max(V.y,.14); vec2 b = p+rd*.045; float rb = length(b), an = atan(b.y,b.x)*se+uTime*1.6+seed*20.; float f = fract((an+rb*1.3)*.7957747), bl = smoothstep(0.,.06+wr,f)*(1.-smoothstep(.60,.68+wr,f)), hub = 1.-smoothstep(.095,.095+wr,rb);
      vec3 deep = mix(vec3(.006,.007,.008), vec3(.105,.11,.125)*(.25+1.15*f*f), bl*smoothstep(.40,.30,rb)); deep = mix(deep, vec3(.20,.205,.22)*(1.25-rb*7.), hub); float wall = smoothstep(.385,.41,rb); deep = mix(deep, vec3(.10,.10,.11)*(.35+1.1*saturate(dot(b/max(rb,.01),vec2(.35,.9)))), wall); deep *= mix(1.,.6,smoothstep(.20,.40,rb)*(1.-wall));
      float gd = max(covP(p.x,.066,-.0040,.0040,pw.x), cov(abs(r-.21),-9.,.0035,wr)*.8); vec3 fa = mix(deep, vec3(.20,.205,.22), gd);
      alb = mix(alb, fa, in_); metal = mix(metal, .85*gd, in_); rough = mix(rough, mix(.75,.42,gd), in_); ao = mix(ao, mix(.45,1.,gd), in_); add *= 1.-in_; coat *= 1.-in_; vec3 Nb = normalize(vec3(.22*bl*(1.-gd)*sin(an),1.,.22*bl*(1.-gd)*cos(an))); N = normalize(mix(N, Nb, in_));
      float rg = cov(r,.405,.440,wr), ro = cov(r,.440,.456,wr); vec2 g = p/max(r,.01); alb = mix(alb, vec3(.46,.47,.49), rg); metal = mix(metal,.9,rg); rough = mix(rough,.26,rg); ao = mix(ao,1.,rg); N = normalize(mix(N, normalize(vec3(g.x,0.,-g.y)*((r-.4225)/.0175)*.55*saturate(1.5-wr/.022)+vec3(0.,1.,0.)), rg)); alb *= 1.-.75*ro; ao *= 1.-.65*ro; }
  }
  // soot and shade right beside the hoops
  float en = min(u+.25, 17.45-u); ao *= mix(.45,1.,smoothstep(0.,.05,en)); alb *= mix(.80,1.,smoothstep(.0,.35,en));
  s.albedo = alb*vCol.rgb; s.metal = metal; s.rough = clamp(rough+(vMat.z-128.)/128.,.06,1.); s.N = N; s.ao = ao*vCol.a; s.coat = coat;
  // The low sun: shade() gives it a GGX lobe whose tail turns half a roof white. Take that lobe out and put in the one of brushed sheet: narrow across the car, long along it, never brighter than the disk in a dull mirror
  { vec3 dx = dFdx(N), dy = dFdy(N); float nl = dot(N,uSunDir), near2 = 1.-smoothstep(190.,235.,dist); if (nl > 0. && near2 > 0. && !inside) {
    float a1 = max(s.rough*s.rough,.003), nv = max(dot(N,V),1e-3); a1 = sqrt(a1*a1+min(.35*(dot(dx,dx)+dot(dy,dy)),.16)); vec3 H = normalize(uSunDir+V), F = F_Sch(mix(vec3(s.f0),s.albedo,s.metal), saturate(dot(V,H)))*(1.-(.04+.96*pow(1.-nv,5.))*coat);
    float g0 = D_GGX(saturate(dot(N,H)),max(a1,.012))*V_Smith(nv,nl,a1)*nl; if (g0 > .01) {
      vec2 th = H.xz/max(H.y,.05)-N.xz/max(N.y,.05), sg = vec2(.030,.095)+min(length(dx)+length(dy),.12)*.5; float g1 = SUN_GAIN*exp(-sq(th.x/sg.x)-sq(th.y/sg.y))*(.45+1.1*st)+.012*exp(-dot(th,th)*30.);
      add += (g1-g0)*F*uSunColor*sunShadow(vWPos, dot(Ng,uSunDir) < 0. ? -Ng : Ng, gl_FragCoord.xy)*near2; } } }
  s.emissive = add;
}
`;
const SURF = (inst) => /* glsl */`
  int id = int(vMat.x+.5); float em = vMat.y/255.; em = em*em*60.;
  ${inst ? 'vec4 I = vInst; int roofT = int(I.x*.125+.01); I.x -= 8.*float(roofT); I.y = mod(I.y+.01,4.)-.01;' : 'vec4 I = vec4(0.,0.,vSeed,981.); int roofT = 0;'}
  vec3 dpx = dFdx(vOPos), dpy = dFdy(vOPos); vec2 fuv = fwidth(vUv); float dist = length(cameraPosition-vWPos);
  if (id < 40) {
    surfLib(s, id, vUv, 1.); s.albedo *= vCol.rgb; s.rough = clamp(s.rough+(vMat.z-128.)/128., .04, 1.); s.emissive = vCol.rgb*em;
  } else if (id < 60) specialSurf(s, id, V, Ng, em);
  else if (id == ${TS.ROOF}) roofSurf(s, roofT, I.z, V, Ng, dpx, dpy, dist);
  else if (id == ${TS.STEEL} || id == ${TS.FLUTE}) {   // weathered stainless: brushed along the car, long streaks, dull patches, slight oil-canning
    vec2 q = (vUv+vec2(I.z*37., I.z*91.)).yx+vec2(0.,vSeed*40.); surfLib(s, 20, q, .5); float fade = exp(-dist*.022);
    float st = vnoise(vec2(q.x*31., q.y*.28))*.55+vnoise(vec2(q.x*9., q.y*.16))*.45, cl = vnoise(q*vec2(1.3,.31)+3.)*.65+vnoise(q*vec2(3.1,.8)+17.)*.35, dirt = smoothstep(.34,.84, st*.20+cl*.82);
    vec2 k = q*vec2(1.55,.42); float w0 = vnoise(k+5.); vec2 w = vec2(vnoise(k+vec2(5.3,5.))-w0, vnoise(k+vec2(5.,5.3))-w0); s.N = normalize(mix(Ng,s.N,.6)+vec3(0., w.x*.04, w.y*.04)*fade);
    s.albedo = mix(s.albedo, vec3(.50,.51,.53), .62)*vCol.rgb*mix(1.12,.93,dirt); s.metal = mix(.84,.70,dirt); s.rough = clamp(s.rough*.2+.24+.075*dirt+(vMat.z-128.)/128., .06, 1.); s.emissive = vec3(0.);
    if (id == ${TS.FLUTE}) { float P = .098, py = max(abs(dpx.y)+abs(dpy.y),1e-4), f = fract((vOPos.y-1.0)/P), t = clamp((f-.58)/.40,-1.,1.), g = covP(vOPos.y-1.0,P,0.,P*.19,py), r = 1.-smoothstep(.35,1.1,py/P); s.N = normalize(s.N+vec3(0.,(t+.10)*.95*(1.-g)*r,0.)); s.albedo = mix(s.albedo*mix(.80,1.50,smoothstep(-.4,.7,t)), s.albedo*.08, g)*(1.-.10*(1.-r)); s.metal *= .82; s.ao *= mix(1.,.3,g); s.metal *= 1.-.6*g; }
    if (abs(Ng.x) > .5) sideLight(s, V, Ng, id == ${TS.FLUTE}, st, max(abs(dpx.z)+abs(dpy.z),1e-4), max(abs(dpx.y)+abs(dpy.y),1e-4), dist);
  } else if (id == ${TS.PAINT}) {              // satin enamel, washed but not new
    vec2 q = vUv+I.z*53.+vSeed*17.; float n = fbm(q*vec2(2.1,1.1)), st = vnoise(vec2(q.x*22.,q.y*1.3)); float d = smoothstep(.45,.8,n*.7+st*.35);
    s.albedo = vCol.rgb*mix(1.05,.78,d)+vec3(.012,.010,.007)*d; s.rough = clamp(.40+.18*d+(vMat.z-128.)/128.,.08,1.); s.coat = .35*(1.-d); s.emissive = vCol.rgb*em;
  } else if (id == ${TS.STRIPE}) { s.albedo = LINE_C[int(I.x+.5)]*vCol.rgb; s.rough = .38; s.coat = .5; s.emissive = s.albedo*em;
  } else if (id == ${TS.LED}) {
    vec4 t = atl(uLed[int(I.x+.5)], vUv, dFdx(vUv), dFdy(vUv)); s.albedo = vec3(.01); s.rough = .12; s.emissive = t.rgb*vec3(1.,.92,.75)*em*(I.y>1.5?.55:1.);
  } else if (id == ${TS.BULLET}) {
    vec2 p = vUv*2.-1.; float r = length(p); float a = smoothstep(1.,1.-fwidth(r)*1.5,r); vec2 d = vec2(1./6.,1.);
    vec4 t = atl(uBul, vec2((floor(I.x+.5)+clamp(vUv.x,.01,.99))/6., vUv.y), dFdx(vUv)*d, dFdy(vUv)*d); s.albedo = mix(vec3(.012), t.rgb*.5, a); s.rough = .2; s.emissive = t.rgb*em*a*(I.y>1.5?.6:1.);
  } else if (id == ${TS.LAMP}) {               // vCol.r: 1 = white head lamp, 0 = red marker
    bool head = I.y > .5 && I.y < 1.5; float r = length(vUv*2.-1.); float core = smoothstep(1.,.25,r); vec3 col = vCol.r > .5 ? (head ? vec3(1.,.93,.80)*44.*core : vec3(.55,.53,.47)*.10) : (head ? vec3(.05,.004,.003) : vec3(1.,.035,.025)*(I.y>1.5?10.:20.)*core);
    s.albedo = vCol.r > .5 ? vec3(.34) : vec3(.30,.02,.015); s.rough = .12; s.coat = 1.; s.emissive = col*(viewMatrix[1][1] < 0. ? .35 : 1.);
  } else if (id == ${TS.WINDOW}) {
    vec3 c = carInterior(vOPos, -V, I.z, vec2(dpx.z,dpx.y), vec2(dpy.z,dpy.y), dist); s.albedo = vec3(.010); s.rough = .05; s.f0 = .055; s.specOcc = .42; s.emissive = c*vCol.rgb*em*vec3(1.,.95,.86);
    s.N = normalize(Ng+vec3(0.,(hash12(vec2(floor(vOPos.z*.34),I.z*99.))-.5)*.02,(hash12(vec2(floor(vOPos.z*.34)+7.,I.z*77.))-.5)*.02));
  } else if (id == ${TS.CAB_GLASS}) {
    vec3 c = cabInterior(vOPos, -V, I.z, dpx.xy, dpy.xy, dist); s.albedo = vec3(.015,.015,.013); s.rough = .06; s.f0 = .05; s.emissive = c*em; s.specOcc = .55;
  } else if (id == ${TS.VENT}) {               // louvre grille with bars along the car, uv metres
    vec3 rd = -V; vec2 p = vUv; vec2 o = rd.xz/max(-rd.y,.12); float w = clamp(fuv.x/.05*1.3,0.,1.); float f = abs(fract(p.x/.05)-.5)*2.; float bar = mix(smoothstep(.5-w,.5+w,f), .45, smoothstep(.7,1.8,w));
    float x2 = p.x+o.x*.03; float side = smoothstep(.45,.55,abs(fract(x2/.05)-.5)*2.); float cr = 1.-smoothstep(.006,.006+fuv.y,abs(fract(p.y/.42)-.5)*.42);
    float m = max(bar, cr*.8); s.albedo = mix(vec3(.016)+vec3(.05)*side, vec3(.34,.34,.355)*vCol.rgb, m); s.metal = .75*m; s.rough = mix(.85,.36,m); s.ao *= mix(.22,1.,m); s.N = normalize(vec3((fract(p.x/.05)-.5)*1.6*bar*(1.-w),1.,0.));
  } else if (id == ${TS.HAZARD}) {             // black / yellow diagonal tape, uv metres
    float per = .30; float a = (vUv.x+vUv.y)/per; float w = max(fwidth(a),1e-4); float t = abs(fract(a)-.5)*2.; float y = mix(smoothstep(.5-w,.5+w,t), .5, smoothstep(.6,1.4,w));
    float n = fbm(vUv*9.+vSeed*50.), n2 = fbm(vUv*34.+7.); float chip = smoothstep(.62,.66,n*.6+n2*.42);
    vec3 yel = vec3(.86,.50,.018)*(.82+.3*n), blk = vec3(.016,.016,.018)*(1.+n2); s.albedo = mix(mix(blk,yel,y), vec3(.10,.085,.07), chip*.8)*mix(1.,.72,smoothstep(.5,.8,n)); s.albedo *= vCol.rgb; s.rough = .46+.25*n2; s.emissive = yel*y*em;
  } else if (id == ${TS.PLATE}) {
    float d = floor(vUv.x*4.); float num = floor(I.w+.5); float dg = floor(mod(num/pow(10.,3.-d)+.0001,10.)); vec2 k = vec2(.4,1.);
    s.albedo = atl(uDig, vec2((dg+clamp(fract(vUv.x*4.),.04,.96))/10., vUv.y), dFdx(vUv)*k, dFdy(vUv)*k).rgb*vCol.rgb; s.rough = .5; s.emissive = s.albedo*em;
  } else if (id == ${TS.COIN} || id == ${TS.COIN_FACE}) {
    // struck gold. Rim and B are polished, the field between them is frosted and slightly dished; it carries the fine radial flow lines of a real strike, whose light is a bow tie that turns with the coin.
    vec2 q = vOPos.xy/.2394; float r = length(q), n = fbm(vOPos.xy*54.+vOPos.z*16.), pol = smoothstep(.62,.95,vCol.a), far = smoothstep(7.,34.,dist); mat3 tb = tbn(Ng, vWPos, vOPos.xy); bool flat_ = id == ${TS.COIN_FACE};
    if (flat_) { vec2 gx = dFdx(vUv), gy = dFdy(vUv); float e = .012, h0 = atl(uCoinT,vUv,gx,gy).r; vec2 gr = vec2(atl(uCoinT,vUv+vec2(e,0.),gx,gy).r-h0, atl(uCoinT,vUv+vec2(0.,e),gx,gy).r-h0); s.N = normalize(Ng-(tb[0]*gr.x+tb[1]*gr.y)*1.3); pol = smoothstep(.45,.85,h0); s.ao *= mix(.50,1.,h0); }
    float fld = 1.-pol; vec2 e = q/max(r,.05); if (abs(vOPos.z) > .0165) s.N = normalize(s.N+(tb[0]*q.x+tb[1]*q.y)*.21*fld);
    { float an = atan(q.y,q.x)*7.0028175, pr = 1.155*dist/uRes.y/.2394, bd = length(vec2((fract(an)-.5)*.1065, r-.735)), w = max(pr,.012); float bead = (1.-smoothstep(.034-w*.5,.034+w*.5,bd))*saturate(1.7-pr/.030)*step(.0165,abs(vOPos.z)); s.ao *= 1.+.55*bead*fld; pol = max(pol,bead*.8); s.N = normalize(s.N+(tb[0]*e.x+tb[1]*e.y)*(r-.735)*12.*bead); }        // a ring of beads inside the rim
    s.albedo = mix(vec3(.80,.47,.105), vec3(1.,.735,.285), pol)*vCol.rgb; s.metal = 1.; s.rough = mix(.36,.15,pol)+.10*n+(vMat.z-128.)/128.;
    // what gold lives from: a bright horizon, blue above it, dark below. The probes average that away, so it is painted into the mirror here, as bright as the place is
    ZoneInfo zi = zoneAt(vWPos.z); vec3 up = envDiff(vec3(0.,1.,0.), zi), R = reflect(-V, s.N); float ln = luma(up); up /= max(ln,1e-3);
    vec3 stu = vec3(.13,.10,.08)+up*vec3(1.05,1.15,1.40)*smoothstep(.10,.70,R.y)*.85+vec3(1.75,1.30,.85)*exp(-sq((R.y-.12)*mix(3.2,6.5,pol)));
    vec3 K = normalize(vec3(-.40,.55,.73)), H = normalize(K+V); float nh = saturate(dot(s.N,H)), rh = dot(tb[0]*e.x+tb[1]*e.y, H);                                          // a soft key light from behind us, high on the left
    float key = pow(nh,mix(40.,190.,pol))*mix(1.2,5.5,pol)+fld*exp(-sq(rh*7.))*smoothstep(.55,.97,saturate(dot(Ng,H)))*smoothstep(.06,.30,r)*2.3;
    float lum = clamp(ln,.10,1.6); s.emissive = s.albedo*(stu*mix(.72,1.,pol)+vec3(1.,.93,.80)*key)*lum*COIN_GAIN*s.ao+vec3(1.,.53,.09)*(mix(.030,.085,far)+.13*far*sq(saturate(dot(s.N,V))))*em*s.ao; s.ao = mix(s.ao,1.,.15);
  } else if (id == ${TS.BLINK}) {              // blinking lamp. seed = phase, vCol = colour. In the mirror pass (camera upside down) it is dimmer: brushed sheet scatters a point of light, else two red blots lie on the roof
    float k = smoothstep(.35,.45,abs(fract(uTime*1.15+vSeed)-.5)*2.); s.albedo = vCol.rgb*.35; s.rough = .15; s.coat = 1.; s.emissive = vCol.rgb*em*mix(.06,1.,k)*(viewMatrix[1][1] < 0. ? .22 : 1.);
  }
`;
const V4 = n => ({ value: new THREE.Vector4(...signUV(n)) });
function uniforms(ctx) { return { uVel: ctx.mats.train.uniforms.uVel, uPax: V4('tr-pax'), uBul: V4('tr-bul'), uDig: V4('tr-dig'), uDrv: V4('tr-drv'), uCoinT: V4('tr-coin'), uLed: { value: LINES.map((l, i) => new THREE.Vector4(...signUV('tr-led-' + i))) } }; }
// the ends of a train pull in the skirt that otherwise reaches under the hoops
const DEFORM = 'if (aInstData.y > 3.5) { float e = floor(aInstData.y*.25+.01); if (mod(e,2.) > .5) p.z = min(p.z, -.04); if (e > 1.5) p.z = max(p.z, -17.2); }';
// memoised on ctx so that trains.js and props.js share the programs
export function trainMaterials(ctx) {
  if (ctx._trainMats) return ctx._trainMats; const u = uniforms(ctx);
  return ctx._trainMats = {
    inst: ctx.mats.make({ name: 'train-inst', uniforms: u, defines: { INST_VEL: 1, INST_DATA: 1 }, vertexDeform: DEFORM, fragmentPars: PARS + ROOF, surf: SURF(true) }),
    solo: ctx.mats.make({ name: 'train-solo', uniforms: u, fragmentPars: PARS + ROOF, surf: SURF(false) }),
  };
}

// InstancedMesh with per-instance matrix (translation or full), velocity (m/s, relative to the train frame) and payload; refilled every frame.
export class Batch {
  constructor(geo, mat, max, { visible = true, cast = false, low = true, name = '' } = {}) { // low: never above roof level -> skipped by the planar mirror pass
    this.max = max; this.n = 0; const g = geo.clone(); this.vel = new Float32Array(max * 3); this.dat = new Float32Array(max * 4);
    this.aVel = new THREE.InstancedBufferAttribute(this.vel, 3).setUsage(THREE.DynamicDrawUsage); this.aDat = new THREE.InstancedBufferAttribute(this.dat, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aInstVel', this.aVel); g.setAttribute('aInstData', this.aDat);
    const m = this.mesh = new THREE.InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.matrixAutoUpdate = false; m.name = name; m.userData.mirLow = low ? [m] : []; this.mat = m.instanceMatrix.array;
    for (let i = 0; i < max; i++) this.mat[i * 16] = this.mat[i * 16 + 5] = this.mat[i * 16 + 10] = this.mat[i * 16 + 15] = 1;
    if (visible) { m.layers.set(0); if (cast) m.layers.enable(1); } else m.layers.set(1);
  }
  begin() { this.n = 0; }
  add(x, y, z, vx, vy, vz, a, b, c, d) { const i = this.n; if (i >= this.max) return -1; this.n++; const m = this.mat, o = i * 16; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; const v = i * 3; this.vel[v] = vx; this.vel[v + 1] = vy; this.vel[v + 2] = vz; const p = i * 4; this.dat[p] = a; this.dat[p + 1] = b; this.dat[p + 2] = c; this.dat[p + 3] = d; return i; }
  addS(x, y, z, sz, vx, vy, vz, a, b, c, d) { const i = this.add(x, y, z, vx, vy, vz, a, b, c, d); if (i >= 0) this.mat[i * 16 + 10] = sz; }   // stretched along the car
  // full transform: rotation y then local x, uniform scale k
  addRot(x, y, z, ry, rx, k, vx, vy, vz, a, b, c, d) { const i = this.add(x, y, z, vx, vy, vz, a, b, c, d); if (i < 0) return; const m = this.mat, o = i * 16, ca = Math.cos(ry) * k, sa = Math.sin(ry) * k, cb = Math.cos(rx), sb = Math.sin(rx); m[o] = ca; m[o + 1] = 0; m[o + 2] = -sa; m[o + 4] = sa * sb; m[o + 5] = cb * k; m[o + 6] = ca * sb; m[o + 8] = sa * cb; m[o + 9] = -sb * k; m[o + 10] = ca * cb; }
  end() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.needsUpdate = true; this.aVel.needsUpdate = true; this.aDat.needsUpdate = true; } }
}
