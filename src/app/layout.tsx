import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import localFont from "next/font/local";
import "./globals.css";
import { cn } from "@/lib/utils";
import InternalNavigationTracker from "@/components/navigation/InternalNavigationTracker";
import { ToastProvider } from "@/components/ui/toast";
import { Analytics } from "@vercel/analytics/next";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { getSiteEnvironment } from "@/lib/siteEnvironment";

// Self-hosted rather than pulled from next/font/google, which fetches from Google
// Fonts during the build. A blip there failed CI and would fail a deploy, for no
// reason to do with the code. These are the latin variable files Google served,
// carrying the same weight ranges, so nothing about the rendering changes.
const dmSans = localFont({
  src: "./fonts/DMSans-Variable.woff2",
  variable: "--rello-font-body",
  weight: "100 1000",
  display: "swap",
});

const fraunces = localFont({
  src: "./fonts/Fraunces-Variable.woff2",
  variable: "--rello-font-display",
  weight: "100 900",
  display: "swap",
});

const syne = localFont({
  src: "./fonts/Syne-Variable.woff2",
  variable: "--rello-font-accent",
  weight: "400 800",
  display: "swap",
});

const site = getSiteEnvironment();

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "Rello",
    template: "%s | Rello",
  },
  description:
    "Find verified rentals and shortlets, compare clear terms, and manage your move with Rello.",
  icons: {
    apple: "/apple-icon",
    icon: "/icon.svg",
  },
  manifest: "/manifest.webmanifest",
  robots: site.indexable
    ? { follow: true, index: true }
    : { follow: false, index: false },
  openGraph: {
    title: "Rello",
    description:
      "Find verified rentals and shortlets, compare clear terms, and manage your move with Rello.",
    type: "website",
    images: ["/opengraph-image"],
    url: site.url,
  },
  twitter: {
    card: "summary_large_image",
    title: "Rello",
    description:
      "Find verified rentals and shortlets, compare clear terms, and manage your move with Rello.",
    images: ["/opengraph-image"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={cn(
        "h-full",
        "antialiased",
        fraunces.variable,
        dmSans.variable,
        syne.variable,
        "font-body",
      )}
    >
      {/*
        Extensions such as Grammarly add their own attributes to body before
        React hydrates, which React reports as a mismatch it cannot patch. The
        markup we render is identical either way.
      */}
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <Suspense fallback={null}>
          <InternalNavigationTracker />
        </Suspense>
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>
        <Analytics />
      </body>
    </html>
  );
}
