import type { MetadataRoute } from "next";
import { ne } from "drizzle-orm";
import { getServerDb, schema } from "@/lib/db";

export const dynamic = "force-dynamic";

const STATIC_ROUTES = [
  "",
  "/cars",
  "/pools",
  "/how-it-works",
  "/about",
  "/contact",
  "/for-dealers",
  "/pricing-model",
  "/trust",
  "/privacy",
  "/verification",
  "/terms",
  "/grievance",
  "/faq",
  "/guides/on-road-price",
  "/image-credits",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const now = new Date();

  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/cars" || route === "/pools" ? "daily" : "weekly",
    priority: route === "" ? 1 : route === "/cars" || route === "/pools" ? 0.9 : 0.7,
  }));

  try {
    const db = await getServerDb();
    const modelRows = await db.select({ slug: schema.models.slug }).from(schema.models);
    for (const m of modelRows) {
      entries.push({
        url: `${baseUrl}/cars/${m.slug}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }

    // Never expose user slugs or private draft pools in sitemap (`docs/14`)
    const poolRows = await db
      .select({ slug: schema.pools.slug })
      .from(schema.pools)
      .where(ne(schema.pools.state, "draft"));
    for (const p of poolRows) {
      entries.push({
        url: `${baseUrl}/pools/${p.slug}`,
        lastModified: now,
        changeFrequency: "daily",
        priority: 0.75,
      });
    }
  } catch {
    // Fallback cleanly to static routes if DB unreachable at static build time
  }

  return entries;
}
