import type { Metadata } from "next";
import { CheckoutExperience } from "@/components/checkout/CheckoutExperience";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function EmbeddedCheckoutPage() {
  return <CheckoutExperience mode="embedded" />;
}
