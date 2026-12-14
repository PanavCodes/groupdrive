import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Stepper } from "@/components/ui/stepper";
import { BidCompare } from "@/components/domain/BidCompare";
import { CarMediaFrame } from "@/components/domain/CarMediaFrame";
import { Countdown } from "@/components/domain/Countdown";
import { FairPriceMeter } from "@/components/domain/FairPriceMeter";
import { PoolActionsPanel } from "@/components/domain/PoolActionsPanel";
import { PoolProgress } from "@/components/domain/PoolProgress";
import { PoolQaThread } from "@/components/domain/PoolQaThread";
import { PriceBreakdown } from "@/components/domain/PriceBreakdown";
import { Timeline } from "@/components/domain/Timeline";
import { getVerifiedSession } from "@/lib/auth/session";
import { getPoolDetailForViewer } from "@/lib/queries/pools";

export const dynamic = "force-dynamic";

export default async function PoolDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const session = await getVerifiedSession();
  const data = await getPoolDetailForViewer(id, session);

  if (!data) notFound();

  const {
    pool,
    variants,
    memberCount,
    bidCount,
    variantMix,
    colorMix,
    exchangeInterestCount,
    financeInterestCount,
    recentActivity,
    questions,
    myMembership,
    rankedBids,
    rankingWeights,
    fairBenchmarkPaise,
  } = data;

  const isBuyerSignedIn = session?.role === "buyer";
  const canPostQa = session?.role === "buyer" || session?.role === "dealer";
  const activeDeadline =
    pool.state === "bidding" && pool.biddingEndsAt
      ? pool.biddingEndsAt
      : pool.state === "awarded" && pool.confirmEndsAt
        ? pool.confirmEndsAt
        : pool.closesAt;

  const baseVariant = variants[0];
  const carName = pool.brandName && pool.modelName ? `${pool.brandName} ${pool.modelName}` : pool.title;
  const isAfterAward = ["awarded", "booking", "fulfilled"].includes(pool.state);
  const buyersNeeded = Math.max(0, pool.minSize - memberCount);
  const status = describePoolStatus(pool.state, buyersNeeded, bidCount);

  const lifecycleSteps = [
    {
      label: "Buyers join",
      description: `Dealers bid from ${pool.minSize} buyers`,
      status: pool.state === "open" ? ("current" as const) : ("done" as const),
    },
    {
      label: "Pool locks",
      description: "No new buyers",
      status:
        pool.state === "open"
          ? ("upcoming" as const)
          : pool.state === "locked"
            ? ("current" as const)
            : ("done" as const),
    },
    {
      label: "Dealers bid",
      description: "Sealed offers, 72 hours",
      status:
        pool.state === "bidding"
          ? ("current" as const)
          : isAfterAward
            ? ("done" as const)
            : ("upcoming" as const),
    },
    {
      label: "You choose",
      description: "Compare and buy direct",
      status: isAfterAward ? ("current" as const) : ("upcoming" as const),
    },
  ];

  return (
    <div className="mx-auto max-w-[1200px] space-y-12 px-4 pb-28 pt-8 sm:px-6 sm:pb-16">
      {/* Header: what this is, where it stands, what to do */}
      <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="space-y-6 lg:col-span-6">
          <div className="space-y-3">
            <nav aria-label="Breadcrumb" className="text-sm text-[var(--muted)]">
              <Link href="/pools" className="hover:text-[var(--text)] hover:underline">
                Open pools
              </Link>
              <span aria-hidden="true"> / </span>
              <span className="text-[var(--text)]">{carName}</span>
            </nav>
            <h1 className="text-4xl text-[var(--text)] sm:text-5xl">{carName}</h1>
            <p className="text-[var(--muted)]">
              {pool.title}
            </p>
          </div>

          <div className="space-y-4 rounded-[var(--r-lg)] border border-[var(--border)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-[var(--text)]">{status.title}</p>
              <Countdown targetDate={activeDeadline} />
            </div>
            <p className="text-sm text-[var(--muted)]">{status.next}</p>
            <PoolProgress memberCount={memberCount} minSize={pool.minSize} targetSize={pool.targetSize} />
            <PoolActionsPanel
              poolId={pool.id}
              poolSlug={pool.slug}
              poolTitle={pool.title}
              poolState={pool.state}
              cityName={pool.cityName}
              modelTitle={carName}
              memberCount={memberCount}
              targetSize={pool.targetSize}
              minSize={pool.minSize}
              variants={variants}
              isJoined={myMembership !== null}
              initialPreferences={myMembership}
              isBuyerSignedIn={isBuyerSignedIn}
              hasVerifiedPhone={Boolean(session?.hasVerifiedPhone)}
              userId={session?.userId}
              referralCode={sp.ref}
              canSeeOffers={isAfterAward}
            />
          </div>
        </div>

        <div className="lg:col-span-6">
          <CarMediaFrame
            modelSlug={pool.modelSlug}
            alt={carName}
            priority
            sizes="(max-width: 1024px) 100vw, 580px"
            className="aspect-[16/10] rounded-[var(--r-lg)] border border-[var(--border)]"
          />
        </div>
      </div>

      <section aria-label="Pool stages">
        <Stepper steps={lifecycleSteps} />
      </section>

      {/* Offers come first once they exist */}
      {isAfterAward ? (
        <section id="offers" aria-labelledby="offers-heading" className="scroll-mt-20 space-y-4">
          <h2 id="offers-heading" className="text-2xl text-[var(--text)] sm:text-3xl">
            Dealer offers
          </h2>
          {rankedBids.length > 0 ? (
            <BidCompare
              poolId={pool.id}
              poolState={pool.state}
              bids={rankedBids}
              weights={rankingWeights}
              alreadyConfirmedBidId={myMembership?.selectedBidId ?? null}
            />
          ) : (
            <Card className="shadow-none">
              <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="flex items-center gap-2 font-semibold text-[var(--text)]">
                    <Lock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                    Offers are visible only to buyers in this pool
                  </p>
                  <p className="text-sm text-[var(--muted)]">
                    Dealers&apos; prices are private. Sign in with the account you joined with to compare them.
                  </p>
                </div>
                {!session ? (
                  <Button asChild>
                    <Link href={`/login?next=/pools/${pool.slug}`}>Sign in to see offers</Link>
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          )}
        </section>
      ) : null}

      {/* What the pool wants + price check */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section aria-labelledby="demand-heading" className="space-y-4 rounded-[var(--r-lg)] border border-[var(--border)] p-5 sm:p-6 lg:col-span-7">
          <div className="space-y-1">
            <h2 id="demand-heading" className="text-xl text-[var(--text)]">What this pool wants</h2>
            <p className="text-sm text-[var(--muted)]">
              Dealers bid on these totals. They never see names or phone numbers.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text)]">Variants</h3>
              {variantMix.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No one has picked a variant yet.</p>
              ) : (
                <ul className="divide-y divide-[var(--border)] text-sm tabular-nums">
                  {variantMix.map((v) => (
                    <li key={v.name} className="flex justify-between gap-3 py-2">
                      <span className="text-[var(--muted)]">{v.name}</span>
                      <span className="font-semibold text-[var(--text)]">{v.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[var(--text)]">Colours and extras</h3>
              <ul className="divide-y divide-[var(--border)] text-sm tabular-nums">
                {colorMix.map((c) => (
                  <li key={c.color} className="flex justify-between gap-3 py-2">
                    <span className="text-[var(--muted)]">{c.color}</span>
                    <span className="font-semibold text-[var(--text)]">{c.count}</span>
                  </li>
                ))}
                <li className="flex justify-between gap-3 py-2">
                  <span className="text-[var(--muted)]">Want to exchange an old car</span>
                  <span className="font-semibold text-[var(--text)]">{exchangeInterestCount}</span>
                </li>
                <li className="flex justify-between gap-3 py-2">
                  <span className="text-[var(--muted)]">Want loan quotes</span>
                  <span className="font-semibold text-[var(--text)]">{financeInterestCount}</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <div className="space-y-4 lg:col-span-5">
          <FairPriceMeter
            fairEstimatePaise={fairBenchmarkPaise}
            bidNetOnRoadPaise={rankedBids[0]?.netOnRoadPaise}
            verdict={rankedBids[0]?.fairPriceComparison.verdict}
            savingsPaise={rankedBids[0]?.fairPriceComparison.savingsPaise}
          />
          <div className="space-y-2 rounded-[var(--r-lg)] bg-[var(--surface-subtle)] p-5 text-sm">
            <p className="flex items-center gap-2 font-semibold text-[var(--text)]">
              <ShieldCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Your privacy in this pool
            </p>
            <ul className="space-y-1.5 text-[var(--muted)]">
              <li>No group chat. Other buyers never see your name or number.</li>
              <li>Dealers can&apos;t see each other&apos;s offers.</li>
              <li>A dealer gets your number only after you accept their offer and say yes.</li>
            </ul>
          </div>
        </div>
      </div>

      {baseVariant ? (
        <PriceBreakdown
          title={`Estimated on-road price · ${baseVariant.name}`}
          lines={[
            { kind: "ex_showroom", label: "Ex-showroom price", amountPaise: baseVariant.estimate.exShowroomPaise, included: true },
            { kind: "rto", label: `Road tax and registration (${baseVariant.estimate.rtoRatePercent}%)`, amountPaise: baseVariant.estimate.rtoPaise, included: true },
            { kind: "insurance", label: "Insurance (1 + 3 years)", amountPaise: baseVariant.estimate.insurancePaise, included: true },
            { kind: "tcs", label: "TCS (1% above ₹10 lakh)", amountPaise: baseVariant.estimate.tcsPaise, included: true },
            { kind: "fastag", label: "FASTag", amountPaise: baseVariant.estimate.fastagPaise, included: true },
            { kind: "handling", label: "Handling charges", amountPaise: 0, included: true },
          ]}
          netTotalPaise={baseVariant.estimate.totalOnRoadPaise}
          defaultOpen={false}
        />
      ) : null}

      <div className="grid gap-8 lg:grid-cols-12">
        <section aria-labelledby="activity-heading" className="space-y-3 lg:col-span-5">
          <h2 id="activity-heading" className="text-xl text-[var(--text)]">Recent activity</h2>
          <Timeline entries={recentActivity} />
        </section>

        <div id="qa" className="scroll-mt-20 lg:col-span-7">
          <PoolQaThread poolId={pool.id} questions={questions} canPost={canPostQa} />
        </div>
      </div>
    </div>
  );
}

function describePoolStatus(
  state: string,
  buyersNeeded: number,
  bidCount: number
): { title: string; next: string } {
  switch (state) {
    case "open":
      return buyersNeeded > 0
        ? {
            title: "Open to join",
            next: `${buyersNeeded} more buyer${buyersNeeded === 1 ? "" : "s"} needed before dealers can bid. Joining is free and you can leave until the pool locks.`,
          }
        : {
            title: "Open to join",
            next: "Enough buyers have joined. Dealers start bidding when the pool closes, and more buyers can mean better offers.",
          };
    case "locked":
      return { title: "Pool locked", next: "No new buyers. Dealer bidding opens shortly." };
    case "bidding":
      return {
        title: "Dealers are bidding",
        next: `${bidCount} sealed offer${bidCount === 1 ? "" : "s"} so far. You will see every offer, itemised, when bidding ends.`,
      };
    case "awarded":
      return { title: "Offers are ready", next: "Compare the offers below and accept one before the deadline." };
    case "booking":
      return { title: "Booking", next: "Buyers are booking with the chosen dealer." };
    case "fulfilled":
      return { title: "Delivered", next: "Cars from this pool have been delivered." };
    case "expired":
      return { title: "Pool closed", next: "Not enough buyers joined in time. You can start a new pool for this car." };
    default:
      return { title: "Pool cancelled", next: "This pool was cancelled." };
  }
}
