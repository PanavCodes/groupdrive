"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock, Scale, SlidersHorizontal, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface StepSpec {
  id: string;
  number: string;
  title: string;
  shortLabel: string;
  headline: string;
  description: string;
  privacyRule: string;
  highlights: string[];
  previewTitle: string;
  previewBadge: string;
  previewMetrics: Array<{ label: string; value: string }>;
  ctaHref: string;
  ctaLabel: string;
  icon: "slider" | "lock" | "scale" | "shield";
}

const FIRST_STEP: StepSpec = {
  id: "shortlist",
  number: "01",
  title: "Set on-road budget",
  shortLabel: "Budget & Car",
  headline: "Start with real Mumbai on-road prices, not ex-showroom teasers",
  description:
    "Slide to your comfortable monthly or lump-sum budget ceiling, inspect variant-by-variant Maharashtra RTO, 1+3 zero-dep insurance, and statutory TCS, then pick the car you want.",
  privacyRule: "Browse all 19 models and variants openly before creating an account.",
  highlights: [
    "Estimated Mumbai MMR on-road totals across 51 trims",
    "Transparent fuel & transmission filters without clutter",
    "Check live cohort progress before clicking join",
  ],
  previewTitle: "Budget Check · Tata Nexon Smart+",
  previewBadge: "Indicative Breakup",
  previewMetrics: [
    { label: "Ex-Showroom", value: "₹8.22 lakh" },
    { label: "MH RTO (11%) + 1+3 Ins.", value: "₹1.21 lakh" },
    { label: "Est. On-Road Baseline", value: "₹9.43 lakh" },
  ],
  ctaHref: "/cars",
  ctaLabel: "Open Budget Explorer",
  icon: "slider",
};

const BUYER_STEPS: StepSpec[] = [
  FIRST_STEP,
  {
    id: "pool",
    number: "02",
    title: "Join private cohort",
    shortLabel: "Join Anonymously",
    headline: "Pool demand with local buyers without exposing your mobile number",
    description:
      "Sign in with +91 OTP and select your preferred variant, colour, exchange, or finance signal. You receive an anonymised badge while your phone stays AES-256 encrypted.",
    privacyRule: "Zero WhatsApp group chats — GroupDrive notifies you strictly 1:1.",
    highlights: [
      "₹0 buyer fee and zero advance deposit in MVP",
      "Leave cleanly anytime before the pool locks for bids",
      "Minimum 5 verified buyers unlocks formal dealer bidding",
    ],
    previewTitle: "Private Pool Roster · Tata Nexon",
    previewBadge: "Open · 7 / 12 Joined",
    previewMetrics: [
      { label: "Public Handle", value: "Buyer #4801 · Mumbai" },
      { label: "Phone Visibility", value: "Encrypted (Hidden)" },
      { label: "Pool Unlock Gate", value: "5 Min Met · Ready" },
    ],
    ctaHref: "/pools",
    ctaLabel: "Browse Active Pools",
    icon: "lock",
  },
  {
    id: "bids",
    number: "03",
    title: "Dealers bid sealed",
    shortLabel: "Blind Bidding",
    headline: "Verified OEM dealerships submit blind itemised on-road quotes",
    description:
      "Authorised city showrooms see aggregate cohort demand (never buyer contact details) and submit sealed monotonic volume tiers without seeing rival quotes.",
    privacyRule: "Mandatory no-hidden-charges attestation plus strict handling fee cap.",
    highlights: [
      "GSTIN + OEM authorisation checked by ops before bidding",
      "Tiered savings improve automatically as cohort size climbs",
      "Side-by-side comparison ranked by net price, rating & stock ETA",
    ],
    previewTitle: "Sealed Bid Envelope · 72h Window",
    previewBadge: "Blind Auction",
    previewMetrics: [
      { label: "Rival Dealer Visibility", value: "Sealed (0 leaks)" },
      { label: "Volume Tiers Submitted", value: "3+, 5+, 10+ buyers" },
      { label: "Benchmark Audit", value: "Fair Price Meter" },
    ],
    ctaHref: "/how-it-works",
    ctaLabel: "Read Bidding Rules",
    icon: "scale",
  },
  {
    id: "book",
    number: "04",
    title: "Choose & book direct",
    shortLabel: "Direct Showroom",
    headline: "Accept the strongest offer on your terms — invoice straight with the dealer",
    description:
      "When bids unlock for pool members, compare line items side-by-side. Confirm one offer to choose masked virtual calling or consented callback directly with that showroom.",
    privacyRule: "Every dealer reveal is logged under DPDP Act 2023 audit trails.",
    highlights: [
      "Car is billed, financed, and registered straight in your name",
      "Full OEM manufacturer factory warranty and service rights",
      "Upload delivery invoice cleanly to earn referral & scorecard perks",
    ],
    previewTitle: "Award Confirmation · Zero Intermediary",
    previewBadge: "Direct OEM Billing",
    previewMetrics: [
      { label: "GroupDrive Buyer Fee", value: "₹0" },
      { label: "Default Contact Mode", value: "Masked Virtual Call" },
      { label: "Invoice & Registration", value: "Authorised Showroom" },
    ],
    ctaHref: "/trust",
    ctaLabel: "See Privacy Safeguards",
    icon: "shield",
  },
];

function StepIcon({ kind }: { kind: StepSpec["icon"] }) {
  if (kind === "slider") return <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />;
  if (kind === "lock") return <Lock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />;
  if (kind === "scale") return <Scale className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />;
  return <ShieldCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />;
}

export function HowItWorksInteractive() {
  const [activeId, setActiveId] = React.useState<string>("shortlist");
  const active = BUYER_STEPS.find((s) => s.id === activeId) ?? FIRST_STEP;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
            How GroupDrive Works
          </p>
          <h2 className="text-2xl font-semibold text-[var(--text)] sm:text-3xl">
            Four transparent steps, from budget to showroom key handover
          </h2>
        </div>
        <p className="text-xs text-[var(--muted)]">Click any stage to inspect buyer &amp; privacy controls.</p>
      </div>

      {/* Interactive 4-Step Switcher */}
      <div role="tablist" aria-label="GroupDrive buying flow steps" className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {BUYER_STEPS.map((step) => {
          const isSelected = step.id === active.id;
          return (
            <button
              key={step.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveId(step.id)}
              className={cn(
                "flex min-h-16 flex-col items-start justify-between rounded-[var(--r-md)] border p-3.5 text-left cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)]",
                isSelected
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-[var(--sh-1)]"
                  : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={cn(
                    "text-[11px] font-semibold tracking-wider uppercase tabular-nums",
                    isSelected ? "text-[var(--accent)]" : "text-[var(--muted)]"
                  )}
                >
                  Step {step.number}
                </span>
                <StepIcon kind={step.icon} />
              </div>
              <p className="mt-2 text-sm font-semibold text-[var(--text)]">{step.title}</p>
            </button>
          );
        })}
      </div>

      {/* Active Step Visual Explanation Panel */}
      <div
        role="tabpanel"
        aria-label={active.title}
        className="grid gap-6 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 lg:grid-cols-12 lg:items-center"
      >
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">
              Step {active.number} · {active.shortLabel}
            </Badge>
            <span className="text-xs font-medium text-[var(--muted)]">{active.privacyRule}</span>
          </div>

          <h3 className="text-xl font-semibold text-[var(--text)] sm:text-2xl">{active.headline}</h3>
          <p className="text-sm leading-relaxed text-[var(--muted)]">{active.description}</p>

          <ul className="space-y-2 pt-1 text-sm text-[var(--text)]">
            {active.highlights.map((pt) => (
              <li key={pt} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2">
            <Button size="sm" variant="secondary" asChild>
              <Link href={active.ctaHref}>
                {active.ctaLabel} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface-subtle)] p-4 sm:p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
              {active.previewTitle}
            </p>
            <Badge variant="neutral">{active.previewBadge}</Badge>
          </div>

          <dl className="space-y-2.5 text-sm tabular-nums">
            {active.previewMetrics.map((metric) => (
              <div
                key={metric.label}
                className="flex items-center justify-between gap-3 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
              >
                <dt className="text-xs text-[var(--muted)]">{metric.label}</dt>
                <dd className="text-xs sm:text-sm font-semibold text-[var(--text)]">{metric.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
