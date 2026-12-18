import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/features/auth/AuthForms";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="font-display text-4xl font-black uppercase">Sign in</h1>
      <p className="mt-2 mb-8 text-ink-muted">Pick up where you left off: your garage, wallet and ranks.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
