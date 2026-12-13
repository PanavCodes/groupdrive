"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function StartPoolButton({
  citySlug,
  modelId,
  variantId,
  isBuyerSignedIn,
  nextPath,
  label = "Start a Pool in This City",
  size = "md",
  variant = "primary",
}: {
  citySlug: "mumbai";
  modelId: string;
  variantId: string;
  isBuyerSignedIn: boolean;
  nextPath: string;
  label?: string;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [loading, setLoading] = React.useState(false);

  if (!isBuyerSignedIn) {
    return (
      <Button asChild size="sm" variant={variant}>
        <Link href={`/login?next=${encodeURIComponent(nextPath)}`}>Sign in to Start Pool</Link>
      </Button>
    );
  }

  const handleStart = async () => {
    setLoading(true);
    try {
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
      const json = (await res.json()) as { slug?: string; error?: string; reusedExisting?: boolean };
      if (!res.ok || !json.slug) {
        pushToast({ title: json.error ?? "Failed to start pool", tone: "error" });
        return;
      }
      pushToast({
        title: json.reusedExisting ? "Joined existing active pool" : "New buyer pool opened",
        tone: "success",
      });
      router.push(`/pools/${json.slug}`);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={handleStart} disabled={loading} size={size} variant={variant}>
      {loading ? "Opening Pool..." : label}
    </Button>
  );
}
