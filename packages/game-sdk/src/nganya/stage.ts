import { createRng, randInt } from "../rng";

/**
 * Nganya Rush stage rules. Distances are metres along the highway
 * ("track distance", positive forward). The 3D world maps distance d to
 * world z = -d. Everything here is deterministic from the session seed so the
 * server can rebuild the exact layout the client played.
 */
export const NGANYA = {
  gameId: "nganya-rush",
  stageLength: 3000,
  laneCount: 4,
  laneWidth: 4,
  /** Top speed the handling model allows (m/s, ~166 km/h). */
  topSpeed: 46,
  /** Upper bound the verifier tolerates (m/s), slightly above topSpeed. */
  verifierMaxSpeed: 50,
  /** Passenger pickups only count below this speed (m/s, ~50 km/h). */
  pickupMaxSpeed: 14,
  /** Drifting below this speed does not score (m/s). */
  minDriftSpeed: 12,
  bpm: 112,
  beatsPerCheckpoint: 4,
  /** Beats may be hit in this window before passing a gate (ms). */
  beatLeadInMs: 9000,
  perfectWindowMs: 70,
  goodWindowMs: 150,
  maxRunMs: 15 * 60 * 1000,
  maxEvents: 2000,
} as const;

export const BEAT_MS = 60000 / NGANYA.bpm;

/** Lane centre X, lane 0 = leftmost. Kenya drives on the left. */
export function laneX(lane: number): number {
  const half = (NGANYA.laneCount * NGANYA.laneWidth) / 2;
  return -half + NGANYA.laneWidth * (lane + 0.5);
}

export interface CoinSpawn {
  id: string;
  lane: number;
  d: number;
}
export interface PassengerStop {
  id: string;
  name: string;
  d: number;
  /** Zone length along the road (m). */
  length: number;
  waiting: number;
}
export interface DriftZone {
  id: string;
  start: number;
  end: number;
}
export interface Checkpoint {
  id: string;
  d: number;
  label: string;
}
export interface StageLayout {
  seed: number;
  length: number;
  coins: CoinSpawn[];
  stops: PassengerStop[];
  driftZones: DriftZone[];
  checkpoints: Checkpoint[];
}

const STOP_NAMES = [
  "Nyayo Stage",
  "South C",
  "Bellevue",
  "Imara Daima",
  "Kencom",
  "Railways",
  "Capitol Hill",
  "Sabasaba",
];

const CHECKPOINT_LABELS = ["Mlolongo", "Cabanas", "GM", "Bunyala", "Haile Selassie", "Kenyatta Ave"];

function nearAny(d: number, points: number[], gap: number): boolean {
  return points.some((p) => Math.abs(p - d) < gap);
}

export function generateStage(seed: number): StageLayout {
  const rng = createRng(seed);
  const L = NGANYA.stageLength;

  const checkpoints: Checkpoint[] = [];
  for (let i = 0; i < 6; i++) {
    checkpoints.push({ id: `cp${i}`, d: 420 + i * 470, label: CHECKPOINT_LABELS[i] ?? `Gate ${i + 1}` });
  }
  const cpD = checkpoints.map((c) => c.d);

  const names = [...STOP_NAMES];
  const stops: PassengerStop[] = [];
  for (let i = 0; i < 5; i++) {
    let d = 230 + i * 560 + randInt(rng, -40, 40);
    while (nearAny(d, cpD, 110)) d += 25;
    const nameIdx = randInt(rng, 0, names.length - 1);
    const name = names.splice(nameIdx, 1)[0] ?? `Stage ${i + 1}`;
    stops.push({ id: `st${i}`, name, d, length: 34, waiting: randInt(rng, 2, 4) });
  }
  const stopD = stops.map((s) => s.d);

  const driftZones: DriftZone[] = [];
  for (let i = 0; i < 4; i++) {
    let start = 560 + i * 640 + randInt(rng, -30, 30);
    while (nearAny(start + 45, [...cpD, ...stopD], 110)) start += 20;
    driftZones.push({ id: `dz${i}`, start, end: start + 90 });
  }

  const blocked = (d: number) =>
    nearAny(d, stopD, 45) || driftZones.some((z) => d > z.start - 15 && d < z.end + 15);

  const coins: CoinSpawn[] = [];
  let n = 0;
  for (let rowStart = 120; rowStart < L - 80; rowStart += randInt(rng, 55, 85)) {
    const lane = randInt(rng, 0, NGANYA.laneCount - 1);
    const count = randInt(rng, 3, 6);
    for (let k = 0; k < count; k++) {
      const d = rowStart + k * 9;
      if (blocked(d)) continue;
      coins.push({ id: `c${n++}`, lane, d });
    }
  }

  return { seed, length: L, coins, stops, driftZones, checkpoints };
}
