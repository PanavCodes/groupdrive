import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const FAQ_SECTIONS = [
  {
    question: "Do I still get the full OEM factory warranty and invoice in my name?",
    answer:
      "Yes. GroupDrive aggregates buying intent only — each vehicle is billed, insured, registered at your RTO, and warranted directly in your name by the authorised OEM dealership.",
  },
  {
    question: "Is it really ₹0 to join, and am I locked in once I join a pool?",
    answer:
      "Buyer membership is completely free. In MVP, GroupDrive collects no booking deposit. You can switch preferred variants or leave any open pool cleanly anytime before the pool locks for sealed dealer bidding. Even after offers unlock, accepting a bid requires your explicit confirmation.",
  },
  {
    question: "How many buyers are needed before dealers submit sealed bids?",
    answer:
      "Pools open with a minimum cohort threshold of 5 verified buyers per city pool. Once that threshold is met by the deadline, verified authorised dealerships in your region submit sealed, itemised bids over a 72-hour bidding window.",
  },
  {
    question: "Can I use my own bank loan, old-car exchange, or outside IRDAI insurance?",
    answer:
      "Yes. When joining a pool, toggle whether you want trade-in exchange or dealer financing options so bidding showrooms tailor terms. Dealers must break out 1+3 comprehensive insurance as a transparent line item rather than hiding margin inside mandatory bundles.",
  },
  {
    question: "Why don't you use WhatsApp groups like other group-buying platforms?",
    answer:
      "Public WhatsApp groups expose your +91 mobile number to brokers, competing salespeople, and third-party lead scrapers. GroupDrive keeps cohorts anonymous inside our app (e.g., Buyer #4801 · Mumbai), offers an audited Q&A thread per pool, and sends 1:1 status updates solely from GroupDrive.",
  },
  {
    question: "When does a dealership receive my name and mobile number?",
    answer:
      "Your mobile number stays AES-256 encrypted and hidden while dealers bid. It unlocks only after you review the side-by-side comparison, confirm a winning bid, and explicitly choose between our masked call bridge or consented direct callback.",
  },
  {
    question: "Which cities are live right now?",
    answer:
      "GroupDrive's active launch pilot covers Mumbai, Navi Mumbai, Thane, and adjacent Mumbai Metropolitan Region suburbs, using Maharashtra RTO tax rules. Additional metro markets (Pune, Delhi NCR, Ahmedabad, Bengaluru, Hyderabad) are scheduled in Phase 3 once authorised dealer supply is onboarded.",
  },
  {
    question: "How does GroupDrive make money if buyers pay nothing?",
    answer:
      "Authorised dealerships pay a flat success fee (₹3,000–₹5,000 per delivered car) after verified vehicle delivery. GroupDrive never marks up ex-showroom prices or earns hidden commissions.",
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-[960px] space-y-10 px-4 py-10 sm:px-6">
      <header className="max-w-3xl space-y-3 border-b border-[var(--border)] pb-6">
        <Badge variant="accent">Frequently Asked Questions</Badge>
        <h1 className="text-3xl font-semibold text-[var(--text)] sm:text-4xl">
          Common Questions About Pooled Buying
        </h1>
        <p className="text-base leading-relaxed text-[var(--muted)]">
          Plain answers on vehicle warranties, cancellation freedom, financing, sealed bidding, and
          privacy guarantees.
        </p>
      </header>

      <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
        {FAQ_SECTIONS.map((item, idx) => (
          <details key={item.question} className="group py-1" open={idx === 0}>
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-left text-base font-semibold text-[var(--text)] marker:content-none focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
              <span>{item.question}</span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-[var(--muted)] transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="max-w-[68ch] pb-4 pr-8 text-sm leading-relaxed text-[var(--muted)]">
              {item.answer}
            </p>
          </details>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-6">
        <Button asChild size="lg">
          <Link href="/pools">
            Explore Active Mumbai Region Pools <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/guides/on-road-price">Read MH RTO &amp; TCS Guide</Link>
        </Button>
        <Link
          href="/grievance"
          className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-[var(--muted)] hover:text-[var(--text)] hover:underline"
        >
          Contact Grievance Officer
        </Link>
      </div>
    </div>
  );
}
