"use client";

import { useMemo, useState } from "react";
import type { GameManifest } from "@uwanja/game-sdk";
import { GameCard } from "./GameCard";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGameStats } from "@/features/multiplayer/useGameStats";

type Sort = "trending" | "new" | "playable";

/** Game grid with real sort orders: live players, release date, or playable-only. */
export function GameLibrary({ games, showTabs = true }: { games: GameManifest[]; showTabs?: boolean }) {
  const players = useGameStats();
  const [sort, setSort] = useState<Sort>("trending");
  const sorted = useMemo(() => {
    const list = sort === "playable" ? games.filter((g) => g.status === "available") : [...games];
    if (sort === "trending") {
      list.sort((a, b) => (players?.[b.id] ?? 0) - (players?.[a.id] ?? 0) || Number(b.status === "available") - Number(a.status === "available"));
    } else if (sort === "new") {
      list.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
    }
    return list;
  }, [games, sort, players]);

  return (
    <div>
      {showTabs && (
        <Tabs value={sort} onValueChange={(v) => setSort(v as Sort)} className="mb-5">
          <TabsList aria-label="Sort games">
            <TabsTrigger value="trending">Trending</TabsTrigger>
            <TabsTrigger value="new">Newest first</TabsTrigger>
            <TabsTrigger value="playable">Playable now</TabsTrigger>
          </TabsList>
        </Tabs>
      )}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((g, i) => (
          <GameCard key={g.id} game={g} players={players?.[g.id]} priority={i === 0} />
        ))}
      </div>
    </div>
  );
}
