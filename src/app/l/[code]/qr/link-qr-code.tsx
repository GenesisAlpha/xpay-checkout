"use client";

import { useSyncExternalStore } from "react";
import { QRCodeSVG } from "qrcode.react";
import { XPayLogo } from "@/components/brand/XPayLogo";

const subscribe = () => () => {};
const readOrigin = () => window.location.origin;
const readServerOrigin = () => "";

export default function LinkQrCode({ code }: { code: string }) {
  const origin = useSyncExternalStore(subscribe, readOrigin, readServerOrigin);
  const url = `${origin}/l/${code}`;
  return (
    <main className="grid min-h-screen place-items-center bg-background px-5 py-10 text-foreground">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-7 shadow-sm sm:p-9">
        <XPayLogo animated={false} />
        <h1 className="mt-7 text-2xl font-semibold tracking-tight">Payment link QR code</h1>
        <p className="mt-2 text-sm text-muted-foreground">Scan to open the checkout link.</p>
        <div className="mx-auto mt-6 grid aspect-square max-w-56 place-items-center rounded-lg bg-white p-3">
          {origin && <QRCodeSVG value={url} title="Hosted payment link" className="h-full w-full" level="M" marginSize={2} />}
        </div>
        {origin && <a href={url} className="mt-5 block break-all text-sm text-primary underline">{url}</a>}
      </section>
    </main>
  );
}
