import { Sidebar } from "@/components/navigation/Sidebar";
import { TopBar } from "@/components/navigation/TopBar";
import { MobileTabBar } from "@/components/navigation/MobileTabBar";
import { FirebaseNotice } from "@/components/layout/FirebaseNotice";

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <FirebaseNotice />
        <main id="main" className="w-full max-w-[1800px] flex-1 px-4 pt-2 pb-28 sm:px-6 lg:pb-10">
          {children}
        </main>
      </div>
      <MobileTabBar />
    </div>
  );
}
