"use client";

import { useAuth } from "@/features/auth/AuthProvider";

/** Shown when the deployment has no Firebase config, instead of fake data. */
export function FirebaseNotice() {
  const { status, error, retryBootstrap } = useAuth();
  if (status === "unconfigured") {
    return (
      <div role="status" className="border-b border-gold/30 bg-gold/10 px-4 py-2.5 text-center text-sm text-gold">
        Firebase isn&apos;t configured for this deployment, so sign-in, wallets and leaderboards are offline. Add the NEXT_PUBLIC_FIREBASE_* variables (see .env.example).
      </div>
    );
  }
  if (status === "error") {
    return (
      <div role="alert" className="border-b border-signal/30 bg-signal/10 px-4 py-2.5 text-center text-sm text-signal">
        {error ?? "We couldn't load your profile."}{" "}
        <button className="font-semibold underline underline-offset-2" onClick={() => void retryBootstrap()}>
          Try again
        </button>
      </div>
    );
  }
  return null;
}
