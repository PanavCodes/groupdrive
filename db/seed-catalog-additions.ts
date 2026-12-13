import crypto from "node:crypto";
import path from "node:path";
import dotenv from "dotenv";
import { eq } from "drizzle-orm";
import { closeAllDbClients, ensureMigrated, getDb, schema } from "../apps/web/lib/db/client";

dotenv.config({ path: path.resolve(import.meta.dirname, "../.env") });
dotenv.config({ path: path.resolve(import.meta.dirname, "../apps/web/.env.local"), override: true });

function stableUuid(seedKey: string): string {
  const hash = crypto.createHash("sha256").update(seedKey).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

// Prices are manually recorded ex-showroom references in integer paise.
// Manufacturer pages for new entries: Renault India Kiger price page; Volkswagen India Taigun price page;
// Nissan India price list; MG Motor India Comet EV price page. Recheck before any launch-price claim.
const additions = [
  {
    brand: { slug: "kia", name: "Kia", id: "20000000-0000-4000-8000-000000000005" },
    model: {
      slug: "kia-sonet", name: "Sonet", segment: "Compact SUV", bodyType: "SUV",
      summary: "Compact SUV with petrol and diesel engine options across manual and automatic trims.",
      variants: [{ name: "HTE 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, exShowroomPaise: 74_490_000 }],
    },
  },
  {
    brand: { slug: "toyota", name: "Toyota", id: "20000000-0000-4000-8000-000000000006" },
    model: {
      slug: "toyota-urban-cruiser-taisor", name: "Urban Cruiser Taisor", segment: "Compact SUV", bodyType: "SUV",
      summary: "Compact crossover with a 1.2-litre petrol manual entry trim.",
      variants: [{ name: "E 1.2 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, exShowroomPaise: 74_300_000 }],
    },
  },
  {
    brand: { slug: "skoda", name: "Škoda", id: "20000000-0000-4000-8000-000000000007" },
    model: {
      slug: "skoda-kylaq", name: "Kylaq", segment: "Compact SUV", bodyType: "SUV",
      summary: "Compact SUV powered by a 1.0 TSI petrol engine with a manual transmission.",
      variants: [{ name: "Classic 1.0 TSI MT", fuel: "petrol", transmission: "MT", seating: 5, exShowroomPaise: 75_900_000 }],
    },
  },
  {
    brand: { slug: "honda", name: "Honda", id: "20000000-0000-4000-8000-000000000008" },
    model: {
      slug: "honda-elevate", name: "Elevate", segment: "Midsize SUV", bodyType: "SUV",
      summary: "Midsize SUV with a 1.5-litre petrol manual entry trim.",
      variants: [{ name: "SV 1.5 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, exShowroomPaise: 118_000_000 }],
    },
  },
  {
    brand: { slug: "honda", name: "Honda", id: "20000000-0000-4000-8000-000000000008" },
    model: {
      slug: "honda-city", name: "City", segment: "Midsize Sedan", bodyType: "Sedan",
      summary: "Five-seat midsize sedan with a 1.5-litre petrol manual entry trim.",
      variants: [{ name: "SV 1.5 i-VTEC Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, exShowroomPaise: 119_990_000 }],
    },
  },
  {
    brand: { slug: "renault", name: "Renault", id: "20000000-0000-4000-8000-000000000009" },
    model: {
      slug: "renault-kiger", name: "Kiger", segment: "Compact SUV", bodyType: "SUV",
      summary: "Compact petrol SUV with manual and turbo automatic configurations.",
      variants: [
        { name: "Authentic 1.0 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, exShowroomPaise: 58_100_000 },
        { name: "Evolution+ 1.0 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, exShowroomPaise: 70_300_000 },
      ],
    },
  },
  {
    brand: { slug: "volkswagen", name: "Volkswagen", id: "20000000-0000-4000-8000-000000000010" },
    model: {
      slug: "volkswagen-taigun", name: "Taigun", segment: "Midsize SUV", bodyType: "SUV",
      summary: "Five-seat SUV offered with 1.0-litre and 1.5-litre TSI petrol engines.",
      variants: [
        { name: "Comfortline 1.0 TSI MT", fuel: "petrol", transmission: "MT", seating: 5, exShowroomPaise: 109_990_000 },
        { name: "GT Plus Sport 1.5 TSI DSG", fuel: "petrol", transmission: "DSG", seating: 5, exShowroomPaise: 194_690_000 },
      ],
    },
  },
  {
    brand: { slug: "nissan", name: "Nissan", id: "20000000-0000-4000-8000-000000000011" },
    model: {
      slug: "nissan-magnite", name: "Magnite", segment: "Compact SUV", bodyType: "SUV",
      summary: "Compact petrol SUV with manual, AMT and turbo CVT variants.",
      variants: [
        { name: "VISIA 1.0 Petrol MT", fuel: "petrol", transmission: "MT", seating: 5, exShowroomPaise: 56_940_000 },
        { name: "TEKNA+ 1.0 Turbo CVT", fuel: "petrol", transmission: "CVT", seating: 5, exShowroomPaise: 109_900_000 },
      ],
    },
  },
  {
    brand: { slug: "mg-motor", name: "MG Motor", id: "20000000-0000-4000-8000-000000000012" },
    model: {
      slug: "mg-comet-ev", name: "Comet EV", segment: "City EV", bodyType: "Hatchback",
      summary: "Compact electric hatchback designed for city journeys and easy parking.",
      variants: [
        { name: "Executive Electric", fuel: "ev", transmission: "Automatic", seating: 4, exShowroomPaise: 78_980_000 },
        { name: "Exclusive FC Electric", fuel: "ev", transmission: "Automatic", seating: 4, exShowroomPaise: 101_680_000 },
      ],
    },
  },
] as const;

async function seedCatalogAdditions(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL ?? "pglite://./db/.local-pgdata";
  const isLocalPostgres = /^postgres(?:ql)?:\/\/(?:[^@/]+@)?(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(
    databaseUrl
  );
  if (!databaseUrl.startsWith("pglite://") && !isLocalPostgres) {
    throw new Error("Catalog additions are restricted to a local development database.");
  }

  await ensureMigrated();
  const db = getDb();
  const [city] = await db
    .select({ id: schema.cities.id })
    .from(schema.cities)
    .where(eq(schema.cities.slug, "mumbai"))
    .limit(1);
  if (!city) throw new Error("Mumbai launch-market city must exist before catalog seeding.");

  let insertedModels = 0;
  for (const entry of additions) {
    await db
      .insert(schema.brands)
      .values(entry.brand)
      .onConflictDoNothing();

    const [brand] = await db
      .select({ id: schema.brands.id })
      .from(schema.brands)
      .where(eq(schema.brands.slug, entry.brand.slug))
      .limit(1);
    if (!brand) throw new Error(`Could not resolve brand ${entry.brand.slug}.`);

    const modelId = stableUuid(`model:${entry.model.slug}`);
    const [existingModel] = await db
      .select({ id: schema.models.id })
      .from(schema.models)
      .where(eq(schema.models.slug, entry.model.slug))
      .limit(1);
    if (!existingModel) {
      await db.insert(schema.models).values({
        id: modelId,
        brandId: brand.id,
        name: entry.model.name,
        segment: entry.model.segment,
        slug: entry.model.slug,
        bodyType: entry.model.bodyType,
        summary: entry.model.summary,
      });
      insertedModels += 1;
    }

    for (const variant of entry.model.variants) {
      const variantId = stableUuid(`variant:${entry.model.slug}:${variant.name}`);
      await db
        .insert(schema.variants)
        .values({
          id: variantId,
          modelId: existingModel?.id ?? modelId,
          name: variant.name,
          fuel: variant.fuel,
          transmission: variant.transmission,
          seating: variant.seating,
        })
        .onConflictDoNothing();

      await db
        .insert(schema.variantPrices)
        .values({
          variantId,
          cityId: city.id,
          exShowroomPaise: variant.exShowroomPaise,
          effectiveFrom: "2026-12-01",
          isReferenceSeed: true,
        })
        .onConflictDoNothing();
    }
  }

  const modelRows = await db
    .select({ slug: schema.models.slug, brandSlug: schema.brands.slug })
    .from(schema.models)
    .innerJoin(schema.brands, eq(schema.brands.id, schema.models.brandId))
    .where(eq(schema.models.slug, "kia-sonet"));
  if (modelRows.length !== 1 || modelRows[0]?.brandSlug !== "kia") {
    throw new Error("Kia Sonet addition could not be verified.");
  }

  console.log(`Catalog additions applied safely; ${insertedModels} new models inserted.`);
}

seedCatalogAdditions()
  .catch((error: unknown) => {
    console.error("Catalog addition seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeAllDbClients();
  });
