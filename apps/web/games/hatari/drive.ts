import { createRng, laneX } from "@uwanja/game-sdk";
import { SIZES, type Kind } from "@/games/nganya-rush/traffic/kinds";

/**
 * The self-driving matatu. Distances are metres along the highway (world
 * z = -d), like Nganya Rush. The driver weaves between lanes to overtake,
 * drifts through each lane change, slows for passengers at every stage, and
 * when the round crashes swerves into the nearest car ahead.
 *
 * Nothing here decides the round: the crash point comes from the round's seed,
 * and the drive only acts it out.
 */

export const DRIVE = {
  /** Lane the stages sit beside (Kenya drives on the left). */
  stageLane: 0,
  stageX: -9.0,
  cruise: 34,
  launch: 12,
  pickupSpeed: 16,
  matatuLength: 5.2,
  barrierX: 8.6,
} as const;

export interface TrafficCar {
  kind: Kind;
  lane: number;
  d: number;
  x: number;
  speed: number;
  yaw: number;
  /** Knocked by the matatu: slides instead of driving. */
  hit: boolean;
  vd: number;
  vx: number;
  spin: number;
}

export interface Stage {
  d: number;
  /** People waiting here; they board as the matatu passes. */
  waiting: number;
  boarded: boolean;
}

export type DriveMode = "parked" | "driving" | "swerve" | "wreck";

export interface DriveState {
  mode: DriveMode;
  d: number;
  x: number;
  vx: number;
  yaw: number;
  speed: number;
  lane: number;
  laneTimer: number;
  passengers: number;
  /** The car the matatu hits, once the round has crashed. */
  victim: number;
  wreck: { vd: number; vx: number; spin: number };
  cars: TrafficCar[];
  stages: Stage[];
  /** Kerbside door, 0 shut to 1 open. */
  door: number;
  /**
   * Seconds left standing at a stage. Above 0 the door is open and people
   * board; between 0 and DWELL_CLOSE the door shuts before the matatu goes.
   */
  dwell: number;
  rng: () => number;
}

/** Seconds the matatu waits after its door starts shutting. */
const DWELL_CLOSE = -0.55;
/** How long a stop takes for a given number of people. */
export function dwellFor(waiting: number) {
  return 2.4 + waiting * 0.62;
}

export type DriveEvent = { kind: "pickup"; count: number; stage: number } | { kind: "impact"; d: number; x: number };

// Half the traffic is nganyas, so the showroom skins are on the road around you.
const KINDS: Kind[] = ["matatu", "saloon", "matatu", "pickup", "matatu", "lorry", "matatu", "saloon", "matatu", "bus", "matatu", "pickup"];

export function createDrive(seed: number, cars: number): DriveState {
  const s: DriveState = {
    mode: "parked",
    d: 0,
    x: laneX(0),
    vx: 0,
    yaw: 0,
    speed: 0,
    lane: 0,
    laneTimer: 0,
    passengers: 0,
    victim: -1,
    wreck: { vd: 0, vx: 0, spin: 0 },
    cars: [],
    stages: [],
    door: 1,
    dwell: DWELL_CLOSE,
    rng: createRng(seed),
  };
  for (let i = 0; i < cars; i++) {
    s.cars.push({ kind: KINDS[i % KINDS.length]!, lane: 1, d: 0, x: 0, speed: 0, yaw: 0, hit: false, vd: 0, vx: 0, spin: 0 });
  }
  resetDrive(s);
  return s;
}

/** Park at the first stage with fresh traffic ahead, ready for a new round. */
export function resetDrive(s: DriveState) {
  s.mode = "parked";
  s.d = 0;
  s.lane = 0;
  s.x = laneX(0);
  s.vx = 0;
  s.yaw = 0;
  s.speed = 0;
  s.laneTimer = 1.5;
  s.passengers = 0;
  s.victim = -1;
  // Parked at the first stage with the door open for boarding.
  s.door = 1;
  s.dwell = DWELL_CLOSE;
  s.stages = [{ d: 2, waiting: 3 + Math.floor(s.rng() * 4), boarded: false }];
  let d = 2;
  for (let i = 0; i < 6; i++) {
    d += 170 + s.rng() * 120;
    s.stages.push({ d, waiting: 1 + Math.floor(s.rng() * 4), boarded: false });
  }
  s.cars.forEach((c, i) => {
    c.hit = false;
    c.spin = 0;
    c.yaw = 0;
    c.vx = 0;
    c.vd = 0;
    c.lane = 1 + (i % 3);
    c.d = 30 + i * 32 + s.rng() * 14;
    c.x = laneX(c.lane);
    c.speed = laneSpeed(c, s.rng);
  });
}

function laneSpeed(c: TrafficCar, rng: () => number) {
  const heavy = c.kind === "bus" || c.kind === "lorry";
  return (heavy ? 9 : 11) + c.lane * 2.5 + rng() * 4;
}

const len = (c: TrafficCar) => SIZES[c.kind][2];

/** Nearest car ahead of `d` in `lane` within `range` metres, or null. */
function carAhead(s: DriveState, lane: number, d: number, range: number): TrafficCar | null {
  let best: TrafficCar | null = null;
  for (const c of s.cars) {
    if (c.hit || c.lane !== lane) continue;
    const gap = c.d - d;
    if (gap > -len(c) / 2 - 3 && gap < range && (!best || c.d < best.d)) best = c;
  }
  return best;
}

function laneClear(s: DriveState, lane: number) {
  for (const c of s.cars) {
    if (c.hit || c.lane !== lane) continue;
    const gap = c.d - s.d;
    if (gap > -9 && gap < 34) return false;
  }
  return true;
}

/** The matatu sets off. */
export function launch(s: DriveState) {
  s.mode = "driving";
  s.speed = Math.max(s.speed, 4);
  // The first stage's group boarded while bets were open.
  if (!s.stages[0]!.boarded) s.passengers += s.stages[0]!.waiting;
  s.stages[0]!.boarded = true;
}

/** The round crashed: pick the car to hit and swerve into it. */
export function startCrash(s: DriveState) {
  if (s.mode === "swerve" || s.mode === "wreck") return;
  if (s.mode === "parked") launch(s);
  let best = -1;
  let bestScore = Infinity;
  s.cars.forEach((c, i) => {
    const gap = c.d - s.d;
    if (gap < 5 || gap > 32) return;
    const score = gap + Math.abs(c.lane - s.lane) * 8;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  if (best < 0) {
    // Nobody close: a car pulls out of the next lane, just ahead.
    best = 0;
    const c = s.cars[0]!;
    c.lane = s.lane === 3 ? 2 : s.lane + 1;
    c.d = s.d + 20;
    c.x = laneX(c.lane);
    c.speed = 10;
  }
  s.victim = best;
  s.dwell = DWELL_CLOSE;
  s.mode = "swerve";
}

/** One simulation step. Returns what happened, for sound and effects. */
export function stepDrive(s: DriveState, dt: number, elapsedS: number): DriveEvent[] {
  const events: DriveEvent[] = [];
  const victim = s.victim >= 0 ? s.cars[s.victim]! : null;

  // ---- Traffic ----
  for (const c of s.cars) {
    if (c.hit) {
      c.d += c.vd * dt;
      c.x = clampX(c.x + c.vx * dt);
      c.yaw += c.spin * dt;
      const k = Math.exp(-2.2 * dt);
      c.vd *= k;
      c.vx *= k;
      c.spin *= k;
      continue;
    }
    // After the crash the highway jams up behind the wreck.
    if (s.mode === "wreck") c.speed = Math.max(0, c.speed - 9 * dt);
    let v = c.speed;
    for (const o of s.cars) {
      if (o !== c && o.lane === c.lane && o.d > c.d && o.d - c.d < 16) v = Math.min(v, o.hit ? 0 : o.speed * 0.95);
    }
    // Queue behind the matatu while it stands at a stage.
    if ((s.mode === "driving" || s.mode === "parked") && Math.abs(c.x - s.x) < 2.6 && s.d > c.d && s.d - c.d < 16) v = Math.min(v, s.speed * 0.95);
    c.d += v * dt;
    c.x += (laneX(c.lane) - c.x) * (1 - Math.exp(-3 * dt));
    if (s.mode === "driving" && (c.d < s.d - 45 || c.d > s.d + 420)) respawn(s, c);
  }

  // ---- Matatu ----
  const doorOpen = s.mode === "parked" || (s.mode === "driving" && s.dwell > 0);
  s.door = doorOpen ? Math.min(1, s.door + dt / 0.9) : Math.max(0, s.door - dt / 0.6);
  if (s.mode === "parked") return events;

  if (s.mode === "wreck") {
    s.d += s.wreck.vd * dt;
    s.x = clampX(s.x + s.wreck.vx * dt);
    s.yaw += s.wreck.spin * dt;
    const k = Math.exp(-1.5 * dt);
    s.wreck.vd *= k;
    s.wreck.vx *= k;
    s.wreck.spin *= Math.exp(-1.1 * dt);
    s.speed = s.wreck.vd;
    return events;
  }

  let brakeTo = Infinity;
  let targetSpeed = DRIVE.launch + (DRIVE.cruise - DRIVE.launch) * (1 - Math.exp(-elapsedS / 6));
  let targetLane = s.lane;

  if (s.mode === "swerve" && victim) {
    targetLane = victim.lane;
    targetSpeed = Math.max(s.speed, victim.speed + 22);
    // Aim straight at it.
    s.vx = (victim.x - s.x) * 3.2;
    const gap = victim.d - s.d;
    if (gap < (len(victim) + DRIVE.matatuLength) / 2 && Math.abs(victim.x - s.x) < 2.4) {
      const side = Math.sign(s.x - victim.x) || (s.rng() < 0.5 ? -1 : 1);
      s.mode = "wreck";
      s.wreck = { vd: s.speed * 0.45, vx: side * 5, spin: side * 3.2 };
      victim.hit = true;
      // Shunted forward and spun towards the other lane, staying in shot.
      victim.vd = victim.speed * 0.6 + s.speed * 0.2;
      victim.vx = -side * 5;
      victim.spin = -side * 2.8;
      events.push({ kind: "impact", d: (s.d + victim.d) / 2, x: (s.x + victim.x) / 2 });
    }
  } else if (s.dwell > DWELL_CLOSE) {
    // Standing at a stage while people board, then waiting for the door to shut.
    s.dwell -= dt;
    s.speed = 0;
    s.vx *= Math.exp(-8 * dt);
    targetSpeed = 0;
  } else {
    // Passengers: the next stage pulls the matatu into the left lane, where it
    // brakes to a stop with its door beside the waiting group.
    const next = nextStage(s);
    if (next && next.d - s.d < 75) {
      targetLane = DRIVE.stageLane;
      targetSpeed = Math.min(targetSpeed, DRIVE.pickupSpeed);
      const gap = next.d - s.d;
      brakeTo = Math.max(1.2, Math.sqrt(2 * 4.5 * Math.max(0, gap)));
      if (gap < 0.6) {
        next.boarded = true;
        s.passengers += next.waiting;
        s.dwell = dwellFor(next.waiting);
        s.speed = 0;
        brakeTo = 0;
        events.push({ kind: "pickup", count: next.waiting, stage: s.stages.indexOf(next) });
      }
    } else {
      s.laneTimer -= dt;
      const blocker = carAhead(s, s.lane, s.d, 30);
      if (blocker || s.laneTimer <= 0) {
        // Overtake, or weave for fun: try lanes in random order.
        const order = [0, 1, 2, 3].sort(() => s.rng() - 0.5);
        const pick = order.find((l) => l !== s.lane && Math.abs(l - s.lane) <= 2 && laneClear(s, l));
        if (pick !== undefined) targetLane = pick;
        s.laneTimer = 1.6 + s.rng() * 2.2;
      }
      const ahead = carAhead(s, targetLane, s.d, 22);
      if (ahead && targetLane === s.lane) targetSpeed = Math.min(targetSpeed, ahead.speed);
    }
    s.lane = targetLane;
    const want = (laneX(s.lane) - s.x) * 1.9;
    s.vx += (Math.max(-7, Math.min(7, want)) - s.vx) * (1 - Math.exp(-5 * dt));
  }

  s.speed += (targetSpeed - s.speed) * (1 - Math.exp(-(s.mode === "swerve" ? 3 : 0.9) * dt));
  if (s.speed > brakeTo) s.speed = Math.max(brakeTo, s.speed - 7 * dt);
  s.d += s.speed * dt;
  s.x = clampX(s.x + s.vx * dt);
  // Drift: the body turns further than the path, so the tail steps out.
  const travel = Math.atan2(s.vx, Math.max(4, s.speed));
  s.yaw += (-travel * 2.6 - s.yaw) * (1 - Math.exp(-6 * dt));

  // Recycle stages behind into new ones ahead.
  for (const st of s.stages) {
    if (st.boarded && st.d < s.d - 60) {
      st.d = Math.max(...s.stages.map((o) => o.d)) + 170 + s.rng() * 120;
      st.waiting = 1 + Math.floor(s.rng() * 4);
      st.boarded = false;
    }
  }
  return events;
}

/** The closest stage ahead that still has people waiting. */
function nextStage(s: DriveState): Stage | null {
  let best: Stage | null = null;
  for (const st of s.stages) if (!st.boarded && st.d > s.d - 2 && (!best || st.d < best.d)) best = st;
  return best;
}

function respawn(s: DriveState, c: TrafficCar) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const lane = Math.floor(s.rng() * 4);
    const d = s.d + 160 + s.rng() * 220;
    if (lane === DRIVE.stageLane && s.stages.some((st) => Math.abs(st.d - d) < 90)) continue;
    if (s.cars.some((o) => o !== c && o.lane === lane && Math.abs(o.d - d) < 26)) continue;
    c.lane = lane;
    c.d = d;
    c.x = laneX(lane);
    c.speed = laneSpeed(c, s.rng);
    return;
  }
  c.d = s.d + 500;
}

function clampX(x: number) {
  return Math.max(-DRIVE.barrierX, Math.min(DRIVE.barrierX, x));
}

/** Speed for the matatu's wheels and brake lights. */
export function matatuTelemetry(s: DriveState) {
  return {
    speed: s.speed,
    braking: s.mode === "wreck" || (s.mode === "driving" && (s.dwell > DWELL_CLOSE || (nextStage(s)?.d ?? Infinity) - s.d < 75)),
    drifting: Math.abs(s.yaw) > 0.12 || s.mode === "wreck",
    steer: Math.max(-1, Math.min(1, -s.yaw * 2)),
  };
}
