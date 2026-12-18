"use client";

import Image from "next/image";
import Link from "next/link";
import { Play, Users } from "lucide-react";
import type { GameManifest } from "@uwanja/game-sdk";
import { Button } from "@/components/ui/button";
import { NotifyButton } from "./NotifyButton";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";

export function GameStatusBadge({ game, players }: { game: GameManifest; players?: number | null }) {
  if (game.status === "coming-soon")
    return <span className="rounded-full bg-[#0b1b2a]/85 px-3 py-1 font-display text-sm font-bold text-ink backdrop-blur">Coming Soon</span>;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1a9a1a]/90 px-3 py-1 font-display text-sm font-bold text-white backdrop-blur">
      <Users className="size-4" aria-hidden="true" />
      {players && players > 0 ? `${formatNumber(players)} Playing` : "Play now"}
    </span>
  );
}

export function GenreChips({ genres }: { genres: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Genres">
      {genres.map((g) => (
        <li key={g} className="rounded-md bg-raised px-2 py-0.5 text-xs font-semibold text-ink/85">
          {g}
        </li>
      ))}
    </ul>
  );
}

export function GameCard({ game, players, priority = false, className }: { game: GameManifest; players?: number | null; priority?: boolean; className?: string }) {
  const playable = game.status === "available";
  return (
    <article
      className={cn("panel group @container relative flex flex-col overflow-hidden", playable ? "panel-glow" : "border-[#2a2f45]", className)}
      data-testid={`game-card-${game.id}`}
    >
      <Link href={`/games/${game.id}`} className="relative block aspect-[2/1] overflow-hidden" aria-label={`${game.title} details`}>
        <Image
          src={game.thumbnail}
          alt={`${game.title} artwork`}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 ease-out-quint group-hover:scale-[1.03] motion-reduce:transition-none"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0a1a1b] to-transparent" />
        <div className="absolute top-2.5 right-2.5">
          <GameStatusBadge game={game} players={players} />
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-3 pt-1 sm:gap-2 sm:p-4 sm:pt-1">
        <h3 className="font-display text-xl leading-tight font-bold sm:text-2xl">{game.title}</h3>
        <p className="text-xs leading-snug text-ink-muted sm:text-sm">{game.summary}</p>
        <div className="mt-auto flex flex-col gap-3 pt-2 @[360px]:flex-row @[360px]:items-end @[360px]:justify-between">
          <GenreChips genres={game.genres} />
          {playable ? (
            <Button asChild size="sm" className="h-10 w-full px-4 text-lg @[360px]:h-9 @[360px]:w-auto @[360px]:shrink-0 @[360px]:text-base">
              <Link href={`/play/${game.id}`} data-testid={`play-${game.id}`}>
                Play Now <Play className="fill-current" />
              </Link>
            </Button>
          ) : (
            <NotifyButton gameId={game.id} title={game.title} size="sm" className="h-10 w-full px-4 text-lg @[360px]:h-9 @[360px]:w-auto @[360px]:shrink-0 @[360px]:text-base" />
          )}
        </div>
      </div>
    </article>
  );
}
