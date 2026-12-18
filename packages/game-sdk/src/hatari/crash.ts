/**
 * Hatari round maths. A round's crash point comes from a SHA-256 hash, so a
 * player can check it afterwards: the server seed's hash is shown before
 * betting opens and the seed itself after the crash.
 *
 * Demo only: every stake is demo KSh, which has no cash value and never
 * touches the Shillings or Kibo Gems wallets.
 */
export const HATARI = {
  gameId: "hatari",
  /** The share of stakes the game keeps over many rounds (1%). */
  houseEdge: 0.01,
  /** Multiplier growth per second: m(t) = e^(growth * t). 2x at ~5.8 s, 10x at ~19 s. */
  growth: 0.12,
  /** Rounds stop here even if the hash says higher. */
  maxMultiplier: 100,
  /** Time to place bets before the matatu sets off (ms). */
  bettingMs: 7000,
  /** Pause after a crash before the next round opens (ms). */
  crashPauseMs: 4000,
  minStake: 10,
  maxStake: 5000,
  demoStartBalance: 10_000,
} as const;

const TWO_52 = 2 ** 52;

/** Crash point (>= 1.00, two decimals) from a hex hash. Uses its first 52 bits. */
export function crashPointFromHash(hex: string): number {
  if (!/^[0-9a-f]{13,}$/i.test(hex)) throw new Error("hash must be at least 13 hex characters");
  const r = parseInt(hex.slice(0, 13), 16) / TWO_52;
  const raw = (1 - HATARI.houseEdge) / (1 - r);
  return Math.min(HATARI.maxMultiplier, Math.max(1, Math.floor(raw * 100) / 100));
}

/** The live multiplier `ms` after the matatu sets off, floored to two decimals. */
export function multiplierAt(ms: number): number {
  const m = Math.exp((HATARI.growth * Math.max(0, ms)) / 1000);
  return Math.floor(m * 100) / 100;
}

/** When the live multiplier first reaches `m` (ms after the start). */
export function msForMultiplier(m: number): number {
  return (Math.log(Math.max(1, m)) / HATARI.growth) * 1000;
}

/**
 * What a bet pays back. `cashedAt` is the multiplier the player cashed out at,
 * or null if they rode it into the crash. Cashing out at or above the crash
 * point is impossible, so it is treated as lost.
 */
export function settleBet(stake: number, cashedAt: number | null, crash: number): number {
  if (cashedAt === null || cashedAt >= crash || cashedAt < 1) return 0;
  return Math.floor(stake * cashedAt);
}

/** Whole demo KSh between the limits, or null if the stake is not allowed. */
export function validStake(stake: number, balance: number): number | null {
  if (!Number.isFinite(stake)) return null;
  const s = Math.floor(stake);
  if (s < HATARI.minStake || s > HATARI.maxStake || s > balance) return null;
  return s;
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The commitment shown before betting opens. */
export function seedCommitment(serverSeed: string): Promise<string> {
  return sha256Hex(serverSeed);
}

/** The round's crash point from its revealed seeds. */
export async function roundCrashPoint(serverSeed: string, clientSeed: string, nonce: number): Promise<number> {
  return crashPointFromHash(await sha256Hex(`${serverSeed}:${clientSeed}:${nonce}`));
}

/** A fresh random seed (64 hex characters). */
export function randomSeed(): string {
  const b = new Uint8Array(32);
  globalThis.crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}
