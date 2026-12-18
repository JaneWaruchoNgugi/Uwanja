import type { Metadata } from "next";
import { AuthGate } from "@/components/layout/AuthGate";
import { PageTitle } from "@/components/layout/PageTitle";
import { ProfileView } from "./ProfileView";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <>
      <PageTitle title="Profile" />
      <AuthGate>
        <ProfileView />
      </AuthGate>
    </>
  );
}
