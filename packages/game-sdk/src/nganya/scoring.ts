import { NGANYA, type StageLayout } from "./stage";

/**
 * Gameplay events recorded by the client. `t` is milliseconds since the run
 * started. Events carry ids that refer to the seeded layout, never point
 * values: the server derives points from the layout and these rules.
 */
export type BeatJudgement = "perfect" | "good" | "miss";

export type RunEvent =
  | { t: number; type: "coin"; id: string }
  | { t: number; type: "passenger"; id: string }
  | { t: number; type: "checkpoint"; id: string }
  | { t: number; type: "beat"; id: string; judgement: BeatJudgement }
  | { t: number; type: "drift"; id: string; durationMs: number }
  | { t: number; type: "crash" }
  | { t: number; type: "finish" };

export const POINTS = {
  coin: 50,
  passengerBase: 400,
  perPassenger: 100,
  checkpoint: 250,
  perfect: 300,
  good: 150,
  driftPerSecond: 160,
  perMetre: 1,
  finishBonus: 1500,
} as const;

export const COMBO = {
  max: 30,
  step: 0.1,
  coin: 0,
  passenger: 2,
  checkpoint: 1,
  perfect: 2,
  good: 1,
  drift: 1,
} as const;

export function multiplierFor(combo: number): number {
  return Math.round((1 + Math.min(combo, COMBO.max) * COMBO.step) * 10) / 10;
}

export interface RunStats {
  coins: number;
  passengers: number;
  pickups: number;
  checkpoints: number;
  perfect: number;
  good: number;
  miss: number;
  driftMs: number;
  crashes: number;
  maxMultiplier: number;
  finished: boolean;
}

export interface ScoreResult {
  score: number;
  /** Multiplier in effect after the last event (for the HUD). */
  multiplier: number;
  stats: RunStats;
  breakdown: Record<string, number>;
}

/**
 * Pure scoring function shared by the HUD (for live feedback) and the server
 * (authoritative). Assumes events were validated (see validate.ts).
 */
export function scoreRun(events: RunEvent[], layout: StageLayout, distance: number): ScoreResult {
  const stopById = new Map(layout.stops.map((s) => [s.id, s]));
  let combo = 0;
  let maxMult = 1;
  const breakdown: Record<string, number> = {
    coins: 0,
    passengers: 0,
    checkpoints: 0,
    rhythm: 0,
    drift: 0,
    distance: 0,
    finish: 0,
  };
  const stats: RunStats = {
    coins: 0,
    passengers: 0,
    pickups: 0,
    checkpoints: 0,
    perfect: 0,
    good: 0,
    miss: 0,
    driftMs: 0,
    crashes: 0,
    maxMultiplier: 1,
    finished: false,
  };
  const add = (bucket: string, base: number) => {
    const m = multiplierFor(combo);
    breakdown[bucket] = (breakdown[bucket] ?? 0) + Math.round(base * m);
  };
  const bump = (n: number) => {
    combo = Math.min(COMBO.max, combo + n);
    maxMult = Math.max(maxMult, multiplierFor(combo));
  };

  for (const e of events) {
    switch (e.type) {
      case "coin":
        add("coins", POINTS.coin);
        stats.coins++;
        break;
      case "passenger": {
        const stop = stopById.get(e.id);
        const n = stop?.waiting ?? 0;
        add("passengers", POINTS.passengerBase + POINTS.perPassenger * n);
        stats.passengers += n;
        stats.pickups++;
        bump(COMBO.passenger);
        break;
      }
      case "checkpoint":
        add("checkpoints", POINTS.checkpoint);
        stats.checkpoints++;
        bump(COMBO.checkpoint);
        break;
      case "beat":
        if (e.judgement === "perfect") {
          add("rhythm", POINTS.perfect);
          stats.perfect++;
          bump(COMBO.perfect);
        } else if (e.judgement === "good") {
          add("rhythm", POINTS.good);
          stats.good++;
          bump(COMBO.good);
        } else {
          stats.miss++;
          combo = 0;
        }
        break;
      case "drift":
        add("drift", (POINTS.driftPerSecond * e.durationMs) / 1000);
        stats.driftMs += e.durationMs;
        bump(COMBO.drift);
        break;
      case "crash":
        stats.crashes++;
        combo = 0;
        break;
      case "finish":
        stats.finished = true;
        add("finish", POINTS.finishBonus);
        break;
    }
  }
  breakdown.distance = Math.floor(Math.max(0, Math.min(distance, layout.length)) * POINTS.perMetre);
  stats.maxMultiplier = maxMult;
  const score = Object.values(breakdown).reduce((a, b) => a + b, 0);
  return { score, stats, breakdown, multiplier: multiplierFor(combo) };
}

/** Theoretical ceiling for a layout: every pickup, every beat perfect, max drift, never crashing. */
export function maxPlausibleScore(layout: StageLayout): number {
  const events: RunEvent[] = [];
  let t = 0;
  for (const s of layout.stops) events.push({ t: t++, type: "passenger", id: s.id });
  for (const c of layout.checkpoints) {
    for (let b = 0; b < NGANYA.beatsPerCheckpoint; b++) events.push({ t: t++, type: "beat", id: c.id, judgement: "perfect" });
    events.push({ t: t++, type: "checkpoint", id: c.id });
  }
  for (const z of layout.driftZones) {
    events.push({ t: t++, type: "drift", id: z.id, durationMs: maxDriftMs(z.end - z.start) });
  }
  // Coins last so they all get the maximum multiplier.
  for (const c of layout.coins) events.push({ t: t++, type: "coin", id: c.id });
  events.push({ t: t++, type: "finish" });
  return scoreRun(events, layout, layout.length).score;
}

export function maxDriftMs(zoneLength: number): number {
  return Math.ceil((zoneLength / NGANYA.minDriftSpeed) * 1000);
}

/** Shillings and XP a verified run earns. Server-side only decides; the client may preview. */
export const REWARDS = {
  perCoin: 1,
  perPassenger: 4,
  perPerfect: 2,
  finish: 60,
  maxPerRun: 400,
  dailyCap: 2500,
} as const;

export function rewardFor(stats: RunStats): { shillings: number; xp: number } {
  const raw =
    stats.coins * REWARDS.perCoin +
    stats.passengers * REWARDS.perPassenger +
    stats.perfect * REWARDS.perPerfect +
    (stats.finished ? REWARDS.finish : 0);
  const shillings = Math.max(0, Math.min(REWARDS.maxPerRun, Math.floor(raw)));
  const xp = Math.floor(stats.coins * 2 + stats.passengers * 10 + stats.checkpoints * 15 + (stats.finished ? 100 : 20));
  return { shillings, xp };
}

/** XP needed to reach level n+1 from level n. */
export function xpForLevel(level: number): number {
  return 250 + (level - 1) * 150;
}

export function levelFromXp(totalXp: number): { level: number; intoLevel: number; needed: number } {
  let level = 1;
  let rest = Math.max(0, totalXp);
  while (rest >= xpForLevel(level) && level < 200) {
    rest -= xpForLevel(level);
    level++;
  }
  return { level, intoLevel: rest, needed: xpForLevel(level) };
}
