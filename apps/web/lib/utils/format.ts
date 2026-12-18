export const formatNumber = (n: number) => new Intl.NumberFormat("en-KE").format(Math.round(n));

export function formatRelative(ms: number | null | undefined): string {
  if (!ms) return "just now";
  const diff = Date.now() - ms;
  const mins = Math.round(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  return new Date(ms).toLocaleDateString("en-KE", { day: "numeric", month: "short" });
}

/** Firestore Timestamp | number | null → epoch ms. */
export function toMillis(v: unknown): number | null {
  if (typeof v === "number") return v;
  if (v && typeof (v as { toMillis?: () => number }).toMillis === "function") return (v as { toMillis: () => number }).toMillis();
  return null;
}
