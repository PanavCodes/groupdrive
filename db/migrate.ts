import path from "node:path";
import dotenv from "dotenv";
import { closeAllDbClients, ensureMigrated } from "../apps/web/lib/db/client";

dotenv.config({ path: path.resolve(import.meta.dirname, "../.env") });
dotenv.config({ path: path.resolve(import.meta.dirname, "../apps/web/.env.local"), override: true });

async function main(): Promise<void> {
  try {
    await ensureMigrated(undefined, { force: true });
    console.log("Database migrations applied cleanly.");
  } finally {
    await closeAllDbClients();
  }
}

main().catch((err: unknown) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
