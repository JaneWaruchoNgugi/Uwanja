"use client";

import { useEffect } from "react";
import type { NganyaRuntime } from "../runtime";
import { honk } from "./feedback";

const LEFT = new Set(["ArrowLeft", "KeyA"]);
const RIGHT = new Set(["ArrowRight", "KeyD"]);
const GAS = new Set(["ArrowUp", "KeyW"]);
const BRAKE = new Set(["ArrowDown", "KeyS"]);
const DRIFT = new Set(["Space", "ShiftLeft", "ShiftRight"]);
const HORN = new Set(["KeyH", "KeyJ", "Enter"]);
const NITRO_KEYS = new Set(["KeyN", "KeyE", "ControlLeft", "ControlRight"]);

/**
 * Keyboard controls. Arrow keys or WASD drive, Space or Shift drifts,
 * H hoots (beat gates), N or E fires nitro, Esc or P pauses, M mutes.
 */
export function useKeyboardControls(rt: NganyaRuntime | null, handlers: { onPause: () => void; onMute: () => void }) {
  const { onPause, onMute } = handlers;
  useEffect(() => {
    if (!rt) return;
    const held = new Set<string>();
    const apply = () => {
      const has = (s: Set<string>) => [...s].some((k) => held.has(k));
      rt.input.steer = (has(RIGHT) ? 1 : 0) - (has(LEFT) ? 1 : 0);
      rt.input.throttle = has(GAS) ? 1 : 0;
      rt.input.brake = has(BRAKE) ? 1 : 0;
      rt.input.handbrake = has(DRIFT);
    };
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, select, textarea, [role=dialog]")) return;
      const c = e.code;
      if (c === "Escape" || c === "KeyP") {
        e.preventDefault();
        onPause();
        return;
      }
      if (c === "KeyM" && !e.repeat) onMute();
      if (HORN.has(c)) {
        e.preventDefault();
        if (!e.repeat) honk(rt, performance.now());
        return;
      }
      if (NITRO_KEYS.has(c)) {
        e.preventDefault();
        if (!e.repeat) rt.fireNitro();
        return;
      }
      if ([LEFT, RIGHT, GAS, BRAKE, DRIFT].some((s) => s.has(c))) {
        e.preventDefault();
        held.add(c);
        apply();
      }
    };
    const up = (e: KeyboardEvent) => {
      held.delete(e.code);
      apply();
    };
    const clear = () => {
      held.clear();
      apply();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      clear();
    };
  }, [rt, onPause, onMute]);
}
