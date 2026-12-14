"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { LAUNCH_MARKET_LABEL, LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";
import { useToast } from "@/components/ui/toast";
import { EmailPasswordAuthPanel } from "./EmailPasswordAuthPanel";
import { GoogleAuthButton } from "./GoogleAuthButton";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  account_exists_link:
    "An account already exists with that email. Sign in with your mobile OTP or password first, then connect Google from your Dashboard after re-authentication.",
  role_requires_otp:
    "Dealer and ops admin accounts authenticate strictly with +91 Mobile OTP and TOTP.",
  unverified_google_email:
    "Verify your email address on Google before signing in to GroupDrive.",
  google_cancelled: "Google sign-in was cancelled. You can choose any sign-in method below.",
  google_state_invalid: "Google sign-in session expired or mismatched. Please retry.",
  google_token_invalid: "Could not validate Google ID token claims. Please try again.",
  google_not_configured: "Google Sign-In is disabled until OAuth keys are added to .env.local.",
  google_exchange_failed: "Google authorization exchange failed. Please retry.",
  google_failed: "Unable to complete Google sign-in right now. Try OTP or email login.",
  account_deleted: "This account has been deactivated under a deletion request.",
  sign_in_required: "Please sign in first to link another login method.",
};

const SANDBOX_ACCOUNTS = [
  { label: "Buyer (Aarav · Mumbai)", phone: "+919820001001" },
  { label: "Verified Dealer (Westline · Mumbai)", phone: "+919820000101" },
  { label: "Ops Admin (GroupDrive)", phone: "+919820000001" },
];

export function OtpLoginForm({
  nextPath = "/dashboard",
  allowDevBypass = false,
  googleOAuthEnabled = false,
  initialVerifyToken,
  initialResetToken,
  initialError,
  initialMode,
  className,
}: {
  nextPath?: string;
  allowDevBypass?: boolean;
  googleOAuthEnabled?: boolean;
  initialVerifyToken?: string;
  initialResetToken?: string;
  initialError?: string;
  initialMode?: "otp" | "email";
  className?: string;
}) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [authMethod, setAuthMethod] = React.useState<"otp" | "email">(
    initialVerifyToken || initialResetToken || initialMode === "email" ? "email" : "otp"
  );
  const [step, setStep] = React.useState<"phone" | "verify">("phone");
  const [phoneInput, setPhoneInput] = React.useState("");
  const [dpdpConsent, setDpdpConsent] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [needsSignupFields, setNeedsSignupFields] = React.useState(false);
  const [sandboxHint, setSandboxHint] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!dpdpConsent) {
      setError("Please confirm DPDP consent to receive a 1:1 verification SMS.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneInput, dpdpConsent: true }),
      });
      const json = (await res.json()) as { error?: string; devSandboxHint?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to send verification code");
        return;
      }
      if (json.devSandboxHint) {
        setSandboxHint(json.devSandboxHint);
      }
      setStep("verify");
      pushToast({ title: "6-digit OTP requested", tone: "info" });
    } catch {
      setError("Network error while requesting OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneInput,
          code,
          fullName: needsSignupFields ? fullName : undefined,
          citySlug: needsSignupFields ? LAUNCH_MARKET_CITY_SLUG : undefined,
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
          setError("New +91 number: please add your name and launch city to complete registration.");
          return;
        }
        setError(json.error ?? "OTP verification failed");
        return;
      }

      pushToast({ title: "Signed in securely", tone: "success" });
      const safeTarget =
        nextPath.startsWith("/") && !nextPath.startsWith("//") && !nextPath.startsWith("/\\")
          ? nextPath
          : "/dashboard";
      const destination =
        safeTarget !== "/dashboard"
          ? safeTarget
          : json.role === "admin"
            ? "/admin"
            : json.role === "dealer"
              ? "/dealer"
              : "/dashboard";
      router.push(destination);
      router.refresh();
    } catch {
      setError("Network error verifying code");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className={className ?? "mx-auto max-w-md"}>
      <CardHeader className="space-y-2">
        <div className="flex items-center justify-between">
          <Badge variant="accent">
            <Lock className="h-3 w-3" aria-hidden="true" />
            <span>+91 Mobile OTP · Encrypted at Rest</span>
          </Badge>
        </div>
        <CardTitle className="text-xl">Sign in or create your buyer account</CardTitle>
        <p className="text-xs text-[var(--muted)]">
          Your number is AES-encrypted and never shared with WhatsApp groups or competing buyers.
        </p>
      </CardHeader>

      <CardContent className="space-y-5">
        {initialError && OAUTH_ERROR_MESSAGES[initialError] ? (
          <div
            role="alert"
            className="rounded-[var(--r-sm)] border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs font-medium text-[var(--danger)]"
          >
            {OAUTH_ERROR_MESSAGES[initialError]}
          </div>
        ) : null}

        <div
          role="tablist"
          aria-label="Sign in method"
          className="grid grid-cols-2 gap-1 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-1 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authMethod === "otp"}
            onClick={() => setAuthMethod("otp")}
            className={`min-h-[38px] rounded-[calc(var(--r-sm)-2px)] px-3 font-medium transition-colors ${
              authMethod === "otp"
                ? "bg-[var(--surface)] text-[var(--text)] shadow-xs"
                : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            +91 Mobile OTP
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMethod === "email"}
            onClick={() => setAuthMethod("email")}
            className={`min-h-[38px] rounded-[calc(var(--r-sm)-2px)] px-3 font-medium transition-colors ${
              authMethod === "email"
                ? "bg-[var(--surface)] text-[var(--text)] shadow-xs"
                : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            Email / Password
          </button>
        </div>

        {authMethod === "email" ? (
          <EmailPasswordAuthPanel
            nextPath={nextPath}
            initialVerifyToken={initialVerifyToken}
            initialResetToken={initialResetToken}
          />
        ) : (
          <>
        {allowDevBypass ? (
          <div className="rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 space-y-2">
            <p className="text-xs font-semibold text-[var(--text)]">
              Local Dev Sandbox Accounts (OTP: 123456)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SANDBOX_ACCOUNTS.map((acc) => (
                <Button
                  key={acc.phone}
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setPhoneInput(acc.phone);
                    setDpdpConsent(true);
                  }}
                >
                  {acc.label}
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        {step === "phone" ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-phone">Indian Mobile Number</Label>
              <Input
                id="login-phone"
                name="phoneInput"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+91 98200 12345"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                required
              />
              <p className="text-xs text-[var(--muted)]">Supports India +91 numbers only.</p>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[var(--text)] cursor-pointer">
              <input
                type="checkbox"
                checked={dpdpConsent}
                onChange={(e) => setDpdpConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
              />
              <span>
                I consent under DPDP Act 2023 to store my encrypted phone for OTP login and 1:1 pool updates. Dealers only see my contact if I confirm an award.
              </span>
            </label>

            {error ? (
              <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                {error}
              </p>
            ) : null}

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? "Sending 6-digit OTP..." : "Send OTP"}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            {sandboxHint ? (
              <div className="rounded-[var(--r-sm)] border border-[var(--accent)] bg-[var(--accent-soft)] p-2.5 text-xs text-[var(--accent)]">
                {sandboxHint}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="login-otp">6-Digit Verification Code</Label>
              <Input
                id="login-otp"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>

            {needsSignupFields ? (
              <div className="space-y-3 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                <div className="space-y-1.5">
                  <Label htmlFor="signup-name">Full Name</Label>
                  <Input
                    id="signup-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="First Last"
                    required
                  />
                  <p className="text-[11px] text-[var(--muted)]">
                    Public display shows first name + initial only.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="signup-market">Launch market</Label>
                  <div id="signup-market" className="flex min-h-10 items-center rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm text-[var(--text)]">
                    {LAUNCH_MARKET_LABEL} · Mumbai, Navi Mumbai, Thane and nearby suburbs
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="signup-email">Email (optional)</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                {error}
              </p>
            ) : null}

            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setStep("phone");
                  setError(null);
                }}
              >
                Change Number
              </Button>
              <Button type="submit" className="flex-1" disabled={loading}>
                {loading ? "Verifying..." : "Verify & Continue"}
              </Button>
            </div>
          </form>
        )}
          </>
        )}

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[var(--border)]" />
          <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-[var(--muted)]">
            Or instant buyer sign-in
          </span>
          <div className="flex-grow border-t border-[var(--border)]" />
        </div>

        <GoogleAuthButton enabled={googleOAuthEnabled} nextPath={nextPath} />
      </CardContent>
    </Card>
  );
}
