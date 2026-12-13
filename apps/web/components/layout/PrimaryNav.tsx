"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export const PRIMARY_NAV_ITEMS = [
  { href: "/cars", label: "Explore Cars" },
  { href: "/pools", label: "Active Pools" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/for-dealers", label: "For Dealers" },
  { href: "/about", label: "About" },
  { href: "/trust", label: "Trust & Privacy" },
] as const;

export function PrimaryNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-5 text-sm whitespace-nowrap">
      {PRIMARY_NAV_ITEMS.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex min-h-10 items-center border-b-2 transition-colors",
              isActive
                ? "border-[var(--accent)] font-semibold text-[var(--accent)]"
                : "border-transparent font-medium text-[var(--muted)] hover:text-[var(--text)]"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
