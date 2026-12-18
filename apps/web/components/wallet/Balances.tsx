"use client";

import { formatNumber } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export function ShillingIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cn("size-4", className)} aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="#3dff8f" />
      <text x="10" y="14" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0a0f1a" fontFamily="system-ui">
        Sh
      </text>
    </svg>
  );
}

export function GemIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cn("size-4", className)} aria-hidden="true">
      <path d="M10 1.5 18 7l-8 11.5L2 7z" fill="#f2b33d" />
      <path d="M10 1.5 13 7l-3 11.5L7 7z" fill="#ffd98a" opacity=".7" />
      <path d="M2 7h16" stroke="#8a5a00" strokeWidth=".8" />
    </svg>
  );
}

export function BalancePill({ kind, value, className }: { kind: "shillings" | "kiboGems"; value: number | null; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full border border-line bg-asphalt px-2.5 py-1 text-sm font-semibold tabular-nums", className)}
      aria-label={kind === "shillings" ? "Shillings balance" : "Kibo Gems balance"}
      data-testid={kind === "shillings" ? "balance-shillings" : "balance-gems"}
    >
      {kind === "shillings" ? <ShillingIcon /> : <GemIcon />}
      {value === null ? "—" : formatNumber(value)}
    </span>
  );
}
