"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { CreditCard, Loader2, Smartphone, CheckCircle2, XCircle } from "lucide-react";
import { GEM_PACKS, totalGems, type GemPack } from "@uwanja/economy";
import { api, ApiRequestError, newIdempotencyKey } from "@/lib/api/client";
import { usePayment } from "@/features/economy/hooks";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GemIcon } from "./Balances";
import { formatNumber } from "@/lib/utils/format";

function MpesaDialog({ pack, onClose }: { pack: GemPack; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  // One key per dialog: double-submits and retries map to the same payment.
  const [key] = useState(newIdempotencyKey);
  const payment = usePayment(reference);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const phone = String(new FormData(e.currentTarget).get("phone"));
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ reference: string }>("/api/payments/mpesa/initiate", { body: { packId: pack.packId, phone, idempotencyKey: key } });
      setReference(res.reference);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't reach M-Pesa. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const status = payment?.status;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogTitle>Pay with M-Pesa</DialogTitle>
        <DialogDescription>
          {pack.name}: {formatNumber(totalGems(pack))} Kibo Gems for KSh {formatNumber(pack.priceKes)}.
        </DialogDescription>
        {!reference ? (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="mpesa-phone">Safaricom number</Label>
              <Input id="mpesa-phone" name="phone" inputMode="tel" autoComplete="tel" placeholder="0712 345 678" required />
              <p className="text-xs text-ink-faint">You&apos;ll get a prompt on this phone to enter your M-Pesa PIN. We never see your PIN.</p>
            </div>
            {error && <p role="alert" className="text-sm text-signal">{error}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />} Send payment prompt
            </Button>
          </form>
        ) : (
          <div className="mt-6 flex flex-col items-center gap-3 text-center" aria-live="polite">
            {status === "completed" ? (
              <>
                <CheckCircle2 className="size-12 text-volt" />
                <p className="font-semibold">Payment confirmed. {formatNumber(totalGems(pack))} Kibo Gems added.</p>
                <Button onClick={onClose}>Done</Button>
              </>
            ) : status === "failed" || status === "cancelled" ? (
              <>
                <XCircle className="size-12 text-signal" />
                <p className="font-semibold">{status === "cancelled" ? "Payment cancelled on the phone." : "Payment didn't go through."}</p>
                <p className="text-sm text-ink-muted">No gems were charged. You can try again.</p>
                <Button variant="outline" onClick={onClose}>Close</Button>
              </>
            ) : (
              <>
                <Loader2 className="size-10 animate-spin text-volt" />
                <p className="font-semibold">Check your phone and enter your M-Pesa PIN.</p>
                <p className="text-sm text-ink-muted">Gems arrive as soon as Safaricom confirms the payment.</p>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function BuyGems() {
  const [mpesaPack, setMpesaPack] = useState<GemPack | null>(null);
  const [cardBusy, setCardBusy] = useState<string | null>(null);

  async function payByCard(pack: GemPack) {
    setCardBusy(pack.packId);
    try {
      const res = await api<{ url: string }>("/api/payments/stripe/checkout", { body: { packId: pack.packId, idempotencyKey: newIdempotencyKey() } });
      window.location.assign(res.url);
    } catch (err) {
      toast.error(err instanceof ApiRequestError ? err.message : "Card checkout is unavailable right now.");
      setCardBusy(null);
    }
  }

  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {GEM_PACKS.map((pack) => (
          <li key={pack.packId} className="flex flex-col gap-4 rounded-xl border border-line bg-asphalt p-4">
            <div>
              <p className="text-sm text-ink-muted">{pack.name}</p>
              <p className="flex items-center gap-2 font-display text-4xl font-black text-gold tabular-nums">
                <GemIcon className="size-6" /> {formatNumber(totalGems(pack))}
              </p>
              <p className="h-4 text-xs text-volt">{pack.bonusGems > 0 ? `Includes ${pack.bonusGems} bonus gems` : ""}</p>
            </div>
            <div className="mt-auto grid gap-2">
              <Button variant="gold" onClick={() => setMpesaPack(pack)}>
                <Smartphone /> M-Pesa · KSh {formatNumber(pack.priceKes)}
              </Button>
              <Button variant="outline" size="sm" disabled={cardBusy !== null} onClick={() => void payByCard(pack)}>
                {cardBusy === pack.packId ? <Loader2 className="animate-spin" /> : <CreditCard />} Card · ${(pack.priceUsdCents / 100).toFixed(2)}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {mpesaPack && <MpesaDialog pack={mpesaPack} onClose={() => setMpesaPack(null)} />}
    </>
  );
}
