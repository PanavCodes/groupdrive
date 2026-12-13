import { Badge } from "@/components/ui/badge";
import { BudgetExplorer } from "@/components/domain/BudgetExplorer";
import { LAUNCH_MARKET_COVERAGE, LAUNCH_MARKET_LABEL } from "@/lib/market";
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
  const initialFuel =
    sp.fuel && ["all", "petrol", "diesel", "cng", "hybrid", "ev"].includes(sp.fuel.toLowerCase())
      ? sp.fuel.toLowerCase()
      : "all";
  const initialSort =
    sp.sort === "price-asc" || sp.sort === "price-desc" || sp.sort === "trims"
      ? sp.sort
      : "pools";

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="flex flex-col gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge variant="accent">{LAUNCH_MARKET_LABEL}</Badge>
            <span className="text-xs text-[var(--muted)]">{catalog.models.length} car models</span>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
            Explore Cars by Estimated On-Road Budget
          </h1>
          <p className="text-sm text-[var(--muted)]">{LAUNCH_MARKET_COVERAGE}</p>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
            Compare estimated Maharashtra on-road prices, variants and open buyer pools. Dealer
            offers are reviewed separately once bidding closes.
          </p>
        </div>
        <div className="flex shrink-0 gap-5 text-sm">
          <p>
            <span className="font-semibold tabular-nums text-[var(--text)]">{catalog.models.length}</span>{" "}
            <span className="text-[var(--muted)]">models</span>
          </p>
          <p>
            <span className="font-semibold tabular-nums text-[var(--text)]">{catalog.brands.length}</span>{" "}
            <span className="text-[var(--muted)]">brands</span>
          </p>
        </div>
      </header>

      <BudgetExplorer
        cityName={catalog.city.name}
        models={catalog.models}
        initialBudget={initialBudget}
        initialBrand={initialBrand}
        initialBody={initialBody}
        initialFuel={initialFuel}
        initialSort={initialSort}
      />
    </div>
  );
}
