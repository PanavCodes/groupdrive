import Image from "next/image";
import { CarFront } from "lucide-react";
import { getCarImagePath } from "@/lib/catalog/car-images";
import { cn } from "@/lib/utils";

const WARM_PAPER_BLUR_DATA_URL =
  "data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 10'%3E%3Crect width='16' height='10' fill='%23EFECE4'/%3E%3C/svg%3E";

/**
 * Consistent warm-studio vehicle media frame tailored for both light paper and dark charcoal surfaces.
 * Reserves a strict aspect box to prevent layout shift and uses subtle GPU-only hover scale.
 */
export function CarMediaFrame({
  modelSlug,
  alt,
  priority = false,
  sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw",
  className,
}: {
  modelSlug?: string | null;
  alt: string;
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  const src = getCarImagePath(modelSlug);

  return (
    <div
      className={cn(
        "relative aspect-[16/9] w-full overflow-hidden bg-[var(--surface-subtle)] border-b border-[var(--border)]",
        className
      )}
    >
      {src ? (
        <>
          <Image
            src={src}
            alt={alt}
            fill
            placeholder="blur"
            blurDataURL={WARM_PAPER_BLUR_DATA_URL}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            sizes={sizes}
            className="object-cover object-center motion-safe:transition-transform motion-safe:duration-300 group-hover:scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden"
          />
        </>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[var(--surface-subtle)] px-4 text-center text-[var(--muted)]">
          <CarFront className="h-9 w-9 text-[var(--muted)]" aria-hidden="true" />
          <span className="text-[11px] font-medium">Photo coming soon</span>
        </div>
      )}
    </div>
  );
}
