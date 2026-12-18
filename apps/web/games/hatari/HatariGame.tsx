"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Loader2, ShieldCheck, Users, Volume2, VolumeX, X } from "lucide-react";
import { HATARI, roundCrashPoint, seedCommitment } from "@uwanja/game-sdk";
import { DEFAULT_LIVERY_ID } from "@uwanja/economy";
import { useAuth } from "@/features/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AudioManager } from "@/games/engine/AudioManager";
import { QUALITY, detectDevice, loadQualityPreference, recommendPreset, type QualitySettings } from "@/games/engine/PerformanceManager";
import { cn } from "@/lib/utils/cn";
import { createDrive, type DriveEvent, type DriveState } from "./drive";
import { DemoWallet, HatariRound, type HatariSnapshot, type RoundRecord } from "./round";
import { HatariScene } from "./HatariScene";

const AGE_KEY = "uwanja.hatari.18plus";
const ksh = (n: number) => `KSh ${Math.floor(n).toLocaleString("en-KE")}`;

interface Table {
  round: HatariRound;
  drive: DriveState;
  quality: QualitySettings;
}

/**
 * Hatari: bet demo KSh on a self-driving matatu and cash out before it
 * crashes. Demo only: no real money, nothing to withdraw, and separate from
 * Shillings and Kibo Gems.
 */
export default function HatariGame() {
  const { user, inventory } = useAuth();
  const [entered, setEntered] = useState(false);
  const livery = inventory?.equipped?.liveries ?? DEFAULT_LIVERY_ID;
  if (!user) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center bg-night text-ink">
        <Loader2 className="size-10 animate-spin text-signal" />
        <p className="mt-3 text-ink-muted">Opening the table…</p>
      </div>
    );
  }
  return <HatariTable key={user.uid} uid={user.uid} livery={livery} entered={entered} onEnter={() => setEntered(true)} />;
}

function useTable(uid: string): Table {
  // Client-only route (ssr: false), so the quality probe and wallet can read the browser at once.
  const [table] = useState<Table>(() => {
    const quality = QUALITY[loadQualityPreference() ?? recommendPreset(detectDevice())];
    return {
      round: new HatariRound(new DemoWallet(`uwanja.hatari.demo.${uid}`)),
      drive: createDrive(Math.floor(Math.random() * 1e9), Math.min(12, quality.traffic)),
      quality,
    };
  });
  useEffect(() => {
    void table.round.start(performance.now());
    return () => table.round.stop();
  }, [table]);
  return table;
}

export function HatariTable({ uid, livery, entered, onEnter }: { uid: string; livery: string; entered: boolean; onEnter: () => void }) {
  const { round, drive, quality } = useTable(uid);
  const snap = useSyncExternalStore(round.subscribe, round.getSnapshot, round.getSnapshot);
  const audio = useRef<AudioManager | null>(null);
  const [muted, setMuted] = useState(false);
  const [riders, setRiders] = useState(0);
  const [pickupPop, setPickupPop] = useState<{ id: number; count: number } | null>(null);
  const [flash, setFlash] = useState(0);
  const [showFair, setShowFair] = useState(false);

  // The round clock: ticks every frame, the HUD repaints about 16 times a second.
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = () => {
      const now = performance.now();
      round.tick(now);
      if (now - last > 60) {
        last = now;
        round.publish(now);
        setRiders(drive.passengers);
      }
      const a = audio.current;
      if (a) a.updateEngine(drive.mode === "wreck" ? 0 : drive.speed, drive.mode === "driving" || drive.mode === "swerve" ? 1 : 0.1, Math.min(1, Math.abs(drive.yaw) * 3));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [round, drive]);

  useEffect(
    () => () => {
      audio.current?.dispose();
      audio.current = null;
    },
    [],
  );

  const enter = useCallback(async () => {
    if (!audio.current) {
      audio.current = new AudioManager(112);
      audio.current.setMuted(muted);
    }
    await audio.current.resume();
    audio.current.startEngine();
    onEnter();
  }, [muted, onEnter]);

  const onEvent = useCallback((e: DriveEvent) => {
    if (e.kind === "pickup") {
      audio.current?.pickup();
      setPickupPop({ id: performance.now(), count: e.count });
    } else {
      audio.current?.crash();
      setFlash(performance.now());
    }
  }, []);

  // Coins on a win.
  const lastNotice = useRef(0);
  useEffect(() => {
    if (!snap.notice || snap.notice.id === lastNotice.current) return;
    lastNotice.current = snap.notice.id;
    if (snap.notice.tone === "win") audio.current?.coin();
  }, [snap.notice]);

  const toggleMute = () => {
    setMuted((m) => {
      audio.current?.setMuted(!m);
      return !m;
    });
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-night text-ink select-none" data-testid="hatari-game">
      <div className="absolute inset-0">
        <HatariScene round={round} drive={drive} livery={livery} quality={quality} onEvent={onEvent} />
      </div>
      {flash > 0 && <div key={flash} className="pointer-events-none absolute inset-0 animate-[hatari-flash_700ms_ease-out_forwards] bg-signal" />}

      <TopBar snap={snap} muted={muted} onToggleMute={toggleMute} onFair={() => setShowFair(true)} />
      <Multiplier snap={snap} riders={riders} pickup={pickupPop} />
      {entered && <BetPanel round={round} snap={snap} />}
      {showFair && <FairnessPanel snap={snap} onClose={() => setShowFair(false)} />}
      {!entered && <EnterCard onEnter={() => void enter()} />}
    </div>
  );
}

function TopBar({ snap, muted, onToggleMute, onFair }: { snap: HatariSnapshot; muted: boolean; onToggleMute: () => void; onFair: () => void }) {
  return (
    <div className="absolute inset-x-0 top-0 flex flex-col gap-2 bg-gradient-to-b from-night/90 to-transparent p-3 pb-6 sm:p-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="icon" aria-label="Leave Hatari">
          <Link href="/games/hatari">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0">
          <p className="font-display text-3xl leading-none font-bold tracking-wide italic">
            HATARI<span className="text-signal">!</span>
          </p>
          <p className="hidden text-[11px] text-ink-muted sm:block">Cash out before the crash</p>
        </div>
        <span className="ml-1 rounded bg-gold/15 px-2 py-0.5 text-xs font-bold text-gold" title="Demo KSh has no cash value">
          DEMO
        </span>
        <div className="ml-auto flex items-center gap-1">
          <div className="mr-1 text-right" data-testid="hatari-balance">
            <p className="hidden text-[11px] text-ink-muted sm:block">Demo balance</p>
            <p className="font-display text-xl leading-none font-bold whitespace-nowrap text-gold">{ksh(snap.balance)}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onFair} aria-label="Provably fair">
            <ShieldCheck />
          </Button>
          <Button variant="ghost" size="icon" onClick={onToggleMute} aria-label={muted ? "Unmute" : "Mute"}>
            {muted ? <VolumeX /> : <Volume2 />}
          </Button>
        </div>
      </div>
      <ol className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]" aria-label="Recent crash points">
        {snap.history.map((h) => (
          <li key={h.nonce} className={cn("shrink-0 rounded-full px-2.5 py-0.5 font-display text-sm font-bold", pillTone(h.crash))}>
            {h.crash.toFixed(2)}x
          </li>
        ))}
      </ol>
    </div>
  );
}

function pillTone(m: number) {
  if (m < 2) return "bg-signal/20 text-signal";
  if (m < 10) return "bg-gold/20 text-gold";
  return "bg-violet/30 text-violet-bright";
}

function Multiplier({ snap, riders, pickup }: { snap: HatariSnapshot; riders: number; pickup: { id: number; count: number } | null }) {
  const crashed = snap.phase === "crashed";
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[17%] flex flex-col items-center text-center sm:top-[14%]" aria-live="polite">
      {snap.phase === "betting" && (
        <>
          <p className="font-display text-xl font-bold text-gold">Bets close in</p>
          <p className="font-display text-7xl leading-none font-bold drop-shadow-[0_4px_16px_rgba(0,0,0,0.6)]" data-testid="hatari-countdown">
            {(snap.bettingLeftMs / 1000).toFixed(1)}s
          </p>
          <p className="mt-1 text-sm text-ink/80">Abiria are boarding at the stage</p>
        </>
      )}
      {(snap.phase === "running" || crashed) && (
        <>
          {crashed && <p className="font-display text-3xl font-bold text-signal drop-shadow">AJALI! Crashed at</p>}
          <p
            className={cn("font-display text-7xl leading-none font-bold tabular-nums drop-shadow-[0_6px_24px_rgba(0,0,0,0.7)] sm:text-8xl", crashed ? "text-signal" : snap.multiplier >= 2 ? "text-gold" : "text-ink")}
            data-testid="hatari-multiplier"
          >
            {snap.multiplier.toFixed(2)}x
          </p>
          {crashed && <p className="mt-1 text-sm text-ink/80">Next round in {Math.ceil(snap.nextRoundMs / 1000)}s</p>}
        </>
      )}
      {snap.phase === "preparing" && <Loader2 className="size-8 animate-spin text-ink-muted" />}
      <p className="mt-3 flex items-center gap-1.5 rounded-full bg-night/70 px-3 py-1 text-sm">
        <Users className="size-4 text-sky" /> Abiria on board: <b>{riders}</b>
      </p>
      {pickup && (
        <p key={pickup.id} className="combo-pop mt-2 font-display text-2xl font-bold text-sky">
          +{pickup.count} abiria
        </p>
      )}
    </div>
  );
}

const CHIPS = [50, 100, 500, 1000];

function BetPanel({ round, snap }: { round: HatariRound; snap: HatariSnapshot }) {
  const [stake, setStake] = useState("100");
  const [auto, setAuto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(0);
  const notice = snap.notice && snap.notice.id !== dismissed ? snap.notice : null;
  const bet = snap.bet;
  const stakeN = Number(stake);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setDismissed(notice.id), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  const place = useCallback(() => {
    const a = auto.trim() === "" ? null : Number(auto);
    if (a !== null && (!Number.isFinite(a) || a < 1.01)) {
      setError("Auto cash-out must be 1.01x or more.");
      return;
    }
    setError(round.placeBet(stakeN, a, performance.now()));
  }, [round, stakeN, auto]);

  const action = useMemo(() => {
    if (snap.phase === "betting") {
      if (!bet) return { label: `Place bet · ${ksh(stakeN || 0)}`, run: place, variant: "default" as const, testid: "hatari-place-bet" };
      return { label: "Cancel bet", run: () => round.cancelBet(performance.now()), variant: "outline" as const, testid: "hatari-cancel-bet" };
    }
    if (snap.phase === "running" && bet && bet.cashedAt === null) {
      return { label: `Cash out · ${ksh(bet.stake * snap.multiplier)}`, run: () => round.cashOut(performance.now()), variant: "gold" as const, testid: "hatari-cash-out" };
    }
    return null;
  }, [snap.phase, snap.multiplier, bet, stakeN, place, round]);

  // Space bar: place the bet or cash out.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || (e.target as HTMLElement).tagName === "INPUT") return;
      e.preventDefault();
      action?.run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [action]);

  const status = (() => {
    if (snap.phase === "betting" && bet) return `Bet placed: ${ksh(bet.stake)}${bet.autoCashOut ? ` · auto cash-out at ${bet.autoCashOut.toFixed(2)}x` : ""}`;
    if (snap.phase === "running" && bet?.cashedAt) return `Cashed out at ${bet.cashedAt.toFixed(2)}x · +${ksh(bet.payout ?? 0)}`;
    if (snap.phase === "running" && !bet) return "Round under way. Bet on the next one.";
    if (snap.phase === "crashed" || snap.phase === "preparing") return "Next round is loading.";
    return null;
  })();

  const editable = snap.phase === "betting" && !bet;
  const setStakeClamped = (n: number) => setStake(String(Math.max(HATARI.minStake, Math.min(HATARI.maxStake, Math.floor(n)))));

  return (
    <div className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-night via-night/85 to-transparent p-3 pt-10 lg:inset-x-auto lg:left-0 lg:bg-none lg:p-5">
      <div className="w-full max-w-xl space-y-2.5 lg:w-[400px]">
        {notice && (
          <p key={notice.id} className={cn("combo-pop mx-auto w-fit rounded-full px-4 py-1.5 font-display text-xl font-bold", notice.tone === "win" ? "bg-volt/20 text-volt" : "bg-signal/20 text-signal")} data-testid="hatari-notice">
            {notice.text}
          </p>
        )}
        <div className="rounded-2xl border border-line bg-night/85 p-3 backdrop-blur sm:p-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-ink-muted">
              Stake (demo KSh)
              <Input inputMode="numeric" value={stake} disabled={!editable} onChange={(e) => setStake(e.target.value.replace(/[^\d]/g, ""))} aria-label="Stake in demo KSh" data-testid="hatari-stake" />
            </label>
            <label className="space-y-1 text-xs text-ink-muted">
              Auto cash-out (optional)
              <Input inputMode="decimal" placeholder="e.g. 2.00" value={auto} disabled={!editable} onChange={(e) => setAuto(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Auto cash-out multiplier" />
            </label>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CHIPS.map((c) => (
              <Button key={c} size="sm" variant="subtle" disabled={!editable} onClick={() => setStakeClamped(c)}>
                {c.toLocaleString("en-KE")}
              </Button>
            ))}
            <Button size="sm" variant="subtle" disabled={!editable} onClick={() => setStakeClamped(stakeN / 2)}>
              ½
            </Button>
            <Button size="sm" variant="subtle" disabled={!editable} onClick={() => setStakeClamped(stakeN * 2)}>
              ×2
            </Button>
          </div>
          {action ? (
            <Button size="xl" variant={action.variant} className="mt-3 w-full" onClick={action.run} data-testid={action.testid}>
              {action.label}
            </Button>
          ) : (
            <Button size="xl" variant="outline" className="mt-3 w-full" disabled>
              {snap.phase === "running" ? "Wait for the next round" : "Next round soon"}
            </Button>
          )}
          {(error || status) && <p className={cn("mt-2 text-center text-sm", error ? "text-signal" : "text-ink-muted")}>{error ?? status}</p>}
        </div>
        <p className="flex flex-wrap items-center justify-center gap-x-3 text-center text-[11px] text-ink-faint">
          <span>18+ only. Demo KSh has no cash value and can&apos;t be bought or withdrawn.</span>
          <button type="button" className="underline hover:text-ink-muted" onClick={() => round.resetBalance(performance.now())}>
            Reset demo balance
          </button>
        </p>
      </div>
    </div>
  );
}

function FairnessPanel({ snap, onClose }: { snap: HatariSnapshot; onClose: () => void }) {
  const last = snap.history[0];
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-night/80 p-4" role="dialog" aria-label="Provably fair">
      <div className="w-full max-w-lg space-y-4 rounded-2xl border border-line bg-asphalt p-5 text-sm">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
            <ShieldCheck className="size-5 text-volt" /> Provably fair
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X />
          </Button>
        </div>
        <p className="text-ink-muted">
          Each crash point is fixed before bets open. You see the SHA-256 hash of the round&apos;s secret seed first, and the seed itself after the crash, so you can check that it
          wasn&apos;t changed.
        </p>
        <Field label={`Round ${snap.nonce}: seed hash`} value={snap.commitment} />
        <Field label="Your client seed" value={snap.clientSeed} />
        {last ? <LastRound record={last} /> : <p className="text-ink-faint">The first round hasn&apos;t finished yet.</p>}
      </div>
    </div>
  );
}

function LastRound({ record }: { record: RoundRecord }) {
  const [result, setResult] = useState<"idle" | "ok" | "bad">("idle");
  const verify = async () => {
    const [hash, crash] = await Promise.all([seedCommitment(record.serverSeed), roundCrashPoint(record.serverSeed, record.clientSeed, record.nonce)]);
    setResult(hash === record.commitment && crash === record.crash ? "ok" : "bad");
  };
  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <p className="font-semibold">
        Round {record.nonce} crashed at <span className="text-signal">{record.crash.toFixed(2)}x</span>
      </p>
      <Field label="Seed hash shown before betting" value={record.commitment} />
      <Field label="Revealed seed" value={record.serverSeed} />
      <div className="flex items-center gap-3">
        <Button size="sm" variant="outline" onClick={() => void verify()}>
          Verify this round
        </Button>
        {result === "ok" && (
          <span className="flex items-center gap-1 text-volt">
            <Check className="size-4" /> Seed and crash point match
          </span>
        )}
        {result === "bad" && <span className="text-signal">Doesn&apos;t match</span>}
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="font-mono text-xs break-all text-ink">{value || "…"}</p>
    </div>
  );
}

function EnterCard({ onEnter }: { onEnter: () => void }) {
  const [adult, setAdult] = useState(() => {
    try {
      return localStorage.getItem(AGE_KEY) === "yes";
    } catch {
      return false;
    }
  });
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => btn.current?.focus(), []);
  const go = () => {
    try {
      localStorage.setItem(AGE_KEY, "yes");
    } catch {
      // Not stored; we'll ask again next time.
    }
    onEnter();
  };
  return (
    <div className="absolute inset-0 flex items-end justify-center bg-gradient-to-t from-night via-night/70 to-night/20 p-4 pb-10 sm:items-center sm:pb-4">
      <div className="w-full max-w-md rounded-2xl border border-signal/40 bg-night/90 p-6 shadow-[0_0_40px_rgba(255,59,78,0.25)] backdrop-blur">
        <p className="font-display text-lg font-bold text-gold">Demo table · {ksh(HATARI.demoStartBalance)} to start</p>
        <h1 className="font-display text-6xl leading-none font-bold italic">
          HATARI<span className="text-signal">!</span>
        </h1>
        <ul className="mt-4 space-y-1.5 text-sm text-ink-muted">
          <li>Place a bet while abiria board at the stage.</li>
          <li>The matatu drives itself, drifting through traffic and picking up passengers. The multiplier climbs the whole way.</li>
          <li>Cash out any time before it crashes. If it crashes first, the stake is gone.</li>
        </ul>
        <p className="mt-3 rounded-lg bg-gold/10 p-2.5 text-xs text-gold">
          Demo KSh only. It has no cash value, can&apos;t be bought or withdrawn, and is separate from your Shillings and Kibo Gems.
        </p>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-[var(--color-volt)]" checked={adult} onChange={(e) => setAdult(e.target.checked)} data-testid="hatari-18" />
          I am 18 or older
        </label>
        <Button ref={btn} size="lg" className="mt-4 w-full text-2xl" disabled={!adult} onClick={go} data-testid="hatari-enter">
          Enter the table
        </Button>
      </div>
    </div>
  );
}
