import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center" data-testid="not-found">
      <h1 className="font-display text-5xl font-bold">Wrong stage</h1>
      <p className="max-w-sm text-ink-muted">This page doesn&apos;t exist, or the game isn&apos;t open yet. The matatu went the other way.</p>
      <Button asChild size="lg">
        <Link href="/">Back to Uwanja</Link>
      </Button>
    </main>
  );
}
