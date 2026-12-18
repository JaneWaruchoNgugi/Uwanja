"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { ChevronDown, LogOut, User } from "lucide-react";
import { levelFromXp } from "@uwanja/game-sdk";
import { useAuth } from "@/features/auth/AuthProvider";
import { PlayerAvatar } from "@/components/player/PlayerAvatar";
import { Button } from "@/components/ui/button";
import { MORE_NAV } from "./nav-items";

/** Avatar chip with name, level and XP bar (desktop) or just the avatar (compact). */
export function UserMenu({ compact = false }: { compact?: boolean }) {
  const { status, profile, signOut } = useAuth();
  const router = useRouter();

  if (status === "loading" || status === "bootstrapping") return <div className="h-11 w-11 animate-pulse rounded-full bg-raised sm:w-44" aria-hidden="true" />;
  if (status === "unconfigured") return null;
  if (!profile) {
    return (
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm" className={compact ? "hidden" : ""}>
          <Link href="/login">Sign in</Link>
        </Button>
        <Button asChild size="sm">
          <Link href="/register">Join Uwanja</Link>
        </Button>
      </div>
    );
  }
  const lv = levelFromXp(profile.experience);
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className="flex items-center gap-3 rounded-full text-left focus-visible:ring-2 focus-visible:ring-volt focus-visible:outline-none" aria-label="Player menu" data-testid="player-menu">
          <PlayerAvatar avatar={profile.avatar} name={profile.displayName} className="size-11 ring-2 ring-gold" />
          {!compact && (
            <span className="hidden w-36 sm:block">
              <span className="block truncate font-display text-lg leading-tight font-bold">{profile.displayName}</span>
              <span className="block text-xs text-ink-muted">Level {profile.level}</span>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-raised">
                <span className="block h-full rounded-full bg-volt" style={{ width: `${Math.round((lv.intoLevel / lv.needed) * 100)}%` }} />
              </span>
            </span>
          )}
          <ChevronDown className="size-5 text-volt" aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} className="z-50 w-60 rounded-xl border border-line bg-asphalt p-1.5 text-ink shadow-2xl">
          <div className="px-2.5 py-2">
            <p className="font-semibold">{profile.displayName}</p>
            <p className="text-xs text-ink-muted">@{profile.username} · Level {profile.level}</p>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          {[{ href: "/profile", label: "Profile", icon: User }, ...MORE_NAV.filter((i) => i.href !== "/profile" && i.href !== "/discover" && i.href !== "/creator")].map((item) => (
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
  );
}
