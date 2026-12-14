import Link from "next/link";
import { redirect } from "next/navigation";
import { DealerApplyForm } from "@/components/domain/DealerApplyForm";
import { Button } from "@/components/ui/button";
import { getVerifiedSession } from "@/lib/auth/session";
import { getDealerWorkspaceData } from "@/lib/queries/dealer";

export const dynamic = "force-dynamic";

export default async function DealerApplyPage() {
  const session = await getVerifiedSession();
  if (!session) {
    redirect("/login?next=/dealer/apply");
  }

  const data = await getDealerWorkspaceData(session);
  if (data.dealer) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-[var(--text)]">
          Application Status: {data.dealer.status.toUpperCase()}
        </h1>
        <p className="text-sm text-[var(--muted)]">
          {data.dealer.displayName} ({data.dealer.gstin}) is already registered in our queue.
        </p>
        <Button asChild>
          <Link href="/dealer">Open Dealer Portal</Link>
        </Button>
      </div>
    );
  }

  if (!session.hasVerifiedPhone) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-[var(--text)]">
          Verify your +91 mobile via OTP first
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Dealership onboarding and masked buyer call relays require an OTP-verified +91 Indian
          mobile number linked to your account.
        </p>
        <Button asChild>
          <Link href="/dashboard">Link +91 Mobile in Dashboard</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
      <DealerApplyForm brands={data.brands} />
    </div>
  );
}
