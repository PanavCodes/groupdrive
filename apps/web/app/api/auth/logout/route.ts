import { NextResponse, type NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/http";
import { revokeCurrentSession } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;
  await revokeCurrentSession();
  return NextResponse.json({ ok: true });
}
