"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Loader2, Lock } from "lucide-react";
import { CATALOG, type CatalogItem } from "@uwanja/economy";
import { useAuth } from "@/features/auth/AuthProvider";
import { useOwnedItems } from "@/features/inventory/hooks";
import { api, ApiRequestError, newIdempotencyKey } from "@/lib/api/client";
import { LiveryPreview } from "@/components/player/LiveryPreview";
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
      <div className="bg-[radial-gradient(ellipse_at_bottom,#1b2433,#0a0f1a)] px-4 pt-6 pb-2">
        <LiveryPreview style={item.style} className="w-full" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-2xl leading-none font-black uppercase">{item.name}</h3>
          <Badge variant={RARITY[item.rarity]} className="capitalize">{item.rarity}</Badge>
        </div>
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

export function GarageView() {
  const { inventory } = useAuth();
  const owned = useOwnedItems("liveries");
  if (!owned) return <Skeleton className="h-96" />;
  const equippedId = inventory?.equipped?.liveries;
  return (
    <section aria-labelledby="liveries-title">
      <h2 id="liveries-title" className="mb-4 font-display text-3xl font-black uppercase">Matatu liveries</h2>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {CATALOG.map((item) => (
          <LiveryCard key={item.itemId} item={item} owned={owned.has(item.itemId)} equipped={equippedId === item.itemId} />
        ))}
      </ul>
    </section>
  );
}
