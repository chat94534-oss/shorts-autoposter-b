// Blocky 6-part characters with drawn faces, poses, head stacks, tints and held props.
// Face drawing and the block body are adapted from playlikemen/roblox-reels-skill (MIT, see THIRD_PARTY.md).
import * as THREE from "three";
import { box, toon, canvasTex, geo, INK } from "./kit";
import { makeProp } from "./props";
import { makeAura, Aura } from "./vfx";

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
const BLUSHY = new Set<Expr>(["smile", "grin", "proud", "love", "nervous", "wink", "smug", "cry", "awe"]);
/** Anime-leaning face (Dec 2026): white eyes with a coloured iris, two highlights and a thick upper lash line
 *  that flicks out at the corner, tapered brows, blush, small expressive mouths. Drawn on a 512px canvas in
 *  256-unit coordinates. */
export const faceTex = (skin: string, e: Expr, talk: boolean, blink: boolean, glasses = false, iris = "#5a3a22", blush = true) => {
  const k = `${skin}|${e}|${talk}|${blink}|${glasses}|${iris}|${blush}`;
  if (faceCache.has(k)) return faceCache.get(k)!;
  const S = 512, p = EX[e] ?? EX.neutral;
  const t = canvasTex(S, S, (g) => {
    g.scale(2, 2);
    g.fillStyle = skin; g.fillRect(0, 0, 256, 256);
    g.lineCap = "round"; g.lineJoin = "round";
    const showBlush = (blush && BLUSHY.has(e)) || e === "love" || e === "cry";
    if (showBlush) {
      for (const x of [70, 186]) {
        const gr = g.createRadialGradient(x, 150, 2, x, 150, 26);
        gr.addColorStop(0, "rgba(255,105,125,0.55)"); gr.addColorStop(1, "rgba(255,105,125,0)");
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, 150, 28, 15, 0, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = "rgba(220,80,100,0.6)"; g.lineWidth = 2.2;
      for (const x of [62, 178]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x + i * 7, 155); g.lineTo(x + i * 7 + 5, 145); g.stroke(); }
    }
    g.fillStyle = INK; g.strokeStyle = INK;
    const eyes: [number, number][] = [[86, 116], [170, 116]];
    const big = e === "shocked" || e === "awe";
    eyes.forEach(([x0, y0], i) => {
      const s = i === 0 ? -1 : 1; // -1 = left eye (outer corner to the left)
      const x = x0 + p.px, y = y0 + p.py;
      const closed = blink || p.closed || (p.wink && i === 1);
      if (p.heart && !blink) {
        g.fillStyle = "#e0304a"; g.beginPath();
        g.moveTo(x, y + 18); g.bezierCurveTo(x - 30, y - 4, x - 14, y - 26, x, y - 10); g.bezierCurveTo(x + 14, y - 26, x + 30, y - 4, x, y + 18);
        g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x - 9, y - 6, 4, 0, Math.PI * 2); g.fill(); g.fillStyle = INK; return;
      }
      if (p.spiral && !blink) {
        g.lineWidth = 5; g.beginPath();
        for (let a = 0; a < Math.PI * 5; a += 0.2) { const r = 2 + a * 1.4; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
        g.stroke(); return;
      }
      if (closed) {
        g.lineWidth = 7; g.beginPath();
        // happy/crying = upward arc (^), sleepy/blink = downward lid
        if (e === "smile" || e === "grin" || e === "cry" || e === "proud" || (p.wink && i === 1)) { g.moveTo(x - 18, y + 6); g.quadraticCurveTo(x, y - 12, x + 18, y + 6); }
        else { g.moveTo(x - 18, y); g.quadraticCurveTo(x, y + 10, x + 18, y); g.moveTo(x + 18 * s, y); g.lineTo(x + 24 * s, y - 5); }
        g.stroke(); return;
      }
      const ew = 21 * p.eye * (big ? 1.08 : 1), eh = 22 * p.eye * (big ? 1.25 : 1);
      // sclera
      g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(x, y, ew, eh, 0, 0, Math.PI * 2); g.fill();
      // iris + pupil + highlights (clipped to the eye)
      g.save(); g.beginPath(); g.ellipse(x, y, ew, eh, 0, 0, Math.PI * 2); g.clip();
      const ir = big ? 7 : 14 * p.eye, iy = y + (big ? 0 : 3);
      if (big) { g.fillStyle = INK; g.beginPath(); g.arc(x, iy, ir, 0, Math.PI * 2); g.fill(); }
      else {
        const gr = g.createLinearGradient(0, iy - ir * 1.2, 0, iy + ir * 1.2);
        gr.addColorStop(0, INK); gr.addColorStop(0.45, iris); gr.addColorStop(1, "#ffffff");
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, iy, ir, ir * 1.22, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = INK; g.beginPath(); g.ellipse(x, iy, ir * 0.45, ir * 0.6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x - ir * 0.4, iy - ir * 0.5, ir * 0.36, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(x + ir * 0.4, iy + ir * 0.45, ir * 0.16, 0, Math.PI * 2); g.fill();
      }
      // half-closed lids (bored, smug, suspicious, angry) cover the top of the eye in skin colour
      if (p.heavy || e === "angry") {
        g.fillStyle = skin; g.beginPath();
        const lidIn = e === "angry" ? y - eh * 0.05 : y - eh * 0.25, lidOut = e === "angry" ? y - eh * 0.6 : y - eh * 0.2;
        g.moveTo(x - ew * 1.3 * -s, lidIn); g.lineTo(x + ew * 1.3 * s, lidOut); g.lineTo(x + ew * 1.3 * s, y - eh * 1.4); g.lineTo(x - ew * 1.3 * -s, y - eh * 1.4); g.closePath(); g.fill();
        g.restore();
        g.strokeStyle = INK; g.lineWidth = 6.5; g.beginPath();
        g.moveTo(x - ew * 1.05 * -s, lidIn + (e === "angry" ? 0 : 1)); g.lineTo(x + ew * 1.15 * s, lidOut - 2); g.lineTo(x + ew * 1.45 * s, lidOut - 7); g.stroke();
      } else {
        g.restore();
        // upper lash line with an outer flick, thin lower line
        g.strokeStyle = INK; g.lineWidth = big ? 4.5 : 7; g.beginPath();
        g.ellipse(x, y, ew, eh, 0, Math.PI * 1.08, Math.PI * 1.92);
        g.stroke();
        if (!big) { g.beginPath(); g.moveTo(x + ew * 0.85 * s, y - eh * 0.55); g.lineTo(x + ew * 1.35 * s, y - eh * 0.78); g.stroke(); }
        g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y, ew * 0.92, eh * 0.95, 0, Math.PI * 0.3, Math.PI * 0.7); g.stroke();
      }
      g.fillStyle = INK;
    });
    // brows: tapered strokes
    eyes.forEach(([x], i) => {
      const s = i === 0 ? 1 : -1;
      const inner = 70 + p.brow[0] * 0.9, outer = 70 + p.brow[1] * 0.9;
      const xi = x + 16 * s, xo = x - 24 * s;
      g.beginPath(); g.moveTo(xo, outer + 3); g.quadraticCurveTo((xi + xo) / 2, Math.min(inner, outer) - 6, xi, inner);
      g.lineTo(xi, inner + 8); g.quadraticCurveTo((xi + xo) / 2, Math.min(inner, outer) + 2, xo, outer + 6); g.closePath(); g.fill();
    });
    const my = 184, m: Mouth = talk ? "talk" : p.mouth;
    g.lineWidth = 6; g.strokeStyle = INK;
    if (m === "line") { g.beginPath(); g.moveTo(116, my); g.lineTo(140, my + 1); g.stroke(); }
    if (m === "smile") { g.beginPath(); g.moveTo(108, my - 5); g.quadraticCurveTo(128, my + 12, 148, my - 5); g.stroke(); }
    if (m === "smirk") { g.beginPath(); g.moveTo(112, my + 2); g.quadraticCurveTo(136, my + 6, 152, my - 9); g.stroke(); g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(140, my + 2); g.lineTo(146, my + 1); g.lineTo(143, my + 8); g.fill(); g.fillStyle = INK; }
    if (m === "frown") { g.beginPath(); g.moveTo(112, my + 8); g.quadraticCurveTo(128, my - 6, 144, my + 8); g.stroke(); }
    if (m === "wavy") { g.lineWidth = 5; g.beginPath(); g.moveTo(106, my); g.bezierCurveTo(114, my - 8, 120, my + 8, 128, my); g.bezierCurveTo(136, my - 8, 142, my + 8, 150, my); g.stroke(); }
    if (m === "big" || m === "talk") {
      g.beginPath();
      if (m === "big") { g.moveTo(104, my - 8); g.quadraticCurveTo(128, my - 4, 152, my - 8); g.quadraticCurveTo(150, my + 24, 128, my + 25); g.quadraticCurveTo(106, my + 24, 104, my - 8); }
      else g.ellipse(128, my + 2, 13, 11, 0, 0, Math.PI * 2);
      g.fill();
      g.save(); g.clip();
      g.fillStyle = "#e0606e"; g.beginPath(); g.ellipse(128, my + (m === "big" ? 22 : 12), 16, 9, 0, 0, Math.PI * 2); g.fill();
      if (m === "big") { g.fillStyle = "#ffffff"; g.fillRect(104, my - 10, 48, 7); }
      g.restore(); g.fillStyle = INK;
    }
    if (m === "o") { g.beginPath(); g.ellipse(128, my + 4, 10, 14, 0, 0, Math.PI * 2); g.fill(); }
    if (p.sweat) { g.fillStyle = "#9fd8ff"; g.strokeStyle = "#3a7fb8"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(212, 54); g.quadraticCurveTo(228, 86, 212, 92); g.quadraticCurveTo(196, 86, 212, 54); g.fill(); g.stroke(); }
    if (glasses) { g.strokeStyle = "#1b1b1f"; g.lineWidth = 5; eyes.forEach(([x, y]) => { g.beginPath(); g.roundRect(x - 31, y - 27, 62, 52, 14); g.stroke(); }); g.beginPath(); g.moveTo(117, 110); g.lineTo(139, 110); g.stroke(); }
    if (p.tears) { g.fillStyle = "rgba(140,205,255,0.9)"; [[74, 126], [182, 126]].forEach(([x, y]) => { g.beginPath(); g.roundRect(x - 6, y, 12, 80, 6); g.fill(); }); }
    if (e === "angry") { g.strokeStyle = "#d0303a"; g.lineWidth = 4; const cx = 214, cy = 40; [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([a, b]) => { g.beginPath(); g.moveTo(cx + a * 4 + b * 6, cy + b * 4 + a * 6); g.quadraticCurveTo(cx + a * 10, cy + b * 10, cx + a * 4 - b * 6, cy + b * 4 - a * 6); g.stroke(); }); }
  });
  faceCache.set(k, t);
  return t;
};

export type Look = {
  skin: string; shirt: string; pants: string; hair: string;
  hairStyle?: "short" | "pony" | "messy" | "bald" | "long" | "bun" | "spiky" | "swoop" | "bob";
  apron?: string; sash?: string; beard?: string; glasses?: boolean; tie?: string;
  headwear?: "cap" | "crown" | "party" | "tophat" | "chef" | "beanie" | "bow" | "none"; headColor?: string;
  shoes?: string;
  // layered outfit (Dec 2026)
  jacket?: string;      // open jacket / blazer over the shirt (sleeves take this colour)
  lapel?: string;       // lapel colour (defaults to a shade of the jacket)
  collar?: string;      // shirt collar
  belt?: string; skirt?: string; socks?: string; cuffs?: string;
  stripe?: string;      // a band across the shirt
  iris?: string; blush?: boolean;
};
export const HAT_H = 0.55;
const GHOST = new THREE.MeshStandardMaterial({ color: "#cfe8ff", transparent: true, opacity: 0.25, depthWrite: false, emissive: new THREE.Color("#8fc8ff"), emissiveIntensity: 0.4 });
export const MAX_STACK = 40;
export type Pose = "idle" | "wave" | "arms_up" | "cheer" | "point" | "shrug" | "facepalm" | "think" | "run" | "walk"
  | "sit" | "fall" | "dance" | "hug" | "hold" | "crossed" | "scared" | "jump" | "bow" | "sneak" | "float" | "spin" | "shiver"
  | "swim" | "crouch" | "lie" | "climb" | "power" | "fist";

/** chunky hair (bevelled blocks with tilted locks), Roblox-avatar-hair style but original shapes */
const hair = (head: THREE.Group, L: Look) => {
  const hs = L.hairStyle ?? "short", c = L.hair, hi = shade(c, 1.25);
  const lock = (w: number, h: number, d: number, x: number, y: number, z: number, rz = 0, rx = 0, col = c) => {
    const b = box(head, w, h, d, col, x, y, z); b.rotation.z = rz; b.rotation.x = rx; return b;
  };
  if (hs === "bald") {
    if (c && c !== "none") { lock(0.2, 0.5, 1.0, -0.69, 0.75, -0.1); lock(0.2, 0.5, 1.0, 0.69, 0.75, -0.1); }
    return;
  }
  // volume: crown, back and sides sit just outside the 1.25 head
  lock(1.42, 0.36, 1.42, 0, 1.36, -0.02);
  lock(1.42, hs === "long" || hs === "bob" ? 1.25 : 1.0, 0.32, 0, hs === "long" ? 0.62 : 0.8, -0.6);
  lock(0.2, hs === "bob" ? 0.95 : 0.6, 1.25, -0.7, hs === "bob" ? 0.72 : 1.02, -0.06);
  lock(0.2, hs === "bob" ? 0.95 : 0.6, 1.25, 0.7, hs === "bob" ? 0.72 : 1.02, -0.06);
  lock(1.0, 0.16, 1.0, 0, 1.58, -0.05, 0, 0, hi); // highlight sheen
  // fringe: chunky locks across the forehead, ending above the brows
  const swoop = hs === "swoop" || hs === "messy";
  const n = 5;
  for (let i = 0; i < n; i++) {
    const x = -0.56 + (i * 1.12) / (n - 1), h = 0.34 + ((i * 37) % 3) * 0.06 + (swoop ? i * 0.04 : 0);
    lock(0.3, h, 0.2, x, 1.16 + h / 2, 0.66, swoop ? -0.42 : (i - 2) * 0.12, -0.12);
  }
  if (hs === "spiky" || hs === "messy") {
    const sp: [number, number, number, number][] = [[-0.45, 0.5, 0.3, 0.35], [0.05, 0.6, -0.1, -0.15], [0.45, 0.5, 0.3, -0.4], [-0.25, 0.45, -0.45, 0.3], [0.3, 0.45, -0.5, -0.3], [0, 0.5, 0.35, 0.05]];
    sp.forEach(([x, h, z, rz], i) => { const b = lock(0.38, h, 0.38, x, 1.48 + h / 2 - 0.1, z, rz * (hs === "messy" ? 1.3 : 1), (i % 2 ? 0.25 : -0.2)); b.rotation.y = i * 0.5; });
  }
  if (hs === "short") { lock(0.5, 0.3, 0.5, -0.3, 1.6, 0.1, 0.3); lock(0.5, 0.3, 0.5, 0.3, 1.62, -0.1, -0.3); }
  if (hs === "pony") { lock(0.5, 0.5, 0.5, 0, 1.25, -0.88); lock(0.42, 1.2, 0.4, 0, 0.6, -1.0, 0, 0.25); }
  if (hs === "bun") { lock(0.72, 0.62, 0.72, 0, 1.68, -0.32); }
  if (hs === "long") {
    lock(0.26, 1.5, 0.5, -0.66, 0.42, 0.38, 0.05); lock(0.26, 1.5, 0.5, 0.66, 0.42, 0.38, -0.05); // front locks frame the face
    lock(1.5, 0.9, 0.4, 0, -0.1, -0.62, 0, 0.12);
  }
  if (hs === "bob") { lock(0.26, 0.8, 0.45, -0.66, 0.55, 0.4); lock(0.26, 0.8, 0.45, 0.66, 0.55, 0.4); }
};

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
  faceMat: THREE.MeshStandardMaterial;
  hand = new THREE.Group();
  look: Look;
  tintables: { mesh: THREE.Mesh; base: THREE.Material | THREE.Material[] }[] = [];
  propName = "";
  headTop = 1.42;
  aura: Aura | null = null;
  constructor(look: Look) {
    this.look = look;
    const L = look;
    this.root.add(this.body); this.body.add(this.hips);
    const reg = (m: THREE.Mesh) => { this.tintables.push({ mesh: m, base: m.material }); return m; };
    for (const [g, x] of [[this.legL, -0.5], [this.legR, 0.5]] as const) {
      g.position.set(x, 2, 0); this.hips.add(g);
      reg(box(g, 0.98, 1.7, 1, L.pants, 0, -0.85, 0));
      if (L.socks) reg(box(g, 1.0, 0.45, 1.02, L.socks, 0, -1.5, 0));
      reg(box(g, 1.02, 0.34, 1.1, L.shoes ?? "#2a2a30", 0, -1.84, 0.05));
    }
    const top = L.jacket ?? L.shirt;
    reg(box(this.hips, 2, 2, 1, top, 0, 3, 0));
    if (L.jacket) {
      // open jacket: the shirt shows in a V down the middle, lapels fold back on each side
      reg(box(this.hips, 0.7, 1.9, 0.08, L.shirt, 0, 3.02, 0.5));
      const lap = L.lapel ?? shade(L.jacket, 0.8);
      for (const sx of [-1, 1]) { const l = reg(box(this.hips, 0.3, 1.3, 0.1, lap, sx * 0.42, 3.35, 0.53)); l.rotation.z = sx * 0.32; }
      for (const sx of [-1, 1]) reg(box(this.hips, 0.1, 1.0, 0.06, shade(L.jacket, 0.7), sx * 0.38, 2.55, 0.52));
    }
    if (L.stripe) reg(box(this.hips, 2.02, 0.32, 1.02, L.stripe, 0, 3.2, 0));
    if (L.collar) for (const sx of [-1, 1]) { const c = reg(box(this.hips, 0.42, 0.22, 0.12, L.collar, sx * 0.24, 3.92, 0.5)); c.rotation.z = -sx * 0.45; }
    if (L.belt) { reg(box(this.hips, 2.04, 0.22, 1.04, L.belt, 0, 2.1, 0)); box(this.hips, 0.34, 0.26, 0.06, "#d9b25a", 0, 2.1, 0.53); }
    if (L.skirt) { const sk = reg(box(this.hips, 2.24, 0.85, 1.2, L.skirt, 0, 1.75, 0)); sk.castShadow = true; }
    if (L.apron) reg(box(this.hips, 1.5, 1.7, 0.06, L.apron, 0, 2.8, 0.53));
    if (L.tie) reg(box(this.hips, 0.26, 1.3, 0.06, L.tie, 0, 3.22, L.jacket ? 0.56 : 0.53));
    if (L.sash) { const s = reg(box(this.hips, 0.42, 2.6, 1.08, L.sash, 0, 3, 0)); s.rotation.z = 0.75; }
    for (const [g, x] of [[this.armL, -1.5], [this.armR, 1.5]] as const) {
      g.position.set(x, 3.9, 0); this.hips.add(g);
      reg(box(g, 0.98, 2, 1, top, 0, -0.9, 0));
      if (L.cuffs || L.jacket) reg(box(g, 1.0, 0.22, 1.02, L.cuffs ?? L.shirt, 0, -1.4, 0));
      reg(box(g, 0.96, 0.5, 0.98, L.skin, 0, -1.68, 0, false));
    }
    this.armR.add(this.hand); this.hand.position.set(0, -1.9, 0.35);
    // neck: hidden spacer that can grow ("your neck grows" rules)
    this.neck.position.set(0, 4, 0); this.hips.add(this.neck);
    this.neckMesh = reg(box(this.neck, 0.7, 1, 0.7, L.skin, 0, 0.5, 0, 0.03));
    this.neckMesh.visible = false;
    this.head.position.set(0, 0, 0); this.neck.add(this.head);
    const sk = toon(L.skin);
    this.faceMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.7 });
    const hm = new THREE.Mesh(geo(1.25, 1.25, 1.25, 2), [sk, sk, sk, sk, this.faceMat, sk]);
    hm.position.y = 0.625; hm.castShadow = true; hm.receiveShadow = true;
    this.head.add(hm);
    hair(this.head, L);
    if (L.beard) { box(this.head, 1.3, 0.5, 0.25, L.beard, 0, 0.18, 0.6, 0.03); }
    const hc = L.headColor ?? "#d33a2c";
    const hw = L.headwear ?? "none";
    if (hw === "cap") { box(this.head, 1.46, 0.4, 1.46, hc, 0, 1.5, 0); box(this.head, 1.3, 0.12, 0.7, hc, 0, 1.36, 0.95); this.headTop = 1.72; }
    if (hw === "beanie") { box(this.head, 1.48, 0.6, 1.48, hc, 0, 1.55, 0); box(this.head, 1.52, 0.2, 1.52, shade(hc, 0.8), 0, 1.3, 0); this.headTop = 1.86; }
    if (hw === "tophat") { box(this.head, 1.8, 0.12, 1.8, "#1b1b1f", 0, 1.56, 0); box(this.head, 1.1, 1.1, 1.1, "#1b1b1f", 0, 2.15, 0); box(this.head, 1.12, 0.2, 1.12, hc, 0, 1.75, 0, false); this.headTop = 2.72; }
    if (hw === "chef") { box(this.head, 1.3, 0.9, 1.3, "#fbfaf6", 0, 1.9, 0); box(this.head, 1.5, 0.5, 1.5, "#fbfaf6", 0, 2.45, 0); this.headTop = 2.75; }
    if (hw === "crown") { box(this.head, 1.4, 0.3, 1.4, "#f2c230", 0, 1.65, 0); [-0.5, 0, 0.5].forEach((x) => box(this.head, 0.25, 0.35, 0.25, "#f2c230", x, 1.95, 0.6)); this.headTop = 2.1; }
    if (hw === "party") { const c = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 4), toon(hc)); c.position.y = 2.1; c.rotation.y = Math.PI / 4; c.castShadow = true; this.head.add(c); this.headTop = 2.7; }
    if (hw === "bow") { box(this.head, 0.5, 0.35, 0.2, hc, -0.3, 1.6, 0.4); box(this.head, 0.5, 0.35, 0.2, hc, 0.3, 1.6, 0.4); box(this.head, 0.2, 0.2, 0.22, shade(hc, 0.8), 0, 1.6, 0.42); }
    this.stack.position.y = this.headTop;
    this.head.add(this.stack);
    for (let i = 0; i < MAX_STACK; i++) {
      const b = box(this.stack, 1.36, HAT_H, 1.36, "#a07c5b", 0, HAT_H / 2 + i * HAT_H, 0, 0.04);
      b.visible = false; this.blocks.push(b);
    }
  }
  setAura(color: string, f: number) {
    if (!color) { if (this.aura) this.aura.group.visible = false; return; }
    if (!this.aura || this.aura.color !== color) {
      if (this.aura) this.root.remove(this.aura.group);
      this.aura = makeAura(color); this.root.add(this.aura.group);
    }
    this.aura.group.visible = true;
    this.aura.update(f);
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
    const t = faceTex(this.look.skin, e, talk, blink, !!this.look.glasses, this.look.iris ?? "#5a3a22", this.look.blush ?? true);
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
      case "power": aL.z = -0.55; aR.z = 0.55; aL.x = -0.35; aR.x = -0.35; lL.z = -0.18; lR.z = 0.18; this.hips.position.y = -0.15 + Math.sin(f * 0.5) * 0.04; this.body.position.x = Math.sin(f * 1.9) * 0.03; break;
      case "fist": aR.x = -1.5 - Math.min(1, t / 5) * 0.3; aR.z = -0.25; aL.x = -0.6; aL.z = 0.3; this.hips.rotation.y = -0.25; break;
      case "spin": this.body.rotation.y = t * 0.45; aL.z = -1.4; aR.z = 1.4; break;
      default: break; // idle
    }
  }
}

export const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex); c.multiplyScalar(k); return "#" + c.getHexString();
};
