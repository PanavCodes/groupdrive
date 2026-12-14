import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { BuyerDashboardControls } from "@/components/domain/BuyerDashboardControls";
import { DashboardSecurityCard } from "@/components/domain/DashboardSecurityCard";
import { isGoogleOAuthConfigured } from "@/lib/auth/google";
import { getVerifiedSession } from "@/lib/auth/session";
import { getBuyerDashboardData } from "@/lib/queries/pools";
import { getEnv } from "@/lib/validators/env";

export const dynamic = "force-dynamic";

export default async function BuyerDashboardPage({
  searchParams,
}: {
  searchParams?: Promise<{ error?: string; linked?: string }>;
}) {
  const session = await getVerifiedSession();
  if (!session) {
    redirect("/login?next=/dashboard");
  }

  const sp = await (searchParams ?? Promise.resolve({} as { error?: string; linked?: string }));
  const env = getEnv();
  const allowDevBypass = env.ALLOW_DEV_OTP_BYPASS && env.NODE_ENV !== "production";
  const googleOAuthEnabled = isGoogleOAuthConfigured();
  const data = await getBuyerDashboardData(session.userId);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border)] pb-5">
        <div>
          <Badge variant="accent">{session.publicHandle}</Badge>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--text)]">
            Buyer Dashboard
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1">
            Track your active car pools, compare awarded bids, and control DPDP privacy consents. Referrals credited:{" "}
            <strong className="text-[var(--text)] tabular-nums">{data.referralCount}</strong>.
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" asChild>
            <Link href="/pools">Browse Pools</Link>
          </Button>
          <Button asChild>
            <Link href="/cars">Budget Search</Link>
          </Button>
        </div>
      </div>

      {sp.linked === "google" ? (
        <div
          role="status"
          className="rounded-[var(--r-md)] border border-[var(--accent)] bg-[var(--accent-soft)] p-3.5 text-xs font-medium text-[var(--accent)]"
        >
          Google account verified and connected to your GroupDrive profile.
        </div>
      ) : null}

      {sp.error ? (
        <div
          role="alert"
          className="rounded-[var(--r-md)] border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3.5 text-xs font-medium text-[var(--danger)]"
        >
          {sp.error === "reauth_required"
            ? "Fresh password or +91 OTP re-authentication is required before linking Google."
            : sp.error === "identity_conflict"
              ? "That Google identity is already linked to a different GroupDrive account."
              : "Could not finish linking your sign-in method. Please try again."}
        </div>
      ) : null}

      {session.role === "buyer" && !data.securitySummary.hasVerifiedPhone ? (
        <DashboardSecurityCard
          summary={data.securitySummary}
          googleOAuthEnabled={googleOAuthEnabled}
          allowDevBypass={allowDevBypass}
        />
      ) : null}

      <section aria-labelledby="my-pools-heading" className="space-y-4">
        <h2 id="my-pools-heading" className="text-xl font-semibold text-[var(--text)]">
          My Active Pool Memberships
        </h2>

        {data.memberships.length === 0 ? (
          <EmptyState
            title="You have not joined a pool yet"
            description="Explore models under your Mumbai Metropolitan Region on-road budget and join free."
            action={
              <Button asChild size="sm">
                <Link href="/cars">Find Your Car</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data.memberships.map((m) => (
              <Card key={m.poolId}>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{m.poolTitle}</CardTitle>
                    <p className="text-xs text-[var(--muted)] mt-0.5">
                      {m.cityName} · Preferred: {m.variantName}
                    </p>
                  </div>
                  <Badge variant={m.poolState === "awarded" ? "success" : "accent"}>
                    {m.poolState.toUpperCase()}
                  </Badge>
                </CardHeader>
                <CardContent className="flex items-center justify-between text-xs">
                  <span className="text-[var(--muted)]">
                    {m.confirmedAt
                      ? "Award confirmed · Contact channel authorised"
                      : "Identity hidden from dealers"}
                  </span>
                  <Button size="sm" asChild>
                    <Link href={`/pools/${m.poolSlug}`}>
                      {m.poolState === "awarded" ? "Compare & Confirm" : "Open Pool"}
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <BuyerDashboardControls initialPrefs={data.preferences} />

      {session.role === "buyer" && data.securitySummary.hasVerifiedPhone ? (
        <DashboardSecurityCard
          summary={data.securitySummary}
          googleOAuthEnabled={googleOAuthEnabled}
          allowDevBypass={allowDevBypass}
        />
      ) : null}

      <section aria-labelledby="consent-ledger-heading" className="space-y-3">
        <h2 id="consent-ledger-heading" className="text-lg font-semibold text-[var(--text)]">
          Recent DPDP Consent &amp; Request Ledger
        </h2>
        <div className="rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] text-xs">
          {data.recentConsents.map((c) => (
            <div key={c.id} className="flex items-center justify-between px-4 py-2.5">
              <div>
                <span className="font-medium text-[var(--text)]">{c.purpose}</span>
                <span className="ml-2 text-[var(--muted)]">Policy {c.policyVersion}</span>
              </div>
              <span className="text-[var(--muted)] tabular-nums">
                {c.granted ? "Granted" : "Withdrawn"} · {new Date(c.at).toLocaleDateString("en-IN")}
              </span>
            </div>
          ))}
          {data.deletionRequests.map((d) => (
            <div key={d.id} className="flex items-center justify-between px-4 py-2.5 bg-[var(--surface-subtle)]/40">
              <span className="font-medium text-[var(--text)]">
                DPDP {d.requestType.toUpperCase()} request
              </span>
              <Badge variant="neutral">{d.status}</Badge>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
