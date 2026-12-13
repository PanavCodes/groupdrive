"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { LAUNCH_MARKET_LABEL, LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";
import { useToast } from "@/components/ui/toast";

export function DealerApplyForm({
  brands,
}: {
  brands: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [legalName, setLegalName] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [gstin, setGstin] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [selectedBrands, setSelectedBrands] = React.useState<string[]>(
    brands[0] ? [brands[0].id] : []
  );
  const [authDocFilename, setAuthDocFilename] = React.useState("oem-authorisation-letter.pdf");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const toggleBrand = (id: string) => {
    setSelectedBrands((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/dealer/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          legalName,
          displayName,
          gstin,
          citySlug: LAUNCH_MARKET_CITY_SLUG,
          address,
          brandIds: selectedBrands,
          authDocFilename,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Application validation failed");
        return;
      }
      pushToast({
        title: "Dealership application submitted",
        description: "Ops will verify GSTIN, OEM letter, and showroom reference within 48h.",
        tone: "success",
      });
      router.push("/dealer");
      router.refresh();
    } catch {
      setError("Network error submitting application");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="mx-auto max-w-2xl">
      <CardHeader>
        <CardTitle className="text-xl">Authorised Dealership Onboarding</CardTitle>
        <p className="text-xs text-[var(--muted)] mt-1">
          Verification requires valid GSTIN, showroom address, OEM brand authorisation document, and 1 ops reference check.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="dealer-legal">Registered Legal Entity</Label>
              <Input
                id="dealer-legal"
                placeholder="Westline Mobility Pvt Ltd"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dealer-display">Showroom Display Name</Label>
              <Input
                id="dealer-display"
                placeholder="Westline Motors · Andheri West"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="dealer-gstin">15-Character GSTIN</Label>
              <Input
                id="dealer-gstin"
                placeholder="27AABCW1001M1Z5"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                maxLength={15}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dealer-market">Service area</Label>
              <div id="dealer-market" className="flex min-h-10 items-center rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm text-[var(--text)]">
                {LAUNCH_MARKET_LABEL}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dealer-address">Showroom Street Address</Label>
            <Input
              id="dealer-address"
              placeholder="Plot 12, Link Road, Andheri West, Mumbai 400053"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>OEM Authorised Brands Represented</Label>
            <div className="flex flex-wrap gap-2">
              {brands.map((b) => {
                const active = selectedBrands.includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleBrand(b.id)}
                    className={`rounded-[var(--r-sm)] border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]"
                    }`}
                  >
                    {b.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dealer-doc">OEM Authorisation Letter Reference (PDF/PNG/JPG)</Label>
            <Input
              id="dealer-doc"
              value={authDocFilename}
              onChange={(e) => setAuthDocFilename(e.target.value)}
              required
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs font-medium text-[var(--danger)]">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" disabled={loading || selectedBrands.length === 0}>
            {loading ? "Submitting Verification..." : "Submit Dealership Application"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
