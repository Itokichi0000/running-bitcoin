// ---------------------------------------------------------------------------
// Frame pipeline
//   shadows -> planar mirror of the canal (low res) -> opaque MRT (HDR colour + ambient share | normal/rough/refl | motion) + depth
//   -> AO, reflections, sun shafts (half / quarter res) -> combine (+ air) -> transparent FX                    | all of this at the size that is DRAWN: w x h, from frame to frame shifted by a part of a pixel
//   -> TAA, which puts the jittered frames together at the size of the CANVAS: tw x th, up to twice as much per axis (tier low: the drawn size, the grade enlarges)
//   -> motion blur or, with a long lens, depth of field -> bloom, metering (from half the drawn size on) -> sharpening and grade
//
// Gameplay-driven parameters, ctx.pipeline.pp:
//   exposure (multiplies the automatic one) · blur (motion blur scale) · focus (0..1 depth of field, see _focus: normally it follows the lens by itself), lens (how much of that is wanted, 0..1) · flash (0..1 white) · tint (Color, multiplies) · sat (0..1.2) · dead (0..1)
// FX shaders that want to sit in the air like everything else: spread `pipeline.airUniforms` into their uniforms, prepend GLSL_COMMON+GLSL_ENV+GLSL_AIR
//   (from gfx/pipeline_glsl.js) and use  float T; vec3 a = air(uCam, dir, dist, false, T);  colour*T (+a*alpha for blended things).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { G } from './uniforms.js';
import { fsMaterial, fsPass, fsFresh } from './fs.js';
import * as SH from './pipeline_glsl.js';
import { GLSL_COMMON } from './glsl.js';
import { sunDisk } from './probes.js';
import { lamps } from './lamps.js';
import { LOOP, INDOOR, BOAT } from '../config.js';
import { course } from '../course.js';

// order of the opaque things in the camera and mirror pass: as three.js does it (material, then near to far), but inside one material plain, instanced and skinned meshes stay together (see shadows.js: every change costs a program look-up)
// Which material is drawn first: what covers the others. He and the decks lie over a third of the picture, leaves stand before water and hills. At S 1240 that saves one in eight runs of the surface shader (1.81 -> 1.58 per pixel) and costs nothing, the materials still come one after the other
const RANK = { runner: 0, 'boat-inst': 1, 'boat-solo': 1, coin: 1, people: 3, foliage: 5, water: 6, 'brook-water': 6, 'gorge-river': 6, 'backdrop-torii': 7, 'horizon-land': 8 }, rank = m => m.rank === undefined ? m.rank = RANK[m.name] ?? 4 : m.rank;
const kindOf = o => o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : o.isSkinnedMesh ? 3 : 0, BY_MATERIAL = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || rank(a.material) - rank(b.material) || a.material.id - b.material.id || kindOf(a.object) - kindOf(b.object) || (a.z < b.z ? -1 : a.z > b.z ? 1 : a.id - b.id);      // whole numbers only: a fraction as the result would be boxed on the heap at every comparison
const HALF = THREE.HalfFloatType, TILE = 32, MIR_FAR = 260, DECK_FAR = 190, MIR_LOD = 14, ROOF = BOAT.ROOF_Y, UNDER = /^(boat\d|boatShadow|coinShadow|link|life-(man|umbrella|bush|tuft|boat|beasts|duck))/;      // MIR_*, DECK_FAR, UNDER (what lies deeper than the decks): see _mirror
// World matrices of everything that can be seen. Four of five nodes hang in places that are far away and hidden: a hidden branch is left alone until it shows, what has moved takes all its children along, hidden or not. Who shows something later in the frame (mirrors, shadows: the cheap version of a chunk) can rely on World, which places both versions
const moveAll = THREE.Object3D.prototype.updateMatrixWorld, place = o => { if (o.matrixAutoUpdate || o.matrixWorldNeedsUpdate || o.updateMatrixWorld !== moveAll) { o.updateMatrixWorld(); return; } const C = o.children; for (let i = 0; i < C.length; i++) if (C[i].visible) place(C[i]); };
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: HALF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
const NEAR = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, RG = { ...NEAR, format: THREE.RGFormat };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const JIT = Array.from({ length: 32 }, (_, i) => [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5]);
const T = v => ({ value: v ?? null }), _v = new THREE.Vector3(), _q = new THREE.Vector4(), _c = new THREE.Vector4(), _m = new THREE.Matrix4(), _b = new THREE.Box3(), _s2 = new THREE.Vector2();

let full = fsPass;      // a pass over a whole target of the frame: phones clear it first (see fsFresh)

export class Pipeline {
  constructor(renderer, quality) {
    this.renderer = renderer; this.q = quality; if (quality.soft) G.uShadowQ.value.set(quality.soft, 1); this.w = this.h = this.tw = this.th = 0; this.oneFrame = 0; this.frame = 0; this.reset = true; this.lite = 0; this.one = quality.level === 1; full = this.one ? fsFresh : fsPass;   // one: motion blur and lens are part of the last pass (phones: see ONE in pipeline_glsl.js).   lite: set by AutoScale (quality.js) on machines where a lower resolution is not enough. 1 = no planar mirror (probes + SSR stay), far shadows less often, shorter view (main.js), smaller canvas. 2 = more of that, and no shafts, motion blur, ambient occlusion, screen-space reflections
    this.pp = { exposure: 1, blur: 1, flash: 0, tint: new THREE.Color(1, 1, 1), sat: 1, dead: 0, focus: 0, lens: 1 };
    // look: shared knobs, live-tweakable from the console (RB.ctx.pipeline.look)
    // The values here are the defaults; every light of the day brings its own (PRESETS[..].look in sky.js) and gfx/daylight.js glides between them, so a change from the console lasts until the light changes
    //   air: fog density, fogH 1/scale height, fogSun thicker towards the sun, phase glow around the sun, mist + mistH a second, low layer over the water, dust density inside the closed buildings, shaft + shaftIn sun shafts outside / inside
    //   grade: s*/h* colour of shade and highlights, shSat how much colour the darkest tones keep, satur, toe depth of the blacks, wb share of automatic white balance, local local exposure, key/aeMin/aeMax/aeK automatic exposure
    this.look = { fog: .0015, fogSun: 1.2, phase: .03, fogH: 1 / 70, mist: 0, mistH: 1 / 5, dust: .0050, shaft: .00016, shaftIn: 11, shutter: 1 / 200, bloom: .045, sharp: .8, clar: .06, veil: 1, local: .34, wb: .35, exposure: 1, key: .22, aeMin: .62, aeMax: 2.5, aeK: .65, sR: .88, sG: .96, sB: 1.14, hR: 1.02, hG: .995, hB: 1, satur: 1.12, toe: .0045, shSat: .62 };
    this.disc = new THREE.Vector3(0, 1, 0); this.freshSky = true;      // where sun or moon stand in the picture, and: the sky has changed since the last frame (both set by daylight.js)
    const q = quality, u = this.u = {
      uCam: T(new THREE.Vector3()), uInvVP: T(new THREE.Matrix4()), uVPj: T(new THREE.Matrix4()), uVPn: G.uVP, uPrevVP: G.uPrevVP, uV3: T(new THREE.Matrix3()), uPj: T(new THREE.Vector4()), uZp: T(new THREE.Vector2()), uProjPx: T(1),
      uRes: G.uRes, uHr: T(new THREE.Vector2(1, 1)), uFrame: G.uFrame, uTime: G.uTime, uDt: G.uDt, uReset: T(1), uSunDir: G.uSunDir, uSunColor: G.uSunColor, uShadowMap: G.uShadowMap, uShadowM: G.uShadowM, uShadowTexel: G.uShadowTexel, uShadowOn: G.uShadowOn, uShadowQ: G.uShadowQ,
      uEnvTex: G.uEnvTex, uEnvInt: G.uEnvInt, uZoneLUT: G.uZoneLUT, uLoop: G.uLoop, uLeg: G.uLeg, uFold: G.uFold, uSkyTex: G.uSkyTex, tFogSky: T(), uTun: T(new THREE.Vector4(0, 0, INDOOR.HALF_W, INDOOR.HEIGHT)), uFog: T(new THREE.Vector4()), uMist: T(new THREE.Vector3()), uPhase: T(.1), uGate: T(1), uShaft: T(1),
      tC: T(), tN: T(), tD: T(), tV: T(), tAO: T(), tGI: T(), uGI: T(1), tRf: T(), tRfM: T(), tVol: T(), tMir: T(), tMirV: T(), tMirD: T(), uMir: T(new THREE.Vector4()), uMirVP: T(new THREE.Matrix4()), uMirIVP: T(new THREE.Matrix4()), tDk: T(), tDkV: T(), tDkD: T(), uDk: T(new THREE.Vector4()), uDkVP: T(new THREE.Matrix4()), uDkIVP: T(new THREE.Matrix4()),
    };
    this.airUniforms = { uCam: u.uCam, uSunDir: G.uSunDir, uSunColor: G.uSunColor, tFogSky: u.tFogSky, uTun: u.uTun, uFog: u.uFog, uMist: u.uMist, uPhase: u.uPhase, uGate: u.uGate, uEnvTex: G.uEnvTex, uEnvInt: G.uEnvInt, uZoneLUT: G.uZoneLUT, uLoop: G.uLoop, uLeg: G.uLeg, uFold: G.uFold };
    const M = (frag, own = {}, defines = {}, extra = {}) => fsMaterial(frag, { ...u, ...own }, { defines, ...extra }); const D = {};
    if (q.ao) D.USE_AO = 1; if (q.ssr || q.mirror || q.deck) D.USE_RF = 1; if (q.vol) D.USE_VOL = 1; if (q.gi && q.ao) D.USE_GI = 1; if (q.contact) D.CONTACT = 1;
    this.mFog = M(SH.FOGSKY); this.mCombine = M(SH.COMBINE, {}, D); this.mTAA = M(SH.TAA, { tC: T(), tH: T(), tH2: T(), tVel: T(), uAge: T(1), uDtR: T(0), uJit: T(new THREE.Vector2()) }, { ...(q.level > 0 && { UP: 1 }), ...(this.one && { HAND: 1 }) }); this.mCopy = M(SH.COPY, { tC: T(), tH2: T() });
    const gi = q.gi && q.ao ? { GI: 1 } : {}; if (q.ao) { this.mAO = M(SH.AO, {}, { AO_SLICES: q.ao | 0, ...gi }); this.mAOB = M(SH.AOBLUR, { tA: T(), uDir: T(new THREE.Vector2()), ...(q.gi && { tG: T(), tHA: T(), tHG: T(), uLast: T(0) }) }, gi); }      // gi: light that goes from one thing to the next, comes out of the same samples as the occlusion
    // rs: reflections at the full size of the picture on tiers high and ultra, else at half. rfm: the combine pass knows how to move a mirror image by its own motion. Both only if COMBINE has the lines for it (RF_FULL, RF_MV)
    this.rs = q.level > 3 ? 1 : 2;      /* one reflection for every drawn pixel: ultra. 80 MB and four times the pixels of the pass */ this.rfm = q.level > 1 && SH.COMBINE.includes('RF_MV'); if (D.USE_RF) { const R = { RS: this.rs, ...(this.rfm && { RF_MV: 1 }) }; if (this.rs < 2) D.RF_FULL = 1; if (this.rfm) { D.RF_MV = 1; D.RS = this.rs; } this.mCombine.defines = { ...this.mCombine.defines, ...D }; this.mRf = M(SH.REFLECT, {}, { RS: this.rs, SSR_STEPS: q.ssr | 0, ...(q.deck && { DECK_TAPS: q.level > 3 ? 8 : q.level > 2 ? 6 : q.level > 1 ? 4 : 3 }), ...(q.mirror && { QUAY: 1 }) }); this.mRfT = M(SH.REFLECT_T, { tR: T(), tR1: T(), tH: T() }, R); }
    if (q.vol) { this.mVol = M(SH.VOL, {}, { VOL_STEPS: q.vol | 0 }); this.mVolB = M(SH.VOLBLUR, { tA: T() }); }
    if (q.blur) { const k = T(new THREE.Vector2()), mx = T(TILE), tl = q.level > 0 ? { TILES: 1 } : {}; this.uK = k; this.mTile = M(SH.MBTILE, { tVel: T(), uK: k, uMax: mx }, { TILE }); this.mNb = M(SH.MBNEIGH, { tA: T() }); if (!this.one) this.mMB = M(SH.MB, { tC: T(), tVel: T(), tN: T(), uK: k, uMax: mx }, { MB_TAPS: q.blur | 0, TILE, ...tl }); this.tiles = !!tl.TILES; }
    const one = this.one ? { ONE: 1, TILE, MB_TAPS: Math.max(1, q.blur | 0) } : {};
    if (q.dof) this.mDof = M(this.one ? SH.LENS : SH.DOF, { tC: T(), tB: T(), uLens: T(new THREE.Vector2()) }, { DOF_TAPS: q.dof | 0 });
    this.mDown = M(SH.DOWN, { tC: T(), uFirst: T(0) }); this.mUp = M(SH.UP, { tC: T(), uA: T(.6) }, {}, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation });
    this.mMeter = M(SH.METER, { tC: T(), tP: T(), tZ: T(), uAE: T(new THREE.Vector4()), uDiscDir: T(this.disc) });
    this.mFinal = M(SH.FINAL, { tC: T(), tB: T(), tE: T(), uOut: T(new THREE.Vector2(1, 1)), uSunS: T(new THREE.Vector4()), uTint: T(this.pp.tint), uExp: T(1), uFlash: T(0), uSat: T(1), uDead: T(0), uSharp: T(.5), uClar: T(.4), uStreak: T(0), uBloom: T(.05), uVeil: T(1), uUp: T(0), uLocal: T(.2), uWB: T(.3), uShT: T(new THREE.Vector3()), uHiT: T(new THREE.Vector3()), uToe: T(.0045), uShS: T(1), ...(this.one && { tVel: T(), tN: T(), tL: T(), uK: this.uK ?? T(new THREE.Vector2()), uLens: T(new THREE.Vector2()), uMax: T(TILE) }) }, one);
    this.fogSky = rt(64, 32); this.fogSky.texture.wrapS = THREE.RepeatWrapping; u.tFogSky.value = this.fogSky.texture;
    this.e0 = rt(1, 1, NEAR); this.e1 = rt(1, 1, NEAR);
    if (q.mirror || q.deck) { const c = this.mirCam = new THREE.PerspectiveCamera(); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; this.hidden = []; this.shown = []; this.swapped = []; }
  }
  // w x h: what is drawn. ow x oh: the canvas. The temporal filter makes the big picture out of the small one (not on tier low: there the history has the drawn size and the grade enlarges it).
  // A factor of more than 2 per axis is not worth the memory: then the history stays at twice the drawn size and the grade does the rest. In the hand up to 2.3: there the canvas stays what it is, and so must the history (80 MB of new targets in the middle of a run are a dropped frame).
  // Makes every size-dependent target, but only those whose size has changed: dynamic resolution touches w x h alone, so the history (and with it the picture) just goes on. A new canvas gets a copy of the old history.
  //   setSize   all at once. For the start and another window
  //   grow      the same as a list of small steps for a change in the middle of play: step() makes one target per frame while the old ones go on drawing, then all change places in one frame (`swap` is called there: the canvas). In
  //             Safari new targets cost 50 to 185 ms if they all come in one frame. Until then both sets are in memory (mobile: 70 to 90 MB more for a quarter of a second)
  setSize(w, h, ow = w, oh = h, swap = null) { this._plan(w, h, ow, oh, swap); if (!this.job) return; this._free(this.next, false); while (!this.job.next().done); this._swap(); }
  grow(w, h, ow = w, oh = h, swap = null) { this._plan(w, h, ow, oh, swap); if (this.job) this.next.soft = true; }
  get growing() { return !!this.job; }
  step() { if (this.job?.next().done) this._swap(); }
  _plan(w, h, ow, oh, swap) {
    if (this.job) { this.job = null; for (const t of Object.values(this.next.o).flat()) { t.mb?.dispose(); t.dispose(); } }      // changed its mind half way
    w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); const up = this.q.level > 0, cap = this.one ? 2.3 : 2, tw = up ? Math.max(w, Math.min(Math.round(ow), Math.round(w * cap))) : w, th = up ? Math.max(h, Math.min(Math.round(oh), Math.round(h * cap))) : h;
    const N = this.next = { w, h, tw, th, hist: tw !== this.tw || th !== this.th, drawn: w !== this.w || h !== this.h, soft: false, swap, o: {} }; if (N.hist || N.drawn) this.job = this._make(N); else swap?.();
  }
  _free(N, hist = true) {
    if (N.hist) { for (const t of [this.h1?.mb, this.h1, this.tl0, this.tl1]) t?.dispose(); this.h1 = this.tl0 = this.tl1 = null; if (hist) { this.h0?.mb?.dispose(); this.h0?.dispose(); } }
    if (N.drawn) { for (const k of ['gb', 'hdrFx', 'hdr', 'ao0', 'ao1', 'ah0', 'ah1', 'rf', 'rh0', 'rh1', 'vol0', 'vol1', 'mir', 'dk']) { this[k]?.dispose(); this[k] = null; } this.bl?.forEach(t => t.dispose()); this.bl = null; }
  }
  *_make(N) {
    const r = this.renderer, q = this.q, { w, h, tw, th, o } = N, put = t => { r.initRenderTarget(t); if (N.soft) { r.setRenderTarget(t); r.clear(true, true, false); r.setRenderTarget(null); } };      // painted once: many drivers only fetch the memory then
    if (N.hist) {      // colour + depth | motion, depth, flags. .mb is a second framebuffer over the colour alone: the older one of the two is of no use after the anti-aliasing and takes the picture with motion blur or depth of field, 8 bytes per canvas pixel saved
      for (const i of [0, 1]) { const t = o['h' + i] = rt(tw, th, { count: 2 }); Object.assign(t.textures[1], NEAR); put(t); if (!this.one) { const m = t.mb = rt(tw, th); m.texture = t.textures[0]; r.initRenderTarget(m); } yield; }
      if (this.tiles) { const a = Math.ceil(tw / TILE), b = Math.ceil(th / TILE); o.tl0 = rt(a, b, RG); o.tl1 = rt(a, b, RG); put(o.tl0); put(o.tl1); yield; } }
    if (!N.drawn) return; const depth = new THREE.DepthTexture(w, h, THREE.FloatType); Object.assign(depth, NEAR);
    o.gb = new THREE.WebGLRenderTarget(w, h, { count: 3, type: HALF, ...NEAR, depthTexture: depth });
    if (!q.ao && !q.ssr && !q.mirror && !q.deck) o.gb.textures[1].type = THREE.UnsignedByteType;                  // normals unused on 'low'
    o.gb.textures[0].minFilter = o.gb.textures[0].magFilter = THREE.LinearFilter;
    o.hdr = rt(w, h, { count: 2 }); Object.assign(o.hdr.textures[1], NEAR);
    // second framebuffer over the SAME colour texture, plus the scene depth: used to blend transparents after the combine pass
    o.hdrFx = rt(w, h, { depthTexture: depth, depthBuffer: true }); o.hdrFx.texture = o.hdr.textures[0];
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), all = [o.gb, o.hdr, o.hdrFx];
    if (q.ao) { const c = q.gi ? { count: 2 } : RG; o.ao0 = rt(hw, hh, c); o.ao1 = rt(hw, hh, c); all.push(o.ao0, o.ao1); if (q.gi) { o.ah0 = rt(hw, hh, c); o.ah1 = rt(hw, hh, c); all.push(o.ah0, o.ah1); for (const t of [o.ao0, o.ao1, o.ah0, o.ah1]) Object.assign(t.textures[0], NEAR); } }
    if (q.ssr || q.mirror || q.deck) { const f = this.rs, a = f < 2 ? w : hw, b = f < 2 ? h : hh, c = this.rfm ? { count: 2 } : {}; o.rf = rt(a, b, { count: 2, ...NEAR }); o.rh0 = rt(a, b, c); o.rh1 = rt(a, b, c); if (this.rfm) for (const t of [o.rh0, o.rh1]) Object.assign(t.textures[1], NEAR); all.push(o.rf, o.rh0, o.rh1); }
    if (q.vol) { const vw = Math.ceil(w / 4), vh = Math.ceil(h / 4); o.vol0 = rt(vw, vh, RG); o.vol1 = rt(vw, vh, RG); all.push(o.vol0, o.vol1); }
    o.bl = []; for (let i = 0, a = w, b = h; i < Math.max(3, q.bloom | 0); i++) { a = Math.max(4, a >> 1); b = Math.max(4, b >> 1); o.bl.push(rt(a, b)); }
    for (const [k, f] of [['mir', q.mirror], ['dk', q.deck]]) if (f) { const mw = Math.round(w * f), mh = Math.round(h * f), md = new THREE.DepthTexture(mw, mh, THREE.FloatType); Object.assign(md, NEAR);
      o[k] = new THREE.WebGLRenderTarget(mw, mh, { count: 3, type: HALF, ...NEAR, depthTexture: md, generateMipmaps: false }); const t = o[k].textures; t[0].minFilter = THREE.LinearMipmapLinearFilter; t[0].magFilter = THREE.LinearFilter; t[0].generateMipmaps = true; t[1].type = THREE.UnsignedByteType; all.push(o[k]); }
    for (const t of all) { put(t); yield; } for (const t of o.bl) put(t);
  }
  // the new ones take the places. What the frames before have gathered comes along, scaled: nothing starts to boil
  _swap() {
    const r = this.renderer, N = this.next, o = N.o, c = this.mCopy.uniforms, copy = (a, b) => { c.tC.value = a.textures[0]; c.tH2.value = a.textures[1] || a.textures[0]; fsPass(r, this.mCopy, b); }; this.job = null;
    if (N.hist) { if (this.h0 && !this.reset) copy(this.h0, o.h0); else this.reset = true; }
    if (N.drawn) { if (N.soft && !this.eco) for (const k of ['rh0', 'ah0']) if (this[k] && o[k]) copy(this[k], o[k]); if (!N.soft) { this.resetGI = this.resetRf = true; for (const [a, b] of [[o.rh1, o.rh0], [o.ah1, o.ah0], [!this.h0 && o.h1, o.h0]]) if (a) copy(a, b); } }      // the copies of black are for the driver: it builds the pass for these targets now, not in the middle of a run
    this._free(N); Object.assign(this, o); this.next = null; if (N.drawn) this.eco = false; this.tw = N.tw; this.th = N.th; this.u.uHr.value.set(N.tw, N.th); this.w = N.w; this.h = N.h; G.uRes.value.set(N.w, N.h);
    const f = Math.sqrt(N.tw * N.th / (N.w * N.h)); this.nJit = Math.min(JIT.length, Math.max(16, Math.ceil(8 * f * f))); G.uMip.value = -Math.log2(f) - (this.one ? .2 : .6);      /* 460 dpi: the finest level is lost on the eye and only shimmers */ N.swap?.(); r.setRenderTarget(null);
  }
  // MB of the targets that depend on the size, for the console: RB.ctx.pipeline.targets()
  targets() { const B = { [THREE.UnsignedByteType]: 4, [THREE.HalfFloatType]: 8, [THREE.FloatType]: 4 }, seen = new Set(), o = {}; let sum = 0; const add = (k, t) => { if (!t || seen.has(t)) return; seen.add(t); const i = t.image, b = i.width * i.height * (t.isDepthTexture ? 4 : t.format === THREE.RGFormat ? B[t.type] / 2 : B[t.type]) * (t.generateMipmaps ? 4 / 3 : 1) / 1048576; o[k] = +((o[k] || 0) + b).toFixed(1); sum += b; };
    for (const k of ['gb', 'hdr', 'ao0', 'ao1', 'ah0', 'ah1', 'rf', 'rh0', 'rh1', 'vol0', 'vol1', 'mir', 'dk', 'h0', 'h1', 'tl0', 'tl1']) if (this[k]) { for (const t of this[k].textures) add(k, t); add(k, this[k].depthTexture); } for (const t of this.bl) add('bloom', t.texture); return { drawn: [this.w, this.h], history: [this.tw, this.th], sum: Math.round(sum), ...o }; }
  // Depth of field without anybody having to ask for it: the lens decides, as in a real camera. While he runs it is wide (60 degrees, upright 73, see game/camera.js) and everything is sharp; the title and the shot from the side at the end use a
  // long one, and what lies behind him melts. pp.focus (0..1) may ask for more, pp.lens for less (the title: the place he waits at is half of the picture). Returns the strength
  _focus(camera) {
    const a = camera.aspect, k = Math.min(1, Math.max(0, (1.3 - a) / .58)), p = k * k * (3 - 2 * k); let run = 60 + 13 * p; if (a > 2) run = Math.min(run, Math.atan(1.4826 / a) * 360 / Math.PI); const s = Math.min(1, Math.max(0, (run - 3.5 - camera.fov) / 9)); return Math.min(1, Math.max(this.pp.focus, s * s * (3 - 2 * s) * this.pp.lens));
  }

  // --- planar mirrors: the canal (y = 0) and the decks (y = 3.8, all roofs of the three lanes) --------------------------------
  // What stands above the plane is drawn once more, seen from below it, at reduced size. The picture of the water is read by the water itself (gfx/water_glsl.js) and by wet quays, the picture of the
  // decks by REFLECT: a ray through the screen knows neither the sky nor what is hidden behind the runner, and left black streaks in every polished roof. The price is kept down here:
  //   never      mesh or group with userData.noMirror, everything whose top is lower than .45 m above the plane (paving seen from below, the water itself), meshes of less than 60 triangles (a few flags: every draw call has its price), chunks that start further than MIR_FAR away
  //              (unless userData.mirrorFar is set on the chunk object: landmarks on the axis)
  //   lod        from MIR_LOD on a chunk shows its lod version in the water, whatever the camera sees
  //   swap       a chunk object may bring userData.mirror = on => {}: called with true before and false after the mirror pass, to show something cheaper there (flat instead of modelled roof tiles)
  //   small      single meshes that would cover less than about 3 pixels of the mirror picture
  //   decks      nothing that lies deeper than they do: no hulls, no people, no animals; but the runner, coins and everything that stands on the lanes
  // meshes of `o` that never rise above the plane: [never drawn, others with their radius] (cached per object, built when it is first seen)
  _low(o, deck) {
    const key = deck ? 'dkSet' : 'mirSet', top = deck ? ROOF + .5 : .45; let l = o.userData[key]; if (l) return l; l = o.userData[key] = { hide: [], near: [] };
    const walk = m => { if (m.name === 'sky') return; if (m.userData.noMirror) { l.hide.push(m); return; } if (m.isMesh && !m.isSkinnedMesh) { const im = m.isInstancedMesh, bb = im ? m.boundingBox : (m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox));
        if (bb && !bb.isEmpty()) { _b.copy(bb).applyMatrix4(m.matrixWorld); if (_b.max.y < top || (!im && m.geometry.index?.count < 180)) { l.hide.push(m); if (!m.children.length) return; } else { _b.getSize(_v); l.near.push({ m, n: im ? 1e6 : (m.geometry.index?.count || 0) / 3, r: _v.length() * .5, z: (_b.max.z + _b.min.z) * .5 - o.matrixWorld.elements[14] }); } } } for (const c of m.children) walk(c); };
    walk(o); return l;
  }
  _mirror(scene, camera, deck = false) {
    const u = this.u, y = deck ? ROOF : 0, M = deck ? u.uDk.value : u.uMir.value, VP = deck ? u.uDkVP.value : u.uMirVP.value, rt = deck ? this.dk : this.mir, on = camera.position.y > y + .3; M.set(on ? 1 : 0, y, 0, 0); if (!on) return;
    // mirrored camera (a proper rotation: x is negated, so triangle winding stays intact; look-ups are projective in world space)
    const c = this.mirCam, e = camera.matrixWorld.elements, P = c.projectionMatrix.copy(camera.projectionMatrix), p = P.elements;
    c.matrixWorld.set(-e[0], e[4], e[8], e[12], e[1], -e[5], -e[9], 2 * y - e[13], -e[2], e[6], e[10], e[14], 0, 0, 0, 1); c.position.set(e[12], 2 * y - e[13], e[14]); c.matrix.copy(c.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    { const v = camera.view, on = v?.enabled; p[8] = on ? 1 - (2 * v.offsetX + v.width) / v.fullWidth : 0; p[9] = on ? 1 - (2 * v.offsetY + v.height) / v.fullHeight : 0; if (on) { p[8] *= v.fullWidth / v.width; p[9] *= v.fullHeight / v.height; } const J = JIT[(this.frame + 15) % JIT.length]; p[8] += J[0] * 2 / rt.width; p[9] += J[1] * 2 / rt.height; }      // jittered by its own, larger pixel: water and reflections are put together from many frames, so the small picture gains the detail of a bigger one and its edges stop being stairs. A window into a larger picture (camera.setViewOffset, used to look at 100 % crops of big screens) moves the mirror picture along, x the other way round
    // oblique near plane = mirror plane
    const n = _q.set(0, 1, 0, -(y + (deck ? .004 : .01))); n.applyMatrix4(_m.copy(c.matrixWorldInverse).invert().transpose());
    _c.set((Math.sign(n.x) + p[8]) / p[0], (Math.sign(n.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); n.multiplyScalar(2 / n.dot(_c)); p[2] = n.x; p[6] = n.y; p[10] = n.z + 1; p[14] = n.w; c.projectionMatrixInverse.copy(P).invert();
    VP.multiplyMatrices(P, c.matrixWorldInverse); (deck ? u.uDkIVP : u.uMirIVP).value.copy(VP).invert(); const px = M.z = rt.height * p[5] * .5;
    const H = this.hidden, S = this.shown, camZ = camera.position.z, hide = o => { if (o.visible) { o.visible = false; H[H.n++] = o; } }, W = this.swapped; H.n = S.n = W.n = 0;      // lists that keep their length: emptied ones would grow again in every frame, 20 KB of garbage
    const eco = this.q.level < 3, few = m => m.isInstancedMesh && m.count * (m.geometry.index?.count || 0) < (eco ? 1500 : 450), pix = deck ? (eco ? 5 : 2.6) : eco ? 3.4 : 1.6;      // few: an instance pool with a handful of triangles is a whole draw call for a twig. A banner over the roofs has few triangles too, but it is what glows in a wet deck: what is large in the picture stays
    const thin = o => { const L = this._low(o, deck), z0 = o.matrixWorld.elements[14], A = L.hide, B = L.near; for (let i = 0; i < A.length; i++) hide(A[i]); for (let i = 0; i < B.length; i++) { const q = B[i], d = camZ - z0 - q.z; if (d - q.r > 12 && (q.r * px < pix * d || (eco && q.n < 500 && !(deck && q.r * px > 16 * d)))) hide(q.m); } };
    const world = this.world ||= scene.getObjectByName('world'), tf = this.tf ||= scene.getObjectByName('boatFrame'), list = world?.userData.chunks, far = (deck ? (eco ? .8 : 1) * DECK_FAR : MIR_FAR) * (this.q.view / 660);
    if (list) for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.on || k.name === 'canal') { if (k.object.visible) hide(k.object); continue; } const o = k.object, d = camZ - k.z; if (d > far && !o.userData.mirrorFar) { hide(o); if (k.lod) hide(k.lod); continue; }
        if (k.lod && d > MIR_LOD && o.visible) { hide(o); k.lod.visible = true; S[S.n++] = k.lod; thin(k.lod); } else { const v = o.visible ? o : k.lod || o; if (v.userData.mirror) { v.userData.mirror(true); W[W.n++] = v; } thin(v); } }
    else if (world) for (const ch of world.children) if (ch.visible) { if (ch.position.z < camZ - far || ch.name === 'canal') hide(ch); else thin(ch); }
    if (tf) for (let i = 0, F = tf.children; i < F.length; i++) { const ch = F[i]; if (!ch.visible) continue; if (!deck) thin(ch); else if (UNDER.test(ch.name) || (eco && /^(things|ev-(lamp|rope))/.test(ch.name))) hide(ch); }
    for (let i = 0, F = scene.children; i < F.length; i++) { const ch = F[i]; if (!ch.visible || ch === world || ch === tf) continue; if ((deck && UNDER.test(ch.name)) || few(ch)) hide(ch); else if (ch.isGroup && ch.children.length > 2) for (let j = 0, C = ch.children; j < C.length; j++) if (C[j].visible && few(C[j])) hide(C[j]); }
    if (!deck) { const hero = this.hero ||= scene.getObjectByName('runner'); if (hero) hide(hero); }      // 90 000 triangles, and in the water his image is always covered by the boat he stands on
    const r = this.renderer, d = sunDisk(scene, 0), i0 = r.info.render.triangles, i1 = r.info.render.calls; r.setRenderTarget(rt); r.clear(true, true, false); const sq = G.uShadowQ.value, sx = sq.x, sy = sq.y; sq.set(5, 0); r.setOpaqueSort(BY_MATERIAL); r.render(scene, c); r.setOpaqueSort(null); sq.set(sx, sy);      // a mirror image is seen through waves or at half the size: a third of the taps for its shadows, nobody can tell
    if (this.mirFx?.children.length) r.render(this.mirFx, c);      // glowing things of the fx scene that must show in the water (fireworks): their shaders write zero into the second and third target
    this[deck ? 'dkCost' : 'mirCost'] = [r.info.render.triangles - i0, r.info.render.calls - i1]; sunDisk(scene, d); for (let i = 0; i < H.n; i++) H[i].visible = true; for (let i = 0; i < S.n; i++) S[i].visible = false; for (let i = 0; i < W.n; i++) W[i].userData.mirror(false);
    const t = rt.textures; if (deck) { u.tDk.value = t[0]; u.tDkV.value = t[2]; u.tDkD.value = rt.depthTexture; } else { u.tMir.value = t[0]; u.tMirV.value = t[2]; u.tMirD.value = rt.depthTexture; }
  }

  // bounced light: the same two blurs as the occlusion, the second one mixes in the last frame
  _gi(b, a) { b.tA.value = a.texture; b.tG.value = a.textures[1]; }
  _bounce(r, u, b) { this._gi(b, this.ao1); b.tHA.value = this.ah0.texture; b.tHG.value = this.ah0.textures[1]; b.uLast.value = 1; const rs = u.uReset.value; if (this.resetGI) u.uReset.value = 1; fsPass(r, this.mAOB, this.ah1); u.uReset.value = rs; b.uLast.value = 0; this.resetGI = false; [this.ah0, this.ah1] = [this.ah1, this.ah0]; u.tAO.value = this.ah0.texture; u.tGI.value = this.ah0.textures[1]; }

  // scene: opaque; fxScene: transparent/additive (no MRT outputs, plain HDR colour)
  render(scene, fxScene, camera, shadows) {
    const r = this.renderer, f = this.frame++, u = this.u, q = this.q, pp = this.pp, K = this.look, w = this.w, h = this.h, V = this.reset; G.uFrame.value = f % 1024; lamps.update();
    camera.updateMatrixWorld(); camera.updateProjectionMatrix(); u.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    G.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (V) G.uPrevVP.value.copy(G.uVP.value);
    const [jx, jy] = JIT[f % this.nJit], P = camera.projectionMatrix.elements; P[8] += jx * 2 / w; P[9] += jy * 2 / h; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    u.uVPj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); u.uInvVP.value.copy(u.uVPj.value).invert(); u.uV3.value.setFromMatrix4(camera.matrixWorldInverse); u.uPj.value.set(1 / P[0], 1 / P[5], P[8], P[9]); u.uZp.value.set(P[10], P[14]); u.uProjPx.value = P[5] * h * .5;
    u.uReset.value = V ? 1 : (K.dbgT || 0) * .1;
    u.uFog.value.set(K.fog, K.fogH, K.dust, K.fogSun); u.uMist.value.set(K.mist, K.mistH, K.shaftIn); u.uPhase.value = K.phase; u.uShaft.value = K.shaft;
    { const cz = camera.position.z, d1 = course.ahead(course.end(INDOOR.S1), 40), d0 = d1 - course.end(INDOOR.S1) + course.first(INDOOR.S0), far = d0 > 620 ? 1e5 : 0; u.uTun.value.x = cz - d0 - 1 - far; u.uTun.value.y = cz - d1 + 1 - far; const t = Math.min(1, Math.max(0, (98 - d1 - far) / 62)); u.uGate.value = .035 + .965 * t * t * (3 - 2 * t); }   // the copy of the closed buildings (mill and vault) that is not behind us
    if (V || this.freshSky) { this.freshSky = false; fsPass(r, this.mFog, this.fogSky); }

    place(scene); const au = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false; r.autoClear = false;
    if (shadows) { shadows.lite = this.lite; shadows.render(scene, camera, V || shadows.dirty); }
    const eco = this.lite > 1; if (eco && !this.eco) for (const [t, c, a] of [[this.ao0, 0xffffff, 1], [this.rh0, 0, 0], [this.rh1, 0, 0]]) if (t) { r.setClearColor(c, a); r.setRenderTarget(t); r.clear(true, false, false); r.setClearColor(0, 1); } if (!eco && this.eco) this.resetRf = this.resetGI = true; this.eco = eco; u.uGI.value = eco ? 0 : this.look.gi ?? 1;      // lite 2: no occlusion and no reflection is what the combine pass reads from now on, without another shader
    if (q.mirror) { if (this.lite < 1) this._mirror(scene, camera); else u.uMir.value.x = 0; } if (q.deck) { if (this.lite < 1) this._mirror(scene, camera, true); else u.uDk.value.x = 0; }
    r.setRenderTarget(this.gb); r.clear(true, true, false); r.setOpaqueSort(BY_MATERIAL); r.render(scene, camera); r.setOpaqueSort(null); scene.matrixWorldAutoUpdate = au;
    const [tC, tN, tV] = this.gb.textures; u.tC.value = tC; u.tN.value = tN; u.tV.value = tV; u.tD.value = this.gb.depthTexture;
    if (eco) { u.tAO.value = this.ao0?.texture ?? null; u.tRf.value = this.rh0?.texture ?? null; }
    else if (q.ao) { full(r, this.mAO, this.ao0); const b = this.mAOB.uniforms; if (q.gi) { this._gi(b, this.ao0); b.tHA.value = this.ah0.texture; b.tHG.value = this.ah0.textures[1]; } else b.tA.value = this.ao0.texture; b.uDir.value.set(1, 0); full(r, this.mAOB, this.ao1); b.tA.value = this.ao1.texture; b.uDir.value.set(0, 1); if (!q.gi) { full(r, this.mAOB, this.ao0); u.tAO.value = this.ao0.texture; } else this._bounce(r, u, b); }
    if (this.mRf && !eco) {
      if (q.mirror) { const t = this.mir.textures; u.tMir.value = t[0]; u.tMirV.value = t[2]; u.tMirD.value = this.mir.depthTexture; } if (q.deck) { const t = this.dk.textures; u.tDk.value = t[0]; u.tDkV.value = t[2]; u.tDkD.value = this.dk.depthTexture; }
      full(r, this.mRf, this.rf); const t = this.mRfT.uniforms; t.tR.value = this.rf.textures[0]; t.tR1.value = this.rf.textures[1]; t.tH.value = this.rh0.texture; const rs = u.uReset.value; if (this.resetRf) u.uReset.value = 1; full(r, this.mRfT, this.rh1); u.uReset.value = rs; this.resetRf = false;
      [this.rh0, this.rh1] = [this.rh1, this.rh0]; u.tRf.value = this.rh0.texture; if (this.rfm) u.tRfM.value = this.rh0.textures[1];
    }
    if (this.lite > 1) u.uShaft.value = 0; else if (q.vol) { full(r, this.mVol, this.vol0); this.mVolB.uniforms.tA.value = this.vol0.texture; full(r, this.mVolB, this.vol1); u.tVol.value = this.vol1.texture; }
    full(r, this.mCombine, this.hdr);
    if (fxScene.children.length) { r.setRenderTarget(this.hdrFx); r.render(fxScene, camera); }

    this._post(scene, camera, V, jx, jy);
    if (this.dbg) this._debug();
    G.uPrevVP.value.copy(G.uVP.value); this.reset = false; if (shadows) shadows.dirty = false;
  }
  // from the drawn picture (hdr: colour, motion) to the canvas
  _post(scene, camera, V, jx, jy) {
    const r = this.renderer, u = this.u, q = this.q, pp = this.pp, K = this.look, t = this.mTAA.uniforms, vel = this.hdr.textures[1]; t.tC.value = this.hdr.textures[0]; t.tH.value = this.h0.texture; t.tH2.value = this.h0.textures[1]; t.uJit.value.set(jx, jy); t.tVel.value = vel; this.age = V ? 1 : this.age + 1; t.uAge.value = 1 / this.age; const dq = G.uDt.value / (this.dtOld || 1); this.dtOld = G.uDt.value; t.uDtR.value = this.age > 1 && dq > .4 && dq < 2.5 ? dq : 0; full(r, this.mTAA, this.h1); [this.h0, this.h1] = [this.h1, this.h0];
    let src = this.h0.texture; const vd = this.h0.textures[1];      // dilated motion: a pixel that the anti-aliasing mixed from runner and roof counts as runner, otherwise the roof's streaks carry orange dots away from his outline
    const lens = this.mDof && this.lite < 2 ? this._focus(camera) : 0, streak = q.blur && pp.blur > .01 && !V && this.lite < 2 && lens < .02;      // a long lens or a fast one, never both
    if (streak) {
      const dt = Math.max(G.uDt.value, 1 / 240), sc = Math.min(K.shutter / dt, 1.6) * .5 * pp.blur * Math.min(1, .25 + 45 * dt) * Math.min(1, .4 + .6 * camera.aspect); this.uK.value.set(this.tw * sc, this.th * sc); const m = (this.mMB ?? this.mFinal).uniforms; m.uMax.value = Math.min(TILE, this.th * .012);      // half a streak; a whole one is up to 2.4 % of the height, at the edges only (foc). At 120 pictures a second the eye does most of it by itself. Upright, the edges of the picture are only half as far from where he looks, and rush less
      if (this.tiles) { this.mTile.uniforms.tVel.value = vd; full(r, this.mTile, this.tl0); this.mNb.uniforms.tA.value = this.tl0.texture; full(r, this.mNb, this.tl1); m.tN.value = this.tl1.texture; }
      if (!this.one) { m.tC.value = src; m.tVel.value = vd; fsPass(r, this.mMB, this.h1.mb); src = this.h1.texture; }
    }
    // bloom pyramid, from half the drawn size on; its smallest level (before the way up) meters the exposure
    const B = this.bl, n = B.length, d = this.mDown.uniforms; for (let i = 0; i < n; i++) { d.tC.value = i ? B[i - 1].texture : src; d.uFirst.value = i ? 0 : 1; full(r, this.mDown, B[i]); }
    const m = this.mMeter.uniforms; m.tC.value = B[n - 1].texture; m.tP.value = this.e0.texture; m.tZ.value = vel; m.uAE.value.set(K.key, K.aeMin, K.aeMax, K.aeK); full(r, this.mMeter, this.e1); [this.e0, this.e1] = [this.e1, this.e0];
    const O = this.mFinal.uniforms; if (this.one) { O.uLens.value.set(0, 1); O.tVel.value = vd; }      // rh1, the older reflections, is of no use any more in this frame: the lens draws into it
    if (lens >= .02) { const L = this.mDof.uniforms, hero = this.hero ||= scene.getObjectByName('runner'); L.uLens.value.set(lens * .0045 * Math.min(this.tw, this.th), hero ? Math.max(1, -_v.setFromMatrixPosition(hero.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z) : 5); L.tC.value = src; L.tB.value = B[0].texture; if (this.one) { if (this.rh1) { full(r, this.mDof, this.rh1); O.tL.value = this.rh1.texture; O.uLens.value.copy(L.uLens.value); } } else { fsPass(r, this.mDof, this.h1.mb); src = this.h1.texture; } }
    const up = this.mUp.uniforms; for (let i = n - 2; i >= 0; i--) { up.tC.value = B[i + 1].texture; up.uA.value = .62; fsPass(r, this.mUp, B[i]); }

    const o = this.mFinal.uniforms; o.tC.value = src; o.tB.value = B[0].texture; o.tE.value = this.e0.texture; r.getDrawingBufferSize(_s2); o.uOut.value.copy(_s2); o.uUp.value = this.tw < _s2.x * .97 ? 1 : 0;
    _q.set(_v.copy(this.disc).multiplyScalar(1e3).add(u.uCam.value).x, _v.y, _v.z, 1).applyMatrix4(G.uVP.value); const s = o.uSunS.value; if (_q.w > 0) s.set(_q.x / _q.w * .5 + .5, _q.y / _q.w * .5 + .5, THREE.MathUtils.smoothstep(_q.w, 100, 500), 0); else s.set(.5, 2, 0, 0);
    o.uExp.value = pp.exposure * K.exposure; o.uFlash.value = pp.flash; o.uSat.value = pp.sat * K.satur * 1.06; o.uShT.value.set(K.sR, K.sG, K.sB); o.uHiT.value.set(K.hR, K.hG, K.hB); o.uToe.value = K.toe * .25; o.uShS.value = K.shSat; o.uDead.value = pp.dead; o.uTint.value = pp.tint; { const k = Math.min(1, .35 + .65 * _s2.y / 900); o.uSharp.value = K.sharp * k * (this.one ? .7 : 1); o.uClar.value = K.clar * k; }      // in a small window the same scene is packed into fewer pixels and is crisp by itself
    o.uStreak.value = streak ? 1 : 0; o.uBloom.value = q.bloom ? K.bloom : 0; o.uVeil.value = K.veil; o.uLocal.value = K.local * .65; o.uWB.value = K.wb; fsPass(r, this.mFinal, null);
  }
  // dev: RB.ctx.pipeline.dbg = 'ao' | 'rf' | 'rfraw' | 'mir' | 'dk' (decks) | 'vol' | 'vel' | 'nrm' | 'rough' | 'refl' | 'amb' | 'bloom' | 'fogsky' | 'raw' shows a buffer
  _debug() {
    if (this.dbg === 'env') { fsPass(this.renderer, this.dbgE ||= fsMaterial(GLSL_COMMON + 'uniform sampler2DArray uEnvTex; out vec4 o; void main(){ vec2 g=vUv*vec2(8.,4.); vec2 f=fract(g); float l=floor(4.-g.y)*2.; o=vec4(pow(textureLod(uEnvTex,vec3(f,floor(g.x)*7.+l),0.).rgb,vec3(.4545)),1.); }', { uEnvTex: G.uEnvTex }), null); return; }   // one column per zone; rows: mirror, rough, rougher, irradiance (octahedral, centre = up)
    const t = this, m = { ao: [(t.ah0 ?? t.ao0)?.texture, 'vec3(c.r)'], gi: [t.ah0?.textures[1], 'c.rgb'], rf: [t.rh0?.texture, 'c.rgb'], rfa: [t.rh0?.texture, 'c.aaa'], rfraw: [t.rf?.textures[0], 'c.rgb'], mir: [t.mir?.textures[0], 'c.rgb'], dk: [t.dk?.textures[0], 'c.rgb'], vol: [t.vol1?.texture, 'vec3(c.r*.01)'], vel: [t.hdr.textures[1], 'vec3(abs(c.xy)*30.,0.)'], nrm: [t.gb.textures[1], 'vec3(c.xy*.5+.5,.5)'],
      rough: [t.gb.textures[1], 'vec3(c.z)'], refl: [t.gb.textures[1], 'vec3(c.w)'], amb: [t.gb.textures[0], 'vec3(c.a)'], bloom: [t.bl[0].texture, 'c.rgb'], fogsky: [t.fogSky.texture, 'c.rgb'], raw: [t.gb.textures[0], 'c.rgb'], hdr: [t.hdr.textures[0], 'c.rgb'] }[this.dbg]; if (!m?.[0]) return;
    const M = (this.dbgM ||= {})[this.dbg] ||= fsMaterial(`uniform sampler2D tC; out vec4 o; void main(){ vec4 c=textureLod(tC,vUv,0.); vec3 v=${m[1]}; o=vec4(pow(clamp(v,0.,1.),vec3(${/ao|rough|refl|amb|nrm|vel|rfa/.test(this.dbg) ? '1.' : '.4545'})),1.); }`, { tC: T() }); M.uniforms.tC.value = m[0]; fsPass(this.renderer, M, null);
  }
  // floating-origin jump of the whole world by dz
  shift(dz) { G.uPrevVP.value.multiply(_m.makeTranslation(0, 0, -dz)); }
}
