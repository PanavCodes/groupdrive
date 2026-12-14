"use client";

import * as React from "react";
import { Bell, CheckCircle2, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { LAUNCH_MARKET_COVERAGE, WAITLIST_CITIES, type WaitlistCitySlug } from "@/lib/market";

export function CityCoverageSection({
  totalModelsCount,
  totalBrandsCount,
}: {
  totalModelsCount: number;
  totalBrandsCount: number;
}) {
  const [activeCity, setActiveCity] = React.useState<(typeof WAITLIST_CITIES)[number] | null>(null);
  const lastTriggerRef = React.useRef<HTMLButtonElement | null>(null);

  const [channel, setChannel] = React.useState<"email" | "phone">("email");
  const [email, setEmail] = React.useState("");
  const [phoneInput, setPhoneInput] = React.useState("");
  const [preferredModel, setPreferredModel] = React.useState("");
  const [dpdpConsent, setDpdpConsent] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedBanner, setSavedBanner] = React.useState<{
    citySlug: WaitlistCitySlug;
    cityName: string;
    contactMasked: string;
  } | null>(null);

  const openNotifyModal = (
    city: (typeof WAITLIST_CITIES)[number],
    btn: HTMLButtonElement
  ) => {
    lastTriggerRef.current = btn;
    setActiveCity(city);
    setError(null);
    setSavedBanner(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCity) return;
    setError(null);
    if (!dpdpConsent) {
      setError("Consent is required before saving launch notifications.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          citySlug: activeCity.slug,
          contactChannel: channel,
          email: channel === "email" ? email : "",
          phoneInput: channel === "phone" ? phoneInput : "",
          preferredModel,
          dpdpConsent: true,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        citySlug?: WaitlistCitySlug;
        cityName?: string;
        contactMasked?: string;
      };
      if (!res.ok || !json.citySlug || !json.contactMasked) {
        setError(json.error ?? "Unable to save launch notification. Check your input.");
        return;
      }

      setSavedBanner({
        citySlug: json.citySlug,
        cityName: json.cityName ?? activeCity.name,
        contactMasked: json.contactMasked,
      });
    } catch {
      setError("Network error saving waitlist alert. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 rounded-[var(--r-lg)] border border-[var(--border)] p-6 sm:p-8">
      <div className="space-y-1">
        <h2 className="text-2xl text-[var(--text)]">Not in Mumbai yet?</h2>
        <p className="text-[var(--muted)]">
          We are live in {LAUNCH_MARKET_COVERAGE}, with {totalModelsCount} cars from {totalBrandsCount}{" "}
          brands. Tell us your city and we will message you once when pools open there. No spam.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {WAITLIST_CITIES.map((city) => {
          const isSavedCity = savedBanner?.citySlug === city.slug;
          return (
            <div
              key={city.slug}
              className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] py-2 pl-3 pr-2"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text)]">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                  {city.name}
                </p>
                <p className="text-xs text-[var(--muted)]">Expected {city.windowLabel}</p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={isSavedCity ? "primary" : "ghost"}
                onClick={(e) => openNotifyModal(city, e.currentTarget)}
                aria-label={`Notify me when ${city.name} launches`}
                className="min-h-10 shrink-0 px-2.5"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only lg:sr-only">{isSavedCity ? "Saved" : "Notify me"}</span>
              </Button>
            </div>
          );
        })}
      </div>

      <Dialog
        open={Boolean(activeCity)}
        onOpenChange={(open) => {
          if (!open) setActiveCity(null);
        }}
      >
        <DialogContent
          className="max-w-md"
          onCloseAutoFocus={(e) => {
            if (lastTriggerRef.current) {
              e.preventDefault();
              lastTriggerRef.current.focus();
            }
          }}
        >
          {activeCity ? (
            <>
              <DialogHeader>
                <Badge variant="neutral" className="w-fit">
                  Target Window · {activeCity.windowLabel}
                </Badge>
                <DialogTitle className="mt-1">
                  Launch alert for {activeCity.name}
                </DialogTitle>
                <DialogDescription>
                  Leave one consented contact so we can notify you once GSTIN-verified dealerships go live in{" "}
                  {activeCity.name}.
                </DialogDescription>
              </DialogHeader>

              {savedBanner && savedBanner.citySlug === activeCity.slug ? (
                <div className="mt-4 space-y-4">
                  <div className="rounded-[var(--r-md)] border border-[var(--accent)] bg-[var(--accent-soft)] p-4 text-xs space-y-1.5">
                    <p className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Alert confirmed for {savedBanner.cityName}</span>
                    </p>
                    <p className="text-[var(--text)]">
                      We will reach out once on <span className="font-semibold">{savedBanner.contactMasked}</span> when{" "}
                      {savedBanner.cityName} pools open.
                    </p>
                  </div>
                  <Button type="button" className="w-full" onClick={() => setActiveCity(null)}>
                    Done
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                  <div className="grid grid-cols-2 gap-2" role="group" aria-label="Notification channel">
                    <button
                      type="button"
                      aria-pressed={channel === "email"}
                      onClick={() => setChannel("email")}
                      className={`min-h-11 rounded-[var(--r-sm)] border px-3 py-2 text-xs font-medium cursor-pointer ${
                        channel === "email"
                          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]"
                          : "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]"
                      }`}
                    >
                      Email alert
                    </button>
                    <button
                      type="button"
                      aria-pressed={channel === "phone"}
                      onClick={() => setChannel("phone")}
                      className={`min-h-11 rounded-[var(--r-sm)] border px-3 py-2 text-xs font-medium cursor-pointer ${
                        channel === "phone"
                          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]"
                          : "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]"
                      }`}
                    >
                      +91 SMS / 1:1 alert
                    </button>
                  </div>

                  {channel === "email" ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="waitlist-email">Email Address</Label>
                      <Input
                        id="waitlist-email"
                        type="email"
                        placeholder="you@example.in"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Label htmlFor="waitlist-phone">+91 Mobile Number</Label>
                      <Input
                        id="waitlist-phone"
                        type="tel"
                        placeholder="+91 98200 12345"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        required
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="waitlist-model">Car Model Interested In (optional)</Label>
                    <Input
                      id="waitlist-model"
                      placeholder="e.g. Tata Nexon, Hyundai Creta"
                      value={preferredModel}
                      onChange={(e) => setPreferredModel(e.target.value)}
                    />
                  </div>

                  <label className="flex items-start gap-2.5 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs leading-relaxed cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dpdpConsent}
                      onChange={(e) => setDpdpConsent(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                    />
                    <span>
                      I consent under India&apos;s DPDP Act to GroupDrive sending one 1:1 launch
                      alert for {activeCity.name} (never shared with brokers or WhatsApp groups).
                    </span>
                  </label>

                  {error ? (
                    <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                      {error}
                    </p>
                  ) : null}

                  <div className="flex items-center justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={() => setActiveCity(null)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={loading}>
                      {loading ? "Saving..." : `Notify me for ${activeCity.name}`}
                    </Button>
                  </div>
                </form>
              )}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
