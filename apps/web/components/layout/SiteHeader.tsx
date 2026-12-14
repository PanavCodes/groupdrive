import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "./BrandLogo";
import { HeaderLogoutButton } from "./HeaderLogoutButton";
import { MobileNavSheet } from "./MobileNavSheet";
import { PrimaryNav } from "./PrimaryNav";
import { ThemeToggle } from "./ThemeToggle";

export interface HeaderSessionInfo {
  userId: string;
  role: "buyer" | "dealer" | "admin";
  publicDisplayName: string;
}

export function SiteHeader({ session }: { session: HeaderSessionInfo | null }) {
  const dashboardHref = session
    ? session.role === "admin"
      ? "/admin"
      : session.role === "dealer"
        ? "/dealer"
        : "/dashboard"
    : null;

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            aria-label="GroupDrive home"
            className="inline-flex items-center rounded-[var(--r-sm)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
          >
            <BrandLogo />
          </Link>

          <PrimaryNav />
        </div>

        <div className="flex items-center gap-2">
          <span
            className="hidden xl:inline-flex items-center gap-1.5 px-2 text-xs font-medium text-[var(--muted)]"
            title="GroupDrive is live in the Mumbai Metropolitan Region"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
            Live in Mumbai
          </span>
          <ThemeToggle />
          {session && dashboardHref ? (
            <div className="hidden sm:flex items-center gap-1.5">
              <Button variant="secondary" size="sm" asChild>
                <Link href={dashboardHref}>{session.publicDisplayName}</Link>
              </Button>
              <HeaderLogoutButton />
            </div>
          ) : (
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/login">Sign in</Link>
            </Button>
          )}
          <Button size="sm" asChild className="hidden md:inline-flex">
            <Link href="/cars">Find my car</Link>
          </Button>
          <MobileNavSheet
            dashboardHref={dashboardHref}
            dashboardLabel={session?.publicDisplayName ?? null}
          />
        </div>
      </div>
    </header>
  );
}
