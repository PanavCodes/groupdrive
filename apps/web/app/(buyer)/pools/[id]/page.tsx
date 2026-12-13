import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

  const lifecycleSteps = [
    {
      label: "1. Pool Open",
      description: `Min ${pool.minSize} verified buyers`,
      status: pool.state === "open" ? ("current" as const) : ("done" as const),
    },
    {
      label: "2. Locked",
      description: "Roster frozen",
      status:
        pool.state === "open"
          ? ("upcoming" as const)
          : pool.state === "locked"
            ? ("current" as const)
            : ("done" as const),
    },
    {
      label: "3. Sealed Bidding",
      description: `${bidCount} authorised bid${bidCount === 1 ? "" : "s"}`,
      status:
        pool.state === "bidding"
          ? ("current" as const)
          : ["awarded", "booking", "fulfilled"].includes(pool.state)
            ? ("done" as const)
            : ("upcoming" as const),
    },
    {
      label: "4. Award & Direct Book",
      description: "Compare & unlock",
      status: ["awarded", "booking", "fulfilled"].includes(pool.state)
        ? ("current" as const)
        : ("upcoming" as const),
    },
  ];

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-8 pb-24 sm:pb-12 sm:px-6 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center min-w-0">
          <div className="w-full sm:w-44 shrink-0 overflow-hidden rounded-[var(--r-md)] border border-[var(--border)]">
            <CarMediaFrame
              modelSlug={pool.modelSlug}
              alt={pool.title}
              priority
              sizes="(max-width: 640px) 100vw, 176px"
              className="border-b-0"
            />
          </div>
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="accent">{pool.cityName}</Badge>
              <Badge variant="neutral">{pool.state.toUpperCase()}</Badge>
              <Badge variant="neutral">{pool.cycleTag}</Badge>
              <Countdown targetDate={activeDeadline} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--text)]">{pool.title}</h1>
            <p className="text-sm text-[var(--muted)]">
              {pool.brandName ? `${pool.brandName} ${pool.modelName ?? ""} · ` : ""}
              Zero platform fee · Direct authorised showroom booking · No WhatsApp group exposure.
            </p>
          </div>
        </div>

        <PoolActionsPanel
          poolId={pool.id}
          poolSlug={pool.slug}
          poolTitle={pool.title}
          poolState={pool.state}
          variants={variants}
          isJoined={myMembership !== null}
          initialPreferences={myMembership}
          isBuyerSignedIn={isBuyerSignedIn}
          userId={session?.userId}
          referralCode={sp.ref}
        />
      </div>

      {/* Stepper */}
      <Stepper steps={lifecycleSteps} />

      {/* Progress & Demand Mix */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Group Momentum &amp; Anonymised Demand Mix</CardTitle>
            <p className="text-xs text-[var(--muted)] mt-1">
              Authorised dealers bid using these aggregate variant/colour totals — zero buyer phone numbers or names are visible.
            </p>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-3 gap-2.5 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-center tabular-nums">
              <div>
                <p className="text-[11px] font-medium text-[var(--muted)]">Verified Joined</p>
                <p className="mt-0.5 text-lg font-semibold text-[var(--accent)]">{memberCount}</p>
              </div>
              <div className="border-x border-[var(--border)]">
                <p className="text-[11px] font-medium text-[var(--muted)]">Min Threshold</p>
                <p className="mt-0.5 text-lg font-semibold text-[var(--text)]">{pool.minSize}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[var(--muted)]">Cohort Target</p>
                <p className="mt-0.5 text-lg font-semibold text-[var(--text)]">{pool.targetSize}</p>
              </div>
            </div>

            <PoolProgress
              memberCount={memberCount}
              minSize={pool.minSize}
              targetSize={pool.targetSize}
            />

            <div className="grid gap-4 sm:grid-cols-2 border-t border-[var(--border)] pt-4 text-xs">
              <div>
                <p className="font-semibold text-[var(--text)] mb-1.5">Preferred Variants</p>
                {variantMix.length === 0 ? (
                  <p className="text-[var(--muted)]">No variants selected yet.</p>
                ) : (
                  <ul className="space-y-1 tabular-nums">
                    {variantMix.map((v) => (
                      <li key={v.name} className="flex justify-between text-[var(--muted)]">
                        <span>{v.name}</span>
                        <span className="font-semibold text-[var(--text)]">{v.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <p className="font-semibold text-[var(--text)] mb-1.5">Colours &amp; Trade-in Signals</p>
                <ul className="space-y-1 tabular-nums text-[var(--muted)]">
                  {colorMix.map((c) => (
                    <li key={c.color} className="flex justify-between">
                      <span>{c.color}</span>
                      <span className="font-semibold text-[var(--text)]">{c.count}</span>
                    </li>
                  ))}
                  <li className="flex justify-between pt-1 border-t border-[var(--border)]">
                    <span>Old-car exchange requested</span>
                    <span className="font-semibold text-[var(--text)]">{exchangeInterestCount}</span>
                  </li>
                  <li className="flex justify-between">
                    <span>Finance comparison requested</span>
                    <span className="font-semibold text-[var(--text)]">{financeInterestCount}</span>
                  </li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-5 space-y-4">
          <FairPriceMeter
            fairEstimatePaise={fairBenchmarkPaise}
            bidNetOnRoadPaise={rankedBids[0]?.netOnRoadPaise}
            verdict={rankedBids[0]?.fairPriceComparison.verdict}
            savingsPaise={rankedBids[0]?.fairPriceComparison.savingsPaise}
          />
          <Card>
            <CardContent className="p-4 space-y-2 text-xs text-[var(--muted)]">
              <p className="flex items-center gap-1.5 font-semibold text-[var(--text)]">
                <ShieldCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Sealed Integrity Guarantee</span>
              </p>
              <p>
                During bidding, dealers cannot inspect rival quotes. Your verified phone number stays AES-encrypted and is unlocked only after you explicitly accept an awarded quote.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Post-Award Carwow-Style Bid Comparison */}
      {["awarded", "booking", "fulfilled"].includes(pool.state) ? (
        rankedBids.length > 0 ? (
          <BidCompare
            poolId={pool.id}
            poolState={pool.state}
            bids={rankedBids}
            weights={rankingWeights}
            alreadyConfirmedBidId={myMembership?.selectedBidId ?? null}
          />
        ) : (
          <Card>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-5">
              <div className="space-y-1">
                <p className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                  <Lock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>Sealed bids unlocked strictly for verified members of this pool</span>
                </p>
                <p className="text-xs text-[var(--muted)]">
                  Row-level database security hides dealer quotes from outside accounts and rival showrooms. Sign in with a member account to inspect the side-by-side bid comparison.
                </p>
              </div>
              {!session ? (
                <Button asChild size="sm">
                  <Link href={`/login?next=/pools/${pool.slug}`}>Sign in as Pool Member</Link>
                </Button>
              ) : null}
            </CardContent>
          </Card>
        )
      ) : null}

      {/* Baseline Estimate Collapsible Breakdown */}
      {baseVariant ? (
        <PriceBreakdown
          title={`Indicative Standard ${pool.cityName} On-Road Reference (${baseVariant.name})`}
          lines={[
            { kind: "ex_showroom", label: "Ex-Showroom Reference", amountPaise: baseVariant.estimate.exShowroomPaise, included: true },
            { kind: "rto", label: `Maharashtra RTO (${baseVariant.estimate.rtoRatePercent}%)`, amountPaise: baseVariant.estimate.rtoPaise, included: true },
            { kind: "insurance", label: "1+3 Zero-Dep Insurance Benchmark", amountPaise: baseVariant.estimate.insurancePaise, included: true },
            { kind: "tcs", label: "TCS 1% (if Ex-Showroom > ₹10L)", amountPaise: baseVariant.estimate.tcsPaise, included: true },
            { kind: "fastag", label: "FASTag", amountPaise: baseVariant.estimate.fastagPaise, included: true },
            { kind: "handling", label: "Handling Fee (Recommended ₹0)", amountPaise: 0, included: true },
          ]}
          netTotalPaise={baseVariant.estimate.totalOnRoadPaise}
          defaultOpen={false}
        />
      ) : null}

      {/* Recent Anonymised Activity + Anonymous Q&A */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-lg font-semibold text-[var(--text)]">Recent Anonymised Activity</h2>
          <Timeline entries={recentActivity} />
        </div>

        <div className="lg:col-span-7">
          <PoolQaThread poolId={pool.id} questions={questions} canPost={canPostQa} />
        </div>
      </div>
    </div>
  );
}
