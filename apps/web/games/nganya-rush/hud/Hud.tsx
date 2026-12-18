"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { Pause, Users, Volume2, VolumeX } from "lucide-react";
import type { NganyaRuntime } from "../runtime";
import { cn } from "@/lib/utils/cn";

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

function formatTime(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** In-race heads-up display. Reads a throttled snapshot; never re-renders per frame. */
export function Hud({ rt, muted, onPause, onToggleMute, touch }: { rt: NganyaRuntime; muted: boolean; onPause: () => void; onToggleMute: () => void; touch: boolean }) {
  const h = useHud(rt);
  const progress = Math.min(1, h.distance / h.length);

  return (
    <div className="pointer-events-none absolute inset-0 select-none" data-testid="nganya-hud">
      {/* Top bar: score, progress, buttons. */}
      <div className="flex items-start justify-between gap-3 p-3 sm:p-5">
        <div className="panel rounded-xl px-3 py-2 sm:px-4 sm:py-3">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-3xl leading-none font-bold tabular-nums sm:text-5xl" data-testid="hud-score">
              {h.score.toLocaleString("en-KE")}
            </span>
            <span className={cn("rounded-md px-1.5 py-0.5 font-display text-lg leading-none font-bold sm:text-2xl", h.multiplier > 1 ? "bg-volt text-night" : "bg-raised text-ink-muted")}>
              ×{h.multiplier.toFixed(1)}
            </span>
          </div>
          <div className="mt-1.5 flex gap-3 text-xs text-ink-muted sm:text-sm">
            <span className="flex items-center gap-1">
              <span className="inline-block size-3 rounded-full bg-gold" aria-hidden /> {h.coins}
            </span>
            <span className="flex items-center gap-1">
              <Users className="size-3.5" aria-hidden /> {h.passengers} abiria
            </span>
            <span className="tabular-nums">{formatTime(h.timeMs)}</span>
          </div>
        </div>

        <div className="mt-1 hidden max-w-md flex-1 sm:block">
          <div className="relative h-2.5 overflow-hidden rounded-full bg-black/50 ring-1 ring-white/10">
            <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-volt to-[#b8ff5a]" style={{ width: `${progress * 100}%` }} />
            {rt.layout.checkpoints.map((c) => (
              <span key={c.id} className="absolute top-0 h-full w-0.5 bg-violet" style={{ left: `${(c.d / h.length) * 100}%` }} />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-ink-muted">
            <span>Mlolongo</span>
            <span className="tabular-nums">{Math.floor(h.distance)} / {h.length} m</span>
            <span>Kencom</span>
          </div>
        </div>

        <div className="pointer-events-auto flex gap-2">
          <button onClick={onToggleMute} aria-label={muted ? "Unmute" : "Mute"} className="flex size-11 items-center justify-center rounded-full bg-black/55 text-ink ring-1 ring-white/15 backdrop-blur hover:bg-black/75">
            {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
          </button>
          <button onClick={onPause} aria-label="Pause" data-testid="hud-pause" className="flex size-11 items-center justify-center rounded-full bg-black/55 text-ink ring-1 ring-white/15 backdrop-blur hover:bg-black/75">
            <Pause className="size-5" />
          </button>
        </div>
      </div>

      {/* Beat gate prompt. */}
      {h.gate && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 sm:top-28">
          <div className="panel flex items-center gap-3 rounded-full px-4 py-2">
            <BeatRing rt={rt} />
            <div>
              <p className="font-display text-base leading-none font-bold">{h.gate.label} gate in {Math.ceil(h.gate.ahead)} m</p>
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
          <p className="font-display text-xl font-bold text-gold drop-shadow">Boarding at {h.boarding.name}</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/50">
            <div className="h-full bg-gold" style={{ width: `${h.boarding.progress * 100}%` }} />
          </div>
        </div>
      )}

      {/* Toasts. */}
      <div className="absolute top-[38%] left-1/2 flex -translate-x-1/2 flex-col items-center gap-1" aria-live="polite">
        {h.toasts.map((t) => (
          <p key={t.id} className={cn("font-display text-2xl font-bold italic drop-shadow-[0_2px_6px_rgb(0_0_0/0.9)] sm:text-4xl", TOAST_CLASS[t.tone])}>
            {t.text}
          </p>
        ))}
      </div>

      {h.drifting && <p className="absolute bottom-40 left-1/2 -translate-x-1/2 font-display text-3xl font-bold text-[#ff8a1f] italic drop-shadow sm:bottom-32">Drifting</p>}

      {/* Speedometer. */}
      <div className={cn("absolute right-4 text-right sm:right-6 sm:bottom-6", touch ? "top-24" : "bottom-4")}>
        <span className="font-display text-5xl leading-none font-bold italic tabular-nums sm:text-7xl" data-testid="hud-speed">
          {h.speedKmh}
        </span>
        <span className="ml-1 font-display text-lg text-ink-muted">km/h</span>
      </div>

      {h.phase === "countdown" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <p key={h.countdown} className="font-display text-[9rem] leading-none font-bold text-volt italic drop-shadow-[0_4px_24px_rgb(62_230_58/0.5)]">
            {h.countdown > 0 ? h.countdown : "Twende!"}
          </p>
        </div>
      )}
    </div>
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
