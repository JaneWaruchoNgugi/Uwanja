"use client";

import { useEffect, useState } from "react";
import { collection, doc, limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import type { PaymentTransaction, WalletTransaction } from "@uwanja/shared-types";
import { firebaseClient } from "@/lib/firebase/client";
import { useAuth } from "@/features/auth/AuthProvider";

/** Live ledger entries for the signed-in player (read-only). */
export function useTransactions(max = 20) {
  const { user } = useAuth();
  const [state, setState] = useState<{ items: WalletTransaction[]; loading: boolean; error: string | null }>({ items: [], loading: true, error: null });
  useEffect(() => {
    const fb = firebaseClient();
    if (!fb || !user) return;
    const q = query(collection(fb.db, "transactions"), where("uid", "==", user.uid), orderBy("createdAt", "desc"), limit(max));
    return onSnapshot(
      q,
      (snap) => setState({ items: snap.docs.map((d) => d.data() as WalletTransaction), loading: false, error: null }),
      (e) => setState({ items: [], loading: false, error: e.message }),
    );
  }, [user, max]);
  return state;
}

/** Live status of one payment (after starting M-Pesa or returning from Stripe). */
export function usePayment(reference: string | null) {
  const [payment, setPayment] = useState<PaymentTransaction | null>(null);
  useEffect(() => {
    const fb = firebaseClient();
    if (!fb || !reference) return;
    return onSnapshot(
      doc(fb.db, "paymentTransactions", reference),
      (snap) => setPayment(snap.exists() ? (snap.data() as PaymentTransaction) : null),
      () => setPayment(null),
    );
  }, [reference]);
  return payment;
}
