import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Clock, Mail, MapPin, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ContactForm } from "@/components/domain/ContactForm";
import { LAUNCH_MARKET_COVERAGE, LAUNCH_MARKET_LABEL } from "@/lib/market";

export const metadata: Metadata = {
  title: "Contact & Support",
  description:
    "Reach GroupDrive buyer support, showroom onboarding, or privacy & DPDP grievance ops for the Mumbai Metropolitan Region.",
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-[1100px] space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
        <Link href="/" className="hover:text-[var(--text)] hover:underline">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-[var(--text)]">Contact</span>
      </nav>

      <header className="max-w-3xl space-y-3 border-b border-[var(--border)] pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">Support &amp; Ops Desk</Badge>
          <Badge variant="neutral">{LAUNCH_MARKET_LABEL}</Badge>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
          Contact GroupDrive Operations
        </h1>
        <p className="text-base leading-relaxed text-[var(--muted)]">
          Ask about active buyer pools, request a missing model trim, enquire about GSTIN showroom
          onboarding, or submit a DPDP privacy request.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-7">
          <ContactForm />
        </div>

        <aside className="space-y-4 lg:col-span-5">
          <Card>
            <CardContent className="space-y-4 p-5 text-sm">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[var(--text)]">Response SLA</p>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    Every ticket receives a confirmation ID immediately, acknowledgment within 24 hours,
                    and full ops triage within 48 hours.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-[var(--border)] pt-4">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[var(--text)]">Active Coverage Region</p>
                  <p className="text-xs text-[var(--muted)] mt-0.5">{LAUNCH_MARKET_COVERAGE}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-[var(--border)] pt-4">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[var(--text)]">Direct Channels</p>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    Support &amp; dealer ops are handled through the tracked desk left; privacy escalations can also use our{" "}
                    <Link href="/grievance" className="font-medium text-[var(--accent)] hover:underline">
                      Grievance Officer portal
                    </Link>
                    .
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-[var(--border)] pt-4">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[var(--text)]">OEM Dealership Onboarding</p>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    Ready to submit GSTIN and OEM authorisation papers directly?{" "}
                    <Link href="/dealer/apply" className="font-medium text-[var(--accent)] hover:underline">
                      Apply via Dealer Onboarding →
                    </Link>
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-[var(--border)] pt-4">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[var(--text)]">Zero WhatsApp Groups</p>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    GroupDrive never links third-party group chats or distributes your contact list.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
