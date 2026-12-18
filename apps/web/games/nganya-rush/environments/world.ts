"use client";

import { createContext, useContext } from "react";
import type { QualitySettings } from "@/games/engine/PerformanceManager";

/**
 * What the shared Nairobi scenery needs to know: how long the road is, the
 * seed for its trees and billboards, and the quality preset. Nganya Rush and
 * Hatari both provide it, so the highway, city and skyline are reused as-is.
 */
export interface WorldInfo {
  length: number;
  seed: number;
  quality: QualitySettings;
}

export const WorldContext = createContext<WorldInfo | null>(null);

export function useWorld(): WorldInfo {
  const w = useContext(WorldContext);
  if (!w) throw new Error("Scenery components must be inside <WorldContext>");
  return w;
}
