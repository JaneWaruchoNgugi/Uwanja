"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Loader2, Paintbrush, ShieldCheck, Users, Volume2, VolumeX, X } from "lucide-react";
import { HATARI, roundCrashPoint, seedCommitment } from "@uwanja/game-sdk";
import { DEFAULT_HATARI_SKIN_ID, HATARI_SKINS, RARITY_INFO, getHatariSkin } from "@uwanja/economy";
import { useAuth } from "@/features/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QUALITY, detectDevice, loadQualityPreference, recommendPreset, type QualitySettings } from "@/games/engine/PerformanceManager";
import { cn } from "@/lib/utils/cn";
import { createDrive, type DriveEvent, type DriveState } from "./drive";
import { BET_SLOTS, DemoWallet, HatariRound, type HatariSnapshot, type RoundRecord } from "./round";
import { HatariScene } from "./HatariScene";
import { HatariAudio } from "./sound";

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
  const { user } = useAuth();
  const [entered, setEntered] = useState(false);
  if (!user) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center bg-night text-ink">
        <Loader2 className="size-10 animate-spin text-signal" />
        <p className="mt-3 text-ink-muted">Opening the table…</p>
      </div>
    );
  }
  return <HatariTable key={user.uid} uid={user.uid} entered={entered} onEnter={() => setEntered(true)} />;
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

const skinKey = (uid: string) => `uwanja.hatari.skin.${uid}`;

/** Hatari's skin choice, kept in this browser and apart from the Nganya Rush garage. */
function useSkin(uid: string): [string, (id: string) => void] {
  const [skin, setSkinState] = useState(() => {
    try {
      const saved = localStorage.getItem(skinKey(uid));
      return saved && getHatariSkin(saved) ? saved : DEFAULT_HATARI_SKIN_ID;
    } catch {
      return DEFAULT_HATARI_SKIN_ID;
    }
  });
  const setSkin = useCallback(
    (id: string) => {
      setSkinState(id);
      try {
        localStorage.setItem(skinKey(uid), id);
      } catch {
        // Private mode: the choice lasts until the page closes.
      }
    },
    [uid],
  );
  return [skin, setSkin];
}

export function HatariTable({ uid, livery: forced, entered, onEnter }: { uid: string; livery?: string; entered: boolean; onEnter: () => void }) {
  const { round, drive, quality } = useTable(uid);
  const [skin, setSkin] = useSkin(uid);
  const livery = forced ?? skin;
  const [showSkins, setShowSkins] = useState(false);
  const snap = useSyncExternalStore(round.subscribe, round.getSnapshot, round.getSnapshot);
  const audio = useRef<HatariAudio | null>(null);
  const [muted, setMuted] = useState(false);
  const [riders, setRiders] = useState(0);
  const [pickupPop, setPickupPop] = useState<{ id: number; count: number } | null>(null);
  const [flash, setFlash] = useState(0);
  const [showFair, setShowFair] = useState(false);

  // The round clock: ticks every frame, the HUD repaints about 16 times a second.
  useEffect(() => {
    let raf = 0;
    let last = 0;
    // What the sound last heard, to fire one-off sounds on changes.
    const heard = { door: drive.door, mode: drive.mode, bets: 0, tick: -1 };
    const loop = () => {
      const now = performance.now();
      round.tick(now);
      if (now - last > 60) {
        last = now;
        round.publish(now);
        setRiders(drive.passengers);
      }
      const a = audio.current;
      if (a) {
        const moving = (drive.mode === "driving" && drive.speed > 0.5) || drive.mode === "swerve";
        a.updateEngine(drive.mode === "wreck" ? 0 : drive.speed, moving ? 1 : 0.1, Math.min(1, Math.abs(drive.yaw) * 3));
        // The sliding door, and the conductor's knock once it shuts at a stage.
        if (heard.door < 0.02 && drive.door >= 0.02) a.door(true);
        if (heard.door > 0.98 && drive.door <= 0.98) {
          a.door(false);
          if (drive.mode === "driving") a.knock();
        }
        if (heard.mode === "parked" && drive.mode === "driving") a.horn();
        if (heard.mode === "wreck" && drive.mode === "parked") a.restartEngine();
        const bets = round.bets.filter(Boolean).length;
        if (bets > heard.bets) a.bet();
        heard.bets = bets;
        // Ticks over the last three seconds of betting.
        const left = round.phase === "betting" ? Math.ceil((round.bettingEnds - now) / 1000) : -1;
        if (left !== heard.tick && left >= 1 && left <= 3) a.tick(left === 1);
        heard.tick = left;
      }
      heard.door = drive.door;
      heard.mode = drive.mode;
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
      audio.current = new HatariAudio();
      audio.current.setMuted(muted);
    }
    await audio.current.resume();
    audio.current.startEngine();
    audio.current.startAmbience();
    onEnter();
  }, [muted, onEnter]);

  const onEvent = useCallback((e: DriveEvent) => {
    if (e.kind === "pickup") {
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

      <TopBar snap={snap} muted={muted} onToggleMute={toggleMute} onFair={() => setShowFair(true)} onSkins={() => setShowSkins(true)} />
      <Multiplier snap={snap} riders={riders} pickup={pickupPop} />
      {entered && <BetPanels round={round} snap={snap} />}
      {showFair && <FairnessPanel snap={snap} onClose={() => setShowFair(false)} />}
      {showSkins && <SkinPanel skin={livery} onPick={setSkin} onClose={() => setShowSkins(false)} />}
      {!entered && <EnterCard onEnter={() => void enter()} />}
    </div>
  );
}

function TopBar({ snap, muted, onToggleMute, onFair, onSkins }: { snap: HatariSnapshot; muted: boolean; onToggleMute: () => void; onFair: () => void; onSkins: () => void }) {
  return (
    <div className="absolute inset-x-0 top-0 flex flex-col gap-2 bg-gradient-to-b from-night/90 to-transparent p-3 pb-6 sm:p-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="icon" aria-label="Leave Hatari">
          <Link href="/games/hatari">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0">
          <p className="font-display text-2xl leading-none font-bold tracking-wide italic sm:text-3xl">
            HATARI<span className="text-signal">!</span>
          </p>
          <p className="hidden text-[11px] text-ink-muted sm:block">Cash out before the crash</p>
        </div>
        <span className="ml-1 shrink-0 rounded bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold text-gold sm:px-2 sm:text-xs" title="Demo KSh has no cash value">
          DEMO
        </span>
        <div className="ml-auto flex items-center gap-1">
          <div className="mr-1 text-right" data-testid="hatari-balance">
            <p className="hidden text-[11px] text-ink-muted sm:block">Demo balance</p>
            <p className="font-display text-lg leading-none font-bold whitespace-nowrap text-gold sm:text-xl">{ksh(snap.balance)}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onSkins} aria-label="Matatu skins" data-testid="hatari-skins">
            <Paintbrush />
          </Button>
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

/** Both bet slots, with the latest win or loss above them. */
function BetPanels({ round, snap }: { round: HatariRound; snap: HatariSnapshot }) {
  const [dismissed, setDismissed] = useState(0);
  const notice = snap.notice && snap.notice.id !== dismissed ? snap.notice : null;
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setDismissed(notice.id), 3200);
    return () => clearTimeout(t);
  }, [notice]);
  return (
    <div className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-night via-night/85 to-transparent p-2 pt-10 sm:p-3 lg:pb-5">
      <div className="w-full max-w-3xl space-y-2">
        {notice && (
          <p key={notice.id} className={cn("combo-pop mx-auto w-fit rounded-full px-4 py-1.5 font-display text-xl font-bold", notice.tone === "win" ? "bg-volt/20 text-volt" : "bg-signal/20 text-signal")} data-testid="hatari-notice">
            {notice.text}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          {Array.from({ length: BET_SLOTS }, (_, slot) => (
            <BetSlot key={slot} round={round} snap={snap} slot={slot} />
          ))}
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

/**
 * One bet slot: stake, optional auto cash-out, and auto bet, which places the
 * same bet at the start of every round until you switch it off or run short.
 */
function BetSlot({ round, snap, slot }: { round: HatariRound; snap: HatariSnapshot; slot: number }) {
  const [stake, setStake] = useState(slot === 0 ? "100" : "50");
  const [auto, setAuto] = useState("");
  const [autoBet, setAutoBet] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bet = snap.bets[slot] ?? null;
  const stakeN = Number(stake);

  const autoValue = useCallback((): number | null | "bad" => {
    if (auto.trim() === "") return null;
    const a = Number(auto);
    return Number.isFinite(a) && a >= 1.01 ? a : "bad";
  }, [auto]);

  const place = useCallback(() => {
    const a = autoValue();
    if (a === "bad") {
      setError("Auto cash-out must be 1.01x or more.");
      return;
    }
    setError(round.placeBet(stakeN, a, performance.now(), slot));
  }, [round, stakeN, autoValue, slot]);

  // Auto bet: place this slot's bet as soon as a round opens.
  const lastAuto = useRef(-1);
  useEffect(() => {
    if (!autoBet) return;
    const check = () => {
      const s = round.getSnapshot();
      if (s.phase !== "betting" || s.bets[slot] || lastAuto.current === s.nonce) return;
      lastAuto.current = s.nonce;
      const a = autoValue();
      const err = a === "bad" ? "Auto cash-out must be 1.01x or more." : round.placeBet(stakeN, a, performance.now(), slot);
      if (err) {
        setAutoBet(false);
        setError(`Auto bet stopped: ${err}`);
      }
    };
    check();
    const off = round.subscribe(check);
    return () => void off();
  }, [autoBet, round, slot, stakeN, autoValue]);

  const action = useMemo(() => {
    if (snap.phase === "betting") {
      if (!bet) return { label: `Bet ${ksh(stakeN || 0)}`, run: place, variant: "default" as const, testid: `hatari-place-bet-${slot}` };
      return { label: "Cancel", run: () => round.cancelBet(performance.now(), slot), variant: "outline" as const, testid: `hatari-cancel-bet-${slot}` };
    }
    if (snap.phase === "running" && bet && bet.cashedAt === null) {
      return { label: `Cash out ${ksh(bet.stake * snap.multiplier)}`, run: () => round.cashOut(performance.now(), slot), variant: "gold" as const, testid: `hatari-cash-out-${slot}` };
    }
    return null;
  }, [snap.phase, snap.multiplier, bet, stakeN, place, round, slot]);

  // Space bar works the first slot.
  useEffect(() => {
    if (slot !== 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || (e.target as HTMLElement).tagName === "INPUT") return;
      e.preventDefault();
      action?.run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [action, slot]);

  const status = (() => {
    if (snap.phase === "betting" && bet) return `Bet in: ${ksh(bet.stake)}${bet.autoCashOut ? ` · out at ${bet.autoCashOut.toFixed(2)}x` : ""}`;
    if (snap.phase !== "betting" && bet?.cashedAt) return `Out at ${bet.cashedAt.toFixed(2)}x · +${ksh(bet.payout ?? 0)}`;
    if (snap.phase === "crashed" && bet && !bet.cashedAt) return `Lost ${ksh(bet.stake)}`;
    if (snap.phase === "running" && !bet) return autoBet ? "Auto bet goes in next round." : "Bet on the next round.";
    return null;
  })();

  const editable = snap.phase === "betting" ? !bet : true;
  const setStakeClamped = (n: number) => setStake(String(Math.max(HATARI.minStake, Math.min(HATARI.maxStake, Math.floor(n)))));

  return (
    <div className="rounded-2xl border border-line bg-night/85 p-2.5 backdrop-blur sm:p-3" data-testid={`hatari-slot-${slot}`}>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="space-y-1 text-[11px] text-ink-muted">
          Bet {slot + 1} stake (demo KSh)
          <Input inputMode="numeric" value={stake} disabled={!editable} onChange={(e) => setStake(e.target.value.replace(/[^\d]/g, ""))} aria-label={`Bet ${slot + 1} stake in demo KSh`} data-testid={slot === 0 ? "hatari-stake" : `hatari-stake-${slot}`} />
        </label>
        <label className="space-y-1 text-[11px] text-ink-muted">
          Auto cash-out
          <Input inputMode="decimal" placeholder="Off, e.g. 2.00" value={auto} disabled={!editable} onChange={(e) => setAuto(e.target.value.replace(/[^\d.]/g, ""))} aria-label={`Bet ${slot + 1} auto cash-out multiplier`} />
        </label>
      </div>
      <div className="mt-2 hidden flex-wrap gap-1 sm:flex">
        {CHIPS.map((c) => (
          <Button key={c} size="sm" variant="subtle" className="h-7 px-2 text-xs" disabled={!editable} onClick={() => setStakeClamped(c)}>
            {c.toLocaleString("en-KE")}
          </Button>
        ))}
        <Button size="sm" variant="subtle" className="h-7 px-2 text-xs" disabled={!editable} onClick={() => setStakeClamped(stakeN / 2)}>
          ½
        </Button>
        <Button size="sm" variant="subtle" className="h-7 px-2 text-xs" disabled={!editable} onClick={() => setStakeClamped(stakeN * 2)}>
          ×2
        </Button>
      </div>
      <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs">
        <input
          type="checkbox"
          className="size-4 accent-volt"
          checked={autoBet}
          onChange={(e) => {
            setAutoBet(e.target.checked);
            setError(null);
            lastAuto.current = -1;
          }}
          data-testid={`hatari-auto-bet-${slot}`}
        />
        Auto bet every round
      </label>
      {action ? (
        <Button size="lg" variant={action.variant} className="mt-2 w-full" onClick={action.run} data-testid={slot === 0 ? action.testid.replace(/-0$/, "") : action.testid}>
          {action.label}
        </Button>
      ) : (
        <Button size="lg" variant="outline" className="mt-2 w-full" disabled>
          {snap.phase === "running" ? "Next round" : "Next round soon"}
        </Button>
      )}
      {(error || status) && <p className={cn("mt-1.5 text-center text-xs", error ? "text-signal" : "text-ink-muted")}>{error ?? status}</p>}
    </div>
  );
}

/** Hatari's own matatu skins. All of them are free while Hatari runs on demo KSh. */
function SkinPanel({ skin, onPick, onClose }: { skin: string; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-night/80 p-4" role="dialog" aria-label="Matatu skins">
      <div className="max-h-full w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-line bg-asphalt p-5 text-sm">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
            <Paintbrush className="size-5 text-gold" /> Hatari matatu skins
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X />
          </Button>
        </div>
        <p className="text-ink-muted">Pick the nganya you ride in Hatari. These skins are only for Hatari, apart from your Nganya Rush garage, and all are free while Hatari uses demo KSh.</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {HATARI_SKINS.map((item) => {
            const st = item.style;
            const on = item.itemId === skin;
            return (
              <li key={item.itemId}>
                <button
                  type="button"
                  onClick={() => onPick(item.itemId)}
                  aria-pressed={on}
                  className={cn("w-full overflow-hidden rounded-xl border text-left transition", on ? "border-gold ring-2 ring-gold" : "border-line hover:border-ink-muted")}
                  data-testid={`hatari-skin-${item.itemId}`}
                >
                  <span className="relative block h-16" style={{ background: `linear-gradient(115deg, ${st.base} 0 45%, ${st.accents[0]} 45% 62%, ${st.accents[1]} 62% 80%, ${st.accents[2]} 80%)` }}>
                    <span className="absolute inset-x-2 bottom-1.5 truncate font-display text-lg font-bold text-white italic drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]">{st.sideText}</span>
                    {on && <Check className="absolute top-1.5 right-1.5 size-5 rounded-full bg-gold p-0.5 text-night" />}
                  </span>
                  <span className="block p-2">
                    <span className="block font-semibold">{item.name}</span>
                    <span className="block text-xs text-ink-muted capitalize" title={RARITY_INFO[item.rarity]}>
                      {item.rarity}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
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
