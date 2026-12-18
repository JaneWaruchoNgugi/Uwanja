import type { Metadata } from "next";
import { AuthGate } from "@/components/layout/AuthGate";
import { PageTitle } from "@/components/layout/PageTitle";
import { AvatarEditor } from "./AvatarEditor";

export const metadata: Metadata = { title: "Avatar" };

export default function AvatarPage() {
  return (
    <>
      <PageTitle title="Avatar" description="How other players see you on leaderboards and in shared games." />
      <AuthGate>
        <AvatarEditor />
      </AuthGate>
    </>
  );
}
