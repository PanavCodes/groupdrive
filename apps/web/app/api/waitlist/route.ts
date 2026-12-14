import { NextResponse, type NextRequest } from "next/server";
import { getServerDb } from "@/lib/db";
import {
  assertSameOrigin,
  getClientIp,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/auth/http";
import { PublicSubmissionError, submitCityWaitlist } from "@/lib/queries/contact";
import { cityWaitlistSchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = cityWaitlistSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  try {
    const db = await getServerDb();
    const result = await submitCityWaitlist(db, {
      ...parsed.data,
      ipAddress: getClientIp(req),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof PublicSubmissionError) {
      if (err.code === "INVALID_PHONE" || err.code === "INVALID_CITY") {
        return validationErrorResponse([
          { field: err.field ?? "contactChannel", message: err.message },
        ]);
      }
      const status = err.code === "RATE_LIMITED" ? 429 : 400;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    console.error("[waitlist] unexpected failure");
    return NextResponse.json(
      { error: "Unable to save launch alert right now. Please try again." },
      { status: 500 }
    );
  }
}
