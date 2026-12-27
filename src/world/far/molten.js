// Molten metal and lava: lakes whose skin breaks into plates, falls that tear into threads, streams of gold out of a ladle.
//   uv metres: lake (x, S) | fall, stream (across, metres fallen)      vK: x 0 lake, .5 fall, 1 gold      y heat 0..1      z how much the edge is chilled
import { inMetres } from '../../gfx/geo.js';
const PARS = /* glsl */`in vec3 vK;
// distance to the nearest plate | width of the crack | number of the plate
vec3 plates(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 8., b = 8., id = 0.; for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 g = vec2(x,y), o = .5+.40*sin(uTime*.10+6.2831*hash22(i+g)), r = g+o-f; float d = dot(r,r); if (d < a) { b = a; a = d; id = hash12(i+g+7.); } else if (d < b) b = d; } return vec3(sqrt(a), sqrt(b)-sqrt(a), id); }
// the colour of a body that hot: black, cherry, orange, yellow
vec3 glowOf(float h){ return vec3(1.,.13,.010)*smoothstep(.10,.42,h)*1.1+vec3(1.,.27,.022)*smoothstep(.36,.70,h)*4.2+vec3(1.,.52,.13)*smoothstep(.66,1.,h)*9.; }`;
export const molten = (ctx, name) => ctx.mats.make({ name, side: 2, defines: { SURF_LITE: 1 }, vertexPars: 'out vec3 vK;', vertexDeform: 'vK = aMat.yzw/255.; if (vK.x < .25) '+inMetres('p.y += sin(uTime*.5+uv.x*.21+uv.y*.13)*.09+sin(uTime*.33+uv.y*.31)*.05;'), fragmentPars: PARS, surf: /* glsl */`
  vec2 q = vUv; float t = uTime, fp = max(length(gPx),length(gPy)), heat, crust = 0.;
  if (vK.x < .25) {
    vec2 w = vec2(vnoise(q*.16+3.+t*.02),vnoise(q*.16+17.-t*.017))-.5, w2 = vec2(vnoise(q*.9),vnoise(q*.9+31.))-.5; vec3 A = plates(q*.30+w*1.5+w2*.22+vec2(0.,t*.012)), B = plates(q*.95+w*2.+w2*.5+vec2(0.,t*.02)); float hot = saturate(vK.y+(vnoise(q*.055+t*.013)-.5)*.75), d = vnoise(q*6.), fade = 1.-smoothstep(.08,.6,fp);
    float wide = mix(.035,.62,hot*hot), e = A.y/max(wide,.02), core = 1.-smoothstep(.25,1.,e), rim = exp(-max(A.y-wide,0.)*7.), fine = (1.-smoothstep(.03,.11+fp*.6,B.y))*smoothstep(.15,.75,hot+(A.z-.5)*.6);
    crust = saturate(1.-core); heat = max(core*(.62+.50*hot-.16*d*fade), max(rim*(.30+.22*hot), fine*(.42+.20*hot))); heat = mix(heat, .20+.45*hot, smoothstep(.5,2.5,fp));
    s.albedo = mix(vec3(.05,.03,.02), vec3(.034,.030,.030)*(.45+.9*d)*(.6+.8*A.z), crust); s.rough = mix(.35,.62+.3*d,crust); s.f0 = .05; s.N = normalize(s.N+(vec3(d-.5,0.,vnoise(q*6.+9.)-.5)*.9+vec3(dFdx(A.y),0.,dFdy(A.y))*.0)*crust*fade); s.ao = mix(1.,.6+.4*smoothstep(.0,.25,A.y),crust); }
  else {
    float v = q.y, tau = sqrt(max(v,0.)*.35+.04), sp = vK.x > .75 ? 2.2 : .62, y = tau*3.4-t*sp*1.7; vec2 u = vec2(q.x+.22*sin(tau*3.+q.x*1.3)+.35*(vnoise(vec2(q.x*.7,y*.5))-.5), y);
    float a = vnoise(vec2(u.x*1.5,u.y*.55)), b = vnoise(vec2(u.x*4.6,u.y*.85+7.)), c = vnoise(vec2(u.x*13.,u.y*1.5)), th = a*.46+b*.33+c*.21*(1.-smoothstep(.04,.25,fp))+.105*smoothstep(.04,.25,fp); crust = smoothstep(.47,.33,th)*(vK.x > .75 ? .10 : 1.);
    heat = (.42+.95*(th-.18))*mix(1.,.40,crust)*mix(1.,.50,vK.z*vK.z)+vK.y*.12; s.albedo = vec3(.05,.03,.02); s.rough = .4; s.f0 = .05; if (vK.x < .75 && vK.z > .70+.55*b) discard; }
  heat = saturate(heat); vec3 gold = mix(vec3(1.9,.62,.07),vec3(12.,7.4,2.3),smoothstep(.25,.95,heat)); if (vK.x > .75 && s.N.y < .8) { float ed = saturate(abs(dot(s.N,normalize(cameraPosition-vWPos)))); ed = smoothstep(.10,.85,ed+(vnoise(vec2(q.x*9.,q.y*1.3-t*3.))-.5)*.5); gold *= mix(vec3(.42,.17,.05),vec3(1.),ed); }      // a round stream cools from its skin
  s.emissive = mix(glowOf(heat), gold, step(.75,vK.x))*(.94+.06*sin(t*7.+q.y));` });
