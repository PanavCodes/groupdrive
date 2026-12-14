"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export const PRIMARY_NAV_ITEMS = [
  { href: "/cars", matchPrefix: "/cars", label: "Cars" },
  { href: "/pools", matchPrefix: "/pools", label: "Open pools" },
  { href: "/how-it-works", matchPrefix: "/how-it-works", label: "How it works" },
  { href: "/for-dealers", matchPrefix: "/for-dealers", label: "For dealers" },
] as const;

export function PrimaryNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1 text-sm whitespace-nowrap">
      {PRIMARY_NAV_ITEMS.map((item) => {
        const isActive =
          pathname === item.matchPrefix || pathname.startsWith(`${item.matchPrefix}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex min-h-10 items-center rounded-[var(--r-sm)] px-3 font-medium transition-colors",
              isActive
                ? "bg-[var(--surface-subtle)] text-[var(--text)]"
                : "text-[var(--muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
