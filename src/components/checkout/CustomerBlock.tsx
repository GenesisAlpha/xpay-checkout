"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserRound } from "lucide-react";
import { useI18n } from "@/lib/i18n";

interface CustomerBlockProps {
  initialName?: string;
  initialEmail?: string;
  requireDocument?: boolean;
  locked?: boolean;
  onValidityChange: (isValid: boolean, data: { name: string; email: string; document?: string }) => void;
}

type Field = "name" | "email" | "document";

function maskCpf(digits: string): string {
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 9)]
    .filter(Boolean)
    .join(".") + (digits.length > 9 ? "-" + digits.slice(9, 11) : "");
}

export function CustomerBlock({
  initialName = "",
  initialEmail = "",
  requireDocument = false,
  locked = false,
  onValidityChange,
}: CustomerBlockProps) {
  const { t } = useI18n();
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [document, setDocument] = useState("");
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const errors: Partial<Record<Field, string>> = {
    name: !trimmedName ? t("block.customer.nameRequired")
      : trimmedName.length < 2 ? t("block.customer.nameMin") : undefined,
    email: !trimmedEmail ? t("block.customer.emailRequired")
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) ? t("block.customer.emailInvalid") : undefined,
    document: requireDocument && document.length !== 11
      ? t(document ? "block.customer.documentInvalid" : "block.customer.documentRequired") : undefined,
  };
  const valid = !errors.name && !errors.email && !errors.document;

  useEffect(() => {
    onValidityChange(valid, {
      name: trimmedName,
      email: trimmedEmail,
      ...(requireDocument && document ? { document } : {}),
    });
  }, [valid, trimmedName, trimmedEmail, document, requireDocument, onValidityChange]);

  const control = (field: Field) => ({
    id: `customer-${field}`,
    onBlur: () => setTouched((previous) => ({ ...previous, [field]: true })),
    "aria-invalid": Boolean(touched[field] && errors[field]),
    "aria-describedby": touched[field] && errors[field] ? `customer-${field}-error` : undefined,
    className: "checkout-field min-h-11 rounded-[10px] px-3 text-base sm:text-sm",
    disabled: locked,
    required: true,
  });

  function errorMessage(field: Field) {
    return touched[field] && errors[field] && (
      <p id={`customer-${field}-error`} className="text-xs text-red-700 dark:text-red-300">
        {errors[field]}
      </p>
    );
  }

  return (
    <section className="checkout-panel p-4 sm:p-6" aria-labelledby="customer-title">
      <header className="flex items-center gap-3">
        <span className="checkout-section-icon">
          <UserRound className="size-4" aria-hidden="true" />
        </span>
        <h2 id="customer-title" className="text-base font-semibold tracking-tight sm:text-lg">
          {t("block.customer.title")}
        </h2>
      </header>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="customer-name">{t("block.customer.name")}</Label>
          <Input {...control("name")} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
          {errorMessage("name")}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="customer-email">{t("block.customer.email")}</Label>
          <Input {...control("email")} type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
          {errorMessage("email")}
        </div>

        {requireDocument && (
          <div className="grid gap-1.5">
            <Label htmlFor="customer-document">{t("block.customer.document")}</Label>
            <Input
              {...control("document")}
              inputMode="numeric"
              autoComplete="off"
              maxLength={14}
              value={maskCpf(document)}
              onChange={(event) => setDocument(event.target.value.replace(/\D/g, "").slice(0, 11))}
            />
            {errorMessage("document")}
          </div>
        )}
      </div>
    </section>
  );
}
