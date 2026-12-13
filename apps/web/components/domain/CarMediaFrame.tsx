import Image from "next/image";
import { CarFront } from "lucide-react";
import { getCarImagePath } from "@/lib/catalog/car-images";
import { cn } from "@/lib/utils";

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
        "relative aspect-[16/9] w-full overflow-hidden bg-[#EFECE4] border-b border-[var(--border)]",
        className
      )}
    >
      {src ? (
        <>
          <Image
            src={src}
            alt={alt}
            fill
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            sizes={sizes}
            className="object-cover object-center motion-safe:transition-transform motion-safe:duration-300 group-hover:scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 shadow-[inset_0_0_24px_rgba(20,19,15,0.06)]"
          />
        </>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#EFECE4] px-4 text-center text-[#6B6A64]">
          <CarFront className="h-9 w-9 text-[#0F6B4F]" aria-hidden="true" />
          <span className="text-[11px] font-medium">Reference card · Studio visual pending</span>
        </div>
      )}
    </div>
  );
}
