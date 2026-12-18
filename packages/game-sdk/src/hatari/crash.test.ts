import { describe, expect, it } from "vitest";
import { HATARI, crashPointFromHash, multiplierAt, msForMultiplier, roundCrashPoint, seedCommitment, settleBet, validStake } from "./crash";

describe("crashPointFromHash", () => {
  it("maps the lowest hash to 1.00x and keeps the house edge", () => {
    expect(crashPointFromHash("0000000000000")).toBe(1);
    // r = 0.5 gives 0.99 / 0.5 = 1.98
    expect(crashPointFromHash("8000000000000")).toBe(1.98);
  });

  it("caps at the max multiplier", () => {
    expect(crashPointFromHash("fffffffffffff")).toBe(HATARI.maxMultiplier);
  });

  it("rejects malformed hashes", () => {
    expect(() => crashPointFromHash("xyz")).toThrow();
  });

  it("survives to 2x about 49.5% of the time", async () => {
    let survived = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) if ((await roundCrashPoint("seed", "client", i)) >= 2) survived++;
    expect(survived / n).toBeGreaterThan(0.46);
    expect(survived / n).toBeLessThan(0.53);
  });
});

describe("round seeds", () => {
  it("is deterministic for the same seeds and commits with SHA-256", async () => {
    expect(await roundCrashPoint("a", "b", 1)).toBe(await roundCrashPoint("a", "b", 1));
    expect(await seedCommitment("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("multiplier curve", () => {
  it("starts at 1x, doubles in under 6 s and inverts cleanly", () => {
    expect(multiplierAt(0)).toBe(1);
    expect(multiplierAt(msForMultiplier(2) + 1)).toBeGreaterThanOrEqual(2);
    expect(msForMultiplier(2)).toBeLessThan(6000);
  });
});

describe("settleBet", () => {
  it("pays stake times the cash-out below the crash", () => {
    expect(settleBet(100, 1.5, 2.3)).toBe(150);
    expect(settleBet(35, 2.01, 5)).toBe(70);
  });
  it("loses the stake when not cashed out or cashed at the crash", () => {
    expect(settleBet(100, null, 2.3)).toBe(0);
    expect(settleBet(100, 2.3, 2.3)).toBe(0);
  });
});

describe("validStake", () => {
  it("enforces limits and balance", () => {
    expect(validStake(50, 1000)).toBe(50);
    expect(validStake(5, 1000)).toBeNull();
    expect(validStake(HATARI.maxStake + 1, 1e9)).toBeNull();
    expect(validStake(500, 100)).toBeNull();
    expect(validStake(Number.NaN, 100)).toBeNull();
  });
});
