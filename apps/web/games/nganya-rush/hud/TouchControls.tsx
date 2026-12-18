"use client";

import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { CarFront, ChevronLeft, ChevronRight, ChevronsUp, Megaphone } from "lucide-react";
import type { InputState, NganyaRuntime } from "../runtime";
import { honk } from "../systems/feedback";
import { cn } from "@/lib/utils/cn";

/**
 * On-screen controls for touch devices. Each pad captures its pointer so a
 * thumb sliding off still releases cleanly; multi-touch works because every
 * pad tracks its own pointer.
 */
export function TouchControls({ rt }: { rt: NganyaRuntime }) {
  const hold = (apply: (i: InputState, on: boolean) => void) => ({
    onPointerDown: (e: ReactPointerEvent) => {
      e.preventDefault();
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // Pointer already released; the pointerup handler still resets the input.
      }
      apply(rt.input, true);
    },
    onPointerUp: () => apply(rt.input, false),
    onPointerCancel: () => apply(rt.input, false),
    onLostPointerCapture: () => apply(rt.input, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  const steer = (dir: -1 | 1) => hold((i, on) => (i.steer = on ? dir : i.steer === dir ? 0 : i.steer));

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] select-none sm:p-5" style={{ touchAction: "none" }} data-testid="touch-controls">
      <div className="pointer-events-auto flex gap-3 sm:gap-5">
        <RoundPad label="Steer left" {...steer(-1)}>
          <ChevronLeft className="size-12 stroke-[3]" />
        </RoundPad>
        <RoundPad label="Steer right" {...steer(1)}>
          <ChevronRight className="size-12 stroke-[3]" />
        </RoundPad>
      </div>
      <div className="pointer-events-auto grid grid-cols-[auto_auto] items-end gap-x-3 gap-y-2 sm:gap-x-4">
        <button
          type="button"
          aria-label="Hoot"
          className="flex size-12 items-center justify-center justify-self-center rounded-full bg-violet/80 text-ink ring-2 ring-white/30 active:scale-95 active:brightness-125"
          style={{ touchAction: "none" }}
          onPointerDown={(e) => {
            e.preventDefault();
            honk(rt, performance.now());
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <Megaphone className="size-6" />
        </button>
        <Pedal label="Accelerate" caption="ACCELERATE" tall {...hold((i, on) => (i.throttle = on ? 1 : 0))}>
          <ChevronsUp className="size-12 stroke-[2.5] text-white" />
        </Pedal>
        <button
          type="button"
          aria-label="Drift"
          className="flex size-24 flex-col items-center justify-center rounded-full bg-gradient-to-b from-[#2a2238] to-[#0d0a16] text-white ring-4 ring-gold/90 shadow-[0_0_22px_rgb(255_201_40/0.55)] active:scale-95 active:brightness-125 sm:size-28"
          style={{ touchAction: "none" }}
          {...hold((i, on) => (i.handbrake = on))}
        >
          <CarFront className="size-7 opacity-80" />
          <span className="font-display text-2xl leading-none font-black italic sm:text-3xl">DRIFT</span>
        </button>
        <Pedal label="Brake" caption="BRAKE" {...hold((i, on) => (i.brake = on ? 1 : 0))}>
          <span className="flex flex-col gap-1.5">
            {[0, 1, 2].map((k) => (
              <span key={k} className="block h-1.5 w-9 rounded-full bg-white/70" />
            ))}
          </span>
        </Pedal>
      </div>
    </div>
  );
}

function RoundPad({ label, children, ...handlers }: { label: string; children: ReactNode } & React.HTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      className="flex size-[4.75rem] items-center justify-center rounded-full bg-gradient-to-b from-[#3a3448]/80 to-[#120e1c]/80 text-white ring-4 ring-white/35 shadow-[0_6px_18px_rgb(0_0_0/0.45)] backdrop-blur-sm active:scale-95 active:brightness-125 sm:size-24"
      style={{ touchAction: "none" }}
      {...handlers}
    >
      {children}
    </button>
  );
}

function Pedal({ label, caption, tall, children, ...handlers }: { label: string; caption: string; tall?: boolean; children: ReactNode } & React.HTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "flex w-[4.5rem] flex-col items-center justify-between rounded-2xl bg-gradient-to-b from-[#4a4656] to-[#1a1722] pt-2 pb-1 ring-2 ring-white/30 shadow-[0_6px_18px_rgb(0_0_0/0.45)] active:scale-95 active:brightness-125 sm:w-20",
        tall ? "h-28 sm:h-32" : "h-24 sm:h-28",
      )}
      style={{ touchAction: "none" }}
      {...handlers}
    >
      <span className="flex flex-1 items-center">{children}</span>
      <span className="rounded-md bg-black/60 px-1.5 font-display text-[11px] font-bold tracking-wide text-white sm:text-xs">{caption}</span>
    </button>
  );
}
