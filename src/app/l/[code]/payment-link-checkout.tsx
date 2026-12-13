"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Link2, LoaderCircle, LockKeyhole } from "lucide-react";
import { XPayLogo } from "@/components/brand/XPayLogo";

type LinkDetails = {
  name: string;
  description: string | null;
  merchantName: string;
  currency: string;
  fractionDigits: number;
  amountMinor: number | null;
  minAmountMinor: number | null;
  maxAmountMinor: number | null;
};

type Envelope<T> = { success?: boolean; data?: T; error?: { message?: string } };

function minorUnits(value: string, digits: number) {
  const cleaned = value.trim().replace(",", ".");
  const expression = digits === 0 ? /^\d+$/ : /^\d+(?:\.\d{1,2})?$/;
  if (!expression.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.split(".");
  const amount = Number(whole + fraction.padEnd(digits, "0"));
  return Number.isSafeInteger(amount) ? amount : null;
}

function money(amount: number, link: LinkDetails) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: link.currency,
    minimumFractionDigits: link.fractionDigits,
    maximumFractionDigits: link.fractionDigits,
  }).format(amount / 10 ** link.fractionDigits);
}

export default function PaymentLinkCheckout({ code }: { code: string }) {
  const router = useRouter();
  const [link, setLink] = useState<LinkDetails | null>(null);
  const [ready, setReady] = useState(false);
  const [amountText, setAmountText] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const pending = useRef(false);
  const attempt = useRef<{ key: string; amountMinor: number } | null>(null);
  const url = `/api/payment-links/${encodeURIComponent(code)}`;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
        const payload: Envelope<LinkDetails> = await response.json();
        if (!response.ok || !payload.data) throw new Error(payload.error?.message || "Payment link unavailable.");
        setLink(payload.data);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Payment link unavailable.");
      } finally {
        if (!controller.signal.aborted) setReady(true);
      }
    })();
    return () => controller.abort();
  }, [url]);

  async function continueToCheckout() {
    if (!link || pending.current) return;

    const amountMinor = link.amountMinor ?? minorUnits(amountText, link.fractionDigits);
    if (amountMinor === null || (link.amountMinor === null &&
      (amountMinor < (link.minAmountMinor ?? 0) || amountMinor > (link.maxAmountMinor ?? 0)))) {
      setError("Enter an amount within the displayed limits.");
      return;
    }

    pending.current = true;
    setSubmitting(true);
    setError("");
    if (!attempt.current || attempt.current.amountMinor !== amountMinor) {
      attempt.current = { key: crypto.randomUUID(), amountMinor };
    }
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.current.key },
        body: JSON.stringify({ amountMinor }),
      });
      const payload: Envelope<{ sessionId: string }> = await response.json();
      const sessionId = payload.data?.sessionId;
      if (!response.ok || !sessionId || !/^[a-f0-9-]{36}$/i.test(sessionId)) {
        throw new Error(payload.error?.message || "Unable to open checkout.");
      }
      router.replace(`/pay/${sessionId}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to open checkout.");
      pending.current = false;
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-background px-5 py-10 text-foreground">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-7 shadow-sm sm:p-9">
        <div className="mb-9 flex items-center justify-between">
          <XPayLogo />
          <LockKeyhole aria-hidden="true" className="size-4 text-muted-foreground" />
        </div>
        {!ready ? (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> Loading payment link…
          </p>
        ) : link ? (
          <form onSubmit={(event) => { event.preventDefault(); void continueToCheckout(); }}>
            <p className="mb-2 text-sm text-muted-foreground">{link.merchantName}</p>
            <h1 className="text-2xl font-semibold tracking-tight">{link.name}</h1>
            {link.description && <p className="mt-3 break-words text-sm leading-relaxed text-muted-foreground">{link.description}</p>}
            {link.amountMinor !== null ? (
              <p className="mt-7 text-3xl font-semibold tracking-tight">{money(link.amountMinor, link)}</p>
            ) : (
              <div className="mt-7">
                <label htmlFor="link-payment-amount" className="text-sm font-medium">Amount ({link.currency})</label>
                <input id="link-payment-amount" inputMode={link.fractionDigits ? "decimal" : "numeric"}
                  className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-2 focus-visible:outline-ring"
                  value={amountText} maxLength={18} disabled={submitting}
                  onChange={(event) => setAmountText(event.target.value)} aria-describedby="link-payment-range" required />
                <p id="link-payment-range" className="mt-2 text-sm text-muted-foreground">
                  {money(link.minAmountMinor ?? 0, link)} to {money(link.maxAmountMinor ?? 0, link)}
                </p>
              </div>
            )}
            {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
            <button type="submit" disabled={submitting}
              className="mt-7 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {submitting ? "Opening checkout…" : "Continue to checkout"}
              {!submitting && <ArrowRight aria-hidden="true" className="size-4" />}
            </button>
          </form>
        ) : (
          <div>
            <Link2 aria-hidden="true" className="mb-3 size-6 text-muted-foreground" />
            <h1 className="text-2xl font-semibold tracking-tight">Payment link unavailable</h1>
            <p role="alert" className="mt-3 text-sm text-muted-foreground">{error}</p>
          </div>
        )}
      </section>
    </main>
  );
}
