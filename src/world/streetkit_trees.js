// Autumn street trees: leaf atlas (canvas, coverage-preserving mips), branching trunk + leaf cards, wind + back-light material.
import * as THREE from 'three';
import { GeoBuilder } from '../gfx/geo.js';
import { SURF } from '../gfx/surf_ids.js';
import { G } from '../gfx/uniforms.js';
import { makeRng } from '../util.js';

// The atlas has 4 cells (2x2): 0,1 = leafy twigs, 2 = sparse spray, 3 = dense clump (for distant trees / hedges). leafUV(k) -> [u0,v0,u1,v1]
export const leafUV = k => { const x = (k & 1) * .5, y = (k >> 1) * .5, e = .004; return [x + e, y + e, x + .5 - e, y + .5 - e]; };

export function buildLeafAtlas(size = 1024) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d', { willReadFrequently: true }), H = size / 2, r = makeRng(77);
  const leaf = (x, y, a, l, w, col) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(w, -l * .25, w * .9, -l * .7, 0, -l); c.bezierCurveTo(-w * .9, -l * .7, -w, -l * .25, 0, 0); c.fill(); c.strokeStyle = 'rgba(120,90,30,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -l * .9); c.stroke(); c.restore(); };
  const col = () => { const v = r.range(.62, 1), h = r(); const R = 255 * v, Gn = 255 * v * (h < .2 ? .99 : r.range(.86, .95)), B = 255 * v * r.range(.5, .72); return `rgb(${R | 0},${Gn | 0},${B | 0})`; };
  for (let k = 0; k < 4; k++) {
    const ox = (k & 1) * H, oy = (1 - (k >> 1)) * H; c.save(); c.beginPath(); c.rect(ox, oy, H, H); c.clip(); c.translate(ox + H / 2, oy + H / 2); const S = H / 512;
    if (k < 3) { // irregular leafy sprays: one crooked main twig with side shoots
      const shoot = (x, y, a, L, wd, depth) => { const n = depth ? 6 : 11; c.strokeStyle = '#8a7350'; c.lineCap = 'round';
        for (let i = 0; i < n; i++) { const nx = x + Math.sin(a) * L / n, ny = y - Math.cos(a) * L / n; c.lineWidth = Math.max(1, wd * (1 - i / n)) * S; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); x = nx; y = ny; a += r.range(-.24, .24); if (Math.abs(x) > 232 * S || Math.abs(y) > 232 * S) break;
          if (depth < 2 && i > 0 && r.chance(k === 2 ? .5 : .85)) shoot(x, y, a + (i & 1 ? 1 : -1) * r.range(.5, 1.25), L * r.range(.34, .55), wd * .55, depth + 1);
          const nl = depth ? 3 : 1; for (let q = 0; q < nl; q++) leaf(x + r.range(-5, 5) * S, y + r.range(-5, 5) * S, a + (q & 1 ? 1 : -1) * r.range(.3, 1.5), r.range(17, 30) * S, r.range(5, 9) * S, col()); } };
      shoot(r.range(-190, -120) * S, r.range(120, 200) * S, .75, 470 * S, 5, 0); if (k < 2) shoot(r.range(60, 150) * S, 210 * S, -.6, 330 * S, 4, 1);
    } else for (let i = 0; i < 900; i++) { const a = r() * 6.283, d = Math.pow(r(), .55) * 205 * S * (1 + .14 * Math.sin(a * 5 + 1) + .08 * Math.sin(a * 11)); leaf(Math.cos(a) * d, Math.sin(a) * d, r() * 6.283, r.range(18, 30) * S, r.range(5, 9) * S, col()); }
    c.restore();
  }
  // manual mip chain: alpha-weighted colour, alpha rescaled so that the alpha-test keeps its coverage at distance
  const id = c.getImageData(0, 0, size, size).data, base = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0, a = (size - 1 - y) * size * 4, b = y * size * 4; x < size; x++, a += 4, b += 4) { const al = id[a + 3]; if (al) { base[b] = id[a]; base[b + 1] = id[a + 1]; base[b + 2] = id[a + 2]; base[b + 3] = al; } else { base[b] = 206; base[b + 1] = 184; base[b + 2] = 124; } }
  const cover = (d, t) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] >= t) n++; return n / (d.length / 4); };
  const target = cover(base, 102), mips = [{ data: base, width: size, height: size }]; let src = base, w = size;
  while (w > 1) { const h = w >> 1, d = new Uint8Array(h * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const i0 = (y * 2 * w + x * 2) * 4, o = (y * h + x) * 4; let R = 0, Gn = 0, B = 0, A = 0; for (let k = 0; k < 4; k++) { const i = i0 + (k & 1) * 4 + (k >> 1) * w * 4, a = src[i + 3] + 1; R += src[i] * a; Gn += src[i + 1] * a; B += src[i + 2] * a; A += a; } d[o] = R / A; d[o + 1] = Gn / A; d[o + 2] = B / A; d[o + 3] = (A - 4) / 4; }
    if (h >= 4) { let lo = 20, hi = 200; for (let k = 0; k < 7; k++) { const t = (lo + hi) / 2; cover(d, t) > target ? lo = t : hi = t; } const s = 102 / ((lo + hi) / 2); const e = new Uint8Array(d); for (let i = 3; i < e.length; i += 4) e[i] = Math.min(255, d[i] * s); mips.push({ data: e, width: h, height: h }); } else mips.push({ data: d, width: h, height: h });
    src = d; w = h; }
  const t = new THREE.DataTexture(base, size, size, THREE.RGBAFormat); t.mipmaps = mips; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  G.uLeafTex.value = t; return t;
}

const SHAPES = [ // crown: radius xz, radius y, centre y, trunk height, spread angle
  { r: 3.1, ry: 2.7, cy: 5.9, th: 2.7, sp: .85 }, { r: 3.7, ry: 2.4, cy: 5.7, th: 2.6, sp: 1.05 }, { r: 2.4, ry: 3.3, cy: 6.4, th: 2.9, sp: .6 }, { r: 3.3, ry: 3.1, cy: 6.6, th: 3.1, sp: .8 }, { r: 2.5, ry: 2.2, cy: 5, th: 2.4, sp: .9 }];
export const TREE_VARIANTS = SHAPES.length;

export function treeGeometry(k, lod) {
  const sh = SHAPES[k], r = makeRng(900 + k * 13), g = new GeoBuilder(), tips = []; const bark = () => g.set(SURF.WOOD_PLANK, '#6d6259', { ao: .85 }); bark();
  const inside = (x, y, z, m = 1) => { const a = x / sh.r / m, b = (y - sh.cy) / sh.ry / m, c = z / sh.r / m; return a * a + b * b + c * c < 1; };
  const limb = (x, y, z, dx, dy, dz, len, rad, depth) => { // curved limb made of 2-3 cones, then children
    const n = depth === 0 ? 3 : 2, seg = lod ? 3 : depth === 0 ? 7 : depth === 1 ? 5 : 3; let r0 = rad;
    for (let i = 0; i < n; i++) { dx += r.range(-.14, .14); dz += r.range(-.14, .14); dy += depth ? .09 : 0; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; const nx = x + dx * len / n, ny = y + dy * len / n, nz = z + dz * len / n, r1 = rad * (1 - (i + 1) / n * .42); if (!(lod && depth > 1)) g.cyl([x, y, z], [nx, ny, nz], r0, r1, seg, { caps: false }); x = nx; y = ny; z = nz; r0 = r1; if (depth >= 2) tips.push([x, y, z]); }
    if (depth >= 3 || (depth >= 1 && !inside(x, y, z, .93))) { tips.push([x, y, z]); return; }
    const kids = depth === 0 ? 5 : depth === 1 ? 4 : 3, a0 = r() * 6.283;
    for (let i = 0; i < kids; i++) { const a = a0 + i / kids * 6.283 + r.range(-.4, .4), sp = depth === 0 ? sh.sp * r.range(.55, 1.15) : r.range(.45, 1.1); const cx = Math.cos(a), cz = Math.sin(a); // rotate direction away from the parent axis
      const ux = Math.abs(dy) < .95 ? -dz : 1, uz = Math.abs(dy) < .95 ? dx : 0, ul = Math.hypot(ux, uz) || 1, Ux = ux / ul, Uz = uz / ul, Vx = dy * Uz, Vy = dz * Ux - dx * Uz, Vz = -dy * Ux; const s = Math.sin(sp), c = Math.cos(sp);
      limb(x, y, z, dx * c + (Ux * cx + Vx * cz) * s, dy * c + Vy * cz * s, dz * c + (Uz * cx + Vz * cz) * s, len * (depth === 0 ? .62 : .66) * r.range(.85, 1.15), r0 * .68, depth + 1); }
  };
  g.cyl([0, -.1, 0], [0, .25, 0], .25, .17, lod ? 5 : 8, { caps: false }); limb(0, .2, 0, 0, 1, 0, sh.th, .165, 0);
  // foliage: clumps on the twig ends, plus a few filling the crown shell
  for (let i = tips.length; i < 150; i++) { let x, y, z; do { x = r.range(-1, 1); y = r.range(-1, 1); z = r.range(-1, 1); } while (x * x + y * y + z * z > 1 || x * x + y * y + z * z < .35); tips.push([x * sh.r * .95, sh.cy + y * sh.ry * .95, z * sh.r * .95]); }
  const T = r.shuffle(tips).slice(0, 168), per = lod ? 1.7 : 6.2, pal = [[.95, .78, .30], [1, .83, .36], [.92, .70, .24], [.74, .72, .32], [1, .86, .46], [.86, .58, .20]];
  for (const [tx, ty, tz] of T) { const c0 = r.pick(pal), cn = Math.floor(per + r());
    for (let i = 0; i < cn; i++) {
      const j = lod ? .25 : .62, x = tx + r.range(-j, j), y = ty + r.range(-j, j) * .8, z = tz + r.range(-j, j), w = lod ? r.range(1.35, 2) : r.range(.78, 1.2), a = r() * 6.283, tl = r.range(-.9, .9), rl = r() * 6.283;
      // card axes
      const X = [Math.cos(a), 0, -Math.sin(a)], N0 = [Math.sin(a) * Math.cos(tl), Math.sin(tl), Math.cos(a) * Math.cos(tl)], Y = [N0[1] * X[2] - N0[2] * X[1], N0[2] * X[0] - N0[0] * X[2], N0[0] * X[1] - N0[1] * X[0]];
      const cr = Math.cos(rl) * w / 2, sr = Math.sin(rl) * w / 2, A = [X[0] * cr + Y[0] * sr, X[1] * cr + Y[1] * sr, X[2] * cr + Y[2] * sr], B = [-X[0] * sr + Y[0] * cr, -X[1] * sr + Y[1] * cr, -X[2] * sr + Y[2] * cr];
      const ex = x / sh.r, ey = (y - sh.cy) / sh.ry, ez = z / sh.r, d = Math.min(1, Math.hypot(ex, ey, ez)); let nx = ex + (x - tx) * .5 + N0[0] * .3, ny = ey + (y - ty) * .5 + .25 + N0[1] * .3, nz = ez + (z - tz) * .5 + N0[2] * .3;
      const v = r.range(.82, 1.08), sh1 = .72 + .28 * d; g.surf(SURF.LEAF).ao(.36 + .64 * d * d * (.72 + .28 * Math.max(0, ey + .3))).rgb(Math.min(1, c0[0] * v * sh1), Math.min(1, c0[1] * v * sh1), Math.min(1, c0[2] * v * sh1)).seed(r.int(0, 255));
      const uv = leafUV(lod ? 3 : r.chance(.16) ? 2 : r.int(0, 1)); const P = (s, t) => [x + A[0] * s + B[0] * t, y + A[1] * s + B[1] * t, z + A[2] * s + B[2] * t];
      const p0 = P(-1, -1), p1 = P(1, -1), p2 = P(1, 1), p3 = P(-1, 1); const i0 = g.v(...p0, nx, ny, nz, uv[0], uv[1]), i1 = g.v(...p1, nx, ny, nz, uv[2], uv[1]), i2 = g.v(...p2, nx, ny, nz, uv[2], uv[3]), i3 = g.v(...p3, nx, ny, nz, uv[0], uv[3]); g.tri(i0, i1, i2).tri(i0, i2, i3);
    } }
  return g;
}

// double sided: leaves (44) are lit with their smooth crown normals and glow against the sun; SIGN = waving cloth, per-vertex ao = how free it is to move
export function treeMaterial(ctx) {
  return ctx.mats.make({ name: 'foliage', side: THREE.DoubleSide,
    vertexDeform: /* glsl */`
      float hh = hash13(M[3].xyz*vec3(.13,1.,.0)+.5); float w = uTime*1.3+hh*40.;
      float k = smoothstep(2.,9.,p.y); p.x += (sin(w)+.5*sin(w*2.3+p.y))*.05*k; p.z += cos(w*.83)*.04*k;
      if (aMat.x>43.5 && aMat.x<44.5) { float q = aMat.w*.1; p += vec3(sin(uTime*3.1+q+p.x*2.),sin(uTime*2.7+q*1.7),sin(uTime*3.7+q*.7+p.z*2.))*.022; }
      if (aMat.x>42.5 && aMat.x<43.5) p += n*(sin(uTime*4.3+p.y*2.1+(p.x+p.z)*1.7)+.4*sin(uTime*7.1+p.y*3.+p.x*4.))*.09*aCol.a;`,
    surf: /* glsl */`
      int id = int(vMat.x+.5);
      if (id == 44) {
        vec4 t = texture(uLeafTex, vUv); if (t.a < .4) discard;
        s.N = s.Ng = normalize(vN); float ao = vCol.a;
        vec3 c = t.rgb*vCol.rgb; float cl = luma(c); float card = fract(vMat.w*.0754); c *= mix(.48,1.,smoothstep(.36,.85,ao))*(.80+.36*card); cl = luma(c);      // the inside of the crown is darker, no two twigs are alike
        s.albedo = mix(c, cl*vec3(1.24,.92,.36), .55)*.60; s.rough = .62; s.f0 = .03; s.specOcc = .35; s.trans = .42; s.transCol = mix(c*vec3(1.,.84,.9), cl*vec3(1.30,.92,.40), .6);   // ochre and straw, not lemon: the sun colour adds the rest
        // Light through the crown. The shadow map only knows that the far side of the crown is in the sun, so the sun is looked up beyond the
        // whole crown and dimmed by the depth of leaves in between (baked ao); three taps spread over two metres, so that the shadow of a house fades across the crown; leaves glow yellow-gold when the sun stands behind them.
        vec3 fp = vWPos+uSunDir*7.5; float sl = (shadow1(fp+vec3(0.,1.7*card,0.))+shadow1(fp-vec3(1.2*(card-.5),1.9-1.2*card,0.))+shadow1(fp+vec3(1.6*(.5-card),-.4,1.4)))/3., th = mix(.30,1.,smoothstep(.36,.95,ao))*mix(.8,1.,t.a), mu = saturate(dot(-V,uSunDir)*.5+.5);
        s.emissive = s.transCol*uSunColor*mix(.50,1.,sl)*th*(.046+.055*mu*mu*mu);      // .50: light of the bright sky around the sun
        ZoneInfo zi = zoneAt(vWPos.z); s.emissive += s.transCol*envDiff(normalize(vec3(-V.x,.55,-V.z)), zi)*.42*(.25+.75*ao);   // sky light shining through the leaves
      } else if (id == 43) { specialSurf(s, id, V, Ng, vMat.y/255.*vMat.y/255.*60.); s.ao = 1.; s.trans = .55; s.transCol = s.albedo*vec3(1.1,.95,.7); s.rough = .8; s.sheen = .3;
      } else if (id > 39) specialSurf(s, id, V, Ng, vMat.y/255.*vMat.y/255.*60.);
      else { surfLib(s, id, vUv, 1.); s.albedo *= vCol.rgb; s.rough = .9; }` });
}
