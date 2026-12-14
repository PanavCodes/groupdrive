import { BudgetExplorer } from "@/components/domain/BudgetExplorer";
import { LAUNCH_MARKET_COVERAGE } from "@/lib/market";
import { getCatalogForLaunchMarket } from "@/lib/queries/catalog";

export const dynamic = "force-dynamic";

export default async function CarsPage({
  searchParams,
}: {
  searchParams: Promise<{
    budget?: string;
    brand?: string;
    body?: string;
    fuel?: string;
    sort?: string;
    pools?: string;
    q?: string;
  }>;
}) {
  const [catalog, sp] = await Promise.all([getCatalogForLaunchMarket(), searchParams]);
  const parsedBudget = sp.budget ? Number(sp.budget) : undefined;
  const initialBudget =
    parsedBudget !== undefined && Number.isFinite(parsedBudget) ? parsedBudget : undefined;
  const initialBrand =
    sp.brand && catalog.brands.some((b) => b.slug === sp.brand) ? sp.brand : "all";
  const initialBody =
    sp.body && ["all", "suv", "sedan", "hatchback", "mpv"].includes(sp.body.toLowerCase())
      ? sp.body.toLowerCase()
      : "all";
  const initialFuel = sp.fuel ?? "all";
  const initialSort =
    sp.sort === "price-asc" ||
    sp.sort === "price-desc" ||
    sp.sort === "trims" ||
    sp.sort === "buyers"
      ? sp.sort
      : "pools";
  const initialOpenPoolsOnly = sp.pools === "1";
  const initialQuery = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-12 sm:px-6">
      <header className="space-y-2">
        <p className="eyebrow">{LAUNCH_MARKET_COVERAGE}</p>
        <h1 className="text-4xl text-[var(--text)] sm:text-5xl">Find your car</h1>
        <p className="max-w-[60ch] text-[var(--muted)]">
          {catalog.models.length} cars from {catalog.brands.length} brands, priced on-road in{" "}
          {catalog.city.name}: tax, registration and insurance included. Join a pool for any of them, or
          start one.
        </p>
      </header>

      <BudgetExplorer
        cityName={catalog.city.name}
        models={catalog.models}
        initialBudget={initialBudget}
        initialBrand={initialBrand}
        initialBody={initialBody}
        initialFuel={initialFuel}
        initialSort={initialSort}
        initialOpenPoolsOnly={initialOpenPoolsOnly}
        initialQuery={initialQuery}
      />
    </div>
  );
}
