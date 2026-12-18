import type { Metadata } from "next";
import { PageTitle } from "@/components/layout/PageTitle";

export const metadata: Metadata = { title: "Creator Hub" };

const SNIPPET = `import type { UwanjaGame, GameContext, GameSessionReporter } from "@uwanja/game-sdk";

export function createMyGame(ctx: GameContext, report: GameSessionReporter): UwanjaGame {
  return {
    ...manifest,               // id, title, genres, artwork, status
    async load() { /* fetch assets, build scene */ },
    start()  { /* begin loop; report.record({ t, type: "coin", id }) */ },
    pause()  {},
    resume() {},
    dispose() { /* free GPU memory */ },
  };
}`;

const STAGES = [
  { title: "Shared Game SDK", body: "Every Uwanja game, including our own, implements one interface. Games get the player's identity, equipped items and a server-issued session. They never touch the wallet.", state: "Live" },
  { title: "Server-verified scoring", body: "Games report gameplay events, and each game ships a validator that the server runs to recompute the score. That's how rewards stay fair.", state: "Live" },
  { title: "Creator accounts", body: "Verified creator profiles with their own publishing workspace and analytics.", state: "Planned" },
  { title: "Publishing & review", body: "Submit a game bundle, pass automated checks and moderation, and go live in Discover.", state: "Planned" },
  { title: "Asset marketplace", body: "Sell liveries, props and avatar items for Kibo Gems with revenue share.", state: "Planned" },
];

export default function CreatorPage() {
  return (
    <>
      <PageTitle title="Creator Hub" description="Uwanja is being built so Kenyan developers can publish their own games on the same accounts, wallet and leaderboards. Here's what exists today and what comes next." />
      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
        <section aria-labelledby="sdk-title">
          <h2 id="sdk-title" className="mb-3 font-display text-3xl font-black uppercase">The game contract</h2>
          <pre className="overflow-x-auto rounded-xl border border-line bg-[#070a12] p-5 text-[13px] leading-relaxed text-ink/90"><code>{SNIPPET}</code></pre>
          <p className="mt-3 text-sm text-ink-muted">
            Read the full guide in{" "}
            <a className="text-volt underline underline-offset-2" href="https://github.com/JaneWaruchoNgugi/Uwanja/blob/main/docs/GAME_ENGINE.md" target="_blank" rel="noreferrer">
              docs/GAME_ENGINE.md
            </a>
            .
          </p>
        </section>
        <section aria-labelledby="road-title">
          <h2 id="road-title" className="mb-3 font-display text-3xl font-black uppercase">Roadmap</h2>
          <ol className="space-y-3">
            {STAGES.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[2rem_1fr] gap-3 rounded-xl border border-line bg-asphalt p-4">
                <span className="font-display text-2xl font-black text-ink-faint">{i + 1}</span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{s.title}</h3>
                    <span className={s.state === "Live" ? "text-xs font-semibold text-volt" : "text-xs text-ink-faint"}>{s.state}</span>
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
