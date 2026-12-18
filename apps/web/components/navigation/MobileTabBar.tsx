"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Medal, MoreHorizontal } from "lucide-react";
import { MOBILE_NAV, MORE_NAV, isActive } from "./nav-items";
import { cn } from "@/lib/utils/cn";

export function MobileTabBar() {
  const pathname = usePathname();
  const moreActive = MORE_NAV.some((i) => isActive(pathname, i.href));
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[#071513]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {MOBILE_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("flex flex-col items-center gap-1 py-2.5 font-display text-[13px] font-semibold text-ink-muted", active && "text-volt")}>
                <item.icon className="size-6" aria-hidden="true" />
                {item.label}
              </Link>
            </li>
          );
        })}
        <li>
          <DialogPrimitive.Root>
            <DialogPrimitive.Trigger className={cn("flex w-full flex-col items-center gap-1 py-2.5 font-display text-[13px] font-semibold text-ink-muted", moreActive && "text-volt")}>
              <MoreHorizontal className="size-6" aria-hidden="true" />
              More
            </DialogPrimitive.Trigger>
            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60" />
              <DialogPrimitive.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border-t border-line bg-asphalt p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] outline-none">
                <DialogPrimitive.Title className="mb-2 px-2 font-display text-xl font-bold">More</DialogPrimitive.Title>
                <DialogPrimitive.Description className="sr-only">More Uwanja sections</DialogPrimitive.Description>
                <ul className="grid grid-cols-3 gap-2">
                  {MORE_NAV.map((item) => (
                    <li key={item.href}>
                      <DialogPrimitive.Close asChild>
                        <Link href={item.href} className={cn("flex flex-col items-center gap-1.5 rounded-xl bg-raised p-3 font-display text-sm font-semibold", isActive(pathname, item.href) && "text-volt")}>
                          <item.icon className="size-6" aria-hidden="true" />
                          {item.label}
                        </Link>
                      </DialogPrimitive.Close>
                    </li>
                  ))}
                  <li>
                    <DialogPrimitive.Close asChild>
                      <Link href="/tournaments" className="flex flex-col items-center gap-1.5 rounded-xl bg-raised p-3 font-display text-sm font-semibold">
                        <Medal className="size-6" aria-hidden="true" />
                        Tournaments
                      </Link>
                    </DialogPrimitive.Close>
                  </li>
                </ul>
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          </DialogPrimitive.Root>
        </li>
      </ul>
    </nav>
  );
}
