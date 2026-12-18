"use client";

import { createContext, useContext } from "react";
import type { NganyaRuntime } from "./runtime";

export const RuntimeContext = createContext<NganyaRuntime | null>(null);

export function useRuntime(): NganyaRuntime {
  const rt = useContext(RuntimeContext);
  if (!rt) throw new Error("Nganya Rush components must be inside <RuntimeContext>");
  return rt;
}
