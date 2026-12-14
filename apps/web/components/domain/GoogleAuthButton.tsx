"use client";

import { Button } from "@/components/ui/button";

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.05 21.2 7.22 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.03a7.21 7.21 0 0 1 0-4.06V6.83H1.02a12 12 0 0 0 0 10.34l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.22 0 3.05 2.8 1.02 6.83l4.01 3.14C6.01 6.94 8.76 4.75 12 4.75Z"
      />
    </svg>
  );
}

export function GoogleAuthButton({
  enabled,
  nextPath = "/dashboard",
  intent = "login",
  label,
}: {
  enabled: boolean;
  nextPath?: string;
  intent?: "login" | "link";
  label?: string;
}) {
  const defaultLabel =
    intent === "link" ? "Connect Google Account" : "Continue with Google";

  if (!enabled) {
    return (
      <div className="space-y-1.5">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          disabled
          className="w-full justify-center"
        >
          <GoogleMark />
          <span>{label ?? defaultLabel} (Setup Pending)</span>
        </Button>
        <p className="text-[11px] leading-relaxed text-[var(--muted)]">
          Add <code className="font-mono text-[10px]">GOOGLE_CLIENT_ID</code> &amp;{" "}
          <code className="font-mono text-[10px]">GOOGLE_CLIENT_SECRET</code> in{" "}
          <code className="font-mono text-[10px]">.env.local</code> to enable Google OAuth.
        </p>
      </div>
    );
  }

  const href = `/api/auth/google?intent=${encodeURIComponent(intent)}&next=${encodeURIComponent(nextPath)}`;

  return (
    <Button variant="secondary" size="lg" className="w-full justify-center" asChild>
      <a href={href}>
        <GoogleMark />
        <span>{label ?? defaultLabel}</span>
      </a>
    </Button>
  );
}
