// LED screens: one material for every billboard and ticker of SATOSHI SQUARE.
//   geometry: uv 0..1 over the screen (tickers: u in metres, v 0..1), aMat = (_, emissive code, LED pitch in mm, program id)
import { ART, DIAL, TICKS, drawArt, drawTicks } from './square_art.js';

export const P = { COURIER: 0, NOODLES: 1, GYM: 2, AIRWAYS: 3, RADIO: 4, COLD: 5, MERKLE: 6, MUSICAL: 7, HALVING: 8, SHOE: 9, CLOCK: 10, VERIFY: 11, STREET: 12, TICK: 13 };
const I = Object.fromEntries(Object.keys(ART).map((k, i) => [k, i]));
const asp = k => ART[k][2] / ART[k][3], pic = (k, zoom = 'sin(t*.31)*.010+.985') => `vec2 g = cover(q, sa, ${asp(k).toFixed(4)}); g = .5+(g-.5)*(${zoom}); c = A(${I[k]}, g, vec2(1.)).rgb;`;

export function screenMaterial(ctx) {
  const q = ctx.quality.name, art = drawArt(q === 'low' ? .5 : 1), tick = drawTicks(); art.tex.anisotropy = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy());
  const m = ctx.mats.make({ name: 'led', defines: { SURF_LITE: 1 }, uniforms: { uArt: { value: art.tex }, uTick: { value: tick.tex }, uR: { value: art.rects } }, fragmentPars: /* glsl */`
    uniform sampler2D uArt, uTick; uniform vec4 uR[${art.rects.length}]; vec2 qx, qy; float pxh;   // pixel size of the art look-up, one pixel in screen heights
    const float TLEN[${TICKS.length}] = float[](${tick.len.map(l => l.toFixed(1)).join(',')});
    vec4 A(int k, vec2 q, vec2 s0){ vec4 r = uR[k]; vec2 s = r.zw-r.xy; return textureGrad(uArt, r.xy+clamp(q,.001,.999)*s, qx*s*s0, qy*s*s0); }
    vec2 cover(vec2 q, float sa, float a){ return sa > a ? vec2(q.x, .5+(q.y-.5)*a/sa) : vec2(.5+(q.x-.5)*sa/a, q.y); }
    float sweep(vec2 g, float t, float w){ return pow(saturate(1.-abs(fract(g.x*.5+g.y*.22-t)-.5)*w),2.); }   // soft light passing over the print
    vec3 program(int k, vec2 q, vec2 sz){
      float sa = sz.x/sz.y, t = uTime; vec3 c = vec3(0.);
      if (k == ${P.COURIER}) { ${pic('courier', '.985+.004*sin(t*2.3)')} float b = smoothstep(.16,.10,abs(g.y-.72+.32*g.x))*step(g.x,.74); c = mix(c, vec3(1.,.97,.80), .55*b*pow(saturate(1.-abs(fract(g.x*.6-t*.8)-.5)*4.),2.));      // the bolt flashes towards the rider
      } else if (k == ${P.NOODLES}) { ${pic('noodles')} vec2 s = vec2(g.x*2.6-1.3, g.y*2.4); float st = vnoise(vec2(s.x*3.2+sin(s.y*3.-t*.6)*.35, s.y*2.4-t*.55))*vnoise(vec2(s.x*6.-3., s.y*3.4-t*.8)); c = mix(c, vec3(1.,.93,.86), .62*smoothstep(.20,.60,st)*smoothstep(.44,.52,g.y)*smoothstep(.80,.58,g.y)*smoothstep(.95,.2,abs(s.x+.1)));
      } else if (k == ${P.GYM}) { ${pic('gym', '.95-.03*sin(t*.5)')}
      } else if (k == ${P.AIRWAYS}) { ${pic('airways')} c *= 1.+.05*sin(t*.4+g.x*3.);
      } else if (k == ${P.RADIO}) { ${pic('radio', '.985')} float r = length((g-vec2(.5,.409))*vec2(${asp('radio').toFixed(4)},1.)); c *= 1.+.34*step(.133,r)*step(g.y,.80)*pow(saturate(1.-abs(fract(r*2.7-t*.45)-.5)*5.),2.);           // rings go on the air
      } else if (k == ${P.COLD}) { ${pic('cold', '.98-.015*sin(t*.23)')} c = mix(c, vec3(1.), .30*sweep(g,t*.06,4.)); vec2 cc = floor(g*vec2(64.,38.)); c += .5*step(.992, hash12(cc+floor(t*.9+hash12(cc)*9.)));
      } else if (k == ${P.MERKLE}) { ${pic('merkle')} c *= 1.+.10*sweep(g,t*.05,3.);
      } else if (k == ${P.MUSICAL}) { ${pic('musical')} float r = length((g-vec2(.717,.45))*vec2(1.66,1.)); c *= 1.+(.16+.10*sin(t*1.1))*exp(-r*r*5.); float n = floor(g.x*20.9+.05); c *= 1.+.5*step(g.y,.055)*step(.5,fract(n*.3334+t*.8));      // chaser bulbs
      } else if (k == ${P.HALVING}) { ${pic('halving')} c += vec3(1.,.75,.35)*.22*sweep(g,t*.12,9.)*step(.15,g.y)*step(g.y,.80);
      } else if (k == ${P.SHOE}) { ${pic('shoe', '.97-.02*sin(t*.5)')}
      } else if (k == ${P.CLOCK}) { ${pic('clock', '.99')} vec2 d = (g-vec2(${DIAL[0]},${(1 - DIAL[1]).toFixed(4)}))*vec2(${asp('clock').toFixed(4)},1.)/${DIAL[2]}; float px = pxh/${DIAL[2]}, a1 = t*.1047, a2 = t*.01047+2.1; vec2 u = vec2(sin(a1),cos(a1)), v = vec2(sin(a2),cos(a2));   // one turn of the short hand = ten minutes
        float s1 = (1.-smoothstep(.014-px,.014+px,abs(d.x*u.y-d.y*u.x)))*step(-.22,dot(d,u))*step(dot(d,u),.90), s2 = (1.-smoothstep(.040-px,.040+px,abs(d.x*v.y-d.y*v.x)))*step(-.10,dot(d,v))*step(dot(d,v),.60), hub = 1.-smoothstep(.07-px,.07+px,length(d)); c = mix(c, vec3(.010,.028,.036), s2); c = mix(c, vec3(.80,.12,.01), max(s1,hub));
      } else if (k == ${P.VERIFY}) { ${pic('verify', '.97-.012*sin(t*.4)')}
      } else {                                                                                 // band round the corner house: the slogan repeats, loose blocks between
        float n = max(1.,floor(sa/6.2+.5)), u = q.x*n+t*.02; c = mix(vec3(.010,.11,.50), vec3(.015,.36,.86), .5+.5*sin(q.x*sa*.55+t*.5))*(.75+.45*q.y); vec2 o = vec2((fract(u)-.5)*sa/n/5.5+.5, .5+(q.y-.5)/.84); vec4 a = A(${I.street}, o, vec2(sa/5.5,1./.84))*step(0.,o.x)*step(o.x,1.)*step(0.,o.y)*step(o.y,1.); c = mix(c, vec3(1.08,1.03,.94), a.a);
      }
      return c; }`,
    surf: /* glsl */`
      int k = int(vMat.w+.5); float em = vMat.y/255.; em = em*em*60.;
      vec3 a = cross(gPy,Ng), b = cross(Ng,gPx); float det = dot(gPx,a), sg = det<0.?-1.:1.; vec3 U = (a*gUx.x+b*gUy.x)*sg, W = (a*gUx.y+b*gUy.y)*sg; det = max(abs(det),1e-12); vec2 sz = vec2(det/max(length(U),1e-12), det/max(length(W),1e-12));
      bool tk = k == ${P.TICK}; vec2 mpp = (abs(gUx)+abs(gUy))*sz; float P = tk ? sz.y/22. : vMat.z*.001; vec2 cell = vUv*sz/P; float px = max(mpp.x,mpp.y)/P, near = 1.-smoothstep(.20,.52,px);
      qx = gUx; qy = gUy; pxh = max(mpp.x,mpp.y)/sz.y; vec2 q = tk && near > .01 ? (floor(cell)+.5)*P/sz : vUv; vec3 c;
      if (tk) { int m = k-${P.TICK}; vec2 l = vec2(near > .01 ? floor(cell.x)+.5 : cell.x, 22.-(near > .01 ? floor(cell.y)+.5 : cell.y)-3.); float L = TLEN[m]; float sx = l.x+floor(uTime*22.); float on = l.y > 0. && l.y < 16. ? textureGrad(uTick, vec2(mod(sx,L)/4096., (l.y+float(m)*16.)/${(16 * TICKS.length).toFixed(1)}), gUx*sz/P*vec2(1./4096.,1./${(16 * TICKS.length).toFixed(1)}), gUy*sz/P*vec2(1./4096.,1./${(16 * TICKS.length).toFixed(1)})).r : 0.; c = vec3(1.,.43,.07)*on+vec3(.020,.012,.006); }
      else c = program(k, q, sz);
      vec2 f = fract(cell)-.5; float d = length(f), dot_ = 1.-smoothstep(.37-px*.5,.37+px*.5,d); c *= mix(1., dot_*2.05+.05, near*(tk ? .92 : .34));          // round LED packages on black (big screens: fine pitch, only a hint of it)
      if (!tk) { vec2 mo = vUv*sz/1.28, mf = abs(fract(mo)-.5)*1.28; float w = max(mpp.x,mpp.y); float seam = smoothstep(.64-.010-w,.64-.004,max(mf.x,mf.y))*saturate(.012/w); c *= (1.-.20*seam)*(.988+.024*hash12(floor(mo)+float(k)*7.)); }   // cabinet seams, slight batch differences
      float nv = saturate(dot(Ng,V)); s.albedo = vec3(.007); s.rough = .72; s.f0 = .012; float lu = dot(c,vec3(.2126,.7152,.0722)); c = max(mix(vec3(lu),c,1.12),0.); s.emissive = c*em*mix(.72,1.,smoothstep(.0,.45,nv));` });
  return { mat: m, art, tick };
}
// screen geometry in a wall frame: x, y = lower left corner, w x h metres, z = distance from the wall
export function screen(b, x, y, w, h, z, prog, { emit = 3.4, pitch = 40 } = {}) { b.set(0, '#fff', { emit }); b._ro = pitch; b._seed = prog; return b.quad([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], { uv: [0, 0, 1, 1] }); }
