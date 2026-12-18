// Blocky 6-part characters with drawn faces, poses, head stacks, tints and held props.
// Face drawing and the block body are adapted from playlikemen/roblox-reels-skill (MIT, see THIRD_PARTY.md).
import * as THREE from "three";
import { box, toon, canvasTex, geo, ink, INK } from "./kit";
import { makeProp } from "./props";

export type Expr = "neutral" | "smile" | "smug" | "grin" | "suspicious" | "proud" | "shocked" | "awe" | "nervous"
  | "bored" | "wink" | "worried" | "angry" | "sad" | "cry" | "sleepy" | "love" | "dizzy";
type Mouth = "line" | "smile" | "big" | "smirk" | "o" | "frown" | "wavy" | "talk";
const EX: Record<Expr, { brow: [number, number]; mouth: Mouth; eye: number; py: number; px: number; sweat?: boolean; wink?: boolean; heavy?: boolean; tears?: boolean; closed?: boolean; heart?: boolean; spiral?: boolean }> = {
  neutral: { brow: [0, 0], mouth: "line", eye: 1, py: 0, px: 0 },
  smile: { brow: [-4, 0], mouth: "smile", eye: 1, py: 0, px: 0 },
  smug: { brow: [6, -6], mouth: "smirk", eye: 0.9, py: 0, px: 0, heavy: true },
  grin: { brow: [-8, -2], mouth: "big", eye: 1.05, py: 0, px: 0 },
  suspicious: { brow: [10, -4], mouth: "smirk", eye: 0.75, py: 0, px: -6, heavy: true },
  proud: { brow: [-8, -4], mouth: "big", eye: 0.9, py: 0, px: 0, heavy: true },
  shocked: { brow: [-16, -16], mouth: "o", eye: 1.25, py: 0, px: 0 },
  awe: { brow: [-14, -10], mouth: "o", eye: 1.15, py: -12, px: 0 },
  nervous: { brow: [-12, 6], mouth: "wavy", eye: 1, py: 0, px: 0, sweat: true },
  bored: { brow: [2, 2], mouth: "line", eye: 0.8, py: 2, px: 0, heavy: true },
  wink: { brow: [-6, -2], mouth: "smirk", eye: 1, py: 0, px: 0, wink: true },
  worried: { brow: [-14, 8], mouth: "frown", eye: 1.05, py: 0, px: 0 },
  angry: { brow: [18, -8], mouth: "frown", eye: 0.85, py: 2, px: 0 },
  sad: { brow: [-14, 10], mouth: "frown", eye: 0.95, py: 4, px: 0 },
  cry: { brow: [-16, 12], mouth: "wavy", eye: 0.9, py: 4, px: 0, tears: true, closed: true },
  sleepy: { brow: [4, 4], mouth: "line", eye: 1, py: 0, px: 0, closed: true },
  love: { brow: [-8, -4], mouth: "big", eye: 1, py: 0, px: 0, heart: true },
  dizzy: { brow: [-6, 6], mouth: "wavy", eye: 1, py: 0, px: 0, spiral: true },
};
export const EXPRS = Object.keys(EX) as Expr[];

const faceCache = new Map<string, THREE.Texture>();
export const faceTex = (skin: string, e: Expr, talk: boolean, blink: boolean, glasses = false) => {
  const k = `${skin}|${e}|${talk}|${blink}|${glasses}`;
  if (faceCache.has(k)) return faceCache.get(k)!;
  const S = 256, p = EX[e] ?? EX.neutral;
  const t = canvasTex(S, S, (g) => {
    g.fillStyle = skin; g.fillRect(0, 0, S, S);
    g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = "round"; g.lineJoin = "round";
    const eyes = [[86, 112], [170, 112]];
    eyes.forEach(([x, y], i) => {
      const closed = blink || p.closed || (p.wink && i === 1);
      if (p.heart && !blink) {
        g.fillStyle = "#e0304a"; g.beginPath();
        g.moveTo(x, y + 18); g.bezierCurveTo(x - 30, y - 4, x - 14, y - 26, x, y - 10); g.bezierCurveTo(x + 14, y - 26, x + 30, y - 4, x, y + 18);
        g.fill(); g.fillStyle = INK; return;
      }
      if (p.spiral && !blink) {
        g.lineWidth = 6; g.beginPath();
        for (let a = 0; a < Math.PI * 5; a += 0.2) { const r = 2 + a * 1.4; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
        g.stroke(); return;
      }
      if (closed) { g.lineWidth = 9; g.beginPath(); g.moveTo(x - 16, y + 4); g.quadraticCurveTo(x, y + 12, x + 16, y + 4); g.stroke(); return; }
      g.beginPath(); g.ellipse(x + p.px, y + p.py, 14 * p.eye, 21 * p.eye, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x + p.px - 4, y + p.py - 8, 4.5, 0, Math.PI * 2); g.fill(); g.fillStyle = INK;
      if (p.heavy) { g.fillStyle = skin; g.fillRect(x - 24, y + p.py - 30, 48, 20); g.fillStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 17, y + p.py - 10); g.lineTo(x + 17, y + p.py - 10); g.stroke(); }
    });
    eyes.forEach(([x], i) => {
      const s = i === 0 ? 1 : -1;
      const inner = 72 + p.brow[0], outer = 72 + p.brow[1];
      const xi = x + 18 * s, xo = x - 22 * s;
      g.beginPath(); g.moveTo(xo, outer); g.lineTo(xi, inner); g.lineTo(xi, inner + 11); g.lineTo(xo, outer + 11); g.closePath(); g.fill();
    });
    const my = 178, m: Mouth = talk ? "talk" : p.mouth;
    g.lineWidth = 9;
    if (m === "line") { g.beginPath(); g.moveTo(104, my); g.lineTo(152, my); g.stroke(); }
    if (m === "smile") { g.beginPath(); g.moveTo(96, my - 6); g.quadraticCurveTo(128, my + 22, 160, my - 6); g.stroke(); }
    if (m === "smirk") { g.beginPath(); g.moveTo(100, my + 2); g.quadraticCurveTo(140, my + 10, 162, my - 12); g.stroke(); }
    if (m === "frown") { g.beginPath(); g.moveTo(100, my + 10); g.quadraticCurveTo(128, my - 10, 156, my + 10); g.stroke(); }
    if (m === "wavy") { g.beginPath(); g.moveTo(94, my); g.bezierCurveTo(108, my - 12, 116, my + 12, 128, my); g.bezierCurveTo(140, my - 12, 150, my + 12, 162, my); g.stroke(); }
    if (m === "big" || m === "talk") {
      g.beginPath();
      if (m === "big") { g.moveTo(90, my - 14); g.lineTo(166, my - 14); g.quadraticCurveTo(164, my + 30, 128, my + 32); g.quadraticCurveTo(92, my + 30, 90, my - 14); }
      else g.ellipse(128, my + 2, 20, 17, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = m === "big" ? "#ffffff" : "#c8495a";
      if (m === "big") g.fillRect(98, my - 10, 60, 10); else { g.beginPath(); g.ellipse(128, my + 10, 11, 6, 0, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = INK;
    }
    if (m === "o") { g.beginPath(); g.ellipse(128, my + 4, 16, 22, 0, 0, Math.PI * 2); g.fill(); }
    if (p.sweat) { g.fillStyle = "#7cc7ff"; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(206, 60); g.quadraticCurveTo(222, 92, 206, 98); g.quadraticCurveTo(190, 92, 206, 60); g.fill(); g.stroke(); }
    if (glasses) { g.strokeStyle = "#1b1b1f"; g.lineWidth = 7; [[86, 112], [170, 112]].forEach(([x, y]) => { g.beginPath(); g.roundRect(x - 30, y - 26, 60, 50, 12); g.stroke(); }); g.beginPath(); g.moveTo(116, 108); g.lineTo(140, 108); g.stroke(); g.strokeStyle = INK; }
    if (p.tears) { g.fillStyle = "#7cc7ff"; [[80, 130], [176, 130]].forEach(([x, y]) => { g.fillRect(x - 6, y, 12, 70); }); }
  });
  faceCache.set(k, t);
  return t;
};

export type Look = {
  skin: string; shirt: string; pants: string; hair: string;
  hairStyle?: "short" | "pony" | "messy" | "bald" | "long" | "bun" | "spiky";
  apron?: string; sash?: string; beard?: string; glasses?: boolean; tie?: string;
  headwear?: "cap" | "crown" | "party" | "tophat" | "chef" | "beanie" | "bow" | "none"; headColor?: string;
  shoes?: string;
};
export const HAT_H = 0.55;
const GHOST = new THREE.MeshToonMaterial({ color: "#cfe8ff", transparent: true, opacity: 0.18, depthWrite: false });
export const MAX_STACK = 40;
export type Pose = "idle" | "wave" | "arms_up" | "cheer" | "point" | "shrug" | "facepalm" | "think" | "run" | "walk"
  | "sit" | "fall" | "dance" | "hug" | "hold" | "crossed" | "scared" | "jump" | "bow" | "sneak" | "float" | "spin" | "shiver"
  | "swim" | "crouch" | "lie" | "climb";

export class Char {
  root = new THREE.Group();
  body = new THREE.Group();   // scaled as a whole
  hips = new THREE.Group();
  head = new THREE.Group();
  neck = new THREE.Group();
  neckMesh: THREE.Mesh;
  armL = new THREE.Group(); armR = new THREE.Group();
  legL = new THREE.Group(); legR = new THREE.Group();
  stack = new THREE.Group();
  blocks: THREE.Mesh[] = [];
  faceMat: THREE.MeshToonMaterial;
  hand = new THREE.Group();
  look: Look;
  tintables: { mesh: THREE.Mesh; base: THREE.Material | THREE.Material[] }[] = [];
  propName = "";
  headTop = 1.42;
  constructor(look: Look) {
    this.look = look;
    const L = look;
    this.root.add(this.body); this.body.add(this.hips);
    const reg = (m: THREE.Mesh) => { this.tintables.push({ mesh: m, base: m.material }); return m; };
    for (const [g, x] of [[this.legL, -0.5], [this.legR, 0.5]] as const) {
      g.position.set(x, 2, 0); this.hips.add(g);
      reg(box(g, 0.98, 1.7, 1, L.pants, 0, -0.85, 0));
      reg(box(g, 1.0, 0.32, 1.06, L.shoes ?? "#2a2a30", 0, -1.84, 0.03, 0.035));
    }
    reg(box(this.hips, 2, 2, 1, L.shirt, 0, 3, 0));
    if (L.apron) reg(box(this.hips, 1.5, 1.7, 0.06, L.apron, 0, 2.8, 0.53, 0.03));
    if (L.tie) reg(box(this.hips, 0.34, 1.4, 0.06, L.tie, 0, 3.2, 0.53, 0.03));
    if (L.sash) { const s = reg(box(this.hips, 0.42, 2.6, 1.08, L.sash, 0, 3, 0, 0.03)); s.rotation.z = 0.75; }
    for (const [g, x] of [[this.armL, -1.5], [this.armR, 1.5]] as const) {
      g.position.set(x, 3.9, 0); this.hips.add(g);
      reg(box(g, 0.98, 2, 1, L.shirt, 0, -0.9, 0));
      reg(box(g, 0.99, 0.5, 1.01, L.skin, 0, -1.68, 0, false));
    }
    this.armR.add(this.hand); this.hand.position.set(0, -1.9, 0.35);
    // neck: hidden spacer that can grow ("your neck grows" rules)
    this.neck.position.set(0, 4, 0); this.hips.add(this.neck);
    this.neckMesh = reg(box(this.neck, 0.7, 1, 0.7, L.skin, 0, 0.5, 0, 0.03));
    this.neckMesh.visible = false;
    this.head.position.set(0, 0, 0); this.neck.add(this.head);
    const sk = toon(L.skin);
    this.faceMat = new THREE.MeshToonMaterial({ color: "#ffffff", gradientMap: (toon(L.skin) as THREE.MeshToonMaterial).gradientMap });
    const hm = new THREE.Mesh(geo(1.25, 1.25, 1.25), [sk, sk, sk, sk, this.faceMat, sk]);
    hm.position.y = 0.625; hm.castShadow = true; ink(hm, 1.25, 1.25, 1.25, 0.04);
    this.head.add(hm);
    const hs = L.hairStyle ?? "short";
    if (hs !== "bald") {
      box(this.head, 1.33, 0.22, 1.33, L.hair, 0, 1.3, 0, 0.035);
      box(this.head, 1.33, 0.9, 0.2, L.hair, 0, 0.85, -0.6, 0.035);
      if (hs === "pony") box(this.head, 0.45, 0.9, 0.45, L.hair, 0, 0.6, -0.85, 0.035);
      if (hs === "long") { box(this.head, 1.4, 1.6, 0.3, L.hair, 0, 0.4, -0.6, 0.035); box(this.head, 0.2, 1.2, 1.1, L.hair, -0.68, 0.6, -0.05, 0.03); box(this.head, 0.2, 1.2, 1.1, L.hair, 0.68, 0.6, -0.05, 0.03); }
      if (hs === "bun") box(this.head, 0.6, 0.5, 0.6, L.hair, 0, 1.6, -0.25, 0.035);
      if (hs === "spiky") [[-0.4, 0.2], [0, -0.1], [0.4, 0.2], [-0.2, -0.45], [0.25, -0.45]].forEach(([x, z], i) => { const b = box(this.head, 0.32, 0.45, 0.32, L.hair, x, 1.6, z, 0.03); b.rotation.z = (i % 2 ? 1 : -1) * 0.25; });
      if (hs === "messy") {
        const sp = [[-0.45, 0.25, 0.5, 0.3], [0.1, 0.45, 0.35, -0.2], [0.5, 0.2, 0.3, 0.45], [-0.2, 0.35, 0.3, -0.5], [0.35, 0.55, 0.25, 0.1]];
        sp.forEach(([x, h, w, z], i) => { const b = box(this.head, w, h, w, L.hair, x, 1.42 + h / 2, z, 0.03); b.rotation.z = (i % 2 ? 1 : -1) * 0.3; b.rotation.x = 0.2 * (i - 2); });
      }
    } else if (L.hair && L.hair !== "none") {
      box(this.head, 0.2, 0.5, 1.0, L.hair, -0.66, 0.7, -0.1, 0.03); box(this.head, 0.2, 0.5, 1.0, L.hair, 0.66, 0.7, -0.1, 0.03);
    }
    if (L.beard) { box(this.head, 1.3, 0.5, 0.25, L.beard, 0, 0.18, 0.6, 0.03); }
    const hc = L.headColor ?? "#d33a2c";
    const hw = L.headwear ?? "none";
    if (hw === "cap") { box(this.head, 1.36, 0.35, 1.36, hc, 0, 1.42, 0, 0.035); box(this.head, 1.2, 0.1, 0.6, hc, 0, 1.3, 0.9, 0.03); this.headTop = 1.62; }
    if (hw === "beanie") { box(this.head, 1.38, 0.55, 1.38, hc, 0, 1.5, 0, 0.035); this.headTop = 1.8; }
    if (hw === "tophat") { box(this.head, 1.7, 0.1, 1.7, "#1b1b1f", 0, 1.42, 0, 0.03); box(this.head, 1.1, 1.1, 1.1, "#1b1b1f", 0, 2.0, 0, 0.035); box(this.head, 1.12, 0.2, 1.12, hc, 0, 1.6, 0, false); this.headTop = 2.6; }
    if (hw === "chef") { box(this.head, 1.2, 0.9, 1.2, "#fbfaf6", 0, 1.85, 0, 0.035); box(this.head, 1.4, 0.5, 1.4, "#fbfaf6", 0, 2.4, 0, 0.035); this.headTop = 2.7; }
    if (hw === "crown") { box(this.head, 1.3, 0.3, 1.3, "#f2c230", 0, 1.55, 0, 0.03); [-0.5, 0, 0.5].forEach((x) => box(this.head, 0.25, 0.35, 0.25, "#f2c230", x, 1.85, 0.55, 0.02)); this.headTop = 2.0; }
    if (hw === "party") { const c = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 4), toon(hc)); c.position.y = 2.0; c.rotation.y = Math.PI / 4; ink(c, 1, 1.2, 1, 0.04); this.head.add(c); this.headTop = 2.6; }
    if (hw === "bow") { box(this.head, 0.5, 0.35, 0.2, hc, -0.3, 1.5, 0.3, 0.03); box(this.head, 0.5, 0.35, 0.2, hc, 0.3, 1.5, 0.3, 0.03); }
    this.stack.position.y = this.headTop;
    this.head.add(this.stack);
    for (let i = 0; i < MAX_STACK; i++) {
      const b = box(this.stack, 1.36, HAT_H, 1.36, "#a07c5b", 0, HAT_H / 2 + i * HAT_H, 0, 0.04);
      b.visible = false; this.blocks.push(b);
    }
  }
  setStack(n: number, color: string, since = 99, t = 0) {
    const m1 = toon(color), m2 = toon(shade(color, 0.86));
    this.blocks.forEach((b, i) => {
      b.visible = i < n;
      if (!b.visible) return;
      b.material = i % 2 ? m2 : m1;
      const top = i === n - 1 && since < 6;
      const s = top ? [0.2, 0.7, 1.15, 1.18, 1.06, 1][since] : 1;
      b.scale.set(s, s, s);
      const h = i / Math.max(1, n);
      b.position.x = 0.08 * Math.sin(t * 0.13 + i * 0.15) * h * h * Math.min(1, n / 8);
    });
  }
  setNeck(extra: number) {
    this.neckMesh.visible = extra > 0.01;
    this.neckMesh.scale.y = Math.max(0.01, extra);
    this.head.position.y = extra;
  }
  ghostSaved: Map<THREE.Mesh, THREE.Material | THREE.Material[]> | null = null;
  setTint(color: string | null) {
    if (color === "ghost") {
      if (!this.ghostSaved) {
        this.ghostSaved = new Map();
        this.body.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { this.ghostSaved!.set(m, m.material); m.material = GHOST; } });
      }
      return;
    }
    if (this.ghostSaved) { for (const [m, mat] of this.ghostSaved) m.material = mat; this.ghostSaved = null; }
    const m = color ? toon(color) : null;
    for (const t of this.tintables) t.mesh.material = (m ?? t.base) as THREE.Material;
  }
  setProp(name: string) {
    if (name === this.propName) return;
    this.hand.clear();
    this.propName = name;
    if (name) this.hand.add(makeProp(name));
  }
  /** top of the head in world space (above any stack) */
  topWorld(n = 0) {
    return this.head.localToWorld(new THREE.Vector3(0, this.headTop + n * HAT_H + 0.6, 0));
  }
  headWorld() { return this.head.localToWorld(new THREE.Vector3(0, 0.65, 0)); }
  setFace(e: Expr, talk = false, blink = false) {
    const t = faceTex(this.look.skin, e, talk, blink, !!this.look.glasses);
    if (this.faceMat.map !== t) { this.faceMat.map = t; this.faceMat.needsUpdate = true; }
  }
  rest() {
    for (const g of [this.armL, this.armR, this.legL, this.legR, this.head, this.hips]) g.rotation.set(0, 0, 0);
    this.hips.position.set(0, 0, 0); this.body.rotation.set(0, 0, 0); this.body.position.set(0, 0, 0);
  }
  /** t = frames since the pose started, f = absolute frame (for loops) */
  pose(p: Pose, t: number, f: number, seed = 0) {
    const s = Math.sin, aL = this.armL.rotation, aR = this.armR.rotation, lL = this.legL.rotation, lR = this.legR.rotation;
    const ph = f * 0.25 + seed;
    switch (p) {
      case "wave": aR.z = Math.PI * 0.8 + s(f * 0.5) * 0.35; break;
      case "arms_up": aL.z = -Math.PI * 0.85; aR.z = Math.PI * 0.85; break;
      case "cheer": aL.z = -Math.PI * 0.85 + s(f * 0.6) * 0.2; aR.z = Math.PI * 0.85 - s(f * 0.6) * 0.2; this.hips.position.y = Math.abs(s(f * 0.3)) * 0.6; break;
      case "point": aR.x = -1.55; break;
      case "shrug": aL.z = -0.7; aR.z = 0.7; aL.x = -0.5; aR.x = -0.5; this.head.rotation.z = 0.15; break;
      case "facepalm": aR.x = -2.4; aR.z = -0.35; this.head.rotation.x = 0.25; break;
      case "think": aR.x = -2.0; aR.z = -0.6; this.head.rotation.z = 0.12; break;
      case "run": { const w = s(f * 0.55 + seed) * 0.95; lL.x = w; lR.x = -w; aL.x = -w; aR.x = w; this.hips.position.y = Math.abs(Math.cos(f * 0.55 + seed)) * 0.2; this.hips.rotation.x = 0.18; break; }
      case "walk": { const w = s(ph) * 0.45; lL.x = w; lR.x = -w; aL.x = -w * 0.7; aR.x = w * 0.7; this.hips.position.y = Math.abs(Math.cos(ph)) * 0.08; break; }
      case "sit": lL.x = -Math.PI / 2; lR.x = -Math.PI / 2; this.hips.position.y = -1.0; aL.x = -0.4; aR.x = -0.4; break;
      case "fall": this.body.rotation.x = -Math.PI / 2 * Math.min(1, t / 6); this.body.position.y = 0.55 * Math.min(1, t / 6); aL.z = -0.6; aR.z = 0.6; break;
      case "dance": aL.z = -1.2 + s(f * 0.4) * 0.9; aR.z = 1.2 + s(f * 0.4 + 1.6) * 0.9; this.hips.rotation.y = s(f * 0.2) * 0.4; lL.x = s(f * 0.4) * 0.4; this.hips.position.y = Math.abs(s(f * 0.4)) * 0.3; break;
      case "hug": aL.x = -1.4; aR.x = -1.4; aL.z = 0.35; aR.z = -0.35; break;
      case "hold": aR.x = -1.1; break;
      case "crossed": aL.x = -1.15; aR.x = -1.0; aL.z = 0.55; aR.z = -0.55; break;
      case "scared": aL.z = -2.4; aR.z = 2.4; aL.x = -0.6; aR.x = -0.6; this.body.position.x = s(f * 2.2) * 0.06; break;
      case "shiver": aL.x = -1.3; aR.x = -1.3; aL.z = 0.9; aR.z = -0.9; this.body.position.x = s(f * 2.6) * 0.05; break;
      case "jump": { const k = (t % 24) / 24; this.hips.position.y = 4 * k * (1 - k) * 2.2; aL.z = -2.2; aR.z = 2.2; lL.x = -0.3; lR.x = 0.3; break; }
      case "bow": this.hips.rotation.x = 0.6; aL.x = 0.2; aR.x = 0.2; break;
      case "sneak": { const w = s(f * 0.18) * 0.4; lL.x = w; lR.x = -w; this.hips.rotation.x = 0.35; aL.x = -0.9; aR.x = -0.9; this.hips.position.y = -0.3; break; }
      case "float": this.body.position.y = 2.5 + s(f * 0.08 + seed) * 0.4; aL.z = -0.4; aR.z = 0.4; lL.x = 0.2; lR.x = -0.1; break;
      case "swim": { const w = s(f * 0.25 + seed); aL.z = -1.6 - w * 0.9; aR.z = 1.6 + s(f * 0.25 + seed + 1.6) * 0.9; aL.x = -0.6; aR.x = -0.6; lL.x = w * 0.4; lR.x = -w * 0.4; this.body.position.y = s(f * 0.12) * 0.12; break; }
      case "crouch": lL.x = -1.2; lR.x = -1.2; this.hips.position.y = -1.1; this.hips.rotation.x = 0.45; aL.x = -2.6; aR.x = -2.6; aL.z = 0.4; aR.z = -0.4; this.head.rotation.x = 0.35; break;
      case "lie": this.body.rotation.x = -Math.PI / 2; this.body.position.y = 0.55; aL.z = -0.3; aR.z = 0.3; break;
      case "climb": { const w = s(f * 0.2 + seed); aL.z = -2.6 + w * 0.4; aR.z = 2.6 + w * 0.4; lL.x = -0.6 + w * 0.5; lR.x = -0.6 - w * 0.5; break; }
      case "spin": this.body.rotation.y = t * 0.45; aL.z = -1.4; aR.z = 1.4; break;
      default: break; // idle
    }
  }
}

export const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex); c.multiplyScalar(k); return "#" + c.getHexString();
};
