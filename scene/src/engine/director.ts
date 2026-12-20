// Turns a Plan + word timings into a posed scene for every frame: which set, who stands where, faces, poses,
// the camera, stickers and effects. Camera grammar (smooth glides, every hold creeps in, kicks on impacts) is
// adapted from playlikemen/roblox-reels-skill (MIT).
import * as THREE from "three";
import { smooth, makeSticker, poseSticker, Sticker as Spr, rng } from "./kit";
import { World, SetDef } from "./world";
import { Char, Expr, Pose, HAT_H } from "./chars";
import { Plan, Shot, Act, Word, FPS, Spot, CrowdAct } from "./plan";

type V = [number, number, number];
const v3 = (a: V) => new THREE.Vector3(a[0], a[1], a[2]);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type CharState = { scale: number; neck: number; stack: number; stackColor: string; tint: string | null; prop: string; lift: number; sink?: number; aura: string };
const DEF_STATE: CharState = { scale: 1, neck: 0, stack: 0, stackColor: "#a07c5b", tint: null, prop: "", lift: 0, aura: "" };
type PlacedProp = { obj: THREE.Group; set: string; from: number; until: number; a: [number, number]; b: [number, number] };

export type ResolvedShot = Shot & { a: number; b: number; set: string; idx: number;
  state: Record<string, CharState>; prev: Record<string, CharState>; crowdState: CrowdAct; };

export const wordFrame = (words: Word[], line: number, w = 0) => {
  const ws = words.filter((x) => x.line === line);
  if (!ws.length) return 0;
  const x = ws[Math.min(Math.max(0, w), ws.length - 1)];
  return Math.round(x.s * FPS);
};

export const resolveShots = (plan: Plan, words: Word[], total: number): ResolvedShot[] => {
  const out: ResolvedShot[] = [];
  let set = "studio";
  const st: Record<string, CharState> = {};
  let crowd: CrowdAct = { mood: "hidden" };
  plan.shots.forEach((s, i) => {
    const a = i === 0 ? 0 : Math.max(0, wordFrame(words, s.line, s.w ?? 0) - 2);
    set = s.set ?? set;
    const prev: Record<string, CharState> = {};
    for (const [id, x] of Object.entries(st)) prev[id] = { ...x };
    for (const [id, act] of Object.entries(s.acts ?? {})) {
      const cur = st[id] ?? { ...DEF_STATE };
      prev[id] = prev[id] ?? { ...cur };
      if (act.scale !== undefined) cur.scale = act.scale;
      if (act.neck !== undefined) cur.neck = act.neck;
      if (act.stack !== undefined) cur.stack = act.stack;
      if (act.stackColor !== undefined) cur.stackColor = act.stackColor;
      if (act.tint !== undefined) cur.tint = act.tint;
      if (act.prop !== undefined) cur.prop = act.prop;
      if (act.lift !== undefined) cur.lift = act.lift;
      if (act.sink !== undefined) cur.sink = act.sink;
      if (act.aura !== undefined) cur.aura = act.aura;
      st[id] = cur;
    }
    if (s.crowd) crowd = { ...crowd, ...s.crowd };
    const snap: Record<string, CharState> = {};
    for (const [id, x] of Object.entries(st)) snap[id] = { ...x };
    out.push({ ...s, a, b: total, set, idx: i, state: snap, prev, crowdState: { ...crowd } });
  });
  // keep cuts in order even if the plan lists a shot slightly early
  for (let i = 1; i < out.length; i++) if (out[i].a <= out[i - 1].a) out[i].a = out[i - 1].a + 6;
  for (let i = 0; i < out.length; i++) out[i].b = i + 1 < out.length ? out[i + 1].a : total;
  return out;
};

const present = (s: Shot) => {
  const ids = new Set<string>();
  if (s.on && s.on !== "crowd") ids.add(s.on);
  if (s.with && s.with !== "crowd") ids.add(s.with);
  for (const k of Object.keys(s.acts ?? {})) ids.add(k);
  return [...ids];
};

const spotXZ = (set: SetDef, at: Spot | undefined, fallback: string): [number, number] => {
  if (Array.isArray(at)) return at;
  return set.spots[at ?? fallback] ?? set.spots[fallback] ?? [0, 0];
};

export class Director {
  shots: ResolvedShot[];
  stickers: Spr[] = [];
  props: PlacedProp[] = [];
  lying = new Set<string>();
  flashes: number[] = [];
  constructor(public w: World, public plan: Plan, public words: Word[], public total: number) {
    this.shots = resolveShots(plan, words, total);
    this.shots.forEach((s, i) => {
      if (s.props) {
        // a prop stays until the set changes or a later shot in the same set lists its own props
        let until = i + 1;
        while (until < this.shots.length && this.shots[until].set === s.set && !this.shots[until].props) until++;
        const set = w.sets[s.set];
        for (const p of s.props) {
          const a = spotXZ(set, p.at, "c");
          let b = p.to !== undefined ? spotXZ(set, p.to, "c") : a;
          if (b !== a) {
            // stop short of the target spot so a charging animal or a wave doesn't swallow the cast standing there
            const dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz), k = d > 4.5 ? (d - 4.5) / d : 0;
            b = [a[0] + dx * k, a[1] + dz * k];
          }
          const obj = w.placeProp(s.set, p.name, a[0], a[1], p.scale ?? 1);
          if (b !== a) obj.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]) - Math.PI / 2;
          this.props.push({ obj, set: s.set, from: i, until, a, b });
        }
      }
      if (s.fx?.includes("flash") || s.fx?.includes("lightning")) this.flashes.push(s.a);
    });
  }
  private cur = 0;
  focus = 10; aperture = 0.3;
  lastState(id: string) { return this.shots[this.cur]?.state[id]; }
  shotAt(f: number) { let i = 0; while (i + 1 < this.shots.length && this.shots[i + 1].a <= f) i++; return i; }

  /** world position (feet) and size of a character in the current shot */
  private subj(id: string | undefined) {
    const c = id ? this.w.cast[id] : undefined;
    if (!c) return null;
    c.root.updateMatrixWorld(true);
    const st = this.shots[this.cur].state[id!] ?? DEF_STATE;
    const h = (5.4 + st.neck + c.headTop + st.stack * HAT_H) * st.scale * 0.9 + 0.6 + st.lift;
    const p = c.root.position.clone();
    const head = c.headWorld();
    const ry = c.root.rotation.y;
    return { c, p, head, h, sc: st.scale, dir: new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)) };
  }

  camFor(s: ResolvedShot, f: number) {
    const set = this.w.sets[s.set];
    const O = new THREE.Vector3(set.ox, 0, 0);
    const t = (f - s.a) / Math.max(1, s.b - s.a);
    const A = this.subj(s.on), B = this.subj(s.with);
    let p: THREE.Vector3, l: THREE.Vector3, fov = 50, creep = 0.0016;
    const toward = (from: THREE.Vector3, d: THREE.Vector3, k: number) => from.clone().add(d.clone().multiplyScalar(k));
    const frontDir = (x: typeof A) => {
      // camera sits in front of the subject; for a subject turned away from the lens, stay on the lens side
      if (!x) return new THREE.Vector3(0, 0, 1);
      const d = x.dir.clone(); if (d.z < 0.2) d.z = 0.2; d.normalize();
      const other = x === A ? B : x === B ? A : null;
      if (other) {
        // facing the other character: swing the lens off their line so they don't block the shot
        const to = other.p.clone().sub(x.p).setY(0); const dist = to.length(); to.normalize();
        if (dist < 12 && d.dot(to) > 0.35) { const side = to.x > 0 ? 1 : -1; const a = side * 1.05; const c = Math.cos(a), sn = Math.sin(a);
          const nx = d.x * c - d.z * sn, nz = d.x * sn + d.z * c; d.set(nx, 0, Math.max(0.2, nz)).normalize(); }
      }
      return d;
    };
    const type = s.cam ?? (A ? "medium" : "wide");
    switch (type) {
      case "drone": p = O.clone().add(new THREE.Vector3(0, 26, 20)); l = O.clone().add(new THREE.Vector3(0, 0, -4)); fov = 55; break;
      case "medium": if (!A) { p = O.clone().add(v3(set.wide.p)); l = O.clone().add(v3(set.wide.l)); break; }
        { const d = frontDir(A); p = toward(A.p, d, 6 + A.h * 0.55).add(new THREE.Vector3(0.6, A.h * 0.72, 0)); l = A.p.clone().add(new THREE.Vector3(0, A.h * 0.62, 0)); } break;
      case "close": if (A && this.lying.has(s.on!)) { p = A.p.clone().add(new THREE.Vector3(0.5, 6.5, 4.5)); l = A.p.clone().add(new THREE.Vector3(0, 0.4, 0)); fov = 50; break; }
        if (!A) { p = O.clone().add(v3(set.wide.p)); l = O.clone().add(v3(set.wide.l)); break; }
        { const d = frontDir(A); p = toward(A.head, d, 7.2 * A.sc).add(new THREE.Vector3(0.3 * A.sc, 0.25 * A.sc, 0)); l = A.head.clone().add(new THREE.Vector3(0, -0.3 * A.sc, 0)); /* face mid-frame, under the clock */ fov = 46; creep = 0.0028; } break;
      case "two": { const a = A?.p ?? O, b = B?.p ?? O.clone().add(new THREE.Vector3(4, 0, 0));
        const m = a.clone().add(b).multiplyScalar(0.5); const hh = Math.max(A?.h ?? 5, B?.h ?? 5); const dist = a.distanceTo(b);
        // tight dialogue framing: both faces near the frame edges, waist up, eye-level lens
        fov = 42; p = m.clone().add(new THREE.Vector3(0, hh * 0.8, Math.max(8, (dist / 2 + 1.5) / 0.216, hh * 1.25))); l = m.clone().add(new THREE.Vector3(0, hh * 0.68, 0)); } break;
      case "ots": if (!A || !B) { p = O.clone().add(v3(set.wide.p)); l = O.clone().add(v3(set.wide.l)); break; }
        { const d = A.p.clone().sub(B.p).setY(0).normalize(); const side = new THREE.Vector3(d.z, 0, -d.x);
          p = B.head.clone().add(d.clone().multiplyScalar(-2.6)).add(side.multiplyScalar(1.3)).add(new THREE.Vector3(0, 0.7, 0)); l = A.head.clone(); fov = 46; } break;
      case "low": if (!A) { p = O.clone().add(new THREE.Vector3(0, 1, 14)); l = O.clone().add(new THREE.Vector3(0, 8, -6)); fov = 60; break; }
        { const d = frontDir(A); p = toward(A.p, d, 4 + A.h * 0.75).add(new THREE.Vector3(0.4, 0.9, 0)); l = A.p.clone().add(new THREE.Vector3(0, A.h * 0.72, 0)); fov = 62; } break;
      case "top": { const c = A?.p ?? O; p = c.clone().add(new THREE.Vector3(0.01, (A?.h ?? 5) + 10, 7)); l = c.clone(); fov = 50; } break;
      case "pov": if (!A || !B) { p = O.clone().add(v3(set.wide.p)); l = O.clone().add(v3(set.wide.l)); break; }
        p = A.head.clone().add(new THREE.Vector3(0, 0.2, 0)); l = B.head.clone(); fov = 58; break;
      case "crane": case "pull": case "push": {
        const X = A ?? { p: O.clone(), head: O.clone().add(new THREE.Vector3(0, 5, 0)), h: 6, sc: 1, dir: new THREE.Vector3(0, 0, 1) } as any;
        const d = frontDir(X);
        const pc = toward(X.head, d, 5.4 * X.sc).add(new THREE.Vector3(0, 0.3, 0)), lc = X.head.clone();
        let p2: THREE.Vector3, l2: THREE.Vector3;
        if (type === "crane") { p2 = toward(X.p, d, X.h * 0.55 + 6).add(new THREE.Vector3(0, X.h + 1.5, 0)); l2 = X.p.clone().add(new THREE.Vector3(0, X.h * 0.92, 0)); }
        else { p2 = toward(X.p, d, 14 + X.h * 0.8).add(new THREE.Vector3(0, 6 + X.h * 0.6, 0)); l2 = X.p.clone().add(new THREE.Vector3(0, X.h * 0.5, 0)); }
        const k = smooth(Math.min(1, t * 1.25));
        const [pa, la, pb, lb] = type === "push" ? [p2, l2, pc, lc] : [pc, lc, p2, l2];
        p = pa.clone().lerp(pb, k); l = la.clone().lerp(lb, k); fov = 52; creep = 0; break;
      }
      default: p = O.clone().add(v3(set.wide.p)); l = O.clone().add(v3(set.wide.l)); fov = 54; break;
    }
    if (set.sink) p.y = Math.max(p.y, 0.9);  // never dip the lens under open water (the surface is one-sided)
    if (set.interior) {
      // stay inside the room (walls at x = +-15, back wall z = -13, front wall z = +27, ceiling y = 15)
      const lx = p.x - O.x; p.x = O.x + Math.max(-13.5, Math.min(13.5, lx));
      p.z = Math.max(-11.5, Math.min(25.5, p.z)); p.y = Math.max(0.6, Math.min(13.4, p.y));
    }
    if (s.fx?.includes("slowpush")) creep = 0.006;
    p.lerp(l, Math.min(0.3, creep * (f - s.a)));
    if (s.fx?.includes("zoom")) { const z = f - s.a; if (z < 6) fov = lerp(fov + 22, fov, smooth(z / 6)); }
    let kick = 0;
    if (s.fx?.includes("shake")) { const d = f - s.a; if (d >= 0 && d < 9) kick = (d % 2 ? -1 : 1) * (1 - d / 9) * 0.3; }
    for (const fl of this.flashes) { const d = f - fl; if (d >= 0 && d < 7) kick += (d % 2 ? -1 : 1) * (1 - d / 7) * 0.2; }
    if (s.fx?.includes("quake")) kick += Math.sin(f * 2.1) * 0.18 + Math.sin(f * 3.7) * 0.12;
    // depth of field: focus on the subject's face, blur scaled by how tight the shot is
    const tgt = A ? (this.lying.has(s.on!) ? A.p : A.head) : l;
    const focus = p.distanceTo(tgt);
    const ap: Record<string, number> = { close: 0.85, medium: 0.6, two: 0.5, ots: 0.75, low: 0.5, pov: 0.6, push: 0.55, pull: 0.55, crane: 0.45, top: 0.3, wide: 0.22, drone: 0.1 };
    const aperture = ap[type] ?? 0.3;
    // handheld: a slow drift on every shot (Final Seconds is shot like someone is there)
    const hx = Math.sin(f * 0.071) * 0.09 + Math.sin(f * 0.193) * 0.04, hy = Math.sin(f * 0.057 + 1) * 0.07;
    l.x += kick + hx; l.y += kick * 0.6 + hy;
    return { p, l, fov, roll: kick * 0.05 + Math.sin(f * 0.043) * 0.006, focus, aperture };
  }

  update(f: number, cam: THREE.PerspectiveCamera) {
    const w = this.w;
    const si = this.shotAt(f); this.cur = si;
    const s = this.shots[si], set = w.sets[s.set];
    const t = f - s.a, dur = Math.max(1, s.b - s.a);
    const frozen = !!s.fx?.includes("freeze");
    const fr = frozen ? s.a : f;
    // sets: show only the active one (cheap), lights follow it
    for (const x of Object.values(w.sets)) x.root.visible = x === set;
    w.sun.position.set(set.ox + 28, 60, 42); w.sun.target.position.set(set.ox, 0, -4); w.sun.target.updateMatrixWorld();
    w.setMood(set.mood, !!s.fx?.includes("night"), !!s.fx?.includes("dark") || !!s.fx?.includes("underwater"), set.ox);
    // rising water
    set.flood.visible = !!s.fx?.includes("waterrise");
    if (set.flood.visible) set.flood.position.y = lerp(-0.5, 3.4, smooth(Math.min(1, t / Math.max(1, dur * 0.9))));
    // set props: lifetime and movement
    for (const pp of this.props) {
      const on = pp.set === s.set && si >= pp.from && si < pp.until;
      pp.obj.visible = on; if (!on) continue;
      const k = si === pp.from ? smooth(Math.min(1, t / Math.max(1, dur * 0.85))) : 1;
      pp.obj.position.set(lerp(pp.a[0], pp.b[0], k), 0, lerp(pp.a[1], pp.b[1], k));
      const an = pp.obj.userData.anim as ((f: number) => void) | undefined; if (an) an(fr);
    }
    set.floor.material = s.fx?.includes("lava") ? w.lavaMat : set.floorMat;
    if (s.fx?.includes("lava")) w.lavaMat.emissiveIntensity = 0.5 + 0.25 * Math.sin(f * 0.3);
    if (s.board && set.board) w.setBoard(set, s.board);
    // cast
    const ids = present(s);
    const onIds = new Set(ids);
    for (const [id, c] of Object.entries(w.cast)) {
      c.rest();
      if (!onIds.has(id)) { c.root.visible = false; continue; }
      c.root.visible = true;
      const act: Act = s.acts?.[id] ?? {};
      const fallback = id === s.on ? "c" : id === s.with ? (s.on ? "r" : "c") : "l";
      const [x, z] = spotXZ(set, act.at, fallback);
      const stN0 = s.state[id] ?? DEF_STATE, stP0 = s.prev[id] ?? stN0;
      const g0 = act.grow ? smooth(Math.min(1, t / Math.min(dur, 24))) : 1;
      const spotName = typeof act.at === "string" ? act.at : fallback;
      const sinkN = stN0.sink ?? (set.lifts?.[spotName] !== undefined ? 0 : set.sink ?? 0), sinkP = stP0.sink ?? sinkN;
      let y = lerp(stP0.lift, stN0.lift, g0) + (set.lifts?.[spotName] ?? 0) - lerp(sinkP, sinkN, g0) * 4.4;
      const floating = act.pose === "float" && (set.sink ?? 0) > 0.3;  // in open water, float means on your back
      if (floating) y = -0.75 + Math.sin(f * 0.08) * 0.1;
      c.root.position.set(set.ox + x, y, z);
      const stN = s.state[id] ?? DEF_STATE, stP = s.prev[id] ?? stN;
      const g = act.grow ? smooth(Math.min(1, t / Math.min(dur, 24))) : 1;
      const sc = lerp(stP.scale, stN.scale, g);
      c.root.scale.setScalar(sc);
      c.setNeck(lerp(stP.neck, stN.neck, g));
      const nStack = Math.round(lerp(stP.stack, stN.stack, g));
      const since = act.grow && stN.stack > stP.stack ? Math.floor((t % 6)) : 99;
      c.setStack(nStack, stN.stackColor, since, fr);
      c.setTint(stN.tint); c.setProp(stN.prop);
      c.setAura(stN.aura, fr);
      // facing
      const face = act.face ?? (id === s.on && s.with ? s.with : id === s.with && s.on ? s.on : "cam");
      if (face === "cam") c.root.rotation.y = 0.15 * (x > 0 ? -1 : 1);
      else if (face === "away") c.root.rotation.y = Math.PI;
      else if (w.cast[face] && onIds.has(face)) {
        const [ox, oz] = spotXZ(set, s.acts?.[face]?.at, face === s.on ? "c" : face === s.with ? (s.on ? "r" : "c") : "l");
        c.root.rotation.y = Math.atan2(ox - x, oz - z);
        // dialogue shots: turn 3/4 so both faces still read on camera
        if ((s.cam ?? "") === "two") c.root.rotation.y *= 0.55;
      } else c.root.rotation.y = 0;
      const pose: Pose = floating ? "lie" : act.pose ?? "idle";
      if (pose === "lie" || pose === "fall") this.lying.add(id); else this.lying.delete(id);
      if (!frozen) c.pose(pose, t, f, id.length);
      if (!frozen && pose === "idle") c.hips.position.y = Math.sin(f * 0.09 + id.length) * 0.03;
      const e: Expr = ((act.expr as string) === "scared" ? "shocked" : act.expr) ?? (id === s.on ? "smile" : "neutral");  // "scared" is a pose; as a face it reads as shocked
      const talk = !!act.talk && !frozen && ((f >> 2) & 1) === 0;
      const blink = !frozen && e !== "wink" && ((f + id.length * 13) % 71) < 3;
      c.setFace(e, talk, blink);
    }
    // a set prop never stands inside a cast member: push it behind them
    for (const pp of this.props) {
      if (!pp.obj.visible) continue;
      for (const id of ids) {
        const cp = w.cast[id].root.position, lx = cp.x - set.ox;
        if (Math.hypot(pp.obj.position.x - lx, pp.obj.position.z - cp.z) < 3.4) pp.obj.position.z = cp.z - 3.6;
      }
    }
    const ca = this.camFor(s, f);
    const castPos = ids.map((id) => w.cast[id].root.position.clone());
    // crowd
    const cs = s.crowdState, mood = cs.mood ?? "walk";
    const showCrowd = mood !== "hidden" && !(set.interior && s.crowd === undefined && mood === "walk");
    const target = ids.length ? w.cast[ids[0]].root.position : new THREE.Vector3(set.ox, 0, 0);
    const r = rng(7 + si);
    w.crowd.forEach((c, i) => {
      c.rest();
      if (!showCrowd || i >= set.crowdRing.length) { c.root.visible = false; return; }
      c.root.visible = true;
      const seed = c.root.userData.seed as number;
      let [x, z] = set.crowdRing[i];
      const rr = (pair?: [number, number]) => pair ? pair[0] + ((seed * 7.3) % 1) * (pair[1] - pair[0]) : 0;
      c.root.scale.setScalar(cs.scale ? rr(cs.scale) : 1);
      c.setNeck(cs.neck ? rr(cs.neck) : 0);
      c.setStack(cs.stack ? Math.round(rr(cs.stack)) : 0, cs.stackColor ?? ["#5a6e8c", "#8c5a5a", "#5a8c6e", "#8c7a5a", "#6e5a8c"][i % 5], 99, f + seed);
      c.setTint(cs.tint ?? null); c.setProp(cs.prop ?? "");
      let e: Expr = cs.expr ?? (["smile", "neutral", "bored", "smug"] as Expr[])[i % 4];
      let pose: Pose = "idle";
      if (mood === "walk") { const a = (frozen ? s.a : f) * 0.012 + seed; x += Math.cos(a) * 1.2; z += Math.sin(a) * 1.2; c.root.rotation.y = -a + Math.PI; pose = "walk"; }
      else if (mood === "run") { const a = (frozen ? s.a : f) * 0.05 + seed; x += Math.cos(a) * 2.5; z += Math.sin(a) * 2.5; c.root.rotation.y = -a + Math.PI; pose = "run"; e = cs.expr ?? "shocked"; }
      else {
        c.root.rotation.y = Math.atan2(target.x - (set.ox + x), target.z - z);
        if (mood === "cheer") { pose = "cheer"; e = cs.expr ?? "grin"; }
        if (mood === "shocked") { e = cs.expr ?? (i % 2 ? "shocked" : "awe"); if (i % 3 === 0) pose = "scared"; }
        if (mood === "laugh") { pose = i % 2 ? "cheer" : "idle"; e = cs.expr ?? "grin"; }
        if (mood === "scared") { pose = "scared"; e = cs.expr ?? "nervous"; }
        if (mood === "dance") { pose = "dance"; e = cs.expr ?? "grin"; }
        if (mood === "sleep") { pose = "idle"; e = "sleepy"; }
        if (mood === "frozen") { e = cs.expr ?? "suspicious"; }
        if (mood === "watch") e = cs.expr ?? (["suspicious", "neutral", "smile"] as Expr[])[i % 3];
      }
      c.root.position.set(set.ox + x, 0, z);
      const cp = c.root.position;
      if (castPos.some((q) => q.distanceTo(cp) < 3.2) || Math.hypot(ca.p.x - cp.x, ca.p.z - cp.z) < 4.5) { c.root.visible = false; return; }
      // never let an extra stand between the lens and the people the shot is about
      if (ids.length) {
        const fwd = new THREE.Vector3(ca.l.x - ca.p.x, 0, ca.l.z - ca.p.z).normalize();
        const rel = new THREE.Vector3(cp.x - ca.p.x, 0, cp.z - ca.p.z);
        const along = rel.dot(fwd), side = Math.abs(rel.x * fwd.z - rel.z * fwd.x);
        const subjD = Math.min(...castPos.map((q) => new THREE.Vector3(q.x - ca.p.x, 0, q.z - ca.p.z).dot(fwd)));
        if (along > 0 && along < subjD - 1.5 && side < along * 0.42 + 2.2) { c.root.visible = false; return; }
      }
      if (!frozen && mood !== "frozen") c.pose(pose, f - s.a, f, seed);
      c.setFace(e, false, !frozen && mood !== "frozen" && ((f + Math.floor(seed * 37)) % 67) < 3);
    });
    void r;
    // camera
    this.focus = ca.focus; this.aperture = ca.aperture;
    cam.position.copy(ca.p); cam.fov = ca.fov; cam.up.set(0, 1, 0); cam.lookAt(ca.l); cam.rotateZ(ca.roll); cam.updateProjectionMatrix();
    w.sky.position.copy(cam.position);
    w.root.updateMatrixWorld(true);
  }
}
