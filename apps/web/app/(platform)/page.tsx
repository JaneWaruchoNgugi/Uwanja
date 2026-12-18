import { GAMES, getGame } from "@/games/engine/catalog";
import { RouteBoardHero } from "@/components/home/RouteBoardHero";
import { PlayerDashboard } from "@/components/home/PlayerDashboard";
import { GameLibrary } from "@/components/games/GameLibrary";

export default function HomePage() {
  const featured = getGame("nganya-rush")!;
  return (
    <div className="space-y-12">
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <RouteBoardHero game={featured} />
        <PlayerDashboard />
      </div>
      <section aria-labelledby="library-title">
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 id="library-title" className="font-display text-4xl font-black uppercase">
            Games on Uwanja
          </h2>
        </div>
        <GameLibrary games={GAMES} />
      </section>
    </div>
  );
}
