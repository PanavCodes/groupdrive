import path from "node:path";
import type { NextConfig } from "next";

// Monorepo root: the server reads db/migrations/*.sql and finds the root via pnpm-workspace.yaml.
const repoRoot = path.resolve(import.meta.dirname, "../..");

const scriptSrc =
  process.env.NODE_ENV === "production"
    ? "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      scriptSrc,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://challenges.cloudflare.com",
      "frame-src https://challenges.cloudflare.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  },
];

const extraDevOrigins = (process.env.EXTRA_DEV_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost", ...extraDevOrigins],
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingRoot: repoRoot,
  // Ship the SQL migrations and the demo database snapshot with every server function
  // (frontend-only Vercel deploy runs on DATABASE_URL=pglite://demo).
  outputFileTracingIncludes: {
    "/**": ["../../db/migrations/*.sql", "../../pnpm-workspace.yaml", "./demo/pgdata.tar.gz"],
  },
  images: {
    unoptimized: false,
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
