"use client";

import Link from "next/link";
import { levelFromXp } from "@uwanja/game-sdk";
import { useAuth } from "@/features/auth/AuthProvider";
import { useTransactions } from "@/features/economy/hooks";
import { PlayerAvatar } from "@/components/player/PlayerAvatar";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GemIcon, ShillingIcon } from "@/components/wallet/Balances";
import { formatNumber, formatRelative, toMillis } from "@/lib/utils/format";

function RecentActivity() {
  const { items, loading } = useTransactions(4);
  if (loading) return <Skeleton className="h-24" />;
  if (!items.length) return <p className="text-sm text-ink-muted">No activity yet. Finish a run to earn your first Shillings.</p>;
  return (
    <ul className="divide-y divide-line/60">
      {items.map((t) => (
        <li key={t.transactionId} className="flex items-center justify-between gap-3 py-2 text-sm">
          <span className="min-w-0">
            <span className="block truncate">{t.description}</span>
            <span className="text-xs text-ink-faint">{formatRelative(toMillis(t.createdAt))}</span>
          </span>
          <span className={`flex items-center gap-1 font-semibold tabular-nums ${t.amount > 0 ? "text-volt" : "text-ink-muted"}`}>
            {t.amount > 0 ? "+" : "−"}
            {formatNumber(Math.abs(t.amount))}
            {t.currency === "shillings" ? <ShillingIcon className="size-3.5" /> : <GemIcon className="size-3.5" />}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PlayerDashboard() {
  const { status, profile, wallet } = useAuth();

  if (status === "loading" || status === "bootstrapping") return <Skeleton className="h-full min-h-72 rounded-2xl" />;

  if (!profile) {
    return (
      <aside className="flex h-full flex-col justify-between gap-6 rounded-2xl border border-line bg-asphalt p-6">
        <div>
          <h2 className="font-display text-3xl leading-none font-black uppercase">Get on board</h2>
          <p className="mt-3 text-sm text-ink-muted">
            Create a free account to save your progress, keep a wallet and race for the leaderboard. New players start with 250 Shillings and their own matatu.
          </p>
        </div>
        {status !== "unconfigured" && (
          <div className="flex flex-col gap-2">
            <Button asChild size="lg">
              <Link href="/register">Create account</Link>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <Link href="/login">I already have one</Link>
            </Button>
          </div>
        )}
      </aside>
    );
  }

  const lv = levelFromXp(profile.experience);
  return (
    <aside className="flex h-full flex-col gap-5 rounded-2xl border border-line bg-asphalt p-5" aria-label="Your player card" data-testid="player-dashboard">
      <div className="flex items-center gap-3">
        <PlayerAvatar avatar={profile.avatar} name={profile.displayName} className="size-14" />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{profile.displayName}</p>
          <p className="text-sm text-ink-muted">@{profile.username}</p>
        </div>
      </div>
      <div>
        <div className="mb-1.5 flex items-baseline justify-between text-sm">
          <span className="font-display text-2xl font-black">Level {profile.level}</span>
          <span className="text-ink-muted tabular-nums">
            {formatNumber(lv.intoLevel)} / {formatNumber(lv.needed)} XP
          </span>
        </div>
        <Progress value={(lv.intoLevel / lv.needed) * 100} aria-label="Progress to next level" />
      </div>
      <Link href="/wallet" className="grid grid-cols-2 gap-3 rounded-xl bg-night/60 p-3 hover:bg-night">
        <div>
          <p className="text-xs text-ink-muted">Shillings</p>
          <p className="flex items-center gap-1.5 font-display text-3xl font-black tabular-nums text-volt">
            <ShillingIcon className="size-5" />
            {wallet ? formatNumber(wallet.shillings) : "—"}
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Kibo Gems</p>
          <p className="flex items-center gap-1.5 font-display text-3xl font-black tabular-nums text-gold">
            <GemIcon className="size-5" />
            {wallet ? formatNumber(wallet.kiboGems) : "—"}
          </p>
        </div>
      </Link>
      <div>
        <h3 className="mb-1 text-sm font-semibold text-ink-muted">Recent activity</h3>
        <RecentActivity />
      </div>
    </aside>
  );
}
