"use client";

import { useRef, useState } from "react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Phone, Loader2, CheckCircle2 } from "lucide-react";
import { BizumLogo, MbWayLogo } from "@/components/checkout/PaymentMethodLogos";
import { merchantButtonStyle } from "@/lib/checkout-theme";
import { useI18n } from "@/lib/i18n";

interface PhonePaymentProps {
  method: string;
  brandColor?: string;
  onSubmit: (phone: string) => void;
  isSubmitting: boolean;
  isWaiting: boolean;
}

const METHOD_PLACEHOLDERS: Record<string, string> = {
  mbway: "+351 912 345 678",
  mb_way: "+351 912 345 678",
  bizum: "+34 612 345 678",
};

export function PhonePayment({
  method,
  brandColor,
  onSubmit,
  isSubmitting,
  isWaiting,
}: PhonePaymentProps) {
  const { t, locale } = useI18n();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submittedRef = useRef(false);

  const normalizedMethod = method.toLowerCase().replace(/-/g, "_");
  const isBizum = normalizedMethod === "bizum";
  const accent = brandColor && brandColor !== "#111111" ? brandColor : "#059669";

  function validate(): boolean {
    const cleaned = phone.replace(/[\s\-()]/g, "").trim();
    if (!cleaned) {
      setError(t("phone.required"));
      return false;
    }
    if (!/^\+?\d{7,15}$/.test(cleaned)) {
      setError(t("phone.invalid"));
      return false;
    }
    setError(null);
    return true;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || isWaiting || submittedRef.current) return;
    if (!validate()) return;
    submittedRef.current = true;
    onSubmit(phone.trim());
  }

  const placeholder =
    isBizum && locale === "es"
      ? t("phone.placeholder.es")
      : METHOD_PLACEHOLDERS[normalizedMethod] ?? t("phone.placeholder");

  if (isWaiting) {
    return (
      <motion.div
        className="checkout-panel p-6 sm:p-8"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div className="flex flex-col items-center text-center space-y-5">
          <div
            className="flex items-center justify-center h-16 w-16 rounded-xl border"
            style={{ backgroundColor: `${accent}0D`, borderColor: `${accent}26` }}
          >
            <Phone className="h-7 w-7" style={{ color: accent }} />
          </div>

          <div className="space-y-1.5">
            <p className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              {t("phone.waitingTitle")}
            </p>
            <p className="text-sm text-slate-600 dark:text-zinc-400 max-w-[280px]">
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

          <p className="text-[11px] text-slate-500 dark:text-zinc-400 max-w-[280px]">
            {t("phone.waitingHint")}
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="checkout-panel overflow-hidden"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-4 pb-4 border-b border-slate-100 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 items-center justify-center rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5">
              {isBizum ? <BizumLogo className="h-5" /> : <MbWayLogo className="h-5" />}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                {t("phone.title")}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                {isBizum ? "Bizum" : "MB WAY"}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label
              htmlFor={`phone-${method}`}
              className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400 tracking-wide uppercase"
            >
              {t("phone.title")} <span className="text-red-600">*</span>
            </Label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                id={`phone-${method}`}
                type="tel"
                inputMode="tel"
                placeholder={placeholder}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (error) setError(null);
                  submittedRef.current = false;
                }}
                className="checkout-field h-11 rounded-lg pl-10 text-base sm:text-sm"
                aria-invalid={!!error}
                disabled={isSubmitting}
                autoFocus
              />
            </div>
            {error && (
              <motion.p
                role="alert"
                className="text-[11px] font-medium text-red-600 pl-0.5"
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
              >
                {error}
              </motion.p>
            )}
          </div>

          <Button
            type="submit"
            className="checkout-action h-11 w-full gap-2 rounded-lg text-sm disabled:opacity-60"
            style={merchantButtonStyle(brandColor)}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("phone.submitting")}
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                {t("phone.submit")}
              </>
            )}
          </Button>
        </form>
      </div>
    </motion.div>
  );
}
