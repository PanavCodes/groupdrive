import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "./BrandLogo";
import { MobileNavSheet } from "./MobileNavSheet";
import { PrimaryNav } from "./PrimaryNav";
import { ThemeToggle } from "./ThemeToggle";

export interface HeaderSessionInfo {
  userId: string;
  role: "buyer" | "dealer" | "admin";
  publicDisplayName: string;
}

export function SiteHeader({ session }: { session: HeaderSessionInfo | null }) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/95">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-7">
          <Link
            href="/"
            aria-label="GroupDrive home"
            className="inline-flex items-center rounded-[var(--r-sm)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
          >
            <BrandLogo />
          </Link>

          <PrimaryNav />
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className="hidden xl:inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--text)]"
            title="Live launch pilot region"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
            Mumbai MMR
          </span>
          <ThemeToggle />
          {session ? (
            <Button variant="secondary" size="sm" asChild>
              <Link
                href={
                  session.role === "admin"
                    ? "/admin"
                    : session.role === "dealer"
                      ? "/dealer"
                      : "/dashboard"
                }
              >
                {session.publicDisplayName}
              </Link>
            </Button>
          ) : (
            <Button size="sm" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
          )}
          <MobileNavSheet
            dashboardHref={
              session
                ? session.role === "admin"
                  ? "/admin"
                  : session.role === "dealer"
                    ? "/dealer"
                    : "/dashboard"
                : null
            }
            dashboardLabel={session?.publicDisplayName ?? null}
          />
        </div>
      </div>
    </header>
  );
}
