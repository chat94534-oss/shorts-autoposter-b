// Power VFX (Dec 2026): a flame aura that wraps a character (two scrolling-noise shells, additive), a glowing
// ring on the ground and sparks rising off the body. Deterministic: everything is driven by the frame number.
import * as THREE from "three";

const flameVert = `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const flameFrag = `precision highp float;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
uniform float time; uniform vec3 col; uniform vec3 core; uniform float seed; uniform float strength;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + seed) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++){ s += a * n(p); p *= 2.03; a *= 0.5; } return s; }
void main(){
  vec2 p = vec2(vUv.x * 8.0, vUv.y * 3.0 - time * 2.4);
  float fl = fbm(p + vec2(sin(p.y * 1.7 + time * 3.0) * 0.6, 0.0)) * 1.15;
  float tongue = fl - vUv.y * 0.95 + 0.25;              // flames thin out towards the top
  float a = smoothstep(0.12, 0.42, tongue);
  float rim = pow(1.0 - abs(dot(vN, vV)), 1.4);          // brighter at the silhouette, see-through in front
  a *= mix(0.35, 1.0, rim) * smoothstep(0.0, 0.08, vUv.y) * strength;
  vec3 c = mix(col, core, smoothstep(0.35, 0.8, tongue));
  gl_FragColor = vec4(c * a * 1.25, a);
}`;

const ringTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(0.45, "rgba(255,255,255,0.35)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); return t;
})();

export type Aura = { group: THREE.Group; color: string; update: (f: number) => void };

export const AURA_COLORS: Record<string, [string, string]> = {
  red: ["#ff2a1a", "#ffd27a"], purple: ["#9a3dff", "#ffb8ff"], blue: ["#1f8bff", "#c8f4ff"],
  gold: ["#ffb000", "#fff6c0"], green: ["#2bff6a", "#e0ffd0"], white: ["#8fa8d8", "#dfe8ff"], pink: ["#ff3d9a", "#ffd0ea"],
};

export const makeAura = (color: string): Aura => {
  const [c1, c2] = AURA_COLORS[color] ?? [color, "#ffffff"];
  const group = new THREE.Group();
  const shells: THREE.ShaderMaterial[] = [];
  [[2.3, 8.5, 0.0, 1.0], [1.75, 7.0, 3.7, 0.8]].forEach(([r, h, seed, st]) => {
    const m = new THREE.ShaderMaterial({
      vertexShader: flameVert, fragmentShader: flameFrag, transparent: true, depthWrite: false, side: seed === 0 ? THREE.DoubleSide : THREE.FrontSide,
      blending: THREE.AdditiveBlending,
      uniforms: { time: { value: 0 }, col: { value: new THREE.Color(c1) }, core: { value: new THREE.Color(c2) }, seed: { value: seed }, strength: { value: st } },
    });
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r, h, 28, 1, true), m);
    mesh.position.y = h / 2 - 0.2; mesh.renderOrder = 5;
    group.add(mesh); shells.push(m);
  });
  const ringMat = new THREE.MeshBasicMaterial({ map: ringTex, color: new THREE.Color(c1).multiplyScalar(1.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; group.add(ring);
  // sparks: small additive quads rising and fading
  const N = 40, sparkGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3); sparkGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const sparkMat = new THREE.PointsMaterial({ color: new THREE.Color(c2).multiplyScalar(2.5), size: 0.22, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: ringTex });
  const sparks = new THREE.Points(sparkGeo, sparkMat); group.add(sparks);
  const light = new THREE.PointLight(c1, 0, 14, 1.6); light.position.set(0, 3, 1.5); group.add(light);
  const update = (f: number) => {
    const t = f / 30;
    shells.forEach((m) => { m.uniforms.time.value = t; });
    ring.scale.setScalar(1 + 0.08 * Math.sin(t * 9));
    for (let i = 0; i < N; i++) {
      const life = ((t * 0.9 + i * 0.137) % 1), a = i * 2.399 + Math.floor(t * 0.9 + i * 0.137) * 1.3;
      const r = 1.2 + (i % 5) * 0.25;
      pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = life * 8.5; pos[i * 3 + 2] = Math.sin(a) * r;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    light.intensity = 9 + 2 * Math.sin(t * 13);
  };
  return { group, color, update };
};
