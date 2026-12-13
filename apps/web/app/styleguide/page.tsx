"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Stepper } from "@/components/ui/stepper";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { formatInrExact, formatInrShort } from "@/lib/money/inr";
import { LAUNCH_MARKET_COVERAGE, LAUNCH_MARKET_LABEL } from "@/lib/market";

export default function StyleguidePage() {
  const { pushToast } = useToast();
  const [budgetLakhs, setBudgetLakhs] = React.useState([14]);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 space-y-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border)] pb-6">
        <div>
          <Badge variant="accent">docs/07 · Living Design System</Badge>
          <h1 className="mt-2 text-3xl sm:text-4xl font-semibold text-[var(--text)]">
            GroupDrive Design System &amp; Styleguide
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            Warm paper surface (#FAFAF7), single emerald trust accent (#0F6B4F), tabular INR figures, zero gradients or template clutter.
          </p>
        </div>
        <VerifiedBadge />
      </div>

      {/* Tokens */}
      <section aria-labelledby="tokens-heading" className="space-y-4">
        <h2 id="tokens-heading" className="text-xl font-semibold text-[var(--text)]">
          Color Tokens &amp; Typography Scale
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {[
            { name: "bg", hex: "#FAFAF7 / #0E0E0C", cls: "bg-[var(--bg)]" },
            { name: "surface", hex: "#FFFFFF / #161614", cls: "bg-[var(--surface)]" },
            { name: "border", hex: "#E6E4DE / #2A2A26", cls: "bg-[var(--border)]" },
            { name: "accent", hex: "#0F6B4F / #3FB68B", cls: "bg-[var(--accent)]" },
            { name: "warn", hex: "#B45309", cls: "bg-[var(--warn)]" },
            { name: "danger", hex: "#B42318", cls: "bg-[var(--danger)]" },
          ].map((token) => (
            <Card key={token.name}>
              <div className={`h-14 w-full rounded-t-[var(--r-md)] border-b border-[var(--border)] ${token.cls}`} />
              <CardContent className="p-3">
                <p className="text-xs font-semibold text-[var(--text)]">{token.name}</p>
                <p className="text-xs text-[var(--muted)] tabular-nums">{token.hex}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardContent className="space-y-2 tabular-nums">
            <p className="text-[44px] leading-[1.15] font-semibold">44px Display · {formatInrShort(134_312_300)}</p>
            <p className="text-[32px] leading-[1.15] font-semibold">32px Heading · Exact {formatInrExact(134_312_300)}</p>
            <p className="text-[20px] font-medium">20px Subheading · Mumbai MH-02 Individual Registration</p>
            <p className="text-[16px]">16px Body · Inter 400/500 with line-height 1.5 and calm margins.</p>
            <p className="text-[12px] text-[var(--muted)]">12px Caption · TCS 1% applies on ex-showroom prices above ₹10,00,000.</p>
          </CardContent>
        </Card>
      </section>

      {/* Core Controls & Forms */}
      <section aria-labelledby="controls-heading" className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle id="controls-heading">Buttons, Inputs, Select &amp; Budget Slider</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button variant="primary">Primary Action</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="soft">Soft Accent</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger" onClick={() => pushToast({ title: "Sample error toast", tone: "error" })}>
                Danger / Toast
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sg-phone">Mobile Number (+91)</Label>
                <Input id="sg-phone" placeholder="98200 12345" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sg-err">Validation Error State</Label>
                <Input id="sg-err" error="Discount must exceed lower tier" defaultValue="25000" />
                <p className="text-xs text-[var(--danger)]">Discount must increase monotonically with pool size.</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Launch market</Label>
              <div className="rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-sm text-[var(--text)]">
                {LAUNCH_MARKET_LABEL}<span className="mt-1 block text-xs text-[var(--muted)]">{LAUNCH_MARKET_COVERAGE}</span>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-sm">
                <Label>On-Road Budget Target</Label>
                <span className="font-semibold text-[var(--accent)] tabular-nums">
                  Up to ₹{budgetLakhs[0]} lakh
                </span>
              </div>
              <Slider
                value={budgetLakhs}
                onValueChange={setBudgetLakhs}
                min={7}
                max={30}
                step={1}
                aria-label="On-road budget in lakhs"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Badges, Avatars, Progress &amp; Dialogs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">Open Pool</Badge>
              <Badge variant="accent">Month-End Cycle</Badge>
              <Badge variant="success">Verified Saving</Badge>
              <Badge variant="warn">48h Confirm Window</Badge>
              <Badge variant="danger">Expired</Badge>
              <VerifiedBadge />
            </div>

            <div className="flex items-center gap-3">
              <Avatar label="Buyer #4801" />
              <Avatar label="Westline Motors" />
              <div className="text-xs text-[var(--muted)]">
                Public handle: Buyer #4801 · Mumbai (phone hidden)
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs tabular-nums">
                <span>7 of 12 buyers (min 5 met)</span>
                <span className="font-medium text-[var(--accent)]">58%</span>
              </div>
              <Progress value={58} label="Pool progress" />
            </div>

            <div className="flex gap-2">
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="secondary">Open Modal</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Consent before sharing contact</DialogTitle>
                    <DialogDescription>
                      Your phone number is shared only with the winning dealer you explicitly confirm.
                    </DialogDescription>
                  </DialogHeader>
                </DialogContent>
              </Dialog>

              <Button
                variant="soft"
                onClick={() =>
                  pushToast({
                    title: "Joined pool anonymised",
                    description: "You appear as Buyer #4821 · Mumbai.",
                    tone: "success",
                  })
                }
              >
                Trigger Success Toast
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Stepper, Tabs, Table */}
      <section className="space-y-4">
        <Stepper
          steps={[
            { label: "Pool Open", description: "Join free, leave anytime", status: "done" },
            { label: "Min Size Reached", description: "5+ verified buyers", status: "current" },
            { label: "Sealed Bids (72h)", description: "Authorised dealers bid", status: "upcoming" },
            { label: "Award & Book", description: "Confirm directly", status: "upcoming" },
          ]}
        />

        <Tabs defaultValue="table">
          <TabsList>
            <TabsTrigger value="table">Itemised Table</TabsTrigger>
            <TabsTrigger value="states">Loading &amp; Empty States</TabsTrigger>
          </TabsList>
          <TabsContent value="table">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Component</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="tabular-nums">
                <TableRow>
                  <TableCell className="font-medium">Ex-Showroom Mumbai</TableCell>
                  <TableCell className="text-[var(--muted)]">OEM Reference List</TableCell>
                  <TableCell className="text-right">{formatInrExact(126_500_000)}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Group Discount Tier (5+)</TableCell>
                  <TableCell className="text-[var(--muted)]">Applied across pool members</TableCell>
                  <TableCell className="text-right font-semibold text-[var(--accent)]">
                    -{formatInrExact(4_800_000)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TabsContent>
          <TabsContent value="states" className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader><CardTitle>Loading Skeleton</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-8 w-1/2" />
                <Skeleton className="h-2.5 w-full" />
              </CardContent>
            </Card>
            <EmptyState
              title="No pools match this filter"
              description="Widen your budget slider or start a new pool for your model in Mumbai."
              action={<Button size="sm">Start a pool</Button>}
            />
            <Card className="border-[var(--danger)]">
              <CardHeader><CardTitle>Error State</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="flex items-center gap-2 text-[var(--danger)]">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Could not load live bids.</span>
                </p>
                <Button variant="secondary" size="sm">Retry</Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </section>
    </div>
  );
}
