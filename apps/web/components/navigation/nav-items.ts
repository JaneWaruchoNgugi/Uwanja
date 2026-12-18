import { Compass, Gamepad2, Home, Trophy, Wallet, User, Shirt, Backpack, Palette } from "lucide-react";

/** Sidebar order follows the desktop mockup. */
export const PRIMARY_NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/games", label: "Games", icon: Gamepad2 },
  { href: "/avatar", label: "Avatar", icon: Shirt },
  { href: "/inventory", label: "Inventory", icon: Backpack },
  { href: "/wallet", label: "Wallet", icon: Wallet },
  { href: "/leaderboard", label: "Leaderboards", icon: Trophy },
  { href: "/creator", label: "Creator Hub", icon: Palette },
] as const;

export const MOBILE_NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/games", label: "Games", icon: Gamepad2 },
  { href: "/leaderboard", label: "Leaderboards", icon: Trophy },
  { href: "/wallet", label: "Wallet", icon: Wallet },
] as const;

export const MORE_NAV = [
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/avatar", label: "Avatar", icon: Shirt },
  { href: "/inventory", label: "Inventory", icon: Backpack },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/creator", label: "Creator Hub", icon: Palette },
] as const;

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
