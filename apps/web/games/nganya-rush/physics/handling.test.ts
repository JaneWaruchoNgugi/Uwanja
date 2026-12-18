import { describe, expect, it } from "vitest";
import { NGANYA } from "@uwanja/game-sdk";
import { NITRO, stepHandling } from "./handling";

const idle = { throttle: 0, brake: 0, steer: 0, handbrake: false };
const dt = 1 / 60;

function drive(steps: number, input = { ...idle, throttle: 1 }, start = { vx: 0, vz: 0, h: 0 }) {
  let s = { vx: start.vx, vz: start.vz, heading: start.h, speed: 0, slip: 0, drifting: false };
  for (let i = 0; i < steps; i++) s = stepHandling(input, s.vx, s.vz, s.heading, dt);
  return s;
}

describe("matatu handling", () => {
  it("accelerates down the highway and never exceeds the verified top speed", () => {
    const s = drive(60 * 30);
    expect(s.vz).toBeLessThan(0);
    expect(s.speed).toBeGreaterThan(NGANYA.topSpeed * 0.9);
    expect(s.speed).toBeLessThanOrEqual(NGANYA.topSpeed);
    expect(Math.hypot(s.vx, s.vz)).toBeLessThan(NGANYA.verifierMaxSpeed);
  });
  it("brakes to a stop", () => {
    const fast = drive(60 * 5);
    const s = drive(60 * 4, { ...idle, brake: 1 }, { vx: fast.vx, vz: fast.vz, h: 0 });
    expect(s.speed).toBeLessThanOrEqual(0.5);
  });
  it("steering right moves the car to the right (+x)", () => {
    const fast = drive(60 * 3);
    const s = drive(30, { ...idle, throttle: 1, steer: 1 }, { vx: fast.vx, vz: fast.vz, h: 0 });
    expect(s.heading).toBeLessThan(0);
    expect(s.vx).toBeGreaterThan(0);
  });
  it("only counts a drift above the minimum speed", () => {
    expect(drive(10, { ...idle, handbrake: true, steer: 1 }).drifting).toBe(false);
    const fast = drive(60 * 4);
    const s = drive(20, { ...idle, throttle: 1, handbrake: true, steer: 1 }, { vx: fast.vx, vz: fast.vz, h: 0 });
    expect(s.drifting).toBe(true);
    expect(Math.abs(s.slip)).toBeGreaterThan(0.5);
  });
  it("eases back to straight when the player lets go", () => {
    const s = drive(60 * 2, { ...idle, throttle: 1 }, { vx: 0, vz: -20, h: 0.5 });
    expect(Math.abs(s.heading)).toBeLessThan(0.05);
  });
  it("nitro lifts the cap but keeps track speed under the verifier limit, even while drifting", () => {
    let s = drive(60 * 30);
    let peak = 0;
    for (let i = 0; i < 60 * 10; i++) {
      s = stepHandling({ ...idle, throttle: 1, handbrake: i % 120 < 50, steer: i % 240 < 120 ? 1 : -1 }, s.vx, s.vz, s.heading, dt, true);
      peak = Math.max(peak, -s.vz);
    }
    s = drive(60 * 20, { ...idle, throttle: 1 }, { vx: 0, vz: -NGANYA.topSpeed, h: 0 });
    let boosted = { ...s };
    for (let i = 0; i < 60 * 8; i++) boosted = stepHandling({ ...idle, throttle: 1 }, boosted.vx, boosted.vz, boosted.heading, dt, true);
    expect(boosted.speed).toBeGreaterThan(NGANYA.topSpeed + 1);
    expect(boosted.speed).toBeLessThanOrEqual(NITRO.topSpeed);
    expect(peak).toBeLessThan(NGANYA.verifierMaxSpeed);
  });
  it("bleeds off the extra speed smoothly after a burn", () => {
    let s: ReturnType<typeof stepHandling> = { vx: 0, vz: -NITRO.topSpeed, heading: 0, speed: NITRO.topSpeed, slip: 0, drifting: false };
    s = stepHandling({ ...idle, throttle: 1 }, s.vx, s.vz, s.heading, dt);
    expect(s.speed).toBeGreaterThan(NGANYA.topSpeed);
    expect(-s.vz).toBeGreaterThan(NITRO.topSpeed - 0.5);
    for (let i = 0; i < 60 * 3; i++) s = stepHandling({ ...idle, throttle: 1 }, s.vx, s.vz, s.heading, dt);
    expect(s.speed).toBeLessThanOrEqual(NGANYA.topSpeed);
  });
});
