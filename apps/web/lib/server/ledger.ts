import "server-only";

import { FieldValue, type DocumentReference, type Firestore, type Transaction } from "firebase-admin/firestore";
import type { Currency, TransactionType } from "@uwanja/shared-types";
import { HttpError } from "./http";

export interface LedgerEntry {
  uid: string;
  /** Deterministic id: writing the same entry twice is a no-op (idempotency). */
  transactionId: string;
  type: TransactionType;
  currency: Currency;
  /** Signed: positive credits, negative debits. */
  amount: number;
  reference: string;
  description: string;
}

export interface WalletState {
  ref: DocumentReference;
  shillings: number;
  kiboGems: number;
}

/** Reads the wallet inside a transaction. Must run before any transaction write. */
export async function readWallet(db: Firestore, tx: Transaction, uid: string): Promise<WalletState> {
  const ref = db.doc(`wallets/${uid}`);
  const snap = await tx.get(ref);
  if (!snap.exists) throw new HttpError(409, "wallet_missing", "Your wallet is not set up yet.");
  return { ref, shillings: Number(snap.get("shillings") ?? 0), kiboGems: Number(snap.get("kiboGems") ?? 0) };
}

/** True if the ledger already holds this transaction id (read inside the transaction). */
export async function ledgerHas(db: Firestore, tx: Transaction, transactionId: string): Promise<boolean> {
  return (await tx.get(db.doc(`transactions/${transactionId}`))).exists;
}

/**
 * Applies one balance change and appends its immutable ledger record, in the
 * same Firestore transaction. Callers must have read the wallet and checked
 * `ledgerHas` first (Firestore requires all reads before writes).
 */
export function writeLedger(db: Firestore, tx: Transaction, wallet: WalletState, entry: LedgerEntry): number {
  if (!Number.isInteger(entry.amount) || entry.amount === 0) {
    throw new HttpError(400, "invalid_amount", "Amount must be a non-zero whole number.");
  }
  const current = entry.currency === "shillings" ? wallet.shillings : wallet.kiboGems;
  const balanceAfter = current + entry.amount;
  if (balanceAfter < 0) {
    throw new HttpError(402, "insufficient_funds", entry.currency === "shillings" ? "Not enough Shillings." : "Not enough Kibo Gems.");
  }
  tx.update(wallet.ref, { [entry.currency]: balanceAfter, updatedAt: FieldValue.serverTimestamp() });
  tx.create(db.doc(`transactions/${entry.transactionId}`), {
    ...entry,
    balanceAfter,
    status: "completed",
    createdAt: FieldValue.serverTimestamp(),
  });
  if (entry.currency === "shillings") wallet.shillings = balanceAfter;
  else wallet.kiboGems = balanceAfter;
  return balanceAfter;
}
