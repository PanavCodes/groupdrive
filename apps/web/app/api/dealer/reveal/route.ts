import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getServerDb } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth/session";
import { assertSameOrigin, parseJsonBody, validationErrorResponse } from "@/lib/auth/http";
import { revealBuyerContactForDealer, RevealAuthorizationError } from "@/lib/privacy/reveal";

const revealSchema = z.object({
  poolId: z.string().uuid(),
  bidId: z.string().uuid(),
  buyerId: z.string().uuid(),
  mode: z.enum(["masked_call", "direct"]),
});

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session || session.role !== "dealer" || !session.dealerId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = revealSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  try {
    const db = await getServerDb();
    const result = await revealBuyerContactForDealer(db, {
      poolId: parsed.data.poolId,
      bidId: parsed.data.bidId,
      dealerId: session.dealerId,
      buyerId: parsed.data.buyerId,
      mode: parsed.data.mode,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof RevealAuthorizationError) {
      const status = err.code === "REVEAL_RATE_LIMITED" ? 429 : 403;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    throw err;
  }
}
