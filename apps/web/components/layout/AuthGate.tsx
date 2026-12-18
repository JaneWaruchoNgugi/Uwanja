"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/AuthProvider";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

/**
 * Client-side route protection. Firebase Auth state lives in the browser, so
 * protected pages redirect here; the data itself is protected by security
 * rules and server-side token checks, not by this component.
 */
export function AuthGate({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const { status, error, retryBootstrap, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "signed-out") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);

  if (status === "ready") return <>{children}</>;

  if (status === "unconfigured") {
    return (
      <GateCard title="Sign-in isn't set up on this site yet" testId="gate-unconfigured">
        This deployment was built without its Firebase settings, so accounts, wallets and your garage can&apos;t load. The site owner needs to add the
        NEXT_PUBLIC_FIREBASE_* variables in Vercel and redeploy.
      </GateCard>
    );
  }

  if (status === "error") {
    return (
      <GateCard title="We couldn't load your account" testId="gate-error">
        <span className="block">{error ?? "Something went wrong while setting up your profile."}</span>
        <span className="mt-5 flex flex-wrap gap-3">
          <Button onClick={() => void retryBootstrap()}>Try again</Button>
          <Button variant="outline" onClick={() => void signOut()}>
            Sign out
          </Button>
        </span>
      </GateCard>
    );
  }

  return (
    fallback ?? (
      <div className="space-y-4" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  );
}

function GateCard({ title, children, testId }: { title: string; children: ReactNode; testId: string }) {
  return (
    <div className="panel max-w-xl rounded-2xl p-6" role="alert" data-testid={testId}>
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      <div className="mt-2 text-ink-muted">{children}</div>
      <Button asChild variant="link" className="mt-3 px-0">
        <Link href="/">Back to the lobby</Link>
      </Button>
    </div>
  );
}
