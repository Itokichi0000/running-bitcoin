// The koban: one material for the near coin (modelled, props_geo.js coinNear) and the far one (a disc with the picture 'bt-koban' of the sign atlas as relief). Used by props.js.
// Gold is what it mirrors, and a probe is far too soft for that. So a small sky, the bright line of the banks, their lamps and the dark deck are looked up in the direction of reflection, as bright as the place is;
// sun and lamps of the place come on top in shade(). A key light behind the camera flares up when a face turns through it: that is the flash one waits for in a row of coins.
import * as THREE from 'three';
import { signUV } from '../world/signs.js';
import { TS } from './boats_mat.js';

const PARS = /* glsl */`
uniform vec4 uCoinT;
float kob(vec2 p, vec2 dx, vec2 dy){ vec2 s = uCoinT.zw-uCoinT.xy; return textureGrad(uSignTex, uCoinT.xy+s*clamp(p,0.,1.), dx*s, dy*s).r; }
vec3 court(vec3 R, float w, vec3 up, float t){
  float a = atan(R.x,-R.z)*1.6+t, n = vnoise(vec2(a*2.3,1.)), y = R.y+.06-.22*n*n-.07*vnoise(vec2(a*7.,4.));
  vec3 c = mix(vec3(.050,.040,.032)*(.5+n)+vec3(.09,.07,.05)*smoothstep(-.5,-.05,y), up*mix(1.9,.55,smoothstep(.0,.55,y))*(.75+.5*vnoise(vec2(a*1.7,R.y*5.))), smoothstep(-w,w,y));
  float l = abs(fract(a*1.3)-.5); return c+vec3(1.,.50,.17)*exp(-sq(l/(.07+w*.5)))*exp(-sq((R.y+.03)/(.06+w*.5)))*(.3+3.*uNight)*uLamp*.14/(.07+w*.5); }
`;
const SURF = /* glsl */`
  vec2 ux = dFdx(vUv), uy = dFdy(vUv), q = vOPos.xy/vec2(.20,.31); bool pic = vMat.x > ${TS.COIN_FACE - .5}; float em = vMat.y/255.; em *= em*60.;
  float dist = length(vRel), pr = 1.155*dist/uRes.y, r = length(q), pol = smoothstep(.62,.95,vCol.a), far = smoothstep(7.,34.,dist), g = vnoise3(vOPos*vec3(41.,41.,90.)), g2 = vnoise3(vOPos*vec3(170.,170.,90.)); mat3 tb = tbn(Ng, vRel, vOPos.xy); vec3 N = Ng;
  if (pic) { float e = .010, h0 = kob(vUv,ux,uy); vec2 gr = vec2(kob(vUv+vec2(e,0.),ux,uy)-kob(vUv-vec2(e,0.),ux,uy), kob(vUv+vec2(0.,e),ux,uy)-kob(vUv-vec2(0.,e),ux,uy)); N = normalize(Ng-(tb[0]*gr.x+tb[1]*gr.y)*.8); pol = smoothstep(.45,.85,h0); s.ao *= mix(.40,1.,h0); }
  float fld = (1.-pol)*step(.3,abs(Ng.z)+1.);
  // the field: row upon row struck with the edge of a hammer (ござ目), no two strokes alike; a hollow with a raised lip each
  if (!pic && fld > .02) { float row = floor(vOPos.y/.0150), h1 = hash11(row+7.), cx = vOPos.x/.047+h1*3., cell = floor(cx), h2 = hash12(vec2(cell,row)), y = fract(vOPos.y/.0150)-.5+(h2-.5)*.16, x = fract(cx)-.5, k = saturate(1.8-pr/.006); N = normalize(N+(tb[1]*(y*(1.5+1.1*h2)-.25*smoothstep(.34,.5,abs(y))*sign(y)*3.)+tb[0]*(x*.38+(h2-.5)*.24))*fld*k); s.ao *= 1.-.26*smoothstep(.30,.5,max(abs(y),abs(x)*.92))*fld*k; }
  // beaten from behind and handled for years: every face is a little domed and dented, polished on what stands up, brown in what lies deep, fine hairlines everywhere
  float hair = vnoise(vec2(dot(vOPos.xy,vec2(.83,.55))*900.,dot(vOPos.xy,vec2(-.55,.83))*22.))-.5, nr = 1.-smoothstep(.0008,.0030,pr);
  N = normalize(N+(tb[0]*q.x*.36+tb[1]*q.y*.44)*mix(.45,1.,fld)+(tb[0]*(g-.5)+tb[1]*(vnoise3(vOPos*vec3(41.,41.,90.)+9.)-.5))*.16+tb[0]*hair*.10*nr);
  float dirt = saturate((1.-s.ao)*1.15+.25*smoothstep(.55,.85,g2)*fld); vec3 c = mix(vec3(1.,.680,.270), vec3(1.,.760,.370), pol)*vCol.rgb; c *= mix(vec3(1.), vec3(.60,.42,.25), dirt*.70);
  s.N = N; s.albedo = c; s.metal = 1.; s.rough = mix(.30,.15,pol)+.09*g+.10*dirt+(vMat.z-128.)/128.; s.specOcc = .55-.25*uNight; s.ao = mix(1.,s.ao,.85);
  // a low sun leaves the open sky dim, but gold lives from the sun: it takes a share of it from all sides (round face, neighbours, deck), or the coin is a grey stone in the finest light of the day
  ZoneInfo zi = zoneAt(vWPos.z); float sl = zi.indoorW > 0. ? 0. : min(luma(uSunColor),9.); vec3 up = envDiff(vec3(0.,1.,0.), zi), R = reflect(-V, N); float ln = min(clamp(luma(up),.26,1.9)+.055*sl,1.9); up = mix(vec3(1.05,.98,.88)*luma(up), up, .35); up *= ln/max(luma(up),1e-3);      // blue sky in yellow metal would make it green
  vec3 e = court(R, .05+.45*s.rough, up, uTime*.35+vWPos.z*.05); float le = luma(e)/ln, lw = smoothstep(1.,4.,sl); e *= mix(mix(vec3(1.), vec3(1.42,.94,.40), .75*max(uNight,zi.indoorW > 0. ? .7 : 0.)), uSunColor/max(luma(uSunColor),1e-3), .80*lw); e *= mix(mix(c,vec3(1.),.35)*vec3(1.,.93,.84), vec3(1.), smoothstep(.10,.9,le))*mix(.62,1.25,smoothstep(.10,1.4,le));      // light thrown to and fro in the hollows turns brown
  vec3 K = normalize(vec3(-.40,.50,.77)), H = normalize(K+V); float nh = saturate(dot(N,H)), key = pow(nh,900.)*13.*pol+pow(nh,170.)*mix(2.6,3.4,pol)+pow(nh,22.)*.30;
  s.emissive = mix(c, vec3(1.,.90,.68), mix(.55,.18,max(lw,uNight))*smoothstep(.9,2.4,le))*(e*mix(.96,1.24,pol)+vec3(1.,.95,.86)*key*ln)*mix(s.ao*s.ao,s.ao,far)+vec3(1.,.58,.15)*(mix(.004,.110,far)+.16*far*sq(saturate(dot(N,V))))*em*s.ao;      // far away it is a small spark that has to be seen from 60 m
  float gl = q.x*.8+q.y*.6-(fract(uTime*.42+vWPos.z*.021)*5.2-1.6); s.emissive += vec3(1.,.82,.46)*exp(-sq(gl*4.2))*ln*(.25+.95*pol)*mix(.8,1.5,far)*s.ao;      // a glint that wanders over the face, coin after coin down the row
  if (sl > 0.) { float wr = saturate(dot(N,uSunDir)*.6+.4), e1 = saturate(1.-dot(N,V)); s.emissive += c*vec3(1.,.90,.66)*(ln*.10+sl*(.030*wr+.16*wr*e1*e1*e1))*s.ao; }      // never less than saturated gold; the rim that looks at the sun burns
`;
export function coinMaterial(ctx) {
  return ctx.mats.make({ name: 'coin', uniforms: { uVel: ctx.mats.boat.uniforms.uVel, uCoinT: { value: new THREE.Vector4(...signUV('bt-koban')) } }, defines: { INST_VEL: 1, INST_DATA: 1 }, fragmentPars: PARS, surf: SURF });
}
