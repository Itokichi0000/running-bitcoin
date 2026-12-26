// ---------------------------------------------------------------------------
// Frame pipeline
//   shadows -> planar mirror of the canal (low res) -> opaque MRT (HDR colour + ambient share | normal/rough/refl | motion) + depth
//   -> AO, reflections, sun shafts (half / quarter res) -> combine (+ air) -> transparent FX -> TAA -> motion blur -> bloom, metering -> grade
//
// Gameplay-driven parameters, ctx.pipeline.pp:
//   exposure (multiplies the automatic one) · blur (motion blur scale) · flash (0..1 white) · tint (Color, multiplies) · sat (0..1.2) · dead (0..1)
// FX shaders that want to sit in the air like everything else: spread `pipeline.airUniforms` into their uniforms, prepend GLSL_COMMON+GLSL_ENV+GLSL_AIR
//   (from gfx/pipeline_glsl.js) and use  float T; vec3 a = air(uCam, dir, dist, false, T);  colour*T (+a*alpha for blended things).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { G } from './uniforms.js';
import { fsMaterial, fsPass } from './fs.js';
import * as SH from './pipeline_glsl.js';
import { GLSL_COMMON } from './glsl.js';
import { sunDisk } from './probes.js';
import { LOOP, INDOOR } from '../config.js';

// order of the opaque things in the camera and mirror pass: as three.js does it (material, then near to far), but inside one material plain, instanced and skinned meshes stay together (see shadows.js: every change costs a program look-up)
const kindOf = o => o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : o.isSkinnedMesh ? 3 : 0, BY_MATERIAL = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.material.id - b.material.id || kindOf(a.object) - kindOf(b.object) || (a.z < b.z ? -1 : a.z > b.z ? 1 : a.id - b.id);      // whole numbers only: a fraction as the result would be boxed on the heap at every comparison
const HALF = THREE.HalfFloatType, TILE = 32, MIR_FAR = 260, MIR_LOD = 14;      // MIR_*: see _mirror
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: HALF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
const NEAR = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, RG = { ...NEAR, format: THREE.RGFormat };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const JIT = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5]);
const T = v => ({ value: v ?? null }), _v = new THREE.Vector3(), _q = new THREE.Vector4(), _c = new THREE.Vector4(), _m = new THREE.Matrix4(), _b = new THREE.Box3(), _s2 = new THREE.Vector2();

export class Pipeline {
  constructor(renderer, quality) {
    this.renderer = renderer; this.q = quality; this.w = this.h = 0; this.frame = 0; this.reset = true; this.lite = 0;   // lite: set by AutoScale (quality.js) on machines where a lower resolution is not enough. 1 = no planar mirror (probes + SSR stay), far shadows less often, shorter view (main.js), smaller canvas. 2 = more of that, and no shafts, motion blur, ambient occlusion, screen-space reflections
    this.pp = { exposure: 1, blur: 1, flash: 0, tint: new THREE.Color(1, 1, 1), sat: 1, dead: 0, focus: 0 };
    // look: shared knobs, live-tweakable from the console (RB.ctx.pipeline.look)
    // The values here are the defaults; every light of the day brings its own (PRESETS[..].look in sky.js) and gfx/daylight.js glides between them, so a change from the console lasts until the light changes
    //   air: fog density, fogH 1/scale height, fogSun thicker towards the sun, phase glow around the sun, mist + mistH a second, low layer over the water, dust density inside the closed buildings, shaft + shaftIn sun shafts outside / inside
    //   grade: s*/h* colour of shade and highlights, shSat how much colour the darkest tones keep, satur, toe depth of the blacks, wb share of automatic white balance, local local exposure, key/aeMin/aeMax/aeK automatic exposure
    this.look = { fog: .0015, fogSun: 1.2, phase: .03, fogH: 1 / 70, mist: 0, mistH: 1 / 5, dust: .0050, shaft: .00016, shaftIn: 11, shutter: 1 / 110, bloom: .045, sharp: .62, clar: .28, veil: 1, local: .34, wb: .35, exposure: 1, key: .22, aeMin: .62, aeMax: 2.5, aeK: .65, sR: .88, sG: .96, sB: 1.14, hR: 1.02, hG: .995, hB: 1, satur: 1.12, toe: .0045, shSat: .62 };
    this.disc = new THREE.Vector3(0, 1, 0); this.freshSky = true;      // where sun or moon stand in the picture, and: the sky has changed since the last frame (both set by daylight.js)
    const q = quality, u = this.u = {
      uCam: T(new THREE.Vector3()), uInvVP: T(new THREE.Matrix4()), uVPj: T(new THREE.Matrix4()), uVPn: G.uVP, uPrevVP: G.uPrevVP, uV3: T(new THREE.Matrix3()), uPj: T(new THREE.Vector4()), uZp: T(new THREE.Vector2()), uProjPx: T(1),
      uRes: G.uRes, uFrame: G.uFrame, uTime: G.uTime, uDt: G.uDt, uReset: T(1), uSunDir: G.uSunDir, uSunColor: G.uSunColor, uShadowMap: G.uShadowMap, uShadowM: G.uShadowM, uShadowTexel: G.uShadowTexel, uShadowOn: G.uShadowOn,
      uEnvTex: G.uEnvTex, uEnvInt: G.uEnvInt, uZoneLUT: G.uZoneLUT, uLoop: G.uLoop, uSkyTex: G.uSkyTex, tFogSky: T(), uTun: T(new THREE.Vector4(0, 0, INDOOR.HALF_W, INDOOR.HEIGHT)), uFog: T(new THREE.Vector4()), uMist: T(new THREE.Vector3()), uPhase: T(.1), uGate: T(1), uShaft: T(1),
      tC: T(), tN: T(), tD: T(), tV: T(), tAO: T(), tRf: T(), tVol: T(), tMir: T(), tMirV: T(), tMirD: T(), uMir: T(new THREE.Vector4()), uMirVP: T(new THREE.Matrix4()), uMirIVP: T(new THREE.Matrix4()),
    };
    this.airUniforms = { uCam: u.uCam, uSunDir: G.uSunDir, uSunColor: G.uSunColor, tFogSky: u.tFogSky, uTun: u.uTun, uFog: u.uFog, uMist: u.uMist, uPhase: u.uPhase, uGate: u.uGate, uEnvTex: G.uEnvTex, uEnvInt: G.uEnvInt, uZoneLUT: G.uZoneLUT, uLoop: G.uLoop };
    const M = (frag, own = {}, defines = {}, extra = {}) => fsMaterial(frag, { ...u, ...own }, { defines, ...extra }); const D = {};
    if (q.ao) D.USE_AO = 1; if (q.ssr || q.mirror) D.USE_RF = 1; if (q.vol) D.USE_VOL = 1;
    this.mFog = M(SH.FOGSKY); this.mCombine = M(SH.COMBINE, {}, D); this.mTAA = M(SH.TAA, { tC: T(), tH: T(), tH2: T(), tVel: T(), uAge: T(1), uDtR: T(0), uJit: T(new THREE.Vector2()) }); this.mCopy = M(SH.COPY, { tC: T(), tH2: T() });
    if (q.ao) { this.mAO = M(SH.AO, {}, { AO_SLICES: q.ao | 0 }); this.mAOB = M(SH.AOBLUR, { tA: T(), uDir: T(new THREE.Vector2()) }); }
    if (D.USE_RF) { this.mRf = M(SH.REFLECT, {}, { SSR_STEPS: q.ssr | 0 }); this.mRfT = M(SH.REFLECT_T, { tR: T(), tR1: T(), tH: T() }); }
    if (q.vol) { this.mVol = M(SH.VOL, {}, { VOL_STEPS: q.vol | 0 }); this.mVolB = M(SH.VOLBLUR, { tA: T() }); }
    if (q.blur) { const k = T(new THREE.Vector2()), mx = T(TILE), tl = q.name !== 'low' ? { TILES: 1 } : {}; this.uK = k; this.mTile = M(SH.MBTILE, { tVel: T(), uK: k, uMax: mx }, { TILE }); this.mNb = M(SH.MBNEIGH, { tA: T() }); this.mMB = M(SH.MB, { tC: T(), tVel: T(), tN: T(), uK: k, uMax: mx }, { MB_TAPS: q.blur | 0, TILE, ...tl }); this.tiles = !!tl.TILES; }
    this.mDown = M(SH.DOWN, { tC: T(), uFirst: T(0) }); this.mUp = M(SH.UP, { tC: T(), uA: T(.6) }, {}, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation });
    this.mMeter = M(SH.METER, { tC: T(), tP: T(), uAE: T(new THREE.Vector4()), uDiscDir: T(this.disc) });
    this.mFinal = M(SH.FINAL, { tC: T(), tB: T(), tE: T(), uOut: T(new THREE.Vector2(1, 1)), uSunS: T(new THREE.Vector4()), uTint: T(this.pp.tint), uExp: T(1), uFlash: T(0), uSat: T(1), uDead: T(0), uSharp: T(.5), uClar: T(.4), uStreak: T(0), uBloom: T(.05), uVeil: T(1), uUp: T(0), uLocal: T(.2), uWB: T(.3), uShT: T(new THREE.Vector3()), uHiT: T(new THREE.Vector3()), uToe: T(.0045), uShS: T(1) });
    this.fogSky = rt(64, 32); this.fogSky.texture.wrapS = THREE.RepeatWrapping; u.tFogSky.value = this.fogSky.texture;
    this.e0 = rt(1, 1, NEAR); this.e1 = rt(1, 1, NEAR);
    if (q.mirror) { const c = this.mirCam = new THREE.PerspectiveCamera(); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; this.hidden = []; this.shown = []; this.swapped = []; }
  }
  // Allocates every size-dependent target. History survives a resolution change (dynamic resolution must not flicker).
  setSize(w, h) {
    w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (w === this.w && h === this.h) return; this.w = w; this.h = h; G.uRes.value.set(w, h);
    const r = this.renderer, q = this.q, old = this.h0, had = old && !this.reset; for (const k of ['gb', 'hdrFx', 'hdr', 'h1', 'ao0', 'ao1', 'rf', 'rh0', 'rh1', 'vol0', 'vol1', 'tl0', 'tl1', 'mb', 'mir']) { this[k]?.dispose(); this[k] = null; } this.bl?.forEach(t => t.dispose());
    const depth = new THREE.DepthTexture(w, h, THREE.FloatType); Object.assign(depth, NEAR);
    this.gb = new THREE.WebGLRenderTarget(w, h, { count: 3, type: HALF, ...NEAR, depthTexture: depth });
    if (!q.ao && !q.ssr && !q.mirror) this.gb.textures[1].type = THREE.UnsignedByteType;                  // normals unused on 'low'
    this.gb.textures[0].minFilter = this.gb.textures[0].magFilter = THREE.LinearFilter;
    this.hdr = rt(w, h, { count: 2 }); Object.assign(this.hdr.textures[1], NEAR);
    // second framebuffer over the SAME colour texture, plus the scene depth: used to blend transparents after the combine pass
    this.hdrFx = rt(w, h, { depthTexture: depth, depthBuffer: true }); this.hdrFx.texture = this.hdr.textures[0];
    this.h0 = rt(w, h, { count: 2 }); this.h1 = rt(w, h, { count: 2 }); Object.assign(this.h0.textures[1], NEAR); Object.assign(this.h1.textures[1], NEAR); const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), all = [this.gb, this.hdr, this.hdrFx, this.h0, this.h1]; this.eco = false;
    if (q.ao) { this.ao0 = rt(hw, hh, RG); this.ao1 = rt(hw, hh, RG); all.push(this.ao0, this.ao1); }
    if (q.ssr || q.mirror) { this.rf = rt(hw, hh, { count: 2, ...NEAR }); this.rh0 = rt(hw, hh); this.rh1 = rt(hw, hh); all.push(this.rf, this.rh0, this.rh1); }
    if (q.vol) { const vw = Math.ceil(w / 4), vh = Math.ceil(h / 4); this.vol0 = rt(vw, vh, RG); this.vol1 = rt(vw, vh, RG); all.push(this.vol0, this.vol1); }
    if (q.blur) { if (this.tiles) { const tw = Math.ceil(w / TILE), th = Math.ceil(h / TILE); this.tl0 = rt(tw, th, RG); this.tl1 = rt(tw, th, RG); all.push(this.tl0, this.tl1); } this.mb = rt(w, h); all.push(this.mb); }
    this.bl = []; for (let i = 0, a = w, b = h; i < Math.max(3, q.bloom | 0); i++) { a = Math.max(4, a >> 1); b = Math.max(4, b >> 1); this.bl.push(rt(a, b)); } all.push(...this.bl);
    if (q.mirror) { const mw = Math.round(w * q.mirror), mh = Math.round(h * q.mirror), md = new THREE.DepthTexture(mw, mh, THREE.FloatType); Object.assign(md, NEAR);
      this.mir = new THREE.WebGLRenderTarget(mw, mh, { count: 3, type: HALF, ...NEAR, depthTexture: md, generateMipmaps: false }); const t = this.mir.textures; t[0].minFilter = THREE.LinearMipmapLinearFilter; t[0].magFilter = THREE.LinearFilter; t[0].generateMipmaps = true; t[1].type = THREE.UnsignedByteType; all.push(this.mir); }
    for (const t of all) r.initRenderTarget(t);
    if (had) { this.mCopy.uniforms.tC.value = old.texture; this.mCopy.uniforms.tH2.value = old.textures[1]; fsPass(r, this.mCopy, this.h0); } else this.reset = true; old?.dispose(); this.resetRf = true; r.setRenderTarget(null);
  }

  // --- planar mirror of the canal (y = 0) -------------------------------------------------------------------------------
  // What stands above the water is drawn a second time, seen from below the surface, at reduced size. Only the water reads it (gfx/water_glsl.js); wet floors, lacquer and roofs have the
  // screen-space reflections of REFLECT. The price is kept down here:
  //   never      mesh or group with userData.noMirror, everything whose top is lower than .45 m (paving seen from below, the water itself), meshes of less than 60 triangles (a few flags: every draw call has its price), chunks that start further than MIR_FAR away
  //              (unless userData.mirrorFar is set on the chunk object: landmarks on the axis)
  //   lod        from MIR_LOD on a chunk shows its lod version in the water, whatever the camera sees
  //   swap       a chunk object may bring userData.mirror = on => {}: called with true before and false after the mirror pass, to show something cheaper there (flat instead of modelled roof tiles)
  //   small      single meshes that would cover less than about 3 pixels of the mirror picture
  // meshes of `o` that never rise above the water: [never drawn, others with their radius] (cached per object, built when it is first seen)
  _low(o) {
    let l = o.userData.mirSet; if (l) return l; l = o.userData.mirSet = { hide: [], near: [] };
    const walk = m => { if (m.name === 'sky') return; if (m.userData.noMirror) { l.hide.push(m); return; } if (m.isMesh && !m.isSkinnedMesh) { const im = m.isInstancedMesh, bb = im ? m.boundingBox : (m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox));
        if (bb && !bb.isEmpty()) { _b.copy(bb).applyMatrix4(m.matrixWorld); if (_b.max.y < .45 || (!im && m.geometry.index?.count < 180)) { l.hide.push(m); if (!m.children.length) return; } else { _b.getSize(_v); l.near.push({ m, r: _v.length() * .5, z: (_b.max.z + _b.min.z) * .5 - o.matrixWorld.elements[14] }); } } } for (const c of m.children) walk(c); };
    walk(o); return l;
  }
  _mirror(scene, camera) {
    const u = this.u, y = 0, on = camera.position.y > y + .3; u.uMir.value.set(on ? 1 : 0, y, 0, 0); if (!on) return;
    // mirrored camera (a proper rotation: x is negated, so triangle winding stays intact; look-ups are projective in world space)
    const c = this.mirCam, e = camera.matrixWorld.elements, P = c.projectionMatrix.copy(camera.projectionMatrix), p = P.elements;
    c.matrixWorld.set(-e[0], e[4], e[8], e[12], e[1], -e[5], -e[9], 2 * y - e[13], -e[2], e[6], e[10], e[14], 0, 0, 0, 1); c.position.set(e[12], 2 * y - e[13], e[14]); c.matrix.copy(c.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    P.elements[8] = P.elements[9] = 0;
    // oblique near plane = mirror plane
    const n = _q.set(0, 1, 0, -(y + .01)); n.applyMatrix4(_m.copy(c.matrixWorldInverse).invert().transpose());
    _c.set((Math.sign(n.x) + p[8]) / p[0], (Math.sign(n.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); n.multiplyScalar(2 / n.dot(_c)); p[2] = n.x; p[6] = n.y; p[10] = n.z + 1; p[14] = n.w; c.projectionMatrixInverse.copy(P).invert();
    u.uMirVP.value.multiplyMatrices(P, c.matrixWorldInverse); u.uMirIVP.value.copy(u.uMirVP.value).invert(); const px = u.uMir.value.z = this.mir.height * p[5] * .5;
    const H = this.hidden, S = this.shown, camZ = camera.position.z, hide = o => { if (o.visible) { o.visible = false; H.push(o); } }, W = this.swapped; H.length = S.length = W.length = 0;
    const thin = o => { const L = this._low(o), z0 = o.matrixWorld.elements[14]; for (const m of L.hide) hide(m); for (const q of L.near) { const d = camZ - z0 - q.z; if (d - q.r > 12 && q.r * px < 1.6 * d) hide(q.m); } };
    const world = this.world ||= scene.getObjectByName('world'), tf = this.tf ||= scene.getObjectByName('boatFrame'), list = world?.userData.chunks, far = MIR_FAR * (this.q.view / 660);
    if (list) for (const k of list) { if (!k.on || k.name === 'canal') { if (k.object.visible) hide(k.object); continue; } const o = k.object, d = camZ - k.z; if (d > far && !o.userData.mirrorFar) { hide(o); if (k.lod) hide(k.lod); continue; }
        if (k.lod && d > MIR_LOD && o.visible) { hide(o); k.lod.visible = true; S.push(k.lod); thin(k.lod); } else { const v = o.visible ? o : k.lod || o; if (v.userData.mirror) { v.userData.mirror(true); W.push(v); } thin(v); } }
    else if (world) for (const ch of world.children) if (ch.visible) { if (ch.position.z < camZ - far || ch.name === 'canal') hide(ch); else thin(ch); }
    if (tf) for (const ch of tf.children) if (ch.visible) thin(ch);
    const hero = this.hero ||= scene.getObjectByName('runner'); if (hero) hide(hero);      // 90 000 triangles, and his mirror image is always covered by the boat he stands on
    const r = this.renderer, d = sunDisk(scene, 0), i0 = r.info.render.triangles, i1 = r.info.render.calls; r.setRenderTarget(this.mir); r.clear(true, true, false); r.setOpaqueSort(BY_MATERIAL); r.render(scene, c); r.setOpaqueSort(null);
    if (this.mirFx?.children.length) r.render(this.mirFx, c);      // glowing things of the fx scene that must show in the water (fireworks): their shaders write zero into the second and third target
    this.mirCost = [r.info.render.triangles - i0, r.info.render.calls - i1]; sunDisk(scene, d); for (const o of H) o.visible = true; for (const o of S) o.visible = false; for (const o of W) o.userData.mirror(false);
    const t = this.mir.textures; u.tMir.value = t[0]; u.tMirV.value = t[2]; u.tMirD.value = this.mir.depthTexture;
  }

  // scene: opaque; fxScene: transparent/additive (no MRT outputs, plain HDR colour)
  render(scene, fxScene, camera, shadows) {
    const r = this.renderer, f = this.frame++, u = this.u, q = this.q, pp = this.pp, K = this.look, w = this.w, h = this.h, V = this.reset; G.uFrame.value = f % 1024;
    camera.updateMatrixWorld(); camera.updateProjectionMatrix(); u.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    G.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (V) G.uPrevVP.value.copy(G.uVP.value);
    const [jx, jy] = JIT[f % 16], P = camera.projectionMatrix.elements; P[8] += jx * 2 / w; P[9] += jy * 2 / h; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    u.uVPj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); u.uInvVP.value.copy(u.uVPj.value).invert(); u.uV3.value.setFromMatrix4(camera.matrixWorldInverse); u.uPj.value.set(1 / P[0], 1 / P[5], P[8], P[9]); u.uZp.value.set(P[10], P[14]); u.uProjPx.value = P[5] * h * .5;
    u.uReset.value = V ? 1 : (K.dbgT || 0) * .1;
    u.uFog.value.set(K.fog, K.fogH, K.dust, K.fogSun); u.uMist.value.set(K.mist, K.mistH, K.shaftIn); u.uPhase.value = K.phase; u.uShaft.value = K.shaft;
    { const cz = camera.position.z, k = Math.ceil((-cz - INDOOR.S1 - 40) / LOOP) * LOOP; u.uTun.value.x = -(INDOOR.S0 + 1 + k); u.uTun.value.y = -(INDOOR.S1 - 1 + k); const t = Math.min(1, Math.max(0, (-cz - INDOOR.S1 + 98 - k) / 62)); u.uGate.value = .035 + .965 * t * t * (3 - 2 * t); }   // the copy of the closed buildings (mill and vault) that is not behind us
    if (V || this.freshSky) { this.freshSky = false; fsPass(r, this.mFog, this.fogSky); }

    scene.updateMatrixWorld(); const au = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false; r.autoClear = false;
    if (shadows) { shadows.lite = this.lite; shadows.render(scene, camera, V || shadows.dirty); }
    const eco = this.lite > 1; if (eco && !this.eco) for (const [t, c, a] of [[this.ao0, 0xffffff, 1], [this.rh0, 0, 0], [this.rh1, 0, 0]]) if (t) { r.setClearColor(c, a); r.setRenderTarget(t); r.clear(true, false, false); r.setClearColor(0, 1); } if (!eco && this.eco) this.resetRf = true; this.eco = eco;      // lite 2: no occlusion and no reflection is what the combine pass reads from now on, without another shader
    if (q.mirror) { if (this.lite < 1) this._mirror(scene, camera); else u.uMir.value.x = 0; }
    r.setRenderTarget(this.gb); r.clear(true, true, false); r.setOpaqueSort(BY_MATERIAL); r.render(scene, camera); r.setOpaqueSort(null); scene.matrixWorldAutoUpdate = au;
    const [tC, tN, tV] = this.gb.textures; u.tC.value = tC; u.tN.value = tN; u.tV.value = tV; u.tD.value = this.gb.depthTexture;
    if (eco) { u.tAO.value = this.ao0?.texture ?? null; u.tRf.value = this.rh0?.texture ?? null; }
    else if (q.ao) { fsPass(r, this.mAO, this.ao0); const b = this.mAOB.uniforms; b.tA.value = this.ao0.texture; b.uDir.value.set(1, 0); fsPass(r, this.mAOB, this.ao1); b.tA.value = this.ao1.texture; b.uDir.value.set(0, 1); fsPass(r, this.mAOB, this.ao0); u.tAO.value = this.ao0.texture; }
    if (this.mRf && !eco) {
      if (q.mirror) { const t = this.mir.textures; u.tMir.value = t[0]; u.tMirV.value = t[2]; u.tMirD.value = this.mir.depthTexture; }
      fsPass(r, this.mRf, this.rf); const t = this.mRfT.uniforms; t.tR.value = this.rf.textures[0]; t.tR1.value = this.rf.textures[1]; t.tH.value = this.rh0.texture; const rs = u.uReset.value; if (this.resetRf) u.uReset.value = 1; fsPass(r, this.mRfT, this.rh1); u.uReset.value = rs; this.resetRf = false;
      [this.rh0, this.rh1] = [this.rh1, this.rh0]; u.tRf.value = this.rh0.texture;
    }
    if (this.lite > 1) u.uShaft.value = 0; else if (q.vol) { fsPass(r, this.mVol, this.vol0); this.mVolB.uniforms.tA.value = this.vol0.texture; fsPass(r, this.mVolB, this.vol1); u.tVol.value = this.vol1.texture; }
    fsPass(r, this.mCombine, this.hdr);
    if (fxScene.children.length) { r.setRenderTarget(this.hdrFx); r.render(fxScene, camera); }

    const t = this.mTAA.uniforms, vel = this.hdr.textures[1]; t.tC.value = this.hdr.textures[0]; t.tH.value = this.h0.texture; t.tH2.value = this.h0.textures[1]; t.uJit.value.set(jx, jy); t.tVel.value = vel; this.age = V ? 1 : this.age + 1; t.uAge.value = 1 / this.age; const dq = G.uDt.value / (this.dtOld || 1); this.dtOld = G.uDt.value; t.uDtR.value = this.age > 1 && dq > .4 && dq < 2.5 ? dq : 0; fsPass(r, this.mTAA, this.h1); [this.h0, this.h1] = [this.h1, this.h0];
    let src = this.h0.texture; const vd = this.h0.textures[1];      // dilated motion: a pixel that the anti-aliasing mixed from runner and roof counts as runner, otherwise the roof's streaks carry orange dots away from his outline
    if (q.blur && pp.blur > .01 && !V && this.lite < 2) {
      const sc = Math.min(K.shutter / Math.max(G.uDt.value, 1 / 240), 1.6) * .5 * pp.blur; this.uK.value.set(w * sc, h * sc); const m = this.mMB.uniforms; m.uMax.value = Math.min(TILE, h * .027);      // half a streak; a whole one is up to 5.4 % of the height, at the edges only (foc)
     
      if (this.tiles) { this.mTile.uniforms.tVel.value = vd; fsPass(r, this.mTile, this.tl0); this.mNb.uniforms.tA.value = this.tl0.texture; fsPass(r, this.mNb, this.tl1); m.tN.value = this.tl1.texture; }
      m.tC.value = src; m.tVel.value = vd; fsPass(r, this.mMB, this.mb); src = this.mb.texture;
    }
    // bloom pyramid; its smallest level (before the way up) meters the exposure
    const B = this.bl, n = B.length, d = this.mDown.uniforms; for (let i = 0; i < n; i++) { d.tC.value = i ? B[i - 1].texture : src; d.uFirst.value = i ? 0 : 1; fsPass(r, this.mDown, B[i]); }
    const m = this.mMeter.uniforms; m.tC.value = B[n - 1].texture; m.tP.value = this.e0.texture; m.uAE.value.set(K.key, K.aeMin, K.aeMax, K.aeK); fsPass(r, this.mMeter, this.e1); [this.e0, this.e1] = [this.e1, this.e0];
    const up = this.mUp.uniforms; for (let i = n - 2; i >= 0; i--) { up.tC.value = B[i + 1].texture; up.uA.value = .62; fsPass(r, this.mUp, B[i]); }

    const o = this.mFinal.uniforms; o.tC.value = src; o.tB.value = B[0].texture; o.tE.value = this.e0.texture; r.getDrawingBufferSize(_s2); o.uOut.value.copy(_s2); o.uUp.value = w < _s2.x * .97 ? 1 : 0;
    _q.set(_v.copy(this.disc).multiplyScalar(1e3).add(u.uCam.value).x, _v.y, _v.z, 1).applyMatrix4(G.uVP.value); const s = o.uSunS.value; if (_q.w > 0) s.set(_q.x / _q.w * .5 + .5, _q.y / _q.w * .5 + .5, THREE.MathUtils.smoothstep(_q.w, 100, 500), 0); else s.set(.5, 2, 0, 0);
    o.uExp.value = pp.exposure * K.exposure; o.uFlash.value = pp.flash; o.uSat.value = pp.sat * K.satur; o.uShT.value.set(K.sR, K.sG, K.sB); o.uHiT.value.set(K.hR, K.hG, K.hB); o.uToe.value = K.toe; o.uShS.value = K.shSat; o.uDead.value = pp.dead; o.uTint.value = pp.tint; { const k = Math.min(1, .35 + .65 * _s2.y / 900); o.uSharp.value = K.sharp * k; o.uClar.value = K.clar * k; }      // in a small window the same scene is packed into fewer pixels and is crisp by itself
    o.uStreak.value = this.mb && src === this.mb.texture ? 1 : 0; o.uBloom.value = q.bloom ? K.bloom : 0; o.uVeil.value = K.veil; o.uLocal.value = K.local; o.uWB.value = K.wb; fsPass(r, this.mFinal, null);
    if (this.dbg) this._debug();
    G.uPrevVP.value.copy(G.uVP.value); this.reset = false; if (shadows) shadows.dirty = false;
  }
  // dev: RB.ctx.pipeline.dbg = 'ao' | 'rf' | 'rfraw' | 'mir' | 'vol' | 'vel' | 'nrm' | 'rough' | 'refl' | 'amb' | 'bloom' | 'fogsky' | 'raw' shows a buffer
  _debug() {
    if (this.dbg === 'env') { fsPass(this.renderer, this.dbgE ||= fsMaterial(GLSL_COMMON + 'uniform sampler2DArray uEnvTex; out vec4 o; void main(){ vec2 g=vUv*vec2(8.,4.); vec2 f=fract(g); float l=floor(4.-g.y)*2.; o=vec4(pow(textureLod(uEnvTex,vec3(f,floor(g.x)*7.+l),0.).rgb,vec3(.4545)),1.); }', { uEnvTex: G.uEnvTex }), null); return; }   // one column per zone; rows: mirror, rough, rougher, irradiance (octahedral, centre = up)
    const t = this, m = { ao: [t.ao0?.texture, 'vec3(c.r)'], rf: [t.rh0?.texture, 'c.rgb'], rfa: [t.rh0?.texture, 'c.aaa'], rfraw: [t.rf?.textures[0], 'c.rgb'], mir: [t.mir?.textures[0], 'c.rgb'], vol: [t.vol1?.texture, 'vec3(c.r*.01)'], vel: [t.hdr.textures[1], 'vec3(abs(c.xy)*30.,0.)'], nrm: [t.gb.textures[1], 'vec3(c.xy*.5+.5,.5)'],
      rough: [t.gb.textures[1], 'vec3(c.z)'], refl: [t.gb.textures[1], 'vec3(c.w)'], amb: [t.gb.textures[0], 'vec3(c.a)'], bloom: [t.bl[0].texture, 'c.rgb'], fogsky: [t.fogSky.texture, 'c.rgb'], raw: [t.gb.textures[0], 'c.rgb'], hdr: [t.hdr.textures[0], 'c.rgb'] }[this.dbg]; if (!m?.[0]) return;
    const M = (this.dbgM ||= {})[this.dbg] ||= fsMaterial(`uniform sampler2D tC; out vec4 o; void main(){ vec4 c=textureLod(tC,vUv,0.); vec3 v=${m[1]}; o=vec4(pow(clamp(v,0.,1.),vec3(${/ao|rough|refl|amb|nrm|vel|rfa/.test(this.dbg) ? '1.' : '.4545'})),1.); }`, { tC: T() }); M.uniforms.tC.value = m[0]; fsPass(this.renderer, M, null);
  }
  // floating-origin jump of the whole world by dz
  shift(dz) { G.uPrevVP.value.multiply(_m.makeTranslation(0, 0, -dz)); }
}
