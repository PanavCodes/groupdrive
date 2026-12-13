import { redirect } from "next/navigation";
import { CheckCircle2, Lock, ShieldCheck, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { OtpLoginForm } from "@/components/domain/OtpLoginForm";
import { sanitizeRedirectPath } from "@/lib/auth/http";
import { getVerifiedSession } from "@/lib/auth/session";
import { getEnv } from "@/lib/validators/env";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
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
          <Badge variant="accent">Private Account Access · ₹0 Buyer Fee</Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
            Join verified Mumbai buyer pools without sharing your number
          </h1>
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            A single +91 OTP lets you reserve spots in open car pools, switch trims freely before
            bidding locks, and compare dealer offers side-by-side.
          </p>

          <ul className="space-y-3 border-t border-[var(--border)] pt-4 text-sm">
            {[
              {
                icon: Lock,
                title: "Encrypted +91 verification",
                body: "Your mobile is AES-256 encrypted and stays hidden from showrooms until you confirm an offer.",
              },
              {
                icon: Users,
                title: "No WhatsApp group exposure",
                body: "Updates arrive strictly 1:1 from GroupDrive — never in group chats visible to brokers.",
              },
              {
                icon: ShieldCheck,
                title: "Leave freely before lock",
                body: "Zero deposit required in MVP. Step out of a cohort anytime before dealer bidding starts.",
              },
            ].map((item) => (
              <li key={item.title} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--r-sm)] bg-[var(--accent-soft)] text-[var(--accent)]">
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[var(--text)]">{item.title}</p>
                  <p className="text-xs leading-relaxed text-[var(--muted)]">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>

          <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            Direct showroom invoicing and full OEM factory warranty.
          </p>
        </div>

        <div className="lg:col-span-7">
          <OtpLoginForm
            nextPath={safeNext}
            allowDevBypass={env.ALLOW_DEV_OTP_BYPASS && env.NODE_ENV !== "production"}
          />
        </div>
      </div>
    </div>
  );
}

