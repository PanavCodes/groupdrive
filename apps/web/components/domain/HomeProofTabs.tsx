"use client";

import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatInrExact } from "@/lib/money/inr";

export interface LedgerEntryView {
  id: string;
  cityName: string;
  brandName: string;
  modelName: string;
  variantName: string;
  poolSize: number;
  walkInQuotePaise: number;
  winningBidPaise: number;
  savingsPaise: number;
  fulfilledMonth: string;
}

const COMPARISON_ROWS = [
  {
    label: "Phone Privacy",
    solo: "Shared across multiple showroom desks",
    wa: "Exposed to strangers & poachers in chat",
    convoy: "AES-encrypted; masked virtual call bridge default",
  },
  {
    label: "Dealer Bidding",
    solo: "Verbal counter-offers showroom by showroom",
    wa: "Unstructured promises or broker leaks",
    convoy: "Sealed blind bids with rising volume discount tiers",
  },
  {
    label: "On-Road Clarity",
    solo: "Opaque insurance, handling & kit add-ons",
    wa: "Often quoted ex-showroom only",
    convoy: "Line-by-line Ex-showroom, MH RTO, 1+3 Ins. & 1% TCS",
  },
  {
    label: "Fee & Invoicing",
    solo: "Direct dealer billing",
    wa: "Unclear broker cut or deposits",
    convoy: "₹0 buyer fee; direct OEM showroom invoicing",
  },
];

export function HomeProofTabs({ ledgerEntries }: { ledgerEntries: LedgerEntryView[] }) {
  return (
    <Tabs defaultValue="ledger">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text)]">
            Transparent Savings &amp; Privacy Proof
          </h2>
          <p className="text-xs text-[var(--muted)] mt-1">
            Compare seeded Mumbai Metropolitan Region benchmarks or inspect how sealed pools protect buyer privacy.
          </p>
        </div>

        <TabsList>
          <TabsTrigger value="ledger">Benchmark Ledger ({ledgerEntries.length})</TabsTrigger>
          <TabsTrigger value="compare">GroupDrive vs Alternatives</TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="ledger" className="space-y-3">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>City · Model</TableHead>
              <TableHead className="text-right">Group Size</TableHead>
              <TableHead className="text-right">Walk-In On-Road</TableHead>
              <TableHead className="text-right">Group Bid Total</TableHead>
              <TableHead className="text-right">Illustrative Delta</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {ledgerEntries.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <p className="font-medium">
                    {row.cityName} · {row.brandName} {row.modelName} ({row.variantName})
                  </p>
                  <p className="text-[11px] text-[var(--muted)]">{row.fulfilledMonth}</p>
                </TableCell>
                <TableCell className="text-right">{row.poolSize} buyers</TableCell>
                <TableCell className="text-right">{formatInrExact(row.walkInQuotePaise)}</TableCell>
                <TableCell className="text-right font-medium">{formatInrExact(row.winningBidPaise)}</TableCell>
                <TableCell className="text-right font-semibold text-[var(--accent)]">
                  -{formatInrExact(row.savingsPaise)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="flex justify-end">
          <Link href="/guides/on-road-price" className="text-xs font-semibold text-[var(--accent)] hover:underline">
            Read Maharashtra RTO &amp; TCS calculation guide
          </Link>
        </div>
      </TabsContent>

      <TabsContent value="compare">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Buyer Safeguard</TableHead>
              <TableHead>Solo Walk-In</TableHead>
              <TableHead>WhatsApp Group</TableHead>
              <TableHead className="text-[var(--accent)]">GroupDrive Sealed Pool</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="text-xs sm:text-sm">
            {COMPARISON_ROWS.map((row) => (
              <TableRow key={row.label}>
                <TableCell className="font-medium text-[var(--text)]">{row.label}</TableCell>
                <TableCell className="text-[var(--muted)]">{row.solo}</TableCell>
                <TableCell className="text-[var(--muted)]">{row.wa}</TableCell>
                <TableCell className="font-medium text-[var(--accent)] bg-[var(--accent-soft)]/30">
                  {row.convoy}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TabsContent>
    </Tabs>
  );
}
