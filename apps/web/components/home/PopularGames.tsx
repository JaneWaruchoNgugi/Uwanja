"use client";

import type { GameManifest } from "@uwanja/game-sdk";
import { GameCard } from "@/components/games/GameCard";
import { useGameStats } from "@/features/multiplayer/useGameStats";

/** Desktop: all three games. Mobile: two cards (the third appears under "Other Games"). */
export function PopularGames({ games }: { games: GameManifest[] }) {
  const players = useGameStats();
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
      {games.map((g, i) => (
        <GameCard key={g.id} game={g} players={players?.[g.id]} priority={i === 0} className={i >= 2 ? "hidden md:flex" : undefined} />
      ))}
    </div>
  );
}
