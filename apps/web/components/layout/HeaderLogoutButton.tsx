"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function HeaderLogoutButton({ fullWidth = false }: { fullWidth?: boolean }) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [busy, setBusy] = React.useState(false);

  const handleLogout = async () => {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      pushToast({ title: "Signed out safely", tone: "info" });
      router.push("/");
      router.refresh();
    } catch {
      pushToast({ title: "Sign-out request failed. Please try again.", tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={busy}
      onClick={handleLogout}
      className={fullWidth ? "w-full justify-start" : undefined}
      aria-label="Sign out"
    >
      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{busy ? "Signing out..." : "Sign out"}</span>
    </Button>
  );
}
