"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/AuthProvider";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Client-side route protection. Firebase Auth state lives in the browser, so
 * protected pages redirect here; the data itself is protected by security
 * rules and server-side token checks, not by this component.
 */
export function AuthGate({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "signed-out") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);

  if (status === "ready") return <>{children}</>;
  if (status === "unconfigured" || status === "error") return null;
  return (
    fallback ?? (
      <div className="space-y-4" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  );
}
