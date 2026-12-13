import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getServerDb } from "@/lib/db";

export async function GET() {
  try {
    const db = await getServerDb();
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({ status: "ok", db: "connected", timestamp: new Date().toISOString() });
  } catch (err: unknown) {
    console.error("Health check failed:", err instanceof Error ? err.message : "unknown_error");
    return NextResponse.json({ status: "error", db: "disconnected" }, { status: 503 });
  }
}
