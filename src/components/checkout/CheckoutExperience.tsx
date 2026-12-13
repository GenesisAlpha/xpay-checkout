"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { useParams, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Lock, RotateCcw, X } from "lucide-react";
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
import { merchantButtonStyle } from "@/lib/checkout-theme";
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
    <div className="checkout-shell flex min-h-screen flex-col">
      <div className="checkout-brand-rule" />
      <header className="checkout-header sticky top-0 z-20">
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
          <div className="lg:col-span-5 checkout-panel space-y-4 p-6">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-6 w-48" />
          </div>
          <div className="lg:col-span-7 space-y-5">
            <div className="checkout-panel space-y-4 p-6">
              <Skeleton className="h-5 w-40" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Skeleton className="h-11 w-full rounded-lg" />
                <Skeleton className="h-11 w-full rounded-lg" />
              </div>
            </div>
            <div className="checkout-panel space-y-4 p-6">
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

type CheckoutMode = "hosted" | "embedded";

function CheckoutPageInner({ mode, sessionId }: { mode: CheckoutMode; sessionId: string }) {
  const { t, locale } = useI18n();
  const { resolvedTheme, setTheme } = useTheme();
  const searchParams = useSearchParams();

  const embeddedAlias = searchParams.get("embedded") === "1";
  const embedded = mode === "embedded" || embeddedAlias;
  const requestedTheme = searchParams.get("theme");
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
  const translate = useEffectEvent((key: string) => t(key));

  useEffect(() => {
    const theme = requestedTheme === "dark" || requestedTheme === "light"
      ? requestedTheme
      : session?.theme ?? "light";
    setTheme(theme);
  }, [requestedTheme, session?.theme, setTheme]);

  useEffect(() => {
    let active = true;

    const request = new AbortController();

    async function load() {
      if (!sessionId) return;

      try {
        const data = await getSession(sessionId, request.signal);
        if (!active) return;

        setSession(data);
        const status = data.status;

        if (["paid", "completed", "succeeded"].includes(status)) {
          setStep("success");
        } else if (status === "expired") {
          setStep("expired");
        } else if (["cancelled", "canceled"].includes(status)) {
          setStep("cancelled");
        } else if (status === "failed") {
          setInitiateError(
            data.failureReason || translate("status.declined")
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
        } else if (status === "processing" || returnedFromProvider) {
          setStep("processing");
        } else {
          setStep("checkout");
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : translate("error.loadFailed"));
        setStep("error");
      }
    }

    void load();
    return () => {
      active = false;
      request.abort();
    };
  }, [sessionId, returnedFromProvider]);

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
        setError(t("status.timeout"));
        setStep("error");
        return;
      }
      if (message.startsWith("Declined: ")) {
        setInitiateError(message.slice("Declined: ".length));
      } else if (message.startsWith("Status:")) {
        setInitiateError(t("status.declined"));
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
    const segment = mode === "embedded" ? "embed" : "pay";
    const url = new URL(`/${segment}/${sessionId}`, window.location.origin);
    url.searchParams.set("return", "1");
    if (embeddedAlias) url.searchParams.set("embedded", "1");
    if (requestedTheme === "dark" || requestedTheme === "light") url.searchParams.set("theme", requestedTheme);
    if (requestedParentOrigin) url.searchParams.set("parent_origin", requestedParentOrigin);
    return url.toString();
  }, [mode, embeddedAlias, sessionId, requestedParentOrigin, requestedTheme]);

  const doInitiate = useCallback(
    async (methodCode: string, phone?: string) => {
      const normalizedCode = methodCode.toLowerCase().replace(/-/g, "_");
      if (!session || !sessionId || !customerValid || inFlightRef.current) return;
      if (normalizedCode === "pix" && customerData.document?.length !== 11) return;

      inFlightRef.current = true;
      setInitiating(true);
      setInitiateError(null);

      const prefix = mode === "embedded" ? "xpay_emb" : "xpay_chk";
      const idempotencyKey = `${prefix}_${sessionId}_${normalizedCode}_a${attemptCounterRef.current}`;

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
    [checkoutReturnUrl, customerData, customerValid, mode, sessionId, session, t]
  );

  const handleSelectMethod = useCallback(
    (method: ApiPaymentMethod) => {
      if (inFlightRef.current) return;
      setSelectedMethod(method);
      setInitiateResult(null);
      setInitiateError(null);
      setPhoneSubmitted(false);
    },
    []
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

  const brandColor = session?.primaryColor ?? (resolvedTheme === "dark" ? "#A8F000" : "#417900");
  const paymentMethods = session?.paymentMethods ?? [];
  const statusScreen = step !== "checkout" || !session;

  if (statusScreen) {
    return (
      <CheckoutFrame embedded={embedded}>
        <CheckoutHeader session={session} embedded={embedded} onClose={notifyClosed} />
        <main className="grid flex-1 place-items-center px-4 py-8" aria-live="polite">
          <div className="checkout-panel w-full max-w-lg">
            <StatusScreen
              step={session ? step : "error"}
              brandColor={brandColor}
              storeName={session?.storeName}
              amount={session ? formatCurrency(session.amount, session.currency, locale) : undefined}
              reference={session?.reference}
              returnUrl={embedded ? undefined : session?.returnUrl}
              autoReturnSeconds={session?.autoReturnSeconds}
              errorMessage={step === "error" ? error || t("error.notFound") : undefined}
              onClose={embedded ? notifyClosed : undefined}
              onRetry={step === "cancelled" ? handleReset : () => window.location.reload()}
            />
          </div>
        </main>
        <CheckoutFooter embedded={embedded} />
      </CheckoutFrame>
    );
  }

  const amountText = formatCurrency(session.amount, session.currency, locale);
  const checkoutData: CheckoutData | null = initiateResult?.checkoutData ?? null;
  const multibancoData =
    checkoutData && isMultibancoCheckoutData(checkoutData) ? checkoutData : null;
  const pixData = checkoutData && isPixCheckoutData(checkoutData) ? checkoutData : null;
  const stripeData =
    checkoutData && !multibancoData && isStripeCheckoutData(checkoutData) ? checkoutData : null;
  const isLocked = initiating || Boolean(initiateResult) || phoneSubmitted;
  const initialName = String(session.metadata?.customerName ?? "");
  const initialEmail = String(session.metadata?.customerEmail ?? "");
  const requireCpf = selectedCode === "pix";

  const paymentColumn = (
    <div className="space-y-4 sm:space-y-5">
      {paymentMethods.length > 0 && (
        <CustomerBlock
          key={`${session.sessionId}:${initialName}:${initialEmail}`}
          locked={isLocked}
          initialName={initialName}
          initialEmail={initialEmail}
          requireDocument={requireCpf}
          onValidityChange={handleCustomerValidityChange}
        />
      )}

      <PaymentWall
        paymentMethods={paymentMethods}
        selectedMethodCode={selectedMethod?.code ?? null}
        locked={isLocked}
        onSelectMethod={handleSelectMethod}
      >
        {selectedMethod && isInstantMethodCode(selectedMethod.code) && !isLocked && (
          <Button
            type="button"
            className="checkout-action min-h-11 w-full justify-between"
            disabled={!customerValid}
            style={merchantButtonStyle(session.primaryColor)}
            onClick={() => void doInitiate(selectedMethod.code)}
          >
            {t("block.payment.continue")}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Button>
        )}
      </PaymentWall>

      <AnimatePresence>
        {initiating && (
          <motion.div
            className="checkout-panel flex flex-col items-center justify-center space-y-3 p-8"
            role="status"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
          >
            <div className="size-8 rounded-full border-2 border-[var(--checkout-line)] border-t-[var(--checkout-emphasis)] motion-safe:animate-spin" />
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
          customerValid &&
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
                brandColor={session.primaryColor}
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
              brandColor={session.primaryColor}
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
      <CheckoutHeader session={session} embedded={embedded} onClose={notifyClosed} />
      <main
        className={`mx-auto w-full flex-1 px-4 sm:px-6 ${embedded ? "max-w-[540px] py-5" : "max-w-[1184px] py-7 sm:py-12"}`}
        lang={locale}
      >
        {!embedded && (
          <h1 className="mb-5 text-[clamp(1.65rem,4vw,2.45rem)] font-semibold leading-tight tracking-[-0.054em] sm:mb-7">
            {t("header.secure")}
          </h1>
        )}
        <div className={`grid min-w-0 gap-4 sm:gap-5 ${embedded ? "" : "lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-start lg:gap-6"}`}>
          <div className={embedded ? "" : "lg:sticky lg:top-24"}>
            <OrderBlock session={session} onExpire={() => setStep("expired")} />
          </div>
          {paymentColumn}
        </div>
      </main>
      <CheckoutFooter embedded={embedded} />
    </CheckoutFrame>
  );
}

function CheckoutFrame({ embedded, children }: { embedded: boolean; children: React.ReactNode }) {
  const { locale } = useI18n();
  return (
    <div lang={locale} className="checkout-shell flex min-h-[100dvh] flex-col">
      {!embedded && <div className="checkout-brand-rule shrink-0" aria-hidden="true" />}
      {children}
    </div>
  );
}

function CheckoutHeader({
  session,
  embedded,
  onClose,
}: {
  session: CheckoutSession | null;
  embedded: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const returnUrl = session?.returnUrl;
  const canClose = Boolean(session && (embedded || returnUrl));

  return (
    <header className="checkout-header sticky top-0 z-20">
      <div className={`${embedded ? "max-w-[540px]" : "max-w-[1184px]"} mx-auto flex min-h-14 items-center justify-between gap-3 px-4 sm:px-6`}>
        <XPayLogo variant="compact" size={embedded ? "sm" : "md"} animated={false} />
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="checkout-muted hidden items-center gap-1.5 text-xs sm:inline-flex">
            <Lock className="size-3.5 text-[var(--checkout-emphasis)]" aria-hidden="true" />
            {t("header.secure")}
          </span>
          <LanguageSelector />
          {canClose && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("header.close")}
              onClick={() => {
                if (embedded) onClose();
                else if (returnUrl) window.location.assign(returnUrl);
              }}
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

function CheckoutFooter({ embedded }: { embedded: boolean }) {
  const { t } = useI18n();
  return (
    <footer className="mt-auto border-t border-[var(--checkout-line)]">
      <div className={`${embedded ? "max-w-[540px]" : "max-w-[1184px]"} checkout-muted mx-auto flex items-center justify-between px-4 py-3 text-xs sm:px-6`}>
        <div className="flex items-center gap-2">
          <span>{t("footer.poweredBy")}</span>
          <XPayLogo variant="compact" size="xs" animated={false} />
        </div>
        <Lock className="size-3.5 text-[var(--checkout-emphasis)]" aria-hidden="true" />
      </div>
    </footer>
  );
}

function CheckoutRoute({ mode }: { mode: CheckoutMode }) {
  const { sessionId } = useParams<{ sessionId: string }>();
  return <CheckoutPageInner key={sessionId} mode={mode} sessionId={sessionId} />;
}

export function CheckoutExperience({ mode }: { mode: CheckoutMode }) {
  return (
    <Suspense fallback={<CheckoutSkeleton />}>
      <I18nProvider>
        <CheckoutRoute mode={mode} />
      </I18nProvider>
    </Suspense>
  );
}
