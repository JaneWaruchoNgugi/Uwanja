import { Compass, Gamepad2, Home, Trophy, Wrench, Wallet, User, Shirt, Package } from "lucide-react";

export const PRIMARY_NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/games", label: "Games", icon: Gamepad2 },
  { href: "/leaderboard", label: "Leaderboards", icon: Trophy },
  { href: "/creator", label: "Creator Hub", icon: Wrench },
] as const;

export const PLAYER_NAV = [
  { href: "/profile", label: "Profile", icon: User },
  { href: "/avatar", label: "Avatar", icon: Shirt },
  { href: "/inventory", label: "Garage & inventory", icon: Package },
  { href: "/wallet", label: "Wallet", icon: Wallet },
] as const;

export const MOBILE_NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/games", label: "Games", icon: Gamepad2 },
  { href: "/leaderboard", label: "Ranks", icon: Trophy },
  { href: "/wallet", label: "Wallet", icon: Wallet },
  { href: "/profile", label: "Me", icon: User },
] as const;

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
