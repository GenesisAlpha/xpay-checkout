"use client";

import { AlertCircle, Check, CreditCard, WalletCards } from "lucide-react";
import type { ReactNode } from "react";
import type { ApiPaymentMethod } from "@/types/checkout";
import { useI18n } from "@/lib/i18n";
import { useCountry } from "@/hooks/use-country";
import { PaymentMethodLogo } from "@/components/checkout/PaymentMethodLogos";

interface PaymentWallProps {
  paymentMethods: ApiPaymentMethod[];
  selectedMethodCode: string | null;
  locked: boolean;
  onSelectMethod: (method: ApiPaymentMethod) => void;
  children?: ReactNode;
}

const methodLabels: Record<string, string> = {
  card: "method.card",
  mbway: "method.mbway",
  mb_way: "method.mbway",
  bizum: "method.bizum",
  multibanco: "method.multibanco",
  pix: "method.pix",
};

const priorities: Record<string, string[]> = {
  PT: ["mb_way", "mbway", "multibanco", "card"],
  ES: ["bizum", "card"],
  BR: ["pix", "card"],
};

function normalize(code: string) {
  return code.toLowerCase().replace(/-/g, "_");
}

export function PaymentWall({
  paymentMethods,
  selectedMethodCode,
  locked,
  onSelectMethod,
  children,
}: PaymentWallProps) {
  const { t } = useI18n();
  const country = useCountry();
  const order = priorities[country.toUpperCase()] ?? ["card", "multibanco", "pix"];
  const rank = (method: ApiPaymentMethod) => {
    const index = order.indexOf(normalize(method.code));
    return index === -1 ? order.length : index;
  };
  const ordered = [...paymentMethods].sort((a, b) => rank(a) - rank(b));

  return (
    <section className="checkout-panel p-4 sm:p-6" aria-labelledby="payment-methods-title">
      <header className="flex items-center gap-3">
        <span className="checkout-section-icon">
          <WalletCards className="size-4" aria-hidden="true" />
        </span>
        <h2 id="payment-methods-title" className="text-base font-semibold tracking-tight sm:text-lg">
          {t("block.payment.title")}
        </h2>
      </header>

      {ordered.length > 0 ? (
        <div className="mt-4 space-y-3">
          <div className={`grid gap-2.5 ${ordered.length > 1 ? "sm:grid-cols-2" : ""}`}>
            {ordered.map((method) => {
              const code = normalize(method.code);
              const label = methodLabels[code] ? t(methodLabels[code]) : method.label || method.code;
              const selected = normalize(selectedMethodCode ?? "") === code;
              return (
                <button
                  key={method.code}
                  type="button"
                  className="checkout-method flex min-h-14 items-center gap-3 px-3 text-left text-sm font-medium transition-colors disabled:cursor-not-allowed"
                  aria-pressed={selected}
                  disabled={locked}
                  onClick={() => onSelectMethod(method)}
                >
                  <span className="grid h-8 w-10 shrink-0 place-items-center overflow-hidden rounded-md bg-white text-[#163a20]" aria-hidden="true">
                    {code === "card" || code === "stripe_all"
                      ? <CreditCard className="size-5" />
                      : <PaymentMethodLogo code={code} />}
                  </span>
                  <span className="flex-1">{label}</span>
                  <span className={`grid size-5 shrink-0 place-items-center rounded-full border border-[var(--checkout-line)] ${selected ? "bg-[var(--xpay-lime)] text-[var(--xpay-obsidian)]" : ""}`} aria-hidden="true">
                    {selected && <Check className="size-3" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
          {children}
        </div>
      ) : (
        <div className="checkout-muted mt-4 flex items-start gap-2.5 rounded-[12px] bg-[var(--checkout-field)] px-4 py-3 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{t("block.payment.empty")}</p>
        </div>
      )}
    </section>
  );
}
