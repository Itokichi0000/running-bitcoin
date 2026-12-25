// Instanced pedestrians. aMat.w = limb code (low nibble: 0 body, 1/2 legs, 3/4 arms) + 16*part (0 skin 1 hair 2 top 3 trousers 4 shoes 5 bag 6 accent).
// Per instance data: x walk phase (rad), y stride amplitude 0..1, z / w outfit seeds. Faces -z, 1.74 m tall.
import { OPEN_GLSL } from './avenue_light.js';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { loft } from './streetkit_pool.js';

const PART = { skin: 0, hair: 1, top: 2, legs: 3, shoe: 4, bag: 5, acc: 6 };
function tube(g, pts, seg, part, limb = 0, ao = 1) { // rings [x,y,z,rx,rz] top to bottom
  const rows = pts.map(([x, y, z, rx, rz]) => { const R = []; for (let i = 0; i < seg; i++) { const a = (i + .5) / seg * 6.2832; R.push([x + Math.sin(a) * rx, y, z + Math.cos(a) * rz]); } return R; });
  g.surf(SURF.SKIN).tint('#fff').ao(ao).seed(PART[part] * 16 + limb); loft(g, rows, { closed: true, crease: -.2 });
}
export const PEOPLE_VARIANTS = 4;
export function personGeometry(k, lod) {
  const g = new GeoBuilder(), S = lod ? 4 : 8, s2 = lod ? 3 : 6, coat = k === 1, skirt = k === 3, pack = k === 2, w = k === 1 || k === 3 ? .9 : 1;
  // legs (hip at y .92)
  for (const s of [-1, 1]) { const L = s < 0 ? 1 : 2, x = s * .095 * w; const lp = skirt ? 'skin' : 'legs';
    lod ? tube(g, [[x, .95, 0, .085, .095], [x, .5, -.01, .06, .065], [x, .06, .01, .05, .055]], s2, lp, L, .8) : tube(g, [[x, .97, 0, .09, .105], [x, .72, -.005, .08, .09], [x, .5, -.012, .058, .066], [x, .32, .012, .054, .062], [x, .07, .012, .04, .046]], s2, lp, L, .8);
    tube(g, [[x, .1, 0, .042, .06], [x, .045, -.045, .05, .125], [x, 0, -.045, .052, .13]], s2, 'shoe', L, .7); }
  // torso
  const hem = coat ? [[0, .9, 0, .185, .135], [0, .55, .01, .215, .165]] : skirt ? [[0, .92, 0, .175, .13], [0, .62, 0, .215, .17]] : [[0, .9, 0, .165, .118]];
  if (lod) tube(g, [[0, 1.47, 0, .1, .07], [0, 1.4, 0, .2 * w, .11], [0, 1.08, 0, .155 * w, .1], ...hem.slice(-1)], 5, 'top'); else tube(g, [[0, 1.49, .005, .06, .055], [0, 1.455, 0, .15 * w, .085], [0, 1.39, 0, .205 * w, .115], [0, 1.24, -.008, .195 * w, .125], [0, 1.06, 0, .158 * w, .108], ...hem], S, 'top');
  if (skirt && !lod) tube(g, [[0, 1.0, 0, .162, .115], [0, .93, 0, .178, .132], [0, .6, 0, .222, .178]], S, 'legs');
  // arms (shoulder y 1.41), elbows slightly bent
  for (const s of [-1, 1]) { const A = s < 0 ? 3 : 4, x = s * .225 * w; lod ? tube(g, [[x, 1.43, 0, .05, .055], [x + s * .03, .86, -.06, .036, .04]], 3, 'top', A, .85) : tube(g, [[x - s * .02, 1.45, 0, .045, .05], [x, 1.4, 0, .058, .062], [x + s * .025, 1.14, .012, .046, .05], [x + s * .03, .9, -.075, .036, .04]], 5, 'top', A, .85);
    if (!lod) tube(g, [[x + s * .03, .91, -.075, .028, .032], [x + s * .028, .8, -.1, .024, .036]], 4, 'skin', A, .8); }
  // head
  if (lod) { tube(g, [[0, 1.75, 0, .05, .06], [0, 1.66, 0, .085, .1], [0, 1.5, 0, .05, .06]], 5, k & 1 ? 'hair' : 'skin'); tube(g, [[0, 1.77, .01, .04, .05], [0, 1.68, .015, .092, .108]], 5, 'hair'); }
  else { tube(g, [[0, 1.76, 0, .03, .035], [0, 1.735, 0, .066, .08], [0, 1.67, -.004, .082, .1], [0, 1.59, -.012, .074, .092], [0, 1.535, -.02, .045, .06], [0, 1.47, .005, .046, .05]], 7, 'skin');
    tube(g, [[0, 1.785, .012, .025, .035], [0, 1.76, .012, .072, .088], [0, 1.69, .022, .096, .105], ...(k === 1 || k === 3 ? [[0, 1.56, .045, .092, .075], [0, 1.4, .06, .08, .05]] : [[0, 1.6, .042, .08, .072]])], 7, 'hair'); }
  if (pack) { g.seed(PART.bag * 16).ao(.9); g.box(-.15, 1.02, .1, .15, 1.44, .27); if (!lod) g.seed(PART.acc * 16).box(-.11, 1.06, .27, .11, 1.24, .31); }
  else if (k === 1 && !lod) { g.seed(PART.bag * 16).ao(.9).box(.2, .72, -.12, .28, 1.0, .14); tube(g, [[0, 1.54, 0, .075, .08], [0, 1.45, 0, .1, .1]], 7, 'acc'); }
  return g;
}

export function peopleMaterial(ctx) {
  return ctx.mats.make({ name: 'people', defines: { INST_VEL: 1, INST_DATA: 1 },
    vertexPars: `mat2 rot2(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }`,
    vertexDeform: /* glsl */`
      float lim = mod(aMat.w+.5, 16.); lim = floor(lim); float ph = aInstData.x, amp = aInstData.y;
      if (lim > .5 && lim < 2.5) { float q = ph + (lim < 1.5 ? 0. : PI); float knee = max(0., sin(q+1.9))*.95*amp; float hip = sin(q)*.52*amp;
        if (p.y < .5) { mat2 k = rot2(-knee); p.yz = k*(p.yz-vec2(.5,0.))+vec2(.5,0.); n.yz = k*n.yz; } mat2 h = rot2(hip); p.yz = h*(p.yz-vec2(.93,0.))+vec2(.93,0.); n.yz = h*n.yz; }
      else if (lim > 2.5) { float q = ph + (lim < 3.5 ? PI : 0.); float idle = (1.-amp)*(fract(aInstData.z*7.3+lim*.37)*1.1-.15); float a = sin(q)*.5*amp + idle*step(.55, fract(aInstData.w*5.1)); mat2 h = rot2(a); p.yz = h*(p.yz-vec2(1.42,0.))+vec2(1.42,0.); n.yz = h*n.yz; }
      p.y += abs(sin(ph))*.028*amp; if (amp < .01) p.x += sin(uTime*.7+aInstData.z*50.)*.012*p.y;`,
    fragmentPars: OPEN_GLSL + /* glsl */`
      float N0sel(vec3 n, vec3 p){ return n.x*(p.x > 0. ? -.55 : .55)+n.z*.75; }                                // turned towards the tracks and the runner
      vec3 pal(int k, float h){ // clothes (linear-ish)
        if (k==2) { float i = floor(h*14.); return i<1.?vec3(.012,.013,.016):i<2.?vec3(.02,.03,.07):i<3.?vec3(.05,.05,.055):i<4.?vec3(.36,.23,.11):i<5.?vec3(.62,.58,.5):i<6.?vec3(.42,.035,.03):i<7.?vec3(.05,.13,.26):i<8.?vec3(.09,.1,.05):i<9.?vec3(.7,.24,.03):i<10.?vec3(.2,.2,.21):i<11.?vec3(.015,.015,.016):i<12.?vec3(.66,.66,.66):i<13.?vec3(.035,.14,.13):vec3(.28,.06,.1); }
        if (k==3) { float i = floor(h*6.); return i<1.?vec3(.018,.028,.06):i<2.?vec3(.04,.07,.14):i<3.?vec3(.012):i<4.?vec3(.23,.17,.1):i<5.?vec3(.09):vec3(.025,.026,.034); }
        if (k==1) { float i = floor(h*6.); return i<2.?vec3(.012,.009,.007):i<3.?vec3(.06,.03,.015):i<4.?vec3(.28,.18,.08):i<5.?vec3(.3,.29,.28):vec3(.45,.2,.02); }
        if (k==0) return mix(vec3(.62,.36,.24), vec3(.12,.058,.034), h*h);
        if (k==4) return h<.35?vec3(.6):h<.5?vec3(.2,.1,.05):vec3(.015); return h<.5?vec3(.03):vec3(.25,.12,.05); }`,
    surf: /* glsl */`
      int part = int(vMat.w+.5) >> 4; float h = fract(vInst.z*(part==2?1.:part==3?3.71:part==1?7.13:part==0?5.37:9.7)+vInst.w*(part==3?2.3:part==0?1.7:.9)+float(part)*.31);
      float hS = mod(-vWPos.z, uLoop), hall = smoothstep(798.,806.,hS)*(1.-smoothstep(934.,942.,hS));
      s.albedo = pal(part, h); if (part==0 && vOPos.y < .93 && abs(vOPos.x) < .2) s.albedo = h < .7 ? vec3(.016,.015,.017) : vec3(.07,.05,.045);      // tights: it is November
      if ((part==2 || part==5) && hall > .5) { float q = fract(h*17.3); if (q < .9) s.albedo = q < .3 ? vec3(.014,.015,.018) : q < .5 ? vec3(.022,.028,.045) : q < .64 ? vec3(.07,.066,.062) : q < .78 ? vec3(.10,.066,.036) : vec3(.030,.038,.030); }      // travellers in dark coats, one in ten with a colour
      s.rough = part==0 ? .5 : part==1 ? .55 : .82; if (part==2||part==3||part==6) { s.sheen = .5; s.albedo *= .88+.24*vnoise(vOPos.xy*vec2(26.,9.)+vInst.z*40.); }
      if (part==0) { s.trans = .12; s.transCol = vec3(.7,.2,.1); }
      s.emissive += s.albedo*openFill(vWPos, s.N)*.17;
      // on the platforms of the station hall: lamps and poster cabinets behind them, chandeliers above (the probe alone leaves them black)
      if (hall > 0.) s.emissive += s.albedo*vec3(1.,.87,.72)*hall*(.16+.30*max(N0sel(s.N, vWPos),0.)+.22*max(s.N.y,0.));` });
}
