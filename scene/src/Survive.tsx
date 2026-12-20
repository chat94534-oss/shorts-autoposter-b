import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree, useFrame } from "@react-three/fiber";
import { Post } from "./engine/post";
import { World } from "./engine/world";
import { Director, resolveShots, wordFrame } from "./engine/director";
import { FPS, Props, Word } from "./engine/plan";

// Final Seconds look: condensed block captions (Anton), a red survival countdown, a dark cinematic vignette.
const FONT = "Anton";
const RED = "#ff3b30", GOLD = "#ffc21a";
let fontPromise: Promise<void> | null = null;
const loadFont = () => {
  if (!fontPromise) {
    const ff = new FontFace(FONT, `url(${staticFile("Anton-Regular.ttf")})`);
    fontPromise = ff.load().then((f) => { (document.fonts as any).add(f); });
  }
  return fontPromise;
};
const TEXT = { fontFamily: `${FONT}, "DejaVu Sans", sans-serif`, paintOrder: "stroke fill" } as React.CSSProperties;

const Scene: React.FC<{ props: Props }> = ({ props }) => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const [dir, post] = useMemo(() => {
    gl.toneMapping = THREE.NoToneMapping; // the post pass tone-maps (ACES) and grades
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.fog = new THREE.Fog("#888", 80, 330);
    const sz = gl.getDrawingBufferSize(new THREE.Vector2());
    return [new Director(new World(), props.plan, props.words, props.total), new Post(sz.x, sz.y)] as const;
  }, [gl, scene, props]);
  dir.update(f, camera as THREE.PerspectiveCamera);
  const s = dir.shots[dir.shotAt(f)], set = dir.w.sets[s.set], m = set.mood;
  const fog = scene.fog as THREE.Fog;
  fog.color.copy(dir.w.fogColor);
  const thick = s.fx?.includes("smoke") ? 0.35 : s.fx?.includes("dark") ? 0.5 : 1;
  fog.near = m.fog[0] * thick; fog.far = m.fog[1] * thick;
  const night = s.fx?.includes("night") || s.fx?.includes("dark");
  // take over rendering (priority 1): scene -> depth-aware post pass (DOF, bloom, ACES, grade) -> screen.
  // The overlay vignette below stays the channel's main one, so the post vignette is kept light.
  useFrame(({ gl: r, scene: sc, camera: cm }) => {
    post.render(r, sc, cm as THREE.PerspectiveCamera, { focus: dir.focus, aperture: dir.aperture, maxBlur: 16,
      tint: night ? [0.92, 0.97, 1.08] : set.grade ?? [1.03, 1.0, 0.96], vig: 0.16 });
  }, 1);
  return <primitive object={dir.w.root} dispose={null} />;
};

const NUM = /^[0-9]+[%.,!?]*$|^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fifteen|twenty|thirty|forty|fifty|hundred|thousand|million|zero|seconds?|minutes?)\b/i;
const Caption: React.FC<{ words: Word[]; keys: string[] }> = ({ words, keys }) => {
  const f = useCurrentFrame(), t = f / FPS;
  let i = -1;
  for (let k = 0; k < words.length; k++) if (words[k].s <= t + 0.02) i = k;
  if (i < 0) return null;
  const w = words[i], next = words[i + 1];
  const end = next ? Math.min(next.s, w.e + 0.35) : w.e + 0.35;
  if (t > end) return null;
  const txt = w.w.replace(/["“”]/g, "");
  const bare = txt.replace(/[^A-Za-z0-9']/g, "").toLowerCase();
  const num = NUM.test(bare), key = keys.includes(bare);
  const age = f - Math.round(w.s * FPS);
  const pop = [0.86, 1.06, 1.02, 1][Math.min(3, Math.max(0, age))];
  return (
    <div style={{ position: "absolute", top: "63%", width: "100%", textAlign: "center", transform: `scale(${pop * (key || num ? 1.08 : 1)})` }}>
      <span style={{ ...TEXT, fontSize: 138, color: num ? RED : key ? GOLD : "#ffffff", letterSpacing: 3,
        WebkitTextStroke: "16px #0c0a0e", paintOrder: "stroke fill", textShadow: "0 10px 22px rgba(0,0,0,0.6), 0 4px 0 #0c0a0e", textTransform: "uppercase" }}>{txt}</span>
    </div>
  );
};

/** the channel's signature: a red clock that runs out on the last word */
const Clock: React.FC<{ f: number; from: number; endF: number }> = ({ f, from, endF }) => {
  const left = Math.max(0, from - Math.floor((f / Math.max(1, endF)) * from));
  const sub = (f / Math.max(1, endF)) * from % 1;
  const urgent = left <= 5;
  const pulse = 1 + (urgent ? 0.12 : 0.05) * Math.max(0, 1 - sub * 4);
  const ss = String(left % 60).padStart(2, "0"), mm = Math.floor(left / 60);
  return (
    <div style={{ position: "absolute", top: 150, width: "100%", textAlign: "center", transform: `scale(${pulse})` }}>
      <span style={{ ...TEXT, fontSize: 150, color: urgent && Math.floor(f / 8) % 2 ? "#ffffff" : RED, WebkitTextStroke: "14px #000",
        textShadow: "0 0 40px rgba(255,40,30,0.55)" }}>{`${mm}:${ss}`}</span>
    </div>
  );
};

export const Survive: React.FC<Props> = (props) => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("font"));
  useEffect(() => { loadFont().then(() => { setReady(true); continueRender(handle); }); }, [handle]);
  const f = useCurrentFrame();
  const rs = useMemo(() => resolveShots(props.plan, props.words, props.total), [props]);
  const stickers = useMemo(() => rs.flatMap((s) => (s.stickers ?? []).map((k, j) => ({ ...k, at: k.w !== undefined ? Math.max(s.a, wordFrame(props.words, s.line, k.w)) : s.a + 3, j }))), [rs, props.words]);
  let si = 0; for (let i = 0; i < rs.length; i++) if (rs[i].a <= f) si = i;
  const s = rs[si], ts = f - s.a, fx = new Set(s.fx ?? []);
  let flash = 0;
  if ((fx.has("flash") || fx.has("lightning")) && ts < 5) flash = [0.95, 0.7, 0.45, 0.2, 0.05][ts];
  if (fx.has("lightning") && ts >= 22 && ts < 26) flash = [0.8, 0.2, 0.6, 0.1][ts - 22];
  const alert = fx.has("redalert") ? 0.25 + 0.15 * Math.sin(f * 0.4) : 0;
  const endF = Math.round(props.words[props.words.length - 1].e * FPS);
  const timer = props.plan.timer ?? Math.max(1, Math.round(endF / FPS));
  // the studio screen text, repeated as an on-screen banner so it reads at any camera angle
  let board = "", boardAt = 0;
  if (s.set === "studio") for (let i = si; i >= 0 && rs[i].set === "studio"; i--) if (rs[i].board) { board = rs[i].board!; boardAt = rs[i].a; break; }
  const particles = fx.has("fire") ? "embers" : fx.has("underwater") ? "bubbles" : fx.has("wind") ? "wind" : fx.has("rain") ? "rain" : fx.has("snow") || fx.has("cold") ? "snow" : null;
  return (
    <AbsoluteFill style={{ background: "#111" }}>
      {ready && (
        <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ fov: 50, near: 0.2, far: 1500 }}>
          <Scene props={props} />
        </ThreeCanvas>
      )}
      {fx.has("underwater") && <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(40,140,190,0.35), rgba(5,30,60,0.75))" }} />}
      {fx.has("heat") && <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,160,60,0.08) 30%, rgba(255,90,20,0.45) 100%)", opacity: 0.85 + 0.15 * Math.sin(f * 0.2) }} />}
      {fx.has("fire") && <AbsoluteFill style={{ background: "linear-gradient(0deg, rgba(255,80,10,0.55) 0%, rgba(255,120,30,0.15) 35%, rgba(0,0,0,0) 60%)", opacity: 0.8 + 0.2 * Math.sin(f * 0.5) }} />}
      {fx.has("smoke") && <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(60,55,55,0.55), rgba(120,110,105,0.35))", opacity: 0.85 + 0.15 * Math.sin(f * 0.07) }} />}
      {fx.has("cold") && <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(200,230,255,0) 45%, rgba(210,235,255,0.8) 100%)" }} />}
      {particles && <Particles f={f} kind={particles} />}
      {!particles && !fx.has("underwater") && <Motes f={f} kind={fx.has("sparkle") ? "sparkle" : "dust"} />}
      {/* the channel's cinematic vignette on every frame; "dark" closes it in */}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, rgba(0,0,0,0) ${fx.has("dark") ? 25 : 52}%, rgba(0,0,0,${fx.has("dark") ? 0.92 : 0.62}) 100%)` }} />
      {alert > 0 && <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,0,0,0) 45%, rgba(255,0,0,1) 100%)", opacity: alert }} />}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
      {ready && timer > 0 && <Clock f={f} from={timer} endF={endF} />}
      {ready && board && <Board text={board} age={f - boardAt} />}
      {ready && stickers.map((k, i) => <StickerView key={i} k={k} f={f} />)}
      {ready && <Caption words={props.words} keys={(props.plan.keys ?? []).map((k) => k.toLowerCase())} />}
      {props.audio && <Audio src={staticFile(props.audio)} />}
    </AbsoluteFill>
  );
};

const Particles: React.FC<{ f: number; kind: string }> = ({ f, kind }) => {
  const n = kind === "rain" ? 90 : kind === "wind" ? 40 : 60;
  const items = [];
  for (let i = 0; i < n; i++) {
    const r1 = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1), r2 = Math.abs((Math.sin(i * 78.233) * 12345.678) % 1);
    let x = r1 * 1080, y = 0;
    const st: React.CSSProperties = { position: "absolute" };
    if (kind === "rain") { y = ((r2 * 1920 + f * 60) % 2000) - 40; items.push(<div key={i} style={{ ...st, left: x, top: y, width: 4, height: 60, background: "rgba(180,210,255,0.6)" }} />); }
    else if (kind === "snow") { y = ((r2 * 1920 + f * (4 + r2 * 4)) % 2000) - 40; items.push(<div key={i} style={{ ...st, left: x + Math.sin(f * 0.05 + i) * 20, top: y, width: 14, height: 14, borderRadius: 7, background: "#fff" }} />); }
    else if (kind === "embers") { y = 1960 - ((r2 * 1920 + f * (8 + r2 * 10)) % 2000); items.push(<div key={i} style={{ ...st, left: x + Math.sin(f * 0.08 + i) * 30, top: y, width: 9, height: 9, borderRadius: 5, background: i % 3 ? "#ffb030" : "#ff5a1f", boxShadow: "0 0 12px #ff7a1a" }} />); }
    else if (kind === "bubbles") { y = 1960 - ((r2 * 1920 + f * (5 + r2 * 6)) % 2000); const d = 10 + r2 * 22; items.push(<div key={i} style={{ ...st, left: x + Math.sin(f * 0.1 + i) * 15, top: y, width: d, height: d, borderRadius: d, border: "3px solid rgba(220,245,255,0.7)" }} />); }
    else { x = ((r1 * 1300 + f * (40 + r2 * 40)) % 1400) - 200; y = r2 * 1920; items.push(<div key={i} style={{ ...st, left: x, top: y, width: 140 + r2 * 120, height: 3, background: "rgba(255,255,255,0.45)" }} />); }
  }
  return <AbsoluteFill style={{ pointerEvents: "none" }}>{items}</AbsoluteFill>;
};

const StickerView: React.FC<{ k: { text: string; color?: string; at: number; dur?: number; size?: number; j: number }; f: number }> = ({ k, f }) => {
  const t = f - k.at, dur = k.dur ?? 30;
  if (t < 0 || t >= dur) return null;
  const pop = t < 3 ? 0.5 + (0.65 * t) / 3 : t < 6 ? 1.15 - (0.15 * (t - 3)) / 3 : 1;
  const out = dur - t < 4 ? (dur - t) / 4 : 1;
  return (
    <div style={{ position: "absolute", top: "26%", width: "100%", textAlign: "center", transform: `scale(${pop * out * (k.size ?? 1)})` }}>
      <span style={{ ...TEXT, fontSize: k.text.length > 6 ? 140 : 190, color: k.color ?? "#ffffff", WebkitTextStroke: "16px #000",
        textShadow: "0 12px 0 rgba(0,0,0,0.85)", background: "rgba(0,0,0,0)", textTransform: "uppercase" }}>{k.text}</span>
    </div>
  );
};

const Board: React.FC<{ text: string; age: number }> = ({ text, age }) => {
  const k = Math.min(1, age / 5);
  return (
    <div style={{ position: "absolute", top: 360, width: "100%", display: "flex", justifyContent: "center", transform: `scale(${0.7 + 0.3 * k})`, opacity: k }}>
      <div style={{ ...TEXT, background: "#0d0b0e", border: "10px solid #e0302a", borderRadius: 18, padding: "10px 40px", fontSize: text.length > 14 ? 84 : 110,
        color: "#ffffff", textTransform: "uppercase", maxWidth: 940, textAlign: "center", lineHeight: 1.1, boxShadow: "0 14px 0 rgba(0,0,0,0.6)" }}>{text}</div>
    </div>
  );
};

/** soft floating motes in front of the lens: dust in daylight, embers for power scenes, sparkles for magic */
const Motes: React.FC<{ f: number; kind: "dust" | "embers" | "sparkle" }> = ({ f, kind }) => {
  const n = kind === "dust" ? 18 : 34, items = [];
  for (let i = 0; i < n; i++) {
    const r1 = Math.abs((Math.sin(i * 91.7) * 4375.85) % 1), r2 = Math.abs((Math.sin(i * 17.3) * 9631.1) % 1), r3 = Math.abs((Math.sin(i * 5.1) * 311.7) % 1);
    const up = kind === "embers" ? 3.5 + r3 * 3 : kind === "sparkle" ? 1.2 : 0.35;
    const x = r1 * 1080 + Math.sin(f * 0.02 + i) * 40, y = ((r2 * 2100 - f * up) % 2100 + 2100) % 2100 - 90;
    const size = kind === "dust" ? 6 + r3 * 16 : kind === "embers" ? 5 + r3 * 9 : 6 + r3 * 10;
    const col = kind === "embers" ? (i % 3 ? "255,120,40" : "255,60,40") : kind === "sparkle" ? "255,240,180" : "255,236,200";
    const tw = kind === "sparkle" ? 0.5 + 0.5 * Math.sin(f * 0.3 + i * 2) : 1;
    const op = (kind === "dust" ? 0.28 : 0.85) * tw;
    items.push(<div key={i} style={{ position: "absolute", left: x, top: y, width: size, height: size, borderRadius: size,
      background: `radial-gradient(circle, rgba(${col},${op}) 0%, rgba(${col},${op * 0.5}) 40%, rgba(${col},0) 72%)`,
      filter: kind === "dust" && r3 > 0.6 ? "blur(4px)" : undefined }} />);
  }
  return <AbsoluteFill style={{ pointerEvents: "none" }}>{items}</AbsoluteFill>;
};
