import Link from "next/link";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "How it works" };

const STEPS = [
  {
    title: "Pick your car and join a pool",
    body: "Search by on-road budget, choose the model and the variants you would accept, and join the open pool for it. If there is no pool yet, start one and share the link.",
    points: ["Free to join", "Leave any time before the pool locks", "Other buyers never see your name or number"],
  },
  {
    title: "The pool locks",
    body: "When the pool closes and has at least 5 buyers, it locks. No one new can join, so dealers know exactly how many cars they are bidding for.",
    points: ["Dealers see only totals: how many people want each variant and colour", "If too few buyers join, the pool simply closes"],
  },
  {
    title: "Dealers send sealed offers",
    body: "Verified, authorised dealers in your city have 72 hours to send one offer each. No dealer can see another dealer's offer, so each one has to send its best price.",
    points: [
      "Every offer is itemised: ex-showroom, road tax, insurance, TCS, extras",
      "Dealers confirm there are no other mandatory charges",
      "Bigger pools can unlock bigger discounts",
    ],
  },
  {
    title: "You compare and choose",
    body: "You see every offer side by side, ranked mostly on the final on-road price, then delivery time, dealer rating and free extras. You accept one, or none.",
    points: [
      "You buy directly from the showroom, in your own name",
      "The dealer gets your number only after you accept and agree to share it",
      "You pay GroupDrive nothing",
    ],
  },
] as const;

const FAQS = [
  {
    q: "Can I leave a pool if my plans change?",
    a: "Yes. Leave any time before the pool locks. We never take a card or a deposit.",
  },
  {
    q: "What if I don't like any of the offers?",
    a: "Don't accept any. Joining a pool never obliges you to buy.",
  },
  {
    q: "How are offers ranked?",
    a: "Mostly on the all-in on-road price (70%), then delivery time (15%), dealer rating (10%) and the value of free extras (5%). The weights are shown next to every comparison.",
  },
  {
    q: "How does GroupDrive make money?",
    a: "The winning dealer pays us a fixed fee after your car is delivered. We never add anything to the car price.",
  },
] as const;

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-[1000px] space-y-16 px-4 py-12 sm:px-6 lg:py-16">
      <header className="max-w-2xl space-y-3">
        <p className="eyebrow">How it works</p>
        <h1 className="text-4xl text-[var(--text)] sm:text-5xl">Four steps, and you stay in control</h1>
        <p className="text-lg text-[var(--muted)]">
          Buyers who want the same car join one pool. Dealers compete for the whole pool with sealed,
          itemised offers. You pick the best one, or walk away.
        </p>
      </header>

      <ol className="space-y-10">
        {STEPS.map((step, index) => (
          <li key={step.title} className="grid gap-4 border-t border-[var(--border)] pt-8 sm:grid-cols-[80px_1fr]">
            <span className="price text-4xl text-[var(--accent)]" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="space-y-3">
              <h2 className="text-2xl text-[var(--text)]">
                <span className="sr-only">Step {index + 1}: </span>
                {step.title}
              </h2>
              <p className="max-w-[62ch] text-[var(--muted)]">{step.body}</p>
              <ul className="space-y-2">
                {step.points.map((point) => (
                  <li key={point} className="flex items-start gap-2 text-sm text-[var(--text)]">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>

      <section aria-labelledby="process-faq-heading" className="space-y-4">
        <h2 id="process-faq-heading" className="text-2xl text-[var(--text)]">
          Common questions
        </h2>
        <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {FAQS.map((faq) => (
            <details key={faq.q} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold text-[var(--text)] marker:content-none">
                <span>{faq.q}</span>
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-[var(--muted)] motion-safe:transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="max-w-[62ch] pb-5 text-[var(--muted)]">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      <div className="flex flex-col gap-6 rounded-[var(--r-lg)] bg-[var(--surface-subtle)] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="space-y-1">
          <h2 className="text-2xl text-[var(--text)]">Ready to start?</h2>
          <p className="text-[var(--muted)]">Find your car, then join or start a pool.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/cars">
              Find my car <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href="/pools">See open pools</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
