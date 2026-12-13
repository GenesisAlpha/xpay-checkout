import { afterEach, expect, mock, test } from "bun:test";
import { getSession } from "../src/lib/api-client";
import { resolveCheckoutParentOrigin } from "../src/lib/checkout-messages";
import { merchantButtonStyle } from "../src/lib/checkout-theme";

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

test("the checkout presents API methods with an implemented customer flow", async () => {
  respondWithSession({
    paymentMethods: [
      { code: "card", label: "Card" },
      { code: "pix", label: "PIX" },
      { code: "mb_way", label: "MB WAY", operational: false },
      { code: "multibanco", label: "Multibanco", available: false },
      { code: "bizum", label: "Bizum", status: "pending" },
      { code: "klarna", label: "Klarna" },
    ],
  });
  expect((await getSession(sessionId)).paymentMethods?.map((method) => method.code))
    .toEqual(["card", "pix"]);
});

test("store theme and merchant colors are applied with a contrasting action label", async () => {
  respondWithSession({ primaryColor: "#BD8", theme: "dark", metadata: { theme: "light" } });
  const session = await getSession(sessionId);
  expect(session.theme).toBe("dark");
  expect(session.primaryColor).toBe("#BBDD88");
  expect(merchantButtonStyle(session.primaryColor)).toEqual({
    backgroundColor: "#BBDD88",
    color: "#000000",
  });
  expect(merchantButtonStyle("#142619")?.color).toBe("#FFFFFF");
});

test("voucher details must come from the payment action in the session response", async () => {
  const voucher = { entity: "00001", reference: "000 000 025" };
  respondWithSession({ metadata: { multibancoDisplayDetails: voucher } });
  expect((await getSession(sessionId)).activeAction).toBeUndefined();

  respondWithSession({ providerAction: { multibancoDisplayDetails: voucher } });
  expect((await getSession(sessionId)).activeAction).toMatchObject(voucher);
});
