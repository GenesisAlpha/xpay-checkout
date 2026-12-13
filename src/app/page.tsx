import { ArrowUpRight, Link2, LockKeyhole, Monitor } from "lucide-react";
import { XPayLogo } from "@/components/brand/XPayLogo";

export default function Home() {
  return (
    <div className="checkout-shell dark flex min-h-[100dvh] flex-col">
      <div className="checkout-brand-rule" />
      <header className="checkout-header">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 sm:px-8">
          <XPayLogo variant="full" size="md" />
          <a className="checkout-muted inline-flex items-center gap-1.5 text-sm hover:text-[var(--xpay-lime)]" href="https://xpay.expert/doc/checkout">
            Developers <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 place-items-center px-5 py-12 sm:px-8 sm:py-20">
        <section className="w-full max-w-3xl space-y-7">
          <XPayLogo variant="emblem" size="lg" />
          <div>
            <h1 className="text-[clamp(2.75rem,9vw,6rem)] font-semibold leading-[.91] tracking-[-.08em]">XPay.Expert <span className="block text-[var(--xpay-champagne)]">Checkout</span></h1>
            <p className="checkout-muted mt-5 max-w-md text-base leading-relaxed sm:text-lg">Open the payment link shared by your merchant to review the order and choose an available payment method.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="checkout-panel flex items-start gap-3 p-4 sm:p-5">
              <span className="checkout-section-icon"><Link2 className="size-4" aria-hidden="true" /></span>
              <div><h2 className="font-medium">Hosted checkout</h2><p className="checkout-muted mt-1 text-sm">Opens from your merchant’s payment link.</p></div>
            </div>
            <div className="checkout-panel flex items-start gap-3 p-4 sm:p-5">
              <span className="checkout-section-icon"><Monitor className="size-4" aria-hidden="true" /></span>
              <div><h2 className="font-medium">Embedded checkout</h2><p className="checkout-muted mt-1 text-sm">Opens inside the merchant’s website.</p></div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--checkout-line)]">
        <div className="checkout-muted mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 text-xs sm:px-8">
          <span>CONNECT · ORCHESTRATE · EVOLVE</span>
          <LockKeyhole className="size-4 text-[var(--checkout-emphasis)]" aria-hidden="true" />
        </div>
      </footer>
    </div>
  );
}
