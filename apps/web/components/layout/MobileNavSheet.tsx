"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { BrandLogo } from "./BrandLogo";
import { HeaderLogoutButton } from "./HeaderLogoutButton";

const MOBILE_LINKS = [
  { href: "/cars", label: "Cars" },
  { href: "/pools", label: "Open pools" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/for-dealers", label: "For dealers" },
  { href: "/trust", label: "Privacy & trust" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

export function MobileNavSheet({
  dashboardHref,
  dashboardLabel,
}: {
  dashboardHref?: string | null;
  dashboardLabel?: string | null;
}) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Open navigation menu"
          className="lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right">
        <SheetTitle className="flex items-center justify-between">
          <BrandLogo compact />
          <span className="sr-only">GroupDrive Navigation</span>
        </SheetTitle>
        <nav aria-label="Mobile navigation" className="mt-5 flex flex-col gap-1">
          <Link
            href="/cars"
            onClick={() => setOpen(false)}
            className="mb-2 flex min-h-[44px] items-center justify-center rounded-[var(--r-sm)] bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-foreground)]"
          >
            Find my car
          </Link>

          {dashboardHref && dashboardLabel ? (
            <div className="mb-2 space-y-1">
              <Link
                href={dashboardHref}
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] items-center justify-between rounded-[var(--r-sm)] bg-[var(--accent-soft)] px-3 text-sm font-semibold text-[var(--accent)]"
              >
                <span>{dashboardLabel}</span>
                <span className="text-xs font-medium">My account</span>
              </Link>
              <HeaderLogoutButton fullWidth />
            </div>
          ) : (
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="mb-2 flex min-h-[44px] items-center justify-center rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm font-semibold text-[var(--text)]"
            >
              Sign in
            </Link>
          )}
          {MOBILE_LINKS.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex min-h-[44px] items-center rounded-[var(--r-sm)] px-3 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                    : "text-[var(--text)] hover:bg-[var(--surface-subtle)]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
