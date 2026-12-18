import { SiteHeader } from "@/components/navigation/SiteHeader";
import { MobileTabBar } from "@/components/navigation/MobileTabBar";
import { FirebaseNotice } from "@/components/layout/FirebaseNotice";

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <FirebaseNotice />
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-28 sm:px-6 lg:pb-16">
        {children}
      </main>
      <MobileTabBar />
    </div>
  );
}
