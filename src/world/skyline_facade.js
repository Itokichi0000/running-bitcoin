// Far-architecture kit for the skyline: one cheap procedural facade material (band-limited window grids, so it never shimmers)
// + a generator of believable towers. Everything merges into one draw call per chunk.
//   aMat.x style (F.*) · aMat.y emissive · aMat.z height below which the building stands in the shade of its neighbours (cityShade) · aMat.w seed
import { GLSL_SKY } from '../gfx/glsl.js';
import { SUN_AZIMUTH, SUN_ELEVATION } from '../config.js';

// style ids stored in aMat.x of geometry that uses this material
export const F = { STONE: 0, GLASS: 1, BANDS: 2, LOFT: 3, RIBS: 4, PLAIN: 5, EMIT: 6, METAL: 7, COPPER: 8, GROUND: 9, ARCADE: 10, GRID: 11 };

const PARS = GLSL_SKY + /* glsl */`
uniform float uFade, uDeep; uniform sampler2D tFogSky;
// fraction of the footprint [x-w/2, x+w/2] covered by the periodic pulse [a,b] (period 1)
float pulse(float x, float a, float b, float w){ w=max(w,1e-4); vec2 e=vec2(x+w*.5,x-w*.5), i=floor(e); vec2 I=i*(b-a)+clamp(e-i-a,0.,b-a); return (I.x-I.y)/w; }
vec3 hazeSky(vec3 d){ return textureLod(tFogSky, vec2(atan(d.x,-d.z)/6.2831853+.5, saturate((asin(clamp(d.y,-1.,1.))+.1745)/1.2217)), 0.).rgb; }
`;
const SURF_GLSL_F = /* glsl */`
  int st=int(vMat.x+.5); float sd=vSeed, em=vMat.y/255.; em=em*em*60.; vec3 tint=vCol.rgb; float dist=length(cameraPosition-vWPos);
  s.rough=.86; s.albedo=tint;
  if((st<5||st==11)&&Ng.y>.6){ float n=vnoise(vUv*.35+sd*40.); s.albedo=mix(tint,vec3(.16),.55)*(.45+.35*n); s.rough=.92; }                                       // tar and gravel roofs
  else if(st<5||st==11){
    float h1=hash11(sd*71.3+1.), h2=hash11(sd*37.7+2.), h3=hash11(sd*19.1+5.); vec2 cell; vec4 wr; float grp=1.;
    if(st==0){ cell=vec2(mix(1.8,2.4,h1),mix(3.5,3.9,h2)); wr=vec4(.24,.76,.20,.80); }
    else if(st==1){ cell=vec2(mix(1.5,3.0,h1*h1),mix(3.8,4.2,h2)); wr=vec4(.045,.955,.17,.985); grp=6.; }
    else if(st==2){ cell=vec2(mix(3.,6.,h1),mix(3.4,3.8,h2)); wr=vec4(.025,.975,.40,.90); grp=2.; }
    else if(st==3){ cell=vec2(mix(2.7,3.5,h1),mix(3.8,4.3,h2)); wr=vec4(.17,.83,.20,.80); }
    else if(st==11){ cell=vec2(mix(3.0,4.2,h1),mix(3.6,3.9,h2)); wr=vec4(.15,.85,.17,.87); }
    else { cell=vec2(mix(1.7,2.7,h1),mix(3.6,3.9,h2)); wr=vec4(.30,.86,.24,.95); grp=3.; }
    cell*=st==3?.88:.76;                                                          // a touch under life size: finer grids read as taller towers
    vec2 g=vUv/cell+vec2(sd*17.,0.), fw=max(fwidth(g),vec2(1e-4)), ci=floor(g), f=g-ci;
    float wx=pulse(g.x,wr.x,wr.y,fw.x), wy=pulse(g.y,wr.z,wr.w,fw.y); { float k=smoothstep(.0,.25,dot(Ng,uSunDir)); wx=mix(wx,wr.y-wr.x,k*.8*smoothstep(.22,.55,fw.x)); wy=mix(wy,wr.w-wr.z,k*.8*smoothstep(.22,.60,fw.y)); }   // sunlit faces calm down early: a bright plane, not a sieve
    float win=wx*wy; float far=smoothstep(.22,.55,max(fw.x,fw.y));
    // mechanical floors / belt courses
    float per=mix(11.,23.,h3), bk=pulse(g.y/per+h2,0.,1./per,fw.y/per); win*=1.-bk*(st==1||st==2?.95:1.);
    float n=vnoise(vUv*vec2(.55,.05)+sd*90.), n2=vnoise(vUv*.11+sd*33.), h=hash12(ci+sd*413.);
    vec3 wall=tint*(.80+.26*n+.18*(n2-.5));
    if(st==0){ float pier=1.-pulse(g.x/4.,0.02,.98,fw.x/4.); win*=1.-pier; wall*=mix(1.,.66,wx*(1.-wy)*(1.-bk)); wall=mix(wall,wall*1.14,max(bk,pier*.6)); }
    else if(st==4){ wall=mix(wall, tint*.26, wx*(1.-wy)*(1.-bk)); wall*=1.+.10*(1.-wx); }
    else if(st==2){ wall*=.86+.14*pulse(g.y,.0,.30,fw.y); wall=mix(wall,wall*.6,bk); }
    else if(st==11){ wall*=1.06-.16*pulse(g.y,.0,.14,fw.y); wall=mix(wall,wall*.55,bk); }
    else if(st==1){ wall=mix(tint*.62,vec3(.36,.37,.38),.25)*(.7+.3*n2); wall=mix(wall,vec3(.045,.05,.055),bk); }
    else if(st==3){ float pil=1.-pulse(g.x/5.,.06,.94,fw.x/5.); win*=1.-pil; wall*=1.+.10*pil; float sill=pulse(g.y,.155,.20,fw.y)*pulse(g.x,.14,.86,fw.x); wall=mix(wall,vec3(.46,.41,.35),sill*.8); }
    win=saturate(win);
    // glass with recess shadow on top and one side, muntins on lofts
    float near=1.-smoothstep(.10,.30,max(fw.x,fw.y));
    float rec=1.-near*.62*(1.-smoothstep(.0,st==11?.24:.13,(wr.w-f.y)))-near*.35*(1.-smoothstep(.0,.10,f.x-wr.x)); if(st==1) rec=mix(1.,rec,.2);
    if(st==3){ vec2 q=(f-wr.xz)/(wr.yw-wr.xz)*vec2(4.,5.); float mu=1.-pulse(q.x,.09,.91,fw.x*6.)*pulse(q.y,.08,.92,fw.y*8.); win*=1.-mu*.85*near; wall=mix(wall,vec3(.05,.055,.055),mu*near*step(.01,wx*wy)); }
    float bl=step(1.-h*.7,(f.y-wr.z)/(wr.w-wr.z))*step(.5,hash12(ci*1.7+sd*77.))*near*(st==1?.12:.6);           // blinds
    // lights: single rooms in old houses, runs of a floor in offices. By day only a few
    vec2 li=vec2(floor(ci.x/grp),ci.y); float hl=hash12(li+sd*271.+.5), hv=hash12(li*3.1+sd*91.); float p=mix((st==3?.06+.09*h2:.03+.07*h2)*(1.+.9*uDeep),.14+.27*h2*h2,uNight);
    float on=mix(step(1.-p,hl), p*1.05, far); vec3 lc=mix(vec3(1.,.50,.19),vec3(1.,.74,.44),hv); lc=mix(lc,vec3(.80,.92,1.),step(.94,hv)*.6);
    float room=mix(.42+.58*smoothstep(0.,.75,(f.y-wr.z))+.25*sin(f.x*9.+h*40.)*near,.85,far);
    s.emissive=lc*on*win*room*mix(.62,1.9,uNight)*(.2+1.2*hv*hv*hv)*rec+vec3(1.,.72,.50)*win*rec*mix(sq(sq(h))*.10,.018,far)*(st==1?.4:1.);   // plus the dim mosaic of ordinary rooms
    vec3 gl=st==1||st==4 ? tint*.09+.006 : vec3(.018,.022,.027);
    s.albedo=mix(wall, mix(gl,vec3(.40,.37,.32),bl), win)*mix(1.,rec,win);
    float gls=win*(1.-bl); s.rough=mix(.88,.24,sqrt(gls)); s.f0=mix(.035,(st==1?.15:st==3?.06:.048)*mix(.65+.7*h,1.,max(far,st==1?.6:0.)),gls);
    s.N=normalize(Ng+(vec3(h,hash12(ci+9.7),hash12(ci+4.3))-.5)*mix(.012,.0015,far)*gls+vec3(0.,(vnoise(vUv*.05+sd*19.)-.5)*.045*gls,0.));
    s.ao*=mix(1.,.8+.2*rec,win);
  } else if(st==6){ s.albedo=tint*.2; s.emissive=tint*em; }
  else if(st==7){ s.metal=.55; s.rough=.46; s.albedo*=.75+.4*vnoise(vUv*.7+sd*20.); s.emissive=tint*em; }
  else if(st==8){ float n=vnoise(vUv*vec2(1.6,.35)+sd*31.); float seam=1.-pulse(vUv.x/.9,.06,.94,fwidth(vUv.x)/.9); s.albedo=mix(tint,tint*vec3(.62,.66,.62),n*.8)*(1.-.35*seam); s.rough=.72; }
  else if(st==9){ float n=fbm(vWPos.xz*.035), n1=vnoise(vUv*.9); s.albedo*=(.65+.5*n)*(.9+.2*n1); s.rough=.93; }
  else if(st==10){ // stone river wall with blind arches: u metres, v metres from the base; one arch per 9 m
    vec2 q=vec2(fract(vUv.x/9.)*9.-4.5, vUv.y); float px=max(fwidth(vUv.x),fwidth(vUv.y)); float r=length(vec2(q.x,max(q.y-8.,0.)))-3.1; float ar=1.-smoothstep(-px,px,r); ar*=smoothstep(.5-px,.5+px,q.y);
    float ring=smoothstep(.75+px,.75-px,abs(r-.35)); vec2 b=vec2(vUv.x+step(.5,fract(vUv.y/1.8))*.9,vUv.y)/vec2(1.8,.9); vec2 bf=max(fwidth(b),vec2(1e-3)); float jo=pulse(b.x,.03,.97,bf.x)*pulse(b.y,.05,.95,bf.y);
    float n=vnoise(vUv*.35+3.), hs=mix(hash12(floor(b)),.5,saturate(bf.y*2.)); float wet=1.-smoothstep(1.2,3.6,vUv.y+n);
    s.albedo*=(.72+.35*hs)*(.75+.4*n)*mix(.55,1.,jo)*(1.+.12*ring)*mix(1.,.28,ar)*mix(1.,.38,wet); s.albedo=mix(s.albedo,s.albedo*vec3(.7,.85,.6),wet*.6); s.ao*=mix(1.,.45,ar); s.rough=mix(.9,.4,wet);
    float lamp=ar*step(.72,hash12(vec2(floor(vUv.x/9.),7.))); float ld=length((q-vec2(0.,6.))*vec2(1.,.8)); lamp*=exp(-ld*ld*.16)*.22+smoothstep(.42,.22,ld)*3.; s.emissive=vec3(1.,.55,.22)*lamp*mix(.7,1.6,uNight);
  } else { s.albedo*=.72+.4*vnoise(vUv*vec2(.8,.12)+sd*50.)+.1*(vnoise(vUv*2.3)-.5); s.emissive=tint*em; }
  { float back=uDeep*smoothstep(.10,-.25,dot(Ng,uSunDir))*(st==6?0.:1.); s.albedo*=1.-.42*back; s.ao*=1.-.40*back; }                          // uDeep: faces turned away from the low sun stay dark, so that sunlit edges and lamps carry the drawing
  #ifdef BACKDROP
  // a kilometre out a window is smaller than a pixel. What still draws a tower there: dark bays between piers, belt courses, the edge that faces the sun, single rooms with the light on
  float hz=saturate(vMat.z/255.+.20*exp(-max(vWPos.y+7.,0.)/38.)); float lit=max(dot(Ng,uSunDir),0.); vec2 px=max(fwidth(vUv),vec2(1e-3));
  if((st<5||st==11)&&Ng.y<.5){ float b0=mix(4.6,7.2,hash11(sd*53.+3.)), bay=pulse(vUv.x/b0+sd*9.,.0,st==1?.72:.5,px.x/b0), belt=pulse(vUv.y/33.+sd*5.,0.,.09,px.y/33.);
    s.albedo*=mix(1.,.50,bay*(1.-.55*step(.1,lit)))*mix(1.,.72,belt); vec2 q=vUv/vec2(4.4,6.2), i=floor(q), f=q-i; float h=hash12(i+sd*611.), r=hash12(i*2.3+sd*77.);
    float on=step(.965-.05*uNight,h)*step(abs(f.x-.5),.30)*step(abs(f.y-.5),.26); s.emissive+=mix(vec3(1.,.62,.30),vec3(1.,.84,.62),r)*on*(.4+1.2*r)*mix(1.5,2.6,uNight); }
  if(st!=6) s.albedo*=mix(vec3(.84,.96,1.17),vec3(1.05,1.,.94),smoothstep(.0,.2,lit)); s.emissive+=s.albedo*(1.-s.metal)*uSunColor*(lit*3.2/PI);                            // shade cool, sunlit edge warm: shade() leaves only a third of the sun at this distance
  { vec3 hc=hazeSky(normalize(vec3(-V.x,.03+max(-V.y,0.)*.6,-V.z)))*.92; float k=st==6&&em>8.?hz*.3:hz; s.albedo*=1.-k; s.f0*=1.-k; s.ao*=1.-k*.8; s.emissive=mix(s.emissive, hc, k); }      // stacked layers of haze, thickest in the streets; only the beacons burn through
  #else
  if(st!=6){ float l=smoothstep(.12,.38,dot(Ng,uSunDir)); s.albedo*=mix(vec3(1.), min(1.,.21/max(luma(s.albedo),.02))*vec3(1.05,.98,.88), l*.85); s.rough=mix(s.rough,max(s.rough,.58),l); s.f0*=1.-.4*l; }                 // pale stone in the low sun: honey, never paper white; window bands glow instead of throwing the sun back as one white sheet
  if((vMat.z<127.5||vMat.z>128.5)&&st!=6){ float hs=vMat.z*1.6-7.+(hash11(floor(vWPos.z/13.+sd*7.)+sd*31.)-.5)*14.; float sh=1.-smoothstep(hs-2.5,hs+2.5,vWPos.y); s.N=normalize(s.N-uSunDir*(max(dot(s.N,uSunDir),0.)*sh)); s.ao*=mix(1.,.82,sh*(1.-smoothstep(0.,60.,vWPos.y))); }   // shade of the neighbours: turn the normal out of the sun
  #endif
  float k=smoothstep(uFade*.72,uFade,dist);                                     // dissolve into the sky at the end of the view distance
  if(k>0.){ s.albedo*=1.-k; s.f0*=1.-k; s.ao*=1.-k; s.emissive=mix(s.emissive, skyColor(normalize(vec3(-V.x,max(-V.y,.0)+.01,-V.z))), k); }
`;
export function facadeMaterial(ctx, { fade = 1000, backdrop = false, deep = 0 } = {}) {
  return ctx.mats.make({ name: backdrop ? 'backdrop' : 'facade', defines: backdrop ? { BACKDROP: 1 } : {}, uniforms: { uSkyTex: ctx.G.uSkyTex, tFogSky: ctx.pipeline.airUniforms.tFogSky, uFade: { value: fade }, uDeep: { value: deep } }, fragmentPars: PARS, surf: SURF_GLSL_F,
    vertexDeform: backdrop ? 'p.z += cameraPosition.z;' : '' });      // the backdrop travels with the camera (never reached)
}

// --- shade between buildings --------------------------------------------------------------------------------------------------
// list of { x, S, w, d, h } (centre, ring position of the centre, size, roof height above y = 0). Every item gets .sh = byte for aMat.z.
export function cityShade(list, occluders = [], loop = 2040) {
  const az = SUN_AZIMUTH * Math.PI / 180, te = Math.tan(SUN_ELEVATION * Math.PI / 180), dx = Math.sin(az), ds = Math.cos(az), all = [...list, ...occluders];
  for (const b of list) { let sum = 0; for (const k of [-.36, 0, .36]) { const px = b.x + b.w / 2 + .5, ps = b.S + k * b.d; let H = -7;
      for (const o of all) { if (o === b) continue; const x0 = o.x - o.w / 2 - px, x1 = o.x + o.w / 2 - px; if (x1 <= 0) continue; let c = o.S - ps; c -= Math.round(c / loop) * loop; const s0 = c - o.d / 2, s1 = c + o.d / 2; const t0 = Math.max(x0 / dx, s0 / ds, 0), t1 = Math.min(x1 / dx, s1 / ds); if (t1 > t0) H = Math.max(H, o.h - t0 * te); } sum += H; }
    let c = Math.max(0, Math.min(255, Math.round((sum / 3 + 7) / 1.6))); if (c === 128) c = 127; b.sh = c; }
}

// --- helpers ----------------------------------------------------------------
const b0 = { skip: '-y' };
export function pyramid(g, x0, z0, x1, z1, y0, y1, k = 0, kd = k) { // frustum roof; k = top size / base size
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a = (x1 - x0) / 2 * k, b = (z1 - z0) / 2 * kd, X0 = cx - a, X1 = cx + a, Z0 = cz - b, Z1 = cz + b;
  g.quad([x0, y0, z1], [x1, y0, z1], [X1, y1, Z1], [X0, y1, Z1]).quad([x1, y0, z1], [x1, y0, z0], [X1, y1, Z0], [X1, y1, Z1]).quad([x1, y0, z0], [x0, y0, z0], [X0, y1, Z0], [X1, y1, Z0]).quad([x0, y0, z0], [x0, y0, z1], [X0, y1, Z1], [X0, y1, Z0]);
  if (k > .02) g.quad([X0, y1, Z1], [X1, y1, Z1], [X1, y1, Z0], [X0, y1, Z0]); return g;
}
export const STONES = ['#c6c0b4', '#b0aaa0', '#9c9a96', '#d2ccc0', '#8f8c88', '#bdb2a2', '#86868a'];
export const BRICKS = ['#74483a', '#663c30', '#7d4e3e', '#86604c', '#5a3a30', '#8f6d55'];
const GLASS = ['#6f8ba0', '#5d7689', '#7f949c', '#43586b', '#8b938f', '#3f4f5c', '#54707e'], DARK = ['#46474a', '#3b3d40', '#54555a', '#34383d', '#524a44'], CONC = ['#b5b0a6', '#c6c0b4', '#9d978c', '#a8a49d'];

function waterTower(g, x, y, z, s = 1) {
  g.set(F.METAL, '#4a3f36', { ao: .8 }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box(x + a * 1.3 * s - .12, y, z + b * 1.3 * s - .12, x + a * 1.3 * s + .12, y + 3 * s, z + b * 1.3 * s + .12, b0);
  g.set(F.PLAIN, '#6a5240').cyl([x, y + 3 * s, z], [x, y + 6.6 * s, z], 1.9 * s, 1.75 * s, 10, { caps: false }); g.set(F.PLAIN, '#4c4038').cyl([x, y + 6.6 * s, z], [x, y + 8.2 * s, z], 2.05 * s, .05, 10, { caps: false });
}
function roofKit(g, r, x0, z0, x1, z1, y, { wt = .35, mast = .2 } = {}) { // parapet, penthouses, tanks, masts
  const w = x1 - x0, d = z1 - z0; g.set(F.PLAIN, '#8d8377', { ao: .9 }).box(x0 - .3, y - .1, z0 - .3, x1 + .3, y + 1.1, z1 + .3, b0);
  const n = r.int(1, 3); for (let i = 0; i < n; i++) { const a = w * r.range(.16, .42), b = d * r.range(.18, .42), cx = r.range(x0 + a / 2 + 1, x1 - a / 2 - 1), cz = r.range(z0 + b / 2 + 1, z1 - b / 2 - 1), h = r.range(2.6, 6); g.set(r.chance(.5) ? F.METAL : F.PLAIN, r.pick(['#8b8984', '#75706a', '#9a8f80']), { ao: .85 }).box(cx - a / 2, y, cz - b / 2, cx + a / 2, y + h, cz + b / 2, b0); }
  if (r.chance(wt)) waterTower(g, r.range(x0 + 3, x1 - 3), y + 1, r.range(z0 + 3, z1 - 3), r.range(.95, 1.25)); if (r.chance(wt * .5)) waterTower(g, r.range(x0 + 3, x1 - 3), y + 1, r.range(z0 + 3, z1 - 3), r.range(.85, 1.1));
  if (r.chance(mast)) { const x = r.range(x0 + 2, x1 - 2), z = r.range(z0 + 2, z1 - 2), h = r.range(8, 22); g.set(F.METAL, '#8c8a88').cyl([x, y, z], [x, y + h, z], .28, .08, 5, { caps: false }); }
}
const tier = (g, x, z, w, d, y0, y1, ao = [1, 1]) => g.box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2, { skip: '-y', aoY: ao });
// block with re-entrant corners: two crossed boxes, the vertical shadow lines give a tower its scale
const mass = (g, x, z, w, d, y0, y1, n = 0, ao = [1, 1]) => { if (n <= 0) return tier(g, x, z, w, d, y0, y1, ao); tier(g, x, z, w - 2 * n, d, y0, y1, ao); return tier(g, x, z, w, d - 2 * n, y0, y1 - .5, ao); };
const cornice = (g, x, z, w, d, y, tint, h = 1.1, e = .55) => { g.set(F.PLAIN, tint).box(x - w / 2 - e, y - h, z - d / 2 - e, x + w / 2 + e, y + .35, z + d / 2 + e); };
const mast = (g, x, z, y0, y1, r = .6, c = '#8f8c86') => g.set(F.METAL, c).cyl([x, y0, z], [x, y1, z], r, .08, 6, { caps: false });
const oct = (g, st, t, seed, x, z, prof) => { g.set(st, t, { seed }); g.push().translate(x, 0, z).rotateY(Math.PI / 8); g.lathe(prof, 8); g.pop(); };
export function beacon(g, x, y, z, col = '#ff7a1a', e = 26, r = .8) { g.set(F.EMIT, col, { emit: e }).sphere(x, y, z, r, 8, 6); }

// --- tower types. o = {x,z,w,d,h,y, seed}; h = height of the main roof, crowns rise above it; near = more geometry -----------------
export const TYPES = {
  deco(g, r, o) { // pre-war stone skyscraper: re-entrant corners, shoulders, setbacks, one of several crowns
    const t = o.tint || r.pick(STONES), { x, z } = o, sd = o.seed; let { w, d } = o, y = o.y; const H = o.h, st = r.chance(.5) ? F.STONE : F.RIBS, n = r.int(3, 4), cuts = [.36, .28, .21, .15].slice(0, n), sum = cuts.reduce((a, b) => a + b, 0);
    g.set(F.STONE, t, { seed: sd }); tier(g, x, z, w * 1.18, d * 1.1, y, y + Math.min(26, H * .2), [.4, 1]); cornice(g, x, z, w * 1.18, d * 1.1, y + Math.min(26, H * .2), t, .9, .4);
    for (let i = 0; i < n; i++) { const h = H * cuts[i] / sum, c = w * .11; g.set(st, t, { seed: sd }); mass(g, x, z, w, d, y, y + h, c, i ? [.86, 1] : [.45, 1]); if (i < n - 1) { g.set(st, t, { seed: sd }); mass(g, x, z, w * .9, d * .9, y + h - 1, y + h * 1.1 + 2, c * 1.3, [.9, 1]); }
      cornice(g, x, z, w - c * 2, d, y + h, t, .8, .3); y += h; if (i < n - 1) { w *= r.range(.76, .86); d *= r.range(.76, .86); } }
    const c = o.crown ?? r.int(0, 5);
    if (c === 0) { g.set(F.COPPER, '#5f8f7c', { seed: sd }); pyramid(g, x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, y + w * 1.25, .14); g.set(F.PLAIN, t); tier(g, x, z, w * .16, d * .16, y + w * 1.2, y + w * 1.5); mast(g, x, z, y + w * 1.45, y + w * 2.3, .5, '#b9a26a'); }
    else if (c === 1) { for (let i = 0; i < 4; i++) { w *= .76; d *= .76; const h = w * .5; g.set(F.RIBS, t, { seed: sd }); mass(g, x, z, w, d, y, y + h, w * .12); y += h; } mast(g, x, z, y - 1, y + H * .17, .9); }
    else if (c === 2) { g.set(F.STONE, t, { seed: sd }); tier(g, x, z, w * .62, d * .62, y, y + w * .55); for (const a of [-1, 1]) for (const b of [-1, 1]) { g.set(F.PLAIN, t); tier(g, x + a * w * .4, z + b * d * .4, w * .11, d * .11, y, y + w * .3); pyramid(g, x + a * w * .4 - w * .055, z + b * d * .4 - d * .055, x + a * w * .4 + w * .055, z + b * d * .4 + d * .055, y + w * .3, y + w * .52, .02); } g.set(F.COPPER, '#6d7f7a'); pyramid(g, x - w * .31, z - d * .31, x + w * .31, z + d * .31, y + w * .55, y + w * 1.45, .05); mast(g, x, z, y + w * 1.4, y + w * 1.9, .4); }
    else if (c === 3) { // needle: octagonal lantern on a stepped neck
      const R = w * .4; oct(g, F.RIBS, t, sd, x, z, [[R, y], [R, y + R * 1.5], [R * .8, y + R * 1.6], [R * .78, y + R * 2.7], [R * .5, y + R * 3.3], [R * .46, y + R * 3.9], [R * .12, y + R * 6.2]]); mast(g, x, z, y + R * 6, y + R * 8.6, .5); }
    else roofKit(g, r, x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, { wt: .6, mast: .5 });
  },
  spire(g, r, o) { // slim landmark: h counts to the tip of the needle
    const t = o.tint || '#a7a49e', { x, z, h: H, y, seed: sd } = o; let { w, d } = o; const Y = k => y + H * k; g.set(F.STONE, t, { seed: sd }); mass(g, x, z, w * 1.5, d * 1.5, y, Y(.17), w * .12, [.4, 1]); mass(g, x, z, w * 1.22, d * 1.22, Y(.16), Y(.30), w * .1); g.set(F.RIBS, t, { seed: sd }); mass(g, x, z, w, d, Y(.29), Y(.62), w * .13); g.set(F.RIBS, t, { seed: sd }); mass(g, x, z, w * .84, d * .84, Y(.61), Y(.70), w * .12);
    const c = o.metal || '#aeb6bb'; let k = .70, q = w * .72; for (let i = 0; i < 5; i++) { const h = .045 - i * .004; g.set(F.METAL, c, { seed: sd }); pyramid(g, x - q / 2, z - q / 2, x + q / 2, z + q / 2, Y(k), Y(k + h), .80); g.set(F.RIBS, t, { seed: sd }); q *= .74; k += h * .92; } g.set(F.METAL, c); pyramid(g, x - q * .5, z - q * .5, x + q * .5, z + q * .5, Y(k), Y(.94), .06); mast(g, x, z, Y(.93), Y(1), .35, c);
  },
  glass(g, r, o) {
    const t = o.tint || r.pick(GLASS), { x, z, w, d, h: H, y } = o, sd = o.seed; g.set(F.PLAIN, '#8b857b', { ao: .7 }); tier(g, x, z, w + 4, d + 4, y, y + 9); g.set(F.GLASS, t, { seed: sd }); const v = o.v ?? r.int(0, 5);
    if (v === 0) { mass(g, x, z, w, d, y, y + H, w * .1, [.5, 1]); g.set(F.METAL, '#59636a'); tier(g, x, z, w * .74, d * .74, y + H, y + H + 5); if (r.chance(.6)) mast(g, x + w * .1, z, y + H + 4, y + H * 1.2, .6); }
    else if (v === 1) { const A = y + H * .84, B = y + H, m = y + H * .72, X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2; tier(g, x, z, w, d, y, m, [.5, 1]); g.quad([X0, m, Z1], [X1, m, Z1], [X1, B, Z1], [X0, A, Z1], { uv: [X0, m, X1, B] }); g.quad([X1, m, Z0], [X0, m, Z0], [X0, A, Z0], [X1, B, Z0]); g.quad([X1, m, Z1], [X1, m, Z0], [X1, B, Z0], [X1, B, Z1], { uv: [-Z1, m, -Z0, B] }); g.quad([X0, m, Z0], [X0, m, Z1], [X0, A, Z1], [X0, A, Z0], { uv: [Z0, m, Z1, A] }); g.set(F.METAL, '#8b9398').quad([X0, A, Z1], [X1, B, Z1], [X1, B, Z0], [X0, A, Z0]); }
    else if (v === 2) { let W = w, D = d, Y = y; for (const k of [.45, .32, .23]) { g.set(F.GLASS, t, { seed: sd }); mass(g, x, z, W, D, Y, Y + H * k, W * .08, Y === y ? [.5, 1] : [.88, 1]); Y += H * k; g.set(F.METAL, '#5a6166'); tier(g, x, z, W * .84, D * .84, Y - .6, Y + 1.2); W *= .8; D *= .84; } mast(g, x, z, Y, Y + H * .18, .7, '#a7a59f'); }
    else if (v === 3) { const R = Math.min(w, d) / 2; g.cyl([x, y, z], [x, y + H, z], R, R, 22, { caps: false }); g.set(F.METAL, '#737b80').cyl([x, y + H, z], [x, y + H + 5, z], R * .9, R * .86, 22); }
    else if (v === 4) { // two interlocked slabs with a dark joint
      const s = r.sign(); tier(g, x - s * w * .24, z, w * .5, d, y, y + H, [.5, 1]); g.set(F.GLASS, t, { seed: sd + 40 }); tier(g, x + s * w * .27, z + d * .1, w * .46, d * .9, y, y + H * .8, [.5, 1]); g.set(F.METAL, '#2c3238'); tier(g, x, z - 1, w * .1, d * .8, y, y + H * .93); g.set(F.METAL, '#6b757c'); tier(g, x - s * w * .24, z, w * .36, d * .7, y + H, y + H + 4.5); }
    else { // tapering prism
      pyramid(g, x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, y + H, .66); const k = .66; g.set(F.METAL, '#aab3b8'); pyramid(g, x - w / 2 * k, z - d / 2 * k, x + w / 2 * k, z + d / 2 * k, y + H, y + H + w * .34, .3); mast(g, x, z, y + H + w * .3, y + H * 1.16, .5, '#c3c8ca'); }
  },
  dark(g, r, o) { // 60s-70s dark office slab with ribs
    const { x, z, w, d, h: H, y } = o, t = o.tint || r.pick(DARK), n = r.chance(.5) ? w * .09 : 0; g.set(F.RIBS, t, { seed: o.seed }); mass(g, x, z, w, d, y, y + H, n, [.5, 1]); g.set(F.PLAIN, t); tier(g, x, z, w - n * 2 + .5, d - n * 2 + .5, y + H - 5, y + H + 1.2); g.set(F.METAL, '#55504a'); tier(g, x, z, w * .6, d * .6, y + H, y + H + 5.5);
    if (r.chance(.5)) for (const a of [-1, 1]) mast(g, x + a * w * .2, z, y + H + 5, y + H + 5 + r.range(16, 34), .5, '#a59f96');
  },
  grid(g, r, o) { // exposed concrete frame, deep square windows, open loggia on top
    const { x, z, w, d, h: H, y } = o, t = o.tint || r.pick(['#c2b8a8', '#b3a894', '#a59d92', '#cbc6bc']); g.set(F.GRID, t, { seed: o.seed }); tier(g, x, z, w, d, y, y + H, [.45, 1]); g.set(F.PLAIN, '#3b3a38'); tier(g, x, z, w - 2, d - 2, y + H, y + H + 4.6); g.set(F.PLAIN, t); tier(g, x, z, w + .4, d + .4, y + H + 4.6, y + H + 6); for (let i = 0; i <= 5; i++) { const a = x - w / 2 + .5 + (w - 1) * i / 5; g.box(a - .5, y + H, z + d / 2 - 1, a + .5, y + H + 4.6, z + d / 2, b0); const b = z - d / 2 + .5 + (d - 1) * i / 5; g.box(x + w / 2 - 1, y + H, b - .5, x + w / 2, y + H + 4.6, b + .5, b0); }
    g.set(F.METAL, '#7d7a75'); tier(g, x - w * .12, z, w * .4, d * .4, y + H + 6, y + H + 10.5);
  },
  bands(g, r, o) { // stepped office block with ribbon windows: terraces fall towards the water
    const { x, z, w, d, h: H, y } = o, t = o.tint || r.pick(CONC), n = r.int(3, 4); for (let i = 0; i < n; i++) { const k = 1 - i / n * .62, X1 = x + w / 2 - (n - 1 - i) * w * .17; g.set(F.BANDS, t, { seed: o.seed }).box(x - w / 2, y, z - d / 2 + i * .4, X1, y + H * k, z + d / 2 + i * .4, { skip: '-y', aoY: [.45, 1] }); g.set(F.PLAIN, t).box(X1 - w * .17, y + H * k - .2, z - d / 2 + i * .4 - .2, X1 + .3, y + H * k + 1.1, z + d / 2 + i * .4 + .3, b0); }
    roofKit(g, r, x - w / 2, z - d / 2, x - w * .1, z + d / 2, y + H, { wt: .5, mast: .5 });
  },
  slab(g, r, o) { // slender residential slab: service core, balcony stacks on the sunny side
    const { x, z, w, d, h: H, y } = o, t = o.tint || r.pick(CONC); g.set(r.chance(.5) ? F.BANDS : F.GRID, t, { seed: o.seed }); tier(g, x, z, w, d, y, y + H, [.5, 1]); g.set(F.PLAIN, t); tier(g, x - w * .28, z, w * .14, d + 1.4, y, y + H + 4.5, [.5, 1]); if (o.near) for (let k = 4; k < H - 3; k += 3.5) { g.set(F.PLAIN, t, { ao: .8 }); g.box(x + w * .5, y + k, z - d * .4, x + w * .5 + 1.3, y + k + .9, z + d * .4, { skip: '-y-z' }); }
    roofKit(g, r, x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + H, { wt: .3, mast: .35 });
  },
  loft(g, r, o) { // brick loft / warehouse block, stepped roofline, water towers
    const { x, z, w, d, h: H, y } = o, t = o.tint || r.pick(BRICKS); g.set(F.LOFT, t, { seed: o.seed }); tier(g, x, z, w, d, y, y + H, [.5, 1]); cornice(g, x, z, w, d, y + H, '#8a7a66', 1.4, .7); if (o.near) cornice(g, x, z, w, d, y + 5.2, '#9a8a74', .7, .35);
    if (r.chance(.5)) { const a = w * .5; g.set(F.LOFT, t, { seed: o.seed + 9 }); tier(g, x + r.sign() * w * .2, z, a, d * .8, y + H, y + H + r.range(4, 9)); } roofKit(g, r, x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + H, { wt: .85, mast: .25 });
  },
  prewar(g, r, o) { // stone apartment house: base, shaft, attic, stepped penthouses
    const { x, z, w, d, h: H, y } = o, t = o.tint || r.pick([...STONES, ...BRICKS]); g.set(F.STONE, '#c4b8a2', { seed: o.seed }); tier(g, x, z, w + .4, d + .4, y, y + 8, [.45, 1]); g.set(F.STONE, t, { seed: o.seed }); mass(g, x, z, w, d, y + 8, y + H, w * .08); cornice(g, x, z, w, d, y + 8, '#b7a990', .6, .5); cornice(g, x, z, w, d, y + H, '#b7a990', 1.6, .9); cornice(g, x, z, w, d, y + H - 8, '#b7a990', .5, .3);
    let W = w, Y = y + H; for (let i = 0; i < 2; i++) { W *= .72; const h = r.range(4, 9); g.set(F.STONE, t, { seed: o.seed }); tier(g, x + r.range(-1, 1), z, W, d * .7, Y, Y + h); Y += h; } roofKit(g, r, x - W / 2, z - d * .3, x + W / 2, z + d * .3, Y, { wt: .8, mast: .2 });
  },
  crane(g, r, o) { // building under construction with a tower crane
    const { x, z, w, d, h: H, y } = o; g.set(F.GLASS, '#7c8f98', { seed: o.seed }); tier(g, x, z, w, d, y, y + H * .62, [.55, 1]); g.set(F.PLAIN, '#9b948a'); for (let k = 0; k < 9; k++) { const Y = y + H * .62 + k * 3.9; g.box(x - w / 2, Y + 3.5, z - d / 2, x + w / 2, Y + 3.9, z + d / 2); } g.set(F.PLAIN, '#7f776c'); tier(g, x, z, w * .4, d * .4, y + H * .6, y + H * .62 + 38);
    for (const a of [-.48, -.16, .16, .48]) for (const b of [-.48, .48]) g.box(x + a * w - .4, y + H * .62, z + b * d - .4, x + a * w + .4, y + H * .62 + 35, z + b * d + .4, b0);
    const X = x + w * .5 + 2.5, T = y + H * .62 + 58; g.set(F.METAL, '#c98a34').box(X - .8, y, z - .8, X + .8, T, z + .8); const s = o.side ?? (o.x > 0 ? -1 : 1); g.box(X - 14 * s, T - 1, z - .6, X + 44 * s, T + .6, z + .6); pyramid(g, X - 1, z - 1, X + 1, z + 1, T, T + 9, .1); g.set(F.METAL, '#6b6b6b').cyl([X, T + 8.6, z], [X + 40 * s, T + .8, z], .14, .14, 4, { caps: false }).cyl([X, T + 8.6, z], [X - 13 * s, T + .8, z], .14, .14, 4, { caps: false }); g.set(F.PLAIN, '#77706a').box(X - 13 * s, T - 4, z - 1.1, X - 9.5 * s, T - 1, z + 1.1); beacon(g, X, T + 9.4, z, '#ff3b1f', 18, .45);
  },
};
// o.sh (from cityShade) is written into aMat.z of everything the building adds
export function building(g, r, type, o) { o.seed ??= r.int(0, 255); o.y ??= -7; const a = g.M.n; TYPES[type](g, r, o); if (o.sh !== undefined) for (let i = a + 2; i < g.M.n; i += 4) g.M.a[i] = o.sh; return g; }
