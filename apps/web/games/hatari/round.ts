"use client";

import { HATARI, msForMultiplier, multiplierAt, randomSeed, roundCrashPoint, seedCommitment, settleBet, validStake } from "@uwanja/game-sdk";

export type RoundPhase = "preparing" | "betting" | "running" | "crashed";

export interface Bet {
  stake: number;
  /** Cash out automatically at this multiplier, if set. */
  autoCashOut: number | null;
  cashedAt: number | null;
  /** Demo KSh paid back once settled: 0 for a lost bet. */
  payout: number | null;
}

export interface RoundRecord {
  nonce: number;
  crash: number;
  commitment: string;
  serverSeed: string;
  clientSeed: string;
  /** Your bets on the round, one per bet slot. */
  bets: (Bet | null)[];
}

/** You can have this many bets on one round, each cashed out on its own. */
export const BET_SLOTS = 2;

export interface HatariSnapshot {
  phase: RoundPhase;
  nonce: number;
  multiplier: number;
  /** Known only once the round has crashed. */
  crash: number | null;
  bettingLeftMs: number;
  nextRoundMs: number;
  balance: number;
  /** Bets in each slot. */
  bets: (Bet | null)[];
  /** The first slot's bet. */
  bet: Bet | null;
  commitment: string;
  clientSeed: string;
  history: RoundRecord[];
  /** Short-lived message after a cash-out or a loss. */
  notice: { id: number; text: string; tone: "win" | "loss" } | null;
}

type Listener = () => void;
const HISTORY = 20;

/**
 * The demo wallet lives in this browser only. Demo KSh has no cash value: it
 * cannot be bought, withdrawn or swapped for Shillings or Kibo Gems.
 */
export class DemoWallet {
  constructor(private readonly key: string) {}

  load(): number {
    try {
      const raw = localStorage.getItem(this.key);
      const n = raw === null ? NaN : Number(raw);
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : HATARI.demoStartBalance;
    } catch {
      return HATARI.demoStartBalance;
    }
  }

  save(balance: number) {
    try {
      localStorage.setItem(this.key, String(Math.floor(balance)));
    } catch {
      // Private mode: the balance just won't survive a reload.
    }
  }
}

/**
 * One Hatari table, run in the browser for the demo. Each round: bets open,
 * the matatu sets off and the multiplier climbs until the round's crash
 * point, then a short pause. The crash point is fixed before betting opens
 * and its seed hash is shown, so players can verify it afterwards.
 *
 * Before real money, this must move to the server: the server holds the seed,
 * times the round and settles bets, and the browser only displays it.
 */
export class HatariRound {
  phase: RoundPhase = "preparing";
  nonce = 0;
  commitment = "";
  clientSeed: string;
  private serverSeed = "";
  /** The round's crash point. The scene reads it only after the crash. */
  private crashPoint = 1;
  bettingEnds = 0;
  runStart = 0;
  crashMs = 0;
  crashedAt = 0;
  balance: number;
  bets: (Bet | null)[] = Array.from({ length: BET_SLOTS }, () => null);
  history: RoundRecord[] = [];
  private notice: HatariSnapshot["notice"] = null;
  private noticeId = 0;
  private listeners = new Set<Listener>();
  private snapshot: HatariSnapshot;
  private active = false;

  constructor(private readonly wallet: DemoWallet) {
    this.balance = wallet.load();
    this.clientSeed = randomSeed().slice(0, 16);
    this.snapshot = this.build(0);
  }

  /** Opens the table: the first round's betting starts as soon as its seed is drawn. */
  start(now: number): Promise<void> {
    this.active = true;
    return this.prepare(now);
  }

  /** Closes the table. A bet still open stays in the round; reopening refunds nothing and loses nothing. */
  stop() {
    this.active = false;
  }

  /** Draws the next round's seed and opens betting. */
  async prepare(now: number) {
    this.phase = "preparing";
    this.nonce += 1;
    this.serverSeed = randomSeed();
    this.commitment = await seedCommitment(this.serverSeed);
    this.crashPoint = await roundCrashPoint(this.serverSeed, this.clientSeed, this.nonce);
    if (!this.active) return;
    this.bets = this.bets.map(() => null);
    this.phase = "betting";
    this.bettingEnds = now + HATARI.bettingMs;
    this.publish(now);
  }

  /** Milliseconds since the matatu set off (0 before it does). */
  elapsed(now: number) {
    if (this.phase === "running") return now - this.runStart;
    if (this.phase === "crashed") return this.crashMs;
    return 0;
  }

  /** Advance the round. Call every frame. Returns true when the round crashed this tick. */
  tick(now: number): boolean {
    if (this.phase === "betting" && now >= this.bettingEnds) {
      this.phase = "running";
      this.runStart = this.bettingEnds;
      this.crashMs = msForMultiplier(this.crashPoint);
    }
    if (this.phase === "running") {
      const t = now - this.runStart;
      this.bets.forEach((bet, slot) => {
        const auto = bet?.autoCashOut;
        if (bet && bet.cashedAt === null && auto && auto < this.crashPoint && t >= msForMultiplier(auto)) this.settleCashOut(slot, auto, now);
      });
      if (t >= this.crashMs) {
        this.crash(now);
        return true;
      }
    } else if (this.phase === "crashed" && this.active && now - this.crashedAt >= HATARI.crashPauseMs) {
      void this.prepare(now);
    }
    return false;
  }

  /** The first slot's bet. */
  get bet(): Bet | null {
    return this.bets[0] ?? null;
  }

  placeBet(stake: number, autoCashOut: number | null, now: number, slot = 0): string | null {
    if (this.phase !== "betting") return "Bets open between rounds.";
    if (slot < 0 || slot >= BET_SLOTS) return "No such bet slot.";
    if (this.bets[slot]) return "This slot already has a bet on this round.";
    const s = validStake(stake, this.balance);
    if (s === null) {
      if (stake > this.balance) return "Not enough demo KSh.";
      return `Stake between KSh ${HATARI.minStake} and KSh ${HATARI.maxStake.toLocaleString("en-KE")}.`;
    }
    const auto = autoCashOut !== null && Number.isFinite(autoCashOut) && autoCashOut >= 1.01 ? Math.floor(autoCashOut * 100) / 100 : null;
    this.balance -= s;
    this.bets[slot] = { stake: s, autoCashOut: auto, cashedAt: null, payout: null };
    this.wallet.save(this.balance);
    this.publish(now);
    return null;
  }

  cancelBet(now: number, slot = 0) {
    const bet = this.bets[slot];
    if (this.phase !== "betting" || !bet) return;
    this.balance += bet.stake;
    this.bets[slot] = null;
    this.wallet.save(this.balance);
    this.publish(now);
  }

  cashOut(now: number, slot = 0) {
    // Settle the clock first: a press that arrives after the crash point loses.
    if (this.tick(now) || this.phase !== "running") return;
    const bet = this.bets[slot];
    if (!bet || bet.cashedAt !== null) return;
    this.settleCashOut(slot, multiplierAt(now - this.runStart), now);
  }

  resetBalance(now: number) {
    if (this.bets.some((b) => b && b.payout === null)) return;
    this.balance = HATARI.demoStartBalance;
    this.wallet.save(this.balance);
    this.publish(now);
  }

  private settleCashOut(slot: number, at: number, now: number) {
    const bet = this.bets[slot]!;
    bet.cashedAt = at;
    bet.payout = settleBet(bet.stake, at, this.crashPoint);
    this.balance += bet.payout;
    this.wallet.save(this.balance);
    this.say(`Cashed out at ${at.toFixed(2)}x: +KSh ${bet.payout.toLocaleString("en-KE")}`, "win");
    this.publish(now);
  }

  private crash(now: number) {
    this.phase = "crashed";
    this.crashedAt = now;
    const lost = this.bets.filter((b): b is Bet => !!b && b.cashedAt === null);
    for (const b of lost) b.payout = 0;
    if (lost.length) this.say(`Ajali! Lost KSh ${lost.reduce((n, b) => n + b.stake, 0).toLocaleString("en-KE")}`, "loss");
    this.history = [
      { nonce: this.nonce, crash: this.crashPoint, commitment: this.commitment, serverSeed: this.serverSeed, clientSeed: this.clientSeed, bets: this.bets.map((b) => (b ? { ...b } : null)) },
      ...this.history,
    ].slice(0, HISTORY);
    this.publish(now);
  }

  private say(text: string, tone: "win" | "loss") {
    this.notice = { id: ++this.noticeId, text, tone };
  }

  // ---- HUD store (useSyncExternalStore) ----

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  getSnapshot = () => this.snapshot;

  publish(now: number) {
    this.snapshot = this.build(now);
    for (const l of this.listeners) l();
  }

  private build(now: number): HatariSnapshot {
    const crashed = this.phase === "crashed";
    return {
      phase: this.phase,
      nonce: this.nonce,
      multiplier: crashed ? this.crashPoint : this.phase === "running" ? multiplierAt(now - this.runStart) : 1,
      crash: crashed ? this.crashPoint : null,
      bettingLeftMs: this.phase === "betting" ? Math.max(0, this.bettingEnds - now) : 0,
      nextRoundMs: crashed ? Math.max(0, HATARI.crashPauseMs - (now - this.crashedAt)) : 0,
      balance: this.balance,
      bets: this.bets.map((b) => (b ? { ...b } : null)),
      bet: this.bet ? { ...this.bet } : null,
      commitment: this.commitment,
      clientSeed: this.clientSeed,
      history: this.history,
      notice: this.notice,
    };
  }
}
