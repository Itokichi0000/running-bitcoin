// Stone, brick and glass of HODL AVENUE: the uber-surface plus the light that the sunlit side of the street throws back.
// The probes hold one average for the whole zone; a street canyon with one side in the sun is brighter than that, and brightest where a wall
// looks at the sunlit fronts. Three soft terms (all scale with the sun colour, so dusk and night presets follow by themselves):
//   uBounce.x warm light from the sunlit left fronts, on everything that faces them from the right      .y cool light from the bright clouds behind the runner
//   uBounce.z light coming up from the street                                                           .w wrap light around edges that nearly face the sun
import * as THREE from 'three';

// How open the sky is over a point of the avenue: 1 on the plaza side, less in the narrower part before the tunnel, 0 in every other zone.
// openFill: light of that wide bright sky (behind the runner and overhead) for things standing on the street, which the zone's single probe underrates.
export const OPEN_GLSL = /* glsl */`
  float aveOpen(vec3 p){ float S = mod(-p.z, uLoop); return smoothstep(352.,384.,S)*(1.-.8*smoothstep(545.,606.,S))*(1.-smoothstep(636.,668.,S)); }
  vec3 openFill(vec3 p, vec3 N){ float k = aveOpen(p); return k > 0. ? uSunColor/PI*vec3(.72,.98,1.30)*k*(.45+.35*max(N.z,0.)+.2*max(N.y,0.)) : vec3(0.); }`;

export function avenueMaterial(ctx) {
  return ctx.mats.make({ name: 'avenue', uniforms: { uBounce: { value: new THREE.Vector4(.20, .29, .08, .30) } },
    fragmentPars: 'uniform vec4 uBounce;' + OPEN_GLSL,
    surf: /* glsl */`
      int id = int(vMat.x+.5); float em = vMat.y/255.; em = em*em*60.;
      if (id < 40) { surfLib(s, id, vUv, 1.); s.albedo = min(s.albedo*vCol.rgb, .9);
        if (id == 3 || id == 5 || id == 8 || id == 9) { float l = luma(s.albedo); s.albedo = mix(s.albedo, l*vec3(1.05,1.,.93), (id == 3 ? .52 : .66)*smoothstep(-.07,-.01,(s.albedo.r-s.albedo.g)/max(l,.01))); }   // the honey of the library stone would turn mustard under this sun: cream and pale grey instead; greens stay
        if (id != 27) s.albedo.b *= 1.+.12*smoothstep(.3,.6,s.albedo.b/max(s.albedo.r,.01));   // stone and paint a little cooler: the sun is already very yellow
        s.rough = clamp(s.rough+(vMat.z-128.)/128., .04, 1.); s.emissive = vCol.rgb*em; }
      else { specialSurf(s, id, V, Ng, em); if (id == 40 || id == 50) s.emissive *= vMat.z/128.; if (id == 42) s.emissive *= 2.6; }   // windows: roughness byte = lamp level; shops glow against the shaded street
      vec3 sc = uSunColor/PI, N = s.N; float hi = smoothstep(-6., 16., vWPos.y), facing = max(-N.x, 0.), open = .06+.94*aveOpen(vWPos)+.24*smoothstep(650.,668.,mod(-vWPos.z,uLoop));
      vec3 B = sc*vec3(1.,.92,.80)*uBounce.x*facing*smoothstep(12.,24.,vWPos.x)*(.45+.55*hi)*open
             + sc*vec3(.60,.84,1.25)*uBounce.y*(.25+.75*max(N.z,0.))*(.6+.4*hi)*open
             + sc*vec3(1.,.90,.78)*uBounce.z*(.5-.5*N.y)*exp(-max(vWPos.y+4.,0.)*.07)
             + sc*uBounce.w*pow(saturate(dot(N,uSunDir)*.62+.45),2.)*hi;
      s.emissive += s.albedo*(1.-s.metal)*B*s.ao;` });
}
