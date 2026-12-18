import { beforeEach, describe, expect, it } from "vitest";
import { HATARI, msForMultiplier } from "@uwanja/game-sdk";
import { createDrive, launch, startCrash, stepDrive, DRIVE } from "./drive";
import { DemoWallet, HatariRound } from "./round";

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

beforeEach(() => {
  (globalThis as { localStorage?: unknown }).localStorage = new MemoryStorage();
});

/** Force a known crash point so the tests don't depend on the random seed. */
function rigged(round: HatariRound, crash: number) {
  (round as unknown as { crashPoint: number }).crashPoint = crash;
}

describe("HatariRound", () => {
  it("starts with the demo balance and opens betting", async () => {
    const r = new HatariRound(new DemoWallet("t"));
    expect(r.balance).toBe(HATARI.demoStartBalance);
    await r.start(0);
    expect(r.phase).toBe("betting");
    expect(r.commitment).toMatch(/^[0-9a-f]{64}$/);
  });

  it("takes two bets on one round and settles each on its own", async () => {
    const r = new HatariRound(new DemoWallet("t"));
    await r.start(0);
    rigged(r, 3);
    expect(r.placeBet(100, null, 0, 0)).toBeNull();
    expect(r.placeBet(300, 1.5, 0, 1)).toBeNull();
    expect(r.placeBet(50, null, 0, 1)).not.toBeNull();
    expect(r.balance).toBe(HATARI.demoStartBalance - 400);
    r.tick(HATARI.bettingMs);
    // The second bet cashes out by itself at 1.5x; the first rides to the crash and loses.
    r.tick(HATARI.bettingMs + msForMultiplier(1.5) + 1);
    expect(r.bets[1]?.payout).toBe(450);
    expect(r.bets[0]?.cashedAt).toBeNull();
    r.tick(HATARI.bettingMs + msForMultiplier(3) + 1);
    expect(r.phase).toBe("crashed");
    expect(r.bets[0]?.payout).toBe(0);
    expect(r.balance).toBe(HATARI.demoStartBalance - 400 + 450);
    expect(r.history[0]?.bets.map((b) => b?.payout)).toEqual([0, 450]);
  });

  it("pays a cash-out before the crash and keeps the balance", async () => {
    const r = new HatariRound(new DemoWallet("t"));
    await r.start(0);
    rigged(r, 3);
    expect(r.placeBet(100, null, 0)).toBeNull();
    expect(r.balance).toBe(HATARI.demoStartBalance - 100);
    r.tick(HATARI.bettingMs);
    expect(r.phase).toBe("running");
    r.cashOut(HATARI.bettingMs + msForMultiplier(2) + 5);
    expect(r.bet?.cashedAt).toBeGreaterThanOrEqual(2);
    expect(r.balance).toBe(HATARI.demoStartBalance - 100 + r.bet!.payout!);
    expect(new DemoWallet("t").load()).toBe(r.balance);
  });

  it("loses the stake when the matatu crashes first", async () => {
    const r = new HatariRound(new DemoWallet("t"));
    await r.start(0);
    rigged(r, 1.5);
    r.placeBet(200, null, 0);
    r.tick(HATARI.bettingMs);
    const crashed = r.tick(HATARI.bettingMs + msForMultiplier(1.5) + 1);
    expect(crashed).toBe(true);
    expect(r.bet?.payout).toBe(0);
    // A late cash-out does nothing.
    r.cashOut(HATARI.bettingMs + msForMultiplier(1.5) + 2);
    expect(r.balance).toBe(HATARI.demoStartBalance - 200);
    expect(r.history[0]?.crash).toBe(1.5);
  });

  it("cashes out automatically at the target", async () => {
    const r = new HatariRound(new DemoWallet("t"));
    await r.start(0);
    rigged(r, 4);
    r.placeBet(100, 1.8, 0);
    r.tick(HATARI.bettingMs);
    r.tick(HATARI.bettingMs + msForMultiplier(1.8) + 1);
    expect(r.bet?.cashedAt).toBe(1.8);
    expect(r.bet?.payout).toBe(180);
  });

  it("refuses bets over the balance or outside betting", async () => {
    const r = new HatariRound(new DemoWallet("t"));
    expect(r.placeBet(100, null, 0)).not.toBeNull();
    await r.start(0);
    expect(r.placeBet(HATARI.demoStartBalance + 1, null, 0)).not.toBeNull();
    expect(r.placeBet(5, null, 0)).not.toBeNull();
  });
});

describe("self-driving matatu", () => {
  it("stays on the road, picks up passengers and crashes into a car", () => {
    const s = createDrive(42, 10);
    const firstStage = s.stages[0]!.waiting;
    launch(s);
    expect(s.passengers).toBe(firstStage);
    const dt = 1 / 30;
    let pickups = 0;
    let stoppedWithDoorOpen = false;
    for (let t = 0; t < 40; t += dt) {
      for (const e of stepDrive(s, dt, t)) if (e.kind === "pickup") pickups += e.count;
      expect(Math.abs(s.x)).toBeLessThanOrEqual(DRIVE.barrierX);
      if (s.door >= 1) {
        // The door only opens at a standstill.
        expect(s.speed).toBe(0);
        stoppedWithDoorOpen = true;
      }
    }
    expect(stoppedWithDoorOpen).toBe(true);
    expect(s.d).toBeGreaterThan(500);
    expect(pickups).toBeGreaterThan(0);
    expect(s.passengers).toBe(firstStage + pickups);

    startCrash(s);
    let impact = false;
    for (let t = 0; t < 4 && !impact; t += dt) impact = stepDrive(s, dt, 30 + t).some((e) => e.kind === "impact");
    expect(impact).toBe(true);
    expect(s.mode).toBe("wreck");
    for (let t = 0; t < 4; t += dt) stepDrive(s, dt, 40);
    expect(s.speed).toBeLessThan(5);
  });
});
