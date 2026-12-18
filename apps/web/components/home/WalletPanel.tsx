"use client";

import Link from "next/link";
import { useId } from "react";
import { ArrowRight, Gift, Plus, ShoppingBag, Trophy, Wallet } from "lucide-react";
import type { WalletTransaction } from "@uwanja/shared-types";
import { useAuth } from "@/features/auth/AuthProvider";
import { useTransactions } from "@/features/economy/hooks";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { formatNumber, formatRelative, toMillis } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export function CoinIcon({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 40 40" className={cn("size-10", className)} aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff2a8" />
          <stop offset=".45" stopColor="#ffc928" />
          <stop offset="1" stopColor="#c47a00" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="18" fill={`url(#${id})`} stroke="#a86400" strokeWidth="1.5" />
      <circle cx="20" cy="20" r="13" fill="none" stroke="#fff5c0" strokeOpacity=".6" />
      <text x="20" y="26.5" textAnchor="middle" fontSize="17" fontWeight="900" fill="#8a4f00" fontFamily="system-ui">S</text>
    </svg>
  );
}

export function GemBadge({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 40 40" className={cn("size-10", className)} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0b3ff" />
          <stop offset=".5" stopColor="#a63cff" />
          <stop offset="1" stopColor="#5a10c9" />
        </linearGradient>
      </defs>
      <path d="M20 35 4 15l7-9h18l7 9z" fill={`url(#${id})`} />
      <path d="M4 15h32M11 6l4 9 5 20 5-20 4-9" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1" />
    </svg>
  );
}

function activityIcon(t: WalletTransaction) {
  if (t.type === "earn") return <Trophy className="size-6 text-gold" />;
  if (t.type === "reward") return <Gift className="size-6 text-gold" />;
  return <ShoppingBag className="size-6 text-violet-bright" />;
}

export function RecentActivity({ max = 3 }: { max?: number }) {
  const { items, loading } = useTransactions(max);
  if (loading) return <Skeleton className="h-28" />;
  if (!items.length) return <p className="py-2 text-sm text-ink-muted">Nothing yet. Finish a run to earn your first Shillings.</p>;
  return (
    <ul className="space-y-3">
      {items.map((t) => (
        <li key={t.transactionId} className="grid grid-cols-[1.75rem_1fr_auto] items-start gap-2.5">
          {activityIcon(t)}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{t.description}</span>
            <span className={cn("text-xs font-semibold", t.amount > 0 ? "text-volt" : "text-violet-bright")}>
              {t.amount > 0 ? "+" : "−"}
              {formatNumber(Math.abs(t.amount))} {t.currency === "shillings" ? "Shillings" : "Gems"}
            </span>
          </span>
          <span className="text-xs whitespace-nowrap text-ink-faint">{formatRelative(toMillis(t.createdAt))}</span>
        </li>
      ))}
    </ul>
  );
}

/** Desktop right-rail wallet, as in the mockup. */
export function WalletPanel() {
  const { status, profile, wallet } = useAuth();
  if (status === "loading" || status === "bootstrapping") return <Skeleton className="h-full min-h-80 rounded-2xl" />;
  if (!profile) {
    return (
      <aside className="panel panel-glow flex h-full flex-col justify-between gap-5 p-5">
        <div>
          <h2 className="flex items-center gap-2.5 font-display text-2xl font-bold">
            <Wallet className="size-7 text-gold" /> My Wallet
          </h2>
          <p className="mt-3 text-sm text-ink-muted">Create a free account to keep a wallet, earn Shillings from every run and climb the leaderboards. New players start with 250 Shillings.</p>
        </div>
        {status !== "unconfigured" && (
          <div className="grid gap-2">
            <Button asChild size="lg"><Link href="/register">Join Uwanja</Link></Button>
            <Button asChild variant="ghost"><Link href="/login">I already have an account</Link></Button>
          </div>
        )}
      </aside>
    );
  }
  return (
    <aside className="panel panel-glow flex h-full flex-col" aria-label="My wallet" data-testid="wallet-panel">
      <h2 className="flex items-center gap-2.5 border-b border-line/70 px-5 py-4 font-display text-2xl font-bold">
        <Wallet className="size-7 text-gold" /> My Wallet
      </h2>
      <dl className="divide-y divide-line/70 border-b border-line/70">
        <div className="flex items-center gap-3 px-5 py-3.5">
          <CoinIcon />
          <div className="flex-1">
            <dt className="text-sm text-ink-muted">Shillings</dt>
            <dd className="font-display text-3xl leading-none font-bold tabular-nums" data-testid="home-shillings">{wallet ? formatNumber(wallet.shillings) : "—"}</dd>
          </div>
          <Link href="/play/nganya-rush" aria-label="Earn Shillings by playing" className="btn-neon flex size-9 items-center justify-center rounded-full"><Plus className="size-5" /></Link>
        </div>
        <div className="flex items-center gap-3 px-5 py-3.5">
          <GemBadge />
          <div className="flex-1">
            <dt className="text-sm text-ink-muted">Kibo Gems</dt>
            <dd className="font-display text-3xl leading-none font-bold tabular-nums" data-testid="home-gems">{wallet ? formatNumber(wallet.kiboGems) : "—"}</dd>
          </div>
          <Link href="/wallet#buy-title" aria-label="Buy Kibo Gems" className="btn-neon flex size-9 items-center justify-center rounded-full"><Plus className="size-5" /></Link>
        </div>
      </dl>
      <div className="flex-1 px-5 py-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-lg font-bold">Recent Activity</h3>
          <Link href="/wallet" className="font-display text-sm font-bold text-volt hover:underline">View All <ArrowRight className="inline size-4" /></Link>
        </div>
        <RecentActivity />
      </div>
    </aside>
  );
}

/** Mobile wallet strip under the hero. */
export function WalletStrip() {
  const { profile, wallet, status } = useAuth();
  if (!profile) {
    if (status === "unconfigured" || status === "loading" || status === "bootstrapping") return null;
    return (
      <div className="panel panel-glow flex items-center justify-between gap-3 p-4">
        <p className="text-sm">Join free and get <strong className="text-gold">250 Shillings</strong> to start.</p>
        <Button asChild size="sm"><Link href="/register">Join</Link></Button>
      </div>
    );
  }
  return (
    <Link href="/wallet" className="panel panel-glow grid grid-cols-[auto_1fr_auto_1px_auto] items-center gap-2.5 p-3 sm:gap-4 sm:p-4" aria-label="My wallet">
      <Wallet className="size-8 text-gold sm:size-10" aria-hidden="true" />
      <span className="whitespace-nowrap">
        <span className="block font-display text-lg leading-tight font-bold">My Wallet</span>
        <span className="font-display text-sm font-bold text-volt">View All <ArrowRight className="inline size-3.5" /></span>
      </span>
      <span className="flex items-center gap-2">
        <CoinIcon className="size-8 sm:size-10" />
        <span><span className="block font-display text-xl leading-none font-bold tabular-nums">{wallet ? formatNumber(wallet.shillings) : "—"}</span><span className="text-xs text-ink-muted">Shillings</span></span>
      </span>
      <span className="h-10 w-px bg-line" />
      <span className="flex items-center gap-2">
        <GemBadge className="size-8 sm:size-10" />
        <span><span className="block font-display text-xl leading-none font-bold tabular-nums">{wallet ? formatNumber(wallet.kiboGems) : "—"}</span><span className="text-xs text-ink-muted">Kibo Gems</span></span>
      </span>
    </Link>
  );
}
