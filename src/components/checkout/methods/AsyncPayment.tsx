"use client";

import { useState, useEffect, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import {
  Copy,
  Check,
  Clock,
  QrCode,
  Smartphone,
  RefreshCw,
  Shield,
  X,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { MultibancoLogo, PixLogo } from "@/components/checkout/PaymentMethodLogos";
import type {
  CheckoutSession,
  PixCheckoutData,
  MultibancoCheckoutData,
} from "@/types/checkout";
import { formatCurrency, getPixCode, isQrCodeImage } from "@/types/checkout";
import { useI18n } from "@/lib/i18n";

function useCopyToClipboard() {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const copy = useCallback(async (value: string, field: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  }, []);

  return { copiedField, copy };
}

function CopyButton({
  field,
  value,
  copiedField,
  onCopy,
  label,
}: {
  field: string;
  value: string;
  copiedField: string | null;
  onCopy: (value: string, field: string) => void;
  label?: string;
}) {
  const isCopied = copiedField === field;

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-8 px-2.5 gap-1.5 text-xs shrink-0 rounded-md border-slate-200 dark:border-zinc-700"
      onClick={() => onCopy(value, field)}
      aria-label={isCopied ? "Copiado" : `Copiar ${field}`}
    >
      {isCopied ? (
        <>
          <motion.span
            initial={{ scale: 0.5 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 25 }}
          >
            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          </motion.span>
          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
            {label ? "Copiado" : "OK"}
          </span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5 text-slate-500" />
          {label && <span className="text-slate-600 dark:text-zinc-300">{label}</span>}
        </>
      )}
    </Button>
  );
}

function formatMultibancoRef(ref: string): string {
  const digits = ref.replace(/\D/g, "");
  if (digits.length === 9) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 9)}`;
  }
  return ref;
}

function formatExpiryDate(value?: string | number): string | null {
  if (!value) return null;
  const date =
    typeof value === "number"
      ? new Date(value < 1e12 ? value * 1000 : value)
      : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

// ── PIX Payment Display ──

function PixDisplay({
  data,
  session,
  brandColor,
}: {
  data: PixCheckoutData;
  session: CheckoutSession;
  brandColor: string;
}) {
  const { t } = useI18n();
  const pixCode = getPixCode(data);
  const { expiresAt, qrCode } = data;
  const { copiedField, copy } = useCopyToClipboard();

  const [timeLeft, setTimeLeft] = useState<string>("");
  const [isExpired, setIsExpired] = useState(false);
  const [imgError, setImgError] = useState(false);

  const hasQrImage = isQrCodeImage(qrCode) && !imgError;

  useEffect(() => {
    if (!expiresAt) return;
    const target = expiresAt;

    function updateTimer() {
      const diff = new Date(target).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft("00:00");
        setIsExpired(true);
        return;
      }
      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setTimeLeft(
        `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
      );
    }

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 items-center rounded-md border border-[#32BCAD]/30 bg-[#32BCAD]/[0.06] px-2.5">
            <PixLogo className="h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              {t("pix.scanTitle")}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              {t("pix.scanSubtitle")}
            </p>
          </div>
        </div>
        <span className="rounded border border-[#32BCAD]/30 bg-[#32BCAD]/10 px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-[#1f8a7e] dark:text-[#32BCAD]">
          Instant
        </span>
      </div>

      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <motion.div
            className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25 }}
          >
            {hasQrImage ? (
              <img
                src={qrCode}
                alt="QR Code PIX"
                className="w-[180px] h-[180px] sm:w-[200px] sm:h-[200px] object-contain"
                onError={() => setImgError(true)}
              />
            ) : (
              <QRCodeSVG
                value={pixCode}
                size={200}
                level="H"
                includeMargin={false}
                fgColor="#0f172a"
                bgColor="#ffffff"
              />
            )}
          </motion.div>

          <AnimatePresence>
            {isExpired && (
              <motion.div
                className="absolute inset-0 bg-white/95 dark:bg-zinc-900/95 rounded-xl flex flex-col items-center justify-center gap-2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <Clock className="h-6 w-6 text-red-600" />
                <p className="text-sm font-medium text-red-600">{t("pix.qrExpired")}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="text-center space-y-1">
          <div className="flex items-center justify-center gap-2">
            <QrCode className="h-4 w-4" style={{ color: brandColor }} />
            <p className="text-sm font-medium text-foreground">{t("pix.scanTitle")}</p>
          </div>
          <p className="text-xs text-muted-foreground">{t("pix.scanSubtitle")}</p>
        </div>
      </div>

      <div className="flex items-center justify-center gap-3">
        {expiresAt && (
          <span
            className={`text-[11px] font-mono font-medium px-2.5 py-1 rounded-md border tabular-nums ${
              isExpired
                ? "text-red-700 border-red-200 bg-red-50"
                : "text-slate-600 border-slate-200 bg-slate-50"
            }`}
          >
            <Clock className="inline h-3 w-3 mr-1" />
            {isExpired ? t("pix.expired") : timeLeft}
          </span>
        )}
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-slate-900 tabular-nums">
          {formatCurrency(session.amount, session.currency)}
        </span>
      </div>

      {pixCode && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-slate-500" />
            <p className="text-sm font-medium text-foreground">{t("pix.copyTitle")}</p>
          </div>
          <div className="flex gap-2">
            <div className="flex-1 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg px-3.5 py-2.5 text-[11px] sm:text-xs text-slate-700 dark:text-zinc-300 font-mono truncate select-all min-w-0">
              {pixCode}
            </div>
            <CopyButton
              field="pix"
              value={pixCode}
              copiedField={copiedField}
              onCopy={copy}
              label={t("pix.copy")}
            />
          </div>
        </div>
      )}

      {isExpired && (
        <Button
          type="button"
          variant="outline"
          className="w-full h-11 text-sm font-semibold gap-2 rounded-lg"
          onClick={() => window.location.reload()}
        >
          <RefreshCw className="h-4 w-4" />
          {t("pix.generateNew")}
        </Button>
      )}

      <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-slate-500">
        <Shield className="h-3.5 w-3.5 text-emerald-600" />
        <p>{t("pix.autoRefresh")}</p>
      </div>
    </div>
  );
}

// ── Multibanco Payment Display (Stripe next_action.multibanco_display_details & SIBS) ──

function MultibancoDisplay({
  data,
  session,
  onClose,
}: {
  data: MultibancoCheckoutData;
  session: CheckoutSession;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { copiedField, copy } = useCopyToClipboard();

  const amountValue = data.amount > 0 ? data.amount : session.amount;
  const currency = data.currency || session.currency || "EUR";
  const formattedExpiry = formatExpiryDate(data.expiresAt ?? session.expiresAt);

  const rows = [
    {
      key: "entity",
      label: t("multibanco.entity") || "Entidade",
      display: data.entity,
      copyValue: data.entity.replace(/\s+/g, ""),
      mono: true,
    },
    {
      key: "ref",
      label: t("multibanco.reference") || "Referência",
      display: formatMultibancoRef(data.reference),
      copyValue: data.reference.replace(/\s+/g, ""),
      mono: true,
    },
    {
      key: "amount",
      label: t("multibanco.amount") || "Montante",
      display: formatCurrency(amountValue, currency),
      copyValue: amountValue.toFixed(2),
      mono: false,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-zinc-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center h-11 px-2.5 rounded-lg border border-[#004B8D]/25 bg-[#004B8D]/[0.05]">
            <MultibancoLogo className="h-7" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              {t("multibanco.title")}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              {t("multibanco.hint")}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 px-2 py-1 text-[10px] font-medium text-emerald-800 dark:text-emerald-300 shrink-0">
          <Loader2 className="h-3 w-3 animate-spin" />
          A aguardar
        </span>
      </div>

      {/* Entity / Reference / Amount */}
      <div className="space-y-2.5">
        {rows.map((item, i) => (
          <motion.div
            key={item.key}
            className="flex items-center justify-between p-3.5 rounded-lg bg-slate-50/80 dark:bg-zinc-950/60 border border-slate-200/80 dark:border-zinc-800"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.04 * (i + 1), duration: 0.2 }}
          >
            <div className="min-w-0">
              <p className="text-[10px] text-slate-500 dark:text-zinc-400 uppercase tracking-[0.12em] font-semibold">
                {item.label}
              </p>
              <p
                className={`text-lg sm:text-xl font-bold text-slate-950 dark:text-zinc-50 mt-0.5 tracking-wide tabular-nums ${
                  item.mono ? "font-mono" : ""
                }`}
              >
                {item.display}
              </p>
            </div>
            <CopyButton
              field={item.key}
              value={item.copyValue}
              copiedField={copiedField}
              onCopy={copy}
            />
          </motion.div>
        ))}

        {formattedExpiry && (
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-zinc-400">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              Validade
            </span>
            <span className="font-mono font-medium text-slate-800 dark:text-zinc-200 tabular-nums">
              {formattedExpiry}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        {data.hostedVoucherUrl && (
          <Button
            type="button"
            variant="default"
            className="flex-1 h-10 text-xs font-semibold gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white"
            asChild
          >
            <a href={data.hostedVoucherUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5" />
              Abrir Comprovativo
            </a>
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          className="flex-1 h-10 text-xs font-medium gap-1.5 rounded-lg border-slate-200 dark:border-zinc-700"
          onClick={onClose}
        >
          <X className="h-3.5 w-3.5" />
          {t("multibanco.close")}
        </Button>
      </div>

      <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-slate-500 dark:text-zinc-400">
        <Shield className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
        <p>Esta página atualiza automaticamente assim que o pagamento for confirmado.</p>
      </div>
    </div>
  );
}

// ── Main Async Payment Component ──

interface AsyncPaymentProps {
  data: PixCheckoutData | MultibancoCheckoutData;
  session: CheckoutSession;
  brandColor: string;
  variant: "pix" | "multibanco";
  onClose?: () => void;
}

export function AsyncPayment({
  data,
  session,
  brandColor,
  variant,
  onClose,
}: AsyncPaymentProps) {
  return (
    <motion.div
      className="rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="p-5 sm:p-6">
        {variant === "pix" ? (
          <PixDisplay
            data={data as PixCheckoutData}
            session={session}
            brandColor={brandColor}
          />
        ) : (
          <MultibancoDisplay
            data={data as MultibancoCheckoutData}
            session={session}
            onClose={onClose ?? (() => {})}
          />
        )}
      </div>
    </motion.div>
  );
}
