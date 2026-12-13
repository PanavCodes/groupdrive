import Link from "next/link";
import { BrandLogo } from "./BrandLogo";

const FOOTER_LINK_CLASS = "inline-flex min-h-[28px] items-center py-0.5 hover:text-[var(--text)]";

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)] text-sm text-[var(--muted)]">
      <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <BrandLogo compact />
            <p className="mt-3 text-xs leading-relaxed">
              Group new-car buying across Mumbai, Navi Mumbai, Thane and nearby suburbs. Buyers pay ₹0; verified authorised dealers pay a fixed success fee on delivery.
            </p>
            <p className="mt-3 text-xs">
              We are a lead and group-aggregation marketplace, never a vehicle seller or escrow holder.
            </p>
          </div>

          <div>
            <p className="font-semibold text-[var(--text)]">Buyers</p>
            <ul className="mt-2 space-y-1 text-xs">
              <li><Link href="/cars" className={FOOTER_LINK_CLASS}>On-Road Budget Search</Link></li>
              <li><Link href="/pools" className={FOOTER_LINK_CLASS}>Open Buyer Pools</Link></li>
              <li><Link href="/how-it-works" className={FOOTER_LINK_CLASS}>How Pooling Works</Link></li>
              <li><Link href="/guides/on-road-price" className={FOOTER_LINK_CLASS}>RTO, TCS &amp; Insurance Guide</Link></li>
              <li><Link href="/faq" className={FOOTER_LINK_CLASS}>FAQ</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-semibold text-[var(--text)]">Dealers</p>
            <ul className="mt-2 space-y-1 text-xs">
              <li><Link href="/for-dealers" className={FOOTER_LINK_CLASS}>Why Bid on GroupDrive</Link></li>
              <li><Link href="/dealer/apply" className={FOOTER_LINK_CLASS}>Apply as Authorised Dealer</Link></li>
              <li><Link href="/dealer" className={FOOTER_LINK_CLASS}>Dealer Portal</Link></li>
              <li><Link href="/pricing-model" className={FOOTER_LINK_CLASS}>How We Make Money</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-semibold text-[var(--text)]">Trust &amp; DPDP Compliance</p>
            <ul className="mt-2 space-y-1 text-xs">
              <li><Link href="/about" className={FOOTER_LINK_CLASS}>About GroupDrive</Link></li>
              <li><Link href="/trust" className={FOOTER_LINK_CLASS}>Trust &amp; Safety</Link></li>
              <li><Link href="/verification" className={FOOTER_LINK_CLASS}>Verification Policy</Link></li>
              <li><Link href="/privacy" className={FOOTER_LINK_CLASS}>Privacy Notice (DPDP 2023)</Link></li>
              <li><Link href="/terms" className={FOOTER_LINK_CLASS}>Terms (Draft for Legal Review)</Link></li>
              <li><Link href="/grievance" className={FOOTER_LINK_CLASS}>Grievance Officer</Link></li>
              <li><Link href="/styleguide" className={FOOTER_LINK_CLASS}>Design System &amp; Styleguide</Link></li>
              <li><Link href="/image-credits" className={FOOTER_LINK_CLASS}>Catalog Visuals &amp; Credits</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-[var(--border)] pt-6 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>GroupDrive Marketplace Pilot · Mumbai Metropolitan Region · Buyer contact shared only with explicit consent.</p>
          <p>Reference OEM &amp; state tax figures shown are indicative estimates until winning dealer bid snapshot.</p>
        </div>
      </div>
    </footer>
  );
}
