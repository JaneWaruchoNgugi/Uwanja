import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/features/auth/AuthForms";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="font-display text-4xl font-black uppercase">Create your account</h1>
      <p className="mt-2 mb-8 text-ink-muted">You start with 250 Shillings and the Gengetone Glow matatu.</p>
      <Suspense>
        <RegisterForm />
      </Suspense>
    </>
  );
}
