import Link from "next/link";
import { Badge } from "@/components/ui/badge";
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
    <article className="mx-auto max-w-[740px] px-4 py-10 sm:px-6 space-y-8">
      <header className="space-y-3 border-b border-[var(--border)] pb-6">
        <Badge variant="accent">{eyebrow}</Badge>
        <h1 className="text-3xl sm:text-4xl font-semibold text-[var(--text)]">{title}</h1>
        <p className="text-base text-[var(--muted)] leading-relaxed">{lead}</p>
        {noteBanner ? (
          <div className="rounded-[var(--r-sm)] border border-[var(--warn)] bg-[var(--warn-soft)]/40 p-3 text-xs font-medium text-[var(--warn)]">
            {noteBanner}
          </div>
        ) : null}
      </header>

      <div className="space-y-7">
        {sections.map((section) => (
          <section key={section.heading} className="space-y-2.5">
            <h2 className="text-xl font-semibold text-[var(--text)]">{section.heading}</h2>
            {section.paragraphs.map((p, idx) => (
              <p key={idx} className="text-sm sm:text-base text-[var(--muted)] leading-relaxed">
                {p}
              </p>
            ))}
            {section.bullets ? (
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--text)]">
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
