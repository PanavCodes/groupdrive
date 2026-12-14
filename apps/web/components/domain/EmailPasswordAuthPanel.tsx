"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, KeyRound, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

type PasswordSubMode = "signin" | "register" | "forgot" | "reset";

export function EmailPasswordAuthPanel({
  nextPath = "/dashboard",
  initialVerifyToken,
  initialResetToken,
}: {
  nextPath?: string;
  initialVerifyToken?: string;
  initialResetToken?: string;
}) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [subMode, setSubMode] = React.useState<PasswordSubMode>(
    initialResetToken ? "reset" : "signin"
  );
  const [identifier, setIdentifier] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [dpdpConsent, setDpdpConsent] = React.useState(false);

  const [resetToken, setResetToken] = React.useState(initialResetToken ?? "");
  const [newPassword, setNewPassword] = React.useState("");

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [infoMessage, setInfoMessage] = React.useState<string | null>(null);
  const [needsVerifyResend, setNeedsVerifyResend] = React.useState(false);
  const [sandboxVerifyToken, setSandboxVerifyToken] = React.useState<string | null>(null);
  const [sandboxResetToken, setSandboxResetToken] = React.useState<string | null>(null);

  const verifiedInitialRef = React.useRef(false);

  const submitVerifyToken = React.useCallback(
    async (tokenValue: string) => {
      setError(null);
      setLoading(true);
      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: tokenValue }),
        });
        const json = (await res.json()) as { error?: string };
        if (!res.ok) {
          setError(json.error ?? "Email verification failed.");
          return;
        }
        pushToast({
          title: "Email verified & signed in",
          description: "Link your +91 mobile via OTP whenever you are ready to join a pool.",
          tone: "success",
        });
        router.push(nextPath);
        router.refresh();
      } catch {
        setError("Network error verifying email link.");
      } finally {
        setLoading(false);
      }
    },
    [nextPath, pushToast, router]
  );

  React.useEffect(() => {
    if (initialVerifyToken && !verifiedInitialRef.current) {
      verifiedInitialRef.current = true;
      void submitVerifyToken(initialVerifyToken);
    }
  }, [initialVerifyToken, submitVerifyToken]);

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setNeedsVerifyResend(false);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/password/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const json = (await res.json()) as { error?: string; code?: string };
      if (!res.ok) {
        if (json.code === "EMAIL_UNVERIFIED" && identifier.includes("@")) {
          setEmail(identifier.trim());
          setNeedsVerifyResend(true);
        }
        setError(json.error ?? "Invalid email/phone or password.");
        return;
      }
      pushToast({ title: "Signed in to GroupDrive", tone: "success" });
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Network error signing in.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setSandboxVerifyToken(null);
    if (!dpdpConsent) {
      setError("DPDP data processing consent is required before creating an account.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/password/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          citySlug: "mumbai",
          dpdpConsent: true,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        message?: string;
        devSandboxVerifyToken?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Could not create buyer account.");
        return;
      }
      setInfoMessage(json.message ?? "Check your email to verify your address.");
      if (json.devSandboxVerifyToken) {
        setSandboxVerifyToken(json.devSandboxVerifyToken);
      }
    } catch {
      setError("Network error creating account.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    const targetEmail = (email || identifier).trim();
    if (!targetEmail.includes("@")) {
      setError("Enter your email address to resend verification.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-email/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const json = (await res.json()) as {
        error?: string;
        message?: string;
        devSandboxVerifyToken?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Unable to resend verification link.");
        return;
      }
      setInfoMessage(json.message ?? "Verification link refreshed.");
      if (json.devSandboxVerifyToken) {
        setSandboxVerifyToken(json.devSandboxVerifyToken);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setSandboxResetToken(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = (await res.json()) as {
        error?: string;
        message?: string;
        devSandboxResetToken?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Unable to request password reset.");
        return;
      }
      setInfoMessage(json.message ?? "If that buyer account exists, a reset link was sent.");
      if (json.devSandboxResetToken) {
        setSandboxResetToken(json.devSandboxResetToken);
        setResetToken(json.devSandboxResetToken);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(json.error ?? "Could not reset password.");
        return;
      }
      setInfoMessage(json.message ?? "Password updated. Sign in with your new password.");
      setNewPassword("");
      setResetToken("");
      setSandboxResetToken(null);
      setSubMode("signin");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Password account mode"
        className="grid grid-cols-3 gap-1 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-1 text-xs"
      >
        {(
          [
            { id: "signin", label: "Sign In" },
            { id: "register", label: "Create Account" },
            { id: "forgot", label: "Reset" },
          ] as const
        ).map((tab) => {
          const active =
            subMode === tab.id || (subMode === "reset" && tab.id === "forgot");
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setError(null);
                setInfoMessage(null);
                setNeedsVerifyResend(false);
                setSubMode(tab.id);
              }}
              className={`min-h-[36px] rounded-[calc(var(--r-sm)-2px)] px-2.5 font-medium transition-colors ${
                active
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-xs"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {infoMessage ? (
        <div
          role="status"
          className="rounded-[var(--r-sm)] border border-[var(--accent)] bg-[var(--accent-soft)] p-3 text-xs text-[var(--accent)] space-y-2"
        >
          <p className="flex items-start gap-2 font-medium">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{infoMessage}</span>
          </p>
          {sandboxVerifyToken ? (
            <Button
              type="button"
              size="sm"
              className="w-full"
              disabled={loading}
              onClick={() => void submitVerifyToken(sandboxVerifyToken)}
            >
              <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sandbox: Verify Email &amp; Sign In Now</span>
            </Button>
          ) : null}
          {sandboxResetToken && subMode === "forgot" ? (
            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={() => {
                setInfoMessage(null);
                setSubMode("reset");
              }}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sandbox: Continue to Set New Password</span>
            </Button>
          ) : null}
        </div>
      ) : null}

      {subMode === "signin" ? (
        <form onSubmit={handlePasswordSignIn} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pwd-login-identifier">Email Address or +91 Mobile</Label>
            <Input
              id="pwd-login-identifier"
              type="text"
              autoComplete="username"
              placeholder="name@example.in or +919820001001"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="pwd-login-password">Password</Label>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSubMode("forgot");
                }}
                className="text-xs font-medium text-[var(--accent)] hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Input
                id="pwd-login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="At least 10 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="pr-10"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[var(--muted)] hover:text-[var(--text)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {error ? (
            <div role="alert" className="space-y-2 text-xs font-medium text-[var(--danger)]">
              <p>{error}</p>
              {needsVerifyResend ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleResendVerification}
                  disabled={loading}
                >
                  Resend Verification Link
                </Button>
              ) : null}
            </div>
          ) : null}

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? "Signing In..." : "Sign In with Password"}
          </Button>

          <p className="text-[11px] leading-relaxed text-[var(--muted)]">
            Authorised dealers and ops admins sign in strictly via the +91 Mobile OTP tab with TOTP.
          </p>
        </form>
      ) : null}

      {subMode === "register" ? (
        <form onSubmit={handleRegister} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pwd-reg-name">Full Name</Label>
            <Input
              id="pwd-reg-name"
              autoComplete="name"
              placeholder="e.g. Ananya Deshmukh"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pwd-reg-email">Email Address</Label>
            <Input
              id="pwd-reg-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pwd-reg-password">Password (10+ characters, letters &amp; numbers)</Label>
            <div className="relative">
              <Input
                id="pwd-reg-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                placeholder="Choose a unique 10+ character passphrase"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="pr-10"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[var(--muted)] hover:text-[var(--text)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            <p className="text-[11px] text-[var(--muted)]">
              Checked privately against known breach lists without sending your password.
            </p>
          </div>

          <label className="flex items-start gap-2.5 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs leading-relaxed cursor-pointer">
            <input
              type="checkbox"
              checked={dpdpConsent}
              onChange={(e) => setDpdpConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
            />
            <span>
              I consent under India&apos;s DPDP Act to GroupDrive storing my email for account
              security, verification links, and 1:1 pool alerts. I can link an OTP-verified +91
              mobile number when joining a pool.
            </span>
          </label>

          {error ? (
            <p role="alert" className="text-xs font-medium text-[var(--danger)]">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? "Creating Account..." : "Create Buyer Account"}
          </Button>
        </form>
      ) : null}

      {subMode === "forgot" ? (
        <form onSubmit={handleForgotPassword} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pwd-forgot-email">Registered Buyer Email</Label>
            <Input
              id="pwd-forgot-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs font-medium text-[var(--danger)]">
              {error}
            </p>
          ) : null}

          <div className="space-y-2">
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? "Sending Reset Link..." : "Send Password Reset Link"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => {
                setError(null);
                setSubMode("reset");
              }}
            >
              I already have a reset token
            </Button>
          </div>
        </form>
      ) : null}

      {subMode === "reset" ? (
        <form onSubmit={handleResetSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pwd-reset-token">Reset Token</Label>
            <Input
              id="pwd-reset-token"
              placeholder="Paste single-use token"
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pwd-reset-new">New Password (10+ characters, letters &amp; numbers)</Label>
            <Input
              id="pwd-reset-new"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs font-medium text-[var(--danger)]">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? "Updating Password..." : "Save New Password & Sign Out Devices"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
