"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

export function BuyerDashboardControls({
  initialPrefs,
}: {
  initialPrefs: { whatsappOptIn: boolean; smsOptIn: boolean; emailOptIn: boolean };
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [whatsappOptIn, setWhatsappOptIn] = React.useState(initialPrefs.whatsappOptIn);
  const [smsOptIn, setSmsOptIn] = React.useState(initialPrefs.smsOptIn);
  const [emailOptIn, setEmailOptIn] = React.useState(initialPrefs.emailOptIn);
  const [saving, setSaving] = React.useState(false);

  const savePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/buyer/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ whatsappOptIn, smsOptIn, emailOptIn }),
      });
      if (!res.ok) {
        pushToast({ title: "Could not save notification preferences", tone: "error" });
        return;
      }
      pushToast({ title: "Notification preferences updated", tone: "success" });
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const submitPrivacyRequest = async (requestType: "export" | "delete") => {
    const res = await fetch("/api/buyer/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestType }),
    });
    if (res.ok) {
      pushToast({
        title:
          requestType === "export"
            ? "DPDP data export request logged"
            : "Account deletion request queued for ops SLA",
        tone: "info",
      });
      router.refresh();
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>1:1 Notification Preferences</CardTitle>
          <p className="text-xs text-[var(--muted)] mt-1">
            Only official 1:1 GroupDrive updates — never group chats. Unsubscribe anytime.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={savePrefs} className="space-y-3 text-sm">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={whatsappOptIn}
                onChange={(e) => setWhatsappOptIn(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>WhatsApp 1:1 status updates (pool locked, bids revealed)</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={smsOptIn}
                onChange={(e) => setSmsOptIn(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>SMS alerts &amp; award confirmation reminders</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={emailOptIn}
                onChange={(e) => setEmailOptIn(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Email digest of bid PDFs</span>
            </label>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving..." : "Save Preferences"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>DPDP Privacy Rights &amp; Session</CardTitle>
          <p className="text-xs text-[var(--muted)] mt-1">
            Exercise your Digital Personal Data Protection Act 2023 access and erasure rights.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={() => submitPrivacyRequest("export")}>
              Request Data Export
            </Button>
            <Button type="button" size="sm" variant="danger" onClick={() => submitPrivacyRequest("delete")}>
              Request Account Deletion
            </Button>
          </div>
          <div className="border-t border-[var(--border)] pt-3">
            <Button type="button" size="sm" variant="ghost" onClick={handleLogout}>
              Sign out from this device
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
