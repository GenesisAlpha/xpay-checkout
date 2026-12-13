"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  RotateCcw,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import type { CheckoutStep } from "@/types/checkout";

const fadeSlideUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const },
};

function SuccessCheckmark({ brandColor }: { brandColor: string }) {
  const accent = brandColor && brandColor !== "#111111" ? brandColor : "#059669";
  return (
    <motion.div
      className="relative flex items-center justify-center"
      initial={{ opacity: 0, scale: 0.88 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      <div
        className="flex items-center justify-center h-20 w-20 rounded-full border"
        style={{ backgroundColor: `${accent}12`, borderColor: `${accent}30` }}
      >
        <CheckCircle2 className="h-10 w-10" style={{ color: accent }} />
      </div>
    </motion.div>
  );
}

function ProcessingScreen() {
  const { t } = useI18n();

  return (
    <motion.div
      className="flex flex-col items-center justify-center py-12 sm:py-14 text-center space-y-5 px-4"
      {...fadeSlideUp}
    >
      <div className="h-16 w-16 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center">
        <Loader2 className="h-7 w-7 motion-safe:animate-spin text-[var(--checkout-emphasis)]" />
      </div>

      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-zinc-100">
          {t("status.processing")}
        </h2>
        <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-[280px]">
          {t("status.processingDesc")}
        </p>
      </div>
    </motion.div>
  );
}

function AwaitingScreen({ brandColor }: { brandColor: string }) {
  const { t } = useI18n();
  const accent = brandColor && brandColor !== "#111111" ? brandColor : "#059669";

  return (
    <motion.div
      className="flex flex-col items-center justify-center py-12 sm:py-14 text-center space-y-5 px-4"
      {...fadeSlideUp}
    >
      <div
        className="h-16 w-16 rounded-full flex items-center justify-center border"
        style={{ backgroundColor: `${accent}10`, borderColor: `${accent}26` }}
      >
        <Smartphone className="h-7 w-7" style={{ color: accent }} />
      </div>

      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-zinc-100">
          {t("phone.waitingTitle")}
        </h2>
        <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-[280px]">
          {t("phone.waitingDesc")}
        </p>
      </div>

      <div className="w-52 h-1 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: accent, width: "40%" }}
          animate={{ x: ["-100%", "350%"] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-[260px]">
        {t("phone.waitingHint")}
      </p>
    </motion.div>
  );
}

function ExpiredScreen() {
  const { t } = useI18n();

  const handleNewSession = useCallback(() => {
    window.location.reload();
  }, []);

  return (
    <motion.div
      className="flex flex-col items-center justify-center py-12 sm:py-14 text-center space-y-5 px-4"
      {...fadeSlideUp}
    >
      <div className="h-16 w-16 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex items-center justify-center">
        <Clock className="h-7 w-7 text-amber-600 dark:text-amber-400" />
      </div>

      <div className="space-y-1.5 max-w-sm">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-zinc-100">
          {t("status.expiredTitle")}
        </h2>
        <p className="text-sm text-slate-500 dark:text-zinc-400 leading-relaxed">
          {t("status.expiredDesc")}
        </p>
      </div>

      <Button
        type="button"
        variant="outline"
        className="h-10 gap-2 text-sm font-medium rounded-lg"
        onClick={handleNewSession}
      >
        <RotateCcw className="h-4 w-4" />
        {t("status.refresh")}
      </Button>
    </motion.div>
  );
}

function ErrorScreenContent({
  title,
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  const { t } = useI18n();

  return (
    <motion.div
      className="flex flex-col items-center justify-center py-12 sm:py-14 text-center space-y-5 px-4"
      {...fadeSlideUp}
    >
      <div className="h-16 w-16 rounded-full bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-center justify-center">
        <XCircle className="h-7 w-7 text-red-600 dark:text-red-400" />
      </div>

      <div className="space-y-1.5 max-w-sm">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-zinc-100">
          {title || t("error.title")}
        </h2>
        <p className="text-sm text-slate-500 dark:text-zinc-400 leading-relaxed">{message}</p>
      </div>

      {onRetry && (
        <Button
          type="button"
          variant="outline"
          className="h-10 gap-2 text-sm font-medium rounded-lg"
          onClick={onRetry}
        >
          <RotateCcw className="h-4 w-4" />
          {t("error.tryAgain")}
        </Button>
      )}
    </motion.div>
  );
}

function SuccessScreenContent({
  storeName,
  amount,
  reference,
  brandColor,
  returnUrl,
  autoReturnSeconds = 5,
  onClose,
}: {
  storeName: string;
  amount?: string;
  reference?: string;
  brandColor: string;
  returnUrl?: string;
  autoReturnSeconds?: number;
  onClose?: () => boolean;
}) {
  const { t } = useI18n();
  const initialSeconds = Math.max(2, Math.min(30, autoReturnSeconds));
  const [countdown, setCountdown] = useState(initialSeconds);
  const accent = brandColor && brandColor !== "#111111" ? brandColor : "#059669";

  useEffect(() => {
    if (!returnUrl) return;
    if (countdown <= 0) {
      window.location.href = returnUrl;
      return;
    }
    const timer = setTimeout(() => setCountdown((p) => p - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown, returnUrl]);

  const handleClose = useCallback(() => {
    if (onClose?.()) return;
    if (returnUrl) {
      window.location.href = returnUrl;
    } else {
      try {
        window.close();
      } catch {}
    }
  }, [onClose, returnUrl]);

  const progressPct = ((initialSeconds - countdown) / initialSeconds) * 100;

  return (
    <motion.div
      className="flex flex-col items-center justify-center py-10 sm:py-14 text-center space-y-6 px-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <SuccessCheckmark brandColor={brandColor} />

      <div className="space-y-1.5">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-950 dark:text-zinc-50 tracking-tight">
          {t("success.title")}
        </h1>
        <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
          {t("success.thanks")}{" "}
          <span className="text-slate-900 dark:text-zinc-100 font-semibold">{storeName}</span>.
        </p>
      </div>

      {(amount || reference) && (
        <dl className="grid w-full gap-2.5 rounded-xl border border-[var(--checkout-line)] bg-[var(--checkout-field)] p-4 text-sm">
          {amount && (
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <dt className="checkout-muted">{t("block.order.amount")}</dt>
              <dd className="font-semibold tabular-nums">{amount}</dd>
            </div>
          )}
          {reference && (
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <dt className="checkout-muted">{t("block.order.reference")}</dt>
              <dd className="break-all font-mono text-xs">{reference}</dd>
            </div>
          )}
        </dl>
      )}

      <div className="w-full max-w-[300px] space-y-3.5">
        {returnUrl && (
          <>
            <div className="h-1 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: accent }}
                initial={{ width: "0%" }}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.8, ease: "linear" }}
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
              {t("success.redirecting").replace("{s}", String(countdown))}
            </p>
          </>
        )}

        {(returnUrl || onClose) && (
          <Button
            type="button"
            variant="outline"
            className="w-full h-10 text-xs font-medium rounded-lg"
            onClick={handleClose}
          >
            {returnUrl ? t("success.returnToMerchant") : t("success.closeWindow")}
          </Button>
        )}
      </div>
    </motion.div>
  );
}

interface StatusScreenProps {
  step: CheckoutStep;
  brandColor: string;
  storeName?: string;
  amount?: string;
  reference?: string;
  returnUrl?: string;
  autoReturnSeconds?: number;
  errorMessage?: string | null;
  onRetry?: () => void;
  onClose?: () => boolean;
}

export function StatusScreen({
  step,
  brandColor,
  storeName,
  amount,
  reference,
  returnUrl,
  autoReturnSeconds,
  errorMessage,
  onRetry,
  onClose,
}: StatusScreenProps) {
  const { t } = useI18n();
  return (
    <AnimatePresence mode="wait">
      {step === "processing" && (
        <motion.div key="processing" {...fadeSlideUp}>
          <ProcessingScreen />
        </motion.div>
      )}

      {step === "awaiting" && (
        <motion.div key="awaiting" {...fadeSlideUp}>
          <AwaitingScreen brandColor={brandColor} />
        </motion.div>
      )}

      {step === "expired" && (
        <motion.div key="expired" {...fadeSlideUp}>
          <ExpiredScreen />
        </motion.div>
      )}

      {step === "error" && (
        <motion.div key="error" {...fadeSlideUp}>
          <ErrorScreenContent
            message={errorMessage || t("error.loadFailed")}
            onRetry={onRetry}
          />
        </motion.div>
      )}

      {step === "cancelled" && (
        <motion.div key="cancelled" {...fadeSlideUp}>
          <ErrorScreenContent
            title={t("status.cancelledTitle")}
            message={errorMessage || t("status.cancelledDesc")}
            onRetry={onRetry}
          />
        </motion.div>
      )}

      {step === "success" && (
        <motion.div key="success" {...fadeSlideUp}>
          <SuccessScreenContent
            storeName={storeName || "Store"}
            amount={amount}
            reference={reference}
            brandColor={brandColor}
            returnUrl={returnUrl}
            autoReturnSeconds={autoReturnSeconds}
            onClose={onClose}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
