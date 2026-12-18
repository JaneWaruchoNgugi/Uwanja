import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { getGame } from "@/games/engine/catalog";
import { isPlayable, playableGames } from "@/games/engine/GameRegistry";
import { PlayClient } from "./PlayClient";

export function generateStaticParams() {
  return playableGames().map((g) => ({ gameId: g.id }));
}

export const viewport: Viewport = { themeColor: "#04100f", width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover" };

export async function generateMetadata({ params }: { params: Promise<{ gameId: string }> }): Promise<Metadata> {
  const game = getGame((await params).gameId);
  return { title: game ? `Play ${game.title}` : "Play" };
}

type Params = Promise<{ gameId: string }>;

/** The URL-specific part reads params inside Suspense so the shell stays shareable. */
export default function PlayPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-night" aria-busy="true" />}>
      <Play params={params} />
    </Suspense>
  );
}

async function Play({ params }: { params: Params }) {
  const { gameId } = await params;
  if (!isPlayable(gameId)) notFound();
  return <PlayClient gameId={gameId} />;
}
