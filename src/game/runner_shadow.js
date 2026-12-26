// What he does to the roof under him, in one small draw call without a texture: a soft contact shadow, computed analytically from the same body capsules that occlude the limbs (runner_mat.js),
// and the warm light of the golden seams of his box, a pool behind his heels that pulses with them. Follows every pose.
import * as THREE from 'three';
export class ContactShadow {
  constructor(ctx, caps) {
    const g = new THREE.PlaneGeometry(3.2, 3.6); g.rotateX(-Math.PI / 2); this.feet = [0, 1, 2, 3].map(() => new THREE.Vector4());
    this.mat = new THREE.ShaderMaterial({ name: 'runner-contact', glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uCapA: caps.a, uCapB: caps.b, uFeet: { value: this.feet }, uY: { value: 0 }, uC: { value: new THREE.Vector3() }, uBox: caps.box, uLight: { value: new THREE.Vector3() } },
      vertexShader: 'out vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*(viewMatrix*w); }',
      fragmentShader: /* glsl */`in vec3 vW; out vec4 o;
        #define saturate1(x) clamp(x,0.,1.)
        uniform vec4 uCapA[10], uCapB[10], uFeet[4]; uniform float uY; uniform vec3 uC, uBox[4], uLight;
        float occ(vec3 p, vec4 a, vec4 b){ vec3 ba = b.xyz-a.xyz, d = a.xyz-p; float t = clamp(-dot(d,ba)/dot(ba,ba),0.,1.); d += ba*t; float r = mix(a.w,b.w,t), l2 = max(dot(d,d), r*r*.6), l = sqrt(l2); return clamp(d.y/l+.12,0.,1.)*min(r*r/l2,1.); }
        // a sole: sharp and dark where it stands, wide and pale while it is in the air
        float sole(vec3 p, vec4 a, vec4 b){ vec2 ba = b.xz-a.xz, d = p.xz-a.xz; d -= ba*clamp(dot(d,ba)/max(dot(ba,ba),1e-5),0.,1.); float h = max(min(a.y,b.y)-a.w-uY,0.), r = .075+.55*h; return .93*exp(-dot(d,d)/(r*r))/(1.+4.*h); }
        void main(){ vec3 e = normalize(vW-cameraPosition), p = vW+e*((vW.y-uY)/max(-e.y,.05)); float v = 1.;
          for (int i=1;i<10;i++) v *= 1.-.80*occ(p, uCapA[i], uCapB[i]);
          v *= (1.-sole(p, uFeet[0], uFeet[1]))*(1.-sole(p, uFeet[2], uFeet[3]));
          // the whole of him takes sky from the roof, also in the flight phase: a wide soft patch under hips and box, wider and paler the higher he is
          { float hh = max(uCapA[1].y-uY,.1), w = .20+.32*hh; vec2 dh = (p.xz-mix(uCapA[1].xz,uBox[0].xz,.35))/vec2(w,w*1.25); v *= 1.-.66*exp(-dot(dh,dh)*1.5)*(1.-smoothstep(.8,3.,hh)); }
          vec2 q = abs(vW.xz-uC.xz)/vec2(1.6,1.8); float f = (1.-smoothstep(.6,1.,max(q.x,q.y))); vec3 d = uBox[0]+uBox[3]*.13-p; float l2 = dot(d,d), l = sqrt(l2); vec3 dn = d/max(l,1e-3); float e1 = saturate1(dn.y)*(.30+.70*saturate1(-dot(dn,uBox[3])))/(l2+.10);      // the back of the box shines backwards and down
          o = vec4(uLight*e1*f*v, (1.-v)*f*.9); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'runner-contact'; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = -5; ctx.fxScene.add(this.mesh);
  }
  // ground: world height of the surface under him
  update(pos, ground, visible) { const m = this.mesh, h = pos.y - ground; m.visible = visible && h < 1.6 && h > -.2; if (!m.visible) return; const u = this.mat.uniforms; u.uY.value = ground; u.uC.value.copy(pos); m.position.set(pos.x, ground + .022, pos.z); m.updateMatrix(); m.updateMatrixWorld(true); }
}
