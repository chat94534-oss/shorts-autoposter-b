// "Cinematic" post effect (Dec 2026): depth of field focused on the shot's subject, a little bloom on bright
// pixels (neon, auras, string lights), ACES tone mapping, a warm grade and a soft vignette.
// Cost matters (CPU SwiftShader on GitHub Actions), so the expensive gathers run at half resolution:
//   1. scene -> full-res HDR target with a depth texture
//   2. half-res pass: depth-aware disc blur (12 taps) and bloom (12 wide taps), side by side in one target
//   3. full-res composite: sharp or blurred by circle of confusion, + bloom, tone map, grade, vignette
import * as THREE from "three";

const vert = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const common = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform float near; uniform float far; uniform float focus; uniform float aperture; uniform float maxBlur;
uniform vec2 res;
float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; float z = d * 2.0 - 1.0; return (2.0 * near * far) / (far + near - z * (far - near)); }
float cocAt(float z){ return clamp(abs(z - focus) / max(z, 0.001) * aperture, 0.0, 1.0); }
`;
// half-res: left half of the target = blur, right half = bloom (one draw, one target)
const fragHalf = common + `
void main(){
  vec2 uv0 = vec2(fract(vUv.x * 2.0), vUv.y);
  const float GA = 2.39996323;
  if (vUv.x >= 0.5) {
    vec3 glow = vec3(0.0);
    for (int i = 0; i < 6; i++) {
      float a = float(i) * 1.0472 + 0.3;
      glow += max(texture2D(tColor, uv0 + vec2(cos(a), sin(a)) * 22.0 / res).rgb - 0.95, 0.0);
      glow += max(texture2D(tColor, uv0 + vec2(cos(a + 0.5), sin(a + 0.5)) * 9.0 / res).rgb - 0.95, 0.0);
    }
    gl_FragColor = vec4(glow / 12.0, 1.0);
    return;
  }
  float zc = viewZ(uv0);
  float rad = cocAt(zc) * maxBlur;
  vec3 acc = texture2D(tColor, uv0).rgb; float wsum = 1.0;
  for (int i = 1; i < 12; i++) {
    float fi = float(i);
    float r = sqrt(fi / 12.0);
    vec2 uv = uv0 + vec2(cos(fi * GA), sin(fi * GA)) * r * rad / res;
    float zs = viewZ(uv);
    // do not let a sharp foreground smear onto the background behind it
    float w = (zs >= zc - 0.5 || cocAt(zs) * maxBlur >= r * rad) ? 1.0 : 0.0;
    acc += texture2D(tColor, uv).rgb * w; wsum += w;
  }
  gl_FragColor = vec4(acc / wsum, 1.0);
}`;
const fragFinal = common + `
uniform sampler2D tHalf; uniform float vig; uniform vec3 tint; uniform float bloom;
void main(){
  float rad = cocAt(viewZ(vUv)) * maxBlur;
  vec3 sharp = texture2D(tColor, vUv).rgb;
  vec3 blur = texture2D(tHalf, vec2(vUv.x * 0.5, vUv.y)).rgb;
  vec3 col = mix(sharp, blur, smoothstep(0.8, 3.0, rad));
  col += texture2D(tHalf, vec2(0.5 + vUv.x * 0.5, vUv.y)).rgb * bloom;
  // ACES filmic tone map (Narkowicz fit), then a warm grade
  col = clamp((col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.0, 1.0);
  col = pow(col, vec3(1.0 / 2.2));
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, 1.12);
  col = col * tint + vec3(0.018, 0.010, 0.0) * (1.0 - l);
  vec2 q = vUv - 0.5; q.x *= 0.75;
  col *= 1.0 - vig * smoothstep(0.25, 0.85, length(q) * 1.25);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export class Post {
  rt: THREE.WebGLRenderTarget;
  half: THREE.WebGLRenderTarget;
  mHalf: THREE.ShaderMaterial; mFinal: THREE.ShaderMaterial;
  quad: THREE.Mesh;
  qs = new THREE.Scene();
  qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  constructor(w: number, h: number) {
    this.rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType });
    this.rt.depthTexture = new THREE.DepthTexture(w, h);
    // two half-res tiles side by side: [blur | bloom]
    this.half = new THREE.WebGLRenderTarget(w, Math.round(h / 2), { type: THREE.HalfFloatType, depthBuffer: false });
    const uni = () => ({
      tColor: { value: this.rt.texture }, tDepth: { value: this.rt.depthTexture },
      near: { value: 0.2 }, far: { value: 1500 }, focus: { value: 10 }, aperture: { value: 0.6 }, maxBlur: { value: 14 },
      res: { value: new THREE.Vector2(w, h) },
    });
    this.mHalf = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: fragHalf, depthTest: false, depthWrite: false, uniforms: uni() });
    this.mFinal = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: fragFinal, depthTest: false, depthWrite: false,
      uniforms: { ...uni(), tHalf: { value: this.half.texture }, vig: { value: 0.32 }, tint: { value: new THREE.Vector3(1.04, 1.0, 0.95) }, bloom: { value: 1.6 } } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mHalf);
    this.quad.frustumCulled = false;
    this.qs.add(this.quad);
  }
  render(gl: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, o: { focus: number; aperture: number; maxBlur?: number; tint?: [number, number, number]; vig?: number }) {
    for (const m of [this.mHalf, this.mFinal]) {
      const u = m.uniforms;
      u.near.value = cam.near; u.far.value = cam.far;
      u.focus.value = o.focus; u.aperture.value = o.aperture; u.maxBlur.value = o.maxBlur ?? 14;
    }
    if (o.tint) this.mFinal.uniforms.tint.value.set(...o.tint);
    this.mFinal.uniforms.vig.value = o.vig ?? 0.32;
    gl.setRenderTarget(this.rt);
    gl.render(scene, cam);
    this.quad.material = this.mHalf;
    gl.setRenderTarget(this.half);
    gl.render(this.qs, this.qc);
    this.quad.material = this.mFinal;
    gl.setRenderTarget(null);
    gl.render(this.qs, this.qc);
  }
}
