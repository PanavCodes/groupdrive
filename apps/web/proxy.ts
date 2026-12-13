import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/dashboard", "/dealer", "/admin"];

/**
 * Next.js 16 proxy convention (`proxy.ts`) guarding authenticated workspaces cleanly
 * before SSR execution. Authoritative role checks still run inside every server page/API.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requiresAuth = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (!requiresAuth || pathname === "/dealer/apply") {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get("convoy_session")?.value;
  if (!sessionCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/dealer/:path*", "/admin/:path*"],
};
