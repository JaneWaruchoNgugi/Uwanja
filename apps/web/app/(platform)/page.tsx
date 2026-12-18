import Link from "next/link";
import { ArrowRight, Gamepad2, Palmtree } from "lucide-react";
import { GAMES, getGame } from "@/games/engine/catalog";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { WalletPanel, WalletStrip } from "@/components/home/WalletPanel";
import { TopPlayers } from "@/components/home/TopPlayers";
import { CreatorBanner } from "@/components/home/CreatorBanner";
import { OtherGameRow } from "@/components/home/OtherGameRow";
import { PopularGames } from "@/components/home/PopularGames";

export default function HomePage() {
  const lamu = getGame("lamu-traders")!;
  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-[1fr_300px] 2xl:grid-cols-[1fr_330px]">
        <HeroCarousel games={GAMES} />
        <div className="hidden xl:block">
          <WalletPanel />
        </div>
      </div>
      <div className="xl:hidden">
        <WalletStrip />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_300px] 2xl:grid-cols-[1fr_330px]">
        <section aria-labelledby="popular-title">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="popular-title" className="flex items-center gap-3 font-display text-3xl font-bold">
              <Gamepad2 className="size-9 text-volt" /> Popular Games
            </h2>
            <Link href="/games" className="font-display text-lg font-bold text-volt hover:underline">
              See All <ArrowRight className="inline size-5" />
            </Link>
          </div>
          <PopularGames games={GAMES} />
        </section>
        <div className="hidden xl:block">
          <TopPlayers />
        </div>
      </div>

      <section aria-labelledby="other-title" className="md:hidden">
        <h2 id="other-title" className="mb-3 flex items-center gap-3 font-display text-3xl font-bold">
          <Palmtree className="size-8 text-sky" /> Other Games
        </h2>
        <OtherGameRow game={lamu} />
      </section>

      <div className="xl:hidden">
        <TopPlayers />
      </div>

      <CreatorBanner />
    </div>
  );
}
