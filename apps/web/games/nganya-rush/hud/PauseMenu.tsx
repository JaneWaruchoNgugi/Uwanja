"use client";

import { useEffect, useRef } from "react";
import type { QualityPreset } from "@uwanja/game-sdk";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

const PRESETS: { id: QualityPreset; label: string }[] = [
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
  { id: "ultra", label: "Ultra" },
];

interface PauseMenuProps {
  preset: QualityPreset;
  recommended: QualityPreset;
  muted: boolean;
  canSubmit: boolean;
  onResume: () => void;
  onRestart: () => void;
  onEndRun: () => void;
  onExit: () => void;
  onQuality: (p: QualityPreset) => void;
  onMute: () => void;
}

export function PauseMenu(p: PauseMenuProps) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div className="absolute inset-0 flex overflow-y-auto bg-night/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="pause-title" data-testid="pause-menu">
      <div className="panel m-auto w-full max-w-sm rounded-2xl p-6">
        <h2 id="pause-title" className="font-display text-4xl font-bold">Paused</h2>
        <div className="mt-5 grid gap-2.5">
          <Button ref={first} size="lg" onClick={p.onResume}>
            Resume
          </Button>
          <Button size="lg" variant="outline" onClick={p.onRestart}>
            Restart run
          </Button>
          {p.canSubmit && (
            <Button size="lg" variant="outline" onClick={p.onEndRun}>
              End run and submit score
            </Button>
          )}
          <Button size="lg" variant="ghost" onClick={p.onExit}>
            Exit to lobby
          </Button>
        </div>
        <fieldset className="mt-6">
          <legend className="text-sm font-semibold">Graphics quality</legend>
          <div className="mt-2 grid grid-cols-4 gap-1.5 rounded-xl bg-black/30 p-1">
            {PRESETS.map((q) => (
              <button
                key={q.id}
                onClick={() => p.onQuality(q.id)}
                aria-pressed={p.preset === q.id}
                className={cn("rounded-lg py-2 font-display text-sm font-bold", p.preset === q.id ? "bg-volt text-night" : "text-ink-muted hover:text-ink")}
              >
                {q.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink-muted">Suggested for this device: {PRESETS.find((q) => q.id === p.recommended)?.label}</p>
        </fieldset>
        <label className="mt-4 flex items-center justify-between text-sm">
          Sound
          <button onClick={p.onMute} className="rounded-lg bg-raised px-3 py-1.5 font-semibold" aria-pressed={!p.muted}>
            {p.muted ? "Off" : "On"}
          </button>
        </label>
        <p className="mt-5 text-xs leading-relaxed text-ink-muted">Arrows or WASD to drive · Space to drift · H to hoot · Esc to pause</p>
      </div>
    </div>
  );
}
