import { NextResponse, type NextRequest } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { getServerDb, schema, withRlsContext } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth/session";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";

function escapeCsvCell(value: unknown): string {
  let str = String(value ?? "");
  // Guard against spreadsheet formula injection (OWASP CWE-1236)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Admin permissions required" }, { status: 403 });
  }

  const entity = req.nextUrl.searchParams.get("entity") === "audit" ? "audit" : "pools";
  const db = await getServerDb();

  if (entity === "audit") {
    const rows = await withRlsContext(db, { role: "admin", userId: session.userId }, (tx) =>
      tx
        .select({
          id: schema.auditLog.id,
          action: schema.auditLog.action,
          entity: schema.auditLog.entity,
          entityId: schema.auditLog.entityId,
          at: schema.auditLog.at,
        })
        .from(schema.auditLog)
        .orderBy(desc(schema.auditLog.id))
        .limit(200)
    );
    const lines = [
      "id,action,entity,entity_id,at",
      ...rows.map((r) =>
        [r.id, r.action, r.entity, r.entityId, r.at.toISOString()].map(escapeCsvCell).join(",")
      ),
    ];
    return new NextResponse(lines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="groupdrive-audit-log.csv"',
      },
    });
  }

  const poolRows = await withRlsContext(db, { role: "admin", userId: session.userId }, (tx) =>
    tx
      .select({
        id: schema.pools.id,
        slug: schema.pools.slug,
        title: schema.pools.title,
        cityName: schema.cities.name,
        state: schema.pools.state,
        minSize: schema.pools.minSize,
        targetSize: schema.pools.targetSize,
        memberCount: sql<number>`(
          SELECT count(*)::int FROM pool_members pm
          WHERE pm.pool_id = pools.id AND pm.left_at IS NULL
        )`,
      })
      .from(schema.pools)
      .innerJoin(schema.cities, eq(schema.cities.id, schema.pools.cityId))
      .where(eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG))
  );

  const lines = [
    "id,slug,title,city,state,min_size,target_size,member_count",
    ...poolRows.map((p) =>
      [p.id, p.slug, p.title, p.cityName, p.state, p.minSize, p.targetSize, p.memberCount]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="groupdrive-pools-anonymised.csv"',
    },
  });
}
