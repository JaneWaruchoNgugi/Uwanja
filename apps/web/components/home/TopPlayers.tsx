"use client";

import { useState } from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { useLeaderboard } from "@/features/leaderboard/hooks";
import type { Period } from "@/features/economy/periods";
import { PlayerAvatar } from "@/components/player/PlayerAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const TABS: { id: Period; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "This Week" },
  { id: "month", label: "This Month" },
];

export function TopPlayers({ gameId = "nganya-rush" }: { gameId?: string }) {
  const [period, setPeriod] = useState<Period>("today");
  const { entries, loading, error } = useLeaderboard(gameId, 5, period);
  return (
    <section className="panel flex h-full flex-col p-4" aria-labelledby="top-players-title">
      <h2 id="top-players-title" className="mb-3 flex items-center gap-2 font-display text-2xl font-bold">
        <Trophy className="size-7 text-gold" /> Top Players
      </h2>
      <div className="mb-3 grid grid-cols-3 gap-1 rounded-xl bg-night/60 p-1" role="tablist" aria-label="Period">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={period === t.id} onClick={() => setPeriod(t.id)} className={cn("rounded-lg py-1.5 font-display text-sm font-bold transition", period === t.id ? "btn-neon" : "text-ink-muted hover:text-ink")}>
            {t.label}
          </button>
        ))}
      </div>
      {loading ? (
        <Skeleton className="h-48" />
      ) : error ? (
        <p className="text-sm text-ink-muted">Leaderboard unavailable.</p>
      ) : !entries.length ? (
        <p className="flex-1 py-6 text-center text-sm text-ink-muted">No verified runs {period === "today" ? "today" : period === "week" ? "this week" : "this month"} yet. Be the first.</p>
      ) : (
        <ol className="flex-1 divide-y divide-line/60" data-testid="top-players">
          {entries.map((e, i) => (
            <li key={e.uid} className="grid grid-cols-[1.25rem_2rem_1fr_auto] items-center gap-2.5 py-2">
              <span className="font-display font-bold text-gold">{i + 1}</span>
              <PlayerAvatar avatar={e.avatar ?? undefined} name={e.displayName} className="size-8" />
              <span className="truncate text-sm font-semibold">{e.displayName}</span>
              <span className="font-display font-bold text-gold tabular-nums">{formatNumber(e.bestScore)}</span>
            </li>
          ))}
        </ol>
      )}
      <Link href="/leaderboard" className="mt-2 text-center font-display text-sm font-bold text-volt hover:underline">Full leaderboard</Link>
    </section>
  );
}
