import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[var(--r-sm)] border px-2 py-0.5 text-xs font-medium leading-tight whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]",
        accent: "border-transparent bg-[var(--accent-soft)] text-[var(--accent)]",
        success: "border-transparent bg-[var(--success-soft)] text-[var(--success)]",
        warn: "border-transparent bg-[var(--warn-soft)] text-[var(--warn)]",
        danger: "border-transparent bg-[var(--danger-soft)] text-[var(--danger)]",
        info: "border-transparent bg-[var(--info-soft)] text-[var(--info)]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
