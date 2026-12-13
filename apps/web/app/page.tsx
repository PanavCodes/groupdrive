import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  IndianRupee,
  Lock,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BrandShowcase } from "@/components/domain/BrandShowcase";
import { BudgetExplorer } from "@/components/domain/BudgetExplorer";
import { CarMediaFrame } from "@/components/domain/CarMediaFrame";
import { Countdown } from "@/components/domain/Countdown";
import { HomeProofTabs } from "@/components/domain/HomeProofTabs";
import { HowItWorksInteractive } from "@/components/domain/HowItWorksInteractive";
import { OtpLoginForm } from "@/components/domain/OtpLoginForm";
import { PoolProgress } from "@/components/domain/PoolProgress";
import { getVerifiedSession } from "@/lib/auth/session";
import { LAUNCH_MARKET_COVERAGE, LAUNCH_MARKET_LABEL } from "@/lib/market";
import { formatInrShort } from "@/lib/money/inr";
import {
  getCatalogForLaunchMarket,
  getHeroShowcasePool,
  getSavingsLedgerEntries,
} from "@/lib/queries/catalog";
import { getEnv } from "@/lib/validators/env";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [heroPool, catalog, ledgerEntries, session] = await Promise.all([
    getHeroShowcasePool(),
    getCatalogForLaunchMarket(),
    getSavingsLedgerEntries(),
    getVerifiedSession(),
  ]);

  const env = getEnv();
  const allowDevBypass = env.ALLOW_DEV_OTP_BYPASS && env.NODE_ENV !== "production";

  const totalVariants = catalog.models.reduce((sum, model) => sum + model.variants.length, 0);
  const openPoolModelsCount = catalog.models.filter((model) => model.openPoolCount > 0).length;

  const leadModel =
    catalog.models.find((model) => model.slug === heroPool?.modelSlug) ?? catalog.models[0];
  const supportingModels: typeof catalog.models = [];
  for (const slug of ["hyundai-creta", "tata-curvv-ev", "maruti-grand-vitara", "maruti-brezza"]) {
    const model = catalog.models.find((item) => item.slug === slug);
    if (model && model.id !== leadModel?.id) supportingModels.push(model);
    if (supportingModels.length === 2) break;
  }

  const dashboardHref = session
    ? session.role === "admin"
      ? "/admin"
      : session.role === "dealer"
        ? "/dealer"
        : "/dashboard"
    : "/login";

  return (
    <div className="divide-y divide-[var(--border)]">
      {/* 1. Hero & Live Pool Snapshot */}
      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10 lg:py-12">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
          <div className="space-y-5 lg:col-span-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
                  Group car buying
                </p>
                <Badge variant="neutral">{LAUNCH_MARKET_LABEL}</Badge>
              </div>
              <p className="flex items-center gap-1.5 text-sm text-[var(--muted)]">
                <MapPin className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                {LAUNCH_MARKET_COVERAGE}
              </p>
            </div>

            <h1 className="max-w-none text-[36px] font-semibold leading-[1.06] tracking-tight text-[var(--text)] sm:text-[44px] lg:text-[50px]">
              Choose your next car. Compare sealed bids.
            </h1>

            <p className="max-w-[52ch] text-base leading-relaxed text-[var(--muted)]">
              Join a private buyer pool for ₹0. Verified {catalog.city.name} dealerships submit
              itemised on-road offers. Compare them side-by-side, then buy directly from the
              authorised showroom.
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pt-1">
              <Button size="lg" asChild>
                <Link href="/cars">
                  Explore cars <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button size="lg" variant="secondary" asChild>
                <a href="#account-signin">
                  {session ? "Go to Workspace" : "Sign in free"}
                </a>
              </Button>
              <Link
                href="/how-it-works"
                className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--text)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--accent)] hover:decoration-[var(--accent)]"
              >
                How GroupDrive works
              </Link>
            </div>

            <ul className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
              {[
                "₹0 buyer fee",
                "Zero WhatsApp group leaks",
                "Sealed blind dealer bids",
                "Direct OEM billing",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="grid grid-cols-12 items-start gap-3 sm:gap-4">
              <figure className="col-span-12 min-w-0 sm:col-span-8">
                <Link
                  href={leadModel ? `/cars/${leadModel.slug}` : "/cars"}
                  className="group block overflow-hidden rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface-subtle)]"
                  aria-label={
                    leadModel ? `Explore ${leadModel.brandName} ${leadModel.name}` : "Explore cars"
                  }
                >
                  <CarMediaFrame
                    modelSlug={heroPool?.modelSlug ?? leadModel?.slug}
                    alt={
                      leadModel
                        ? `${leadModel.brandName} ${leadModel.name}`
                        : "Cars available in the GroupDrive catalog"
                    }
                    priority
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 66vw, 460px"
                    className="aspect-[16/10] border-0"
                  />
                </Link>
                <figcaption className="flex items-end justify-between gap-2 pt-2.5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
                      Featured pool model
                    </p>
                    <p className="truncate text-sm font-semibold text-[var(--text)]">
                      {leadModel ? `${leadModel.brandName} ${leadModel.name}` : "Explore the catalog"}
                    </p>
                  </div>
                  {leadModel ? (
                    <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--muted)]">
                      From {formatInrShort(leadModel.minOnRoadPaise)}
                    </span>
                  ) : null}
                </figcaption>
              </figure>

              <div className="col-span-12 grid grid-cols-2 gap-3 sm:col-span-4 sm:grid-cols-1 sm:gap-4">
                {supportingModels.map((model) => (
                  <figure key={model.id} className="min-w-0">
                    <Link
                      href={`/cars/${model.slug}`}
                      className="group block overflow-hidden rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface-subtle)]"
                      aria-label={`Explore ${model.brandName} ${model.name}`}
                    >
                      <CarMediaFrame
                        modelSlug={model.slug}
                        alt={`${model.brandName} ${model.name}`}
                        sizes="(max-width: 640px) 46vw, (max-width: 1024px) 33vw, 200px"
                        className="aspect-[16/10] border-0 sm:aspect-[4/3]"
                      />
                    </Link>
                    <figcaption className="pt-2">
                      <p className="truncate text-xs font-semibold text-[var(--text)]">
                        {model.brandName} {model.name}
                      </p>
                      <p className="mt-0.5 text-[11px] tabular-nums text-[var(--muted)]">
                        From {formatInrShort(model.minOnRoadPaise)}
                      </p>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>

            {heroPool ? (
              <div className="mt-5 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--sh-1)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={heroPool.state === "open" ? "accent" : "neutral"}>
                      {heroPool.state === "open"
                        ? "Open buyer pool"
                        : heroPool.state === "bidding"
                          ? "Dealer bidding"
                          : "Offers ready"}
                    </Badge>
                    <span className="text-xs text-[var(--muted)]">
                      {heroPool.cityName} · Buyer identities private
                    </span>
                  </div>
                  <Countdown targetDate={heroPool.closesAt} />
                </div>

                <div className="mt-3 space-y-3">
                  <div className="space-y-2">
                    <h2 className="text-base font-semibold text-[var(--text)]">
                      <Link
                        href={`/pools/${heroPool.slug}`}
                        className="underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--accent)]"
                      >
                        {heroPool.title}
                      </Link>
                    </h2>
                    <PoolProgress
                      memberCount={heroPool.memberCount}
                      minSize={heroPool.minSize}
                      targetSize={heroPool.targetSize}
                    />
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
                    <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs tabular-nums">
                      <div>
                        <p className="text-[var(--muted)]">Reference ex-showroom</p>
                        <p className="mt-0.5 font-semibold text-[var(--text)]">
                          {formatInrShort(heroPool.sampleExShowroomPaise)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[var(--muted)]">Est. on-road</p>
                        <p className="mt-0.5 font-semibold text-[var(--text)]">
                          {formatInrShort(heroPool.sampleOnRoadPaise)}
                        </p>
                      </div>
                    </div>
                    <Button size="sm" variant="secondary" asChild>
                      <Link href={`/pools/${heroPool.slug}`}>
                        View pool <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-4">
                <p className="text-sm font-medium text-[var(--text)]">No active pool is open yet.</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Browse a model and start a buyer pool for your preferred car.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Interactive On-Road Budget Explorer (Above-the-Fold Discovery Hook) */}
      <section className="mx-auto max-w-[1200px] space-y-4 px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
              Start with your budget
            </p>
            <h2 className="text-2xl font-semibold text-[var(--text)] sm:text-3xl">
              Cars within your on-road range
            </h2>
            <p className="max-w-2xl text-sm text-[var(--muted)]">
              Slide to your Mumbai on-road ceiling to filter models, compare trim counts, and inspect active buyer cohorts.
            </p>
          </div>
          <Link
            href="/cars"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline"
          >
            Browse all {catalog.models.length} cars
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <BudgetExplorer cityName={catalog.city.name} models={catalog.models} compact />
      </section>

      {/* 3. Browse by OEM Brand Showcase + Quick-View Modal */}
      <section className="mx-auto max-w-[1200px] space-y-4 px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
              Browse by OEM maker
            </p>
            <h2 className="text-2xl font-semibold text-[var(--text)] sm:text-3xl">
              All {catalog.brands.length} major car brands in one marketplace
            </h2>
            <p className="max-w-2xl text-sm text-[var(--muted)]">
              Click any automaker to preview every available model, starting Mumbai on-road estimate, and live cohort status.
            </p>
          </div>
          <Link
            href="/pools"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline"
          >
            View all open pools
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <BrandShowcase cityName={catalog.city.name} models={catalog.models} />
      </section>

      {/* 4. Interactive 4-Step Workflow Switcher */}
      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10">
        <HowItWorksInteractive />
      </section>

      {/* 5. Startup Thesis, Business Model & Governance Snapshot */}
      <section aria-labelledby="startup-details-heading" className="mx-auto max-w-[1200px] space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
              About GroupDrive · India Automotive Marketplace
            </p>
            <h2 id="startup-details-heading" className="text-2xl font-semibold text-[var(--text)] sm:text-3xl">
              Why we built GroupDrive, how we make money, and what stays protected
            </h2>
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              Solo car buyers negotiate blindly across individual dealerships while informal
              WhatsApp groups expose phone numbers to third-party brokers. GroupDrive pools
              verified local buyer demand for new passenger cars and collects sealed, line-by-line
              on-road quotes from authorised OEM dealers.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3 text-xs font-medium">
            <Link href="/about" className="text-[var(--accent)] hover:underline">
              Startup story
            </Link>
            <span className="text-[var(--border-strong)]" aria-hidden="true">/</span>
            <Link href="/pricing-model" className="text-[var(--accent)] hover:underline">
              Revenue model
            </Link>
            <span className="text-[var(--border-strong)]" aria-hidden="true">/</span>
            <Link href="/verification" className="text-[var(--accent)] hover:underline">
              Verification policy
            </Link>
            <span className="text-[var(--border-strong)]" aria-hidden="true">/</span>
            <Link href="/privacy" className="text-[var(--accent)] hover:underline">
              DPDP 2023 notice
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Building2,
              label: "Cars-Only Focus",
              title: "New passenger cars exclusively",
              body: `Built around ${catalog.models.length} verified models (${totalVariants} variants) across ${catalog.brands.length} OEM brands with Maharashtra RTO, 1+3 insurance, and 1% TCS line items.`,
            },
            {
              icon: IndianRupee,
              label: "Revenue & Money Safety",
              title: "₹0 buyer fee · Zero escrow held",
              body: "Buyers never pay GroupDrive or wire deposits to us. Verified dealerships pay a flat ₹3,000–₹5,000 fee per delivered vehicle after showroom invoicing.",
            },
            {
              icon: Lock,
              label: "DPDP Privacy Architecture",
              title: "AES-256 encrypted +91 contacts",
              body: "No public WhatsApp groups. Dealers see only cohort size and variant mix during bidding; your phone unlocks only on your explicit post-award consent.",
            },
            {
              icon: FileCheck2,
              label: "Dealership & Quote Audit",
              title: "GSTIN + OEM verified showrooms",
              body: "Every showroom passes 15-char GSTIN checks, attests to zero hidden charges, faces a ₹5,000 handling fee cap, and carries canary honeytoken leak detection.",
            },
          ].map((card) => (
            <div
              key={card.title}
              className="flex flex-col justify-between rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-1)]"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                    {card.label}
                  </span>
                  <card.icon className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-[var(--text)]">{card.title}</h3>
                <p className="text-xs leading-relaxed text-[var(--muted)]">{card.body}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Live Platform Footprint & City Rollout Clarity */}
        <div className="space-y-3 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 tabular-nums">
            {[
              { label: "Active Pilot Market", value: "Mumbai MMR" },
              { label: "Live Catalog & Trims", value: `${catalog.models.length} models · ${totalVariants} trims` },
              { label: "Models With Open Pools", value: `${openPoolModelsCount} open cohort${openPoolModelsCount === 1 ? "" : "s"}` },
              { label: "Grievance & Audit SLA", value: "24h ack · 48h triage" },
            ].map((item) => (
              <div key={item.label} className="space-y-0.5">
                <dt className="text-[11px] text-[var(--muted)]">{item.label}</dt>
                <dd className="text-sm font-semibold text-[var(--text)]">{item.value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3 text-xs">
            <span className="font-medium text-[var(--muted)]">Rollout map:</span>
            <Badge variant="accent">Mumbai MMR · Live Pilot</Badge>
            {["Pune", "Delhi NCR", "Ahmedabad", "Bengaluru", "Hyderabad"].map((city) => (
              <Badge key={city} variant="neutral">
                {city} · Planned (P3)
              </Badge>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Landing Page Sign-In / Free Account Creation */}
      <section
        id="account-signin"
        aria-labelledby="landing-signin-heading"
        className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10 scroll-mt-20"
      >
        <div className="grid gap-8 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface-subtle)] p-5 sm:p-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-6">
            <Badge variant="accent">Private Account · Buyers &amp; Verified Dealers</Badge>
            <h2 id="landing-signin-heading" className="text-2xl font-semibold text-[var(--text)] sm:text-3xl">
              Sign in with +91 OTP to reserve your cohort spot or bid
            </h2>
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              One encrypted mobile login gives buyers anonymous entry into open city pools and
              gives authorised dealership managers access to matching demand cohorts. Zero password
              friction, zero spam groups.
            </p>

            <ul className="space-y-2.5 border-t border-[var(--border)] pt-4 text-sm text-[var(--text)]">
              {[
                "Free buyer signup with consent-logged +91 OTP (no credit card or token)",
                "Switch trims or step out of a pool cleanly anytime before dealer bidding starts",
                "Authorised dealer managers can log in directly or apply via GSTIN + OEM letter",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs">
              <Link href="/dealer/apply" className="font-semibold text-[var(--accent)] hover:underline">
                Apply as Authorised Dealer
              </Link>
              <Link href="/privacy" className="text-[var(--muted)] hover:text-[var(--text)] hover:underline">
                Read DPDP Act 2023 Policy
              </Link>
              <Link href="/grievance" className="text-[var(--muted)] hover:text-[var(--text)] hover:underline">
                Grievance Officer
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            {session ? (
              <div className="rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--sh-1)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="success">Signed In</Badge>
                  <span className="text-xs font-medium text-[var(--muted)] uppercase">
                    {session.role} account
                  </span>
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold text-[var(--text)]">
                    Welcome back, {session.publicDisplayName}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--muted)]">
                    Your encrypted session is active. Track joined pools, sealed bids, and DPDP
                    consent controls inside your workspace.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 pt-1">
                  <Button asChild>
                    <Link href={dashboardHref}>
                      Open My Workspace <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button variant="secondary" asChild>
                    <Link href="/pools">Browse Open Pools</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <OtpLoginForm
                nextPath="/dashboard"
                allowDevBypass={allowDevBypass}
                className="w-full max-w-lg lg:ml-auto"
              />
            )}
          </div>
        </div>
      </section>

      {/* 6. Savings Benchmark & Privacy Comparison Tabs */}
      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10">
        <HomeProofTabs ledgerEntries={ledgerEntries} />
      </section>

      {/* 7. Authorised Dealerships CTA */}
      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-col gap-5 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="max-w-2xl space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              For authorised dealerships
            </p>
            <h2 className="text-xl font-semibold text-[var(--text)] sm:text-2xl">
              Respond to verified demand cohorts with one sealed quote
            </h2>
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              Review pre-verified city buyer pools for your authorised OEM brands and pay a flat fee only upon verified delivery.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" asChild>
              <Link href="/for-dealers">Dealer process</Link>
            </Button>
            <Button asChild>
              <Link href="/dealer/apply">Apply to join</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* 8. FAQ & Startup Governance Links */}
      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10">
        <div className="grid gap-6 md:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] md:gap-12">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
              Straight answers
            </p>
            <h2 className="text-2xl font-semibold text-[var(--text)] sm:text-3xl">
              Before you join a pool
            </h2>
            <p className="text-xs text-[var(--muted)]">
              Mumbai Metropolitan Region pilot · No WhatsApp groups · Grievances triaged within 48 hours.
            </p>
            <Link
              href="/faq"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline"
            >
              Read all FAQs <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {[
              {
                question: "Do I buy the car from GroupDrive?",
                answer:
                  "No. You review dealer offers and buy directly from the authorised showroom. The invoice, registration and OEM warranty are in your name.",
              },
              {
                question: "Does joining a pool commit me to buying?",
                answer:
                  "No. Buyer membership is free, and you can leave before the pool locks for bidding. Accepting an offer always needs your confirmation.",
              },
              {
                question: "When does a dealer receive my contact details?",
                answer:
                  "Your details stay private while you compare offers. A dealer contact handoff happens only after you choose an offer and consent to share your details.",
              },
              {
                question: "How is GroupDrive funded if buyers pay ₹0?",
                answer:
                  "Authorised dealerships pay a flat fixed platform fee only after confirmed vehicle delivery. We do not mark up car prices or collect booking deposits.",
              },
            ].map((item) => (
              <details key={item.question} className="group py-1">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-left text-sm font-semibold text-[var(--text)] marker:content-none focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
                  <span>{item.question}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-[var(--muted)] transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="max-w-[62ch] pb-4 pr-8 text-sm leading-relaxed text-[var(--muted)]">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
