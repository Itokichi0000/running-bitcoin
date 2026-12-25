// The three materials of the gorge: layered rock with soil, fallen leaves and (from afar) forest on it; the river in the depth; sheets of sunlit haze between the cliffs.
import * as THREE from 'three';
import { GLSL_COMMON, GLSL_ENV } from '../gfx/glsl.js';
import { GLSL_AIR } from '../gfx/pipeline_glsl.js';
import { QUAD, BLEND } from './canal_spray.js';

// vK: soil and litter 0..1, wet 0..1, forest seen from afar 0..1 (aMat y z w, but interpolated)
const ROCK = /* glsl */`
  float S = mod(-vWPos.z,uLoop), dist = length(vRel), fp = max(length(gPx),length(gPy)); vec3 P = vec3(vWPos.x,vWPos.y,-S);
  float big = vnoise(P.xz*.045+P.y*.02), n1 = vnoise(vec2(P.x*.31+P.y*.4,P.z*.31)), n2 = vnoise(vec2(P.x*1.7+P.y*1.3,P.z*1.7));
  // the facets of the mesh stay edges, like broken rock
  vec3 Nf = cross(gPx,gPy); float nfl = length(Nf); if (nfl > 1e-12) { Nf /= nfl; if (dot(Nf,Ng) < 0.) Nf = -Nf; s.N = normalize(mix(Ng,Nf,.62*smoothstep(.45,.75,dot(Nf,Ng)))); }
  vec3 N0 = s.N; surfLib(s, 17, vUv, 1.25); vec3 rk = s.albedo; float lr = luma(rk);
  // beds: warm sandstone, grey tuff, dark bands, all tilted a little along the river
  float bed = P.y*.34+P.z*.018+1.6*vnoise(vec2(P.z*.05,P.y*.08+4.)), b1 = vnoise(vec2(bed*1.9,1.)), b2 = vnoise(vec2(bed*5.3+(n2-.5)*.6,7.)), lines = smoothstep(.62,.80,b2)*smoothstep(1.2,.25,fp);
  vec3 stone = mix(vec3(1.18,1.00,.82), vec3(.80,.78,.80), smoothstep(.35,.65,b1)); stone *= mix(1.,.58,lines*.8)*(.78+.44*big); rk = mix(rk, vec3(lr), .25)*stone*vCol.rgb*1.45;
  // joints and beds, metres wide: what makes a wall out of a texture. Only a height, its slope tilts the normal, the cracks are dark
  float e = max(.10, fp*1.2), vis = smoothstep(1.6,.35,fp); vec2 cp = vUv+vec2(1.6*vnoise(vUv*.21),0.); float h0 = crag(cp), hx = crag(cp+vec2(e,0.)), hy = crag(cp+vec2(0.,e)); vec3 side = normalize(vec3(N0.z,0.,-N0.x)+vec3(1e-4,0.,0.)), rise = normalize(cross(N0,side)+vec3(0.,1e-4,0.));
  s.N = normalize(s.N-(side*(hx-h0)+rise*(hy-h0))/e*.55*vis); rk *= mix(1., mix(.30,1.18,smoothstep(.05,.62,h0)), vis*.85); s.ao *= mix(1.,smoothstep(-.1,.5,h0),vis*.7);
  rk *= mix(1., .45, vK.y*(.6+.4*n1)); s.rough = mix(s.rough, .32, vK.y*.7);
  float lich = smoothstep(.55,.8,n1*.6+big*.5)*(1.-vK.y); rk = mix(rk, vec3(.20,.205,.12)*(.5+lr*1.6), lich*.45);
  // what lies on the ledges: moss, dry grass, a carpet of fallen leaves
  float up = Ng.y*.72+s.N.y*.28, on = smoothstep(.47,.66,up+(vK.x-.5)*.34+(n1-.5)*.34+(n2-.5)*.16);
  if (on > .001) { vec3 q = vec3(P.xz*3.7, 1.); float l1 = hash12(floor(q.xy)), l2 = vnoise(P.xz*7.1), fine = smoothstep(.5,.08,fp); vec3 red = mix(vec3(.38,.055,.018), vec3(.50,.17,.025), vnoise(P.xz*.16+3.)); red = mix(red, vec3(.50,.32,.05), smoothstep(.55,.85,vnoise(P.xz*.09+9.)));
    vec3 grass = mix(vec3(.105,.115,.030), vec3(.26,.19,.075), n1), gr = mix(grass, red, smoothstep(.22,.52,vnoise(P.xz*.12+20.)*.6+n1*.45)); gr *= mix(1., .55+.75*l1, fine*.8)*(.62+.6*l2)*(.72+.4*n2);
    s.N = normalize(mix(s.N, normalize(Ng+vec3(l2-.5,0.,n2-.5)*.7), on)); rk = mix(rk, gr, on); s.rough = mix(s.rough, .92, on); s.ao = mix(s.ao, vCol.a*(.65+.35*l2), on); }
  // forest on the hills: crowns of 6 m as cells, each one a dome with a colour of its own
  float wd = smoothstep(.10,.45,vK.z+(n1-.5)*.35)*smoothstep(.25,.5,Ng.y);
  if (wd > .001) { vec2 g = P.xz/6.2, gi = floor(g); float best = 9.; vec2 bo = vec2(0.), bi = vec2(0.); for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 c = vec2(x,y), o = c+hash22(gi+c)*.86+.07-(g-gi); float dd = dot(o,o); if (dd < best) { best = dd; bo = o; bi = gi+c; } }
    float r = sqrt(best), hc = hash12(bi+3.), hue = hash12(bi+17.)*.55+vnoise(bi*.13)*.75; vec3 leaf = hue < .42 ? vec3(.030,.050,.020) : hue < .58 ? vec3(.36,.24,.035) : hue < .85 ? mix(vec3(.46,.15,.020),vec3(.40,.050,.014),(hue-.58)*3.7) : vec3(.27,.018,.014);
    vec3 dn = normalize(vec3(-bo.x*1.15,.62,-bo.y*1.15)+(vec3(n2,l_hash(P*1.3),n1)-.5)*.5); s.N = normalize(mix(s.N, normalize(dn+Ng*.35), wd)); rk = mix(rk, leaf*(.65+.7*hc)*mix(1.,.30,smoothstep(.30,.72,r)), wd); s.ao = mix(s.ao, vCol.a*mix(1.,.40,smoothstep(.25,.75,r)), wd); s.rough = mix(s.rough,.9,wd); s.trans = .35*wd; s.transCol = leaf*1.5; }
  s.albedo = rk; s.specOcc = .5; settle(s, on > .5 ? 15 : 17, Ng, vec4(1.,0.,0.,0.), false);
`;
const RIVER = /* glsl */`
  float t = uTime, al = vUv.y, ac = vUv.x, S = mod(-vWPos.z,uLoop); vec2 q = vec2(ac*.055+.3*sin(al*.021), al*.021); float rap = smoothstep(.42,.70,vnoise(vec2(ac*.05,al*.030)+3.)), sp = t*mix(.05,.11,rap);
  vec4 a = texture(uFoam, q+vec2(0.,-sp)), b = texture(uFoam, q*vec2(2.7,1.9)+vec2(.37,-sp*2.1)), c = texture(uFoam, q*vec2(6.3,3.7)+vec2(.1,-sp*3.9));
  float edge = smoothstep(9.,13.5,abs(ac)), f = a.b*.45+b.a*.35+c.g*.30, foam = smoothstep(mix(.62,.40,rap),mix(.84,.62,rap),f+edge*.18);
  s.N = normalize(vec3((a.r-.45)*.55+(b.g-.45)*.45+(c.r-.4)*.25*rap, 1.5, (a.g-.45)*.45+(b.b-.45)*.45)*vec3(1.+rap,1.,1.+rap)); s.albedo = mix(vec3(.030,.075,.080), vec3(.80,.86,.88), foam); s.rough = mix(.20,.75,foam); s.f0 = .09;      // brighter than real water: from up here it has to be a ribbon of silver s.trans = foam*.3; s.transCol = vec3(.8,.9,.95);
`;
export function gorgeMaterials(ctx) {
  const { mats } = ctx, k = { vertexPars: 'out vec3 vK;', vertexDeform: 'vK = aMat.yzw/255.;' };
  return { rock: mats.make({ name: 'gorge-rock', defines: { SURF_LITE: 1 }, ...k, fragmentPars: `in vec3 vK; float l_hash(vec3 p){ return vnoise(p.xz+p.y); }
    float line(float v, float w){ return smoothstep(0.,w,abs(v-.5)); }
    float crag(vec2 p){ float bl = floor(p.y/2.7+.5*vnoise(p*.13)), a = vnoise(vec2(p.x*.36+bl*5.3,p.y*.045)), b = vnoise(vec2(p.x*.06,p.y*.62)+9.), c = vnoise(vec2(p.x*.95,p.y*.30)+31.); return .40*line(a,.10)+.28*line(b,.09)+.18*line(c,.12)+.30*vnoise(vec2(p.x*.33+bl*3.,bl*7.7)); }`, surf: ROCK }),
    river: mats.make({ name: 'gorge-river', defines: { SURF_LITE: 1 }, uniforms: { uFoam: ctx.canal?.uniforms.uFoam ?? { value: null } }, fragmentPars: 'uniform sampler2D uFoam;', surf: RIVER }) };
}

// Sheets of haze: [{ x, y, S, w, h, a, warm }]   half sizes in metres. They stand upright between the cliffs, drift, and glow towards the sun. One instanced draw call, seen up to 700 m, gone in front of the camera
export function haze(ctx, list) {
  const n = list.length, g = QUAD(), A = new Float32Array(n * 4), B = new Float32Array(n * 4); list.forEach((q, i) => { A.set([q.x, q.y, q.S, q.w], i * 4); B.set([q.h, q.a, q.warm ?? 1, (i * .618) % 1], i * 4); });
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ name: 'gorge-haze', glslVersion: THREE.GLSL3, ...BLEND, uniforms: { ...ctx.pipeline.airUniforms, uTime: ctx.G.uTime, uFoam: ctx.canal?.uniforms.uFoam ?? { value: null } },
    vertexShader: /* glsl */`in vec4 iP, iK; uniform float uTime, uLoop; out vec2 vP, vS; out vec3 vW; flat out vec3 vK;
      void main(){ float d = mod(iP.z+cameraPosition.z+60.,uLoop)-60., r = iK.w*6.28; vec3 c = vec3(iP.x+sin(uTime*.021+r)*7., iP.y+sin(uTime*.033+r*2.)*1.5, cameraPosition.z-d+cos(uTime*.017+r)*6.), e = c-cameraPosition; float dist = length(e.xz), a = iK.y*smoothstep(18.,70.,dist)*(1.-smoothstep(430.,640.,dist)); vK = vec3(a,iK.z,iK.w); vP = position.xy; vS = vec2(iP.w,iK.x);
        if (a < .004 || d < 0.) { gl_Position = vec4(0.,0.,2.,1.); vW = c; return; } vec2 h = normalize(e.xz+vec2(1e-3,-1e-3)); vW = c+vec3(-h.y,0.,h.x)*position.x*iP.w+vec3(0.,1.,0.)*position.y*iK.x; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: GLSL_COMMON + GLSL_ENV + `uniform vec3 uSunDir, uSunColor;` + GLSL_AIR + /* glsl */`uniform sampler2D uFoam; uniform float uTime; in vec2 vP, vS; in vec3 vW; flat in vec3 vK; out vec4 o;
      void main(){ vec2 q = vP*vS*vec2(.0045,.011)+vK.z*13.7; vec4 a = textureLod(uFoam, q+vec2(uTime*.0011,0.), 0.), b = textureLod(uFoam, q*2.7-vec2(uTime*.0022,uTime*.0008)+.37, 0.); float n = a.b*.6+b.a*.4, r = length(vP), al = smoothstep(1.,.05,r+(n-.5)*.55)*smoothstep(.15,.75,n+.2)*vK.x; if (al < .003) discard;
        vec3 I = normalize(vW-cameraPosition); float mu = dot(I,uSunDir), T; ZoneInfo z = zoneAt(vW.z); vec3 c = (envDiff(vec3(0.,1.,0.),z)*.55+envDiff(normalize(vec3(-I.x,.25,-I.z)),z)*.4)*vec3(.95,.97,1.05)+uSunColor*(phase(mu)*.75+.045)*vK.y*(.7+.6*b.b);
        vec3 h = air(cameraPosition,I,length(vW-cameraPosition),false,T); o = vec4((c*T+h)*al, al); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.matrixAutoUpdate = false; me.name = 'gorge-haze'; me.renderOrder = 1; ctx.fxScene.add(me); return me;
}
