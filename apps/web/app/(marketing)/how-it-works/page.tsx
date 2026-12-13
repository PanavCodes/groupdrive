import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HowItWorksInteractive } from "@/components/domain/HowItWorksInteractive";

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6 space-y-12">
      <header className="max-w-3xl space-y-3 border-b border-[var(--border)] pb-6">
        <Badge variant="accent">Process · Buyers Pay ₹0</Badge>
        <h1 className="text-3xl sm:text-4xl font-semibold text-[var(--text)]">
          How GroupDrive Pooled Car Buying Works
        </h1>
        <p className="text-base text-[var(--muted)] leading-relaxed">
          Pool city demand anonymously, collect blind itemised offers from verified authorised
          showrooms, and buy directly in your own name with zero intermediary charges.
        </p>
      </header>

      <HowItWorksInteractive />

      <div className="grid gap-6 border-t border-[var(--border)] pt-8 md:grid-cols-2">
        <section className="rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
            For Car Buyers
          </p>
          <h2 className="text-xl font-semibold text-[var(--text)]">Privacy &amp; Exit Freedom</h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-[var(--muted)]">
            <li>Minimum pool threshold starts at 5 verified buyers per city pool.</li>
            <li>
              Sign in with +91 OTP using an anonymised badge (e.g., Buyer #4801 · Mumbai) and
              leave freely anytime before bidding locks.
            </li>
            <li>
              Zero WhatsApp groups are ever created — 1:1 status updates arrive solely from
              GroupDrive&apos;s official number.
            </li>
            <li>
              Even after sealed bids unlock, dealers see your contact only when you confirm one
              offer and choose masked calling or consented callback.
            </li>
          </ul>
        </section>

        <section className="rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
            For Authorised Dealers
          </p>
          <h2 className="text-xl font-semibold text-[var(--text)]">Fair Sealed Bidding</h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-[var(--muted)]">
            <li>Every bidder passes 15-char GSTIN and OEM dealership authorisation verification.</li>
            <li>
              Dealers view aggregate trim, colour, exchange, and finance mix — never buyer phone
              numbers during bidding.
            </li>
            <li>
              Bids are blind: rival dealerships cannot inspect or undercut quotes during the 72-hour
              window.
            </li>
            <li>
              Every quote must attest to zero hidden handling, forced insurance, or undisclosed
              accessory padding.
            </li>
          </ul>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-6">
        <Button asChild size="lg">
          <Link href="/pools">
            Browse Open Pools <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/cars">Explore Cars by Budget</Link>
        </Button>
      </div>
    </div>
  );
}
