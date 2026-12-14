"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, Mail, Phone, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { GoogleAuthButton } from "./GoogleAuthButton";

export interface BuyerSecuritySummaryView {
  role: "buyer" | "dealer" | "admin";
  email: string | null;
  emailVerified: boolean;
  hasVerifiedPhone: boolean;
  hasPassword: boolean;
  providers: string[];
}

export function DashboardSecurityCard({
  summary,
  googleOAuthEnabled,
  allowDevBypass,
}: {
  summary: BuyerSecuritySummaryView;
  googleOAuthEnabled: boolean;
  allowDevBypass: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useToast();

  // Link +91 Phone via OTP
  const [phoneInput, setPhoneInput] = React.useState("");
  const [dpdpConsent, setDpdpConsent] = React.useState(false);
  const [otpStep, setOtpStep] = React.useState<"idle" | "sent">("idle");
  const [otpCode, setOtpCode] = React.useState("");
  const [phoneHint, setPhoneHint] = React.useState<string | null>(null);
  const [phoneError, setPhoneError] = React.useState<string | null>(null);
  const [phoneBusy, setPhoneBusy] = React.useState(false);

  // Set / Change Password
  const [showPwdForm, setShowPwdForm] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [pwdError, setPwdError] = React.useState<string | null>(null);
  const [pwdBusy, setPwdBusy] = React.useState(false);

  // Resend Email Verify
  const [verifyBusy, setVerifyBusy] = React.useState(false);
  const [sandboxVerifyToken, setSandboxVerifyToken] = React.useState<string | null>(null);

  // Google Link Re-Auth Gate
  const [reauthMode, setReauthMode] = React.useState<"closed" | "form" | "ready">("closed");
  const [reauthMethod, setReauthMethod] = React.useState<"password" | "otp">(
    summary.hasPassword ? "password" : "otp"
  );
  const [reauthPassword, setReauthPassword] = React.useState("");
  const [reauthPhone, setReauthPhone] = React.useState("");
  const [reauthOtpSent, setReauthOtpSent] = React.useState(false);
  const [reauthCode, setReauthCode] = React.useState("");
  const [reauthHint, setReauthHint] = React.useState<string | null>(null);
  const [reauthError, setReauthError] = React.useState<string | null>(null);
  const [reauthBusy, setReauthBusy] = React.useState(false);

  const hasGoogle = summary.providers.includes("google");

  const handleRequestLinkPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError(null);
    if (!dpdpConsent) {
      setPhoneError("DPDP consent is required before sending your 1:1 verification OTP.");
      return;
    }
    setPhoneBusy(true);
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneInput, dpdpConsent: true }),
      });
      const json = (await res.json()) as { error?: string; devSandboxHint?: string };
      if (!res.ok) {
        setPhoneError(json.error ?? "Failed to send verification OTP.");
        return;
      }
      setPhoneHint(json.devSandboxHint ?? null);
      setOtpStep("sent");
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleLinkPhoneVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError(null);
    setPhoneBusy(true);
    try {
      const res = await fetch("/api/auth/link-phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneInput, code: otpCode }),
      });
      const json = (await res.json()) as { error?: string; maskedPhone?: string };
      if (!res.ok) {
        setPhoneError(json.error ?? "OTP did not verify.");
        return;
      }
      pushToast({
        title: `Verified & linked ${json.maskedPhone ?? "+91 mobile"}`,
        description: "You can now join and start city buying pools.",
        tone: "success",
      });
      setOtpStep("idle");
      setOtpCode("");
      setPhoneHint(null);
      router.refresh();
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdBusy(true);
    try {
      const res = await fetch("/api/auth/password/set", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(summary.hasPassword ? { currentPassword } : {}),
          newPassword,
        }),
      });
      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setPwdError(json.error ?? "Could not save password.");
        return;
      }
      pushToast({
        title: json.message ?? "Password updated",
        tone: "success",
      });
      setCurrentPassword("");
      setNewPassword("");
      setShowPwdForm(false);
      router.refresh();
    } finally {
      setPwdBusy(false);
    }
  };

  const handleResendVerifyEmail = async () => {
    if (!summary.email) return;
    setVerifyBusy(true);
    try {
      const res = await fetch("/api/auth/verify-email/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: summary.email }),
      });
      const json = (await res.json()) as {
        error?: string;
        message?: string;
        devSandboxVerifyToken?: string;
      };
      if (!res.ok) {
        pushToast({ title: json.error ?? "Could not resend email link", tone: "error" });
        return;
      }
      pushToast({ title: json.message ?? "Verification link refreshed", tone: "info" });
      if (json.devSandboxVerifyToken) {
        setSandboxVerifyToken(json.devSandboxVerifyToken);
      }
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleSandboxVerifyNow = async () => {
    if (!sandboxVerifyToken) return;
    setVerifyBusy(true);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: sandboxVerifyToken }),
      });
      if (res.ok) {
        pushToast({ title: "Email address verified", tone: "success" });
        setSandboxVerifyToken(null);
        router.refresh();
      }
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleSendReauthOtp = async () => {
    setReauthError(null);
    setReauthBusy(true);
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneInput: reauthPhone, dpdpConsent: true }),
      });
      const json = (await res.json()) as { error?: string; devSandboxHint?: string };
      if (!res.ok) {
        setReauthError(json.error ?? "Failed to request re-auth OTP.");
        return;
      }
      setReauthHint(json.devSandboxHint ?? null);
      setReauthOtpSent(true);
    } finally {
      setReauthBusy(false);
    }
  };

  const handleConfirmReauth = async (e: React.FormEvent) => {
    e.preventDefault();
    setReauthError(null);
    setReauthBusy(true);
    try {
      const res = await fetch("/api/auth/reauth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          reauthMethod === "password"
            ? { method: "password", currentPassword: reauthPassword }
            : { method: "otp", phoneInput: reauthPhone, code: reauthCode }
        ),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setReauthError(json.error ?? "Re-authentication failed.");
        return;
      }
      setReauthMode("ready");
      pushToast({
        title: "Identity confirmed for 5 minutes",
        description: "Click Continue to Google below to link your account.",
        tone: "success",
      });
    } finally {
      setReauthBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign-In Methods &amp; Verified Mobile</CardTitle>
        <p className="text-xs text-[var(--muted)] mt-1">
          Joining or starting a pool requires one OTP-verified +91 number per account. Linking extra
          methods never auto-merges unverified emails.
        </p>
      </CardHeader>
      <CardContent className="space-y-5 text-sm">
        {/* 1. Verified +91 Phone */}
        <div className="rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span className="font-semibold text-[var(--text)]">+91 Mobile Number</span>
            </div>
            {summary.hasVerifiedPhone ? (
              <Badge variant="success">Verified · Eligible to Join Pools</Badge>
            ) : (
              <Badge variant="accent">Required Before Joining a Pool</Badge>
            )}
          </div>

          {summary.hasVerifiedPhone ? (
            <p className="text-xs text-[var(--muted)]">
              AES-256 encrypted at rest. Revealed only via masked telephony when you confirm an
              awarded dealer bid.
            </p>
          ) : otpStep === "idle" ? (
            <form onSubmit={handleRequestLinkPhoneOtp} className="space-y-3">
              <p className="text-xs text-[var(--muted)]">
                Verify your +91 mobile via 6-digit OTP once to join pools or apply as a dealer.
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="dash-link-phone">Indian +91 Mobile Number</Label>
                <Input
                  id="dash-link-phone"
                  type="tel"
                  placeholder="+91 98200 01001"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  required
                />
              </div>
              <label className="flex items-start gap-2 text-xs leading-relaxed cursor-pointer">
                <input
                  type="checkbox"
                  checked={dpdpConsent}
                  onChange={(e) => setDpdpConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                />
                <span>
                  I consent under DPDP Act 2023 to encrypting my +91 number for 1:1 verification and
                  masked call relays.
                </span>
              </label>
              {phoneError ? (
                <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                  {phoneError}
                </p>
              ) : null}
              <Button type="submit" size="sm" disabled={phoneBusy}>
                {phoneBusy ? "Sending OTP..." : "Send Verification OTP"}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleLinkPhoneVerify} className="space-y-3">
              {phoneHint || allowDevBypass ? (
                <p className="rounded-[var(--r-sm)] border border-[var(--accent)] bg-[var(--accent-soft)] p-2.5 text-xs text-[var(--accent)]">
                  {phoneHint ?? "Sandbox OTP: 123456"}
                </p>
              ) : null}
              <div className="space-y-1.5">
                <Label htmlFor="dash-link-otp">6-Digit Verification Code</Label>
                <Input
                  id="dash-link-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  required
                />
              </div>
              {phoneError ? (
                <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                  {phoneError}
                </p>
              ) : null}
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setOtpStep("idle");
                    setPhoneError(null);
                  }}
                >
                  Change Number
                </Button>
                <Button type="submit" size="sm" disabled={phoneBusy}>
                  {phoneBusy ? "Linking..." : "Verify & Link Number"}
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* 2. Email Verification Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--r-sm)] border border-[var(--border)] p-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span className="font-semibold text-[var(--text)]">Email Address</span>
            </div>
            <p className="text-xs text-[var(--muted)]">
              {summary.email ?? "No email address added yet"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {summary.email ? (
              summary.emailVerified ? (
                <Badge variant="success">Verified</Badge>
              ) : (
                <>
                  <Badge variant="neutral">Unverified</Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={verifyBusy}
                    onClick={handleResendVerifyEmail}
                  >
                    Resend Link
                  </Button>
                  {sandboxVerifyToken ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={verifyBusy}
                      onClick={handleSandboxVerifyNow}
                    >
                      Sandbox: Verify Now
                    </Button>
                  ) : null}
                </>
              )
            ) : (
              <Badge variant="neutral">Optional</Badge>
            )}
          </div>
        </div>

        {/* 3. Password */}
        <div className="rounded-[var(--r-sm)] border border-[var(--border)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span className="font-semibold text-[var(--text)]">Password</span>
              <Badge variant={summary.hasPassword ? "success" : "neutral"}>
                {summary.hasPassword ? "Enabled" : "Not Set"}
              </Badge>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setPwdError(null);
                setShowPwdForm((prev) => !prev);
              }}
            >
              {showPwdForm ? "Cancel" : summary.hasPassword ? "Change Password" : "Set Password"}
            </Button>
          </div>

          {showPwdForm ? (
            <form onSubmit={handleSavePassword} className="space-y-3 pt-1">
              {summary.hasPassword ? (
                <div className="space-y-1.5">
                  <Label htmlFor="dash-cur-pwd">Current Password</Label>
                  <Input
                    id="dash-cur-pwd"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>
              ) : null}
              <div className="space-y-1.5">
                <Label htmlFor="dash-new-pwd">New Password (10+ characters, letters &amp; numbers)</Label>
                <Input
                  id="dash-new-pwd"
                  type="password"
                  minLength={10}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              {pwdError ? (
                <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                  {pwdError}
                </p>
              ) : null}
              <p className="text-[11px] text-[var(--muted)]">
                Updating your password automatically signs out any other active browser sessions.
              </p>
              <Button type="submit" size="sm" disabled={pwdBusy}>
                {pwdBusy ? "Saving..." : "Save Password"}
              </Button>
            </form>
          ) : null}
        </div>

        {/* 4. Google OAuth Identity */}
        <div className="rounded-[var(--r-sm)] border border-[var(--border)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[var(--text)]">Google Account</span>
            {hasGoogle ? (
              <Badge variant="success">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>Connected</span>
              </Badge>
            ) : (
              <Badge variant="neutral">Not Linked</Badge>
            )}
          </div>

          {hasGoogle ? (
            <p className="text-xs text-[var(--muted)]">
              Verified via OIDC subject binding (<code className="font-mono text-[10px]">sub</code>).
            </p>
          ) : !googleOAuthEnabled ? (
            <GoogleAuthButton enabled={false} intent="link" nextPath="/dashboard" />
          ) : reauthMode === "ready" ? (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs text-[var(--accent)] font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Re-authentication verified. Link your Google account now:
              </p>
              <GoogleAuthButton
                enabled
                intent="link"
                nextPath="/dashboard"
                label="Continue to Google to Link"
              />
            </div>
          ) : reauthMode === "form" ? (
            <form onSubmit={handleConfirmReauth} className="space-y-3">
              <p className="flex items-start gap-1.5 text-xs text-[var(--muted)]">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                Confirm your current password or +91 OTP before connecting Google Sign-In.
              </p>
              <div className="flex gap-2 text-xs">
                {summary.hasPassword ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={reauthMethod === "password" ? "primary" : "secondary"}
                    onClick={() => setReauthMethod("password")}
                  >
                    Use Password
                  </Button>
                ) : null}
                {summary.hasVerifiedPhone ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={reauthMethod === "otp" ? "primary" : "secondary"}
                    onClick={() => setReauthMethod("otp")}
                  >
                    Use +91 OTP
                  </Button>
                ) : null}
              </div>

              {reauthMethod === "password" && summary.hasPassword ? (
                <div className="space-y-1.5">
                  <Label htmlFor="reauth-pwd">Current Password</Label>
                  <Input
                    id="reauth-pwd"
                    type="password"
                    value={reauthPassword}
                    onChange={(e) => setReauthPassword(e.target.value)}
                    required
                  />
                </div>
              ) : summary.hasVerifiedPhone ? (
                <div className="space-y-2.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="reauth-phone">Your Linked +91 Mobile</Label>
                    <Input
                      id="reauth-phone"
                      type="tel"
                      placeholder="+91 98200 01001"
                      value={reauthPhone}
                      onChange={(e) => setReauthPhone(e.target.value)}
                      required
                    />
                  </div>
                  {!reauthOtpSent ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={handleSendReauthOtp}
                      disabled={reauthBusy}
                    >
                      Send Re-Auth OTP
                    </Button>
                  ) : (
                    <>
                      {reauthHint ? (
                        <p className="text-xs text-[var(--accent)]">{reauthHint}</p>
                      ) : null}
                      <div className="space-y-1.5">
                        <Label htmlFor="reauth-code">6-Digit OTP</Label>
                        <Input
                          id="reauth-code"
                          maxLength={6}
                          inputMode="numeric"
                          value={reauthCode}
                          onChange={(e) => setReauthCode(e.target.value)}
                          required
                        />
                      </div>
                    </>
                  )}
                </div>
              ) : null}

              {reauthError ? (
                <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                  {reauthError}
                </p>
              ) : null}

              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setReauthMode("closed");
                    setReauthError(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={reauthBusy}>
                  {reauthBusy ? "Checking..." : "Confirm Re-Auth"}
                </Button>
              </div>
            </form>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={!summary.hasPassword && !summary.hasVerifiedPhone}
              onClick={() => setReauthMode("form")}
            >
              Connect Google Account
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
