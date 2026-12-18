import Link from "next/link";

/** Wordmark: condensed signage type with a stadium-arc mark. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`group inline-flex items-center gap-2 ${className}`} aria-label="Uwanja home">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#131a26" />
        <path d="M6 22c0-6 4.5-11 10-11s10 5 10 11" fill="none" stroke="#3dff8f" strokeWidth="3" strokeLinecap="round" />
        <path d="M11 22c0-3.4 2.2-6 5-6s5 2.6 5 6" fill="none" stroke="#f2b33d" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="16" cy="22" r="1.8" fill="#ff4d5e" />
      </svg>
      <span className="font-display text-2xl font-black tracking-wider text-ink uppercase">Uwanja</span>
    </Link>
  );
}
