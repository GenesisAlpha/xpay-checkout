const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { chromium } = require("playwright-core");
const checkout = process.env.XPAY_CHECKOUT_URL || "http://127.0.0.1:3001";
const parent = "http://127.0.0.1:8485";
const screenshots = process.env.XPAY_CAPTURE_DIR || "test-results/checkout";
const ids = {
  dark: "67a56a41-7b9b-4137-8913-a9353e1a6465",
  light: "6a6cd6a3-14db-48a5-9f92-0dcce7bb894d",
  embedded: "00af8722-88e1-44cd-9e70-ddc92c635fd1",
  empty: "62adc690-25c1-4133-853e-e999e5c19ef4",
};
const sessionStates = new Map(Object.entries(ids).map(([kind, id]) => [
  id, {
    sessionId: id,
    storeName: "Aurora Studio · DEMO",
    amount: kind === "embedded" ? 159.9 : 84.5,
    currency: kind === "embedded" ? "BRL" : "EUR",
    status: "pending",
    theme: kind === "light" || kind === "empty" ? "light" : "dark",
    reference: "AUR-2026-1048",
    description: "Studio membership · December 2026",
    expiresAt: new Date(Date.now() + 27 * 60 * 1000).toISOString(),
    logoUrl: checkout + "/fixtures/aurora.svg",
    primaryColor: kind === "embedded" ? "#b9ef91" : undefined,
    metadata: kind === "embedded" ? { allowedOrigin: parent } : {},
    paymentMethods: kind === "empty" ? [] : [
      { code: "card", label: "Card" },
      { code: kind === "embedded" ? "pix" : "multibanco", label: "Local payment" },
      { code: "mb_way", label: "MB WAY", operational: false },
      { code: "klarna", label: "Klarna" },
    ],
  }
]));
const initiated = [];
const apiHeaders = {
  "access-control-allow-origin": checkout,
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, idempotency-key",
};
const merchantMark = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="10" fill="#163a20"/><path d="M11 36l13-24 13 24H11Z" fill="none" stroke="#efdb9f" stroke-width="3"/><circle cx="24" cy="28" r="2" fill="#efdb9f"/></svg>';

async function setupRoutes(context) {
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === parent) return route.continue();
    if (url.pathname === "/fixtures/aurora.svg") {
      return route.fulfill({ contentType: "image/svg+xml", body: merchantMark });
    }
    if (url.pathname.startsWith("/api/v1/checkout/")) {
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: apiHeaders });
      const session = sessionStates.get(url.pathname.split("/").at(-1));
      if (session) return route.fulfill({ headers: apiHeaders, json: { success: true, data: session } });
      if (url.pathname.endsWith("/initiate")) {
        const input = request.postDataJSON();
        initiated.push(input);
        sessionStates.get(input.sessionId).status = "processing";
        return route.fulfill({
          headers: apiHeaders,
          json: { success: true, data: {
            gateway: "FIXTURE", checkoutData: {
              qrCode: "synthetic-local-fixture", copyPaste: "synthetic-local-fixture",
              expiresAt: new Date(Date.now() + 300000).toISOString(),
            },
          } },
        });
      }
      return route.fulfill({ status: 404, headers: apiHeaders, json: {} });
    }
    if (url.origin === checkout) return route.continue();
    return route.abort();
  });
}

async function assertNoOverflow(frame) {
  const size = await frame.locator("html").evaluate(e => [e.scrollWidth, e.clientWidth]);
  assert.ok(size[0] <= size[1] + 1, `Horizontal overflow ${size}`);
}

async function assertMethods(frame, local) {
  const section = frame.getByRole("region", { name: "Payment Method" });
  await section.getByRole("button", { name: local, exact: true }).waitFor({ timeout: 60000 });
  assert.equal(await section.getByRole("button", { name: /Visa|MB WAY|Klarna/ }).count(), 0);
  return section;
}

async function main() {
  const fixtureServer = createServer((request, response) => {
    const frame = checkout + "/embed/" + ids.embedded + "?parent_origin=" + encodeURIComponent(parent);
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(`<!doctype html><style>body{margin:0}iframe{width:100vw;height:100vh;border:0;display:block}</style><script>window.messages=[];window.addEventListener("message",e=>{if(e.origin==="${checkout}"&&e.source===document.querySelector("iframe")?.contentWindow&&e.data?.status)window.messages.push(e.data)})</script><iframe title="Checkout" src="${frame}"></iframe>`);
  });
  await new Promise((resolve, reject) => fixtureServer.listen(8485, "127.0.0.1", resolve).once("error", reject));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    for (const [kind, viewport] of [
      ["dark", { width: 1440, height: 900 }],
      ["light", { width: 390, height: 844 }],
    ]) {
      const context = await browser.newContext({ viewport, locale: "en-US", reducedMotion: "reduce" });
      await setupRoutes(context);
      const page = await context.newPage();
      await page.goto(checkout + "/pay/" + ids[kind]);
      const methods = await assertMethods(page, "Multibanco");
      await page.waitForFunction(expected => document.documentElement.classList.contains("dark") === expected, kind === "dark");
      await page.getByText("Aurora Studio · DEMO", { exact: true }).waitFor();
      await page.getByText("AUR-2026-1048", { exact: true }).waitFor();
      await methods.getByRole("button", { name: "Multibanco", exact: true }).click();
      const action = methods.getByRole("button", { name: "Continue to payment" });
      assert.ok(await action.isDisabled());
      assert.equal(initiated.length, 0);
      await page.locator("#customer-name").fill("Synthetic Buyer");
      await page.locator("#customer-email").fill("buyer@example.test");
      await page.waitForFunction(() => ![...document.querySelectorAll("button")].find(b => b.textContent.includes("Continue to payment")).disabled);
      assert.equal(await page.locator("#customer-document").count(), 0);
      await assertNoOverflow(page);
      await page.screenshot({ path: screenshots + "/hosted-" + kind + ".png", fullPage: true, animations: "disabled", style: "nextjs-portal { display: none !important }" });
      console.log("hosted " + kind + ": exact available methods, merchant order, validated CTA, viewport and theme verified");
      await context.close();
    }
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-US", reducedMotion: "reduce" });
    await setupRoutes(context);
    const page = await context.newPage();
    await page.goto(parent);
    const frame = page.frameLocator("iframe");
    const methods = await assertMethods(frame, "PIX");
    await frame.getByText("Aurora Studio · DEMO", { exact: true }).waitFor();
    await methods.getByRole("button", { name: "PIX", exact: true }).click();
    await frame.locator("#customer-name").fill("Synthetic Buyer");
    await frame.locator("#customer-email").fill("buyer@example.test");
    const continueButton = methods.getByRole("button", { name: "Continue to payment" });
    assert.ok(await continueButton.isDisabled());
    await frame.locator("#customer-document").fill("00000000000");
    await continueButton.waitFor();
    await assertNoOverflow(frame);
    await page.screenshot({ path: screenshots + "/embedded-dark.png", animations: "disabled", style: "nextjs-portal { display: none !important }" });
    await continueButton.click();
    await page.waitForFunction(() => Boolean(document.querySelector("iframe")));
    const deadline = Date.now() + 5000;
    while (initiated.length === 0 && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
    assert.equal(initiated.length, 1);
    assert.equal(initiated[0].paymentMethod, "pix");
    assert.equal(initiated[0].customer.document, "00000000000");
    assert.equal("amount" in initiated[0], false);
    assert.deepEqual(await page.evaluate(() => window.messages), []);

    sessionStates.get(ids.embedded).status = "succeeded";
    await frame.getByRole("heading", { name: /Payment Confirmed/ }).waitFor();
    await frame.getByText("AUR-2026-1048", { exact: true }).waitFor();
    await page.waitForFunction(() => window.messages.filter(m => m.status === "SUCCESS").length === 2);
    await page.screenshot({ path: screenshots + "/embedded-confirmed.png", animations: "disabled", style: "nextjs-portal { display: none !important }" });
    console.log("embedded: selected PIX requires CPF, payload excludes amount, no success before API confirmation, receipt reference and compatible events verified");
    await context.close();

    const emptyContext = await browser.newContext({ locale: "en-US" });
    await setupRoutes(emptyContext);
    const empty = await emptyContext.newPage();
    await empty.goto(checkout + "/pay/" + ids.empty);
    await empty.getByText("No payment method is available", { exact: false }).waitFor();
    assert.equal(await empty.locator("#customer-name").count(), 0);
    assert.ok((await empty.locator("meta[name=robots]").getAttribute("content")).includes("noindex"));
    await empty.screenshot({ path: screenshots + "/hosted-unavailable.png", fullPage: true, animations: "disabled", style: "nextjs-portal { display: none !important }" });
    console.log("hosted unavailable: no customer data requested, noindex present");
    await emptyContext.close();
  } finally {
    await browser.close();
    fixtureServer.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
