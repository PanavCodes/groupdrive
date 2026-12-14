import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StepItem {
  label: string;
  description?: string;
  status: "done" | "current" | "upcoming";
}

/** Horizontal progress line on desktop, vertical list on mobile. */
export function Stepper({ steps, className }: { steps: StepItem[]; className?: string }) {
  return (
    <ol className={cn("grid gap-4 sm:grid-cols-4 sm:gap-3", className)}>
      {steps.map((step, index) => (
        <li
          key={step.label}
          aria-current={step.status === "current" ? "step" : undefined}
          className={cn(
            "flex items-start gap-3 border-l-2 pl-3 sm:flex-col sm:gap-2 sm:border-l-0 sm:border-t-2 sm:pl-0 sm:pt-3",
            step.status === "upcoming" ? "border-[var(--border)]" : "border-[var(--accent)]"
          )}
        >
          <span
            className={cn(
              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
              step.status === "done" && "bg-[var(--accent)] text-[var(--accent-foreground)]",
              step.status === "current" && "border-2 border-[var(--accent)] text-[var(--accent)]",
              step.status === "upcoming" && "border border-[var(--border-strong)] text-[var(--muted)]"
            )}
          >
            {step.status === "done" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
            <span className="sr-only">
              {step.status === "done" ? " (done)" : step.status === "current" ? " (now)" : ""}
            </span>
          </span>
          <div className="min-w-0">
            <p
              className={cn(
                "text-sm font-semibold",
                step.status === "upcoming" ? "text-[var(--muted)]" : "text-[var(--text)]"
              )}
            >
              {step.label}
            </p>
            {step.description ? <p className="mt-0.5 text-xs text-[var(--muted)]">{step.description}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
