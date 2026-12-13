"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useParams, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Lock, RotateCcw, ShieldCheck, X } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { XPayLogo } from "@/components/brand/XPayLogo";
import { OrderBlock } from "@/components/checkout/OrderBlock";
import { CustomerBlock } from "@/components/checkout/CustomerBlock";
import { PaymentWall } from "@/components/checkout/PaymentWall";
import { CardPayment } from "@/components/checkout/methods/CardPayment";
import { PhonePayment } from "@/components/checkout/methods/PhonePayment";
import { AsyncPayment } from "@/components/checkout/methods/AsyncPayment";
import { StatusScreen } from "@/components/checkout/StatusScreen";
import { LanguageSelector } from "@/components/checkout/LanguageSelector";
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

function CheckoutSkeleton() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-zinc-950">
      <div className="h-[2px] w-full bg-emerald-600" />
      <header className="sticky top-0 z-50 bg-white dark:bg-zinc-950 border-b border-slate-200/90 dark:border-zinc-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <Skeleton className="h-4 w-32" />
          </div>
          <Skeleton className="h-8 w-24 rounded-md" />
        </div>
      </header>
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-5 rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-6 w-48" />
          </div>
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4">
              <Skeleton className="h-5 w-40" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Skeleton className="h-11 w-full rounded-lg" />
                <Skeleton className="h-11 w-full rounded-lg" />
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4">
              <Skeleton className="h-5 w-40" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Skeleton className="h-28 w-full rounded-lg" />
                <Skeleton className="h-28 w-full rounded-lg" />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function CheckoutPageInner() {
  const { t } = useI18n();
  const { setTheme } = useTheme();
  const { sessionId } = useParams<{ sessionId: string }>();
  const searchParams = useSearchParams();

  const embedded = searchParams.get("embedded") === "1";
  const returnedFromProvider =
    searchParams.get("return") === "1" ||
    searchParams.get("status") === "success" ||
    Boolean(searchParams.get("payment_intent"));
  const requestedParentOrigin = searchParams.get("parent_origin");

  const [step, setStep] = useState<CheckoutStep>("loading");
  const [session, setSession] = useState<CheckoutSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [customerValid, setCustomerValid] = useState(false);
  const [customerData, setCustomerData] = useState<{
    name: string;
    email: string;
    document?: string;
  }>({ name: "", email: "" });
  const [selectedMethod, setSelectedMethod] = useState<ApiPaymentMethod | null>(null);
  const [initiating, setInitiating] = useState(false);
  const [initiateError, setInitiateError] = useState<string | null>(null);
  const [initiateResult, setInitiateResult] = useState<NormalisedInitiateResult | null>(null);
  const [phoneSubmitted, setPhoneSubmitted] = useState(false);

  const notifyClosed = useCheckoutMessages(session, step, requestedParentOrigin);
  const inFlightRef = useRef(false);
  const attemptCounterRef = useRef(1);

  useEffect(() => {
    const forcedTheme = searchParams.get("theme");
    const merchantTheme = String(session?.metadata?.theme ?? "").toLowerCase();
    setTheme(forcedTheme === "dark" || merchantTheme === "dark" ? "dark" : "light");
  }, [searchParams, session?.metadata?.theme, setTheme]);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!sessionId) return;

      try {
        const data = await getSession(sessionId);
        if (!active) return;

        setSession(data);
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
          // Recover active Multibanco voucher across page reload
          const mbMethod =
            data.paymentMethods?.find((m) => m.code.toLowerCase() === "multibanco") ?? {
              code: "multibanco",
              label: "Multibanco",
            };
          setSelectedMethod(mbMethod);
          setInitiateResult({ gateway: "STRIPE", checkoutData: data.activeAction });
          setStep("checkout");
        } else if (status === "requires_action" && returnedFromProvider) {
          setStep("processing");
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
  }, [sessionId, returnedFromProvider, t]);

  const handlePollingSuccess = useCallback(() => {
    setStep("success");
  }, []);

  const handlePollingExpired = useCallback(() => {
    setStep("expired");
  }, []);

  const handlePollingCancelled = useCallback(() => {
    setStep("cancelled");
  }, []);

  const selectedCode = selectedMethod?.code?.toLowerCase().replace(/-/g, "_") || "";
  const pollingEnabled =
    step === "awaiting" ||
    step === "processing" ||
    (step === "checkout" && (selectedCode === "multibanco" || selectedCode === "pix") && Boolean(initiateResult));

  usePolling({
    sessionId: sessionId || "",
    enabled: pollingEnabled,
    interval: 3000,
    maxAttempts: 200,
    onSuccess: handlePollingSuccess,
    onExpired: handlePollingExpired,
    onCancelled: handlePollingCancelled,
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

  const handleCustomerValidityChange = useCallback(
    (isValid: boolean, data: { name: string; email: string; document?: string }) => {
      setCustomerValid(isValid);
      setCustomerData(data);
    },
    []
  );

  const checkoutReturnUrl = useMemo(() => {
    if (typeof window === "undefined" || !sessionId) return undefined;
    const url = new URL(`/pay/${sessionId}`, window.location.origin);
    url.searchParams.set("return", "1");
    if (embedded) url.searchParams.set("embedded", "1");
    if (requestedParentOrigin) url.searchParams.set("parent_origin", requestedParentOrigin);
    return url.toString();
  }, [embedded, sessionId, requestedParentOrigin]);

  const doInitiate = useCallback(
    async (methodCode: string, phone?: string) => {
      if (!session || !sessionId || inFlightRef.current) return;

      inFlightRef.current = true;
      setInitiating(true);
      setInitiateError(null);

      const normalizedCode = methodCode.toLowerCase().replace(/-/g, "_");
      const idempotencyKey = `xpay_chk_${sessionId}_${normalizedCode}_a${attemptCounterRef.current}`;

      try {
        const result = await initiatePayment({
          sessionId,
          paymentMethod: methodCode,
          returnUrl: checkoutReturnUrl,
          idempotencyKey,
          customer: {
            name: customerData.name,
            email: customerData.email,
            ...(customerData.document ? { document: customerData.document } : {}),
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
      if (!customerValid || inFlightRef.current) return;
      setSelectedMethod(method);
      setInitiateResult(null);
      setInitiateError(null);
      setPhoneSubmitted(false);
      if (isInstantMethodCode(method.code)) void doInitiate(method.code);
    },
    [customerValid, doInitiate]
  );

  const handlePhoneSubmit = useCallback(
    (phone: string) => {
      if (!selectedMethod || inFlightRef.current) return;
      setPhoneSubmitted(true);
      void doInitiate(selectedMethod.code, phone);
    },
    [doInitiate, selectedMethod]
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

  if (step === "loading") return <CheckoutSkeleton />;

  const brandColor = session?.primaryColor || "#059669";

  if (step === "error" || !session) {
    return (
      <CheckoutFrame embedded={embedded}>
        {!embedded && <MinimalHeader />}
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <StatusScreen
              step="error"
              brandColor={brandColor}
              errorMessage={error || t("error.notFound")}
              onRetry={() => window.location.reload()}
            />
          </div>
        </main>
        {!embedded && <MinimalFooter />}
      </CheckoutFrame>
    );
  }

  if (step === "expired") {
    return (
      <CheckoutFrame embedded={embedded}>
        <CheckoutHeader
          session={session}
          brandColor={brandColor}
          embedded={embedded}
          onClose={notifyClosed}
        />
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <StatusScreen step="expired" brandColor={brandColor} />
          </div>
        </main>
        {!embedded && <MinimalFooter />}
      </CheckoutFrame>
    );
  }

  if (step === "success") {
    return (
      <CheckoutFrame embedded={embedded}>
        <CheckoutHeader
          session={session}
          brandColor={brandColor}
          embedded={embedded}
          onClose={notifyClosed}
        />
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="w-full max-w-md rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-zinc-900 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <StatusScreen
              step="success"
              brandColor={brandColor}
              storeName={session.storeName}
              returnUrl={session.returnUrl}
              autoReturnSeconds={session.autoReturnSeconds}
              onClose={notifyClosed}
            />
          </div>
        </main>
        {!embedded && <MinimalFooter />}
      </CheckoutFrame>
    );
  }

  if (step === "processing" || step === "awaiting" || step === "cancelled") {
    return (
      <CheckoutFrame embedded={embedded}>
        <CheckoutHeader
          session={session}
          brandColor={brandColor}
          embedded={embedded}
          onClose={notifyClosed}
        />
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <StatusScreen
              step={step}
              brandColor={brandColor}
              storeName={session.storeName}
              onRetry={handleReset}
            />
          </div>
        </main>
        {!embedded && <MinimalFooter />}
      </CheckoutFrame>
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
  const initialName = String(session.metadata?.customerName ?? "");
  const initialEmail = String(session.metadata?.customerEmail ?? "");
  const requireCpf = session.currency.toUpperCase() === "BRL" || selectedCode === "pix";

  const paymentColumn = (
    <div className="space-y-4 sm:space-y-5">
      <CustomerBlock
        key={`${session.sessionId}:${initialName}:${initialEmail}`}
        brandColor={brandColor}
        initialName={initialName}
        initialEmail={initialEmail}
        requireDocument={requireCpf}
        onValidityChange={handleCustomerValidityChange}
      />

      <PaymentWall
        paymentMethods={session.paymentMethods ?? []}
        enabled={customerValid}
        selectedMethodCode={selectedMethod?.code ?? null}
        locked={isLocked}
        onSelectMethod={handleSelectMethod}
        brandColor={brandColor}
      />

      <AnimatePresence>
        {initiating && (
          <motion.div
            className="rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 flex flex-col items-center justify-center space-y-3 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
          >
            <div className="h-8 w-8 rounded-full border-2 border-emerald-600/25 border-t-emerald-600 animate-spin" />
            <p className="text-sm font-medium text-slate-600 dark:text-zinc-400">
              {t("initiate.processing")}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {initiateError && !initiating && (
          <motion.div
            role="alert"
            className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 p-4 sm:p-5"
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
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
          </motion.div>
        )}
      </AnimatePresence>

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
                onSubmit={handlePhoneSubmit}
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
    </div>
  );

  return (
    <CheckoutFrame embedded={embedded}>
      <CheckoutHeader
        session={session}
        brandColor={brandColor}
        embedded={embedded}
        onClose={notifyClosed}
      />

      <main className={`flex-1 px-4 sm:px-6 ${embedded ? "py-4 sm:py-5" : "py-6 sm:py-10"}`}>
        {embedded ? (
          <div className="max-w-xl mx-auto w-full space-y-4">
            <OrderBlock
              session={session}
              brandColor={brandColor}
              onExpire={() => setStep("expired")}
            />
            {paymentColumn}
          </div>
        ) : (
          <div className="max-w-5xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <OrderBlock
                session={session}
                brandColor={brandColor}
                onExpire={() => setStep("expired")}
              />
            </div>

            <div className="lg:col-span-7">{paymentColumn}</div>
          </div>
        )}
      </main>

      {!embedded && <MinimalFooter />}
    </CheckoutFrame>
  );
}

function CheckoutFrame({ embedded, children }: { embedded: boolean; children: React.ReactNode }) {
  return (
    <div
      className={`${embedded ? "min-h-[100dvh]" : "min-h-screen"} flex flex-col bg-[#F8FAFC] dark:bg-zinc-950 text-slate-900 dark:text-zinc-100`}
    >
      {!embedded && <div className="h-[2px] w-full bg-emerald-600 shrink-0" />}
      {children}
    </div>
  );
}

function MinimalHeader() {
  return (
    <header className="sticky top-0 z-50 bg-white dark:bg-zinc-950 border-b border-slate-200/90 dark:border-zinc-800">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <XPayLogo variant="compact" size="sm" />
        <div className="flex items-center gap-2">
          <LanguageSelector />
          <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 px-2.5 py-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
            <Lock className="h-3 w-3" />
            <span className="hidden sm:inline">TLS 256-bit</span>
          </div>
        </div>
      </div>
    </header>
  );
}

function CheckoutHeader({
  session,
  brandColor,
  embedded,
  onClose,
}: {
  session: CheckoutSession;
  brandColor: string;
  embedded: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const accent = brandColor && brandColor !== "#111111" ? brandColor : "#0f172a";

  const handleClose = useCallback(() => {
    if (embedded) {
      onClose();
      return;
    }
    if (session.returnUrl) {
      window.location.assign(session.returnUrl);
      return;
    }
    if (window.history.length > 1) window.history.back();
  }, [embedded, onClose, session.returnUrl]);

  return (
    <header className="sticky top-0 z-50 bg-white dark:bg-zinc-950 border-b border-slate-200/90 dark:border-zinc-800">
      <div
        className={`${embedded ? "max-w-xl" : "max-w-5xl"} mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClose}
            className="h-8 w-8 p-0 shrink-0 text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 rounded-md"
            aria-label={t("header.close")}
          >
            <X className="h-4 w-4" />
          </Button>

          {session.logoUrl ? (
            <img
              src={session.logoUrl}
              alt={session.storeName}
              className="h-7 w-auto max-w-[140px] object-contain"
            />
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="h-8 w-8 rounded-lg flex items-center justify-center text-white font-bold text-[10px] shrink-0 tracking-tight"
                style={{ backgroundColor: accent }}
              >
                {session.storeName.slice(0, 2).toUpperCase()}
              </div>
              <span className="font-semibold text-sm text-slate-900 dark:text-zinc-100 truncate">
                {session.storeName}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <LanguageSelector />
          <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 px-2.5 py-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-300 shrink-0">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("header.secure")}</span>
          </div>
        </div>
      </div>
    </header>
  );
}

function MinimalFooter() {
  const { t } = useI18n();
  return (
    <footer className="mt-auto border-t border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-950">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-[11px] text-slate-500 dark:text-zinc-400">
        <div className="flex items-center gap-2">
          <span>{t("footer.poweredBy")}</span>
          <XPayLogo variant="compact" size="xs" animated={false} />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            {t("trust.tls")}
          </span>
          <span className="text-slate-300 dark:text-zinc-700">•</span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            {t("trust.pci")}
          </span>
        </div>
      </div>
    </footer>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<CheckoutSkeleton />}>
      <I18nProvider>
        <CheckoutPageInner />
      </I18nProvider>
    </Suspense>
  );
}
