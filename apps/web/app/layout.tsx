import type { Metadata } from "next";
import { Instrument_Sans, Inter } from "next/font/google";
import { AppProviders } from "@/components/layout/AppProviders";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getVerifiedSession } from "@/lib/auth/session";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-instrument-sans",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "GroupDrive — Buy New Cars Together. Compare Sealed Dealer Bids.",
    template: "%s · GroupDrive",
  },
  description:
    "Pool demand across Mumbai, Navi Mumbai, Thane and nearby suburbs, compare sealed itemised on-road bids from authorised dealerships, and book directly with zero buyer fees.",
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
      className={`${instrumentSans.variable} ${inter.variable}`}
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
