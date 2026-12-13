"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <Card className="border-[var(--danger)]">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-[var(--danger)] font-semibold">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
            <span>Something went wrong loading this view</span>
          </div>
          <p className="text-sm text-[var(--muted)]">
            No personal or pool data was altered. Try refreshing this view.
          </p>
          <Button onClick={reset} size="sm">
            Retry
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
