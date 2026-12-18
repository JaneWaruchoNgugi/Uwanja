"use client";

import type { BeatJudgement, StageLayout } from "@uwanja/game-sdk";
import type { QualitySettings } from "@/games/engine/PerformanceManager";
import type { AudioManager } from "@/games/engine/AudioManager";
import { createRunState, liveScore, type Feedback, type RunState } from "./systems/gameplay";
import { NITRO } from "./physics/handling";

export type Phase = "loading" | "countdown" | "running" | "paused" | "finished";

export interface InputState {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
}

export interface Telemetry {
  x: number;
  z: number;
  distance: number;
  speed: number;
  heading: number;
  slip: number;
  drifting: boolean;
  braking: boolean;
  boosting: boolean;
}

/** A group riding the matatu, and the stage index where they get off. */
export interface Rider {
  from: number;
  to: number;
  count: number;
}

export interface HudSnapshot {
  phase: Phase;
  countdown: number;
  speedKmh: number;
  distance: number;
  length: number;
  score: number;
  multiplier: number;
  coins: number;
  passengers: number;
  drifting: boolean;
  timeMs: number;
  gate: { label: string; ahead: number; beats: BeatJudgement[] } | null;
  boarding: { name: string; progress: number } | null;
  toasts: Toast[];
  /** Nitro charge 0..1 and whether it is burning. */
  nitro: number;
  boosting: boolean;
  onBoard: number;
  /** Objectives for this stage. */
  goals: { pickups: number; pickupsTotal: number; coins: number; coinsTarget: number; driftMs: number; driftTargetMs: number };
  gatesPassed: number;
  gatesTotal: number;
  /** Shown when the multiplier goes up. */
  combo: { id: number; multiplier: number; gain: number } | null;
}

export interface Toast {
  id: number;
  text: string;
  tone: "good" | "great" | "bad" | "info";
  at: number;
}

type Listener = () => void;

/** Shilling coin objective: most of the coins on the stage, rounded to tens. */
export const COIN_GOAL = (total: number) => Math.max(10, Math.round((total * 0.6) / 10) * 10);

/**
 * Mutable per-run state shared by the 3D scene and the React HUD. Physics
 * and gameplay mutate it every fixed step without React renders; the HUD
 * reads a throttled snapshot through useSyncExternalStore.
 */
export class NganyaRuntime {
  readonly layout: StageLayout;
  readonly run: RunState;
  readonly input: InputState = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  readonly car: Telemetry = { x: -2, z: 0, distance: 0, speed: 0, heading: 0, slip: 0, drifting: false, braking: false, boosting: false };
  /** Nitro tank 0..1, filled by drifts, beats and pickups. */
  nitro = 0;
  nitroBurning = false;
  /** Passengers riding now; cosmetic, the server scores pickups only. */
  riders: Rider[] = [];
  /** Who got off where, for the stage animation: stop id → count and when. */
  alighted = new Map<string, { count: number; at: number }>();
  phase: Phase = "loading";
  /** Run clock (ms), advanced by fixed physics steps only while running. */
  t = 0;
  countdownEnds = 0;
  audio: AudioManager | null = null;
  quality: QualitySettings;
  livery: string;
  /** Camera shake energy, decays per frame. */
  shake = 0;
  /** Set by the crash handler, consumed by the handling step. */
  crashSlowdown = false;
  /** Last horn judgement, for gate flashes. */
  lastJudgement: { kind: BeatJudgement; at: number } | null = null;
  boarding: { name: string; progress: number; at: number } | null = null;
  /** The player's rendered (interpolated) object, for the camera. */
  playerObject: { getWorldPosition(v: import("three").Vector3): import("three").Vector3 } | null = null;

  private listeners = new Set<Listener>();
  private snapshot: HudSnapshot;
  private toasts: Toast[] = [];
  private toastId = 0;
  private feedbackListeners = new Set<(f: Feedback) => void>();
  private lastMultiplier = 1;
  private lastScore = 0;
  private combo: HudSnapshot["combo"] = null;
  private comboAt = 0;
  private comboId = 0;

  constructor(layout: StageLayout, quality: QualitySettings, livery: string) {
    this.layout = layout;
    this.run = createRunState(layout);
    this.quality = quality;
    this.livery = livery;
    this.snapshot = this.buildSnapshot(0);
  }

  // ------------------------------------------------------------- HUD store
  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
  getSnapshot = () => this.snapshot;

  publish(now: number) {
    this.toasts = this.toasts.filter((t) => now - t.at < 1800);
    if (this.boarding && now - this.boarding.at > 250) this.boarding = null;
    this.snapshot = this.buildSnapshot(now);
    for (const l of this.listeners) l();
  }

  setPhase(p: Phase, now: number) {
    this.phase = p;
    this.publish(now);
  }

  toast(text: string, tone: Toast["tone"], now: number) {
    this.toasts = [...this.toasts.slice(-3), { id: ++this.toastId, text, tone, at: now }];
  }

  /** Fire the nitro if there is enough in the tank. */
  fireNitro() {
    if (this.phase !== "running" || this.nitroBurning || this.nitro < NITRO.minFire) return false;
    this.nitroBurning = true;
    return true;
  }

  addNitro(amount: number) {
    this.nitro = Math.min(1, this.nitro + amount);
  }

  onFeedback(fn: (f: Feedback) => void) {
    this.feedbackListeners.add(fn);
    return () => {
      this.feedbackListeners.delete(fn);
    };
  }
  emit(f: Feedback) {
    for (const l of this.feedbackListeners) l(f);
  }

  private buildSnapshot(now: number): HudSnapshot {
    const score = liveScore(this.run, this.car.distance);
    let gate: HudSnapshot["gate"] = null;
    for (const cp of this.layout.checkpoints) {
      const g = this.run.gates.get(cp.id)!;
      const ahead = cp.d - this.car.distance;
      if (!g.passed && ahead > 0 && ahead <= 160) {
        gate = { label: cp.label, ahead, beats: g.beats.map((b) => b.judgement) };
        break;
      }
    }
    if (score.multiplier > this.lastMultiplier) {
      this.combo = { id: ++this.comboId, multiplier: score.multiplier, gain: Math.max(0, score.score - this.lastScore) };
      this.comboAt = now;
    } else if (this.combo && now - this.comboAt > 1600) {
      this.combo = null;
    }
    this.lastMultiplier = score.multiplier;
    this.lastScore = score.score;
    let gatesPassed = 0;
    for (const g of this.run.gates.values()) if (g.passed) gatesPassed++;
    return {
      phase: this.phase,
      countdown: Math.max(0, Math.ceil((this.countdownEnds - now) / 1000)),
      speedKmh: Math.max(0, Math.round(this.car.speed * 3.6)),
      distance: this.car.distance,
      length: this.layout.length,
      score: score.score,
      multiplier: score.multiplier,
      coins: score.stats.coins,
      passengers: score.stats.passengers,
      drifting: this.car.drifting,
      timeMs: this.t,
      gate,
      boarding: this.boarding ? { name: this.boarding.name, progress: this.boarding.progress } : null,
      toasts: this.toasts,
      nitro: this.nitro,
      boosting: this.car.boosting,
      onBoard: this.riders.reduce((n, r) => n + r.count, 0),
      goals: {
        pickups: score.stats.pickups,
        pickupsTotal: this.layout.stops.length,
        coins: score.stats.coins,
        coinsTarget: COIN_GOAL(this.layout.coins.length),
        driftMs: score.stats.driftMs,
        driftTargetMs: 3000,
      },
      gatesPassed,
      gatesTotal: this.layout.checkpoints.length,
      combo: this.combo,
    };
  }
}
