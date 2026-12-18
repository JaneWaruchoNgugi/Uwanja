"use client";

import type { BeatJudgement, StageLayout } from "@uwanja/game-sdk";
import type { QualitySettings } from "@/games/engine/PerformanceManager";
import type { AudioManager } from "@/games/engine/AudioManager";
import { createRunState, liveScore, type Feedback, type RunState } from "./systems/gameplay";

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
}

export interface Toast {
  id: number;
  text: string;
  tone: "good" | "great" | "bad" | "info";
  at: number;
}

type Listener = () => void;

/**
 * Mutable per-run state shared by the 3D scene and the React HUD. Physics
 * and gameplay mutate it every fixed step without React renders; the HUD
 * reads a throttled snapshot through useSyncExternalStore.
 */
export class NganyaRuntime {
  readonly layout: StageLayout;
  readonly run: RunState;
  readonly input: InputState = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  readonly car: Telemetry = { x: -2, z: 0, distance: 0, speed: 0, heading: 0, slip: 0, drifting: false, braking: false };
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
    };
  }
}
