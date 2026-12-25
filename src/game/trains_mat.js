// ---------------------------------------------------------------------------
// Train material: the uber-material plus train-only surfaces (ids >= 60), driven by a per-instance payload
//   vInst = (line 0..5, kind 0 tail | 1 head | 2 parked, seed 0..1, car number)
// One program for every car / coin instance, one (non-instanced) for gantries and barriers.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { registerSign, signUV, bitcoinB } from '../world/signs.js';
import { makeRng } from '../util.js';

export const TS = { ROOF: 60, STRIPE: 61, LED: 62, BULLET: 63, LAMP: 64, WINDOW: 65, FAN: 66, VENT: 67, CAB_GLASS: 68, HAZARD: 69, PLATE: 70, COIN: 71, BLINK: 72, COIN_FACE: 73, STEEL: 74, PAINT: 75 };

export const LINES = [
  { name: 'GENESIS LOCAL', color: '#ff7a12', glyph: 'B' },
  { name: 'MOON EXPRESS', color: '#1f7dff', glyph: 'M' },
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

// --- passengers: 12 half figures, each 0.7 x 1.4 m --------------------------
const SKINS = ['#f0c4a0', '#d9a077', '#b97a52', '#8a5636', '#5f3a25', '#e8b48c'], HAIR = ['#1b1512', '#2c1e16', '#4a2f1c', '#7a5230', '#b58a4e', '#8c8781', '#120f10'];
const COATS = ['#2f6f9e', '#c43a2e', '#e8e2d4', '#2c8a58', '#2b2f3c', '#d99a2b', '#6b4a8c', '#4b5560', '#a8543a', '#dfe6ea', '#1f2a44', '#8c9a5a'];
function person(c, W, H, i, r, opt = {}) {
  const k = W / 112, cx = W / 2 + r.range(-4, 4) * k, coat = opt.coat || COATS[i % COATS.length], skin = opt.skin || r.pick(SKINS), hair = opt.hair || r.pick(HAIR), back = opt.back ?? r.chance(.35), hy = r.range(34, 44) * k, sh = r.range(31, 37) * k;
  c.save(); c.lineJoin = 'round';
  const shade = (x0, x1, y0, y1) => { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(.3, 'rgba(0,0,0,.05)'); g.addColorStop(.62, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, y1 - y0); };
  // torso
  const ty = hy + 25 * k; c.save(); c.beginPath(); c.moveTo(cx - 9 * k, ty); c.bezierCurveTo(cx - sh * .7, ty + 5 * k, cx - sh, ty + 10 * k, cx - sh - 3 * k, ty + 34 * k); c.lineTo(cx - sh - 5 * k, H); c.lineTo(cx + sh + 5 * k, H); c.lineTo(cx + sh + 3 * k, ty + 34 * k); c.bezierCurveTo(cx + sh, ty + 10 * k, cx + sh * .7, ty + 5 * k, cx + 9 * k, ty); c.closePath(); c.clip();
  c.fillStyle = coat; c.fillRect(0, 0, W, H); if (!back) { c.fillStyle = r.pick(['#f2f0ea', '#2a2a2e', '#9fb4c4', '#d8cdb8']); c.beginPath(); c.moveTo(cx - 9 * k, ty - 2 * k); c.lineTo(cx + 9 * k, ty - 2 * k); c.lineTo(cx, ty + r.range(28, 80) * k); c.fill(); }
  // sleeves + folds
  c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 2.4 * k; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(cx + s * (sh - 9 * k), ty + 30 * k); c.lineTo(cx + s * (sh - 8 * k), H); c.stroke(); }
  c.strokeStyle = 'rgba(0,0,0,.14)'; for (let q = 0; q < 7; q++) { c.beginPath(); const y = ty + r.range(30, 160) * k; c.moveTo(cx - sh * r(), y); c.lineTo(cx + sh * r(), y + r.range(-14, 14) * k); c.stroke(); }
  shade(cx - sh - 5 * k, cx + sh + 5 * k, 0, H); const g = c.createLinearGradient(0, ty, 0, H); g.addColorStop(0, 'rgba(255,255,255,.24)'); g.addColorStop(.18, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
  if (!opt.plain && r.chance(.4)) { c.strokeStyle = r.pick(['#1c1c1f', '#5a3a22', '#c7a65a']); c.lineWidth = 5 * k; c.beginPath(); c.moveTo(cx - sh * .75, ty + 8 * k); c.lineTo(cx + sh * .8, ty + 95 * k); c.stroke(); }
  // neck + head
  c.fillStyle = skin; c.fillRect(cx - 7 * k, hy + 8 * k, 14 * k, 20 * k); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(cx - 7 * k, hy + 13 * k, 14 * k, 9 * k);
  c.fillStyle = skin; c.beginPath(); c.ellipse(cx, hy, 14.5 * k, 19 * k, 0, 0, 7); c.fill();
  c.fillStyle = hair; c.beginPath(); if (back) c.ellipse(cx, hy - 2 * k, 16 * k, 19 * k, 0, 0, 7); else { c.ellipse(cx, hy - 5 * k, 16 * k, 17 * k, 0, Math.PI, 0); c.lineTo(cx + 13 * k, hy - 5 * k); c.quadraticCurveTo(cx, hy - 14 * k, cx - 13 * k, hy - 5 * k); } c.fill();
  if (!opt.plain && r.chance(.35)) { c.fillStyle = hair; c.beginPath(); c.ellipse(cx - 14 * k, hy + 6 * k, 5 * k, 17 * k, .1, 0, 7); c.ellipse(cx + 14 * k, hy + 6 * k, 5 * k, 17 * k, -.1, 0, 7); c.fill(); }
  if (!back) { c.fillStyle = 'rgba(20,10,5,.7)'; c.fillRect(cx - 8 * k, hy - 2 * k, 5 * k, 2.4 * k); c.fillRect(cx + 3 * k, hy - 2 * k, 5 * k, 2.4 * k); c.fillStyle = 'rgba(90,30,20,.45)'; c.fillRect(cx - 4 * k, hy + 9 * k, 8 * k, 2 * k); }
  const hg = c.createLinearGradient(cx - 16 * k, 0, cx + 16 * k, 0); hg.addColorStop(0, 'rgba(0,0,0,.45)'); hg.addColorStop(.45, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,.3)'); c.globalCompositeOperation = 'source-atop'; c.fillStyle = hg; c.fillRect(cx - 17 * k, hy - 22 * k, 34 * k, 44 * k); c.globalCompositeOperation = 'source-over';
  if (opt.cap) { c.fillStyle = opt.cap; c.beginPath(); c.ellipse(cx, hy - 9 * k, 17 * k, 11 * k, 0, Math.PI, 0); c.fill(); c.fillRect(cx - 18 * k, hy - 11 * k, 36 * k, 5 * k); }
  else if (r.chance(.25)) { c.strokeStyle = r.pick(['#111', '#f7931a', '#ddd']); c.lineWidth = 4 * k; c.beginPath(); c.arc(cx, hy - 2 * k, 18 * k, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); c.fillStyle = c.strokeStyle; c.fillRect(cx - 20 * k, hy - 4 * k, 6 * k, 12 * k); c.fillRect(cx + 14 * k, hy - 4 * k, 6 * k, 12 * k); }
  if (opt.arm ?? i % 3 === 0) { c.strokeStyle = coat; c.lineWidth = 15 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx + sh - 3 * k, ty + 16 * k); c.lineTo(cx + sh + 10 * k, ty - 26 * k); c.stroke(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 6 * k; c.stroke(); c.strokeStyle = skin; c.lineWidth = 9 * k; c.beginPath(); c.moveTo(cx + sh + 10 * k, ty - 30 * k); c.lineTo(cx + sh + 11 * k, ty - 42 * k); c.stroke(); }
  c.restore();
}
registerSign('tr-pax', 1344, 224, (c, w, h) => { const r = makeRng(77); for (let i = 0; i < 12; i++) { c.save(); c.translate(i * 112, 0); c.beginPath(); c.rect(1, 0, 110, h); c.clip(); person(c, 112, 224, i, r); c.restore(); } });
registerSign('tr-drv', 176, 240, (c, w, h) => { const r = makeRng(5); person(c, w, h, 2, r, { coat: '#e6dfcf', skin: '#d9a077', hair: '#2c1e16', cap: '#27303f', back: false, arm: false, plain: true }); });
// coin relief (far LOD): white = raised
registerSign('tr-coin', 192, 192, (c, w) => { c.fillStyle = '#5a5a5a'; c.fillRect(0, 0, w, w); c.strokeStyle = '#fff'; c.lineWidth = 15; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 9, 0, 7); c.stroke(); c.filter = 'blur(1.5px)'; c.fillStyle = '#141414'; bitcoinB(c, w / 2 + 5, w / 2 + 6, 92); c.filter = 'none'; c.fillStyle = '#fff'; bitcoinB(c, w / 2, w / 2, 92); });

// ---------------------------------------------------------------------------
const lin = hex => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
const PARS = /* glsl */`
uniform vec4 uPax, uBul, uDig, uDrv, uCoinT, uLed[6];
const vec3 LINE_C[6] = vec3[6](${LINES.map(l => lin(l.color)).join(',')});
vec4 atl(vec4 r, vec2 p, vec2 dx, vec2 dy){ vec2 s = r.zw-r.xy; return textureGrad(uSignTex, r.xy+s*clamp(p,0.,1.), dx*s, dy*s); }
// Lit interior of a car, traced in car space from the glass. Box |x|<1.42, floor 1.08, ceiling 3.4, z -17..-0.2
vec4 paxPlane(float px, vec3 ro, vec3 rd, float t, float base, float seed, float dens, vec2 dx, vec2 dy, float dist){
  float tp = (px-ro.x)/(abs(rd.x)<1e-3 ? 1e-3 : rd.x); if (tp < 0. || tp > t) return vec4(0.);
  vec3 h = ro+rd*tp; float q = h.z/.74+seed*13.; float c = floor(q); float r = hash12(vec2(c, seed*97.+px*3.));
  float py = (h.y-base-.16*hash11(c*1.7+seed*31.))/1.4; if (r > dens || py > 1. || py < 0.) return vec4(0.);
  float w = floor(hash12(vec2(c*3.1+px, seed*41.))*12.); float k = 1.+tp/dist;
  float fx = fract(q); if (hash11(c+seed)>.5) fx = 1.-fx;
  vec2 gx = vec2(dx.x/.74/12., dx.y/1.4)*k, gy = vec2(dy.x/.74/12., dy.y/1.4)*k;
  return atl(uPax, vec2((w+clamp(fx,.02,.98))/12., py), gx, gy);
}
float winMask(float z){ z = -z; float a = step(4.25,z)*step(z,7.25)+step(9.95,z)*step(z,12.95)+step(.5,z)*step(z,1.7)+step(15.5,z)*step(z,16.7);
  float d = min(min(abs(z-3.),abs(z-8.6)),abs(z-14.2)); return a+step(.12,d)*step(d,.52); }
vec3 carInterior(vec3 ro, vec3 rd, float seed, vec2 dx, vec2 dy, float dist){
  vec3 lo = vec3(-1.42,1.08,-17.), hi = vec3(1.42,3.4,-.2); vec3 q = vec3(abs(rd.x)<1e-4?1e-4:rd.x, abs(rd.y)<1e-4?1e-4:rd.y, abs(rd.z)<1e-4?1e-4:rd.z);
  vec3 t3 = (mix(lo,hi,step(0.,q))-ro)/q; float t = min(t3.x,min(t3.y,t3.z)); vec3 h = ro+rd*t; vec3 c;
  if (t == t3.y) c = rd.y > 0. ? vec3(.62,.62,.6)+vec3(7.,6.7,6.)*smoothstep(.13,.1,abs(abs(h.x)-.66))*step(.07,fract(h.z/1.6)) : vec3(.12,.12,.13);
  else if (t == t3.x) { float y = h.y; c = vec3(.40,.385,.35);
    float ad = step(2.98,y)*step(y,3.3)*step(.04,fract(h.z/1.1)); c = mix(c, .25+hash32(vec2(floor(h.z/1.1),seed*9.))*1.0, ad*.8);
    float w = winMask(h.z)*step(1.95,y)*step(y,2.82); c = mix(c, vec3(.30,.32,.33), w*.85);
    float seat = step(y,1.98)*(1.-step(min(min(abs(h.z+3.),abs(h.z+8.6)),abs(h.z+14.2)),.75)); c = mix(c, mix(vec3(.75,.3,.07),vec3(.62,.2,.05),step(.5,fract(h.z/.46)))*(.5+.5*smoothstep(1.5,1.98,y)), seat); }
  else c = vec3(.5,.49,.46)*mix(1.,.5,step(abs(h.x),.4)*step(h.y,2.95));
  // poles
  c *= .35+.65*smoothstep(1.1,3.2,h.y);
  float sx = ro.x > 0. ? 1. : -1.;
  if (abs(ro.z+.0) > .35) { // three rows: seated on the far side, standing in the aisle, seated with their backs to us
    vec4 p = paxPlane(-1.02*sx, ro, rd, t, 1.3, seed, .62, dx, dy, dist); c = mix(c, p.rgb*.95, p.a);
    float tp = (.1*sx-ro.x)/q.x; vec3 hp = ro+rd*tp; if (tp>0. && tp<t) c = mix(c, vec3(1.5,1.5,1.45), smoothstep(.028,.018,abs(fract(hp.z/1.9)-.5)*1.9));
    p = paxPlane(.05*sx, ro, rd, t, 1.62, seed+.31, .4, dx, dy, dist); c = mix(c, p.rgb*1.05, p.a);
    p = paxPlane(.98*sx, ro, rd, t, 1.3, seed+.57, .58, dx, dy, dist); c = mix(c, p.rgb*.75, p.a); }
  return c;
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
const SURF = (inst) => /* glsl */`
  int id = int(vMat.x+.5); float em = vMat.y/255.; em = em*em*60.;
  ${inst ? 'vec4 I = vInst;' : 'vec4 I = vec4(0.,0.,vSeed,981.);'}
  vec3 dpx = dFdx(vOPos), dpy = dFdy(vOPos); vec2 fuv = fwidth(vUv); float dist = length(cameraPosition-vWPos);
  if (id < 40) {
    surfLib(s, id, vUv, 1.); s.albedo *= vCol.rgb; s.rough = clamp(s.rough+(vMat.z-128.)/128., .04, 1.); s.emissive = vCol.rgb*em;
  } else if (id < 60) specialSurf(s, id, V, Ng, em);
  else if (id == ${TS.ROOF} || id == ${TS.STEEL}) {   // weathered stainless sheet: brushed along the car, long streaks, dull patches, slight oil-canning
    bool roof = id == ${TS.ROOF}; vec2 q = vUv + vec2(I.z*37., I.z*91.); if (!roof) q = q.yx+vec2(0.,vSeed*40.);
    surfLib(s, roof ? 18 : 20, q, .5); float fade = exp(-dist*.022);
    float st = vnoise(vec2(q.x*31., q.y*.28))*.55+vnoise(vec2(q.x*9., q.y*.16))*.45, cl = vnoise(q*vec2(1.3,.31)+3.)*.65+vnoise(q*vec2(3.1,.8)+17.)*.35, sp = vnoise(q*vec2(9.,2.1));
    float dirt = smoothstep(.34,.84, st*.20+cl*.82);
    vec2 k = q*vec2(1.55,.42); float w0 = vnoise(k+5.); vec2 w = vec2(vnoise(k+vec2(5.3,5.))-w0, vnoise(k+vec2(5.,5.3))-w0);
    if (roof) s.N = normalize(mix(Ng,s.N,.32)+vec3(w.x*.018, 0., w.y*.011)*fade); else s.N = normalize(mix(Ng,s.N,.6)+vec3(0., w.x*.04, w.y*.04)*fade);
    s.albedo = mix(s.albedo, vec3(.50,.51,.53), .62)*vCol.rgb*mix(1.12,.93,dirt)*(.98+.04*sp);
    s.metal = mix(.84,.70,dirt);
    s.rough = clamp(s.rough*.2+(roof?.155:.24)+.075*dirt+.05*(sp-.5)*fade+(vMat.z-128.)/128., .06, 1.);
    s.emissive = vec3(0.);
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
    s.albedo = vCol.r > .5 ? vec3(.34) : vec3(.30,.02,.015); s.rough = .12; s.coat = 1.; s.emissive = col;
  } else if (id == ${TS.WINDOW}) {
    vec3 c = carInterior(vOPos, -V, I.z, vec2(dpx.z,dpx.y), vec2(dpy.z,dpy.y), dist); s.albedo = vec3(.012); s.rough = .05; s.f0 = .055; s.emissive = c*vCol.rgb*em*vec3(1.,.92,.78);
    s.N = normalize(Ng+vec3(0.,(hash12(vec2(floor(vOPos.z*.34),I.z*99.))-.5)*.02,(hash12(vec2(floor(vOPos.z*.34)+7.,I.z*77.))-.5)*.02));
  } else if (id == ${TS.CAB_GLASS}) {
    vec3 c = cabInterior(vOPos, -V, I.z, dpx.xy, dpy.xy, dist); s.albedo = vec3(.015,.015,.013); s.rough = .06; s.f0 = .05; s.emissive = c*em; s.specOcc = .55;
  } else if (id == ${TS.FAN}) {                // round fan grille, uv = metres from the centre: slats at roof level, rotor + dark well below (parallax)
    vec3 rd = -V; vec2 p = vUv; float r = length(p), R = .44; vec2 o = rd.xz/max(-rd.y,.12); float aa = fuv.x+fuv.y;
    vec2 b = p+o*.10; float an = atan(b.y,b.x)+uTime*7.+I.z*20.; float rb = length(b); float bl = smoothstep(.0,.25,abs(fract(an/6.2831853*5.)-.5)-.16)*step(rb,.40)*step(.10,rb);
    vec3 deep = mix(vec3(.006), vec3(.075,.078,.085), bl); deep = mix(deep, vec3(.12), step(rb,.10)); deep *= mix(1.,.25,smoothstep(.28,.46,rb));
    float sl = abs(fract(p.y/.066)-.5)*2.; float w = clamp(aa/.066*1.4,0.,1.); float slat = mix(smoothstep(.60-w,.60+w,sl), .40, smoothstep(.6,1.6,w)); float rad = 1.-smoothstep(.010,.010+aa,abs(p.x)); 
    float ring = smoothstep(R-.028,R-.028+aa,r); float m = max(max(slat,rad),ring);
    s.albedo = mix(deep, vec3(.20,.20,.215)*vCol.rgb, m); s.metal = m*.55; s.rough = mix(.8,.5,m); s.ao *= mix(.25,1.,m); s.N = normalize(vec3(0.,1.,0.)+vec3(0.,0.,(fract(p.y/.066)-.5)*1.1*slat*(1.-ring)*exp(-w)));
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
    float n = fbm(vOPos.xy*31.+vOPos.z*9.); s.albedo = vec3(1.,.69,.235)*vCol.rgb; s.metal = 1.; s.rough = .20+.16*n+(vMat.z-128.)/128.;
    float hgt = 0.;
    if (id == ${TS.COIN_FACE}) { vec2 gx = dFdx(vUv), gy = dFdy(vUv); float e = .012; float h0 = atl(uCoinT,vUv,gx,gy).r; vec2 gr = vec2(atl(uCoinT,vUv+vec2(e,0.),gx,gy).r-h0, atl(uCoinT,vUv+vec2(0.,e),gx,gy).r-h0);
      vec3 T = normalize(dFdx(vWPos)*gy.y-dFdy(vWPos)*gx.y), B = normalize(cross(Ng,T)); s.N = normalize(Ng-(T*gr.x+B*gr.y)*1.1*sign(gx.x*gy.y-gx.y*gy.x)); s.ao *= mix(.45,1.,h0); s.albedo *= mix(.6,1.,h0); }
    float ndv = saturate(dot(s.N,V)); s.emissive = vec3(1.,.50,.075)*(.075+.22*ndv*ndv)*em*vCol.a*s.ao; s.ao = mix(s.ao,1.,.3);
  } else if (id == ${TS.BLINK}) {              // blinking lamp. seed = phase, vCol = colour
    float k = smoothstep(.35,.45,abs(fract(uTime*1.15+vSeed)-.5)*2.); s.albedo = vCol.rgb*.35; s.rough = .15; s.coat = 1.; s.emissive = vCol.rgb*em*mix(.06,1.,k);
  }
`;
const V4 = n => ({ value: new THREE.Vector4(...signUV(n)) });
function uniforms(ctx) { return { uVel: ctx.mats.train.uniforms.uVel, uPax: V4('tr-pax'), uBul: V4('tr-bul'), uDig: V4('tr-dig'), uDrv: V4('tr-drv'), uCoinT: V4('tr-coin'), uLed: { value: LINES.map((l, i) => new THREE.Vector4(...signUV('tr-led-' + i))) } }; }
// memoised on ctx so that trains.js and props.js share the programs
export function trainMaterials(ctx) {
  if (ctx._trainMats) return ctx._trainMats; const u = uniforms(ctx);
  return ctx._trainMats = {
    inst: ctx.mats.make({ name: 'train-inst', uniforms: u, defines: { INST_VEL: 1, INST_DATA: 1 }, fragmentPars: PARS, surf: SURF(true) }),
    solo: ctx.mats.make({ name: 'train-solo', uniforms: u, fragmentPars: PARS, surf: SURF(false) }),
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
  // full transform: rotation y then local x, uniform scale k
  addRot(x, y, z, ry, rx, k, vx, vy, vz, a, b, c, d) { const i = this.add(x, y, z, vx, vy, vz, a, b, c, d); if (i < 0) return; const m = this.mat, o = i * 16, ca = Math.cos(ry) * k, sa = Math.sin(ry) * k, cb = Math.cos(rx), sb = Math.sin(rx); m[o] = ca; m[o + 1] = 0; m[o + 2] = -sa; m[o + 4] = sa * sb; m[o + 5] = cb * k; m[o + 6] = ca * sb; m[o + 8] = sa * cb; m[o + 9] = -sb * k; m[o + 10] = ca * cb; }
  end() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.needsUpdate = true; this.aVel.needsUpdate = true; this.aDat.needsUpdate = true; } }
}
