import { redirect } from "next/navigation";
import { CheckCircle2, Lock, ShieldCheck, Users } from "lucide-react";
import { OtpLoginForm } from "@/components/domain/OtpLoginForm";
import { sanitizeRedirectPath } from "@/lib/auth/http";
import { isGoogleOAuthConfigured } from "@/lib/auth/google";
import { getVerifiedSession } from "@/lib/auth/session";
import { getEnv } from "@/lib/validators/env";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string;
    error?: string;
    verifyToken?: string;
    resetToken?: string;
    mode?: string;
  }>;
}) {
  const sp = await searchParams;
  const safeNext = sanitizeRedirectPath(sp.next, "/dashboard");
  const session = await getVerifiedSession();
  if (session) {
    redirect(safeNext);
  }

  const env = getEnv();

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-10 sm:px-6 lg:py-14">
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="space-y-5 lg:col-span-5">
          <p className="eyebrow">Free for buyers</p>
          <h1 className="text-4xl text-[var(--text)] sm:text-5xl">Sign in to GroupDrive</h1>
          <p className="text-[var(--muted)]">
            Use your mobile number to join pools, track them, and compare dealer offers. No password
            needed.
          </p>

          <ul className="space-y-4 border-t border-[var(--border)] pt-6 text-sm">
            {[
              {
                icon: Lock,
                title: "Your number stays private",
                body: "Stored securely and hidden from dealers until you accept an offer.",
              },
              {
                icon: Users,
                title: "No WhatsApp groups",
                body: "Updates come one-to-one from GroupDrive, never in a group chat.",
              },
              {
                icon: ShieldCheck,
                title: "No commitment",
                body: "No deposit. Leave a pool any time before dealers start bidding.",
              },
            ].map((item) => (
              <li key={item.title} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--r-sm)] bg-[var(--accent-soft)] text-[var(--accent)]">
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[var(--text)]">{item.title}</p>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>

          <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            You buy direct from the showroom, with the full manufacturer warranty.
          </p>
        </div>

        <div className="lg:col-span-7">
          <OtpLoginForm
            nextPath={safeNext}
            allowDevBypass={env.ALLOW_DEV_OTP_BYPASS && env.NODE_ENV !== "production"}
            googleOAuthEnabled={isGoogleOAuthConfigured()}
            initialError={sp.error}
            initialVerifyToken={sp.verifyToken}
            initialResetToken={sp.resetToken}
            initialMode={sp.mode === "email" ? "email" : undefined}
          />
        </div>
      </div>
    </div>
  );
}

