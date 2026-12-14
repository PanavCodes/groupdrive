/**
 * Builds the seeded database snapshot used by the frontend-only Vercel deploy
 * (DATABASE_URL=pglite://demo). Runs migrations and the demo seed into a scratch
 * PGlite directory, then writes a gzipped dump to apps/web/demo/pgdata.tar.gz.
 *
 * The snapshot is a build artifact (git-ignored). It must be built with the same
 * PHONE_ENCRYPTION_KEY / PHONE_HMAC_KEY the deployed app uses at runtime.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const repoRoot = path.resolve(import.meta.dirname, "..");
const scratchDir = path.join(repoRoot, "db", ".demo-build");
const outFile = path.join(repoRoot, "apps", "web", "demo", "pgdata.tar.gz");

const REQUIRED_KEYS = ["SESSION_SECRET", "PHONE_ENCRYPTION_KEY", "PHONE_HMAC_KEY"] as const;
const HEX_64 = /^[0-9a-fA-F]{64}$/;
const DEV_PREFIXES = ["dev_only_", "01234567", "fedcba98", "00000000"];

/** On Vercel, fail fast with a readable message instead of a stack trace from the seed. */
function assertDeployKeys(): void {
  if (!process.env.VERCEL) return;
  const problems = REQUIRED_KEYS.flatMap((name) => {
    const value = process.env[name]?.trim() ?? "";
    if (!value) return [`${name} is not set`];
    if (name !== "SESSION_SECRET" && !HEX_64.test(value)) return [`${name} must be 64 hex characters`];
    if (name === "SESSION_SECRET" && value.length < 32) return [`${name} must be at least 32 characters`];
    if (DEV_PREFIXES.some((prefix) => value.startsWith(prefix))) return [`${name} is a development placeholder`];
    return [];
  });
  if (process.env.ALLOW_DEV_OTP_BYPASS === "true") {
    problems.push("ALLOW_DEV_OTP_BYPASS must be removed (it is refused in production)");
  }
  if (problems.length === 0) return;
  console.error(
    [
      "Demo snapshot needs real keys in Vercel (Project Settings > Environment Variables):",
      ...problems.map((problem) => `  - ${problem}`),
      "Add them for this environment (Production and/or Preview), then redeploy.",
      `Generate each with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`,
    ].join("\n")
  );
  process.exit(1);
}

async function main(): Promise<void> {
  assertDeployKeys();
  fs.rmSync(scratchDir, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(outFile), { recursive: true });

  const env = { ...process.env, DATABASE_URL: `pglite://${scratchDir}` };
  for (const script of ["migrate.ts", "seed.ts"]) {
    // Run through Node with the tsx loader (no shell), so paths with spaces work everywhere.
    execFileSync(process.execPath, ["--import", "tsx", path.join(repoRoot, "db", script)], {
      cwd: path.join(repoRoot, "apps", "web"),
      env,
      stdio: "inherit",
    });
  }

  // PGlite's WASM work does not keep Node's event loop alive on its own; without this
  // timer the process can exit mid-dump with status 0 and no file written.
  const keepAlive = setInterval(() => {}, 1000);
  try {
    const client = await PGlite.create(scratchDir);
    try {
      const dump = await client.dumpDataDir("gzip");
      fs.writeFileSync(outFile, Buffer.from(await dump.arrayBuffer()));
    } finally {
      await client.close();
    }
  } finally {
    clearInterval(keepAlive);
  }
  fs.rmSync(scratchDir, { recursive: true, force: true });

  const sizeMb = (fs.statSync(outFile).size / 1024 / 1024).toFixed(1);
  console.log(`Demo snapshot written: apps/web/demo/pgdata.tar.gz (${sizeMb} MB)`);
}

main().catch((err: unknown) => {
  console.error("Demo snapshot failed:", err);
  process.exit(1);
});
