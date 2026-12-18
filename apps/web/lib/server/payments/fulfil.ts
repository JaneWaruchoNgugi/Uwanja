import "server-only";

import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getGemPack, totalGems, txIds, type GemPack } from "@uwanja/economy";
import type { PaymentProvider } from "@uwanja/shared-types";
import { adminDb } from "@/lib/firebase/admin";
import { badRequest } from "../http";
import { ledgerHas, readWallet, writeLedger } from "../ledger";

/** Payment reference derived from (uid, idempotencyKey): retries map to the same record. */
export function paymentReference(uid: string, idempotencyKey: string): string {
  return `p_${createHash("sha256").update(`${uid}:${idempotencyKey}`).digest("base64url").slice(0, 22)}`;
}

export function requirePack(packId: string): GemPack {
  const pack = getGemPack(packId);
  if (!pack) throw badRequest("unknown_pack", "That gem pack does not exist.");
  return pack;
}

/**
 * Creates the pending payment record, or returns the existing one for a
 * retried request. Returns `created: false` when it already existed.
 */
export async function createPendingPayment(input: {
  uid: string;
  provider: PaymentProvider;
  pack: GemPack;
  idempotencyKey: string;
  amountMinor: number;
  currency: "KES" | "USD";
  extra?: Record<string, unknown>;
}) {
  const db = adminDb();
  const reference = paymentReference(input.uid, input.idempotencyKey);
  const ref = db.doc(`paymentTransactions/${reference}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) {
      return { reference, created: false, status: String(snap.get("status")), providerReference: snap.get("providerReference") as string | null };
    }
    tx.create(ref, {
      reference,
      uid: input.uid,
      provider: input.provider,
      packId: input.pack.packId,
      gems: totalGems(input.pack),
      amountMinor: input.amountMinor,
      currency: input.currency,
      status: "pending",
      idempotencyKey: input.idempotencyKey,
      providerReference: null,
      failureReason: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      ...input.extra,
    });
    return { reference, created: true, status: "pending", providerReference: null };
  });
}

export async function attachProviderReference(reference: string, providerReference: string, status: "processing" | "pending" = "processing") {
  await adminDb().doc(`paymentTransactions/${reference}`).update({
    providerReference,
    status,
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export type FulfilOutcome = "credited" | "already_completed" | "already_failed" | "not_found" | "amount_mismatch";

/**
 * Credits Kibo Gems for a VERIFIED payment. Idempotent three ways: the payment
 * status, the deterministic ledger id, and the transaction itself. Duplicate
 * callbacks/webhooks therefore never issue duplicate currency.
 */
export async function completePayment(reference: string, verified: { amountMinor: number; currency: string; receipt: string }): Promise<FulfilOutcome> {
  const db = adminDb();
  const ref = db.doc(`paymentTransactions/${reference}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return "not_found";
    const status = snap.get("status");
    if (status === "completed") return "already_completed";
    if (status === "failed" || status === "cancelled") return "already_failed";

    const uid = String(snap.get("uid"));
    const expectedAmount = Number(snap.get("amountMinor"));
    const expectedCurrency = String(snap.get("currency")).toUpperCase();
    if (verified.amountMinor !== expectedAmount || verified.currency.toUpperCase() !== expectedCurrency) {
      tx.update(ref, {
        status: "failed",
        failureReason: `amount_mismatch: got ${verified.amountMinor} ${verified.currency}`,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return "amount_mismatch";
    }

    const ledgerId = txIds.payment(reference);
    const paid = await ledgerHas(db, tx, ledgerId);
    const wallet = await readWallet(db, tx, uid);
    if (!paid) {
      writeLedger(db, tx, wallet, {
        uid,
        transactionId: ledgerId,
        type: "purchase",
        currency: "kiboGems",
        amount: Number(snap.get("gems")),
        reference,
        description: `Bought ${Number(snap.get("gems"))} Kibo Gems (${snap.get("provider") === "mpesa" ? "M-Pesa" : "card"})`,
      });
    }
    tx.update(ref, {
      status: "completed",
      receipt: verified.receipt,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return "credited";
  });
}

export async function failPayment(reference: string, reason: string, status: "failed" | "cancelled" = "failed") {
  const db = adminDb();
  const ref = db.doc(`paymentTransactions/${reference}`);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const s = snap.get("status");
    if (s === "completed" || s === "failed" || s === "cancelled") return;
    tx.update(ref, { status, failureReason: reason.slice(0, 200), updatedAt: FieldValue.serverTimestamp() });
  });
}
