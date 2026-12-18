"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { Gem, Pause, Timer, Users, Volume2, VolumeX } from "lucide-react";
import type { NganyaRuntime } from "../runtime";
import { cn } from "@/lib/utils/cn";
import { Minimap } from "./Minimap";
import { Speedometer } from "./Speedometer";

const JUDGE_CLASS = { perfect: "bg-volt", good: "bg-gold", miss: "bg-signal" } as const;
const TOAST_CLASS = {
  great: "text-volt",
  good: "text-gold",
  bad: "text-signal",
  info: "text-ink",
} as const;

export function useHud(rt: NganyaRuntime) {
  return useSyncExternalStore(rt.subscribe, rt.getSnapshot, rt.getSnapshot);
}

/** Race clock as m:ss.cc, like a stopwatch. */
export function formatRaceTime(ms: number) {
  const cs = Math.floor(ms / 10);
  const s = Math.floor(cs / 100);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
}

/** Glassy dark pill used across the HUD. */
const PILL = "rounded-full bg-[#120a24]/70 ring-1 ring-white/15 backdrop-blur-sm shadow-[0_4px_18px_rgb(0_0_0/0.35)]";

interface HudProps {
  rt: NganyaRuntime;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  touch: boolean;
  wallet: { shillings: number; kiboGems: number } | null;
}

/** In-race heads-up display. Reads a throttled snapshot; never re-renders per frame. */
export function Hud({ rt, muted, onPause, onToggleMute, touch, wallet }: HudProps) {
  const h = useHud(rt);
  const progress = Math.min(1, h.distance / h.length);
  const stage = Math.min(h.gatesTotal, h.gatesPassed + 1);

  return (
    <div className="pointer-events-none absolute inset-0 select-none" data-testid="nganya-hud">
      {/* Top-left: title and objectives. */}
      <div className="absolute top-2 left-2 flex flex-col gap-2 sm:top-3 sm:left-4">
        <GameLogo />
        <Objectives h={h} />
      </div>

      {/* Top-centre: stopwatch, stage progress, score. */}
      <div className="absolute top-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5 sm:w-[min(46rem,42vw)] sm:flex-row sm:items-start sm:gap-4">
        <div className={cn(PILL, "flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2")}>
          <Timer className="size-4 text-gold sm:size-6" aria-hidden />
          <span className="font-display text-base leading-none font-bold tabular-nums sm:text-2xl" data-testid="hud-time">
            {formatRaceTime(h.timeMs)}
          </span>
        </div>
        <div className="hidden min-w-0 flex-1 flex-col items-center sm:flex">
          <StageBar rt={rt} progress={progress} length={h.length} />
          <div className={cn(PILL, "mt-1 px-3 py-0.5 font-display text-sm font-bold sm:text-base")}>
            Stage {stage}/{h.gatesTotal}
          </div>
        </div>
        <div className={cn(PILL, "flex items-baseline gap-2 px-3 py-1.5 sm:py-2")}>
          <span className="font-display text-base leading-none font-bold tabular-nums sm:text-2xl" data-testid="hud-score">
            {h.score.toLocaleString("en-KE")}
          </span>
          <span className={cn("rounded px-1 font-display text-sm leading-tight font-bold sm:text-base", h.multiplier > 1 ? "bg-volt text-night" : "bg-white/10 text-ink-muted")}>×{h.multiplier.toFixed(1)}</span>
        </div>
      </div>

      {/* Phone: a slim progress bar right at the top. */}
      <div className="absolute inset-x-0 top-0 h-1 bg-black/40 sm:hidden">
        <div className="h-full bg-gradient-to-r from-volt to-gold" style={{ width: `${progress * 100}%` }} />
      </div>

      {/* Top-right: wallet, sound, pause, then combo and minimap. */}
      <div className="absolute top-2 right-2 flex flex-col items-end gap-2 sm:top-3 sm:right-4">
        <div className="flex items-center gap-1.5 sm:gap-2">
          {wallet && (
            <>
              <div className={cn(PILL, "hidden items-center gap-1.5 py-1 pr-3 pl-1 xl:flex")} title="Your Shillings">
                <CoinIcon className="size-7" />
                <span className="font-display text-xl leading-none font-bold tabular-nums">{wallet.shillings.toLocaleString("en-KE")}</span>
              </div>
              <div className={cn(PILL, "hidden items-center gap-1.5 py-1 pr-3 pl-1.5 xl:flex")} title="Your Kibo Gems">
                <Gem className="size-6 fill-violet-bright/70 text-[#d9b8ff]" aria-hidden />
                <span className="font-display text-xl leading-none font-bold tabular-nums">{wallet.kiboGems.toLocaleString("en-KE")}</span>
              </div>
            </>
          )}
          <button onClick={onToggleMute} aria-label={muted ? "Unmute" : "Mute"} className="pointer-events-auto flex size-11 items-center justify-center rounded-full bg-[#120a24]/70 text-ink ring-1 ring-white/20 backdrop-blur-sm hover:bg-black/75">
            {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
          </button>
          <button onClick={onPause} aria-label="Pause" data-testid="hud-pause" className="pointer-events-auto flex size-12 items-center justify-center rounded-full bg-[#120a24]/80 text-ink ring-2 ring-white/30 backdrop-blur-sm hover:bg-black/75">
            <Pause className="size-6 fill-current" />
          </button>
        </div>
        <ComboPop combo={h.combo} />
        <Minimap rt={rt} distance={h.distance} className="size-24 sm:size-32 lg:size-40" />
      </div>

      {/* Beat gate prompt. */}
      {h.gate && (
        <div className="absolute top-[22%] left-1/2 -translate-x-1/2 sm:top-24">
          <div className={cn(PILL, "flex items-center gap-3 px-4 py-2")}>
            <BeatRing rt={rt} />
            <div>
              <p className="font-display text-base leading-none font-bold whitespace-nowrap">{h.gate.label} gate in {Math.ceil(h.gate.ahead)} m</p>
              <p className="mt-0.5 text-xs text-ink-muted">{touch ? "Tap Hoot on the beat" : "Hoot on the beat with H"}</p>
            </div>
            <div className="flex gap-1" aria-label="Beats hit">
              {Array.from({ length: 4 }, (_, i) => (
                <span key={i} className={cn("size-3 rounded-full ring-1 ring-white/25", h.gate!.beats[i] ? JUDGE_CLASS[h.gate!.beats[i]!] : "bg-black/40")} />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Passenger boarding. */}
      {h.boarding && (
        <div className="absolute top-1/3 left-1/2 w-64 -translate-x-1/2 text-center">
          <p className="font-display text-xl font-bold text-[#7cc4ff] drop-shadow-[0_2px_6px_rgb(0_0_0/0.9)]">Boarding at {h.boarding.name}</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/50">
            <div className="h-full bg-[#4fb6ff]" style={{ width: `${h.boarding.progress * 100}%` }} />
          </div>
        </div>
      )}

      {/* Toasts. */}
      <div className="absolute top-[38%] left-1/2 flex w-[90vw] -translate-x-1/2 flex-col items-center gap-1 text-center" aria-live="polite">
        {h.toasts.map((t) => (
          <p key={t.id} className={cn("font-display text-2xl font-bold italic drop-shadow-[0_2px_6px_rgb(0_0_0/0.9)] sm:text-4xl", TOAST_CLASS[t.tone])}>
            {t.text}
          </p>
        ))}
      </div>

      {h.drifting && <p className="absolute top-[28%] left-1/2 -translate-x-1/2 sm:top-auto font-display text-3xl font-bold text-[#ff8a1f] italic drop-shadow sm:bottom-44">Drifting</p>}

      <Speedometer rt={rt} speedKmh={h.speedKmh} nitro={h.nitro} boosting={h.boosting} touch={touch} />

      {h.phase === "countdown" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <p key={h.countdown} className="font-display text-[9rem] leading-none font-bold text-gold italic drop-shadow-[0_4px_24px_rgb(255_160_40/0.6)]">
            {h.countdown > 0 ? h.countdown : "Twende!"}
          </p>
        </div>
      )}
    </div>
  );
}

/** Title lockup in the style of the mockup: chrome "NGANYA", fiery "RUSH", script subtitle. */
function GameLogo() {
  return (
    <div className="hidden -rotate-3 leading-none sm:block" aria-hidden>
      <p className="font-display text-3xl font-black tracking-tight text-transparent italic [-webkit-text-stroke:1px_#111] bg-gradient-to-b from-white via-[#d8dde6] to-[#7c8796] bg-clip-text drop-shadow-[0_3px_0_rgb(0_0_0/0.8)] lg:text-4xl">NGANYA</p>
      <p className="-mt-1 font-display text-4xl font-black tracking-tight text-transparent italic [-webkit-text-stroke:1px_#3a0a00] bg-gradient-to-b from-[#ffe46b] via-[#ff9a1f] to-[#e4321b] bg-clip-text drop-shadow-[0_3px_0_rgb(0_0_0/0.8)] lg:text-5xl">RUSH</p>
      <p className="-mt-0.5 ml-6 font-display text-base font-bold text-gold italic drop-shadow-[0_2px_0_rgb(0_0_0/0.9)]">NAIROBI DRIFT</p>
    </div>
  );
}

function Objectives({ h }: { h: ReturnType<typeof useHud> }) {
  const g = h.goals;
  const rows = [
    { icon: <Users className="size-5 text-gold" aria-hidden />, label: "Pick up passengers", value: `${g.pickups} / ${g.pickupsTotal}`, done: g.pickups >= g.pickupsTotal },
    { icon: <CoinIcon className="size-5" />, label: "Collect shillings", value: `${g.coins} / ${g.coinsTarget}`, done: g.coins >= g.coinsTarget },
    { icon: <DriftIcon />, label: "Drift for 3s", value: `${Math.min(3, g.driftMs / 1000).toFixed(1)} / 3s`, done: g.driftMs >= g.driftTargetMs },
  ];
  return (
    <div className="rounded-2xl bg-[#120a24]/65 p-2 ring-1 ring-white/10 backdrop-blur-sm sm:p-3" data-testid="hud-objectives">
      <ul className="space-y-1.5 sm:space-y-2.5">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-black/40 sm:size-8">{r.icon}</span>
            <span className="min-w-0 leading-tight">
              <span className="hidden truncate text-sm font-semibold text-ink sm:block">{r.label}</span>
              <span className={cn("font-display text-sm font-bold tabular-nums sm:text-lg", r.done ? "text-volt" : "text-gold")}>{r.done ? "Done ✓" : r.value}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 border-t border-white/10 pt-1.5 text-[11px] text-ink-muted sm:text-xs">
        <span className="font-semibold text-[#7cc4ff]">{h.onBoard}</span> abiria<span className="hidden sm:inline"> on board</span>
      </p>
    </div>
  );
}

/** Stage progress: a rail with a node for each beat gate and a chequered flag at the end. */
function StageBar({ rt, progress, length }: { rt: NganyaRuntime; progress: number; length: number }) {
  return (
    <div className="relative flex w-full items-center">
      <div className="relative h-3 flex-1 rounded-full bg-black/55 ring-1 ring-white/15">
        <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-volt to-[#b8ff5a] shadow-[0_0_10px_rgb(62_230_58/0.7)]" style={{ width: `${progress * 100}%` }} />
        {rt.layout.checkpoints.map((c) => {
          const passed = c.d / length <= progress;
          return (
            <span
              key={c.id}
              className={cn("absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2", passed ? "bg-volt ring-white shadow-[0_0_10px_rgb(62_230_58/0.9)]" : "bg-[#2a2140] ring-white/40")}
              style={{ left: `${(c.d / length) * 100}%` }}
              title={c.label}
            />
          );
        })}
      </div>
      <ChequeredFlag />
    </div>
  );
}

function ChequeredFlag() {
  return (
    <svg viewBox="0 0 32 28" className="-ml-1 h-8 w-9 shrink-0 drop-shadow" aria-hidden>
      <path d="M3 2v25" stroke="#ddd" strokeWidth="2.5" strokeLinecap="round" />
      <defs>
        <pattern id="chq" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#fff" />
          <rect width="4" height="4" fill="#111" />
          <rect x="4" y="4" width="4" height="4" fill="#111" />
        </pattern>
      </defs>
      <path d="M4 3c8-3 12 3 26 0v13c-14 3-18-3-26 0z" fill="url(#chq)" stroke="#111" strokeWidth="1" />
    </svg>
  );
}

/** "COMBO x3 +150" burst when the multiplier climbs. */
function ComboPop({ combo }: { combo: ReturnType<typeof useHud>["combo"] }) {
  if (!combo) return <div className="h-0" />;
  return (
    <div key={combo.id} className="animate-[combo-pop_1.6s_ease-out_forwards] text-right" data-testid="hud-combo">
      <p className="-rotate-6 font-display text-3xl font-black text-transparent italic [-webkit-text-stroke:1px_#3a1a00] bg-gradient-to-b from-[#fff07a] to-[#ffa41f] bg-clip-text drop-shadow-[0_3px_0_rgb(0_0_0/0.85)] sm:text-5xl">
        COMBO x{combo.multiplier.toFixed(1).replace(/\.0$/, "")}
      </p>
      {combo.gain > 0 && (
        <p className="flex items-center justify-end gap-1 font-display text-xl font-bold text-white drop-shadow-[0_2px_0_rgb(0_0_0/0.9)] sm:text-3xl">
          +{combo.gain.toLocaleString("en-KE")} <span className="text-base text-gold sm:text-xl">pts</span>
        </p>
      )}
    </div>
  );
}

export function CoinIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <radialGradient id="coin-g" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#fff3a0" />
          <stop offset="0.6" stopColor="#ffc928" />
          <stop offset="1" stopColor="#c77a00" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="15" fill="url(#coin-g)" stroke="#a86200" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="11" fill="none" stroke="#a86200" strokeWidth="1.2" />
      <text x="16" y="20.5" textAnchor="middle" fontSize="11" fontWeight="900" fill="#8a5000" fontFamily="var(--font-barlow-condensed), sans-serif">
        KSh
      </text>
    </svg>
  );
}

function DriftIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path d="M4 15c3-6 9-9 16-8" stroke="#5ef2ff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M3 19c4-3 8-4 13-3" stroke="#3a8dff" strokeWidth="2" fill="none" strokeLinecap="round" strokeDasharray="2 3" />
      <circle cx="20" cy="7" r="2.4" fill="#fff" />
    </svg>
  );
}

/** Ring that pulses on the music's beat, driven by rAF rather than React state. */
function BeatRing({ rt }: { rt: NganyaRuntime }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      const a = rt.audio;
      if (ref.current && a) {
        const p = a.beatPhase();
        const s = 1 + (1 - p) * 0.6;
        ref.current.style.transform = `scale(${s})`;
        ref.current.style.opacity = String(0.35 + (1 - p) * 0.65);
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [rt]);
  return (
    <span className="relative flex size-8 items-center justify-center">
      <span ref={ref} className="absolute inset-0 rounded-full border-2 border-violet" />
      <span className="size-3 rounded-full bg-violet" />
    </span>
  );
}
