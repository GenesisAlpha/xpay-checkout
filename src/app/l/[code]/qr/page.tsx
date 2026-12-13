import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LinkQrCode from "./link-qr-code";

export const metadata: Metadata = {
  title: "Payment link QR code",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PaymentLinkQrPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[a-f0-9]{32}$/.test(code)) notFound();
  return <LinkQrCode code={code} />;
}
