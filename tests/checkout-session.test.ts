import { afterEach, expect, mock, test } from "bun:test";
import { getSession } from "../src/lib/api-client";
import { resolveCheckoutParentOrigin } from "../src/lib/checkout-messages";

const sessionId = "67a56a41-7b9b-4137-8913-a9353e1a6465";
const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function respondWithSession(fields: Record<string, unknown>) {
  globalThis.fetch = mock(async () => Response.json({
    success: true,
    data: { sessionId, amount: 25, currency: "EUR", ...fields },
  })) as unknown as typeof fetch;
}

test("configured origins must match the requested parent origin", () => {
  expect(resolveCheckoutParentOrigin(
    "https://merchant.example", "https://merchant.example", ""
  )).toBe("https://merchant.example");
  expect(resolveCheckoutParentOrigin(
    "https://merchant.example", "https://other.example", "https://other.example/orders/1"
  )).toBeNull();
});

test("legacy sessions can use a precise browser-provided parent origin", () => {
  expect(resolveCheckoutParentOrigin(
    undefined, null, "https://merchant.example/orders/1"
  )).toBe("https://merchant.example");
  expect(resolveCheckoutParentOrigin(
    undefined, "https://merchant.example", ""
  )).toBeNull();
  expect(resolveCheckoutParentOrigin(undefined, "*", "https://merchant.example")).toBeNull();
});

test("only the session status is used as payment state", async () => {
  respondWithSession({ status: "PROCESSING", metadata: { checkoutStatus: "succeeded" } });
  expect((await getSession(sessionId)).status).toBe("processing");

  respondWithSession({ metadata: { checkoutStatus: "succeeded" } });
  expect((await getSession(sessionId)).status).toBe("pending");
});

test("merchant return URLs must be absolute web URLs", async () => {
  respondWithSession({ metadata: { returnUrl: "/orders/1" } });
  expect((await getSession(sessionId)).returnUrl).toBeUndefined();

  respondWithSession({ returnUrl: "https://merchant.example/orders/1" });
  expect((await getSession(sessionId)).returnUrl).toBe("https://merchant.example/orders/1");
});
