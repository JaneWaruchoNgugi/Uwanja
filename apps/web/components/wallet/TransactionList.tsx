"use client";

import { useTransactions } from "@/features/economy/hooks";
import { Skeleton } from "@/components/ui/skeleton";
import { GemIcon, ShillingIcon } from "./Balances";
import { formatNumber, toMillis } from "@/lib/utils/format";

const TYPE_LABEL = { earn: "Earned", purchase: "Purchase", refund: "Refund", reward: "Reward" } as const;

export function TransactionList() {
  const { items, loading, error } = useTransactions(50);
  if (loading) return <Skeleton className="h-64" />;
  if (error) return <p className="text-sm text-signal">Couldn&apos;t load your history: {error}</p>;
  if (!items.length) return <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-ink-muted">Your history is empty. Finish a Nganya Rush run to start earning.</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[520px] text-sm" data-testid="transactions">
        <thead className="bg-asphalt text-left text-xs text-ink-muted">
          <tr>
            <th className="px-4 py-2.5 font-medium">Date</th>
            <th className="px-4 py-2.5 font-medium">Details</th>
            <th className="px-4 py-2.5 font-medium">Type</th>
            <th className="px-4 py-2.5 text-right font-medium">Amount</th>
            <th className="px-4 py-2.5 text-right font-medium">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/70">
          {items.map((t) => {
            const ms = toMillis(t.createdAt);
            const Icon = t.currency === "shillings" ? ShillingIcon : GemIcon;
            return (
              <tr key={t.transactionId}>
                <td className="px-4 py-2.5 whitespace-nowrap text-ink-muted">{ms ? new Date(ms).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" }) : "Pending"}</td>
                <td className="px-4 py-2.5">{t.description}</td>
                <td className="px-4 py-2.5 text-ink-muted">{TYPE_LABEL[t.type]}</td>
                <td className={`px-4 py-2.5 text-right font-semibold tabular-nums ${t.amount > 0 ? "text-volt" : ""}`}>
                  <span className="inline-flex items-center gap-1">
                    {t.amount > 0 ? "+" : "−"}
                    {formatNumber(Math.abs(t.amount))} <Icon className="size-3.5" />
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right text-ink-muted tabular-nums">{formatNumber(t.balanceAfter)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
