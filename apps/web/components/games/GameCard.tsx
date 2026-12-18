import Image from "next/image";
import Link from "next/link";
import { Play, Users } from "lucide-react";
import type { GameManifest } from "@uwanja/game-sdk";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function GameStatusBadge({ game, players }: { game: GameManifest; players?: number | null }) {
  if (game.status === "coming-soon") return <Badge variant="gold">Coming {new Date(game.releaseDate).getFullYear()}</Badge>;
  if (players && players > 0)
    return (
      <Badge variant="signal">
        <span className="size-1.5 animate-pulse rounded-full bg-signal motion-reduce:animate-none" /> {players} playing
      </Badge>
    );
  return <Badge variant="volt">Playable now</Badge>;
}

export function GameCard({ game, players, priority = false }: { game: GameManifest; players?: number | null; priority?: boolean }) {
  const playable = game.status === "available";
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-asphalt" data-testid={`game-card-${game.id}`}>
      <Link href={`/games/${game.id}`} className="relative block aspect-[16/10] overflow-hidden" aria-label={`${game.title} details`}>
        <Image
          src={game.thumbnail}
          alt={`${game.title} artwork`}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 ease-out-quint group-hover:scale-[1.03] motion-reduce:transition-none"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-asphalt to-transparent" />
        <div className="absolute top-3 left-3">
          <GameStatusBadge game={game} players={players} />
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4 pt-1">
        <div>
          <p className="text-xs font-semibold" style={{ color: game.accent }}>
            {game.tagline}
          </p>
          <h3 className="font-display text-3xl leading-none font-black uppercase">{game.title}</h3>
        </div>
        <p className="line-clamp-2 text-sm text-ink-muted">{game.description}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-1">
          <p className="flex items-center gap-1.5 text-xs text-ink-faint">
            {game.category}
            {game.maxPlayers > 1 && (
              <>
                <Users className="ml-1 size-3.5" aria-hidden="true" /> up to {game.maxPlayers}
              </>
            )}
          </p>
          {playable ? (
            <Button asChild size="sm">
              <Link href={`/play/${game.id}`} data-testid={`play-${game.id}`}>
                <Play className="fill-current" /> Play
              </Link>
            </Button>
          ) : (
            <Button asChild size="sm" variant="outline">
              <Link href={`/games/${game.id}`}>Preview</Link>
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
