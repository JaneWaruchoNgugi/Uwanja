"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import type { InventoryItem } from "@uwanja/shared-types";
import { firebaseClient } from "@/lib/firebase/client";
import { useAuth } from "@/features/auth/AuthProvider";

/** Live set of item ids the player owns in one inventory category. */
export function useOwnedItems(category: "liveries" = "liveries") {
  const { user } = useAuth();
  const [owned, setOwned] = useState<Map<string, InventoryItem> | null>(null);
  useEffect(() => {
    const fb = firebaseClient();
    if (!fb || !user) return;
    return onSnapshot(
      collection(fb.db, "inventory", user.uid, category),
      (snap) => setOwned(new Map(snap.docs.map((d) => [d.id, d.data() as InventoryItem]))),
      () => setOwned(new Map()),
    );
  }, [user, category]);
  return owned;
}
