import "server-only";

import { adminDb } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/server/http";

/**
 * Fixed-window rate limiter stored in Firestore (`rateLimits`, closed to
 * clients by security rules). Works across serverless instances, which an
 * in-memory limiter would not.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<void> {
  const windowStart = Math.floor(Date.now() / 1000 / windowSeconds) * windowSeconds;
  const safeKey = key.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 200);
  const ref = adminDb().doc(`rateLimits/${safeKey}_${windowStart}`);
  const allowed = await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const count = (snap.exists ? (snap.get("count") as number) : 0) + 1;
    if (count > limit) return false;
    tx.set(ref, {
      count,
      // Firestore TTL policy on `expiresAt` cleans these up (see docs/DEPLOYMENT.md).
      expiresAt: new Date((windowStart + windowSeconds * 2) * 1000),
    });
    return true;
  });
  if (!allowed) throw new HttpError(429, "rate_limited", "Too many requests. Wait a moment and try again.");
}
