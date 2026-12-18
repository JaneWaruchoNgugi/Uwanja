"use client";

import { useState } from "react";
import { Trophy } from "lucide-react";
import { useLeaderboard } from "@/features/leaderboard/hooks";
import { useAuth } from "@/features/auth/AuthProvider";
import { GAMES } from "@/games/engine/catalog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber, formatRelative, toMillis } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const PODIUM = ["text-gold", "text-ink", "text-[#d08a4e]"];

export function LeaderboardView() {
  const ranked = GAMES.filter((g) => g.status === "available" && g.ranked !== false);
  const [gameId, setGameId] = useState(ranked[0]!.id);
  const { entries, loading, error } = useLeaderboard(gameId, 50);
  const { user } = useAuth();

  return (
    <div className="space-y-5">
      <Tabs value={gameId} onValueChange={setGameId}>
        <TabsList aria-label="Game">
          {ranked.map((g) => (
            <TabsTrigger key={g.id} value={g.id}>{g.title}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {loading ? (
        <Skeleton className="h-96" />
      ) : error ? (
        <p className="rounded-xl border border-signal/40 bg-signal/10 p-4 text-sm text-signal">Couldn&apos;t load the leaderboard: {error}</p>
      ) : !entries.length ? (
        <div className="rounded-xl border border-dashed border-line p-10 text-center">
          <Trophy className="mx-auto mb-3 size-8 text-gold" />
          <p className="font-semibold">No verified runs yet.</p>
          <p className="text-sm text-ink-muted">The first finished stage takes the top spot.</p>
        </div>
      ) : (
        <ol className="overflow-hidden rounded-xl border border-line" data-testid="leaderboard">
          {entries.map((e, i) => (
            <li key={e.uid} className={cn("grid grid-cols-[3rem_1fr_auto] items-center gap-3 border-b border-line/70 px-4 py-3 last:border-0", e.uid === user?.uid ? "bg-volt/10" : i % 2 ? "bg-asphalt/50" : "bg-asphalt")}>
              <span className={cn("font-display text-3xl font-bold tabular-nums", PODIUM[i] ?? "text-ink-faint")}>{i + 1}</span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{e.displayName}{e.uid === user?.uid && <span className="ml-2 text-xs text-volt">You</span>}</span>
                <span className="text-xs text-ink-faint">@{e.username} · {formatRelative(toMillis(e.updatedAt))}</span>
              </span>
              <span className="font-display text-2xl font-bold tabular-nums">{formatNumber(e.bestScore)}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="text-xs text-ink-faint">Scores are recomputed and verified by the Uwanja server from each run&apos;s recorded events. The browser cannot post a score directly.</p>
    </div>
  );
}
