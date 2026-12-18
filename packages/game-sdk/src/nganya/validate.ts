import { z } from "zod";
import { BEAT_MS, NGANYA, type StageLayout } from "./stage";
import { maxDriftMs, maxPlausibleScore, scoreRun, type RunEvent, type ScoreResult } from "./scoring";

const id = z.string().min(1).max(16).regex(/^[a-z0-9]+$/);
const t = z.number().int().min(0).max(NGANYA.maxRunMs);

export const runEventSchema = z.discriminatedUnion("type", [
  z.object({ t, type: z.literal("coin"), id }),
  z.object({ t, type: z.literal("passenger"), id }),
  z.object({ t, type: z.literal("checkpoint"), id }),
  z.object({ t, type: z.literal("beat"), id, judgement: z.enum(["perfect", "good", "miss"]) }),
  z.object({ t, type: z.literal("drift"), id, durationMs: z.number().int().min(1).max(60_000) }),
  z.object({ t, type: z.literal("crash") }),
  z.object({ t, type: z.literal("finish") }),
]);

export const runSubmissionSchema = z.object({
  sessionId: z.string().min(10).max(64).regex(/^[A-Za-z0-9_-]+$/),
  durationMs: z.number().int().min(0).max(NGANYA.maxRunMs),
  distance: z.number().min(0).max(NGANYA.stageLength + 50),
  finished: z.boolean(),
  clientScore: z.number().int().min(0).max(10_000_000),
  events: z.array(runEventSchema).max(NGANYA.maxEvents),
});

export type RunSubmission = z.infer<typeof runSubmissionSchema>;

export type ValidationFailure = { ok: false; code: string; reason: string };
export type ValidationSuccess = {
  ok: true;
  result: ScoreResult;
  maxPlausible: number;
  /** Server score minus client score. Large gaps are logged as suspicious. */
  clientDelta: number;
};

const fail = (code: string, reason: string): ValidationFailure => ({ ok: false, code, reason });

/** Distance tolerance for event positions (m). */
const SLACK_M = 25;
/** Clock skew tolerance between client run timer and server session timer (ms). */
const CLOCK_SLACK_MS = 3000;

function reachable(d: number, tMs: number): boolean {
  return d <= (NGANYA.verifierMaxSpeed * tMs) / 1000 + SLACK_M;
}

/**
 * Validates a run against the seeded layout and the server's own clock.
 * The client's score is never trusted; the returned score is recomputed.
 */
export function validateRun(
  sub: RunSubmission,
  layout: StageLayout,
  serverElapsedMs: number,
): ValidationSuccess | ValidationFailure {
  const { events, durationMs, distance, finished } = sub;

  if (serverElapsedMs > NGANYA.maxRunMs + 60_000) return fail("session_expired", "Session is too old to submit.");
  if (durationMs > serverElapsedMs + CLOCK_SLACK_MS)
    return fail("duration_mismatch", "Run lasted longer than the server session.");
  if (!reachable(distance, durationMs)) return fail("impossible_speed", "Distance is not reachable in the run time.");

  const minFinishMs = (layout.length / NGANYA.verifierMaxSpeed) * 1000;
  if (finished) {
    if (distance < layout.length - 5) return fail("finish_mismatch", "Finished flag set before the stage end.");
    if (durationMs < minFinishMs) return fail("too_fast", "Stage completed faster than physically possible.");
  }

  const coins = new Map(layout.coins.map((c) => [c.id, c]));
  const stops = new Map(layout.stops.map((s) => [s.id, s]));
  const cps = new Map(layout.checkpoints.map((c) => [c.id, c]));
  const zones = new Map(layout.driftZones.map((z) => [z.id, z]));

  const seen = new Set<string>();
  const cpTime = new Map<string, number>();
  const beatsByCp = new Map<string, number[]>();
  let lastT = 0;
  let lastD = 0;
  let finishSeen = false;

  for (const e of events) {
    if (e.t < lastT) return fail("event_order", "Events are not in time order.");
    if (e.t > durationMs + 50) return fail("event_time", "Event recorded after the run ended.");
    lastT = e.t;
    if (finishSeen) return fail("event_after_finish", "Events recorded after the finish line.");

    let d: number | null = null;
    switch (e.type) {
      case "coin": {
        const c = coins.get(e.id);
        if (!c) return fail("unknown_coin", `Coin ${e.id} is not in this stage.`);
        d = c.d;
        break;
      }
      case "passenger": {
        const s = stops.get(e.id);
        if (!s) return fail("unknown_stop", `Stop ${e.id} is not in this stage.`);
        d = s.d - s.length / 2;
        break;
      }
      case "checkpoint": {
        const c = cps.get(e.id);
        if (!c) return fail("unknown_checkpoint", `Checkpoint ${e.id} is not in this stage.`);
        d = c.d;
        cpTime.set(e.id, e.t);
        break;
      }
      case "drift": {
        const z = zones.get(e.id);
        if (!z) return fail("unknown_drift_zone", `Drift zone ${e.id} is not in this stage.`);
        if (e.durationMs > maxDriftMs(z.end - z.start) || e.durationMs > e.t)
          return fail("drift_too_long", "Drift duration exceeds the zone.");
        d = z.start;
        break;
      }
      case "beat": {
        if (!cps.has(e.id)) return fail("unknown_checkpoint", `Beat gate ${e.id} is not in this stage.`);
        const list = beatsByCp.get(e.id) ?? [];
        const prev = list[list.length - 1];
        if (prev !== undefined && e.t - prev < BEAT_MS - 2 * NGANYA.goodWindowMs)
          return fail("beat_spacing", "Beats are closer together than the tempo allows.");
        list.push(e.t);
        if (list.length > NGANYA.beatsPerCheckpoint) return fail("too_many_beats", "Too many beats for one gate.");
        beatsByCp.set(e.id, list);
        break;
      }
      case "finish":
        if (!finished) return fail("finish_mismatch", "Finish event without finished flag.");
        d = layout.length;
        finishSeen = true;
        break;
      case "crash":
        break;
    }

    if (d !== null) {
      if (e.type !== "beat" && e.type !== "crash" && e.type !== "finish") {
        const key = `${e.type}:${e.id}`;
        if (seen.has(key)) return fail("duplicate_event", `Duplicate ${e.type} ${e.id}.`);
        seen.add(key);
      }
      if (!reachable(d, e.t)) return fail("impossible_speed", `${e.type} reached faster than top speed.`);
      if (d + 60 < lastD) return fail("position_order", "Pickups are out of road order.");
      lastD = Math.max(lastD, d);
      if (d > distance + SLACK_M) return fail("beyond_distance", "Event lies beyond the reported distance.");
    }
  }

  if (finished && !finishSeen) return fail("finish_mismatch", "Finished flag without a finish event.");

  for (const [cpId, beats] of beatsByCp) {
    const passed = cpTime.get(cpId);
    if (passed === undefined) return fail("beat_without_gate", "Beats recorded for a gate that was never passed.");
    for (const bt of beats) {
      if (bt < passed - NGANYA.beatLeadInMs || bt > passed + 400)
        return fail("beat_window", "Beat recorded outside the gate's window.");
    }
  }

  const result = scoreRun(events as RunEvent[], layout, distance);
  const maxPlausible = maxPlausibleScore(layout);
  if (result.score > maxPlausible) return fail("score_ceiling", "Score exceeds the stage maximum.");
  return { ok: true, result, maxPlausible, clientDelta: result.score - sub.clientScore };
}
