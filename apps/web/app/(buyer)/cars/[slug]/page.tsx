import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CarMediaFrame } from "@/components/domain/CarMediaFrame";
import { JoinPoolSheet } from "@/components/domain/JoinPoolSheet";
import { ModelSavingsCalculator } from "@/components/domain/ModelSavingsCalculator";
import { StartPoolButton } from "@/components/domain/StartPoolButton";
import { PoolProgress } from "@/components/domain/PoolProgress";
import { getVerifiedSession } from "@/lib/auth/session";
import { getCarImagePath } from "@/lib/catalog/car-images";
import { formatInrExact, formatInrShort } from "@/lib/money/inr";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";
import { getModelDetailBySlug } from "@/lib/queries/catalog";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const detail = await getModelDetailBySlug(slug);
  if (!detail) {
    return { title: "Car Model Not Found | GroupDrive" };
  }
  const { city, model } = detail;
  const imagePath = getCarImagePath(model.slug);
  const title = `${model.brandName} ${model.name} ${city.name} On-Road Price & Group Pool | GroupDrive`;
  const description = `Compare ${model.variants.length} ${model.brandName} ${model.name} variants from ${formatInrShort(model.minOnRoadPaise)} on-road in ${city.name} and join a verified buyer pool with ₹0 platform fee.`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: imagePath ? [{ url: imagePath, alt: `${model.brandName} ${model.name}` }] : undefined,
    },
  };
}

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
  const hasVerifiedPhone = Boolean(session?.hasVerifiedPhone);
  const { city, model, pools, similarModels } = detail;
  const modelTitle = `${model.brandName} ${model.name}`;
  const openPool = pools.find((p) => p.state === "open") ?? null;
  const primaryPool = pools[0] ?? null;
  const joinVariants = model.variants.map((v) => ({
    id: v.id,
    name: v.name,
    fuel: v.fuel,
    transmission: v.transmission,
    estimatedOnRoadPaise: v.estimatedOnRoadPaise,
  }));
  const imagePath = getCarImagePath(model.slug);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: modelTitle,
    brand: { "@type": "Brand", name: model.brandName },
    category: `${model.bodyType} (${model.segment})`,
    image: imagePath ?? undefined,
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "INR",
      lowPrice: Math.round(model.minOnRoadPaise / 100),
      highPrice: Math.round(model.maxOnRoadPaise / 100),
      offerCount: model.variants.length,
    },
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
        <Link href="/" className="hover:text-[var(--text)] hover:underline">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link href="/cars" className="hover:text-[var(--text)] hover:underline">
          Cars
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`/cars?brand=${model.brandSlug}`} className="hover:text-[var(--text)] hover:underline">
          {model.brandName}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-[var(--text)]">{model.name}</span>
      </nav>

      <div className="grid gap-8 border-b border-[var(--border)] pb-12 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="space-y-6 lg:col-span-5">
          <div className="space-y-3">
            <p className="eyebrow">
              {model.brandName} · {model.segment}
            </p>
            <h1 className="text-4xl text-[var(--text)] sm:text-5xl">
              {model.brandName} {model.name}
            </h1>
            {model.summary ? <p className="max-w-xl text-[var(--muted)]">{model.summary}</p> : null}
          </div>

          <div>
            <p className="text-sm text-[var(--muted)]">On-road price in {city.name}</p>
            <p className="price mt-1 text-3xl text-[var(--text)] sm:text-4xl">
              {model.minOnRoadPaise < model.maxOnRoadPaise
                ? `${formatInrShort(model.minOnRoadPaise)} – ${formatInrShort(model.maxOnRoadPaise)}`
                : formatInrShort(model.minOnRoadPaise)}
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Estimate across {model.variants.length} variant{model.variants.length === 1 ? "" : "s"}, including road tax, insurance and TCS.
            </p>
          </div>

          {openPool ? (
            <div className="space-y-4 rounded-[var(--r-lg)] border border-[var(--border)] p-4">
              <PoolProgress
                memberCount={openPool.memberCount}
                minSize={openPool.minSize}
                targetSize={openPool.targetSize}
              />
              <div className="flex flex-wrap items-center gap-3">
                <JoinPoolSheet
                  mode="join"
                  cityName={city.name}
                  modelTitle={modelTitle}
                  poolId={openPool.id}
                  poolSlug={openPool.slug}
                  poolTitle={openPool.title}
                  memberCount={openPool.memberCount}
                  targetSize={openPool.targetSize}
                  minSize={openPool.minSize}
                  variants={joinVariants}
                  isBuyerSignedIn={isBuyerSignedIn}
                  hasVerifiedPhone={hasVerifiedPhone}
                  triggerLabel="Join this pool"
                  triggerSize="lg"
                />
                <Link
                  href={`/pools/${openPool.slug}`}
                  className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--text)] underline underline-offset-4"
                >
                  Pool details
                </Link>
              </div>
              <p className="text-xs text-[var(--muted)]">Free to join. Leave any time before bidding starts.</p>
            </div>
          ) : primaryPool ? (
            <Button size="lg" asChild>
              <Link href={`/pools/${primaryPool.slug}`}>View the {model.name} pool</Link>
            </Button>
          ) : model.variants[0] ? (
            <div className="space-y-2">
              <StartPoolButton
                citySlug={LAUNCH_MARKET_CITY_SLUG}
                cityName={city.name}
                modelId={model.id}
                modelTitle={modelTitle}
                variantId={model.variants[0].id}
                variants={joinVariants}
                isBuyerSignedIn={isBuyerSignedIn}
                hasVerifiedPhone={hasVerifiedPhone}
                nextPath={`/cars/${model.slug}`}
                label="Start a pool"
                size="lg"
              />
              <p className="text-xs text-[var(--muted)]">
                No pool yet. Start one free and share the link; dealers bid once 5 buyers join.
              </p>
            </div>
          ) : null}
        </div>

        <div className="lg:col-span-7">
          <CarMediaFrame
            modelSlug={model.slug}
            alt={`${model.brandName} ${model.name} vehicle photo`}
            priority
            sizes="(max-width: 1024px) 100vw, 680px"
            className="aspect-[16/10] rounded-[var(--r-lg)] border border-[var(--border)]"
          />
        </div>
      </div>

      {/* Active Pools for Model + City */}
      <section aria-labelledby="model-pools-heading" className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="model-pools-heading" className="text-2xl text-[var(--text)]">
            {model.name} pools in {city.name}
          </h2>
          {/* Hero already offers join/start; only offer a new pool here when the existing one is past joining */}
          {!openPool && primaryPool && model.variants[0] ? (
            <StartPoolButton
              citySlug={LAUNCH_MARKET_CITY_SLUG}
              cityName={city.name}
              modelId={model.id}
              modelTitle={modelTitle}
              variantId={model.variants[0].id}
              variants={joinVariants}
              isBuyerSignedIn={isBuyerSignedIn}
              hasVerifiedPhone={hasVerifiedPhone}
              nextPath={`/cars/${model.slug}`}
            />
          ) : null}
        </div>

        {pools.length === 0 ? (
          <EmptyState
            title={`No open pool for ${model.name} in ${city.name} yet`}
            description="Start a pool and share the link. Pools stay open for 14 days, and verified dealers bid once 5 buyers join."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {pools.map((p) => (
              <Card key={p.id} className="shadow-none">
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">{p.title}</CardTitle>
                    <Badge variant={p.state === "open" ? "accent" : "neutral"}>
                      {p.state === "open" ? "Open to join" : p.state === "bidding" ? "Dealers bidding" : p.state === "awarded" ? "Offers ready" : p.state}
                    </Badge>
                  </div>
                  <PoolProgress memberCount={p.memberCount} minSize={p.minSize} targetSize={p.targetSize} />
                  <Button size="sm" variant="secondary" asChild>
                    <Link href={`/pools/${p.slug}`}>View pool</Link>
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
            Variants and on-road prices
          </h2>
          <span className="text-xs text-[var(--muted)]">Estimates for {city.name}. Dealer offers may differ.</span>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Variant</TableHead>
              <TableHead>Powertrain</TableHead>
              <TableHead className="text-right">Ex-Showroom</TableHead>
              <TableHead className="text-right">Road tax (RTO)</TableHead>
              <TableHead className="text-right">Insurance</TableHead>
              <TableHead className="text-right">TCS (1%)</TableHead>
              <TableHead className="text-right">Est. On-Road</TableHead>
              <TableHead className="text-right"><span className="sr-only">Action</span></TableHead>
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
                  {openPool ? (
                    <JoinPoolSheet
                      mode="join"
                      cityName={city.name}
                      modelTitle={modelTitle}
                      poolId={openPool.id}
                      poolSlug={openPool.slug}
                      poolTitle={openPool.title}
                      memberCount={openPool.memberCount}
                      targetSize={openPool.targetSize}
                      minSize={openPool.minSize}
                      variants={joinVariants}
                      initialVariantId={v.id}
                      isBuyerSignedIn={isBuyerSignedIn}
                      hasVerifiedPhone={hasVerifiedPhone}
                      triggerLabel="Join Pool"
                      triggerSize="sm"
                      triggerVariant="secondary"
                    />
                  ) : primaryPool ? (
                    <Button size="sm" variant="secondary" asChild>
                      <Link href={`/pools/${primaryPool.slug}`}>Open Pool</Link>
                    </Button>
                  ) : (
                    <StartPoolButton
                      citySlug={LAUNCH_MARKET_CITY_SLUG}
                      cityName={city.name}
                      modelId={model.id}
                      modelTitle={modelTitle}
                      variantId={v.id}
                      variants={joinVariants}
                      isBuyerSignedIn={isBuyerSignedIn}
                      hasVerifiedPhone={hasVerifiedPhone}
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

      <section aria-labelledby="model-faq-heading" className="space-y-4 border-t border-[var(--border)] pt-6">
        <h2 id="model-faq-heading" className="text-xl font-semibold text-[var(--text)]">
          Questions about buying a {model.name} together
        </h2>
        <div className="divide-y divide-[var(--border)] rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] px-4">
          {[
            {
              q: `How are ${modelTitle} ${city.name} on-road estimates calculated?`,
              a: `Prices combine seeded OEM ex-showroom references with Maharashtra individual RTO tax brackets, a 1+3 zero-depreciation insurance benchmark, 1% TCS above ₹10 lakh ex-showroom, and FASTag. Verified showrooms submit binding on-road line-item quotes when the pool locks.`,
            },
            {
              q: "Does everyone in the pool have to pick the same variant or colour?",
              a: `No. Joining lets you indicate any of the ${model.variants.length} listed ${modelTitle} trims and preferred colour; authorised ${city.name} dealerships bid based on what the whole pool wants.`,
            },
            {
              q: "Is my mobile number added to any dealer list or WhatsApp group?",
              a: "Never. Your +91 mobile stays AES-256-GCM encrypted. Dealers only see aggregate trim counts until you explicitly accept a winning bid and choose masked calling or direct contact.",
            },
            {
              q: "What fee do buyers pay to join or unlock bids?",
              a: "₹0. Buyers never pay a joining fee or booking markup on GroupDrive, and invoice, GST credit, and OEM warranty are billed directly by the winning showroom.",
            },
          ].map((item) => (
            <details key={item.q} className="group py-3.5 text-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-[var(--text)]">
                <span>{item.q}</span>
                <span aria-hidden="true" className="text-[var(--muted)] group-open:rotate-45 transition-transform">+</span>
              </summary>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {similarModels.length > 0 ? (
        <section aria-labelledby="similar-models-heading" className="space-y-4 border-t border-[var(--border)] pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="similar-models-heading" className="text-xl font-semibold text-[var(--text)]">
              Compare similar cars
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
