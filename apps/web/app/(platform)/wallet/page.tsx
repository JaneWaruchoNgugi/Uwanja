import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthGate } from "@/components/layout/AuthGate";
import { PageTitle } from "@/components/layout/PageTitle";
import { WalletView } from "./WalletView";

export const metadata: Metadata = { title: "Wallet" };

export default function WalletPage() {
  return (
    <>
      <PageTitle title="Wallet" description="Your balances update live. Every credit and debit is recorded in your history." />
      <AuthGate>
        <Suspense>
          <WalletView />
        </Suspense>
      </AuthGate>
    </>
  );
}
