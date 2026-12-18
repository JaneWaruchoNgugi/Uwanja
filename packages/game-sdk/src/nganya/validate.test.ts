import { describe, expect, it } from "vitest";
import { generateStage, NGANYA, BEAT_MS } from "./stage";
import { maxPlausibleScore, rewardFor, scoreRun, levelFromXp, type RunEvent } from "./scoring";
import { validateRun, type RunSubmission } from "./validate";

const SEED = 424242;
const layout = generateStage(SEED);
const SPEED = 30; // m/s, a realistic cruising speed

/** Builds an honest run: the car drives at SPEED and collects everything in order. */
function honestRun(): RunSubmission {
  const at = (d: number) => Math.round((d / SPEED) * 1000);
  const events: RunEvent[] = [];
  for (const c of layout.coins) events.push({ t: at(c.d), type: "coin", id: c.id });
  for (const s of layout.stops) events.push({ t: at(s.d), type: "passenger", id: s.id });
  for (const z of layout.driftZones) events.push({ t: at(z.end), type: "drift", id: z.id, durationMs: 2500 });
  for (const cp of layout.checkpoints) {
    const pass = at(cp.d);
    for (let b = 0; b < 4; b++)
      events.push({ t: Math.round(pass - 4000 + b * BEAT_MS), type: "beat", id: cp.id, judgement: b === 3 ? "good" : "perfect" });
    events.push({ t: pass, type: "checkpoint", id: cp.id });
  }
  events.push({ t: at(layout.length), type: "finish" });
  events.sort((a, b) => a.t - b.t);
  return {
    sessionId: "session_abcdefghij",
    durationMs: at(layout.length),
    distance: layout.length,
    finished: true,
    clientScore: 0,
    events,
  };
}

describe("stage generation", () => {
  it("is deterministic per seed", () => {
    expect(generateStage(SEED)).toEqual(generateStage(SEED));
    expect(generateStage(SEED + 1)).not.toEqual(generateStage(SEED));
  });
  it("produces a full stage", () => {
    expect(layout.checkpoints).toHaveLength(6);
    expect(layout.stops).toHaveLength(5);
    expect(layout.driftZones).toHaveLength(4);
    expect(layout.coins.length).toBeGreaterThan(80);
    for (const c of layout.coins) {
      expect(c.lane).toBeGreaterThanOrEqual(0);
      expect(c.lane).toBeLessThan(NGANYA.laneCount);
      expect(c.d).toBeLessThan(layout.length);
    }
  });
});

describe("scoring", () => {
  it("rewards combos and penalises crashes", () => {
    const base: RunEvent[] = [
      { t: 1, type: "beat", id: "cp0", judgement: "perfect" },
      { t: 2, type: "coin", id: "c0" },
    ];
    const withCrash: RunEvent[] = [base[0]!, { t: 2, type: "crash" }, { t: 3, type: "coin", id: "c0" }];
    expect(scoreRun(base, layout, 0).score).toBeGreaterThan(scoreRun(withCrash, layout, 0).score);
  });
  it("caps rewards per run", () => {
    const r = rewardFor({ coins: 5000, passengers: 0, pickups: 0, checkpoints: 0, perfect: 0, good: 0, miss: 0, driftMs: 0, crashes: 0, maxMultiplier: 1, finished: true });
    expect(r.shillings).toBe(400);
  });
  it("computes levels from xp", () => {
    expect(levelFromXp(0).level).toBe(1);
    expect(levelFromXp(250).level).toBe(2);
  });
});

describe("validateRun", () => {
  const elapsed = (sub: RunSubmission) => sub.durationMs + 1500;

  it("accepts an honest run and recomputes the score", () => {
    const sub = honestRun();
    const res = validateRun(sub, layout, elapsed(sub));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.result.score).toBeGreaterThan(5000);
      expect(res.result.score).toBeLessThanOrEqual(maxPlausibleScore(layout));
      expect(res.result.stats.finished).toBe(true);
    }
  });

  it("ignores the client's claimed score", () => {
    const sub = { ...honestRun(), clientScore: 9_999_999 };
    const res = validateRun(sub, layout, elapsed(sub));
    expect(res.ok && res.result.score < 9_999_999).toBe(true);
  });

  it("rejects runs longer than the server session", () => {
    const sub = honestRun();
    expect(validateRun(sub, layout, 1000)).toMatchObject({ ok: false, code: "duration_mismatch" });
  });

  it("rejects impossible speed", () => {
    const sub = { ...honestRun(), durationMs: 20_000 };
    expect(validateRun(sub, layout, 60_000).ok).toBe(false);
  });

  it("rejects duplicate pickups", () => {
    const sub = honestRun();
    const coin = sub.events.find((e) => e.type === "coin")!;
    sub.events.splice(sub.events.indexOf(coin) + 1, 0, { ...coin });
    expect(validateRun(sub, layout, elapsed(sub))).toMatchObject({ ok: false, code: "duplicate_event" });
  });

  it("rejects ids that are not in the seeded layout", () => {
    const sub = honestRun();
    sub.events.unshift({ t: 0, type: "coin", id: "c99999" });
    expect(validateRun(sub, layout, elapsed(sub))).toMatchObject({ ok: false, code: "unknown_coin" });
  });

  it("rejects beat spam", () => {
    const sub = honestRun();
    const cp = layout.checkpoints[0]!;
    const pass = sub.events.find((e) => e.type === "checkpoint" && e.id === cp.id)!.t;
    sub.events = sub.events.filter((e) => !(e.type === "beat" && e.id === cp.id));
    for (let i = 0; i < 4; i++) sub.events.push({ t: pass - 100 + i * 10, type: "beat", id: cp.id, judgement: "perfect" });
    sub.events.sort((a, b) => a.t - b.t);
    expect(validateRun(sub, layout, elapsed(sub))).toMatchObject({ ok: false, code: "beat_spacing" });
  });

  it("rejects out-of-order events", () => {
    const sub = honestRun();
    const [a, b] = sub.events;
    sub.events[0] = b!;
    sub.events[1] = a!;
    if (a!.t !== b!.t) expect(validateRun(sub, layout, elapsed(sub))).toMatchObject({ ok: false, code: "event_order" });
  });

  it("rejects a finish flag without reaching the end", () => {
    const sub = { ...honestRun(), distance: 1000 };
    expect(validateRun(sub, layout, elapsed(sub)).ok).toBe(false);
  });

  it("rejects overlong drift claims", () => {
    const sub = honestRun();
    const drift = sub.events.find((e) => e.type === "drift")!;
    if (drift.type === "drift") drift.durationMs = 60_000;
    expect(validateRun(sub, layout, elapsed(sub))).toMatchObject({ ok: false, code: "drift_too_long" });
  });
});
