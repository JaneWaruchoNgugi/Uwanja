import { describe, expect, it } from "vitest";
import { generateStage } from "@uwanja/game-sdk";
import { QUALITY } from "@/games/engine/PerformanceManager";
import { NganyaRuntime } from "../runtime";
import { dropOff } from "./feedback";
import { NITRO } from "../physics/handling";

describe("riders and nitro", () => {
  const rt = () => new NganyaRuntime(generateStage(424242), QUALITY.low, "livery-gengetone-glow");

  it("boards each group and drops riders at their stage", () => {
    const r = rt();
    const stops = r.layout.stops;
    expect(dropOff(r, stops[0]!.id, 0)).toBe(0);
    expect(r.riders).toHaveLength(1);
    const first = r.riders[0]!;
    expect(first.to).toBeGreaterThan(0);
    expect(first.count).toBe(stops[0]!.waiting);
    // Stopping at the group's own stage lets them off.
    if (first.to < stops.length) {
      const dropped = dropOff(r, stops[first.to]!.id, 1000);
      expect(dropped).toBe(first.count);
      expect(r.alighted.get(stops[first.to]!.id)?.count).toBe(first.count);
      expect(r.riders.every((x) => x !== first)).toBe(true);
    }
  });

  it("only fires nitro while racing with enough charge, and caps the tank", () => {
    const r = rt();
    r.addNitro(1);
    expect(r.fireNitro()).toBe(false); // not running yet
    r.phase = "running";
    r.nitro = NITRO.minFire / 2;
    expect(r.fireNitro()).toBe(false);
    r.addNitro(5);
    expect(r.nitro).toBe(1);
    expect(r.fireNitro()).toBe(true);
    expect(r.nitroBurning).toBe(true);
  });
});
