import Link from "next/link";
import { BrandLogo } from "./BrandLogo";

const FOOTER_LINK_CLASS =
  "inline-flex min-h-8 items-center text-[var(--muted)] transition-colors hover:text-[var(--text)]";

const FOOTER_COLUMNS = [
  {
    title: "Buy a car",
    links: [
      { href: "/cars", label: "Search by budget" },
      { href: "/pools", label: "Open pools" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/guides/on-road-price", label: "On-road price explained" },
      { href: "/faq", label: "FAQ" },
    ],
  },
  {
    title: "Dealers",
    links: [
      { href: "/for-dealers", label: "Why bid on GroupDrive" },
      { href: "/dealer/apply", label: "Apply as a dealer" },
      { href: "/dealer", label: "Dealer portal" },
      { href: "/pricing-model", label: "How we make money" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
      { href: "/trust", label: "Privacy & trust" },
      { href: "/verification", label: "Dealer verification" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy notice" },
      { href: "/terms", label: "Terms" },
      { href: "/grievance", label: "Grievance officer" },
      { href: "/image-credits", label: "Image credits" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface-subtle)] text-sm">
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_repeat(4,1fr)]">
          <div className="max-w-xs space-y-3">
            <BrandLogo compact />
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              Buy a new car together with other buyers in Mumbai. Dealers compete with itemised
              offers. You pay nothing to us.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-4">
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.title}>
                <p className="font-semibold text-[var(--text)]">{column.title}</p>
                <ul className="mt-3 space-y-1">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className={FOOTER_LINK_CLASS}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-[var(--border)] pt-6 text-xs text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 GroupDrive · Mumbai Metropolitan Region pilot</p>
          <p>
            We connect buyers with authorised dealers. We never sell cars or hold your money.
            Prices shown are estimates until a dealer makes an offer.
          </p>
        </div>
      </div>
    </footer>
  );
}
