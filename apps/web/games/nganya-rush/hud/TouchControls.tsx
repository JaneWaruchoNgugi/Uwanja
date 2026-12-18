"use client";

import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { ChevronLeft, ChevronRight, Megaphone } from "lucide-react";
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
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] select-none" style={{ touchAction: "none" }} data-testid="touch-controls">
      <div className="pointer-events-auto flex gap-3">
        <Pad label="Steer left" {...steer(-1)}>
          <ChevronLeft className="size-10" />
        </Pad>
        <Pad label="Steer right" {...steer(1)}>
          <ChevronRight className="size-10" />
        </Pad>
      </div>
      <div className="pointer-events-auto grid grid-cols-2 gap-3">
        <Pad
          label="Hoot"
          className="bg-violet/70"
          onPointerDown={(e) => {
            e.preventDefault();
            honk(rt, performance.now());
          }}
        >
          <Megaphone className="size-7" />
        </Pad>
        <Pad label="Drift" className="bg-[#ff8a1f]/60 font-display text-lg font-bold" {...hold((i, on) => (i.handbrake = on))}>
          Drift
        </Pad>
        <Pad label="Brake" className="bg-signal/60 font-display text-lg font-bold" {...hold((i, on) => (i.brake = on ? 1 : 0))}>
          Brake
        </Pad>
        <Pad label="Accelerate" className="bg-volt/70 font-display text-lg font-bold text-night" {...hold((i, on) => (i.throttle = on ? 1 : 0))}>
          Gas
        </Pad>
      </div>
    </div>
  );
}

function Pad({ label, className, children, ...handlers }: { label: string; className?: string; children: ReactNode } & React.HTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={label} className={cn("flex size-[4.5rem] items-center justify-center rounded-2xl bg-black/45 text-ink ring-1 ring-white/20 backdrop-blur active:scale-95 active:brightness-125", className)} style={{ touchAction: "none" }} {...handlers}>
      {children}
    </button>
  );
}
