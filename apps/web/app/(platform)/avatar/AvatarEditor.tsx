"use client";

import { useState } from "react";
import { doc, writeBatch } from "firebase/firestore";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import type { AvatarConfig } from "@uwanja/shared-types";
import { useAuth } from "@/features/auth/AuthProvider";
import { firebaseClient } from "@/lib/firebase/client";
import { PlayerAvatar } from "@/components/player/PlayerAvatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

const SKIN = ["#4a2c1d", "#6b3e26", "#8d5524", "#a86b3c", "#c68642", "#e0ac69"];
const OUTFIT = ["#3dff8f", "#f2b33d", "#ff4d5e", "#5ec8ff", "#b26bff", "#e9eef7"];
const ACCENT = ["#f2b33d", "#3dff8f", "#ff4d5e", "#1b3a8a", "#0a0f1a"];
const HEADWEAR: AvatarConfig["headwear"][] = ["none", "cap", "kofia", "beanie"];
const OUTFITS = [
  { id: "track-jacket", label: "Track jacket" },
  { id: "jersey", label: "Football jersey" },
  { id: "hoodie", label: "Hoodie" },
];

function Swatches({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`${label} ${c}`}
            aria-pressed={value === c}
            onClick={() => onChange(c)}
            className={cn("size-10 rounded-full ring-2 ring-transparent ring-offset-2 ring-offset-asphalt transition", value === c && "ring-volt")}
            style={{ background: c }}
          />
        ))}
      </div>
    </fieldset>
  );
}

export function AvatarEditor() {
  const { profile, user } = useAuth();
  const [draft, setDraft] = useState<AvatarConfig>(() => profile!.avatar);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile?.avatar);
  const set = <K extends keyof AvatarConfig>(k: K, v: AvatarConfig[K]) => setDraft((d) => ({ ...d, [k]: v }));

  async function save() {
    const fb = firebaseClient();
    if (!fb || !user) return;
    setSaving(true);
    try {
      // Security rules allow players to change only `avatar` (and a few other profile fields).
      const batch = writeBatch(fb.db);
      batch.update(doc(fb.db, "users", user.uid), { avatar: draft });
      batch.update(doc(fb.db, "publicProfiles", user.uid), { avatar: draft });
      await batch.commit();
      toast.success("Avatar saved.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save your avatar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-line bg-[radial-gradient(circle_at_50%_30%,#1b2433,#0a0f1a)] p-8">
        <PlayerAvatar avatar={draft} name={profile!.displayName} className="size-56 ring-4" />
        <p className="font-display text-3xl font-black uppercase">{profile!.displayName}</p>
      </div>
      <div className="space-y-6 rounded-2xl border border-line bg-asphalt p-6">
        <Swatches label="Skin tone" value={draft.skinTone} options={SKIN} onChange={(v) => set("skinTone", v)} />
        <Swatches label="Outfit colour" value={draft.outfitColor} options={OUTFIT} onChange={(v) => set("outfitColor", v)} />
        <Swatches label="Accent" value={draft.accent} options={ACCENT} onChange={(v) => set("accent", v)} />
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Headwear</legend>
          <div className="flex flex-wrap gap-2">
            {HEADWEAR.map((h) => (
              <Button key={h} type="button" size="sm" variant={draft.headwear === h ? "default" : "outline"} aria-pressed={draft.headwear === h} onClick={() => set("headwear", h)} className="capitalize">
                {h}
              </Button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Outfit</legend>
          <div className="flex flex-wrap gap-2">
            {OUTFITS.map((o) => (
              <Button key={o.id} type="button" size="sm" variant={draft.outfit === o.id ? "default" : "outline"} aria-pressed={draft.outfit === o.id} onClick={() => set("outfit", o.id)}>
                {o.label}
              </Button>
            ))}
          </div>
        </fieldset>
        <div className="flex gap-3 border-t border-line pt-5">
          <Button onClick={() => void save()} disabled={!dirty || saving}>
            {saving && <Loader2 className="animate-spin" />} Save avatar
          </Button>
          <Button variant="ghost" disabled={!dirty || saving} onClick={() => setDraft(profile!.avatar)}>
            Reset
          </Button>
        </div>
      </div>
    </div>
  );
}
