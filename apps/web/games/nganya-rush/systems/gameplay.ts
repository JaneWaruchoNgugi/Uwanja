import {
  BEAT_MS,
  NGANYA,
  laneX,
  maxDriftMs,
  scoreRun,
  type BeatJudgement,
  type RunEvent,
  type StageLayout,
} from "@uwanja/game-sdk";

/**
 * Nganya Rush gameplay rules, as pure functions over a plain state object.
 * The 3D scene feeds in the car's distance/position/speed each frame; these
 * functions decide pickups, passengers, drifts, gates and beats, and produce
 * the event log the server later verifies. No Three.js here, so it is unit tested.
 */

export const PASSENGER_LANE = 0;
export const PICKUP_HOLD_MS = 600;
export const GATE_ARM_DISTANCE = 120;
const BEAT_KEEP_MS = NGANYA.beatLeadInMs - 500;
const CRASH_COOLDOWN_MS = 1200;

type StopState = { phase: "waiting" | "boarding" | "boarded" | "missed"; holdMs: number; enteredFast: boolean };
type GateState = { passed: boolean; beats: { t: number; judgement: BeatJudgement }[] };

export interface RunState {
  layout: StageLayout;
  events: RunEvent[];
  coinCursor: number;
  collected: Set<string>;
  stops: Map<string, StopState>;
  driftAccum: Map<string, number>;
  driftDone: Set<string>;
  gates: Map<string, GateState>;
  lastCrashT: number;
  finished: boolean;
}

export type Feedback =
  | { kind: "coin"; id: string }
  | { kind: "boarding"; stopId: string; progress: number }
  | { kind: "pickup"; stopId: string; passengers: number; name: string }
  | { kind: "too-fast"; stopId: string; name: string }
  | { kind: "missed-stop"; stopId: string; name: string }
  | { kind: "drift"; zoneId: string; durationMs: number }
  | { kind: "checkpoint"; id: string; label: string }
  | { kind: "finish" };

export function createRunState(layout: StageLayout): RunState {
  return {
    layout,
    events: [],
    coinCursor: 0,
    collected: new Set(),
    stops: new Map(layout.stops.map((s) => [s.id, { phase: "waiting", holdMs: 0, enteredFast: false }])),
    driftAccum: new Map(),
    driftDone: new Set(),
    gates: new Map(layout.checkpoints.map((c) => [c.id, { passed: false, beats: [] }])),
    lastCrashT: -Infinity,
    finished: false,
  };
}

export interface FrameInput {
  /** Run clock in ms (excludes pauses). */
  t: number;
  dtMs: number;
  prevDistance: number;
  distance: number;
  /** Lateral position (m). */
  x: number;
  /** Forward speed (m/s). */
  speed: number;
  drifting: boolean;
}

export function stepRun(s: RunState, f: FrameInput): Feedback[] {
  if (s.finished) return [];
  const out: Feedback[] = [];
  const { layout } = s;
  const t = Math.round(f.t);
  const lo = Math.min(f.prevDistance, f.distance) - 1.5;
  const hi = Math.max(f.prevDistance, f.distance) + 1.5;

  // Shilling pickups: coins are sorted by distance, so a cursor keeps this O(1) per frame.
  while (s.coinCursor < layout.coins.length && layout.coins[s.coinCursor]!.d < lo - 4) s.coinCursor++;
  for (let i = s.coinCursor; i < layout.coins.length; i++) {
    const c = layout.coins[i]!;
    if (c.d > hi) break;
    if (s.collected.has(c.id) || c.d < lo) continue;
    if (Math.abs(f.x - laneX(c.lane)) < 1.9) {
      s.collected.add(c.id);
      s.events.push({ t, type: "coin", id: c.id });
      out.push({ kind: "coin", id: c.id });
    }
  }

  // Passenger stages (left lane).
  for (const stop of layout.stops) {
    const st = s.stops.get(stop.id)!;
    if (st.phase === "boarded" || st.phase === "missed") continue;
    const start = stop.d - stop.length / 2;
    const end = stop.d + stop.length / 2;
    const inside = f.distance >= start && f.distance <= end && Math.abs(f.x - laneX(PASSENGER_LANE)) < 2.6;
    if (inside) {
      if (f.speed <= NGANYA.pickupMaxSpeed) {
        st.phase = "boarding";
        st.holdMs += f.dtMs;
        if (st.holdMs >= PICKUP_HOLD_MS) {
          st.phase = "boarded";
          s.events.push({ t, type: "passenger", id: stop.id });
          out.push({ kind: "pickup", stopId: stop.id, passengers: stop.waiting, name: stop.name });
        } else {
          out.push({ kind: "boarding", stopId: stop.id, progress: st.holdMs / PICKUP_HOLD_MS });
        }
      } else if (!st.enteredFast) {
        st.enteredFast = true;
        out.push({ kind: "too-fast", stopId: stop.id, name: stop.name });
      }
    } else if (f.distance > end) {
      st.phase = "missed";
      out.push({ kind: "missed-stop", stopId: stop.id, name: stop.name });
    }
  }

  // Drift zones.
  for (const z of layout.driftZones) {
    if (s.driftDone.has(z.id)) continue;
    if (f.distance >= z.start && f.distance <= z.end) {
      if (f.drifting && f.speed >= NGANYA.minDriftSpeed) s.driftAccum.set(z.id, (s.driftAccum.get(z.id) ?? 0) + f.dtMs);
    } else if (f.distance > z.end) {
      s.driftDone.add(z.id);
      const ms = Math.min(Math.round(s.driftAccum.get(z.id) ?? 0), maxDriftMs(z.end - z.start), t);
      if (ms >= 250) {
        s.events.push({ t, type: "drift", id: z.id, durationMs: ms });
        out.push({ kind: "drift", zoneId: z.id, durationMs: ms });
      }
    }
  }

  // Beat gates: crossing commits the gate and its buffered beats.
  for (const cp of layout.checkpoints) {
    const g = s.gates.get(cp.id)!;
    if (g.passed) continue;
    if (f.distance >= cp.d) {
      g.passed = true;
      for (const b of g.beats) {
        if (b.t >= t - BEAT_KEEP_MS) s.events.push({ t: b.t, type: "beat", id: cp.id, judgement: b.judgement });
      }
      s.events.push({ t, type: "checkpoint", id: cp.id });
      out.push({ kind: "checkpoint", id: cp.id, label: cp.label });
    }
  }

  if (f.distance >= layout.length) {
    s.finished = true;
    s.events.push({ t, type: "finish" });
    out.push({ kind: "finish" });
  }

  s.events.sort((a, b) => a.t - b.t);
  return out;
}

/** The gate the player is approaching and can currently hoot for, if any. */
export function armedGate(s: RunState, distance: number) {
  for (const cp of s.layout.checkpoints) {
    const g = s.gates.get(cp.id)!;
    const ahead = cp.d - distance;
    if (!g.passed && ahead > 0 && ahead <= GATE_ARM_DISTANCE) return { cp, gate: g, ahead };
  }
  return null;
}

/**
 * Horn press. If a gate is armed the press is judged against the music beat
 * (`beatErrorMs` from the audio clock). Returns null when not judged.
 */
export function pressHorn(s: RunState, t: number, distance: number, beatErrorMs: number): BeatJudgement | null {
  const armed = armedGate(s, distance);
  if (!armed || armed.gate.beats.length >= NGANYA.beatsPerCheckpoint) return null;
  const last = armed.gate.beats[armed.gate.beats.length - 1];
  if (last && t - last.t < BEAT_MS - 2 * NGANYA.goodWindowMs) return null;
  const err = Math.abs(beatErrorMs);
  const judgement: BeatJudgement = err <= NGANYA.perfectWindowMs ? "perfect" : err <= NGANYA.goodWindowMs ? "good" : "miss";
  armed.gate.beats.push({ t: Math.round(t), judgement });
  return judgement;
}

export function recordCrash(s: RunState, t: number): boolean {
  if (s.finished || t - s.lastCrashT < CRASH_COOLDOWN_MS) return false;
  s.lastCrashT = t;
  s.events.push({ t: Math.round(t), type: "crash" });
  s.events.sort((a, b) => a.t - b.t);
  return true;
}

/** Live score for the HUD, including beats buffered at the armed gate. Same function the server uses. */
export function liveScore(s: RunState, distance: number) {
  const pending: RunEvent[] = [];
  for (const [id, g] of s.gates) if (!g.passed) for (const b of g.beats) pending.push({ t: b.t, type: "beat", id, judgement: b.judgement });
  const events = pending.length ? [...s.events, ...pending].sort((a, b) => a.t - b.t) : s.events;
  return scoreRun(events, s.layout, distance);
}

export function submissionEvents(s: RunState): RunEvent[] {
  return [...s.events].sort((a, b) => a.t - b.t);
}
