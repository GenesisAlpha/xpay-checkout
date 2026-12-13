"use client";

import type { CSSProperties } from "react";
import { Clock, ReceiptText } from "lucide-react";
import type { CheckoutSession } from "@/types/checkout";
import { formatCurrency } from "@/types/checkout";
import { useI18n } from "@/lib/i18n";
import { CountdownTimer } from "@/components/checkout/CountdownTimer";

interface OrderBlockProps {
  session: CheckoutSession;
  onExpire?: () => void;
}

export function OrderBlock({ session, onExpire }: OrderBlockProps) {
  const { t, locale } = useI18n();
  const { amount, currency, reference, storeName, description, expiresAt, metadata } = session;
  const expiration = expiresAt || metadata?.expiresAt;
  const accent = session.primaryColor;

  return (
    <section
      aria-labelledby="order-summary-title"
      className="checkout-order relative overflow-hidden"
      style={{ "--order-accent": accent } as CSSProperties}
    >
      <div className="checkout-brand-rule absolute inset-x-0 top-0" style={{ background: accent }} />
      <div className="p-5 sm:p-7 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="order-summary-title" className="font-mono text-xs font-semibold uppercase tracking-[.14em] text-[var(--xpay-champagne)]">
            {t("block.order.title")}
          </h2>
          {expiration && (
            <CountdownTimer targetDate={expiration} onExpire={onExpire}>
              {({ formatted, isExpired, total }) => (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs tabular-nums ${isExpired
                    ? "border-red-400/40 text-red-200"
                    : total <= 300
                      ? "border-amber-400/40 text-amber-200"
                      : "border-white/20 text-[var(--xpay-platinum)]"}`}
                  aria-label={isExpired ? t("session.expired") : `${t("block.order.expires")}: ${formatted}`}
                >
                  <Clock className="size-3" aria-hidden="true" />
                  {isExpired ? t("session.expired") : formatted}
                </span>
              )}
            </CountdownTimer>
          )}
        </div>

        <div className="mt-4 flex items-center gap-3 sm:mt-6">
          <span
            className={`grid size-10 shrink-0 place-items-center rounded-xl border border-white/15 ${session.logoUrl ? "bg-white p-1.5" : "bg-white/5 text-[var(--xpay-champagne)]"}`}
            aria-hidden="true"
          >
            {session.logoUrl
              ? <img src={session.logoUrl} alt="" className="max-h-full max-w-full object-contain" />
              : <ReceiptText className="size-5" />}
          </span>
          <p className="min-w-0 break-words text-base font-medium sm:text-lg">{storeName}</p>
        </div>

        <div className="mt-5 border-t border-white/15 pt-4 sm:mt-7 sm:pt-5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="font-medium text-[var(--xpay-platinum)] text-sm">{t("block.order.amount")}</p>
            <span className="font-mono text-xs tracking-[.12em] text-[var(--xpay-champagne)]">{currency}</span>
          </div>
          <p className="mt-1 break-words text-[clamp(2rem,5vw,3.45rem)] font-semibold leading-none tracking-[-.065em] tabular-nums">
            {formatCurrency(amount, currency, locale)}
          </p>
          {description && <p className="mt-4 break-words text-sm leading-relaxed text-[var(--xpay-platinum)]">{description}</p>}
          {reference && (
            <dl className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t border-white/15 pt-4 text-xs">
              <dt className="text-[var(--xpay-platinum)]">{t("block.order.reference")}</dt>
              <dd className="min-w-0 break-all font-mono text-[var(--xpay-ivory)]">{reference}</dd>
            </dl>
          )}
        </div>
      </div>
    </section>
  );
}
