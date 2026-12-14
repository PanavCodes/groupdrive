import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { AdminConsoleClient } from "@/components/domain/AdminConsoleClient";
import { getVerifiedSession } from "@/lib/auth/session";
import { getAdminConsoleData } from "@/lib/queries/admin";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getVerifiedSession();
  if (!session) {
    redirect("/login?next=/admin");
  }
  if (session.role !== "admin") {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 space-y-3">
        <Badge variant="danger">403 Forbidden</Badge>
        <h1 className="text-2xl font-semibold text-[var(--text)]">Admin access required</h1>
        <p className="text-sm text-[var(--muted)]">
          Sign in with an authorised GroupDrive ops account to manage dealer verifications, pools, ranking weights, or audit logs.
        </p>
      </div>
    );
  }

  const data = await getAdminConsoleData(session);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 space-y-6">
      <div className="border-b border-[var(--border)] pb-5 space-y-1.5">
        <Badge variant="accent">Ops Console · Audited</Badge>
        <h1 className="text-3xl font-semibold text-[var(--text)]">GroupDrive Operations &amp; Trust Control</h1>
        <p className="text-sm text-[var(--muted)]">
          Manage GST/OEM dealer approvals, pool bidding transitions, deterministic score weights, canary honeytoken alerts, and anonymised CSV exports.
        </p>
      </div>

      <AdminConsoleClient
        dealers={data.dealers}
        pools={data.pools}
        weights={data.weights}
        honeytokens={data.honeytokens}
        auditEntries={data.auditEntries}
        inquiries={data.inquiries}
        waitlistSummary={data.waitlistSummary}
        waitlistEntries={data.waitlistEntries}
      />
    </div>
  );
}
