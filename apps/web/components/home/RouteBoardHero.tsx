"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Play } from "lucide-react";
import type { GameManifest } from "@uwanja/game-sdk";
import { Button } from "@/components/ui/button";

const BOARD = ["UHURU HWY", "MOMBASA RD", "KENCOM", "CBD"];

/**
 * The homepage's single bold moment: a matatu route board that rolls through
 * the route once on load, over real in-engine artwork of the featured game.
 */
export function RouteBoardHero({ game }: { game: GameManifest }) {
  const reduce = useReducedMotion();
  return (
    <section className="relative isolate overflow-hidden rounded-2xl border border-line" aria-labelledby="hero-title">
      <Image src={game.heroImage} alt="" fill priority sizes="(min-width: 1280px) 1280px, 100vw" className="-z-10 object-cover object-[60%_50%]" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(10_15_26/0.95)_0%,rgb(10_15_26/0.75)_38%,rgb(10_15_26/0.05)_75%)]" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-1/3 bg-gradient-to-t from-night/90 to-transparent" />

      <div className="flex min-h-[420px] flex-col justify-end gap-6 p-6 sm:min-h-[520px] sm:p-10">
        <div className="route-board w-fit max-w-full overflow-hidden rounded-md px-4 py-2.5" aria-hidden="true">
          <div className="flex h-7 items-center gap-3 overflow-hidden font-display text-2xl font-extrabold tracking-[0.12em] uppercase sm:text-3xl">
            <span className="led-text">23</span>
            <span className="relative h-7 overflow-hidden">
              <motion.span
                className="led-text flex flex-col"
                initial={reduce ? false : { y: 0 }}
                animate={reduce ? undefined : { y: `-${(BOARD.length - 1) * 1.75}rem` }}
                transition={{ duration: 2.4, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
              >
                {BOARD.map((stop) => (
                  <span key={stop} className="block h-7 leading-7 whitespace-nowrap">
                    {stop}
                  </span>
                ))}
              </motion.span>
            </span>
          </div>
        </div>

        <div className="max-w-xl">
          <h1 id="hero-title" className="font-display text-6xl leading-[0.88] font-black uppercase sm:text-8xl">
            {game.title}
          </h1>
          <p className="mt-4 max-w-md text-base text-ink/85 sm:text-lg">{game.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button asChild size="xl">
            <Link href={`/play/${game.id}`} data-testid="hero-play">
              <Play className="fill-current" /> Play now
            </Link>
          </Button>
          <Button asChild size="xl" variant="outline" className="border-ink/25 bg-night/40 backdrop-blur">
            <Link href={`/games/${game.id}`}>How it plays</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
