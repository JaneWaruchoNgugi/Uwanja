"use client";

import Link from "next/link";
import { RotateCcw, Trophy } from "lucide-react";
import type { RunStats } from "@uwanja/game-sdk";
import { Button } from "@/components/ui/button";
import { ShillingIcon } from "@/components/wallet/Balances";
import { formatNumber } from "@/lib/utils/format";

export interface RunResult {
  verifiedScore: number;
  stats: RunStats;
  breakdown: Record<string, number>;
  reward: { shillings: number; xp: number; cappedBy: "none" | "daily" };
  personalBest: boolean;
  level: number;
}

const LABELS: Record<string, string> = {
  distance: "Distance",
  coins: "Shilling coins",
  passengers: "Passengers",
  checkpoints: "Beat gates",
  rhythm: "Hooting on the beat",
  drift: "Drifts",
  finish: "Finish bonus",
};

export function Results({ state, onRetrySubmit, onRaceAgain, onExit }: {
  state: { status: "submitting" } | { status: "done"; result: RunResult } | { status: "error"; message: string };
  onRetrySubmit: () => void;
  onRaceAgain: () => void;
  onExit: () => void;
}) {
  return (
    <div className="absolute inset-0 flex overflow-y-auto bg-night/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="results-title" data-testid="results">
      <div className="panel-glow m-auto w-full max-w-lg rounded-2xl p-6 sm:p-8">
        {state.status === "submitting" && (
          <div className="py-10 text-center" aria-busy="true">
            <h2 id="results-title" className="font-display text-4xl font-bold">Checking your run…</h2>
            <p className="mt-2 text-ink-muted">The server replays every pickup, beat and drift before it pays out.</p>
          </div>
        )}
        {state.status === "error" && (
          <div className="py-6 text-center">
            <h2 id="results-title" className="font-display text-4xl font-bold">Score not saved</h2>
            <p className="mt-2 text-ink-muted">{state.message}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button size="lg" onClick={onRetrySubmit}>Try again</Button>
              <Button size="lg" variant="outline" onClick={onRaceAgain}>Race again</Button>
            </div>
          </div>
        )}
        {state.status === "done" && <Done result={state.result} onRaceAgain={onRaceAgain} onExit={onExit} />}
      </div>
    </div>
  );
}

function Done({ result, onRaceAgain, onExit }: { result: RunResult; onRaceAgain: () => void; onExit: () => void }) {
  const { stats } = result;
  return (
    <>
      <p className="font-display text-lg font-bold text-gold">{stats.finished ? "Arrived at Kencom" : "Run ended"}</p>
      <h2 id="results-title" className="font-display text-6xl leading-none font-bold tabular-nums" data-testid="verified-score">
        {formatNumber(result.verifiedScore)}
      </h2>
      <p className="mt-1 text-sm text-ink-muted">Verified score{result.personalBest ? " · new personal best" : ""}</p>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-black/30 p-3">
          <p className="text-xs text-ink-muted">Shillings earned</p>
          <p className="mt-1 flex items-center gap-1.5 font-display text-3xl font-bold">
            <ShillingIcon className="size-6" /> +{result.reward.shillings}
          </p>
          {result.reward.cappedBy === "daily" && <p className="mt-1 text-xs text-gold">Daily earning limit reached. More tomorrow.</p>}
        </div>
        <div className="rounded-xl bg-black/30 p-3">
          <p className="text-xs text-ink-muted">Experience</p>
          <p className="mt-1 font-display text-3xl font-bold">+{result.reward.xp} XP</p>
          <p className="mt-1 text-xs text-ink-muted">Level {result.level}</p>
        </div>
      </div>

      <dl className="mt-5 divide-y divide-line text-sm">
        {Object.entries(result.breakdown)
          .filter(([, v]) => v > 0)
          .map(([k, v]) => (
            <div key={k} className="flex justify-between py-1.5">
              <dt className="text-ink-muted">{LABELS[k] ?? k}</dt>
              <dd className="tabular-nums">{formatNumber(v)}</dd>
            </div>
          ))}
      </dl>
      <p className="mt-3 text-xs text-ink-muted">
        {stats.passengers} passengers · {stats.perfect} perfect / {stats.good} good / {stats.miss} missed beats · {(stats.driftMs / 1000).toFixed(1)}s drifting · {stats.crashes} crashes
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" onClick={onRaceAgain} data-testid="race-again">
          <RotateCcw /> Race again
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/leaderboard">
            <Trophy /> Leaderboard
          </Link>
        </Button>
        <Button size="lg" variant="ghost" onClick={onExit}>
          Lobby
        </Button>
      </div>
    </>
  );
}
