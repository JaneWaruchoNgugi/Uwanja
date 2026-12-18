"use client";

import { useEffect, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import type { LeaderboardEntry } from "@uwanja/shared-types";
import { firebaseClient } from "@/lib/firebase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { periodKeys, type Period } from "@/features/economy/periods";

/** Top entries for a game, live. Leaderboards are public and written only by the server. */
export function useLeaderboard(gameId: string, max = 50, period?: Period) {
  const [state, setState] = useState<{ entries: LeaderboardEntry[]; loading: boolean; error: string | null }>(() =>
    isFirebaseConfigured ? { entries: [], loading: true, error: null } : { entries: [], loading: false, error: "Firebase is not configured." },
  );
  useEffect(() => {
    const fb = firebaseClient();
    if (!fb) return;
    const periodKey = period ? periodKeys(Date.now())[period] : null;
    const col = periodKey ? collection(fb.db, "leaderboards", gameId, "periods", periodKey, "entries") : collection(fb.db, "leaderboards", gameId, "entries");
    const q = query(col, orderBy("bestScore", "desc"), limit(max));
    return onSnapshot(
      q,
      (snap) => setState({ entries: snap.docs.map((d) => d.data() as LeaderboardEntry), loading: false, error: null }),
      (e) => setState({ entries: [], loading: false, error: e.message }),
    );
  }, [gameId, max, period]);
  return state;
}
