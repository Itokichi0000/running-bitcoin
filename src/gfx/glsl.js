// GLSL building blocks shared by materials and post passes.
export const GLSL_COMMON = /* glsl */`
#define PI 3.14159265359
#define saturate(x) clamp(x, 0.0, 1.0)
float sq(float x){ return x*x; }
float hash11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3 = fract(p3*.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec3 hash32(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3, p3.yxz+33.33); return fract((p3.xxy+p3.yzz)*p3.zyx); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x), f.y); }
float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x), mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x), mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
float luma(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
vec3 toLin(vec3 c){ return c*(c*(c*.305306011+.682171111)+.012522878); }
vec2 octEnc(vec3 n){ n /= (abs(n.x)+abs(n.y)+abs(n.z)); vec2 e = n.y>=0. ? n.xz : (1.-abs(n.zx))*vec2(n.x>=0.?1.:-1., n.z>=0.?1.:-1.); return e; }
vec3 octDec(vec2 e){ vec3 n = vec3(e.x, 1.-abs(e.x)-abs(e.y), e.y); if(n.y<0.) n.xz = (1.-abs(n.zx))*vec2(n.x>=0.?1.:-1., n.z>=0.?1.:-1.); return normalize(n); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
`;

// Environment probes: octahedral maps in a texture array. See gfx/probes.js.
export const ENV_LEVELS = 6;            // roughness levels (+1 irradiance layer)
export const GLSL_ENV = /* glsl */`
uniform highp sampler2DArray uEnvTex;
uniform highp sampler2D uZoneLUT;
uniform float uEnvInt, uLoop;
#define ENV_STRIDE 7.0
vec3 envLayer(vec3 d, float layer){
  float sz = float(textureSize(uEnvTex,0).x);
  vec2 uv = octEnc(d)*.5+.5; uv = (uv*(sz-2.)+1.)/sz;
  return textureLod(uEnvTex, vec3(uv, layer), 0.).rgb;
}
struct ZoneInfo { float a, b, t; float indoorW, indoorH, ambient, fog; };
ZoneInfo zoneAt(float worldZ){
  float S = mod(-worldZ, uLoop);
  int i = int(S/uLoop*float(textureSize(uZoneLUT,0).x));
  vec4 p = texelFetch(uZoneLUT, ivec2(i,0), 0), q = texelFetch(uZoneLUT, ivec2(i,1), 0);
  ZoneInfo z; z.a = p.x; z.b = p.y; z.t = smoothstep(p.z, p.w, S);
  z.indoorW = q.x; z.indoorH = q.y; z.ambient = q.z; z.fog = q.w; return z;
}
vec3 envSpec1(vec3 d, float rough, float probe){
  float l = 5.*pow(saturate(rough), .6667); float l0 = floor(l);
  vec3 a = envLayer(d, probe*ENV_STRIDE+l0);
  return l0 >= 5. ? a : mix(a, envLayer(d, probe*ENV_STRIDE+l0+1.), l-l0);
}
vec3 envSpec(vec3 d, float rough, ZoneInfo z){
  vec3 c = envSpec1(d, rough, z.a);
  if (z.t > .001 && z.b != z.a) c = mix(c, envSpec1(d, rough, z.b), z.t);
  return c*uEnvInt*z.ambient;
}
vec3 envDiff(vec3 n, ZoneInfo z){
  vec3 c = envLayer(n, z.a*ENV_STRIDE+6.);
  if (z.t > .001 && z.b != z.a) c = mix(c, envLayer(n, z.b*ENV_STRIDE+6.), z.t);
  return c*uEnvInt*z.ambient;            // = irradiance / PI
}
vec2 dfgApprox(float NoV, float rough){
  const vec4 c0 = vec4(-1.,-.0275,-.572,.022), c1 = vec4(1.,.0425,1.04,-.04);
  vec4 r = rough*c0+c1; float a004 = min(r.x*r.x, exp2(-9.28*NoV))*r.x+r.y;
  return vec2(-1.04,1.04)*a004+r.zw;
}
`;

// Cascaded sun shadows. 4 cascades in a 2x2 atlas.
export const GLSL_SHADOW = /* glsl */`
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShadowM[4];
uniform vec4 uShadowTexel;
uniform float uShadowOn, uFrame;
float shadowTap(vec3 q, int c){
  vec2 o = vec2(float(c&1), float(c>>1))*.5;
  return texture(uShadowMap, vec3(q.xy*.5+o, q.z));
}
int shadowCascade(vec3 wp, out vec3 q){
  for (int c=0;c<4;c++){ q = (uShadowM[c]*vec4(wp,1.)).xyz; if (all(greaterThan(q, vec3(.012,.012,.0))) && all(lessThan(q, vec3(.988,.988,1.)))) return c; }
  return -1;
}
// cheap single tap — volumetrics, particles
float shadow1(vec3 wp){ vec3 q; int c = shadowCascade(wp, q); return c<0 ? 1. : shadowTap(q, c); }
float sunShadow(vec3 wp, vec3 Ng, vec2 fragCoord){
  if (uShadowOn < .5) return 1.;
  vec3 q; int c = shadowCascade(wp, q); if (c < 0) return 1.;
  float texel = uShadowTexel[c];
  q = (uShadowM[c]*vec4(wp + Ng*(texel*1.6+.01), 1.)).xyz;
  float ang = ign(fragCoord + mod(uFrame,32.)*5.588238)*6.2831853;
  float rad = (c==0 ? .035 : c==1 ? .05 : .08)/max(texel, 1e-4)/float(textureSize(uShadowMap,0).x>>1);
  rad = max(rad, 1.1/float(textureSize(uShadowMap,0).x>>1));
  float s = 0.;
  for (int i=0;i<6;i++){ float r = sqrt((float(i)+.5)/6.)*rad; float a = ang + float(i)*2.39996; s += shadowTap(vec3(q.xy+vec2(cos(a),sin(a))*r, q.z), c); }
  return s/6.;
}
`;

// Baked panorama lookup (written by gfx/sky.js)
export const GLSL_SKY = /* glsl */`
uniform sampler2D uSkyTex;
vec3 skyColor(vec3 d){
  float el = asin(clamp(d.y,-1.,1.));
  float v = el >= 0. ? .06+.94*pow(el/1.5707963, .62) : .06*(1.+el/1.5707963*1.);
  float u = atan(d.x, -d.z)/6.2831853+.5;                // u=.5 looks down the track
  vec4 t = textureLod(uSkyTex, vec2(u, v), 0.);
  return t.rgb;
}
`;

// PBR shading used by every surface.
export const GLSL_SHADE = /* glsl */`
uniform vec3 uSunDir, uSunColor;
struct Surf {
  vec3 albedo; float metal; float rough; vec3 N; vec3 Ng; vec3 emissive;
  float ao;        // baked occlusion (affects ambient only)
  float f0;        // dielectric reflectance (default .04)
  float trans;     // translucency (leaves, cloth): fraction of sun transmitted
  vec3  transCol;
  float sheen;     // fabric rim
  float coat;      // clear coat 0..1
  float specOcc;   // extra multiplier on env specular (1 = none)
};
Surf surfInit(){ Surf s; s.albedo=vec3(.5); s.metal=0.; s.rough=.7; s.N=vec3(0,1,0); s.Ng=s.N; s.emissive=vec3(0); s.ao=1.; s.f0=.04; s.trans=0.; s.transCol=vec3(1); s.sheen=0.; s.coat=0.; s.specOcc=1.; return s; }
float D_GGX(float NoH, float a){ float a2=a*a; float d=(NoH*a2-NoH)*NoH+1.; return a2/(PI*d*d+1e-7); }
float V_Smith(float NoV, float NoL, float a){ float k=a*.5; return .25/((NoV*(1.-k)+k)*(NoL*(1.-k)+k)); }
vec3 F_Sch(vec3 f0, float u){ return f0+(max(vec3(0),1.-f0))*pow(1.-u,5.); }
// returns lit colour; ambRatio = share of ambient light (post AO is applied only to that share); refl = env-specular weight for SSR
vec3 shade(Surf s, vec3 wp, vec3 V, vec2 fragCoord, out float ambRatio, out float refl){
  ZoneInfo zi = zoneAt(wp.z);
  vec3 N = s.N; float NoV = max(dot(N,V), 1e-3);
  vec3 L = uSunDir; float NoLr = dot(N,L); float NoL = saturate(NoLr);
  float sun = 1.;
  if (zi.indoorW > 0. && abs(wp.x) < zi.indoorW && wp.y < zi.indoorH) sun = 0.;
  if (sun > 0. && (NoL > 0. || s.trans > 0.)) sun *= sunShadow(wp, s.Ng, fragCoord);
  vec3 F0 = mix(vec3(s.f0), s.albedo, s.metal);
  vec3 dif = s.albedo*(1.-s.metal);
  float a = max(s.rough*s.rough, .003);
  vec3 H = normalize(L+V); float NoH = saturate(dot(N,H)), VoH = saturate(dot(V,H));
  vec3 F = F_Sch(F0, VoH);
  vec3 spec = D_GGX(NoH, max(a,.012))*V_Smith(NoV, NoL, a)*F;
  vec3 direct = (dif/PI*(1.-F) + spec)*NoL*uSunColor*sun;
  if (s.trans > 0.) direct += s.transCol*s.trans*saturate(-NoLr*.8+.2)*uSunColor*sun/PI*(1.+3.*pow(saturate(dot(-V,L)),6.));
  if (s.coat > 0.) { float cs = D_GGX(NoH,.012)*V_Smith(NoV,NoL,.01)*(.04+.96*pow(1.-VoH,5.)); direct += cs*s.coat*NoL*uSunColor*sun; }
  // ambient
  vec3 irr = envDiff(N, zi);
  vec2 dfg = dfgApprox(NoV, s.rough);
  vec3 Fa = F0*dfg.x+dfg.y;
  vec3 R = reflect(-V, N); R = normalize(mix(R, N, sq(s.rough)*.6));
  float so = s.specOcc*saturate(pow(NoV+s.ao, exp2(-16.*s.rough-1.))-1.+s.ao);
  vec3 es = envSpec(R, s.rough, zi);
  vec3 amb = dif*irr*s.ao*(1.-Fa) + es*Fa*so;
  if (s.sheen > 0.) { float sh = pow(1.-NoV, 3.)*s.sheen; amb += irr*sh*s.albedo*1.5*s.ao; direct += s.albedo*sh*uSunColor*sun*saturate(NoLr*.5+.5)*.25; }
  float coatF = 0.;
  if (s.coat > 0.) { coatF = (.04+.96*pow(1.-NoV,5.))*s.coat; vec3 Rc = reflect(-V, s.Ng); amb = amb*(1.-coatF)+envSpec(Rc,.04,zi)*coatF*s.ao; direct *= 1.-coatF; }
  vec3 c = direct+amb+s.emissive;
  ambRatio = saturate(luma(amb)/(luma(c)+1e-4));
  refl = saturate(luma(Fa)*so + coatF);
  return c;
}
`;
