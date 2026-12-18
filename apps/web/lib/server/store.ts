import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { getCatalogItem, txIds } from "@uwanja/economy";
import { adminDb } from "@/lib/firebase/admin";
import { badRequest, conflict, forbidden } from "./http";
import { ledgerHas, readWallet, writeLedger } from "./ledger";

/**
 * Buys a catalogue item with in-game currency. Price comes from the server
 * catalogue, never the client. Idempotent per (uid, idempotencyKey): a retried
 * request returns the original outcome without charging twice.
 */
export async function purchaseItem(uid: string, itemId: string, idempotencyKey: string) {
  const item = getCatalogItem(itemId);
  if (!item) throw badRequest("unknown_item", "That item is not in the store.");
  if (!item.price) throw badRequest("not_for_sale", "That item is free and already in every garage.");
  const price = item.price;

  const db = adminDb();
  const txId = txIds.purchase(uid, idempotencyKey);
  const ownedRef = db.doc(`inventory/${uid}/${item.category}/${item.itemId}`);

  return db.runTransaction(async (tx) => {
    if (await ledgerHas(db, tx, txId)) {
      return { status: "already_processed" as const, itemId };
    }
    const owned = await tx.get(ownedRef);
    if (owned.exists) throw conflict("already_owned", "You already own this item.");
    const wallet = await readWallet(db, tx, uid);

    const balanceAfter = writeLedger(db, tx, wallet, {
      uid,
      transactionId: txId,
      type: "purchase",
      currency: price.currency,
      amount: -price.amount,
      reference: item.itemId,
      description: `Bought ${item.name}`,
    });
    tx.create(ownedRef, {
      itemId: item.itemId,
      type: item.category,
      ownedAt: FieldValue.serverTimestamp(),
      equipped: false,
      metadata: { source: "store", transactionId: txId },
    });
    return { status: "purchased" as const, itemId, currency: price.currency, balanceAfter };
  });
}

/** Equips an owned item; ownership is verified server-side. */
export async function equipItem(uid: string, itemId: string) {
  const item = getCatalogItem(itemId);
  if (!item) throw badRequest("unknown_item", "That item does not exist.");
  const db = adminDb();
  const rootRef = db.doc(`inventory/${uid}`);
  const itemRef = db.doc(`inventory/${uid}/${item.category}/${itemId}`);

  await db.runTransaction(async (tx) => {
    const [root, owned] = await Promise.all([tx.get(rootRef), tx.get(itemRef)]);
    if (!owned.exists) throw forbidden("not_owned", "You don't own that item yet.");
    const prevId = (root.get("equipped") as Record<string, string> | undefined)?.[item.category];
    if (prevId && prevId !== itemId) {
      const prevRef = db.doc(`inventory/${uid}/${item.category}/${prevId}`);
      const prev = await tx.get(prevRef);
      if (prev.exists) tx.update(prevRef, { equipped: false });
    }
    tx.update(itemRef, { equipped: true });
    tx.set(rootRef, { equipped: { [item.category]: itemId }, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  });
  return { equipped: itemId, category: item.category };
}
