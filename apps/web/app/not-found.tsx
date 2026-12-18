import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="route-board rounded-md px-5 py-3"><span className="led-text font-display text-3xl font-extrabold tracking-[0.12em] uppercase">404 · Wrong stage</span></div>
      <p className="text-ink-muted">This page doesn&apos;t exist. The matatu went the other way.</p>
      <Button asChild><Link href="/">Back to Uwanja</Link></Button>
    </main>
  );
}
