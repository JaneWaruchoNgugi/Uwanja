import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";

/** Uwanja wordmark from the brand mockups ("Play · Create · Belong"). */
export function Logo({ className = "", size = "md" }: { className?: string; size?: "sm" | "md" | "lg" }) {
  const w = size === "sm" ? 120 : size === "lg" ? 220 : 170;
  return (
    <Link href="/" className={cn("inline-flex shrink-0", className)} aria-label="Uwanja home">
      <Image src="/images/brand/logo.webp" alt="Uwanja · Play, Create, Belong" width={w} height={Math.round((w * 288) / 624)} priority />
    </Link>
  );
}
