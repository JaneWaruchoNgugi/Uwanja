/** Leaderboard period keys, in Nairobi time (UTC+3). Shared by server writes and client reads. */
export type Period = "today" | "week" | "month";

export function periodKeys(ms: number): Record<Period, string> {
  const d = new Date(ms + 3 * 3600_000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  // ISO week number
  const t = new Date(Date.UTC(y, d.getUTCMonth(), d.getUTCDate()));
  const dow = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dow);
  const isoYear = t.getUTCFullYear();
  const week = Math.ceil(((t.getTime() - Date.UTC(isoYear, 0, 1)) / 86400000 + 1) / 7);
  return { today: `d-${y}${m}${day}`, week: `w-${isoYear}-${String(week).padStart(2, "0")}`, month: `m-${y}${m}` };
}
