import { describe, expect, it } from "vitest";
import { BEAT_MS, NGANYA, generateStage, laneX, validateRun } from "@uwanja/game-sdk";
import { armedGate, createRunState, liveScore, pressHorn, recordCrash, stepRun, submissionEvents } from "./gameplay";

const layout = generateStage(9001);

/** Drives a simulated car through the stage: cruises, slows at stops, drifts zones, hoots at gates. */
function simulate(opts: { perfectBeats: boolean; stopAtStages: boolean }) {
  const s = createRunState(layout);
  let t = 0;
  let d = 0;
  const dt = 16;
  let lastBeat = -1;
  while (!s.finished && t < 600_000) {
    const stop = layout.stops.find((st) => d > st.d - st.length / 2 - 30 && d < st.d + st.length / 2);
    const coin = layout.coins.find((c) => c.d > d && c.d < d + 25);
    const speed = opts.stopAtStages && stop && !s.stops.get(stop.id)!.phase.startsWith("board") ? 10 : opts.stopAtStages && stop ? 10 : 32;
    const x = opts.stopAtStages && stop ? laneX(0) : coin ? laneX(coin.lane) : laneX(1);
    const inDrift = layout.driftZones.some((z) => d >= z.start && d <= z.end);
    const prev = d;
    d += (speed * dt) / 1000;
    t += dt;
    stepRun(s, { t, dtMs: dt, prevDistance: prev, distance: d, x, speed, drifting: inDrift });
    const armed = armedGate(s, d);
    const beatIdx = Math.floor(t / BEAT_MS);
    if (armed && beatIdx !== lastBeat && t % BEAT_MS < dt) {
      lastBeat = beatIdx;
      pressHorn(s, t, d, opts.perfectBeats ? 10 : 400);
    }
  }
  return { s, t, d };
}

describe("Nganya Rush gameplay systems", () => {
  it("produces a run the server validator accepts, with matching score", () => {
    const { s, t, d } = simulate({ perfectBeats: true, stopAtStages: true });
    expect(s.finished).toBe(true);
    const events = submissionEvents(s);
    const client = liveScore(s, d);
    const res = validateRun(
      { sessionId: "s_test_session_1", durationMs: t, distance: Math.min(d, NGANYA.stageLength + 10), finished: true, clientScore: client.score, events },
      layout,
      t + 2000,
    );
    if (!res.ok) throw new Error(`${res.code}: ${res.reason}`);
    expect(res.result.score).toBe(scoreClamp(client.score, res.result.score));
    expect(res.result.stats.pickups).toBe(layout.stops.length);
    expect(res.result.stats.coins).toBeGreaterThan(0);
    expect(res.result.stats.perfect).toBeGreaterThan(0);
    expect(res.result.stats.driftMs).toBeGreaterThan(0);
  });

  it("refuses pickups when the matatu is too fast", () => {
    const s = createRunState(layout);
    const stop = layout.stops[0]!;
    const feedback = stepRun(s, { t: 1000, dtMs: 16, prevDistance: stop.d - 1, distance: stop.d, x: laneX(0), speed: 30, drifting: false });
    expect(feedback.some((f) => f.kind === "too-fast")).toBe(true);
    expect(s.events.some((e) => e.type === "passenger")).toBe(false);
  });

  it("judges off-beat horns as misses and ignores spam", () => {
    const s = createRunState(layout);
    const cp = layout.checkpoints[0]!;
    const d = cp.d - 50;
    expect(pressHorn(s, 10_000, d, 400)).toBe("miss");
    expect(pressHorn(s, 10_050, d, 0)).toBeNull();
    expect(pressHorn(s, 10_000 + BEAT_MS, d, 20)).toBe("perfect");
  });

  it("debounces crashes", () => {
    const s = createRunState(layout);
    expect(recordCrash(s, 5000)).toBe(true);
    expect(recordCrash(s, 5200)).toBe(false);
    expect(recordCrash(s, 7000)).toBe(true);
  });
});

function scoreClamp(client: number, server: number) {
  // Client live score and server score come from the same function and must agree.
  expect(client).toBe(server);
  return server;
}
