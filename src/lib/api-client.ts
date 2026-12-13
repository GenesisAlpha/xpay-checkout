// ── API Client for XPay Expert V3 Backend ──
// Payment Orchestration architecture.

import type {
  CheckoutSession,
  SessionMetadata,
  InitiatePaymentRequest,
  CheckoutData,
  MultibancoCheckoutData,
  NormalisedInitiateResult,
} from "@/types/checkout";
import { canRenderCheckoutMethod } from "@/types/checkout";
import { normalizeMerchantColor } from "@/lib/checkout-theme";

const DEFAULT_API_BASE =
  process.env.NODE_ENV === "production"
    ? "https://api.xpay.expert"
    : "http://localhost:8084";

export function normalizeApiBaseUrl(raw?: string): string {
  const base = (raw || DEFAULT_API_BASE).trim();
  return base.replace(/\/+$/, "").replace(/\/api\/v1$/i, "").replace(/\/+$/, "");
}

export function buildApiV1Url(endpoint: string, rawBase?: string): string {
  const base = normalizeApiBaseUrl(rawBase ?? process.env.NEXT_PUBLIC_API_URL);
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return `${base}/api/v1${path}`;
}

const v1 = (endpoint: string) => buildApiV1Url(endpoint);

function optionalString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed && trimmed !== "null" ? trimmed : undefined;
}

function optionalWebUrl(value: unknown): string | undefined {
  const text = optionalString(value);
  if (!text) return undefined;
  try {
    const url = new URL(text);
    return /^https?:$/.test(url.protocol) && !url.username && !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

function optionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function extractMultibancoDetails(
  source: unknown,
  fallbackAmount?: number,
  fallbackCurrency?: string
): MultibancoCheckoutData | undefined {
  if (!source || typeof source !== "object") return undefined;
  const obj = source as Record<string, unknown>;

  const nextAction =
    obj.next_action && typeof obj.next_action === "object"
      ? (obj.next_action as Record<string, unknown>)
      : obj.nextAction && typeof obj.nextAction === "object"
        ? (obj.nextAction as Record<string, unknown>)
        : undefined;

  const details =
    (nextAction?.multibanco_display_details as Record<string, unknown> | undefined) ??
    (nextAction?.multibancoDisplayDetails as Record<string, unknown> | undefined) ??
    (obj.multibanco_display_details as Record<string, unknown> | undefined) ??
    (obj.multibancoDisplayDetails as Record<string, unknown> | undefined) ??
    (obj.entity && obj.reference ? obj : undefined);

  if (!details || typeof details !== "object") return undefined;

  const entity = optionalString(details.entity) ?? (details.entity ? String(details.entity) : undefined);
  const reference =
    optionalString(details.reference) ?? (details.reference ? String(details.reference) : undefined);

  if (!entity || !reference) return undefined;

  const rawExpires = details.expires_at ?? details.expiresAt ?? obj.expiresAt;
  let expiresAt: string | number | undefined;
  if (typeof rawExpires === "number" && Number.isFinite(rawExpires)) {
    // Stripe returns Unix epoch seconds
    expiresAt = rawExpires < 1e12 ? new Date(rawExpires * 1000).toISOString() : new Date(rawExpires).toISOString();
  } else if (typeof rawExpires === "string" && rawExpires.trim()) {
    expiresAt = rawExpires.trim();
  }

  const hostedVoucherUrl =
    optionalWebUrl(details.hosted_voucher_url) ??
    optionalWebUrl(details.hostedVoucherUrl) ??
    optionalWebUrl(obj.hostedVoucherUrl);

  const amount = optionalNumber(details.amount) ?? optionalNumber(obj.amount) ?? fallbackAmount ?? 0;

  return {
    entity,
    reference,
    amount,
    currency: optionalString(details.currency) ?? fallbackCurrency ?? "EUR",
    ...(expiresAt ? { expiresAt } : {}),
    ...(hostedVoucherUrl ? { hostedVoucherUrl } : {}),
    ...(optionalString(obj.providerTxId) ? { providerTxId: optionalString(obj.providerTxId) } : {}),
  };
}

function isMethodOperational(item: Record<string, unknown>): boolean {
  if (item.enabled === false) return false;
  if (item.operational === false) return false;
  if (item.available === false) return false;
  const status = optionalString(item.status)?.toLowerCase();
  if (status && ["disabled", "inactive", "unavailable", "coming_soon", "pending"].includes(status)) {
    return false;
  }
  return true;
}

function normalizeSession(
  raw: Record<string, unknown>,
  fallbackId: string
): CheckoutSession {
  const rawMetadata =
    raw.metadata && typeof raw.metadata === "object"
      ? (raw.metadata as Record<string, unknown>)
      : {};

  const rawCustomer =
    raw.customer && typeof raw.customer === "object"
      ? (raw.customer as Record<string, unknown>)
      : {};

  const customerName =
    optionalString(rawCustomer.name) ??
    optionalString(raw.customerName) ??
    optionalString(rawMetadata.customerName);

  const customerEmail =
    optionalString(rawCustomer.email) ??
    optionalString(raw.customerEmail) ??
    optionalString(rawMetadata.customerEmail);

  const metadata: SessionMetadata = {
    ...rawMetadata,
    ...(customerName ? { customerName } : {}),
    ...(customerEmail ? { customerEmail } : {}),
  };

  const amount = typeof raw.amount === "number" ? raw.amount : Number(raw.amount ?? 0);
  const currency = optionalString(raw.currency) ?? "EUR";

  const session: CheckoutSession = {
    sessionId: optionalString(raw.sessionId) ?? fallbackId,
    storeName: optionalString(raw.storeName) ?? "Store",
    amount,
    currency,
    status: optionalString(raw.status)?.toLowerCase() ?? "pending",
    metadata,
  };

  const internalStoreName = optionalString(raw.internalStoreName);
  const reference = optionalString(raw.reference);
  const description = optionalString(raw.description) ?? optionalString(metadata.description);
  const storeId = optionalString(raw.storeId);
  const logoUrl = optionalString(raw.logoUrl);
  const primaryColor = normalizeMerchantColor(optionalString(raw.primaryColor));
  const theme = (optionalString(raw.theme) ?? optionalString(metadata.theme))?.toLowerCase();
  const returnUrl = optionalWebUrl(raw.returnUrl) ?? optionalWebUrl(metadata.returnUrl);
  const expiresAt = optionalString(raw.expiresAt) ?? optionalString(metadata.expiresAt);
  const autoReturnSeconds =
    optionalNumber(raw.autoReturnSeconds) ?? optionalNumber(metadata.autoReturnSeconds);
  const localeMode = optionalString(raw.localeMode);
  const failureReason =
    optionalString(raw.failureReason) ??
    optionalString(raw.errorMessage) ??
    optionalString(raw.lastPaymentError) ??
    optionalString(rawMetadata.failureReason);

  if (internalStoreName) session.internalStoreName = internalStoreName;
  if (reference) session.reference = reference;
  if (description) session.description = description;
  if (storeId) session.storeId = storeId;
  if (logoUrl) session.logoUrl = logoUrl;
  if (primaryColor) session.primaryColor = primaryColor;
  if (theme === "light" || theme === "dark") session.theme = theme;
  if (returnUrl) session.returnUrl = returnUrl;
  if (expiresAt) session.expiresAt = expiresAt;
  if (autoReturnSeconds !== undefined) session.autoReturnSeconds = autoReturnSeconds;
  if (localeMode) session.localeMode = localeMode;
  if (failureReason) session.failureReason = failureReason;

  // Recover active Multibanco voucher if session is reloaded while awaiting payment
  const recoveredMultibanco =
    extractMultibancoDetails(raw, amount, currency) ??
    extractMultibancoDetails(raw.providerAction, amount, currency);
  if (recoveredMultibanco) {
    session.activeAction = recoveredMultibanco;
  }

  // Strict Live-Method Gating: only expose methods explicitly returned as enabled & operational
  if (Array.isArray(raw.paymentMethods)) {
    session.paymentMethods = raw.paymentMethods
      .filter(
        (method: unknown): method is Record<string, unknown> =>
          Boolean(method) &&
          typeof method === "object" &&
          typeof (method as Record<string, unknown>).code === "string" &&
          canRenderCheckoutMethod((method as { code: string }).code) &&
          isMethodOperational(method as Record<string, unknown>)
      )
      .map((item) => ({
        code: String(item.code ?? ""),
        label: String(item.label ?? ""),
        ...(item.provider ? { provider: String(item.provider) } : {}),
      }))
      .filter((m) => Boolean(m.code));
  } else {
    session.paymentMethods = [];
  }

  return session;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getSession(sessionId: string, signal?: AbortSignal): Promise<CheckoutSession> {
  if (!sessionId) throw new Error("ID de sessão em falta.");
  if (!UUID_RE.test(sessionId.trim())) {
    throw new Error("ID de sessão inválido. Verifique o link de pagamento.");
  }

  const res = await fetch(v1(`/checkout/session/${sessionId}`), {
    cache: "no-store",
    signal,
  });

  const raw = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(
      raw?.error?.message || raw?.message || `Erro ${res.status} na consulta da API`
    );
  }

  const envelope = (raw.data ?? raw) as Record<string, unknown>;
  if (!envelope || !Number.isFinite(Number(envelope.amount))) {
    throw new Error("Payload recebido não possui as propriedades de valor esperadas.");
  }

  return normalizeSession(envelope, sessionId);
}

type CheckoutInitiateInput = InitiatePaymentRequest & {
  returnUrl?: string;
  paymentMethodOptions?: Record<string, unknown>;
  idempotencyKey?: string;
};

export async function initiatePayment(
  data: CheckoutInitiateInput
): Promise<NormalisedInitiateResult> {
  if (!data.sessionId) throw new Error("ID de sessão em falta.");
  if (!UUID_RE.test(data.sessionId.trim())) {
    throw new Error("ID de sessão inválido.");
  }

  const { idempotencyKey, ...payload } = data;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }

  const res = await fetch(v1("/checkout/initiate"), {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const raw = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(
      raw?.error?.message ||
        raw?.message ||
        `Erro ${res.status} ao iniciar pagamento`
    );
  }

  const envelope = raw.data ?? raw;
  const gateway = optionalString(envelope.gateway);
  const rawCheckoutData = envelope.providerAction?.checkoutData ?? envelope.checkoutData;

  // Check if Stripe or SIBS returned Multibanco display details
  const multibancoDetails =
    extractMultibancoDetails(rawCheckoutData) ??
    extractMultibancoDetails(envelope.providerAction) ??
    extractMultibancoDetails(envelope);

  const checkoutData = (multibancoDetails ?? rawCheckoutData) as CheckoutData | undefined;

  if (!gateway || !checkoutData) {
    throw new Error("Erro ao iniciar pagamento — resposta inválida do gateway.");
  }

  return {
    gateway,
    checkoutData,
    ...(optionalString(envelope.status) ? { status: optionalString(envelope.status) } : {}),
  };
}
