// ---------------------------------------------------------------------------
// THE AIR under the cedars: mist that stands between the trunks, beams of sun where the roof of boughs is open, fireflies in the dark. One instanced draw call in ctx.fxScene for everything,
// plus the painted wood behind the last trunks (depth), one mesh of six triangles in the scene.
// The beams are cards, but they ask the shadow map at every pixel: they are bright only where the sun really comes through, move with nothing and are cut by every gate and trunk.
//   const air = forestAir(ctx, items)      items [{ kind: 0 mist | 1 beam | 2 firefly, x, y, S, w, h, a, r }] half sizes in metres, a = strength      air.mesh
// Price: mist and beams are cheap blended pixels (2 texture reads + 1 shadow read); at most about 1.5 full pictures of them lie over each other.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GLSL_COMMON, GLSL_ENV, GLSL_SHADOW, GLSL_RING, GLSL_AHEAD } from '../gfx/glsl.js';
import { GLSL_AIR } from '../gfx/pipeline_glsl.js';
import { GeoBuilder, finishMesh } from '../gfx/geo.js';
import { SURF } from './wa_core.js';
import { QUAD, BLEND, ECHO, echo } from './canal_spray.js';
import { EDGE } from './torii_plan.js';

export function forestAir(ctx, items) {
  const { G, fxScene } = ctx, g = QUAD(), n = items.length, P = new Float32Array(n * 4), K = new Float32Array(n * 4); items.forEach((e, i) => { P.set([e.x, e.y, e.S, e.w], i * 4); K.set([e.h, e.a, e.kind, e.r ?? (i * .618) % 1], i * 4); });
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(K, 4)); g.instanceCount = n; echo(g);
  const m = new THREE.ShaderMaterial({ name: 'torii-air', glslVersion: THREE.GLSL3, defines: ctx.quality.lean ? { LEAN: 1 } : {}, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: G.uTime, uNight: G.uNight, uFoam: ctx.canal?.uniforms.uFoam ?? { value: null }, uShadowMap: G.uShadowMap, uShadowM: G.uShadowM, uShadowTexel: G.uShadowTexel, uShadowOn: G.uShadowOn, uFrame: G.uFrame, uPxl: { value: .0011 } },
    vertexShader: GLSL_COMMON + /* glsl */`${GLSL_RING + GLSL_AHEAD}in vec4 iP, iK; uniform float uTime, uPxl; uniform vec3 uSunDir; out vec2 vP; out vec3 vW; flat out vec4 vK;
      void main(){ float d = ringTo(iP.z,60.,gl_InstanceID%${ECHO}), r = iK.w*6.2831853; vec3 c = vec3(iP.xy, cameraPosition.z-d), e; float kind = iK.z, a = iK.y; vP = position.xy; vK = vec4(a,kind,iK.w,1.); vW = c; gl_Position = vec4(0.,0.,2.,1.);
        if (d < -6. || d > 230.) return;
        if (kind < .5) { c.x += sin(uTime*.05+r)*1.2; c.z += sin(uTime*.043+r*2.)*2.2; e = c-cameraPosition; float l = length(e); vec2 h = e.xz/max(length(e.xz),.01); vW = c+vec3(-h.y,0.,h.x)*position.x*iP.w+vec3(0.,position.y*iK.x,0.); vK.x = a*smoothstep(4.,16.,l)*(1.-smoothstep(170.,230.,l)); }
        else if (kind < 1.5) {        // along the light, turned to the eye. iK.x: half length
          vec3 A = uSunDir; e = c-cameraPosition; vec3 q = cross(A,e); vec3 R = q/max(length(q),.01); vW = c+A*position.y*iK.x+R*position.x*iP.w; vK.x = a*smoothstep(18.,46.,length(e))*(1.-smoothstep(150.,220.,length(e))); }
        else {                         // a slow loop near the water and between the ferns, lit for a second or two, dark for longer
          c += vec3(sin(uTime*.37*(.6+iK.w)+r)*1.1+sin(uTime*1.1+r*2.)*.18, sin(uTime*.31+r*3.)*.45+sin(uTime*1.3+r)*.10, cos(uTime*.33*(.7+iK.w)+r*2.)*1.1); float dist = distance(c,cameraPosition), sz = max(.062,uPxl*4.2*dist), bl = smoothstep(.1,.75,sin(uTime*(1.1+.7*iK.w)+r*5.)); vec4 v = viewMatrix*vec4(c,1.); v.xy += position.xy*sz; vW = c; vK.x = a*bl*smoothstep(6.,13.,dist)*min(1.,.0072/(sz*sz)+.18); if (vK.x < .004) return; gl_Position = projectionMatrix*v; return; }
        if (vK.x < .003) return; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: GLSL_COMMON + GLSL_ENV + GLSL_SHADOW + `uniform vec3 uSunDir, uSunColor;` + GLSL_AIR + /* glsl */`uniform sampler2D uFoam; uniform float uTime, uNight; in vec2 vP; in vec3 vW; flat in vec4 vK; out vec4 o;
      void main(){ float k = vK.y, t = uTime;
        if (k > 1.5) { float r2 = dot(vP,vP); if (r2 > 1.) discard; o = vec4((vec3(1.,1.,.52)*exp(-r2*58.)*4.6+vec3(.66,1.,.16)*(exp(-r2*9.)*.42+pow(1.-r2,3.)*.07))*vK.x*2.4, 0.); return; }      // a white-hot point in a green glow, not a green disc
        if (k > .5) { float e0 = max(1.-vP.x*vP.x,0.); if (e0*e0*e0*smoothstep(-1.,-.55,vP.y)*(1.-smoothstep(.25,1.,vP.y)) < .008) discard; }      // the outer third of a beam's card shows nothing: out before the shadow is asked
        vec3 I = normalize(vW-cameraPosition); float T, dist = length(vW-cameraPosition), sh = 1.; if (uShadowOn > .5) { sh = shadow1(vW); if (k > .5) { float dn = fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(uFrame,32.), vec2(.06711056,.00583715)))); vec3 R = cross(uSunDir,I); R /= max(length(R),.05); vec3 R1 = R*(.45+.35*dn), R2 = R*(1.15+.6*dn);
            #ifdef LEAN
            sh = sh*.34+.33*(shadow1(vW+R2)+shadow1(vW-R1)); } }
            #else
            sh = sh*.24+.22*(shadow1(vW+R1)+shadow1(vW-R1))+.16*(shadow1(vW+R2)+shadow1(vW-R2)); } }
            #endif
             // air scatters and the sun is wide: the edges of a beam are soft, every pixel asks another place beside it
        ZoneInfo z = zoneAt(vW.z); vec2 q = vW.xz*.021+vec2(vW.y*.055,vK.z*7.); float n = textureLod(uFoam, q+vec2(t*.006,-t*.004), 0.).b*.6+textureLod(uFoam, q*2.7+vec2(-t*.011,vW.y*.03), 0.).a*.4;
        if (k < .5) { float r = length(vP*vec2(1.,mix(1.05,1.3,step(vP.y,0.)))), al = sq(1.-smoothstep(.0,1.,r+(n-.5)*.6))*smoothstep(.12,.62,n+.10)*vK.x*smoothstep(-.05,.6,vW.y);
          if (al < .003) discard; vec3 L = envDiff(vec3(0.,1.,0.),z)*vec3(.50,.60,.54)+envDiff(normalize(vec3(-I.x,.2,-I.z)),z)*vec3(.30,.36,.32); L = L*vec3(.62,.70,.50)+uNight*vec3(.016,.030,.042)*(.35+1.1*n)+uSunColor*sh*smoothstep(1.,4.5,vW.y)*(phase(dot(I,uSunDir))*.30+.010); vec3 h = air(cameraPosition,I,dist,false,T); o = vec4((L*T+h)*al, al); return; }
        float w = vP.x*2.2+vK.z*23., e = max(1.-vP.x*vP.x,0.), rays = vnoise(vec2(w*.55,t*.05+vK.z*9.))*.78+vnoise(vec2(w*1.25+vP.y*.7,t*.08))*.22, ends = smoothstep(-1.,-.55,vP.y)*(1.-smoothstep(.25,1.,vP.y)), al = vK.x*.17*e*e*e*mix(.40,1.,smoothstep(.05,.95,rays))*ends*(.24+.70*sh)*mix(.30,1.45,smoothstep(.22,.72,n))*smoothstep(.1,3.4,vW.y);      // no strips with edges: one soft body that the drifting mist breaks up along its length
         if (al < .001) discard;
        o = vec4(uSunColor*vec3(1.,.97,.84)*al*(.055+phase(dot(I,uSunDir))*.42)*(1.+5.*uNight), al*.25); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'torii-air'; me.renderOrder = 2; fxScene.add(me); return { mesh: me, uniforms: m.uniforms };
}

// The wood behind the wood: trunks in three depths that move against each other, dark needles above, haze below. Lit only by the sky of the place (probe)
//   edge: true = the side towards the festival (belongs to the first chunk), false = both sides and the end (to the last chunk, so that it stays until he has passed)
let MAT = null;
export function depth(ctx, S0, S1, edge, o0) {
  const mat = MAT ||= ctx.mats.make({ name: 'backdrop-torii', defines: { SURF_LITE: 1 }, surf: /* glsl */`
      vec3 I = -V, Tn = normalize(vec3(Ng.z,0.,-Ng.x)); float slant = dot(I,Tn)/max(dot(I,-Ng),.12), px = length(vRel)*.0016; ZoneInfo zi = zoneAt(vWPos.z); vec3 E = (envDiff(vec3(0.,1.,0.),zi)*.55+envDiff(Ng,zi)*.45)*vec3(.76,.74,.41)*vCol.rgb+uNight*vec3(.055,.110,.145);      // by night the mist between the trunks has a light of its own, or both sides of the way are a black wall
      float y = vWPos.y, seen = 1.; vec3 c = vec3(0.); if (vCol.a < .1) E *= 1.7;      // (the probe stands inside the wood, out there it is lighter)
      if (vCol.a < .1) {      // seen from the festival: no trunks but crowns, conifers behind conifers in three depths, each paler and bluer. Where no tree stands the sky stays free
        for (int i=0;i<6;i++) { float fi = floor(float(i)*.5), od = float(i)-2.*fi, w = 8.-fi, x = (vUv.x+slant*(2.+9.*fi))/w+fi*7.7+od*.5; vec3 h = hash32(vec2(floor(x), float(i)+11.)); bool rnd = h.z > .60; float u = (fract(x)-.5-(h.y-.5)*.34)*w, top = (rnd ? 15.5+7.5*h.x : 15.5+20.*h.x*h.x+4.*h.y)+3.*fi, t = max(top-y,0.), tier = rnd ? .55 : fract(y*(.50+.22*h.y)+h.z*5.);      // no two alike: old giants, young ones, and round broad-leaved crowns between them
          float r = rnd ? w*.47*sqrt(max(1.-sq(max(5.5-t,0.)/5.5),0.)) : min(.12+(.15+.09*h.y)*t, w*(.28+.14*h.x))*(.70+.42*tier), n = vnoise(vec2(u*1.7+h.x*40.,y*1.9))*.6+vnoise(vec2(u*4.3,y*4.6+h.z*30.))*.4, a = (1.-smoothstep(-px-.10,px+.10,abs(u)-r+(n-.5)*1.5))*step(y,top); float hz = saturate(.10+.27*fi+(.30+.12*fi)*(1.-smoothstep(4.,19.,y)));
          c += seen*a*mix(E*(rnd ? vec3(.066,.088,.026) : vec3(.046,.068,.034))*(.25+1.25*n)*(1.15-.6*tier)*(.65+.7*fract(h.z*7.))+E*vec3(.115,.125,.030)*smoothstep(.25,1.,u/max(r,.1))*n*(1.-.6*tier), E*vec3(.185,.225,.215), hz);      // the sun stands behind on the right: it touches that side of each crown
          seen *= 1.-a; }
        if (seen > .5) discard; s.albedo = vec3(0.); s.emissive = c/max(1.-seen,.5); s.rough = 1.; s.f0 = 0.; s.ao = 1.; }
      else {
      if (vCol.a < .75 && y > 22.+12.*vCol.a+9.*vnoise(vec2(vUv.x*.16,3.))+4.*vnoise(vec2(vUv.x*.7,9.))+1.6*vnoise(vec2(vUv.x*2.6,y*.9)) - 14.*smoothstep(26.,40.,vUv.x)) discard; float mist = .30+.70*vnoise(vec2(vUv.x*.045,y*.09))*(1.-smoothstep(8.,30.,y));
      for (int i=0;i<3;i++) { float fi = float(i), D = 3.+7.*fi, w = 2.9-.4*fi, x = (vUv.x+slant*D)/w+fi*17.3, ce = floor(x); vec3 h = hash32(vec2(ce,fi+3.)); float r = (.13+.16*h.x*h.x)*(1.-.010*y), d = abs(fract(x)-.5-(h.y-.5)*.5)-r, a = 1.-smoothstep(-px/w,px/w,d); a *= step(.12,h.z);
        float round_ = saturate(-d/r), hz = saturate(.14+.26*fi)*mist; vec3 bark = E*vec3(.080,.066,.050)*(.35+.65*round_)*(.7+.6*h.z); vec3 col = mix(bark, E*vec3(.205,.222,.168), hz); c += seen*a*col; seen *= 1.-a;
        float lf = vnoise(vec2(vUv.x+slant*(D+2.),y)*.55+fi*9.)*.55+vnoise(vec2(vUv.x+slant*(D+2.),y*1.4)*1.7+fi*5.)*.45, b = smoothstep(.50-.02*(y-14.),.62-.02*(y-14.),lf); c += seen*b*mix(E*vec3(.020,.034,.014)*(.5+lf), E*vec3(.160,.176,.128), hz*.8); seen *= 1.-b; }
      c += seen*E*mix(vec3(.05,.066,.052), vec3(.215,.232,.176), mist); s.albedo = vec3(0.); s.emissive = c; s.rough = 1.; s.f0 = 0.; s.ao = 1.; }` });
  const g = new GeoBuilder(), U = 42; g.set(SURF.PLAIN, '#fff'); for (const d of [-1, 1]) { const X = d * (EDGE + U), X2 = d * (EDGE + 82), a = S0 + 21, b = S1 - 1, y1 = 47, q = (p, r, y0 = 3) => { const o = d > 0 ? [p, r] : [r, p], z = S => -(S - o0); g.quad([o[0][0], y0, z(o[0][1])], [o[1][0], y0, z(o[1][1])], [o[1][0], y1, z(o[1][1])], [o[0][0], y1, z(o[0][1])], { uv: [0, y0, Math.hypot(p[0] - r[0], p[1] - r[1]), y1] }); };
    if (edge) g.ao(0), q([X, a], [X2, a]); else { q([X, b], [X, a]); g.tint('#b0b0b0'); g.ao(.6); q([d * (EDGE + 8.9), b], [X + d, b]); q([d * 3, b], [d * (EDGE + 8.9), b], 25); g.ao(1); g.tint('#fff'); } }
  const m = finishMesh(new THREE.Mesh(g.geometry(), mat), { cast: false, name: 'torii-depth' }); return m;
}
