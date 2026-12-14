import { NextResponse, type NextRequest } from "next/server";
import { getServerDb } from "@/lib/db";
import {
  assertSameOrigin,
  getClientIp,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/auth/http";
import { PublicSubmissionError, submitContactInquiry } from "@/lib/queries/contact";
import { contactInquirySchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = contactInquirySchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  try {
    const db = await getServerDb();
    const result = await submitContactInquiry(db, {
      ...parsed.data,
      ipAddress: getClientIp(req),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof PublicSubmissionError) {
      if (err.code === "INVALID_PHONE") {
        return validationErrorResponse([
          { field: err.field ?? "phoneInput", message: err.message },
        ]);
      }
      const status = err.code === "RATE_LIMITED" ? 429 : 400;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    console.error("[contact:inquiry] unexpected failure");
    return NextResponse.json(
      { error: "Unable to save your message right now. Please try again." },
      { status: 500 }
    );
  }
}
