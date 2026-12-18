"use client";

import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Logo } from "./Logo";
import { UserMenu } from "./UserMenu";

/** Desktop: search + player chip. Mobile: logo + avatar (navigation lives in the bottom bar). */
export function TopBar() {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-40 bg-night/85 backdrop-blur-md">
      <div className="flex h-16 items-center gap-4 px-4 sm:px-6 lg:h-[72px]">
        <Logo size="sm" className="lg:hidden" />
        <form
          role="search"
          className="relative hidden max-w-md flex-1 md:block"
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
            router.push(q ? `/discover?q=${encodeURIComponent(q)}` : "/discover");
          }}
        >
          <Search className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input
            name="q"
            type="search"
            placeholder="Search games…"
            aria-label="Search games"
            className="h-11 w-full rounded-xl border border-line bg-asphalt pr-4 pl-12 text-sm text-ink placeholder:text-ink-faint outline-none focus-visible:border-volt focus-visible:ring-2 focus-visible:ring-volt/30"
          />
        </form>
        <div className="ml-auto">
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
