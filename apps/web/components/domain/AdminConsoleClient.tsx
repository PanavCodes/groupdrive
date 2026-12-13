"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Download, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

interface AdminProps {
  dealers: Array<{
    id: string;
    legalName: string;
    displayName: string;
    gstin: string;
    cityName: string;
    status: string;
    ratingAvg: string;
  }>;
  pools: Array<{
    id: string;
    slug: string;
    title: string;
    cityName: string;
    state: string;
    minSize: number;
    targetSize: number;
    memberCount: number;
    bidCount: number;
  }>;
  weights: { price: number; delivery: number; rating: number; freebies: number };
  honeytokens: Array<{
    id: string;
    dealerName: string;
    virtualNumber: string;
    label: string;
    triggeredAt: Date | null;
    alertNotes: string | null;
  }>;
  auditEntries: Array<{
    id: number;
    action: string;
    entity: string;
    entityId: string | null;
    at: Date;
  }>;
}

export function AdminConsoleClient({
  dealers,
  pools,
  weights,
  honeytokens,
  auditEntries,
}: AdminProps) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [priceW, setPriceW] = React.useState(weights.price);
  const [deliveryW, setDeliveryW] = React.useState(weights.delivery);
  const [ratingW, setRatingW] = React.useState(weights.rating);
  const [freebiesW, setFreebiesW] = React.useState(weights.freebies);
  const [busy, setBusy] = React.useState(false);

  const postAction = async (body: Record<string, unknown>, okTitle: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        pushToast({ title: json.error ?? "Admin operation rejected", tone: "error" });
        return;
      }
      pushToast({ title: okTitle, tone: "success" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Tabs defaultValue="pools">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList>
          <TabsTrigger value="pools">Pools ({pools.length})</TabsTrigger>
          <TabsTrigger value="dealers">Dealers ({dealers.length})</TabsTrigger>
          <TabsTrigger value="weights">Ranking Weights</TabsTrigger>
          <TabsTrigger value="honeytokens">Honeytokens ({honeytokens.length})</TabsTrigger>
          <TabsTrigger value="audit">Audit Log ({auditEntries.length})</TabsTrigger>
        </TabsList>

        <div className="flex gap-2">
          <Button variant="secondary" size="sm" asChild>
            <a href="/api/admin/export?entity=pools">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export Pools CSV</span>
            </a>
          </Button>
          <Button variant="secondary" size="sm" asChild>
            <a href="/api/admin/export?entity=audit">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Audit CSV</span>
            </a>
          </Button>
        </div>
      </div>

      <TabsContent value="pools">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pool</TableHead>
              <TableHead>City</TableHead>
              <TableHead>State</TableHead>
              <TableHead className="text-right">Buyers / Min</TableHead>
              <TableHead className="text-right">Bids</TableHead>
              <TableHead>State Transitions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {pools.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.title}</TableCell>
                <TableCell>{p.cityName}</TableCell>
                <TableCell>
                  <Badge variant={p.state === "awarded" ? "success" : p.state === "bidding" ? "warn" : "accent"}>
                    {p.state.toUpperCase()}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {p.memberCount} / {p.minSize}
                </TableCell>
                <TableCell className="text-right">{p.bidCount}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1.5">
                    {(p.state === "open" || p.state === "locked") && p.memberCount >= p.minSize ? (
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          postAction(
                            { action: "transition_pool", poolId: p.id, event: "START_BIDDING" },
                            `Opened sealed bidding on ${p.title}`
                          )
                        }
                      >
                        Start Bidding
                      </Button>
                    ) : null}
                    {p.state === "bidding" && p.bidCount > 0 ? (
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          postAction(
                            { action: "transition_pool", poolId: p.id, event: "AWARD" },
                            `Computed ranking & awarded ${p.title}`
                          )
                        }
                      >
                        Compute Rank &amp; Award
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TabsContent>

      <TabsContent value="dealers">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Showroom / Entity</TableHead>
              <TableHead>GSTIN</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dealers.map((d) => (
              <TableRow key={d.id}>
                <TableCell>
                  <p className="font-medium">{d.displayName}</p>
                  <p className="text-xs text-[var(--muted)]">{d.legalName}</p>
                </TableCell>
                <TableCell className="tabular-nums text-xs">{d.gstin}</TableCell>
                <TableCell>{d.cityName}</TableCell>
                <TableCell>
                  <Badge variant={d.status === "approved" ? "success" : d.status === "pending" ? "warn" : "danger"}>
                    {d.status.toUpperCase()}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1.5">
                    {d.status !== "approved" ? (
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          postAction(
                            { action: "verify_dealer", dealerId: d.id, status: "approved" },
                            `Approved ${d.displayName}`
                          )
                        }
                      >
                        Approve
                      </Button>
                    ) : null}
                    {d.status === "approved" ? (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy}
                        onClick={() =>
                          postAction(
                            { action: "verify_dealer", dealerId: d.id, status: "suspended", reason: "Compliance review" },
                            `Suspended ${d.displayName}`
                          )
                        }
                      >
                        Suspend
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TabsContent>

      <TabsContent value="weights">
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle>Deterministic Ranking Weights</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void postAction(
                  {
                    action: "update_weights",
                    weights: {
                      price: priceW,
                      delivery: deliveryW,
                      rating: ratingW,
                      freebies: freebiesW,
                    },
                  },
                  "Ranking weights updated"
                );
              }}
            >
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="space-y-1">
                  <Label htmlFor="w-price">Net On-Road Price (%)</Label>
                  <Input id="w-price" type="number" value={priceW} onChange={(e) => setPriceW(Number(e.target.value))} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="w-del">Delivery SLA (%)</Label>
                  <Input id="w-del" type="number" value={deliveryW} onChange={(e) => setDeliveryW(Number(e.target.value))} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="w-rat">Dealer Rating (%)</Label>
                  <Input id="w-rat" type="number" value={ratingW} onChange={(e) => setRatingW(Number(e.target.value))} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="w-free">Included Accessories (%)</Label>
                  <Input id="w-free" type="number" value={freebiesW} onChange={(e) => setFreebiesW(Number(e.target.value))} />
                </div>
              </div>
              <Button type="submit" disabled={busy}>
                Save Ranking Weights
              </Button>
            </form>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="honeytokens">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Dealer</TableHead>
              <TableHead>Canary Label</TableHead>
              <TableHead>Virtual Number</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Verification Test</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {honeytokens.map((ht) => (
              <TableRow key={ht.id}>
                <TableCell className="font-medium">{ht.dealerName}</TableCell>
                <TableCell>{ht.label}</TableCell>
                <TableCell>{ht.virtualNumber}</TableCell>
                <TableCell>
                  {ht.triggeredAt ? (
                    <Badge variant="danger">
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      <span>LEAK ALERT</span>
                    </Badge>
                  ) : (
                    <Badge variant="accent">Monitoring</Badge>
                  )}
                </TableCell>
                <TableCell>
                  {ht.triggeredAt ? (
                    <span className="text-xs text-[var(--danger)]">{ht.alertNotes}</span>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() =>
                        postAction(
                          {
                            action: "trigger_honeytoken",
                            virtualNumber: ht.virtualNumber,
                            notes: "Ops drill: inbound spam callback detected on canary",
                          },
                          `Alert logged for ${ht.dealerName}`
                        )
                      }
                    >
                      Simulate Leak Check
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TabsContent>

      <TabsContent value="audit">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Entity</TableHead>
              <TableHead>Entity ID</TableHead>
              <TableHead>Timestamp</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums text-xs">
            {auditEntries.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell>{entry.id}</TableCell>
                <TableCell className="font-medium">{entry.action}</TableCell>
                <TableCell>{entry.entity}</TableCell>
                <TableCell className="text-[var(--muted)]">{entry.entityId ?? "-"}</TableCell>
                <TableCell>{new Date(entry.at).toLocaleString("en-IN")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TabsContent>
    </Tabs>
  );
}
