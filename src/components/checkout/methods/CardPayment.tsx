"use client";

import { useMemo, useRef, useState } from "react";
import { loadStripe, type StripeElementsOptions } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { useTheme } from "next-themes";
import { motion } from "motion/react";
import {
  AlertTriangle,
  Loader2,
  LockKeyhole,
  WalletCards,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StripeErrorBoundary } from "@/components/checkout/StripeErrorBoundary";
import { merchantButtonStyle } from "@/lib/checkout-theme";
import { useI18n } from "@/lib/i18n";

function CheckoutForm({
  returnUrl,
  amount,
  brandColor,
  onConfirmedSuccess,
}: {
  returnUrl: string;
  amount: string;
  brandColor?: string;
  onConfirmedSuccess?: () => void;
}) {
  const { t } = useI18n();
  const stripe = useStripe();
  const elements = useElements();
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!stripe || !elements || submittingRef.current) return;

    submittingRef.current = true;
    setIsLoading(true);
    setMessage(null);

    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: "if_required",
      });

      if (error) {
        setMessage(
          error.message ||
            "Não foi possível concluir o pagamento. Verifique os dados e tente novamente."
        );
        submittingRef.current = false;
        setIsLoading(false);
        return;
      }

      if (paymentIntent) {
        if (paymentIntent.status === "succeeded") {
          onConfirmedSuccess?.();
          return;
        }
        if (paymentIntent.status === "processing") {
          window.location.assign(returnUrl);
          return;
        }
      }

      submittingRef.current = false;
      setIsLoading(false);
    } catch {
      setMessage("Erro de comunicação com o processador de pagamento. Tente novamente.");
      submittingRef.current = false;
      setIsLoading(false);
    }
  }

  return (
    <motion.form
      onSubmit={handleSubmit}
      className="space-y-4"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
    >
      <div className="rounded-lg border border-slate-200/90 dark:border-zinc-800 bg-slate-50/40 dark:bg-zinc-950/60 p-3 sm:p-4">
        <PaymentElement
          options={{
            layout: {
              type: "accordion",
              defaultCollapsed: false,
              radios: "always",
              spacedAccordionItems: true,
            },
          }}
        />
      </div>

      {message && (
        <motion.div
          role="alert"
          className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 p-3.5"
          initial={{ opacity: 0, x: -4 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.2 }}
        >
          <p className="text-xs sm:text-sm font-medium text-red-700 dark:text-red-400">
            {message}
          </p>
        </motion.div>
      )}

      <Button
        type="submit"
        className="checkout-action h-12 w-full gap-2 rounded-lg text-sm disabled:opacity-60"
        style={merchantButtonStyle(brandColor)}
        disabled={!stripe || !elements || isLoading}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {t("card.processing")}
          </>
        ) : (
          <>
            <LockKeyhole className="h-4 w-4" />
            <span className="tabular-nums">
              {amount ? t("card.payNowAmount").replace("{amount}", amount) : t("card.payNow")}
            </span>
          </>
        )}
      </Button>

    </motion.form>
  );
}

function KeyMissing() {
  const { t } = useI18n();
  return (
    <div className="py-10 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900">
        <WalletCards className="h-5 w-5 text-slate-500" />
      </div>
      <p className="mt-4 text-sm font-semibold text-foreground">{t("card.keyMissing")}</p>
      <p className="mt-1 text-xs text-muted-foreground">{t("card.keyMissingDesc")}</p>
    </div>
  );
}

function CrashFallback() {
  const { t } = useI18n();
  return (
    <div className="py-10 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60">
        <AlertTriangle className="h-5 w-5 text-amber-600" />
      </div>
      <p className="mt-4 text-sm font-semibold text-foreground">{t("card.crashTitle")}</p>
      <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">{t("card.crashDesc")}</p>
    </div>
  );
}

interface CardPaymentProps {
  clientSecret: string;
  publicKey: string;
  returnUrl: string;
  brandColor?: string;
  amount: string;
  onConfirmedSuccess?: () => void;
}

export function CardPayment({
  clientSecret,
  publicKey,
  returnUrl,
  brandColor,
  amount,
  onConfirmedSuccess,
}: CardPaymentProps) {
  const { t } = useI18n();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const stripePromise = useMemo(
    () => (publicKey ? loadStripe(publicKey) : null),
    [publicKey]
  );

  const options: StripeElementsOptions = useMemo(
    () => ({
      clientSecret,
      appearance: {
        theme: isDark ? "night" : "stripe",
        variables: {
          colorPrimary: brandColor ?? (isDark ? "#A8F000" : "#417900"),
          colorBackground: isDark ? "#111715" : "#ffffff",
          colorText: isDark ? "#F7F8F2" : "#182218",
          colorTextSecondary: isDark ? "#a1a1aa" : "#64748b",
          colorDanger: "#dc2626",
          fontFamily: "var(--font-geist-sans), Inter, system-ui, sans-serif",
          borderRadius: "8px",
          spacingUnit: "4px",
          spacingBranding: "none",
        },
        rules: {
          ".Label": {
            fontSize: "12px",
            fontWeight: "600",
            color: isDark ? "#d4d4d8" : "#334155",
          },
          ".Input": {
            borderColor: isDark ? "#27272a" : "#cbd5e1",
            boxShadow: "none",
          },
          ".Input:focus": {
            borderColor: brandColor ?? (isDark ? "#A8F000" : "#417900"),
            boxShadow: `0 0 0 1px ${brandColor ?? (isDark ? "#A8F000" : "#417900")}`,
          },
          ".Tab": {
            borderRadius: "8px",
            borderColor: isDark ? "#27272a" : "#cbd5e1",
            boxShadow: "none",
          },
          ".Tab--selected": {
            borderColor: brandColor ?? (isDark ? "#A8F000" : "#417900"),
            boxShadow: `0 0 0 1px ${brandColor ?? (isDark ? "#A8F000" : "#417900")}`,
          },
        },
      },
    }),
    [clientSecret, brandColor, isDark]
  );

  if (!publicKey || !stripePromise) return <KeyMissing />;

  return (
    <motion.section
      className="checkout-panel relative overflow-hidden"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="border-b border-[var(--checkout-line)] px-5 py-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
              {t("method.card")}
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
              {t("card.encrypted")}
            </p>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <StripeErrorBoundary fallback={<CrashFallback />}>
          <Elements stripe={stripePromise} options={options}>
            <CheckoutForm
              returnUrl={returnUrl}
              amount={amount}
              brandColor={brandColor}
              onConfirmedSuccess={onConfirmedSuccess}
            />
          </Elements>
        </StripeErrorBoundary>
      </div>
    </motion.section>
  );
}
