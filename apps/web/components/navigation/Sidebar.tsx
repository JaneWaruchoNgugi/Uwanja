"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { PRIMARY_NAV, isActive } from "./nav-items";
import { cn } from "@/lib/utils/cn";

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col gap-6 overflow-y-auto border-r border-line/60 px-3 py-4 lg:flex">
      <Logo className="px-2" />
      <nav aria-label="Main">
        <ul className="space-y-1">
          {PRIMARY_NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 font-display text-lg font-semibold text-ink/85 transition-colors hover:bg-raised hover:text-ink",
                    active && "btn-neon hover:bg-transparent hover:text-[#032108]",
                  )}
                >
                  <item.icon className="size-6" aria-hidden="true" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <Link href="/tournaments" className="group relative mt-auto block overflow-hidden rounded-2xl border border-volt/40" aria-label="Tournaments: learn more">
        <Image src="/images/brand/tournaments.webp" alt="" width={169} height={190} className="h-auto w-full" />
        <span className="absolute bottom-3 left-3 rounded-md bg-gold px-2.5 py-1 font-display text-sm font-bold text-[#2a1a00] group-hover:brightness-110">Learn more →</span>
      </Link>
    </aside>
  );
}
