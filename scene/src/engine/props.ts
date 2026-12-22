// Small blocky props built from boxes. Held props attach to the right hand; the same builders place props in sets.
import * as THREE from "three";
import { box, toon, ink, sign } from "./kit";

type Build = (g: THREE.Group) => void;
const cyl = (g: THREE.Object3D, r: number, h: number, color: string, x = 0, y = 0, z = 0, seg = 12) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), toon(color));
  m.position.set(x, y, z); m.castShadow = true; ink(m, r * 2, h, r * 2, 0.035); g.add(m); return m;
};
const ball = (g: THREE.Object3D, r: number, color: string, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), toon(color));
  m.position.set(x, y, z); m.castShadow = true; ink(m, r * 2, r * 2, r * 2, 0.03); g.add(m); return m;
};

const P: Record<string, Build> = {
  tub: (g) => { box(g, 3.2, 1.2, 1.7, "#f4f6f8", 0, 0.6, 0, 0.05); box(g, 2.9, 0.1, 1.4, "#7cc8f0", 0, 1.15, 0, false); for (const x of [-1.3, 1.3]) for (const z of [-0.6, 0.6]) box(g, 0.25, 0.4, 0.25, "#d9b25a", x, -0.05, z, 0.02); },
  tree: (g) => { box(g, 0.6, 3, 0.6, "#8a5a33", 0, 1.5, 0, 0.03); box(g, 2.8, 2.4, 2.8, "#4fae4a", 0, 4, 0, 0.04); for (let i = 0; i < 5; i++) box(g, 0.9, 0.35, 0.45, "#5fae5a", -1 + i * 0.5, 3 + (i % 2) * 0.9, 1.45, 0.02); },
  whale: (g) => { box(g, 6, 2.2, 2.4, "#3d6fa8", 0, 1.1, 0, 0.05); box(g, 5.6, 0.7, 2.2, "#c9d8e8", 0.1, 0.35, 0, false); box(g, 1.4, 0.4, 2.8, "#3d6fa8", -3.6, 1.6, 0, 0.04); box(g, 0.3, 0.3, 0.1, "#111", 2.3, 1.5, 1.22, false); },
  rubble: (g) => { [[-0.9, 0.3, 0.5], [0.6, -0.2, -0.6], [0.2, 0.7, 0.9], [-0.4, -0.8, -0.3], [1.1, 0.6, 0.2]].forEach(([x, z, r], i) => { const b = box(g, 1.1 - i * 0.12, 0.35, 0.8, i % 2 ? "#3a4660" : "#4a5a78", x, 0.12, z); b.rotation.set(r * 0.5, r, r * 0.4); }); box(g, 3.4, 0.03, 0.12, "#0a0c14", 0, 0.02, 0, false).rotation.y = 0.5; box(g, 2.4, 0.03, 0.1, "#0a0c14", 0.6, 0.02, 0.4, false).rotation.y = -0.7; },
  crate: (g) => { box(g, 1.6, 1.6, 1.6, "#b07a45", 0, 0.8, 0, 0.04); box(g, 1.65, 0.2, 1.65, "#8a5a33", 0, 1.3, 0, false); },
  phone: (g) => { box(g, 0.5, 0.9, 0.1, "#1b1b1f", 0, 0.2, 0, 0.03); box(g, 0.42, 0.75, 0.02, "#5fd0ff", 0, 0.2, 0.06, false); },
  book: (g) => { box(g, 0.9, 1.1, 0.25, "#c0392b", 0, 0.2, 0, 0.03); box(g, 0.8, 1.0, 0.2, "#f5efe0", 0.06, 0.2, 0, false); },
  cake: (g) => { cyl(g, 0.6, 0.5, "#f5d0dc", 0, 0.2, 0.2); cyl(g, 0.62, 0.12, "#ffffff", 0, 0.5, 0.2); box(g, 0.08, 0.3, 0.08, "#ffd21f", 0, 0.75, 0.2, false); },
  candy: (g) => { box(g, 0.08, 0.9, 0.08, "#ffffff", 0, 0.3, 0, false); cyl(g, 0.38, 0.12, "#ff5fa2", 0, 0.9, 0, 20).rotation.x = Math.PI / 2; },
  ball: (g) => { ball(g, 0.45, "#e8553a", 0, 0.2, 0.3); },
  umbrella: (g) => { box(g, 0.08, 2.2, 0.08, "#2b2b2b", 0, 1.0, 0, false); const c = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.8, 8), toon("#3d8fd6")); c.position.y = 2.2; ink(c, 3.2, 0.8, 3.2, 0.04); g.add(c); },
  money: (g) => { for (let i = 0; i < 3; i++) box(g, 0.9, 0.06, 0.45, "#5fae5a", 0, 0.1 + i * 0.07, 0.2, 0.02); },
  trophy: (g) => { cyl(g, 0.3, 0.15, "#6b4a2b", 0, 0, 0.2); box(g, 0.12, 0.4, 0.12, "#f2c230", 0, 0.25, 0.2, false); cyl(g, 0.35, 0.5, "#f2c230", 0, 0.65, 0.2); },
  flower: (g) => { box(g, 0.06, 0.9, 0.06, "#3f8f3a", 0, 0.4, 0.2, false); ball(g, 0.22, "#ff5fa2", 0, 0.95, 0.2); ball(g, 0.1, "#ffd21f", 0, 0.95, 0.38); },
  gift: (g) => { box(g, 0.8, 0.8, 0.8, "#7a5cff", 0, 0.3, 0.3, 0.03); box(g, 0.84, 0.82, 0.15, "#ffd21f", 0, 0.3, 0.3, false); },
  icecream: (g) => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 8), toon("#d9a35a")); c.rotation.x = Math.PI; c.position.y = 0.1; g.add(c); ball(g, 0.3, "#ffb3cf", 0, 0.55, 0); },
  pizza: (g) => { box(g, 0.9, 0.08, 0.9, "#f0b44c", 0, 0.1, 0.3, 0.03); ball(g, 0.1, "#c0392b", 0.2, 0.16, 0.3); ball(g, 0.1, "#c0392b", -0.2, 0.16, 0.45); },
  cup: (g) => { cyl(g, 0.25, 0.5, "#ffffff", 0, 0.2, 0.2); },
  sword: (g) => { box(g, 0.2, 0.4, 0.2, "#6b4a2b", 0, 0, 0, 0.02); box(g, 0.5, 0.1, 0.15, "#888", 0, 0.25, 0, 0.02); box(g, 0.14, 1.8, 0.06, "#d0d8e0", 0, 1.2, 0, 0.02); },
  wand: (g) => { box(g, 0.08, 1.2, 0.08, "#2b2b2b", 0, 0.5, 0, false); ball(g, 0.15, "#ffd21f", 0, 1.15, 0); },
  balloon: (g) => { box(g, 0.02, 2.5, 0.02, "#ffffff", 0, 1.2, 0, false); ball(g, 0.6, "#e0304a", 0, 2.8, 0); },
  broom: (g) => { box(g, 0.1, 2.4, 0.1, "#8a5a33", 0, 0.6, 0, false); box(g, 0.6, 0.6, 0.25, "#d9b25a", 0, -0.7, 0, 0.03); },
  megaphone: (g) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.45, 0.9, 12), toon("#f2f2f2")); c.rotation.x = Math.PI / 2; c.position.z = 0.5; ink(c, 0.9, 0.9, 0.9, 0.03); g.add(c); },
  clipboard: (g) => { box(g, 0.8, 1.0, 0.08, "#a8743f", 0, 0.2, 0.1, 0.03); box(g, 0.65, 0.8, 0.02, "#ffffff", 0, 0.15, 0.15, false); },
  burger: (g) => { cyl(g, 0.4, 0.15, "#d9a35a", 0, 0, 0.2); cyl(g, 0.42, 0.12, "#5a3420", 0, 0.13, 0.2); cyl(g, 0.4, 0.18, "#d9a35a", 0, 0.28, 0.2); },
  donut: (g) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.15, 8, 16), toon("#ff8fc0")); m.position.set(0, 0.3, 0.2); g.add(m); },
  key: (g) => { box(g, 0.1, 0.7, 0.06, "#f2c230", 0, 0.2, 0.1, false); ball(g, 0.2, "#f2c230", 0, 0.6, 0.1); },
  clock: (g) => { cyl(g, 0.5, 0.15, "#ffffff", 0, 0.4, 0.3, 20).rotation.x = Math.PI / 2; box(g, 0.05, 0.35, 0.02, "#111", 0, 0.5, 0.4, false); },
  heart: (g) => { ball(g, 0.3, "#e0304a", -0.18, 0.5, 0.2); ball(g, 0.3, "#e0304a", 0.18, 0.5, 0.2); const c = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.6, 4), toon("#e0304a")); c.rotation.z = Math.PI; c.position.set(0, 0.2, 0.2); g.add(c); },
  backpack: (g) => { box(g, 1.2, 1.4, 0.6, "#3d8fd6", 0, 0.3, -0.3, 0.03); },
  lamp: (g) => { box(g, 0.1, 1.0, 0.1, "#2b2b2b", 0, 0.4, 0, false); box(g, 0.4, 0.4, 0.4, toon("#ffd98a", 0.8), 0, 1.0, 0, 0.03); },
  shovel: (g) => { box(g, 0.1, 2.0, 0.1, "#8a5a33", 0, 0.6, 0, false); box(g, 0.5, 0.6, 0.08, "#9aa4ad", 0, -0.6, 0, 0.03); },
  // --- Final Seconds: held survival gear
  rope: (g) => { for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.08, 6, 16), toon("#d9b25a")); t.position.set(0, 0.3, 0.25 + i * 0.05); g.add(t); } },
  flare: (g) => { box(g, 0.2, 0.9, 0.2, "#e0302a", 0, 0.3, 0.1, 0.02); ball(g, 0.28, "#ffd8a0", 0, 0.9, 0.1).material = toon("#ffb070", 1.2); },
  lifejacket: (g) => { box(g, 1.4, 1.2, 0.5, "#ff7a1a", 0, 0.3, 0.3, 0.03); box(g, 1.42, 0.15, 0.52, "#e9e9e9", 0, 0.4, 0.3, false); },
  map: (g) => { box(g, 1.2, 0.9, 0.04, "#e9dcb8", 0, 0.3, 0.2, 0.02); box(g, 0.5, 0.05, 0.05, "#c0392b", 0.1, 0.35, 0.23, false); },
  bottle: (g) => { cyl(g, 0.22, 0.8, "#7ac8f0", 0, 0.3, 0.15); cyl(g, 0.12, 0.15, "#2f5a8a", 0, 0.78, 0.15); },
  match: (g) => { box(g, 0.06, 0.7, 0.06, "#e9d2a0", 0, 0.3, 0.15, false); ball(g, 0.1, "#c0392b", 0, 0.68, 0.15); ball(g, 0.16, "#ffb030", 0, 0.86, 0.15); },
  knife: (g) => { box(g, 0.16, 0.45, 0.16, "#3a2a1a", 0, 0.1, 0.1, 0.02); box(g, 0.1, 0.7, 0.04, "#d0d8e0", 0, 0.65, 0.1, 0.02); },
  whistle: (g) => { box(g, 0.5, 0.25, 0.25, "#ff7a1a", 0, 0.3, 0.2, 0.02); },
  compass: (g) => { cyl(g, 0.35, 0.12, "#c9a35a", 0, 0.3, 0.2, 16).rotation.x = Math.PI / 2; box(g, 0.05, 0.4, 0.02, "#e0302a", 0, 0.3, 0.28, false); },
  flashlight: (g) => { cyl(g, 0.14, 0.9, "#2b2b2b", 0, 0.3, 0.15).rotation.x = Math.PI / 2; ball(g, 0.16, "#fff6c0", 0, 0.3, 0.62); },
  extinguisher: (g) => { cyl(g, 0.3, 1.2, "#d02a20", 0, 0.1, 0.25); box(g, 0.3, 0.2, 0.3, "#2b2b2b", 0, 0.8, 0.25, 0.02); },
  // --- Final Seconds: animals and hazards placed in a set (scaled x2.2 by placeProp)
  shark: (g) => { box(g, 3.2, 0.9, 1.0, "#6f7f8c", 0, 0.1, 0, 0.04); box(g, 2.8, 0.3, 0.9, "#e9eef2", 0.1, -0.3, 0, false); const fin = box(g, 0.9, 1.0, 0.18, "#5f6f7c", 0.2, 0.9, 0, 0.03); fin.rotation.z = -0.4; box(g, 0.3, 1.0, 0.15, "#5f6f7c", -1.8, 0.3, 0, 0.03); box(g, 0.12, 0.12, 0.05, "#111", 1.3, 0.3, 0.5, false); },
  bear: (g) => { box(g, 2.2, 1.4, 1.2, "#6b4428", 0, 1.3, 0, 0.04); box(g, 0.9, 0.9, 0.9, "#6b4428", 1.4, 1.7, 0, 0.04); box(g, 0.4, 0.35, 0.5, "#a07850", 1.95, 1.55, 0, 0.03); box(g, 0.2, 0.2, 0.1, "#111", 2.15, 1.6, 0, false); for (const [x, z] of [[-0.7, 0.4], [0.7, 0.4], [-0.7, -0.4], [0.7, -0.4]]) box(g, 0.4, 0.8, 0.4, "#5a3820", x, 0.4, z, 0.03); box(g, 0.25, 0.25, 0.15, "#5a3820", 1.3, 2.25, 0.3, false); box(g, 0.25, 0.25, 0.15, "#5a3820", 1.3, 2.25, -0.3, false); },
  croc: (g) => { box(g, 3.4, 0.5, 0.9, "#4a6a30", 0, 0.3, 0, 0.04); box(g, 1.3, 0.35, 0.6, "#4a6a30", 2.3, 0.25, 0, 0.03); box(g, 1.6, 0.3, 0.4, "#4a6a30", -2.4, 0.2, 0, 0.03); box(g, 0.12, 0.12, 0.1, "#ffd21f", 1.8, 0.6, 0.25, false); },
  snake: (g) => { for (let i = 0; i < 8; i++) box(g, 0.5, 0.3, 0.3, i % 2 ? "#6a7a2a" : "#3a4a1a", -1.6 + i * 0.45, 0.15, Math.sin(i * 0.9) * 0.3, 0.02); box(g, 0.45, 0.6, 0.3, "#6a7a2a", 2.0, 0.4, 0, 0.02); },
  bees: (g) => { const sw = new THREE.Group(); g.add(sw); for (let i = 0; i < 26; i++) { const b = box(sw, 0.16, 0.12, 0.12, i % 3 ? "#ffd21f" : "#1b1b1f", 0, 0, 0, false); b.userData.k = i; } g.userData.anim = (f: number) => { sw.children.forEach((b, i) => b.position.set(Math.sin(f * 0.21 + i * 2.1) * 1.1, 1.6 + Math.sin(f * 0.17 + i) * 0.7, Math.cos(f * 0.19 + i * 1.3) * 1.1)); }; },
  hippo: (g) => { box(g, 3.0, 1.8, 1.8, "#7a6a80", 0, 1.3, 0, 0.05); box(g, 1.3, 1.1, 1.4, "#8a7a90", 1.9, 1.3, 0, 0.04); box(g, 0.7, 0.4, 1.3, "#e0a0a8", 2.5, 1.0, 0, 0.03); for (const [x, z] of [[-1, 0.6], [1, 0.6], [-1, -0.6], [1, -0.6]]) box(g, 0.5, 0.7, 0.5, "#6a5a70", x, 0.35, z, 0.03); },
  moose: (g) => { box(g, 2.4, 1.3, 1.0, "#5a3a22", 0, 2.1, 0, 0.04); box(g, 0.7, 1.2, 0.6, "#5a3a22", 1.4, 2.7, 0, 0.04); box(g, 0.9, 0.5, 0.5, "#4a2a18", 1.9, 3.1, 0, 0.03); box(g, 0.2, 0.2, 1.8, "#d9c49a", 1.5, 3.6, 0, 0.03); for (const [x, z] of [[-0.9, 0.3], [0.9, 0.3], [-0.9, -0.3], [0.9, -0.3]]) box(g, 0.3, 1.5, 0.3, "#3a2414", x, 0.75, z, 0.03); },
  boulder: (g) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), toon("#7a736c")); m.position.y = 1.4; m.castShadow = true; ink(m, 2.8, 2.8, 2.8, 0.04); g.add(m); g.userData.anim = (f: number) => { m.rotation.z = -f * 0.08; }; },
  wave: (g) => { box(g, 1.6, 3.2, 14, "#2a6f8f", 0, 1.6, 0, 0.05); box(g, 1.4, 0.5, 14, "#e9f4f8", 0.4, 3.3, 0, 0.03); box(g, 1.0, 0.4, 14, "#e9f4f8", 1.1, 3.0, 0, false); },
  tornado: (g) => { const t = new THREE.Group(); g.add(t); for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5 + i * 0.32, 0.35 + i * 0.32, 1.2, 10), toon(i % 2 ? "#6a6e78" : "#7c808a")); c.position.y = 0.6 + i * 1.15; t.add(c); } g.userData.anim = (f: number) => { t.children.forEach((c, i) => { c.rotation.y = f * 0.3; c.position.x = Math.sin(f * 0.1 + i * 0.5) * 0.25 * i * 0.3; }); }; },
  fire: (g) => { const fl: THREE.Mesh[] = []; [["#ff5a1f", 0.9, 2.2, 0, 0], ["#ffb030", 0.6, 1.6, 0.4, 0.3], ["#ff7a1a", 0.7, 1.9, -0.5, -0.2], ["#ffe070", 0.35, 1.0, 0.1, 0.4]].forEach(([c, r, h, x, z]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r as number, h as number, 6), toon(c as string, 1.0)); m.position.set(x as number, (h as number) / 2, z as number); g.add(m); fl.push(m); }); box(g, 1.6, 0.25, 0.3, "#3a2414", 0, 0.12, 0, 0.02); g.userData.anim = (f: number) => fl.forEach((m, i) => { m.scale.y = 0.8 + 0.3 * Math.abs(Math.sin(f * 0.5 + i * 1.7)); m.rotation.y = f * 0.1 * (i % 2 ? 1 : -1); }); },
  crack: (g) => { for (let i = 0; i < 6; i++) { const b = box(g, 1.6, 0.05, 0.35, "#111", -4 + i * 1.5, 0.04, Math.sin(i * 1.7) * 0.35, false); b.rotation.y = Math.sin(i * 2.3) * 0.4; } },
  raft: (g) => { for (let i = 0; i < 5; i++) cyl(g, 0.22, 2.6, "#a07850", -0.9 + i * 0.45, 0.2, 0, 10).rotation.x = Math.PI / 2; },
  log: (g) => { cyl(g, 0.35, 3.2, "#7a5233", 0, 0.35, 0, 10).rotation.z = Math.PI / 2; },
  car: (g) => { box(g, 2.8, 0.7, 1.4, "#2a5a8a", 0, 0.55, 0, 0.04); box(g, 1.6, 0.6, 1.3, "#9fd3f0", -0.1, 1.15, 0, 0.03); for (const [x, z] of [[-0.9, 0.7], [0.9, 0.7], [-0.9, -0.7], [0.9, -0.7]]) { const w = cyl(g, 0.3, 0.2, "#1b1b1f", x, 0.3, z, 10); w.rotation.x = Math.PI / 2; } },
  fish: (g) => { box(g, 0.9, 0.4, 0.2, "#ff9a3c", 0, 0.2, 0.2, 0.03); box(g, 0.3, 0.5, 0.1, "#ff9a3c", -0.55, 0.2, 0.2, 0.03); },
};
export const PROPS = Object.keys(P);

export const makeProp = (name: string): THREE.Group => {
  const g = new THREE.Group();
  const [kind, ...rest] = name.split(":");
  if (kind === "sign") {
    // sign:TEXT  -> a picket sign held up
    box(g, 0.12, 2.2, 0.12, "#8a5a33", 0, 0.8, 0, false);
    sign(g, (rest.join(":") || "!").toUpperCase(), "#fffbe8", "#1b1b1f", 2.6, 1.4, 0, 2.3, 0.1, 0, 70);
    return g;
  }
  (P[kind] ?? P.phone)(g);
  return g;
};
