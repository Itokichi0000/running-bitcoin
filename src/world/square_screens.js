// LED screens: one material for every billboard and ticker of SATOSHI SQUARE.
//   geometry: uv 0..1 over the screen (tickers: u in metres, v 0..1), aMat = (_, emissive code, LED pitch in mm, program id)
import { ART, TICKS, drawArt, drawTicks } from './square_art.js';

export const P = { HODL: 0, COLA: 1, POP: 2, COFFEE: 3, NODE: 4, GOLD: 5, LN: 6, MUSICAL: 7, HALVING: 8, SHOE: 9, KEYS: 10, COIN: 11, POW: 12, STREET: 13, GLOW: 14, TICK: 15, TICK2: 16 };
const I = Object.fromEntries(Object.keys(ART).map((k, i) => [k, i]));
const pic = (k, a, zoom = 'sin(t*.31)*.012+.978') => `vec2 g = cover(q, sa, ${a.toFixed(4)}); g = .5+(g-.5)*(${zoom}); c = A(${I[k]}, g, vec2(1.)).rgb;`, asp = k => ART[k][2] / ART[k][3];

export function screenMaterial(ctx) {
  const q = ctx.quality.name, art = drawArt(q === 'low' ? .5 : 1), tick = drawTicks(); art.tex.anisotropy = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy());
  const m = ctx.mats.make({ name: 'led', defines: { SURF_LITE: 1 }, uniforms: { uArt: { value: art.tex }, uTick: { value: tick.tex }, uR: { value: art.rects } }, fragmentPars: /* glsl */`
    uniform sampler2D uArt, uTick; uniform vec4 uR[${art.rects.length}]; vec2 qx, qy; float pxh;   // pixel size of the art look-up, one pixel in screen heights
    const float TLEN[${TICKS.length}] = float[](${tick.len.map(l => l.toFixed(1)).join(',')});
    vec4 A(int k, vec2 q, vec2 s0){ vec4 r = uR[k]; vec2 s = r.zw-r.xy; return textureGrad(uArt, r.xy+clamp(q,.001,.999)*s, qx*s*s0, qy*s*s0); }
    // art k placed in the box b (x0,y0,x1,y1) of the screen; outside = 0
    vec4 At(int k, vec2 p, vec4 b){ vec2 s = 1./(b.zw-b.xy), q = (p-b.xy)*s; return A(k,q,s)*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); }
    // box of aspect a (w/h) with height h (share of the screen height) centred at c, screen aspect sa
    vec4 bx(vec2 c, float h, float a, float sa){ vec2 e = vec2(h*a/sa, h)*.5; return vec4(c-e, c+e); }
    vec2 cover(vec2 q, float sa, float a){ return sa > a ? vec2(q.x, .5+(q.y-.5)*a/sa) : vec2(.5+(q.x-.5)*sa/a, q.y); }
    vec3 hot(float t){ return mix(mix(vec3(1.,.030,.050), vec3(.95,.018,.22), smoothstep(0.,.42,t)), mix(vec3(.56,.020,.66), vec3(.17,.02,.68), smoothstep(.7,1.,t)), smoothstep(.36,.85,t)); }
    vec3 gold(vec3 n, vec3 r){ float s = .30+.55*smoothstep(-.5,1.,r.y)+1.5*pow(saturate(dot(r,normalize(vec3(-.55,.55,.65)))),7.)+3.2*pow(saturate(dot(r,normalize(vec3(.62,.50,.60)))),42.)+.4*smoothstep(.1,.0,abs(r.y+.12)); return vec3(1.,.385,.045)*s*(.75+.25*n.z)+vec3(.9,.66,.34)*max(s-1.05,0.)*.6; }
    // n flowing threads: x = coverage of the lines, y = soft glow
    vec2 threads(vec2 p, float t, float n, float lw){ vec2 o = vec2(0.); for (float i = 0.; i < n; i++) { float f = i/(n-1.), a = 1.35+.55*sin(f*5.), ph = t*(.22+.10*f)+f*2.6; float y = mix(-.36,.20,f)+.17*sin(p.x*a+ph)+.075*sin(p.x*3.1-t*.31+f*7.), dy = .17*a*cos(p.x*a+ph)+.232*cos(p.x*3.1-t*.31+f*7.); float d = abs(p.y-y)/sqrt(1.+dy*dy), w = lw*(.75+.6*f); o.x = max(o.x, (1.-smoothstep(w-pxh*.6,w+pxh*.9,d))*(.62+.38*sin(f*9.+p.x*1.7+t*.4))); o.y += .0024/(d+.008); } return o; }
    vec3 program(int k, vec2 q, vec2 sz){
      float sa = sz.x/sz.y, t = uTime; vec2 p = (q-.5)*vec2(sa,1.); vec3 c = vec3(0.);
      if (k == ${P.HODL}) {                                                                   // silk, scarlet to violet
        vec2 w = p*1.5; float a = sin(w.x*2.1+w.y*3.4+t*.35+1.8*sin(w.y*1.6-t*.22+w.x*.9)), b = sin(w.x*4.3-w.y*2.2-t*.27+1.4*a); float fold = .5+.5*a*.7+.15*b; c = hot(saturate(-.55+.78*q.x+.52*(1.-q.y)+.07*a)); c = mix(c, vec3(.42,.07,.22), .10)*(.30+.60*fold*fold+.14*pow(saturate(b*.5+.5),6.)); c += vec3(1.,.26,.30)*.10*pow(saturate(fold),8.);
        float m = At(${I.hodl}, q, bx(vec2(.5,.5+.006*sin(t*.5)), min(.90,.90*sa/${asp('hodl').toFixed(4)}), ${asp('hodl').toFixed(4)}, sa)).a; float sweep = pow(saturate(1.-abs(fract(q.x*.45-q.y*.12-t*.09)-.5)*7.),2.); c = mix(c, vec3(1.,.97,.95)*(1.12+.4*sweep), m);
      } else if (k == ${P.COLA}) { ${pic('cola', asp('cola'), '.972-.018*sin(t*.4)')} for (int i=0;i<9;i++){ float f = float(i), h = hash11(f*7.1); vec2 b = vec2((hash11(f*3.3)-.5)*sa, fract(h+t*(.05+.05*h))*1.3-.65); float d = length(p-b)/(.010+.022*h); c = mix(c, vec3(.85,1.,.95), .30*smoothstep(1.,.86,d)*(.25+.75*smoothstep(.55,1.,d))); }
      } else if (k == ${P.POP}) { ${pic('pop', asp('pop'), '.93-.05*sin(t*.4)')}
      } else if (k == ${P.COFFEE}) { ${pic('coffee', asp('coffee'))} vec2 s = vec2(g.x*2.6-1.3, g.y*2.4); float st = vnoise(vec2(s.x*3.2+sin(s.y*3.-t*.6)*.35, s.y*2.4-t*.55))*vnoise(vec2(s.x*6.-3., s.y*3.4-t*.8)); c += vec3(1.,.80,.58)*.55*smoothstep(.22,.62,st)*smoothstep(.71,.75,g.y)*smoothstep(.86,.74,g.y)*smoothstep(.55,.1,abs(s.x));
      } else if (k == ${P.NODE}) { ${pic('node', asp('node'))} vec2 cc = floor(g*vec2(40.,56.)); c += vec3(1.,.80,.35)*step(.985, hash12(cc+floor(t*.7+hash12(cc)*9.)))*step(g.y,.20)*.5;
      } else if (k == ${P.GOLD}) { ${pic('gold', asp('gold'), '.96-.03*sin(t*.23)')} float sw = pow(saturate(1.-abs(g.x*.9+g.y*.18-fract(t*.06)*2.2+.5)*3.2),2.); c = mix(c, vec3(1.,.95,.84), .30*sw); c = mix(vec3(dot(c,vec3(.32,.56,.12))), c, .62)*vec3(1.06,.83,.60);
      } else if (k == ${P.LN}) {                                                               // white threads swinging over deep blue
        c = mix(vec3(.010,.150,.46), mix(vec3(.005,.046,.32), vec3(.010,.012,.15), smoothstep(.45,1.,q.y)), smoothstep(-.05,.50,q.y+.09*sin(q.x*2.6+t*.12))); vec2 th = threads(vec2(p.x*2.3,p.y+.10), t, 12., .0036); c += vec3(.06,.26,.75)*th.y*.42; c = mix(c, vec3(.80,.90,1.), saturate(th.x));
        float lh = min(.33,.80*sa/3.2); vec4 b = vec4(.045,.70-lh*.5,.045+lh*3.2/sa,.70+lh*.5); float m = At(${I.ln}, q, b).a; c = mix(c*(1.-.35*smoothstep(.52,.68,q.y)), mix(vec3(1.,.80,.30), vec3(1.08), step(b.y+.46*(b.w-b.y),q.y)), m);
      } else if (k == ${P.MUSICAL}) { ${pic('musical', asp('musical'), '.985+.008*sin(t*.2)')} vec2 cc = floor(g*vec2(74.,46.)); c += vec3(1.,.72,.30)*step(.988, hash12(cc+floor(t*.6+hash12(cc)*9.)))*step(g.y,.24)*.6;
      } else if (k == ${P.HALVING}) { ${pic('halving', asp('halving'))} c += vec3(1.,.75,.35)*.28*pow(saturate(1.-abs(fract(g.x*.5+g.y*.35-t*.12)-.5)*9.),2.)*step(.25,g.y)*step(g.y,.75);
      } else if (k == ${P.SHOE}) { ${pic('shoe', asp('shoe'), '.97-.02*sin(t*.5)')}
      } else if (k == ${P.KEYS}) { float s = step(.5, fract(t/11.)), m = At(${I.keys}, q, bx(vec2(.5), min(.88,.88*sa/${asp('keys').toFixed(4)}), ${asp('keys').toFixed(4)}, sa)).a; c = mix(vec3(1.,.60,.012)*(.90+.16*q.y), vec3(.010), m);
      } else if (k == ${P.COIN}) {                                                             // ray-traced turning coin
        float an = atan(p.y,p.x), rr = length(p); c = mix(vec3(.90,.26,.018), vec3(.26,.022,.004), smoothstep(.05,.95,rr)); c *= .86+.24*pow(.5+.5*sin(an*9.+t*.25),2.)*smoothstep(.1,.5,rr); c += vec3(1.,.46,.10)*.40*exp(-rr*rr*7.);
        float th = t*.75, cs = cos(th), sn = sin(th); vec3 ax = vec3(sn,0.,cs), ux = vec3(cs,0.,-sn); float R = min(.40,.44*sa), h = R*.095; vec3 o = vec3(p.x,p.y+.008*sin(t*.9),3.); vec3 n = vec3(0.); float T = 1e3; int hit = 0; vec2 lc = vec2(0.);
        c *= 1.-.45*exp(-sq((p.y+R*1.18)/.03)-sq(p.x/(R*(.25+.8*abs(cs)))));
        if (abs(cs) > .003) { float sg = sign(cs), tt = (dot(o,ax)-h*sg)/cs; vec3 q3 = o-vec3(0.,0.,tt); vec2 l = vec2(dot(q3,ux)*sg, q3.y); if (dot(l,l) < R*R) { hit = 1; T = tt; lc = l; n = ax*sg; } }
        { vec3 rd = vec3(0.,0.,-1.); vec3 rp = rd-ax*dot(rd,ax), op = o-ax*dot(o,ax); float a2 = dot(rp,rp), b2 = dot(rp,op), c2 = dot(op,op)-R*R, dd = b2*b2-a2*c2; if (dd > 0. && a2 > 1e-5) { float tt = (-b2-sqrt(dd))/a2; vec3 q3 = o+rd*tt; if (abs(dot(q3,ax)) < h && tt < T) { hit = 2; n = normalize(q3-ax*dot(q3,ax)); lc = vec2(atan(n.y,dot(n,ux)), dot(q3,ax)/h); } } }
        if (hit > 0) { float shade = 1.; if (hit == 1) { vec2 g = lc/R*.5+.5, e = vec2(.004,0.); vec2 ds = vec2(1.4/R/sa/1.,1.4/R); float h0 = A(${I.coin},g,ds).r, hx = A(${I.coin},g+e.xy,ds).r-A(${I.coin},g-e.xy,ds).r, hy = A(${I.coin},g+e.yx,ds).r-A(${I.coin},g-e.yx,ds).r; vec3 uu = ux*sign(cs); n = normalize(n-uu*hx*2.6-vec3(0.,1.,0.)*hy*2.6); shade = .62+.75*h0; } else { n = normalize(n+vec3(0.,1.,0.)*.0+cross(ax,n)*.55*sin(lc.x*95.)); shade = .85; } vec3 r = reflect(vec3(0.,0.,-1.), n); c = gold(n,r)*shade*1.15; }
      } else if (k == ${P.POW}) {                                                              // the same threads in orange
        c = mix(vec3(1.,.27,.010), vec3(.66,.030,.022), smoothstep(-.05,1.05,q.y+.12*sin(p.x*1.8+t*.23))); vec2 th = threads(p+vec2(0.,.06), t*1.2, 8., .0040); c += vec3(1.,.42,.08)*th.y*.6; c = mix(c, vec3(1.,.93,.78), saturate(th.x)); c = mix(c, vec3(1.1,1.06,1.), At(${I.pow}, q, bx(vec2(.5,.70), min(.46,.90*sa/${asp('pow').toFixed(4)}), ${asp('pow').toFixed(4)}, sa)).a);
      } else if (k == ${P.STREET}) {                                                           // long violet band, the name repeats
        float n = max(1.,floor(sa/6.8+.5)), u = q.x*n; c = mix(vec3(.30,.05,.85), vec3(.70,.14,.92), .5+.5*sin(p.x*.55+t*.5))*(.72+.5*q.y); vec2 g = vec2(fract(u), q.y); vec4 b = bx(vec2(.5), .86, 5.5, sa/n); vec2 s = 1./(b.zw-b.xy), o = (g-b.xy)*s; float in_ = step(0.,o.x)*step(o.x,1.)*step(0.,o.y)*step(o.y,1.); c = mix(c, vec3(1.1,1.06,1.12), A(${I.street}, o, vec2(s.x*n,s.y)).a*in_);
      } else c = mix(vec3(1.,.93,.82), vec3(1.,.80,.55), q.y);
      return c; }`,
    surf: /* glsl */`
      int k = int(vMat.w+.5); float em = vMat.y/255.; em = em*em*60.;
      vec3 a = cross(gPy,Ng), b = cross(Ng,gPx); float det = dot(gPx,a), sg = det<0.?-1.:1.; vec3 U = (a*gUx.x+b*gUy.x)*sg, W = (a*gUx.y+b*gUy.y)*sg; det = max(abs(det),1e-12); vec2 sz = vec2(det/max(length(U),1e-12), det/max(length(W),1e-12));
      bool tk = k == ${P.TICK} || k == ${P.TICK2}; vec2 mpp = (abs(gUx)+abs(gUy))*sz; float P = tk ? sz.y/22. : vMat.z*.001; vec2 cell = vUv*sz/P; float px = max(mpp.x,mpp.y)/P, near = 1.-smoothstep(.20,.52,px);
      qx = gUx; qy = gUy; pxh = max(mpp.x,mpp.y)/sz.y; vec2 q = tk && near > .01 ? (floor(cell)+.5)*P/sz : vUv; vec3 c;
      if (tk) { int m = k-${P.TICK}; vec2 l = vec2(near > .01 ? floor(cell.x)+.5 : cell.x, 22.-(near > .01 ? floor(cell.y)+.5 : cell.y)-3.); float L = TLEN[m]; float sx = l.x+floor(uTime*(m==0?22.:17.)); float on = l.y > 0. && l.y < 16. ? textureGrad(uTick, vec2(mod(sx,L)/4096., (l.y+float(m)*16.)/${(16 * TICKS.length).toFixed(1)}), gUx*sz/P*vec2(1./4096.,1./${(16 * TICKS.length).toFixed(1)}), gUy*sz/P*vec2(1./4096.,1./${(16 * TICKS.length).toFixed(1)})).r : 0.; c = (m==0 ? vec3(1.,.43,.07) : vec3(1.,.93,.84))*on+(m==0 ? vec3(.020,.012,.006) : vec3(.26,.02,.46)*.8); }
      else c = program(k, q, sz);
      vec2 f = fract(cell)-.5; float d = length(f), dot_ = 1.-smoothstep(.37-px*.5,.37+px*.5,d); c *= mix(1., dot_*2.05+.05, near*(tk ? .92 : .34));          // round LED packages on black (big screens: fine pitch, only a hint of it)
      if (!tk) { vec2 mo = vUv*sz/1.28, mf = abs(fract(mo)-.5)*1.28; float w = max(mpp.x,mpp.y); float seam = smoothstep(.64-.010-w,.64-.004,max(mf.x,mf.y))*saturate(.012/w); c *= (1.-.20*seam)*(.988+.024*hash12(floor(mo)+float(k)*7.)); }   // cabinet seams, slight batch differences
      float nv = saturate(dot(Ng,V)); s.albedo = vec3(.007); s.rough = .72; s.f0 = .012; float lu = dot(c,vec3(.2126,.7152,.0722)); c = max(mix(vec3(lu),c,1.12),0.); s.emissive = c*em*mix(.72,1.,smoothstep(.0,.45,nv));` });
  return { mat: m, art, tick };
}
// screen geometry in a wall frame: x, y = lower left corner, w x h metres, z = distance from the wall
export function screen(b, x, y, w, h, z, prog, { emit = 3.4, pitch = 40 } = {}) { b.set(0, '#fff', { emit }); b._ro = pitch; b._seed = prog; return b.quad([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], { uv: [0, 0, 1, 1] }); }
