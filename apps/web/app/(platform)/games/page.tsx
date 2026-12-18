import type { Metadata } from "next";
import { GAMES } from "@/games/engine/catalog";
import { GameLibrary } from "@/components/games/GameLibrary";
import { PageTitle } from "@/components/layout/PageTitle";

export const metadata: Metadata = { title: "Games" };

export default function GamesPage() {
  return (
    <>
      <PageTitle title="Games" description="Every Uwanja original shares your account, wallet and garage." />
      <GameLibrary games={GAMES} />
    </>
  );
}
