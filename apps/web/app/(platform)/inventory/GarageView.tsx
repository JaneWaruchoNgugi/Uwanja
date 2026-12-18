"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Loader2, Lock } from "lucide-react";
import { CATALOG, RARITY_INFO, type CatalogItem } from "@uwanja/economy";
import { useAuth } from "@/features/auth/AuthProvider";
import { useOwnedItems } from "@/features/inventory/hooks";
import { api, ApiRequestError, newIdempotencyKey } from "@/lib/api/client";
import { LiveryPreview } from "@/components/player/LiveryPreview";
import { NganyaSnapshotStudio, useNganyaSnapshot } from "@/features/inventory/NganyaSnapshots";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GemIcon, ShillingIcon } from "@/components/wallet/Balances";
import { formatNumber } from "@/lib/utils/format";

const RARITY: Record<CatalogItem["rarity"], "default" | "volt" | "gold" | "signal"> = {
  standard: "default",
  rare: "volt",
  epic: "signal",
  legendary: "gold",
};

function LiveryCard({ item, owned, equipped }: { item: CatalogItem; owned: boolean; equipped: boolean }) {
  const { wallet } = useAuth();
  const [busy, setBusy] = useState<"buy" | "equip" | null>(null);
  const price = item.price;
  const balance = price ? (price.currency === "shillings" ? wallet?.shillings : wallet?.kiboGems) ?? 0 : 0;
  const affordable = !price || balance >= price.amount;
  const picture = useNganyaSnapshot(item.itemId);
  const bus = item.style.body === "bus";

  async function buy() {
    setBusy("buy");
    try {
      await api("/api/store/purchase", { body: { itemId: item.itemId, idempotencyKey: newIdempotencyKey() } });
      toast.success(`${item.name} is in your garage.`);
    } catch (e) {
      toast.error(e instanceof ApiRequestError ? e.message : "Purchase failed.");
    } finally {
      setBusy(null);
    }
  }
  async function equip() {
    setBusy("equip");
    try {
      await api("/api/inventory/equip", { body: { itemId: item.itemId } });
      toast.success(`${item.name} equipped. It'll be on your matatu next run.`);
    } catch (e) {
      toast.error(e instanceof ApiRequestError ? e.message : "Couldn't equip that.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <li className={`flex flex-col overflow-hidden rounded-xl border bg-asphalt ${equipped ? "border-volt" : "border-line"}`} data-testid={`livery-${item.itemId}`}>
      <div className="relative aspect-[18/11] bg-[radial-gradient(ellipse_at_bottom,#2a3346,#0a0f1a_70%)]">
        {picture ? (
          // eslint-disable-next-line @next/next/no-img-element -- generated in the browser, not a static asset
          <img src={picture} alt={`${item.name} nganya`} className="absolute inset-0 size-full object-contain" />
        ) : (
          <div className="absolute inset-0 flex items-end px-4 pb-4 opacity-60">
            <LiveryPreview style={item.style} className="w-full animate-pulse" />
          </div>
        )}
        <span className="absolute top-3 left-3 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-semibold text-ink-muted ring-1 ring-white/10">
          {bus ? "33-seater" : "14-seater"}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-2xl leading-none font-bold">{item.name}</h3>
          <Badge variant={RARITY[item.rarity]} className="capitalize" title={RARITY_INFO[item.rarity]}>{item.rarity}</Badge>
        </div>
        <Features item={item} />
        <p className="text-sm text-ink-muted">{item.description}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          {owned ? (
            <span className="text-sm text-ink-muted">Owned</span>
          ) : (
            <span className="flex items-center gap-1.5 font-semibold tabular-nums">
              {price?.currency === "kiboGems" ? <GemIcon /> : <ShillingIcon />} {formatNumber(price?.amount ?? 0)}
            </span>
          )}
          {equipped ? (
            <Button size="sm" variant="subtle" disabled>
              <Check /> Equipped
            </Button>
          ) : owned ? (
            <Button size="sm" onClick={() => void equip()} disabled={busy !== null}>
              {busy === "equip" && <Loader2 className="animate-spin" />} Equip
            </Button>
          ) : (
            <Button size="sm" variant={price?.currency === "kiboGems" ? "gold" : "default"} onClick={() => void buy()} disabled={busy !== null || !affordable} title={affordable ? undefined : "Not enough balance"}>
              {busy === "buy" ? <Loader2 className="animate-spin" /> : !affordable ? <Lock /> : null} {affordable ? "Buy" : "Need more"}
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

/** What this nganya comes with, so the tiers read at a glance. */
function Features({ item }: { item: CatalogItem }) {
  const s = item.style;
  const list = [
    s.bodyKit && "Body kit",
    s.mural === "portraits" && "Painted faces",
    s.mural === "stickers" && "Sticker bomb",
    s.mural === "cartoons" && "Cartoon murals",
    s.rims === "chrome" && (s.whitewalls ? "Chrome rims, whitewalls" : "Chrome rims"),
    s.sound && "Roof sound system",
    s.lightBars && "Roof light bars",
    s.emojiVisor && "Emoji LED visor",
  ].filter(Boolean) as string[];
  if (!list.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Features">
      {list.map((f) => (
        <li key={f} className="rounded-md bg-raised px-2 py-0.5 text-xs text-ink-muted">{f}</li>
      ))}
    </ul>
  );
}

const TIERS: CatalogItem["rarity"][] = ["standard", "rare", "epic", "legendary"];

export function GarageView() {
  const { inventory } = useAuth();
  const owned = useOwnedItems("liveries");
  if (!owned) return <Skeleton className="h-96" />;
  const equippedId = inventory?.equipped?.liveries;
  return (
    <section aria-labelledby="liveries-title">
      <h2 id="liveries-title" className="mb-3 font-display text-3xl font-bold">Matatu liveries</h2>
      <dl className="mb-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-4" data-testid="rarity-legend">
        {TIERS.map((t) => (
          <div key={t} className="flex items-center gap-2 rounded-lg border border-line bg-asphalt px-3 py-2">
            <dt>
              <Badge variant={RARITY[t]} className="capitalize">{t}</Badge>
            </dt>
            <dd className="text-sm text-ink-muted">{RARITY_INFO[t]}</dd>
          </div>
        ))}
      </dl>
      <NganyaSnapshotStudio liveryIds={CATALOG.map((i) => i.itemId)} />
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {CATALOG.map((item) => (
          <LiveryCard key={item.itemId} item={item} owned={owned.has(item.itemId)} equipped={equippedId === item.itemId} />
        ))}
      </ul>
    </section>
  );
}
