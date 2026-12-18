"use client";

import type { BeatJudgement } from "@uwanja/game-sdk";
import type { NganyaRuntime } from "../runtime";
import { pressHorn, recordCrash, type Feedback } from "./gameplay";
import { NITRO } from "../physics/handling";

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
    case "pickup": {
      a?.pickup();
      const dropped = dropOff(rt, f.stopId, now);
      rt.toast(dropped > 0 ? `${dropped} off, +${f.passengers} abiria at ${f.name}` : `+${f.passengers} abiria at ${f.name}`, "great", now);
      rt.addNitro(NITRO.perPickup);
      break;
    }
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
    case "finish": {
      const all = rt.riders.reduce((n, r) => n + r.count, 0);
      rt.riders = [];
      rt.toast(all > 0 ? `Finish! ${all} abiria dropped at Kencom` : "Finish!", "great", now);
      rt.car.boosting = false;
      rt.nitroBurning = false;
      break;
    }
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
  if (j === "perfect") rt.addNitro(NITRO.perPerfectBeat);
  else if (j === "good") rt.addNitro(NITRO.perGoodBeat);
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

/**
 * Riders whose stage this is get off, then the new group boards and picks a
 * later stage (or Kencom at the finish). Purely for the world and the HUD:
 * the server scores pickups, not drop-offs.
 */
export function dropOff(rt: NganyaRuntime, stopId: string, now: number): number {
  const stops = rt.layout.stops;
  const j = stops.findIndex((s) => s.id === stopId);
  if (j < 0) return 0;
  let dropped = 0;
  rt.riders = rt.riders.filter((r) => {
    if (r.to > j) return true;
    dropped += r.count;
    return false;
  });
  if (dropped > 0) rt.alighted.set(stopId, { count: dropped, at: now });
  const waiting = stops[j]!.waiting;
  // Seeded by the stop so the same group always heads to the same place.
  const to = j + 1 + (Math.abs(rt.layout.seed + j * 7) % Math.max(1, stops.length - j));
  rt.riders.push({ from: j, to: Math.min(to, stops.length), count: waiting });
  return dropped;
}
