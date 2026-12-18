import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { DEFAULT_LIVERY_ID, WELCOME_BONUS_SHILLINGS, txIds } from "@uwanja/economy";
import type { AvatarConfig } from "@uwanja/shared-types";
import { adminDb } from "@/lib/firebase/admin";
import { conflict } from "./http";

export const DEFAULT_AVATAR: AvatarConfig = {
  skinTone: "#8d5524",
  outfit: "track-jacket",
  outfitColor: "#3dff8f",
  headwear: "cap",
  accent: "#f2b33d",
};

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export function normaliseUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

function suggestUsername(seed: string): string {
  const base = seed
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 14);
  return `${base.length >= 3 ? base : "player"}_${Math.floor(1000 + Math.random() * 9000)}`;
}

/**
 * Creates the player's profile, public card, wallet (with the one-time welcome
 * bonus recorded in the ledger) and starter inventory, atomically. Safe to call
 * repeatedly: an existing profile is returned untouched.
 */
export async function bootstrapProfile(input: {
  uid: string;
  email: string | null;
  displayName: string | null;
  requestedUsername?: string;
}): Promise<{ created: boolean; username: string }> {
  const db = adminDb();
  const userRef = db.doc(`users/${input.uid}`);

  const existing = await userRef.get();
  if (existing.exists) return { created: false, username: String(existing.get("username")) };

  // Pick a username: the requested one must be free; otherwise generate one.
  let username = input.requestedUsername ? normaliseUsername(input.requestedUsername) : "";
  const explicit = Boolean(username);
  if (!explicit) username = suggestUsername(input.displayName || input.email?.split("@")[0] || "player");

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await db.runTransaction(async (tx) => {
        const nameRef = db.doc(`usernames/${username}`);
        const [nameSnap, userSnap] = await Promise.all([tx.get(nameRef), tx.get(userRef)]);
        if (userSnap.exists) return;
        if (nameSnap.exists) throw conflict("username_taken", "That username is taken.");

        const displayName = (input.displayName || username).slice(0, 32);
        const now = FieldValue.serverTimestamp();
        tx.create(nameRef, { uid: input.uid, createdAt: now });
        tx.create(userRef, {
          uid: input.uid,
          username,
          displayName: displayName.length >= 2 ? displayName : username,
          avatarUrl: "",
          avatar: DEFAULT_AVATAR,
          bio: "",
          email: input.email ?? "",
          createdAt: now,
          lastSeen: now,
          level: 1,
          experience: 0,
          totalGamesPlayed: 0,
          totalWins: 0,
          country: "KE",
          status: "active",
        });
        tx.create(db.doc(`publicProfiles/${input.uid}`), {
          uid: input.uid,
          username,
          displayName: displayName.length >= 2 ? displayName : username,
          avatar: DEFAULT_AVATAR,
          level: 1,
        });
        tx.create(db.doc(`wallets/${input.uid}`), {
          uid: input.uid,
          shillings: WELCOME_BONUS_SHILLINGS,
          kiboGems: 0,
          updatedAt: now,
        });
        tx.create(db.doc(`transactions/${txIds.welcome(input.uid)}`), {
          transactionId: txIds.welcome(input.uid),
          uid: input.uid,
          type: "reward",
          currency: "shillings",
          amount: WELCOME_BONUS_SHILLINGS,
          balanceAfter: WELCOME_BONUS_SHILLINGS,
          reference: "welcome",
          description: "Karibu Uwanja welcome bonus",
          status: "completed",
          createdAt: now,
        });
        tx.create(db.doc(`inventory/${input.uid}`), {
          uid: input.uid,
          equipped: { liveries: DEFAULT_LIVERY_ID },
          updatedAt: now,
        });
        tx.create(db.doc(`inventory/${input.uid}/liveries/${DEFAULT_LIVERY_ID}`), {
          itemId: DEFAULT_LIVERY_ID,
          type: "liveries",
          ownedAt: now,
          equipped: true,
          metadata: { source: "starter" },
        });
      });
      return { created: true, username };
    } catch (err) {
      if (explicit || !(err instanceof Error) || !("code" in err) || (err as { code: string }).code !== "username_taken") throw err;
      username = suggestUsername(username.split("_")[0] ?? "player");
    }
  }
  throw conflict("username_taken", "Could not find a free username. Try choosing one.");
}
