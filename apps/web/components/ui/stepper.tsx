import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StepItem {
  label: string;
  description?: string;
  status: "done" | "current" | "upcoming";
}

export function Stepper({ steps, className }: { steps: StepItem[]; className?: string }) {
  return (
    <ol className={cn("grid gap-3 sm:grid-cols-4", className)}>
      {steps.map((step, index) => (
        <li
          key={step.label}
          className={cn(
            "flex items-start gap-2.5 rounded-[var(--r-md)] border p-3",
            step.status === "current"
              ? "border-[var(--accent)] bg-[var(--accent-soft)]/40"
              : "border-[var(--border)] bg-[var(--surface)]"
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
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--text)]">{step.label}</p>
            {step.description ? <p className="text-xs text-[var(--muted)] mt-0.5">{step.description}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
