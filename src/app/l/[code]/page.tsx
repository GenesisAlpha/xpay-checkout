import type { Metadata } from "next";
import PaymentLinkCheckout from "./payment-link-checkout";

export const metadata: Metadata = {
  title: "Payment link",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PaymentLinkPage({ params }: { params: Promise<{ code: string }> }) {
  return <PaymentLinkCheckout code={(await params).code} />;
}
