"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bell, BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useWaitlist } from "@/features/games/useWaitlist";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

export function NotifyButton({ gameId, title, className, size = "default" }: { gameId: string; title: string; className?: string; size?: "default" | "sm" | "lg" }) {
  const { joined, toggle, signedIn } = useWaitlist(gameId);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant={joined ? "outline" : "violet"}
      size={size}
      className={cn(joined && "border-violet text-violet-bright", className)}
      aria-pressed={Boolean(joined)}
      disabled={busy || joined === null}
      data-testid={`notify-${gameId}`}
      onClick={async () => {
        if (!signedIn) return router.push(`/login?next=${encodeURIComponent(`/games/${gameId}`)}`);
        setBusy(true);
        try {
          await toggle();
          toast.success(joined ? `You won't get launch alerts for ${title}.` : `We'll tell you when ${title} launches.`);
        } catch {
          toast.error("Couldn't update your alert. Try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Loader2 className="animate-spin" /> : joined ? <BellRing /> : null}
      {joined ? "You'll be notified" : "Notify Me"}
      {!busy && !joined && <Bell />}
    </Button>
  );
}
