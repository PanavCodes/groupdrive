import Link from "next/link";
import { ArrowRight, CarFront } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-20 text-center space-y-5">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--accent)]">
        <CarFront className="h-6 w-6" aria-hidden="true" />
      </div>
      <Badge variant="neutral">404 · Page Not Found</Badge>
      <h1 className="text-3xl font-semibold tracking-tight text-[var(--text)]">
        We couldn&apos;t find that model, pool, or page
      </h1>
      <p className="max-w-md text-sm leading-relaxed text-[var(--muted)]">
        The link may have expired or moved. Explore Mumbai MMR cars by budget, browse open pools,
        or contact our operations team if you expected a page here.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Button asChild size="lg">
          <Link href="/cars">
            Explore Cars by Budget <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/pools">Browse Open Pools</Link>
        </Button>
        <Button asChild size="lg" variant="ghost">
          <Link href="/contact">Contact Support</Link>
        </Button>
      </div>
    </div>
  );
}
