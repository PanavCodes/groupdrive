import Link from "next/link";
import { Button } from "@/components/ui/button";

export interface EditorialSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export function EditorialPage({
  eyebrow,
  title,
  lead,
  sections,
  cta,
  noteBanner,
}: {
  eyebrow: string;
  title: string;
  lead: string;
  sections: EditorialSection[];
  cta?: { label: string; href: string };
  noteBanner?: string;
}) {
  return (
    <article className="mx-auto max-w-[720px] space-y-10 px-4 py-12 sm:px-6 lg:py-16">
      <header className="space-y-4 border-b border-[var(--border)] pb-8">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="text-4xl text-[var(--text)] sm:text-5xl">{title}</h1>
        <p className="text-lg leading-relaxed text-[var(--muted)]">{lead}</p>
        {noteBanner ? (
          <div className="rounded-[var(--r-sm)] border border-[var(--warn)] bg-[var(--warn-soft)]/40 p-3 text-xs font-medium text-[var(--warn)]">
            {noteBanner}
          </div>
        ) : null}
      </header>

      <div className="space-y-10">
        {sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="text-2xl text-[var(--text)]">{section.heading}</h2>
            {section.paragraphs.map((p, idx) => (
              <p key={idx} className="leading-relaxed text-[var(--muted)]">
                {p}
              </p>
            ))}
            {section.bullets ? (
              <ul className="list-disc space-y-2 pl-5 text-[var(--text)] marker:text-[var(--accent)]">
                {section.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>

      {cta ? (
        <div className="border-t border-[var(--border)] pt-6">
          <Button asChild size="lg">
            <Link href={cta.href}>{cta.label}</Link>
          </Button>
        </div>
      ) : null}
    </article>
  );
}
