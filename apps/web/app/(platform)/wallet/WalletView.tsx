"use client";

import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { usePayment } from "@/features/economy/hooks";
import { BuyGems } from "@/components/wallet/BuyGems";
import { TransactionList } from "@/components/wallet/TransactionList";
import { GemIcon, ShillingIcon } from "@/components/wallet/Balances";
import { formatNumber } from "@/lib/utils/format";

function ReturnFromCheckout() {
  const param = useSearchParams().get("payment");
  const ref = param && param.startsWith("p_") ? param : null;
  const payment = usePayment(ref);
  if (param === "cancelled") return <p className="rounded-lg border border-line bg-asphalt px-4 py-3 text-sm">Checkout cancelled. You weren&apos;t charged.</p>;
  if (!ref) return null;
  const s = payment?.status;
  return (
    <p className="flex items-center gap-2 rounded-lg border border-line bg-asphalt px-4 py-3 text-sm" aria-live="polite">
      {s === "completed" ? <CheckCircle2 className="size-4 text-volt" /> : s === "failed" || s === "cancelled" ? <XCircle className="size-4 text-signal" /> : <Loader2 className="size-4 animate-spin" />}
      {s === "completed" ? `Payment confirmed. ${payment?.gems} Kibo Gems added.` : s === "failed" || s === "cancelled" ? "The card payment didn't complete." : "Waiting for the card network to confirm your payment…"}
    </p>
  );
}

export function WalletView() {
  const { wallet } = useAuth();
  return (
    <div className="space-y-10">
      <ReturnFromCheckout />
      <section className="grid gap-4 sm:grid-cols-2" aria-label="Balances">
        <div className="rounded-2xl border border-line bg-asphalt p-6">
          <p className="text-sm text-ink-muted">Shillings</p>
          <p className="mt-1 flex items-center gap-3 font-display text-6xl font-black text-volt tabular-nums" data-testid="wallet-shillings">
            <ShillingIcon className="size-9" /> {wallet ? formatNumber(wallet.shillings) : "—"}
          </p>
          <p className="mt-2 text-sm text-ink-muted">Earned by playing: fares, coins, perfect beats and finished stages. Up to 2,500 a day.</p>
        </div>
        <div className="rounded-2xl border border-line bg-asphalt p-6">
          <p className="text-sm text-ink-muted">Kibo Gems</p>
          <p className="mt-1 flex items-center gap-3 font-display text-6xl font-black text-gold tabular-nums" data-testid="wallet-gems">
            <GemIcon className="size-9" /> {wallet ? formatNumber(wallet.kiboGems) : "—"}
          </p>
          <p className="mt-2 text-sm text-ink-muted">Premium currency for liveries and cosmetics. Gems can&apos;t be cashed out.</p>
        </div>
      </section>
      <section aria-labelledby="buy-title">
        <h2 id="buy-title" className="mb-1 font-display text-3xl font-black uppercase">Buy Kibo Gems</h2>
        <p className="mb-4 text-sm text-ink-muted">Gems are added only after Safaricom or the card network confirms payment with our server.</p>
        <BuyGems />
      </section>
      <section aria-labelledby="history-title">
        <h2 id="history-title" className="mb-4 font-display text-3xl font-black uppercase">History</h2>
        <TransactionList />
      </section>
    </div>
  );
}
