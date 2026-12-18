import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, Play, Users } from "lucide-react";
import { GAMES, getGame } from "@/games/engine/catalog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function generateStaticParams() {
  return GAMES.map((g) => ({ gameId: g.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ gameId: string }> }): Promise<Metadata> {
  const game = getGame((await params).gameId);
  return { title: game?.title ?? "Game", description: game?.description };
}

export default async function GamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const game = getGame((await params).gameId);
  if (!game) notFound();
  const playable = game.status === "available";

  return (
    <article className="space-y-10" data-testid={`game-page-${game.id}`}>
      <header className="relative isolate overflow-hidden rounded-2xl border border-line">
        <Image src={game.heroImage} alt={`${game.title} artwork`} fill priority sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-night via-night/50 to-transparent" />
        <div className="flex min-h-[380px] flex-col justify-end gap-4 p-6 sm:min-h-[460px] sm:p-10">
          <div className="flex flex-wrap gap-2">
            {playable ? <Badge variant="volt">Playable now</Badge> : <Badge variant="gold">Coming soon · {new Date(game.releaseDate).toLocaleDateString("en-KE", { month: "long", year: "numeric" })}</Badge>}
            {game.genres.map((g) => <Badge key={g} variant="outline" className="bg-night/50">{g}</Badge>)}
          </div>
          <div>
            <p className="font-semibold" style={{ color: game.accent }}>{game.tagline}</p>
            <h1 className="font-display text-6xl leading-[0.9] font-bold sm:text-8xl">{game.title}</h1>
          </div>
          <p className="max-w-2xl text-ink/85 sm:text-lg">{game.description}</p>
          <div className="flex flex-wrap items-center gap-4">
            {playable ? (
              <Button asChild size="xl"><Link href={`/play/${game.id}`}><Play className="fill-current" /> Play now</Link></Button>
            ) : (
              <p className="flex items-center gap-2 rounded-lg border border-gold/40 bg-night/70 px-4 py-3 text-sm text-gold"><CalendarClock className="size-4" /> In development. Not playable yet.</p>
            )}
            <span className="flex items-center gap-1.5 text-sm text-ink-muted"><Users className="size-4" /> {game.maxPlayers === 1 ? "1 player" : game.minPlayers === game.maxPlayers ? `${game.maxPlayers} players` : `${game.minPlayers}–${game.maxPlayers} players`} · {game.category}</span>
          </div>
        </div>
      </header>

      <section aria-labelledby="preview-title">
        <h2 id="preview-title" className="mb-4 font-display text-3xl font-bold">{playable ? "How it plays" : "What we're building"}</h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {game.previews.map((p) => (
            <li key={p.title} className="rounded-xl border border-line bg-asphalt p-5" style={{ boxShadow: `inset 3px 0 0 ${game.accent}` }}>
              <h3 className="font-display text-2xl font-bold uppercase">{p.title}</h3>
              <p className="mt-1 text-sm text-ink-muted">{p.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {game.controls && (
        <section aria-labelledby="controls-title">
          <h2 id="controls-title" className="mb-4 font-display text-3xl font-bold">Controls</h2>
          <dl className="grid max-w-2xl grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            {game.controls.map((c) => (
              <div key={c.action} className="contents">
                <dt className="font-semibold">{c.action}</dt>
                <dd className="text-ink-muted">{c.keys}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-ink-faint">On phones and tablets, on-screen pedals, steering, drift and horn buttons appear automatically.</p>
        </section>
      )}
    </article>
  );
}
