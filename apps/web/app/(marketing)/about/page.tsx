import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock, MapPin, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LAUNCH_MARKET_COVERAGE, LAUNCH_MARKET_LABEL } from "@/lib/market";
import { getCatalogForLaunchMarket } from "@/lib/queries/catalog";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const catalog = await getCatalogForLaunchMarket();
  const totalVariants = catalog.models.reduce((sum, model) => sum + model.variants.length, 0);
  const openPoolsCount = catalog.models.filter((model) => model.openPoolCount > 0).length;

  return (
    <div className="mx-auto max-w-[1100px] space-y-12 px-4 py-10 sm:px-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
        <Link href="/" className="hover:text-[var(--text)] hover:underline">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-[var(--text)]">About</span>
      </nav>

      <header className="max-w-3xl space-y-3 border-b border-[var(--border)] pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">About GroupDrive · Cars Only</Badge>
          <Badge variant="neutral">{LAUNCH_MARKET_LABEL}</Badge>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
          Leveling Showroom Quotes Through Private Buyer Pools
        </h1>
        <p className="text-base leading-relaxed text-[var(--muted)]">
          Buying a new car alone leaves you negotiating blind on handling charges, insurance
          markups, and dealer-level accessory bundles. GroupDrive pools verified buyer demand across
          Mumbai, collects blind itemised bids from GSTIN-verified OEM dealerships, and lets every
          buyer book directly in their own name at ₹0 platform fee.
        </p>
      </header>

      <section aria-labelledby="mission-heading" className="grid gap-6 md:grid-cols-12 md:items-start">
        <div className="space-y-4 md:col-span-7">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
            Why we built it
          </p>
          <h2 id="mission-heading" className="text-2xl font-semibold text-[var(--text)]">
            Group leverage without losing control of your phone number
          </h2>
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            Early Indian group-buying experiments pushed dozens of prospective buyers into open
            WhatsApp groups—exposing personal numbers to brokers and turning negotiation into noisy
            lead leakage. GroupDrive keeps every pool inside an encrypted platform: dealers see
            aggregate demand and trim counts only, never member names or contacts.
          </p>
          <ul className="space-y-2.5 text-sm text-[var(--text)]">
            {[
              "₹0 joining fee and zero escrow deposits collected by GroupDrive in MVP.",
              "Direct OEM showroom invoicing, registration, and factory warranty in your name.",
              "Sealed blind dealer bids with mandatory zero-hidden-charges attestation.",
              "Explicit post-award consent gate with masked calling and canary leak detection.",
            ].map((point) => (
              <li key={point} className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <aside className="space-y-4 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface-subtle)] p-5 sm:p-6 md:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
            Live Pilot Snapshot
          </p>
          <dl className="grid grid-cols-2 gap-4 tabular-nums">
            <div>
              <dt className="text-xs text-[var(--muted)]">Catalog Models</dt>
              <dd className="text-2xl font-semibold text-[var(--text)]">{catalog.models.length}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--muted)]">OEM Brands</dt>
              <dd className="text-2xl font-semibold text-[var(--text)]">{catalog.brands.length}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--muted)]">Seeded Variants</dt>
              <dd className="text-2xl font-semibold text-[var(--text)]">{totalVariants}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--muted)]">Open Pool Models</dt>
              <dd className="text-2xl font-semibold text-[var(--text)]">{openPoolsCount}</dd>
            </div>
          </dl>
          <p className="border-t border-[var(--border)] pt-3 text-xs leading-relaxed text-[var(--muted)]">
            All metrics reflect the active Mumbai Metropolitan Region catalog and seeded pilot
            pools. Dealerships pay a flat ₹3,000–₹5,000 success fee only upon verified car
            delivery.
          </p>
        </aside>
      </section>

      <section aria-labelledby="principles-heading" className="grid gap-4 border-t border-[var(--border)] pt-8 md:grid-cols-3">
        <h2 id="principles-heading" className="sr-only">
          Operating principles
        </h2>
        {[
          {
            icon: ShieldCheck,
            title: "Verified Dealers Only",
            body: "Showrooms pass 15-character GSTIN verification and OEM dealership authorisation checks before viewing pool demand in their city and brand.",
          },
          {
            icon: Lock,
            title: "DPDP Act 2023 First",
            body: "Mobile numbers are AES-256-GCM encrypted. Data export, consent withdrawal, and grievance triage operate inside documented 24h / 48h SLAs.",
          },
          {
            icon: MapPin,
            title: "Focused City Rollout",
            body: `Deep showroom density matters more than empty pin codes. GroupDrive is active across ${LAUNCH_MARKET_COVERAGE}, before expanding in Phase 3.`,
          },
        ].map((item) => (
          <div
            key={item.title}
            className="space-y-2 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--sh-1)]"
          >
            <item.icon className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[var(--text)]">{item.title}</h3>
            <p className="text-xs leading-relaxed text-[var(--muted)]">{item.body}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="roadmap-heading" className="space-y-4 border-t border-[var(--border)] pt-8">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
            Marketplace Roadmap
          </p>
          <h2 id="roadmap-heading" className="text-2xl font-semibold text-[var(--text)]">
            Phased growth without unverified promises
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              phase: "Phase 1 · Active Pilot",
              title: "Mumbai Metropolitan Region",
              detail:
                "Live model catalog, sealed dealer reverse-bidding, Maharashtra RTO on-road benchmarks, masked call bridge, and 1:1 WhatsApp status notifications.",
            },
            {
              phase: "Phase 2 · Escrow & PDF Offers",
              title: "Partner-Hosted Booking Flow",
              detail:
                "Optional partner-escrow token commitments, downloadable line-item offer letter PDFs, post-delivery buyer reviews, and verified savings ledger expansion.",
            },
            {
              phase: "Phase 3 · National Expansion",
              title: "Pune, Delhi NCR, Ahmedabad & South",
              detail:
                "Scheduled multi-city onboarding across Pune, Delhi NCR, Ahmedabad, Bengaluru, and Hyderabad once authorised dealer SLA coverage reaches target density.",
            },
          ].map((step) => (
            <div
              key={step.phase}
              className="space-y-1.5 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <p className="text-xs font-semibold text-[var(--accent)]">{step.phase}</p>
              <h3 className="text-base font-semibold text-[var(--text)]">{step.title}</h3>
              <p className="text-xs leading-relaxed text-[var(--muted)]">{step.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-6">
        <Button asChild size="lg">
          <Link href="/cars">
            Explore {catalog.models.length} Cars <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/dealer/apply">Apply as Authorised Dealer</Link>
        </Button>
        <Link
          href="/contact"
          className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-[var(--accent)] hover:underline"
        >
          Contact Team
        </Link>
        <Link
          href="/grievance"
          className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-[var(--muted)] hover:text-[var(--text)] hover:underline"
        >
          Grievance Officer
        </Link>
      </div>
    </div>
  );
}
