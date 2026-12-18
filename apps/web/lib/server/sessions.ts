import "server-only";

import { randomBytes, randomInt } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import {
  NGANYA,
  generateStage,
  levelFromXp,
  rewardFor,
  validateRun,
  type RunSubmission,
  type RunStats,
} from "@uwanja/game-sdk";
import { REWARDS } from "@uwanja/game-sdk";
import { txIds } from "@uwanja/economy";
import { adminDb, adminRtdb } from "@/lib/firebase/admin";
import { getGame } from "@/games/engine/catalog";
import { periodKeys } from "@/features/economy/periods";
import { badRequest, conflict, forbidden, HttpError } from "./http";
import { ledgerHas, readWallet, writeLedger } from "./ledger";

export async function startSession(uid: string, gameId: string) {
  const game = getGame(gameId);
  if (!game) throw badRequest("unknown_game", "That game does not exist.");
  if (game.status !== "available") throw forbidden("game_unavailable", `${game.title} is not playable yet.`);

  const db = adminDb();
  const sessionId = `s_${randomBytes(15).toString("base64url")}`;
  const seed = randomInt(1, 2 ** 31 - 1);
  const startedAt = Timestamp.now();
  const expiresAt = Timestamp.fromMillis(startedAt.toMillis() + NGANYA.maxRunMs + 60_000);
  await db.doc(`gameSessions/${sessionId}`).create({
    sessionId,
    uid,
    gameId,
    seed,
    status: "active",
    startedAt,
    expiresAt,
  });
  return { sessionId, seed, startedAt: startedAt.toMillis(), expiresAt: expiresAt.toMillis() };
}

/** Calendar day in Nairobi, used for the daily Shillings cap. */
function nairobiDay(ms: number): string {
  return new Date(ms + 3 * 3600_000).toISOString().slice(0, 10).replace(/-/g, "");
}

export interface SubmitResult {
  sessionId: string;
  verifiedScore: number;
  stats: RunStats;
  breakdown: Record<string, number>;
  reward: { shillings: number; xp: number; cappedBy: "none" | "daily" };
  personalBest: boolean;
  level: number;
}

/**
 * Verifies a finished run and, in one Firestore transaction: closes the
 * session (anti-replay), records the leaderboard entry, credits Shillings via
 * the ledger (idempotent by session id) and updates progression.
 */
export async function submitRun(uid: string, sub: RunSubmission): Promise<SubmitResult> {
  const db = adminDb();
  const sessionRef = db.doc(`gameSessions/${sub.sessionId}`);

  // Validate outside the transaction (pure CPU work), against a fresh read.
  const pre = await sessionRef.get();
  if (!pre.exists) throw badRequest("unknown_session", "That session does not exist.");
  if (pre.get("uid") !== uid) throw forbidden("not_your_session", "That session belongs to another player.");
  if (pre.get("status") !== "active") throw conflict("session_closed", "This run was already submitted.");

  const seed = Number(pre.get("seed"));
  const startedAtMs = (pre.get("startedAt") as Timestamp).toMillis();
  const layout = generateStage(seed);
  const verdict = validateRun(sub, layout, Date.now() - startedAtMs);

  if (!verdict.ok) {
    await db.runTransaction(async (tx) => {
      const s = await tx.get(sessionRef);
      if (s.get("status") !== "active") return;
      tx.update(sessionRef, {
        status: "rejected",
        rejectionReason: verdict.code,
        submittedAt: FieldValue.serverTimestamp(),
      });
    });
    console.warn("[runs] rejected", { uid, sessionId: sub.sessionId, code: verdict.code });
    throw new HttpError(422, verdict.code, verdict.reason);
  }

  if (Math.abs(verdict.clientDelta) > 2000) {
    console.warn("[runs] client/server score mismatch", { uid, sessionId: sub.sessionId, delta: verdict.clientDelta });
  }

  const { result } = verdict;
  const earned = rewardFor(result.stats);
  const gameId = String(pre.get("gameId"));

  const out = await db.runTransaction(async (tx) => {
    const userRef = db.doc(`users/${uid}`);
    const entryRef = db.doc(`leaderboards/${gameId}/entries/${uid}`);
    const capRef = db.doc(`rewardCaps/${uid}_${nairobiDay(Date.now())}`);
    const runTxId = txIds.runReward(sub.sessionId);

    const periodRefs = Object.values(periodKeys(Date.now())).map((key) => db.doc(`leaderboards/${gameId}/periods/${key}/entries/${uid}`));
    const [session, user, entry, cap, ...periodSnaps] = await Promise.all([
      tx.get(sessionRef),
      tx.get(userRef),
      tx.get(entryRef),
      tx.get(capRef),
      ...periodRefs.map((r) => tx.get(r)),
    ]);
    if (session.get("status") !== "active") throw conflict("session_closed", "This run was already submitted.");
    const alreadyPaid = await ledgerHas(db, tx, runTxId);
    const wallet = await readWallet(db, tx, uid);

    const paidToday = cap.exists ? Number(cap.get("shillings") ?? 0) : 0;
    const shillings = Math.max(0, Math.min(earned.shillings, REWARDS.dailyCap - paidToday));
    const cappedBy: "none" | "daily" = shillings < earned.shillings ? "daily" : "none";

    // ---- writes ----
    tx.update(sessionRef, {
      status: "submitted",
      submittedAt: FieldValue.serverTimestamp(),
      verifiedScore: result.score,
      rewardShillings: shillings,
      stats: result.stats,
      durationMs: sub.durationMs,
      distance: Math.round(sub.distance),
    });

    if (shillings > 0 && !alreadyPaid) {
      writeLedger(db, tx, wallet, {
        uid,
        transactionId: runTxId,
        type: "earn",
        currency: "shillings",
        amount: shillings,
        reference: sub.sessionId,
        description: `Nganya Rush run: ${result.score.toLocaleString("en-KE")} pts`,
      });
      tx.set(capRef, { uid, shillings: paidToday + shillings, expiresAt: new Date(Date.now() + 3 * 86400_000) }, { merge: true });
    }

    const prevBest = entry.exists ? Number(entry.get("bestScore") ?? 0) : -1;
    const personalBest = result.score > prevBest;
    if (personalBest) {
      tx.set(entryRef, {
        uid,
        username: String(user.get("username") ?? ""),
        displayName: String(user.get("displayName") ?? ""),
        avatar: user.get("avatar") ?? null,
        bestScore: result.score,
        bestSessionId: sub.sessionId,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    periodSnaps.forEach((snap, i) => {
      if (snap.exists && Number(snap.get("bestScore") ?? 0) >= result.score) return;
      tx.set(periodRefs[i]!, {
        uid,
        username: String(user.get("username") ?? ""),
        displayName: String(user.get("displayName") ?? ""),
        avatar: user.get("avatar") ?? null,
        bestScore: result.score,
        bestSessionId: sub.sessionId,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    const xpTotal = Number(user.get("experience") ?? 0) + earned.xp;
    const { level } = levelFromXp(xpTotal);
    tx.update(userRef, {
      experience: xpTotal,
      level,
      totalGamesPlayed: FieldValue.increment(1),
      totalWins: FieldValue.increment(result.stats.finished ? 1 : 0),
    });
    tx.update(db.doc(`publicProfiles/${uid}`), { level });

    return {
      reward: { shillings: alreadyPaid ? 0 : shillings, xp: earned.xp, cappedBy },
      personalBest,
      level,
      username: String(user.get("username") ?? ""),
    };
  });

  if (out.personalBest) {
    // Best-effort live board for in-game tickers; Firestore remains the source of truth.
    adminRtdb()
      .ref(`liveLeaderboards/${gameId}/${uid}`)
      .set({ score: result.score, username: out.username, at: Date.now() })
      .catch((e: unknown) => console.warn("[runs] live leaderboard write failed", e));
  }

  return {
    sessionId: sub.sessionId,
    verifiedScore: result.score,
    stats: result.stats,
    breakdown: result.breakdown,
    reward: out.reward,
    personalBest: out.personalBest,
    level: out.level,
  };
}
