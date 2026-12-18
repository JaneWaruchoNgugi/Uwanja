import type { Metadata } from "next";
import { PageTitle } from "@/components/layout/PageTitle";
import { LeaderboardView } from "./LeaderboardView";

export const metadata: Metadata = { title: "Leaderboards" };

export default function LeaderboardPage() {
  return (
    <>
      <PageTitle title="Leaderboards" description="Best verified score per player." />
      <LeaderboardView />
    </>
  );
}
