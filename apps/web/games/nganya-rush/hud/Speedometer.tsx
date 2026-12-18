"use client";

import type { NganyaRuntime } from "../runtime";
import { NITRO } from "../physics/handling";
import { cn } from "@/lib/utils/cn";

const MAX_KMH = 180;
const SEGMENTS = 24;
/** The arc runs from -84° to +84°, measured clockwise from 12 o'clock. */
const FROM = -84;
const SWEEP = 168;

function polar(cx: number, cy: number, r: number, deg: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
}

function segColor(i: number) {
  const f = i / (SEGMENTS - 1);
  if (f < 0.55) return "#3ee63a";
  if (f < 0.8) return "#ffc928";
  return "#ff6a2a";
}

/**
 * Bottom-centre gauge: segmented arc that lights up with speed, the speed in
 * km/h, and the nitro bottle with its charge bar. On touch screens the
 * bottle is the nitro button.
 */
export function Speedometer({ rt, speedKmh, nitro, boosting, touch }: { rt: NganyaRuntime; speedKmh: number; nitro: number; boosting: boolean; touch: boolean }) {
  const lit = Math.round(Math.min(1, speedKmh / MAX_KMH) * SEGMENTS);
  const ready = nitro >= NITRO.minFire && !boosting;
  return (
    <div
      className={cn(
        "pointer-events-none absolute bottom-[calc(env(safe-area-inset-bottom)+0.25rem)] left-1/2 flex -translate-x-1/2 items-end",
        // Phones: tuck it above the steering arrows, nitro on top.
        touch && "max-sm:bottom-[calc(env(safe-area-inset-bottom)+6.4rem)] max-sm:left-3 max-sm:translate-x-0 max-sm:flex-col-reverse max-sm:items-start",
      )}
    >
      <div className="relative h-[4.6rem] w-[9.2rem] sm:h-[7.5rem] sm:w-[15rem]">
        <svg viewBox="0 0 200 110" className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <path d="M8 108 A92 92 0 0 1 192 108 Z" fill="#120a24" fillOpacity="0.78" stroke="#ffffff30" strokeWidth="1.5" />
          {Array.from({ length: SEGMENTS }, (_, i) => {
            const a0 = FROM + (i / SEGMENTS) * SWEEP;
            const a1 = a0 + SWEEP / SEGMENTS - 1.6;
            const [x0, y0] = polar(100, 108, 84, a0);
            const [x1, y1] = polar(100, 108, 84, a1);
            const [x2, y2] = polar(100, 108, 70, a1);
            const [x3, y3] = polar(100, 108, 70, a0);
            const on = i < lit;
            return <path key={i} d={`M${x0} ${y0} A84 84 0 0 1 ${x1} ${y1} L${x2} ${y2} A70 70 0 0 0 ${x3} ${y3} Z`} fill={on ? segColor(i) : "#ffffff1c"} style={on ? { filter: `drop-shadow(0 0 3px ${segColor(i)})` } : undefined} />;
          })}
        </svg>
        <div className="absolute inset-x-0 bottom-1 text-center sm:bottom-2">
          <span className={cn("block font-display text-3xl leading-none font-black italic tabular-nums sm:text-6xl", boosting && "text-[#5ef2ff]")} data-testid="hud-speed">
            {speedKmh}
          </span>
          <span className="font-display text-xs font-bold text-gold sm:text-base">KM/H</span>
        </div>
      </div>
      <button
        type="button"
        aria-label={ready ? "Fire nitro" : "Nitro charging"}
        data-testid="nitro-button"
        disabled={!ready}
        onPointerDown={(e) => {
          e.preventDefault();
          rt.fireNitro();
        }}
        className={cn(
          "mb-1 -ml-2 flex items-center max-sm:mb-0 max-sm:ml-0 gap-1 rounded-r-full rounded-l-xl bg-[#120a24]/75 py-1 pr-2 pl-1 ring-1 ring-white/15 backdrop-blur-sm transition sm:mb-2",
          touch && "pointer-events-auto",
          ready && "ring-[#5ef2ff]/80 shadow-[0_0_14px_rgb(94_242_255/0.55)]",
        )}
        style={{ touchAction: "none" }}
      >
        <NitroBottle glow={ready || boosting} />
        <span className="flex flex-col items-start">
          <span className="h-2.5 w-16 overflow-hidden rounded-full bg-black/60 ring-1 ring-white/15 sm:w-24">
            <span className="block h-full rounded-full bg-gradient-to-r from-[#3a8dff] to-[#5ef2ff]" style={{ width: `${nitro * 100}%` }} />
          </span>
          <span className="mt-0.5 font-display text-[10px] font-bold tracking-wide text-[#9be9ff] sm:text-xs">
            {boosting ? "BOOST!" : ready ? (touch ? "TAP NITRO" : "NITRO · N") : "NITRO"}
          </span>
        </span>
      </button>
    </div>
  );
}

function NitroBottle({ glow }: { glow: boolean }) {
  return (
    <svg viewBox="0 0 20 36" className={cn("h-8 w-5 sm:h-10 sm:w-6", glow && "drop-shadow-[0_0_6px_#5ef2ff]")} aria-hidden>
      <rect x="7" y="1" width="6" height="5" rx="1" fill="#c8ccd2" />
      <rect x="3" y="6" width="14" height="28" rx="5" fill="#1f6fff" stroke="#bfe3ff" strokeWidth="1.2" />
      <rect x="5" y="10" width="3" height="18" rx="1.5" fill="#ffffff66" />
      <text x="10" y="25" textAnchor="middle" fontSize="8" fontWeight="900" fill="#ffc928">N</text>
    </svg>
  );
}
