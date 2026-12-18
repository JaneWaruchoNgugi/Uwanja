"use client";

import type { BeatJudgement } from "@uwanja/game-sdk";
import type { NganyaRuntime } from "../runtime";
import { pressHorn, recordCrash, type Feedback } from "./gameplay";

/** Turns gameplay feedback into sound, toasts and HUD state. */
export function applyFeedback(rt: NganyaRuntime, f: Feedback, now: number) {
  const a = rt.audio;
  switch (f.kind) {
    case "coin":
      a?.coin();
      break;
    case "boarding":
      rt.boarding = { name: rt.layout.stops.find((s) => s.id === f.stopId)?.name ?? "Stage", progress: f.progress, at: now };
      break;
    case "pickup":
      a?.pickup();
      rt.toast(`+${f.passengers} abiria at ${f.name}`, "great", now);
      break;
    case "too-fast":
      rt.toast(`Too fast for ${f.name}. Slow down in the left lane`, "bad", now);
      break;
    case "missed-stop":
      rt.toast(`Missed ${f.name}`, "bad", now);
      break;
    case "drift":
      rt.toast(`Drift ${(f.durationMs / 1000).toFixed(1)}s`, "great", now);
      break;
    case "checkpoint":
      a?.checkpoint();
      rt.toast(f.label, "info", now);
      break;
    case "finish":
      rt.toast("Finish!", "great", now);
      break;
  }
  rt.emit(f);
}

const JUDGEMENT_TEXT: Record<BeatJudgement, [string, "great" | "good" | "bad"]> = {
  perfect: ["Perfect!", "great"],
  good: ["Good", "good"],
  miss: ["Miss", "bad"],
};

export function honk(rt: NganyaRuntime, now: number) {
  const a = rt.audio;
  a?.horn();
  if (rt.phase !== "running" || !a) return;
  const j = pressHorn(rt.run, rt.t, rt.car.distance, a.beatError() * 1000);
  if (!j) return;
  a.judgement(j);
  rt.lastJudgement = { kind: j, at: now };
  const [text, tone] = JUDGEMENT_TEXT[j];
  rt.toast(text, tone, now);
}

export function crash(rt: NganyaRuntime, now: number) {
  if (rt.phase !== "running") return;
  if (!recordCrash(rt.run, rt.t)) return;
  rt.audio?.crash();
  rt.shake = 1;
  rt.crashSlowdown = true;
  rt.toast("Crash! Multiplier reset", "bad", now);
}
