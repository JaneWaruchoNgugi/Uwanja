"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { GAMES } from "@/games/engine/catalog";
import { GameCard } from "@/components/games/GameCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useGameStats } from "@/features/multiplayer/useGameStats";

const GENRES = Array.from(new Set(GAMES.flatMap((g) => g.genres))).sort();

export function DiscoverView() {
  const [q, setQ] = useState("");
  const [genre, setGenre] = useState<string | null>(null);
  const players = useGameStats();
  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return GAMES.filter((g) => (!genre || g.genres.includes(genre)) && (!needle || `${g.title} ${g.tagline} ${g.description} ${g.genres.join(" ")}`.toLowerCase().includes(needle)));
  }, [q, genre]);

  return (
    <div className="space-y-6">
      <div className="relative max-w-md">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search games, places, genres" className="pl-9" aria-label="Search games" />
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by genre">
        <Button size="sm" variant={genre === null ? "default" : "outline"} aria-pressed={genre === null} onClick={() => setGenre(null)}>All</Button>
        {GENRES.map((g) => (
          <Button key={g} size="sm" variant={genre === g ? "default" : "outline"} aria-pressed={genre === g} onClick={() => setGenre(genre === g ? null : g)}>
            {g}
          </Button>
        ))}
      </div>
      {results.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((g) => <GameCard key={g.id} game={g} players={players?.[g.id]} />)}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-line p-10 text-center">
          <p className="font-semibold">No games match “{q}”.</p>
          <Button variant="link" onClick={() => { setQ(""); setGenre(null); }}>Clear filters</Button>
        </div>
      )}
    </div>
  );
}
