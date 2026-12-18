import Image from "next/image";
import Link from "next/link";
import type { GameManifest } from "@uwanja/game-sdk";
import { NotifyButton } from "@/components/games/NotifyButton";

/** Mobile "Other Games" row (Lamu), as in the mobile mockup. */
export function OtherGameRow({ game }: { game: GameManifest }) {
  return (
    <article className="panel relative grid grid-cols-[1fr_1.1fr] overflow-hidden border-[#2a3a55]" data-testid={`game-row-${game.id}`}>
      <Link href={`/games/${game.id}`} className="relative min-h-36" aria-label={`${game.title} details`}>
        <Image src={game.thumbnail} alt={`${game.title} artwork`} fill sizes="50vw" className="object-cover" />
      </Link>
      <div className="flex flex-col gap-1.5 p-3 pt-9">
        <span className="absolute top-2 right-2 rounded-full bg-[#0b1b2a]/90 px-2.5 py-0.5 font-display text-xs font-bold">Coming Soon</span>
        <h3 className="font-display text-xl leading-tight font-bold">{game.title}</h3>
        <p className="text-xs text-ink-muted">{game.summary}</p>
        <NotifyButton gameId={game.id} title={game.title} size="sm" className="mt-auto self-start" />
      </div>
    </article>
  );
}
