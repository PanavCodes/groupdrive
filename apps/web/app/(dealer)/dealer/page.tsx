import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { DealerBidBuilder } from "@/components/domain/DealerBidBuilder";
import { DealerRevealActions } from "@/components/domain/DealerRevealActions";
import { getVerifiedSession } from "@/lib/auth/session";
import { formatInrExact } from "@/lib/money/inr";
import { getDealerWorkspaceData } from "@/lib/queries/dealer";

export const dynamic = "force-dynamic";

export default async function DealerPortalPage() {
  const session = await getVerifiedSession();
  if (!session) {
    redirect("/login?next=/dealer");
  }

  const data = await getDealerWorkspaceData(session);
  if (!data.dealer) {
    redirect("/dealer/apply");
  }

  if (data.dealer.status !== "approved") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 space-y-4">
        <Badge variant="warn">Verification: {data.dealer.status.toUpperCase()}</Badge>
        <h1 className="text-3xl font-semibold text-[var(--text)]">{data.dealer.displayName}</h1>
        <p className="text-sm text-[var(--muted)]">
          Showroom access to city buyer demand and sealed bidding opens only after admin GSTIN, OEM authorisation letter, and reference verification.
        </p>
        {data.dealer.rejectionReason ? (
          <p className="text-sm text-[var(--danger)]">Notes: {data.dealer.rejectionReason}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border)] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <VerifiedBadge label={`${data.dealer.cityName} Verified Dealer`} />
            <Badge variant="neutral">GSTIN {data.dealer.gstin}</Badge>
          </div>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--text)]">
            {data.dealer.displayName}
          </h1>
          <p className="text-xs text-[var(--muted)] mt-1">
            Authorised brands:{" "}
            {data.dealer.authorisedBrands.map((b) => b.brandName).join(", ")}. Rival bids remain sealed and hidden.
          </p>
        </div>

        <Button variant="secondary" size="sm" asChild>
          <Link href="/for-dealers">Fee &amp; Policy Guide</Link>
        </Button>
      </div>

      <Tabs defaultValue="demand">
        <TabsList>
          <TabsTrigger value="demand">
            Matching Pools ({data.matchingPools.length})
          </TabsTrigger>
          <TabsTrigger value="bids">
            My Sealed Bids ({data.myBids.length})
          </TabsTrigger>
          <TabsTrigger value="awarded">
            Consented Bookings ({data.awardedBuyers.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="demand" className="space-y-6">
          {data.matchingPools.length === 0 ? (
            <EmptyState
              title="No matching city pools right now"
              description="Active Mumbai Metropolitan Region pools for your authorised OEM brands will appear here."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.matchingPools.map((p) => (
                <Card key={p.id}>
                  <CardHeader className="flex flex-row items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{p.title}</CardTitle>
                      <p className="text-xs text-[var(--muted)] mt-0.5">
                        {p.cycleTag} · {p.memberCount} verified buyers
                      </p>
                    </div>
                    <Badge variant={p.state === "bidding" ? "warn" : "accent"}>
                      {p.state.toUpperCase()}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    <p className="font-medium text-[var(--text)]">Aggregate Variant Mix (Zero PII):</p>
                    <ul className="space-y-1 text-[var(--muted)] tabular-nums">
                      {p.demandMix.map((d) => (
                        <li key={d.variantName} className="flex justify-between">
                          <span>{d.variantName}</span>
                          <span className="font-semibold text-[var(--text)]">{d.count} buyers</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <DealerBidBuilder pools={data.matchingPools} />
        </TabsContent>

        <TabsContent value="bids" className="space-y-4">
          {data.myBids.length === 0 ? (
            <EmptyState
              title="No bids submitted yet"
              description="Submit a sealed quote from the Matching Pools tab when a pool opens bidding."
            />
          ) : (
            <div className="space-y-4">
              {data.myBids.map((bid) => (
                <Card key={bid.id}>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-base">{bid.poolTitle}</CardTitle>
                      <p className="text-xs text-[var(--muted)] mt-0.5 tabular-nums">
                        SLA: {bid.deliveryDays} days · Valid until {bid.validUntil}
                      </p>
                    </div>
                    <Badge variant={bid.status === "won" ? "success" : "neutral"}>
                      {bid.status.toUpperCase()}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs tabular-nums">
                    <div className="flex flex-wrap gap-3">
                      <span>
                        Gross On-Road:{" "}
                        <strong className="text-[var(--text)]">
                          {formatInrExact(bid.grossOnRoadPaise)}
                        </strong>
                      </span>
                      {bid.tiers.map((t) => (
                        <Badge key={t.minBuyers} variant="accent">
                          {t.minBuyers}+ buyers: -{formatInrExact(t.discountPaise)}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="awarded" className="space-y-4">
          <div className="rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs text-[var(--muted)] flex items-center gap-2">
            <Lock className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
            <span>
              Buyers appear here strictly after accepting an awarded bid and recording per-dealer DPDP consent. Bulk CSV export is disabled for dealers; canary honeytokens monitor leak activity.
            </span>
          </div>

          {data.awardedBuyers.length === 0 ? (
            <EmptyState
              title="No confirmed bookings awaiting contact"
              description="Confirmed buyers selecting your bid will appear individually with masked bridge or consented contact controls."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Buyer</TableHead>
                  <TableHead>Pool / Variant</TableHead>
                  <TableHead>Confirmed</TableHead>
                  <TableHead>Audited Contact Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.awardedBuyers.map((ab) => (
                  <TableRow key={`${ab.poolId}-${ab.buyerId}`}>
                    <TableCell>
                      <p className="font-medium">{ab.buyerDisplayName}</p>
                      <p className="text-xs text-[var(--muted)]">{ab.buyerHandle}</p>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-medium">{ab.poolTitle}</p>
                      <p className="text-[var(--muted)]">{ab.variantName}</p>
                    </TableCell>
                    <TableCell className="text-xs text-[var(--muted)] tabular-nums">
                      {new Date(ab.confirmedAt).toLocaleDateString("en-IN")}
                    </TableCell>
                    <TableCell>
                      <DealerRevealActions
                        poolId={ab.poolId}
                        bidId={ab.bidId}
                        buyerId={ab.buyerId}
                        allowedMode={ab.allowedMode}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
