import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";

export interface ActivityEntry {
  publicHandle: string;
  variantName: string;
  joinedAt: Date;
}

export function Timeline({ entries }: { entries: ActivityEntry[] }) {
  if (entries.length === 0) {
    return (
      <EmptyState
        title="No members yet"
        description="Be the first verified buyer in this city pool."
      />
    );
  }

  return (
    <ul className="divide-y divide-[var(--border)] rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)]">
      {entries.map((entry, idx) => (
        <li key={`${entry.publicHandle}-${idx}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar label={entry.publicHandle} />
            <div className="min-w-0">
              <p className="font-medium text-[var(--text)] truncate">{entry.publicHandle}</p>
              <p className="text-xs text-[var(--muted)] truncate">Preferred variant: {entry.variantName}</p>
            </div>
          </div>
          <span className="text-xs text-[var(--muted)] shrink-0 tabular-nums">
            {new Date(entry.joinedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
          </span>
        </li>
      ))}
    </ul>
  );
}
