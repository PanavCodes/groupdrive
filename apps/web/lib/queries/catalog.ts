import { asc, eq, isNull, sql } from "drizzle-orm";
import { getServerDb, schema } from "@/lib/db";
import { estimateOnRoadPrice, type FuelType } from "@/lib/domain/pricing";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";

export interface CatalogVariantView {
  id: string;
  name: string;
  fuel: FuelType;
  transmission: string;
  seating: number;
  exShowroomPaise: number;
  estimatedOnRoadPaise: number;
  rtoPaise: number;
  insurancePaise: number;
  tcsPaise: number;
  fastagPaise: number;
  isReferenceSeed: boolean;
}

export interface CatalogModelView {
  id: string;
  slug: string;
  name: string;
  brandId: string;
  brandName: string;
  brandSlug: string;
  segment: string;
  bodyType: string;
  summary: string | null;
  minExShowroomPaise: number;
  maxExShowroomPaise: number;
  minOnRoadPaise: number;
  maxOnRoadPaise: number;
  openPoolCount: number;
  activePool: {
    id: string;
    slug: string;
    state: string;
    memberCount: number;
    minSize: number;
    targetSize: number;
  } | null;
  variants: CatalogVariantView[];
}

export async function getCatalogForLaunchMarket(): Promise<{
  city: { id: string; name: string; stateCode: string; slug: string };
  models: CatalogModelView[];
  brands: Array<{ id: string; name: string; slug: string }>;
}> {
  const db = await getServerDb();

  const cityRows = await db
    .select()
    .from(schema.cities)
    .where(eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG))
    .limit(1);
  const city = cityRows[0];
  if (!city) {
    throw new Error(`Missing city record for launch market ${LAUNCH_MARKET_CITY_SLUG}`);
  }

  const brandRows = await db.select().from(schema.brands).orderBy(asc(schema.brands.name));
  const modelRows = await db
    .select({
      id: schema.models.id,
      slug: schema.models.slug,
      name: schema.models.name,
      brandId: schema.models.brandId,
      brandName: schema.brands.name,
      brandSlug: schema.brands.slug,
      segment: schema.models.segment,
      bodyType: schema.models.bodyType,
      summary: schema.models.summary,
    })
    .from(schema.models)
    .innerJoin(schema.brands, eq(schema.brands.id, schema.models.brandId))
    .orderBy(asc(schema.brands.name), asc(schema.models.name));

  const variantRows = await db
    .select({
      id: schema.variants.id,
      modelId: schema.variants.modelId,
      name: schema.variants.name,
      fuel: schema.variants.fuel,
      transmission: schema.variants.transmission,
      seating: schema.variants.seating,
      exShowroomPaise: schema.variantPrices.exShowroomPaise,
      isReferenceSeed: schema.variantPrices.isReferenceSeed,
    })
    .from(schema.variants)
    .innerJoin(schema.variantPrices, eq(schema.variantPrices.variantId, schema.variants.id))
    .where(eq(schema.variantPrices.cityId, city.id))
    .orderBy(asc(schema.variantPrices.exShowroomPaise));

  const activePoolRows = await db
    .select({
      id: schema.pools.id,
      modelId: schema.pools.modelId,
      slug: schema.pools.slug,
      state: schema.pools.state,
      minSize: schema.pools.minSize,
      targetSize: schema.pools.targetSize,
      memberCount: sql<number>`(
        SELECT count(*)::int FROM pool_members pm
        WHERE pm.pool_id = pools.id AND pm.left_at IS NULL
      )`,
    })
    .from(schema.pools)
    .where(
      sql`${schema.pools.cityId} = ${city.id} AND ${schema.pools.state} IN ('open', 'locked', 'bidding')`
    )
    .orderBy(asc(schema.pools.closesAt));

  const poolCountByModel = new Map<string, number>();
  const activePoolByModel = new Map<
    string,
    { id: string; slug: string; state: string; memberCount: number; minSize: number; targetSize: number }
  >();
  for (const row of activePoolRows) {
    if (!row.modelId) continue;
    poolCountByModel.set(row.modelId, (poolCountByModel.get(row.modelId) ?? 0) + 1);
    if (!activePoolByModel.has(row.modelId)) {
      activePoolByModel.set(row.modelId, {
        id: row.id,
        slug: row.slug,
        state: row.state,
        memberCount: row.memberCount,
        minSize: row.minSize,
        targetSize: row.targetSize,
      });
    }
  }

  const variantsByModel = new Map<string, CatalogVariantView[]>();
  for (const v of variantRows) {
    const fuel = (["petrol", "diesel", "cng", "hybrid", "ev"].includes(v.fuel)
      ? v.fuel
      : "petrol") as FuelType;
    const estimate = estimateOnRoadPrice({
      stateCode: "MH",
      exShowroomPaise: v.exShowroomPaise,
      fuel,
    });
    const list = variantsByModel.get(v.modelId) ?? [];
    list.push({
      id: v.id,
      name: v.name,
      fuel,
      transmission: v.transmission,
      seating: v.seating,
      exShowroomPaise: v.exShowroomPaise,
      estimatedOnRoadPaise: estimate.totalOnRoadPaise,
      rtoPaise: estimate.rtoPaise,
      insurancePaise: estimate.insurancePaise,
      tcsPaise: estimate.tcsPaise,
      fastagPaise: estimate.fastagPaise,
      isReferenceSeed: v.isReferenceSeed,
    });
    variantsByModel.set(v.modelId, list);
  }

  const catalogModels: CatalogModelView[] = modelRows
    .map((m) => {
      const vars = variantsByModel.get(m.id) ?? [];
      if (vars.length === 0) return null;
      return {
        ...m,
        minExShowroomPaise: Math.min(...vars.map((v) => v.exShowroomPaise)),
        maxExShowroomPaise: Math.max(...vars.map((v) => v.exShowroomPaise)),
        minOnRoadPaise: Math.min(...vars.map((v) => v.estimatedOnRoadPaise)),
        maxOnRoadPaise: Math.max(...vars.map((v) => v.estimatedOnRoadPaise)),
        openPoolCount: poolCountByModel.get(m.id) ?? 0,
        activePool: activePoolByModel.get(m.id) ?? null,
        variants: vars,
      };
    })
    .filter((x): x is CatalogModelView => x !== null);

  return {
    city: { id: city.id, name: city.name, stateCode: city.stateCode, slug: city.slug },
    models: catalogModels,
    brands: brandRows,
  };
}

export async function getModelDetailBySlug(
  slug: string
) {
  const { city, models } = await getCatalogForLaunchMarket();
  const model = models.find((m) => m.slug === slug);
  if (!model) return null;

  const db = await getServerDb();
  const pools = await db
    .select({
      id: schema.pools.id,
      slug: schema.pools.slug,
      title: schema.pools.title,
      state: schema.pools.state,
      minSize: schema.pools.minSize,
      targetSize: schema.pools.targetSize,
      maxSize: schema.pools.maxSize,
      closesAt: schema.pools.closesAt,
      cycleTag: schema.pools.cycleTag,
      memberCount: sql<number>`(
        SELECT count(*)::int FROM pool_members pm
        WHERE pm.pool_id = pools.id AND pm.left_at IS NULL
      )`,
    })
    .from(schema.pools)
    .where(sql`${schema.pools.modelId} = ${model.id} AND ${schema.pools.cityId} = ${city.id}`)
    .orderBy(asc(schema.pools.closesAt));

  const similarModels = models
    .filter((candidate) => candidate.id !== model.id)
    .sort((a, b) => {
      const aSameBody = a.bodyType === model.bodyType ? 0 : 1;
      const bSameBody = b.bodyType === model.bodyType ? 0 : 1;
      if (aSameBody !== bSameBody) return aSameBody - bSameBody;
      return (
        Math.abs(a.minOnRoadPaise - model.minOnRoadPaise) -
        Math.abs(b.minOnRoadPaise - model.minOnRoadPaise)
      );
    })
    .slice(0, 3);

  return { city, model, pools, similarModels };
}

export async function getSavingsLedgerEntries() {
  const db = await getServerDb();
  return db
    .select()
    .from(schema.verifiedSavingsLedger)
    .where(sql`${schema.verifiedSavingsLedger.cityName} IN ('Mumbai', 'Navi Mumbai', 'Thane')`)
    .orderBy(asc(schema.verifiedSavingsLedger.createdAt));
}

export async function getHeroShowcasePool() {
  const db = await getServerDb();
  const rows = await db
    .select({
      id: schema.pools.id,
      slug: schema.pools.slug,
      title: schema.pools.title,
      cityName: schema.cities.name,
      brandName: schema.brands.name,
      modelName: schema.models.name,
      modelSlug: schema.models.slug,
      state: schema.pools.state,
      minSize: schema.pools.minSize,
      targetSize: schema.pools.targetSize,
      closesAt: schema.pools.closesAt,
      cycleTag: schema.pools.cycleTag,
      memberCount: sql<number>`(
        SELECT count(*)::int FROM pool_members pm
        WHERE pm.pool_id = pools.id AND pm.left_at IS NULL
      )`,
    })
    .from(schema.pools)
    .innerJoin(schema.cities, eq(schema.cities.id, schema.pools.cityId))
    .leftJoin(schema.models, eq(schema.models.id, schema.pools.modelId))
    .leftJoin(schema.brands, eq(schema.brands.id, schema.models.brandId))
    .where(sql`${schema.pools.state} IN ('open', 'bidding', 'awarded') AND ${schema.cities.slug} = ${LAUNCH_MARKET_CITY_SLUG}`)
    .orderBy(
      sql`CASE ${schema.pools.state} WHEN 'open' THEN 0 WHEN 'bidding' THEN 1 ELSE 2 END`,
      sql`CASE WHEN ${schema.pools.closesAt} > NOW() THEN 0 ELSE 1 END`,
      asc(schema.pools.closesAt)
    )
    .limit(1);

  if (!rows[0]) return null;
  const pool = rows[0];
  const minVarRows = await db
    .select({
      exShowroomPaise: schema.variantPrices.exShowroomPaise,
      fuel: schema.variants.fuel,
    })
    .from(schema.poolVariants)
    .innerJoin(schema.variants, eq(schema.variants.id, schema.poolVariants.variantId))
    .innerJoin(schema.variantPrices, eq(schema.variantPrices.variantId, schema.variants.id))
    .where(andNoNullPoolVariant(pool.id))
    .limit(1);

  const sampleFuel = (minVarRows[0]?.fuel ?? "petrol") as FuelType;
  const exShowroomPaise = minVarRows[0]?.exShowroomPaise ?? 124_900_000;
  const estimate = estimateOnRoadPrice({
    stateCode: "MH",
    exShowroomPaise,
    fuel: sampleFuel,
  });

  return {
    ...pool,
    sampleExShowroomPaise: exShowroomPaise,
    sampleOnRoadPaise: estimate.totalOnRoadPaise,
  };
}

function andNoNullPoolVariant(poolId: string) {
  return sql`${schema.poolVariants.poolId} = ${poolId} AND ${isNull(schema.variants.id)} IS FALSE`;
}
