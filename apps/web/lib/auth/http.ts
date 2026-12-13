import { NextResponse, type NextRequest } from "next/server";

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "127.0.0.1";
  }
  return "127.0.0.1";
}

/**
 * Restricts post-login redirect targets to safe single-slash local paths,
 * preventing protocol-relative open redirects (`//evil.com`, `/\evil.com`).
 */
export function sanitizeRedirectPath(rawPath?: string, fallback = "/dashboard"): string {
  if (!rawPath) return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  return trimmed;
}

/**
 * Verifies same-origin state-changing requests (`Origin` / `Referer` / `Sec-Fetch-Site` vs `Host`) against CSRF (`docs/14`).
 */
export function assertSameOrigin(req: NextRequest): NextResponse | null {
  const secFetchSite = req.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return NextResponse.json({ error: "Cross-origin request rejected" }, { status: 403 });
  }

  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || req.headers.get("host");
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      const originUrl = new URL(origin);
      if (host && originUrl.host !== host) {
        return NextResponse.json({ error: "Cross-origin request rejected" }, { status: 403 });
      }
      return null;
    } catch {
      return NextResponse.json({ error: "Invalid Origin header" }, { status: 403 });
    }
  }

  const referer = req.headers.get("referer");
  if (referer && host) {
    try {
      const refererUrl = new URL(referer);
      if (refererUrl.host !== host) {
        return NextResponse.json({ error: "Cross-origin request rejected" }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Invalid Referer header" }, { status: 403 });
    }
  }
  return null;
}

export async function parseJsonBody<T>(req: NextRequest): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

export function validationErrorResponse(
  errors: Array<{ field: string; message: string; code?: string }>
) {
  return NextResponse.json(
    {
      error: errors[0]?.message ?? "Validation failed",
      errors,
    },
    { status: 422 }
  );
}
