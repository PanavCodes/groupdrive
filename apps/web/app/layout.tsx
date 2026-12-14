import type { Metadata } from "next";
import { Inter, Inter_Tight } from "next/font/google";
import { AppProviders } from "@/components/layout/AppProviders";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getVerifiedSession } from "@/lib/auth/session";
import "./globals.css";

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-inter-tight",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "GroupDrive — Buy New Cars Together. Compare Sealed Dealer Bids.",
    template: "%s · GroupDrive",
  },
  description:
    "Pool demand across Mumbai, Navi Mumbai, Thane and nearby suburbs, compare sealed itemised on-road bids from authorised dealerships, and book directly with zero buyer fees.",
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "GroupDrive",
    title: "GroupDrive — Group Car Buying Marketplace for India",
    description:
      "Compare estimated Mumbai on-road prices across 12 car brands, join a private pool for ₹0, and compare blind itemised dealer quotes.",
    images: [{ url: "/cars/tata-nexon.jpg", alt: "GroupDrive Mumbai Car Pools" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "GroupDrive — Buy New Cars Together",
    description:
      "Compare sealed dealer on-road offers privately with zero buyer fee and zero WhatsApp group exposure.",
    images: ["/cars/tata-nexon.jpg"],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getVerifiedSession();

  return (
    <html
      lang="en"
      className={`${interTight.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-[var(--r-sm)] focus:bg-[var(--accent)] focus:px-3 focus:py-2 focus:text-sm focus:text-[var(--accent-foreground)]"
        >
          Skip to main content
        </a>
        <AppProviders>
          <SiteHeader
            session={
              session
                ? {
                    userId: session.userId,
                    role: session.role,
                    publicDisplayName: session.publicDisplayName,
                  }
                : null
            }
          />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </AppProviders>
      </body>
    </html>
  );
}
