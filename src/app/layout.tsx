import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ThemeProvider } from "next-themes";
import { MotionProvider } from "@/components/providers/MotionProvider";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = localFont({
  src: "./fonts/Geist-Variable.woff2",
  weight: "100 900",
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/GeistMono-Variable.woff2",
  weight: "100 900",
  variable: "--font-geist-mono",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8f2" },
    { media: "(prefers-color-scheme: dark)", color: "#080c09" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "XPay Expert — Secure Checkout",
    template: "%s | XPay Expert Checkout",
  },
  description:
    "Hosted and embedded checkout from XPay.Expert. The payment methods shown depend on each merchant and order.",
  keywords: [
    "XPay Expert",
    "checkout",
    "payment",
    "secure checkout",
    "pagamento",
    "checkout seguro",
    "payment orchestration",
  ],
  authors: [{ name: "XPay Expert" }],
  creator: "XPay Expert",
  publisher: "XPay Expert",
  icons: {
    icon: { url: "/favicon.svg", type: "image/svg+xml" },
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: "XPay Expert — Secure Checkout",
    description:
      "Hosted and embedded checkout from XPay.Expert.",
    type: "website",
    locale: "pt_PT",
    alternateLocale: ["pt_BR", "en_US", "es_ES", "fr_FR"],
    siteName: "XPay Expert",
    images: [{ url: "/og-image.png" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "XPay Expert — Secure Checkout",
    description:
      "Global multi-gateway secure payment checkout powered by XPay Expert.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://checkout.xpay.expert"),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <MotionProvider>
            {children}
            <Toaster />
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}