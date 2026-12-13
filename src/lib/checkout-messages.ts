type CheckoutMessageStatus = "SUCCESS" | "CLOSED" | "CANCELLED";

function parseWebUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

function parseOrigin(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const url = parseWebUrl(value);
  return url?.pathname === "/" && !url.search && !url.hash ? url.origin : null;
}

export function resolveCheckoutParentOrigin(
  allowedOrigin: unknown,
  requestedOrigin: string | null,
  parentDocument: string
): string | null {
  const requested = parseOrigin(requestedOrigin);
  if (requestedOrigin !== null && !requested) return null;

  const actualParent = parseWebUrl(parentDocument)?.origin;
  const target = allowedOrigin === undefined ? actualParent : parseOrigin(allowedOrigin);
  return target && (!requested || target === requested) ? target : null;
}

export function postCheckoutStatus(
  status: CheckoutMessageStatus,
  allowedOrigin: unknown,
  requestedOrigin: string | null
): boolean {
  if (typeof window === "undefined" || window.parent === window) return false;
  // The immediate ancestor survives provider redirects where document.referrer can change.
  const parentDocument = window.location.ancestorOrigins?.[0] || document.referrer;
  const target = resolveCheckoutParentOrigin(allowedOrigin, requestedOrigin, parentDocument);
  if (!target) return false;

  window.parent.postMessage({ type: "XPAY_STATUS", status }, target);
  window.parent.postMessage({ type: "XPAYMENTS_STATUS", status }, target);
  return true;
}
