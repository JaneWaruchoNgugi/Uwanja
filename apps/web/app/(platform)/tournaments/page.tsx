import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { PageTitle } from "@/components/layout/PageTitle";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Tournaments" };

const RULES = [
  "Free to enter. There are no entry fees and no cash prizes.",
  "Every run is verified on the server, the same way as today's leaderboards.",
  "Rewards are Shillings, liveries and profile badges, never real money.",
];

export default function TournamentsPage() {
  return (
    <>
      <PageTitle title="Tournaments" description="Scheduled Nganya Rush events with their own brackets are on the way. Until they open, the daily, weekly and monthly leaderboards are where to compete." />
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="panel relative isolate overflow-hidden rounded-2xl">
          <Trophy aria-hidden className="absolute -right-6 -bottom-8 -z-10 size-56 text-gold/15 sm:size-72" strokeWidth={1.25} />
          <div className="max-w-md p-6 sm:p-8">
            <p className="font-display text-lg font-bold text-gold">Not open yet</p>
            <h2 className="mt-1 font-display text-4xl leading-none font-bold">Race the leaderboard today</h2>
            <p className="mt-3 text-ink-muted">Every verified Nganya Rush run already counts towards the Today, This Week and This Month boards.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/play/nganya-rush">Play Nganya Rush</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/leaderboard">See leaderboards</Link>
              </Button>
            </div>
          </div>
        </div>
        <section aria-labelledby="t-rules" className="panel rounded-2xl p-6 sm:p-8">
          <h2 id="t-rules" className="flex items-center gap-2 font-display text-2xl font-bold">
            <Trophy className="size-6 text-gold" /> How tournaments will work
          </h2>
          <ul className="mt-4 space-y-3 text-ink-muted">
            {RULES.map((r) => (
              <li key={r} className="border-l-2 border-volt/60 pl-3">{r}</li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
