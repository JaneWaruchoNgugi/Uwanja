"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, ChevronLeft, ChevronRight, Play } from "lucide-react";
import type { GameManifest } from "@uwanja/game-sdk";
import { Button } from "@/components/ui/button";
import { NotifyButton } from "@/components/games/NotifyButton";

/**
 * Featured-games carousel. Slide one uses the Nganya Rush key art (title is
 * part of the artwork); other slides set their title in type over card art.
 */
export function HeroCarousel({ games }: { games: GameManifest[] }) {
  const [index, setIndex] = useState(0);
  const reduce = useReducedMotion();
  const paused = useRef(false);
  const go = useCallback((d: number) => setIndex((i) => (i + d + games.length) % games.length), [games.length]);

  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => !paused.current && go(1), 8000);
    return () => window.clearInterval(id);
  }, [go, reduce]);

  const game = games[index]!;
  const isKeyArt = game.id === "nganya-rush";

  return (
    <section
      className="panel relative isolate h-full overflow-hidden rounded-2xl"
      aria-roledescription="carousel"
      aria-label="Featured games"
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      onFocus={() => (paused.current = true)}
      onBlur={() => (paused.current = false)}
    >
      <div className="relative aspect-[853/500] sm:aspect-auto sm:h-full sm:min-h-[min(34vw,440px)]">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={game.id}
            className="absolute inset-0 -z-10"
            initial={reduce ? false : { opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            {isKeyArt ? (
              <>
                <Image src="/images/games/nganya-rush-hero-mobile.webp" alt="Nganya Rush: Nairobi Drift key art" fill priority sizes="100vw" className="object-cover object-left sm:hidden" />
                <Image src={game.heroImage} alt="Nganya Rush: Nairobi Drift key art" fill priority sizes="(min-width: 1024px) 75vw, 100vw" className="hidden object-cover object-left sm:block" />
              </>
            ) : (
              <Image src={game.heroImage} alt={`${game.title} artwork`} fill sizes="(min-width: 1024px) 75vw, 100vw" className="object-cover" />
            )}
            {!isKeyArt && <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(4_16_15/0.75)_0%,rgb(4_16_15/0.25)_45%,transparent_70%)]" />}
            <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#04100f]/80 to-transparent" />
          </motion.div>
        </AnimatePresence>

        <div className="absolute inset-0 flex flex-col justify-end gap-3 p-4 sm:p-8 sm:pl-10" aria-live="polite">
          {!isKeyArt && (
            <div className="max-w-md">
              <p className="font-display text-sm font-bold text-gold sm:text-base">Coming soon</p>
              <h2 className="font-display text-3xl leading-none font-extrabold italic drop-shadow-[0_2px_8px_rgb(0_0_0/0.6)] sm:text-6xl">{game.title}</h2>
            </div>
          )}
          <p className="max-w-sm font-display text-lg leading-tight font-bold drop-shadow-[0_2px_6px_rgb(0_0_0/0.8)] sm:text-2xl">{game.tagline}</p>
          <div className="flex flex-wrap items-center gap-3">
            {game.status === "available" ? (
              <>
                <Button asChild size="lg" className="h-12 px-6 text-2xl sm:h-14 sm:px-8">
                  <Link href={`/play/${game.id}`} data-testid="hero-play">
                    <Play className="size-6! fill-current" /> Play Now
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="hidden h-12 border-ink/70 bg-black/30 text-lg backdrop-blur sm:inline-flex sm:h-14">
                  <Link href={`/games/${game.id}`}>
                    View Details <ArrowRight />
                  </Link>
                </Button>
              </>
            ) : (
              <>
                <NotifyButton gameId={game.id} title={game.title} size="lg" />
                <Button asChild size="lg" variant="outline" className="hidden border-ink/70 bg-black/30 backdrop-blur sm:inline-flex">
                  <Link href={`/games/${game.id}`}>
                    View Details <ArrowRight />
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>

        <button onClick={() => go(-1)} aria-label="Previous game" className="absolute top-1/2 left-3 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/75 sm:flex">
          <ChevronLeft className="size-6" />
        </button>
        <button onClick={() => go(1)} aria-label="Next game" className="absolute top-1/2 right-3 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/75 sm:flex">
          <ChevronRight className="size-6" />
        </button>
        <div className="absolute right-4 bottom-4 flex gap-2 sm:right-auto sm:bottom-4 sm:left-1/2 sm:-translate-x-1/2" role="tablist" aria-label="Choose slide">
          {games.map((g, i) => (
            <button
              key={g.id}
              role="tab"
              aria-selected={i === index}
              aria-label={g.title}
              onClick={() => setIndex(i)}
              className={`h-2.5 rounded-full transition-all ${i === index ? "w-8 bg-volt" : "w-2.5 bg-white/60 hover:bg-white"}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
