"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Copy, Lock, MessageSquare, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";
import { formatInrShort } from "@/lib/money/inr";

export interface JoinSheetVariantOption {
  id: string;
  name: string;
  fuel: string;
  transmission: string;
  estimatedOnRoadPaise: number;
}

const POPULAR_COLOURS = [
  "Pristine White",
  "Daytona Grey",
  "Obsidian Black",
  "Flame Red",
  "Ocean Blue",
];

type SheetStep = "preferences" | "phone" | "otp" | "confirmed";

export function JoinPoolSheet({
  mode,
  citySlug = LAUNCH_MARKET_CITY_SLUG,
  cityName = "Mumbai",
  modelId,
  modelTitle,
  poolId,
  poolSlug,
  memberCount = 0,
  targetSize = 12,
  minSize = 8,
  variants,
  initialVariantId,
  isJoined = false,
  initialPreferences,
  isBuyerSignedIn,
  hasVerifiedPhone,
  referralCode,
  triggerLabel,
  triggerSize = "md",
  triggerVariant = "primary",
  triggerClassName,
}: {
  mode: "join" | "start";
  citySlug?: "mumbai";
  cityName?: string;
  modelId?: string;
  modelTitle: string;
  poolId?: string;
  poolSlug?: string;
  poolTitle?: string;
  memberCount?: number;
  targetSize?: number;
  minSize?: number;
  variants: JoinSheetVariantOption[];
  initialVariantId?: string;
  isJoined?: boolean;
  initialPreferences?: {
    variantId: string;
    colorPref: string | null;
    wantsExchange: boolean;
    wantsFinanceQuote: boolean;
  } | null;
  isBuyerSignedIn: boolean;
  hasVerifiedPhone?: boolean;
  referralCode?: string;
  triggerLabel?: string;
  triggerSize?: "sm" | "md" | "lg";
  triggerVariant?: "primary" | "secondary";
  triggerClassName?: string;
}) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [open, setOpen] = React.useState(false);
  const [step, setStep] = React.useState<SheetStep>("preferences");
  const [signedInInSheet, setSignedInInSheet] = React.useState(false);
  const [phoneLinkedInSheet, setPhoneLinkedInSheet] = React.useState(false);
  const [phoneVerifyRequiredOverride, setPhoneVerifyRequiredOverride] = React.useState(false);

  const authenticatedBuyer = Boolean(isBuyerSignedIn || signedInInSheet);
  const verifiedPhone = Boolean(
    !phoneVerifyRequiredOverride && ((hasVerifiedPhone ?? isBuyerSignedIn) || phoneLinkedInSheet)
  );

  const [variantId, setVariantId] = React.useState(
    initialPreferences?.variantId ?? initialVariantId ?? variants[0]?.id ?? ""
  );
  const [colorPref, setColorPref] = React.useState(initialPreferences?.colorPref ?? "");
  const [wantsExchange, setWantsExchange] = React.useState(
    initialPreferences?.wantsExchange ?? false
  );
  const [wantsFinanceQuote, setWantsFinanceQuote] = React.useState(
    initialPreferences?.wantsFinanceQuote ?? false
  );

  const [phoneInput, setPhoneInput] = React.useState("");
  const [dpdpConsent, setDpdpConsent] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [needsSignupFields, setNeedsSignupFields] = React.useState(false);
  const [maskedPhone, setMaskedPhone] = React.useState<string | null>(null);
  const [sandboxHint, setSandboxHint] = React.useState<string | null>(null);

  const [resultPoolSlug, setResultPoolSlug] = React.useState(poolSlug ?? "");
  const [finalCount, setFinalCount] = React.useState(memberCount);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const selectedVariant = variants.find((v) => v.id === variantId) ?? variants[0];

  const resetForOpen = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setError(null);
      setStep("preferences");
    } else if (step === "confirmed") {
      router.refresh();
    }
  };

  const completePoolAction = async () => {
    if (mode === "join" && poolId) {
      const res = await fetch("/api/pools/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          poolId,
          variantId,
          colorPref,
          wantsExchange,
          wantsFinanceQuote,
          referralCode,
        }),
      });
      const json = (await res.json()) as { error?: string; code?: string };
      if (!res.ok) {
        if (res.status === 403 && json.code === "PHONE_VERIFICATION_REQUIRED") {
          setPhoneVerifyRequiredOverride(true);
          setError("Verify your +91 mobile number via OTP to join this buying pool.");
          setStep("phone");
          return false;
        }
        setError(json.error ?? "Could not save. Please try again.");
        return false;
      }
      setResultPoolSlug(poolSlug ?? "");
      setFinalCount(isJoined ? memberCount : memberCount + 1);
      setStep("confirmed");
      pushToast({
        title: isJoined ? "Choices saved" : "You joined the pool",
        description: "Your handle appears publicly; phone stays encrypted.",
        tone: "success",
      });
      return true;
    }

    if (!modelId) {
      setError("Model information missing");
      return false;
    }

    const res = await fetch("/api/pools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        citySlug,
        modelId,
        variantId,
        cycleTag: "Month-End Target Window",
        closesInDays: 14,
      }),
    });
    const json = (await res.json()) as {
      slug?: string;
      error?: string;
      code?: string;
      reusedExisting?: boolean;
    };
    if (!res.ok || !json.slug) {
      if (res.status === 403 && json.code === "PHONE_VERIFICATION_REQUIRED") {
        setPhoneVerifyRequiredOverride(true);
        setError("Verify your +91 mobile number via OTP before opening a pool.");
        setStep("phone");
        return false;
      }
      setError(json.error ?? "Unable to open buyer pool");
      return false;
    }

    setResultPoolSlug(json.slug);
    setFinalCount((prev) => Math.max(1, prev + 1));
    setStep("confirmed");
    pushToast({
      title: json.reusedExisting ? "You joined the existing pool" : "Your pool is open",
      tone: "success",
    });
    return true;
  };

  const handlePreferencesNext = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!variantId) {
      setError("Please select a variant to continue.");
      return;
    }
    if (authenticatedBuyer && verifiedPhone) {
      setLoading(true);
      try {
        await completePoolAction();
      } catch {
        setError("Connection problem. Please try again.");
      } finally {
        setLoading(false);
      }
      return;
    }
    setStep("phone");
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!dpdpConsent) {
      setError("Please tick the box to agree before we send your code.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneInput, dpdpConsent: true }),
      });
      const json = (await res.json()) as {
        error?: string;
        maskedPhone?: string;
        devSandboxHint?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to request OTP");
        return;
      }
      setMaskedPhone(json.maskedPhone ?? null);
      setSandboxHint(json.devSandboxHint ?? null);
      setStep("otp");
    } catch {
      setError("Network error while requesting OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (authenticatedBuyer && !verifiedPhone) {
        const linkRes = await fetch("/api/auth/link-phone", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phoneInput, code }),
        });
        const linkJson = (await linkRes.json()) as { error?: string };
        if (!linkRes.ok) {
          setError(linkJson.error ?? "Invalid or expired OTP code.");
          return;
        }
        setPhoneVerifyRequiredOverride(false);
        setPhoneLinkedInSheet(true);
        await completePoolAction();
        return;
      }

      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneInput,
          code,
          fullName: needsSignupFields ? fullName : undefined,
          citySlug: needsSignupFields ? citySlug : undefined,
          email: needsSignupFields ? email : undefined,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        code?: string;
        role?: "buyer" | "dealer" | "admin";
      };
      if (!res.ok) {
        if (json.code === "SIGNUP_DETAILS_REQUIRED") {
          setNeedsSignupFields(true);
          setError("New +91 number — enter your full name to finish registration.");
          return;
        }
        setError(json.error ?? "Invalid or expired OTP code.");
        return;
      }
      if (json.role && json.role !== "buyer") {
        setError("Dealer or admin accounts cannot join buyer pools. Use a buyer +91 mobile number.");
        return;
      }

      setSignedInInSheet(true);
      setPhoneVerifyRequiredOverride(false);
      setPhoneLinkedInSheet(true);
      await completePoolAction();
    } catch {
      setError("Network error verifying OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyPoolLink = async () => {
    if (!resultPoolSlug || typeof window === "undefined") return;
    const shareUrl = `${window.location.origin}/pools/${resultPoolSlug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      pushToast({
        title: "Anonymised pool link copied",
        description: "Send it to friends who want this car. Your number is never shown.",
        tone: "success",
      });
    } catch {
      pushToast({ title: shareUrl, tone: "info" });
    }
  };

  const resolvedLabel =
    triggerLabel ??
    (mode === "join"
      ? isJoined
        ? "Change my choices"
        : "Join this pool, free"
      : "Start a pool");

  const goalSize = Math.max(1, targetSize || minSize);

  return (
    <Sheet open={open} onOpenChange={resetForOpen}>
      <SheetTrigger asChild>
        <Button size={triggerSize} variant={triggerVariant} className={triggerClassName}>
          {resolvedLabel}
        </Button>
      </SheetTrigger>

      <SheetContent side="right" className="flex flex-col justify-between gap-5">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 pr-8">
              <Badge variant="neutral">{cityName}</Badge>
              <span className="text-[11px] font-medium text-[var(--muted)] tabular-nums">
                {step === "preferences"
                  ? authenticatedBuyer
                    ? ""
                    : "Step 1 of 3"
                  : step === "phone"
                    ? "Step 2 of 3"
                    : step === "otp"
                      ? "Step 3 of 3"
                      : "Done"}
              </span>
            </div>
            <SheetTitle>
              {step === "confirmed"
                ? `You're in · ${modelTitle}`
                : isJoined
                  ? `Change your choices · ${modelTitle}`
                  : mode === "start"
                    ? `Start a ${modelTitle} pool`
                    : `Join the ${modelTitle} pool`}
            </SheetTitle>
            <p className="text-xs text-[var(--muted)]">
              Free, and you can leave any time before bidding. Dealers only see how many people want each variant.
            </p>
          </div>

          {step === "preferences" ? (
            <form onSubmit={handlePreferencesNext} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="join-sheet-variant">Which variant do you want?</Label>
                <Select value={variantId} onValueChange={setVariantId}>
                  <SelectTrigger id="join-sheet-variant" aria-label="Preferred variant">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {variants.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name} · about {formatInrShort(v.estimatedOnRoadPaise)} on-road
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="join-sheet-color">Preferred colour (optional)</Label>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_COLOURS.map((colour) => (
                    <button
                      key={colour}
                      type="button"
                      onClick={() => setColorPref(colour)}
                      className={`min-h-9 rounded-[var(--r-sm)] px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                        colorPref === colour
                          ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                          : "border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
                      }`}
                    >
                      {colour}
                    </button>
                  ))}
                </div>
                <Input
                  id="join-sheet-color"
                  placeholder="Or type another colour"
                  value={colorPref}
                  onChange={(e) => setColorPref(e.target.value)}
                />
              </div>

              <div className="space-y-2 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wantsExchange}
                    onChange={(e) => setWantsExchange(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>I want to exchange my old car</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wantsFinanceQuote}
                    onChange={(e) => setWantsFinanceQuote(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>Show me loan offers too</span>
                </label>
              </div>

              {error ? (
                <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                  {error}
                </p>
              ) : null}

              <div className="space-y-2">
                <Button type="submit" size="lg" className="w-full" disabled={loading}>
                  {loading
                    ? "Saving..."
                    : authenticatedBuyer && verifiedPhone
                      ? isJoined
                        ? "Save changes"
                        : "Join the pool"
                      : "Continue"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => resetForOpen(false)}
                >
                  Maybe later
                </Button>
              </div>
            </form>
          ) : null}

          {step === "phone" ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div className="rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs">
                <p className="font-medium text-[var(--text)]">
                  Selected: {modelTitle} · {selectedVariant?.name}
                </p>
                <p className="text-[var(--muted)] mt-0.5">
                  {colorPref ? `Colour: ${colorPref}` : "Flexible colour"} · {cityName}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="join-sheet-phone">
                  {authenticatedBuyer && !verifiedPhone
                    ? "Verify your mobile number to join"
                    : "Your mobile number"}
                </Label>
                <Input
                  id="join-sheet-phone"
                  type="tel"
                  autoComplete="tel-national"
                  placeholder="+91 98200 01001"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  required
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
                  I agree that GroupDrive can store my number securely and message me about this
                  pool. It is never added to a group or shared without my say-so.
                </span>
              </label>

              {error ? (
                <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                  {error}
                </p>
              ) : null}

              <div className="space-y-2">
                <Button type="submit" size="lg" className="w-full" disabled={loading}>
                  {loading ? "Sending code..." : "Send code"}
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setError(null);
                      setStep("preferences");
                    }}
                  >
                    Back
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => resetForOpen(false)}
                  >
                    Maybe later
                  </Button>
                </div>
              </div>
            </form>
          ) : null}

          {step === "otp" ? (
            <form onSubmit={handleVerifyAndFinish} className="space-y-4">
              {sandboxHint ? (
                <div className="rounded-[var(--r-sm)] border border-[var(--accent)] bg-[var(--accent-soft)] p-3 text-xs text-[var(--accent)]">
                  {sandboxHint}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="join-sheet-otp">
                  Enter the 6-digit code {maskedPhone ? `sent to ${maskedPhone}` : ""}
                </Label>
                <Input
                  id="join-sheet-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="6-digit code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="tabular-nums tracking-widest"
                  required
                />
              </div>

              {needsSignupFields ? (
                <div className="space-y-3 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="join-sheet-fullname">Your name</Label>
                    <Input
                      id="join-sheet-fullname"
                      placeholder="e.g. Rohan Kulkarni"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="join-sheet-email">Email (optional)</Label>
                    <Input
                      id="join-sheet-email"
                      type="email"
                      placeholder="rohan@example.in"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>
              ) : null}

              {error ? (
                <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                  {error}
                </p>
              ) : null}

              <div className="space-y-2">
                <Button type="submit" size="lg" className="w-full" disabled={loading}>
                  {loading ? "Joining..." : "Verify and join"}
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setError(null);
                      setStep("phone");
                    }}
                  >
                    Change number
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => resetForOpen(false)}
                  >
                    Maybe later
                  </Button>
                </div>
              </div>
            </form>
          ) : null}

          {step === "confirmed" ? (
            <div className="space-y-4">
              <div className="rounded-[var(--r-md)] border border-[var(--accent)] bg-[var(--accent-soft)] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>You are in the pool</span>
                </div>
                <p className="text-xs text-[var(--text)] leading-relaxed">
                  Dealers see only how many buyers want each variant. Your name and number stay
                  private.
                </p>
              </div>

              <dl className="divide-y divide-[var(--border)] rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 text-xs">
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-[var(--muted)]">Car</dt>
                  <dd className="text-right font-medium text-[var(--text)]">
                    {modelTitle} · {selectedVariant?.name}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-[var(--muted)]">Colour</dt>
                  <dd className="text-right font-medium text-[var(--text)]">
                    {colorPref || "Any colour"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-[var(--muted)]">City</dt>
                  <dd className="text-right font-medium text-[var(--text)]">{cityName}</dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5 tabular-nums">
                  <dt className="text-[var(--muted)]">Pool so far</dt>
                  <dd className="text-right font-semibold text-[var(--accent)]">
                    {finalCount} of {goalSize} joined
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-[var(--muted)]">What happens next</dt>
                  <dd className="text-right text-[var(--text)] max-w-[220px]">
                    We message you when dealers start bidding. You never have to buy.
                  </dd>
                </div>
              </dl>

              <div className="space-y-2">
                <Button type="button" variant="secondary" className="w-full" onClick={handleCopyPoolLink}>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy link to invite friends</span>
                </Button>

                {resultPoolSlug ? (
                  <Button className="w-full" asChild>
                    <Link
                      href={`/pools/${resultPoolSlug}#qa`}
                      onClick={() => {
                        setOpen(false);
                        router.refresh();
                      }}
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Go to the pool page</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                ) : null}

                <div className="flex items-center justify-between pt-1 text-xs">
                  <Link
                    href="/dashboard"
                    onClick={() => setOpen(false)}
                    className="font-medium text-[var(--accent)] hover:underline"
                  >
                    Message settings →
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setOpen(false);
                      router.refresh();
                    }}
                  >
                    Done
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <p className="flex items-center gap-1.5 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--muted)]">
          <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <span>Updates come only from GroupDrive. No WhatsApp groups, ever.</span>
        </p>
      </SheetContent>
    </Sheet>
  );
}
