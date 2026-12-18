"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { collection, doc, limit, onSnapshot, orderBy, query, where, writeBatch } from "firebase/firestore";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import type { GameSessionDoc } from "@uwanja/shared-types";
import { levelFromXp } from "@uwanja/game-sdk";
import { useAuth } from "@/features/auth/AuthProvider";
import { firebaseClient } from "@/lib/firebase/client";
import { PlayerAvatar } from "@/components/player/PlayerAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { formatNumber, formatRelative, toMillis } from "@/lib/utils/format";

function RecentRuns() {
  const { user } = useAuth();
  const [runs, setRuns] = useState<GameSessionDoc[] | null>(null);
  useEffect(() => {
    const fb = firebaseClient();
    if (!fb || !user) return;
    const q = query(collection(fb.db, "gameSessions"), where("uid", "==", user.uid), orderBy("startedAt", "desc"), limit(10));
    return onSnapshot(q, (s) => setRuns(s.docs.map((d) => d.data() as GameSessionDoc)), () => setRuns([]));
  }, [user]);
  if (!runs) return <p className="text-sm text-ink-muted">Loading runs…</p>;
  const shown = runs.filter((r) => r.status !== "active");
  if (!shown.length) return <p className="text-sm text-ink-muted">No finished runs yet. <Link href="/play/nganya-rush" className="text-volt underline">Play Nganya Rush</Link>.</p>;
  return (
    <ul className="divide-y divide-line/70">
      {shown.map((r) => (
        <li key={r.sessionId} className="flex items-center justify-between py-2.5 text-sm">
          <span>
            Nganya Rush <span className="text-ink-faint">· {formatRelative(toMillis(r.startedAt))}</span>
          </span>
          {r.status === "submitted" ? (
            <span className="font-semibold tabular-nums">
              {formatNumber(r.verifiedScore ?? 0)} pts <span className="text-volt">+{r.rewardShillings ?? 0} Sh</span>
            </span>
          ) : (
            <span className="text-signal">Not verified</span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ProfileView() {
  const { profile, user } = useAuth();
  const p = profile!;
  const [saving, setSaving] = useState(false);
  const lv = levelFromXp(p.experience);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fb = firebaseClient();
    if (!fb || !user) return;
    const fd = new FormData(e.currentTarget);
    const displayName = String(fd.get("displayName")).trim();
    const bio = String(fd.get("bio")).trim();
    if (displayName.length < 2 || displayName.length > 32) return toast.error("Display name must be 2–32 characters.");
    if (bio.length > 160) return toast.error("Bio must be 160 characters or fewer.");
    setSaving(true);
    try {
      const batch = writeBatch(fb.db);
      batch.update(doc(fb.db, "users", user.uid), { displayName, bio });
      batch.update(doc(fb.db, "publicProfiles", user.uid), { displayName });
      await batch.commit();
      toast.success("Profile saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  const memberSince = toMillis(p.createdAt);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <section className="space-y-6 rounded-2xl border border-line bg-asphalt p-6">
        <div className="flex items-center gap-4">
          <PlayerAvatar avatar={p.avatar} name={p.displayName} className="size-20" />
          <div>
            <p className="font-display text-4xl leading-none font-black uppercase">{p.displayName}</p>
            <p className="text-ink-muted">@{p.username}{memberSince ? ` · since ${new Date(memberSince).toLocaleDateString("en-KE", { month: "short", year: "numeric" })}` : ""}</p>
          </div>
        </div>
        <div>
          <div className="mb-1.5 flex justify-between text-sm"><span className="font-semibold">Level {p.level}</span><span className="text-ink-muted tabular-nums">{formatNumber(lv.intoLevel)} / {formatNumber(lv.needed)} XP</span></div>
          <Progress value={(lv.intoLevel / lv.needed) * 100} aria-label="Progress to next level" />
        </div>
        <dl className="grid grid-cols-3 gap-3 text-center">
          {[["Runs", p.totalGamesPlayed], ["Stages finished", p.totalWins], ["Total XP", p.experience]].map(([k, v]) => (
            <div key={k as string} className="rounded-xl bg-night/60 p-3">
              <dt className="text-xs text-ink-muted">{k}</dt>
              <dd className="font-display text-3xl font-black tabular-nums">{formatNumber(v as number)}</dd>
            </div>
          ))}
        </dl>
        <form onSubmit={save} className="space-y-3 border-t border-line pt-5">
          <div className="space-y-1.5"><Label htmlFor="displayName">Display name</Label><Input id="displayName" name="displayName" defaultValue={p.displayName} maxLength={32} /></div>
          <div className="space-y-1.5"><Label htmlFor="bio">Bio</Label><Input id="bio" name="bio" defaultValue={p.bio} maxLength={160} placeholder="Route, crew, favourite stage…" /></div>
          <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />} Save profile</Button>
        </form>
      </section>
      <section className="rounded-2xl border border-line bg-asphalt p-6" aria-labelledby="runs-title">
        <h2 id="runs-title" className="mb-3 font-display text-3xl font-black uppercase">Recent runs</h2>
        <RecentRuns />
      </section>
    </div>
  );
}
