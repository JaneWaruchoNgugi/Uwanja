import type { AvatarConfig } from "@uwanja/shared-types";
import { cn } from "@/lib/utils/cn";

/** Flat avatar badge drawn from the player's avatar config (same data as the 3D avatar). */
export function PlayerAvatar({ avatar, name, className }: { avatar?: AvatarConfig | null; name: string; className?: string }) {
  const a = avatar ?? { skinTone: "#8d5524", outfitColor: "#3dff8f", accent: "#f2b33d", headwear: "cap", outfit: "track-jacket" };
  return (
    <span className={cn("relative inline-flex size-10 shrink-0 overflow-hidden rounded-full bg-raised ring-2 ring-line", className)} role="img" aria-label={`${name}'s avatar`}>
      <svg viewBox="0 0 40 40" className="size-full">
        <rect width="40" height="40" fill="#1b2433" />
        <path d="M6 40c1-9 7-13 14-13s13 4 14 13z" fill={a.outfitColor} />
        <path d="M17 27l3 5 3-5" fill={a.accent} />
        <circle cx="20" cy="17" r="7.5" fill={a.skinTone} />
        {a.headwear === "cap" && <path d="M12 15c0-5 3.5-8 8-8s8 3 8 8H12zm14 0h6v1.6h-8z" fill={a.accent} />}
        {a.headwear === "kofia" && <rect x="12.5" y="7" width="15" height="7" rx="1.5" fill={a.accent} />}
        {a.headwear === "beanie" && <path d="M12 15c0-5.5 3.5-8.5 8-8.5s8 3 8 8.5z" fill={a.accent} />}
      </svg>
    </span>
  );
}
