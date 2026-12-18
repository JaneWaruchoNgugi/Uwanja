"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { LogOut } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { BalancePill } from "@/components/wallet/Balances";
import { PlayerAvatar } from "@/components/player/PlayerAvatar";
import { Logo } from "./Logo";
import { PLAYER_NAV, PRIMARY_NAV, isActive } from "./nav-items";
import { cn } from "@/lib/utils/cn";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { status, profile, wallet, signOut } = useAuth();
  const signedIn = status === "ready" && profile;

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-night/90 backdrop-blur-md supports-[backdrop-filter]:bg-night/75">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {PRIMARY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(pathname, item.href) ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:text-ink",
                isActive(pathname, item.href) && "text-ink shadow-[inset_0_-2px_0_var(--color-volt)]",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {signedIn ? (
            <>
              <Link href="/wallet" className="hidden items-center gap-2 sm:flex" aria-label="Open wallet">
                <BalancePill kind="shillings" value={wallet?.shillings ?? null} />
                <BalancePill kind="kiboGems" value={wallet?.kiboGems ?? null} />
              </Link>
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button className="rounded-full focus-visible:ring-2 focus-visible:ring-volt focus-visible:outline-none" aria-label="Player menu" data-testid="player-menu">
                    <PlayerAvatar avatar={profile.avatar} name={profile.displayName} className="size-9" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content align="end" sideOffset={8} className="z-50 w-60 rounded-xl border border-line bg-asphalt p-1.5 text-ink shadow-2xl">
                    <div className="px-2.5 py-2">
                      <p className="font-semibold">{profile.displayName}</p>
                      <p className="text-xs text-ink-muted">@{profile.username} · Level {profile.level}</p>
                    </div>
                    <DropdownMenu.Separator className="my-1 h-px bg-line" />
                    {PLAYER_NAV.map((item) => (
                      <DropdownMenu.Item key={item.href} asChild>
                        <Link href={item.href} className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-raised">
                          <item.icon className="size-4 text-ink-muted" /> {item.label}
                        </Link>
                      </DropdownMenu.Item>
                    ))}
                    <DropdownMenu.Separator className="my-1 h-px bg-line" />
                    <DropdownMenu.Item
                      onSelect={async () => {
                        await signOut();
                        router.push("/");
                      }}
                      className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-signal outline-none data-[highlighted]:bg-raised"
                    >
                      <LogOut className="size-4" /> Sign out
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </>
          ) : status === "loading" || status === "bootstrapping" ? (
            <div className="h-9 w-32 animate-pulse rounded-md bg-raised" aria-hidden="true" />
          ) : status === "unconfigured" ? null : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                <Link href={`/login?next=${encodeURIComponent(pathname)}`}>Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">Create account</Link>
              </Button>
            </>
          )}
        </div>
      </div>
      <div className="shuka-rule" aria-hidden="true" />
    </header>
  );
}
