// The story plan: one JSON per video, stored in the topic bank. Everything is anchored to the voice:
// a shot starts on word `w` of narration line `line` (0-based), so cuts land on the words they illustrate.
import type { Expr, Pose } from "./chars";

export type Spot = string | [number, number];
export type Act = {
  at?: Spot;            // spot name in the shot's set, or [x, z] in set coordinates
  expr?: Expr; pose?: Pose; talk?: boolean;
  face?: "cam" | "away" | string;   // "cam", "away", or another character id to look at
  // persistent (carry forward to later shots until changed):
  scale?: number; neck?: number; stack?: number; stackColor?: string; tint?: string | null; prop?: string;
  lift?: number;        // height above the ground (floating, flying, on a roof)
  sink?: number;        // 0-1: how deep in water / snow / sand (persistent)
  aura?: string;        // power aura colour: red purple blue gold green white pink ("" clears; persists)
  grow?: boolean;       // animate scale/neck/stack changes over the shot instead of snapping
};
export type CrowdAct = { mood?: "walk" | "idle" | "watch" | "cheer" | "shocked" | "laugh" | "scared" | "run" | "frozen" | "dance" | "sleep" | "hidden"; stack?: [number, number]; stackColor?: string; scale?: [number, number]; neck?: [number, number]; tint?: string | null; prop?: string; expr?: Expr };
export type Sticker = { text: string; color?: string; on?: string; w?: number; size?: number; dur?: number };
export type CamType = "wide" | "drone" | "medium" | "close" | "two" | "ots" | "low" | "crane" | "pull" | "push" | "top" | "pov";
export type Fx = "shake" | "flash" | "zoom" | "lava" | "night" | "rain" | "snow" | "confetti" | "redalert" | "slowpush" | "freeze" | "hearts"
  | "fire" | "smoke" | "quake" | "wind" | "waterrise" | "underwater" | "lightning" | "dark" | "heat" | "cold" | "sparkle" | "embers";
export type Shot = {
  line: number; w?: number; set?: string; cam?: CamType; on?: string; with?: string;
  acts?: Record<string, Act>; crowd?: CrowdAct; stickers?: Sticker[]; fx?: Fx[]; board?: string;
  props?: { name: string; at: Spot; scale?: number; to?: Spot }[];
};
export type Plan = {
  id: string; title?: string; lines: string[]; shots: Shot[]; keys?: string[];
  town?: string; timer?: number; verdict?: string;
};
export type Word = { w: string; line: number; s: number; e: number };
export type Props = { plan: Plan; words: Word[]; total: number; audio?: string };
export const FPS = 30;
