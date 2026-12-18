"use client";

import { useEffect, useState } from "react";

/** Live player counts per game (from Realtime Database presence via /api/games/stats). */
export function useGameStats() {
  const [players, setPlayers] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/games/stats", { cache: "no-store" })
        .then((r) => r.json() as Promise<{ players: Record<string, number>; live: boolean }>)
        .then((d) => alive && setPlayers(d.live ? d.players : null))
        .catch(() => alive && setPlayers(null));
    void load();
    const id = window.setInterval(load, 30_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  return players;
}
