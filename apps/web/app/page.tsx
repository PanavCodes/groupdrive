import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  IndianRupee,
  Lock,
  ShieldCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BudgetExplorer } from "@/components/domain/BudgetExplorer";
import { CarMediaFrame } from "@/components/domain/CarMediaFrame";
import { CityCoverageSection } from "@/components/domain/CityCoverageSection";
import { PoolCard } from "@/components/domain/PoolCard";
import { estimateOnRoadPrice, type FuelType } from "@/lib/domain/pricing";
import { LAUNCH_MARKET_COVERAGE } from "@/lib/market";
import { formatInrExact } from "@/lib/money/inr";
import { getCatalogForLaunchMarket, getSavingsLedgerEntries } from "@/lib/queries/catalog";
import { listPublicPools } from "@/lib/queries/pools";

export const dynamic = "force-dynamic";

const TRUST_POINTS = [
  { icon: IndianRupee, title: "Free for buyers", body: "Dealers pay us only after a car is delivered." },
  { icon: Lock, title: "Your number stays private", body: "No WhatsApp groups. Dealers get it only if you say yes." },
  { icon: FileText, title: "Every rupee itemised", body: "RTO, insurance, TCS and extras listed line by line." },
  { icon: ShieldCheck, title: "Verified dealers only", body: "GST and brand authorisation checked by our team." },
] as const;

const STEPS = [
  {
    title: "Join a pool for your car",
    body: "Pick the model and variants you want. Joining is free, and you can leave any time before the pool locks.",
  },
  {
    title: "Dealers send sealed offers",
    body: "Authorised dealers bid for the whole group. No dealer can see another dealer's offer.",
  },
  {
    title: "Compare and buy direct",
    body: "See every offer side by side, itemised. Pick one and buy from the showroom in your own name.",
  },
] as const;

const COMPARISON_ROWS = [
  { label: "Who negotiates", alone: "You, one showroom at a time", group: "Whoever is loudest in the chat", us: "Dealers compete for the whole pool" },
  { label: "Your phone number", alone: "Shared with every showroom", group: "Visible to every group member", us: "Private until you choose a dealer" },
  { label: "Price clarity", alone: "Extras appear at billing", group: "Screenshots and rumours", us: "Itemised on-road offer, no hidden charges" },
  { label: "Who you deal with", alone: "Any showroom, unchecked", group: "Unknown members and brokers", us: "Dealers verified by our team" },
] as const;

const FAQS = [
  {
    question: "Do I buy the car from GroupDrive?",
    answer:
      "No. You buy directly from the authorised showroom. The invoice, registration and OEM warranty are in your name.",
  },
  {
    question: "Does joining a pool commit me to buying?",
    answer:
      "No. Joining is free and you can leave before the pool locks for bidding. Accepting an offer always needs your confirmation.",
  },
  {
    question: "When does a dealer get my phone number?",
    answer:
      "Only after you accept an offer and agree to share it with that one dealer. Until then dealers see only how many buyers want which variant.",
  },
  {
    question: "How does GroupDrive make money?",
    answer:
      "The winning dealer pays a fixed fee after your car is delivered. We never add a margin to the car price or take deposits.",
  },
] as const;

function fuelFromVariantName(variantName: string): FuelType {
  const name = variantName.toLowerCase();
  if (name.includes("diesel")) return "diesel";
  if (name.includes("cng")) return "cng";
  if (name.includes("hybrid")) return "hybrid";
  if (name.includes("ev") || name.includes("electric")) return "ev";
  return "petrol";
}

export default async function HomePage() {
  const [catalog, ledgerEntries, pools] = await Promise.all([
    getCatalogForLaunchMarket(),
    getSavingsLedgerEntries(),
    listPublicPools({ sort: "closing" }),
  ]);

  const example = ledgerEntries[0] ?? null;
  const exampleModel = example
    ? catalog.models.find(
        (model) => model.brandName === example.brandName && model.name === example.modelName
      )
    : undefined;
  const exampleBreakdown = example
    ? estimateOnRoadPrice({
        stateCode: "MH",
        exShowroomPaise: example.exShowroomPaise,
        fuel: fuelFromVariantName(example.variantName),
      })
    : null;

  const activePools = pools.filter((pool) =>
    ["open", "locked", "bidding", "awarded"].includes(pool.state)
  );
  const buyersInActivePools = activePools.reduce((sum, pool) => sum + Number(pool.memberCount), 0);
  const openPools = pools.filter((pool) => pool.state === "open").slice(0, 3);
  const featuredPools = openPools.length > 0 ? openPools : pools.slice(0, 3);

  return (
    <div>
      {/* 1. Hero: the promise, and a real price tag that proves it */}
      <section className="border-b border-[var(--border)]">
        <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-12 lg:py-20">
          <div className="space-y-6 lg:col-span-6">
            <p className="eyebrow">{LAUNCH_MARKET_COVERAGE}</p>
            <h1 className="text-[40px] leading-[1.05] text-[var(--text)] sm:text-[56px] lg:text-[64px]">
              Buy your car together. Pay less.
            </h1>
            <p className="max-w-[48ch] text-lg leading-relaxed text-[var(--muted)]">
              Join other {catalog.city.name} buyers who want the same car. Verified dealers send
              sealed, itemised offers for the whole group. You compare them and buy directly from
              the showroom.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" asChild>
                <Link href="/cars">
                  Find my car <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button size="lg" variant="secondary" asChild>
                <Link href="/how-it-works">How it works</Link>
              </Button>
            </div>
            <p className="text-sm text-[var(--muted)]">
              Free for buyers · No WhatsApp groups · Leave any time before bidding
            </p>
          </div>

          <div className="lg:col-span-6">
            {example ? (
              <figure className="overflow-hidden rounded-[var(--r-lg)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--sh-2)]">
                {exampleModel ? (
                  <CarMediaFrame
                    modelSlug={exampleModel.slug}
                    alt={`${example.brandName} ${example.modelName}`}
                    priority
                    sizes="(max-width: 1024px) 100vw, 560px"
                    className="aspect-[16/8] rounded-none border-0 border-b border-[var(--border)]"
                  />
                ) : null}
                <div className="space-y-5 p-5 sm:p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-[var(--text)]">
                      {example.brandName} {example.modelName}{" "}
                      <span className="font-normal text-[var(--muted)]">{example.variantName}</span>
                    </p>
                    <p className="text-xs text-[var(--muted)]">Pool of {example.poolSize} buyers</p>
                  </div>

                  <dl className="space-y-3">
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-sm text-[var(--muted)]">Best walk-in quote</dt>
                      <dd className="price text-lg text-[var(--muted)] line-through decoration-1">
                        {formatInrExact(example.walkInQuotePaise)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-sm font-medium text-[var(--text)]">Pool&apos;s winning offer</dt>
                      <dd className="price text-3xl text-[var(--text)] sm:text-4xl">
                        {formatInrExact(example.winningBidPaise)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex items-center justify-between gap-3 rounded-[var(--r-md)] bg-[var(--accent-soft)] px-4 py-3">
                    <span className="text-sm font-medium text-[var(--accent)]">Saved on the on-road price</span>
                    <span className="price text-xl text-[var(--accent)]">
                      {formatInrExact(example.savingsPaise)}
                    </span>
                  </div>

                  <figcaption className="text-xs leading-relaxed text-[var(--muted)]">
                    {example.isReferenceSeed ? "Example from a reference pool. " : ""}
                    Your saving depends on the car, the pool size and the offers dealers make.
                  </figcaption>
                </div>
              </figure>
            ) : (
              <div className="rounded-[var(--r-lg)] border border-[var(--border)] bg-[var(--surface-subtle)] p-8">
                <p className="text-base font-semibold text-[var(--text)]">Results will appear here</p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Once our first pools deliver cars, we publish what buyers actually saved.
                </p>
              </div>
            )}
          </div>
        </div>

        <ul className="mx-auto grid max-w-[1200px] gap-6 border-t border-[var(--border)] px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          {TRUST_POINTS.map((point) => (
            <li key={point.title} className="flex gap-3">
              <point.icon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[var(--text)]">{point.title}</p>
                <p className="mt-0.5 text-sm text-[var(--muted)]">{point.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* 2. Pools open right now */}
      <section aria-labelledby="open-pools-heading" className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="eyebrow">Open now</p>
            <h2 id="open-pools-heading" className="text-3xl text-[var(--text)] sm:text-4xl">
              Pools you can join today
            </h2>
            {activePools.length > 0 ? (
              <p className="text-[var(--muted)]">
                <span className="font-semibold text-[var(--text)] tabular-nums">
                  {activePools.length}
                </span>{" "}
                active {activePools.length === 1 ? "pool" : "pools"} ·{" "}
                <span className="font-semibold text-[var(--text)] tabular-nums">
                  {buyersInActivePools}
                </span>{" "}
                {buyersInActivePools === 1 ? "buyer" : "buyers"} in them right now. Live
                counts, not sign-ups.
              </p>
            ) : null}
          </div>
          <Link
            href="/pools"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline"
          >
            See all pools <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        {featuredPools.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredPools.map((pool, index) => (
              <PoolCard key={pool.id} pool={pool} priority={index === 0} />
            ))}
          </div>
        ) : (
          <div className="rounded-[var(--r-lg)] border border-dashed border-[var(--border-strong)] p-8 text-center">
            <p className="font-semibold text-[var(--text)]">No pools are open right now</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Pick a car and start the first pool. Others can join from your share link.
            </p>
            <Button className="mt-4" asChild>
              <Link href="/cars">Choose a car</Link>
            </Button>
          </div>
        )}
      </section>

      {/* 3. Budget search */}
      <section
        id="budget-explorer"
        aria-labelledby="budget-heading"
        className="scroll-mt-20 border-y border-[var(--border)] bg-[var(--surface-subtle)]"
      >
        <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="eyebrow">Start with your budget</p>
              <h2 id="budget-heading" className="text-3xl text-[var(--text)] sm:text-4xl">
                Cars you can afford, on-road
              </h2>
              <p className="max-w-[56ch] text-[var(--muted)]">
                Set your budget to see cars by their full {catalog.city.name} on-road price, not just
                the showroom sticker.
              </p>
            </div>
            <Link
              href="/cars"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline"
            >
              All {catalog.models.length} cars <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <BudgetExplorer cityName={catalog.city.name} models={catalog.models} compact />
        </div>
      </section>

      {/* 4. How it works, with an itemised offer as proof */}
      <section aria-labelledby="how-heading" className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-8">
            <div className="space-y-2">
              <p className="eyebrow">How it works</p>
              <h2 id="how-heading" className="text-3xl text-[var(--text)] sm:text-4xl">
                Three steps from wish list to keys
              </h2>
            </div>
            <ol className="space-y-6">
              {STEPS.map((step, index) => (
                <li key={step.title} className="flex gap-4">
                  <span
                    className="price flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] text-sm text-[var(--text)]"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-lg text-[var(--text)]">{step.title}</h3>
                    <p className="mt-1 text-[var(--muted)]">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Link
              href="/how-it-works"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline"
            >
              The full process, step by step <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {example && exampleBreakdown ? (
            <div className="rounded-[var(--r-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-semibold text-[var(--text)]">What an offer looks like</p>
                <p className="text-xs text-[var(--muted)]">
                  {example.modelName} · {catalog.city.name} estimate
                </p>
              </div>
              <dl className="mt-5 divide-y divide-[var(--border)] text-sm">
                {[
                  { label: "Ex-showroom price", value: exampleBreakdown.exShowroomPaise },
                  { label: `Road tax and registration (RTO, ${exampleBreakdown.rtoRatePercent}%)`, value: exampleBreakdown.rtoPaise },
                  { label: "Insurance (1 year own damage + 3 year third party)", value: exampleBreakdown.insurancePaise },
                  { label: "TCS (1% income tax collected, claimable)", value: exampleBreakdown.tcsPaise },
                  { label: "FASTag", value: exampleBreakdown.fastagPaise },
                  { label: "Handling charges", value: exampleBreakdown.handlingPaise },
                ].map((row) => (
                  <div key={row.label} className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="text-[var(--muted)]">{row.label}</dt>
                    <dd className="tabular-nums font-medium text-[var(--text)]">{formatInrExact(row.value)}</dd>
                  </div>
                ))}
                <div className="flex items-baseline justify-between gap-4 pt-4">
                  <dt className="font-semibold text-[var(--text)]">On-road price</dt>
                  <dd className="price text-2xl text-[var(--text)]">
                    {formatInrExact(exampleBreakdown.totalOnRoadPaise)}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 text-xs leading-relaxed text-[var(--muted)]">
                Every dealer offer uses these same lines and confirms there are no other mandatory
                charges, so offers compare like for like.
              </p>
            </div>
          ) : null}
        </div>
      </section>

      {/* 5. Why GroupDrive */}
      <section aria-labelledby="compare-heading" className="border-y border-[var(--border)] bg-[var(--surface-subtle)]">
        <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-16 sm:px-6">
          <div className="max-w-2xl space-y-2">
            <p className="eyebrow">Why GroupDrive</p>
            <h2 id="compare-heading" className="text-3xl text-[var(--text)] sm:text-4xl">
              Group buying without the WhatsApp group
            </h2>
            <p className="text-[var(--muted)]">
              Buyer groups on WhatsApp expose every member&apos;s number to strangers and brokers.
              GroupDrive keeps the buying power and drops the risk.
            </p>
          </div>

          <div
            role="region"
            aria-label="Comparison table, scrolls sideways"
            tabIndex={0}
            className="overflow-x-auto rounded-[var(--r-lg)] border border-[var(--border)] bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">Buying alone, in a WhatsApp group, or with GroupDrive</caption>
              <thead>
                <tr className="border-b border-[var(--border)]">
                  <th scope="col" className="w-1/4 px-5 py-4 font-medium text-[var(--muted)]">
                    <span className="sr-only">Compare</span>
                  </th>
                  <th scope="col" className="px-5 py-4 font-medium text-[var(--muted)]">Buying alone</th>
                  <th scope="col" className="px-5 py-4 font-medium text-[var(--muted)]">WhatsApp group</th>
                  <th scope="col" className="bg-[var(--accent-soft)] px-5 py-4 font-semibold text-[var(--accent)]">
                    GroupDrive
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="px-5 py-4 font-medium text-[var(--text)]">{row.label}</th>
                    <td className="px-5 py-4 text-[var(--muted)]">
                      <span className="inline-flex items-start gap-2">
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                        {row.alone}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-[var(--muted)]">
                      <span className="inline-flex items-start gap-2">
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                        {row.group}
                      </span>
                    </td>
                    <td className="bg-[var(--accent-soft)]/40 px-5 py-4 font-medium text-[var(--text)]">
                      <span className="inline-flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                        {row.us}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 6. FAQ, dealers, other cities, close */}
      <section aria-labelledby="faq-heading" className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-16">
          <div className="space-y-3">
            <p className="eyebrow">Questions</p>
            <h2 id="faq-heading" className="text-3xl text-[var(--text)] sm:text-4xl">
              Before you join a pool
            </h2>
            <Link
              href="/faq"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline"
            >
              Read all FAQs <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {FAQS.map((item) => (
              <details key={item.question} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-semibold text-[var(--text)] marker:content-none">
                  <span>{item.question}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-[var(--muted)] motion-safe:transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="max-w-[62ch] pb-5 pr-8 text-[var(--muted)]">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>

        <div className="mt-16 grid gap-5 lg:grid-cols-2">
          <div className="flex flex-col justify-between gap-8 rounded-[var(--r-lg)] bg-[var(--accent)] p-6 text-[var(--accent-foreground)] sm:p-8">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] opacity-80">For car buyers</p>
              <h2 className="text-2xl sm:text-3xl">See what your car really costs</h2>
              <p className="max-w-[46ch] opacity-90">
                Search {catalog.models.length} cars by on-road price, then join or start a pool. It
                takes two minutes and costs nothing.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" variant="secondary" asChild className="border-transparent">
                <Link href="/cars">
                  Find my car <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
          <div className="flex flex-col justify-between gap-8 rounded-[var(--r-lg)] border border-[var(--border)] bg-[var(--surface-subtle)] p-6 sm:p-8">
            <div className="space-y-3">
              <p className="eyebrow">For authorised dealers</p>
              <h2 className="text-2xl text-[var(--text)] sm:text-3xl">Sell more cars with one sealed offer</h2>
              <p className="max-w-[46ch] text-[var(--muted)]">
                See real, verified demand for your brands in your city. Pay a fixed fee only when a
                car is delivered.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" asChild>
                <Link href="/dealer/apply">Apply as a dealer</Link>
              </Button>
              <Button size="lg" variant="ghost" asChild>
                <Link href="/for-dealers">
                  How it works <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-16">
          <CityCoverageSection
            totalModelsCount={catalog.models.length}
            totalBrandsCount={catalog.brands.length}
          />
        </div>
      </section>
    </div>
  );
}
