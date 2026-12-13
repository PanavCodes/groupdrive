import { cn } from "@/lib/utils";

export const BRAND_NAME = "GroupDrive";

/**
 * Geometric three-lane pooling emblem paired with the GroupDrive wordmark.
 */
export function BrandLogo({
  className,
  showWordmark = true,
  compact = false,
}: {
  className?: string;
  showWordmark?: boolean;
  compact?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-[var(--r-sm)] bg-[var(--accent)] text-[var(--accent-foreground)] shadow-[var(--sh-1)]",
          compact ? "h-7 w-7" : "h-8 w-8"
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={compact ? "h-4 w-4" : "h-[18px] w-[18px]"}
        >
          <path
            d="M4.5 7.5L11.5 12L4.5 16.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.55"
          />
          <path
            d="M9.5 6L16.5 12L9.5 18"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.82"
          />
          <path
            d="M14.5 4.5L21 12L14.5 19.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {showWordmark ? (
        <span className="font-[family-name:var(--font-instrument-sans)] text-[17px] font-semibold tracking-[-0.025em] text-[var(--text)]">
          Group<span className="text-[var(--accent)]">Drive</span>
        </span>
      ) : null}
    </span>
  );
}
