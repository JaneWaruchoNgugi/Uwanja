"use client";

import { useEffect, useState } from "react";
import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { firebaseClient } from "@/lib/firebase/client";
import { useAuth } from "@/features/auth/AuthProvider";

/** "Notify me" for unreleased games: a real Firestore sign-up the player can undo. */
export function useWaitlist(gameId: string) {
  const { user } = useAuth();
  const [joined, setJoined] = useState<boolean | null>(null);
  useEffect(() => {
    const fb = firebaseClient();
    if (!fb || !user) return;
    return onSnapshot(
      doc(fb.db, "gameWaitlist", gameId, "subscribers", user.uid),
      (s) => setJoined(s.exists()),
      () => setJoined(false),
    );
  }, [gameId, user]);

  async function toggle() {
    const fb = firebaseClient();
    if (!fb || !user) return;
    const ref = doc(fb.db, "gameWaitlist", gameId, "subscribers", user.uid);
    if (joined) await deleteDoc(ref);
    else await setDoc(ref, { uid: user.uid, createdAt: serverTimestamp() });
  }
  return { joined: user ? joined : false, toggle, signedIn: Boolean(user) };
}
