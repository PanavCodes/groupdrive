"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, Info } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatInrExact } from "@/lib/money/inr";

export interface BreakdownLine {
  kind: string;
  label: string;
  amountPaise: number;
  included: boolean;
}

const JARGON_NOTES: Record<string, string> = {
  ex_showroom: "Manufacturer base price + GST + cess before state registration.",
  rto: "Maharashtra individual road tax & smart card RC fee (MH rates vary by fuel & price slab).",
  insurance: "1 year own-damage + 3 year third-party insurance. Self-arranged IRDAI policies are optional unless bid states otherwise.",
  tcs: "1% Tax Collected at Source (Sec 206C) on ex-showroom above ₹10,00,000 — adjustable against income tax return.",
  handling: "GroupDrive caps handling charges; reputable showrooms quote ₹0.",
  fastag: "NHAI toll tag balance + issuance deposit.",
};

export function PriceBreakdown({
  title,
  lines,
  discountPaise = 0,
  netTotalPaise,
  defaultOpen = true,
}: {
  title: string;
  lines: BreakdownLine[];
  discountPaise?: number;
  netTotalPaise: number;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <div className="rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer"
      >
        <span>{title}</span>
        <span className="flex items-center gap-2 tabular-nums">
          <span className="text-[var(--accent)]">{formatInrExact(netTotalPaise)}</span>
          {open ? (
            <ChevronUp className="h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
          )}
        </span>
      </button>

      {open ? (
        <div className="border-t border-[var(--border)] p-3 sm:p-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Component</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {lines.map((line, i) => (
                <TableRow key={`${line.kind}-${i}`}>
                  <TableCell>
                    <p className="font-medium text-[var(--text)]">{line.label}</p>
                    {JARGON_NOTES[line.kind] ? (
                      <p className="mt-0.5 flex items-start gap-1 text-[11px] text-[var(--muted)]">
                        <Info className="h-3 w-3 mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{JARGON_NOTES[line.kind]}</span>
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--muted)]">
                    {line.included ? "Included" : "Optional Add-on"}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatInrExact(line.amountPaise)}
                  </TableCell>
                </TableRow>
              ))}
              {discountPaise > 0 ? (
                <TableRow className="bg-[var(--accent-soft)]/50">
                  <TableCell className="font-semibold text-[var(--accent)]">
                    Applied Pool Group Discount
                  </TableCell>
                  <TableCell className="text-xs text-[var(--accent)]">Tier Unlocked</TableCell>
                  <TableCell className="text-right font-semibold text-[var(--accent)]">
                    -{formatInrExact(discountPaise)}
                  </TableCell>
                </TableRow>
              ) : null}
              <TableRow className="bg-[var(--surface-subtle)]">
                <TableCell className="font-semibold text-[var(--text)]">Net On-Road Total</TableCell>
                <TableCell className="text-xs text-[var(--muted)]">No hidden fees attested</TableCell>
                <TableCell className="text-right font-bold text-[var(--text)]">
                  {formatInrExact(netTotalPaise)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  );
}
