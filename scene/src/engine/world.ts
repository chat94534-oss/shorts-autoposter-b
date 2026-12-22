// The town: several sets built side by side (far apart, hidden from each other by fog). A plan picks a set per
// shot; the cast and the crowd are moved into whichever set is active. Painted-toon look (two-tone shading,
// black ink, saturated sky) adapted from playlikemen/roblox-reels-skill (MIT).
import * as THREE from "three";
import { box, toon, sign, canvasTex, ink, rng, INK } from "./kit";
import { Char, Look } from "./chars";
import { makeProp } from "./props";

export const SKY_TOP = "#3e7fd2", SKY_HOR = "#b8d0ec";
export const NIGHT_TOP = "#0c1430", NIGHT_HOR = "#2a3460";

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(SKY_TOP) }, hor: { value: new THREE.Color(SKY_HOR) } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
  fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.02,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(h,0.8)),1.0); }",
});

const tileTex = (a: string, b: string, n = 8, rep = 30, round = 12) => {
  const t = canvasTex(512, 512, (g) => {
    g.fillStyle = b; g.fillRect(0, 0, 512, 512);
    const r = rng(7), s = 512 / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const c = new THREE.Color(a); c.offsetHSL(0, 0, (r() - 0.5) * 0.05);
      g.fillStyle = "#" + c.getHexString();
      g.beginPath(); g.roundRect(x * s + (y % 2) * s * 0.5 * (round ? 1 : 0) + 4, y * s + 4, s - 8, s - 8, round); g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  return t;
};
const texMat = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.65 });

type B = { x: number; z: number; w: number; h: number; d: number; wall: string; roof: string; face: number };
const building = (root: THREE.Object3D, b: B, signText?: [string, string, string]) => {
  const g = new THREE.Group();
  g.position.set(b.x, 0, b.z); g.rotation.y = b.face; root.add(g);
  box(g, b.w, b.h, b.d, b.wall, 0, b.h / 2, 0, 0.06);
  box(g, b.w + 0.3, 0.5, b.d + 0.3, "#e9e0cc", 0, b.h + 0.25, 0, 0.05);
  box(g, b.w + 0.2, 0.7, b.d + 0.2, "#8d8273", 0, 0.35, 0, 0.05);
  const rd = b.d + 0.6, rise = b.d * 0.32, rw = b.w + 0.6;
  const sh = new THREE.Shape(); sh.moveTo(-rd / 2, 0); sh.lineTo(rd / 2, 0); sh.lineTo(0, rise); sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: rw, bevelEnabled: false }); rg.center();
  const roof = new THREE.Mesh(rg, toon(b.roof));
  roof.rotation.y = Math.PI / 2; roof.position.set(0, b.h + 0.5 + rise / 2, 0); roof.castShadow = true;
  ink(roof, rd, rise, rw, 0.06); g.add(roof);
  const zf = b.d / 2 + 0.05;
  for (let row = 0; row < 2; row++) for (let i = 0; i < 3; i++) {
    const x = (i - 1) * (b.w / 3.2), y = b.h * (0.55 + row * 0.25);
    box(g, 1.6, 2.0, 0.2, "#efe6d2", x, y, zf, 0.04);
    box(g, 1.2, 1.6, 0.12, toon("#ffcf7a", 0.35), x, y, zf + 0.08, false);
  }
  box(g, 2.2, 3.4, 0.3, "#6b3f2a", 0, 2.4, zf, 0.05);
  if (signText) sign(g, signText[0], signText[1], signText[2], Math.min(b.w - 1.5, 8), 1.8, 0, b.h * 0.36 + 1.6, zf + 0.15);
  return g;
};
const tree = (root: THREE.Object3D, x: number, z: number, s = 1) => {
  box(root, 0.8 * s, 3 * s, 0.8 * s, "#7a5233", x, 1.5 * s, z, 0.05);
  box(root, 3.4 * s, 2.4 * s, 3.4 * s, "#5f9e3d", x, 3.8 * s, z, 0.06);
  box(root, 2.2 * s, 1.6 * s, 2.2 * s, "#6fb048", x, 5.6 * s, z, 0.06);
};
const lamp = (root: THREE.Object3D, x: number, z: number) => {
  box(root, 0.3, 6, 0.3, "#2f3540", x, 3, z, 0.04);
  box(root, 0.9, 1, 0.9, toon("#ffd98a", 0.6), x, 6.4, z, 0.05);
};
const bench = (root: THREE.Object3D, x: number, z: number, ry: number) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
  box(g, 3.2, 0.25, 1, "#a8743f", 0, 1, 0, 0.04); box(g, 3.2, 0.8, 0.2, "#a8743f", 0, 1.6, -0.45, 0.04);
  box(g, 0.25, 1, 0.9, "#2f3540", -1.3, 0.5, 0, 0.03); box(g, 0.25, 1, 0.9, "#2f3540", 1.3, 0.5, 0, 0.03);
};
const cloud = (root: THREE.Object3D, x: number, y: number, z: number, s: number) => {
  const m = toon("#ffffff", 0.35);
  const parts: [number, number, number, number, number, number][] = [[0, 0, 0, 6, 2.2, 3.4], [-2.6, -0.4, 0.3, 3.6, 1.6, 3], [2.8, -0.3, -0.2, 4, 1.8, 3.2], [0.6, 1.2, 0, 3.4, 1.4, 2.6]];
  for (const [dx, dy, dz, w, h, d] of parts) { const b = box(root, w * s, h * s, d * s, m, x + dx * s, y + dy * s, z + dz * s, false); b.castShadow = false; b.receiveShadow = false; }
};
/** distant hills, a far skyline and clouds so no outdoor angle looks at an empty sky */
const backdrop = (root: THREE.Object3D, seed: number, skyline = true) => {
  const r = rng(seed);
  const hillCols = ["#6fae4a", "#5f9e3d", "#7fbf55", "#689f45"];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + r() * 0.2, rad = 120 + r() * 50, w = 50 + r() * 40, h = 14 + r() * 22;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(hillCols[i % 4]));
    hill.scale.set(w / 2, h, w / 2.6); hill.position.set(Math.cos(a) * rad, -1, Math.sin(a) * rad); hill.castShadow = false; root.add(hill);
  }
  if (skyline) {
    const cols = ["#e7c9a0", "#d9a98a", "#efe0bd", "#c7b48f", "#9fb8c9", "#e6b8b8", "#b8b0d8"];
    for (let i = 0; i < 26; i++) {
      const a = Math.PI * (1.05 + (i / 25) * 0.9) + r() * 0.03, rad = 78 + r() * 20, h = 10 + r() * 18, w = 8 + r() * 6;
      const b = box(root, w, h, 8, cols[i % 7], Math.cos(a) * rad, h / 2, Math.sin(a) * rad, 0.08); b.rotation.y = -a + Math.PI / 2; b.castShadow = false;
      box(root, w * 0.9, 1.2, 6, ["#9c4a3a", "#566a8c", "#7a5a3c"][i % 3], Math.cos(a) * rad, h + 0.6, Math.sin(a) * rad, false).rotation.y = -a + Math.PI / 2;
    }
  }
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, rad = 25 + r() * 110;
    cloud(root, Math.cos(a) * rad, 30 + r() * 28, Math.sin(a) * rad - 10, 1.4 + r() * 1.6);
  }
};
const room = (g: THREE.Object3D, w: number, d: number, h: number, wall: string, floor: THREE.Material, trim = "#ffffff") => {
  // A closed room: the back wall stays at z = -d/2 (spots depend on it); the room runs 14 units past z = +d/2 so
  // every camera position sits inside it, and a ceiling closes the top so upward shots never show empty sky.
  h = Math.max(h, 15); const front = d / 2 + 14, len = front + d / 2, mid = (front - d / 2) / 2;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, len), floor); fl.rotation.x = -Math.PI / 2; fl.position.z = mid; fl.receiveShadow = true; g.add(fl);
  box(g, w, h, 0.6, wall, 0, h / 2, -d / 2, false);
  box(g, 0.6, h, len, wall, -w / 2, h / 2, mid, false);
  box(g, 0.6, h, len, wall, w / 2, h / 2, mid, false);
  box(g, w, h, 0.6, wall, 0, h / 2, front, false);
  const ceil = box(g, w + 1, 0.6, len + 1, "#f7f2e8", 0, h + 0.3, mid, false); ceil.castShadow = false;
  box(g, w, 0.5, 0.7, trim, 0, 0.25, -d / 2 + 0.1, false);
  box(g, 0.7, 0.5, len, trim, -w / 2 + 0.1, 0.25, mid, false); box(g, 0.7, 0.5, len, trim, w / 2 - 0.1, 0.25, mid, false);
  box(g, w, 0.6, 0.7, trim, 0, h - 0.3, -d / 2 + 0.1, false);
  for (const z of [-d / 4, d / 4, d / 2 + 6]) for (const x of [-w / 4, w / 4]) { const l = box(g, 2.4, 0.3, 2.4, toon("#fff6d8", 0.7), x, h - 0.2, z, 0.03); l.castShadow = false; }
  // decorate the side and front walls so no angle lands on a bare wall
  const art = ["#e0304a", "#3d8fd6", "#5fae5a", "#f2c230", "#ff8fc0", "#7a5cff"];
  let k = 0;
  for (const sx of [-1, 1]) for (const z of [-d / 4, d / 4 - 2, d / 2 + 5]) {
    const x = sx * (w / 2 - 0.4);
    box(g, 0.2, 3.4, 4.2, "#6b4a2b", x, 6.5, z, 0.04);
    box(g, 0.25, 2.8, 3.6, art[k++ % 6], x, 6.5, z, false);
    box(g, 0.25, 1.2, 1.2, "#fff6d8", x, 6.9, z - 0.6, false);
  }
  for (const x of [-w / 4, w / 4]) { box(g, 5, 4.5, 0.3, "#ffffff", x, 7, front - 0.4, 0.04); box(g, 4.2, 3.7, 0.3, "#9fd3f0", x, 7, front - 0.5, false); }
  box(g, 0.2, 0.2, len, trim, -w / 2 + 0.4, 4, mid, false); box(g, 0.2, 0.2, len, trim, w / 2 - 0.4, 4, mid, false);
  return fl;
};
const boardCache = new Map<string, THREE.Texture>();
export const boardTex = (text: string) => {
  if (boardCache.has(text)) return boardCache.get(text)!;
  const t = canvasTex(1024, 512, (g) => {
    g.fillStyle = "#2e4a3a"; g.fillRect(0, 0, 1024, 512);
    g.strokeStyle = "#a8743f"; g.lineWidth = 30; g.strokeRect(15, 15, 994, 482);
    g.fillStyle = "#f5f1e6"; g.textAlign = "center"; g.textBaseline = "middle";
    const words = text.toUpperCase().split(/\s+/); const lines: string[] = []; let cur = "";
    let size = 92; g.font = `900 ${size}px "Lilita One", "DejaVu Sans", sans-serif`;
    for (const w of words) { const n = cur ? cur + " " + w : w; if (g.measureText(n).width > 900 && cur) { lines.push(cur); cur = w; } else cur = n; }
    if (cur) lines.push(cur);
    if (lines.length > 3) { size = 64; g.font = `900 ${size}px "Lilita One", "DejaVu Sans", sans-serif`; }
    lines.slice(0, 4).forEach((l, i) => g.fillText(l, 512, 256 + (i - (Math.min(4, lines.length) - 1) / 2) * size * 1.1));
  });
  boardCache.set(text, t);
  return t;
};

export type Mood = { top: string; hor: string; fog: [number, number]; hemi: [string, string, number]; sun: [string, number] };
export type SetDef = {
  name: string; root: THREE.Group; ox: number; interior: boolean;
  spots: Record<string, [number, number]>;
  wide: { p: [number, number, number]; l: [number, number, number] };
  floor: THREE.Mesh; floorMat: THREE.Material;
  board?: THREE.Mesh; crowdRing: [number, number][];
  mood: Mood;
  /** colour grade multiplier for the post pass (cinematic look, Dec 2026) */
  grade?: [number, number, number];
  /** how deep characters stand in water/snow by default, and spots that lift them (a boat deck) */
  sink?: number; lifts?: Record<string, number>;
  flood: THREE.Mesh;
};

// Final Seconds cast: a recurring hero ("you") in a rust survival jacket and teal beanie, plus helpers.
export const CAST_LOOKS: Record<string, Look> = {
  you: { skin: "#f0c09a", shirt: "#e9e2d0", jacket: "#c4451f", lapel: "#8a2e14", pants: "#3a3f2c", hair: "#2a1a10", hairStyle: "messy", headwear: "beanie", headColor: "#1f6f78", shoes: "#5a3a22", belt: "#2a2018", iris: "#7a4a22" },
  buddy: { skin: "#f6d2b0", shirt: "#6a7f3a", collar: "#556a2c", pants: "#2f3440", hair: "#b8742f", hairStyle: "swoop", headwear: "cap", headColor: "#d9b25a", iris: "#2f7a4a", shoes: "#c0392b" },
  ranger: { skin: "#b57a52", shirt: "#d9c49a", jacket: "#6b5a35", pants: "#3a3a2a", hair: "#151515", hairStyle: "short", headwear: "tophat", headColor: "#7a6a40", belt: "#2a2018", blush: false },
  diver: { skin: "#e8b48f", shirt: "#1b2a3a", pants: "#1b2a3a", hair: "#3b2a20", hairStyle: "short", glasses: true, shoes: "#f2c230", stripe: "#f2c230", iris: "#3a6a8a" },
  pilot: { skin: "#9a6342", shirt: "#e9eef2", jacket: "#2b3550", lapel: "#d9b25a", pants: "#2b3550", hair: "#151515", hairStyle: "bald", tie: "#2b3550", headwear: "cap", headColor: "#2b3550", blush: false },
  medic: { skin: "#f6d0b4", shirt: "#e9f2f2", collar: "#3d6f8c", pants: "#3d6f8c", hair: "#6b4a2b", hairStyle: "bun", apron: "#d23a3a", iris: "#4a6a8a" },
  local: { skin: "#a8724c", shirt: "#d9c49a", jacket: "#5a4a3a", pants: "#5a4a3a", hair: "#d8d8d8", hairStyle: "short", beard: "#d8d8d8", blush: false },
};

const pine = (root: THREE.Object3D, x: number, z: number, s = 1, col = "#2f5a3a", snow = false) => {
  box(root, 0.7 * s, 2.4 * s, 0.7 * s, "#5a3a22", x, 1.2 * s, z, 0.04);
  for (let i = 0; i < 3; i++) {
    const w = (3.6 - i * 1.0) * s, y = (2.6 + i * 1.6) * s;
    box(root, w, 1.5 * s, w, col, x, y, z, 0.05);
    if (snow) box(root, w * 0.8, 0.3 * s, w * 0.8, "#f4f8fb", x, y + 0.85 * s, z, false);
  }
};
const rock = (root: THREE.Object3D, x: number, z: number, s: number, col = "#7a736c") => {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), toon(col)); m.position.set(x, s * 0.55, z); m.rotation.set(x * 0.3, z * 0.7, 0.2);
  m.castShadow = true; m.receiveShadow = true; ink(m, s * 2, s * 2, s * 2, 0.06); root.add(m); return m;
};
const mound = (root: THREE.Object3D, x: number, z: number, w: number, h: number, d: number, col: string) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(col));
  m.scale.set(w / 2, h, d / 2); m.position.set(x, -0.2, z); m.receiveShadow = true; m.castShadow = false; root.add(m); return m;
};
const waterMat = () => new THREE.MeshStandardMaterial({ color: "#2a6f8f", emissive: new THREE.Color("#0e3a52"), emissiveIntensity: 0.45, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.92 });
const flat = (root: THREE.Object3D, w: number, d: number, mat: THREE.Material, x = 0, y = 0.02, z = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; root.add(m); return m;
};
const screenCache = new Map<string, THREE.Texture>();
/** the studio screen: black with a red frame and white block text */
export const screenTex = (text: string) => {
  if (screenCache.has(text)) return screenCache.get(text)!;
  const t = canvasTex(1024, 576, (g) => {
    g.fillStyle = "#0d0b0e"; g.fillRect(0, 0, 1024, 576);
    g.strokeStyle = "#e0302a"; g.lineWidth = 22; g.strokeRect(11, 11, 1002, 554);
    g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle";
    const words = text.toUpperCase().split(/\s+/); const lines: string[] = []; let cur = "";
    let size = 110; g.font = `${size}px "Anton", "DejaVu Sans", sans-serif`;
    for (const w of words) { const n = cur ? cur + " " + w : w; if (g.measureText(n).width > 920 && cur) { lines.push(cur); cur = w; } else cur = n; }
    if (cur) lines.push(cur);
    if (lines.length > 3) { size = 76; g.font = `${size}px "Anton", "DejaVu Sans", sans-serif`; }
    lines.slice(0, 4).forEach((l, i) => g.fillText(l, 512, 288 + (i - (Math.min(4, lines.length) - 1) / 2) * size * 1.12));
  });
  screenCache.set(text, t);
  return t;
};

export class World {
  root = new THREE.Group();
  sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; rim: THREE.DirectionalLight;
  sky: THREE.Mesh;
  sets: Record<string, SetDef> = {};
  cast: Record<string, Char> = {};
  crowd: Char[] = [];
  lavaMat = new THREE.MeshStandardMaterial({ color: "#ff5a1f", emissive: new THREE.Color("#ff3a00"), emissiveIntensity: 1.2, roughness: 0.5 });
  setProps: THREE.Group[] = [];
  fogColor = new THREE.Color(SKY_HOR);
  constructor() {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat); this.sky.renderOrder = -10; R.add(this.sky);
    this.hemi = new THREE.HemisphereLight("#dfeeff", "#b49f80", 1.15); R.add(this.hemi);
    // back/rim light: separates the cast from the background (cinematic look)
    this.rim = new THREE.DirectionalLight("#ffd6a8", 1.4); R.add(this.rim); R.add(this.rim.target);
    this.sun = new THREE.DirectionalLight("#fff3dc", 2.4);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.radius = 4;
    const sc = this.sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 50; sc.bottom = -40; sc.near = 1; sc.far = 220;
    this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.04;
    R.add(this.sun); R.add(this.sun.target);
    const builders: [string, (g: THREE.Group) => any][] = [
      ["ocean", (g) => this.ocean(g)], ["forest", (g) => this.forest(g)], ["mountain", (g) => this.mountain(g)],
      ["desert", (g) => this.desert(g)], ["city", (g) => this.city(g)], ["room", (g) => this.room(g)],
      ["cave", (g) => this.cave(g)], ["lake", (g) => this.lake(g)], ["jungle", (g) => this.jungle(g)], ["studio", (g) => this.studio(g)],
    ];
    builders.forEach(([name, fn], i) => {
      const g = new THREE.Group(); const ox = i * 420; g.position.x = ox; R.add(g);
      const flood = flat(g, 260, 260, waterMat(), 0, -1, 0); flood.visible = false;
      this.sets[name] = { name, root: g, ox, flood, ...fn(g) };
    });
    for (const [id, look] of Object.entries(CAST_LOOKS)) { const c = new Char(look); this.cast[id] = c; R.add(c.root); }
    const r = rng(42);
    const shirts = ["#7a8590", "#8c6f5a", "#5f7a66", "#8a7f62", "#6f6280", "#9a7f55", "#5f7080", "#8c7062", "#8c5f6a", "#56808c"];
    const skins = ["#f1c6a6", "#d9a07c", "#8d5a3b", "#e8b48f", "#b57a52", "#f0d0b0"];
    const styles: Look["hairStyle"][] = ["short", "pony", "long", "bun", "messy", "short"];
    const heads: Look["headwear"][] = ["none", "cap", "none", "beanie", "none", "none", "none"];
    for (let i = 0; i < 14; i++) {
      const c = new Char({ skin: skins[i % 6], shirt: shirts[i % 10], pants: ["#3d4352", "#4a3f35", "#2f3a56", "#3a3f2c"][i % 4], hair: ["#3b2a20", "#151515", "#7a4a2a", "#c9a35a"][i % 4], hairStyle: styles[i % 6], headwear: heads[i % 7], headColor: ["#4a5a6a", "#7a4a3a", "#4a6a4a"][i % 3] });
      c.root.userData.seed = r() * 100; this.crowd.push(c); R.add(c.root);
    }
  }
  private ground(g: THREE.Group, mat: THREE.Material) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), mat); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; g.add(m);
    return m;
  }
  private ring(cx: number, cz: number, r: number, n: number, a0 = 200, a1 = 340): [number, number][] {
    const out: [number, number][] = [];
    for (let i = 0; i < n; i++) { const a = ((a0 + (a1 - a0) * (i / Math.max(1, n - 1))) * Math.PI) / 180; const rr = r + (i % 2) * 1.6; out.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]); }
    return out;
  }
  ocean(g: THREE.Group) {
    const floorMat = waterMat(); const floor = this.ground(g, floorMat);
    const r = rng(5);
    for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 200, z = -r() * 160 + 20; const w = box(g, 2 + r() * 4, 0.12, 0.5, "#dceaf0", x, 0.1, z, false); w.castShadow = false; }
    for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2, rad = 30 + r() * 120; const s = box(g, 6 + r() * 8, 1.2 + r(), 4, "#24607c", Math.cos(a) * rad, 0.3, Math.sin(a) * rad - 30, false); s.rotation.y = r() * 3; s.castShadow = false; }
    // the boat
    const b = new THREE.Group(); b.position.set(7, 0, -3); b.rotation.y = -0.3; g.add(b);
    box(b, 8, 1.6, 3.4, "#e9e2d0", 0, 0.6, 0, 0.06); box(b, 8.2, 0.3, 3.6, "#c4451f", 0, 1.5, 0, 0.05); box(b, 2.6, 2.2, 2.4, "#f4f1ea", -1.6, 2.6, 0, 0.05); box(b, 2.2, 0.8, 2.5, "#9fd3f0", -1.6, 3.0, 0, false);
    // a far island
    mound(g, -60, -150, 70, 18, 30, "#3f5a3a"); mound(g, 80, -170, 50, 12, 24, "#4a5f45");
    for (let i = 0; i < 18; i++) { const a = r() * Math.PI * 2, rad = 40 + r() * 100; cloud(g, Math.cos(a) * rad, 26 + r() * 20, Math.sin(a) * rad - 30, 1.6 + r() * 1.4); }
    return { interior: false, floor, floorMat, sink: 0.62, lifts: { boat: 1.2 },
      spots: { c: [0, 0], l: [-2.4, 0], r: [2.4, 0], boat: [6.2, -2.4], far: [0, -26], fin: [-16, -12], deep: [0, -6] } as Record<string, [number, number]>,
      wide: { p: [0, 7, 22], l: [0, 2, -6] } as SetDef["wide"], crowdRing: this.ring(0, -4, 10, 8),
      mood: { top: "#2b3a4e", hor: "#8d9caa", fog: [50, 260], hemi: ["#c8d6e6", "#2a4a5a", 1.0], sun: ["#e6eef6", 1.6] } as Mood };
  }
  forest(g: THREE.Group) {
    const floorMat = toon("#6a8040"); const floor = this.ground(g, floorMat);
    // the ridge behind, a gully and a creek
    mound(g, 0, -34, 140, 16, 26, "#5a7038");
    flat(g, 6, 90, toon("#3a3022"), -10, 0.03, 20).rotation.z = 0.25;
    flat(g, 3.2, 70, waterMat(), -6, 0.05, -8).rotation.z = 1.2;
    const r = rng(9);
    for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 110, z = -r() * 70 + 18; if (Math.abs(x) < 7 && z > -10) continue; pine(g, x, z, 0.9 + r() * 0.7, ["#2f5a3a", "#355f3c", "#2a4f34"][i % 3]); }
    for (let i = 0; i < 8; i++) rock(g, (r() - 0.5) * 50, -r() * 30, 0.6 + r() * 0.8);
    backdrop(g, 19, false);
    return { interior: false, floor, floorMat,
      spots: { c: [0, 0], l: [-2.4, 0], r: [2.4, 0], ridge: [0, -18], gully: [-9, 6], clearing: [8, -4], creek: [-6, -7], far_l: [-12, -2], far_r: [12, -2] } as Record<string, [number, number]>,
      wide: { p: [0, 8, 22], l: [0, 4, -8] } as SetDef["wide"], crowdRing: this.ring(0, -2, 10, 12),
      mood: { top: "#4a3a5a", hor: "#e8a070", fog: [40, 230], hemi: ["#ffd9b0", "#4a3a2a", 1.0], sun: ["#ffb070", 2.0] } as Mood };
  }
  mountain(g: THREE.Group) {
    const floorMat = toon("#eef3f8"); const floor = this.ground(g, floorMat);
    const r = rng(13);
    for (let i = 0; i < 9; i++) {
      const x = -120 + i * 30 + r() * 10, h = 40 + r() * 50;
      const m = new THREE.Mesh(new THREE.ConeGeometry(26 + r() * 10, h, 5), toon(i % 2 ? "#dfe8f0" : "#c9d6e2")); m.position.set(x, h / 2 - 1, -90 - r() * 30); m.castShadow = false; g.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(9, h * 0.33, 5), toon("#ffffff")); cap.position.set(x, h - h * 0.165 - 1, -90 - r() * 30 + 0); cap.castShadow = false; void cap;
    }
    mound(g, 0, -40, 120, 22, 40, "#e4ecf4");
    flat(g, 2.2, 16, toon("#24384f"), -9, 0.04, -6).rotation.z = 0.9; // crevasse
    for (let i = 0; i < 18; i++) { const x = (r() - 0.5) * 100, z = -r() * 50 + 10; if (Math.abs(x) < 8 && z > -12) continue; pine(g, x, z, 0.9 + r() * 0.5, "#2f4f3f", true); }
    rock(g, 8, -6, 1.6, "#6a6a72"); rock(g, -15, 4, 1.2, "#6a6a72");
    const cab = new THREE.Group(); cab.position.set(16, 0, -14); g.add(cab);
    box(cab, 7, 4.5, 6, "#7a4f30", 0, 2.25, 0, 0.05); box(cab, 7.6, 0.8, 6.6, "#f4f8fb", 0, 4.9, 0, 0.05); box(cab, 1.6, 2.6, 0.2, "#3a2414", 0, 1.3, 3.05, false); box(cab, 1.4, 1.2, 0.15, toon("#ffcf7a", 0.6), 2.2, 2.8, 3.05, false);
    return { interior: false, floor, floorMat, sink: 0.08,
      spots: { c: [0, 0], l: [-2.4, 0], r: [2.4, 0], peak: [0, -22], crevasse: [-8, -4], rock: [6, -4], tree: [-12, -8], cabin: [16, -9], far_l: [-12, -2], far_r: [12, -2] } as Record<string, [number, number]>,
      wide: { p: [0, 8, 22], l: [0, 5, -10] } as SetDef["wide"], crowdRing: this.ring(0, -2, 10, 10),
      mood: { top: "#4a72a8", hor: "#e2eaf2", fog: [50, 260], hemi: ["#ffffff", "#9ab0c8", 1.25], sun: ["#ffffff", 2.0] } as Mood };
  }
  desert(g: THREE.Group) {
    const floorMat = toon("#e0b878"); const floor = this.ground(g, floorMat);
    const r = rng(17);
    for (let i = 0; i < 16; i++) { const a = r() * Math.PI * 2, rad = 25 + r() * 90; mound(g, Math.cos(a) * rad, Math.sin(a) * rad - 20, 30 + r() * 30, 4 + r() * 7, 14 + r() * 10, i % 2 ? "#e8c288" : "#d9a866"); }
    mound(g, -14, -14, 26, 6, 12, "#e8c288");
    // the rock arch giving shade
    box(g, 3, 8, 4, "#b0603a", 8, 4, -9, 0.06); box(g, 3, 8, 4, "#b0603a", 16, 4, -9, 0.06); box(g, 12, 3, 5, "#a0553a", 12, 9, -9, 0.06);
    flat(g, 10, 6, new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.18 }), 12, 0.04, -6);
    for (let i = 0; i < 7; i++) rock(g, (r() - 0.5) * 70, -r() * 40, 0.5 + r() * 1.4, "#a0553a");
    for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * 60, z = -10 - r() * 30; box(g, 0.9, 4, 0.9, "#4f7a3a", x, 2, z, 0.05); box(g, 0.7, 1.8, 0.7, "#4f7a3a", x + 1, 2.6, z, 0.05); }
    box(g, 0.5, 5, 0.5, "#6a4a30", -6, 2.5, -14, 0.04).rotation.z = 0.1; box(g, 3, 0.4, 0.4, "#6a4a30", -5.4, 4.5, -14, 0.03).rotation.z = 0.5;
    return { interior: false, floor, floorMat,
      spots: { c: [0, 0], l: [-2.4, 0], r: [2.4, 0], dune: [-12, -8], rock: [8, -5], shade: [12, -6], far_l: [-12, -2], far_r: [12, -2] } as Record<string, [number, number]>,
      wide: { p: [0, 8, 22], l: [0, 3, -8] } as SetDef["wide"], crowdRing: this.ring(0, -2, 10, 10),
      mood: { top: "#3a7cc0", hor: "#f6dca8", fog: [60, 300], hemi: ["#fff4dc", "#c08a50", 1.2], sun: ["#fff0d0", 2.8] } as Mood };
  }
  city(g: THREE.Group) {
    const floorMat = toon("#5a5d66"); const floor = this.ground(g, floorMat);
    box(g, 200, 0.05, 10, "#3a3d44", 0, 0.03, 6, false).receiveShadow = true;
    for (let i = -10; i < 10; i++) box(g, 3, 0.06, 0.4, "#e8d27a", i * 8, 0.06, 6, false);
    box(g, 200, 0.3, 5, "#a8a59c", 0, 0.15, -1, false);
    const cols = ["#8a8f99", "#a8a090", "#6f7a8a", "#b0a08a", "#7a8090", "#9a8a7a"], roofs = ["#3a3d44", "#4a4040", "#2f3540"];
    for (let i = -4; i <= 4; i++) building(g, { x: i * 13, z: -11, w: 11, h: 22 + ((i * 7) % 5) * 5, d: 10, wall: cols[(i + 4) % 6], roof: roofs[(i + 4) % 3], face: 0 });
    for (let i = -4; i <= 4; i++) building(g, { x: i * 13, z: 24, w: 11, h: 20 + ((i * 3) % 4) * 6, d: 10, wall: cols[(i + 6) % 6], roof: roofs[i & 1], face: Math.PI });
    for (let i = 0; i < 18; i++) { const x = -90 + i * 11; box(g, 8, 40 + (i % 5) * 9, 8, "#4a5060", x, 20 + (i % 5) * 4.5, -60, false).castShadow = false; }
    // a cafe table, a parked car, lamp posts
    box(g, 2.6, 0.2, 2.6, "#d9d4c8", -6, 2.4, -2.6, 0.04); box(g, 0.3, 2.4, 0.3, "#2f3540", -6, 1.2, -2.6, false);
    const car = new THREE.Group(); car.position.set(9, 0, 7); g.add(car);
    box(car, 6, 1.4, 3, "#2a5a8a", 0, 1.1, 0, 0.05); box(car, 3.4, 1.2, 2.8, "#2a5a8a", -0.3, 2.3, 0, 0.05); box(car, 3.2, 0.9, 2.9, "#9fd3f0", -0.3, 2.35, 0, false);
    [[-2, 1.5], [2, 1.5], [-2, -1.5], [2, -1.5]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.4, 12), toon("#1b1b1f")); w.rotation.x = Math.PI / 2; w.position.set(x, 0.6, z); car.add(w); });
    [-18, 0, 18].forEach((x) => lamp(g, x, -2.8));
    backdrop(g, 29, false);
    return { interior: false, floor, floorMat,
      spots: { c: [0, 1], l: [-2.4, 1], r: [2.4, 1], door: [0, -5], car: [9, 4], alley: [-19.5, -4], table: [-6, -1], far_l: [-13, 1], far_r: [13, 1] } as Record<string, [number, number]>,
      wide: { p: [0, 9, 20], l: [0, 6, -6] } as SetDef["wide"], crowdRing: [[-10, 1], [-15, 0], [10, 1], [16, 0.5], [-20, 1], [20, 1], [-6, -2], [7, -2], [-24, 0], [24, 0], [-2, -2.5], [3, -2.5], [-12, 9], [12, 9]],
      mood: { top: "#2f3a62", hor: "#e8906a", fog: [50, 240], hemi: ["#ffd0b8", "#3a3a4a", 1.0], sun: ["#ffb888", 2.0] } as Mood };
  }
  room(g: THREE.Group) {
    const floorMat = texMat(tileTex("#8a6a4a", "#6f5236", 4, 6, 0)); const floor = room(g, 30, 26, 11, "#b8b0a0", floorMat, "#5a4a3a");
    box(g, 5, 0.3, 3, "#7a5a3a", 2, 2.4, -3, 0.04); [[-0.2, -4.2], [4.2, -4.2], [-0.2, -1.8], [4.2, -1.8]].forEach(([x, z]) => box(g, 0.3, 2.3, 0.3, "#4a3422", x, 1.15, z, false));
    box(g, 8, 1.4, 3, "#5a6a7a", -7, 1.2, -9.5, 0.05); box(g, 8, 2.4, 0.9, "#4a5a6a", -7, 2.4, -10.8, 0.05);
    box(g, 6, 1.2, 8, "#e0dcd0", 9, 0.9, -8, 0.05); box(g, 6, 0.6, 2, "#ffffff", 9, 1.8, -11, 0.04); box(g, 6.2, 0.3, 6, "#3d5a8a", 9, 1.6, -6.5, false);
    box(g, 6, 5, 0.3, "#2a3a5a", -2, 7, -12.6, false); box(g, 6.6, 5.6, 0.2, "#ffffff", -2, 7, -12.75, false);
    box(g, 0.4, 6.5, 3.6, "#5a3a22", 14.6, 3.25, 2, 0.04);
    return { interior: true, floor, floorMat,
      spots: { c: [0, -2], l: [-2.4, -2], r: [2.4, -2], table: [2, -1], door: [12, 2], window: [-2, -10], bed: [9, -5], couch: [-7, -8.5] } as Record<string, [number, number]>,
      wide: { p: [0, 9, 15], l: [0, 4, -7] } as SetDef["wide"], crowdRing: [[-10, 0], [10, 0], [-8, 4], [8, 4], [-12, -4], [12, -4], [0, 5], [-4, 5], [4, 5], [-11, 6], [11, 6], [-2, 7], [2, 7], [6, 6]],
      mood: { top: "#3a2e2a", hor: "#8a6a50", fog: [60, 200], hemi: ["#ffe2c0", "#5a4a3a", 0.95], sun: ["#ffd8a8", 1.5] } as Mood };
  }
  cave(g: THREE.Group) {
    const floorMat = toon("#4a4440"); const floor = room(g, 30, 26, 13, "#3a3532", floorMat, "#2a2624");
    const r = rng(23);
    for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 28, z = -12 + r() * 36; if (Math.abs(x) < 5 && z > -8 && z < 8) continue; const h = 1 + r() * 3; const m = new THREE.Mesh(new THREE.ConeGeometry(0.6 + r() * 0.6, h, 5), toon("#5a5248")); m.position.set(x, h / 2, z); m.castShadow = true; g.add(m); }
    for (let i = 0; i < 18; i++) { const h = 1 + r() * 2.5; const m = new THREE.Mesh(new THREE.ConeGeometry(0.5 + r() * 0.5, h, 5), toon("#4a4440")); m.rotation.x = Math.PI; m.position.set((r() - 0.5) * 28, 15 - h / 2, -12 + r() * 36); g.add(m); }
    for (let i = 0; i < 10; i++) rock(g, (r() - 0.5) * 26, -12 + r() * 8, 1 + r() * 1.5, "#56504a");
    flat(g, 10, 7, waterMat(), -7, 0.06, -6);
    box(g, 5, 7, 0.4, toon("#ffe8b0", 0.9), 9, 4, -12.6, false); // the exit glowing in daylight
    box(g, 5, 3, 1.2, "#56504a", -9, 1.5, -10, 0.05); // ledge
    return { interior: true, floor, floorMat,
      spots: { c: [0, -2], l: [-2.4, -2], r: [2.4, -2], pool: [-7, -5], exit: [9, -10], ledge: [-9, -9], far: [0, -10] } as Record<string, [number, number]>,
      wide: { p: [0, 9, 15], l: [0, 4, -7] } as SetDef["wide"], crowdRing: this.ring(0, -2, 8, 8),
      mood: { top: "#0c0c10", hor: "#1a1a20", fog: [20, 90], hemi: ["#9ab0d0", "#2a2220", 0.55], sun: ["#ffe0b0", 0.9] } as Mood };
  }
  lake(g: THREE.Group) {
    const floorMat = toon("#e8eef4"); const floor = this.ground(g, floorMat);
    const ice = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 0.1, 40), toon("#bfdcea")); ice.position.set(0, 0.05, -10); ice.receiveShadow = true; g.add(ice);
    const r = rng(31);
    for (let i = 0; i < 20; i++) { const a = r() * Math.PI * 2; box(g, 3 + r() * 6, 0.02, 0.12, "#e8f4fa", Math.cos(a) * r() * 30, 0.11, -10 + Math.sin(a) * r() * 30, false).rotation.y = r() * 3; }
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.14, 14), toon("#12303f")); hole.position.set(3, 0.06, -4); g.add(hole);
    for (let i = 0; i < 6; i++) box(g, 0.9, 0.3, 0.6, "#e6f2f8", 3 + Math.cos(i) * 2.8, 0.15, -4 + Math.sin(i) * 2.8, 0.03);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; pine(g, Math.cos(a) * (46 + r() * 10), -10 + Math.sin(a) * (46 + r() * 10), 1 + r() * 0.6, "#2f4f3f", true); }
    backdrop(g, 41, false);
    return { interior: false, floor, floorMat,
      spots: { c: [0, 0], l: [-2.4, 0], r: [2.4, 0], hole: [3, -4], shore: [0, 30], far_l: [-12, -4], far_r: [12, -4] } as Record<string, [number, number]>,
      wide: { p: [0, 8, 22], l: [0, 2, -8] } as SetDef["wide"], crowdRing: this.ring(0, -2, 10, 10),
      mood: { top: "#6a7e98", hor: "#dfe6ee", fog: [40, 220], hemi: ["#f0f6ff", "#8aa0b8", 1.15], sun: ["#e8f0ff", 1.5] } as Mood };
  }
  jungle(g: THREE.Group) {
    const floorMat = toon("#4f7a34"); const floor = this.ground(g, floorMat);
    flat(g, 260, 12, waterMat(), 0, 0.05, -12);
    flat(g, 260, 3, toon("#7a5a3a"), 0, 0.04, -5);
    const r = rng(37);
    const palm = (x: number, z: number, s: number) => {
      box(g, 0.7 * s, 7 * s, 0.7 * s, "#7a5a3a", x, 3.5 * s, z, 0.04);
      for (let k = 0; k < 5; k++) { const l = box(g, 4.2 * s, 0.3 * s, 1.2 * s, "#3f8f3a", x + Math.cos(k * 1.26) * 1.8 * s, 7 * s, z + Math.sin(k * 1.26) * 1.8 * s, 0.03); l.rotation.y = -k * 1.26; l.rotation.z = 0.35; }
    };
    for (let i = 0; i < 30; i++) { const x = (r() - 0.5) * 120, z = r() < 0.5 ? -24 - r() * 30 : 4 + r() * 30; if (Math.abs(x) < 6 && z > 0 && z < 14) continue; (i % 3 ? palm : (a: number, b: number, s: number) => tree(g, a, b, s * 1.3))(x, z, 0.9 + r() * 0.5); }
    for (let i = 0; i < 20; i++) box(g, 1.6 + r() * 2, 1 + r() * 1.5, 1.6 + r() * 2, ["#3a7a30", "#4f8f3a", "#2f6a2a"][i % 3], (r() - 0.5) * 80, 0.6, r() < 0.5 ? -20 - r() * 6 : 2 + r() * 14, 0.04);
    backdrop(g, 43, false);
    return { interior: false, floor, floorMat,
      spots: { c: [0, 0], l: [-2.4, 0], r: [2.4, 0], river: [0, -12], bank: [0, -5], tree: [-9, 4], far_l: [-12, -1], far_r: [12, -1] } as Record<string, [number, number]>,
      wide: { p: [0, 8, 20], l: [0, 2, -10] } as SetDef["wide"], crowdRing: this.ring(0, 0, 9, 10),
      mood: { top: "#3f7a80", hor: "#d6e6b8", fog: [35, 200], hemi: ["#e8ffd8", "#3a5a2a", 1.1], sun: ["#fff6d0", 2.0] } as Mood };
  }
  studio(g: THREE.Group) {
    const floorMat = toon("#1c1a1e"); const floor = this.ground(g, floorMat);
    const r = rng(47);
    for (let i = 0; i < 9; i++) box(g, 0.4, 0.06, 40, toon("#e0302a", 0.8), -16 + i * 4, 0.05, -10, false).castShadow = false;
    const bm = new THREE.MeshBasicMaterial({ map: screenTex("FINAL SECONDS") });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(22, 12.4), bm); board.position.set(0, 7.6, -12); g.add(board);
    box(g, 23, 13.4, 0.6, "#0a0a0c", 0, 7.6, -12.5, false);
    for (const x of [-20, 20]) { box(g, 1.2, 30, 1.2, "#2a2a30", x, 15, -12, 0.04); box(g, 1.4, 1.4, 1.4, toon("#ff5a3a", 0.9), x, 22, -11, false); }
    for (let i = 0; i < 30; i++) box(g, 6, 20 + r() * 20, 6, "#141216", (r() - 0.5) * 200, 10, -40 - r() * 60, false).castShadow = false;
    return { interior: false, floor, floorMat, board,
      spots: { c: [0, 0], l: [-2.4, 0], r: [2.4, 0], back: [0, -5], far_l: [-12, -2], far_r: [12, -2] } as Record<string, [number, number]>,
      wide: { p: [0, 7, 24], l: [0, 6, -4] } as SetDef["wide"], crowdRing: this.ring(0, 0, 11, 14, 200, 340),
      mood: { top: "#0c080a", hor: "#2a1418", fog: [60, 240], hemi: ["#ffd0c8", "#2a1010", 0.75], sun: ["#ffe0d8", 1.6] } as Mood };
  }
  setBoard(set: SetDef, text: string) { const b = set.board; if (!b) return; const m = b.material as THREE.MeshBasicMaterial; m.map = screenTex(text); m.needsUpdate = true; }
  /** a prop standing in a set (spawned per plan) */
  placeProp(setName: string, name: string, x: number, z: number, scale = 1) {
    const s = this.sets[setName]; const p = makeProp(name); p.scale.setScalar(scale * 2.2); p.position.set(x, 0, z); s.root.add(p); this.setProps.push(p); return p;
  }
  /** per-set sky, fog and light; night and dark push it toward night */
  setMood(m: Mood, night: boolean, dark: boolean, ox = 0) {
    const top = new THREE.Color(m.top), hor = new THREE.Color(m.hor);
    if (night) { top.lerp(new THREE.Color(NIGHT_TOP), 0.85); hor.lerp(new THREE.Color(NIGHT_HOR), 0.8); }
    skyMat.uniforms.top.value.copy(top); skyMat.uniforms.hor.value.copy(hor);
    this.fogColor.copy(hor);
    const k = (night ? 0.45 : 1) * (dark ? 0.5 : 1);
    // soft physically-lit materials (Dec 2026 cinematic look) need a bit more light than the old toon ramp
    this.hemi.color.set(m.hemi[0]); this.hemi.groundColor.set(m.hemi[1]); this.hemi.intensity = m.hemi[2] * k * 1.15;
    this.sun.color.set(night ? "#9fb4ff" : m.sun[0]); this.sun.intensity = m.sun[1] * k * 1.25;
    // rim light from behind the set, warm by day, moonlit blue at night
    this.rim.color.set(night || dark ? "#6f8cff" : m.sun[0]); this.rim.intensity = (night ? 1.6 : 1.4) * (dark ? 0.7 : 1);
    this.rim.position.set(ox - 20, 30, -50); this.rim.target.position.set(ox, 2, 0); this.rim.target.updateMatrixWorld();
  }
}
export { INK };
