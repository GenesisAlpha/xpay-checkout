"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Lock, RotateCcw } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { XPayLogo } from "@/components/brand/XPayLogo";
import { PaymentWall } from "@/components/checkout/PaymentWall";
import { CardPayment } from "@/components/checkout/methods/CardPayment";
import { PhonePayment } from "@/components/checkout/methods/PhonePayment";
import { AsyncPayment } from "@/components/checkout/methods/AsyncPayment";
import { StatusScreen } from "@/components/checkout/StatusScreen";
import { I18nProvider, useI18n } from "@/lib/i18n";
import { getSession, initiatePayment } from "@/lib/api-client";
import { usePolling } from "@/hooks/use-polling";
import { useCheckoutMessages } from "@/hooks/use-checkout-messages";
import type {
  ApiPaymentMethod,
  CheckoutData,
  CheckoutSession,
  CheckoutStep,
  NormalisedInitiateResult,
} from "@/types/checkout";
import {
  formatCurrency,
  isInstantMethodCode,
  isMultibancoCheckoutData,
  isPhoneMethodCode,
  isPixCheckoutData,
  isStripeCheckoutData,
} from "@/types/checkout";

function EmbeddedSkeleton() {
  return (
    <div className="min-h-[100dvh] bg-[#F8FAFC] dark:bg-zinc-950 px-4 py-5">
      <div className="max-w-xl mx-auto space-y-4">
        <div className="rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
          <Skeleton className="h-5 w-40" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

function EmbeddedPaymentInner() {
  const { t } = useI18n();
  const { setTheme } = useTheme();
  const { sessionId } = useParams<{ sessionId: string }>();
  const searchParams = useSearchParams();
  const requestedParentOrigin = searchParams.get("parent_origin");
  const requestedTheme = searchParams.get("theme");
  const returnedFromProvider =
    searchParams.get("return") === "1" ||
    searchParams.get("status") === "success" ||
    Boolean(searchParams.get("payment_intent"));

  const [session, setSession] = useState<CheckoutSession | null>(null);
  const [step, setStep] = useState<CheckoutStep>("loading");
  const [error, setError] = useState<string | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<ApiPaymentMethod | null>(null);
  const [initiating, setInitiating] = useState(false);
  const [initiateError, setInitiateError] = useState<string | null>(null);
  const [initiateResult, setInitiateResult] = useState<NormalisedInitiateResult | null>(null);
  const [phoneSubmitted, setPhoneSubmitted] = useState(false);
  const [customerData, setCustomerData] = useState({ name: "", email: "" });

  const notifyClosed = useCheckoutMessages(session, step, requestedParentOrigin);
  const inFlightRef = useRef(false);
  const attemptCounterRef = useRef(1);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!sessionId) return;
      try {
        const data = await getSession(sessionId);
        if (!active) return;

        setSession(data);
        setCustomerData({
          name: String(data.metadata?.customerName ?? ""),
          email: String(data.metadata?.customerEmail ?? ""),
        });
        const merchantTheme = String(data.metadata?.theme ?? "").toLowerCase();
        setTheme(requestedTheme === "dark" || merchantTheme === "dark" ? "dark" : "light");

        const status = data.status;
        if (["paid", "completed", "succeeded"].includes(status)) {
          setStep("success");
        } else if (status === "expired") {
          setStep("expired");
        } else if (["cancelled", "canceled"].includes(status)) {
          setStep("cancelled");
        } else if (status === "processing") {
          setStep("processing");
        } else if (status === "failed") {
          setInitiateError(
            data.failureReason ||
              "O pagamento anterior não foi concluído. Confirme os dados e tente novamente."
          );
          setStep("checkout");
        } else if (data.activeAction && isMultibancoCheckoutData(data.activeAction)) {
          const mbMethod =
            data.paymentMethods?.find((m) => m.code.toLowerCase() === "multibanco") ?? {
              code: "multibanco",
              label: "Multibanco",
            };
          setSelectedMethod(mbMethod);
          setInitiateResult({ gateway: "STRIPE", checkoutData: data.activeAction });
          setStep("checkout");
        } else if (returnedFromProvider) {
          setStep("processing");
        } else {
          setStep("checkout");
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : t("error.loadFailed"));
        setStep("error");
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [sessionId, requestedTheme, returnedFromProvider, setTheme, t]);

  const selectedCode = selectedMethod?.code?.toLowerCase().replace(/-/g, "_") || "";
  const pollingEnabled =
    step === "awaiting" ||
    step === "processing" ||
    (step === "checkout" && (selectedCode === "multibanco" || selectedCode === "pix") && Boolean(initiateResult));

  const handleSuccess = useCallback(() => {
    setStep("success");
  }, []);

  const handleCancelled = useCallback(() => {
    setStep("cancelled");
  }, []);

  usePolling({
    sessionId: sessionId || "",
    enabled: pollingEnabled,
    interval: 3000,
    maxAttempts: 200,
    onSuccess: handleSuccess,
    onExpired: () => setStep("expired"),
    onCancelled: handleCancelled,
    onError: (message) => {
      if (message === "Polling timeout") {
        setError("Tempo limite de confirmação excedido. Atualize a página para consultar o estado do pagamento.");
        setStep("error");
        return;
      }
      if (message.startsWith("Declined: ")) {
        setInitiateError(message.slice("Declined: ".length));
      } else if (message.startsWith("Status:")) {
        setInitiateError("Pagamento não concluído. Confirme os dados e tente novamente.");
      } else {
        return;
      }
      setSelectedMethod(null);
      setInitiateResult(null);
      setPhoneSubmitted(false);
      inFlightRef.current = false;
      setStep("checkout");
    },
  });

  const checkoutReturnUrl = useMemo(() => {
    if (typeof window === "undefined" || !sessionId) return undefined;
    const url = new URL(`/embed/${sessionId}`, window.location.origin);
    url.searchParams.set("return", "1");
    if (requestedParentOrigin) url.searchParams.set("parent_origin", requestedParentOrigin);
    if (requestedTheme) url.searchParams.set("theme", requestedTheme);
    return url.toString();
  }, [sessionId, requestedParentOrigin, requestedTheme]);

  const doInitiate = useCallback(
    async (methodCode: string, phone?: string) => {
      if (!session || !sessionId || inFlightRef.current) return;

      inFlightRef.current = true;
      setInitiating(true);
      setInitiateError(null);

      const normalizedCode = methodCode.toLowerCase().replace(/-/g, "_");
      const idempotencyKey = `xpay_emb_${sessionId}_${normalizedCode}_a${attemptCounterRef.current}`;

      try {
        const result = await initiatePayment({
          sessionId,
          paymentMethod: methodCode,
          returnUrl: checkoutReturnUrl,
          idempotencyKey,
          customer: {
            name: customerData.name,
            email: customerData.email,
            ...(phone ? { phone } : {}),
          },
        });
        setInitiateResult(result);
        if (isPhoneMethodCode(methodCode) && !isStripeCheckoutData(result.checkoutData)) {
          setStep("awaiting");
        }
      } catch (err) {
        setInitiateError(err instanceof Error ? err.message : t("error.initiateFailed"));
        setSelectedMethod(null);
        setInitiateResult(null);
        setPhoneSubmitted(false);
        attemptCounterRef.current += 1;
      } finally {
        inFlightRef.current = false;
        setInitiating(false);
      }
    },
    [checkoutReturnUrl, customerData, sessionId, session, t]
  );

  const handleSelectMethod = useCallback(
    (method: ApiPaymentMethod) => {
      if (inFlightRef.current) return;
      setSelectedMethod(method);
      setInitiateResult(null);
      setInitiateError(null);
      setPhoneSubmitted(false);
      if (isInstantMethodCode(method.code)) void doInitiate(method.code);
    },
    [doInitiate]
  );

  const handleReset = useCallback(() => {
    attemptCounterRef.current += 1;
    inFlightRef.current = false;
    setSelectedMethod(null);
    setInitiateResult(null);
    setInitiateError(null);
    setPhoneSubmitted(false);
    setStep("checkout");
  }, []);

  const closeVoucher = useCallback(() => {
    if (!notifyClosed()) setStep("processing");
  }, [notifyClosed]);

  if (step === "loading") return <EmbeddedSkeleton />;

  const brandColor = session?.primaryColor || "#059669";
  if (step === "error" || !session) {
    return (
      <div className="min-h-[100dvh] bg-[#F8FAFC] dark:bg-zinc-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <StatusScreen
            step="error"
            brandColor={brandColor}
            errorMessage={error || t("error.notFound")}
            onRetry={() => window.location.reload()}
          />
        </div>
      </div>
    );
  }
  if (step === "expired") {
    return (
      <div className="min-h-[100dvh] bg-[#F8FAFC] dark:bg-zinc-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <StatusScreen step="expired" brandColor={brandColor} />
        </div>
      </div>
    );
  }
  if (step === "success") {
    return (
      <div className="min-h-[100dvh] bg-[#F8FAFC] dark:bg-zinc-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-zinc-900">
          <StatusScreen
            step="success"
            brandColor={brandColor}
            storeName={session.storeName}
            autoReturnSeconds={session.autoReturnSeconds}
            onClose={notifyClosed}
          />
        </div>
      </div>
    );
  }
  if (step === "processing" || step === "awaiting" || step === "cancelled") {
    return (
      <div className="min-h-[100dvh] bg-[#F8FAFC] dark:bg-zinc-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <StatusScreen
            step={step}
            brandColor={brandColor}
            storeName={session.storeName}
            onRetry={handleReset}
          />
        </div>
      </div>
    );
  }

  const amountText = formatCurrency(session.amount, session.currency);
  const checkoutData: CheckoutData | null = initiateResult?.checkoutData ?? null;
  const multibancoData =
    checkoutData && isMultibancoCheckoutData(checkoutData) ? checkoutData : null;
  const pixData = checkoutData && isPixCheckoutData(checkoutData) ? checkoutData : null;
  const stripeData =
    checkoutData && !multibancoData && isStripeCheckoutData(checkoutData) ? checkoutData : null;
  const isLocked = initiating || Boolean(initiateResult) || phoneSubmitted;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F8FAFC] dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 px-3 sm:px-4 py-3 sm:py-5">
      <main className="flex-1 max-w-xl mx-auto w-full space-y-4">
        <PaymentWall
          paymentMethods={session.paymentMethods ?? []}
          enabled
          selectedMethodCode={selectedMethod?.code ?? null}
          locked={isLocked}
          onSelectMethod={handleSelectMethod}
          brandColor={brandColor}
        />

        <AnimatePresence>
          {initiating && (
            <motion.div
              className="rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 flex flex-col items-center justify-center space-y-3"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              <div className="h-8 w-8 rounded-full border-2 border-emerald-600/25 border-t-emerald-600 animate-spin" />
              <p className="text-sm text-slate-600 dark:text-zinc-400">{t("initiate.processing")}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {initiateError && !initiating && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 p-4"
          >
            <p className="text-sm font-medium text-red-700 dark:text-red-400">{initiateError}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3 h-9 text-xs gap-1.5 rounded-lg bg-white dark:bg-zinc-900"
              onClick={handleReset}
            >
              <RotateCcw className="h-3 w-3" />
              {t("error.tryAgain")}
            </Button>
          </div>
        )}

        <AnimatePresence mode="wait">
          {selectedMethod &&
            isPhoneMethodCode(selectedMethod.code) &&
            !stripeData &&
            !initiating &&
            step === "checkout" && (
              <motion.div
                key="phone-payment"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
              >
                <PhonePayment
                  method={selectedMethod.code}
                  brandColor={brandColor}
                  onSubmit={(phone) => {
                    if (inFlightRef.current) return;
                    setPhoneSubmitted(true);
                    void doInitiate(selectedMethod.code, phone);
                  }}
                  isSubmitting={initiating}
                  isWaiting={phoneSubmitted}
                />
              </motion.div>
            )}

          {selectedMethod && stripeData && !initiating && (
            <motion.div
              key={`stripe-${selectedMethod.code}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              <CardPayment
                clientSecret={stripeData.clientSecret}
                publicKey={stripeData.publicKey}
                returnUrl={checkoutReturnUrl || window.location.href}
                brandColor={brandColor}
                amount={amountText}
                onConfirmedSuccess={() => setStep("processing")}
              />
            </motion.div>
          )}

          {selectedCode === "pix" && pixData && !stripeData && !initiating && (
            <motion.div
              key="pix-payment"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              <AsyncPayment
                data={pixData}
                session={session}
                brandColor={brandColor}
                variant="pix"
                onClose={handleReset}
              />
            </motion.div>
          )}

          {multibancoData && !initiating && (
            <motion.div
              key="multibanco-payment"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              <AsyncPayment
                data={multibancoData}
                session={session}
                brandColor={brandColor}
                variant="multibanco"
                onClose={closeVoucher}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="mt-5 pt-3 border-t border-slate-200/80 dark:border-zinc-800 flex items-center justify-center gap-2 text-[10.5px] text-slate-500 dark:text-zinc-400">
        <Lock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
        <span>{t("footer.poweredBy")}</span>
        <XPayLogo variant="compact" size="xs" animated={false} />
      </footer>
    </div>
  );
}

export default function EmbeddedCheckoutEntry() {
  return (
    <Suspense fallback={<EmbeddedSkeleton />}>
      <I18nProvider>
        <EmbeddedPaymentInner />
      </I18nProvider>
    </Suspense>
  );
}
