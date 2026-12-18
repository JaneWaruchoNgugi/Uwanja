"use client";

import { laneX, NGANYA } from "@uwanja/game-sdk";
import type { NganyaRuntime } from "../runtime";
import { cn } from "@/lib/utils/cn";

const AHEAD = 260;
const BEHIND = 90;
const ROAD_W = NGANYA.laneCount * NGANYA.laneWidth;

/**
 * Round minimap of the road around the matatu: stages (blue), beat gates
 * (purple), drift zones (orange), coins (gold) and the finish. Redrawn from
 * the HUD snapshot, so it costs nothing per frame.
 */
export function Minimap({ rt, distance, className }: { rt: NganyaRuntime; distance: number; className?: string }) {
  const { layout, car } = rt;
  // Map track distance to SVG y (100 = player area near the bottom, 0 = ahead).
  const y = (d: number) => 100 - ((d - distance + BEHIND) / (AHEAD + BEHIND)) * 100;
  const x = (m: number) => 50 + (m / ROAD_W) * 30;
  const near = (d: number) => d > distance - BEHIND && d < distance + AHEAD;
  const playerY = y(distance);

  return (
    <div className={cn("relative overflow-hidden rounded-full bg-[#120a24]/75 ring-2 ring-white/25 backdrop-blur-sm", className)} aria-label="Minimap" data-testid="hud-minimap">
      <svg viewBox="0 0 100 100" className="size-full">
        {/* City blocks either side. */}
        <rect x="0" y="0" width="30" height="100" fill="#2a1f3d" />
        <rect x="70" y="0" width="30" height="100" fill="#2a1f3d" />
        <rect x="35" y="0" width="30" height="100" fill="#3b3550" />
        <line x1="50" x2="50" y1="0" y2="100" stroke="#ffffff55" strokeWidth="0.8" strokeDasharray="3 3" />
        {layout.driftZones.filter((z) => near(z.start) || near(z.end)).map((z) => (
          <rect key={z.id} x="35" width="30" y={y(z.end)} height={y(z.start) - y(z.end)} fill="#ff8a1f55" />
        ))}
        {layout.coins.filter((c) => near(c.d) && !rt.run.collected.has(c.id)).map((c) => (
          <circle key={c.id} cx={x(laneX(c.lane))} cy={y(c.d)} r="1.3" fill="#ffc928" />
        ))}
        {layout.stops.filter((s) => near(s.d)).map((s) => (
          <g key={s.id}>
            <rect x="35" width="7.5" y={y(s.d + s.length / 2)} height={(s.length / (AHEAD + BEHIND)) * 100} fill="#ffc92855" />
            <circle cx="30" cy={y(s.d)} r="4" fill="#1f6fff" stroke="#bfe3ff" strokeWidth="1" />
          </g>
        ))}
        {layout.checkpoints.filter((c) => near(c.d)).map((c) => (
          <rect key={c.id} x="33" width="34" y={y(c.d) - 1} height="2" rx="1" fill={rt.run.gates.get(c.id)?.passed ? "#3ee63a" : "#b46bff"} />
        ))}
        {near(layout.length) && <rect x="35" width="30" y={y(layout.length) - 1.5} height="3" fill="url(#mm-chq)" />}
        <defs>
          <pattern id="mm-chq" width="3" height="3" patternUnits="userSpaceOnUse">
            <rect width="3" height="3" fill="#fff" />
            <rect width="1.5" height="1.5" fill="#111" />
            <rect x="1.5" y="1.5" width="1.5" height="1.5" fill="#111" />
          </pattern>
        </defs>
        {/* The player. */}
        <g transform={`translate(${x(car.x)} ${playerY}) rotate(${(-car.heading * 180) / Math.PI})`}>
          <path d="M0 -6 L4.5 4 L0 2 L-4.5 4 Z" fill="#ff3b4e" stroke="#fff" strokeWidth="1" strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  );
}
