import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CarMediaFrame } from "@/components/domain/CarMediaFrame";
import { ModelSavingsCalculator } from "@/components/domain/ModelSavingsCalculator";
import { StartPoolButton } from "@/components/domain/StartPoolButton";
import { getVerifiedSession } from "@/lib/auth/session";
import { formatInrExact, formatInrShort } from "@/lib/money/inr";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";
import { getModelDetailBySlug } from "@/lib/queries/catalog";

export const dynamic = "force-dynamic";

export default async function ModelDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const detail = await getModelDetailBySlug(slug);
  if (!detail) notFound();

  const session = await getVerifiedSession();
  const isBuyerSignedIn = session?.role === "buyer";
  const { city, model, pools, similarModels } = detail;

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 space-y-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
        <Link href="/" className="hover:text-[var(--text)] hover:underline">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link href="/cars" className="hover:text-[var(--text)] hover:underline">
          Explore Cars
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`/cars?brand=${model.brandSlug}`} className="hover:text-[var(--text)] hover:underline">
          {model.brandName}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-[var(--text)]">{model.name}</span>
      </nav>

      <div className="grid gap-6 border-b border-[var(--border)] pb-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">{model.brandName}</Badge>
            <Badge variant="accent">{model.segment}</Badge>
            <Badge variant="neutral">{city.name}</Badge>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[var(--text)]">
            {model.brandName} {model.name}
          </h1>
          {model.summary ? <p className="max-w-xl text-sm text-[var(--muted)]">{model.summary}</p> : null}

        </div>

        <div className="lg:col-span-6">
          <Card className="overflow-hidden">
            <CarMediaFrame
              modelSlug={model.slug}
              alt={`${model.brandName} ${model.name} vehicle photo`}
              priority
              sizes="(max-width: 1024px) 100vw, 560px"
            />
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs tabular-nums">
              <div>
                <p className="text-[var(--muted)]">Est. {city.name} On-Road Range</p>
                <p className="text-base font-semibold text-[var(--text)]">
                  {formatInrShort(model.minOnRoadPaise)} – {formatInrShort(model.maxOnRoadPaise)}
                </p>
              </div>
              {pools[0] ? (
                <Button size="sm" asChild>
                  <Link href={`/pools/${pools[0].slug}`}>
                    Join Pool ({pools[0].memberCount} joined)
                  </Link>
                </Button>
              ) : model.variants[0] ? (
                <StartPoolButton
                  citySlug={LAUNCH_MARKET_CITY_SLUG}
                  modelId={model.id}
                  variantId={model.variants[0].id}
                  isBuyerSignedIn={isBuyerSignedIn}
                  nextPath={`/cars/${model.slug}`}
                />
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Active Pools for Model + City */}
      <section aria-labelledby="model-pools-heading" className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="model-pools-heading" className="text-xl font-semibold text-[var(--text)]">
            Active Pools in {city.name}
          </h2>
          {model.variants[0] ? (
            <StartPoolButton
              citySlug={LAUNCH_MARKET_CITY_SLUG}
              modelId={model.id}
              variantId={model.variants[0].id}
              isBuyerSignedIn={isBuyerSignedIn}
              nextPath={`/cars/${model.slug}`}
            />
          ) : null}
        </div>

        {pools.length === 0 ? (
          <EmptyState
            title={`No open pool for ${model.name} in ${city.name} yet`}
            description="Open a 14-day pool — verified local dealerships receive it once 5 buyers join."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {pools.map((p) => (
              <Card key={p.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Badge variant="accent">{p.state.toUpperCase()}</Badge>
                    <span className="text-xs text-[var(--muted)]">{p.cycleTag}</span>
                  </div>
                  <CardTitle className="mt-2">{p.title}</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-between text-sm">
                  <span className="tabular-nums text-[var(--muted)]">
                    {p.memberCount} / {p.targetSize} joined (min {p.minSize})
                  </span>
                  <Button size="sm" asChild>
                    <Link href={`/pools/${p.slug}`}>Open Pool</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Interactive On-Road & Pooled Range Estimator */}
      <section aria-label="Estimated on-road and pooled range calculator">
        <ModelSavingsCalculator cityName={city.name} variants={model.variants} />
      </section>

      {/* Variants & Indicative City On-Road Matrix */}
      <section aria-labelledby="variants-heading" className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 id="variants-heading" className="text-xl font-semibold text-[var(--text)]">
            {city.name} Variant Pricing Breakdown (Indicative OEM Reference)
          </h2>
          <span className="text-xs text-[var(--muted)]">Rule version 2026.12-MH-RTO</span>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Variant</TableHead>
              <TableHead>Powertrain</TableHead>
              <TableHead className="text-right">Ex-Showroom</TableHead>
              <TableHead className="text-right">Est. MH RTO</TableHead>
              <TableHead className="text-right">1+3 Ins. Bench</TableHead>
              <TableHead className="text-right">TCS (1%)</TableHead>
              <TableHead className="text-right">Est. On-Road</TableHead>
              <TableHead className="text-right">Pool Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {model.variants.map((v) => (
              <TableRow key={v.id}>
                <TableCell className="font-medium">{v.name}</TableCell>
                <TableCell className="text-xs text-[var(--muted)]">
                  {v.fuel.toUpperCase()} · {v.transmission} · {v.seating}S
                </TableCell>
                <TableCell className="text-right">{formatInrExact(v.exShowroomPaise)}</TableCell>
                <TableCell className="text-right">{formatInrExact(v.rtoPaise)}</TableCell>
                <TableCell className="text-right">{formatInrExact(v.insurancePaise)}</TableCell>
                <TableCell className="text-right">{formatInrExact(v.tcsPaise)}</TableCell>
                <TableCell className="text-right font-semibold text-[var(--accent)]">
                  {formatInrShort(v.estimatedOnRoadPaise)}
                </TableCell>
                <TableCell className="text-right">
                  {pools[0] ? (
                    <Button size="sm" variant="secondary" asChild>
                      <Link href={`/pools/${pools[0].slug}`}>Open Pool</Link>
                    </Button>
                  ) : (
                    <StartPoolButton
                      citySlug={LAUNCH_MARKET_CITY_SLUG}
                      modelId={model.id}
                      variantId={v.id}
                      isBuyerSignedIn={isBuyerSignedIn}
                      nextPath={`/cars/${model.slug}`}
                      label="Start Pool"
                      size="sm"
                      variant="secondary"
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      {similarModels.length > 0 ? (
        <section aria-labelledby="similar-models-heading" className="space-y-4 border-t border-[var(--border)] pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="similar-models-heading" className="text-xl font-semibold text-[var(--text)]">
              Compare Similar Cars in {city.name}
            </h2>
            <Link href="/cars" className="text-xs font-semibold text-[var(--accent)] hover:underline">
              Explore all models
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {similarModels.map((candidate) => (
              <Card key={candidate.id} className="overflow-hidden">
                <Link href={`/cars/${candidate.slug}`}>
                  <CarMediaFrame
                    modelSlug={candidate.slug}
                    alt={`${candidate.brandName} ${candidate.name}`}
                    className="aspect-[16/10]"
                  />
                </Link>
                <CardContent className="space-y-1.5 p-4 text-xs">
                  <p className="text-[var(--muted)]">{candidate.segment}</p>
                  <h3 className="text-base font-semibold text-[var(--text)]">
                    <Link href={`/cars/${candidate.slug}`} className="hover:text-[var(--accent)]">
                      {candidate.brandName} {candidate.name}
                    </Link>
                  </h3>
                  <p className="font-medium text-[var(--accent)] tabular-nums">
                    From {formatInrShort(candidate.minOnRoadPaise)} on-road
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
